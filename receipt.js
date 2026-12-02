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

function build(o){
  const A=o.api,S=A.S,{pad,WD,pd,addD,mins}=A;
  const d=o.date,D=pd(d),now=new Date();
  const hhmm=`${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const no=String(o.no).padStart(4,'0');
  const blocks=[];   // 각 블록: (R)=>void, R.y를 증가시킴
  const msg=S.out.msg;
  const ymd=`${D.getFullYear()}.${pad(D.getMonth()+1)}.${pad(D.getDate())}`;
  const WDE=['SUN','MON','TUE','WED','THU','FRI','SAT'];

  const head=(title,sub)=>blocks.push(R=>{
    R.font(14,1);R.text(title,R.cx,R.y,'center');R.y+=R.s(17);
    R.font(7.5);R.text(sub,R.cx,R.y,'center');R.y+=R.s(12);
    R.hr('dash');R.y+=R.s(4);
    R.font(7);R.text(`NO.${no}`,R.L,R.y);R.text(`PRINT ${hhmm}`,R.Rt,R.y,'right');R.y+=R.s(10);
    R.hr('dash');R.y+=R.s(7)});
  const label=t=>blocks.push(R=>{R.font(7.5,1);R.text(t,R.L,R.y);const w=R.w(t);R.line(R.L+w+R.s(4),R.y+R.s(4.5),R.Rt,R.y+R.s(4.5),.8);R.y+=R.s(12)});
  // 줄 항목: 시각 · [ ] · 제목
  const items=list=>blocks.push(R=>{
    R.font(8.5);const TW=list.some(x=>x.t)?R.w('00:00')+R.s(6):0;
    for(const x of list){
      R.font(8.5);if(x.t)R.text(x.t,R.L,R.y);
      let X=R.L+TW;
      if(x.mark!=null){R.text(x.mark?'[x]':'[ ]',X,R.y);X+=R.w('[ ]')+R.s(4)}
      R.font(8.5,x.bold);
      const lines=R.wrap((x.pre||'')+(x.star?'★':'')+((x.pre||x.star)?' ':'')+x.title,R.Rt-X);
      lines.forEach((l,i)=>{R.text(l,X,R.y+i*R.s(11));if(x.done){const w=R.w(l);R.rect(X,R.y+i*R.s(11)+R.s(4.6),w,Math.max(.7,R.s(.8)))}});
      R.y+=lines.length*R.s(11)+R.s(3)}
    R.y+=R.s(3)});
  const memo=(t,lb)=>{if(!t||!o.inc.memo)return;label(lb);blocks.push(R=>{R.font(8);const ls=R.wrap(`"${t.trim()}"`,R.IW);ls.forEach((l,i)=>R.text(l,R.cx,R.y+i*R.s(10.5),'center'));R.y+=ls.length*R.s(10.5)+R.s(6)})};
  const totals=(st,extra,showPct=true)=>blocks.push(R=>{
    R.hr('double');R.y+=R.s(8);
    if(showPct){const pct=st.td?Math.round(st.dn/st.td*100):0;
    R.font(9,1);R.text('DONE',R.L,R.y);R.text(pct+'%',R.Rt,R.y,'right');R.y+=R.s(13);
    const bh=R.s(6);R.strokeRect(R.L,R.y,R.IW,bh,1);R.rect(R.L,R.y,R.IW*pct/100,bh);R.y+=bh+R.s(7)}
    const rows=[['EVENT',`${st.ev}`],['TO DO',`${st.dn} / ${st.td}`],...(extra||[])];
    for(const[k,v]of rows){R.font(8);R.text(k,R.L,R.y);R.font(8,1);R.text(v,R.Rt,R.y,'right');R.y+=R.s(11)}
    R.y+=R.s(2)});
  const footer=(m,code)=>{
    if(!o.inc.msg&&!o.inc.bar)return;
    blocks.push(R=>{R.hr('double');R.y+=R.s(8);
      if(o.inc.msg&&m){R.font(8);R.text(m,R.cx,R.y,'center');R.y+=R.s(13)}
      if(o.inc.bar){const bw=R.IW*.82,bh=R.s(20);R.barcode(code,R.cx-bw/2,R.y,bw,bh);R.y+=bh+R.s(3);
        R.font(7);R.text(code.split('').join(' '),R.cx,R.y,'center');R.y+=R.s(10)}})};
  const sleepRow=()=>{const sp=A.sleepSpan(d);if(!sp||!S.sleep.show)return[];const o=A.sleepOf(d),h=sp.len/60|0,m=sp.len%60;return[['SLEEP',`${o.bed}-${o.wake} ${h}h${m?pad(m)+'m':''}`]]};
  const code=d.replace(/-/g,'');

  /* ----- 하루 / 시계 ----- */
  if(o.kind==='day'){
    const{ev,td}=A.dayItems(d);
    head('DAY RECEIPT',`${ymd} ${WDE[D.getDay()]}`);
    const timedEv=ev.filter(e=>A.tOf(e)!=null);
    const ent=[];
    timedEv.forEach(e=>ent.push({t:e.start,title:e.title,bold:1,star:e.star,m:A.tOf(e)}));
    td.filter(t=>A.tOf(t)!=null).forEach(t=>ent.push({t:t.time,mark:A.isDone(t,d),done:A.isDone(t,d),title:t.title,star:t.star,m:A.tOf(t)}));
    ent.sort((a,b)=>a.m-b.m);
    const loose=[...ev.filter(e=>A.tOf(e)==null).map(e=>({title:e.title,bold:1,star:e.star})),
      ...td.filter(t=>A.tOf(t)==null).map(t=>({mark:A.isDone(t,d),done:A.isDone(t,d),title:t.title,star:t.star}))];
    if(ent.length)items(ent);
    if(loose.length){label('TO DO');items(loose)}
    if(!ent.length&&!loose.length)blocks.push(R=>{R.font(8);R.text('NO RECORDS',R.cx,R.y,'center');R.y+=R.s(14)});
    if(o.inc.wx&&S.wx&&S.wx[d]&&S.wx[d].trim()){label('WEATHER');blocks.push(R=>{R.font(8);const ls=R.wrap(S.wx[d].trim(),R.IW);ls.forEach((l,i)=>R.text(l,R.L,R.y+i*R.s(10.5)));R.y+=ls.length*R.s(10.5)+R.s(6)})}
    { const mt=(S.memos[d]||'').trim();
      if(mt)memo(mt,'MEMO');
      else if(S.out.msg.n){label('MEMO');blocks.push(R=>{R.font(8);R.text(S.out.msg.n,R.cx,R.y,'center');R.y+=R.s(14)})} }
    totals(A.dayStat(d),sleepRow(),false);
    footer(msg.d,code);
  }
  /* ----- 주간 ----- */
  if(o.kind==='week'){
    const a=A.weekStart(d),b=addD(a,6),Ad=pd(a),Bd=pd(b);
    head('WEEK RECEIPT',`${Ad.getFullYear()}.${pad(Ad.getMonth()+1)}.${pad(Ad.getDate())} - ${pad(Bd.getMonth()+1)}.${pad(Bd.getDate())}`);
    label('BY DAY');
    blocks.push(R=>{
      for(let i=0;i<7;i++){const s=addD(a,i),X=pd(s),st=A.dayStat(s),{ev}=A.dayItems(s);
        R.font(8);R.text(`${WDE[X.getDay()]} ${pad(X.getDate())}`,R.L,R.y);
        const bx=R.L+R.s(40),bw=R.IW-R.s(40)-R.s(30),bh=R.s(5.5),by=R.y+R.s(2);
        R.strokeRect(bx,by,bw,bh,.9);if(st.td)R.rect(bx,by,bw*st.dn/st.td,bh);
        if(S.off[s]){R.font(6.5,1);R.text('OFF',bx+bw/2,R.y+R.s(.5),'center')}
        R.font(8,1);R.text(`${st.dn}/${st.td}`,R.Rt,R.y,'right');R.y+=R.s(10.5);
        if(ev.length){R.font(6.5);const t=R.clip(ev.map(e=>e.title).join(' · '),R.Rt-bx);R.text(t,bx,R.y-R.s(1));R.y+=R.s(9)}
      }R.y+=R.s(4)});
    memo(S.weekMemo[a],'WEEKLY MEMO');
    totals(A.rangeStat(a,7));
    footer(msg.w,a.replace(/-/g,''));
  }
  /* ----- 한달 ----- */
  if(o.kind==='month'){
    const first=A.monthFirst(d),n=A.monthDays(d),F=pd(first);
    head('MONTH RECEIPT',`${F.getFullYear()}.${pad(F.getMonth()+1)}`);
    blocks.push(R=>month(R,A,first,n));
    const top=A.monthTop(d).slice(0,3);
    if(top.length){label('MOST DONE');blocks.push(R=>{for(const[k,c]of top){R.font(8);R.text(R.clip(k,R.IW-R.s(30)),R.L,R.y);R.font(8,1);R.text(`${c}x`,R.Rt,R.y,'right');R.y+=R.s(11)}R.y+=R.s(3)})}
    const st=A.rangeStat(first,n),off=Object.keys(S.off).filter(k=>k.startsWith(first.slice(0,8))).length;
    totals(st,off?[['DAY OFF',`${off}`]]:[]);
    footer(msg.m,first.slice(0,7).replace('-',''));
  }
  return blocks;
}

/* 한달 달력 */
function month(R,A,first,n){
  const go=R.go,S=A.S,t=A.today(),lead=(A.pd(first).getDay()+6)%7,cw=R.IW/7,ch=R.s(13),c=R.c;
  R.font(6.5,1);['M','T','W','T','F','S','S'].forEach((w,i)=>R.text(w,R.L+cw*i+cw/2,R.y,'center'));R.y+=R.s(10);
  const rows=Math.ceil((lead+n)/7);
  if(R.go){
    for(let i=0;i<n;i++){const k=lead+i,col=k%7,row=k/7|0,s=A.addD(first,i),st=A.dayStat(s);
      const x=R.L+cw*col+cw/2,y=R.y+ch*row+ch/2,r=Math.min(cw,ch)/2-R.s(.8);
      let mk='';if(S.off[s])mk='off';else if(st.ev+st.td){if(s>t)mk='plan';else if(!st.td||st.dn===st.td)mk='all';else mk='left'}
      c.lineWidth=R.lw(.9);
      if(mk==='all'){c.beginPath();c.arc(x,y,r,0,7);c.fill()}
      else if(mk==='left'){c.beginPath();c.arc(x,y,r,0,7);c.stroke()}
      else if(mk==='plan'){c.save();c.setLineDash([R.s(1.4),R.s(1.4)]);c.beginPath();c.arc(x,y,r,0,7);c.stroke();c.restore()}
      else if(mk==='off'){c.beginPath();c.arc(x,y,r,0,7);c.stroke();c.beginPath();c.arc(x,y,r-R.s(1.6),0,7);c.stroke()}
      R.font(6.5,mk==='all'?1:0);c.fillStyle=mk==='all'?'#fff':'#000';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),x,y+R.s(.3));c.fillStyle='#000';c.textAlign='left';c.textBaseline='top'}
  }
  R.y+=rows*ch+R.s(4);
  // 범례
  const L=[['all','DONE'],['left','LEFT'],['plan','PLAN'],['off','OFF']];R.font(6);
  const r=R.s(2.6),gap=R.s(6),tot=L.reduce((a,[,t])=>a+r*2+R.s(2.5)+R.w(t)+gap,-gap);let x=R.cx-tot/2;
  for(const[k,t]of L){const y=R.y+R.s(3.2);if(go){c.lineWidth=R.lw(.8);c.beginPath();c.arc(x+r,y,r,0,7);
      if(k==='all')c.fill();else if(k==='plan'){c.save();c.setLineDash([R.s(1),R.s(1)]);c.stroke();c.restore()}else{c.stroke();if(k==='off'){c.beginPath();c.arc(x+r,y,r*.45,0,7);c.stroke()}}}
    x+=r*2+R.s(2.5);R.text(t,x,R.y);x+=R.w(t)+gap}
  R.y+=R.s(11);
}

/* 그리기 도구 */
function makeR(c,f,LW,go){
  const P=9;
  const R={c,f,go,y:P,L:P,Rt:LW-P,IW:LW-P*2,cx:LW/2,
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
