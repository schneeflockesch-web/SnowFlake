'use strict';
/* Хозяйство: топливо, еда и дерево, военно-промышленные и мирные объекты. */
const RES={food:{name:'еда',ico:'wheat'},fuel:{name:'топливо',ico:'fuel'},wood:{name:'дерево',ico:'log'}};
const R_KEYS=Object.keys(RES);
const unitRes=(s,role)=>{const u=C.units[role],c=unitStats(s,role).cost,E=C.res;
  if(role==='truck')return {};
  return u.type==='inf'?{food:Math.round(c*E.unitFood)}:{fuel:Math.round(c*(u.cat==='air'?E.airFuel:E.unitFuel))};};
/* скидка на дерево рядом с домостроительным комбинатом (tx, ty — место стройки) */
const woodCheap=(s,tx,ty)=>tx===undefined?0:G.blds.reduce((m,b)=>{if(b.side!==s||b.type!=='sawmill'||b.ruined||b.build>0)return m;const st=chainStep(b);return st?.cheap&&Math.hypot(b.tx-tx,b.ty-ty)<st.cheapR?Math.max(m,st.cheap):m;},0);
const bldRes=(s,type,tx,ty)=>{const d=C.buildings[type];return d.noWood?{}:{wood:Math.round(bldCost(s,type)*C.res.bldWood*(1-woodCheap(s,tx,ty)))};};
const resOf=s=>G.sides[s].res||(G.sides[s].res={...C.res.start});
const lacks=(s,need)=>R_KEYS.filter(k=>(need[k]||0)>resOf(s)[k]);
const hasRes=(s,need)=>!lacks(s,need).length;
function takeRes(s,need,mul=-1){const r=resOf(s);for(const k in need)r[k]+=need[k]*mul;}
const nearForest=(tx,ty)=>{for(let y=ty-6;y<=ty+7;y++)for(let x=tx-6;x<=tx+7;x++)if(inMap(x,y)&&MAP.tiles[idx(x,y)]===T.FOREST)return true;return false;};
/* ---------- цепочки развития: ферма, нефтебаза, лесопилка ---------- */
const CHAIN=BALANCE_CONFIG.chain;
const tierOf=b=>b.tier||0;
const chainStep=b=>BALANCE_CONFIG.chains[b.type]?.[tierOf(b)];
const nextStep=b=>BALANCE_CONFIG.chains[b.type]?.[tierOf(b)+1];
const chainCost=b=>{const n=nextStep(b);return Math.round(C.buildings[b.type].cost*mod(b.side,'cost')*n.cost);};
const engNear=b=>G.units.some(u=>u.side===b.side&&u.hp>0&&u.role==='engineer'&&Math.hypot(u.x-b.x,u.y-b.y)<CHAIN.engRange);
/* почему нельзя начать перестройку ('' — можно). ИИ не водит сапёра к стройке, ему это условие не нужно */
function chainLock(b){
  const n=nextStep(b);if(!n)return 'высшая ступень';
  if(b.ruined)return 'сначала восстановите';
  if(b.build>0)return 'ещё строится';
  if(b.work>0)return 'идёт перестройка';
  if(!hasTech(b.side,n.tech))return `нужно открытие «${NODES[n.tech].name}»`;
  if(n.eng&&b.side===0&&!engNear(b))return 'подведите сапёра к постройке';
  if(G.sides[b.side].money<chainCost(b))return 'не хватает припасов';
  if(resOf(b.side).wood<n.wood)return 'не хватает дерева';
  return '';
}
function startChain(b){
  if(chainLock(b))return false;
  const n=nextStep(b),c=chainCost(b);
  if(!pay(b.side,c))return false;
  takeRes(b.side,{wood:n.wood});b.spent+=c;b.work=b.workAll=n.time;EV.changed();return true;
}
/* лучшее значение поля среди работающих построек цепочки (бонусы не складываются) */
const chainBest=(s,type,key)=>G.blds.reduce((m,b)=>{if(b.side!==s||b.type!==type||b.ruined||b.build>0)return m;const v=chainStep(b)?.[key];return Array.isArray(v)?v:v&&!Array.isArray(m)?Math.max(m,v):m;},0);
const buildRate=s=>1+chainBest(s,'sawmill','speed')+chainBest(s,'house','speed');
/* деньги с рынков и налоги с жилья (в секунду) */
const marketSum=s=>ready(s).filter(b=>b.type==='market').reduce((a,b)=>a+C.buildings.market.income*(chainStep(b)?.inc||1),0)*(s>0?diff().income:1);
const taxSum=s=>ready(s).reduce((a,b)=>a+(b.type==='house'?(chainStep(b)?.tax||0)*growth(b.lv-1):(chainStep(b)?.money||0)+(warOn()&&chainStep(b)?.bonds||0)),0);
/* обмен ресурсов: курс даёт лучший из своих торговых центров */
const xchRate=s=>BALANCE_CONFIG.exchange.rates[chainBest(s,'market','xch')];
function exchange(s,k,dir){
  const r=xchRate(s),n=BALANCE_CONFIG.exchange.lot;if(!r||!R_KEYS.includes(k))return false;
  if(dir>0){if(!pay(s,r.buy))return false;resOf(s)[k]+=n;}
  else{if(resOf(s)[k]<n)return false;resOf(s)[k]-=n;G.sides[s].money+=r.sell;}
  EV.changed();return true;
}
const chainCap=s=>ready(s).reduce((a,b)=>a+(chainStep(b)?.cap||0),0);
function chainStepUp(b){
  const before=bldStats(b).hp;b.tier=tierOf(b)+1;b.work=0;b.hp+=bldStats(b).hp-before;
  note(b.side,'build',`Перестроено: ${bldName(b)}.`);
  if(b.side===0)EV.toast(`Готово: ${bldName(b)}`);
  EV.changed(true);
}
/* оружейные: прибавка к урону и предел растут со ступенью */
function armsBonus(mine){
  const sum=mine.filter(b=>b.type==='ammo').reduce((a,b)=>a+C.buildings.ammo.arms*growth(b.lv-1)*(chainStep(b)?.armsX||1),0);
  const cap=C.res.armsMax+mine.reduce((m,b)=>b.type==='ammo'?Math.max(m,chainStep(b)?.armsCap||0):m,0);
  return 1+Math.min(cap,sum);
}
/* лазарет: часть павших пехотинцев эвакуируют, и через время они возвращаются в строй */
function rescue(u){
  if(u.hero||C.units[u.role].type!=='inf')return false;
  let best=null,st=null;
  for(const b of G.blds){const s=chainStep(b);if(b.type==='hospital'&&b.side===u.side&&s?.save&&!b.ruined&&b.build<=0&&Math.hypot(b.x-u.x,b.y-u.y)<s.saveR&&(!st||s.save>st.save)){best=b;st=s;}}
  if(!best||Math.random()>=st.save)return false;
  (G.wounded??=[]).push({s:u.side,role:u.role,xp:(u.xp||0)+(st.vet||0),at:best.id,t:G.time+CHAIN.recover});return true;
}
function woundedStep(){
  for(let i=(G.wounded?.length||0)-1;i>=0;i--){
    const w=G.wounded[i];if(G.time<w.t)continue;G.wounded.splice(i,1);
    const b=G.blds.find(b=>b.id===w.at&&b.side===w.s&&!b.ruined);if(!b)continue;
    const p=snapRoad(b.x,b.y),u=spawnUnit(w.s,w.role,p.x,p.y);u.xp=w.xp;
    if(w.s===0)EV.toast('Боец вернулся из лазарета');EV.changed();
  }
}
/* каждый шаг боя: перестройка идёт (старая ступень продолжает работать), хабы кормят и заправляют */
function chainTick(dt,factor){
  for(const b of G.blds){
    if(!(b.work>0)||b.ruined||b.build>0)continue;
    b.work-=dt*factor(b.side)*(engNear(b)?2:1)*tm(b.side,'buildSpeed');
    if(b.work<=0)chainStepUp(b);
  }
}
function chainAura(){
  woundedStep();
  /* убежища, полевой ремонт у сборочных цехов и ополчение мегаполиса */
  for(const b of G.blds){const st=chainStep(b);if(!(st?.shelter||st?.mend||st?.militia)||b.ruined||b.build>0)continue;
    if(st.shelter||st.mend)for(const u of G.units){
      if(u.side!==b.side||u.hp<=0||u.hp>=u.max||Math.hypot(u.x-b.x,u.y-b.y)>8)continue;
      const inf=C.units[u.role].type==='inf';
      if(st.shelter&&inf)u.hp=Math.min(u.max,u.hp+u.max*st.shelter*.5);
      if(st.mend&&!inf&&C.units[u.role].cat==='veh')u.hp=Math.min(u.max,u.hp+u.max*st.mend*.5);}
    if(st.militia&&warOn()&&G.time>(b.militiaT||0)&&G.units.some(u=>u.hp>0&&hostile(b.side,u.side)&&C.units[u.role].type!=='air'&&Math.hypot(u.x-b.x,u.y-b.y)<10)){
      b.militiaT=G.time+180;const p=snapRoad(b.x,b.y);
      for(let i=0;i<st.militia;i++)spawnUnit(b.side,'rifle',p.x,p.y);
      if(b.side===0)EV.toast('Ополчение вышло на защиту города');EV.changed();}
  }
  /* морская база чинит корабли */
  for(const b of G.blds){const st=chainStep(b);if(!st?.shipHeal||b.ruined||b.build>0)continue;
    for(const u of G.units)if(u.side===b.side&&u.hp>0&&u.hp<u.max&&C.units[u.role].cat==='sea'&&Math.hypot(u.x-b.x,u.y-b.y)<st.waterR)u.hp=Math.min(u.max,u.hp+u.max*st.shipHeal*.5);}
  /* полевой ремонт: техника вне боя чинится где угодно */
  for(const s of SIDES){const f=chainBest(s,'repair','field');if(!f)continue;
    for(const u of G.units)if(u.side===s&&u.hp>0&&u.hp<u.max&&C.units[u.role].type!=='inf'&&G.time-(u.hit||-99)>CHAIN.fieldIdle)u.hp=Math.min(u.max,u.hp+u.max*f*.5);}
  for(const b of G.blds){
    const st=chainStep(b);if(!st?.upHp||b.ruined||b.build>0)continue;
    const r=C.buildings.repair.radius*st.reach;
    for(const u of G.units)if(u.side===b.side&&u.hp>0&&!u.mod&&C.units[u.role].type!=='inf'&&Math.hypot(u.x-b.x,u.y-b.y)<r){u.mod=1+st.upHp;u.max*=u.mod;u.hp*=u.mod;}
  }
  for(const b of G.blds){
    const st=chainStep(b);if(!st?.radius||b.ruined||b.build>0)continue;
    for(const u of G.units){
      if(u.side!==b.side||u.hp<=0||Math.hypot(u.x-b.x,u.y-b.y)>st.radius)continue;
      const d=C.units[u.role];
      if(b.type==='farm'){if(d.type==='inf')u.ration=G.time+CHAIN.ration;}
      else if(d.type==='air'){const tank=C.air.fuel*tm(u.side,'airFuel');if(u.fuel!==undefined){u.fuel=Math.min(tank,u.fuel+tank/C.air.refuel*.5);if(u.fuel>=tank*.9)u.rtb=false;}}
      else if(d.type!=='inf'&&d.cat!=='sea')u.fueled=G.time+CHAIN.fueled;
    }
  }
}
/* выпуск одной постройки в секунду */
function bldMake(b){
  const d=C.buildings[b.type];if(!d.make)return null;
  const g=(chainStep(b)?.make||1)*growth(b.lv-1)*(1+bv(b,'eff'))*(b.type==='sawmill'&&(b.forest??=nearForest(b.tx,b.ty))?C.res.forestBonus:1)*(placeSite(b)?C.haul.bonus:1),o={};
  for(const k in d.make)o[k]=d.make[k]*g;return o;
}
/* приход и расход в секунду */
function resRates(s){
  const E=C.res,make={...E.base},use={food:0,fuel:0,wood:0};
  for(const b of ready(s)){const m=bldMake(b);if(m)for(const k in m)make[k]+=m[k];}
  for(const o of G.outposts)if(o.owner===s&&!o.cut){const m=E.sites[o.kind];if(m)for(const k in m)make[k]+=m[k];const r5=siteStep(o).res;if(r5)for(const k in r5)make[k]+=r5[k];}
  if(s>0)for(const k in make)make[k]*=diff().income;
  for(const k in make)make[k]*=crisisMul(s,k);
  for(const u of units_of(s)){if(u.role==='truck')continue;C.units[u.role].type==='inf'?use.food+=E.eat:use.fuel+=E.burn;}
  return {make,use};
}
function ecoStep(dt){
  const tick=(G.ecoT=(G.ecoT||0)-dt)<=0;if(tick){G.ecoT=.5;chainAura();}
  for(const s of SIDES){
    if(G.out[s])continue;
    const side=G.sides[s];
    if(tick){
      const r=resOf(s),{make,use}=resRates(s),mine=ready(s);
      const far=storeRaw(s,mine);
      for(const k of R_KEYS)r[k]=Math.max(0,r[k]+(make[k]-far[k]-use[k])*.5);
      const hungry=r.food<=0&&use.food>make.food-far.food,dry=r.fuel<=0&&use.fuel>make.fuel-far.fuel;
      if(s===0){if(hungry&&!side.hungry)EV.toast('Еда кончилась: пехота бьёт слабее. Стройте фермы');if(dry&&!side.noFuel)EV.toast('Топливо кончилось: техника еле ползёт. Стройте нефтебазы');}
      side.hungry=hungry;side.noFuel=dry;
      side.arms=armsBonus(mine);
      side.vehArms=1+mine.reduce((m,b)=>Math.max(m,chainStep(b)?.vehArms||0),0);
      const count=t=>mine.filter(b=>b.type===t).length;
      side.money+=marketSum(s)*.5;
      side.sci+=mine.filter(b=>b.type==='school').map(b=>chainStep(b)?.sciX||1).sort((a,b)=>b-a).slice(0,3).reduce((a,x)=>a+x,0)*C.buildings.school.sci*.5;
      /* мастерские чинят технику рядом */
      for(const b of mine)if(b.type==='repair'){const d=C.buildings.repair,st=chainStep(b)||{fixX:1,reach:1};
        for(const u of G.units)if(u.side===s&&C.units[u.role].type!=='inf'&&u.hp<u.max&&Math.hypot(u.x-b.x,u.y-b.y)<d.radius*st.reach)u.hp=Math.min(u.max,u.hp+u.max*d.fix*st.fixX*.5*growth(b.lv-1));}
    }
  }
  if(tick)haulStep();
  /* горящая нефтебаза взрывается и задевает всех рядом */
  if(tick)for(const b of G.blds){
    if(b.type!=='oil'){continue;}
    if(!b.ruined){b.blown=false;continue;}
    if(b.blown)continue;b.blown=true;if(chainStep(b)?.safe)continue;
    EV.fx('boom',b.x,b.y,4);
    for(const u of G.units)if(C.units[u.role].type!=='air'&&Math.hypot(u.x-b.x,u.y-b.y)<4.5){u.hp-=C.buildings.oil.blast;u.hit=G.time;if(u.hp<=0){u.hp=0;G.stats.lost[u.side]++;}}
    if(b.side===0)EV.toast('Нефтебаза взорвалась!');
  }
}
const resChips=need=>R_KEYS.filter(k=>need[k]).map(k=>`${ico(RES[k].ico)}${need[k]}`).join('');

/* ---------- кредит и кризисы 10.4 ---------- */
const loansOf=s=>(G.sides[s].loans??=[]);
const debtOf=s=>loansOf(s).reduce((a,l)=>a+l.left+l.arrears,0);
const arrearsOf=s=>loansOf(s).reduce((a,l)=>a+l.arrears,0);
const loanPay=s=>loansOf(s).reduce((a,l)=>a+(l.left>0?l.pay:0),0);
const exchangeTop=s=>ready(s).some(b=>b.type==='market'&&tierOf(b)>=2);
const loanRate=(s,k)=>k.rate*(exchangeTop(s)?1-C.bank.exchange:1)*(1-chainBest(s,'market','credit'));
const loanDue=(s,k)=>Math.round(k.sum*(1+loanRate(s,k)));
function loanLock(s,id){
  const B=C.bank,side=G.sides[s];
  if(!B.loans.some(k=>k.id===id))return 'нет такого кредита';
  if(side.banUntil>G.time)return `банк не даёт ещё ${Math.ceil(side.banUntil-G.time)} с`;
  if(loansOf(s).length>=B.max)return `не больше ${B.max} кредитов сразу`;
  if(arrearsOf(s)>0)return 'сначала погасите просрочку';
  return '';
}
function takeLoan(s,id){
  const why=loanLock(s,id);if(why)return why;
  const k=C.bank.loans.find(k=>k.id===id),due=loanDue(s,k);
  loansOf(s).push({id,sum:k.sum,due,left:due,arrears:0,pay:due/k.term});
  G.sides[s].money+=k.sum;addStat(s,'loans');return '';
}
/* досрочно: половину ещё не набежавших процентов банк прощает */
function repayCost(l){const interest=(l.due-l.sum)*(l.left/l.due);return Math.ceil(l.left+l.arrears-interest*C.bank.earlyBack);}
function repayLoan(s,i){
  const l=loansOf(s)[i];if(!l)return 'кредит уже закрыт';
  const cost=repayCost(l);if(G.sides[s].money<cost)return `нужно ${cost}`;
  G.sides[s].money-=cost;loansOf(s).splice(i,1);return '';
}
function loanStep(s,dt){
  const side=G.sides[s],B=C.bank,list=loansOf(s);
  for(let i=0;i<list.length;i++){
    const l=list[i],now=Math.min(l.left,l.pay*dt);l.left-=now;l.arrears+=now;
    const paid=Math.max(0,Math.min(l.arrears,side.money));side.money-=paid;l.arrears-=paid;
    if(l.arrears<.01)l.arrears=0;
    if(l.arrears>l.sum*B.defaultAt&&!l.defaulted){
      l.defaulted=true;l.left+=l.left*B.penalty;side.banUntil=G.time+B.ban;
      for(const o of G.outposts)if(o.trust)o.trust[s]=Math.max(0,o.trust[s]-B.trust);
      note(s,'eco','Просрочка по кредиту: долг вырос, доверие упало.');
      if(s===0)EV.toast('Просрочка по кредиту: долг +10%, доверие населения упало, банк закрыт');
    }
    if(l.left<=0&&l.arrears<=0){list.splice(i--,1);if(s===0){EV.toast('Кредит выплачен');EV.changed(true);}}
  }
}
const crisisNow=()=>G.crisis&&G.time>=G.crisis.at&&G.time<G.crisis.until?C.crisis.list[G.crisis.k]:null;
const crisisHits=s=>crisisNow()&&!G.crisis.fixed[s];
function crisisMul(s,res){
  if(!G.crisis||!crisisHits(s))return 1;
  const k=crisisNow();if(k.res!==res)return 1;
  if(res==='food'&&chainBest(s,'farm','noFail')||res==='fuel'&&chainBest(s,'oil','noShort'))return 1;
  if(res==='inf'&&chainBest(s,'hospital','noFlu'))return 1;
  return res==='inf'&&ready(s).some(b=>b.type==='hospital')?1-(1-k.mul)*C.crisis.hospital:k.mul;
}
const debtMul=s=>G.sides[s].loans?.some(l=>l.arrears>1)?C.bank.arrearsIncome:1;
function fixCrisis(s){
  const c=G.crisis;if(!c||!crisisNow()||c.fixed[s])return 'кризиса нет';
  const k=C.crisis.list[c.k];if(G.sides[s].money<k.fix)return `нужно ${k.fix}`;
  G.sides[s].money-=k.fix;c.fixed[s]=true;addStat(s,'crises');return '';
}
function crisisStep(){
  const K=C.crisis;
  if(!warOn())return;
  G.crisisNext??=G.time+K.first;
  if(!G.crisis&&G.time>=G.crisisNext-K.warn){
    const keys=Object.keys(K.list).filter(k=>k!==G.crisisLast),k=keys[Math.random()*keys.length|0];
    G.crisis={k,at:G.time+K.warn,until:G.time+K.warn+K.time,fixed:{},on:false};
    EV.toast(`Через ${K.warn} с: ${K.list[k].name.toLowerCase()}. Копите припасы`);
  }
  const c=G.crisis;if(!c)return;
  if(!c.on&&G.time>=c.at){c.on=true;EV.toast(`${K.list[c.k].name}: ${K.list[c.k].hint}`);EV.changed(true);}
  if(G.time>=c.until){G.crisisLast=c.k;G.crisis=null;G.crisisNext=G.time+K.every;EV.toast('Кризис закончился');EV.changed(true);}
}
function bankStep(dt){
  crisisStep();
  for(const s of SIDES){
    if(G.out[s])continue;
    loanStep(s,dt);
    if(s>0){
      const side=G.sides[s],k=crisisNow();
      if(warOn()&&side.money<C.bank.aiMin&&!loansOf(s).length)takeLoan(s,'s');
      if(k&&!G.crisis.fixed[s]&&side.money>k.fix*2)fixCrisis(s);
    }
  }
}

/* ---------- сырьё 11.1: место постройки, местный запас и вывоз ---------- */
const isRaw=b=>b.type==='farm'||b.type==='oil'||b.type==='sawmill';
const rawKey=b=>Object.keys(C.buildings[b.type].make)[0];
/* свой объект рядом, дающий прибавку: деревня или город ферме, рудник или завод нефтебазе */
function placeSite(b){
  const kinds=C.haul.by[b.type];
  return kinds?G.outposts.find(o=>o.owner===b.side&&kinds.includes(o.kind)&&Math.hypot(o.x-b.x,o.y-b.y)<C.haul.bonusR):undefined;
}
const rawNear=b=>Math.hypot(G.bases[b.side].x-b.x,G.bases[b.side].y-b.y)<C.haul.near;
const storeCap=b=>Math.round(C.haul.cap*(chainStep(b)?.make||1)*(chainStep(b)?.storeX||1)*growth(b.lv-1));
const cartOf=b=>G.units.find(u=>u.id===b.cart&&u.hp>0&&u.goods);
function rawState(b){
  if(b.ruined)return 'разрушена';
  if(b.build>0)return 'строится';
  if(!rawNear(b)&&(b.store||0)>=storeCap(b))return 'склад полон, выпуск стоит';
  return 'работает';
}
/* выпуск дальних построек за полсекунды уходит на их склад, а не в общий запас; возвращает долю в секунду */
function storeRaw(s,mine){
  const far={food:0,fuel:0,wood:0};
  for(const b of mine){
    if(!isRaw(b)||rawNear(b))continue;
    const k=rawKey(b),v=bldMake(b)[k]*(s>0?diff().income:1)*crisisMul(s,k);
    far[k]+=v;b.store=Math.min(storeCap(b),(b.store||0)+v*.5);
  }
  return far;
}
function sendCart(b,force){
  if(b.ruined||b.build>0||rawNear(b)||cartOf(b)||(b.store||0)<(force?1:C.haul.lot))return false;
  if(G.units.filter(u=>u.side===b.side&&u.goods&&u.hp>0).length>=C.haul.max)return false;
  const p=snapRoad(b.x,b.y),u=spawnUnit(b.side,'truck',p.x,p.y);
  u.x=u.px=u.ax=p.x;u.y=u.py=u.ay=p.y;
  u.goods={k:rawKey(b),n:Math.floor(b.store)};u.cargo$=0;u.dest=-1;u.born=G.time;
  b.store-=u.goods.n;b.cart=u.id;
  const h=G.bases[b.side];order([u],h.x,h.y);return true;
}
function haulStep(){for(const s of SIDES)if(!G.out[s])for(const b of ready(s))if(isRaw(b))sendCart(b);}
/* перехваченный груз и разграбленный склад: половина достаётся напавшему */
function lootGoods(o,by){
  const g=o.goods||(o.store>=1&&{k:rawKey(o),n:o.store});
  if(!g||by==null||by<0||by===o.side)return;
  const got=Math.floor(g.n*C.haul.loot);resOf(by)[g.k]+=got;
  if(o.store)o.store=0;
  if(by===0&&got)EV.toast(`Захвачен груз: ${RES[g.k].name} +${got}`);
  else if(o.side===0)EV.toast(`Потерян груз: ${RES[g.k].name} ${Math.floor(g.n)}`);
}
