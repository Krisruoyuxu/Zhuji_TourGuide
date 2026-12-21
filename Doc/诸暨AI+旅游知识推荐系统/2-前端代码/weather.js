// 使用诸暨城区固定坐标。首页和弹窗共用同一次请求，不读取设备位置。
const forecastUrl =
    "https://api.open-meteo.com/v1/forecast?latitude=29.71&longitude=120.24" +
    "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
    "&timezone=Asia%2FShanghai&forecast_days=3";
const weatherState = { data: null, busy: false, failed: false, next: 0 };
const period = 15 * 60 * 1000;
const credit =
    '<a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo ↗</a>';

function sky(code, night = false) {
    if (code === 0) return night ? "☾ 晴" : "☀ 晴";
    if (code === 1) return night ? "☾ 少云" : "🌤 少云";
    if (code === 2) return "⛅ 多云";
    if (code === 3) return "☁ 阴";
    if ([45, 48].includes(code)) return "雾";
    if ([56, 57, 66, 67].includes(code)) return "冻雨";
    if ([51, 53, 55].includes(code)) return "☂ 毛毛雨";
    if ([61, 63, 65].includes(code)) return ["☂ 小雨", "☂ 中雨", "☂ 大雨"][(code - 61) / 2];
    if ([80, 81, 82].includes(code)) return "☂ 阵雨";
    if ([71, 73, 75, 77, 85, 86].includes(code)) return "❄ 雪";
    if ([95, 96, 99].includes(code)) return "⚡ 雷雨";
    return "天气现象未知";
}

function parseWeather({ current, daily }) {
    if (
        !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(current.time) ||
        ![current.temperature_2m, current.weather_code].every(Number.isFinite) ||
        daily.time.length !== 3 ||
        daily.time[0] !== current.time.slice(0, 10)
    )
        throw Error();
    const days = daily.time.map((date, i) => {
        const low = daily.temperature_2m_min[i],
            high = daily.temperature_2m_max[i];
        const rain = daily.precipitation_probability_max[i];
        if (!/^\d{4}-\d\d-\d\d$/.test(date) || ![low, high].every(Number.isFinite)) throw Error();
        return {
            date,
            range: low + "～" + high + "°C",
            sky: sky(daily.weather_code[i]),
            rain: Number.isFinite(rain) ? rain + "%" : "暂无",
        };
    });
    return { current, days };
}

function drawWeather() {
    const { data, busy, failed } = weatherState;
    const bar = $("#weather-bar"),
        panel = $("dialog[open] #forecast");
    const refresh = `<button onclick="updateWeather(true)" ${busy ? "disabled" : ""}>${busy ? "更新中…" : failed ? "重试" : "↻ 刷新"}</button>`;
    const more = '<button onclick="weather()">三日预报 →</button>';
    if (!data) {
        const info = failed ? "天气服务暂不可用" : "正在获取天气…";
        if (bar) bar.innerHTML = `<strong>诸暨城区</strong><span>${info}</span>${refresh}`;
        if (panel) panel.innerHTML = info + " " + refresh;
        return;
    }
    const { current: c, days } = data;
    const stamp = esc(c.time.slice(5).replace("T", " "));
    const stale = failed || Date.now() - Date.parse(c.time + ":00+08:00") >= 2 * period;
    const when = (stale ? "上次数据 · " : "") + stamp;
    const headline = `<strong>${sky(c.weather_code, c.is_day === 0)}　${c.temperature_2m}°C</strong>`;
    if (bar)
        bar.innerHTML = `<div>诸暨城区　${headline}</div>
        <span>${stale ? days[0].date.slice(5) : "今天"} ${days[0].range}　降水概率最高 ${days[0].rain}</span>
        <small>${when} · ${credit}</small><div>${more} ${refresh}</div>`;
    if (!panel) return;
    const metric = (n, unit) => (Number.isFinite(n) ? n + unit : "暂无");
    panel.innerHTML = `<div class="row spread">${headline}${refresh}</div>
        <small>北京时间 · ${when}${failed ? " · 刷新失败" : ""}</small>
        <p>体感 ${metric(c.apparent_temperature, "°C")}　湿度 ${metric(c.relative_humidity_2m, "%")}　风速 ${metric(c.wind_speed_10m, " km/h")}</p>
        ${days
            .map(
                (d, i) => `<div class="forecast-day">
        <strong>${stale ? "" : ["今天", "明天", "后天"][i]} ${d.date.slice(5)}</strong>
        <span>${d.sky}</span><span>${d.range}</span>
        <small>降水概率最高 ${d.rain}</small></div>`,
            )
            .join("")}`;
}

async function updateWeather(force = false) {
    if (weatherState.busy || (!force && Date.now() < weatherState.next)) return drawWeather();
    weatherState.busy = true;
    drawWeather();
    try {
        const response = await fetch(forecastUrl, {
            cache: "no-store",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) throw Error();
        weatherState.data = parseWeather(await response.json());
        weatherState.failed = false;
        weatherState.next = (Math.floor(Date.now() / period) + 1) * period;
    } catch {
        weatherState.failed = true;
        weatherState.next = Date.now() + 60000;
    } finally {
        weatherState.busy = false;
        drawWeather();
    }
}

function weather() {
    box(
        "诸暨 · 城区天气",
        `<div id="forecast" role="status"></div>
        <small>天气模型估算，每 15 分钟刷新。山区天气可能不同。 ${credit}</small>`,
    );
    updateWeather();
}

function refreshVisibleWeather() {
    if (
        !document.hidden &&
        Date.now() >= weatherState.next &&
        document.querySelector("#weather-bar, dialog[open] #forecast")
    )
        updateWeather();
}
setInterval(refreshVisibleWeather, 30000);
document.addEventListener("visibilitychange", refreshVisibleWeather);
window.addEventListener("online", () => {
    if (weatherState.failed) {
        weatherState.next = 0;
        refreshVisibleWeather();
    }
});
