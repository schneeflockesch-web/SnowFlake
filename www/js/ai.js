'use strict';
/* Простой ИИ с приоритетами: оборона → снабжение и экономика → захват → наступление.
   side — за кого играет (в тестах управляет и стороной игрока). */
function aiPlace(s,type){
  const b=G.bases[s];
  const held=G.outposts.filter(o=>o.owner===s);
  const anchors=type==='port'?[b,...held]:type.startsWith('t')?[...held,b]:[b];
  anchors.sort((p,q)=>{const e=G.bases.find((b,i)=>i!==s&&!G.out[i])||b;return type.startsWith('t')?Math.hypot(p.x-e.x,p.y-e.y)-Math.hypot(q.x-e.x,q.y-e.y):0;});
  for(const a of anchors)for(let r=3;r<(type==='port'?26:12);r++)for(let k=0;k<r*6;k++){
    const an=k/(r*6)*6.283+r, x=Math.round(a.x+Math.cos(an)*r), y=Math.round(a.y+Math.sin(an)*r);
    if(!canPlace(s,type,x,y))return build(s,type,x,y);
  }
  return null;
}
function aiThink(s){
  const side=G.sides[s], e=economy(s), mem=G.ai[s];
  const mine=G.blds.filter(b=>b.side===s), count=t=>mine.filter(b=>b.type===t).length;
  const units=G.units.filter(u=>u.side===s&&!['truck','engineer','recon','gunboat','sub','lander','destroyer'].includes(u.role));
  const ruined=mine.find(b=>b.ruined); if(ruined)repairBld(ruined);
  /* 1. постройки по порядку; закрытые технологиями пропускаем */
  const plan=['barracks','farm','sawmill','house','plant','radar','bridgehead','lab','oil','factory','market','warehouse','plant','tmg','ammo','farm','airfield','barracks','lab','oil','port','tat','tbag','tmor','ttank','house','repair','hospital','factory','school','tart','plant','sawmill','taa','lab','warehouse','tfl','house'];
  const want={}; let next=null;
  for(const t of plan){if(locked(s,'bld:'+t))continue;want[t]=(want[t]||0)+1;if(count(t)<want[t]){next=t;break;}}
  if(e.use>e.prod-4&&count('plant')<6)next='plant';
  /* не хватает ресурса — сначала его добыча */
  const res=resOf(s);
  for(const [k,t] of [['wood','sawmill'],['food','farm'],['fuel','oil']])if(res[k]<90&&count(t)<3&&count('barracks')){next=t;break;}
  aiResearch(s);
  let saving=0;
  if(next){
    const c=bldCost(s,next);
    if(side.money>=c){if(!aiPlace(s,next)&&(next==='port'||next==='airfield'||next.startsWith('t')))aiPlace(s,'warehouse');}
    else if(count('barracks')&&units.length>=6)saving=c;
  }
  const up=mine.find(b=>!b.ruined&&b.build<=0&&((b.type==='factory'&&b.lv<3)||(b.type==='barracks'&&b.lv<2)));
  if(up&&units.length>=5){if(side.money>=bldUpCost(up))upgradeBld(up);else saving=Math.max(saving,bldUpCost(up));}
  const grow=mine.filter(b=>nextStep(b)&&b.build<=0&&!b.ruined&&!(b.work>0)).sort((a,b)=>tierOf(a)-tierOf(b))[0];
  if(grow&&units.length>=6&&side.money>=chainCost(grow)*1.3)startChain(grow);
  for(const k of R_KEYS)if(res[k]<60&&xchRate(s)&&side.money>xchRate(s).buy*3)exchange(s,k,1);
  aiEngineers(s);
  /* артиллерия ИИ бьёт по разведанным скоплениям */
  if(warOn()){const guns=G.units.filter(u=>u.side===s&&hasShells(u)&&u.shells>=4&&!u.barrage&&!u.tgRef&&u.tx===null);
    for(const g of guns){const foe=G.units.find(u=>hostile(s,u.side)&&C.units[u.role].type==='inf'&&canSee(s,u.x,u.y)&&Math.hypot(u.x-g.x,u.y-g.y)<unitStats(s,g.role).range*TAC.art.range);if(foe)barrage([g],foe.x,foe.y);}}
  /* 2. производство: подбор под состав противника */
  const enemy=G.units.filter(u=>hostile(s,u.side)&&canSee(s,u.x,u.y));
  const tanks=enemy.filter(u=>C.units[u.role].type==='tank').length, air=enemy.some(u=>C.units[u.role].type==='air');
  if(air&&count('taa')<2&&!locked(s,'bld:taa'))aiPlace(s,'taa');
  if(side.queue.length<3){
    const mix=['rifle','mg','tank','smg','partisan','medic','sniper','ski','officer','at','apc','flametank','spg','rifle','dog','spec','aacar','heavy','tank','mechanic','rocket','air','bomber','fighter'];
    if(tanks>2)mix.unshift('at','heavy','at');
    for(let i=0;i<mix.length;i++){
      const role=mix[(mem.wave+i)%mix.length];
      if(canProduce(s,role))continue;
      if(side.money-saving<unitStats(s,role).cost)continue;
      if(produce(s,role))mem.wave++;
      break;
    }
  }
  /* 3. излишки — в улучшения */
  if(side.money>1200){
    const keys=Object.keys(C.research), k=keys[mem.wave%keys.length];
    if(side.money>researchCost(s,k)*2)upgradeResearch(s,k);
    const o=G.outposts.find(o=>o.owner===s&&o.lv<1+G.day*.75); if(o)upgradeFort(o,s);
  }
  if(G.pace==='long')aiFortify(s,count,saving,mem);
  aiForces(s);
  command(s,units,enemy,mem);
}
/* долгая партия: ИИ строит линию обороны, а не только копит армию для удара */
function aiFortify(s,count,saving,mem){
  if(!warOn()&&phaseNo()<2||G.time<(mem.fortT||0))return;
  const types=['tmg','tat','tart','tfl','taa','tmor','ttank'].filter(t=>!locked(s,'bld:'+t));
  const have=types.reduce((a,t)=>a+count(t),0);
  if(have>=2+2*Math.max(1,stageNo())||!types.length)return;
  const type=types[(have+s)%types.length];
  if(G.sides[s].money-saving<bldCost(s,type)+250)return;
  mem.fortT=G.time+45;aiPlace(s,type);
}
/* рейд: небольшой быстрый отряд охотится за конвоями и тылом противника */
function aiRaid(s,units,enemy,mem,free,take){
  const cfg=C.pace.raid;
  let grp=units.filter(u=>mem.job[u.id]==='raid');
  if(grp.length){
    take(grp);
    if(G.time>mem.raidEnd){for(const u of grp)mem.job[u.id]='wait';mem.raidT=G.time+cfg.every*(s&&typeof temperOf==='function'?temperOf(s).raid:1);return;}
    const c=grp[0],truck=enemy.filter(u=>u.role==='truck'&&Math.hypot(u.x-c.x,u.y-c.y)<28)[0];
    const lag=grp.filter(u=>!u.tgRef&&u.tx===null);
    const goal=truck||mem.raidGoal;if(goal&&(truck?grp.filter(u=>!u.tgRef):lag).length)order(truck?grp.filter(u=>!u.tgRef):lag,goal.x,goal.y);
    return;
  }
  if(!warOn()||G.time<(mem.raidT??warStart()+60+s*25))return;
  grp=free().filter(u=>['ski','partisan','apc','rifle'].includes(u.role)).sort((a,b)=>C.units[b.role].speed-C.units[a.role].speed).slice(0,cfg.size);
  if(grp.length<2)return;
  const home=G.bases[s];
  const prey=G.outposts.filter(o=>hostile(s,o.owner)&&!spares(s,o.owner)&&['mine','factory','village','post'].includes(o.kind))
    .sort((a,b)=>Math.hypot(a.x-home.x,a.y-home.y)-Math.hypot(b.x-home.x,b.y-home.y))[mem.wave%3]||null;
  if(!prey)return;
  take(grp);for(const u of grp)mem.job[u.id]='raid';
  mem.raidGoal={x:prey.x,y:prey.y};mem.raidEnd=G.time+100;order(grp,prey.x,prey.y);
  note(s,'plan',`Рейд: лёгкий отряд идёт в тыл к объекту «${prey.name}» за конвоями.`);
  if(prey.owner===0&&tv(0,'spy'))EV.toast(`Радиоперехват: рейд на «${prey.name}»`);
}
/* ---------- стратегия: оборона → захват → удержание → наступление ---------- */
const SITE_NAME=o=>o.base?'штаб противника «'+fac(o.side).name+'»':siteTitle(o);
const power=list=>list.reduce((a,u)=>a+unitStats(u.side,u.role).cost*u.hp/u.max,0);
function command(s,units,enemy,mem){
  const d=s?diff():C.difficulty.medium, st=C.styles[G.sides[s].style], home=G.bases[s];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const mine=G.outposts.filter(o=>o.owner===s), sites=G.outposts;
  const foes=SIDES.filter(i=>!G.out[i]&&hostile(s,i)&&!spares(s,i));
  const value=o=>o.base?10:o.capital?8:C.sites[o.kind].value;
  const alive=new Set(units.map(u=>u.id));
  for(const id in mem.job)if(!alive.has(+id))delete mem.job[id];
  const job=u=>mem.job[u.id], idle=u=>u.tx===null&&!u.tgRef;
  const send=(grp,target,tag,why)=>{
    if(!grp.length)return;
    for(const u of grp)mem.job[u.id]=tag;
    const i=sites.indexOf(target);if(i>=0)mem.why[i]=why;
    order(grp,target.x,target.y);
  };
  const say=text=>{mem.said=mem.said||{};if(G.time-(mem.said[text]??-999)>150){mem.said[text]=G.time;note(s,'plan',text);}};
  const nearest=(t,list)=>list.sort((a,b)=>dist(a,t)-dist(b,t));
  const taken=new Set();
  const free=()=>units.filter(u=>!taken.has(u)&&!u.tgRef&&(!job(u)||job(u)==='wait'||(idle(u)&&!job(u).startsWith('g:')&&job(u)!=='op'&&job(u)!=='raid')));
  const take=grp=>{grp.forEach(u=>taken.add(u));return grp;};
  const long=G.pace==='long',stage=stageNo(),tempo=C.pace.ops[Math.max(0,stage-1)];
  const temper=s&&typeof temperOf==='function'?temperOf(s):{ratio:1,guard:0,raid:1};
  const guard=st.guard+(long?1:0)+temper.guard;

  /* 1. оборона: штаб и самые ценные объекты под ударом */
  const threats=[home,...mine].map(p=>({p,foe:enemy.filter(u=>dist(u,p)<10)})).filter(t=>t.foe.length)
    .sort((a,b)=>(b.p.base?100:value(b.p))-(a.p.base?100:value(a.p))).slice(0,2);
  for(const t of threats){
    const need=power(t.foe)*(t.p.base?1.5:1.1)+100;
    if(!t.p.base&&need>power(units)*.7)continue;            // безнадёжный бой не принимаем
    const grp=[];let got=0;
    for(const u of nearest(t.p,units.filter(u=>!taken.has(u)&&(t.p.base||dist(u,t.p)<60)))){if(got>=need)break;grp.push(u);got+=unitStats(s,u.role).cost;}
    take(grp);send(grp.filter(u=>!u.tgRef&&dist(u,t.p)>4),t.p,'d',`отбить нападение`);
    if(t.p.base||value(t.p)>=4)say(`Оборона: ${t.p.base?'свой штаб':siteTitle(t.p)} под ударом, отправлены силы на защиту.`);
  }
  /* 2. удержание: гарнизоны на мостах и ценных объектах у границы */
  const enemyPoints=[...sites.filter(o=>hostile(s,o.owner)),...foes.map(i=>G.bases[i])];
  const front=o=>Math.min(999,...enemyPoints.map(p=>dist(p,o)));
  const holds=mine.filter(o=>o.kind==='bridge'||o.capital||value(o)>=4&&front(o)<55)
    .sort((a,b)=>value(b)-front(b)/20-(value(a)-front(a)/20)).slice(0,Math.min(guard,Math.floor(units.length/6)));
  for(const o of holds){
    const tag='g:'+sites.indexOf(o),have=units.filter(u=>job(u)===tag);
    take(have);
    const add=take(nearest(o,free()).slice(0,Math.max(0,guard-have.length)));
    if(add.length){send(add,o,tag,`удержать ${o.kind==='bridge'?'переправу':'важный объект'}`);if(o.kind==='bridge')say(`Удержание: поставлена охрана — ${siteTitle(o)}, чтобы враг не переправился.`);}
  }
  for(const u of units)if(job(u)?.startsWith('g:')&&!holds.includes(sites[+job(u).slice(2)]))delete mem.job[u.id];

  /* 3. захват свободных объектов: ценные и близкие раньше */
  const reach=o=>Math.min(dist(home,o),...mine.map(p=>dist(p,o)));
  const neutral=sites.filter(o=>o.owner<0).map(o=>[value(o)/(reach(o)+12)**1.3,o]).sort((a,b)=>b[0]-a[0]).map(a=>a[1]);
  const squads=(s?d.grab:2)+(G.time<300?1:0);let busy=0;
  for(const o of neutral){
    if(busy>=squads)break;
    const tag='e:'+sites.indexOf(o),have=units.filter(u=>job(u)===tag&&!idle(u));
    if(have.length){take(have);busy++;continue;}
    const grp=take(nearest(o,free()).slice(0,st.squad));
    if(grp.length<2){grp.forEach(u=>taken.delete(u));break;}
    send(grp,o,tag,C.sites[o.kind].why);busy++;
  }

  if(long)aiRaid(s,units,enemy,mem,free,take);

  /* 4. наступление: одна операция с целью, сбором и отходом */
  if(!mem.op){
    const least=long?Math.min(d.attackAt,5+stage*3):d.attackAt;
    if(!warOn()||G.time<warStart()+d.firstAttack/5||G.time<mem.cool||units.length<least)return rest(s,units,free(),holds,front,send);
    const score=i=>sites.filter(o=>o.owner===i).length;
    const leader=[...foes].sort((a,b)=>score(b)-score(a))[0];
    const targets=sites.filter(o=>hostile(s,o.owner)&&!spares(s,o.owner));
    if(!foes.length)return rest(s,units,free(),holds,front,send);
    for(const i of foes)if(long?stage>=3&&(score(i)<=14||G.time>warStart()+C.pace.long.stage3+300||power(units)>1.6*power(G.units.filter(u=>u.side===i))+500):score(i)<=10||G.time>warStart()+900||power(units)>1.6*power(G.units.filter(u=>u.side===i))+500)targets.push(G.bases[i]);
    let best=null,bs=0;
    for(const t of targets){
      const who=t.base?t.side:t.owner, def=power(enemy.filter(u=>u.side===who&&dist(u,t)<14));
      const v=value(t)*(long&&stage===2&&['factory','mine','bridge'].includes(t.kind)?1.5:1)*(who===leader?1.5:1)*(G.dom&&who===G.dom.s?3:1)/(reach(t)+20)/(1+def/700);
      if(v>bs){bs=v;best=t;}
    }
    if(!best)return rest(s,units,free(),holds,front,send);
    const who=best.base?best.side:best.owner;
    const reason=G.dom&&who===G.dom.s?'не дать врагу победить удержанием':best.base?'добить противника и вывести его из войны':who===leader?`ослабить самого сильного: ${C.sites[best.kind].why}`:C.sites[best.kind].why;
    const start=nearest(best,[home,...mine]).find(p=>dist(p,best)>14)||home;
    mem.op={site:best.base?-1-best.side:sites.indexOf(best),x:start.x,y:start.y,stage:'gather',since:G.time,from:0,reason};
    note(s,'plan',`Наступление: цель — ${SITE_NAME(best)}. Зачем: ${reason}. Сбор у ${start.base?'своего штаба':siteTitle(start)}.`);
    if(long&&who===0)EV.toast(tv(0,'spy')?`Радиоперехват: ${fac(s).name} готовят удар — ${best.base?'ваш штаб':'«'+best.name+'»'}`:`Разведка: ${fac(s).name} стягивают войска для наступления`);
  }
  const op=mem.op, target=op.site<0?G.bases[-1-op.site]:sites[op.site];
  const end=(text,cool)=>{for(const u of units)if(job(u)==='op')delete mem.job[u.id];mem.op=null;mem.cool=G.time+(long?Math.max(cool,tempo.cool):cool);if(text)note(s,'plan',text);};
  const who=target.base?target.side:target.owner;
  if(who>=0&&who!==s&&!hostile(s,who))return end('Операция свёрнута: заключён договор.',20);
  if(target.base?G.out[target.side]:target.owner===s)return end(`Операция удалась: ${target.base?'штаб противника взят':siteTitle(target)+' под контролем'}.`,20);
  let army=units.filter(u=>job(u)==='op');
  const join=free().slice(0,Math.max(0,Math.ceil(units.length*(long?tempo.share:.75))-army.length));take(join);
  for(const u of join)mem.job[u.id]='op';
  army=army.concat(join);
  if(op.stage==='gather'){
    const point={x:op.x,y:op.y};
    if(join.length)order(join,point.x,point.y);
    const ready=army.filter(u=>dist(u,point)<9);
    const def=power(enemy.filter(u=>dist(u,target)<14));
    const wait=long?tempo.gather:0;
    if(ready.length>=Math.min(d.attackAt,army.length)*.7&&power(ready)>=st.ratio*temper.ratio*def+300&&G.time-op.since>=wait||G.time-op.since>Math.max(75,wait+45)){
      if(army.length<(long?4:6))return end('Операция отменена: собралось слишком мало войск.',30);
      op.stage='go';op.from=power(army);send(army,target,'op',op.reason);
      note(s,'plan',`Выступаем: ${army.length} бойцов и машин идут на ${SITE_NAME(target)}.`);
    }
  } else {
    if(power(army)<op.from*.35||G.time-op.since>260){send(army,home,'wait','отход');return end(`Отход: потери слишком велики, цель «${target.base?'штаб':target.name}» пока не взять.`,45);}
    const lag=army.filter(u=>idle(u)&&dist(u,target)>5);if(lag.length)order(lag,target.x,target.y);
  }
}
/* свободные войска ждут на передовом объекте, а не толпятся у штаба */
function rest(s,units,free,holds,front,send){
  const idle=free.filter(u=>u.tx===null);if(idle.length<4)return;
  const post=G.outposts.filter(o=>o.owner===s).sort((a,b)=>front(a)-front(b))[0];
  if(post)send(idle.filter(u=>Math.hypot(u.x-post.x,u.y-post.y)>8),post,'wait','собрать резерв на передовой');
}
