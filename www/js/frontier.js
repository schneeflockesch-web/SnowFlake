'use strict';
/* Рубежи: плацдарм для техники, свои дороги, стены и специализации захваченных объектов. */
Object.assign(BALANCE_CONFIG,{
  front2:{
    park:{max:3,base:8,radius:7,heal:.02},
    road:{1:{name:'Колея',cost:3,wood:0},2:{name:'Дорога',cost:8,wood:1},3:{name:'Шоссе',cost:18,wood:2},fast:1.3},
    wall:[null,{name:'Частокол',hp:300,cost:6,wood:2},{name:'Бетонная стена',hp:900,cost:14,wood:2},{name:'Бастион',hp:1800,cost:25,wood:3,cover:.2}],
    ringHq:7,ringSite:5,breach:1.5,
    spec:{cost:[400,700],wood:[60,120],needLv:3,
      guns:{name:'Артбатарея',desc:['бьёт по наземным целям в 18 клетках','22 клетки, урон ×1,5'],every:6,range:[18,22],dmg:[55,80]},
      air:{name:'Аэроплощадка',desc:['авиаудар по цели в 30 клетках раз в 30 с','удар раз в 22 с'],every:[30,22],range:30,dmg:80},
      camp:{name:'Учебный лагерь',desc:['бесплатный отряд каждые 2,5 минуты','каждые 100 с, с пулемётчиком'],every:[150,100],squad:[['rifle','rifle'],['rifle','mg']],max:6},
      park:{name:'Танковый парк',desc:['+10 мест для техники, ремонт рядом','+18 мест'],slots:[10,18],radius:8},
      hq:{name:'Полевой штаб',desc:['свои в 14 клетках: урон +15%, скорость +10%','урон +25%, скорость +15%'],radius:14,dmg:[.15,.25],speed:[.1,.15]}}
  }
});
Object.assign(BALANCE_CONFIG.buildings,{bridgehead:{name:'Плацдарм',desc:'База техники: свои места, не из общего лимита войск. Рядом техника чинится и заправляется.',cost:260,build:18,hp:900,size:3,supply:2}});
Object.assign(BALANCE_CONFIG.chains,{bridgehead:[
  {name:'Плацдарм',hp:1,park:12,gives:'12 мест для техники, ремонт 2% в секунду'},
  {name:'Рембаза',hp:1.25,cost:1.4,wood:110,time:30,tech:'eco2',park:16,mendX:1.5,gives:'16 мест, ремонт в 1,5 раза быстрее'},
  {name:'Опорная база',hp:1.6,cost:2.4,wood:220,time:45,tech:'eco3',eng:true,park:20,mendX:2,gun:{dmg:14,rate:1.5,range:7,w:'mg'},gives:'20 мест, пулемётная охрана'},
  {name:'Укрепрайон техники',hp:2.1,cost:3.6,wood:340,time:60,tech:'eco4',eng:true,park:25,mendX:2.5,gun:{dmg:40,rate:.7,range:9,w:'gun'},gives:'25 мест, орудие против техники'},
  {name:'Главный плацдарм',hp:2.8,cost:5,wood:500,time:80,tech:'log4',eng:true,park:30,mendX:3,gun:{dmg:60,rate:.8,range:11,w:'gun'},gives:'30 мест, ремонт втрое быстрее, тяжёлое орудие'}
]});
const F2=BALANCE_CONFIG.front2;

/* ---------- плацдарм и отдельный лимит техники ---------- */
const heads=s=>G.blds.filter(b=>b.side===s&&b.type==='bridgehead'&&!b.ruined&&b.build<=0);
const specSites=(s,k)=>G.outposts.filter(o=>o.owner===s&&o.spec?.k===k);
const parkCap=s=>heads(s).reduce((a,b)=>a+(chainStep(b)?.park||0),0)+specSites(s,'park').reduce((a,o)=>a+F2.spec.park.slots[o.spec.lv-1],0);
const isVeh=role=>BALANCE_CONFIG.units[role].cat==='veh';
function armyCount(s){
  const all=[...units_of(s).filter(x=>x.role!=='truck'),...G.sides[s].queue];
  const veh=all.filter(x=>isVeh(x.role)).length, cap=parkCap(s);
  return {veh,cap,main:all.length-Math.min(veh,cap)};
}
/* помещается ли ещё одна боевая единица этого типа */
function hasRoom(s,role){
  const a=armyCount(s);
  if(isVeh(role)&&a.veh<a.cap)return true;
  return a.main<Math.min(economy(s).pop,C.limits.unitsPerSide+tv(s,'unitCap'));
}
function nearestHead(s,x,y){return heads(s).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0]||null;}
function callVehicles(s,b){
  const list=G.units.filter(u=>u.side===s&&isVeh(u.role)&&Math.hypot(u.x-b.x,u.y-b.y)>F2.park.radius);
  if(list.length)order(list,b.x,b.y+2.5);
  return list.length;
}

/* ---------- свои дороги ---------- */
const roadLevel=i=>G.roadLv?.[i]||(MAP.tiles[i]===T.TRACK?1:MAP.tiles[i]===T.ROAD?2:0);
function roadPath(s,ax,ay,bx,by){
  ax|=0;ay|=0;bx|=0;by|=0;
  if(!inMap(ax,ay)||!inMap(bx,by)||!passable(ax,ay)||!passable(bx,by))return null;
  const enemy=i=>{const o=sectorSide(MAP.sector[i]);return o>=0&&o!==s&&!allied(s,o);};
  if(enemy(idx(ax,ay))||enemy(idx(bx,by)))return null;
  const f=flowField(MAP.tiles,bx,by,false,false,idx(ax,ay),i=>MAP.occ[i]||enemy(i));
  if(f[idx(ax,ay)]>=1e9)return null;
  const path=[[ax,ay]];let x=ax,y=ay;
  for(let k=0;k<900&&(x!==bx||y!==by);k++){
    let nx=x,ny=y,best=f[idx(x,y)];
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<best){best=f[idx(x+dx,y+dy)];nx=x+dx;ny=y+dy;}
    if(nx===x&&ny===y)return null;
    if(nx!==x&&ny!==y){ // без диагоналей: техника не «срезает» угол
      if(passable(nx,y)&&!MAP.occ[idx(nx,y)])path.push([nx,y]);else if(passable(x,ny)&&!MAP.occ[idx(x,ny)])path.push([x,ny]);
    }
    x=nx;y=ny;path.push([x,y]);
  }
  return x===bx&&y===by?path:null;
}
const fixedTile=t=>t===T.BRIDGE||t===T.RAIL||t===T.ICEROAD||t===T.ICE;
function roadQuote(path,lv){
  let money=0,wood=0,n=0;
  for(const [x,y] of path){const i=idx(x,y);if(fixedTile(MAP.tiles[i])||roadLevel(i)>=lv)continue;n++;money+=F2.road[lv].cost;wood+=F2.road[lv].wood;}
  return {money,wood,n};
}
function buildRoadLine(s,ax,ay,bx,by,lv){
  const path=roadPath(s,ax,ay,bx,by);if(!path)return {why:'туда дорогу не проложить: вода, скалы или чужая территория'};
  const q=roadQuote(path,lv);
  if(!q.n)return {why:'здесь уже дорога этого уровня или лучше'};
  if(G.sides[s].money<q.money||resOf(s).wood<q.wood)return {why:`нужно ${q.money} припасов и ${q.wood} дерева`};
  pay(s,q.money);takeRes(s,{wood:q.wood});
  for(const [x,y] of path){const i=idx(x,y);if(fixedTile(MAP.tiles[i])||roadLevel(i)>=lv)continue;
    MAP.tiles[i]=lv===1?T.TRACK:T.ROAD;(G.roadLv??={})[i]=lv;}
  if(lv===1)(G.tracks??=[]).push(path.map(([x,y])=>[x+.5,y+.5]));
  MAP.fields.clear();buildRoads();EV.terrain();EV.changed();
  return q;
}
const roadBoost=(x,y)=>G.roadLv?.[idx(x|0,y|0)]===3?F2.road.fast:1;

/* ---------- стены ---------- */
function wallMap(){
  if(MAP.wallSrc!==G.walls||MAP.wallN!==G.walls.length){
    MAP.wallSrc=G.walls;MAP.wallN=G.walls.length;MAP.wallIdx=new Map(G.walls.map(w=>[idx(w.x,w.y),w]));
  }
  return MAP.wallIdx;
}
const wallAt=(x,y)=>G.walls?.length&&inMap(x|0,y|0)?wallMap().get(idx(x|0,y|0)):undefined;
const wallHp=lv=>F2.wall[lv].hp;
function wallFits(s,x,y){
  if(!inMap(x,y))return false;const t=MAP.tiles[idx(x,y)],o=sectorOwner(x,y);
  if(t===T.WATER||t===T.ROCK||t===T.ICE||t===T.BRIDGE||t===T.ICEROAD||t===T.RUIN||MAP.occ[idx(x,y)]||wallAt(x,y))return false;
  if(o>=0&&o!==s&&!allied(s,o))return false;
  return !G.units.some(u=>u.side!==s&&!allied(s,u.side)&&Math.hypot(u.x-x-.5,u.y-y-.5)<1.5);
}
function buildWalls(s,cells,lv=1,oi){
  G.walls??=[];const d=F2.wall[lv];let n=0;
  for(const [x,y] of cells){
    if(!wallFits(s,x,y))continue;
    if(G.sides[s].money<d.cost||resOf(s).wood<d.wood)break;
    pay(s,d.cost);takeRes(s,{wood:d.wood});
    G.walls.push({x,y,side:s,lv,hp:d.hp,oi});n++;
  }
  if(n)EV.changed();
  return n;
}
function ringCells(cx,cy,r){
  const a=[];cx|=0;cy|=0;
  for(let i=-r;i<=r;i++)a.push([cx+i,cy-r],[cx+i,cy+r]);
  for(let i=-r+1;i<r;i++)a.push([cx-r,cy+i],[cx+r,cy+i]);
  return a;
}
function lineCells(ax,ay,bx,by){
  let x=ax|0,y=ay|0;bx|=0;by|=0;const a=[[x,y]];
  while((x!==bx||y!==by)&&a.length<120){
    if(Math.abs(bx-x)>=Math.abs(by-y))x+=Math.sign(bx-x);else y+=Math.sign(by-y);
    a.push([x,y]);
  }
  return a;
}
function upgradeWalls(s){
  let n=0;
  for(const w of G.walls||[]){
    if(w.side!==s||w.lv>=3)continue;const d=F2.wall[w.lv+1];
    if(G.sides[s].money<d.cost||resOf(s).wood<d.wood)break;
    pay(s,d.cost);takeRes(s,{wood:d.wood});w.lv++;w.hp=d.hp;n++;
  }
  if(n)EV.changed();
  return n;
}
/* чужая наземная единица не проходит сквозь стену и начинает её ломать */
function wallStops(u,nx,ny){
  const w=wallAt(nx,ny);
  if(!w||w.side===u.side||allied(u.side,w.side)||u.role==='partisan')return false;
  if((u.x|0)===w.x&&(u.y|0)===w.y)return false;
  u.wallAt=[w.x,w.y];u.wallT=G.time;return true;
}
function wallDamage(w,amount){
  w.hp-=amount;w.hit=G.time;
  if(w.hp<=0){EV.fx('boom',w.x+.5,w.y+.5,.9);G.walls=G.walls.filter(x=>x!==w);if(!w.side)EV.toast('Враг пробил стену!');}
}
const wallCover=o=>G.walls?.length&&G.walls.some(w=>w.side===o.side&&F2.wall[w.lv].cover&&Math.abs(w.x+.5-o.x)<1.6&&Math.abs(w.y+.5-o.y)<1.6)?F2.wall[3].cover:0;
function wallSplash(sh){
  if(!G.walls?.length)return;const r=Math.max(.8,sh.st.splash);
  for(const w of [...G.walls])if(!allied(sh.side,w.side)&&w.side!==sh.side&&Math.hypot(w.x+.5-sh.x,w.y+.5-sh.y)<=r)wallDamage(w,sh.st.dmg);
}

/* ---------- специализации захваченных объектов ---------- */
const canSpec=o=>o.owner>=0&&o.kind!=='bridge'&&o.kind!=='spring'&&(o.lv||1)>=F2.spec.needLv;
function setSpec(o,s,k){
  const sp=o.spec,lv=sp?.k===k?sp.lv+1:1;
  if(o.owner!==s||!canSpec(o)||!F2.spec[k]?.desc||lv>2||sp&&sp.k!==k)return false;
  const c=F2.spec.cost[lv-1],wood=F2.spec.wood[lv-1];
  if(G.sides[s].money<c||resOf(s).wood<wood)return false;
  pay(s,c);takeRes(s,{wood});o.spec={k,lv,t:0};
  note(s,'build',`${siteTitle(o)}: ${F2.spec[k].name}, уровень ${lv}.`);EV.changed();return true;
}
function siteCaptured(o,s){
  delete o.spec;
  const i=G.outposts.indexOf(o);
  for(const w of G.walls||[])if(w.oi===i)w.side=s;
}
const strikeTarget=(o,range)=>{
  let best=null,bd=range;
  for(const u of G.units){
    if(u.hp<=0||!hostile(o.owner,u.side)||C.units[u.role].type==='air'||C.units[u.role].stealth||!canSee(o.owner,u.x,u.y))continue;
    const d=Math.hypot(u.x-o.x,u.y-o.y);if(d<bd){bd=d;best=u;}
  }
  if(!best)for(const b of G.blds){if(b.ruined||!hostile(o.owner,b.side)||!canSee(o.owner,b.x,b.y))continue;const d=Math.hypot(b.x-o.x,b.y-o.y);if(d<bd){bd=d;best=b;}}
  return best;
};
const shellAt=(side,from,x,y,dmg,splash)=>{EV.shell(from.x,from.y,x,y);G.shells.push({x,y,t:.6,side,by:0,st:{dmg,splash,w:'art'}});};
function specAct(o,sp,dt){
  const d=F2.spec[sp.k],l=sp.lv-1;
  sp.t+=dt;
  if(sp.k==='guns'){
    if(sp.t<d.every||!warOn())return;const t=strikeTarget(o,d.range[l]);if(!t)return;
    sp.t=0;shellAt(o.owner,o,t.x,t.y,d.dmg[l],1.6);
  } else if(sp.k==='air'){
    if(sp.t<d.every[l]||!warOn())return;const t=strikeTarget(o,d.range);if(!t)return;
    sp.t=0;for(let k=-1;k<=1;k++)shellAt(o.owner,o,t.x+k*1.1,t.y+k*.6,d.dmg,1.8);
  } else if(sp.k==='camp'){
    if(sp.t<d.every[l])return;sp.t=0;
    const i=G.outposts.indexOf(o);
    for(const role of d.squad[l]){
      if(G.units.filter(u=>u.camp===i&&u.side===o.owner).length>=d.max||!hasRoom(o.owner,role))break;
      spawnUnit(o.owner,role,o.x,o.y+1).camp=i;
    }
    EV.changed();
  }
}
const vehHeal=(x,y,r,s,rate,dt)=>{for(const u of G.units)if(u.side===s&&isVeh(u.role)&&u.hp>0&&Math.hypot(u.x-x,u.y-y)<r){u.hp=Math.min(u.max,u.hp+u.max*rate*dt);if(u.fuel!==undefined&&C.units[u.role].type!=='air')u.fuel=C.air.fuel;}};
function frontierStep(dt){
  G.walls??=[];
  /* ломают стену */
  for(const u of G.units){
    if(!u.wallAt)continue;
    const w=G.time-u.wallT<.3&&warOn()?wallAt(u.wallAt[0],u.wallAt[1]):null;
    if(!w){if(G.time-u.wallT>=.3)delete u.wallAt;continue;}
    const st=unitStats(u.side,u.role);wallDamage(w,st.dmg*st.rate*F2.breach*(st.w==='art'||st.w==='flame'?2:1)*dt);
  }
  G.spT=(G.spT||0)+dt;if(G.spT<.5)return;const step2=G.spT;G.spT=0;
  for(const b of G.blds.filter(b=>b.type==='bridgehead'&&!b.ruined&&b.build<=0)){
    const s=chainStep(b);vehHeal(b.x,b.y,F2.park.radius,b.side,F2.park.heal*(s?.mendX||1),step2);
  }
  G.outposts.forEach((o,i)=>{
    if(o.owner<0||!o.spec||G.out[o.owner])return;
    specAct(o,o.spec,step2);
    if(o.spec.k==='park')vehHeal(o.x,o.y,F2.spec.park.radius,o.owner,F2.park.heal,step2);
    if(o.spec.k==='hq'){const d=F2.spec.hq,l=o.spec.lv-1;
      for(const u of G.units)if(u.side===o.owner&&Math.hypot(u.x-o.x,u.y-o.y)<d.radius){u.staffT=G.time+1;u.staffD=d.dmg[l];u.staffV=d.speed[l];}}
  });
  /* ИИ развивает свои объекты так же, как игрок */
  if((G.spAi=(G.spAi||0)+step2)<25)return;G.spAi=0;
  for(const s of [1,2]){
    if(G.out[s]||G.sides[s].money<1000)continue;
    const list=G.outposts.filter(o=>o.owner===s&&canSpec(o)&&(!o.spec||o.spec.lv<2));
    if(!list.length)continue;
    const o=list[0],keys=['guns','camp','air','hq','park'];
    setSpec(o,s,o.spec?.k||keys[G.outposts.indexOf(o)%keys.length]);
  }
}
