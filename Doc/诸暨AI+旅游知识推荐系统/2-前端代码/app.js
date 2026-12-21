const $ = (s) => document.querySelector(s),
    main = $("main"),
    modal = $("dialog");
let me = null,
    spots = [],
    saved = [],
    page = "发现",
    cat = "全部",
    word = "",
    timer;
const esc = (s) =>
    String(s)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
function toast(t) {
    clearTimeout(timer);
    $("#msg").textContent = t;
    timer = setTimeout(() => ($("#msg").textContent = ""), 3000);
}
async function api(path, method = "GET", data) {
    const r = await fetch("/api/" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    if (!r.ok) {
        if (path === "register" && r.status === 409)
            throw Error("用户名已存在，请换一个或直接登录");
        if (path === "register" && r.status === 400) throw Error("请检查用户名和密码格式");
        if (r.status === 401 && path !== "login" && path !== "me") {
            me = null;
            saved = [];
            resetChat();
            loadTrip();
            go("发现");
            login();
        }
        throw Error(
            {
                400: "请检查字段，来源须为 https 网页链接",
                401: "请检查账号和密码",
                403: "需要管理员权限",
                404: "记录已不存在，请刷新",
                409: "名称已存在",
            }[r.status] || "服务暂时不可用",
        );
    }
    const s = await r.text();
    return s ? JSON.parse(s) : null;
}
window.onunhandledrejection = (e) => toast(e.reason.message);
function box(title, html) {
    modal.innerHTML = `<div class="row spread"><h3>${title}</h3><button onclick="modal.close()">关闭</button></div><br>${html}`;
    modal.showModal();
}
function login(register = false, destination = page) {
    const title = register ? "注册浣江行" : "登录浣江行";
    box(
        title,
        `
        <form id="signin">
            <label for="username">用户名</label>
            <input id="username" name="name" autocomplete="username" required
                   maxlength="24" placeholder="请输入用户名">
            ${register ? "<small>3–24 个汉字、字母、数字或下划线</small>" : ""}
            <label for="password">密码</label>
            <input id="password" name="password" type="password" required
                   autocomplete="${register ? "new-password" : "current-password"}">
            ${
                register
                    ? `
                <small>至少 8 个字符，最多 72 字节。演示站请使用独立密码。</small>
                <label for="confirm">确认密码</label>
                <input id="confirm" type="password" name="confirmPassword"
                       autocomplete="new-password" required>`
                    : ""
            }
            <p id="auth-error" role="alert"></p>
            <button class="on" type="submit">${register ? "注册并登录" : "登录"}</button>
            <button type="button" id="switch-mode">
                ${register ? "已有账号？立即登录" : "还没有账号？免费注册"}
            </button>
        </form>
    `,
    );

    const form = $("#signin");
    const error = $("#auth-error");
    const submit = form.querySelector("[type=submit]");
    $("#username").focus();
    $("#switch-mode").onclick = () => login(!register, destination);

    form.onsubmit = async (event) => {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        data.name = data.name.trim();
        error.textContent = "";
        if (register) {
            if (!/^[一-龥A-Za-z0-9_]{3,24}$/.test(data.name)) {
                error.textContent = "用户名请使用 3–24 个汉字、字母、数字或下划线";
                return;
            }
            if (
                !data.password.trim() ||
                [...data.password].length < 8 ||
                new TextEncoder().encode(data.password).length > 72
            ) {
                error.textContent = "密码至少 8 个字符，最多 72 字节，不能全为空格";
                return;
            }
            if (data.password !== data.confirmPassword) {
                error.textContent = "两次密码输入不一致";
                return;
            }
        }
        submit.disabled = true;
        try {
            me = await api(register ? "register" : "login", "POST", data);
        } catch (err) {
            error.textContent = err.message;
            submit.disabled = false;
            return;
        }
        modal.close();
        resetChat();
        await refresh();
        await go(destination);
        toast(register ? "注册成功，已自动登录" : "登录成功");
    };
}
$("#register").onclick = () => login(true);
$("#auth").onclick = async () => {
    if (!me) return login();
    await api("logout", "POST");
    online = false;
    me = null;
    saved = [];
    resetChat();
    loadTrip();
    go("发现");
};
async function refresh() {
    spots = await api("spots");
    saved = me ? await api("saved") : [];
    loadTrip();
}
// 主题组合使用现有地点，删除条目后自动隐藏不完整的组合。
const collections = [
    { title: "初见诸暨", subtitle: "越地故事、瀑布与珍珠", ids: [2, 1, 3] },
    { title: "带孩子去观察", subtitle: "从湿地飞鸟到田间作物", ids: [4, 7] },
    { title: "逛马剑老街", subtitle: "看街巷，也读一读老牌匾", ids: [6, 12] },
];
let collection = null;
let hours = 0;

function duration(list) {
    // 十四都村的时长包含村内两处古建。
    const wholeVillage = list.some((spot) => spot.id === 5);
    return list.reduce(
        (sum, spot) => (wholeVillage && [15, 16].includes(spot.id) ? sum : sum + spot.hours),
        0,
    );
}

function chooseCollection(index) {
    collection = collection === index ? null : index;
    cat = "全部";
    word = "";
    hours = 0;
    go("发现");
    $("#themes").scrollIntoView({ block: "start" });
}

function themes() {
    return collections
        .map((item, index) => {
            if (!item.ids.every((id) => spots.some((spot) => spot.id === id))) return "";
            return `<button class="theme" aria-pressed="${collection === index}"
                    onclick="chooseCollection(${index})">
            <small>0${index + 1}　/　${item.ids.length} 处</small>
            <strong>${item.title}　${collection === index ? "×" : "↗"}</strong>
            <span>${item.subtitle}</span></button>`;
        })
        .join("");
}

// 4×4 图集按初始地点编号映射，管理员新增地点使用通用山水图。
function art(s) {
    if (s.id < 1 || s.id > 16) return '<div class="scene fallback"></div>';
    const i = s.id - 1;
    return `<div class="scene" style="--x:${((i % 4) * 100) / 3}%;--y:${(Math.floor(i / 4) * 100) / 3}%" role="img" aria-label="${esc(s.title)}主题插画"></div>`;
}

function card(s, manage = false) {
    const controls = manage
        ? `<button onclick="edit(${s.id})">编辑</button><button onclick="del(${s.id})">删除</button>`
        : `<button onclick="star(${s.id})">${saved.includes(s.id) ? "★ 已收藏" : "☆ 收藏"}</button>`;
    const tags = s.tags
        .split(/\s+/)
        .slice(0, 4)
        .map((tag) => `<span>${esc(tag)}</span>`)
        .join("");
    return `<article class="place" data-kind="${esc(s.category)}">
        <button class="cover" onclick="details(${s.id})" aria-label="查看${esc(s.title)}攻略">${art(s)}</button>
        <div class="row spread"><b>${esc(s.category)}</b><small>建议 ${s.hours} 小时</small></div>
        <h3>${esc(s.title)}</h3>
        <div class="tags">${tags}</div>
        <p>${esc(s.body.split("。")[0])}</p>
        <div class="row spread"><button class="detail" onclick="details(${s.id})">看攻略 →</button>${manage ? "" : planButton(s.id)}${controls}</div>
    </article>`;
}

function details(id) {
    const spot = spots.find((s) => s.id === id);
    if (!spot) return;
    box(
        esc(spot.title),
        `
        <div class="poster">${art(spot)}</div>
        <small>AI 主题插画 · 非实景照片</small><br>
        <b>${esc(spot.category)} · 建议 ${spot.hours} 小时</b>
        <p>${esc(spot.body)}</p>
        <div class="row spread">
            <a href="${esc(spot.link)}" target="_blank" rel="noopener noreferrer">资料来源 ↗</a>
            ${mapLink(spot)} ${planButton(id)}
            <button class="on" id="similar">找相似去处</button>
        </div>`,
    );
    $("#similar").onclick = () => {
        modal.close();
        collection = null;
        cat = spot.category;
        word = "";
        hours = 0;
        go("发现");
        $("#types").scrollIntoView();
    };
}

async function star(id) {
    if (!me) return login();
    await api("saved/" + id, saved.includes(id) ? "DELETE" : "PUT");
    saved = await api("saved");
    go(page);
}
function grid() {
    const list = spots.filter(
        (s) =>
            (cat === "全部" || s.category === cat) &&
            [s.title, s.tags, s.body].join(" ").includes(word),
    );
    const theme = collections[collection];
    const results = list.filter(
        (spot) => (!hours || spot.hours <= hours) && (!theme || theme.ids.includes(spot.id)),
    );
    if (theme) results.sort((a, b) => theme.ids.indexOf(a.id) - theme.ids.indexOf(b.id));
    $("#count").textContent = theme
        ? theme.title +
          " · " +
          results.length +
          " 处，游览约 " +
          duration(results) +
          " 小时（不含交通，非固定路线）"
        : "共 " + results.length + " 处";
    $("#cards").innerHTML = results.map((s) => card(s)).join("") || "没有匹配结果，请更换关键词。";
}
function picker() {
    $("#types").innerHTML = ["全部", "山水", "人文", "体验"]
        .map(
            (c) =>
                `<button class="${cat === c ? "on" : ""}" onclick="cat='${c}';picker();grid()">${c}</button>`,
        )
        .join("");
}
async function go(p) {
    if (!me && !["发现", "智能问答", "游览地图", "行程手册"].includes(p)) return login(false, p);
    if (page === "游览地图") closeAtlas();
    page = p;
    $("#register").hidden = !!me;
    const pages = [
        "发现",
        "智能问答",
        "游览地图",
        "行程手册",
        "我的收藏",
        "问答记录",
        ...(me?.role === "ADMIN" ? ["知识管理", "数据看板"] : []),
    ];
    $("nav").innerHTML = pages
        .map(
            (t) =>
                `<button class="${t === p ? "on" : ""}" onclick="go('${t}')">${t}${t === "行程手册" ? `<span id="trip-count">${trip.ids.length || ""}</span>` : ""}</button>`,
        )
        .join("");
    $("#auth").textContent = me ? me.name + " · 退出" : "登录";
    main.innerHTML = `<h2>${p}</h2>`;
    if (p === "游览地图") return showAtlas();
    if (p === "行程手册") return planner();
    if (p === "发现") {
        main.innerHTML = `<section class="hero"><small>浙江 · 诸暨　 /　 ZHUJI</small><h1>沿着浣江，慢游诸暨</h1>${questionForm(true)}</section>
            <section id="weather-bar" aria-label="诸暨城区天气" aria-live="polite"></section>
            <div class="themes" id="themes">${themes()}</div>
            <div class="row spread"><h2>目的地指南</h2><div class="row" id="types"></div>
                <div class="row filters">
                    <select aria-label="单站游览时长" onchange="hours=Number(this.value);grid()">
                        ${[0, 1, 2, 3].map((n) => `<option value="${n}" ${n === hours ? "selected" : ""}>${n ? "单站 ≤ " + n + " 小时" : "不限时长"}</option>`).join("")}
                    </select>
                    <input aria-label="筛选目的地" placeholder="筛选名称或关键词" value="${esc(word)}" oninput="word=this.value.trim();grid()">
                </div>
            </div>
            <small id="count" aria-live="polite"></small> <small>　·　AI 主题插画</small>
            <div class="grid" id="cards"></div>`;
        if ($("#weather-bar")) updateWeather();
        picker();
        grid();
        return;
    }

    if (p === "智能问答")
        main.innerHTML += `<section class="hero"><small>旅行助手　/　诸暨问答</small>${questionForm(false)}</section>
 ${me ? "" : '<p class="hint">游客可直接提问，登录后的新问答会保存到个人记录。</p>'}
 <div id="reply" aria-live="polite"></div>`;
    if (p === "智能问答") {
        $("#reply").innerHTML = conversation;
        saveTrip();
        if (conversation && !online) $("main input").placeholder = "继续问，例如「第二个怎么玩？」";
    }
    if (p === "我的收藏" || p === "知识管理") {
        let m = p === "知识管理",
            list = spots.filter((s) => m || saved.includes(s.id));
        main.innerHTML += m
            ? '<button class="on" onclick="edit()">＋ 新增知识</button>'
            : `<p>已选 ${list.length} 站，建议游览共 ${duration(list)} 小时（不含交通，十四都村已含村内两处古建）。</p>`;
        main.innerHTML +=
            '<div class="grid">' +
            (list.map((s) => card(s, m)).join("") || "暂无条目。") +
            "</div>";
    }
    if (p === "问答记录") {
        const rows = await api("history");
        if (page !== p) return;
        main.innerHTML +=
            "<p>最近 20 条 · 仅本人可见</p>" +
            (rows
                .map(
                    (r) =>
                        `<article><small>${esc(r.created.slice(0, 16).replace("T", " "))}　${esc(r.engine)}</small><h3>${esc(r.question)}</h3><p>${esc(r.answer)}</p></article><br>`,
                )
                .join("") || "暂时没有记录。");
    }
    if (p === "数据看板") {
        const stats = await api("stats");
        if (page !== p) return;
        main.innerHTML +=
            '<p>问答仅统计登录用户 · 每张图按本组最大值缩放</p><div class="grid">' +
            ["知识条数", "收藏次数", "问答次数"]
                .map((k) => {
                    const a = stats[k],
                        max = Math.max(1, ...a.map((x) => x.n));
                    return `<article><h3>${k} · ${a.reduce((sum, x) => sum + x.n, 0)}</h3>${a.map((x) => `<div class="row spread"><span>${esc(x.label)}</span><b>${x.n}</b></div><div class="bar"><i style="width:${(100 * x.n) / max}%"></i></div>`).join("") || "暂无数据"}</article>`;
                })
                .join("") +
            "</div>";
    }
}
let online = false;

function questionForm(home) {
    return `<form class="row" onsubmit="event.preventDefault();ask(this.q.value)">
            <input name="q" aria-label="旅行问题" required maxlength="200" placeholder="${home ? "想带孩子体验珍珠开蚌，去哪儿？" : "说说你喜欢的活动"}">
            <button>${home ? "问一问" : "发送"} →</button>
        </form>
        <div class="web-mode">
            <label><input type="checkbox" id="online" ${online ? "checked" : ""} onchange="setOnline(this.checked)">联网搜索</label>
            <span id="mode-note" aria-live="polite">${modeNote()}</span>
        </div>
        <div id="examples">${chips()}</div>`;
}

function modeNote() {
    return online ? "Tavily 搜索 · 本机总结，请勿填写隐私信息" : "仅使用本地资料";
}

function setOnline(value) {
    online = value;
    $("#mode-note").textContent = modeNote();
    $("#examples").innerHTML = chips();
    const input = $('main input[name="q"]');
    input.placeholder = online ? "例如，五泄风景区近期有闭园公告吗？" : "说说你喜欢的活动";
    if (page === "智能问答") {
        resetChat();
        $("#reply").replaceChildren();
    }
}

function webReferences(sources) {
    if (!sources?.length) return "";
    return `<section class="web-sources"><h3>网页来源 · ${sources.length}</h3>
        ${sources
            .map(
                (s, i) => `<div>
            <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">[${i + 1}] ${esc(s.title)} ↗</a>
            <small>${esc(new URL(s.url).hostname)}</small>
            <details><summary>网页摘录</summary><p>${esc(s.snippet)}</p></details>
        </div>`,
            )
            .join("")}
        <small>票价及开放时间以景区最新公告为准。</small></section>`;
}

function chips() {
    const examples = online
        ? ["五泄最近有闭园公告吗", "西施故里最新开放时间", "诸暨近期有哪些文旅活动"]
        : ["亲子研学去哪儿", "想徒步看瀑布", "哪里能逛古村", "诸暨最著名的几个景点"];
    return examples
        .map((t) => `<button class="chip" onclick="ask('${t}')">${t} ↗</button>`)
        .join("");
}
let previous = [];
let conversation = "";
let chatVersion = 0;

function resetChat() {
    chatVersion++;
    previous = [];
    conversation = "";
}

function references(hits) {
    return hits
        .map(
            ({ spot }, index) => `
        <section class="stop">
            <div class="thumb">${art(spot)}</div>
            <div><h3>[${index + 1}] ${esc(spot.title)}</h3>
                <a href="${esc(spot.link)}" target="_blank" rel="noopener noreferrer">资料来源 ↗</a>
                <button class="detail" onclick="details(${spot.id})">看攻略</button>
            </div>
            ${planButton(spot.id)}
        </section>`,
        )
        .join("");
}

async function ask(q) {
    if (!q.trim()) return toast("请输入问题");
    if (page !== "智能问答") resetChat();
    const version = ++chatVersion;
    await go("智能问答");
    const el = $("#reply");
    const input = $("main input");
    input.value = q;
    el.textContent = online ? "正在搜索网页并整理来源，请稍候…" : "正在查找资料，请稍候…";
    try {
        const r = await api("ask", "POST", { text: q, previous: online ? [] : previous, online });
        if (version !== chatVersion) return;
        const last = conversation.split("<!--earlier-->")[0];
        previous = r.hits.map((h) => h.spot.id);
        const follow = previous.length
            ? `<div class="row">
            <button onclick="ask('第一个怎么玩')">详看第一处</button>
            ${previous.length > 1 ? `<button onclick="ask('其中哪个最省时')">哪个最省时？</button>` : ""}
            <button onclick="ask('换一批')">换一批</button>
        </div>`
            : "";
        const live = /天气|气温|会下雨|下雨吗/.test(q)
            ? '<button onclick="weather()">查诸暨三日天气 ↗</button>'
            : "";
        const routeAction = /行程|一日游|半日游|玩一天|玩半天|路线/.test(q)
            ? `<button class="on" onclick="openPlanner(${/半日|半天/.test(q) ? 4 : 8})">按时间排行程 →</button>`
            : "";
        conversation = `<article><small>${esc(q)}</small><b>${esc(r.engine)}</b>
            <p>${esc(r.answer)}</p>${webReferences(r.sources)}${live}${routeAction}${references(r.hits)}</article>
            <!--earlier--><div class="row spread">${follow}
            <button onclick="resetChat();go('智能问答')">新对话</button></div>
            ${last ? `<details><summary>上一轮问答</summary>${last}</details>` : ""}`;
        if (page !== "智能问答") return;
        $("#reply").innerHTML = conversation;
        saveTrip();
        if (input.value === q && (!online || r.sources?.length)) input.value = "";
        input.placeholder = online ? "输入完整问题，单独搜索网页" : "接着问，或输入新问题";
    } catch (e) {
        if (version === chatVersion) el.textContent = e.message;
    }
}
async function del(id) {
    if (confirm("删除该条知识及对应收藏？")) {
        await api("spots/" + id, "DELETE");
        await refresh();
        go(page);
    }
}
function edit(id) {
    const s = spots.find((x) => x.id === id) || {};
    box(
        id ? "编辑知识" : "新增知识",
        `<form id="editor"><input name="title" maxlength="40" placeholder="名称" required><select name="category"><option>人文</option><option>山水</option><option>体验</option></select><input name="tags" maxlength="100" placeholder="标签，以空格分隔" required><label>建议小时数　<input name="hours" type="number" min="1" max="12" value="2" required></label><textarea name="body" maxlength="800" placeholder="景点介绍" required></textarea><input name="link" type="url" maxlength="500" required placeholder="https:// 来源网页"><button class="on">保存</button></form>`,
    );
    let f = $("#editor");
    for (let k in s) if (k !== "id") f.elements[k].value = s[k];
    f.onsubmit = async (e) => {
        e.preventDefault();
        await api(
            "spots" + (id ? "/" + id : ""),
            id ? "PUT" : "POST",
            Object.fromEntries(new FormData(f)),
        );
        modal.close();
        await refresh();
        go(page);
    };
}
(async () => {
    try {
        me = await api("me");
    } catch {}
    await refresh();
    go(page);
})();
