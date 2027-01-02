'use strict';
/* Блокпосты и местное население: жители, доверие, повозки, досмотр на дорогах. */
const CP=()=>C.checkpoint;
const posts=()=>G.posts||(G.posts=[]);
const settled=o=>o.kind==='village'||o.kind==='town';
const trustOf=(o,s)=>(o.trust||(o.trust=[50,50,50]))[s];
const addTrust=(o,s,v)=>{trustOf(o,s);o.trust[s]=Math.max(0,Math.min(100,o.trust[s]+v));};
const moodWord=t=>t>=75?'ваши друзья':t>=55?'доброжелательны':t>=35?'насторожены':'озлоблены';
const cpCost=s=>Math.round(C.buildings.checkpoint.cost*mod(s,'cost')*Math.pow(C.upgrade.costGrowth,posts().filter(p=>p.side===s).length*.5));

/* ---------- установка ---------- */
function canPlacePost(s,tx,ty){
  if(!inMap(tx,ty)||MAP.tiles[idx(tx,ty)]!==T.ROAD)return 'блокпост ставится прямо на дорогу';
  const x=tx+.5,y=ty+.5;
  if([...G.outposts,...G.bases].some(o=>Math.hypot(o.x-x,o.y-y)<CP().fromSite))return 'слишком близко к объекту';
  if(posts().some(p=>Math.hypot(p.x-x,p.y-y)<CP().apart))return 'рядом уже есть блокпост';
  if(posts().filter(p=>p.side===s).length>=CP().max)return `не больше ${CP().max} блокпостов`;
  const own=sectorOwner(tx,ty),near=G.units.some(u=>u.side===s&&Math.hypot(u.x-x,u.y-y)<8);
  if(own!==s&&!(own===-1&&near))return 'нужна своя земля или свои бойцы рядом';
  return '';
}
function buildPost(s,tx,ty){
  const c=cpCost(s),need=bldRes(s,'checkpoint');
  if(canPlacePost(s,tx,ty)||!hasRes(s,need)||!pay(s,c))return null;
  takeRes(s,need);
  const p={id:++G.uid,side:s,x:tx+.5,y:ty+.5,lv:1,hp:CP().hp,build:C.buildings.checkpoint.build,mode:'inspect',cap:0,capSide:-1,cd:0,spent:c,
    across:isRoad(idx(tx-1,ty))||isRoad(idx(tx+1,ty))?0:1};          // как лежит дорога: поперёк неё ставится шлагбаум
  G.posts.push(p);note(s,'build','Построен блокпост.');EV.changed();return p;
}
const postMax=p=>CP().hp*(1+.5*(p.lv-1));
const postStep=p=>C.posts[p.lv-1], nextPost=p=>C.posts[p.lv];
const postRange=p=>CP().range+postStep(p).range;
const postCost=p=>Math.round(nextPost(p).cost*mod(p.side,'cost'));
const postEng=p=>G.units.some(u=>u.side===p.side&&u.hp>0&&u.role==='engineer'&&Math.hypot(u.x-p.x,u.y-p.y)<BALANCE_CONFIG.chain.engRange);
function postLock(p){
  const n=nextPost(p);if(!n)return 'высшая ступень';
  if(p.hp<=0)return 'пост разбит';
  if(p.build>0)return 'ещё строится';
  if(p.work>0)return 'идёт перестройка';
  if(!hasTech(p.side,n.tech))return `нужно открытие «${NODES[n.tech].name}»`;
  if(n.eng&&p.side===0&&!postEng(p))return 'подведите сапёра к посту';
  if(G.sides[p.side].money<postCost(p))return 'не хватает припасов';
  if(resOf(p.side).wood<n.wood)return 'не хватает дерева';
  return '';
}
function startPost(p){
  if(postLock(p))return false;
  const n=nextPost(p),c=postCost(p);if(!pay(p.side,c))return false;
  takeRes(p.side,{wood:n.wood});p.spent+=c;p.work=p.workAll=n.time;EV.changed();return true;
}

/* ---------- жизнь блокпостов ---------- */
function postTick(p,dt){
  if(p.build>0){p.build-=dt;return;}
  if(p.work>0&&p.hp>0&&(p.work-=dt*(postEng(p)?2:1)*tm(p.side,'buildSpeed'))<=0){const b=postMax(p);p.work=0;p.lv++;p.hp+=postMax(p)-b;if(p.side===0)EV.toast(`Готово: ${postStep(p).name}`);EV.changed();}
  const live=p.hp>0,near=[],st=postStep(p);
  for(const u of G.units)if(u.hp>0&&C.units[u.role].type!=='air'&&C.units[u.role].cat!=='sea'&&Math.abs(u.x-p.x)<6&&Math.abs(u.y-p.y)<6)near.push([u,Math.hypot(u.x-p.x,u.y-p.y)]);
  if(live){
    let target=null,td=postRange(p);
    for(const [u,d] of near){
      if(!hostile(p.side,u.side))continue;
      if(d<td){td=d;target=u;}
      /* шлагбаум тормозит чужих; враг рядом разбивает пост */
      if(d<2.6)u.slow=G.time+(p.mode==='closed'?.8:.25);
      if(d<4){p.hp-=unitStats(u.side,u.role).dmg*unitStats(u.side,u.role).rate*CP().siege*(p.mode==='closed'?CP().armor:1)*dt;p.hit=G.time;}
    }
    if(target&&(p.cd-=dt)<=0){p.cd=1/CP().rate;
      const foes=st.guns>1?near.filter(([u,d])=>hostile(p.side,u.side)&&d<postRange(p)&&u!==target).sort((a,b)=>a[1]-b[1]).slice(0,st.guns-1).map(a=>a[0]):[];
      for(const t of [target,...foes]){EV.fx('shot',p.x,p.y-.4,1,t.x,t.y);damage(t,CP().dmg*(1+.4*(p.lv-1))*(p.mode==='closed'?1.3:1),p.side,null);}}
    if(st.aa&&warOn()&&(p.aaT=(p.aaT||0)-dt)<=0){p.aaT=.5;const air=G.units.find(u=>u.hp>0&&C.units[u.role].type==='air'&&hostile(p.side,u.side)&&Math.hypot(u.x-p.x,u.y-p.y)<9);
      if(air){EV.fx('shot',p.x,p.y-.4,1,air.x,air.y);damage(air,st.aa*.5,p.side,null);}}
    if(st.hold)for(const [u,d] of near)if(d<6&&u.side===p.side&&u.pocket>0){u.pocket=0;u.dry=false;}
    if(st.repair)for(const [u,d] of near)if(d<6&&u.side===p.side&&u.hp<u.max)u.hp=Math.min(u.max,u.hp+u.max*st.repair*dt);
    if(p.hp<=0){p.hp=0;p.cap=0;EV.fx('boom',p.x,p.y,1.6);if(p.side===0)EV.alert(p.x,p.y,'Блокпост разбит');}
    else if(G.time-(p.hit??-99)>5)p.hp=Math.min(postMax(p),p.hp+postMax(p)*.01*dt);
    if(p.side===0&&G.time-(p.hit??-99)<.3&&G.time-(p.warned??-99)>25){p.warned=G.time;EV.alert(p.x,p.y,'Атакуют блокпост');}
    if(p.mode==='inspect')G.sides[p.side].money+=CP().toll*p.lv*dt*((G.carts||[]).some(c=>Math.hypot(c.x-p.x,c.y-p.y)<14)?1:0);
  } else {
    /* разбитый пост занимает тот, чья пехота стоит рядом без врагов */
    const here=new Set(near.filter(([u,d])=>d<3&&C.units[u.role].type==='inf').map(([u])=>u.side));
    if(here.size===1){const s=[...here][0];if(p.capSide!==s){p.capSide=s;p.cap=0;}p.cap+=dt;
      if(p.cap>=CP().capture){p.side=s;p.hp=postMax(p)*.6;p.cap=0;p.mode='inspect';EV.changed();if(s===0)EV.toast('Блокпост наш');else EV.toast(`${fac(s).name} заняли блокпост`);}}
    else p.cap=Math.max(0,p.cap-dt);
  }
}

/* ---------- жители и повозки ---------- */
const COATS=['#b5473c','#3d6ea5','#8a6a3b','#5d7a4a','#7b5a86','#c28a2e'];
function initPeople(){
  G.civ=[];G.carts=[];
  G.outposts.forEach((o,i)=>{if(!settled(o))return;const n=o.kind==='town'?7:4;o.pop=o.kind==='town'?120:45;o.lastOwner=o.owner;trustOf(o,0);
    for(let k=0;k<n;k++)G.civ.push({home:i,x:o.x,y:o.y,tx:o.x,ty:o.y,wait:Math.random()*4,c:(i+k)%COATS.length,kind:k%4===3?'kid':''});});
  const towns=G.outposts.map((o,i)=>settled(o)?i:-1).filter(i=>i>=0);
  for(let k=0;k<Math.min(CP().carts,towns.length);k++){const a=towns[(k*3)%towns.length],o=G.outposts[a],p=snapRoad(o.x,o.y);
    G.carts.push({x:p.x,y:p.y,a:0,px:p.x,py:p.y,from:a,to:towns[(k*3+1)%towns.length],t:0});}
}
function civStep(dt){
  if(!G.civ)initPeople();
  for(const c of G.civ){
    const o=G.outposts[c.home];
    c.fear=o.alarm>G.time;
    if(c.fear){c.tx=o.x;c.ty=o.y+1;}
    else if((c.wait-=dt)<=0){c.wait=3+Math.random()*7;const a=Math.random()*6.283,r=1.5+Math.random()*(o.kind==='town'?4.5:3);c.tx=o.x+Math.cos(a)*r;c.ty=o.y+Math.sin(a)*r*.75;}
    const d=Math.hypot(c.tx-c.x,c.ty-c.y),v=(c.fear?1.8:c.kind?.9:.6)*dt;
    c.moving=d>.15;if(c.moving){const k=Math.min(1,v/d),nx=c.x+(c.tx-c.x)*k,ny=c.y+(c.ty-c.y)*k;if(passable(nx,ny)){c.x=nx;c.y=ny;}else c.wait=0;}
  }
  for(const c of G.carts){
    const to=G.outposts[c.to],goal=snapRoad(to.x,to.y);c.px=c.x;c.py=c.y;
    const bx=c.x,by=c.y,done=moveRoad(c,{speed:CP().cartSpeed},goal.x,goal.y,dt,1,goal.x,goal.y,false);
    c.t=Math.hypot(c.x-bx,c.y-by)<.001?c.t+dt:0;
    if(done||Math.hypot(c.x-goal.x,c.y-goal.y)<1.5||c.t>8){
      if(settled(to)&&to.owner>=0&&c.t<=8){G.sides[to.owner].money+=CP().trade;addTrust(to,to.owner,1);}
      const towns=G.outposts.map((o,i)=>settled(o)?i:-1).filter(i=>i>=0&&i!==c.to);c.from=c.to;c.to=towns[Math.floor(Math.random()*towns.length)];c.t=0;}
  }
}
/* раз в секунду: настроение, подарки друзей, недовольство */
function moodTick(){
  for(const o of G.outposts){
    if(!settled(o))continue;
    const fight=G.units.some(u=>u.side!==o.owner&&hostile(u.side,o.owner)&&Math.hypot(u.x-o.x,u.y-o.y)<9);
    if(fight){o.alarm=G.time+6;if(o.owner>=0)addTrust(o,o.owner,-.35);}
    if(o.lastOwner!==o.owner){if(o.owner>=0){o.trust[o.owner]=Math.min(o.trust[o.owner],o.lastOwner>=0?38:52);}o.lastOwner=o.owner;}
    const s=o.owner;if(s<0||fight)continue;
    const guard=posts().some(p=>p.side===s&&p.hp>0&&Math.hypot(p.x-o.x,p.y-o.y)<18);
    const civil=Math.min(3,G.blds.filter(b=>b.side===s&&!b.ruined&&['school','market','hospital'].includes(b.type)).length);
    const hungry=G.sides[s].hungry;
    const cap=60+civil*7+(guard?8:0);                 // выше — только помощью и заботой
    addTrust(o,s,(o.trust[s]<cap?.03+civil*.012:o.trust[s]>cap+5?-.01:0)-(hungry?.08:0));
    const t=o.trust[s],U=C.unrest;
    if(warOn()&&!ciOn(s)&&t<U.strikeAt&&G.time>(o.strikeCool||0)){o.strike=G.time+U.strike;o.strikeCool=G.time+U.cool;if(s===0)EV.toast(`«${o.name}»: забастовка, дохода нет ${U.strike} с`);}
    if(warOn()&&!ciOn(s)&&t<U.sabotageAt&&G.time>(o.sabT||0)){
      o.sabT=G.time+U.cool;const b=G.blds.find(b=>b.side===s&&!b.ruined&&b.build<=0&&Math.hypot(b.x-o.x,b.y-o.y)<22);
      if(b)b.hp=Math.max(1,b.hp-bldStats(b).hp*U.damage);else G.sides[s].money=Math.max(0,G.sides[s].money-U.steal);
      if(s===0)EV.toast(`«${o.name}»: саботаж — ${b?'повреждена постройка':'пропали припасы'}`);
    }
    /* друзья приносят еду и присылают добровольца, обиженные прячут припасы */
    if(t>=65)takeRes(s,{food:(t-60)/100},1);
    if(t>=78&&G.time>(o.gift||0)){o.gift=G.time+CP().volunteer;
      if(G.units.filter(u=>u.side===s).length<economy(s).pop){const u=spawnUnit(s,'partisan',o.x,o.y+1.5);u.ax=u.x;u.ay=u.y;if(s===0)EV.toast(`«${o.name}»: к вам пришёл доброволец`);}}
    if(t<25&&G.time>(o.grudge||0)){o.grudge=G.time+60;takeRes(s,{food:25});if(s===0)EV.toast(`«${o.name}»: жители прячут припасы. Помогите им`);}
  }
}
function peopleStep(dt){
  civStep(dt);
  for(const p of posts())postTick(p,dt);
  if((G.moodT=(G.moodT||0)-dt)<=0){G.moodT=1;moodTick();for(const s of SIDES)if(s>0&&!G.out[s])aiPeople(s);}
}
/* ИИ: кормит недовольных и ставит посты на подступах к своим объектам */
function aiPeople(s){
  const bad=G.outposts.find(o=>settled(o)&&o.owner===s&&trustOf(o,s)<40);
  if(bad&&resOf(s).food>300){takeRes(s,{food:CP().aid});addTrust(bad,s,15);}
  const mem=G.ai[s];if(G.time<(mem.cpT??60))return;mem.cpT=G.time+70;
  const up=posts().find(p=>p.side===s&&nextPost(p)&&!(p.work>0)&&!postLock(p));
  if(up&&G.sides[s].money>postCost(up)*2){startPost(up);return;}
  if(G.sides[s].money<cpCost(s)+200)return;
  const held=G.outposts.filter(o=>o.owner===s&&o.kind!=='bridge');if(!held.length)return;
  const o=held[Math.floor(Math.random()*held.length)];
  for(let r=CP().fromSite|0;r<CP().fromSite+7;r++)for(let k=0;k<24;k++){const a=k/24*6.283,x=Math.round(o.x+Math.cos(a)*r),y=Math.round(o.y+Math.sin(a)*r);if(!canPlacePost(s,x,y)){buildPost(s,x,y);return;}}
}

/* ---------- действия игрока ---------- */
const villageBtns=r=>{
  const t=Math.round(trustOf(r,0)),can=resOf(0).food>=CP().aid;
  return `<button data-act="civaid" ${can?'':'disabled'}><span>Помочь жителям<i>доверие +15</i></span><em>${ico('wheat')}${CP().aid}</em></button>
  <button data-act="civcall" ${t>=40&&G.time>(r.called||0)?'':'disabled'}><span>Набрать ополчение<i>${t<40?'нужно доверие 40':G.time<=(r.called||0)?'ещё не готовы':'3 бойца, доверие −20'}</i></span></button>
  <button data-act="civtalk"><span>Поговорить<i>что видели в округе</i></span></button>`;
};
const TALK=['«Ночами у дороги слышно моторы».','«Дров бы нам, зима лютая».','«Детям в школу ходить страшно».','«Обозы нынче редко ходят».','«Свои вы или чужие — лишь бы дома не жгли».'];
if(typeof ACTIONS!=='undefined'){
ACTIONS.civaid=()=>{const o=sel.obj.ref;if(resOf(0).food<CP().aid)return;takeRes(0,{food:CP().aid});addTrust(o,0,15);toast(`«${o.name}»: спасибо за хлеб!`);autosave();refresh();};
ACTIONS.civcall=()=>{
  const o=sel.obj.ref,room=economy(0).pop-G.units.filter(u=>u.side===0&&u.role!=='truck').length-G.sides[0].queue.length;
  if(room<1){toast('Достигнут лимит войск');return;}
  for(let i=0;i<Math.min(3,room);i++){const u=spawnUnit(0,i?'rifle':'partisan',o.x,o.y+1.5);u.ax=u.x;u.ay=u.y;}
  addTrust(o,0,-20);o.called=G.time+180;toast(`«${o.name}»: ополчение собрано`);autosave();refresh();
};
ACTIONS.civtalk=()=>{
  const o=sel.obj.ref,t=trustOf(o,0);
  const foe=G.units.filter(u=>u.side>0&&Math.hypot(u.x-o.x,u.y-o.y)<45);
  if(t>=55&&foe.length){const u=foe[0],dx=u.x-o.x,dy=u.y-o.y,dir=Math.abs(dx)>Math.abs(dy)?(dx>0?'на востоке':'на западе'):(dy>0?'на юге':'на севере');
    toast(`Жители: «Чужие ${dir}, человек ${foe.length}, ${fac(u.side).name.toLowerCase()}»`);}
  else toast(t<35?'Жители молча закрывают ставни':'Жители: '+TALK[(o.x+G.time/20|0)%TALK.length]);
};
ACTIONS.cpmode=ds=>{sel.obj.ref.mode=ds.m;autosave();refresh();};
ACTIONS.cpup=()=>{const p=sel.obj.ref,why=postLock(p);if(why)toast(why[0].toUpperCase()+why.slice(1));else if(startPost(p))autosave();refresh();};
ACTIONS.cpfix=()=>{const p=sel.obj.ref;if(p.hp<postMax(p)&&pay(0,60)){p.hp=Math.min(postMax(p),p.hp+postMax(p)*.5);autosave();}refresh();};
ACTIONS.cpsell=()=>{const p=sel.obj.ref;G.posts.splice(G.posts.indexOf(p),1);G.sides[0].money+=Math.floor(p.spent*C.sellRefund);sel.clear();autosave();refresh();};
}
function postDetails(p){
  const mine=p.side===0,m=G.sides[0].money;
  let h=`<div class="info">${art('bld','checkpoint')}<h3>${postStep(p).name}</h3><div class="mute">${mine?'Ваш':'Чужой: '+fac(p.side).name}${p.hp<=0?' · РАЗБИТ: поставьте рядом пехоту, чтобы занять':p.build>0?` · строится ${Math.ceil(p.build)} с`:''}</div>
  <table><tr><td>Прочность</td><td>${fmt(p.hp)} из ${fmt(postMax(p))}</td></tr><tr><td>Режим</td><td>${p.mode==='closed'?'закрыт: враг не проедет, пока пост цел':'досмотр: берёт сбор, пока рядом ходят обозы'}</td></tr>${mine?C.posts.map((st,i)=>`<tr><td colspan="2"><b class="${i===p.lv-1?'good':''}">${i<p.lv-1?'✓':i===p.lv-1?'●':i===p.lv&&p.work>0?`⏳ ${Math.ceil(p.work)} с`:'○'} ${i+1}. ${st.name}</b><br>${st.gives}${i>=p.lv?`<br><span class="mute">${Math.round(st.cost*mod(0,'cost'))} припасов · ${st.wood} дерева · ${st.time} с · открытие «${NODES[st.tech].name}»${st.eng?' · сапёр рядом':''}</span>`:''}</td></tr>`).join(''):''}</table></div><div class="col"><button data-act="desel"><span>Закрыть</span></button>`;
  if(mine&&p.hp>0){
    h+=`<button data-act="cpmode" data-m="inspect" class="${p.mode==='inspect'?'on':''}"><span>Досмотр<i>+${CP().toll*p.lv} припаса/с от обозов</i></span></button><button data-act="cpmode" data-m="closed" class="${p.mode==='closed'?'on':''}"><span>Закрыть дорогу<i>враг не проедет, огонь +30%</i></span></button>`;
    if(nextPost(p)&&!(p.work>0)){const why=postLock(p);h+=`<button data-act="cpup" ${why?'disabled':''}><span>⬆ Перестроить: ${nextPost(p).name}<i>${why||nextPost(p).time+' с, пост продолжает работать'}</i></span><em>${postCost(p)} + 🪵${nextPost(p).wood}</em></button>`;}
    if(p.hp<postMax(p))h+=upBtn('data-act="cpfix"','Починить','половина прочности',60,m);
  }
  if(mine)h+='<button data-act="cpsell"><span>Разобрать</span></button>';
  return h+'</div>';
}

/* ---------- рисование ---------- */
function drawPost(p){
  if(!onScreen(p.x,p.y,4)||(p.side!==0&&!canSee(0,p.x,p.y)&&G.fog))return;
  const col=sideColor(p.side),x=p.x,y=p.y;
  ctx.save();ctx.translate(x,y);
  if(p.hp<=0){for(let i=0;i<9;i++)oval2(Math.sin(i*2.3)*1.1,Math.cos(i*3.1)*.7,.25,.13,i%2?'#4a4038':'#8f8567');rect(-.7,.1,1.1,.1,'#3b2f26');ctx.restore();
    if(R.quality>0)smoke(x,y,.14,1.8);if(p.cap>0)bar(x,y+.9,1.8,p.cap/CP().capture,sideColor(p.capSide));return;}
  ctx.globalAlpha=p.build>0?.55:1;
  if(p.work>0){bar(x,y-2.1,1.8,1-p.work/p.workAll,'#ffb547');}
  if(p.lv>=2){oval2(0,.1,2,1.8,'#4d566033');for(let i=0;i<14;i++){const a=i/14*6.283;if(Math.abs(p.across?Math.cos(a):Math.sin(a))<.4)continue;const bx=Math.cos(a)*1.75,by=Math.sin(a)*1.55;
    if(p.lv>2){rect(bx-.24,by-.24,.48,.44,'#7d858c');rect(bx-.24,by-.24,.48,.1,'#f4f9fc');}else{oval2(bx,by+.05,.25,.16,'#9a8c66');oval2(bx,by,.2,.09,'#f4f9fc');}}}
  if(p.lv>2){for(const s of [-1,1]){const tx=p.across?s*1.6:1.45,ty=p.across?-1.35:s*1.45;rect(tx-.32,ty-.75,.64,1,'#6f7981');rect(tx-.4,ty-.95,.8,.26,'#4a5a66');rect(tx-.4,ty-1.02,.8,.1,'#f7fbff');rect(tx-.1,ty-.55,.2,.14,'#ffc766');rect(tx+.02,ty-.4,.5,.1,'#1d262b');}rect(.95,-2.3,.06,.9,'#3b332b');rect(1,-2.3,.5,.3,col);}
  /* мешки по обе стороны дороги, будка часового и шлагбаум */
  const v=p.across;if(v){ctx.rotate(Math.PI/2);}
  oval2(.1,.15,1.5,1.35,'#6c5f4c33');
  for(const s of [-1,1])for(let i=0;i<4;i++){const bx=-.55+i*.36,by=s*1.05+(i===0||i===3?-s*.14:0);oval2(bx+.06,by+.09,.21,.14,SHADOW);oval2(bx,by,.21,.14,'#9a8c66');oval2(bx-.02,by-.04,.14,.07,'#f4f9fc');}
  if(v)ctx.rotate(-Math.PI/2);
  const hx=v?1.15:-.55,hy=v?-.45:-1.55;
  rect(hx+.08,hy+.12,.8,.75,SHADOW);rect(hx,hy,.8,.75,'#8a6342');for(let i=0;i<4;i++)rect(hx+i*.2,hy,.03,.75,'#00000035');rect(hx+.28,hy+.3,.24,.45,'#2b231c');
  gable(hx,hy-.38,.8,.38,'#4a5a66','#617484');rect(hx+.06,hy+.1,.16,.14,'#ffc766');
  const open=p.mode==='inspect'&&(G.carts||[]).some(c=>Math.hypot(c.x-x,c.y-y)<3);
  ctx.save();if(v){ctx.translate(-.55,0);ctx.rotate(open?-1.2:0);ctx.translate(0,0);}else{ctx.translate(0,-.55);ctx.rotate(open?-1.2:0);}
  for(let i=0;i<7;i++)v?rect(i*.17,-.07,.17,.14,i%2?'#f4f9fc':'#d3453a'):rect(-.07,i*.17,.14,.17,i%2?'#f4f9fc':'#d3453a');
  circle(0,0,.13,'#2b3338');ctx.restore();
  if(p.mode==='closed'){for(const d of [-.4,.4]){const cx=v?0:d,cy=v?d:0;seg(cx-.18,cy-.18,cx+.18,cy+.18,'#3b332b',.08);seg(cx+.18,cy-.18,cx-.18,cy+.18,'#3b332b',.08);}}
  seg(hx+.95,hy+.75,hx+.95,hy-.55,'#3b332b',.07);rect(hx+.98,hy-.55,.45,.28,col);
  ctx.restore();ctx.globalAlpha=1;
  if(p.build>0)bar(x,y-2,1.8,1-p.build/C.buildings.checkpoint.build,'#8fc4ee');else if(p.hp<postMax(p)-1)bar(x,y-2,1.8,p.hp/postMax(p),HPBAR[p.side]);
  if(p.lv>1&&cam.z>=18)text(String(p.lv),x+1.2,y+1.2,.45);
}
function drawCivs(){
  if(!G.civ||cam.z<13)return;
  for(const c of G.carts){
    if(!onScreen(c.x,c.y)||(G.fog&&!canSee(0,c.x,c.y)))continue;
    ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a);oval2(.1,.18,1,.3,SHADOW);
    rect(-.75,-.34,1.0,.07,'#4a3426');rect(-.75,.27,1.0,.07,'#4a3426');rect(-.7,-.27,.85,.54,'#9a7048');for(const [bx,by,cl] of [[-.6,-.2,'#d9b36c'],[-.3,-.16,'#b5473c'],[-.45,.04,'#c9d6de']])rect(bx,by,.26,.22,cl);
    seg(.15,0,.5,0,'#4a3426',.05);oval2(.72,0,.34,.19,'#6e4a30');oval2(1.05,0,.15,.11,'#5a3a24');oval2(.7,0,.12,.19,'#c4453b');circle(.12,0,.13,'#3d6ea5');circle(.14,0,.08,'#7a5a38');ctx.restore();
  }
  for(const c of G.civ){
    if(!onScreen(c.x,c.y)||(G.fog&&!canSee(0,c.x,c.y)))continue;
    const s=c.kind?.7:1,step=c.moving?Math.sin(R.t*9+c.x*3)*.07:0;
    oval2(c.x+.08,c.y+.2*s,.22*s,.1*s,SHADOW);
    rect(c.x-.1*s+step,c.y+.08*s,.07*s,.14*s,'#2b2420');rect(c.x+.03*s-step,c.y+.08*s,.07*s,.14*s,'#2b2420');
    tri(c.x-.19*s,c.y+.13*s,c.x,c.y-.28*s,c.x+.19*s,c.y+.13*s,COATS[c.c]);
    circle(c.x,c.y-.24*s,.11*s,'#e5bd9c');circle(c.x,c.y-.31*s,.095*s,c.kind?'#d3453a':'#5a4030');
    if(c.fear&&cam.z>=20)text('!',c.x,c.y-.55,.4,'#ffd978');
  }
}
/* настроение под названием деревни */
function drawMood(o){
  if(!settled(o)||o.owner<0||cam.z<13||!o.trust)return;
  const t=o.trust[o.owner];bar(o.x,o.y+(o.kind==='town'?5.6:3.9),1.8,t/100,t>=65?'#86cf94':t>=35?'#f2d48a':'#e07a70');
}
