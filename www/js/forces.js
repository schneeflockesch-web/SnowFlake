'use strict';
/* Фазы партии, флот, авиация, снабжение фронта, захват построек, улучшения. Без DOM. */

/* ---------- фазы ---------- */
const phases=()=>G.phases||C.phases;
const warStart=()=>phases().recon+phases().prepare;
const phaseNo=()=>G.time<phases().recon?1:G.time<warStart()?2:3;
const warOn=()=>phaseNo()===3;
const phaseLeft=()=>phaseNo()===1?phases().recon-G.time:phaseNo()===2?warStart()-G.time:0;
const PHASES=[
  ['Разведка и захват','Можно: двигаться, занимать нейтральные объекты, строить казармы, заводы, склады и дома. Бой запрещён.'],
  ['Оборона и логистика','Можно: башни, порты, аэродромы, окопы, конвои. Бой всё ещё запрещён.'],
  ['Война и стратегия','Боевые действия, перехват конвоев, взрыв мостов и дипломатия.']];
function skipPhase(){
  const p=phaseNo();if(p===3)return;
  const f=phases();G.phases=p===1?{recon:G.time,prepare:f.prepare}:{recon:f.recon,prepare:G.time-f.recon};
}
function phaseTick(){
  const p=phaseNo();if(p===G.phaseSeen)return;
  G.phaseSeen=p;
  if(p>1)for(const s of SIDES)gainSci(s,TECH.science.phase);
  note(0,'plan',`Началась фаза «${PHASES[p-1][0]}».`);EV.toast(`Фаза ${p}: ${PHASES[p-1][0]}`);EV.changed(true);
}

/* ---------- улучшения построек и объектов ---------- */
const upV=(l,max)=>max*l*C.upK/(1+l*C.upK);
const bup=(b,k)=>b.up?.[k]||0;
const bv=(b,k)=>{const d=C.up[C.buildings[b.type].tower?'tower':'bld'][k];return d?upV(bup(b,k),d.max):0;};
const bupKeys=b=>Object.entries(C.up[C.buildings[b.type].tower?'tower':'bld']).filter(([,d])=>!d.only||d.only.includes(b.type));
const bupCost=(b,k)=>Math.round(C.buildings[b.type].cost*.45*mod(b.side,'cost')*Math.pow(C.upgrade.costGrowth,bup(b,k)));
function upgradeBldBranch(b,k){
  if(b.ruined||b.build>0||!pay(b.side,bupCost(b,k)))return false;
  b.spent+=Math.round(bupCost(b,k)*.5);const before=bldStats(b).hp;
  (b.up??={})[k]=bup(b,k)+1;b.hp+=Math.max(0,bldStats(b).hp-before);EV.changed();return true;
}
const sv=(o,k)=>upV(o.up?.[k]||0,C.up.site[k].max);
const siteKeys=o=>Object.entries(C.up.site).filter(([k])=>k!=='walls'||o.kind==='bridge'||C.sites[o.kind].gun).filter(([k])=>k!=='garrison'&&k!=='reach'||C.sites[o.kind].gun);
const siteUpCost=(o,k)=>Math.round(C.outpost.upgradeCost*Math.pow(C.upgrade.costGrowth,o.up?.[k]||0));
function upgradeSite(o,s,k){
  if(o.owner!==s||!pay(s,siteUpCost(o,k)))return false;
  (o.up??={})[k]=(o.up[k]||0)+1;EV.changed();return true;
}

/* ---------- захват, снос и перепрофилирование чужих построек ---------- */
const enemyNear=(s,x,y,r)=>warOn()&&G.units.some(u=>hostile(s,u.side)&&u.role!=='truck'&&Math.hypot(u.x-x,u.y-y)<r);
/* пустая строка — эту чужую постройку можно взять или снести */
function canClaim(s,b){
  if(b.side===s)return 'это ваша постройка';
  if(!b.ruined&&!(G.out[b.side]))return 'сначала разрушьте её или захватите объект, на чьей земле она стоит';
  if(!G.units.some(u=>u.side===s&&C.units[u.role].type!=='air'&&u.role!=='truck'&&Math.hypot(u.x-b.x,u.y-b.y)<9))return 'подведите свои войска ближе';
  if(enemyNear(s,b.x,b.y,7))return 'рядом противник';
  return '';
}
const claimCost=b=>Math.round(C.buildings[b.type].cost*.3);
function claimBld(s,b){
  if(canClaim(s,b)||!pay(s,claimCost(b)))return false;
  b.side=s;b.ruined=false;b.build=C.buildings[b.type].build;b.rally=null;b.hp=bldStats(b).hp;
  note(s,'build',`Захвачено и восстанавливается: ${bldName(b)}.`);EV.changed(true);return true;
}
function razeBld(s,b){
  if(b.side!==s&&canClaim(s,b))return false;
  G.sides[s].money+=Math.floor(C.buildings[b.type].cost*.15);
  G.blds.splice(G.blds.indexOf(b),1);rebuildOcc();EV.changed(true);return true;
}
const reprofileCost=(b,type)=>Math.max(0,bldCost(b.side,type)-Math.floor(b.spent*.5));
function reprofile(b,type){
  if(!C.buildings[b.type].tower||!C.buildings[type].tower||type===b.type||locked(b.side,'bld:'+type)||b.ruined||b.build>0||!pay(b.side,reprofileCost(b,type)))return false;
  b.spent=bldCost(b.side,type);b.type=type;b.build=C.buildings[type].build*.6;b.cd=0;b.hp=bldStats(b).hp;EV.changed(true);return true;
}
/* захватили объект — постройки прежнего противника на его земле переходят к вам */
function takeBuildings(o,s){
  const site=G.bases.length+G.outposts.indexOf(o);let n=0;
  for(const b of G.blds)if(b.side!==s&&!allied(s,b.side)&&MAP.sector[idx(b.tx,b.ty)]===site){b.side=s;b.rally=null;b.cd=0;n++;}
  if(n){note(s,'cap',`Вместе с объектом «${o.name}» взяты постройки: ${n}.`);if(!s)EV.toast(`Ваши и постройки вокруг: ${n}. Их можно оставить, снести или переделать`);}
}

/* ---------- водные пути ---------- */
const isSea=i=>MAP.tiles[i]===T.WATER||MAP.tiles[i]===T.BRIDGE;
const naval=role=>C.units[role].cat==='sea';
function buildSea(){
  const near=new Int32Array(N).fill(-1),q=[];
  for(let i=0;i<N;i++)if(MAP.tiles[i]===T.WATER){near[i]=i;q.push(i);}
  for(let h=0;h<q.length;h++){const i=q[h],x=i%MW,y=(i/MW)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){if(!inMap(x+dx,y+dy))continue;const j=idx(x+dx,y+dy);if(near[j]<0){near[j]=near[i];q.push(j);}}}
  MAP.sea=near;
}
function snapSea(x,y){const i=MAP.sea[idx(Math.max(0,Math.min(MW-1,x|0)),Math.max(0,Math.min(MH-1,y|0)))];return i<0?{x,y}:{x:i%MW+.5,y:((i/MW)|0)+.5};}

/* ---------- десант ---------- */
const weight=u=>C.units[u.role].type==='inf'?1:3;
const load=l=>(l.cargo||[]).reduce((a,u)=>a+weight(u),0);
const navyRoom=s=>C.navy.capacity+tv(s,'navyCap')+chainBest(s,'port','navy');
const canBoard=u=>!naval(u.role)&&C.units[u.role].type!=='air'&&u.role!=='truck';
function boardUnits(units,l){
  let room=navyRoom(l.side)-load(l),n=0;
  for(const u of units){
    if(!canBoard(u)||weight(u)>room||Math.hypot(u.x-l.x,u.y-l.y)>30)continue;
    order([u],l.x,l.y);u.board=l.id;u.tx=u.ty=null;room-=weight(u);n++;
  }
  return n;
}
function boardStep(u,st,dt,sm){
  const l=G.units.find(o=>o.id===u.board&&o.hp>0);
  if(!l){delete u.board;u.off=false;return;}
  if(Math.hypot(l.x-u.x,l.y-u.y)<C.navy.reach){
    delete u.board;u.off=false;u.tgRef=u.chase=null;u.tx=u.ty=null;(l.cargo??=[]).push(u);G.units.splice(G.units.indexOf(u),1);EV.changed();return;
  }
  u.off=Math.hypot(l.x-u.x,l.y-u.y)<12;
  const px=u.x,py=u.y;
  moveToward(u,st,l.x,l.y,dt,sm,u.off?undefined:l.x,u.off?undefined:l.y);
  if(u.off&&Math.abs(u.x-px)+Math.abs(u.y-py)<.001&&(u.stuck=(u.stuck||0)+dt)>4){delete u.board;u.off=false;u.stuck=0;if(!u.side)EV.toast('Катер стоит далеко от берега');}
}
function unload(l){
  if(!l.cargo?.length)return 0;
  const spots=[];
  for(let r=1;r<=5&&spots.length<l.cargo.length;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
    if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
    const x=(l.x|0)+dx,y=(l.y|0)+dy;if(inMap(x,y)&&passable(x,y)&&MAP.tiles[idx(x,y)]!==T.BRIDGE&&MAP.tiles[idx(x,y)]!==T.ICE)spots.push({x:x+.5,y:y+.5});
  }
  let n=0;
  while(l.cargo.length&&n<spots.length){
    const u=l.cargo.pop(),p=spots[n++];
    Object.assign(u,{x:p.x,y:p.y,px:p.x,py:p.y,ax:p.x,ay:p.y,tx:null,ty:null,off:false});G.units.push(u);
  }
  if(n){l.unloadAt=false;EV.changed(true);}
  return n;
}

/* ---------- авиация: топливо и аэродромы ---------- */
const fields=s=>G.blds.filter(b=>b.side===s&&b.type==='airfield'&&!b.ruined&&b.build<=0);
/* true — самолёт занят возвращением и не слушает приказы */
function airStep(u,st,dt){
  const tank=C.air.fuel*tm(u.side,'airFuel')*(1+chainBest(u.side,'airfield','fuel')),pump=tank/C.air.refuel*tm(u.side,'airRefuel')*(1+chainBest(u.side,'airfield','pump'));
  u.fuel??=tank;
  const home=fields(u.side).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
  const over=home&&Math.hypot(home.x-u.x,home.y-u.y)<2.5;
  if(!u.rtb){
    u.fuel=over&&u.tx===null?Math.min(tank,u.fuel+pump*dt):u.fuel-dt;
    if(over&&u.hp<u.max)u.hp=Math.min(u.max,u.hp+u.max*(tv(u.side,'airRepair')+(chainStep(home)?.airHeal||0))*dt);
    if(u.fuel>0)return false;
    u.rtb=true;u.back=u.tx!==null?{x:u.tx,y:u.ty}:null;
  }
  if(!home){u.hp-=u.max*.02*dt;u.rtb=false;u.fuel=0;return false;}
  if(!over){moveToward(u,st,home.x,home.y,dt,1);return true;}
  u.fuel+=pump*dt;u.hp=Math.min(u.max,u.hp+u.max*(tv(u.side,'airRepair')+(chainStep(home)?.airHeal||0))*dt);
  if(u.fuel>=tank){u.fuel=tank;u.rtb=false;if(u.back){u.tx=u.gx=u.back.x;u.ty=u.gy=u.back.y;}else{u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;}}
  return true;
}

/* ---------- снабжение фронта ---------- */
const whRadius=b=>C.front.warehouse*(1+bv(b,'radius'))*tm(b.side,'whRange')*tm(b.side,'frontRange')*(chainStep(b)?.reach||1);
function isSupplied(u){
  const h=G.bases[u.side];
  const wide=tm(u.side,'frontRange');
  if(Math.hypot(u.x-h.x,u.y-h.y)<C.front.base*wide)return true;
  if(G.blds.some(b=>b.side===u.side&&b.type==='warehouse'&&!b.ruined&&b.build<=0&&!isCut(b.side,b.x,b.y)&&Math.hypot(b.x-u.x,b.y-u.y)<whRadius(b)))return true;
  if(G.blds.some(b=>b.side===u.side&&b.type==='port'&&!b.ruined&&b.build<=0&&Math.hypot(b.x-u.x,b.y-u.y)<(chainStep(b)?.waterR||0)))return true;
  if((G.posts||[]).some(p=>p.side===u.side&&p.hp>0&&Math.hypot(p.x-u.x,p.y-u.y)<(C.posts[p.lv-1].supply||0)))return true;
  return G.outposts.some(o=>o.owner===u.side&&!o.cut&&o.stock>0&&Math.hypot(o.x-u.x,o.y-u.y)<C.front.point*wide);
}
function supplyTick(dt){
  for(const o of G.outposts)if(o.stock>0)o.stock=Math.max(0,o.stock-dt);
  if(G.time<(MAP.supT||0))return;
  MAP.supT=G.time+1;
  for(const u of G.units)u.dry=warOn()&&u.role!=='truck'&&!naval(u.role)&&C.units[u.role].type!=='air'&&(u.pocket>0||!isSupplied(u))&&!(u.pocket>0&&chainBest(u.side,'warehouse','reserve'))&&!(u.fueled>G.time)&&!(u.airlift>G.time);
}
/* назначить охрану грузовику: эти юниты держатся рядом с ним */
function guardTruck(truck,units){
  let n=0;
  for(const u of units)if(canBoard(u)&&u.role!=='engineer'){order([u],truck.x,truck.y);u.guard=truck.id;n++;}
  return n;
}
function guardStep(u){
  const t=G.units.find(o=>o.id===u.guard&&o.hp>0);
  if(!t){delete u.guard;u.ax=u.x;u.ay=u.y;return;}
  if(u.tgRef||Math.hypot(t.x-u.x,t.y-u.y)<3.5||G.time<(u.gt||0))return;
  u.gt=G.time+1.5;const id=u.guard;order([u],t.x,t.y);u.guard=id;
}

/* ---------- ИИ: флот и разборка руин ---------- */
function aiForces(s){
  const port=G.blds.some(b=>b.side===s&&b.type==='port'&&!b.ruined&&b.build<=0);
  const boats=G.units.filter(u=>u.side===s&&(u.role==='gunboat'||u.role==='destroyer')),queued=G.sides[s].queue.filter(q=>q.role==='gunboat'||q.role==='destroyer').length;
  const ship=!canProduce(s,'destroyer')&&boats.length%3===2?'destroyer':'gunboat';
  if(port&&boats.length+queued<3&&G.sides[s].money>600&&!canProduce(s,ship))produce(s,ship);
  const idle=boats.filter(u=>u.tx===null&&!u.tgRef);
  if(idle.length&&G.time>(G.ai[s].navyT||0)){
    G.ai[s].navyT=G.time+60;
    const goals=[...G.outposts.filter(o=>o.kind==='bridge'),...(warOn()?G.blds.filter(b=>hostile(s,b.side)&&b.type==='port'):[])];
    const g=goals[(G.ai[s].wave+s)%Math.max(1,goals.length)];
    if(g){const p=snapSea(g.x,g.y);if(Math.hypot(p.x-g.x,p.y-g.y)<12)order(idle,p.x,p.y);}
  }
  aiSabotage(s);
  const ruin=G.blds.find(b=>b.side!==s&&b.ruined&&!canClaim(s,b));
  if(ruin&&G.sides[s].money>claimCost(ruin)+200)claimBld(s,ruin);
}
