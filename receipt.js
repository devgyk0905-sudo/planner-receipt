/* 라벨 영수증 렌더러
   논리 좌표: 1mm = 4.8단위 (가로 50mm = 240). 글씨 배율 f를 자동으로 찾아 세로 길이에 맞춤.
   출력: 흑백 1비트 PNG (감열 인쇄용) */
(()=>{
'use strict';
const FAM='"Departure Mono","Galmuri11",ui-monospace,monospace';
const MM=4.8;

async function fontsReady(){
  if(!document.fonts)return;
  try{await Promise.all([
    document.fonts.load(`16px "Departure Mono"`,'0123 ABC'),
    document.fonts.load(`16px "Galmuri11"`,'가나다'),
    document.fonts.load(`700 16px "Galmuri11"`,'가나다')])}catch(_){}
}

/* ===== 영수증 9종: STYLE(day/week/month) × FORMAT(receipt/boarding/facts) =====
   시안은 57mm 인쇄 폭 384px 기준으로 그렸고, 여기서는 px 값에 K를 곱해 논리 단위로 바꿈 */
const K=.6;
const WDE=['SUN','MON','TUE','WED','THU','FRI','SAT'],MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
// 등급 기준: 0~49 / 50~75 / 76~100
const tier=(p,names)=>p>=76?names[2]:p>=50?names[1]:names[0];
const pct=(a,b)=>b?Math.round(a/b*100):0;
const hm=m=>`${m/60|0}H${m%60?String(m%60).padStart(2,'0')+'M':''}`;
const hmLow=m=>`${m/60|0}h${m%60?String(m%60).padStart(2,'0')+'m':''}`;
// 날씨 줄에서 "흐림 3°/9°" 부분만
const wxShort=w=>w?String(w).split(/ · |\. /)[0].replace(/\.$/,'').trim():'';

function build(o){
  const A=o.api,S=A.S,{pad,pd,addD,mins}=A,d=o.date,D=pd(d),fmt=o.fmt||'receipt';
  const no=String(o.no).padStart(4,'0');
  const B=[];const add=f=>B.push(f);
  /* ---------- 그리기 블록 ---------- */
  const z=(R,px)=>R.s(px*K);
  const F=(R,px,b)=>R.font(px*K,b);
  const GAP=px=>add(R=>{R.y+=z(R,px)});
  const T=(t,px=16,{b=0,al='left',lh=1.35}={})=>add(R=>{F(R,px,b);const ls=R.wrap(String(t),R.IW);
    ls.forEach((l,i)=>R.text(l,al==='center'?R.cx:al==='right'?R.Rt:R.L,R.y+i*z(R,px*lh),al));R.y+=ls.length*z(R,px*lh)});
  // 왼쪽(줄바꿈) + 오른쪽(한 줄) 한 행
  const ROW=(l,r='',px=16,{b=0,rb=b}={})=>add(R=>{F(R,px,rb);const rw=r?R.w(r)+z(R,8):0;F(R,px,b);
    const ls=R.wrap(String(l),R.IW-rw);ls.forEach((x,i)=>R.text(x,R.L,R.y+i*z(R,px*1.35)));
    if(r){F(R,px,rb);R.text(r,R.Rt,R.y,'right')}R.y+=ls.length*z(R,px*1.35)});
  const HR=(k='solid')=>add(R=>{const m=k==='thick'?6:8;R.y+=z(R,m);
    if(R.go){const c=R.c;
      if(k==='dash'){c.save();c.lineWidth=z(R,2);c.setLineDash([z(R,6),z(R,4)]);c.beginPath();c.moveTo(R.L,R.y+z(R,1));c.lineTo(R.Rt,R.y+z(R,1));c.stroke();c.restore()}
      else c.fillRect(R.L,R.y,R.IW,z(R,k==='thick'?8:k==='mid'?4:k==='thin'?1:2))}
    R.y+=z(R,k==='thick'?8:k==='mid'?4:k==='thin'?1:2)+z(R,m)});
  const LAB=t=>T(t,11);
  // 검은 띠 헤더 (위·양옆 끝까지)
  const BAND=(l,r,lines,px)=>add(R=>{const h=z(R,16)+z(R,12*1.35)+z(R,6)+lines.length*z(R,px*1.05)+z(R,14);
    if(R.go){R.c.fillRect(0,0,R.LW,h);R.c.fillStyle='#fff'}
    let y=z(R,16);F(R,12);R.text(l,R.L,y);R.text(r,R.Rt,y,'right');y+=z(R,12*1.35)+z(R,6);
    F(R,px,1);lines.forEach((t,i)=>R.text(t,R.L,y+i*z(R,px*1.05)));
    if(R.go)R.c.fillStyle='#000';R.y=h+z(R,8)});
  // 2칸 정보: [라벨, 값, 작은 설명] 왼쪽/오른쪽
  const GRID=(left,right,vpx=16,{b=1}={})=>add(R=>{const col=(cell,al)=>{if(!cell)return 0;const x=al==='right'?R.Rt:R.L;let y=R.y;
      F(R,11);R.text(cell[0],x,y,al);y+=z(R,11*1.35);F(R,vpx,b);R.text(cell[1],x,y,al);y+=z(R,vpx*1.15);
      if(cell[2]){F(R,13);R.text(cell[2],x,y,al);y+=z(R,13*1.35)}return y-R.y};
    R.y+=Math.max(col(left,'left'),col(right,'right'))+z(R,4)});
  const BAR=code=>add(R=>{const bw=R.IW-z(R,44),bh=z(R,46);R.y+=z(R,8);R.barcode((code+no+code.split('').reverse().join('')).replace(/\D/g,''),R.cx-bw/2,R.y,bw,bh);R.y+=bh+z(R,2);
    F(R,12);R.text(code.split('').join(' '),R.cx,R.y,'center');R.y+=z(R,12*1.35)});
  const TEAR=()=>add(R=>{R.y+=z(R,12);if(R.go){const c=R.c;c.save();c.lineWidth=z(R,2);c.setLineDash([z(R,6),z(R,4)]);c.beginPath();c.moveTo(0,R.y);c.lineTo(R.LW,R.y);c.stroke();c.restore();
      F(R,16);const w=R.w('✂');c.fillStyle='#fff';c.fillRect(R.L,R.y-z(R,9),w+z(R,8),z(R,18));c.fillStyle='#000';R.text('✂',R.L+z(R,4),R.y-z(R,9))}
    R.y+=z(R,10)});
  const PLANE=()=>T('- - - - - - ✈ - - - - - -',16,{al:'center'});
  // 테두리 상자 (FACTS): 안쪽 여백만큼 L/Rt를 줄였다가 끝에서 테두리를 그림
  const BOX0=()=>add(R=>{R._b={y:R.y,L:R.L,Rt:R.Rt};const i=z(R,3+8);R.L+=i;R.Rt-=i;R.IW=R.Rt-R.L;R.y+=z(R,3+6)});
  const BOX1=()=>add(R=>{R.y+=z(R,3+6);const b=R._b;if(R.go){R.c.lineWidth=z(R,3);R.c.strokeRect(b.L+z(R,1.5),b.y+z(R,1.5),b.Rt-b.L-z(R,3),R.y-b.y-z(R,3))}
    R.L=b.L;R.Rt=b.Rt;R.IW=R.Rt-R.L});
  // 습관 줄: 제목 ……… ■□·■ n/m
  const HAB=list=>list.forEach(h=>add(R=>{F(R,16);const tail=` ${h.done}/${h.due}`,tw=R.w(tail),sq=z(R,11),gp=z(R,3),bw=7*sq+6*gp;
    const ls=R.wrap(h.title,R.IW-bw-tw-z(R,10));ls.forEach((x,i)=>R.text(x,R.L,R.y+i*z(R,16*1.35)));
    const x0=R.Rt-tw-bw,y0=R.y+z(R,4.5);
    if(R.go){const c=R.c;c.lineWidth=z(R,1.5);h.days.forEach((v,i)=>{const x=x0+i*(sq+gp);
      if(v===2)c.fillRect(x,y0,sq,sq);else if(v===1)c.strokeRect(x+z(R,.75),y0+z(R,.75),sq-z(R,1.5),sq-z(R,1.5));else c.fillRect(x+sq/2-z(R,1),y0+sq/2-z(R,1),z(R,2),z(R,2))})}
    R.text(tail,R.Rt,R.y,'right');R.y+=ls.length*z(R,16*1.35)}));
  // 한 달 달력 (월요일 시작)
  const CAL=first=>add(R=>{const n=A.monthDays(first),lead=(pd(first).getDay()+6)%7,cw=R.IW/7,ch=z(R,30),t=A.today();
    F(R,11,1);['M','T','W','T','F','S','S'].forEach((w,i)=>R.text(w,R.L+cw*i+cw/2,R.y,'center'));R.y+=z(R,11*1.35)+z(R,3);
    const rows=Math.ceil((lead+n)/7);
    if(R.go){const c=R.c;for(let i=0;i<n;i++){const k=lead+i,s=addD(first,i),st=A.dayStat(s),x=R.L+cw*(k%7)+cw/2,y=R.y+ch*(k/7|0)+ch/2,r=z(R,13);
      let mk='';if(S.off[s])mk='off';else if(st.ev+st.td){if(s>t)mk='plan';else if(!st.td||st.dn===st.td)mk='all';else mk='left'}
      c.lineWidth=z(R,2);c.beginPath();c.arc(x,y,r,0,7);
      if(mk==='all')c.fill();else if(mk==='left')c.stroke();
      else if(mk==='plan'){c.save();c.setLineDash([z(R,3),z(R,3)]);c.stroke();c.restore()}
      else if(mk==='off'){c.stroke();c.beginPath();c.arc(x,y,r-z(R,4),0,7);c.stroke()}
      F(R,13);c.fillStyle=mk==='all'?'#fff':'#000';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),x,y+z(R,.5));c.fillStyle='#000';c.textAlign='left';c.textBaseline='top'}}
    R.y+=rows*ch+z(R,4);
    // 범례
    const L=[['all','DONE'],['left','LEFT'],['plan','PLAN'],['off','OFF']];F(R,11);const r=z(R,5),gp=z(R,10);
    const tot=L.reduce((a,[,t])=>a+r*2+z(R,3)+R.w(t)+gp,-gp);let x=R.cx-tot/2;
    for(const[k,t]of L){const y=R.y+z(R,6.5);if(R.go){const c=R.c;c.lineWidth=z(R,1.5);c.beginPath();c.arc(x+r,y,r,0,7);
        if(k==='all')c.fill();else if(k==='plan'){c.save();c.setLineDash([z(R,2),z(R,2)]);c.stroke();c.restore()}else{c.stroke();if(k==='off'){c.beginPath();c.arc(x+r,y,r*.45,0,7);c.stroke()}}}
      x+=r*2+z(R,3);R.text(t,x,R.y);x+=R.w(t)+gp}
    R.y+=z(R,11*1.35)});

  /* ---------- 데이터 ---------- */
  const yy=String(D.getFullYear()).slice(2),ymd=`${D.getFullYear()}.${pad(D.getMonth()+1)}.${pad(D.getDate())}`;
  const sleepLen=s=>{const sp=A.sleepSpan(s);return sp?sp.len:null};
  const avgSleep=days=>{const v=days.filter(s=>s<=A.today()).map(sleepLen).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null};
  const evLine=e=>{const t=A.tOf(e);return t==null?'ALL DAY':e.start};
  const durTxt=e=>{if(!e.start)return'';const[a,b]=A.evRange(e);return hm(b-a)};
  const msg=S.out.msg||{};
  // 한 주(월~일)의 습관: 반복되는 할 일만
  const habits=ws=>{const days=[...Array(7)].map((_,i)=>addD(ws,i));const list=[];
    for(const it of S.items){if(it.type!=='todo'||!it.days||!it.days.length)continue;
      const st=days.map(s=>A.occurs(it,s)?(A.isDone(it,s)?2:1):0);if(!st.some(Boolean))continue;
      list.push({title:it.title,days:st,done:st.filter(v=>v===2).length,due:st.filter(Boolean).length})}
    return list};
  // 주차 이름: 목요일이 속한 달 기준 (예: 11.30~12.06 → DEC WEEK 01)
  const sumTo=days=>{let ev=0,td=0,dn=0;for(const s of days){if(s>A.today())continue;const x=A.dayStat(s);ev+=x.ev;td+=x.td;dn+=x.dn}return{ev,td,dn}};
  const future=s=>s>A.today();
  const weekName=ws=>{const th=pd(addD(ws,3));return`${MON[th.getMonth()]} WEEK ${pad(Math.floor((th.getDate()-1)/7)+1)}`};

  /* ================= DAY ================= */
  if(o.kind==='day'){
    const{ev,td}=A.dayItems(d),st=A.dayStat(d),p=pct(st.dn,st.td),so=A.sleepOf(d),sl=sleepLen(d);
    const wx=(S.wx&&S.wx[d])||'',memo=(S.memos[d]||'').trim()||msg.n||'';
    const timed=ev.filter(e=>A.tOf(e)!=null);
    const tm=t=>((t.memo||{})[d]||'').trim();
    const TM=(t,ind='     ')=>{const m=tm(t);if(m)T(ind+m,13)};
    const tdLine=t=>(t.time?t.time+' ':'')+(t.star?'★ ':'')+t.title;
    if(fmt==='receipt'){
      T('PLANNER',30,{b:1,al:'center',lh:1.1});T('RECEIPT',30,{b:1,al:'center',lh:1.1});GAP(6);
      T('BRANCH: TODAY',13,{al:'center'});T(`OPEN ${so.wake} - ${so.bed}`,13,{al:'center'});
      HR();ROW('CASHIER','YOU');ROW('RECEIPT #',no);GAP(4);ROW(`DATE: ${ymd}`,WDE[D.getDay()]);
      HR('dash');
      if(ev.length)ev.forEach(e=>ROW(`${evLine(e)} ${e.star?'★ ':''}${e.title}`,durTxt(e)));else T('NO EVENTS',13);
      HR('dash');LAB('TO DO');
      if(td.length)td.forEach(t=>{ROW('1 x '+tdLine(t),A.isDone(t,d)?'[x]':'[ ]');TM(t,'    ')});else T('NOTHING TO DO',13);
      HR('dash');ROW('SUBTOTAL TO DO',String(st.td));ROW('DONE',String(st.dn));
      HR();ROW('TOTAL',p+'%',19,{b:1});GAP(6);
      if(sl!=null){ROW('PAID WITH','SLEEP');ROW('AMOUNT',hm(sl))}
      if(wxShort(wx))ROW('WEATHER',wxShort(wx));
      if(memo){HR('dash');T('NOTE: '+memo,13)}
      BAR(d.replace(/-/g,''));GAP(8);T('NO REFUNDS ON TIME SPENT.',13,{al:'center'});if(msg.d)T(msg.d,13,{al:'center'});
    }
    if(fmt==='boarding'){
      BAND('PLANNER AIR',`DAY ${A.dayOfYear(d)}`,['BOARDING','PASS'],34);
      GRID(['FROM',so.bed,'SLEEP'],['TO',so.wake,'WAKE UP'],30);PLANE();
      GRID(['DATE',`${yy}.${pad(D.getMonth()+1)}.${pad(D.getDate())}`],['GATE',WDE[D.getDay()]]);
      GRID(['BOARDING',timed[0]?timed[0].start:'--:--'],['CLASS',tier(p,['ECONOMY','BUSINESS','FIRST'])]);
      if(wxShort(wx))GRID(['WEATHER',wxShort(wx)],null);
      HR();LAB('ITINERARY');
      if(ev.length)ev.forEach(e=>ROW(`${evLine(e)} ${e.star?'★ ':''}${e.title}`,e.end?'-'+e.end:''));else T('NO EVENTS',13);
      HR('dash');LAB('CHECK-IN');
      if(td.length)td.forEach(t=>{T(`${A.isDone(t,d)?'[x]':'[ ]'} ${tdLine(t)}`);TM(t,'    ')});else T('NOTHING TO DO',13);
      if(memo){HR('dash');T('NOTE: '+memo,13)}
      TEAR();ROW(`${yy}.${pad(D.getMonth()+1)}.${pad(D.getDate())} ${WDE[D.getDay()]}`,`DONE ${st.dn}/${st.td}`,12,{b:1});
      BAR(d.replace(/-/g,''));
    }
    if(fmt==='facts'){
      BOX0();T('DAY FACTS',31,{b:1,lh:1});T(`${ymd} ${WDE[D.getDay()]}`,13);
      HR('solid');ROW('Serving size','1 DAY',16,{b:1});if(sl!=null)T(`Sleep ${so.bed}-${so.wake} (${hmLow(sl)})`,13);
      HR('thick');LAB('AMOUNT PER DAY');ROW('Done',p+'%',24,{b:1});HR('mid');ROW('','% Done',12);
      ROW(`Events ${ev.length}`,'',16,{b:1});ev.forEach(e=>ROW(`   ${evLine(e)} ${e.star?'★ ':''}${e.title}`));
      HR('thin');ROW(`To do ${st.td}`,p+'%',16,{b:1});td.forEach(t=>{ROW('   '+tdLine(t),A.isDone(t,d)?'✓':'-');TM(t,'      ')});
      HR('thick');if(wx)T('Weather: '+wx,12);if(memo)T('Note: '+memo,12);
      HR('thin');T("* Percent of today's to-dos completed. Results may vary by sleep.",12);BOX1();
    }
  }

  /* ================= WEEK ================= */
  if(o.kind==='week'){
    const ws=A.weekStart(d),we=addD(ws,6),W0=pd(ws),W1=pd(we),days=[...Array(7)].map((_,i)=>addD(ws,i));
    const st=sumTo(days),p=pct(st.dn,st.td),hb=habits(ws),avg=avgSleep(days),wn=weekName(ws);
    const memo=(S.weekMemo[ws]||'').trim();
    const rng=`${W0.getFullYear()}.${pad(W0.getMonth()+1)}.${pad(W0.getDate())} - ${pad(W1.getMonth()+1)}.${pad(W1.getDate())}`;
    const dl=s=>{const X=pd(s);return`${WDE[X.getDay()]} ${pad(X.getMonth()+1)}.${pad(X.getDate())}`};
    if(fmt==='receipt'){
      T('WEEKLY',30,{b:1,al:'center',lh:1.1});T('STATEMENT',30,{b:1,al:'center',lh:1.1});GAP(6);
      T('PLANNER RECEIPT',13,{al:'center'});T(`${rng} · ${wn}`,13,{al:'center'});
      HR();ROW('CASHIER','YOU');ROW('RECEIPT #',no);
      HR('dash');days.forEach(s=>{const x=A.dayStat(s);ROW(dl(s),future(s)?`-/${x.td}`:`${x.dn}/${x.td}`)});
      if(hb.length){HR('dash');LAB('FREQUENT ROUTES');HAB(hb)}
      HR('dash');ROW('SUBTOTAL TO DO',String(st.td));ROW('DONE',String(st.dn));
      HR();ROW('TOTAL',p+'%',19,{b:1});GAP(6);
      if(avg!=null){ROW('PAID WITH','SLEEP');ROW('AVG / NIGHT',hm(avg))}
      if(memo){HR('dash');T('NOTE: '+memo,13)}
      BAR(ws.replace(/-/g,''));GAP(8);if(msg.w)T(msg.w,13,{al:'center'});
    }
    if(fmt==='boarding'){
      BAND('PLANNER AIR',wn,['WEEKLY','ITINERARY'],30);
      GRID(['FROM','MON',`${String(W0.getFullYear()).slice(2)}.${pad(W0.getMonth()+1)}.${pad(W0.getDate())}`],['TO','SUN',`${String(W1.getFullYear()).slice(2)}.${pad(W1.getMonth()+1)}.${pad(W1.getDate())}`],30);
      PLANE();GRID(['FLIGHTS','7 LEGS'],['CLASS',tier(p,['ECONOMY','BUSINESS','FIRST'])]);
      HR();LAB('LEGS');days.forEach((s,i)=>{const x=A.dayStat(s);ROW(`${pad(i+1)} ${dl(s)}`,future(s)?'SCHEDULED':x.td&&x.dn===x.td?'ARRIVED':`${x.dn}/${x.td}`)});
      if(hb.length){HR('dash');LAB('FREQUENT ROUTES');HAB(hb)}
      if(memo){HR('dash');T('NOTE: '+memo,13)}
      TEAR();ROW(`${wn} · ${pad(W0.getMonth()+1)}.${pad(W0.getDate())}-${pad(W1.getMonth()+1)}.${pad(W1.getDate())}`,`DONE ${st.dn}/${st.td}`,12,{b:1});
      BAR(ws.replace(/-/g,''));
    }
    if(fmt==='facts'){
      BOX0();T('WEEK FACTS',31,{b:1,lh:1});T(`${rng} · ${wn}`,13);
      HR('solid');ROW('Serving size','7 DAYS',16,{b:1});if(avg!=null)T(`Avg sleep ${hmLow(avg)} / night`,13);
      HR('thick');LAB('AMOUNT PER WEEK');ROW('Done',p+'%',24,{b:1});HR('mid');ROW('','% Daily Value',12);
      days.forEach(s=>{const x=A.dayStat(s);ROW(future(s)?`${WDE[pd(s).getDay()]} -/${x.td}`:`${WDE[pd(s).getDay()]} ${x.dn}/${x.td}`,future(s)?'-':pct(x.dn,x.td)+'%')});
      if(hb.length){HR('thin');ROW('Habits','',16,{b:1});hb.forEach(h=>ROW('   '+h.title,`${h.done}/${h.due} ${pct(h.done,h.due)}%`))}
      HR('thick');if(memo)T('Note: '+memo,12);
      HR('thin');T("* Percent of this week's to-dos completed. Habits counted by day.",12);BOX1();
    }
  }

  /* ================= MONTH ================= */
  if(o.kind==='month'){
    const first=A.monthFirst(d),n=A.monthDays(d),F0=pd(first),ym=`${F0.getFullYear()}.${pad(F0.getMonth()+1)}`;
    const st=sumTo([...Array(n)].map((_,i)=>addD(first,i))),p=pct(st.dn,st.td),top=A.monthTop(d).slice(0,3);
    const off=Object.keys(S.off).filter(k=>k.startsWith(first.slice(0,8))).length;
    const avg=avgSleep([...Array(n)].map((_,i)=>addD(first,i)));
    // 그 달 기준 주차 = 달력의 줄 (월요일 시작), 그 달에 속한 날만 셈
    const lead=(F0.getDay()+6)%7,weeks=[];
    for(let i=0;i<n;i++){const k=(lead+i)/7|0;(weeks[k]=weeks[k]||[]).push(addD(first,i))}
    const wrow=ds_=>{let dn=0,tdn=0;const fut=future(ds_[0]);for(const s of ds_){if(future(s))continue;const x=A.dayStat(s);dn+=x.dn;tdn+=x.td}const a=pd(ds_[0]),b=pd(ds_.at(-1));
      return{dn,td:tdn,fut,r:ds_.length>1?`${pad(a.getMonth()+1)}.${pad(a.getDate())}-${pad(b.getMonth()+1)}.${pad(b.getDate())}`:`${pad(a.getMonth()+1)}.${pad(a.getDate())}`}};
    const W=weeks.map(wrow);
    if(fmt==='receipt'){
      T('MONTHLY',30,{b:1,al:'center',lh:1.1});T('INVOICE',30,{b:1,al:'center',lh:1.1});GAP(6);
      T('PLANNER RECEIPT',13,{al:'center'});T(ym,13,{al:'center'});
      HR();ROW('CASHIER','YOU');ROW('RECEIPT #',no);
      HR('dash');CAL(first);
      HR('dash');W.forEach((w,i)=>ROW(`WEEK ${pad(i+1)} ${w.r}`,w.fut?'-':`${w.dn}/${w.td}`));
      if(top.length){HR('dash');LAB('MOST DONE');top.forEach(([t,c])=>ROW(`${c} x ${t}`))}
      HR('dash');ROW('SUBTOTAL TO DO',String(st.td));ROW('DONE',String(st.dn));ROW('DAY OFF',String(off));
      HR();ROW('TOTAL',p+'%',19,{b:1});
      BAR(first.slice(0,7).replace('-',''));GAP(8);if(msg.m)T(msg.m,13,{al:'center'});
    }
    if(fmt==='boarding'){
      const status=tier(p,['SILVER','GOLD','PLATINUM']);
      BAND('PLANNER AIR',ym,['FREQUENT FLYER','STATEMENT'],26);
      GRID(['TOTAL MILES',(st.dn*100).toLocaleString('en-US')],['STATUS',status],30);
      T('1 TO DO DONE = 100 MILES',13);
      HR();LAB('FLIGHT LOG');CAL(first);
      HR('dash');W.forEach((w,i)=>ROW(`WEEK ${pad(i+1)} ${w.r}`,w.fut?'-':`${(w.dn*100).toLocaleString('en-US')} MI`));
      if(top.length){HR('dash');LAB('TOP ROUTES');top.forEach(([t,c])=>ROW(t,`${c} FLIGHTS`))}
      TEAR();ROW(`${ym} · ${status}`,`DONE ${st.dn}/${st.td}`,12,{b:1});
      BAR(first.slice(0,7).replace('-',''));
    }
    if(fmt==='facts'){
      BOX0();T('MONTH FACTS',31,{b:1,lh:1});T(ym,13);
      HR('solid');ROW('Serving size',`${n} DAYS`,16,{b:1});T(`Day off ${off}${avg!=null?' · Avg sleep '+hmLow(avg):''}`,13);
      HR('thick');CAL(first);
      HR('thick');LAB('AMOUNT PER MONTH');ROW('Done',p+'%',24,{b:1});HR('mid');ROW('','% Weekly Value',12);
      W.forEach((w,i)=>ROW(w.fut?`WEEK ${pad(i+1)} -`:`WEEK ${pad(i+1)} ${w.dn}/${w.td}`,w.fut?'-':pct(w.dn,w.td)+'%'));
      HR('thick');if(top.length)T('INGREDIENTS: '+top.map(([t,c])=>`${t} (${c})`).join(', ')+'.',12);
      HR('thin');T('* Ingredients listed by times done, most first.',12);BOX1();
    }
  }
  return B;
}

/* 그리기 도구 */
function makeR(c,f,LW,go){
  const P=9;
  const R={c,f,go,LW,y:P,L:P,Rt:LW-P,IW:LW-P*2,cx:LW/2,
    s:v=>v*f,
    lw:v=>Math.max(.62,v*Math.min(1.2,f)),
    // 굵게: 픽셀 폰트끼리 굵기를 맞추려고 같은 글자를 1픽셀 옆에 한 번 더 찍음
    font:(sz,b)=>{c.font=`400 ${sz*f}px ${FAM}`;R.bold=!!b},
    bold:false,
    w:t=>c.measureText(t).width,
    text:(t,x,y,al)=>{if(!go)return;c.textAlign=al||'left';c.fillText(t,x,y);if(R.bold)c.fillText(t,x+R.px,y);c.textAlign='left'},
    px:1,
    rect:(x,y,w,h)=>{if(go)c.fillRect(x,y,w,h)},
    strokeRect:(x,y,w,h,lw)=>{if(!go)return;c.lineWidth=R.lw(lw);c.strokeRect(x,y,w,h)},
    line:(x1,y1,x2,y2,lw)=>{if(!go)return;c.lineWidth=R.lw(lw||1);c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()},
    hr:type=>{if(!go)return;c.lineWidth=R.lw(1);
      if(type==='dash'){c.save();c.setLineDash([R.s(2.2),R.s(1.6)]);c.beginPath();c.moveTo(R.L,R.y);c.lineTo(R.Rt,R.y);c.stroke();c.restore()}
      else if(type==='double'){c.fillRect(R.L,R.y,R.IW,R.lw(1));c.fillRect(R.L,R.y+R.s(2.4),R.IW,R.lw(1))}
      else c.fillRect(R.L,R.y,R.IW,R.lw(1))},
    wrap:(t,maxW)=>{const out=[];for(const para of String(t).split('\n')){let line='';
      for(const ch of[...para]){const n=line+ch;if(c.measureText(n).width>maxW&&line){const sp=line.lastIndexOf(' ');
        if(sp>0&&line.length-sp<9){out.push(line.slice(0,sp));line=line.slice(sp+1)+ch}else{out.push(line);line=ch}}else line=n}
      out.push(line)}return out},
    clip:(t,maxW)=>{if(c.measureText(t).width<=maxW)return t;let s=t;while(s&&c.measureText(s+'…').width>maxW)s=s.slice(0,-1);return s+'…'},
    barcode:(digits,x,y,w,h)=>{const T=['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'];
      let seq='111';for(const d of digits)seq+=T[+d]||'1111';seq+='111';
      const units=[...seq].reduce((a,b)=>a+ +b,0),u=w/units;let X=x,bar=true;
      for(const k of seq){const ww=+k*u;if(bar&&go)c.fillRect(X,y,ww,h);X+=ww;bar=!bar}}
  };
  return R;
}

async function render(o){
  await fontsReady();
  // o.hmm이 없으면 세로 자동: 글씨 배율 고정(autoF), 내용 길이만큼 이미지 높이를 정함
  const LW=o.wmm*MM,W=Math.round(o.wmm/25.4*o.dpi),u=W/LW;
  const cv=document.createElement('canvas');cv.width=W;cv.height=10;
  const c=cv.getContext('2d');
  const blocks=build(o);
  const measure=f=>{c.setTransform(u,0,0,u,0,0);const R=makeR(c,f,LW,false);c.textBaseline='top';for(const b of blocks)b(R);return R.y+9};
  let f,LH,overflow=false;
  if(o.hmm){LH=o.hmm*MM;f=.45;for(let t=(o.maxF||1.6);t>=.45;t-=.025){if(measure(t)<=LH){f=t;break}}overflow=measure(.45)>LH}
  else{f=o.autoF||1.2;LH=measure(f)+4}
  const H=Math.round(LH/MM/25.4*o.dpi);cv.height=H;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#fff';c.fillRect(0,0,W,H);
  c.setTransform(u,0,0,u,0,0);c.fillStyle='#000';c.strokeStyle='#000';c.textBaseline='top';
  const R=makeR(c,f,LW,true);R.px=1/u;for(const b of blocks)b(R);
  // 1비트 변환: 회색을 없애 감열지에서 번지지 않게
  c.setTransform(1,0,0,1,0,0);
  const img=c.getImageData(0,0,W,H),p=img.data;
  for(let i=0;i<p.length;i+=4){const v=(p[i]*.3+p[i+1]*.59+p[i+2]*.11)<140?0:255;p[i]=p[i+1]=p[i+2]=v;p[i+3]=255}
  c.putImageData(img,0,0);
  return{canvas:cv,scale:f,overflow,hmm:+(LH/MM).toFixed(1)};
}
// 인쇄 폭 확인용 눈금 이미지: 1mm마다 눈금, 5mm마다 숫자
function testPNG(wmm,hmm,dpi){const px=dpi/25.4,W=Math.round(wmm*px),H=Math.round(hmm*px),cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,W,H);c.fillStyle='#000';
  c.fillRect(0,0,W,2);c.fillRect(0,H-2,W,2);c.fillRect(0,0,2,H);c.fillRect(W-2,0,2,H);
  c.font=`${Math.round(2.6*px)}px "Departure Mono",monospace`;c.textAlign='center';c.textBaseline='top';
  for(let m=0;m<=wmm;m++){const x=Math.min(W-2,Math.round(m*px)),l=m%10===0?7:m%5===0?5:2.5;c.fillRect(x,0,m%5===0?2:1,Math.round(l*px));
    if(m%5===0&&m>0&&m<wmm)c.fillText(String(m),x,Math.round(8*px))}
  c.textAlign='left';c.font=`${Math.round(3*px)}px "Departure Mono",monospace`;
  c.fillText(`PRINT TEST ${wmm}MM · ${dpi}DPI`,Math.round(3*px),Math.round(15*px));
  c.font=`${Math.round(2.4*px)}px "Departure Mono",monospace`;c.fillText('LAST VISIBLE NUMBER = PRINT WIDTH',Math.round(3*px),Math.round(20*px));
  return cv}
window.Receipt={render,testPNG};
})();
