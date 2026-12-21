// 公交草稿仅在当前地图页面有效，不写入账号、行程或浏览器存储。
let busStops = [];
let pickingStop = null;
let pickedPin = null;

function setupTransit() {
    pickedPin = pickingStop = null;
    busStops = [];
    $("#transit").ontoggle = event => {
        if (event.target.open && !busStops.length) importStops();
        if (!event.target.open) cancelPick();
    };
    atlasMap.on("click", ({latlng}) => {
        if (!pickingStop) return;
        const {lat, lng} = latlng;
        pickingStop.name = `地图选点 (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        pickingStop.coords = [lat, lng];
        renderBus();
        openTransit();
    });
}

function openTransit() {
    $("#transit").open = true;
    $("#transit").scrollIntoView({block:"start"});
}

function importStops() {
    const names = stopList(trip.ids).map(s => s.title);
    if (!names.length) names.push(spots.find(s => s.id === atlasSelection)?.title || "");
    if (names.length === 1) names.unshift("");
    busStops = names.map(name => ({name}));
    renderBus();
}

function busDestination(id) {
    if (!busStops.length) busStops = [{name:""}, {name:""}];
    busStops[busStops.length - 1] = {name:spots.find(s => s.id === id).title};
    renderBus();
    openTransit();
}

function cancelPick() {
    pickingStop = null;
    $(".atlas-canvas")?.classList.remove("picking");
    $("#pick-tip")?.remove();
}

function startPick(index) {
    cancelPick();
    pickingStop = busStops[index];
    const canvas = $(".atlas-canvas");
    canvas.classList.add("picking");
    canvas.insertAdjacentHTML("beforebegin", `<div id="pick-tip" class="row spread">
        缩放后点地图空白处设置${stopLabel(index)}<button onclick="cancelPick()">取消选点</button></div>`);
    canvas.scrollIntoView({block:"center"});
}

function stopLabel(i) {
    if (i === 0) return "起点";
    if (i === busStops.length - 1) return "终点";
    return "途经 " + i;
}

function renderBus() {
    pickedPin?.remove();
    pickedPin = L.layerGroup().addTo(atlasMap);
    busStops.forEach((stop, i) => {
        if (stop.coords) L.circleMarker(stop.coords, {radius:9, weight:4, color:"#b84a26", fillOpacity:0.7, interactive:false})
            .bindTooltip(stopLabel(i), {permanent:true}).addTo(pickedPin);
    });
    cancelPick();
    $("#bus-editor").innerHTML = `
        <div class="row bus-tools">
            <button onclick="importStops()">重新导入行程</button>
            <button onclick="busStops.reverse();renderBus()">反转顺序</button>
            <button onclick="busStops.unshift({name:''});renderBus()">＋ 出发地</button>
            <button onclick="busStops.splice(-1,0,{name:''});renderBus()">＋ 途经点</button>
        </div>
        <datalist id="bus-options">${spots.map(s => `<option value="${esc(s.title)}"></option>`).join("")}</datalist>
        ${busStops.map((stop, i) => `
            <div class="bus-stop">
                <label for="stop-${i}">${stopLabel(i)}</label>
                <input id="stop-${i}" list="bus-options" maxlength="100" autocomplete="off"
                    placeholder="输入酒店全名、地址或选择景点" value="${esc(stop.name)}">
                <button onclick="startPick(${i})">选点</button>
                ${busStops.length > 2 ? `<button aria-label="删除${stopLabel(i)}" onclick="busStops.splice(${i},1);renderBus()">×</button>` : ""}
            </div>`).join("")}
        <p class="hint">输入地点全名可在百度地图确认同名地点。地图选点或已定位景点可直接查看高德公交。查询时仅向对应地图发送所选段的地点。</p>
        <button class="on" onclick="planTransit()">生成分段路线 →</button>
        <div id="bus-result" aria-live="polite"></div>`;
    document.querySelectorAll(".bus-stop input").forEach((input, i) => {
        input.oninput = () => {
            if (busStops[i].coords) pickedPin.eachLayer(layer => {
                if (layer.getTooltip().getContent() === stopLabel(i)) pickedPin.removeLayer(layer);
            });
            busStops[i] = {name:input.value};
            cancelPick();
            $("#bus-result").replaceChildren();
        };
        input.onkeydown = event => {
            if (event.key === "Enter" && !event.isComposing) planTransit();
        };
    });
}

// 地图选点为 WGS84。高德使用 GCJ-02，经度在前，百度按 WGS84 纬度在前。
function resolveStop(stop) {
    const name = stop.name.trim();
    const point = atlasPoints.get(name);
    if (stop.coords) return {name, coords:stop.coords, label:"地图选点"};
    if (!point || point[3]) return {name};
    return {name, coords:latLng(point), label:point[2]};
}

function baiduStop(stop) {
    return stop.coords ? "latlng:" + stop.coords.join(",") + "|name:" + stop.label : stop.name;
}

function amapStop(stop) {
    const [lat, lon] = stop.coords;
    const pos = coordtransform.wgs84togcj02(lon, lat);
    return pos.map(n => n.toFixed(6)).join(",") + "," + encodeURIComponent(stop.label);
}

function planTransit() {
    cancelPick();
    const result = $("#bus-result");
    const stops = busStops.map(resolveStop);
    for (let i = 0; i < stops.length; i++) {
        if (!stops[i].name || stops[i].name === stops[i-1]?.name) {
            result.textContent = !stops[i].name ? "请填写" + stopLabel(i) : "相邻地点不能相同，请修改" + stopLabel(i);
            $("#stop-" + i).focus();
            return;
        }
    }
    result.innerHTML = `<h3>分段查询 · ${stops.length-1} 段</h3>
        <p class="hint">各段独立查询，游览后请重新核对班次和末班车。分段时间不含中途停留。</p>
        <div class="bus-legs"></div><div id="bus-view"></div>`;
    stops.slice(1).forEach((to, i) => {
        const from = stops[i];
        const params = new URLSearchParams({
            origin:baiduStop(from), destination:baiduStop(to), region:"诸暨市",
            coord_type:"wgs84", mode:"transit", output:"html", src:"webapp.huanjiang.zhuji",
        });
        const leg = document.createElement("div");
        leg.className = "row bus-leg";
        leg.innerHTML = `<b>${i+1}　${esc(from.name)} → ${esc(to.name)}</b>
            <a target="_blank" rel="noopener noreferrer" href="https://api.map.baidu.com/direction?${esc(params)}">百度公交 ↗</a>`;
        if (from.coords && to.coords) {
            const button = document.createElement("button");
            button.textContent = "查看高德公交";
            button.onclick = () => showBus(from, to, i);
            leg.append(button);
        } else {
            leg.insertAdjacentHTML("beforeend", "<small>按名称查找 · 选点后可用高德</small>");
        }
        $(".bus-legs").append(leg);
    });
    result.scrollIntoView({block:"nearest"});
}

function showBus(from, to, i) {
    const view = $("#bus-view");
    const pair = `from=${amapStop(from)}&to=${amapStop(to)}&src=huanjiang`;
    view.innerHTML = `<div class="row spread"><b>第 ${i+1} 段 · ${esc(from.label)} → ${esc(to.label)}</b>
        <select aria-label="公交偏好"><option value="0">推荐路线</option>
        <option value="2">少换乘</option><option value="3">少步行</option></select>
        <a target="_blank" rel="noopener noreferrer">打开高德 ↗</a></div>
        <small>如内嵌页面没有显示线路，请打开高德或百度公交核实。</small>
        <iframe title="高德公交换乘方案" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
    const select = view.querySelector("select");
    select.onchange = () => {
        const policy = select.value;
        const uriPolicy = {0:0, 2:1, 3:2}[policy];
        view.querySelector("a").href = `https://uri.amap.com/navigation?${pair}&mode=bus&policy=${uriPolicy}`;
        view.querySelector("iframe").src = `https://www.amap.com/ssr/embed/dir?${pair}&type=bus&platform=pc&policy=${policy}`;
    };
    select.onchange();
    view.scrollIntoView({block:"start"});
}
