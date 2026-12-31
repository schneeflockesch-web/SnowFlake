'use strict';
/* Кампания без DOM: миссии, цели, именные герои. Прогресс живёт отдельно от сохранения боя. */
const CAMP=()=>C.campaign;
const newCampaign=(faction,difficulty)=>{
  const p={v:1,faction,difficulty,done:0,heroes:[],fallen:[],next:0};
  for(const [role,trait] of CAMP().hero.start)p.heroes.push(newHero(p,role,trait,0));
  return p;
};
/* имя по очереди из списка фракции; имена павших не повторяются */
function newHero(p,role,trait,xp){
  const names=CAMP().hero.names[p.faction],n=p.next++;
  return {id:n+1,name:names[n%names.length]+(n>=names.length?' '+(1+(n/names.length|0))+'-й':''),role,trait,xp,battles:0};
}
const heroOf=u=>G.mission?.heroes.find(h=>h.id===u.hero);
const heroTrait=u=>CAMP().hero.traits[heroOf(u)?.trait]||{name:'',desc:''};
/* множитель героя по виду: hp, dmg, armor, range, speed; у обычных бойцов всегда 1 */
function heroMul(u,k){
  if(!u.hero)return 1;
  const H=CAMP().hero,t=heroTrait(u);
  if(k==='dmg')return H.dmg*(t.dmg||1)*(1+H.perRank*rankOf(u));
  return t[k]||1;
}
/* герой-вдохновитель подбадривает пехоту рядом */
function heroStep(){
  if(!G.mission)return;
  for(const h of G.units){
    if(!h.hero||h.hp<=0||!heroTrait(h).lead)continue;
    const r=CAMP().hero.leadRadius;
    for(const u of G.units)if(u!==h&&u.side===h.side&&C.units[u.role].type==='inf'&&Math.hypot(u.x-h.x,u.y-h.y)<=r)u.aura=Math.max(u.aura||0,G.time+.3);
  }
}
/* начать миссию с номером p.done */
function startMission(p){
  const m=CAMP().missions[Math.min(p.done,CAMP().missions.length-1)];
  newGame({faction:p.faction,difficulty:p.difficulty,seed:m.seed,template:m.map,fog:true,pace:'normal',phases:{...m.phases}});
  const heroes=JSON.parse(JSON.stringify(p.heroes));
  if(!heroes.length){const h=newHero(p,'rifle','tough',0);p.heroes.push(h);heroes.push({...h});}
  G.mission={n:p.done,id:m.id,name:m.name,goal:{...m.goal},held:0,heroes};
  const b=G.bases[0];
  heroes.forEach((h,i)=>{
    const u=spawnUnit(0,h.role,b.x-3+i*1.3,b.y+3);
    u.hero=h.id;u.xp=h.xp;u.hp=u.max=u.max*CAMP().hero.hp;u.ax=u.x;u.ay=u.y;
  });
  updateVision();
}
const KINDNAMES={bridge:'мостов',factory:'заводов и рудников',mine:'рудников'};
const goalText=g=>g.type==='sites'?`удерживать ${g.n} объектов ${g.hold} с`
  :g.type==='kind'?`удерживать ${g.n} ${g.kinds.length>1?'завода или рудника':'моста'} ${g.hold} с`
  :g.type==='survive'?`штаб должен выстоять ${g.t/60|0} минут войны`
  :g.type==='kills'?`уничтожить ${g.n} врагов`
  :'разрушить вражеский штаб';
const mmss=s=>`${s/60|0}:${String(Math.ceil(s)%60).padStart(2,'0')}`;
/* сколько сделано: now из need; hold — сколько секунд осталось удерживать */
function goalState(){
  const g=G.mission.goal;
  if(g.type==='sites'||g.type==='kind'){
    const now=G.outposts.filter(o=>o.owner===0&&(g.type==='sites'||g.kinds.includes(o.kind))).length;
    return {now:Math.min(now,g.n),need:g.n,hold:now>=g.n?Math.max(0,g.hold-G.mission.held):g.hold,done:G.mission.held>=g.hold};
  }
  if(g.type==='survive'){const t=warOn()?G.time-warStart():0;return {now:Math.min(g.t,t|0),need:g.t,done:t>=g.t};}
  if(g.type==='kills')return {now:Math.min(g.n,G.stats.kills[0]),need:g.n,done:G.stats.kills[0]>=g.n};
  const now=[1,2].filter(s=>G.out[s]&&!G.bases[s].unused).length;
  return {now:Math.min(now,g.n),need:g.n,done:now>=g.n};
}
function missionCheck(dt,left){
  if(G.out[0])return finish(false,left[0]??-1,'Ваш штаб разрушен.');
  const g=G.mission.goal;
  if(g.type==='sites'||g.type==='kind'){
    const st=goalState();
    G.mission.held=st.now>=st.need?G.mission.held+dt:0;
  }
  if(goalState().done||left.length===1)return finish(true,0,`Задача выполнена: ${goalText(g)}.`);
}
/* кто из героев вернулся из боя (включая тех, кто сидит в транспорте) */
const allOwn=()=>G.units.filter(u=>u.side===0&&u.hp>0).flatMap(u=>[u,...(u.cargo||[])]);
/* победа: выжившие получают опыт, павшие уходят в список памяти, лучший боец становится героем.
   Поражение ничего не меняет: миссия переигрывается прежним составом. */
function settleMission(p,win){
  const H=CAMP().hero,res={alive:[],fallen:[],promoted:null};
  if(!win||G.mission.n!==p.done)return res;
  const units=allOwn();
  p.heroes=p.heroes.filter(h=>{
    const u=units.find(u=>u.hero===h.id);
    if(!u){p.fallen.push({name:h.name,mission:G.mission.name});res.fallen.push(h);return false;}
    h.xp=(u.xp||0)+H.winXp;h.battles++;res.alive.push(h);return true;
  });
  const best=units.filter(u=>!u.hero&&(u.xp||0)>=H.promoteXp&&['inf','veh'].includes(C.units[u.role].cat)&&!['engineer','truck'].includes(u.role)).sort((a,b)=>b.xp-a.xp)[0];
  if(best&&p.heroes.length<H.max){
    const keys=Object.keys(H.traits);
    res.promoted=newHero(p,best.role,keys[p.next%keys.length],best.xp);p.heroes.push(res.promoted);
  }
  p.done++;
  return res;
}
