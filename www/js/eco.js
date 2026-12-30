'use strict';
/* Хозяйство: топливо, еда и дерево, военно-промышленные и мирные объекты. */
const RES={food:{name:'еда',ico:'wheat'},fuel:{name:'топливо',ico:'fuel'},wood:{name:'дерево',ico:'log'}};
const R_KEYS=Object.keys(RES);
const unitRes=(s,role)=>{const u=C.units[role],c=unitStats(s,role).cost,E=C.res;
  if(role==='truck')return {};
  return u.type==='inf'?{food:Math.round(c*E.unitFood)}:{fuel:Math.round(c*(u.cat==='air'?E.airFuel:E.unitFuel))};};
const bldRes=(s,type)=>{const d=C.buildings[type];return d.noWood?{}:{wood:Math.round(bldCost(s,type)*C.res.bldWood)};};
const resOf=s=>G.sides[s].res||(G.sides[s].res={...C.res.start});
const lacks=(s,need)=>R_KEYS.filter(k=>(need[k]||0)>resOf(s)[k]);
const hasRes=(s,need)=>!lacks(s,need).length;
function takeRes(s,need,mul=-1){const r=resOf(s);for(const k in need)r[k]=Math.min(C.res.cap,r[k]+need[k]*mul);}
const nearForest=(tx,ty)=>{for(let y=ty-6;y<=ty+7;y++)for(let x=tx-6;x<=tx+7;x++)if(inMap(x,y)&&MAP.tiles[idx(x,y)]===T.FOREST)return true;return false;};
/* выпуск одной постройки в секунду */
function bldMake(b){
  const d=C.buildings[b.type];if(!d.make)return null;
  const g=growth(b.lv-1)*(1+bv(b,'eff'))*(b.type==='sawmill'&&(b.forest??=nearForest(b.tx,b.ty))?C.res.forestBonus:1),o={};
  for(const k in d.make)o[k]=d.make[k]*g;return o;
}
/* приход и расход в секунду */
function resRates(s){
  const E=C.res,make={...E.base},use={food:0,fuel:0,wood:0};
  for(const b of ready(s)){const m=bldMake(b);if(m)for(const k in m)make[k]+=m[k];}
  for(const o of G.outposts)if(o.owner===s&&!o.cut){const m=E.sites[o.kind];if(m)for(const k in m)make[k]+=m[k];}
  if(s>0)for(const k in make)make[k]*=diff().income;
  for(const u of units_of(s)){if(u.role==='truck')continue;C.units[u.role].type==='inf'?use.food+=E.eat:use.fuel+=E.burn;}
  return {make,use};
}
function ecoStep(dt){
  const tick=(G.ecoT=(G.ecoT||0)-dt)<=0;if(tick)G.ecoT=.5;
  for(const s of SIDES){
    if(G.out[s])continue;
    const side=G.sides[s];
    if(tick){
      const r=resOf(s),{make,use}=resRates(s),mine=ready(s);
      for(const k of R_KEYS)r[k]=Math.max(0,Math.min(C.res.cap,r[k]+(make[k]-use[k])*.5));
      const hungry=r.food<=0&&use.food>make.food,dry=r.fuel<=0&&use.fuel>make.fuel;
      if(s===0){if(hungry&&!side.hungry)EV.toast('Еда кончилась: пехота бьёт слабее. Стройте фермы');if(dry&&!side.noFuel)EV.toast('Топливо кончилось: техника еле ползёт. Стройте нефтебазы');}
      side.hungry=hungry;side.noFuel=dry;
      const arms=mine.filter(b=>b.type==='ammo').reduce((a,b)=>a+C.buildings.ammo.arms*growth(b.lv-1),0);
      side.arms=1+Math.min(C.res.armsMax,arms);
      const count=t=>mine.filter(b=>b.type===t).length;
      side.money+=count('market')*C.buildings.market.income*.5*(s>0?diff().income:1);
      side.sci+=Math.min(3,count('school'))*C.buildings.school.sci*.5;
      /* мастерские чинят технику рядом */
      for(const b of mine)if(b.type==='repair'){const d=C.buildings.repair;
        for(const u of G.units)if(u.side===s&&C.units[u.role].type!=='inf'&&u.hp<u.max&&Math.hypot(u.x-b.x,u.y-b.y)<d.radius)u.hp=Math.min(u.max,u.hp+u.max*d.fix*.5*growth(b.lv-1));}
    }
  }
  /* горящая нефтебаза взрывается и задевает всех рядом */
  if(tick)for(const b of G.blds){
    if(b.type!=='oil'){continue;}
    if(!b.ruined){b.blown=false;continue;}
    if(b.blown)continue;b.blown=true;
    EV.fx('boom',b.x,b.y,4);
    for(const u of G.units)if(C.units[u.role].type!=='air'&&Math.hypot(u.x-b.x,u.y-b.y)<4.5){u.hp-=C.buildings.oil.blast;u.hit=G.time;if(u.hp<=0){u.hp=0;G.stats.lost[u.side]++;}}
    if(b.side===0)EV.toast('Нефтебаза взорвалась!');
  }
}
const resChips=need=>R_KEYS.filter(k=>need[k]).map(k=>`${ico(RES[k].ico)}${need[k]}`).join('');
