'use strict';
/* Тактика: укрытия, удары в борт и корму, подавление огнём, артиллерия по разведке. Без DOM. */
const TAC=BALANCE_CONFIG.tactics;
/* укрытие пехоты: берётся лучшее из того, что рядом (окоп считается отдельно и складывается) */
function coverOf(o){
  const x=o.x|0,y=o.y|0;if(!inMap(x,y))return {k:0,name:''};
  let k=0,name='';const take=(v,n)=>{if(v>k){k=v;name=n;}};
  if(MAP.tiles[idx(x,y)]===T.FOREST)take(C.terrain.forestCover,'лес');
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    if(!inMap(x+dx,y+dy))continue;const i=idx(x+dx,y+dy);
    if(MAP.tiles[i]===T.RUIN)take(TAC.cover.ruin,'развалины');
    else if(MAP.tiles[i]===T.ROCK)take(TAC.cover.rock,'скалы');
    else if(MAP.occ[i])take(TAC.cover.building,'за постройкой');
  }
  if(G.outposts.some(s=>(s.kind==='village'||s.kind==='town')&&Math.abs(s.x-o.x)<TAC.cover.homes&&Math.abs(s.y-o.y)<TAC.cover.homes))take(TAC.cover.building,'между домами');
  const bag=C.buildings.tbag;
  if(G.blds.some(b=>b.type==='tbag'&&!b.ruined&&b.build<=0&&Math.abs(b.x-o.x)<bag.radius&&Math.abs(b.y-o.y)<bag.radius&&(b.side===o.side||allied(o.side,b.side))))take(bag.cover,'мешки с песком');
  return {k,name};
}
/* откуда прилетело относительно носа машины */
function flankOf(o,src){
  const a=Math.atan2(src.y-o.y,src.x-o.x)-(o.a||0),d=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
  return d<TAC.flank.front?'front':d<TAC.flank.rear?'side':'rear';
}
const flankMul=(o,src,w)=>w==='art'||!o.role||C.units[o.role].type!=='tank'||!src||src.x===undefined?1:TAC.flank[flankOf(o,src)+'Mul'];
const pinned=u=>(u.sup||0)>=TAC.sup.pin;
/* пули и взрывы прижимают пехоту; сильно раненый под шквалом огня отходит сам */
function suppress(o,amount,src){
  if(!o.role||o.hp<=0||C.units[o.role].type!=='inf')return;
  if(o.aura>G.time)amount*=.5;
  if(inTrench(o))amount*=trenchMul(inTrench(o));
  o.sup=Math.min(1,(o.sup||0)+amount*(1-.2*rankOf(o)));
  if(o.sup<TAC.sup.panic||o.hp>o.max*TAC.sup.panicHp||o.hold||o.patrol||o.escort||o.board||o.guard||o.job||o.aura>G.time||G.time<(o.panicT||0)||inTrench(o)||!src)return;
  o.panicT=G.time+TAC.sup.panicCool;
  const a=Math.atan2(o.y-src.y,o.x-src.x);
  order([o],o.x+Math.cos(a)*TAC.sup.fall,o.y+Math.sin(a)*TAC.sup.fall);
  if(o.side===0)alertAt(o.x,o.y,'Бойцы не выдерживают огня и отходят');
}
const supOf=(src,w)=>src&&(src.role==='mg'||src.type==='tmg')?TAC.sup.mg:w==='mg'?TAC.sup.bullet:TAC.sup[w]||0;
/* артиллерия: видит ли цель кто-то из разведчиков стороны */
function spotted(side,o){
  if(o.flash>G.time)return true; /* стрелявшая батарея выдаёт себя вспышками */
  if(MAP.spotT!==G.time){MAP.spotT=G.time;MAP.spot=SIDES.map(()=>[]);for(const u of G.units)if(u.hp>0&&TAC.art.spotters.includes(u.role))MAP.spot[u.side].push(u);}
  return MAP.spot[side].some(u=>Math.hypot(u.x-o.x,u.y-o.y)<=C.units[u.role].sight+TAC.art.sight);
}
/* наземная артиллерия (миномёты, САУ, реактивные, батареи): бомбардировщики наводятся сами */
const isGunner=src=>src.role?C.units[src.role].type!=='air':!!(src.type&&C.buildings[src.type].tower);
