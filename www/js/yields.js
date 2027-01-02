/* Что и сколько добывает: подписи, значки на карте и окно «Доходы». */
const RES_LABEL={food:'Пшено (еда)',fuel:'Топливо',wood:'Древесина'},RES_GEN={food:'еды (пшено)',fuel:'топлива',wood:'древесины'},RES_EMOJI={money:'💰',food:'🌾',fuel:'🛢',wood:'🪵'};
const signed=d=>(d<0?'−':'+')+num(Math.abs(d))+'/с';
const marketIncome=s=>marketSum(s);
function yieldLine(type){
  const d=C.buildings[type],a=[];
  if(d.make)for(const k in d.make)a.push(`${RES_EMOJI[k]} +${d.make[k]} ${RES_GEN[k]}/с`);
  if(d.income)a.push(`${RES_EMOJI.money} +${d.income} припаса/с`);
  if(type==='plant')a.push(`${RES_EMOJI.money} +${d.income} припаса/с`);
  return a.length?`<small class="yield">${a.join(' · ')}</small>`:'';
}
/* значки над своими постройками и над всеми объектами карты */
function drawYields(over){
  const z=cam.z;ctx.save();ctx.font=`700 ${over?10:11}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';
  const pill=(x,y,dy,text)=>{const sx=cam.w/2+(x-cam.x)*z,sy=cam.h/2+(y-cam.y)*z+dy;if(sx<-60||sy<-20||sx>cam.w+60||sy>cam.h+20)return;
    const w=ctx.measureText(text).width+8;ctx.fillStyle='#08182ad9';ctx.beginPath();ctx.roundRect?ctx.roundRect(sx-w/2,sy-8,w,16,8):ctx.rect(sx-w/2,sy-8,w,16);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(text,sx,sy+.5);};
  for(const o of G.outposts){
    const res=C.res.sites[o.kind],k=C.sites[o.kind];if(!res&&over)continue;
    const a=[];if(res)for(const r in res)a.push(RES_EMOJI[r]+(over?'':res[r]));
    if(!over&&k.income)a.push(RES_EMOJI.money+num(k.income*growth(o.lv-1)));
    if(a.length)pill(o.x,o.y,over?15:Math.max(20,siteR(o)*z*.55),a.join(' '));
  }
  if(!over)for(const b of G.blds){
    if(b.side!==0||b.ruined||b.build>0)continue;const m=bldMake(b),d=C.buildings[b.type],tax=chainStep(b)?.tax;
    const t=m?Object.entries(m).map(([k,v])=>RES_EMOJI[k]+num(v)).join(' '):d.income?RES_EMOJI.money+num(d.income*(chainStep(b)?.inc||1)):tax?RES_EMOJI.money+num(tax*growth(b.lv-1)):'';
    if(t)pill(b.tx+d.size/2,b.ty+d.size,8,t);
  }
  ctx.restore();
}
/* окно «Доходы»: откуда берётся каждый ресурс */
function incomeHtml(){
  const E=C.economy,e=economy(0),mine=ready(0),rates=resRates(0),diffK=1;
  const row=(a,v)=>`<tr><td>${a}</td><td class="${v<0?'bad':'good'}" style="text-align:right;white-space:nowrap">${signed(v)}</td></tr>`;
  const group=(list,key)=>list.reduce((m,x)=>((m[key(x)]??=[]).push(x),m),{});
  const own=group(G.outposts.filter(o=>o.owner===0),o=>o.kind),blds=group(mine,b=>b.type),named=group(mine,bldName);
  let money=row('Штаб',E.baseIncome),known=E.baseIncome;
  for(const l of loansOf(0))money+=row('Платёж по кредиту',-l.pay);
  for(const [kind,a] of Object.entries(own)){const v=a.reduce((s,o)=>s+C.sites[kind].income*growth(o.lv-1),0);if(v){money+=row(`${C.sites[kind].name} ×${a.length}`,v);known+=v;}}
  for(const [type,inc] of [['port',E.portIncome],['plant',C.buildings.plant.income]])if(blds[type]){const v=blds[type].reduce((s,b)=>s+inc*growth(b.lv-1)*(chainStep(b)?.plantX||1),0);money+=row(`${C.buildings[type].name} ×${blds[type].length}`,v);known+=v;}
  const tax=taxSum(0);if(tax){money+=row('Налоги и доходы комбинатов',tax);known+=tax;}
  const hit=crisisMul(0,'money')*debtMul(0),lost=e.inc*(1-1/hit);
  if(Math.abs(lost)>.05){money+=row('Инфляция и просрочка по кредиту',lost);known+=lost;}
  const bonus=e.inc-known;if(Math.abs(bonus)>.05)money+=row('Бонусы: фракция, технологии, день, доверие',bonus);
  for(const [name,a] of Object.entries(group(blds.market||[],bldName)))money+=row(`${name} ×${a.length}`,a.reduce((s,b)=>s+C.buildings.market.income*(chainStep(b)?.inc||1),0));
  let h=`<h2>Доходы</h2><h3>${RES_EMOJI.money} Припасы (деньги): ${signed(e.inc+marketIncome(0)-loanPay(0))}</h3><table>${money}</table><div class="mute">Блокпост в режиме «Досмотр» даёт ещё сбор, пока рядом ходят обозы.</div>`;
  for(const k of R_KEYS){
    let t=row('Штаб',C.res.base[k]);
    for(const [name,a] of Object.entries(named)){const v=a.reduce((s,b)=>s+(bldMake(b)?.[k]||0),0);if(v)t+=row(`${name} ×${a.length}`,v);}
    for(const [kind,a] of Object.entries(own)){const v=C.res.sites[kind]?.[k];if(v)t+=row(`${C.sites[kind].name} ×${a.length}`,v*a.length);}
    if(rates.use[k])t+=row(k==='food'?'Расход: пехота ест':'Расход: техника, флот, авиация',-rates.use[k]);
    h+=`<h3>${RES_EMOJI[k]} ${RES_LABEL[k]}: ${signed(rates.make[k]-rates.use[k])}</h3><table>${t}</table>`;
  }
  const who=R_KEYS.map(k=>{const b=Object.values(C.buildings).filter(d=>d.make?.[k]).map(d=>`${d.name} +${d.make[k]}/с`),s=Object.entries(C.res.sites).filter(([,v])=>v[k]).map(([n,v])=>`${C.sites[n].name} +${v[k]}/с`);return `<tr><td>${RES_EMOJI[k]} ${RES_LABEL[k]}</td><td>${[...b,...s].join('<br>')}</td></tr>`;}).join('');
  h+=`<h3>Кто что добывает</h3><table>${who}<tr><td>${RES_EMOJI.money} Деньги</td><td>Рынок +${C.buildings.market.income}/с, порт +${E.portIncome}/с, захваченные объекты карты</td></tr></table><div class="mute">Припасы и древесина идут на стройку, пшено — пехоте, топливо — технике.</div>`;
  return h+'<div class="row"><button class="primary" data-act="incomeclose">Закрыть</button></div>';
}
if(typeof ACTIONS!=='undefined'){
  let wasPaused=false;
  ACTIONS.income=()=>{if(!G)return;wasPaused=paused;paused=true;dialog(incomeHtml());$('dlg').scrollTop=0;};
  ACTIONS.incomeclose=()=>{paused=wasPaused;closeMenu();};
}
/* страница не должна растягиваться и уезжать: щипок тачпада и Ctrl+колесо масштабируют только карту */
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('wheel',ev=>{if(ev.ctrlKey)ev.preventDefault();},{passive:false});
  for(const t of ['gesturestart','gesturechange'])document.addEventListener(t,ev=>ev.preventDefault(),{passive:false});
}
