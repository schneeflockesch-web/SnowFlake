'use strict';
/* Генерация зимней карты и поля потоков (Дейкстра) для движения. */
const T={SNOW:0,ROAD:1,ICE:2,WATER:3,ROCK:4,FOREST:5,DRIFT:6,BRIDGE:7};
const MW=BALANCE_CONFIG.map.w, MH=BALANCE_CONFIG.map.h, N=MW*MH;
const TEMPLATES={
  river:{name:'Замёрзшая река'}, pass:{name:'Горный перевал'}, isles:{name:'Ледяной архипелаг'},
  plain:{name:'Снежная равнина'}, mixed:{name:'Смешанная зима'}
};
const SPEEDS=BALANCE_CONFIG.terrain.speed;
const TSPEED=[SPEEDS.snow,SPEEDS.road,SPEEDS.ice,0,0,SPEEDS.forest,SPEEDS.drift,SPEEDS.bridge];
function rng(a){return ()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const idx=(x,y)=>y*MW+x, inMap=(x,y)=>x>=0&&y>=0&&x<MW&&y<MH;

function generateMap(seed,template){
  const R=rng(seed), tiles=new Uint8Array(N);
  const keys=Object.keys(TEMPLATES);
  if(!TEMPLATES[template]) template=keys[Math.floor(R()*keys.length)];
  /* всё рисуется с поворотной симметрией на 180°, чтобы стороны были равны */
  const set=(x,y,v)=>{x|=0;y|=0;if(!inMap(x,y))return;tiles[idx(x,y)]=v;tiles[idx(MW-1-x,MH-1-y)]=v;};
  const get=(x,y)=>inMap(x|0,y|0)?tiles[idx(x|0,y|0)]:T.ROCK;
  const blob=(cx,cy,r,v)=>{const k1=R()*6,k2=R()*6;for(let y=-r*1.4-1|0;y<=r*1.4+1;y++)for(let x=-r*1.4-1|0;x<=r*1.4+1;x++){
    const a=Math.atan2(y,x);if(Math.hypot(x,y)<=r*(1+.22*Math.sin(a*3+k1)+.14*Math.sin(a*5+k2)))set(cx+x,cy+y,v);}};
  const scatter=(n,r0,r1,v)=>{for(let i=0;i<n;i++)blob(R()*MW,R()*MH/2,r0+R()*(r1-r0),v);};
  const P={x:13,y:MH-15}, E={x:MW-14,y:14};
  const wave=(x,a,b,c)=>Math.sin(x/a)*b+Math.sin(x/c)*b*.6;
  const diag=x=>MH/2-(x-MW/2)*.55;
  if(template==='plain'){scatter(130,2,5,T.DRIFT);scatter(120,1.5,5,T.FOREST);scatter(25,1,3,T.ROCK);scatter(14,3,6,T.ICE);}
  if(template==='mixed'){scatter(70,2,5,T.DRIFT);scatter(110,2,5,T.FOREST);scatter(40,1.5,5,T.ROCK);scatter(20,3,8,T.ICE);scatter(12,2,4,T.WATER);}
  if(template==='river'){
    scatter(110,2,5,T.FOREST);scatter(60,2,4,T.DRIFT);scatter(12,1,3,T.ROCK);
    for(let x=0;x<MW;x++){const c=diag(x)+wave(x-MW/2,11,4,23);for(let d=-6;d<=6;d++)set(x,c+d,Math.abs(d)<=2&&(x%37)>24?T.WATER:T.ICE);}
    for(const bx of [24+(R()*12|0),66+(R()*12|0),MW/2-2]) for(let x=bx;x<bx+4;x++){const c=diag(x)+wave(x-MW/2,11,4,23);for(let d=-10;d<=10;d++)set(x,c+d,T.BRIDGE);}
  }
  if(template==='pass'){
    scatter(100,2,5,T.FOREST);scatter(60,2,4,T.DRIFT);
    for(let x=0;x<MW;x++){const c=diag(x)+wave(x-MW/2,9,3,21);for(let d=-6;d<=6;d++)set(x,c+d+(R()<.3?1:0),T.ROCK);}
    for(const px of [20+(R()*14|0),62+(R()*14|0),MW/2-5]) for(let x=px;x<px+10;x++){const c=diag(x)+wave(x-MW/2,9,3,21);for(let d=-12;d<=12;d++)set(x,c+d,T.SNOW);}
  }
  if(template==='isles'){
    tiles.fill(T.WATER);
    const isl=[[P.x,P.y,28],[MW/2,MH/2,20],[34+R()*10,30+R()*10,19],[80+R()*10,112+R()*10,21],[66+R()*10,66+R()*10,16],[18+R()*8,70+R()*10,15],[128+R()*8,118+R()*10,17]];
    for(const [x,y,r] of isl)blob(x,y,r,T.SNOW);
    const link=(a,b,v)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++)if(get(x+dx,y+dy)===T.WATER)set(x+dx,y+dy,v);}};
    link(isl[0],isl[5],T.ICE);link(isl[5],isl[2],T.BRIDGE);link(isl[0],isl[3],T.BRIDGE);link(isl[3],isl[6],T.ICE);link(isl[0],isl[4],T.ICE);link(isl[4],isl[1],T.BRIDGE);link(isl[2],isl[1],T.ICE);link(isl[6],isl[1],T.BRIDGE);
    scatter(90,1,2.5,T.ICE);scatter(45,2,4,T.FOREST);scatter(30,2,4,T.DRIFT);
  }
  /* площадки баз и водоём для порта рядом с ними */
  blob(P.x,P.y,10,T.SNOW);
  blob(P.x+16,MH-6,5,T.WATER);

  /* объекты захвата: пары точек, не ближе minGap друг к другу */
  const sites=[];
  const fits=(x,y,gap)=>Math.hypot(x-P.x,y-P.y)>24&&Math.hypot(x-E.x,y-E.y)>24&&Math.hypot(x-(MW-1-x),y-(MH-1-y))>gap
    &&sites.every(s=>Math.hypot(s.x-x,s.y-y)>gap);
  const place=(kind,x,y)=>{sites.push({kind,x,y},{kind,x:MW-1-x,y:MH-1-y});};
  /* первый аванпост, родник и город — недалеко от баз */
  for(const [kind,dx,dy] of [['post',22,-8],['spring',6,-28],['town',34,-28]])place(kind,P.x+dx+(R()*6-3|0),P.y+dy+(R()*6-3|0));
  for(const kind of ['town','factory','post','spring']){
    let have=sites.filter(s=>s.kind===kind).length/2;
    for(let gap=30;have<BALANCE_CONFIG.sites[kind].count&&gap>=14;gap-=4)
      for(let i=0;i<300&&have<BALANCE_CONFIG.sites[kind].count;i++){
        const x=8+(R()*(MW-16)|0), y=8+(R()*(MH-16)|0);
        if(fits(x,y,gap)&&(template!=='isles'||get(x,y)!==T.WATER)){place(kind,x,y);have++;}
      }
  }
  for(const s of sites){blob(s.x,s.y,s.kind==='town'?6:s.kind==='factory'?5:3.5,T.SNOW);if(s.kind==='spring')for(let dx=-1;dx<=1;dx++)set(s.x+dx+4,s.y-1,T.ICE);}

  /* дороги: каждый следующий объект соединяется с ближайшим уже подключённым */
  const road=(a,b)=>{
    let x=a.x,y=a.y;
    const f=flowField(tiles,b.x,b.y,true);
    for(let i=0;i<900&&(x!==b.x||y!==b.y);i++){
      let bx=x,by=y,bd=f[idx(x,y)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}}
      if(bx===x&&by===y)break; x=bx;y=by;
      for(const [ox,oy] of [[0,0],[1,0],[0,1]]){const t=get(x+ox,y+oy);if(!inMap(x+ox,y+oy))continue;
        if(t===T.WATER)set(x+ox,y+oy,T.BRIDGE);else if(t!==T.BRIDGE)set(x+ox,y+oy,T.ROAD);}
    }
  };
  const linked=[P], half=sites.filter((s,i)=>i%2===0).map(s=>s.x+(MH-s.y)<=MW-s.x+s.y?s:{x:MW-1-s.x,y:MH-1-s.y});
  const centre={x:MW/2|0,y:MH/2|0};
  const todo=[...half,centre];
  while(todo.length){
    let best=null,bd=1e9;
    for(const t of todo)for(const l of linked){const d=Math.hypot(t.x-l.x,t.y-l.y);if(d<bd){bd=d;best=[l,t];}}
    road(...best);linked.push(best[1]);todo.splice(todo.indexOf(best[1]),1);
  }
  /* улицы городов */
  for(const s of sites)if(s.kind==='town')for(let d=-5;d<=5;d++){set(s.x+d,s.y,T.ROAD);set(s.x,s.y+d,T.ROAD);}
  /* улицы вокруг штаба и дорога к воде: техника ходит только по дорогам */
  road(P,{x:P.x+13,y:MH-6});
  for(let d=-9;d<=9;d++){set(P.x+d,P.y,T.ROAD);set(P.x,P.y+d,T.ROAD);}
  for(let d=-6;d<=6;d++){set(P.x+d,P.y-6,T.ROAD);set(P.x+d,P.y+6,T.ROAD);set(P.x-6,P.y+d,T.ROAD);set(P.x+6,P.y+d,T.ROAD);}
  road(centre,{x:MW-1-centre.x,y:MH-1-centre.y});
  const nodes=[];
  for(const kind of ['ore','wood','fuel','ore','wood','fuel']){
    for(let i=0;i<300;i++){const x=6+(R()*(MW-12)|0),y=6+(R()*(MH-12)|0);
      if(get(x,y)!==T.WATER&&get(x,y)!==T.ROCK&&get(x,y)!==T.ROAD&&get(x,y)!==T.BRIDGE&&sites.every(s=>Math.hypot(s.x-x,s.y-y)>9)&&Math.hypot(x-P.x,y-P.y)>14&&Math.hypot(x-E.x,y-E.y)>14){
        nodes.push({kind,x,y},{kind,x:MW-1-x,y:MH-1-y});break;}}
  }
  for(const n of nodes)set(n.x,n.y,T.SNOW);
  return {seed,template,tiles,bases:[P,E],spots:sites,nodes};
}

/* Поле расстояний до цели. soft=true разрешает идти сквозь воду и скалы (для прокладки дорог). */
function flowField(tiles,tx,ty,soft,road){
  const dist=new Float64Array(N).fill(1e9), heap=[], hd=[];
  const push=(i,d)=>{let c=heap.length;heap.push(i);hd.push(d);while(c){const p=(c-1)>>1;if(hd[p]<=d)break;heap[c]=heap[p];hd[c]=hd[p];c=p;}heap[c]=i;hd[c]=d;};
  const pop=()=>{const top=heap[0],li=heap.pop(),ld=hd.pop();if(heap.length){let c=0;const n=heap.length;for(;;){let k=2*c+1;if(k>=n)break;if(k+1<n&&hd[k+1]<hd[k])k++;if(hd[k]>=ld)break;heap[c]=heap[k];hd[c]=hd[k];c=k;}heap[c]=li;hd[c]=ld;}return top;};
  const cost=i=>{const t=tiles[i];if(road&&t!==T.ROAD&&t!==T.BRIDGE)return 0;if(TSPEED[t])return 1/TSPEED[t];return soft?(t===T.WATER?5:9):0;};
  const start=idx(tx,ty);dist[start]=0;push(start,0);
  while(heap.length){
    const d0=hd[0], i=pop(); if(d0>dist[i])continue;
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
function unpackTiles(s){const t=new Uint8Array(N);let p=0;for(const m of s.matchAll(/([0-9a-z]+)([A-Z])/g)){const n=parseInt(m[1],36),v=m[2].charCodeAt(0)-65;if(p+n>N)throw new Error('bad map');t.fill(v,p,p+n);p+=n;}if(p!==N)throw new Error('bad map');return t;}
