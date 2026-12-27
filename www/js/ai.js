'use strict';
/* Простой ИИ с приоритетами: оборона → снабжение и экономика → захват → наступление.
   side — за кого играет (в тестах управляет и стороной игрока). */
function aiPlace(s,type){
  const b=G.bases[s];
  const held=G.outposts.filter(o=>o.owner===s);
  const anchors=type==='port'?[b,...held]:type.startsWith('t')?[...held,b]:[b];
  anchors.sort((p,q)=>{const e=G.bases[1-s];return type.startsWith('t')?Math.hypot(p.x-e.x,p.y-e.y)-Math.hypot(q.x-e.x,q.y-e.y):0;});
  for(const a of anchors)for(let r=3;r<(type==='port'?26:12);r++)for(let k=0;k<r*6;k++){
    const an=k/(r*6)*6.283+r, x=Math.round(a.x+Math.cos(an)*r), y=Math.round(a.y+Math.sin(an)*r);
    if(!canPlace(s,type,x,y))return build(s,type,x,y);
  }
  return null;
}
function aiThink(s){
  const side=G.sides[s], e=economy(s), foe=1-s, mem=G.ai[s];
  const mine=G.blds.filter(b=>b.side===s), count=t=>mine.filter(b=>b.type===t).length;
  const units=G.units.filter(u=>u.side===s);
  const ruined=mine.find(b=>b.ruined); if(ruined)repairBld(ruined);
  /* 1. постройки по порядку */
  const plan=['barracks','house','factory','tmg','warehouse','port','barracks','tat','house','hospital','factory','tart','taa','warehouse','house'];
  const want={}; let next=null;
  for(const t of plan){want[t]=(want[t]||0)+1;if(count(t)<want[t]){next=t;break;}}
  if(e.use>e.prod-4&&count('warehouse')<6)next='warehouse';
  let saving=0;
  if(next){
    const c=bldCost(s,next);
    if(side.money>=c){if(!aiPlace(s,next)&&next==='port'&&side.money>600)aiPlace(s,'warehouse');}
    else if(count('barracks')&&units.length>=6)saving=c;
  }
  const up=mine.find(b=>!b.ruined&&b.build<=0&&((b.type==='factory'&&b.lv<3)||(b.type==='barracks'&&b.lv<2)));
  if(up&&units.length>=5){if(side.money>=bldUpCost(up))upgradeBld(up);else saving=Math.max(saving,bldUpCost(up));}
  /* 2. производство: подбор под состав противника */
  const enemy=G.units.filter(u=>u.side===foe);
  const tanks=enemy.filter(u=>C.units[u.role].type==='tank').length, air=enemy.some(u=>C.units[u.role].type==='air');
  if(air&&count('taa')<2)aiPlace(s,'taa');
  if(side.queue.length<3){
    const mix=['rifle','mg','tank','partisan','ski','at','apc','rifle','spec','heavy','tank','air'];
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
  /* 4. приказы */
  const home=G.bases[s];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const threats=[home,...G.outposts.filter(o=>o.owner===s)].filter(p=>enemy.some(u=>dist(u,p)<7));
  let free=units.filter(u=>u.tx===null&&!u.tgRef);
  if(threats.length){
    const t=threats[0]; const def=units.filter(u=>!u.tgRef).sort((a,b)=>dist(a,t)-dist(b,t)).slice(0,Math.max(5,enemy.filter(u=>dist(u,t)<9).length+3));
    order(def,t.x,t.y); free=free.filter(u=>!def.includes(u));
  }
  const d=s===1?diff():C.difficulty.medium;
  /* нейтральные объекты: ближайшие к своим владениям в первую очередь */
  const mine2=[home,...G.outposts.filter(o=>o.owner===s)];
  const reach=o=>Math.min(...mine2.map(p=>dist(p,o)));
  const neutral=G.outposts.filter(o=>o.owner===-1).map(o=>[reach(o),o]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
  let groups=s===1?diff().grab:3;
  for(const o of neutral){
    if(free.length<2||groups<=0)break;
    if(units.some(u=>(u.tx!==null&&Math.hypot(u.gx-o.x,u.gy-o.y)<3)||Math.hypot(u.x-o.x,u.y-o.y)<3)){groups--;continue;}
    const grp=free.sort((a,b)=>dist(a,o)-dist(b,o)).splice(0,3); order(grp,o.x,o.y); groups--;
  }
  if(G.time>d.firstAttack&&units.length>=d.attackAt&&G.time-mem.last>30){
    mem.last=G.time;
    const army=units.filter(u=>!u.tgRef);
    const posts=G.outposts.filter(o=>o.kind==='post');
    const targets=G.outposts.filter(o=>o.owner===foe||(o.owner===-1&&!neutral.length));
    const eb=G.bases[foe];
    if(!shielded(eb)&&(!posts.some(o=>o.owner!==s)||units.length>d.attackAt*2))targets.push(eb);
    targets.sort((a,b)=>reach(a)-reach(b));
    const t=targets[0]||posts.find(o=>o.owner!==s);
    if(t)order(army.slice(0,Math.ceil(army.length*.8)),t.x,t.y);
  } else if(free.length&&!neutral.length){
    const front=G.outposts.filter(o=>o.owner===s).sort((a,b)=>dist(a,G.bases[foe])-dist(b,G.bases[foe]))[0];
    if(front)order(free.filter(u=>dist(u,front)>5),front.x,front.y);
  }
}
