const $=i=>document.getElementById(i);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const label=p=>p.f?`${p.f}층 ${p.n}`:p.n;
let DATA={floors:{},places:[]},floor=3,pick=null,from="in",extra=[],memos=[],voted={};
// 주소 끝에 ?test 를 붙여서 열면 기록을 남기지 않는다(시험용)
const API=window.API_URL||"",TEST=/[?&]test\b/.test(location.search);
try{from=localStorage.getItem("from")||"in"}catch(e){}

/* 검색 */
const CHO="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const norm=s=>s.toLowerCase().normalize("NFC").replace(/[\s·,.()~\-_/]/g,"");
const cho=s=>[...s].map(c=>{const k=c.charCodeAt(0)-0xac00;return k>=0&&k<11172?CHO[Math.floor(k/588)]:c}).join("");
const jamo=s=>s.normalize("NFD");
function dist(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){const r=[i];for(let j=1;j<=b.length;j++)r[j]=Math.min(p[j]+1,r[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=r}return p[b.length]}
const names=p=>[p.n,...p.a,...extra.filter(x=>x.f===p.f&&x.n===p.n).map(x=>x.a)];
function score(p,q){
 const isCho=/^[ㄱ-ㅎ]+$/.test(q);let s=0;
 names(p).forEach((n,i)=>{const t=norm(n),h=isCho?cho(t):jamo(t),k=isCho?q:jamo(q);
  const v=h===k?100:h.startsWith(k)?80:h.includes(k)?60:!isCho&&t.length>1&&q.includes(t)?40:0;s=Math.max(s,v?v-(i?3:0):0)});
 return s;
}
function search(raw){
 let q=norm(raw),fl=null;if(!q)return{list:[],near:false};
 const m=q.match(/^(?:본관)?([1-8])층(.+)$/);
 const run=(k,f,min=1)=>DATA.places.map(p=>[score(p,k),p]).filter(x=>x[0]>=min&&(!f||x[1].f===f)).sort((a,b)=>b[0]-a[0]||(a[1].f||9)-(b[1].f||9)).map(x=>x[1]);
 let list=run(q,null,50);
 if(!list.length&&m)list=run(m[2],+m[1]);
 if(!list.length)list=run(q);
 if(list.length)return{list,near:false};
 const k=jamo(q);
 list=DATA.places.map(p=>[Math.min(...names(p).map(n=>{const t=jamo(norm(n));return dist(k,t)/Math.max(k.length,t.length)})),p]).filter(x=>x[0]<=.34).sort((a,b)=>a[0]-b[0]).slice(0,5).map(x=>x[1]);
 return{list,near:true};
}

/* 가는 길 */
const ROUTE={
 girl:{t:"여자 생활관",f:6,s:"생활관 5층에서 구름다리(여자)를 건너. 거기가 본관 6층이야."},
 boy:{t:"남자 생활관",f:4,s:"생활관 2층에서 연결통로(남자)로 나와 급식실을 지나. 거기가 본관 4층이야."},
 in:{t:"본관 안",f:null}};
function steps(p){
 const r=ROUTE[from]||ROUTE.in,s=[];
 if(from==="boy"&&p.n==="급식실")return["생활관 2층에서 연결통로(남자)로 나오면 본관에 들어가기 전에 급식실이 있어."];
 if(from==="boy"&&p.n==="연결통로(남자)")return["생활관 2층에서 바로 이어져."];
 if(from==="girl"&&p.n==="구름다리(여자)")return["생활관 5층에서 바로 이어져."];
 const to=Math.min(p.f,7);
 if(r.f){s.push(r.s);const d=to-r.f;s.push(d?`계단이나 엘리베이터로 ${Math.abs(d)}층 ${d>0?"올라가":"내려가"}. 본관 ${to}층이야.`:"층은 그대로야.")}
 else s.push(`본관 ${to}층으로 가.`);
 if(p.n==="보건실")s.push("생활관 쪽 통로로 나가. 보건실은 본관 건물 밖에 있어.");
 else if(p.f===8)s.push("7층 도서관에 들어가서 한 층 더 올라가.");
 else s.push(`${p.w}에서 찾아.${beside(p)}`);
 return s;
}
function beside(p){
 if(!p.b.length)return"";
 const near=(DATA.floors[p.f]?.rooms||[]).filter(r=>r[0]&&r[0]!==p.n&&!/계단/.test(r[0])).filter(r=>p.b.some(b=>{
  const gx=Math.max(b[0],r[1])-Math.min(b[0]+b[2],r[1]+r[3]),gy=Math.max(b[1],r[2])-Math.min(b[1]+b[3],r[2]+r[4]);
  return(gx<=4&&gy<-5)||(gy<=4&&gx<-5)})).map(r=>r[0]);
 const u=[...new Set(near)].slice(0,3);return u.length?` 바로 옆은 ${u.join(", ")}.`:"";
}
function trap(p){
 const m=p.n.match(/^([AB])(\d)\d\d$/);
 if(m&&+m[2]!==p.f)return`호수가 ${m[2]}로 시작해도 ${m[2]}층이 아니야. 본관 ${p.f}층이야.`;
 return"";
}

/* 화면 */
function fit(t,w,h){
 const c=[...t],ws=t.split(" ");let best={fs:0,lines:[t]};
 for(let n=1;n<=Math.min(4,c.length);n++){const k=Math.ceil(c.length/n),lines=ws.length===n?ws:Array.from({length:Math.ceil(c.length/k)},(_,i)=>c.slice(i*k,i*k+k).join("").trim());
  const wide=x=>[...x].reduce((a,q)=>a+(/[\x00-\x7f]/.test(q)?.62:1),0),fs=Math.min(11,w/(Math.max(...lines.map(wide))+.4),h/(lines.length*1.15+.2));
  if(fs>best.fs+.4)best={fs,lines};if(best.fs>=7)break}
 return best;
}
function drawMap(){
 const g=DATA.floors[floor];if(!g)return;
 const on=pick&&pick.f===floor?pick:null,hit=r=>on&&on.b.some(b=>b.every((v,i)=>v===r[i+1]));
 const R=(c,[x,y,w,h],x2="")=>`<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" ${x2}/>`;
 let s=g.gone.map(b=>R("gone",b)).join("")+g.cor.map(b=>R("cor",b)).join("");
 g.rooms.forEach((r,i)=>{const[n,x,y,w,h]=r,k=hit(r)?" hit":"",f=fit(n,w,h);
  s+=R("rm"+k,[x,y,w,h],`data-i="${i}"`)+(n?`<text class="t${k}" style="font-size:${f.fs.toFixed(1)}px">${f.lines.map((t,j)=>`<tspan x="${x+w/2}" y="${(y+h/2+(j-(f.lines.length-1)/2)*f.fs*1.15).toFixed(1)}">${esc(t)}</tspan>`).join("")}</text>`:"")});
 (g.lab||[]).forEach(([t,x,y])=>{s+=`<text class="lb" x="${x}" y="${y}">${esc(t)}</text>`});
 if(floor===3||floor===7)s+=`<text class="lb" x="297" y="305">↑ ${floor===3?"생활관 1층 · 식당 · 보건실":"생활관"} 방향</text>`;
 $("map").innerHTML=s;
 $("fl").innerHTML=Object.keys(DATA.floors).map(f=>`<button data-f="${f}" aria-pressed="${+f===floor}" aria-label="본관 ${f}층">${f}</button>`).join("");
 $("cap").textContent=on?`본관 ${floor}층, 주황색으로 표시한 곳: ${on.n}`:`본관 ${floor}층. 방을 누르면 정보가 나와.`;
 if(on&&!on.b.length)$("cap").textContent=`${on.n}은 지도에 자리를 표시할 수 없어. 위쪽 화살표 방향이야.`;
}
const row=p=>`<li><button data-p="${esc(p.id)}"><i${p.fl?` class="sm"`:""}>${p.fl||p.f+"층"}</i><span><b>${esc(p.n)}</b><small>${esc(p.w)}${p.q?" · 확인 중":""}</small></span></button></li>`;
function drawList(){
 const raw=$("q").value.trim(),L=$("left");
 if(!raw){const ps=DATA.places.filter(p=>p.f===floor);L.innerHTML=`<h2 style="margin:0 0 6px;font-size:22px">본관 ${floor}층에 있는 곳</h2><ul class="res">${ps.map(row).join("")}</ul>`;return}
 const r=search(raw);
 L.innerHTML=r.list.length?`${r.near?`<p style="margin:0">“${esc(raw)}”는 없어. 혹시 이거야?</p>`:""}<ul class="res">${r.list.slice(0,20).map(row).join("")}</ul>`
  :`<p style="margin:0;font-size:18px;font-weight:600">“${esc(raw)}”는 아직 등록이 안 됐어.</p><p class="mute">다른 이름으로 찾아보거나 층을 눌러서 지도를 봐. 검색을 끝내면 이 이름이 기록돼서 나중에 추가할 수 있어.</p>`;
}
/* 한 기기에서 한 번만 묻는 질문. 기기에는 "물어봤다"는 표시만 남긴다 */
const EASE={easy:"쉬웠어",same:"비슷해",hard:"더 어려웠어"};
let askAt=null,askEnd="";
function askOnce(id){if(TEST){askAt=id;askEnd="";return}try{if(localStorage.getItem("asked"))return;localStorage.setItem("asked","1")}catch(e){if(askEnd)return}askAt=id;askEnd=""}
function askBox(p){
 if(askAt!==p.id)return"";
 if(askEnd)return`<p class="mute" role="status">${askEnd}</p>`;
 return`<div class="ask" role="group" aria-labelledby="aq"><p id="aq" tabindex="-1">이 사이트 없이 찾을 때보다 쉬웠어?</p><div class="seg">${Object.entries(EASE).map(([k,t])=>`<button data-e="${k}">${t}</button>`).join("")}<button data-e="skip" class="skip">건너뛰기</button></div></div>`;
}
function drawPick(){
 const p=pick,al=names(p).slice(1),ms=memos.filter(m=>m.p===p.id),tr=trap(p);
 $("left").innerHTML=`<button id="back">← 목록으로</button>
 <div class="sign" style="margin-top:12px"><h2>${esc(p.n)}</h2>${p.f?`<div class="num" aria-hidden="true">${p.f}</div>`:""}
 <p class="at">${p.f?`본관 ${p.f}층 · `:""}${esc(p.w)}</p><p class="mute">${al.length?"다른 이름: "+esc(al.join(", ")):""}</p></div>
 ${p.q?`<p class="note"><span class="tag">확인 중</span> ${esc(p.q)}</p>`:""}${tr?`<p class="note">${esc(tr)}</p>`:""}
 ${p.s?`<section><h3>${p.b.length||p.q?"어디야":"층마다 있는 교실"}</h3><ul class="plain">${p.s.map(x=>`<li>${esc(x)}</li>`).join("")}</ul><p class="mute">${esc(p.m)}</p></section>`:`<section><h3>가는 길</h3><div class="seg" role="group" aria-label="출발하는 곳">${Object.entries(ROUTE).map(([k,r])=>`<button data-from="${k}" aria-pressed="${k===from}">${r.t}</button>`).join("")}</div>
 <ol>${steps(p).map(s=>`<li>${esc(s)}</li>`).join("")}</ol>${from!=="in"&&p.f<=3?`<p class="mute">생활관 1층도 본관 3층으로 이어져.</p>`:""}</section>`}
 <section><h3>찾았어?</h3><div class="seg">${voted[p.id]?`<span>${voted[p.id]==="ok"?"다행이다. 기록했어.":"알려줘서 고마워. 기록했어."}</span>`:`<button data-v="ok">찾았어</button><button data-v="no">못 찾았어</button>`}</div>${askBox(p)}</section>
 <section><h3>선배들 메모</h3>${ms.length?ms.map(m=>`<p class="memo">${esc(m.t)}</p>`).join(""):`<p class="mute" style="margin:0">아직 메모가 없어.</p>`}
 <form id="mf" style="margin-top:12px;display:grid;gap:8px"><label for="mt">여기서 겪은 팁 남기기</label><p class="mute" style="margin:0">내년 18기가 덜 헤매게, 네가 아는 걸 한 줄 남겨줘.</p><textarea id="mt" rows="2" maxlength="150" placeholder="이름, 호실, 학번은 쓰지 마."></textarea><button>메모 보내기</button><p id="say" role="status" style="margin:0"></p></form></section>`;
}
function show(){document.body.dataset.v=pick||$("q").value.trim()?"find":"browse";pick?drawPick():drawList();drawMap()}
function open(id,q){const p=DATA.places.find(x=>x.id===id);if(!p)return;logSearch(q??$("q").value,1);pick=p;floor=p.f||floor;show();if(innerWidth<=820)$("left").scrollIntoView({block:"start"})}

/* 기록: 날짜, 검색어, 결과, 버튼 값만 남긴다. 누가 했는지는 남기지 않는다 */
let lastQ="",idle;
// 글자만 보내는 요청이라 구글 시트 쪽에서 따로 허용하지 않아도 된다
const post=d=>fetch(API,{method:"POST",body:JSON.stringify(d),credentials:"omit",keepalive:true}).then(r=>r.json());
const log=d=>{if(API&&!TEST)post(d).catch(()=>{})};
function logSearch(q,n){q=q.trim().slice(0,40);if(!q||q===lastQ)return;lastQ=q;log({k:"s",q,n})}

document.addEventListener("click",e=>{
 const b=e.target.closest("button,[data-i]");if(!b)return;const d=b.dataset;
 if(d.p)open(d.p);
 else if(d.ex){$("q").value=d.ex;pick=null;const r=search(d.ex);logSearch(d.ex,r.near?0:r.list.length);r.list.length===1?open(r.list[0].id):show()}
 else if(d.f){floor=+d.f;if(pick||!$("q").value){pick=null;$("q").value=""}show()}
 else if(d.i!==undefined){const r=DATA.floors[floor].rooms[d.i],p=DATA.places.find(p=>p.f===floor&&p.n===r[0]&&p.b.some(x=>x.every((v,i)=>v===r[i+1])));if(p){pick=p;show()}}
 else if(b.id==="back"){pick=null;show()}
 else if(d.from){from=d.from;try{localStorage.setItem("from",from)}catch(e){}drawPick()}
 else if(d.v){voted[pick.id]=d.v;log({k:d.v,p:label(pick),q:$("q").value.trim().slice(0,40)});askOnce(pick.id);drawPick();if(!askEnd)$("aq")?.focus({preventScroll:true})}
 else if(d.e){if(d.e!=="skip")log({k:d.e});askEnd=d.e==="skip"?"건너뛰었어.":"고마워. 이름 없이 기록했어.";drawPick()}
});
$("q").addEventListener("input",()=>{pick=null;const r=search($("q").value);if(r.list[0]&&!r.near)floor=r.list[0].f;show();
 clearTimeout(idle);const q=$("q").value;if(q.trim()&&(r.near||!r.list.length))idle=setTimeout(()=>{if($("q").value===q&&!/[ㄱ-ㅎㅏ-ㅣ]$/.test(q))logSearch(q,0)},2500)});
$("q").addEventListener("keydown",e=>{if(e.key!=="Enter"||e.isComposing)return;const r=search($("q").value);logSearch($("q").value,r.near?0:r.list.length);if(r.list.length&&!r.near)open(r.list[0].id)});
document.addEventListener("submit",async e=>{
 e.preventDefault();if(e.target.id!=="mf")return;const t=$("mt").value.trim(),say=$("say");
 if(!t){say.textContent="내용을 적어줘.";return}
 if(/\d{4,}|\d{3}-\d/.test(t)){say.textContent="학번이나 전화번호 같은 숫자는 빼줘.";return}
 if(!API){say.textContent="지금은 저장이 연결되지 않아서 보낼 수 없어.";return}
 say.textContent="보내는 중…";const r=await post({k:"memo",id:pick.id,p:label(pick),t}).catch(()=>null);
 if(!r?.ok)say.textContent=r?.why||"보내지 못했어. 잠시 뒤에 다시 해줘.";else{$("mt").value="";say.textContent="보냈어. 확인을 거친 뒤에 보여."}
});

/* 시작 */
$("ex").innerHTML=["움파","A105","3대강","도서관","보건실"].map(x=>`<button data-ex="${x}">${x}</button>`).join("");
(async()=>{
 try{const r=await fetch("data.json");if(!r.ok)throw 0;DATA=await r.json()}catch(e){$("left").textContent="장소 목록을 불러오지 못했어. 새로고침해줘.";return}
 show();
 if(!API)return;
 // 승인된 메모와 시트에 추가한 별칭. 못 불러와도 검색은 그대로 된다
 try{const r=await(await fetch(API,{credentials:"omit"})).json();extra=r.alias||[];memos=r.memos||[];
  if(pick){if(!$("mt")?.value)drawPick()}else if($("q").value)drawList()}catch(e){}
})();
