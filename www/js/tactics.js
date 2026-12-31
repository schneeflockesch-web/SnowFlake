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

/* ---------- линия фронта 10.0 ---------- */
const FL=()=>C.frontline;
const sectorSite=i=>i<G.bases.length?G.bases[i]:G.outposts[i-G.bases.length];
const sectorAt=(x,y)=>MAP.sector[idx(Math.max(0,Math.min(MW-1,x|0)),Math.max(0,Math.min(MH-1,y|0)))];
/* общие грани сот разных участков: считаются один раз на карту */
function sectorLinks(){
  if(MAP.links)return MAP.links;const out=[];
  for(const h of MAP.hexes.values())for(const [dq,dr] of [[1,0],[0,1],[-1,1]]){
    const n=MAP.hexes.get((h.q+dq)+','+(h.r+dr));if(!n||n.site===h.site)continue;
    const mx=(h.x+n.x)/2,my=(h.y+n.y)/2,d=Math.hypot(n.x-h.x,n.y-h.y),px=-(n.y-h.y)/d*HEX/2,py=(n.x-h.x)/d*HEX/2;
    out.push({a:h.site,b:n.site,x1:mx-px,y1:my-py,x2:mx+px,y2:my+py});
  }
  return MAP.links=out;
}
const frontEdges=()=>sectorLinks().filter(l=>hostile(sectorSide(l.a),sectorSide(l.b)));
function frontSectors(s){
  const set=new Set();
  for(const l of frontEdges()){if(sectorSide(l.a)===s)set.add(l.a);if(sectorSide(l.b)===s)set.add(l.b);}
  return [...set];
}
const breachAt=(x,y)=>{const b=G.breach?.[sectorAt(x,y)];return b&&b.until>G.time?b:null;};
function frontDmg(o,bySide){const b=breachAt(o.x,o.y);return b&&b.by===bySide?FL().dmg:1;}
function frontSpeed(u){const b=breachAt(u.x,u.y);return !b?1:b.by===u.side?FL().speed:b.side===u.side?FL().slow:1;}
function pressureStep(){
  const F=FL(),press=G.press??={},front=new Set();
  for(const s of SIDES)if(!G.out[s])for(const i of frontSectors(s))front.add(i);
  for(const i in press)if(!front.has(+i)){press[i]=Math.max(0,press[i]-F.fall);if(!press[i])delete press[i];}
  const at=G.units.filter(u=>u.hp>0&&u.role!=='truck'&&u.role!=='engineer').map(u=>({u,i:sectorAt(u.x,u.y),v:unitStats(u.side,u.role).cost}));
  for(const i of front){
    const o=sectorSide(i),c=sectorSite(i);let def=0,atk=0;const by=[0,0,0];
    for(const k of at){
      if(k.i!==i&&Math.hypot(k.u.x-c.x,k.u.y-c.y)>F.near)continue;
      if(k.u.side===o)def+=k.v;else if(hostile(k.u.side,o)){atk+=k.v;by[k.u.side]+=k.v;}
    }
    for(const b of G.blds)if(b.side===o&&!b.ruined&&C.buildings[b.type].tower&&sectorAt(b.x,b.y)===i)def+=b.spent||0;
    const p=press[i]||0;
    press[i]=atk>=F.min&&atk>def*F.edge?Math.min(100,p+Math.min(F.riseMax,F.rise*atk/Math.max(def,50))):Math.max(0,p-F.fall);
    if(press[i]>=100){
      const side=by.indexOf(Math.max(...by));(G.breach??={})[i]={by:side,side:o,until:G.time+F.breach};press[i]=F.after;
      const where=c.name||'штаб';
      if(o===0){EV.toast(`Прорыв фронта у «${where}»!`);EV.alert(c.x,c.y);}else if(side===0)EV.toast(`Ваш прорыв у «${where}»!`);
      note(side,'plan',`Прорыв фронта у «${where}».`);
    }
    if(!press[i])delete press[i];
  }
}
/* резерв сам идёт на участок под давлением и возвращается, когда стихло */
function reserveStep(){
  const press=G.press||{};
  for(const s of SIDES){
    if(G.out[s])continue;
    const hot=frontSectors(s).filter(i=>(press[i]||0)>=FL().reserveAt).sort((a,b)=>press[b]-press[a])[0];
    const idle=u=>u.side===s&&u.hp>0&&u.tx===null&&!u.tgRef&&!u.chase&&!u.escort&&!u.board;
    if(s===0){
      for(const u of G.units){
        if(!u.reserve||!idle(u))continue;
        if(hot!==undefined){const c=sectorSite(hot);if(Math.hypot(u.x-c.x,u.y-c.y)>8){u.rh??=[u.x,u.y];order([u],c.x,c.y);}}
        else if(u.rh){const [x,y]=u.rh;delete u.rh;order([u],x,y);}
      }
    } else if(hot!==undefined&&G.time>=(G.ai[s].resT||0)){
      const c=sectorSite(hot),m=G.ai[s];
      const free=G.units.filter(u=>idle(u)&&(m.job[u.id]??'wait')==='wait'&&!['truck','engineer','recon'].includes(u.role)&&C.units[u.role].cat!=='sea'&&Math.hypot(u.x-c.x,u.y-c.y)>10).slice(0,6);
      if(free.length){m.resT=G.time+30;order(free,c.x,c.y);}
    }
  }
}
/* приказ всем своим на участке: держать, наступать, отойти в тыл */
const sectorUnits=i=>G.units.filter(u=>u.side===0&&u.hp>0&&!['truck','engineer'].includes(u.role)&&C.units[u.role].cat!=='sea'&&sectorAt(u.x,u.y)===i);
function sectorOrder(i,kind){
  const units=sectorUnits(i),c=sectorSite(i);if(!units.length)return 'на участке нет ваших войск';
  if(kind==='hold'){for(const u of units){u.tx=u.ty=u.chase=null;u.patrol=null;u.hold=true;}return '';}
  const sites=[...G.bases,...G.outposts];
  if(kind==='attack'){
    const foes=sites.map((p,j)=>j).filter(j=>hostile(0,sectorSide(j))).sort((a,b)=>Math.hypot(sectorSite(a).x-c.x,sectorSite(a).y-c.y)-Math.hypot(sectorSite(b).x-c.x,sectorSite(b).y-c.y));
    if(!foes.length)return 'наступать не на кого';
    const t=sectorSite(foes[0]);order(units,t.x,t.y);for(const u of units)u.push=G.time+FL().pushTime;return '';
  }
  const front=new Set(frontSectors(0));
  const rear=sites.map((p,j)=>j).filter(j=>j!==i&&sectorSide(j)===0&&!front.has(j)&&sectorSite(j).kind!=='bridge').sort((a,b)=>Math.hypot(sectorSite(a).x-c.x,sectorSite(a).y-c.y)-Math.hypot(sectorSite(b).x-c.x,sectorSite(b).y-c.y))[0]??0;
  const t=sectorSite(rear);order(units,t.x,t.y);return '';
}
function frontlineStep(dt){
  if((G.flT=(G.flT||0)-dt)>0)return;G.flT=1;
  if(!warOn())return;
  pressureStep();reserveStep();
}
