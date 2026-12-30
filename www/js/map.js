'use strict';
/* Генерация зимней карты и поля потоков (Дейкстра) для движения. */
const T={SNOW:0,ROAD:1,ICE:2,WATER:3,ROCK:4,FOREST:5,DRIFT:6,BRIDGE:7,RUIN:8,SWAMP:9,RAIL:10,ICEROAD:11,TRACK:12};
/* размер карты задаётся при старте боя: старые сохранения открываются в своём размере */
let MW=0,MH=0,N=0,MAPK=1,CENTRE={x:0,y:0},BASE_R=94;
const onSize=[];
function setSize(w,h){MW=w;MH=h;N=w*h;MAPK=w/240;CENTRE={x:w>>1,y:h>>1};BASE_R=94*MAPK;for(const f of onSize)f();}
setSize(BALANCE_CONFIG.map.w,BALANCE_CONFIG.map.h);
const TEMPLATES={
  river:{name:'Три реки'}, pass:{name:'Горный край'}, isles:{name:'Озёрный край'},
  plain:{name:'Снежная равнина'}, mixed:{name:'Лесной край'},
  trio:{name:'Три острова (дуэль с одним ИИ)'},
  floe:{name:'Ледяная река'}, mountains:{name:'Горный перевал'}, city:{name:'Разрушенный город'},
  taiga:{name:'Тайга и болота'}, rail:{name:'Железнодорожный узел'}
};
const SPEEDS=BALANCE_CONFIG.terrain.speed;
const TSPEED=[SPEEDS.snow,SPEEDS.road,SPEEDS.ice,0,0,SPEEDS.forest,SPEEDS.drift,SPEEDS.bridge,0,SPEEDS.swamp,SPEEDS.rail,SPEEDS.iceroad,SPEEDS.track];
function rng(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const idx=(x,y)=>y*MW+x, inMap=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;

const BASE_ANGLES=[90,210,330], RIVER_ANGLES=[30,150,270];      // градусы на экране: 90 — вниз
const polar=(r,a)=>({x:Math.round(CENTRE.x+r*Math.cos(a*Math.PI/180)),y:Math.round(CENTRE.y+r*Math.sin(a*Math.PI/180))});
function generateMap(seed,template){
  const R=rng(seed), tiles=new Uint8Array(N);
  const keys=Object.keys(TEMPLATES);
  if(!TEMPLATES[template]) template=keys[Math.floor(R()*keys.length)];
  if(template==='trio')return generateIslands(seed,R);
  if(SPECIAL[template])return generateSpecial(seed,R,template);
  const set=(x,y,v)=>{x|=0;y|=0;if(inMap(x,y))tiles[idx(x,y)]=v;};
  const get=(x,y)=>inMap(x|0,y|0)?tiles[idx(x|0,y|0)]:T.ROCK;
  const rot=(p,k)=>{const a=k*2*Math.PI/3,dx=p.x-CENTRE.x,dy=p.y-CENTRE.y;return {x:Math.round(CENTRE.x+dx*Math.cos(a)-dy*Math.sin(a)),y:Math.round(CENTRE.y+dx*Math.sin(a)+dy*Math.cos(a))};};
  const blob=(cx,cy,r,v)=>{const k1=R()*6,k2=R()*6;for(let y=-r*1.4-1|0;y<=r*1.4+1;y++)for(let x=-r*1.4-1|0;x<=r*1.4+1;x++){
    const a=Math.atan2(y,x);if(Math.hypot(x,y)<=r*(1+.22*Math.sin(a*3+k1)+.14*Math.sin(a*5+k2)))set(cx+x,cy+y,v);}};
  /* местность: три одинаково «густые» части */
  const scatter=(n,r0,r1,v)=>{for(let i=0;i<n;i++){const p={x:R()*MW,y:R()*MH},r=r0+R()*(r1-r0);for(let k=0;k<3;k++){const q=rot(p,k);blob(q.x,q.y,r,v);}}};
  const look={river:[50,55,12,6],pass:[30,45,55,4],isles:[35,30,8,28],plain:[70,35,8,6],mixed:[35,95,14,8]}[template].map(n=>Math.round(n*MAPK*MAPK));
  scatter(look[0],2,5,T.DRIFT);scatter(look[1],1.5,5,T.FOREST);scatter(look[2],1,3.5,T.ROCK);scatter(look[3],2,6,T.ICE);
  const bases=BASE_ANGLES.map(a=>polar(BASE_R,a));
  /* реки расходятся от центра к краям и делят карту на три части */
  const riverAt=(r,a)=>{const w=Math.sin(r/13)*4+Math.sin(r/6)*1.5,c=Math.cos(a*Math.PI/180),s=Math.sin(a*Math.PI/180);return {x:CENTRE.x+c*r-s*w,y:CENTRE.y+s*r+c*w};};
  for(const a of RIVER_ANGLES)for(let r=20;r<175*MAPK;r+=.7){
    const p=riverAt(r,a),rad=r<26?1.5:3;
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++)if(Math.hypot(dx,dy)<=rad)set(p.x+dx,p.y+dy,T.WATER);
  }
  /* мосты: там, где большая дорога пересекает реку, — по два на реку (ближний и дальний тракт) */
  const bridges=[];
  for(const a of RIVER_ANGLES)for(const r of [40*MAPK,78*MAPK]){
    const p=riverAt(r,a),n={x:-Math.sin(a*Math.PI/180),y:Math.cos(a*Math.PI/180)};
    for(let s=-11;s<=11;s+=.5)for(let w=-1;w<=1;w+=.5){const x=Math.round(p.x+n.x*s+Math.cos(a*Math.PI/180)*w),y=Math.round(p.y+n.y*s+Math.sin(a*Math.PI/180)*w);if(get(x,y)===T.WATER||get(x,y)===T.BRIDGE)set(x,y,T.BRIDGE);else set(x,y,T.ROAD);}
    bridges.push({x:Math.round(p.x),y:Math.round(p.y),a,r,ends:[-10,10].map(s=>({x:Math.round(p.x+n.x*s),y:Math.round(p.y+n.y*s)}))});
  }
  /* объекты: подбираются в одной части и поворачиваются в две другие */
  const sites=[];
  const riverGap=p=>Math.min(...RIVER_ANGLES.map(a=>{let m=1e9;for(let r=20;r<120*MAPK;r+=3){const q=riverAt(r,a);m=Math.min(m,Math.hypot(q.x-p.x,q.y-p.y));}return m;}));
  const fits=(p,gap)=>[0,1,2].every(k=>{const q=rot(p,k);return q.x>7&&q.y>7&&q.x<MW-8&&q.y<MH-8&&riverGap(q)>9&&bases.every(b=>Math.hypot(b.x-q.x,b.y-q.y)>19)
    &&sites.every(s=>Math.hypot(s.x-q.x,s.y-q.y)>gap)&&bridges.every(b=>Math.hypot(b.x-q.x,b.y-q.y)>13)&&Math.hypot(q.x-CENTRE.x,q.y-CENTRE.y)>17;});
  const add=(kind,p)=>{for(let k=0;k<3;k++)sites.push({kind,...rot(p,k),sector:k});};
  const want=[];for(const kind of ['town','factory','mine','post','spring','village'])for(let i=0;i<BALANCE_CONFIG.sites[kind].n;i++)want.push(kind);
  for(const kind of want){
    let ok=false;
    for(let gap=23;!ok&&gap>=11;gap-=3)for(let i=0;i<250&&!ok;i++){
      /* первая деревня и аванпост — рядом со штабом */
      const near=!sites.some(s=>s.kind===kind)&&(kind==='village'||kind==='post');
      const p=near?polar(BASE_R-22-R()*12,90+(R()-.5)*44):polar(18+Math.sqrt(R())*88*MAPK,90+(R()-.5)*104);
      if(fits(p,gap)){add(kind,p);ok=true;}
    }
  }
  sites.push({kind:'town',x:CENTRE.x,y:CENTRE.y,sector:-1,capital:true});
  for(const b of bridges)sites.push({kind:'bridge',x:b.x,y:b.y,a:b.a,sector:-1});
  for(const s of sites){
    if(s.kind==='bridge')continue;
    blob(s.x,s.y,s.kind==='town'?6:s.kind==='factory'?5:3.5,T.SNOW);
    if(s.kind==='spring')for(let dx=-1;dx<=1;dx++)set(s.x+dx+4,s.y-1,T.ICE);
  }
  for(const b of bases){blob(b.x,b.y,10,T.SNOW);}

  /* дороги: вода для них почти непроходима, поэтому реки пересекаются только по мостам */
  const road=(a,b)=>{
    let x=a.x,y=a.y;
    const f=flowField(tiles,b.x,b.y,true,false,idx(a.x,a.y));
    for(let i=0;i<900&&(x!==b.x||y!==b.y);i++){
      let bx=x,by=y,bd=f[idx(x,y)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}}
      if(bx===x&&by===y)break; x=bx;y=by;
      for(const [ox,oy] of [[0,0],[1,0],[0,1]]){if(!inMap(x+ox,y+oy))continue;const t=get(x+ox,y+oy);
        if(t===T.WATER)set(x+ox,y+oy,T.BRIDGE);else if(t!==T.BRIDGE)set(x+ox,y+oy,t===T.ICE||t===T.ICEROAD?T.ICEROAD:T.ROAD);}
    }
  };
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const inner=sites.filter(s=>s.sector>=0);
  for(let k=0;k<3;k++){
    /* внутри части: дерево дорог от штаба плюс несколько объездных */
    const linked=[bases[k]],todo=inner.filter(s=>s.sector===k);
    while(todo.length){
      let best=null,bd=1e9;for(const t of todo)for(const l of linked)if(d(t,l)<bd){bd=d(t,l);best=[l,t];}
      road(...best);
      const second=linked.filter(l=>l!==best[0]).sort((a,b)=>d(a,best[1])-d(b,best[1]))[0];
      if(second&&linked.length%3===0&&d(second,best[1])<40)road(second,best[1]);
      linked.push(best[1]);todo.splice(todo.indexOf(best[1]),1);
    }
    road(sites.find(s=>s.capital),linked.slice().sort((a,b)=>d(a,CENTRE)-d(b,CENTRE))[0]);
  }
  /* тракты к мостам: с каждого берега — от ближайшего поселения на этом берегу */
  const angle=p=>(Math.atan2(p.y-CENTRE.y,p.x-CENTRE.x)*180/Math.PI+360)%360;
  const sectorOf=p=>BASE_ANGLES.reduce((best,a,k)=>Math.abs(((angle(p)-a+540)%360)-180)<Math.abs(((angle(p)-BASE_ANGLES[best]+540)%360)-180)?k:best,0);
  for(const b of bridges)for(const e of b.ends){
    const k=sectorOf(e),pool=inner.filter(s=>s.sector===k);
    const score=s=>d(s,e)-(s.kind==='town'?14:s.kind==='village'?6:0);
    road(e,pool.slice().sort((p,q)=>score(p)-score(q))[0]||bases[k]);
  }
  /* улицы штабов и городов */
  for(const b of bases){
    for(let i=-9;i<=9;i++){set(b.x+i,b.y,T.ROAD);set(b.x,b.y+i,T.ROAD);}
    for(let i=-6;i<=6;i++){set(b.x+i,b.y-6,T.ROAD);set(b.x+i,b.y+6,T.ROAD);set(b.x-6,b.y+i,T.ROAD);set(b.x+6,b.y+i,T.ROAD);}
  }
  for(const s of sites)if(s.kind==='town')for(let i=-5;i<=5;i++){if(get(s.x+i,s.y)!==T.WATER)set(s.x+i,s.y,T.ROAD);if(get(s.x,s.y+i)!==T.WATER)set(s.x,s.y+i,T.ROAD);}
  return {seed,template,tiles,bases,spots:sites,nodes:[]};
}

/* Три острова: наш (юг), вражеский (север) и спорный (восток). Проливы узкие, между островами мосты. */
function generateIslands(seed,R){
  const tiles=new Uint8Array(N).fill(T.WATER);
  const set=(x,y,v)=>{x|=0;y|=0;if(inMap(x,y))tiles[idx(x,y)]=v;};
  const get=(x,y)=>inMap(x|0,y|0)?tiles[idx(x|0,y|0)]:T.WATER;
  const isles=[{x:74,y:150,r:58},{x:168,y:60,r:54},{x:181,y:170,r:38}].map(s=>({x:s.x*MAPK,y:s.y*MAPK,r:s.r*MAPK}));
  const k=[R()*6,R()*6,R()*6];
  const inIsle=(x,y,i,grow=0)=>{const s=isles[i],a=Math.atan2(y-s.y,x-s.x);return Math.hypot(x-s.x,y-s.y)<=s.r*(1+.035*Math.sin(a*5+k[i])+.025*Math.sin(a*11+k[i]*2))+grow;};
  for(let y=2;y<MH-2;y++)for(let x=2;x<MW-2;x++)if(isles.some((s,i)=>inIsle(x,y,i)))set(x,y,T.SNOW);
  const blob=(cx,cy,r,v,onlyLand)=>{for(let y=-r|0;y<=r;y++)for(let x=-r|0;x<=r;x++)if(Math.hypot(x,y)<=r&&(!onlyLand||get(cx+x,cy+y)!==T.WATER))set(cx+x,cy+y,v);};
  /* льдины в проливах, леса, сугробы и скалы на суше */
  for(let i=0;i<60;i++){const x=R()*MW,y=R()*MH;if(get(x,y)===T.WATER&&!isles.some((s,j)=>inIsle(x,y,j,5)))blob(x|0,y|0,1.5+R()*2.5,T.ICE);}
  for(let i=0;i<200;i++){const x=R()*MW|0,y=R()*MH|0;if(get(x,y)!==T.WATER)blob(x,y,1.5+R()*3,i%3?T.FOREST:i%2?T.DRIFT:T.ROCK,true);}
  const bases=[{x:62,y:170},{x:178,y:42},{x:5,y:5}].map((p,i)=>i<2?{x:Math.round(p.x*MAPK),y:Math.round(p.y*MAPK)}:p);
  /* мосты: прямой настил от берега до берега */
  const bridges=[];
  const bridge=(i,j,off)=>{
    const A=isles[i],B=isles[j],d=Math.hypot(B.x-A.x,B.y-A.y),ux=(B.x-A.x)/d,uy=(B.y-A.y)/d,nx=-uy,ny=ux;
    const ax=A.x+nx*off,ay=A.y+ny*off;
    /* берег первого острова → вода → берег второго */
    let first=-1,last=-1;
    for(let s=0;s<d;s+=.5){const v=get(ax+ux*s,ay+uy*s),wet=v===T.WATER||v===T.ICE;if(wet){if(first<0)first=s;last=s;}else if(first>=0&&inIsle(ax+ux*s,ay+uy*s,j))break;}
    if(first<0)return;
    const deck=[];
    for(let t=first-3;t<=last+3;t+=.5)for(let w=-1;w<=1;w+=.5){
      const x=Math.round(ax+ux*t+nx*w),y=Math.round(ay+uy*t+ny*w);if(!inMap(x,y))continue;
      const v=get(x,y);if(v===T.WATER||v===T.ICE){set(x,y,T.BRIDGE);deck.push(idx(x,y));}else if(v!==T.BRIDGE)set(x,y,T.ROAD);
    }
    const mid=(first+last)/2,end=t=>({x:Math.round(ax+ux*t),y:Math.round(ay+uy*t)});
    bridges.push({kind:'bridge',x:Math.round(ax+ux*mid),y:Math.round(ay+uy*mid),a:(Math.atan2(uy,ux)*180/Math.PI+270)%360,sector:-1,deck,isle:[i,j],ends:[end(first-2),end(last+2)]});
  };
  bridge(0,1,0);bridge(0,2,-12);bridge(0,2,12);bridge(1,2,-12);bridge(1,2,12);
  /* объекты: по набору на каждый остров, спорный — самый богатый */
  const sites=[];
  const home=['village','village','post','mine','factory','town','spring','village','post'];
  [home,home,['mine','mine','mine','factory','factory','post','village','spring','town']].forEach((list,i)=>list.forEach(kind=>{
    const s=isles[i];
    for(let gap=20;gap>=9;gap-=2)for(let n=0;n<200;n++){
      const a=R()*6.283,r=Math.sqrt(R())*(s.r-9),p={x:Math.round(s.x+Math.cos(a)*r),y:Math.round(s.y+Math.sin(a)*r)};
      if(p.x<7||p.y<7||p.x>MW-8||p.y>MH-8||bases.some(b=>Math.hypot(b.x-p.x,b.y-p.y)<19)||sites.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<gap)||bridges.some(o=>Math.hypot(o.x-p.x,o.y-p.y)<14))continue;
      sites.push({kind,...p,sector:i});return;
    }
  }));
  for(const s of sites)blob(s.x,s.y,s.kind==='town'?6:s.kind==='factory'?5:3.5,T.SNOW);
  for(const b of bases.slice(0,2))blob(b.x,b.y,10,T.SNOW);
  const road=(a,b)=>{
    let x=a.x,y=a.y;const f=flowField(tiles,b.x,b.y,true,false,idx(a.x,a.y));
    for(const [ox,oy] of [[0,0],[1,0],[0,1]])if(get(x+ox,y+oy)!==T.BRIDGE&&get(x+ox,y+oy)!==T.WATER)set(x+ox,y+oy,T.ROAD);
    for(let i=0;i<900&&(x!==b.x||y!==b.y);i++){
      let bx=x,by=y,bd=f[idx(x,y)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}
      if(bx===x&&by===y)break;x=bx;y=by;
      for(const [ox,oy] of [[0,0],[1,0],[0,1]]){if(!inMap(x+ox,y+oy))continue;const t=get(x+ox,y+oy);if(t===T.WATER)set(x+ox,y+oy,T.BRIDGE);else if(t!==T.BRIDGE)set(x+ox,y+oy,t===T.ICE||t===T.ICEROAD?T.ICEROAD:T.ROAD);}
    }
  };
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),nodes=[[bases[0]],[bases[1]],[]];
  for(let i=0;i<3;i++){
    const todo=sites.filter(s=>s.sector===i),linked=nodes[i];
    if(!linked.length)linked.push(todo.shift());
    while(todo.length){let best=null,bd=1e9;for(const t of todo)for(const l of linked)if(d(t,l)<bd){bd=d(t,l);best=[l,t];}road(...best);linked.push(best[1]);todo.splice(todo.indexOf(best[1]),1);}
  }
  for(const b of bridges)b.ends.forEach((e,n)=>{const pool=nodes[b.isle[n]];road(e,pool.slice().sort((p,q)=>d(p,e)-d(q,e))[0]);});
  for(const b of bases.slice(0,2))for(let i=-8;i<=8;i++){if(get(b.x+i,b.y)!==T.WATER)set(b.x+i,b.y,T.ROAD);if(get(b.x,b.y+i)!==T.WATER)set(b.x,b.y+i,T.ROAD);}
  return {seed,template:'trio',tiles,bases,spots:[...sites,...bridges],nodes:[],duel:true};
}

/* Поле расстояний до цели. soft=true разрешает идти сквозь воду и скалы (для прокладки дорог). */
function flowField(tiles,tx,ty,soft,road,stopAt,deny){
  const dist=new Float64Array(N).fill(1e9), heap=[], hd=[];
  const push=(i,d)=>{let c=heap.length;heap.push(i);hd.push(d);while(c){const p=(c-1)>>1;if(hd[p]<=d)break;heap[c]=heap[p];hd[c]=hd[p];c=p;}heap[c]=i;hd[c]=d;};
  const pop=()=>{const top=heap[0],li=heap.pop(),ld=hd.pop();if(heap.length){let c=0;const n=heap.length;for(;;){let k=2*c+1;if(k>=n)break;if(k+1<n&&hd[k+1]<hd[k])k++;if(hd[k]>=ld)break;heap[c]=heap[k];hd[c]=hd[k];c=k;}heap[c]=li;hd[c]=ld;}return top;};
  const cost=i=>{if(deny&&deny(i))return 0;const t=tiles[i];if(road&&t!==T.ROAD&&t!==T.BRIDGE&&t!==T.RAIL&&t!==T.ICEROAD&&t!==T.TRACK)return 0;if(TSPEED[t])return 1/TSPEED[t];return soft?(t===T.WATER?80:soft===true?9:soft):0;};
  const start=idx(tx,ty);dist[start]=0;push(start,0);
  while(heap.length){
    const d0=hd[0], i=pop(); if(d0>dist[i])continue; if(i===stopAt)break;
    const x=i%MW,y=(i/MW)|0;
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
      if(!dx&&!dy)continue; const nx=x+dx,ny=y+dy; if(!inMap(nx,ny))continue;
      const j=ny*MW+nx, c=cost(j); if(!c)continue;
      if(dx&&dy&&(!cost(y*MW+nx)||!cost(ny*MW+x)))continue;
      const nd=dist[i]+c*(dx&&dy?1.414:1);
      if(nd<dist[j]){dist[j]=nd;push(j,nd);}
    }
  }
  return dist;
}
/* RLE для компактного сохранения тайлов */
function packTiles(t){let s='',n=1;for(let i=1;i<=t.length;i++){if(i<t.length&&t[i]===t[i-1])n++;else{s+=n.toString(36)+String.fromCharCode(65+t[i-1]);n=1;}}return s;}
function unpackTiles(s,len=N){const t=new Uint8Array(len),N=len;let p=0;for(const m of s.matchAll(/([0-9a-z]+)([A-Z])/g)){const n=parseInt(m[1],36),v=m[2].charCodeAt(0)-65;if(p+n>N)throw new Error('bad map');t.fill(v,p,p+n);p+=n;}if(p!==N)throw new Error('bad map');return t;}
