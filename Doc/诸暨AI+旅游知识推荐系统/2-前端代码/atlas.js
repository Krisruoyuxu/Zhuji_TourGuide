// WGS84 纬度、经度、参考位置。镇级地标只展示片区，不推断具体入口。
const wuxieTown = [29.693242, 120.080522, "五泄镇", true];
const majianTown = [29.726872, 119.987205, "马剑镇", true];
const atlasPoints = new Map([
    ["五泄风景区", [29.706928, 120.046175, "五泄南门"]],
    ["西施故里旅游区", [29.699572, 120.235619, "西施故里"]],
    ["山下湖珍珠小镇", [29.842190, 120.351702, "华东国际珠宝城"]],
    ["白塔湖国家湿地公园", [29.885968, 120.359333, "白塔湖"]],
    ["米果果小镇", [29.822646, 120.357085, "米果果"]],
    ["大唐袜艺小镇", [29.696393, 120.160501, "袜艺小镇停车场"]],
    ["斗岩风景区", [29.613960, 120.144576, "斗岩风景区公交站"]],
    ["香榧森林公园", [29.705603, 120.497554, "香榧森林公园"]],
    ["枫桥经验陈列馆", [29.800438, 120.415586, "枫桥镇", true]],
    ["马剑老街", majianTown],
    ["马剑戴氏宗祠", majianTown],
    ["时空马剑谷世界", majianTown],
    ["红枫岭营地", wuxieTown],
    ["十四都村", wuxieTown],
    ["藏绿古建筑群", wuxieTown],
    ["十四都周氏宗祠", wuxieTown],
]);

let atlasFilter, atlasSelection, atlasMap, pins, road, roadRequest;
let lastRoute = 0;
const pointOf = s => atlasPoints.get(s.title);
const latLng = point => point.slice(0, 2);

function closeAtlas() {
    busStops = [];
    pickedPin = pickingStop = null;
    roadRequest?.abort();
    atlasMap?.remove();
    atlasMap = pins = road = roadRequest = null;
}

function showAtlas() {
    atlasFilter = trip.ids.length ? "我的路线" : "全部";
    atlasSelection = trip.ids[0];
    main.innerHTML = `
        <div class="row spread"><h2>游览地图</h2>
            <div class="row"><button onclick="fitAtlas()">全览</button>
            <button class="on" onclick="go('行程手册')">编辑行程 →</button></div>
        </div>
        <details id="transit"><summary>公交出行　<small>酒店出发 · 添加途经点 · 分段查公交</small></summary><div id="bus-editor"></div></details>
        <div class="row atlas-tabs"></div>
        <div class="atlas-layout">
            <div>
                <div class="atlas-canvas" aria-label="诸暨街道地图"></div>
                <div id="tiles" role="status"></div>
                <div id="roads" role="status"></div>
                <p class="hint">点选标记或下方清单查看景点。数字表示行程站序，× 表示同片区景点数。虚线仅示意顺序。</p>
            </div>
            <div id="atlas-detail" aria-live="polite"></div>
        </div>
        <div id="atlas-list"></div>`;
    atlasMap = L.map($(".atlas-canvas"), {
        minZoom: 8, maxZoom: 18, zoomSnap: 0.25,
        maxBounds: [[28.9,119.0],[30.6,121.4]],
    });
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    });
    const status = $("#tiles");
    status.textContent = "正在加载街道地图…";
    tiles.on("tileload", () => {
        if (!status.querySelector("button")) status.textContent = "";
    });
    tiles.on("tileerror", () => {
        status.innerHTML = '部分街道图未加载，仍可使用景点清单。 <button>重试</button>';
        status.querySelector("button").onclick = () => {
            status.textContent = "";
            tiles.redraw();
        };
    });
    tiles.addTo(atlasMap);
    L.control.scale({imperial:false}).addTo(atlasMap);
    pins = L.layerGroup().addTo(atlasMap);
    setupTransit();
    refreshAtlas();
}

function atlasSpots() {
    return atlasFilter === "我的路线" ? stopList(trip.ids)
        : spots.filter(s => atlasFilter === "全部" || atlasFilter === s.category);
}

function fitAtlas() {
    const points = atlasSpots().map(pointOf).filter(Boolean).map(latLng);
    if (!points.length) return atlasMap.setView([29.73, 120.24], 11);
    const bounds = L.latLngBounds(points);
    if (road) bounds.extend(road.getBounds());
    atlasMap.fitBounds(bounds, {padding:[52,64], maxZoom:14, animate:false});
}

function drawPins(list, selected) {
    pins.clearLayers();
    const groups = new Map();
    for (const spot of list) {
        const point = pointOf(spot);
        if (!point) continue;
        if (!groups.has(point)) groups.set(point, []);
        groups.get(point).push(spot);
    }
    for (const [point, group] of groups) {
        const active = group.includes(selected);
        const spot = active ? selected : group[0];
        const order = trip.ids.indexOf(spot.id) + 1;
        const label = group.length > 1 ? "×" + group.length : order || spot.category[0];
        const icon = L.divIcon({
            className: "atlas-marker", iconSize:[32,32], iconAnchor:[16,36],
            html: `<div class="atlas-pin ${active ? "active" : ""}"><span>${esc(label)}</span></div>`,
        });
        const marker = L.marker(latLng(point), {
            icon, title: point[2], zIndexOffset: active ? 1000 : 0, riseOnHover:true,
        }).addTo(pins);
        marker.getElement().dataset.point = spot.id;
        marker.getElement().setAttribute("aria-label", point[2]);
        marker.bindTooltip(point[2] + (point[3] ? "片区" : ""), {
            permanent:active, direction:"top", offset:[0,-36],
        });
        marker.on("click", () => selectPoint(spot.id));
        marker.getElement().onkeydown = event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                selectPoint(spot.id);
                document.querySelector(`[data-point="${spot.id}"]`)?.focus();
            }
        };
    }
}

function refreshAtlas(keepView = false) {
    const route = atlasFilter === "我的路线";
    const list = atlasSpots();
    const selected = list.find(s => s.id === atlasSelection) || list[0];
    atlasSelection = selected?.id;
    const points = list.map(pointOf);
    const location = selected && pointOf(selected);
    const nearby = location ? list.filter(s => pointOf(s) === location) : [];
    $(".atlas-tabs").innerHTML = ["全部", "山水", "人文", "体验", "我的路线"]
        .map(label => `<button aria-pressed="${atlasFilter === label}"
            onclick="atlasFilter='${label}'; refreshAtlas()">${label}${label === "我的路线" ? " · " + trip.ids.length : ""}</button>`).join("");
    if (!keepView) {
        roadRequest?.abort();
        roadRequest = null;
        road?.remove();
        road = null;
        $("#roads").textContent = "";
        if (route && list.length >= 2) prepareRoad(points);
        fitAtlas();
    }
    drawPins(list, selected);
    $("#atlas-detail").innerHTML = selected ? `
        <div class="poster">${art(selected)}</div>
        <small>${esc(selected.category)} · 建议 ${selected.hours} 小时 · AI 插画</small>
        <div class="hint">${location ? (location[3] ? "仅定位到片区 · " : "参考位置 · ") + location[2] : "位置待核实"}</div>
        <div id="atlas-group" class="row">${nearby.length > 1 ? nearby.map(s => `<button class="${s === selected ? "on" : ""}" onclick="selectPoint(${s.id})">${esc(s.title)}</button>`).join("") : ""}</div>
        <h3>${esc(selected.title)}</h3><p>${esc(selected.body)}</p>
        <div class="row">${planButton(selected.id)} ${mapLink(selected)}
        <button onclick="busDestination(${selected.id})">公交到这里</button>
        <button onclick="details(${selected.id})">详情</button></div>`
        : `<h3>暂时没有景点</h3><p>切换到「全部」，点选景点后按「＋ 行程」添加第一站。</p>`;
    $("#atlas-list").innerHTML = `<h3>${route ? "游览顺序" : "景点清单"} · ${list.length} 处</h3>
        <div class="row">${list.map((s, i) => `<button aria-pressed="${selected.id === s.id}"
        onclick="selectPoint(${s.id}, true)">${route ? i + 1 + ". " : ""}${esc(s.title)}${points[i] ? "" : " · 未标注"}</button>`).join("")}</div>`;
}

function selectPoint(id, fromList = false) {
    atlasSelection = id;
    refreshAtlas(true);
    const point = pointOf(spots.find(s => s.id === id));
    if (point) {
        atlasMap.setView(latLng(point), fromList ? Math.max(14, atlasMap.getZoom()) : atlasMap.getZoom(), {animate:false});
    }
    if (fromList) $(".atlas-canvas").scrollIntoView({block:"center"});
}

function prepareRoad(points) {
    const legs = [];
    points.forEach((p, i) => {
        if (p && points[i-1]) legs.push([latLng(points[i-1]), latLng(p)]);
    });
    if (legs.length) {
        road = L.polyline(legs, {color:"#ae502c", weight:3, dashArray:"6 7"}).addTo(atlasMap);
    }
    const panel = $("#roads");
    if (points.some(p => !p || p[3])) {
        panel.textContent = "部分站点缺少准确位置，请用高德地图核对后出行。";
        return;
    }
    panel.innerHTML = `<button class="on">计算驾车路线</button>
        <small>将站点坐标发送至 <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">OSRM · FOSSGIS</a> ·
        <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">地图纠错</a></small>
        <div></div>`;
    panel.querySelector("button").onclick = () => calculateRoad(points, panel);
}

async function calculateRoad(points, panel) {
    const result = panel.querySelector("div");
    const button = panel.querySelector("button");
    if (Date.now() - lastRoute < 1100) return;
    lastRoute = Date.now();
    button.disabled = true;
    result.textContent = "正在查询道路…";
    const controller = new AbortController();
    roadRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
        const coords = points.map(([lat, lon]) => lon + "," + lat).join(";");
        const response = await fetch("https://routing.openstreetmap.de/routed-car/route/v1/driving/" +
            coords + "?overview=full&geometries=geojson", {signal:controller.signal});
        if (!response.ok) throw Error();
        const data = await response.json();
        if (controller !== roadRequest) return;
        const path = data.routes?.[0];
        if (!path || !path.geometry?.coordinates?.length || data.waypoints.some(w => w.distance > 1000)) throw Error();
        const layer = L.geoJSON(path.geometry, {style:{color:"#1469c4", weight:5}});
        road?.remove();
        road = layer.addTo(atlasMap);
        fitAtlas();
        result.textContent = `驾车约 ${(path.distance/1000).toFixed(1)} 公里 · ${Math.ceil(path.duration/60)} 分钟（不含实时路况及游览时间）`;
        button.hidden = true;
    } catch {
        if (controller === roadRequest) result.textContent = "未能获取可靠路线，虚线只表示顺序。请重试或用高德核对。";
    } finally {
        clearTimeout(timeout);
        button.disabled = false;
    }
}
