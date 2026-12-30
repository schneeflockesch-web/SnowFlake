/* Кэш спрайтов: фигурки и постройки рисуются один раз в маленький холст и дальше штампуются картинкой. */
const spriteCache=new Map();
const SPRITE_MAX=700;
const spriteScale=()=>Math.max(8,Math.ceil(cam.z*cam.dpr/6)*6);
/* half — половина стороны спрайта в тайлах; paint рисует вокруг точки (0,0) обычными функциями карты */
function cachedSprite(key,half,paint){
  const k=spriteScale(),id=k+'|'+R.quality+'|'+key;
  let s=spriteCache.get(id);
  if(!s){
    if(spriteCache.size>=SPRITE_MAX)spriteCache.clear();
    s=document.createElement('canvas');s.width=s.height=Math.ceil(half*2*k);
    const g=s.getContext('2d');g.translate(s.width/2,s.height/2);g.scale(k,k);
    const main=ctx;ctx=g;try{paint();}finally{ctx=main;}
    spriteCache.set(id,s);
  }
  const w=s.width/k;return {img:s,w};
}
function stampSprite(key,x,y,half,paint){const s=cachedSprite(key,half,paint);ctx.drawImage(s.img,x-s.w/2,y-s.w/2,s.w,s.w);}
