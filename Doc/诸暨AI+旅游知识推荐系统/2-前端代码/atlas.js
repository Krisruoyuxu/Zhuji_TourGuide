// 手绘示意图的百分比位置。按名称匹配，防止管理员替换景点后沿用旧位置。
const atlasPoints = new Map([
    ["马剑老街", [13, 43, "马剑老街"]],
    ["马剑戴氏宗祠", [14, 57, "戴氏宗祠"]],
    ["时空马剑谷世界", [14, 28, "马剑谷"]],
    ["五泄风景区", [35, 35, "五泄"]],
    ["红枫岭营地", [33, 19, "红枫岭"]],
    ["十四都村", [36, 50, "十四都"]],
    ["藏绿古建筑群", [33, 65, "藏绿古建"]],
    ["十四都周氏宗祠", [28, 80, "周氏宗祠"]],
    ["大唐袜艺小镇", [52, 72, "大唐"]],
    ["斗岩风景区", [47, 90, "斗岩"]],
    ["西施故里旅游区", [60, 56, "西施故里"]],
    ["白塔湖国家湿地公园", [68, 10, "白塔湖"]],
    ["山下湖珍珠小镇", [64, 25, "珍珠小镇"]],
    ["米果果小镇", [61, 40, "米果果"]],
    ["枫桥经验陈列馆", [85, 34, "枫桥"]],
    ["香榧森林公园", [85, 66, "香榧林"]],
]);

let atlasFilter = "全部";
let atlasSelection;

function showAtlas() {
    atlasFilter = trip.ids.length ? "我的路线" : "全部";
    atlasSelection = trip.ids[0];
    main.innerHTML = `
        <div class="row spread"><h2>游览地图</h2>
            <button class="on" onclick="go('行程手册')">编辑行程 →</button>
        </div>
        <div class="row atlas-tabs"></div>
        <div class="atlas-layout">
            <div>
                <div class="atlas-canvas" role="group" aria-label="诸暨景点分布示意图"></div>
                <p class="hint">点选地名查看景点。位置为片区示意，虚线仅表示游览顺序，请用高德核对实际路线。</p>
            </div>
            <div id="atlas-detail" aria-live="polite"></div>
        </div>
        <div id="atlas-list"></div>`;
    refreshAtlas();
}

function refreshAtlas() {
    const route = atlasFilter === "我的路线";
    const list = route ? stopList(trip.ids)
        : spots.filter(s => atlasFilter === "全部" || atlasFilter === s.category);
    const selected = list.find(s => s.id === atlasSelection) || list[0];
    atlasSelection = selected?.id;

    $(".atlas-tabs").innerHTML = ["全部", "山水", "人文", "体验", "我的路线"]
        .map(label => `<button aria-pressed="${atlasFilter === label}"
            onclick="atlasFilter='${label}'; refreshAtlas()">${label}${label === "我的路线" ? " · " + trip.ids.length : ""}</button>`).join("");

    // 只连接相邻且都有位置的两站，未知地点仍保留在下方清单中。
    const points = list.map(s => atlasPoints.get(s.title));
    const legs = route ? points.map((point, i) => {
        const prev = points[i - 1];
        if (!point || !prev) return "";
        return `<line x1="${prev[0]}%" y1="${prev[1]}%" x2="${point[0]}%" y2="${point[1]}%"/>`;
    }).join("") : "";
    $(".atlas-canvas").innerHTML = `<svg aria-hidden="true">${legs}</svg>` +
        list.map((s, i) => {
            if (!points[i]) return "";
            const [x, y, name] = points[i];
            const order = trip.ids.indexOf(s.id) + 1;
            return `<button style="left:${x}%;top:${y}%" data-point="${s.id}"
                aria-label="${order ? '第' + order + '站 ' : ''}${esc(s.title)}"
                aria-pressed="${selected.id === s.id}" onclick="selectPoint(${s.id})">
                ${order ? '<b>' + order + '</b>' : ''}${name}</button>`;
        }).join("");

    $("#atlas-detail").innerHTML = selected ? `
        <div class="poster">${art(selected)}</div>
        <small>${esc(selected.category)} · 建议 ${selected.hours} 小时 · AI 插画</small>
        <h3>${esc(selected.title)}</h3><p>${esc(selected.body)}</p>
        <div class="row">${planButton(selected.id)} ${mapLink(selected)}
        <button onclick="details(${selected.id})">详情</button></div>`
        : `<h3>暂时没有景点</h3><p>切换到「全部」，点选景点后按「＋ 行程」添加第一站。</p>`;
    $("#atlas-list").innerHTML = `<h3>${route ? "游览顺序" : "景点清单"} · ${list.length} 处</h3>
        <div class="row">${list.map((s, i) => `<button aria-pressed="${selected.id === s.id}"
        onclick="selectPoint(${s.id}, true)">${route ? i + 1 + ". " : ""}${esc(s.title)}${points[i] ? "" : " · 未标注"}</button>`).join("")}</div>`;
}

function selectPoint(id, fromList = false) {
    atlasSelection = id;
    refreshAtlas();
    const point = document.querySelector(`[data-point="${id}"]`);
    point?.focus({ preventScroll: true });
    if (fromList || !point) $("#atlas-detail").scrollIntoView({ block: "nearest" });
}
