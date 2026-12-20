// 行程仅保存在当前标签页，按账号分开。页面不向地图服务发送任何用户标识。
const trip = {
    ids: [],
    start: "09:00",
    budget: 8,
    gap: 45,
    interest: "初次来访",
};
const preferences = {
    初次来访: [2, 1, 3, 4, 5, 6],
    亲子研学: [7, 3, 4, 14, 11, 8],
    山水漫步: [1, 4, 10, 9, 13],
    古街人文: [6, 12, 2, 5, 11],
    雨天室内: [11, 12, 3],
};
function tripKey() {
    return "huanjiang.v1:" + (me ? "member:" + me.name : "visitor");
}
function loadTrip() {
    let savedTrip;
    try {
        savedTrip = JSON.parse(sessionStorage.getItem(tripKey()));
    } catch {}
    trip.ids =
        spots.length && Array.isArray(savedTrip?.ids)
            ? [...new Set(savedTrip.ids)].filter((id) => spots.some((s) => s.id === id))
            : [];
    trip.start = /^([01]\d|2[0-3]):[0-5]\d$/.test(savedTrip?.start) ? savedTrip.start : "09:00";
    trip.budget = [4, 6, 8, 10].includes(savedTrip?.budget) ? savedTrip.budget : 8;
    trip.gap = [15, 30, 45, 60, 90].includes(savedTrip?.gap) ? savedTrip.gap : 45;
    trip.interest = Object.hasOwn(preferences, savedTrip?.interest)
        ? savedTrip.interest
        : "初次来访";
}
function saveTrip() {
    try {
        sessionStorage.setItem(tripKey(), JSON.stringify(trip));
    } catch {
        toast("浏览器未允许暂存，刷新后行程会清空");
    }
    document.querySelectorAll("[data-plan]").forEach((button) => {
        const inPlan = trip.ids.includes(Number(button.dataset.plan));
        button.textContent = inPlan ? "✓ 已加入" : "＋ 行程";
        button.setAttribute("aria-pressed", inPlan);
    });
    const badge = $("#trip-count");
    if (badge) badge.textContent = trip.ids.length || "";
}
function planButton(id) {
    const added = trip.ids.includes(id);
    return `<button class="add" data-plan="${id}" aria-pressed="${added}" onclick="toggleStop(${id})">${added ? "✓ 已加入" : "＋ 行程"}</button>`;
}
function conflict(ids, id) {
    return id === 5
        ? ids.some((n) => [15, 16].includes(n))
        : [15, 16].includes(id) && ids.includes(5);
}
function toggleStop(id) {
    if (trip.ids.includes(id)) trip.ids = trip.ids.filter((n) => n !== id);
    else {
        if (conflict(trip.ids, id)) return toast("十四都村已包含两处古建，请选全村或分站");
        trip.ids.push(id);
    }
    saveTrip();
    if (page === "行程手册") renderPlan();
}
function moveStop(i, step) {
    const j = i + step;
    if (j < 0 || j >= trip.ids.length) return;
    [trip.ids[i], trip.ids[j]] = [trip.ids[j], trip.ids[i]];
    saveTrip();
    renderPlan();
}
function stopList(ids) {
    return ids.map((id) => spots.find((s) => s.id === id)).filter(Boolean);
}
function buildPlan() {
    const preferred = preferences[trip.interest];
    const candidates = [
        ...new Set([...saved.filter((id) => preferred.includes(id)), ...preferred]),
    ];
    const chosen = [];
    for (const s of stopList(candidates)) {
        const minutes = 60 * (duration(stopList(chosen)) + s.hours) + trip.gap * chosen.length;
        if (minutes <= trip.budget * 60 && !conflict(chosen, s.id)) chosen.push(s.id);
    }
    if (!chosen.length) return toast("没有合适的组合，试试增加时间或换个主题");
    if (trip.ids.length && !confirm("用推荐组合替换当前行程？")) return;
    trip.ids = chosen;
    saveTrip();
    renderPlan();
}
function clock(minutes) {
    const pad = (value) => String(value).padStart(2, "0");
    const days = Math.floor(minutes / 1440);
    return (
        (days ? "+" + days + "日 " : "") +
        pad(Math.floor(minutes / 60) % 24) +
        ":" +
        pad(minutes % 60)
    );
}
function mapLink(spot) {
    const keyword = encodeURIComponent("诸暨 " + spot.title);
    return `<a target="_blank" rel="noopener noreferrer" href="https://uri.amap.com/search?keyword=${keyword}&amp;city=诸暨市">高德地图 ↗</a>`;
}
function renderPlan() {
    const list = stopList(trip.ids);
    const [h, m] = trip.start.split(":").map(Number);
    let time = h * 60 + m;
    const used = duration(list) * 60 + Math.max(0, list.length - 1) * trip.gap;
    const extra = used - trip.budget * 60;
    $("#timeline").innerHTML = list.length
        ? `
        <div class="row spread"><h3>${list.length} 站 · 游览 ${duration(list)} 小时</h3>
        <b>${extra > 0 ? "超出 " + extra : "剩余 " + -extra} 分钟</b></div>
        <progress max="${trip.budget * 60}" value="${used}" aria-label="行程时间用量"></progress>
        ${list
            .map((s, i) => {
                const from = time;
                time += s.hours * 60;
                const end = time;
                time += trip.gap;
                return `<section class="stop">
                <div class="thumb">${art(s)}</div>
                <div><b>${clock(from)} – ${clock(end)}</b>
                <h3>${esc(s.title)}</h3>${mapLink(s)}</div>
                <div class="actions">
                  <button ${i ? "" : "disabled"} aria-label="上移" onclick="moveStop(${i},-1)">↑</button>
                  <button ${i === list.length - 1 ? "disabled" : ""} aria-label="下移" onclick="moveStop(${i},1)">↓</button>
                  <button onclick="toggleStop(${s.id})">移除</button>
                </div>
            </section>`;
            })
            .join("")}
        <p>每次转场预留 ${trip.gap} 分钟。请用地图核对车程，另留用餐时间并确认开放安排。</p>
        <div class="row actions"><button class="on" onclick="window.print()">打印 / 存为 PDF</button>
        <button onclick="go('发现')">继续选点</button></div>`
        : `<h3>想怎么逛诸暨？</h3><p>选好偏好和时间，点「生成行程」。也可以从景点卡片或问答结果逐站加入。</p>
          <button onclick="go('发现')">去挑选景点 →</button>`;
}
function openPlanner(hours) {
    // 只给空行程预填时间，保留用户手动编辑过的路线。
    if (!trip.ids.length) {
        trip.budget = hours;
        saveTrip();
    }
    go("行程手册");
}
function planner() {
    function select(key, label, values, unit = "") {
        return `<label>${label}<select onchange="trip['${key}']=${unit ? "Number(this.value)" : "this.value"}; saveTrip();renderPlan()">
        ${values.map((value) => `<option value="${value}" ${trip[key] === value ? "selected" : ""}>${value}${unit}</option>`).join("")}</select></label>`;
    }
    main.innerHTML += `<p class="hint">按主题和可用时间选点，优先考虑同主题的收藏。行程暂存在当前标签页。</p>
        <div class="planner"><aside>
            ${select("interest", "旅行偏好", Object.keys(preferences))}
            <label>开始时间<input type="time" value="${trip.start}" onchange="this.value=this.value||trip.start;trip.start=this.value;saveTrip();renderPlan()"></label>
            ${select("budget", "可用时间", [4, 6, 8, 10], " 小时")}
            ${select("gap", "每次转场预留", [15, 30, 45, 60, 90], " 分钟")}
            <button class="on" onclick="buildPlan()">生成行程 →</button>
            <button onclick="weather()">查看三日天气 ↗</button>
            <small>按需连接 Open-Meteo，使用诸暨城区固定坐标。</small>
        </aside><article id="timeline"></article></div>`;
    renderPlan();
}
async function weather() {
    box(
        "诸暨 · 三日天气",
        '<div id="forecast" role="status">查询中…</div><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">天气数据 · Open-Meteo ↗</a>',
    );
    const out = $("#forecast");
    try {
        const response = await fetch(
            "https://api.open-meteo.com/v1/forecast?latitude=29.71&longitude=120.24&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FShanghai&forecast_days=3",
            { signal: AbortSignal.timeout(7000), referrerPolicy: "no-referrer" },
        );
        if (!response.ok) throw Error();
        const { daily } = await response.json();
        if (daily.time.length !== 3) throw Error();
        out.innerHTML =
            daily.time
                .map((date, i) => {
                    const low = daily.temperature_2m_min[i],
                        high = daily.temperature_2m_max[i],
                        rain = daily.precipitation_probability_max[i];
                    if (![low, high, rain].every(Number.isFinite)) throw Error();
                    return `<p><strong>${esc(date.slice(5))}</strong>　${low}–${high} °C　降水概率最高 ${rain}%</p>`;
                })
                .join("") + "<small>城区预报仅供参考，山区天气可能不同。</small>";
    } catch {
        out.textContent = "天气服务暂不可用，仍可离线安排行程。";
    }
}
