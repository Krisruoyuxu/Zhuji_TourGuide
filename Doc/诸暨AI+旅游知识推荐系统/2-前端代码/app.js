const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog');
let me=null,spots=[],saved=[],page='发现',cat='全部',word='',timer;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function toast(t){clearTimeout(timer);$('#msg').textContent=t;timer=setTimeout(()=>$('#msg').textContent='',3000)}
async function api(path,method='GET',data){
 const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 if(!r.ok){
  if(r.status===401&&path!=='login'&&path!=='me'){me=null;saved=[];go('发现');login()}
  throw Error(({400:'请检查字段，来源须为 https 网页链接',401:'请检查账号和密码',403:'需要管理员权限',404:'记录已不存在，请刷新',409:'名称已存在'})[r.status]||'服务暂时不可用')
 }
 const s=await r.text();return s?JSON.parse(s):null
}
window.onunhandledrejection=e=>toast(e.reason.message);
function box(title,html){
 modal.innerHTML=`<div class="row spread"><h3>${title}</h3><button onclick="modal.close()">关闭</button></div><br>${html}`;
 modal.showModal()
}
function login(pending=''){
 box('登录浣江行',`<form id="signin"><label>账号</label><input name="name" required value="guest"><label>密码</label><input name="password" required type="password"><button class="on">登录</button><small>演示用户　guest / Trip@826</small></form>`);
 $('#signin').onsubmit=async e=>{e.preventDefault();me=await api('login','POST',Object.fromEntries(new FormData(e.target)));modal.close();await refresh();if(pending)ask(pending);else go(page)}
}
$('#auth').onclick=async()=>{if(!me)return login();await api('logout','POST');me=null;saved=[];go('发现')};
async function refresh(){spots=await api('spots');saved=me?await api('saved'):[]}
function card(s,manage=false){
 return `<article><div class="row spread"><b>${esc(s.category)}</b><small>建议 ${s.hours} 小时</small></div><h3>${esc(s.title)}</h3><small>${esc(s.tags)}</small><p>${esc(s.body)}</p><div class="row spread"><a href="${esc(s.link)}" target="_blank" rel="noopener noreferrer">资料来源 ↗</a>${manage?`<button onclick="edit(${s.id})">编辑</button><button onclick="del(${s.id})">删除</button>`:`<button onclick="star(${s.id})">${saved.includes(s.id)?'★ 已收藏':'☆ 收藏'}</button>`}</div></article>`
}
async function star(id){
 if(!me)return login();
 await api('saved/'+id,saved.includes(id)?'DELETE':'PUT');saved=await api('saved');go(page)
}
function grid(){
 const list=spots.filter(s=>(cat==='全部'||s.category===cat)&&[s.title,s.tags,s.body].join(' ').includes(word));
 $('#cards').innerHTML=list.map(s=>card(s)).join('')||'没有匹配结果，请更换关键词。'
}
function picker(){
 $('#types').innerHTML=['全部','山水','人文','体验'].map(c=>`<button class="${cat===c?'on':''}" onclick="cat='${c}';picker();grid()">${c}</button>`).join('')
}
async function go(p){
 page=p;
 const pages=['发现','智能问答','我的收藏','问答记录',...(me?.role==='ADMIN'?['知识管理','数据看板']:[])];
 $('nav').innerHTML=pages.map(t=>`<button class="${t===p?'on':''}" onclick="go('${t}')">${t}</button>`).join('');
 $('#auth').textContent=me?me.name+' · 退出':'登录';
 main.innerHTML=`<h2>${p}</h2>`;
 if(p==='发现'){
 main.innerHTML=`<section class="hero"><small>浙江 · 诸暨　 /　 ZHUJI</small><h1>沿着浣江，慢游诸暨</h1><form class="row" onsubmit="event.preventDefault();ask(this.q.value)"><input name="q" required maxlength="200" placeholder="想带孩子体验珍珠开蚌，去哪儿？"><button>问一问 →</button></form>${chips()}</section><div class="row spread"><h2>目的地指南</h2><div class="row" id="types"></div><input placeholder="筛选名称或关键词" value="${esc(word)}" oninput="word=this.value.trim();grid()"></div><div class="grid" id="cards"></div>`;picker();grid();return
 }
 if(!me){main.innerHTML+='<p>登录后可使用此功能。</p>';return login()}
 if(p==='智能问答')main.innerHTML+=`<section class="hero"><small>旅行助手　/　按资料推荐</small><form class="row" onsubmit="event.preventDefault();ask(this.q.value)"><input name="q" required maxlength="200" placeholder="说说你喜欢的活动"><button>发送 →</button></form>${chips()}</section><div id="reply"></div>`;
 if(p==='我的收藏'||p==='知识管理'){
 let m=p==='知识管理',list=spots.filter(s=>m||saved.includes(s.id));
 main.innerHTML+=m?'<button class="on" onclick="edit()">＋ 新增知识</button>':`<p>已选 ${list.length} 站，建议游览共 ${list.reduce((a,b)=>a+b.hours,0)} 小时（不含交通）。</p>`;
 main.innerHTML+='<div class="grid">'+(list.map(s=>card(s,m)).join('')||'暂无条目。')+'</div>'
 }
 if(p==='问答记录'){
 const rows=await api('history');if(page!==p)return;
 main.innerHTML+='<p>最近 20 条 · 仅本人可见</p>'+(rows.map(r=>`<article><small>${esc(r.created.slice(0,16).replace('T',' '))}　${esc(r.engine)}</small><h3>${esc(r.question)}</h3><p>${esc(r.answer)}</p></article><br>`).join('')||'暂时没有记录。')
 }
 if(p==='数据看板'){
 const stats=await api('stats');if(page!==p)return;
 main.innerHTML+='<p>全站汇总 · 每张图按本组最大值缩放</p><div class="grid">'+['知识条数','收藏次数','问答次数'].map(k=>{
 const a=stats[k],max=Math.max(1,...a.map(x=>x.n));
 return `<article><h3>${k} · ${a.reduce((sum,x)=>sum+x.n,0)}</h3>${a.map(x=>`<div class="row spread"><span>${esc(x.label)}</span><b>${x.n}</b></div><div class="bar"><i style="width:${100*x.n/max}%"></i></div>`).join('')||'暂无数据'}</article>`
 }).join('')+'</div>'
 }
}
function chips(){return ['亲子研学去哪儿','想徒步看瀑布','哪里能逛古村'].map(t=>`<button class="chip" onclick="ask('${t}')">${t} ↗</button>`).join('')}
async function ask(q){
 if(!q.trim())return toast('请输入问题');
 if(!me){page='智能问答';login(q);return}
 await go('智能问答');const el=$('#reply');$('main input').value=q;el.textContent='正在查找资料，请稍候…';
 try{
 const r=await api('ask','POST',{text:q});
 el.innerHTML=`<article><b>${esc(r.engine)}</b><p>${esc(r.answer)}</p></article><br>`+(r.hits.length?'<h3>参考资料</h3>'+r.hits.map((h,i)=>`<div>[${i+1}] <a href="${esc(h.spot.link)}" target="_blank" rel="noopener noreferrer">${esc(h.spot.title)} ↗</a>　匹配分 ${h.score}<p>${esc(h.spot.body)}</p></div>`).join(''):'')
 }catch(e){el.textContent=e.message}
}
async function del(id){if(confirm('删除该条知识及对应收藏？')){await api('spots/'+id,'DELETE');await refresh();go(page)}}
function edit(id){
 const s=spots.find(x=>x.id===id)||{};
 box(id?'编辑知识':'新增知识',`<form id="editor"><input name="title" maxlength="40" placeholder="名称" required><select name="category"><option>人文</option><option>山水</option><option>体验</option></select><input name="tags" maxlength="100" placeholder="标签，以空格分隔" required><label>建议小时数　<input name="hours" type="number" min="1" max="12" value="2" required></label><textarea name="body" maxlength="800" placeholder="景点介绍" required></textarea><input name="link" type="url" maxlength="500" required placeholder="https:// 来源网页"><button class="on">保存</button></form>`);
 let f=$('#editor');for(let k in s)if(k!=='id')f.elements[k].value=s[k];
 f.onsubmit=async e=>{e.preventDefault();await api('spots'+(id?'/'+id:''),id?'PUT':'POST',Object.fromEntries(new FormData(f)));modal.close();await refresh();go(page)}
}
(async()=>{try{me=await api('me')}catch{}await refresh();go(page)})();
