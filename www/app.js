/* Uni/27 planner. Data lives in data.js (SCHOOLS, EVENTS, DOCS, GROUPS, GLOBAL_STEPS, FEES, FX). Everything is saved on the phone. */
"use strict";

/* ---------- Dates ---------- */
const MN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const MNL=["January","February","March","April","May","June","July","August","September","October","November","December"];
const pad=n=>String(n).padStart(2,"0");
const parts=d=>d.split("-").map(Number);
const dn=d=>{const[y,m,a]=parts(d);return Math.floor(Date.UTC(y,m-1,a||1)/864e5)};
const iso=dt=>`${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`;
const today=()=>iso(new Date());
const left=d=>dn(d)-dn(today());
const fmt=d=>{const[y,m,a]=parts(d);return a?`${a} ${MN[m-1]}`:MN[m-1]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sortDate=e=>e.approx?e.d+"-28":e.d;

/* ---------- State ---------- */
const KEY="uni27-v1";
const defaults=()=>({status:{cuhksz:"sent",tsukuba:"working",nagoya:"working",kyushu:"working"},
  done:{"d:act":1,"d:ielts":1,"d:cv":1,"d:awards":1},doneAt:{},view:"today",school:null,filter:"open",budget:50,cursor:0,cal:null,calDay:null});
let S;
try{S=Object.assign(defaults(),JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){S=defaults()}
const save=()=>localStorage.setItem(KEY,JSON.stringify(S));
let party=false,partyT=null,toast=null,toastT=null,sheet=null;

/* ---------- Model ---------- */
const SENT=["sent","interview","offer","no"];
const STATUS=[["none","Not yet"],["working","Working"],["sent","Sent"],["interview","Interview"],["offer","Offer"],["no","No offer"],["dropped","Removed"]];
const SBY=Object.fromEntries(SCHOOLS.map(s=>[s.id,s]));
const st=id=>S.status[id]||"none";
const isSent=id=>SENT.includes(st(id));
const isDone=k=>!!S.done[k];
const active=()=>SCHOOLS.filter(s=>st(s.id)!=="dropped");
const evs=id=>EVENTS.filter(e=>e.s===id);
const appClose=id=>{const e=evs(id).find(x=>x.app);return e&&!e.approx?e.d:null};
function nextClose(id){return evs(id).filter(e=>e.k==="close"&&left(sortDate(e))>=0).sort((a,b)=>dn(sortDate(a))-dn(sortDate(b)))[0]||null}
function schoolSteps(s){const ac=appClose(s.id);return s.steps.filter(x=>!(isSent(s.id)&&ac&&x.due&&dn(x.due)<=dn(ac))).map(x=>({...x,key:`s:${s.id}:${x.id}`,s}))}
function collectItems(s){return s.collect.map(c=>c.d?{key:"d:"+c.d,t:DOCS[c.d].t,n:c.n||DOCS[c.d].n,doc:c.d,s}:{key:`c:${s.id}:${c.id}`,t:c.t,n:c.n,s})}
function allSteps(){return [...active().flatMap(schoolSteps),...GLOBAL_STEPS.map(x=>({...x,key:"g:"+x.id,s:null}))]}
function schoolProgress(s){const it=[...collectItems(s),...schoolSteps(s)];return it.length?it.filter(i=>isDone(i.key)).length/it.length:1}
function queue(){return allSteps().filter(x=>!isDone(x.key)&&x.due&&left(x.due)>=-2).sort((a,b)=>dn(a.due)-dn(b.due))}
function overdue(){return allSteps().filter(x=>!isDone(x.key)&&x.due&&left(x.due)<-2).sort((a,b)=>dn(b.due)-dn(a.due))}
const doneToday=()=>Object.values(S.doneAt).filter(d=>d===today()).length;

function tick(key){
  const on=!isDone(key);
  if(on){S.done[key]=1;S.doneAt[key]=today()}else{delete S.done[key];delete S.doneAt[key]}
  save();
  if(on){party=true;clearTimeout(partyT);partyT=setTimeout(()=>{party=false;render()},1500);
    showToast("Ticked off. Nice work.",()=>{delete S.done[key];delete S.doneAt[key];save();render()});
    if(navigator.vibrate)navigator.vibrate(18)}
  render();
}
function showToast(msg,undo){toast={msg,undo};clearTimeout(toastT);toastT=setTimeout(()=>{toast=null;render()},4000)}

/* ---------- Tora, the tiger cub ---------- */
const CUB=[".oo......oo.",".oooooooooo.","oodooddoodoo","oooooooooooo","owwEowwoEwwo","owwwwppwwwwo","dowwwMMwwwod",".owwwwwwwwo.","..oowwwwoo..","...oooooo..."];
function cub(mood,scale){
  const C={o:"#F2853A",d:"#0A1633",w:"#FBF3CF",p:"#E86A8A",".":"transparent"};let h="";
  CUB.forEach((row,y)=>row.split("").forEach((ch,x)=>{let c=C[ch]||"transparent";
    if(ch==="E")c=mood==="sleepy"?"#FBF3CF":"#0A1633";
    if(mood==="sleepy"&&y===4&&[2,3,8,9].includes(x))c="#0A1633";
    if(ch==="M")c=mood==="worried"?"#0A1633":"#FBF3CF";
    if((mood==="happy"||mood==="party")&&((y===6&&(x===4||x===7))||(y===7&&(x===5||x===6))))c="#0A1633";
    if(mood==="worried"&&x===11&&(y===2||y===3))c="#5FB8FF";
    h+=`<i style="background:${c}"></i>`}));
  return `<div class="cub bob" role="img" aria-label="Tora the tiger cub, feeling ${mood}">${h}</div>`;
}
function toraSays(cur){
  const h=new Date().getHours(),nd=doneToday();
  if(party)return["party",["Yes! One less thing.","Ticked! Tora is proud of you.","Done. Keep that streak going."][nd%3]];
  if(h>=23||h<5)return["sleepy","It's late. Sleep is part of the plan too."];
  if(!cur)return["happy","Nothing due. Enjoy the quiet, you earned it."];
  const d=left(cur.due),who=cur.s?cur.s.short.toUpperCase():"YOU";
  if(d<0)return["worried",`This one slipped past ${fmt(cur.due)}. Do it now or mark it done.`];
  if(d<=2)return["worried",`${d===0?"Today":d===1?"1 day":d+" days"} on ${who}. Breathe, one step at a time.`];
  if(nd>=3)return["happy",`${nd} done today. You're on a roll.`];
  return["happy",`Next up: ${cur.t}. You've got this.`];
}

/* ---------- Icons ---------- */
const IC={
 today:'<svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="6" height="6"/><rect x="7" y="0" width="2" height="3"/><rect x="7" y="13" width="2" height="3"/><rect x="0" y="7" width="3" height="2"/><rect x="13" y="7" width="3" height="2"/></svg>',
 schools:'<svg width="20" height="18" viewBox="0 0 18 16" fill="currentColor" aria-hidden="true"><rect x="0" y="14" width="18" height="2"/><rect x="2" y="6" width="2" height="7"/><rect x="8" y="6" width="2" height="7"/><rect x="14" y="6" width="2" height="7"/><path d="M9 0 18 5H0z"/></svg>',
 dates:'<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="3" width="14" height="12" rx="2"/><path d="M1 7h14M5 0v4M11 0v4"/></svg>',
 docs:'<svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="0" y="1" width="4" height="4" rx="1"/><rect x="6" y="2" width="10" height="2"/><rect x="0" y="6" width="4" height="4" rx="1"/><rect x="6" y="7" width="10" height="2"/><rect x="0" y="11" width="4" height="4" rx="1"/><rect x="6" y="12" width="10" height="2"/></svg>',
 money:'<svg width="22" height="18" viewBox="0 0 18 14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="1" y="1" width="16" height="12" rx="2"/><circle cx="9" cy="7" r="2" fill="currentColor"/></svg>',
 search:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
 back:'<svg width="22" height="20" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4 3 9l5 5"/><path d="M3 9h11a5 5 0 0 1 0 10h-3"/></svg>',
 check:'<svg width="20" height="20" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11.5 9 16 18 6"/></svg>',
 next:'<svg width="14" height="14" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M5 3v14l11-7z"/></svg>',
 left:'<svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M15 3v14L4 10z"/></svg>'
};
const TABS=[["today","Today"],["schools","Schools"],["dates","Dates"],["docs","Docs"],["money","Money"]];

/* ---------- Shared bits ---------- */
const CHAP={today:["01","今日"],schools:["02","大学"],school:["02","大学"],dates:["03","暦"],docs:["04","書類"],money:["05","予算"]};
const topBar=(leftHtml)=>`<div class="top">${leftHtml||`<span style="display:flex;align-items:center"><span class="logo">UNI//27</span><span class="chap">${CHAP[S.view][0]}<b>${CHAP[S.view][1]}</b></span></span>`}<div style="display:flex;gap:8px">
 <button class="icon" data-act="search" aria-label="Search">${IC.search}</button>
 <button class="avatar r50" data-act="menu" aria-label="Backup and settings">C</button></div></div>`;
const dock=()=>`<nav class="dock" style="view-transition-name:dock">${TABS.map(([k,l])=>`<a href="#" data-go="${k}" class="${(S.view===k||(k==="schools"&&S.view==="school"))?"on":""}" ${(S.view===k||(k==="schools"&&S.view==="school"))?'style="view-transition-name:dock-on"':""}>${IC[k]}<span>${l}</span></a>`).join("")}</nav>`;
function dueText(x){if(!x.due)return["",""];const n=left(x.due);
  if(n<0)return[x.aim?"Was "+fmt(x.due):"Overdue","var(--hot)"];
  const t=n===0?"Today":n===1?"Tomorrow":n<=14?n+" days":fmt(x.due);
  return[x.aim&&n>1?"Aim "+t:t,n<=2?"var(--hot)":"var(--mint)"]}
function tickRow(i,showSchool){
  const d=isDone(i.key),[dt,dc]=dueText(i);
  return `<button class="pill ${d?"done":""}" data-tick="${esc(i.key)}" aria-pressed="${d}">
   ${d?'<span class="hanko sm" aria-hidden="true">済</span>':'<span style="width:24px;height:24px;border-radius:50%;flex:none;box-shadow:inset 0 0 0 3px #4A74C9"></span>'}
   <span class="grow"><b>${esc(i.t)}</b>${(i.n||showSchool)?`<small>${showSchool&&i.s?esc(i.s.short)+". ":""}${esc(i.n||"")}</small>`:""}</span>
   ${dt?`<span class="due" style="color:${dc}">${dt}</span>`:""}</button>`}

/* ---------- Today ---------- */
function vToday(){
  const q=queue();if(S.cursor>=q.length)S.cursor=0;
  const cur=q[S.cursor]||null,[mood,msg]=toraSays(cur);
  let hero;
  if(cur){
    const d=left(cur.due),hot=d<=2,pct=Math.max(4,Math.min(100,100-d/30*100));
    const code=cur.s?cur.s.short.toUpperCase().slice(0,8):"YOU",tag=cur.s?cur.s.ic.toUpperCase():"ME";
    const big=d<0?"!":d===0?"0":String(d),unit=d<0?"LATE":d===0?"TODAY":d===1?"DAY":"DAYS";
    hero=`<div style="display:flex;gap:16px">
      <div class="cover ${hot?"alive":""}">
       <div class="grain" style="position:absolute;inset:0"></div>
       <div class="mtn" style="background:linear-gradient(180deg,#F6F1D8 0 12%,#6FC7BE 22%,#2E5FB8 55%,#16307A 100%)"></div>
       <div class="mtn d50" style="opacity:.7"></div>
       <div style="position:absolute;left:0;right:0;bottom:-20px;height:60px;border-radius:50% 50% 0 0;background:#0E1F52"></div>
       <div class="cloud" style="top:70px;width:70px"></div><div class="cloud" style="top:82px;width:48px;height:5px"></div>
       <div class="code">${esc(code)}</div><div class="tag">${esc(tag)}</div>
      </div>
      <div style="flex:1;min-width:0;display:flex;flex-direction:column">
       <div class="label" style="color:var(--mintL)">Now playing · ${S.cursor+1} / ${q.length}</div>
       <div style="font-weight:900;font-size:20px;line-height:1.1;margin-top:6px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(cur.t)}</div>
       <div style="margin-top:auto;display:flex;align-items:baseline;gap:6px"><span class="px" style="font-size:48px;line-height:.85;color:${hot?"var(--hot)":"var(--cream)"}">${big}</span><span style="font-weight:800;font-size:13px">${unit}</span></div>
      </div></div>
     <div class="inset" style="margin-top:16px;padding:12px">
      <div style="display:flex;align-items:center;gap:10px" class="px"><span style="font-size:12px">TODAY</span>
       <span class="bar" style="flex:1;overflow:visible"><i class="${hot?"r50":"g50"}" style="width:${pct}%"></i><span style="position:absolute;top:-6px;left:${pct}%;width:20px;height:20px;margin-left:-10px;border-radius:50%;background:linear-gradient(#FBF3CF,#A9BCE0);box-shadow:0 2px 0 #000"></span></span>
       <span style="font-size:12px">${fmt(cur.due).toUpperCase()}</span></div>
      ${cur.n?`<div style="font-size:13px;color:var(--muted);margin-top:10px;line-height:1.35">${esc(cur.n)}</div>`:""}
      <div style="display:flex;gap:10px;margin-top:12px">
       <button class="btn primary" style="flex:1" data-tick="${esc(cur.key)}">${IC.check}Mark done</button>
       <button class="btn ghost" style="width:104px" data-act="next">Next ${IC.next}</button></div></div>`;
  }else hero=`<div style="text-align:center;padding:24px 8px"><div class="px" style="font-size:28px">ALL CLEAR</div><div class="sub" style="margin:8px 0 0">No dated tasks left. Check Docs for anything to collect.</div></div>`;
  const stamp=party?'<span class="hanko big" aria-hidden="true">済</span>':"";
  const sparks=party?`<div aria-hidden="true" style="position:absolute;left:86px;top:86px;width:0;height:0;z-index:3">${Array.from({length:12},(_,k)=>`<span class="spk" style="--a:${k*30}deg;background:${["#F2853A","#8FE3CF","#FBF3CF","#6FC7BE"][k%4]}"></span>`).join("")}</div>`:"";
  const list=q.slice(0,10).map((t,k)=>{const[dt,dc]=dueText(t);return `<button class="pill ${k===S.cursor?"on":""}" data-pick="${k}">
     ${k===S.cursor?'<span class="eq"><i></i><i></i><i></i></span>':""}<span class="grow"><b>${esc(t.t)}</b><small>${t.s?esc(t.s.short):"You"}</small></span><span class="due" style="color:${dc}">${dt}</span></button>`}).join("");
  const O=overdue(),od=O.length?`<button class="pill" data-act="od" style="margin-top:6px;background:transparent;box-shadow:inset 0 0 0 2px var(--hot)"><span class="grow"><b style="color:var(--hot)">Missed or not ticked (${O.length})</b><small>Older tasks. Tick the ones you already did, or ignore them.</small></span>${S.showOd?"Hide":"Show"}</button>`+(S.showOd?O.map(i=>tickRow(i,true)).join(""):""):"";
  return `${topBar()}
   <div class="panel hero" style="margin:12px 16px 0;padding:20px;position:relative;flex:none;view-transition-name:hero">${stamp}${sparks}${hero}</div>
   <div class="panel scroll" style="margin:16px 16px 10px;padding:16px;flex:1;min-height:0;display:flex;flex-direction:column;gap:10px">
    <div class="inset" style="flex:none;padding:10px 12px;display:flex;gap:12px;align-items:center">${cub(mood)}<div class="bubble pop">${esc(msg)}</div></div>
    <div class="lrow"><span class="label">Up next</span><span class="kumo" aria-hidden="true"><i></i><i></i><i></i></span></div>${list||'<div class="sub">Nothing queued.</div>'}${od}</div>${dock()}`;
}

/* ---------- Schools ---------- */
function vSchools(){
  const F=[["open","Open"],["sent","Sent"],["all","All"],["cheap","Under 50M"]];
  const rows=active().filter(s=>S.filter==="all"||(S.filter==="open"&&!isSent(s.id))||(S.filter==="sent"&&isSent(s.id))||(S.filter==="cheap"&&s.m!=null&&s.m<50))
   .map(s=>({s,nc:nextClose(s.id)})).sort((a,b)=>(a.nc?dn(sortDate(a.nc)):9e9)-(b.nc?dn(sortDate(b.nc)):9e9));
  const html=rows.map(({s,nc})=>{const p=schoolProgress(s),hot=nc&&left(sortDate(nc))<=7;
   return `<button class="pill" data-school="${s.id}" style="min-height:70px">
    <span class="sb" style="width:42px;height:42px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;color:var(--ink);background:${hot?"var(--hot)":"var(--mint)"};box-shadow:0 3px 0 #000">${esc(s.ic.toUpperCase())}</span>
    <span class="grow"><b>${esc(s.short)}</b><span class="bar" style="display:block;margin-top:6px"><i class="${hot?"r50":"g50"}" style="width:${Math.max(3,p*100)}%"></i></span><small>${esc(STATUS.find(x=>x[0]===st(s.id))[1])} · ${esc(s.odds)}</small></span>
    <span style="text-align:right;flex:none"><span class="due" style="color:${hot?"var(--hot)":"var(--mint)"}">${nc?fmt(sortDate(nc)):isSent(s.id)?"Sent":"—"}</span><small style="display:block">${s.m!=null?s.m+'M₮':'Aid-based'}</small></span></button>`}).join("");
  return `${topBar()}<h1>SCHOOLS</h1>
   <div class="scroll" style="display:flex;gap:8px;padding:14px 16px 4px;overflow-x:auto;flex:none">${F.map(([k,l])=>`<button class="chip ${S.filter===k?"on":""}" data-filter="${k}">${l}</button>`).join("")}</div>
   <div class="panel scroll" style="margin:12px 16px 10px;padding:14px;flex:1;min-height:0;display:flex;flex-direction:column;gap:10px">
    <div class="inset label" style="text-align:center;padding:8px;flex:none;color:var(--mint)">${rows.length} school${rows.length===1?"":"s"}</div>${html||'<div class="sub">None here.</div>'}</div>${dock()}`;
}

/* ---------- One school ---------- */
function vSchool(){
  const s=SBY[S.school];if(!s){S.view="schools";return vSchools()}
  const nc=nextClose(s.id),p=schoolProgress(s);
  const seg=STATUS.map(([k,l])=>`<button class="chip ${st(s.id)===k?"on":""}" data-status="${k}">${l}</button>`).join("");
  const sec=(t,b)=>b?`<div class="lrow" style="margin-top:10px"><span class="label">${t}</span><span class="kumo" aria-hidden="true"><i></i><i></i><i></i></span></div>${b}`:"";
  const facts=(s.fit||[]).map(([a,b])=>`<div class="inset" style="padding:12px 14px"><div class="label">${esc(a)}</div><div style="font-size:14px;margin-top:4px;line-height:1.4">${esc(b)}</div></div>`).join("");
  const money=(s.money||[]).map(([a,b])=>`<div style="display:flex;gap:10px;justify-content:space-between;padding:8px 0;border-bottom:1px dashed #4A74C9;font-size:14px"><span style="color:var(--muted)">${esc(a)}</span><b style="text-align:right">${esc(b)}</b></div>`).join("");
  const write=(s.write||[]).map(w=>`<div class="inset" style="padding:12px 14px"><b>${esc(w.t)}</b><div style="font-size:13px;color:var(--muted);margin-top:4px">${esc(w.d)}</div></div>`).join("")+(s.ai?`<div style="font-size:13px;color:var(--hot);padding:0 4px">${esc(s.ai)}</div>`:"");
  const watch=(s.watch||[]).map(w=>`<div style="font-size:14px;line-height:1.4;padding:0 4px">• ${esc(w)}</div>`).join("");
  const links=(s.links||[]).map(([l,u])=>`<a class="pill" href="${esc(u)}" target="_blank" rel="noopener" style="text-decoration:none">${esc(l)}<span class="grow"></span>${IC.next}</a>`).join("");
  return `${topBar(`<button class="icon" data-go="schools" aria-label="Back" style="color:var(--mint)">${IC.back}</button>`)}
   <div class="scroll" style="flex:1;min-height:0;padding:12px 16px 10px;display:flex;flex-direction:column;gap:12px">
    <div class="panel" style="padding:20px;display:flex;gap:16px;align-items:center;flex:none">
     <div style="width:64px;height:76px;border-radius:14px;background:var(--cream);position:relative;flex:none;overflow:hidden;box-shadow:0 4px 0 #000;view-transition-name:school-badge"><div class="grain" style="position:absolute;inset:0"></div><div style="position:absolute;left:6px;top:6px;bottom:6px;width:20px;background:var(--deep);border-radius:6px"></div><div class="px" style="position:absolute;right:6px;bottom:4px;color:var(--ink);font-size:20px">${esc(s.ic.toUpperCase())}</div></div>
     <div style="min-width:0"><div class="px" style="font-size:24px;line-height:1">${esc(s.short.toUpperCase())}</div><div style="font-size:13px;color:var(--muted);margin-top:6px;line-height:1.3">${esc(s.name)}<br>${esc(s.prog)}</div></div></div>
    <div class="scroll" style="display:flex;gap:8px;overflow-x:auto;flex:none;padding-bottom:4px">${seg}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;flex:none">
     <div class="panel" style="padding:16px"><div class="label">Odds</div><div style="font-weight:800;font-size:16px;margin-top:6px">${esc(s.odds)}</div><div class="bar" style="margin-top:10px"><i class="g50" style="width:${Math.max(3,p*100)}%"></i></div><div style="font-size:12px;color:var(--muted);margin-top:4px">${Math.round(p*100)}% of your prep done</div></div>
     <div class="panel" style="padding:16px"><div class="label">Year 1, no aid</div><div class="px" style="font-size:30px;margin-top:6px">${s.m!=null?s.m+"M₮":"?"}</div><div style="font-size:12px;color:var(--mint);margin-top:4px">${esc(s.mNote||"")}${nc?` · closes ${fmt(sortDate(nc))}`:""}</div></div></div>
    ${s.tip?`<div class="panel" style="padding:16px;display:flex;gap:12px;align-items:flex-start;flex:none">${cub("happy")}<div style="font-size:14px;line-height:1.45">${esc(s.tip)}</div></div>`:""}
    <div class="panel" style="padding:14px;display:flex;flex-direction:column;gap:10px;flex:none">
     ${sec("To do",schoolSteps(s).map(i=>tickRow(i)).join(""))}
     ${sec("Documents",collectItems(s).map(i=>tickRow(i)).join(""))}
     ${sec("Writing",write)}${sec("The fit",facts)}${sec("Watch out",watch)}
     ${money?sec("Money",`<div style="padding:0 4px">${money}</div>`):""}${sec("Links",links)}
     ${s.src?`<div style="font-size:12px;color:var(--muted);padding:6px 4px 0">${esc(s.src)}</div>`:""}</div>
   </div>${dock()}`;
}

/* ---------- Dates ---------- */
function eventsOn(d){const n=dn(d);return EVENTS.filter(e=>{const a=dn(sortDate(e)),b=e.e?dn(e.e):a;return n>=a&&n<=b})}
function vDates(){
  const t=today();if(!S.cal)S.cal=t.slice(0,7);if(!S.calDay)S.calDay=t;
  const[y,m]=parts(S.cal),first=new Date(y,m-1,1),off=(first.getDay()+6)%7,days=new Date(y,m,0).getDate();
  let cells="";for(let i=0;i<off;i++)cells+='<span class="cell out"></span>';
  for(let d=1;d<=days;d++){const ds=`${y}-${pad(m)}-${pad(d)}`,ev=eventsOn(ds);
    cells+=`<button class="cell ${ds===t?"today":""} ${ds===S.calDay?"sel":""}" data-day="${ds}">${d}<span class="dots">${ev.slice(0,3).map(e=>`<b style="background:${e.k==="close"?"var(--hot)":ds===S.calDay?"var(--ink)":"var(--mint)"}"></b>`).join("")}</span></button>`}
  let list=eventsOn(S.calDay),head=fmt(S.calDay);
  if(!list.length){list=EVENTS.filter(e=>dn(sortDate(e))>=dn(S.calDay)&&(!SBY[e.s]||st(e.s)!=="dropped")).sort((a,b)=>dn(sortDate(a))-dn(sortDate(b))).slice(0,6);head="Coming up after "+fmt(S.calDay)}
  const rows=list.map(e=>{const s=SBY[e.s];return `<button class="pill" ${s?`data-school="${s.id}"`:""} style="min-height:60px">
    <span style="width:10px;height:10px;border-radius:3px;flex:none;background:${e.k==="close"?"var(--hot)":"var(--mint)"}"></span>
    <span class="grow"><b>${s?esc(s.short)+": ":""}${esc(e.t)}</b><small>${e.approx?MNL[parts(e.d)[1]-1]+" (approx.)":fmt(sortDate(e))+(e.e?" to "+fmt(e.e):"")}${e.w?" · "+esc(e.w):""}</small></span></button>`}).join("");
  return `${topBar()}<div style="display:flex;align-items:center;justify-content:space-between;margin:10px 20px 0"><h1 style="margin:0">${MN[m-1].toUpperCase()} ${y}</h1>
    <div style="display:flex;gap:8px"><button class="icon" data-month="-1" aria-label="Previous month">${IC.left}</button><button class="icon" data-month="1" aria-label="Next month">${IC.next}</button></div></div>
   <div class="panel" style="margin:14px 16px 0;padding:14px;flex:none">
    <div class="grid7 label" style="text-align:center;margin-bottom:6px">${["M","T","W","T","F","S","S"].map(x=>`<span>${x}</span>`).join("")}</div><div class="grid7">${cells}</div></div>
   <div class="panel scroll" style="margin:16px 16px 10px;padding:14px;flex:1;min-height:0;display:flex;flex-direction:column;gap:10px">
    <div class="inset label" style="text-align:center;padding:8px;flex:none;color:var(--mint)">${esc(head)}</div>${rows||'<div class="sub">Nothing left after this.</div>'}</div>${dock()}`;
}

/* ---------- Docs ---------- */
function vDocs(){
  const m=new Map();
  active().filter(s=>!isSent(s.id)).forEach(s=>collectItems(s).forEach(i=>{if(!m.has(i.key))m.set(i.key,{...i,for:[]});m.get(i.key).for.push(s.short)}));
  const items=[...m.values()],done=items.filter(i=>isDone(i.key)).length,pct=items.length?Math.round(done/items.length*100):100;
  const groups=[...GROUPS,["forms","School forms"]].map(([g,title])=>{const its=items.filter(i=>(i.doc?DOCS[i.doc].g:"forms")===g);
    return its.length?`<div class="lrow" style="margin-top:10px"><span class="label">${esc(title)}</span><span class="kumo" aria-hidden="true"><i></i><i></i><i></i></span></div>`+its.map(i=>tickRow({...i,n:(i.doc?"":i.s.short+". ")+"For "+i.for.join(", ")})).join(""):""}).join("");
  return `${topBar()}<div style="display:flex;align-items:center;justify-content:space-between;margin:10px 20px 0"><div><h1 style="margin:0">DOCS</h1><div class="sub" style="margin:6px 0 0">Tick once, counts for every school</div></div>
    <div style="width:64px;height:64px;border-radius:50%;background:conic-gradient(var(--mint) ${pct}%,var(--deep) 0);display:flex;align-items:center;justify-content:center"><div class="px" style="width:48px;height:48px;border-radius:50%;background:var(--ink);display:flex;align-items:center;justify-content:center;font-size:15px">${pct}%</div></div></div>
   <div class="panel scroll" style="margin:14px 16px 10px;padding:14px;flex:1;min-height:0;display:flex;flex-direction:column;gap:10px">${groups||'<div class="sub">Nothing to collect.</div>'}</div>${dock()}`;
}

/* ---------- Money ---------- */
function vMoney(){
  const B=S.budget,list=active().filter(s=>s.m!=null).sort((a,b)=>a.m-b.m),fit=list.filter(s=>s.m<=B).length,max=Math.max(150,...list.map(s=>s.m));
  const fees=FEES.filter(([id])=>SBY[id]&&!isSent(id)&&st(id)!=="dropped").reduce((t,[,c,v])=>t+v/FX[c]*FX.MNT,0);
  const rows=list.map(s=>{const over=s.m>B;return `<button data-school="${s.id}" style="display:flex;align-items:center;gap:10px;width:100%;padding:5px 0">
    <span style="width:84px;font-size:13px;font-weight:700;text-align:left;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.short)}</span>
    <span style="flex:1;position:relative;height:14px;border-radius:99px;background:var(--ink)"><i class="${over?"r50":"g50"}" style="position:absolute;left:0;top:0;bottom:0;border-radius:99px;width:${s.m/max*100}%"></i></span>
    <span style="width:52px;text-align:right;font-size:13px;flex:none;color:${over?"var(--hot)":"var(--paper)"}">${s.m}M</span></button>`}).join("");
  return `${topBar()}<h1>MONEY</h1>
   <div style="display:flex;gap:10px;padding:14px 16px 0;flex:none">${[[50,"Budget 50M₮"],[80,"Stretch 80M₮"]].map(([k,l])=>`<button class="chip ${B===k?"on":""}" style="flex:1" data-budget="${k}">${l}</button>`).join("")}</div>
   <div class="panel scroll" style="margin:14px 16px 10px;padding:16px;flex:1;min-height:0">
    <div class="inset label" style="text-align:center;padding:8px;color:var(--mint)">${fit} of ${list.length} fit · year 1, no aid</div>
    <div style="position:relative;margin-top:12px"><div style="position:absolute;top:0;bottom:0;left:calc(94px + (100% - 156px) * ${B/max});border-left:2px dashed var(--cream);opacity:.7;pointer-events:none"></div>${rows}</div>
    <div class="inset" style="margin-top:14px;padding:12px 14px;font-size:14px;line-height:1.4">Application fees still to pay: <b>about ${(fees/1e6).toFixed(2)}M₮</b><div style="font-size:12px;color:var(--muted);margin-top:4px">Rough rates: 1 USD = ${FX.MNT}₮. Year-1 costs are my estimates from each school's numbers.</div></div>
   </div>${dock()}`;
}

/* ---------- Sheets: search and backup ---------- */
function sheetHtml(){
  if(!sheet)return"";
  if(sheet.k==="search"){const q=(sheet.q||"").toLowerCase().trim();
    const hits=q?[...SCHOOLS.filter(s=>(s.short+" "+s.name+" "+s.prog+" "+s.country).toLowerCase().includes(q)).map(s=>`<button class="pill" data-school="${s.id}">${esc(s.short)}<small style="margin-left:auto">${esc(s.country)}</small></button>`),
      ...allSteps().filter(x=>x.t.toLowerCase().includes(q)).slice(0,8).map(x=>`<button class="pill" ${x.s?`data-school="${x.s.id}"`:'data-go="today"'}><span class="grow"><b>${esc(x.t)}</b><small>${x.s?esc(x.s.short):"You"}</small></span></button>`)].join(""):"";
    return `<div class="sheet" data-act="close"><div class="panel" data-stop="1" style="display:flex;flex-direction:column;gap:10px"><input type="search" id="q" placeholder="Search schools and tasks" value="${esc(sheet.q||"")}" autocomplete="off">${hits||'<div class="sub" style="margin:0">Try “Kyushu” or “essay”.</div>'}</div></div>`}
  return `<div class="sheet" data-act="close"><div class="panel" data-stop="1" style="display:flex;flex-direction:column;gap:12px">
    <div style="display:flex;gap:12px;align-items:center">${cub("happy")}<div><b>Your planner lives on this phone</b><div style="font-size:13px;color:var(--muted)">Save a backup now and then, so nothing is lost if you change phones.</div></div></div>
    <button class="btn primary" data-act="export">Copy backup</button>
    <textarea id="imp" placeholder="Paste a backup here to restore it"></textarea>
    <button class="btn ghost" data-act="import">Restore from pasted backup</button>
    <div id="msg" class="sub" style="margin:0;min-height:18px"></div></div></div>`;
}

/* ---------- Render ---------- */
const VIEWS={today:vToday,schools:vSchools,school:vSchool,dates:vDates,docs:vDocs,money:vMoney};
const app=document.getElementById("app");
function stagger(){let i=0;app.querySelectorAll(".view.enter .pill, .view.enter .panel, .view.enter .cell").forEach(el=>el.style.setProperty("--i",Math.min(i++,14)))}
function render(){
  const sc=app.querySelector(".view .scroll.panel, .view>.scroll"),y=sc?sc.scrollTop:0,same=render.last===S.view+S.school;
  app.innerHTML=`<div class="view${render.enter?" enter":""}">${(VIEWS[S.view]||vToday)()}</div>${sheetHtml()}${toast?`<div class="toast pop">${esc(toast.msg)}<button class="btn ghost" data-act="undo">Undo</button></div>`:""}`;
  render.last=S.view+S.school;if(render.enter)stagger();
  if(same){const n=app.querySelector(".view .scroll.panel, .view>.scroll");if(n)n.scrollTop=y}
  const q=document.getElementById("q");if(q&&sheet&&sheet.focus){q.focus();q.setSelectionRange(q.value.length,q.value.length)}
}
const ORDER=["today","schools","school","dates","docs","money"];
function morph(fn,dir){
  document.documentElement.dataset.dir=dir||"none";
  if(document.startViewTransition&&!matchMedia("(prefers-reduced-motion: reduce)").matches){document.startViewTransition(fn)}else fn();
}
function go(v,dirHint){
  if(v===S.view&&!sheet)return;
  const dir=dirHint||(ORDER.indexOf(v)>ORDER.indexOf(S.view)?"fwd":"back");
  morph(()=>{S.view=v;sheet=null;save();render.enter=true;render();render.enter=false;const sc=app.querySelector(".scroll");if(sc)sc.scrollTop=0},dir);
}

app.addEventListener("click",e=>{
  const el=e.target.closest("[data-tick],[data-go],[data-act],[data-pick],[data-school],[data-filter],[data-status],[data-day],[data-month],[data-budget],[data-stop]");
  if(!el)return;const d=el.dataset;
  if(d.stop&&!e.target.closest("button,a,input,textarea"))return;
  if(el.tagName==="A"&&!d.go)return; // external link
  e.preventDefault();
  if(d.tick)return morph(()=>tick(d.tick));
  if(d.go)return go(d.go);
  if(d.pick){return morph(()=>{S.cursor=+d.pick;save();render()})}
  if(d.school){const b=el.querySelector(".sb");if(b)b.style.viewTransitionName="school-badge";S.school=d.school;return go("school","fwd")}
  if(d.filter){return morph(()=>{S.filter=d.filter;save();render()})}
  if(d.status){if(navigator.vibrate)navigator.vibrate(10);return morph(()=>{S.status[S.school]=d.status;save();render()})}
  if(d.day){return morph(()=>{S.calDay=d.day;save();render()})}
  if(d.month){return morph(()=>{const[y,m]=parts(S.cal),dt=new Date(y,m-1+(+d.month),1);S.cal=`${dt.getFullYear()}-${pad(dt.getMonth()+1)}`;S.calDay=S.cal+"-01";save();render()},+d.month>0?"fwd":"back")}
  if(d.budget){return morph(()=>{S.budget=+d.budget;save();render()})}
  const a=d.act;
  if(a==="od"){S.showOd=!S.showOd;save();return render()}
  if(a==="next"){return morph(()=>{S.cursor++;save();render()},"fwd")}
  if(a==="undo"){const u=toast&&toast.undo;toast=null;if(u)u();return render()}
  if(a==="search"){sheet={k:"search",q:"",focus:1};return render()}
  if(a==="menu"){sheet={k:"menu"};return render()}
  if(a==="close"){sheet=null;return render()}
  if(a==="export"){const txt=JSON.stringify({app:"uni27",v:1,at:new Date().toISOString(),status:S.status,done:S.done,doneAt:S.doneAt,budget:S.budget});
    const ok=()=>{document.getElementById("msg").textContent="Backup copied. Paste it into Notes or send it to yourself."};
    (navigator.clipboard?navigator.clipboard.writeText(txt).then(ok,()=>{document.getElementById("imp").value=txt;document.getElementById("msg").textContent="Copy the text in the box above."}):Promise.resolve(document.getElementById("imp").value=txt));return}
  if(a==="import"){try{const o=JSON.parse(document.getElementById("imp").value);if(!o.status||!o.done)throw 0;S.status=o.status||{};S.done=o.done||{};S.doneAt=o.doneAt||{};S.budget=o.budget||50;save();sheet=null;render();showToast("Backup restored.");render()}
    catch(_){document.getElementById("msg").textContent="That doesn't look like a Uni/27 backup."}return}
});
app.addEventListener("input",e=>{if(e.target.id==="q"){sheet.q=e.target.value;sheet.focus=1;render()}});

/* Swipes: left/right between tabs, left on the Now Playing card skips ahead, right on a school goes back */
let sx=0,sy=0,st0=0,swipeEl=null;
app.addEventListener("touchstart",e=>{if(sheet)return;const t=e.touches[0];sx=t.clientX;sy=t.clientY;st0=Date.now();swipeEl=e.target},{passive:true});
app.addEventListener("touchend",e=>{
  if(sheet||!swipeEl)return;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
  if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6||Date.now()-st0>600)return;
  if(swipeEl.closest(".scroll[style*='overflow-x']"))return;
  if(swipeEl.closest(".hero")&&dx<0){return morph(()=>{S.cursor++;save();render()},"fwd")}
  if(S.view==="school"){if(dx>0)go("schools","back");return}
  const tabs=TABS.map(x=>x[0]),i=tabs.indexOf(S.view),j=i+(dx<0?1:-1);
  if(j>=0&&j<tabs.length)go(tabs[j],dx<0?"fwd":"back");
},{passive:true});

/* Android back button: close a sheet, leave a school, then go home */
function onBack(){if(sheet){sheet=null;render();return true}if(S.view==="school"){go("schools");return true}if(S.view!=="today"){go("today");return true}return false}
document.addEventListener("deviceready",()=>{},false);
if(window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App){
  window.Capacitor.Plugins.App.addListener("backButton",()=>{if(!onBack())window.Capacitor.Plugins.App.exitApp()});
}
/* Refresh at midnight and when the app comes back to the front */
document.addEventListener("visibilitychange",()=>{if(!document.hidden)render()});
setInterval(()=>{if(!document.hidden&&!sheet)render()},5*60*1000);
render();
