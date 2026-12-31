'use strict';
/* Зима и снабжение: мороз и костры, тонкий лёд под техникой, отрезанные объекты и котлы. Без DOM. */
const WIN=BALANCE_CONFIG.winter;
/* ---------- мороз ---------- */
const coldTime=()=>isNight();
function warmSpot(u){
  const h=G.bases[u.side];
  if(Math.hypot(u.x-h.x,u.y-h.y)<WIN.cold.hq)return true;
  if(inTrench(u))return true;
  if(G.blds.some(b=>b.side===u.side&&!b.ruined&&Math.abs(b.x-u.x)<WIN.cold.warm&&Math.abs(b.y-u.y)<WIN.cold.warm))return true;
  return G.outposts.some(o=>o.owner===u.side&&o.kind!=='bridge'&&Math.abs(o.x-u.x)<WIN.cold.warm&&Math.abs(o.y-u.y)<WIN.cold.warm);
}
const frozen=u=>(u.cold||0)>=1;
/* раз в секунду: стоящая пехота греется у костра (тратит дерево), на марше в мороз коченеет */
function coldStep(){
  const night=coldTime(),res=SIDES.map(resOf);
  for(const u of G.units){
    if(u.hp<=0||C.units[u.role].type!=='inf')continue;
    const cold=warOn()&&(night||inBlizzard(u.x,u.y));
    u.fire=false;
    let warm=cold&&warmSpot(u);
    if(cold&&!warm&&u.tx===null&&!u.chase&&res[u.side].wood>=WIN.cold.wood){res[u.side].wood-=WIN.cold.wood;warm=u.fire=true;}
    if(cold&&!warm)u.cold=Math.min(1,(u.cold||0)+(u.role==='ski'||u.role==='partisan'?.5:1)*(u.ration>G.time?.5:1)/WIN.cold.freeze);
    else u.cold=Math.max(0,(u.cold||0)-1/WIN.cold.thaw);
    if(frozen(u)&&u.hp>u.max*WIN.cold.floor)u.hp=Math.max(u.max*WIN.cold.floor,u.hp-u.max*WIN.cold.hurt);
  }
}
/* ---------- тонкий лёд ---------- */
const iceWeight=u=>{const d=C.units[u.role];return d.type==='inf'||d.type==='air'||d.cat==='sea'?0:u.role==='heavy'?WIN.ice.heavy:u.role==='tank'||u.role==='spg'||u.role==='flametank'?WIN.ice.tank:WIN.ice.light;};
const onIceRoad=u=>inMap(u.x|0,u.y|0)&&MAP.tiles[idx(u.x|0,u.y|0)]===T.ICEROAD;
function breakIce(x,y){
  const cells=[];
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
    const cx=(x|0)+dx,cy=(y|0)+dy;if(!inMap(cx,cy)||Math.hypot(dx,dy)>WIN.ice.hole)continue;
    const i=idx(cx,cy),t=MAP.tiles[i];if(t!==T.ICEROAD&&t!==T.ICE)continue;
    cells.push([i,t]);MAP.tiles[i]=T.WATER;
  }
  if(!cells.length)return 0;
  let n=0;
  for(const u of G.units)if(u.hp>0&&iceWeight(u)+(C.units[u.role].type==='inf'?1:0)&&cells.some(([i])=>i===idx(u.x|0,u.y|0))){u.hp=0;G.stats.lost[u.side]++;n++;}
  (G.holes??=[]).push({x,y,t:G.time+WIN.ice.freeze,cells});
  G.ice=(G.ice||[]).filter(w=>!cells.some(([i])=>i===w.i));
  MAP.fields.clear();buildRoads();
  EV.fx('hit',x,y,2.2);EV.terrain();
  if(canSee(0,x,y)){EV.toast(n?`Лёд проломился! Утонуло: ${n}`:'Лёд проломился: переправы здесь пока нет');alertAt(x,y,'Лёд проломился');}
  return cells.length;
}
function iceStep(){
  /* проруби замерзают обратно */
  for(let k=(G.holes?.length||0)-1;k>=0;k--){
    const h=G.holes[k];if(G.time<h.t)continue;
    for(const [i,t] of h.cells)MAP.tiles[i]=t;
    G.holes.splice(k,1);MAP.fields.clear();buildRoads();EV.terrain();
  }
  const heavy=G.units.filter(u=>u.hp>0&&iceWeight(u)&&onIceRoad(u));
  for(const u of heavy){
    if(u.hp<=0)continue;
    /* колонна: слишком много веса в одном месте */
    const load=heavy.reduce((a,v)=>a+(v.hp>0&&Math.hypot(v.x-u.x,v.y-u.y)<WIN.ice.near?iceWeight(v):0),0);
    if(load>=WIN.ice.column){breakIce(u.x,u.y);continue;}
    /* износ: каждый проезд по новой клетке оставляет трещину */
    const cell=idx(u.x|0,u.y|0);
    if(u.cell===cell)continue;u.cell=cell;
    let w=(G.ice??=[]).find(w=>w.i===cell);if(!w)G.ice.push(w={i:cell,v:0});
    if((w.v+=iceWeight(u))>=WIN.ice.wear)breakIce(u.x,u.y);
  }
}
/* ---------- снабжение по дорогам и котлы ---------- */
/* дорога перекрыта, только если клетка в глубине чужой земли: задеть границу краем можно */
function deep(x,y,s){
  const o=sectorOwner(x,y);if(o<0||o===s||allied(s,o))return false;
  return [[WIN.pocket.depth,0],[-WIN.pocket.depth,0],[0,WIN.pocket.depth],[0,-WIN.pocket.depth]].every(([dx,dy])=>!inMap(x+dx,y+dy)||sectorOwner(x+dx,y+dy)===o);
}
/* клетки дорог, связанные со штабом стороны; чужая земля перекрывает путь */
function reachRoads(s,deny){
  const h=G.bases[s],seen=new Uint8Array(N),q=[],start=MAP.road[idx(h.x|0,h.y|0)];
  if(start<0)return seen;seen[start]=1;q.push(start);
  for(let n=0;n<q.length;n++){
    const i=q[n],x=i%MW,y=(i/MW)|0;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      const a=x+dx,b=y+dy;if(!inMap(a,b))continue;const j=idx(a,b);if(seen[j]||!isRoad(j))continue;
      if(deny&&deep(a,b,s))continue;
      seen[j]=1;q.push(j);
    }
  }
  return seen;
}
/* отрезано то, до чего дорога есть, но вся она идёт через чужую землю */
function updateLinks(){
  MAP.link=SIDES.map(s=>({open:reachRoads(s,false),own:reachRoads(s,true)}));
}
function isCut(s,x,y){
  const l=MAP.link?.[s],i=MAP.road[idx(x|0,y|0)];
  return !!l&&i>=0&&!!l.open[i]&&!l.own[i];
}
function pocketStep(){
  if(!warOn()){for(const o of G.outposts)o.cut=false;for(const u of G.units)u.pocket=0;return;}
  updateLinks();
  for(const o of G.outposts){
    const cut=o.owner>=0&&!G.out[o.owner]&&isCut(o.owner,o.x,o.y);
    if(cut&&!o.cut&&o.owner===0){EV.toast(`${siteTitle(o)} отрезан от штаба: ни дохода, ни подвоза`);alertAt(o.x,o.y,'Объект отрезан');}
    o.cut=cut;if(cut)o.stock=0;
  }
  for(const u of G.units){
    const d=C.units[u.role];if(u.hp<=0||d.type==='air'||d.cat==='sea'||u.role==='partisan'||u.role==='truck')continue;
    const owner=sectorOwner(u.x,u.y);
    if((owner===u.side||owner<0)&&isCut(u.side,u.x,u.y)){
      u.pocket=(u.pocket||0)+WIN.pocket.every;u.dry=true;
      if(u.pocket>WIN.pocket.surrender&&d.type==='inf'&&u.hp<u.max*WIN.pocket.hp)surrender(u);
    } else u.pocket=0;
  }
}
function surrender(u){
  let by=-1,best=1e9;
  for(const v of G.units)if(v.hp>0&&hostile(u.side,v.side)){const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<best){best=d;by=v.side;}}
  if(by<0||best>WIN.pocket.near)return;
  u.hp=0;G.stats.lost[u.side]++;(G.stats.prisoners??=[0,0,0])[by]++;
  G.sides[by].money+=Math.round(unitStats(u.side,u.role).cost*WIN.pocket.ransom);
  if(u.side===0)EV.toast('Окружённые бойцы сдались в плен');else if(by===0)EV.toast('Взят пленный из котла');
}
function winterStep(){
  if(!MAP.winT||G.time>=MAP.winT){MAP.winT=G.time+1;coldStep();}
  if(!MAP.iceT||G.time>=MAP.iceT){MAP.iceT=G.time+.25;iceStep();}
  if(!MAP.potT||G.time>=MAP.potT){MAP.potT=G.time+WIN.pocket.every;pocketStep();}
}
