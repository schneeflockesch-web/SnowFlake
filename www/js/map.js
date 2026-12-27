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
  const blob=(cx,cy,r,v)=>{for(let y=-r-1;y<=r+1;y++)for(let x=-r-1;x<=r+1;x++)if(Math.hypot(x,y)<=r+(R()-.5)*1.2)set(cx+x,cy+y,v);};
  const scatter=(n,r0,r1,v)=>{for(let i=0;i<n;i++)blob(R()*MW,R()*MH/2,r0+R()*(r1-r0),v);};
  const P={x:8,y:MH-9}, E={x:MW-9,y:8};
  if(template==='plain'){scatter(34,1,3.5,T.DRIFT);scatter(20,1,3,T.FOREST);scatter(5,1,2,T.ROCK);scatter(3,2,4,T.ICE);}
  if(template==='mixed'){scatter(18,1,3,T.DRIFT);scatter(18,1,3,T.FOREST);scatter(10,1,3,T.ROCK);scatter(5,2,5,T.ICE);scatter(3,1,2.5,T.WATER);}
  if(template==='river'){
    scatter(20,1,3,T.FOREST);scatter(14,1,3,T.DRIFT);
    const k=R()*6; const center=x=>MH/2+(x-MW/2)*-0.5+Math.sin((x-MW/2)/9+k*0)*4*Math.sin((x-MW/2)/17);
    for(let x=0;x<MW;x++){const c=center(x);for(let d=-4;d<=4;d++)set(x,c+d,Math.abs(d)<=1&&(x%23)>15?T.WATER:T.ICE);}
    for(const bx of [14+(R()*6|0),MW/2-1]) for(let x=bx;x<bx+3;x++){const c=center(x);for(let d=-6;d<=6;d++)set(x,c+d,T.BRIDGE);}
  }
  if(template==='pass'){
    scatter(16,1,3,T.FOREST);scatter(14,1,3,T.DRIFT);
    for(let x=0;x<MW;x++){const c=MH/2+(x-MW/2)*-0.55;for(let d=-3;d<=3;d++)set(x,c+d+Math.sin(x/5)*2,T.ROCK);}
    for(const px of [10+(R()*6|0),30+(R()*6|0),MW/2-3]) for(let x=px;x<px+6;x++){const c=MH/2+(x-MW/2)*-0.55;for(let d=-7;d<=7;d++)set(x,c+d,T.SNOW);}
  }
  if(template==='isles'){
    for(let i=0;i<N;i++)tiles[i]=T.WATER;
    blob(P.x,P.y,13,T.SNOW);
    const isl=[[MW/2,MH/2,9],[14+R()*8,12+R()*8,8],[36+R()*8,48+R()*6,9],[30+R()*8,26+R()*6,7]];
    for(const [x,y,r] of isl)blob(x,y,r,T.SNOW);
    const link=(a,b,v)=>{const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]));for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx|0,y+dy|0)&&tiles[idx(x+dx|0,y+dy|0)]===T.WATER)set(x+dx,y+dy,v);}};
    link([P.x,P.y],isl[2],T.BRIDGE);link(isl[2],isl[0],T.ICE);link([P.x,P.y],isl[1],T.ICE);link(isl[1],isl[3],T.BRIDGE);link(isl[3],isl[0],T.BRIDGE);
    for(let i=0;i<26;i++){const x=R()*MW|0,y=R()*MH/2|0;if(tiles[idx(x,y)]===T.WATER)blob(x,y,1,T.ICE);}
    scatter(14,1,2,T.DRIFT);
  }
  /* площадки баз и гарантированный водоём для порта рядом с ними */
  blob(P.x,P.y,8,T.SNOW);
  blob(P.x+11,MH-4,3.2,T.WATER);

  const free=(x,y)=>inMap(x,y)&&tiles[idx(x,y)]!==T.WATER&&tiles[idx(x,y)]!==T.ROCK;
  /* аванпосты: 4 симметричные пары и иногда центральный */
  const spots=[];
  const want=[[24,MH-12],[12,MH-34],[38,MH-22],[18,12]];
  for(const [wx,wy] of want){const x=Math.round(wx+(R()-.5)*8),y=Math.round(wy+(R()-.5)*8);const p={x:Math.max(4,Math.min(MW-5,x)),y:Math.max(4,Math.min(MH-5,y))};
    spots.push(p,{x:MW-1-p.x,y:MH-1-p.y});}
  if(R()<.6)spots.push({x:MW/2|0,y:MH/2|0});
  for(const s of spots)blob(s.x,s.y,3,T.SNOW);
  for(const s of spots)for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)set(s.x+x,s.y+y,T.ROAD);
  /* дороги и проверка связности: дорога прорубается вдоль самого дешёвого пути */
  const road=(a,b)=>{
    let x=a.x,y=a.y;
    const f=flowField(tiles,b.x,b.y,true);
    for(let i=0;i<600&&(x!==b.x||y!==b.y);i++){
      let bx=x,by=y,bd=f[idx(x,y)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}}
      if(bx===x&&by===y)break; x=bx;y=by;
      for(const [ox,oy] of [[0,0],[1,0],[0,1]]){if(!inMap(x+ox,y+oy))continue;const t=tiles[idx(x+ox,y+oy)];
        if(t===T.WATER||t===T.ICE)set(x+ox,y+oy,t===T.WATER?T.BRIDGE:T.ICE);else if(t!==T.BRIDGE)set(x+ox,y+oy,T.ROAD);}
    }
  };
  road(P,spots[0]);road(spots[0],spots[4]);road(spots[4],E);road(P,spots[2]);road(spots[2],spots[6]);road(spots[2],spots[4]);road(spots[0],spots[2]);
  for(const s of spots)road(P,s);
  blob(P.x,P.y,5,T.SNOW);
  const nodes=[];
  for(const [kind,wx,wy] of [['ore',20,MH-24],['wood',40,MH-8],['fuel',30,14]]){
    let x=wx,y=wy;
    for(let i=0;i<200;i++){x=Math.round(wx+(R()-.5)*14);y=Math.round(wy+(R()-.5)*10);if(free(x,y)&&spots.every(s=>Math.hypot(s.x-x,s.y-y)>5))break;}
    nodes.push({kind,x,y},{kind,x:MW-1-x,y:MH-1-y});
  }
  for(const n of nodes)set(n.x,n.y,T.SNOW);
  return {seed,template,tiles,bases:[P,E],spots,nodes};
}

/* Поле расстояний до цели. soft=true разрешает идти сквозь воду и скалы (для прокладки дорог). */
function flowField(tiles,tx,ty,soft){
  const dist=new Float64Array(N).fill(1e9), heap=[], hd=[];
  const push=(i,d)=>{let c=heap.length;heap.push(i);hd.push(d);while(c){const p=(c-1)>>1;if(hd[p]<=d)break;heap[c]=heap[p];hd[c]=hd[p];c=p;}heap[c]=i;hd[c]=d;};
  const pop=()=>{const top=heap[0],li=heap.pop(),ld=hd.pop();if(heap.length){let c=0;const n=heap.length;for(;;){let k=2*c+1;if(k>=n)break;if(k+1<n&&hd[k+1]<hd[k])k++;if(hd[k]>=ld)break;heap[c]=heap[k];hd[c]=hd[k];c=k;}heap[c]=li;hd[c]=ld;}return top;};
  const cost=i=>{const t=tiles[i];if(TSPEED[t])return 1/TSPEED[t];return soft?(t===T.WATER?5:9):0;};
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
