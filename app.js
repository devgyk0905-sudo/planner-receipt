/* 라벨 플래너 — 화면 로직
   데이터는 localStorage 한 곳(KEY)에 저장. 영수증 그리기는 receipt.js */
(()=>{
'use strict';
const VERSION='2026.12.08-1';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ds=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ds(d)};
const mins=t=>{if(!t)return null;const[h,m]=t.split(':').map(Number);return h*60+m};
const WD=['일','월','화','수','목','금','토'];
const WDE=['SUN','MON','TUE','WED','THU','FRI','SAT'],WD1=['S','M','T','W','T','F','S'];
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const todayS=()=>ds(new Date());
const weekStart=s=>{const d=pd(s);const w=(d.getDay()+6)%7;d.setDate(d.getDate()-w);return ds(d)}; // 월요일 시작

/* ---------- 저장 ---------- */
const KEY='labelPlanner.v2';
const DEF=()=>({items:[],dumps:[],memos:{},weekMemo:{},off:{},
  sleep:{show:true,fold:true,foldV:2,bed:'23:30',wake:'07:00'},
  weather:{on:true,lat:null,lon:null,name:''},wx:{},
  out:{type:'label',size:'70',cw:50,ch:70,rsize:'57',rcw:57,rch:'',dpi:203,inc:{wx:true,memo:true,msg:true,bar:true},no:0,
    msg:{d:"THAT'S A WRAP",w:'ANOTHER WEEK IN THE BOOKS',m:'LITTLE BY LITTLE',n:'NOTHING TO NOTE'}},
  view:'day'});
let S;
const load=()=>{let d=DEF();try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r){d=Object.assign(d,r);d.sleep=Object.assign(DEF().sleep,r.sleep);d.out=Object.assign(DEF().out,r.out);d.out.inc=Object.assign(DEF().out.inc,r.out&&r.out.inc);d.out.msg=Object.assign(DEF().out.msg,r.out&&r.out.msg);d.weather=Object.assign(DEF().weather,r.weather);d.wx=r.wx||{};
    const old={d:'WELL DONE TODAY',w:'WELL DONE THIS WEEK',m:'WELL DONE THIS MONTH'},nw=DEF().out.msg;for(const k in old)if(d.out.msg[k]===old[k])d.out.msg[k]=nw[k]}}catch(_){}return d};
S=load();if(S.sleep.foldV!==2){S.sleep.fold=true;S.sleep.foldV=2}if(!['day','week','month'].includes(S.view))S.view='day';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(_){toast('Storage is full or blocked')}};
let cur=todayS();

/* ---------- 데이터 규칙 ---------- */
// 반복: days = 요일 번호 배열(0=일). 비어 있으면 반복 없음.
const occurs=(it,d)=>{
  if(d<it.date)return false;
  if(it.skip&&it.skip[d])return false;
  if(!it.days||!it.days.length)return it.date===d;
  if(it.until&&d>it.until)return false;
  return it.days.includes(pd(d).getDay())};
const tOf=it=>it.type==='event'?mins(it.start):mins(it.time);
const dayItems=d=>{
  const all=S.items.filter(i=>occurs(i,d));
  const ev=all.filter(i=>i.type==='event').sort((a,b)=>(tOf(a)??-1)-(tOf(b)??-1));
  const td=all.filter(i=>i.type==='todo').sort((a,b)=>(tOf(a)??9999)-(tOf(b)??9999)||(b.star?1:0)-(a.star?1:0));
  return{ev,td}};
const isDone=(t,d)=>!!(t.done&&t.done[d]);
// 수면: 기본값은 SETTINGS, 날짜별로 따로 고친 값(S.sleepDay)이 있으면 그걸 사용
const sleepOf=(d=cur)=>S.sleepDay&&S.sleepDay[d]?S.sleepDay[d]:{bed:S.sleep.bed,wake:S.sleep.wake};
const sleepSpan=(d=cur)=>{const o=sleepOf(d),b=mins(o.bed),w=mins(o.wake);if(b==null||w==null)return null;return{b,w,len:(w-b+1440)%1440||1440}};
const sleepRanges=(d=cur)=>{const s=sleepSpan(d);if(!s||!S.sleep.show)return[];return s.b>s.w?[[0,s.w],[s.b,1440]]:[[s.b,s.w]]};
const evRange=e=>{const s=mins(e.start)??0;let t=mins(e.end);if(t==null||t<=s)t=Math.min(1440,s+30);return[s,t]};
const repText=days=>{
  const d=[...(days||[])].sort();
  if(!d.length)return'NEVER';if(d.length===7)return'EVERY DAY';
  if(d.join()==='1,2,3,4,5')return'WEEKDAYS';if(d.join()==='0,6')return'WEEKENDS';
  const order=[1,2,3,4,5,6,0].filter(x=>d.includes(x)).map(x=>WDE[x]);
  return order.length===1?`EVERY ${order[0]}`:order.slice(0,-1).join(', ')+' & '+order.at(-1)};
const dayStat=d=>{const{ev,td}=dayItems(d);const dn=td.filter(t=>isDone(t,d)).length;return{ev:ev.length,td:td.length,dn}};
const rangeStat=(a,n)=>{let ev=0,td=0,dn=0;for(let i=0;i<n;i++){const s=dayStat(addD(a,i));ev+=s.ev;td+=s.td;dn+=s.dn}return{ev,td,dn}};
const monthDays=s=>{const d=pd(s);return new Date(d.getFullYear(),d.getMonth()+1,0).getDate()};
const monthFirst=s=>s.slice(0,8)+'01';
// 이번 달 많이 한 것: 지난 날의 일정(지나간 것) + 완료한 할 일, 제목별 2회 이상
const monthTop=s=>{
  const first=monthFirst(s),n=monthDays(s),t=todayS(),m={};
  for(let i=0;i<n;i++){const d=addD(first,i);if(d>t)break;const{ev,td}=dayItems(d);
    for(const e of ev)m[e.title]=(m[e.title]||0)+1;
    for(const x of td)if(isDone(x,d))m[x.title]=(m[x.title]||0)+1}
  return Object.entries(m).filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1])};

/* ---------- 공통 UI ---------- */
let tmr;
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(tmr);tmr=setTimeout(()=>t.classList.remove('show'),2200)}
const setSeg=(el,v)=>{for(const b of el.querySelectorAll('button'))b.classList.toggle('on',b.dataset.v===String(v))};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog.sheet').forEach(d=>d.addEventListener('click',e=>{if(e.target===d)d.close()}));
// 창을 닫으면 페이지 위치를 열기 전으로 되돌림 (아이폰 키보드가 페이지를 밀어 내린 채 남는 문제 방지)
document.querySelectorAll('dialog.sheet').forEach(d=>{
  const open=d.showModal.bind(d);
  d.showModal=()=>{d._y=window.scrollY;open()};
  d.addEventListener('close',()=>{const y=d._y||0;
    if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
    const back=()=>window.scrollTo(0,y);requestAnimationFrame(back);setTimeout(back,350)})});


/* ---------- 시간 입력 칸 (시 : 분, 숫자 키패드) ---------- */
function initTime(el){
  const H=el.querySelector('.hh'),M=el.querySelector('.mm'),AP=el.querySelector('.ap');
  // AP 버튼이 있으면 12시간제 입력(추가 창), 없으면 24시간제(수면 창). 저장값은 항상 24시간 "HH:MM"
  const h12=!!AP,HMAX=h12?12:23;
  let pm=false;const setAP=v=>{pm=v;if(AP){AP.textContent=pm?'PM':'AM';AP.classList.toggle('pm',pm)}};
  const fix=(x,max,min=0)=>{const d=x.value.replace(/\D/g,'');x.value=d===''?'':pad(Math.max(min,Math.min(max,+d)))};
  Object.defineProperty(el,'value',{
    get(){if(H.value===''&&M.value==='')return'';let h=Math.min(HMAX,+H.value||0);const m=Math.min(59,+M.value||0);
      if(h12){if(h===0)h=12;h=(h%12)+(pm?12:0)}return`${pad(h)}:${pad(m)}`},
    set(v){const[a,b]=String(v||'').split(':');if(a===undefined||a===''){H.value='';M.value='';return}
      let h=+a;if(h12){setAP(h>=12);h=h%12||12}H.value=pad(h);M.value=b||'00'}});
  if(AP)AP.addEventListener('click',e=>{e.preventDefault();setAP(!pm);el.dispatchEvent(new Event('change'))});
  H.addEventListener('input',()=>{H.value=H.value.replace(/\D/g,'').slice(0,2);if(H.value.length===2||+H.value>(h12?1:2)){M.focus()}});
  M.addEventListener('input',()=>{M.value=M.value.replace(/\D/g,'').slice(0,2);if(M.value.length===2)M.blur()});
  M.addEventListener('keydown',e=>{if(e.key==='Backspace'&&M.value===''){H.focus()}});
  // 누르면 비워서 바로 새로 입력. 아무것도 안 치고 나가면 원래 값으로 되돌림
  for(const x of[H,M]){
    x.addEventListener('focus',()=>{x.dataset.old=x.value;x.placeholder=x.value||'00';x.value=''});
    x.addEventListener('blur',()=>{if(x.value==='')x.value=x.dataset.old||'';x.placeholder='00';
      fix(H,HMAX,h12?1:0);fix(M,59);if(H.value!==''&&M.value==='')M.value='00';el.dispatchEvent(new Event('change'))})}
  el.addEventListener('click',e=>{if(e.target===el)H.focus()});
}
document.querySelectorAll('.tfield').forEach(initTime);

/* ---------- 렌더 ---------- */
function render(){
  setSeg($('tabs'),S.view);
  const v=S.view,d=pd(cur);
  if(v==='week'){const a=weekStart(cur),b=addD(a,6),A=pd(a),B=pd(b);$('ttl').textContent=`${A.getMonth()+1}.${A.getDate()} – ${B.getMonth()+1}.${B.getDate()}`}
  else if(v==='month')$('ttl').textContent=`${d.getFullYear()}.${pad(d.getMonth()+1)}`;
  else $('ttl').textContent=`${pad(d.getMonth()+1)}.${pad(d.getDate())} ${WDE[d.getDay()]}`;
  renderNav();renderSum();
  ({day:rDay,week:rWeek,month:rMonth})[v]();
}
function renderNav(){
  const v=S.view,n=$('nav');
  if(v==='day'){
    const a=weekStart(cur);
    n.innerHTML=`<button class="arr" data-mv="-7" aria-label="Previous week">‹</button><div class="strip">${
      Array.from({length:7},(_,i)=>{const s=addD(a,i),D=pd(s),st=dayStat(s);
        return`<button data-go="${s}" class="${s===cur?'on':''} ${st.ev+st.td?'has':''} ${S.off[s]?'off':''}"><small>${WDE[D.getDay()]}</small><b>${D.getDate()}</b></button>`}).join('')
    }</div><button class="arr" data-mv="7" aria-label="Next week">›</button>`;
  }else if(v==='week'){
    n.innerHTML=`<div class="wk"><button data-mv="-7">‹ PREV</button><button data-mv="7">NEXT ›</button></div>`;
  }else{
    const d=pd(cur),p=new Date(d.getFullYear(),d.getMonth()-1,1),q=new Date(d.getFullYear(),d.getMonth()+1,1);
    n.innerHTML=`<div class="wk"><button data-mm="-1">‹ ${MON[p.getMonth()]}</button><button data-mm="1">${MON[q.getMonth()]} ›</button></div>`;
  }
}
$('nav').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.go){cur=b.dataset.go;render()}
  else if(b.dataset.mv){cur=addD(cur,+b.dataset.mv);render()}
  else if(b.dataset.mm){const d=pd(cur);cur=ds(new Date(d.getFullYear(),d.getMonth()+ +b.dataset.mm,1));render()}
});
function renderSum(){
  let s,extra='';
  if(S.view==='week')s=rangeStat(weekStart(cur),7);
  else if(S.view==='month'){s=rangeStat(monthFirst(cur),monthDays(cur));extra=` · DONE <b>${s.td?Math.round(s.dn/s.td*100):0}%</b>`}
  else s=dayStat(cur);
  $('sumTxt').innerHTML=`EVENT <b>${s.ev}</b> · TO DO <b>${s.dn}/${s.td}</b>${extra}`;
}

/* 하루 */
const HH=48;
let scrolledFor=null;
function rDay(){
  const D=dayItems(cur),td=D.td,loose=td.filter(t=>tOf(t)==null),timed=td.filter(t=>tOf(t)!=null);
  const allDay=D.ev.filter(e=>tOf(e)==null),ev=D.ev.filter(e=>tOf(e)!=null);
  let h='';
  const ldn=loose.filter(t=>isDone(t,cur)).length;
  if(loose.length||allDay.length)h+=`<div class="loose ${S.todoFold?'folded':''}"><button class="lhead" data-tdfold aria-expanded="${!S.todoFold}"><span>TO DO <em>${ldn}/${loose.length}</em></span><i>${S.todoFold?'▾':'▴'}</i></button><div class="lbody">${allDay.map(e=>`<button class="erow" data-id="${esc(e.id)}"><i>—</i><span class="tt">${e.star?'★ ':''}${esc(e.title)}</span></button>`).join('')}${loose.map(trow).join('')}</div></div>`;
  // 수면 접기: 접으면 기상~취침 사이만 보여주고, 수면은 위아래 얇은 띠로
  const sp=sleepSpan(),fold=!!(S.sleep.fold&&sp&&S.sleep.show);
  let vs=0,ve=1440;
  if(fold){vs=Math.floor(sp.w/60)*60;ve=sp.b>sp.w?Math.ceil(sp.b/60)*60:1440;
    const ts=[...ev.flatMap(e=>evRange(e)),...timed.map(tOf)];
    if(ts.length){vs=Math.min(vs,Math.floor(Math.min(...ts)/60)*60);ve=Math.max(ve,Math.ceil(Math.max(...ts)/60)*60)}}
  // 30분 칸 단위 시간표. 일정이 시작하거나 할 일이 있는 칸은 내용이 들어갈 만큼 늘어남
  const FB=fold?32:0,H0=26,EVN=42,TDR=26,EVW=50;
  const nS=(ve-vs)/30,need=Array(nS).fill(H0),slotOf=m=>Math.floor((m-vs)/30),tdBy={};
  // 일정이 차지하는 칸 높이 합이 제목+시간(EVN)보다 작을 때만 시작 칸을 늘림 (30분짜리 일정)
  for(const e of ev){const[a0,b0]=evRange(e),k=slotOf(a0),k2=Math.max(k+1,Math.ceil((b0-vs)/30)),span=k2-k;
    if(k>=0&&k<nS&&span*H0<EVN)need[k]=Math.max(need[k],EVN-(span-1)*H0)}
  for(const t of timed){const k=slotOf(tOf(t));if(k<0||k>=nS)continue;(tdBy[k]=tdBy[k]||[]).push(t);need[k]=Math.max(need[k],tdBy[k].length*TDR+6)}
  const tops=[FB];for(let k=0;k<nS;k++)tops.push(tops[k]+need[k]);
  const Y=m=>{if(m<=vs)return FB;if(m>=ve)return tops[nS];const r=(m-vs)/30,k=Math.floor(r);return tops[k]+(r-k)*need[k]};
  tlMap={vs,ve,FB,tops};
  const slen=sp?`${sp.len/60|0}h${sp.len%60?pad(sp.len%60)+'m':''}`:'';
  h+=`<div class="tlbox" id="tlbox"><div class="tl" id="tl" style="height:${tops[nS]+FB}px">`;
  const so=sleepOf(cur),own=S.sleepDay&&S.sleepDay[cur];
  if(fold){const bar=t=>`<div class="slpfold" data-fold style="top:${t}px"><button class="slptxt" data-sleepedit>SLEEP ${esc(so.bed)}–${esc(so.wake)}${own?'*':''} ✎</button><b>${slen} ▾</b></div>`;
    h+=bar(0)+bar(tops[nS])}
  for(let k=0;k<nS;k++){const m=vs+k*30,hr=m%60===0;
    h+=`<div class="sl ${hr?'hour':'half'}" style="top:${tops[k]}px">${hr?`<span>${pad(m/60)}</span>`:''}</div>`}
  h+=`<div class="sl hour" style="top:${tops[nS]}px"></div>`;
  if(!fold)for(const[a,b]of sleepRanges())h+=`<div class="slp" style="top:${Y(a)}px;height:${Y(b)-Y(a)}px"><button class="slptxt" data-sleepedit>SLEEP ${esc(so.bed)}–${esc(so.wake)}${own?'*':''} ✎<small>${slen}${own?' · *THIS DAY ONLY':''}</small></button><button class="foldbtn" data-fold>FOLD ▴</button></div>`;
  // 왼쪽 절반: 일정 (겹치면 칸을 나눔)
  for(const L of layoutLanes(ev)){const[a,b]=evRange(L.e),top=Y(a)+2,hgt=Math.max(EVN-6,Y(b)-Y(a)-4);
    // 두 칸 이상이면 첫 칸에 제목, 다음 칸에 시간
    const k=slotOf(a),bh=(Y(b)-Y(a))>=2*H0-1&&k>=0&&k<nS?tops[k+1]-top:0;
    h+=`<button class="ev" data-id="${esc(L.e.id)}" style="top:${top}px;height:${hgt}px;left:calc(${L.i/L.n*EVW}% - 2px);width:calc(${EVW/L.n}% - 2px)"><b${bh?` style="height:${bh}px;flex:none"`:''}>${L.e.star?'★ ':''}${esc(L.e.title)}</b><small>${esc(L.e.start)}${L.e.end?'–'+esc(L.e.end):''}</small></button>`}
  // 오른쪽 절반: 시간 있는 할 일 (일정처럼 테두리 없이)
  for(const[k,list]of Object.entries(tdBy))list.forEach((t,i)=>{const dn=isDone(t,cur);
    h+=`<div class="tline ${dn?'done':''}" style="top:${tops[k]+3+i*TDR}px;left:${EVW+2}%" data-id="${esc(t.id)}"><button class="chk ${dn?'on':''}" data-chk="${esc(t.id)}" aria-label="Done">${dn?'✓':''}</button><span class="tt">${t.star?'★ ':''}${esc(t.title)}${(t.memo||{})[cur]?`<em class="tlm" title="${esc(t.memo[cur])}">✎</em>`:''}</span><small>${esc(t.time)}</small></div>`});
  if(cur===todayS()){const n=new Date(),m=n.getHours()*60+n.getMinutes();if(m>=vs&&m<=ve)h+=`<div class="now" style="top:${Y(m)}px"></div>`}
  h+=`</div></div>`;
  const mtxt=(S.memos[cur]||'').trim();
  h+=`<section class="mfold ${S.memoOpen?'':'folded'}"><button class="lhead" data-memofold aria-expanded="${!!S.memoOpen}"><span>MEMO <em>${mtxt?esc(mtxt.split('\n')[0].slice(0,24))+(mtxt.length>24?'…':''):'EMPTY'}</em></span><i>${S.memoOpen?'▴':'▾'}</i></button>
    <div class="lbody"><textarea class="in user" id="memo" placeholder="비워 두면 영수증에 '${esc(S.out.msg.n||'')}'가 찍힙니다">${esc(S.memos[cur]||'')}</textarea></div></section>`;
  $('main').innerHTML=h;
  // 처음 보는 날은 기상 시각 또는 첫 일정 근처로 스크롤
  if(scrolledFor!==cur){scrolledFor=cur;const first=[...ev.map(e=>mins(e.start)),...timed.map(tOf)].filter(x=>x!=null);
    const anchor=cur===todayS()?new Date().getHours()*60-60:Math.min(sp?sp.w:420,...first)-30;
    $('tlbox').scrollTop=Math.max(0,Y(Math.max(vs,anchor))-FB)}
  else if(lastScroll!=null)$('tlbox').scrollTop=lastScroll;
  $('tlbox').addEventListener('scroll',e=>{lastScroll=e.target.scrollTop},{passive:true});
  if(!S.wx[cur])fetchWx(cur,false);
}
let lastScroll=null,tlMap={vs:0,ve:1440,FB:0,tops:[0]};
function layoutLanes(ev){
  const out=[];let cluster=[],end=-1;
  const flush=()=>{const lanes=[];for(const e of cluster){const[a,b]=evRange(e);let i=lanes.findIndex(x=>x<=a);if(i<0){i=lanes.length;lanes.push(b)}else lanes[i]=b;e._l=i}
    for(const e of cluster)out.push({e,i:e._l,n:lanes.length});cluster=[]};
  for(const e of ev){const[a,b]=evRange(e);if(a>=end&&cluster.length)flush();cluster.push(e);end=Math.max(end,b)}
  if(cluster.length)flush();return out}
const trow=t=>{const dn=isDone(t,cur),m=(t.memo||{})[cur]||'';return`<div class="trow ${dn?'done':''}" data-id="${esc(t.id)}"><button class="chk ${dn?'on':''}" data-chk="${esc(t.id)}" aria-label="Done">${dn?'✓':''}</button><span class="tt"><span class="tx">${t.star?'★ ':''}${esc(t.title)}</span>${m?`<span class="tmemo" data-tmemo="${esc(t.id)}">${esc(m)}</span>`:''}</span>${t.time?`<span class="tm">${esc(t.time)}</span>`:''}<button class="tmbtn" data-tmemo="${esc(t.id)}" aria-label="Memo">✎</button></div>`};
// 할 일 메모 (그날만): 줄 안에서 바로 입력
function editTMemo(row,id){const it=S.items.find(i=>i.id===id);if(!it)return;const tt=row.querySelector('.tt');if(tt.querySelector('.tmin'))return;
  const old=tt.querySelector('.tmemo');if(old)old.remove();
  const inp=document.createElement('input');inp.className='tmin';inp.maxLength=60;inp.placeholder='MEMO';inp.value=(it.memo||{})[cur]||'';tt.appendChild(inp);inp.focus();
  let done=false;const fin=()=>{if(done)return;done=true;const v=inp.value.trim();it.memo=it.memo||{};if(v)it.memo[cur]=v;else delete it.memo[cur];save();render()};
  inp.addEventListener('blur',fin);inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();inp.blur()}});
  inp.addEventListener('click',e=>e.stopPropagation())}

/* 주간 */
function rWeek(){
  const a=weekStart(cur),t=todayS();let h='<div class="week">';
  for(let i=0;i<7;i++){const s=addD(a,i),D=pd(s),{ev,td}=dayItems(s);
    h+=`<div class="wcell ${s===t?'today':''}"><header><button class="d" data-open="${s}">${D.getDate()}<small>${WDE[D.getDay()]}</small></button><button class="plus" data-addat="${s}" aria-label="Add on ${D.getDate()}">+</button></header>
      ${S.off[s]?'<span class="off">DAY OFF</span>':''}
      ${td.map(x=>{const dn=isDone(x,s);return`<div class="trow ${dn?'done':''}" data-id="${esc(x.id)}" data-d="${s}"><button class="chk ${dn?'on':''}" data-chk="${esc(x.id)}" data-d="${s}" aria-label="Done">${dn?'✓':''}</button><span class="tt">${esc(x.title)}</span></div>`}).join('')}
      <div class="evs">${ev.slice(0,4).map(e=>`<div><span>${e.start?esc(e.start):'ALL DAY'}</span> ${esc(e.title)}</div>`).join('')}${ev.length>4?`<div>+${ev.length-4} MORE</div>`:''}</div></div>`}
  h+=`<div class="wcell memo"><h5>WEEKLY MEMO</h5><textarea class="in" id="wmemo" placeholder="이번 주에 남길 말">${esc(S.weekMemo[a]||'')}</textarea></div></div>`;
  $('main').innerHTML=h;
}

/* 한달 */
function rMonth(){
  const first=monthFirst(cur),n=monthDays(cur),lead=(pd(first).getDay()+6)%7,t=todayS();
  let g='';for(let i=0;i<lead;i++)g+='<button class="blank" tabindex="-1" aria-hidden="true"></button>';
  for(let i=0;i<n;i++){const s=addD(first,i),st=dayStat(s);let mk='';
    if(S.off[s])mk='off';else if(st.ev+st.td){if(s>t)mk='plan';else if(st.td&&st.dn===st.td||!st.td)mk='all';else mk='left'}
    g+=`<button data-day="${s}" class="${s===t?'today':''}"><b>${i+1}</b>${mk?`<span class="mk ${mk}"></span>`:'<span class="mk"></span>'}</button>`}
  const rem=(7-(lead+n)%7)%7;for(let i=0;i<rem;i++)g+='<button class="blank" tabindex="-1" aria-hidden="true"></button>';
  const top=monthTop(cur),mx=top[0]?top[0][1]:1;
  $('main').innerHTML=`<div class="mhead">${['MON','TUE','WED','THU','FRI','SAT','SUN'].map(x=>`<span>${x}</span>`).join('')}</div><div class="mgrid" id="mgrid">${g}</div>
  <div class="legend"><span><i class="mk all"></i>DONE</span><span><i class="mk left"></i>LEFT</span><span><i class="mk plan"></i>PLAN</span><span><i class="mk off"></i>DAY OFF</span></div>
  <p class="hint">날짜를 길게 누르면 DAY OFF 도장을 찍거나 지웁니다.</p>
  <div class="top3"><h3>MOST DONE</h3>${top.length?top.slice(0,6).map(([k,c])=>`<div class="brow"><span>${esc(k)}</span><i><em style="width:${c/mx*100}%"></em></i><span>${c}×</span></div>`).join(''):'<p class="empty">이번 달에 두 번 이상 한 일정·할 일이 많이 한 순서로 여기 생깁니다.</p>'}</div>`;
}


/* ---------- 날씨 (Open-Meteo, 키 없이 사용) ---------- */
const WMO=c=>c===0?'맑음':c<=2?'구름 조금':c===3?'흐림':c<=48?'안개':c<=57?'이슬비':c<=67?'비':c<=77?'눈':c<=82?'소나기':c<=86?'눈':'뇌우';
// 환경부 예보 등급 기준 (μg/m³)
const grade=(v,cuts)=>v==null?null:v<=cuts[0]?0:v<=cuts[1]?1:v<=cuts[2]?2:3;
const GN=['좋음','보통','나쁨','매우 나쁨'];
const wxTried=new Set();
async function fetchWx(date,force){
  const W=S.weather,st=()=>$('wxSt');
  const say=m=>{if(date===cur&&st())st().textContent=m};
  if(!W.on){if(force)say('날씨가 꺼져 있습니다. SETTINGS에서 켜 주세요.');return}
  if(W.lat==null){if(force)say('SETTINGS → WEATHER에서 위치를 먼저 정해 주세요.');return}
  const diff=Math.round((pd(date)-pd(todayS()))/864e5);
  if(diff>14||diff<-60){say('이 날짜는 날씨를 불러올 수 없습니다 (오늘 기준 -60일 ~ +14일).');return}
  const key=date+W.lat+W.lon;if(!force&&wxTried.has(key))return;wxTried.add(key);
  say('날씨를 불러오는 중…');
  try{
    const q=`latitude=${W.lat}&longitude=${W.lon}&timezone=Asia%2FSeoul&start_date=${date}&end_date=${date}`;
    const [f,a]=await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?${q}&daily=weather_code,temperature_2m_max,temperature_2m_min&hourly=precipitation_probability,precipitation,weather_code`).then(r=>r.json()),
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&hourly=pm10,pm2_5`).then(r=>r.json()).catch(()=>null)]);
    if(!f.daily)throw new Error(f.reason||'no data');
    const code=f.daily.weather_code[0],mx=Math.round(f.daily.temperature_2m_max[0]),mn=Math.round(f.daily.temperature_2m_min[0]);
    const H=f.hourly,wet=h=>{const p=H.precipitation_probability&&H.precipitation_probability[h],mm=H.precipitation[h]||0;return(p!=null&&p>=50)||mm>=.5};
    const snowAt=h=>{const c=H.weather_code[h];return(c>=71&&c<=77)||c===85||c===86};
    const span=(a,b)=>{let w=false,sn=false;for(let h=a;h<b;h++)if(wet(h)){w=true;if(snowAt(h))sn=true}return{w,sn}};
    const m=span(6,12),af=span(12,18),ev=span(18,24),past=diff<0,what=(m.sn||af.sn||ev.sn)?'눈':'비';
    let adv='';
    const on=[m.w&&'오전',af.w&&'오후',ev.w&&'저녁'].filter(Boolean);
    if(on.length===3)adv=`종일 ${what}`;else if(on.length)adv=`${on.join('·')}에 ${what}`;
    if(adv)adv+=past?'.':` 예보. ${what==='눈'?'미끄럼 조심.':'우산 챙기기.'}`;
    let air='';
    if(a&&a.hourly){const avg=k=>{const v=a.hourly[k].filter(x=>x!=null);return v.length?v.reduce((x,y)=>x+y,0)/v.length:null};
      const g=Math.max(grade(avg('pm10'),[30,80,150])??-1,grade(avg('pm2_5'),[15,35,75])??-1);
      if(g>=0){air=` · 미세먼지 ${GN[g]}`;if(g>=2&&!past)adv+=(adv?' ':'')+'마스크 챙기기.'}}
    const line=`${WMO(code)} ${mn}°/${mx}°${air}.${adv?' '+adv:''}`;
    if(!force&&S.wx[date])return;   // 그 사이 직접 적었으면 덮어쓰지 않음
    S.wx[date]=line;save();
    if(date===cur&&$('wxIn'))$('wxIn').value=line;
    say(`${W.name||'현재 위치'} 기준 · Open-Meteo`);
  }catch(err){say('날씨를 불러오지 못했습니다. 인터넷 연결을 확인하고 ↻를 눌러 주세요.')}
}

/* ---------- 메인 클릭 ---------- */
$('main').addEventListener('click',e=>{
  if(e.target.closest('[data-memofold]')){S.memoOpen=!S.memoOpen;save();render();if(S.memoOpen)setTimeout(()=>$('memo')&&$('memo').focus(),0);return}
  if(e.target.closest('[data-tdfold]')){S.todoFold=!S.todoFold;save();render();return}
  if(e.target.closest('[data-sleepedit]')){openSleep();return}
  if(e.target.closest('[data-fold]')){S.sleep.fold=!S.sleep.fold;save();scrolledFor=null;lastScroll=null;render();return}
  if(e.target.closest('.slp')){S.sleep.fold=true;save();scrolledFor=null;lastScroll=null;render();return}
  const tmq=e.target.closest('[data-tmemo]');if(tmq){editTMemo(tmq.closest('.trow'),tmq.dataset.tmemo);return}
  if(e.target.closest('.tmin'))return;
  const c=e.target.closest('[data-chk]');
  if(c){const it=S.items.find(i=>i.id===c.dataset.chk),d=c.dataset.d||cur;if(!it)return;it.done=it.done||{};if(it.done[d])delete it.done[d];else it.done[d]=true;save();render();return}
  if(e.target.closest('#wxBtn')){fetchWx(cur,true);return}
  const dm=e.target.closest('[data-dump]');
  if(dm){const id=dm.dataset.did,x=S.dumps.find(z=>z.id===id);if(!x)return;
    if(dm.dataset.dump==='del'){S.dumps=S.dumps.filter(z=>z.id!==id);save();render()}
    else openEdit(null,{type:dm.dataset.dump,title:x.text,fromDump:id});return}
  const op=e.target.closest('[data-open]');if(op){cur=op.dataset.open;S.view='day';save();render();return}
  const ad=e.target.closest('[data-addat]');if(ad){openEdit(null,{date:ad.dataset.addat});return}
  if(e.target.closest('#mgrid')){const b=e.target.closest('[data-day]');if(b&&!lpFired){cur=b.dataset.day;S.view='day';save();render()}return}
  const it=e.target.closest('[data-id]');
  if(it){const x=S.items.find(i=>i.id===it.dataset.id);if(x)openEdit(x);return}
  // 타임라인 빈 곳을 누르면 그 시각으로 추가
  const tl=e.target.closest('#tl');
  if(tl&&!e.target.closest('.slp')){const y=e.clientY-tl.getBoundingClientRect().top,T=tlMap.tops;let k=0;while(k<T.length-2&&y>=T[k+1])k++;const m=Math.min(1410,Math.max(0,tlMap.vs+k*30));
    const right=(e.clientX-tl.getBoundingClientRect().left)/tl.clientWidth>.5;
    openEdit(null,right?{type:'todo',start:`${pad(m/60|0)}:${pad(m%60)}`}:{type:'event',start:`${pad(m/60|0)}:${pad(m%60)}`,end:`${pad(Math.min(23,(m+60)/60|0))}:${pad(m%60)}`})}
});
$('main').addEventListener('submit',e=>{if(e.target.id!=='dform')return;e.preventDefault();const v=$('dIn').value.trim();if(!v)return;S.dumps.push({id:uid(),text:v});save();render();setTimeout(()=>$('dIn')&&$('dIn').focus(),0)});
$('main').addEventListener('input',e=>{
  if(e.target.id==='wxIn'){const v=e.target.value;if(v.trim())S.wx[cur]=v;else delete S.wx[cur];save()}
  if(e.target.id==='memo'){const v=e.target.value;if(v.trim())S.memos[cur]=v;else delete S.memos[cur];save()}
  if(e.target.id==='wmemo'){const a=weekStart(cur),v=e.target.value;if(v.trim())S.weekMemo[a]=v;else delete S.weekMemo[a];save()}
});
// 한달: 길게 눌러 쉬는 날
let lpT=null,lpFired=false;
$('main').addEventListener('pointerdown',e=>{const b=e.target.closest('#mgrid [data-day]');if(!b)return;lpFired=false;
  lpT=setTimeout(()=>{lpFired=true;const s=b.dataset.day;if(S.off[s])delete S.off[s];else S.off[s]=true;save();render();toast(S.off[s]?'DAY OFF':'DAY OFF removed');if(navigator.vibrate)navigator.vibrate(20)},550)});
['pointerup','pointerleave','pointercancel','pointermove'].forEach(t=>$('main').addEventListener(t,e=>{if(t==='pointermove'&&Math.abs(e.movementX)+Math.abs(e.movementY)<3)return;clearTimeout(lpT)}));
$('main').addEventListener('contextmenu',e=>{if(e.target.closest('#mgrid'))e.preventDefault()});

$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.view=b.dataset.v;save();render()});
$('btnToday').onclick=()=>{cur=todayS();scrolledFor=null;render()};

/* ---------- 추가 / 수정 시트 ---------- */
let editing=null,draft=null;
$('edDays').innerHTML=[0,1,2,3,4,5,6].map(i=>`<button data-d="${i}" aria-pressed="false" aria-label="${WDE[i]}">${WD1[i]}</button>`).join('');
const edKindUI=()=>{const ev=draft.type==='event';setSeg($('edKind'),draft.type);$('edMemoWrap').hidden=ev;
  $('edTimed').checked=draft.timed;
  $('edTimedTxt').textContent=ev?'SET TIME (START – END)':'SET TIME';
  $('edWhen').hidden=!draft.timed;$('edWhen').classList.toggle('todo',!ev);
  $('edTimeHint').hidden=draft.timed;
  if(draft.timed&&!$('edS').value){$('edS').value='09:00';if(ev&&!$('edE').value)$('edE').value='10:00'}};
$('edTimed').onchange=()=>{draft.timed=$('edTimed').checked;edKindUI()};
const edDaysUI=()=>{for(const b of $('edDays').children){const on=draft.days.includes(+b.dataset.d);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}$('edRepTxt').textContent=repText(draft.days)};
function openEdit(it,pre){
  editing=it||null;
  draft=it?{type:it.type,days:[...(it.days||[])],star:!!it.star,timed:tOf(it)!=null}
          :{type:(pre&&pre.type)||'event',days:[],star:false,timed:!!(pre&&pre.start)};
  draft.fromDump=pre&&pre.fromDump;
  $('edTtl').textContent=it?'EDIT':'NEW';
  $('edTitle').value=it?it.title:(pre&&pre.title)||'';
  // 반복 항목은 반복 시작일을, 아니면 그 항목의 날짜를 보여줌
  $('edDate').value=it?it.date:(pre&&pre.date)||cur;
  $('edS').value=it?(it.type==='event'?it.start:it.time)||'':(pre&&pre.start)||'';
  if(pre&&pre.start&&pre.type==='todo')draft.timed=true;
  $('edE').value=it?(it.end||''):(pre&&pre.end)||'';
  $('edMemo').value=it?((it.memo||{})[cur]||''):'';{const X=pd(cur);$('edMemoDay').textContent=`${pad(X.getMonth()+1)}.${pad(X.getDate())} ONLY`}
  $('edStar').setAttribute('aria-pressed',draft.star);
  $('edDel').hidden=!it;$('edDelAsk').hidden=true;
  edKindUI();edDaysUI();$('dlgEdit').showModal();
  if(!it)setTimeout(()=>$('edTitle').focus(),50);
}
$('edKind').onclick=e=>{const b=e.target.closest('button');if(!b)return;draft.type=b.dataset.v;edKindUI()};
$('edStar').onclick=()=>{draft.star=!draft.star;$('edStar').setAttribute('aria-pressed',draft.star)};
$('edDays').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=+b.dataset.d,i=draft.days.indexOf(d);if(i<0)draft.days.push(d);else draft.days.splice(i,1);edDaysUI()};
$('edQuick').onclick=e=>{const q=e.target.closest('button')?.dataset.q;if(!q)return;draft.days={all:[0,1,2,3,4,5,6],wk:[1,2,3,4,5],we:[0,6],none:[]}[q];edDaysUI()};
$('edSave').onclick=()=>{
  const title=$('edTitle').value.trim();if(!title){$('edTitle').focus();toast('Add a title');return}
  const date=$('edDate').value||cur,ev=draft.type==='event';
  let st=draft.timed?$('edS').value:'',en=draft.timed&&ev?$('edE').value:'';
  if(draft.timed&&!st){toast('Set a time or uncheck SET TIME');return}
  if(ev&&en&&mins(en)<=mins(st)){toast('END must be after START');return}
  // 반복 시작일이 선택한 요일이 아니어도 그 날부터 해당 요일에 나타남
  const o={type:draft.type,title,star:draft.star,date,days:[...draft.days].sort(),
    start:ev?st:'',end:ev?en:'',time:ev?'':st};
  const mv=draft.type==='todo'?$('edMemo').value.trim():'';
  if(editing)Object.assign(editing,o);else S.items.push({id:uid(),done:{},skip:{},...o});
  {const t=editing||S.items.at(-1);if(t.type==='todo'){t.memo=t.memo||{};if(mv)t.memo[cur]=mv;else delete t.memo[cur]}}
  if(draft.fromDump)S.dumps=S.dumps.filter(z=>z.id!==draft.fromDump);
  save();$('dlgEdit').close();
  if(!editing&&date!==cur&&S.view!=='week'&&S.view!=='month'){cur=date}
  render();toast(editing?'SAVED':'ADDED');
};
$('edDel').onclick=()=>{if(!editing)return;
  if(editing.days&&editing.days.length){$('edDelAsk').hidden=false;return}
  S.items=S.items.filter(i=>i!==editing);save();$('dlgEdit').close();render();toast('DELETED')};
$('edDelOne').onclick=()=>{editing.skip=editing.skip||{};editing.skip[cur]=true;save();$('dlgEdit').close();render();toast('DELETED THIS DAY')};
$('edDelAll').onclick=()=>{S.items=S.items.filter(i=>i!==editing);save();$('dlgEdit').close();render();toast('DELETED ALL DAYS')};
$('btnAdd').onclick=()=>openEdit(null,{date:cur});


/* ---------- 그날 수면 시간 ---------- */
function openSleep(){const o=sleepOf(cur),D=pd(cur);$('slDay').textContent=`${pad(D.getMonth()+1)}.${pad(D.getDate())} ${WDE[D.getDay()]}`;
  $('slBed').value=o.bed;$('slWake').value=o.wake;$('slReset').hidden=!(S.sleepDay&&S.sleepDay[cur]);
  $('slDef').textContent=`DEFAULT ${S.sleep.bed}–${S.sleep.wake}`;$('dlgSleep').showModal()}
$('slSave').onclick=()=>{const v={bed:$('slBed').value,wake:$('slWake').value};if(!v.bed||!v.wake){toast('Set both times');return}
  S.sleepDay=S.sleepDay||{};if(v.bed===S.sleep.bed&&v.wake===S.sleep.wake)delete S.sleepDay[cur];else S.sleepDay[cur]=v;
  save();$('dlgSleep').close();render();toast('SLEEP SAVED')};
$('slReset').onclick=()=>{if(S.sleepDay)delete S.sleepDay[cur];save();$('dlgSleep').close();render();toast('BACK TO DEFAULT')};

/* ---------- 영수증 시트 ---------- */
let rcKind='day',lastBlob=null,lastHmm=null;
// 용지: TYPE(RECEIPT/LABEL)마다 크기 목록과 마지막 선택을 따로 둠
const SIZES={receipt:[['57','57mm'],['80','80mm'],['c','CUSTOM']],label:[['70','50×70'],['80','50×80'],['90','50×90'],['100','50×100'],['c','CUSTOM']]};
// 영수증 프린터는 용지 양옆에 인쇄 안 되는 여백이 있음: 57mm 용지 → 인쇄 폭 48mm, 80mm → 72mm
const printW=w=>w>=70?w-8:w-9;
function paper(){const o=S.out;
  if(o.type==='receipt'){
    if(o.rsize==='57')return{paperW:57,wmm:48,hmm:null};
    if(o.rsize==='80')return{paperW:80,wmm:72,hmm:null};
    const pw=Math.max(30,Math.min(120,+o.rcw||57)),h=+o.rch;return{paperW:pw,wmm:printW(pw),hmm:h>=20?Math.min(400,h):null}}
  if(o.size==='c')return{paperW:Math.max(20,+o.cw||50),wmm:Math.max(20,+o.cw||50),hmm:Math.max(20,+o.ch||70)};
  return{paperW:50,wmm:50,hmm:+o.size}}
function openRcpt(){rcKind=S.view;syncRc();$('dlgRcpt').showModal();drawRc()}
function syncRc(){const o=S.out,isR=o.type==='receipt',cur_=isR?o.rsize:o.size;
  setSeg($('rcKind'),rcKind);setSeg($('rcFmt'),o.fmt||'receipt');setSeg($('rcType'),o.type);
  $('rcSize').innerHTML=SIZES[o.type].map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');setSeg($('rcSize'),cur_);
  $('rcCustom').hidden=cur_!=='c';
  $('rcW').value=isR?o.rcw:o.cw;$('rcH').value=isR?(o.rch||''):o.ch;$('rcH').placeholder=isR?'AUTO':'';
  $('rcW').setAttribute('aria-label',isR?'Paper width mm':'Width mm')}
let drawSeq=0;
async function drawRc(){
  const my=++drawSeq,P=paper();
  const r=await window.Receipt.render({kind:rcKind,date:cur,wmm:P.wmm,hmm:P.hmm,dpi:S.out.dpi||203,fmt:S.out.fmt||'receipt',autoF:1,maxF:1,no:S.out.no+1,api:API});
  if(my!==drawSeq)return;
  lastHmm=r.hmm;
  $('rcImg').src=r.canvas.toDataURL('image/png');
  lastBlob=null;r.canvas.toBlob(b=>{if(my===drawSeq)lastBlob=b},'image/png');
  const isR=S.out.type==='receipt',len=P.hmm||Math.ceil(r.hmm);
  $('rcLen').textContent=`PRINT 입력값 · 너비 ${P.wmm}mm · 높이 ${len}mm${P.hmm?'':' (AUTO)'}`;
  $('rcInfo').innerHTML=(isR?`${P.paperW}MM 용지 · 인쇄 폭 ${P.wmm}MM`:`LABEL ${P.wmm}×${P.hmm}MM`)
    +` · ${r.canvas.width}×${r.canvas.height}PX · ${S.out.dpi||203}DPI`+(r.scale<.999?` · TEXT ${Math.round(r.scale*100)}%`:'')
    +(r.overflow?' · <b style="color:#c62828">내용이 길어 아래가 잘립니다. 길이를 늘려 주십시오.</b>':'');
}
const fname=()=>{const P=paper();return`${S.out.type}-${rcKind}-${cur}-${P.paperW}x${P.hmm||Math.round(lastHmm||0)}.png`};
const bump=()=>{S.out.no++;save()};
$('btnRcpt').onclick=openRcpt;
$('rcKind').onclick=e=>{const b=e.target.closest('button');if(!b)return;rcKind=b.dataset.v;syncRc();drawRc()};
$('rcFmt').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.out.fmt=b.dataset.v;save();syncRc();drawRc()};
$('rcType').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.out.type=b.dataset.v;save();syncRc();drawRc()};
$('rcSize').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(S.out.type==='receipt')S.out.rsize=b.dataset.v;else S.out.size=b.dataset.v;save();syncRc();drawRc()};
['rcW','rcH'].forEach(id=>$(id).addEventListener('input',()=>{const w=$('rcW').value,h=$('rcH').value;
  if(S.out.type==='receipt'){S.out.rcw=+w;S.out.rch=h}else{S.out.cw=+w;S.out.ch=+h}save();drawRc()}));
$('rcSave').onclick=()=>{if(!lastBlob){toast('Rendering…');return}
  const a=document.createElement('a');a.href=URL.createObjectURL(lastBlob);a.download=fname();document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);bump();drawRc();toast('PNG SAVED')};
if($('rcPrint'))$('rcPrint').onclick=()=>{const P=paper(),h=P.hmm||lastHmm||100;
  $('pageSize').textContent=`@page{size:${P.wmm}mm ${h}mm;margin:0}@media print{#prt img{width:${P.wmm}mm;height:${h}mm}}`;
  $('prtImg').src=$('rcImg').src;bump();setTimeout(()=>{try{window.print()}catch(_){toast('Print blocked. Use SAVE PNG')}},200)};

/* ---------- 관리 시트 ---------- */
function openSet(){setSeg($('stDpi'),S.out.dpi||203);$('stVer').textContent=`VERSION ${VERSION}`;setSeg($('stWx'),S.weather.on?1:0);$('stLoc').textContent=S.weather.lat==null?'NOT SET':(S.weather.name||`${S.weather.lat.toFixed(2)}, ${S.weather.lon.toFixed(2)}`);$('stCityRes').innerHTML='';
  setSeg($('stSleep'),S.sleep.show?1:0);$('stBed').value=S.sleep.bed;$('stWake').value=S.sleep.wake;
  $('stMsgD').value=S.out.msg.d;$('stMsgN').value=S.out.msg.n||'';$('stMsgW').value=S.out.msg.w;$('stMsgM').value=S.out.msg.m;$('stMsg').textContent='';$('stImpAsk').hidden=true;$('dlgSet').showModal()}
$('btnSet').onclick=openSet;
$('stTest').onclick=()=>{const cv=window.Receipt.testPNG(60,30,S.out.dpi||203);cv.toBlob(b=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);
  a.download=`print-test-60mm-${S.out.dpi||203}dpi.png`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast('TEST PNG SAVED')},'image/png')};
$('stDpi').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.out.dpi=+b.dataset.v;save();setSeg($('stDpi'),b.dataset.v)};
$('stWx').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.weather.on=b.dataset.v==='1';save();setSeg($('stWx'),b.dataset.v)};
const setLoc=(lat,lon,name)=>{S.weather.lat=+(+lat).toFixed(4);S.weather.lon=+(+lon).toFixed(4);S.weather.name=name;save();
  $('stLoc').textContent=name||`${S.weather.lat}, ${S.weather.lon}`;$('stCityRes').innerHTML='';wxTried.clear();delete S.wx[todayS()];render()};
$('stGeo').onclick=()=>{if(!navigator.geolocation){$('stMsg').textContent='이 브라우저는 위치 기능을 지원하지 않습니다.';return}
  $('stLoc').textContent='위치 확인 중…';
  navigator.geolocation.getCurrentPosition(p=>setLoc(p.coords.latitude,p.coords.longitude,'현재 위치'),
    ()=>{$('stLoc').textContent=S.weather.name||'NOT SET';$('stMsg').textContent='위치 권한이 거부되었습니다. 도시 이름으로 검색해 주세요.'},{timeout:10000,maximumAge:36e5})};
$('stCityForm').onsubmit=async e=>{e.preventDefault();const q=$('stCity').value.trim();if(!q)return;$('stCityRes').innerHTML='<p class="hint">검색 중…</p>';
  try{const r=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=ko&format=json`).then(r=>r.json());
    const L=r.results||[];
    $('stCityRes').innerHTML=L.length?L.map((x,i)=>`<button class="chipbtn" data-i="${i}">${esc(x.name)}${x.admin1?' · '+esc(x.admin1):''}${x.country_code&&x.country_code!=='KR'?' · '+esc(x.country_code):''}</button>`).join(''):'<p class="hint">결과가 없습니다. 시·구 이름으로 다시 검색해 주세요 (예: 마포구, Seoul).</p>';
    $('stCityRes').onclick=ev=>{const b=ev.target.closest('[data-i]');if(!b)return;const x=L[+b.dataset.i];setLoc(x.latitude,x.longitude,x.name)}}
  catch(_){$('stCityRes').innerHTML='<p class="hint">검색하지 못했습니다. 인터넷 연결을 확인해 주세요.</p>'}};

$('stSleep').onclick=e=>{const b=e.target.closest('button');if(!b)return;S.sleep.show=b.dataset.v==='1';save();setSeg($('stSleep'),b.dataset.v);render()};
$('stBed').onchange=()=>{S.sleep.bed=$('stBed').value;save();render()};
$('stWake').onchange=()=>{S.sleep.wake=$('stWake').value;save();render()};
[['stMsgD','d'],['stMsgW','w'],['stMsgM','m'],['stMsgN','n']].forEach(([id,k])=>$(id).addEventListener('input',()=>{S.out.msg[k]=$(id).value;save()}));
$('stExp').onclick=()=>{const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download=`label-planner-${todayS()}.json`;document.body.appendChild(a);a.click();a.remove();
  $('stMsg').textContent=`내보냈습니다 · 일정·할 일 ${S.items.length}개 · 메모 ${Object.keys(S.memos).length}개`};
let pending=null;
$('stImp').onclick=()=>$('stFile').click();
$('stFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const d=JSON.parse(await f.text());if(!Array.isArray(d.items))throw 0;pending=d;
    $('stImpTxt').textContent=`파일: 일정·할 일 ${d.items.length}개. 합치기는 없는 기록만 더하고, 바꾸기는 지금 기록을 지운 뒤 파일 내용으로 바꿉니다.`;$('stImpAsk').hidden=false}
  catch(_){$('stMsg').textContent='이 파일은 읽을 수 없습니다.'}};
$('stMerge').onclick=()=>{if(!pending)return;const ids=new Set(S.items.map(i=>i.id));
  for(const it of pending.items)if(!ids.has(it.id))S.items.push(it);
  const dids=new Set(S.dumps.map(x=>x.id));for(const x of pending.dumps||[])if(!dids.has(x.id))S.dumps.push(x);
  for(const k of['memos','weekMemo','off'])for(const[kk,v]of Object.entries(pending[k]||{}))if(!(kk in S[k]))S[k][kk]=v;
  save();pending=null;$('stImpAsk').hidden=true;render();$('stMsg').textContent='합쳤습니다.'};
$('stReplace').onclick=()=>{if(!pending)return;const keep=S.view;S=Object.assign(DEF(),pending);S.view=keep;save();pending=null;$('stImpAsk').hidden=true;render();$('stMsg').textContent='바꿨습니다.'};
let clr=0,clrT;
$('stClear').onclick=()=>{if(!clr){clr=1;$('stClear').querySelector('b').textContent='TAP AGAIN TO CLEAR';clrT=setTimeout(()=>{clr=0;$('stClear').querySelector('b').textContent='CLEAR ALL'},3500);return}
  clearTimeout(clrT);clr=0;$('stClear').querySelector('b').textContent='CLEAR ALL';
  S.items=[];S.dumps=[];S.memos={};S.weekMemo={};S.off={};save();render();$('stMsg').textContent='모두 지웠습니다.'};
$('stDemo').onclick=()=>{
  const t=todayS(),ws=weekStart(t),mk=(o)=>({id:uid(),done:{},skip:{},star:false,days:[],start:'',end:'',time:'',...o});
  S.items.push(
    mk({type:'event',title:'모닝 요가',date:addD(ws,-14),start:'08:00',end:'09:00',days:[1,3,5]}),
    mk({type:'event',title:'영어 쉐도잉',date:addD(ws,-14),start:'19:15',end:'19:45',days:[2,4]}),
    mk({type:'event',title:'SQL 강의 듣기',date:t,start:'10:00',end:'12:00',star:true}),
    mk({type:'event',title:'점심 약속',date:t,start:'12:30',end:'13:30'}),
    mk({type:'todo',title:'독서 30쪽',date:addD(ws,-14),days:[0,1,2,3,4,5,6]}),
    mk({type:'todo',title:'약 챙겨 먹기',date:addD(ws,-14),time:'21:00',days:[0,1,2,3,4,5,6]}),
    mk({type:'todo',title:'택배 반품 접수',date:t,star:true}),
    mk({type:'todo',title:'도서관 책 반납',date:addD(t,1)}));
  for(let i=1;i<=12;i++){const d=addD(t,-i);const r=S.items.find(x=>x.title==='독서 30쪽');if(i%3)r.done[d]=true}
  if(!S.memos[t])S.memos[t]='저녁에 장보기 목록 정리하기.';
  save();render();$('stMsg').textContent='예시를 넣었습니다. 필요 없으면 하나씩 지우거나 모두 지우기를 누르십시오.'};

/* ---------- 영수증용 API ---------- */
const dayOfYear=s=>{const X=pd(s);return Math.round((X-new Date(X.getFullYear(),0,1))/864e5)+1};
const API={occurs,dayOfYear,dayItems,isDone,dayStat,rangeStat,sleepSpan,sleepRanges,sleepOf,evRange,mins,pd,ds,addD,pad,WD,weekStart,monthFirst,monthDays,monthTop,tOf,
  get S(){return S},today:todayS};
window.PlannerAPI=API;

render();
})();

// 첫 화면(SASA WORKS)으로 돌아가기: 화면 왼쪽 끝에서 오른쪽으로 밀기
(() => {
  let sx = null, sy = 0;
  addEventListener('touchstart', e => { const t = e.touches[0]; sx = t.clientX < 32 && !document.querySelector('dialog[open]') ? t.clientX : null; sy = t.clientY; }, { passive: true });
  addEventListener('touchend', e => {
    if (sx === null) return; const t = e.changedTouches[0];
    if (t.clientX - sx > 70 && Math.abs(t.clientY - sy) < 50) location.href = '/';
    sx = null;
  }, { passive: true });
})();
