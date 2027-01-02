'use strict';
/* Механики войны без DOM: разведка и туман, конвои, сапёры и окопы, ветераны, дипломатия, тревоги. */
const WAR=BALANCE_CONFIG.war;
const isNight=()=>{const p=(G.time%C.sim.dayLength)/C.sim.dayLength;return p>=.6&&p<.93;};
const allied=(a,b)=>(a===0&&!!G.friend?.[b])||(b===0&&!!G.friend?.[a])||!!G.pact&&((G.pact.a===a&&G.pact.b===b)||(G.pact.a===b&&G.pact.b===a));
const hostile=(a,b)=>a!==b&&a>=0&&b>=0&&warOn()&&!allied(a,b);

/* ---------- разведка: сетка видимости для каждой стороны ---------- */
/* дальность обзора юнита; k — ночной множитель этой стороны */
const sightOf=(u,k)=>{const s=u.side,d=C.units[u.role];
  return eventMul('sight')*(d.sight+2)*(1+tv(s,'sight')+tv(s,d.cat+'Sight')+(u.role==='recon'?tv(s,'reconSight'):0)+(d.type==='air'?chainBest(s,'airfield','airSight'):0))*(d.type==='air'?Math.max(.85,k):k)*(inBlizzard(u.x,u.y)?.7:1);};
const VC=4;let VW=0,VH=0;
const sizeVision=()=>{VW=Math.ceil(MW/VC);VH=Math.ceil(MH/VC);};onSize.push(sizeVision);sizeVision();
function updateVision(){
  MAP.vis??=SIDES.map(()=>new Uint8Array(VW*VH));
  const night=isNight();
  for(const v of MAP.vis)v.fill(0);
  const see=(s,x,y,r)=>{
    const v=MAP.vis[s],rr=r*r;
    for(let cy=Math.max(0,((y-r)/VC)|0);cy<=Math.min(VH-1,((y+r)/VC)|0);cy++)
      for(let cx=Math.max(0,((x-r)/VC)|0);cx<=Math.min(VW-1,((x+r)/VC)|0);cx++){
        const dx=cx*VC+VC/2-x,dy=cy*VC+VC/2-y;if(dx*dx+dy*dy<=rr)v[cy*VW+cx]=1;}
  };
  const K=SIDES.map(s=>night?Math.min(1,WAR.nightSight+tv(s,'nightSight')):1),wide=SIDES.map(s=>tm(s,'sight'));
  for(const p of G.posts||[])if(p.hp>0)see(p.side,p.x,p.y,10*K[p.side]);
  for(const u of G.units)see(u.side,u.x,u.y,sightOf(u,K[u.side]));
  for(const b of G.blds)if(!b.ruined)see(b.side,b.x,b.y,10*K[b.side]*wide[b.side]);
  for(const o of G.outposts)if(o.owner>=0)see(o.owner,o.x,o.y,(o.kind==='bridge'?12:11)*K[o.owner]*wide[o.owner]);
  for(const b of G.bases)if(!G.out[b.side])see(b.side,b.x,b.y,17*K[b.side]*wide[b.side]*tm(b.side,'baseSight'));
  for(const s of SIDES)if(!G.out[s]&&tv(s,'reveal'))for(const b of G.bases)if(b.side!==s&&!G.out[b.side])see(s,b.x,b.y,20);
  radarSweep(see);
  if(G.pact){const a=MAP.vis[G.pact.a],b=MAP.vis[G.pact.b];for(let i=0;i<a.length;i++)a[i]=b[i]=a[i]|b[i];}
  for(const s of [1,2])if(G.friend?.[s]){const a=MAP.vis[0],b=MAP.vis[s];for(let i=0;i<a.length;i++)a[i]=b[i]=a[i]|b[i];}
  MAP.visT=G.time+.5;
}
/* радар подсвечивает замеченные цели: только тех родов войск, что умеет его ступень */
const radars=s=>G.blds.filter(b=>b.side===s&&b.type==='radar'&&!b.ruined&&b.build<=0);
function radarSweep(see){
  for(const b of G.blds){
    if(b.type!=='radar'||b.ruined||b.build>0)continue;
    const st=chainStep(b);
    for(const u of G.units){
      if(u.hp<=0||u.side===b.side||!st.det.includes(C.units[u.role].cat==='sea'?'sea':C.units[u.role].type==='air'?'air':C.units[u.role].cat)||Math.hypot(u.x-b.x,u.y-b.y)>st.rr)continue;
      see(b.side,u.x,u.y,3);
      if(b.side===0&&C.units[u.role].type==='air'&&hostile(0,u.side))alertAt(u.x,u.y,'Радар: вражеская авиация');
    }
  }
}
/* прибавка зениткам от радара наведения рядом */
const radarAA=(s,x,y)=>radars(s).reduce((m,b)=>{const st=chainStep(b);return st.aaB&&Math.hypot(b.x-x,b.y-y)<st.rr?Math.max(m,st.aaB):m;},0);
const canSee=(s,x,y)=>!G.fog||!MAP.vis||!!MAP.vis[s][Math.min(VH-1,(y/VC)|0)*VW+Math.min(VW-1,(x/VC)|0)];

/* ---------- тревоги игроку: не чаще раза на участок ---------- */
function alertAt(x,y,text){
  if(G.out[0])return;
  MAP.alerts=(MAP.alerts||[]).filter(a=>G.time-a.t<30&&a.t<=G.time);
  if(MAP.alerts.some(a=>Math.hypot(a.x-x,a.y-y)<24))return;
  MAP.alerts.push({x,y,t:G.time});EV.alert(x,y,text);
}
function underAttack(o){
  if(sideOf(o)!==0)return;
  const what=o.base?'Атакуют ваш штаб!':o.role?(o.role==='truck'?'Напали на конвой снабжения':'Ваши войска под огнём'):o.type?'Атакуют постройку: '+bldName(o):'Атакуют: '+siteTitle(o);
  alertAt(o.x,o.y,what);
}

/* ---------- ветераны ---------- */
const rankOf=u=>{const x=u.xp||0;return x>=10?3:x>=5?2:x>=2?1:0;};
const RANKS=['новобранец','опытный','ветеран','элита'];
const trenchMul=t=>BALANCE_CONFIG.trench.mul[(t.lv||1)-1];
const inTrench=o=>G.trenches.find(t=>Math.abs(t.x-o.x)<1.8&&Math.abs(t.y-o.y)<1.8);

/* ---------- конвои: рудники и заводы снабжения отправляют грузовики ---------- */
const sources=()=>[...G.outposts.filter(o=>o.owner>=0&&!o.cut&&WAR.cargo[o.kind]).map(o=>({ref:o,s:o.owner,cargo:WAR.cargo[o.kind]*growth(o.lv-1)*(siteStep(o).cargoX||1)})),
  ...G.blds.filter(b=>b.type==='plant'&&!b.ruined&&b.build<=0).map(b=>({ref:b,s:b.side,cargo:WAR.cargo.plant*growth(b.lv-1)*(1+bv(b,'eff'))*(chainStep(b)?.cargoX||1)})),
  ...G.blds.filter(b=>b.type==='station'&&!b.ruined&&b.build<=0&&railPath(b,G.bases[b.side])).map(b=>({ref:b,s:b.side,cargo:C.rail.cargo*growth(b.lv-1)}))];
/* куда везти припасы на фронт: выбранный игроком объект или самый голодный передовой */
function frontPoint(s){
  const p=G.sides[s].priority;
  if(p>=0&&G.outposts[p]?.owner===s)return p;
  const h=G.bases[s];let best=-1,bs=-1e9;
  G.outposts.forEach((o,i)=>{if(o.owner!==s)return;const d=Math.hypot(o.x-h.x,o.y-h.y);if(d<C.front.base)return;const sc=d-(o.stock||0);if(sc>bs){bs=sc;best=i;}});
  return best;
}
const destOf=u=>u.dest>=0?G.outposts[u.dest]:G.bases[u.side];
function convoys(dt){
  for(const src of sources()){
    const o=src.ref;
    if((o.ship=(o.ship??WAR.convoyEvery*.6)-dt)>0)continue;
    const s=src.s;
    o.ship=WAR.convoyEvery*(1-(o.type==='station'?chainBest(s,'station','railFreq'):0))*(1-Math.min(.5,tv(s,'truckFreq')))*(1-chainBest(s,'warehouse','freq'));
    if(G.units.filter(u=>u.side===s&&u.role==='truck'&&!u.goods).length>=WAR.maxTrucks+tv(s,'truckMax')+chainBest(s,'warehouse','trucks'))continue;
    const p=snapRoad(o.x,o.y),u=spawnUnit(s,'truck',p.x,p.y);
    u.x=u.px=u.ax=p.x;u.y=u.py=u.ay=p.y;
    u.cargo$=Math.round(src.cargo*(s?diff().income:1)*tm(s,'truckCargo'));u.born=G.time;
    const cv=convoyConf(s);
    o.n=(o.n||0)+1;u.dest=cv.mode==='hq'?-1:cv.mode==='front'?frontPoint(s):o.n%2?-1:frontPoint(s);
    if(cv.route>=0&&cv.routes[cv.route])u.via={...cv.routes[cv.route]};
    const to=destOf(u),go=u.via||to;order([u],go.x,go.y);makeTrain(u,o,to);
    if(cv.guard)escortTruck(u);
  }
  for(let i=G.units.length-1;i>=0;i--){
    const u=G.units[i];if(u.role!=='truck'||u.hp<=0)continue;
    if(u.dest>=0&&G.outposts[u.dest].owner!==u.side){u.dest=-1;u.tx=null;}
    const to=destOf(u);
    if(u.via&&Math.hypot(u.x-u.via.x,u.y-u.via.y)<4){delete u.via;order([u],to.x,to.y);}
    if(u.decoy){if(Math.hypot(u.x-u.to.x,u.y-u.to.y)<5||G.time-u.born>90){G.units.splice(i,1);EV.changed();}else if(u.tx===null)order([u],u.to.x,u.to.y);continue;}
    if(Math.hypot(u.x-to.x,u.y-to.y)<(u.dest>=0?5:9)){
      if(u.dest>=0){to.stock=Math.min(C.front.max*tm(u.side,'delivery'),(to.stock||0)+C.front.delivery*tm(u.side,'delivery')*(u.train?SAB.train.cargo:1));G.sides[u.side].money+=u.cargo$*.5;}
      else G.sides[u.side].money+=u.cargo$;
      if(u.goods)resOf(u.side)[u.goods.k]+=u.goods.n;else G.stats.convoys[u.side]++;G.units.splice(i,1);EV.changed();
    }
    else if(G.time-u.born>(u.goods?600:300)){G.units.splice(i,1);EV.changed();}
    else if(u.tx===null){const go=u.via||to;order([u],go.x,go.y);}
  }
  huntStep();
}
const convoyConf=s=>G.sides[s].convoy||(G.sides[s].convoy={mode:'auto',guard:false,routes:[],route:-1});
function escortTruck(t){
  const near=G.units.filter(u=>u.side===t.side&&u.hp>0&&C.units[u.role].type==='inf'&&u.role!=='engineer'&&!u.guard&&!u.hunt&&!u.pocket&&!u.tgRef&&u.tx===null&&Math.hypot(u.x-t.x,u.y-t.y)<25)
    .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)).slice(0,BALANCE_CONFIG.winter.convoy.guards);
  if(near.length)guardTruck(t,near);
}
/* ложный конвой: пустой грузовик идёт в сторону противника и оттягивает на себя засады */
function decoyConvoy(s){
  const cost=BALANCE_CONFIG.winter.convoy.decoy,h=G.bases[s];
  const own=G.outposts.filter(o=>o.owner===s).sort((a,b)=>Math.hypot(b.x-h.x,b.y-h.y)-Math.hypot(a.x-h.x,a.y-h.y));
  if(!own.length||!pay(s,cost))return false;
  const p=snapRoad(h.x,h.y),u=spawnUnit(s,'truck',p.x,p.y);u.x=u.px=u.ax=p.x;u.y=u.py=u.ay=p.y;
  const to=own[Math.floor(Math.random()*Math.min(3,own.length))];
  u.decoy=true;u.cargo$=0;u.dest=-1;u.to={x:to.x,y:to.y};u.born=G.time;order([u],to.x,to.y);EV.changed();return true;
}
/* перехват: назначенные бойцы преследуют замеченный вражеский грузовик */
function intercept(s,units){
  const trucks=G.units.filter(t=>t.role==='truck'&&t.hp>0&&hostile(s,t.side)&&canSee(s,t.x,t.y));
  if(!trucks.length)return 0;
  const h=G.bases[s],t=trucks.sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y))[0];
  const list=units.length?units:G.units.filter(u=>u.side===s&&u.hp>0&&u.role!=='truck'&&u.role!=='engineer'&&canBoard(u)&&u.tx===null&&!u.tgRef&&!u.pocket)
    .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y)).slice(0,BALANCE_CONFIG.winter.convoy.hunters);
  if(list.length){order(list,t.x,t.y);for(const u of list)u.hunt=t.id;}
  return list.length;
}
function huntStep(){
  if(G.time<(G.huntT||0))return;G.huntT=G.time+1;
  for(const u of G.units){
    if(!u.hunt)continue;
    const t=G.units.find(t=>t.id===u.hunt&&t.hp>0);
    if(!t||!canSee(u.side,t.x,t.y)){delete u.hunt;continue;}
    if(!u.tgRef){const id=u.hunt;order([u],t.x,t.y);u.hunt=id;}
  }
}

/* ---------- сапёры: окопы и мосты ---------- */
function ensureDecks(){
  for(const o of G.outposts)if(o.kind==='bridge'&&!o.deck){
    o.deck=[];
    for(let y=(o.y|0)-9;y<=(o.y|0)+9;y++)for(let x=(o.x|0)-9;x<=(o.x|0)+9;x++)
      if(inMap(x,y)&&Math.hypot(x-o.x,y-o.y)<=9&&MAP.tiles[idx(x,y)]===T.BRIDGE)o.deck.push(idx(x,y));
  }
}
function setBridge(o,down,by){
  if(!!o.down===down)return;
  o.down=down;if(!down)o.dhp=bridgeMax(o);
  for(const i of o.deck)MAP.tiles[i]=down?T.WATER:T.BRIDGE;
  if(down){
    const deck=new Set(o.deck);
    for(const u of G.units)if(u.hp>0&&C.units[u.role].type!=='air'&&deck.has(idx(u.x|0,u.y|0))){u.hp=0;G.stats.lost[u.side]++;}
    EV.fx('boom',o.x,o.y,3);o.hp=0;o.hit=G.time;
  }
  MAP.fields.clear();buildRoads();
  note(by,'plan',down?`Сапёры взорвали: ${siteTitle(o)}. Переправы здесь больше нет.`:`Сапёры восстановили: ${siteTitle(o)}.`);
  const who=by===0?'Ваши сапёры':'Сапёры ('+fac(by).name+')';
  EV.toast(`${who} ${down?'взорвали':'восстановили'} мост «${o.name}»`);
  if(by!==0)alertAt(o.x,o.y,`${down?'Взорван':'Восстановлен'} мост «${o.name}»`);
  EV.terrain();EV.changed(true);
}
const engCost=(k,s=0)=>Math.round(WAR.cost[k]*(1-Math.min(.5,tv(s,'engCut')))*(k==='pontoon'||k==='fix'?1-chainBest(s,'sawmill','engCut'):1));
const workTime=(u,k)=>WAR.time[k]/(rmul(u.side,'works')*tm(u.side,'engSpeed')*(k==='dig'||k==='wire'||k==='mine'?chainBest(u.side,'sawmill','fort')||1:1));
const bridgeMax=o=>C.war.bridgeHp*tm(o.owner,'bridgeHp')*(o.owner>=0?siteStep(o).bridgeX||1:1);
/* что мешает дать сапёру работу: пустая строка — можно */
function canWork(u,k,o){
  if(u.role!=='engineer')return 'нужен сапёр';
  if(k==='dig'&&phaseNo()<2)return 'окопы — с фазы «Оборона и логистика»';
  if(k==='blow'&&!warOn())return 'взрывать можно только во время войны';
  if(G.sides[u.side].money<engCost(k,u.side))return 'не хватает припасов';
  if(SABO[k])return canSabo(u,k);
  if(k==='dig'){const t=G.trenches.find(t=>Math.hypot(t.x-u.x,t.y-u.y)<2.5);if(t){if((t.lv||1)>=3)return 'блиндаж уже достроен';}else if(G.trenches.length>=WAR.maxTrenches+tv(u.side,'trenchMax'))return 'окопов слишком много';}
  else if(!o||o.kind!=='bridge'||(k==='blow'?!!o.down:!o.down&&!(o.dhp<bridgeMax(o))))return 'нечего делать';
  return '';
}
function assignWork(u,k,o){
  if(canWork(u,k,o))return false;
  if(k==='sab'){const b=sabTarget(u);order([u],b.x,b.y);u.job={k,t:0,b:b.side+':'+b.tx+':'+b.ty};}
  else if(k==='dig'||SABO[k]){order([u],u.x,u.y);u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;u.job={k,t:0};}
  else{order([u],o.x,o.y);u.job={k,t:0,i:G.outposts.indexOf(o)};}
  return true;
}
function engineerStep(u,dt){
  const j=u.job;
  if(SABO[j.k])return saboStep(u,dt);
  if(j.k==='dig'){
    if((j.t+=dt)<workTime(u,'dig'))return;
    if(!canWork(u,'dig')){G.sides[u.side].money-=engCost('dig',u.side);const t=G.trenches.find(t=>Math.hypot(t.x-u.x,t.y-u.y)<2.5);if(t){t.lv=(t.lv||1)+1;if(u.side===0)EV.toast(`Окоп усилен: ${BALANCE_CONFIG.trench.names[t.lv-1]}`);}else G.trenches.push({x:u.x,y:u.y,lv:1});EV.changed();}
    u.job=null;return;
  }
  const o=G.outposts[j.i];
  if(Math.hypot(u.x-o.x,u.y-o.y)>WAR.bridgeReach){if(u.tx===null){u.job=null;if(!u.side)EV.toast('Сапёр не смог подойти к мосту');}return;}
  u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;
  if((j.t+=dt)<workTime(u,j.k))return;
  u.job=null;
  if(canWork(u,j.k,o))return;
  G.sides[u.side].money-=engCost(j.k,u.side);u.xp=(u.xp||0)+1;
  setBridge(o,j.k==='blow',u.side);
}
function aiEngineers(s){
  const mine=G.units.filter(u=>u.side===s&&u.role==='engineer'),side=G.sides[s];
  const queued=side.queue.filter(q=>q.role==='engineer').length;
  if(G.time>60&&mine.length+queued<2&&side.money>120&&!canProduce(s,'engineer'))produce(s,'engineer');
  const holder=side.style==='holder';
  const foes=G.units.filter(u=>hostile(s,u.side)&&canSee(s,u.x,u.y));
  const near=(o,r)=>power(foes.filter(u=>Math.hypot(u.x-o.x,u.y-o.y)<r));
  for(const u of mine){
    if(u.job||u.tgRef)continue;
    const bridges=G.outposts.filter(o=>o.kind==='bridge').sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y));
    const threatened=holder&&bridges.find(o=>o.owner===s&&!o.down&&near(o,16)>Math.max(500,power(G.units.filter(a=>a.side===s&&Math.hypot(a.x-o.x,a.y-o.y)<10))*1.6));
    if(threatened&&assignWork(u,'blow',threatened))continue;
    const broken=bridges.find(o=>o.down&&!near(o,12)&&!mine.some(e=>e.job&&e.job.i===G.outposts.indexOf(o)));
    if(broken&&side.money>engCost('fix')+200&&G.time-(broken.hit||0)>(holder?150:30)&&assignWork(u,'fix',broken))continue;
    if(u.tx!==null||side.money<300)continue;
    const spot=G.outposts.filter(o=>o.owner===s&&o.kind!=='bridge'&&!G.trenches.some(t=>Math.hypot(t.x-o.x,t.y-o.y)<6))
      .sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
    if(!spot)continue;
    if(Math.hypot(spot.x-u.x,spot.y-u.y)>5)order([u],spot.x,spot.y);else assignWork(u,'dig');
  }
}

/* ---------- дипломатия ---------- */
function strength(s){
  return G.outposts.filter(o=>o.owner===s).length+G.units.filter(u=>u.side===s&&u.role!=='truck').reduce((a,u)=>a+unitStats(s,u.role).cost,0)/400;
}
const whoName=s=>s?fac(s).name:'Вы';
const tradeCost=()=>Math.round(WAR.trade*(1-Math.min(.6,tv(0,'tradeCut')))*(1-chainBest(0,'market','deal')));
const pactTime=()=>Math.round(WAR.pactTime*tm(0,'pactTime'));
const relate=(s,d)=>{if(s>0)G.rel[s]=Math.max(-100,Math.min(100,G.rel[s]+d));};
const relWord=r=>r>40?'дружеские':r>10?'тёплые':r>-20?'нейтральные':r>-55?'плохие':'враждебные';
const OFFERS={truce:'перемирие',ally:'союз против лидера',trade:'обмен: припасы на технологию'};
function makePact(a,b,kind){
  const len=a===0||b===0?pactTime():WAR.pactTime;G.pact={a,b,kind,until:G.time+len};G.offer=null;
  const text=kind==='truce'?`Перемирие: ${whoName(a)} и ${whoName(b)}`:`Союз: ${whoName(a)} и ${whoName(b)} против лидера`;
  note(a||b,'plan',text+` на ${len} с.`);EV.toast(text);EV.changed(true);
}
function endPact(why,done){
  if(!G.pact)return;
  const {a,b}=G.pact;G.pact=null;G.dipCool=G.time+WAR.dipPause;
  if(done&&!a)relate(b,12);
  note(a||b,'plan',`Договор ${whoName(a)} — ${whoName(b)} закончился: ${why}.`);EV.toast(`Договор закончился: ${why}`);EV.changed(true);
}
/* игрок рвёт договор раньше срока — это помнят все */
function breakPact(){
  if(!G.pact||G.pact.a!==0)return false;
  const b=G.pact.b;relate(b,-45);relate(b===1?2:1,-15);remember(b,'игрок нарушил договор');endPact('вы его нарушили');
  if(typeof cmdSay==='function'){grudge(b,0,10);cmdSay(b,'betray',true);}return true;
}
/* обмен: игрок платит припасы, обе стороны получают по уровню исследования */
function trade(s){
  const c=tradeCost();if(!pay(0,c))return false;
  G.sides[s].money+=c;
  const keys=['dmg','hp','rate','range','armor','speed'],k=keys[(G.uid+s)%keys.length];
  for(const i of [0,s]){G.sides[i].research[k]=rlv(i,k)+1;rescale(i);}
  relate(s,10);note(s,'plan',`Обмен с вами: получена технология «${C.research[k].name}».`);EV.toast(`Обмен состоялся: ${C.research[k].name} +1`);EV.changed(true);return true;
}
function diplomacy(){
  const alive=SIDES.filter(s=>!G.out[s]);
  if(G.pact){
    if(G.out[G.pact.a]||G.out[G.pact.b]||(G.pact.kind==='ally'&&alive.length<3))endPact('одна из сторон выбыла');
    else if(G.time>=G.pact.until)endPact('срок вышел',true);
    else if(G.dom&&(G.dom.s===G.pact.a||G.dom.s===G.pact.b))endPact('один из союзников близок к победе');
    return;
  }
  if(G.offer){if(G.time>=G.offer.until||G.out[G.offer.from]){G.offer=null;G.dipCool=G.time+WAR.dipPause;EV.offer();}return;}
  if(!warOn()||G.time<warStart()+WAR.dipStart||G.time<G.dipCool||G.out[0])return;
  const sc=SIDES.map(strength),ai=alive.filter(s=>s);
  if(alive.length===3){
    const lead=alive.slice().sort((a,b)=>sc[b]-sc[a])[0],rest=alive.filter(s=>s!==lead);
    if(sc[lead]>sc[rest[0]]*1.3+2&&sc[lead]>sc[rest[1]]*1.3+2){
      if(!rest.includes(0))return makePact(rest[0],rest[1],'ally');
      const from=rest.find(s=>s);
      if(!friends(from)&&G.rel[from]>-50){G.offer={from,kind:'ally',until:G.time+40};EV.offer();return;}
    }
  }
  const weak=ai.find(s=>!friends(s)&&sc[s]<sc[0]*.55&&G.rel[s]>-60);
  if(weak){G.offer={from:weak,kind:'truce',until:G.time+40};EV.offer();return;}
  const rich=ai.find(s=>G.rel[s]>=0&&G.sides[0].money>tradeCost()*2);
  if(rich&&G.time>(G.tradeCool||0)){G.tradeCool=G.time+420;G.offer={from:rich,kind:'trade',until:G.time+30};EV.offer();}
}
function answerOffer(yes){
  const o=G.offer;if(!o)return;
  G.offer=null;
  if(yes){if(o.kind==='trade')trade(o.from);else{makePact(0,o.from,o.kind);relate(o.from,8);}}
  else{relate(o.from,-5);G.dipCool=G.time+WAR.dipPause;}
  EV.offer();
}
/* пустая строка — можно отправить предложение */
function cantPropose(s,kind){
  if(G.out[s])return 'эта сторона выбыла';
  if(kind!=='trade'&&friends(s))return 'вы уже друзья';
  if(kind!=='trade'&&!warOn())return 'во время подготовки боёв и так нет';
  if(kind!=='trade'&&G.pact)return 'договор уже действует';
  if(kind==='ally'&&SIDES.some(i=>G.out[i]))return 'не против кого объединяться';
  if(kind==='trade'&&G.sides[0].money<tradeCost())return `нужно ${tradeCost()} припасов`;
  if(G.time<(G.askCool?.[kind]||0))return 'недавно уже предлагали';
  return '';
}
function wouldAccept(s,kind){
  const third=s===1?2:1,me=strength(0),it=strength(s),other=G.out[third]?0:strength(third),r=G.rel[s];
  return kind==='trade'?r>-30:kind==='ally'?!G.out[third]&&other>it*1.1&&r>-40:r+(me/Math.max(1,it)-1)*60+(other>Math.max(it,me)?20:0)>=0;
}
function propose(s,kind){
  if(cantPropose(s,kind))return false;
  (G.askCool??={})[kind]=G.time+90;
  if(!wouldAccept(s,kind)){note(s,'plan',`Отклонили ваше предложение: ${OFFERS[kind]}.`);EV.toast(`${fac(s).name} отклонили: ${OFFERS[kind]}`);return false;}
  if(kind==='trade')return trade(s);
  makePact(0,s,kind);relate(s,5);return true;
}

/* поля, которых нет в новой партии и в старых сохранениях */
function warState(){
  G.trenches??=[];G.pact??=null;G.offer??=null;G.dipCool??=0;G.dipT??=5;G.fog??=true;
  G.stats.convoys??=[0,0,0];G.stats.convoyLost??=[0,0,0];G.rel??=[0,0,0];G.friend??=[false,false,false];G.phases??={recon:0,prepare:0};G.phaseSeen??=0;
  G.squadNames??={};for(const s of G.sides)s.priority??=-1;
}
function warStep(dt){
  if(G.time>=(MAP.visT||0)||G.time<MAP.visT-1)updateVision();
  convoys(dt);
  if((G.dipT-=dt)<=0){G.dipT=5;diplomacy();}
}
