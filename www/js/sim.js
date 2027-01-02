'use strict';
/* Симуляция без DOM. Состояние G — простые объекты, поэтому целиком сохраняется в JSON.
   Сторона 0 — игрок, 1 — противник, -1 — нейтральный. */
const C=BALANCE_CONFIG, TILE=C.map.tile;
let G=null, MAP=null;                     // MAP — кэш: tiles, fields, occupancy
const EV={toast(){},changed(){},territory(){},over(){},fx(){},shell(){},alert(){},offer(){},terrain(){}};

const growth=l=>Math.pow(1+C.upgrade.growthPerLevel*l,C.upgrade.growthPower);
const soft=l=>l*C.upgrade.softK/(1+l*C.upgrade.softK);
const fac=s=>C.factions[G.sides[s].faction];
const mod=(s,k,d=1)=>fac(s).mods[k]??d;
const rlv=(s,k)=>G.sides[s].research[k]||0;
const rmul=(s,k)=>{const r=C.research[k];return r.max?1+r.max*soft(rlv(s,k)):Math.pow(1+r.per*rlv(s,k),C.upgrade.growthPower);};
const diff=()=>C.difficulty[G.difficulty];
const SIDES=[0,1,2];
const sideName=s=>s===0?'Вы':`${fac(s).name} (ИИ)`;
const enemyScale=(per,cap)=>Math.min(cap,Math.pow(per,Math.floor(Math.max(0,G.time-warStart())/C.sim.dayLength)))*Math.pow(C.enemy.perCampaign,G.campaign-1);
const aiHp=s=>s>0?enemyScale(C.enemy.hpPerDay,C.enemy.hpCap)*diff().power:1;
const aiDmg=s=>s>0?enemyScale(C.enemy.dmgPerDay,C.enemy.dmgCap)*diff().power:1;

function unitBase(s,role){const u=C.units[role],f=fac(s);return role==='spec'&&f.special?{...u,...f.special}:u;}
const ulv=(s,role,k)=>G.sides[s].levels[role]?.[k]||0;
/* внутри одного шага симуляции характеристики считаются один раз на сторону и род войск */
let statsMemo=null;
function unitStats(s,role){
  if(!statsMemo)return calcStats(s,role);
  const k=s+role;let v=statsMemo.get(k);if(!v)statsMemo.set(k,v=calcStats(s,role));return v;
}
function calcStats(s,role){
  const b=unitBase(s,role), inf=b.type==='inf', cat=b.cat;
  const t=k=>tm(s,cat+k);                    /* бонусы дерева технологий для этого рода войск */
  const side=G.sides[s];
  return {
    hp: b.hp*growth(ulv(s,role,'hp'))*mod(s,'hp')*(role==='tank'?mod(s,'tankHp'):1)*(role==='heavy'?mod(s,'tankHp')*mod(s,'heavyHp'):1)*rmul(s,'hp')*aiHp(s)*t('Hp'),
    dmg: b.dmg*growth(ulv(s,role,'dmg'))*(b.w==='art'?mod(s,'artDmg'):1)*(b.w==='at'?mod(s,'atDmg'):1)*rmul(s,'dmg')*aiDmg(s)*t('Dmg')*(inf?(side.arms||1)*(side.hungry?.85:1)*crisisMul(s,'inf'):b.type!=='inf'&&cat==='veh'?side.vehArms||1:1),
    rate: b.rate*(1+C.upgrade.rateMax*soft(ulv(s,role,'rate')))*mod(s,'rate')*rmul(s,'rate'),
    range: b.range*(1+C.upgrade.rangeMax*soft(ulv(s,role,'range')))*mod(s,'range')*rmul(s,'range')*t('Range'),
    speed: b.speed*mod(s,'speed')*rmul(s,'speed')*t('Speed')*(!inf&&side.noFuel?.7:1)*(inf?crisisMul(s,'inf'):1),
    sight: b.sight*(1+tv(s,'sight')+tv(s,cat+'Sight')+(role==='recon'?tv(s,'reconSight'):0)), splash:b.splash||0, w:b.w, type:b.type,
    cost: Math.round(b.cost*mod(s,'cost')*(inf?mod(s,'infCost'):1)*(1-Math.min(.4,tv(s,cat+'Cost')))), time:b.time, supply:b.supply
  };
}
/* опорный комплекс 5-й ступени усиливает соседние свои башни */
const clusterMul=b=>1+G.blds.reduce((m,o)=>o!==b&&o.side===b.side&&!o.ruined&&o.build<=0&&o.tier===4&&C.buildings[o.type].tower&&Math.hypot(o.x-b.x,o.y-b.y)<6?Math.max(m,chainStep(o)?.cluster||0):m,0);
function bldStats(b){
  const d=C.buildings[b.type], s=b.side, g=growth(b.lv-1), tw=d.tower, st=tw?chainStep(b):null;
  return {hp:(chainStep(b)?.hp||1)*d.hp*g*mod(s,'bldHp')*tm(s,'bldHp')*(tw?tm(s,'twHp'):1),dmg:(d.dmg||0)*(1+(tw?bv(b,'dmg'):0))*g*mod(s,'towerDmg')*(d.w==='art'?mod(s,'artDmg'):1)*(d.w==='at'?mod(s,'atDmg'):1)*rmul(s,'dmg')*aiDmg(s)*(tw?tm(s,'twDmg')*(G.sides[s].arms||1):1)*(st?.dmgX||1)*(tw?clusterMul(b):1),
    rate:(d.rate||0)*(1+(tw?bv(b,'rate'):0))*(1+.5*soft(b.lv-1))*rmul(s,'rate')*(tw?tm(s,'twRate'):1)*(st?.rateX||1),range:(d.range||0)*(1+.3*soft(b.lv-1))*mod(s,'range')*rmul(s,'range')*(1+(tw?bv(b,'range'):0))*(tw?tm(s,'twRange'):1)*(st?.rangeX||1),splash:(d.splash||0)*(1+(d.w==='art'?bv(b,'fx'):0))*(st?.splashX||1),w:d.w,eff:g*(1+(tw?0:bv(b,'eff')))};
}
const bldName=b=>C.buildings[b.type].tower?fac(b.side).towers[b.type]:chainStep(b)?.name||C.buildings[b.type].name;
const bldCost=(s,type)=>type==='checkpoint'?cpCost(s):Math.round(C.buildings[type].cost*mod(s,'cost')*(1-Math.min(.45,tv(s,'bldCost')+(C.buildings[type].tower?tv(s,'twCost'):0)))*Math.min(C.priceCap,Math.pow(C.upgrade.costGrowth,G.blds.filter(b=>b.side===s&&b.type===type).length)));
const bldUpCost=b=>Math.round(C.buildings[b.type].cost*mod(b.side,'cost')*.7*Math.pow(C.upgrade.costGrowth,b.lv));
const unitUpCost=(s,role,k)=>Math.round(unitBase(s,role).cost*.9*mod(s,'cost')*Math.pow(C.upgrade.costGrowth,ulv(s,role,k)));
const researchCost=(s,k)=>Math.round(C.research[k].base*Math.pow(C.upgrade.costGrowth,rlv(s,k)));
const siteStep=o=>C.siteTiers[o.kind][Math.max(1,Math.min(5,o.lv||1))-1];
const SITE_MAX=5;
const fortCost=o=>Math.round(C.outpost.upgradeCost*Math.pow(C.upgrade.costGrowth,o.lv-1)*(C.siteTiers[o.kind][o.lv]?.cost||1));
const ready=s=>G.blds.filter(b=>b.side===s&&b.build<=0&&!b.ruined);
const units_of=s=>{const a=[];for(const u of G.units)if(u.side===s){a.push(u);if(u.cargo)a.push(...u.cargo);}return a;};

/* ---------- экономика и снабжение ---------- */
function economy(s){
  const E=C.economy, sup=C.supply, mine=ready(s);
  let inc=E.baseIncome, prod=sup.base, use=0, pop=C.pop.base;
  for(const o of G.outposts)if(o.owner===s&&!o.cut&&!(o.strike>G.time)){const k=C.sites[o.kind],g=growth(o.lv-1);const st=siteStep(o);inc+=k.income*g*tm(s,'siteIncome')*(k.pop&&o.trust?.7+o.trust[s]*.006:1)*(st.incX||1);prod+=(k.supply*g+(st.supply||0))*tm(s,'siteSupply');pop+=k.pop||0;}
  for(const b of mine){const g=growth(b.lv-1)*(1+bv(b,'eff'));
    if(b.type==='port'){inc+=E.portIncome*g;prod+=sup.port*g;}
    if(b.type==='warehouse')prod+=sup.warehouse*g*(chainStep(b)?.stock||1);
    if(b.type==='plant'){const x=g*tm(s,'plantOut')*(chainStep(b)?.plantX||1);prod+=C.buildings.plant.give*x;inc+=C.buildings.plant.income*x;}
    if(b.type==='house'){pop+=Math.round(C.pop.house*g*(1+bv(b,'cap'))*(chainStep(b)?.popx||1));inc+=(chainStep(b)?.tax||0)*growth(b.lv-1);}
  }
  for(const b of G.blds)if(b.side===s&&!b.ruined)use+=C.buildings[b.type].supply;
  for(const u of units_of(s))use+=unitBase(s,u.role).supply;
  prod*=mod(s,'supply')*tm(s,'supplyMul');
  inc*=tm(s,'income');
  inc*=Math.min(E.incomeCap,Math.pow(E.incomeGrowth,G.day-1));
  inc+=C.research.income.per*Math.pow(rlv(s,'income'),C.upgrade.growthPower);
  if(s>0)inc*=diff().income;
  inc*=crisisMul(s,'money')*debtMul(s);
  return {inc,prod,use,pop:Math.min(C.pop.max+tv(s,'unitCap'),pop+chainCap(s)+tv(s,'popCap')),factor:use>prod?Math.max(sup.minFactor,prod/use):1};
}

/* ---------- карта и территории: соты, каждая принадлежит ближайшему объекту ---------- */
const HEX=C.map.hex, HEXW=Math.sqrt(3)*HEX;
function hexAt(x,y){
  let q=(Math.sqrt(3)/3*x-y/3)/HEX, r=(2/3*y)/HEX, s=-q-r;
  let a=Math.round(q),b=Math.round(r),c=Math.round(s);
  const da=Math.abs(a-q),db=Math.abs(b-r),dc=Math.abs(c-s);
  if(da>db&&da>dc)a=-b-c;else if(db>dc)b=-a-c;
  return [a,b];
}
const hexCentre=(q,r)=>({x:HEXW*(q+r/2),y:HEX*1.5*r});
function setMap(m){
  MAP={tiles:m.tiles,fields:new Map(),occ:new Uint8Array(N),sector:new Uint8Array(N),hexes:new Map()};
  const sites=[...G.bases,...G.outposts];
  const home=new Map();sites.forEach((s,i)=>home.set(hexAt(s.x,s.y).join(),i));
  for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
    const [q,r]=hexAt(x+.5,y+.5),key=q+','+r;let h=MAP.hexes.get(key);
    if(!h){const c=hexCentre(q,r);let best=home.get(key);
      if(best===undefined){let bd=1e9;sites.forEach((s,i)=>{const d=(s.x-c.x)**2+(s.y-c.y)**2;if(d<bd){bd=d;best=i;}});}
      h={q,r,x:c.x,y:c.y,site:best};MAP.hexes.set(key,h);}
    MAP.sector[idx(x,y)]=h.site;
  }
  rebuildOcc();buildRoads();buildSea();
}
/* владелец участка с номером i: сначала три штаба, затем объекты */
const sectorSide=i=>i<G.bases.length?(G.out[i]?-1:i):G.outposts[i-G.bases.length].owner;
function sectorOwner(x,y){return sectorSide(MAP.sector[idx(x|0,y|0)]);}
/* для каждой клетки: ближайшая клетка дороги и расстояние до неё в шагах */
function buildRoads(){
  const near=new Int32Array(N).fill(-1),dist=new Uint16Array(N),q=[];
  for(let i=0;i<N;i++)if(isRoad(i)){near[i]=i;q.push(i);}
  for(let h=0;h<q.length;h++){const i=q[h],x=i%MW,y=(i/MW)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){if(!inMap(x+dx,y+dy))continue;const j=idx(x+dx,y+dy);if(near[j]<0){near[j]=near[i];dist[j]=dist[i]+1;q.push(j);}}}
  MAP.road=near;MAP.roadDist=dist;
}
const isRoad=i=>{const t=MAP.tiles[i];return t===T.ROAD||t===T.BRIDGE||t===T.RAIL||t===T.ICEROAD||t===T.TRACK;};
const roadbound=role=>C.units[role].type!=='air'&&!C.units[role].offroad&&C.units[role].cat!=='sea';
function snapRoad(x,y){const i=MAP.road[idx(Math.max(0,Math.min(MW-1,x|0)),Math.max(0,Math.min(MH-1,y|0)))];return i<0?{x,y}:{x:i%MW+.5,y:((i/MW)|0)+.5};}
/* n мест на дороге вокруг точки приказа, чтобы колонна не стояла в одной клетке */
function roadSlots(x,y,n){
  const s=snapRoad(x,y),start=idx(s.x|0,s.y|0),q=[start],seen=new Set(q),out=[];
  for(let h=0;h<q.length&&out.length<n;h++){const i=q[h],cx=i%MW,cy=(i/MW)|0;
    if((cx+cy)%2===(start%MW+((start/MW)|0))%2)out.push({x:cx+.5,y:cy+.5});
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=idx(cx+dx,cy+dy);if(inMap(cx+dx,cy+dy)&&!seen.has(j)&&isRoad(j)){seen.add(j);q.push(j);}}}
  return {goal:s,slots:out};
}
function rebuildOcc(){MAP.occ.fill(0);for(const b of G.blds){const n=C.buildings[b.type].size;for(let y=0;y<n;y++)for(let x=0;x<n;x++)MAP.occ[idx(b.tx+x,b.ty+y)]=1;}}
function canPlace(s,type,tx,ty){
  if(type==='checkpoint')return canPlacePost(s,tx,ty);
  const n=C.buildings[type].size;
  const lk=locked(s,'bld:'+type);if(lk)return lockText(lk);
  if(G.phases&&phaseNo()<2&&(C.buildings[type].tower||C.buildings[type].group==='tower'||type==='airfield'||type==='port'))return 'откроется в фазе «Оборона и логистика»';
  if(type==='bridgehead'&&G.blds.filter(b=>b.side===s&&b.type===type).length>=C.front2.park.max)return `не больше ${C.front2.park.max} плацдармов`;
  if(!inMap(tx,ty)||!inMap(tx+n-1,ty+n-1))return 'за краем карты';
  for(let y=ty;y<ty+n;y++)for(let x=tx;x<tx+n;x++){
    const t=MAP.tiles[idx(x,y)];
    if(t===T.WATER||t===T.ROCK||t===T.ICE||t===T.BRIDGE||t===T.RUIN||t===T.SWAMP||t===T.RAIL||t===T.ICEROAD)return 'здесь нельзя строить';
    if(MAP.occ[idx(x,y)])return 'место занято';
  }
  if([...G.outposts,...G.bases].some(o=>Math.hypot(o.x-tx-n/2,o.y-ty-n/2)<(o.kind==='town'?6:o.kind==='factory'?5:3)))return 'слишком близко к опорному пункту';
  const own=sectorOwner(tx,ty)===s||G.blds.some(b=>b.side===s&&b.type==='warehouse'&&b.build<=0&&Math.hypot(b.tx-tx,b.ty-ty)<C.buildings.warehouse.radius*(chainStep(b)?.reach||1)&&sectorOwner(tx,ty)===-1);
  if(!own)return 'это не ваша территория';
  if(type==='port'){
    let water=false;
    for(let y=ty-1;y<=ty+n;y++)for(let x=tx-1;x<=tx+n;x++)if(inMap(x,y)&&MAP.tiles[idx(x,y)]===T.WATER)water=true;
    if(!water)return 'порт нужен у открытой воды';
  }
  return '';
}

/* ---------- действия (общие для игрока и ИИ) ---------- */
function pay(s,c){if(G.sides[s].money<c)return false;G.sides[s].money-=c;return true;}
function build(s,type,tx,ty){
  if(type==='checkpoint')return buildPost(s,tx,ty);
  const c=bldCost(s,type);
  const need=bldRes(s,type,tx,ty);
  if(canPlace(s,type,tx,ty)||!hasRes(s,need)||!pay(s,c))return null;
  takeRes(s,need);
  const b={id:++G.uid,side:s,type,tx,ty,x:tx+C.buildings[type].size/2,y:ty+C.buildings[type].size/2,lv:1,build:C.buildings[type].build,spent:c,cd:0,ruined:false,rally:null};
  b.hp=bldStats(b).hp; G.blds.push(b); G.stats.built[s]++; note(s,'build',`Построено: ${bldName(b)}.`); rebuildOcc(); layTrack(b); EV.changed(); return b;
}
/* колея сама тянется от новой постройки до ближайшей дороги, в обход других построек */
function layTrack(b){
  const n=C.buildings[b.type].size,free=(x,y)=>inMap(x,y)&&passable(x,y)&&!MAP.occ[idx(x,y)];
  let x,y,bd=1e9;
  for(let cy=b.ty-1;cy<=b.ty+n;cy++)for(let cx=b.tx-1;cx<=b.tx+n;cx++){
    if(cx>=b.tx&&cx<b.tx+n&&cy>=b.ty&&cy<b.ty+n||!free(cx,cy))continue;
    const i=idx(cx,cy);if(isRoad(i))return 0;
    if(MAP.roadDist[i]<bd){bd=MAP.roadDist[i];x=cx;y=cy;}
  }
  if(x===undefined||MAP.road[idx(x,y)]<0)return 0;
  const goal=MAP.road[idx(x,y)],f=flowField(MAP.tiles,goal%MW,(goal/MW)|0,false,false,idx(x,y),i=>MAP.occ[i]&&i!==goal);
  if(f[idx(x,y)]>=1e9)return 0;
  let laid=0;const path=[];
  const lay=(px,py)=>{const i=idx(px,py);if(!isRoad(i)){MAP.tiles[i]=T.TRACK;laid++;}};
  for(let k=0;k<400;k++){
    path.push([x+.5,y+.5]);
    if(isRoad(idx(x,y))&&MAP.tiles[idx(x,y)]!==T.TRACK)break;
    lay(x,y);
    let bx=x,by=y,best=f[idx(x,y)];
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<best){best=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}
    if(bx===x&&by===y)break;
    if(bx!==x&&by!==y){if(free(bx,y))lay(bx,y);else if(free(x,by))lay(x,by);}
    x=bx;y=by;
  }
  if(laid){(G.tracks??=[]).push([[b.x,b.y],...path]);MAP.fields.clear();buildRoads();EV.terrain();}
  return laid;
}
function upgradeBld(b){
  if(b.ruined||b.build>0||!pay(b.side,bldUpCost(b)))return false;
  const c=bldUpCost(b); // цена до повышения уже списана
  const before=bldStats(b).hp; b.spent+=c; b.lv++; b.hp+=bldStats(b).hp-before; EV.changed(); return true;
}
function repairBld(b){const c=Math.round(b.spent*.4);if(!b.ruined||!pay(b.side,c))return false;b.ruined=false;b.build=C.buildings[b.type].build;b.hp=bldStats(b).hp;EV.changed();return true;}
function sellBld(b){if(!b.ruined&&!C.buildings[b.type].noWood)takeRes(b.side,{wood:Math.floor(C.buildings[b.type].cost*C.res.bldWood*.5)},1);G.sides[b.side].money+=Math.floor(b.spent*C.sellRefund*(b.ruined?.3:1));G.blds.splice(G.blds.indexOf(b),1);rebuildOcc();EV.changed();}
function sellUnit(u){if(u.hero)return;G.sides[u.side].money+=Math.floor(unitStats(u.side,u.role).cost*C.sellRefund*u.hp/u.max);G.units.splice(G.units.indexOf(u),1);EV.changed();}
function upgradeUnit(s,role,k){
  if(!pay(s,unitUpCost(s,role,k)))return false;
  const l=G.sides[s].levels[role]||(G.sides[s].levels[role]={}); l[k]=(l[k]||0)+1; rescale(s); EV.changed(); return true;
}
function upgradeResearch(s,k){if(!pay(s,researchCost(s,k)))return false;G.sides[s].research[k]=rlv(s,k)+1;rescale(s);EV.changed();return true;}
function upgradeFort(o,s){if(o.owner!==s||o.lv>=SITE_MAX||!pay(s,fortCost(o)))return false;o.lv++;o.hp=fortHp(o);EV.changed();return true;}
const fortHp=o=>C.outpost.hp*C.sites[o.kind].hp*growth(o.lv-1)*tm(o.owner,'siteHp')*(o.up?.garrison?1+sv(o,'garrison'):1)*(siteStep(o).hpX||1);
const owned=(s,kind)=>G.outposts.reduce((a,o)=>a+(o.owner===s&&o.kind===kind?1:0),0);
/* где выходят новые войска: пехота — аванпост или город, техника — захваченный завод */
const canRally=(o,role)=>C.units[role].type==='inf'?o.kind==='post'||o.kind==='town'||o.kind==='village':C.units[role].cat==='veh'&&o.kind==='factory';
function rescale(s){for(const u of G.units)if(u.side===s){const hp=unitStats(s,u.role).hp*(u.mod||1),k=u.hp/u.max;u.max=hp;u.hp=hp*k;}}

/* что мешает произвести юнита: пустая строка — можно */
function canProduce(s,role){
  const lk=locked(s,'unit:'+role);if(lk)return lockText(lk);
  const u=C.units[role], have=ready(s).filter(b=>b.type===u.from), lv=Math.max(0,...have.map(b=>b.lv));
  const port=ready(s).some(b=>b.type==='port');
  if(!lv)return 'нужна постройка: '+C.buildings[u.from].name;
  if(lv<u.need&&!(u.from==='port'&&chainBest(s,'port','ships'))&&!(role==='heavy'&&(port||chainBest(s,'ammo','heavy'))&&lv>=2))return `нужна постройка «${C.buildings[u.from].name}» ур. ${u.need}`;
  if(!hasRoom(s,role))return 'достигнут лимит войск';
  const no=lacks(s,unitRes(s,role));if(no.length)return 'не хватает: '+no.map(k=>RES[k].name).join(', ');
  return '';
}
function produce(s,role,outpostIndex){
  const need=unitRes(s,role);
  if(canProduce(s,role)||!pay(s,unitStats(s,role).cost))return false;
  takeRes(s,need);
  const o=G.outposts[outpostIndex], at=o&&o.owner===s&&canRally(o,role)?outpostIndex:-1;
  G.sides[s].queue.push({role,left:C.units[role].time,at}); G.stats.made[s]++; EV.changed(); return true;
}
function spawnUnit(s,role,x,y){
  const st=unitStats(s,role);
  const u={id:++G.uid,side:s,role,xp:(C.units[role].type==='inf'?tv(s,'infXp')+chainBest(s,'barracks','xp'):0)+(role==='truck'?0:chainBest(s,'school','xp'))+(C.units[role].cat==='veh'&&role!=='truck'?chainBest(s,'factory','xp'):0),x:x+(Math.random()-.5)*1.5,y:y+(Math.random()-.5)*1.5,hp:st.hp,max:st.hp,tx:null,ty:null,cd:0,a:0,tg:0,think:Math.random()*.3};
  if(MAP&&!passable(u.x,u.y)){u.x=x;u.y=y;}
  if(C.units[role].cat==='sea'){const p=snapSea(x,y);u.x=p.x;u.y=p.y;}
  if(C.units[role].type==='air')u.fuel=C.air.fuel*tm(s,'airFuel')*(1+chainBest(s,'airfield','fuel'));
  const up=C.units[role].cat==='sea'?chainBest(s,'port','upShip'):0;if(up){u.mod=1+up;u.max*=u.mod;u.hp=u.max;}
  u.px=u.x;u.py=u.y;u.ax=u.x;u.ay=u.y; G.units.push(u); return u;
}
function order(units,x,y){
  x=Math.max(0,Math.min(MW-1,x));y=Math.max(0,Math.min(MH-1,y));
  for(const u of units){u.off=false;u.hold=false;u.patrol=null;delete u.escort;delete u.board;delete u.guard;delete u.hunt;delete u.barrage;delete u.plan;delete u.focus;delete u.ech;delete u.queue;delete u.task;delete u.loop;u.unloadAt=false;}
  const n=units.length,road=roadSlots(x,y,units.filter(u=>roadbound(u.role)).length||1);let k=0;
  units.forEach((u,i)=>{
    if(naval(u.role)){const g=snapSea(x,y),p=snapSea(g.x+(i%3-1)*1.4,g.y+((i/3|0)%3)*1.4);u.tx=p.x;u.ty=p.y;u.gx=g.x;u.gy=g.y;u.chase=null;return;}
    if(roadbound(u.role)){const p=road.slots[k++]||road.goal;u.tx=p.x;u.ty=p.y;u.gx=road.goal.x;u.gy=road.goal.y;u.chase=null;u.job=null;return;} /* построение по спирали, чтобы не толпиться в одной точке */
    const r=n>1?.55*Math.sqrt(i):0,a=i*2.4;
    u.tx=x+Math.cos(a)*r;u.ty=y+Math.sin(a)*r;u.gx=x;u.gy=y;u.chase=null;u.job=null;
  });
}

/* ---------- движение ---------- */
let fieldBudget=0;
function field(tx,ty,road,side){
  tx=Math.max(0,Math.min(MW-1,tx|0));ty=Math.max(0,Math.min(MH-1,ty|0));
  const key=idx(tx,ty)+(road==='sea'?2*N:road?N:0)+(side===undefined?0:(3+3*side)*N); let f=MAP.fields.get(key);
  if(f){MAP.fields.delete(key);MAP.fields.set(key,f);return f;}
  if(fieldBudget<=0)return null;            // посчитаем на следующих шагах
  fieldBudget--;
  const deny=side===undefined?null:i=>{const o=sectorSide(MAP.sector[i]);return o>=0&&o!==side&&!allied(side,o);};
  f=flowField(MAP.tiles,tx,ty,false,road,undefined,deny);MAP.fields.set(key,f);
  if(MAP.fields.size>64)MAP.fields.delete(MAP.fields.keys().next().value);
  return f;
}
const passable=(x,y)=>inMap(x|0,y|0)&&TSPEED[MAP.tiles[idx(x|0,y|0)]]>0;
/* кто подчиняется границам и шлагбаумам: все наземные, кроме партизан (у обозов нет стороны) */
function grounded(u){if(u.side===undefined)return false;if(!u.role)return true;const d=C.units[u.role];return u.role!=='partisan'&&d.type!=='air'&&d.cat!=='sea';}
/* можно ли шагнуть из текущей точки в (x,y): чужая земля в мирное время и закрытый блокпост не пускают */
function barred(u,x,y){
  if(!grounded(u))return false;const s=u.side;
  if(wallStops(u,x,y))return true;
  if(!warOn()){const o=sectorOwner(x,y);if(o>=0&&o!==s&&!allied(s,o)&&sectorOwner(u.x,u.y)!==o)return true;}
  for(const p of G.posts||[]){
    if(p.mode!=='closed'&&p.lv<3||p.hp<=0||p.build>0||p.side===s||allied(s,p.side))continue;
    const n=Math.hypot(x-p.x,y-p.y);if(n<C.checkpoint.stop&&n<Math.hypot(u.x-p.x,u.y-p.y))return true;
  }
  return false;
}
/* поле пути в мирное время обходит чужие соты; если обхода нет — обычное (боец дойдёт до границы и ждёт) */
function routeFor(u,gx,gy,road){
  if(!warOn()&&road!=='sea'&&grounded(u)){
    const sig=G.outposts.map(o=>o.owner).join('');
    if(MAP.peaceSig!==sig){MAP.peaceSig=sig;for(const k of MAP.fields.keys())if(k>=3*N)MAP.fields.delete(k);}
    const f=field(gx,gy,road,u.side);if(!f)return f;if(f[idx(u.x|0,u.y|0)]<1e9)return f;
  }
  return field(gx,gy,road);
}
/* u идёт к (x,y). Дальняя цель: по общему для группы полю пути к (gx,gy), вблизи — напрямую. */
function moveToward(u,st,x,y,dt,speedMul,gx0,gy0){
  if(naval(u.role))return moveRoad(u,st,x,y,dt,speedMul,gx0,gy0,true);
  if(roadbound(u.role)&&!u.off)return moveRoad(u,st,x,y,dt,speedMul,gx0,gy0);
  const flying=st.type==='air';
  let gx=x,gy=y;
  if(!flying&&gx0!==undefined&&Math.hypot(x-u.x,y-u.y)>5){
    const f=routeFor(u,gx0,gy0), cx=u.x|0, cy=u.y|0;
    if(f){let best=f[idx(cx,cy)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const nx=cx+dx,ny=cy+dy; if(!inMap(nx,ny)||f[idx(nx,ny)]>=best)continue;
        if(dx&&dy&&(!passable(nx,cy)||!passable(cx,ny)))continue;
        best=f[idx(nx,ny)];gx=nx+.5;gy=ny+.5;
      }
      if(best>=1e9)return false;
    } else return false;
  }
  const d=Math.hypot(gx-u.x,gy-u.y); if(d<.05)return true;
  const ground=flying?1:(TSPEED[MAP.tiles[idx(u.x|0,u.y|0)]]||1)*roadBoost(u.x,u.y);
  const v=Math.min(d,st.speed*C.terrain.marchSpeed*ground*speedMul*dt), nx=u.x+(gx-u.x)/d*v, ny=u.y+(gy-u.y)/d*v;
  u.a=Math.atan2(gy-u.y,gx-u.x);
  if(!flying&&barred(u,nx,ny)){u.stopped=G.time;return false;}
  if(flying||passable(nx,ny)){u.x=nx;u.y=ny;}
  else if(passable(nx,u.y))u.x=nx; else if(passable(u.x,ny))u.y=ny;
  else return true;
  return false;
}
/* один шаг к точке; onRoad — нельзя сходить с дороги. false, если упёрлись */
function stepTo(u,st,gx,gy,dt,speedMul,onRoad,sea){
  const d=Math.hypot(gx-u.x,gy-u.y);if(d<.02)return true;
  const ground=sea?1:(TSPEED[MAP.tiles[idx(u.x|0,u.y|0)]]||1)*roadBoost(u.x,u.y), v=Math.min(d,st.speed*C.terrain.marchSpeed*ground*speedMul*dt);
  const nx=u.x+(gx-u.x)/d*v, ny=u.y+(gy-u.y)/d*v, ok=(a,b)=>sea?inMap(a|0,b|0)&&isSea(idx(a|0,b|0)):passable(a,b)&&(!onRoad||isRoad(idx(a|0,b|0)));
  u.a=Math.atan2(gy-u.y,gx-u.x);
  if(!sea&&barred(u,nx,ny)){u.stopped=G.time;return true;} // упёрлись в границу или шлагбаум: ждём
  if(ok(nx,ny)){u.x=nx;u.y=ny;}else if(Math.abs(nx-u.x)>.005&&ok(nx,u.y))u.x=nx;else if(Math.abs(ny-u.y)>.005&&ok(u.x,ny))u.y=ny;else return false;
  return true;
}
/* движение по сети: дороги для наземных, открытая вода для флота */
function moveRoad(u,st,x,y,dt,speedMul,gx0,gy0,sea){
  const on=sea?isSea:isRoad,snap=sea?snapSea:snapRoad,go=(gx,gy,strict)=>stepTo(u,st,gx,gy,dt,speedMul,strict,sea);
  if(!on(idx(u.x|0,u.y|0))){const p=snap(u.x,u.y);return !go(p.x,p.y,false);} // сначала выйти на дорогу
  const d=Math.hypot(x-u.x,y-u.y);if(d<.1)return true;
  if(gx0===undefined||d<2.2){if(go(x,y,true))return false;if(gx0===undefined)return true;}
  const goal=snap(gx0,gy0), f=sea?field(goal.x,goal.y,'sea'):routeFor(u,goal.x,goal.y,true);if(!f)return false;
  const cx=u.x|0,cy=u.y|0;let best=f[idx(cx,cy)],bx=-1,by=-1;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    const nx=cx+dx,ny=cy+dy;if(!inMap(nx,ny)||f[idx(nx,ny)]>=best)continue;
    if(dx&&dy&&(!on(idx(nx,cy))||!on(idx(cx,ny))))continue;
    best=f[idx(nx,ny)];bx=nx+.5;by=ny+.5;
  }
  if(bx<0)return !go(x,y,true)||best>=1e9;
  return !go(bx,by,true);
}
const inBlizzard=(x,y)=>{const w=G.weather;return w.left>0&&Math.hypot(x-w.x,y-w.y)<C.weather.radius;};

/* ---------- бой ---------- */
const CELL=8, grid=new Map();let GW=0;
onSize.push(()=>{GW=Math.ceil(MW/CELL);});GW=Math.ceil(MW/CELL);
function buildGrid(){
  for(const a of grid.values())a.length=0;
  const add=o=>{const k=((o.y/CELL)|0)*GW+((o.x/CELL)|0);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(o);};
  G.units.forEach(add); G.blds.forEach(b=>{if(!b.ruined)add(b);});
  G.outposts.forEach(o=>{if(o.owner>=0&&o.hp>0)add(o);}); G.bases.forEach(add);
}
function near(x,y,r,fn){
  const x0=Math.max(0,((x-r)/CELL)|0),x1=((x+r)/CELL)|0,y0=Math.max(0,((y-r)/CELL)|0),y1=((y+r)/CELL)|0;
  for(let cy=y0;cy<=y1;cy++)for(let cx=x0;cx<=x1&&cx<GW;cx++){const a=grid.get(cy*GW+cx);if(a)for(const o of a){const d=Math.hypot(o.x-x,o.y-y);if(d<=r)fn(o,d);}}
}
const sideOf=o=>o.side??o.owner;
const typeOf=o=>o.role?C.units[o.role].type:'struct';
function alive(o){return o&&o.hp>0&&!o.ruined;}
function findTarget(src,side,w,range,sure=range){
  const m=C.matrix[w]; let best=null,bs=-1;
  near(src.x,src.y,range,(o,d)=>{
    const s=sideOf(o); const flash=w==='art'&&o.flash>G.time;
    if(!hostile(side,s)||!alive(o)||(!flash&&!canSee(side,o.x,o.y)))return;
    if(o.role&&C.units[o.role].stealth&&d>(src.role==='gunboat'?8:3.5)*(tv(side,'detect')||ciOn(side)?2:1))return;
    const k=m[typeOf(o)]; if(!k)return;
    if(o.camo&&!(o.flash>G.time)&&!camoSeenBy(side,o))return;
    if(d>sure&&!spotted(side,o))return; // дальше обычного — только по разведке
    const score=k*10-d*.5-(o.role?0:3)+(flash?25:0);
    if(score>bs){bs=score;best=o;}
  });
  return best;
}
function damage(o,amount,bySide,by){
  if(!alive(o))return;
  if(o.role){
    if(C.units[o.role].type==='inf'){amount*=1-coverOf(o).k;if(pinned(o))amount*=1-TAC.sup.armor;amount*=1-wallCover(o);const t=inTrench(o);if(t)amount*=Math.max(.1,trenchMul(t)-(rmul(o.side,'trench')-1)-tv(o.side,'trenchDef'));}
    amount*=1-Math.min(.5,tv(o.side,C.units[o.role].cat+'Armor'));
    if(o.role==='truck'&&tv(o.side,'escort'))amount*=.65;
    if(o.hold)amount*=.85;
    amount*=devArmor(o);
    if(o.hero)amount*=heroMul(o,'armor');
    amount*=(1-.08*rankOf(o))*(2-rmul(o.side,'armor'))*(1-upV(ulv(o.side,o.role,'armor'),.4));
  } else if(o.type)amount*=1-bv(o,'armor');
  else if(!o.base)amount*=(1-sv(o,'walls'))*(1-tv(o.owner,'siteArmor'));
  else amount*=hqShield();
  amount*=frontDmg(o,bySide)*(by?.push>G.time?C.frontline.push:1);
  underAttack(o);
  o.hp-=amount; o.hit=G.time;
  if(o.hp<=0){
    o.hp=0;
    if(by&&by.role){const r=rankOf(by);by.xp=(by.xp||0)+1;if(!by.side&&rankOf(by)>r)EV.toast(`${C.factions[G.sides[0].faction].units[by.role]}: теперь ${RANKS[rankOf(by)]}`);}
    if(o.role){moraleHit(o,by);addWreck(o);if(o.goods)lootGoods(o,bySide);}
    if(o.role==='truck'&&o.decoy){if(!bySide)EV.toast('Грузовик оказался ложным');else if(!o.side)EV.toast('Враг клюнул на ложный конвой');}
    else if(o.role==='truck'){G.sides[bySide].money+=o.cargo$||0;G.stats.convoyLost[o.side]++;if(!bySide)EV.toast(`Конвой перехвачен: +${o.cargo$} припасов`);else if(!o.side){EV.toast('Наш конвой перехвачен!');EV.alert(o.x,o.y,'Конвой перехвачен');}}
    if(!bySide){relate(o.side,-.6);if(o.role)playerKill(o.side);}
    if(o.role){rescue(o);G.sides[bySide].money+=unitStats(o.side,o.role).cost*(C.economy.killShare+tv(bySide,'killShare'));gainSci(bySide,unitBase(o.side,o.role).cost*TECH.science.kill);G.stats.kills[bySide]++;G.stats.lost[o.side]++;EV.fx('boom',o.x,o.y,C.units[o.role].type==='inf'?.5:1.2);}
    else if(o.type){if(o.store)lootGoods(o,bySide);o.ruined=true;o.build=0;o.by=bySide;EV.fx('boom',o.x,o.y,2);EV.changed();}
    else{EV.fx('boom',o.x,o.y,2);if(o.base)o.by=bySide;}
  }
}
function shoot(src,side,st,tg,dmgMul){
  if(src.role)src.shotT=G.time;
  const sx=src.type&&!src.role?chainStep(src)?.supX||1:1;
  if(src.role&&C.units[src.role].type==='air'&&tg.id!==undefined)dmgMul*=1+chainBest(side,'airfield',typeOf(tg)==='air'?'airDmg':'bombX');
  if(st.w==='aa')dmgMul*=1+radarAA(side,src.x,src.y);
  if(src.staffT>G.time)dmgMul*=1+src.staffD;
  const hit=(o,k)=>{suppress(o,supOf(src,st.w)*k*sx,src);damage(o,st.dmg*dmgMul*C.matrix[st.w][typeOf(o)]*k*flankMul(o,src,st.w),side,src);};
  if(st.w==='art'){
    src.flash=G.time+C.arty.flash;if(src.role&&src.shells!==undefined)src.shells=Math.max(0,src.shells-1);
    const blind=isGunner(src)&&!spotted(side,tg),miss=()=>blind?(Math.random()-.5)*2*TAC.art.scatter:0,x=tg.x+miss(),y=tg.y+miss();
    EV.shell(src.x,src.y,x,y);G.shells.push({x,y,t:.6,side,by:src.role?src.id:0,st:{dmg:st.dmg*dmgMul,splash:st.splash,w:st.w}});return;}
  EV.fx(st.w==='flame'?'flame':'shot',src.x,src.y,st.w==='gun'||st.w==='at'?2:1,tg.x,tg.y);
  if(src.type&&C.buildings[src.type].tower&&tg.role){const fx=bv(src,'fx')+tv(side,'twFx');if(fx){if(st.w==='mg')tg.slow=G.time+1+2*fx;else if(st.w!=='art'){tg.burn=G.time+3;tg.burnDps=st.dmg*.4*fx;tg.burnBy=side;}}}
  if(st.splash){const list=[];near(tg.x,tg.y,st.splash,o=>{if(hostile(side,sideOf(o))&&o!==tg&&typeOf(o)!=='air'&&C.matrix[st.w][typeOf(o)])list.push(o);});list.forEach(o=>hit(o,.5));EV.fx('hit',tg.x,tg.y,st.splash);}
  const k=flankMul(tg,src,st.w);if(k>1&&(side===0||tg.side===0))EV.fx('flank',tg.x,tg.y,k);
  hit(tg,1);
}

/* ---------- шаг симуляции ---------- */
function step(dt){
  statsMemo=null;
  G.time+=dt; fieldBudget=C.limits.fieldsPerStep;
  warStep(dt);phaseTick();supplyTick(dt);stageTick();techStep(dt);ecoStep(dt);winterStep();eventStep();frontlineStep(dt);railStep(dt);devStep(dt);squadStep(dt);bankStep(dt);staffStep(dt);sabotageStep();peopleStep(dt);peaceStep(dt);auraStep(dt);if(typeof commandersStep==='function')commandersStep(dt);heroStep();parleyStep(dt);frontierStep(dt);
  const day=1+Math.floor(G.time/C.sim.dayLength);
  if(day!==G.day){G.day=day;EV.toast(`День ${day}: мороз крепчает`);rescale(1);EV.changed(true);}
  const w=G.weather;
  if(w.left>0){w.left-=dt;w.x+=w.vx*dt;w.y+=w.vy*dt;}
  else if((w.next-=dt)<=0){w.next=C.weather.every*season().storm;w.left=C.weather.duration;w.x=Math.random()*MW;w.y=Math.random()*MH;w.vx=Math.random()*2-1;w.vy=Math.random()*2-1;EV.toast('Надвигается метель: войска в ней медленнее и стреляют ближе');}
  const eco=SIDES.map(economy);
  buildGrid();
  statsMemo=new Map();
  for(const s of SIDES){
    if(G.out[s])continue;
    const side=G.sides[s], e=eco[s];
    side.money+=e.inc*dt;addStat(s,'earned',e.inc*dt);
    /* очередь производства: каждый тип здания работает над своим заказом */
    const plantsBonus=C.sites.factory.prod*owned(s,'factory')+G.outposts.reduce((a,o)=>a+(o.owner===s?siteStep(o).prodAdd||0:0),0);
    const houses=ready(s).filter(b=>b.type==='house').reduce((a,b)=>a+.08*growth(b.lv-1),0);
    const works=b=>1+bv(b,'prod');
    const speed=(1+Math.min(1,houses)+Math.min(.6,plantsBonus))*mod(s,'prod')*e.factor*(s>0?diff().prod:1)*tm(s,'prodSpeed')*(1+chainBest(s,'plant','prodX'));
    const busy={};
    for(let i=0;i<side.queue.length;i++){
      const q=side.queue[i], from=C.units[q.role].from;
      const plants=ready(s).filter(b=>b.type===from).flatMap(b=>Array(chainStep(b)?.slots||1).fill(b));
      busy[from]=(busy[from]||0)+1;
      if(!plants.length||busy[from]>plants.length)continue;
      q.left-=dt*speed*(from==='barracks'||from==='factory'?1+chainBest(s,from,'train'):1)*growth((plants[busy[from]-1].lv-1)*.5)*works(plants[busy[from]-1]);
      if(q.left<=0){
        const p=plants[busy[from]-1], o=q.at>=0&&G.outposts[q.at]?.owner===s?G.outposts[q.at]:null;
        const u=spawnUnit(s,q.role,o?o.x:p.x,o?o.y+1:p.y+(C.units[q.role].type==='air'?0:1.5));
        if(q.sq)u.sq=q.sq;
        const guard=C.units[q.role].type==='inf'?chainBest(s,'barracks','guard'):0;if(guard){u.mod=1+guard;u.max*=u.mod;u.hp=u.max;}
        const home=!o&&!p.rally&&isVeh(q.role)?nearestHead(s,u.x,u.y):null;
        if(home)order([u],home.x,home.y+2.5);else if(!o&&p.rally)order([u],p.rally.x,p.rally.y);else if(C.units[q.role].cat==='sea'){u.ax=u.x;u.ay=u.y;}
        side.queue.splice(i--,1);busy[from]--;EV.changed();
      }
    }
  }
  /* юниты */
  const transports=G.units.filter(u=>C.units[u.role].transport);
  for(const u of G.units){
    if(u.hp<=0)continue;
    u.px=u.x;u.py=u.y;
    const st=unitStats(u.side,u.role), storm=inBlizzard(u.x,u.y);
    if(u.patrol||u.escort||u.hold||u.queue||u.task)ordersStep(u);
    const lead=u.aura>G.time?1:0;
    let sm=(1+.12*lead)*eco[u.side].factor*(storm?C.weather.slow:1)*(u.dry?C.war.dry.speed:1)*(u.fueled>G.time?C.chain.fuelSpeed:1)*pocketMul(u,'speed')*eventMul('speed')*frontSpeed(u)*(u.role==='truck'?1+chainBest(u.side,'warehouse','truckSpeed'):1)*(u.slow>G.time?.55:1)*(1+.05*rankOf(u))*(1+upV(ulv(u.side,u.role,'speed'),.35))*(pinned(u)?TAC.sup.speed:1)*(frozen(u)?WIN.cold.speed:1)*wireSlow(u)*(u.train?SAB.train.speed:1)*heroMul(u,'speed')*devSpeed(u)*(u.staffT>G.time?1+u.staffV:1);
    if(u.sup)u.sup=Math.max(0,u.sup-TAC.sup.decay*dt);
    if(u.burn>G.time&&warOn()){u.hp-=u.burnDps*dt;if(u.hp<=0){u.hp=0;G.stats.lost[u.side]++;G.stats.kills[u.burnBy]++;continue;}}
    if(st.type!=='inf'&&u.hp<u.max&&G.time-(u.hit||-99)>6){
      const cat=C.units[u.role].cat;
      const fix=cat==='veh'?(rmul(u.side,'special')-1)*.01+upV(ulv(u.side,u.role,'special'),.02)+tv(u.side,'vehRegen'):cat==='sea'?tv(u.side,'seaRegen'):cat==='sup'&&tv(u.side,'escort')?.02:0;
      u.hp=Math.min(u.max,u.hp+u.max*fix*dt);}
    if(st.type==='inf'&&transports.some(t=>t.side===u.side&&Math.hypot(t.x-u.x,t.y-u.y)<3))sm*=1.6;
    const range=st.range*heroMul(u,'range')*devRange(u)*(storm?C.weather.range:1)*(isNight()?.9:1);
    if(u.chute){if(u.chute>G.time)continue;delete u.chute;}
    if(u.job)engineerStep(u,dt);
    if(u.board){boardStep(u,st,dt,sm);continue;}
    if(st.type==='air'&&airStep(u,st,dt))continue;
    if(u.guard)guardStep(u);
    if(u.unloadAt&&u.tx===null)unload(u);
    if(u.role==='truck'){
      if(tv(u.side,'truckGun')&&(u.cd-=dt)<=0){const t=findTarget(u,u.side,'mg',4.5);if(t){u.cd=.5;u.fired=G.time;shoot(u,u.side,{dmg:7*rmul(u.side,'dmg'),w:'mg',splash:0},t,1);}else u.cd=.4;}
      if(u.tx!==null&&(moveToward(u,st,u.tx,u.ty,dt,sm,u.gx??u.tx,u.gy??u.ty)||Math.hypot(u.tx-u.x,u.ty-u.y)<.4))u.tx=u.ty=null;continue;}
    let tg=u.tgRef;
    let focus=null;
    if(u.focus){focus=G.blds.find(b=>b.id===u.focus);if(!focus||focus.ruined||!hostile(u.side,focus.side)){delete u.focus;u.off=false;focus=null;}}
    if(!st.dmg)tg=u.tgRef=null;
    else if((u.think-=dt)<=0){u.think=.35;const max=st.w==='art'&&isGunner(u)?range*TAC.art.range:range;tg=focus&&Math.hypot(focus.x-u.x,focus.y-u.y)<=range?focus:findTarget(u,u.side,st.w,max,range);
      u.far=!!tg&&Math.hypot(tg.x-u.x,tg.y-u.y)>range;
      if(!tg&&u.tx===null){const t=u.job?null:findTarget(u,u.side,st.w,st.sight);if(t&&Math.hypot(t.x-u.ax,t.y-u.ay)<st.sight+2)u.chase=t;else u.chase=null;}
      u.tgRef=tg;}
    u.cd-=dt;
    const gun=hasShells(u);if(gun)shellStep(u,dt);
    if(u.barrage){
      if(u.cd<=0&&u.shells>=1&&Math.hypot(u.barrage.x-u.x,u.barrage.y-u.y)<=range*TAC.art.range){
        u.cd=1/st.rate;u.fired=G.time;u.ta=u.a=Math.atan2(u.barrage.y-u.y,u.barrage.x-u.x);shoot(u,u.side,st,{x:u.barrage.x,y:u.barrage.y},1);railShell(u.barrage.x,u.barrage.y);if(--u.barrage.n<=0)delete u.barrage;}
      else if(u.shells<1||Math.hypot(u.barrage.x-u.x,u.barrage.y-u.y)>range*TAC.art.range)delete u.barrage;
      continue;}
    if(gun&&u.shells<1)tg=u.tgRef=null;
    if(u.plan)planStep(u);
    if(tg&&alive(tg)&&hostile(u.side,sideOf(tg))&&Math.hypot(tg.x-u.x,tg.y-u.y)<=range*(u.far?TAC.art.range:1)+.5){
      u.a=Math.atan2(tg.y-u.y,tg.x-u.x);
      if(u.cd<=0){u.cd=1/(st.rate*(pinned(u)?TAC.sup.rate:1));u.fired=G.time;u.ta=u.a;shoot(u,u.side,st,tg,(.5+.5*eco[u.side].factor)*(1+.1*rankOf(u))*(u.dry?C.war.dry.dmg:1)*pocketMul(u,'dmg')*(u.ration>G.time?C.chain.rationDmg:1)*(frozen(u)?WIN.cold.dmg:1)*(lead?1.2:1)*heroMul(u,'dmg')*devDmg(u));}
    } else if(focus&&Math.hypot(focus.x-u.x,focus.y-u.y)<9&&!naval(u.role)){u.off=true;moveToward(u,st,focus.x,focus.y,dt,sm);
    } else if(u.tx!==null){
      if(moveToward(u,st,u.tx,u.ty,dt,sm,u.gx??u.tx,u.gy??u.ty)||Math.hypot(u.tx-u.x,u.ty-u.y)<.4){u.ax=u.x;u.ay=u.y;u.tx=u.ty=null;}
    } else if(u.chase&&alive(u.chase)){moveToward(u,st,u.chase.x,u.chase.y,dt,sm);}
    else if(Math.hypot(u.ax-u.x,u.ay-u.y)>1.5)moveToward(u,st,u.ax,u.ay,dt,sm);
  }
  /* лёгкое расталкивание */
  for(const u of G.units)if(C.units[u.role].type!=='air')near(u.x,u.y,.6,(o,d)=>{
    if(o!==u&&o.role&&d>.01){const k=(.6-d)*.15/d,nx=u.x+(u.x-o.x)*k,ny=u.y+(u.y-o.y)*k;if(naval(u.role)?inMap(nx|0,ny|0)&&isSea(idx(nx|0,ny|0)):passable(nx,ny)&&!barred(u,nx,ny)&&(!roadbound(u.role)||u.off||isRoad(idx(nx|0,ny|0)))){u.x=nx;u.y=ny;}}});
  chainTick(dt,s=>eco[s].factor*buildRate(s));
  /* башни, госпитали, строительство */
  for(const b of G.blds){
    if(b.ruined)continue;
    const d=C.buildings[b.type], st=bldStats(b);
    if(b.build>0){const eng=G.units.some(u=>u.side===b.side&&u.role==='engineer'&&Math.hypot(u.x-b.x,u.y-b.y)<5);b.build-=dt*eco[b.side].factor*(eng?2*rmul(b.side,'works'):1)*tm(b.side,'buildSpeed')*buildRate(b.side);if(b.build<=0){b.build=0;EV.changed(true);}continue;}
    if(G.time-(b.hit||0)>6)b.hp=Math.min(st.hp,b.hp+st.hp*(.01+bv(b,'regen')+tv(b.side,'bldRegen'))*dt);
    else if(bup(b,'regen'))b.hp=Math.min(st.hp,b.hp+st.hp*bv(b,'regen')*.4*dt);
    if(d.heal)near(b.x,b.y,d.radius*(chainStep(b)?.reach||1)*(1+bv(b,'radius')),o=>{if(o.role&&o.hp>0&&o.side===b.side&&C.units[o.role].type==='inf')o.hp=Math.min(o.max,o.hp+d.heal*(chainStep(b)?.healX||1)*st.eff*tm(b.side,'healMul')*dt);});
    if(d.tower&&(b.cd-=dt)<=0){
      const reach=st.range*(inBlizzard(b.x,b.y)?C.weather.range:1),tg=findTarget(b,b.side,st.w,st.w==='art'?reach*TAC.art.range:reach,reach);
      if(tg){b.cd=1/st.rate;b.a=Math.atan2(tg.y-b.y,tg.x-b.x);const k=.5+.5*eco[b.side].factor;shoot(b,b.side,st,tg,k);if(Math.random()<bv(b,'barrel')+tv(b.side,'twBarrel'))shoot(b,b.side,st,tg,k);}else b.cd=.3;
    }
  }
  /* родники лечат: сильно рядом и слабо всю пехоту владельца */
  const regen=SIDES.map(sd=>Math.min(.012,C.sites.spring.regen*owned(sd,'spring')));
  for(const u of G.units)if(u.hp>0&&u.hp<u.max&&regen[u.side]&&C.units[u.role].type==='inf')u.hp=Math.min(u.max,u.hp+u.max*regen[u.side]*dt);
  for(const o of G.outposts)if(o.kind==='spring'&&o.owner>=0){const st=siteStep(o);near(o.x,o.y,st.healR||6,u=>{if(u.role&&u.hp>0&&u.side===o.owner&&C.units[u.role].type!=='air'&&(st.healAll||C.units[u.role].type==='inf'||!st.healR))u.hp=Math.min(u.max,u.hp+C.sites.spring.heal*growth(o.lv-1)*(st.healX||1)*tm(o.owner,'springMul')*dt);});}
  /* аванпосты: гарнизон и захват */
  G.outposts.forEach(o=>{
    if(o.owner>=0){
      const st5=siteStep(o);
      if(st5.aa&&warOn()&&!o.down&&(o.aaT=(o.aaT||0)-dt)<=0){o.aaT=.5;const air=G.units.find(u=>u.hp>0&&C.units[u.role].type==='air'&&hostile(o.owner,u.side)&&Math.hypot(u.x-o.x,u.y-o.y)<9);
        if(air){EV.fx('shot',o.x,o.y-.4,1,air.x,air.y);damage(air,st5.aa*.5,o.owner,null);}}
      if(st5.militia&&warOn()&&G.time>(o.militiaT||0)&&G.units.some(u=>u.hp>0&&hostile(o.owner,u.side)&&C.units[u.role].type!=='air'&&Math.hypot(u.x-o.x,u.y-o.y)<10)){
        o.militiaT=G.time+180;const p=snapRoad(o.x,o.y);for(let i=0;i<st5.militia;i++)spawnUnit(o.owner,'rifle',p.x,p.y);
        if(o.owner===0)EV.toast('Ополчение вышло на защиту: '+siteTitle(o));EV.changed();}
      if(G.time-(o.hit||0)>8)o.hp=Math.min(fortHp(o),o.hp+fortHp(o)*.02*dt);
      if(o.hp>0&&!o.down&&C.sites[o.kind].gun&&(o.cd-=dt)<=0){
        const g=C.outpost, st={dmg:g.gunDmg*growth(o.lv-1)*(1+sv(o,'garrison'))*tm(o.owner,'siteDmg'),w:'mg',splash:0};
        const tg=findTarget(o,o.owner,'mg',(C.sites[o.kind].range||g.gunRange)*(1+sv(o,'reach'))*tm(o.owner,'siteReach')); if(tg){o.cd=1/g.gunRate;shoot(o,o.owner,st,tg,1);}else o.cd=.4;
      }
    }
    const n=[0,0,0];
    near(o.x,o.y,C.capture.radius,u=>{if(u.role&&C.units[u.role].type!=='air')n[u.side]+=(C.units[u.role].capture??1)*rmul(u.side,'special')*tm(u.side,'capture');});
    const here=SIDES.filter(i=>n[i]),s=here.length===1?here[0]:-1;
    if(s>=0&&s!==o.owner&&(o.owner<0||hostile(s,o.owner))){
      if(o.owner===0)alertAt(o.x,o.y,'Захватывают: '+siteTitle(o));
      const rate=Math.min(3,n[s])*(o.owner>=0&&o.hp>0?C.capture.garrisonSlow:1)*dt;
      if(o.capSide!==s){o.cap-=rate;if(o.cap<=0){o.cap=0;o.capSide=s;}}
      else if((o.cap+=rate)>=C.capture.time){
        capture(o,s);
      }
    } else if(!here.length) o.cap=Math.max(0,o.cap-dt);
  });
  /* батареи порта и бронепоезд узловой станции */
  for(const b of G.blds){
    const g=chainStep(b)?.gun;if(!g||b.ruined||b.build>0||!warOn()||(b.cd-=dt)>0)continue;
    const tg=findTarget(b,b.side,g.w,g.range);
    if(tg){b.cd=1/g.rate;shoot(b,b.side,{dmg:g.dmg,w:g.w,splash:0},tg,1);}else b.cd=.5;
  }
  /* орудия баз */
  for(const b of G.bases)if(b.hp>0){
    const regen=tv(b.side,'baseRegen');if(regen&&G.time-(b.hit||0)>8)b.hp=Math.min(b.max,b.hp+b.max*regen*dt);
    if((b.cd-=dt)>0)continue;
    const g=C.baseGun, range=g.range*tm(b.side,'baseRange'), dmg=g.dmg*tm(b.side,'baseDmg');
    let w='mg',tg=null;
    if(tv(b.side,'baseAA')){tg=findTarget(b,b.side,'aa',range*1.2);if(tg&&typeOf(tg)==='air')w='aa';else tg=null;}
    tg??=findTarget(b,b.side,'mg',range);
    if(tg){b.cd=1/g.rate;shoot(b,b.side,{dmg,w,splash:0},tg,1);}else b.cd=.4;
  }
  for(let i=G.shells.length-1;i>=0;i--){
    const sh=G.shells[i];
    if((sh.t-=dt)>0)continue;
    const list=[];near(sh.x,sh.y,Math.max(.6,sh.st.splash),o=>{if(hostile(sh.side,sideOf(o))&&typeOf(o)!=='air')list.push(o);});
    const by=sh.by?G.units.find(u=>u.id===sh.by):null;
    if(inMap(sh.x|0,sh.y|0)&&MAP.tiles[idx(sh.x|0,sh.y|0)]===T.ICEROAD&&sh.st.splash>=1){const i=idx(sh.x|0,sh.y|0);let w=(G.ice??=[]).find(w=>w.i===i);if(!w)G.ice.push(w={i,v:0});if((w.v+=WIN.ice.tank*2)>=WIN.ice.wear)breakIce(sh.x,sh.y);}
    hitPontoons(sh);wallSplash(sh);
    for(const o of list){suppress(o,TAC.sup.art,{x:sh.x,y:sh.y});damage(o,sh.st.dmg*C.matrix.art[typeOf(o)],sh.side,by);}
    for(const o of G.outposts)if(o.kind==='bridge'&&!o.down&&Math.hypot(o.x-sh.x,o.y-sh.y)<4&&inMap(sh.x|0,sh.y|0)&&o.deck.includes(idx(sh.x|0,sh.y|0))){
      o.dhp=(o.dhp??bridgeMax(o))-sh.st.dmg*(1-sv(o,'walls'));if(o.dhp<=0)setBridge(o,true,sh.side);}
    EV.fx('boom',sh.x,sh.y,sh.st.splash); G.shells.splice(i,1);
  }
  for(let i=G.units.length-1;i>=0;i--)if(G.units[i].hp<=0){G.stats.lost[G.units[i].side]+=G.units[i].cargo?.length||0;G.units.splice(i,1);EV.changed();}
  if((G.aiT-=dt)<=0){G.aiT=C.sim.aiEvery;for(const s of [1,2])if(!G.out[s])aiThink(s);}
  if(!G.over)checkEnd(dt);
  statsMemo=null;
}

/* ---------- летопись боя ---------- */
function note(s,k,text){G.log.push({t:G.time|0,s,k,text});if(G.log.length>700)G.log.splice(G.log.findIndex(e=>e.k!=='out'),1);}
const siteTitle=o=>`${o.capital?'Столица':C.sites[o.kind].name} ${o.name[0]==='«'?o.name:`«${o.name}»`}`;
function capture(o,s){
  const was=o.owner,i=G.outposts.indexOf(o),k=C.sites[o.kind];
  o.owner=s;o.cap=0;o.stock=0;o.hp=fortHp(o);siteCaptured(o,s);takeBuildings(o,s);sciCapture(o,s);
  G.stats.cap[s][o.kind]=(G.stats.cap[s][o.kind]||0)+1; if(was>=0)G.stats.taken[was]++;
  const why=s===0?k.why:(G.ai[s].why[i]||k.why);
  if(!s&&was>0)relate(was,-7);
  note(s,'cap',`${siteTitle(o)}${was>=0?' отбит у стороны «'+(was?fac(was).name:'игрок')+'»':''}. Зачем: ${why}.`);
  EV.toast(s===0?`${siteTitle(o)} — ваш`:was===0?`${fac(s).name} отбили: ${siteTitle(o)}`:`${fac(s).name} заняли: ${siteTitle(o)}`);
  EV.territory();EV.changed(true);
}
function eliminate(s,by){
  G.out[s]=true;G.sides[s].queue.length=0;
  G.units=G.units.filter(u=>u.side!==s);
  for(const b of G.blds)if(b.side===s){b.ruined=true;b.build=0;b.hp=0;}
  for(const o of G.outposts)if(o.owner===s){o.owner=-1;o.hp=0;}
  note(s,'out',`Штаб пал${by>=0?': его разрушила сторона «'+(by?fac(by).name:'игрок')+'»':''}. Сторона выбыла.`);
  EV.toast(s===0?'Ваш штаб разрушен':`${fac(s).name} выбыли из войны`);EV.territory();EV.changed(true);
}
function finish(win,winner,why){G.over=win?'win':'lose';G.winner=winner;G.why=why;note(winner,'out',why);EV.over();}
function checkEnd(dt){
  for(const s of SIDES)if(!G.out[s]&&G.bases[s].hp<=0)eliminate(s,G.bases[s].by??-1);
  const left=SIDES.filter(s=>!G.out[s]);
  if(G.mission)return missionCheck(dt,left);
  if(G.out[0])return finish(false,left[0]??-1,'Ваш штаб разрушен.');
  if(left.length===1)return finish(true,0,'Уничтожены штабы обоих противников.');
  /* удержание большинства объектов */
  const need=domNeed(),hold=PACE().domTime;
  if(!warOn()||G.time<warStart()+PACE().domDelay)return;
  const boss=left.find(s=>G.outposts.filter(o=>o.owner===s).length>=need);
  if(boss===undefined){if(G.dom){note(G.dom.s,'plan','Потеряно большинство объектов, отсчёт победы сброшен.');G.dom=null;}return;}
  if(G.dom?.s!==boss){G.dom={s:boss,t:0};note(boss,'plan',`Занято большинство объектов (${need}+). Если удержать ${hold} с — победа.`);EV.toast(boss===0?`Удерживайте большинство ${hold} с — и победа`:`${fac(boss).name} близки к победе: отбейте объекты!`);}
  if((G.dom.t+=dt)>=hold)finish(boss===0,boss,`Большинство объектов удержано ${hold} секунд.`);
}

const domNeed=()=>Math.ceil(G.outposts.length*PACE().domShare);

/* ---------- новая партия ---------- */
const NAMES={
  post:['Иней','Вьюга','Торос','Полынья','Сугроб','Стужа','Буран','Наст','Позёмка'],
  village:['Берёзки','Выселки','Ключи','Горки','Липки','Осинки','Подлесье','Заимка','Хутор','Броды','Дальнее','Пеньки'],
  town:['Заречье','Белый Яр','Сосновка','Метелица','Ясный Дол','Студёное'],
  factory:['«Молот»','«Север»','«Наковальня»','«Кузня»','«Турбина»','«Шестерня»'],
  mine:['Глубокий','Медный','Чёрный','Старый','Железный','Дальний','Соляной','Угольный','Каменный'],
  spring:['Хрустальный','Тёплый','Серебряный','Живой','Лесной','Звонкий'],
  bridge:['Северный','Каменный','Горбатый','Дальний','Старый','Ледяной']};
function newGame({faction,difficulty,seed,template,campaign=1,carry,fog,phases:ph,pace}){
  setSize(C.map.w,C.map.h);
  const m=generateMap(seed,template);
  const others=Object.keys(C.factions).filter(f=>f!==faction);
  others.splice(seed%others.length,1);                       // двое противников из трёх оставшихся
  const styles=seed%2?['assault','holder']:['holder','assault'];
  const side=(f,style)=>({faction:f,style,money:C.start.money,res:{...C.res.start},queue:[],levels:{},research:{},sci:C.tech.science.start,tech:[],quests:[],sciSpent:0});
  const zero=()=>[0,0,0];
  G={seed,w:MW,h:MH,pace:pace||'long',stage:0,template:m.template,difficulty,campaign,time:0,day:1,uid:0,aiT:1,over:null,winner:null,why:'',dom:null,log:[],out:[false,false,false],
    sides:[side(faction,'assault'),side(others[0],styles[0]),side(others[1],styles[1])],
    stats:{kills:zero(),lost:zero(),made:zero(),built:zero(),taken:zero(),cap:[{},{},{}]},
    bases:m.bases.map((p,i)=>({id:-1-i,base:true,side:i,x:p.x+.5,y:p.y+.5,hp:C.baseHp,max:C.baseHp,cd:0})),
    outposts:m.spots.map((p,i)=>({deck:p.deck,kind:p.kind,capital:p.capital,a:p.a,x:p.x+.5,y:p.y+.5,name:p.capital?'Ясногорск':NAMES[p.kind][m.spots.slice(0,i).filter(q=>q.kind===p.kind&&!q.capital).length%NAMES[p.kind].length],owner:-1,cap:0,capSide:-1,lv:1,hp:0,cd:0})),
    nodes:[], blds:[], units:[], shells:[], trenches:[], mines:[], wires:[], pontoons:[], phases:ph||{...C.phases}, pact:null, offer:null, dipCool:0, dipT:5, fog:fog!==false,
    weather:{next:C.weather.first,left:0,x:0,y:0,vx:0,vy:0}, ai:SIDES.map(()=>({wave:0,last:0,why:{},job:{},op:null,cool:0,said:{}}))};
  if(carry){G.sides[0].levels=carry.levels;G.sides[0].research=carry.research;}
  if(m.duel){G.out[2]=true;G.bases[2].hp=0;G.bases[2].unused=true;}
  setMap(m);warState();techState();ensureDecks();
  for(const s of SIDES)if(!G.out[s]){const b=G.bases[s];for(let i=0;i<5;i++){const u=spawnUnit(s,i>2?'ski':'rifle',b.x+(i-2),b.y+1);u.ax=u.x;u.ay=u.y;}}
  updateVision();
  for(const s of [1,2])if(!G.out[s])note(s,'plan',`Характер: ${C.styles[G.sides[s].style].name.toLowerCase()}. Задача: ${C.styles[G.sides[s].style].plan}.`);
}
