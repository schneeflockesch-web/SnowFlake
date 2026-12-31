'use strict';
/* Инженерная война и диверсии: мины, проволока, понтоны, подрыв построек, десант, поезда. Без DOM. */
const SAB=BALANCE_CONFIG.sab;
const ground=u=>{const d=C.units[u.role];return d.type!=='air'&&d.cat!=='sea';};
const SABO={mine:'Ставим мину',wire:'Тянем проволоку',pontoon:'Наводим понтон',sab:'Закладываем заряд'};
/* ---------- понтон: кратчайшая прямая через воду от сапёра ---------- */
const wetCell=(x,y)=>{const t=MAP.tiles[idx(x,y)];return t===T.WATER||t===T.ICE;};
function pontoonPlan(u){
  let best=null;
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){
    let x=u.x|0,y=u.y|0,n=0;const cells=[];
    while(n++<4&&inMap(x+dx,y+dy)&&!wetCell(x+dx,y+dy)){x+=dx;y+=dy;}
    const from={x,y};x+=dx;y+=dy;
    while(inMap(x,y)&&wetCell(x,y)&&cells.length<=SAB.pontoon.max){cells.push([x,y]);x+=dx;y+=dy;}
    if(!cells.length||cells.length>SAB.pontoon.max||!inMap(x,y)||!passable(x,y))continue;
    const len=cells.length*Math.hypot(dx,dy);
    if(!best||len<best.len)best={cells,len,from,to:{x,y}};
  }
  return best;
}
/* подъезд от берега к ближайшей дороге */
function linkRoad(p){
  const r=MAP.road[idx(p.x,p.y)];if(r<0)return;
  const tx=r%MW,ty=(r/MW)|0,f=flowField(MAP.tiles,tx,ty,false,false,idx(p.x,p.y));
  const lay=(x,y)=>{if(!inMap(x,y))return;const t=MAP.tiles[idx(x,y)];if(TSPEED[t]&&!isRoad(idx(x,y))&&!MAP.occ?.[idx(x,y)])MAP.tiles[idx(x,y)]=T.ROAD;};
  let x=p.x,y=p.y;lay(x,y);
  for(let i=0;i<300&&(x!==tx||y!==ty);i++){
    let bx=x,by=y,bd=f[idx(x,y)];
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}
    if(bx===x&&by===y)break;x=bx;y=by;lay(x,y);lay(x+1,y);lay(x,y+1);
  }
}
const reroute=()=>{MAP.fields.clear();buildRoads();EV.terrain();EV.changed(true);};
function buildPontoon(plan){
  const cells=new Map();
  for(const [x,y] of plan.cells)for(const [ox,oy] of [[0,0],[1,0],[0,1]])if(inMap(x+ox,y+oy)&&wetCell(x+ox,y+oy)){const i=idx(x+ox,y+oy);cells.set(i,MAP.tiles[i]);}
  for(const i of cells.keys())MAP.tiles[i]=T.BRIDGE;
  const m=plan.cells[plan.cells.length>>1];
  G.pontoons.push({x:m[0]+.5,y:m[1]+.5,hp:SAB.pontoon.hp,cells:[...cells]});
  linkRoad(plan.from);linkRoad(plan.to);reroute();
}
function hitPontoons(sh){
  if((sh.st.splash||0)<1)return;
  for(let k=G.pontoons.length-1;k>=0;k--){
    const p=G.pontoons[k];if(!p.cells.some(([i])=>Math.hypot(i%MW+.5-sh.x,(i/MW|0)+.5-sh.y)<sh.st.splash))continue;
    if((p.hp-=sh.st.dmg)>0)continue;
    const set=new Set(p.cells.map(c=>c[0]));
    for(const [i,t] of p.cells)MAP.tiles[i]=t;
    for(const u of G.units)if(u.hp>0&&ground(u)&&set.has(idx(u.x|0,u.y|0))){u.hp=0;G.stats.lost[u.side]++;}
    G.pontoons.splice(k,1);EV.fx('boom',p.x,p.y,2);reroute();if(canSee(0,p.x,p.y))EV.toast('Понтонная переправа разбита');
  }
}
/* ---------- работы сапёра ---------- */
const sabTarget=u=>G.blds.filter(b=>hostile(u.side,b.side)&&!b.ruined&&canSee(u.side,b.x,b.y)&&Math.hypot(b.x-u.x,b.y-u.y)<SAB.sabRange)
  .sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
function canSabo(u,k){
  if(k!=='sab'&&phaseNo()<2)return 'доступно с фазы «Оборона и логистика»';
  if(k==='sab'&&!warOn())return 'диверсии — только во время войны';
  if(k==='mine'||k==='wire'){
    const list=k==='mine'?G.mines:G.wires;
    if(list.filter(m=>m.s===u.side).length>=SAB[k].max)return k==='mine'?'мин слишком много':'проволоки слишком много';
    if(list.some(m=>Math.hypot(m.x-u.x,m.y-u.y)<1.5))return 'здесь уже есть';
  }
  if(k==='pontoon'&&!pontoonPlan(u))return 'рядом нет воды, которую можно перекрыть';
  if(k==='sab'&&!sabTarget(u)&&!u.job)return 'рядом нет вражеской постройки';
  return '';
}
function saboStep(u,dt){
  const j=u.job;
  if(j.k==='sab'){
    const b=G.blds.find(b=>b.side+':'+b.tx+':'+b.ty===j.b&&!b.ruined);
    if(!b){u.job=null;return;}
    if(Math.hypot(u.x-b.x,u.y-b.y)>SAB.sabReach){if(u.tx===null)u.job=null;return;}
    u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;
  }
  if((j.t+=dt)<workTime(u,j.k))return;
  u.job=null;
  if(G.sides[u.side].money<engCost(j.k,u.side))return;
  if(j.k==='sab'){
    const b=G.blds.find(b=>b.side+':'+b.tx+':'+b.ty===j.b);
    damage(b,1e6,u.side);EV.fx('boom',b.x,b.y,3);
    if(u.side===0)EV.toast(`Диверсия удалась: ${bldName(b)}`);else if(b.side===0){EV.toast(`Диверсанты взорвали: ${bldName(b)}`);alertAt(b.x,b.y,'Диверсия');}
  }else{
    if(canSabo(u,j.k))return;
    if(j.k==='pontoon')buildPontoon(pontoonPlan(u));else (j.k==='mine'?G.mines:G.wires).push({x:u.x,y:u.y,s:u.side});
    EV.changed();
  }
  G.sides[u.side].money-=engCost(j.k,u.side);u.xp=(u.xp||0)+1;
}
/* ---------- мины и проволока ---------- */
const mineSeen=(s,m)=>m.s===s||allied(s,m.s)||G.units.some(u=>u.side===s&&(u.role==='engineer'||u.role==='dog')&&Math.hypot(u.x-m.x,u.y-m.y)<SAB.mine.detect*2);
function minesStep(){
  for(let k=G.mines.length-1;k>=0;k--){
    const m=G.mines[k];let victim=null,cleared=false;
    for(const u of G.units){
      if(u.hp<=0||!hostile(m.s,u.side)||!ground(u))continue;
      const d=Math.hypot(u.x-m.x,u.y-m.y);
      if(u.role==='engineer'&&d<SAB.mine.detect){cleared=true;break;}
      if(d<SAB.mine.trigger)victim=u;
    }
    if(cleared){G.mines.splice(k,1);continue;}
    if(!victim||!warOn())continue;
    G.mines.splice(k,1);EV.fx('boom',m.x,m.y,1.6);
    for(const u of G.units)if(u.hp>0&&hostile(m.s,u.side)&&ground(u)&&Math.hypot(u.x-m.x,u.y-m.y)<SAB.mine.splash)damage(u,C.units[u.role].type==='inf'?SAB.mine.inf:SAB.mine.veh,m.s);
    if(m.s===0)EV.toast('Мина сработала!');
  }
  /* техника сминает чужую проволоку */
  for(let k=G.wires.length-1;k>=0;k--){
    const w=G.wires[k];
    if(G.units.some(u=>u.hp>0&&hostile(w.s,u.side)&&ground(u)&&C.units[u.role].type!=='inf'&&Math.hypot(u.x-w.x,u.y-w.y)<1.2))G.wires.splice(k,1);
  }
}
function wireSlow(u){
  if(!G.wires.length||C.units[u.role].type!=='inf')return 1;
  return G.wires.some(w=>Math.abs(w.x-u.x)<SAB.wire.r&&Math.abs(w.y-u.y)<SAB.wire.r&&hostile(w.s,u.side))?SAB.wire.slow:1;
}
/* ---------- парашютный десант ---------- */
const dropCool=s=>Math.max(0,(G.sides[s].dropT||0)-G.time);
function canDrop(s,x,y){
  if(!warOn())return 'десант — только во время войны';
  if(!fields(s).length)return 'нужен аэродром';
  if(dropCool(s)>0)return `самолёты готовятся: ${Math.ceil(dropCool(s))} с`;
  if(G.sides[s].money<SAB.drop.cost)return 'не хватает припасов';
  if(x===undefined)return '';
  if(!inMap(x|0,y|0)||!passable(x,y)||wetCell(x|0,y|0)||MAP.tiles[idx(x|0,y|0)]===T.BRIDGE)return 'сюда прыгать нельзя';
  return canSee(s,x,y)?'':'сначала разведайте это место';
}
/* зенитки рядом с целью сбивают часть десанта */
const dropAA=(s,x,y)=>G.units.filter(u=>hostile(s,u.side)&&u.role==='aacar'&&Math.hypot(u.x-x,u.y-y)<SAB.drop.aa).length
  +G.blds.filter(b=>hostile(s,b.side)&&!b.ruined&&C.buildings[b.type].w==='aa'&&Math.hypot(b.x-x,b.y-y)<SAB.drop.aa).length;
function paradrop(s,x,y){
  if(canDrop(s,x,y))return 0;
  G.sides[s].money-=SAB.drop.cost;G.sides[s].dropT=G.time+SAB.drop.cool*(1-chainBest(s,'airfield','dropCool'));
  const roles=SAB.drop.units.concat(chainBest(s,'airfield','dropPlus')||[]),all=roles.length,aa=dropAA(s,x,y);
  for(let i=0;i<aa&&roles.length>1;i++)if(Math.random()<.6)roles.shift();
  const lost=all-roles.length;G.stats.lost[s]+=lost;
  roles.forEach((role,i)=>{const a=i*2.4,r=.7*Math.sqrt(i),px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
    const u=spawnUnit(s,role,passable(px,py)?px:x,passable(px,py)?py:y);u.chute=G.time+SAB.drop.chute+i*.3;});
  if(s===0)EV.toast(lost?`Десант высажен, зенитки сбили: ${lost}`:'Десант высажен');
  else if(canSee(0,x,y)){EV.toast('Вражеский десант!');alertAt(x,y,'Вражеский десант');}
  EV.changed();return roles.length;
}
/* ---------- поезда ---------- */
function nearRail(p){
  const r=SAB.train.near;
  for(let y=(p.y|0)-r;y<=(p.y|0)+r;y++)for(let x=(p.x|0)-r;x<=(p.x|0)+r;x++)if(inMap(x,y)&&MAP.tiles[idx(x,y)]===T.RAIL)return true;
  return false;
}
function makeTrain(u,from,to){
  if(!nearRail(from)||!nearRail(to))return;
  u.train=true;u.hp=u.max=u.max*SAB.train.hp;u.cargo$=Math.round(u.cargo$*SAB.train.cargo);
}
/* ---------- ИИ ---------- */
function aiSabotage(s){
  const side=G.sides[s];
  for(const u of G.units){
    if(u.side!==s||u.role!=='engineer'||u.job)continue;
    if(sabTarget(u)&&assignWork(u,'sab'))continue;
    if(u.tx!==null||u.tgRef||side.money<500||G.mines.filter(m=>m.s===s).length>=10)continue;
    if(G.outposts.some(o=>o.owner===s&&Math.hypot(o.x-u.x,o.y-u.y)<6)&&!assignWork(u,'mine'))assignWork(u,'wire');
  }
  if(side.money>SAB.drop.cost+900&&!canDrop(s)){
    const goals=G.outposts.filter(o=>o.kind!=='bridge'&&o.owner>=0&&hostile(s,o.owner)&&canSee(s,o.x,o.y)&&!dropAA(s,o.x,o.y));
    const g=goals[(G.uid+s)%Math.max(1,goals.length)];
    if(g){const p=snapRoad(g.x,g.y);paradrop(s,p.x,p.y);}
  }
}
function sabotageStep(){
  if(!MAP.sabT||G.time>=MAP.sabT){MAP.sabT=G.time+.2;minesStep();}
}
