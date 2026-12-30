/* Пять особых карт: у каждой свой рельеф и своя сеть дорог. Всё повторяется трижды по кругу — сторонам поровну. */
function generateSpecial(seed,R,template){
  const spec=SPECIAL[template],k=MAPK,tiles=new Uint8Array(N).fill(spec.fill??T.SNOW);
  const set=(x,y,v)=>{x=Math.round(x);y=Math.round(y);if(inMap(x,y))tiles[idx(x,y)]=v;};
  const get=(x,y)=>inMap(Math.round(x),Math.round(y))?tiles[idx(Math.round(x),Math.round(y))]:T.ROCK;
  const disc=(cx,cy,r,v,only)=>{for(let dy=-Math.ceil(r);dy<=r;dy++)for(let dx=-Math.ceil(r);dx<=r;dx++)if(Math.hypot(dx,dy)<=r&&(!only||only(get(cx+dx,cy+dy))))set(cx+dx,cy+dy,v);};
  const line=(a,b,r,v,only)=>{const n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)*1.5);for(let i=0;i<=n;i++)disc(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,r,v,only);};
  const rot=(p,i)=>{const a=i*2*Math.PI/3,dx=p.x-CENTRE.x,dy=p.y-CENTRE.y;return {x:Math.round(CENTRE.x+dx*Math.cos(a)-dy*Math.sin(a)),y:Math.round(CENTRE.y+dx*Math.sin(a)+dy*Math.cos(a))};};
  const three=(p,fn)=>{for(let i=0;i<3;i++)fn(rot(p,i),i);};
  const scatter=(n,r0,r1,v,only)=>{for(let i=0;i<n;i++){const p={x:R()*MW,y:R()*MH},r=r0+R()*(r1-r0);three(p,q=>disc(q.x,q.y,r,v,only));}};
  const bases=BASE_ANGLES.map(a=>polar(BASE_R,a)),bridges=[],fixed=[];
  /* переправа поперёк радиуса с углом a на расстоянии r */
  const crossing=(a,r,half,v,site)=>{
    const c=polar(r,a),n={x:-Math.sin(a*Math.PI/180),y:Math.cos(a*Math.PI/180)},end=s=>({x:Math.round(c.x+n.x*s),y:Math.round(c.y+n.y*s)});
    for(let s=-half;s<=half;s+=.5){const x=c.x+n.x*s,y=c.y+n.y*s;for(const [ox,oy] of [[0,0],[1,0],[0,1]]){const t=get(x+ox,y+oy);const wet=t===T.WATER||t===T.ICE||t===T.ICEROAD||t===T.BRIDGE;set(x+ox,y+oy,t===T.BRIDGE||(v===T.BRIDGE&&wet)?T.BRIDGE:wet?T.ICEROAD:T.ROAD);}}
    const ends=[end(-half),end(half)];
    if(site)bridges.push({x:c.x,y:c.y,a,ends});else fixed.push({x:c.x,y:c.y,ends});
    return ends;
  };
  const kit={R,k,set,get,disc,line,three,scatter,crossing,bases,bridges,fixed};
  spec.terrain(kit);
  /* объекты: место подбирается в одной трети и поворачивается в две другие */
  const sites=[],free=p=>{const t=get(p.x,p.y);return t!==T.WATER&&t!==T.BRIDGE&&(spec.clear||t!==T.ROCK);};
  const fits=(p,gap)=>[0,1,2].every(i=>{const q=rot(p,i);return q.x>8&&q.y>8&&q.x<MW-9&&q.y<MH-9&&free(q)&&bases.every(b=>Math.hypot(b.x-q.x,b.y-q.y)>21)
    &&sites.every(s=>Math.hypot(s.x-q.x,s.y-q.y)>gap)&&[...bridges,...fixed].every(b=>Math.hypot(b.x-q.x,b.y-q.y)>13)&&Math.hypot(q.x-CENTRE.x,q.y-CENTRE.y)>18;});
  for(const [kind,count] of Object.entries(spec.sites))for(let i=0;i<count;i++){
    let ok=false;
    for(let gap=22;!ok&&gap>=10;gap-=3)for(let n=0;n<300&&!ok;n++){
      const near=i===0&&(kind==='village'||kind==='post');
      const p=near?polar(BASE_R-(24+R()*14)*k,90+(R()-.5)*44):spec.place?spec.place(kit):polar((18+Math.sqrt(R())*90)*k,90+(R()-.5)*104);
      if(fits(p,gap)){three(p,(q,j)=>sites.push({kind,...q,sector:j}));ok=true;}
    }
  }
  sites.push({kind:'town',x:CENTRE.x,y:CENTRE.y,sector:-1,capital:true});
  for(const s of sites)disc(s.x,s.y,s.kind==='town'?6:s.kind==='factory'?5:3.5,T.SNOW,t=>t!==T.ROAD&&t!==T.RAIL&&t!==T.BRIDGE);
  for(const s of sites)if(s.kind==='spring')for(let dx=-1;dx<=1;dx++)set(s.x+dx+4,s.y-1,T.ICE);
  for(const b of bases)disc(b.x,b.y,13,T.SNOW,t=>t!==T.ROAD&&t!==T.RAIL);
  for(const b of bridges)fixed.push(b);
  /* дороги */
  const road=(a,b)=>{
    let x=a.x,y=a.y;const f=flowField(tiles,b.x,b.y,spec.rockCost||true,false,idx(a.x,a.y));
    const lay=(px,py)=>{if(!inMap(px,py))return;const t=tiles[idx(px,py)];if(t===T.WATER)tiles[idx(px,py)]=T.BRIDGE;else if(t!==T.BRIDGE&&t!==T.RAIL)tiles[idx(px,py)]=t===T.ICE||t===T.ICEROAD?T.ICEROAD:T.ROAD;};
    lay(x,y);
    for(let i=0;i<1600&&(x!==b.x||y!==b.y);i++){
      let bx=x,by=y,bd=f[idx(x,y)];
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)if(inMap(x+dx,y+dy)&&f[idx(x+dx,y+dy)]<bd){bd=f[idx(x+dx,y+dy)];bx=x+dx;by=y+dy;}
      if(bx===x&&by===y)break;x=bx;y=by;lay(x,y);lay(x+1,y);lay(x,y+1);
    }
  };
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),capital=sites.find(s=>s.capital),inner=sites.filter(s=>s.sector>=0),linked=[[],[],[]];
  for(let i=0;i<3;i++){
    const net=linked[i];net.push(bases[i]);const todo=inner.filter(s=>s.sector===i);
    while(todo.length){
      let best=null,bd=1e9;for(const t of todo)for(const l of net)if(d(t,l)<bd){bd=d(t,l);best=[l,t];}
      road(...best);
      if(spec.loops){const second=net.filter(l=>l!==best[0]).sort((p,q)=>d(p,best[1])-d(q,best[1]))[0];if(second&&net.length%spec.loops===0&&d(second,best[1])<48)road(second,best[1]);}
      net.push(best[1]);todo.splice(todo.indexOf(best[1]),1);
    }
    road(capital,net.slice().sort((p,q)=>d(p,CENTRE)-d(q,CENTRE))[0]);
  }
  /* к переправам и перевалам — по дороге с каждой стороны */
  for(const b of fixed)for(const e of b.ends){
    const pool=[...inner,...bases].sort((p,q)=>d(p,e)-d(q,e));
    const side=Math.atan2(e.y-CENTRE.y,e.x-CENTRE.x),near=pool.find(s=>Math.abs(Math.atan2(Math.sin(Math.atan2(s.y-CENTRE.y,s.x-CENTRE.x)-side),Math.cos(Math.atan2(s.y-CENTRE.y,s.x-CENTRE.x)-side)))<1.1)||pool[0];
    road(e,near);
  }
  for(const b of bases){
    const lay=(x,y)=>{const t=get(x,y);if(t!==T.WATER&&t!==T.RAIL&&t!==T.BRIDGE)set(x,y,T.ROAD);};
    for(let i=-9;i<=9;i++){lay(b.x+i,b.y);lay(b.x,b.y+i);}
    for(let i=-6;i<=6;i++){lay(b.x+i,b.y-6);lay(b.x+i,b.y+6);lay(b.x-6,b.y+i);lay(b.x+6,b.y+i);}
  }
  for(const s of sites)if(s.kind==='town')for(let i=-5;i<=5;i++){for(const [x,y] of [[s.x+i,s.y],[s.x,s.y+i]]){const t=get(x,y);if(t!==T.WATER&&t!==T.RAIL&&t!==T.BRIDGE)set(x,y,T.ROAD);}}
  for(const b of bridges)sites.push({kind:'bridge',x:b.x,y:b.y,a:b.a,sector:-1});
  return {seed,template,tiles,bases,spots:sites,nodes:[]};
}
const SPECIAL={
  /* огромные замёрзшие реки и озеро в центре: мало переправ, бои за мосты и лёд */
  floe:{loops:3,sites:{town:2,factory:3,mine:4,post:4,spring:2,village:5},
    terrain({k,disc,crossing,scatter}){
      scatter(40,2,5,T.DRIFT);scatter(55,2,5,T.FOREST);
      for(const a of RIVER_ANGLES)for(let r=24*k;r<190*k;r+=1.5){
        const w=Math.sin(r/19)*5,c=polar(r,a),n=a*Math.PI/180;disc(c.x-Math.sin(n)*w,c.y+Math.cos(n)*w,12,T.ICE);}
      for(const a of RIVER_ANGLES)for(let r=30*k;r<190*k;r+=1.5){
        const w=Math.sin(r/19)*5,c=polar(r,a),n=a*Math.PI/180;disc(c.x-Math.sin(n)*w,c.y+Math.cos(n)*w,6,T.WATER);}
      disc(CENTRE.x,CENTRE.y,36*k,T.ICE);disc(CENTRE.x,CENTRE.y,15,T.SNOW);
      for(const a of RIVER_ANGLES){const w=r=>Math.sin(r*k/19)*5;
        crossing(a+w(64)/(64*k)*57,64*k,16,T.BRIDGE,true);crossing(a+w(108)/(108*k)*57,108*k,16,T.ROAD);}
    }},
  /* горные стены между сторонами: пройти можно только перевалами */
  mountains:{loops:4,rockCost:600,sites:{town:2,factory:3,mine:5,post:4,spring:2,village:3},
    terrain({k,disc,crossing,scatter}){
      scatter(36,2,4.5,T.DRIFT);scatter(45,1.5,4,T.FOREST);scatter(34,2,6,T.ROCK);
      for(const a of RIVER_ANGLES)for(let r=28*k;r<200*k;r+=1.5){
        const w=Math.sin(r/11)*3,c=polar(r,a),n=a*Math.PI/180;disc(c.x-Math.sin(n)*w,c.y+Math.cos(n)*w,11+Math.sin(r/7)*2,T.ROCK);}
      for(let a=0;a<360;a+=1.5){const gap=BASE_ANGLES.some(b=>Math.abs(((a-b+540)%360)-180)<11);if(!gap){const c=polar(36*k,a);disc(c.x,c.y,5,T.ROCK);}}
      for(const a of RIVER_ANGLES)for(const r of [66,116]){
        const c=polar(r*k,a),n=a*Math.PI/180;
        for(let s=-17;s<=17;s++)disc(c.x-Math.sin(n)*s,c.y+Math.cos(n)*s,3.5,T.SNOW);
        crossing(a,r*k,17,T.ROAD);
      }
    }},
  /* в центре огромный разрушенный город: улицы, развалины и замёрзший канал */
  city:{clear:true,rockCost:40,sites:{town:5,factory:4,mine:2,post:3,spring:1,village:2},
    place({R,k}){return polar((20+Math.sqrt(R())*80)*k,90+(R()-.5)*110);},
    terrain({k,set,disc,line,scatter,bridges}){
      scatter(40,2,5,T.DRIFT);scatter(60,2,5,T.FOREST);
      const rad=84*k,h=(x,y)=>((Math.imul(x*73856093^y*19349663,2654435761))>>>0)%100;
      for(let y=0;y<MH;y++)for(let x=0;x<MW;x++){
        const dist=Math.hypot(x-CENTRE.x,y-CENTRE.y);if(dist>rad+Math.sin(x/9)*4+Math.sin(y/7)*4)continue;
        const gx=((x-CENTRE.x)%11+11)%11,gy=((y-CENTRE.y)%11+11)%11,block=h(Math.floor((x-CENTRE.x)/11),Math.floor((y-CENTRE.y)/11));
        if(gx<=1||gy<=1)set(x,y,T.ROAD);
        else if(block<20)set(x,y,T.SNOW);else set(x,y,gx===2||gy===2||gx===10||gy===10?T.SNOW:T.RUIN);
      }
      const canal=46*k;
      for(let a=0;a<360;a+=.8){const c=polar(canal,a);disc(c.x,c.y,4,T.WATER);}
      for(const a of [...BASE_ANGLES,...RIVER_ANGLES]){
        const from=polar(canal-10,a),to=polar(canal+10,a);
        line(from,to,1,T.BRIDGE,t=>t===T.WATER);line(from,to,1,T.ROAD,t=>t!==T.WATER&&t!==T.BRIDGE);
      }
      for(const a of RIVER_ANGLES){const c=polar(canal,a);bridges.push({x:c.x,y:c.y,a:(a+90)%360,ends:[polar(canal-10,a),polar(canal+10,a)]});}
    }},
  /* сплошной лес и топи, дорог мало — раздолье партизанам */
  taiga:{fill:T.FOREST,sites:{town:1,factory:2,mine:3,post:4,spring:4,village:7},
    terrain({disc,scatter}){
      scatter(150,2,5,T.SNOW);scatter(26,4,11,T.SWAMP);scatter(10,3,7,T.ICE);scatter(16,2,4,T.ROCK);
      disc(CENTRE.x,CENTRE.y,14,T.SNOW);
    }},
  /* три магистрали и два кольца: кто держит рельсы, тот быстрее всех */
  rail:{loops:5,sites:{town:3,factory:5,mine:3,post:3,spring:1,village:4},
    place({R,k}){const ring=[42,92][R()<.4?0:1];return polar((ring+(R()<.5?-1:1)*(8+R()*9))*k,90+(R()-.5)*118);},
    terrain({k,set,disc,line,scatter,bases}){
      scatter(70,2,5,T.DRIFT);scatter(45,2,5,T.FOREST);scatter(6,2,4,T.ROCK);
      for(const r of [42*k,92*k])for(let a=0;a<360;a+=.5){const c=polar(r,a);disc(c.x,c.y,1,T.RAIL);}
      for(const b of bases)line(CENTRE,b,1,T.RAIL);
      disc(CENTRE.x,CENTRE.y,11,T.SNOW,t=>t!==T.RAIL);
      for(let i=-9;i<=9;i++)for(const o of [-6,-3,3,6])set(CENTRE.x+i,CENTRE.y+o,T.RAIL);
      for(const o of [-9,9])for(let j=-6;j<=6;j++)set(CENTRE.x+o,CENTRE.y+j,T.RAIL);
    }}
};
