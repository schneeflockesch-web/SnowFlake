'use strict';
/* Дерево технологий без DOM: узлы, наука, эффекты, задания, исследования ИИ.
   Сочетание с бесконечной прокачкой: итог = база × уровень × фракция × штаб × (1 + сумма бонусов дерева).
   Бонусы дерева с одним ключом складываются между собой, с уровнями объекта — перемножаются. */
const TECH=BALANCE_CONFIG.tech;
const NODES={}, LOCKS={};
for(const [branch,b] of Object.entries(TECH.branches)){
  const trunk={};
  for(const [id,tier,col,icon,name,e,unlock,extra=[],need] of b.nodes){
    const req=[...extra];if(tier>1&&trunk[tier-1])req.unshift(trunk[tier-1]);
    if(!col)trunk[tier]=id;
    const type=unlock?'unlock':Object.keys(e).some(k=>TECH.mods[k])?'mod':'upgrade';
    NODES[id]={id,branch,tier,col,icon,name,e:e||{},unlock:unlock||[],req,need,type,
      cost:Math.round(TECH.cost.base*Math.pow(TECH.cost.growth,tier-1)*(col?TECH.cost.side:1)/5)*5};
    for(const u of unlock||[])LOCKS[u]=id;
  }
}
function effectText(n){
  const out=[];
  for(const u of n.unlock){const [k,id]=u.split(':');out.push('Открывает: '+(k==='unit'?C.units[id].role:C.buildings[id].name));}
  for(const [k,v] of Object.entries(n.e)){
    if(TECH.mods[k])out.push(TECH.mods[k]);
    else if(['infXp','navyCap','popCap','unitCap','truckMax','trenchMax'].includes(k))out.push(`+${v} ${TECH.keys[k]}`);
    else if(['vehRegen','airRepair','seaRegen','baseRegen','bldRegen'].includes(k))out.push(`${TECH.keys[k]}: ${Math.round(v*1000)/10}% HP в секунду`);
    else out.push(`+${Math.round(v*100)}% ${TECH.keys[k]}`);
  }
  return out;
}

/* ---------- сумма эффектов стороны (кэш не сохраняется) ---------- */
const techCache=new WeakMap();
function techOf(s){
  const side=G.sides[s];let c=techCache.get(side);
  if(!c||c.n!==(side.tech?.length||0)){
    c={n:side.tech?.length||0,e:{},has:new Set(side.tech||[])};
    for(const id of c.has)for(const [k,v] of Object.entries(NODES[id]?.e||{}))c.e[k]=(c.e[k]||0)+v;
    techCache.set(side,c);
  }
  return c;
}
const tv=(s,k)=>s>=0&&G.sides[s]?techOf(s).e[k]||0:0;
const tm=(s,k)=>1+tv(s,k);
const hasTech=(s,id)=>techOf(s).has.has(id);
const locked=(s,what)=>LOCKS[what]&&!hasTech(s,LOCKS[what])?NODES[LOCKS[what]]:null;
const lockText=n=>`Требуется технология «${n.name}»`;

/* ---------- открытие узлов ---------- */
function needText(s,n){
  if(!n.need)return '';
  const [type,lv,tier=0]=n.need;
  return G.blds.some(b=>b.side===s&&b.type===type&&!b.ruined&&b.build<=0&&b.lv>=lv&&(b.tier||0)>=tier)?'':`постройте «${tier?C.chains[type][tier].name:C.buildings[type].name}»${lv>1?' ур. '+lv:''}`;
}
/* open — открыт, ready — можно исследовать сейчас, avail — не хватает науки, lock — нет пререквизитов */
function nodeState(s,id){
  const n=NODES[id];
  if(hasTech(s,id))return 'open';
  if(n.req.some(r=>!hasTech(s,r))||needText(s,n))return 'lock';
  return G.sides[s].sci>=n.cost?'ready':'avail';
}
function researchNode(s,id){
  if(nodeState(s,id)!=='ready')return false;
  const side=G.sides[s],n=NODES[id],base=G.bases[s],was=tm(s,'baseHp');
  side.sci-=n.cost;side.sciSpent=(side.sciSpent||0)+n.cost;side.tech.push(id);
  applyTech(s,was,base);
  if(s)note(s,'plan',`Исследовали: ${n.name}.`);else note(0,'build',`Исследовано: ${n.name}.`);
  EV.changed(true);return true;
}
function applyTech(s,wasBase,base){
  const k=tm(s,'baseHp')/wasBase;if(k!==1){base.max*=k;base.hp*=k;}
  rescale(s);if(!s)updateVision();
}
/* сброс: часть науки возвращается, уже построенное и нанятое остаётся */
function resetTech(s){
  const side=G.sides[s];if(!side.tech.length)return 0;
  const back=Math.round((side.sciSpent||0)*TECH.refund),was=tm(s,'baseHp');
  side.sci+=back;side.sciSpent=0;side.tech=[];techCache.delete(side);
  applyTech(s,was,G.bases[s]);EV.changed(true);return back;
}

/* ---------- наука ---------- */
function gainSci(s,v){
  if(s<0||!G.sides[s]||G.out[s])return;
  G.sides[s].sci+=v*tm(s,'sciMul')*(s?TECH.science.ai[G.difficulty]:1);
}
const labRate=s=>{
  const labs=G.blds.filter(b=>b.side===s&&b.type==='lab'&&!b.ruined&&b.build<=0).sort((a,b)=>(b.tier||0)-(a.tier||0)).slice(0,TECH.science.maxLabs);
  return labs.reduce((a,b)=>a+TECH.science.lab*growth(b.lv-1)*(1+bv(b,'eff'))*(chainStep(b)?.sciX||1),0)*tm(s,'labOut');
};
const sciRate=s=>(TECH.science.passive+labRate(s))*tm(s,'sciMul')*(s?TECH.science.ai[G.difficulty]:1);
function sciCapture(o,s){
  o.sciBy??=[];
  const first=!o.sciBy[s];o.sciBy[s]=1;
  gainSci(s,TECH.science.capture*C.sites[o.kind].value*(first?1:TECH.science.recapture)/2);
}
const QUEST={
  cap3:s=>captures(s)>=3, cap10:s=>captures(s)>=10,
  lab:s=>ready(s).some(b=>b.type==='lab'), port:s=>ready(s).some(b=>b.type==='port'), airf:s=>ready(s).some(b=>b.type==='airfield'),
  tower3:s=>ready(s).filter(b=>C.buildings[b.type].tower).length>=3, plant2:s=>ready(s).filter(b=>b.type==='plant').length>=2,
  conv6:s=>G.stats.convoys[s]>=6, bridge:s=>owned(s,'bridge')>0, kill15:s=>G.stats.kills[s]>=15, kill60:s=>G.stats.kills[s]>=60,
  trench4:s=>G.trenches.length>=4&&G.units.some(u=>u.side===s&&u.role==='engineer')
};
const captures=s=>Object.values(G.stats.cap[s]).reduce((a,b)=>a+b,0);
function techStep(dt){
  for(const s of SIDES)if(!G.out[s])G.sides[s].sci+=sciRate(s)*dt;
  if(G.time<(MAP.techT||0)&&G.time>MAP.techT-3)return;
  MAP.techT=G.time+2;
  for(const s of SIDES){
    if(G.out[s])continue;
    const done=G.sides[s].quests;
    for(const [id,text,reward] of TECH.quests)if(!done.includes(id)&&QUEST[id](s)){
      done.push(id);gainSci(s,reward);
      if(!s)EV.toast(`Задание «${text}»: +${reward} науки`);
    }
  }
}
/* новые поля партии; в старых сохранениях открываем всё, чем сторона уже пользуется */
function techState(){
  G.pace??='normal';G.stage??=0;
  G.sides.forEach((side,s)=>{
    side.quests??=[];side.sciSpent??=0;
    if(side.tech)return;
    side.tech=[];side.sci??=TECH.science.start;
    if(G.time<=0)return;
    const grant=id=>{if(!id||side.tech.includes(id))return;NODES[id].req.forEach(grant);side.tech.push(id);};
    for(const u of G.units)if(u.side===s){grant(LOCKS['unit:'+u.role]);for(const c of u.cargo||[])grant(LOCKS['unit:'+c.role]);}
    for(const q of side.queue)grant(LOCKS['unit:'+q.role]);
    for(const b of G.blds)if(b.side===s)grant(LOCKS['bld:'+b.type]);
    side.sci+=150;
  });
}

/* ---------- темп партии ---------- */
const PACE=()=>C.pace[G.pace]||C.pace.normal;
/* 0 — подготовка, 1..3 — стадии войны */
function stageNo(){
  if(!warOn())return 0;
  const t=G.time-warStart(),p=PACE();
  return t<p.stage2?1:t<p.stage3?2:3;
}
function stageTick(){
  const n=stageNo();if(n===G.stage)return;
  G.stage=n;
  if(!n||G.pace!=='long')return;
  const [name]=C.pace.stages[n-1];
  note(0,'plan',`Стадия войны: ${name}.`);EV.toast(`Стадия ${n}: ${name}`);EV.changed(true);
}
const hqShield=()=>stageNo()<3?PACE().hqShield:1;

/* ---------- исследования ИИ: копит на самый полезный из доступных узлов ---------- */
function aiResearch(s){
  const side=G.sides[s],w=TECH.ai[side.style]||TECH.ai.assault,mem=G.ai[s];
  let best=null,bs=0;
  for(const id in NODES){
    const n=NODES[id],st=nodeState(s,id);
    if(st==='open'||st==='lock')continue;
    /* открытия войск и башен ценнее процентов; дорогие узлы — позже; сид разводит двух ИИ по разным путям */
    let v=(w[n.branch]||6)*(n.type==='unlock'?1.8:1)*(1+((G.seed+s*7+n.tier*3+n.branch.length*5)%5)*.08)/Math.pow(n.cost,.7);
    if(n.branch==='sea'&&!G.blds.some(b=>b.side===s&&b.type==='port'))v*=.6;
    if(G.difficulty==='hard'&&['inf','veh','air'].includes(n.branch))v*=1.2;
    if(v>bs){bs=v;best=n;}
  }
  mem.want=best?.id;
  if(best&&side.sci>=best.cost)researchNode(s,best.id);
}
