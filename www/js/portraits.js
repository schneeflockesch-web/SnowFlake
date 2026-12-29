'use strict';
/* Портреты для карточек: те же функции рисования, что и на поле боя, но в маленький холст. */
const portraits=new Map();
function paintPortrait(w,h,scale,paint){
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
  const main=ctx,old={x:cam.x,y:cam.y,z:cam.z,w:cam.w,h:cam.h},q=R.quality,t=R.t;
  g.translate(w/2,h/2);g.scale(scale,scale);
  ctx=g;Object.assign(cam,{x:0,y:0,z:17,w:2000,h:2000});R.quality=1;R.t=0;
  try{paint(g);}finally{ctx=main;Object.assign(cam,old);R.quality=q;R.t=t;}
  return c.toDataURL();
}
function portrait(kind,key){
  const fk=G.sides[0].faction,id=fk+':'+kind+':'+key;
  let url=portraits.get(id);if(url)return url;
  if(kind==='unit'){
    const b=C.units[key],big=['heavy','spg','bomber','destroyer','air'].includes(key);
    const scale=b.type==='inf'?100:b.type==='air'?(key==='bomber'?30:46):b.cat==='sea'?(big?36:48):big?46:56;
    url=paintPortrait(180,112,scale,()=>{
      const u={id:-1,side:0,role:key,x:b.type==='air'?-.3:0,y:b.type==='air'?-.4:0,a:-.42,hp:1,max:1,xp:0,tx:null,fuel:1e9};
      u.px=u.x;u.py=u.y;drawUnit(u,1);});
  } else {
    const d=C.buildings[key],n=d.size,air=key==='airfield';
    url=paintPortrait(180,112,d.tower?62:n>=3?30:40,()=>{
      ctx.translate(0,d.tower?0:.2);
      drawBuilding({id:-1,side:0,type:key,tx:-n/2,ty:-n/2,x:0,y:0,lv:1,build:0,hp:1e9,a:-.45,up:{},ruined:false,spent:0});});
  }
  portraits.set(id,url);return url;
}
const art=(kind,key,badge='')=>`<span class="art"><img alt="" src="${portrait(kind,key)}">${badge}</span>`;
