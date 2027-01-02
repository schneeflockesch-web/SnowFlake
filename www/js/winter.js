'use strict';
/* Зима и снабжение: мороз и костры, тонкий лёд под техникой, отрезанные объекты и котлы. Без DOM. */
const WIN=BALANCE_CONFIG.winter;
/* ---------- сезоны и события ---------- */
const seasonNo=()=>Math.floor(((G.day||1)-1)/BALANCE_CONFIG.seasons.days)%BALANCE_CONFIG.seasons.list.length;
const season=()=>BALANCE_CONFIG.seasons.list[seasonNo()];
const eventNow=()=>G.event&&G.time<G.event.until?BALANCE_CONFIG.events.list[G.event.k]:null;
const eventMul=k=>eventNow()?.[k]||1;
function eventStep(){
  const E=BALANCE_CONFIG.events,n=seasonNo();
  if(G.season===undefined)G.season=n;else if(G.season!==n){G.season=n;EV.toast(`Сменился сезон: ${season().name}`);}
  if(G.time<(G.eventNext??=E.first))return;
  G.eventNext=G.time+E.every;
  const keys=Object.keys(E.list),k=keys[Math.floor(Math.random()*keys.length)],d=E.list[k];
  G.event={k,until:G.time+E.time};EV.toast(d.name);
  if(k==='aid'){const alive=SIDES.filter(s=>!G.out[s]).sort((a,b)=>G.outposts.filter(o=>o.owner===a).length-G.outposts.filter(o=>o.owner===b).length);
    const s=alive[0];G.sides[s].money+=d.money;resOf(s).food+=d.food;}
}
/* ---------- артиллерия ---------- */
const hasShells=u=>C.units[u.role].w==='art'&&C.units[u.role].type!=='air';
function shellStep(u,dt){
  const A=BALANCE_CONFIG.arty;u.shells??=A.shells;
  const cap=A.shells+chainBest(u.side,'ammo','shellCap');
  if(u.shells>=cap||u.dry||G.time-(u.fired||-99)<3)return;
  dt*=chainBest(u.side,'plant','shellX')||1;
  const depot=G.blds.some(b=>b.side===u.side&&(b.type==='ammo'||b.type==='warehouse')&&!b.ruined&&b.build<=0&&Math.hypot(b.x-u.x,b.y-u.y)<10);
  u.shells=Math.min(cap,u.shells+dt/A.refill*(depot?A.depot:1));
}
function barrage(units,x,y){
  let n=0;
  for(const u of units)if(hasShells(u)){u.barrage={x,y,n:BALANCE_CONFIG.arty.barrage};u.tx=u.ty=null;n++;}
  return n;
}
/* ---------- шаблон сапёра: окоп, проволока и мины по очереди ---------- */
function fortify(u){u.plan=['dig','wire','mine'];u.job=null;u.tx=u.ty=null;planStep(u);}
function planStep(u){
  if(!u.plan?.length||u.job||u.tx!==null)return;
  const plan=u.plan,k=plan.shift(),why=canWork(u,k);
  if(why){if(u.side===0)EV.toast(`Опорный пункт: пропущено — ${why}`);}else assignWork(u,k);
  u.plan=plan.length?plan:undefined;
}
/* ---------- мороз ---------- */
const coldTime=()=>isNight();
function warmSpot(u){
  const h=G.bases[u.side];
  if(Math.hypot(u.x-h.x,u.y-h.y)<WIN.cold.hq)return true;
  if(inTrench(u))return true;
  if(G.blds.some(b=>b.side===u.side&&!b.ruined&&Math.abs(b.x-u.x)<WIN.cold.warm&&Math.abs(b.y-u.y)<WIN.cold.warm))return true;
  return G.outposts.some(o=>o.owner===u.side&&o.kind!=='bridge'&&Math.abs(o.x-u.x)<WIN.cold.warm&&Math.abs(o.y-u.y)<WIN.cold.warm);
}
const frozen=u=>(u.cold||0)>=1;
/* раз в секунду: стоящая пехота греется у костра (тратит дерево), на марше в мороз коченеет */
function coldStep(){
  const night=coldTime(),res=SIDES.map(resOf);
  for(const u of G.units){
    if(u.hp<=0||C.units[u.role].type!=='inf')continue;
    const cold=warOn()&&(night||inBlizzard(u.x,u.y));
    u.fire=false;
    let warm=cold&&warmSpot(u);
    if(cold&&!warm&&u.tx===null&&!u.chase&&res[u.side].wood>=WIN.cold.wood){res[u.side].wood-=WIN.cold.wood;warm=u.fire=true;}
    if(cold&&!warm)u.cold=Math.min(1,(u.cold||0)+(u.role==='ski'||u.role==='partisan'?.5:1)*(u.ration>G.time?.5:1)*(u.gear?.coat?C.dev.gear.coat.cold:1)*season().cold*eventMul('cold')/WIN.cold.freeze);
    else u.cold=Math.max(0,(u.cold||0)-1/WIN.cold.thaw);
    if(frozen(u)&&u.hp>u.max*WIN.cold.floor)u.hp=Math.max(u.max*WIN.cold.floor,u.hp-u.max*WIN.cold.hurt);
  }
}
/* ---------- тонкий лёд ---------- */
const iceWeight=u=>{const d=C.units[u.role];return d.type==='inf'||d.type==='air'||d.cat==='sea'?0:u.role==='heavy'?WIN.ice.heavy:u.role==='tank'||u.role==='spg'||u.role==='flametank'?WIN.ice.tank:WIN.ice.light;};
const onIceRoad=u=>inMap(u.x|0,u.y|0)&&MAP.tiles[idx(u.x|0,u.y|0)]===T.ICEROAD;
function breakIce(x,y){
  const cells=[];
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const cx=(x|0)+dx,cy=(y|0)+dy;if(!inMap(cx,cy)||Math.hypot(dx,dy)>WIN.ice.hole)continue;
    const i=idx(cx,cy),t=MAP.tiles[i];if(t!==T.ICEROAD&&t!==T.ICE)continue;
    cells.push([i,t]);MAP.tiles[i]=T.WATER;
  }
  if(!cells.length)return 0;
  let n=0;
  for(const u of G.units)if(u.hp>0&&iceWeight(u)+(C.units[u.role].type==='inf'?1:0)&&cells.some(([i])=>i===idx(u.x|0,u.y|0))){u.hp=0;G.stats.lost[u.side]++;n++;}
  (G.holes??=[]).push({x,y,t:G.time+WIN.ice.freeze,cells});
  G.ice=(G.ice||[]).filter(w=>!cells.some(([i])=>i===w.i));
  MAP.fields.clear();buildRoads();
  EV.fx('hit',x,y,2.2);EV.terrain();
  if(canSee(0,x,y)){EV.toast(n?`Лёд проломился! Утонуло: ${n}`:'Лёд проломился: переправы здесь пока нет');alertAt(x,y,'Лёд проломился');}
  return cells.length;
}
function iceStep(){
  /* проруби замерзают обратно */
  for(let k=(G.holes?.length||0)-1;k>=0;k--){
    const h=G.holes[k];if(G.time<h.t)continue;
    for(const [i,t] of h.cells)MAP.tiles[i]=t;
    G.holes.splice(k,1);MAP.fields.clear();buildRoads();EV.terrain();
  }
  const heavy=G.units.filter(u=>u.hp>0&&iceWeight(u)&&onIceRoad(u));
  for(const u of heavy){
    if(u.hp<=0)continue;
    /* колонна: слишком много веса в одном месте */
    const load=heavy.reduce((a,v)=>a+(v.hp>0&&Math.hypot(v.x-u.x,v.y-u.y)<WIN.ice.near?iceWeight(v):0),0);
    if(load>=WIN.ice.column){breakIce(u.x,u.y);continue;}
    /* износ: каждый проезд по новой клетке оставляет трещину */
    const cell=idx(u.x|0,u.y|0);
    if(u.cell===cell)continue;u.cell=cell;
    let w=(G.ice??=[]).find(w=>w.i===cell);if(!w)G.ice.push(w={i:cell,v:0});
    if((w.v+=iceWeight(u))>=WIN.ice.wear*season().ice)breakIce(u.x,u.y);
  }
}
/* ---------- снабжение по дорогам и котлы ---------- */
/* дорога перекрыта, только если клетка в глубине чужой земли: задеть границу краем можно */
function deep(x,y,s){
  const o=sectorOwner(x,y);if(o<0||o===s||allied(s,o))return false;
  return [[WIN.pocket.depth,0],[-WIN.pocket.depth,0],[0,WIN.pocket.depth],[0,-WIN.pocket.depth]].every(([dx,dy])=>!inMap(x+dx,y+dy)||sectorOwner(x+dx,y+dy)===o);
}
/* клетки дорог, связанные со штабом стороны; чужая земля перекрывает путь */
function reachRoads(s,deny){
  const h=G.bases[s],seen=new Uint8Array(N),q=[],start=MAP.road[idx(h.x|0,h.y|0)];
  if(start<0)return seen;seen[start]=1;q.push(start);
  for(let n=0;n<q.length;n++){
    const i=q[n],x=i%MW,y=(i/MW)|0;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      const a=x+dx,b=y+dy;if(!inMap(a,b))continue;const j=idx(a,b);if(seen[j]||!isRoad(j))continue;
      if(deny&&deep(a,b,s))continue;
      seen[j]=1;q.push(j);
    }
  }
  return seen;
}
/* отрезано то, до чего дорога есть, но вся она идёт через чужую землю */
function updateLinks(){
  MAP.link=SIDES.map(s=>({open:reachRoads(s,false),own:reachRoads(s,true)}));
}
function isCut(s,x,y){
  const l=MAP.link?.[s],i=MAP.road[idx(x|0,y|0)];
  return !!l&&i>=0&&!!l.open[i]&&!l.own[i];
}
function pocketStep(){
  if(!warOn()){for(const o of G.outposts)o.cut=false;for(const u of G.units)u.pocket=0;G.cauldrons=[];return;}
  updateLinks();
  for(const o of G.outposts){
    const cut=o.owner>=0&&!G.out[o.owner]&&isCut(o.owner,o.x,o.y);
    if(cut&&!o.cut&&o.owner===0){EV.toast(`Отрезано от штаба: ${siteTitle(o)} — ни дохода, ни подвоза`);alertAt(o.x,o.y,'Объект отрезан');}
    o.cut=cut;if(cut)o.stock=0;
  }
  for(const u of G.units){
    const d=C.units[u.role];if(u.hp<=0||d.type==='air'||d.cat==='sea'||u.role==='partisan'||u.role==='truck')continue;
    const owner=sectorOwner(u.x,u.y);
    const P=WIN.pocket;
    if((owner===u.side||owner<0)&&isCut(u.side,u.x,u.y)){
      if(u.airlift>G.time){u.pocket=Math.max(1,u.pocket||1);u.dry=false;u.hp=Math.min(u.max,u.hp+u.max*P.bridge.heal*P.every);continue;}
      u.pocket=(u.pocket||0)+P.every*(1-(chainBest(u.side,'farm','endure')||0));u.dry=!chainBest(u.side,'warehouse','reserve');
      if(u.pocket>P.agony&&d.type==='inf'&&u.hp>u.max*P.floor)u.hp=Math.max(u.max*P.floor,u.hp-u.max*P.wear*P.every);
      if(u.pocket>P.surrender&&d.type==='inf'&&u.hp<u.max*P.hp)surrender(u);
    } else {if(u.pocket>P.tired)u.xp=(u.xp||0)+1;u.pocket=0;} /* кто вырвался из долгого окружения, набрался опыта */
  }
  findCauldrons();
}
/* ---------- котлы: окружённые группами, с таймером и действиями ---------- */
function findCauldrons(){
  const P=WIN.pocket,list=[];
  for(const u of G.units){
    if(u.hp<=0||!(u.pocket>0))continue;
    let c=list.find(c=>c.side===u.side&&Math.hypot(c.x-u.x,c.y-u.y)<P.group);
    if(!c)list.push(c={side:u.side,x:u.x,y:u.y,ids:[],t:0,r:2});
    c.ids.push(u.id);c.x+=(u.x-c.x)/c.ids.length;c.y+=(u.y-c.y)/c.ids.length;c.t=Math.max(c.t,u.pocket);
    c.r=Math.max(c.r,Math.hypot(c.x-u.x,c.y-u.y)+2);
  }
  const old=G.cauldrons||[];
  for(const c of list){
    const was=old.find(o=>o.side===c.side&&Math.hypot(o.x-c.x,o.y-c.y)<P.group);
    c.burstT=was?.burstT||0;
    if(!was&&c.side===0){EV.toast(`Котёл: окружено бойцов — ${c.ids.length}`);alertAt(c.x,c.y,'Наши в котле');}
    else if(!was&&canSee(0,c.x,c.y)&&hostile(0,c.side))EV.toast('Враг в котле');
    /* ИИ пробивается сам, когда начинается истощение */
    if(c.side>0&&c.t>=P.tired&&G.time>c.burstT){c.burstT=G.time+30;breakout(c.side,c);}
  }
  G.cauldrons=list;
}
const pocketMul=(u,k)=>u.burst>G.time?WIN.pocket.burst[k]:u.pocket>WIN.pocket.tired?WIN.pocket[k==='speed'?'tiredSpeed':'tiredDmg']:1;
const cauldronStage=c=>c.t>=WIN.pocket.agony?2:c.t>=WIN.pocket.tired?1:0;
const STAGE_NAME=['окружены','истощение','агония'];
const cauldronUnits=c=>G.units.filter(u=>u.hp>0&&c.ids.includes(u.id));
function breakout(s,c){
  const units=cauldronUnits(c);if(!units.length)return 0;
  const safe=[G.bases[s],...G.outposts.filter(o=>o.owner===s&&!o.cut)].sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y))[0];
  order(units,safe.x,safe.y);
  for(const u of units)u.burst=G.time+WIN.pocket.burst.time;
  if(s===0)EV.toast('Идём на прорыв: быстрее и злее на 25 секунд');return units.length;
}
function airBridgeLock(s){
  const B=WIN.pocket.bridge,r=resOf(s);
  if(!fields(s).length)return 'нужен аэродром';
  if(G.sides[s].money<B.money||r.food<B.food||r.fuel<B.fuel)return `нужно ${B.money} припасов, ${B.food} еды, ${B.fuel} топлива`;
  return '';
}
function airBridge(s,c){
  if(airBridgeLock(s))return false;
  const B=WIN.pocket.bridge,aa=dropAA(s,c.x,c.y),time=B.time*(aa?.5:1);
  if(!pay(s,B.money))return false;takeRes(s,{food:B.food,fuel:B.fuel});
  for(const u of cauldronUnits(c)){u.airlift=G.time+time;u.dry=false;}
  if(s===0)EV.toast(aa?`Воздушный мост: мешают зенитки, хватит на ${time} с`:`Воздушный мост на ${time} с`);return true;
}
function relief(s,c){
  const free=G.units.filter(u=>u.side===s&&u.hp>0&&u.role!=='truck'&&u.role!=='engineer'&&!u.pocket&&!u.tgRef&&u.tx===null&&canBoard(u))
    .sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y)).slice(0,WIN.pocket.relief);
  if(free.length)order(free,c.x,c.y);
  if(s===0)EV.toast(free.length?`Деблокада: вышли ${free.length}`:'Нет свободных войск для деблокады');return free.length;
}
function ultimatumLock(s,c){
  if(!hostile(s,c.side))return 'это не враг';
  if(cauldronStage(c)<1)return 'ещё не истощены';
  if(!G.units.some(u=>u.side===s&&u.hp>0&&Math.hypot(u.x-c.x,u.y-c.y)<c.r+WIN.pocket.near))return 'подведите войска к котлу';
  if(G.time<(G.sides[s].ultT||0))return 'парламентёр ещё не вернулся';
  return '';
}
function ultimatum(s,c){
  if(ultimatumLock(s,c))return 0;
  const U=WIN.pocket.ultimatum;G.sides[s].ultT=G.time+U.cool;
  let n=0;
  for(const u of cauldronUnits(c))if(C.units[u.role].type==='inf'&&Math.random()<U.chance*(cauldronStage(c)===2?1.6:1)){surrender(u,s);n++;}
  if(s===0)EV.toast(n?`Капитуляция: сдались ${n}`:'Котёл отверг ультиматум');return n;
}
function surrender(u,forced){
  let by=forced??-1,best=forced===undefined?1e9:0;
  if(forced===undefined)for(const v of G.units)if(v.hp>0&&hostile(u.side,v.side)){const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<best){best=d;by=v.side;}}
  if(by<0||best>WIN.pocket.near)return;
  u.hp=0;G.stats.lost[u.side]++;(G.stats.prisoners??=[0,0,0])[by]++;
  G.sides[by].money+=Math.round(unitStats(u.side,u.role).cost*WIN.pocket.ransom);
  if(u.side===0)EV.toast('Окружённые бойцы сдались в плен');else if(by===0)EV.toast('Взят пленный из котла');
}
function winterStep(){
  if(!MAP.winT||G.time>=MAP.winT){MAP.winT=G.time+1;coldStep();}
  if(!MAP.iceT||G.time>=MAP.iceT){MAP.iceT=G.time+.25;iceStep();}
  if(!MAP.potT||G.time>=MAP.potT){MAP.potT=G.time+WIN.pocket.every;pocketStep();}
}
