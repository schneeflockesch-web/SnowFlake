// Рисует снежинку и заставку в PNG без сторонних библиотек: node tools/make-icons.js
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const out=path.join(__dirname,'../android-res');
const CRC=new Int32Array(256).map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n;});
const crc=b=>{let c=-1;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return (c^-1)>>>0;};
function png(file,w,h,rgba){
  const chunk=(t,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(t,4);d.copy(b,8);b.writeUInt32BE(crc(b.subarray(4,8+d.length)),8+d.length);return b;};
  const head=Buffer.alloc(13);head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head[8]=8;head[9]=6;
  const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++)rgba.copy(raw,y*(w*4+1)+1,y*w*4,(y+1)*w*4);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
}
/* снежинка: 6 лучей с двумя парами веточек, радиус 1 */
const FLAKE=[];
for(let i=0;i<6;i++){const a=i*Math.PI/3-Math.PI/2,c=Math.cos(a),s=Math.sin(a),p=(r,off)=>[c*r-s*off,s*r+c*off];
  FLAKE.push([p(0,0),p(1,0)]);for(const [r,l] of [[.62,.26],[.34,.19]])for(const side of [-1,1])FLAKE.push([p(r,0),p(r+l*.8,side*l)]);}
/* штриховые буквы для надписи SnowWar в клетке 1×1.4 */
const FONT={S:[[[1,.15],[.7,0],[.25,0],[0,.25],[.1,.55],[.5,.7],[.9,.85],[1,1.15],[.75,1.4],[.3,1.4],[0,1.25]]],n:[[[0,1.4],[0,.5]],[[0,.75],[.35,.5],[.7,.5],[.85,.7],[.85,1.4]]],
  o:[[[.25,.5],[.65,.5],[.9,.75],[.9,1.15],[.65,1.4],[.25,1.4],[0,1.15],[0,.75],[.25,.5]]],w:[[[0,.5],[.28,1.4],[.6,.75],[.92,1.4],[1.2,.5]]],
  W:[[[0,0],[.35,1.4],[.75,.45],[1.15,1.4],[1.5,0]]],a:[[[.1,.6],[.45,.5],[.75,.6],[.85,.85],[.85,1.4]],[[.85,.95],[.3,.95],[0,1.17],[.25,1.4],[.6,1.4],[.85,1.2]]],r:[[[0,1.4],[0,.5]],[[0,.8],[.3,.5],[.65,.52]]]};
const WIDTH={S:1,n:.85,o:.9,w:1.2,W:1.5,a:.85,r:.65};
function textSegs(str,cx,y,size){const gap=.3,total=[...str].reduce((a,ch)=>a+WIDTH[ch]+gap,-gap);let x=cx-total*size/2;const segs=[];
  for(const ch of str){for(const line of FONT[ch])for(let i=1;i<line.length;i++)segs.push([[x+line[i-1][0]*size,y+line[i-1][1]*size],[x+line[i][0]*size,y+line[i][1]*size]]);x+=(WIDTH[ch]+gap)*size;}return segs;}
function strokes(buf,w,h,segs,width,color){
  for(const [[ax,ay],[bx,by]] of segs){
    const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1,r=width/2+1;
    for(let y=Math.max(0,Math.floor(Math.min(ay,by)-r));y<Math.min(h,Math.max(ay,by)+r);y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-r));x<Math.min(w,Math.max(ax,bx)+r);x++){
      const t=Math.max(0,Math.min(1,((x+.5-ax)*dx+(y+.5-ay)*dy)/l)),d=Math.hypot(x+.5-ax-dx*t,y+.5-ay-dy*t),a=Math.max(0,Math.min(1,width/2+.5-d));
      if(!a)continue;const i=(y*w+x)*4,old=buf[i+3]/255,na=a+old*(1-a);
      for(let k=0;k<3;k++)buf[i+k]=Math.round((color[k]*a+buf[i+k]*old*(1-a))/na);buf[i+3]=Math.max(buf[i+3],Math.round(na*255));
    }
  }
}
const top=[30,66,102],bottom=[9,21,36],ice=[232,246,255],glow=[127,196,240];
function image(w,h,{bg,shape,flake,title}){
  const buf=Buffer.alloc(w*h*4);
  if(bg)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=y/h,i=(y*w+x)*4;let a=1;
    if(shape==='round')a=Math.max(0,Math.min(1,w/2-Math.hypot(x+.5-w/2,y+.5-h/2)));
    if(shape==='square'){const r=w*.18,qx=Math.max(r-x-.5,x+.5-(w-r),0),qy=Math.max(r-y-.5,y+.5-(h-r),0);a=Math.max(0,Math.min(1,r-Math.hypot(qx,qy)));}
    for(let c=0;c<3;c++)buf[i+c]=Math.round(top[c]+(bottom[c]-top[c])*k);buf[i+3]=Math.round(a*255);
  }
  const R=Math.min(w,h)*flake,cx=w/2,cy=title?h/2-R*.45:h/2;
  const segs=FLAKE.map(s=>s.map(([x,y])=>[cx+x*R,cy+y*R]));
  strokes(buf,w,h,segs,R*.17,glow);strokes(buf,w,h,segs,R*.085,ice);
  if(title){const size=Math.min(w,h)*.075;strokes(buf,w,h,textSegs('SnowWar',w/2,cy+R+size*.9,size),size*.19,ice);}
  return buf;
}
const sizes={mdpi:1,hdpi:1.5,xhdpi:2,xxhdpi:3,xxxhdpi:4};
for(const [d,k] of Object.entries(sizes)){
  const s=48*k,f=108*k,dir=path.join(out,'mipmap-'+d);
  png(path.join(dir,'ic_launcher.png'),s,s,image(s,s,{bg:true,shape:'square',flake:.37}));
  png(path.join(dir,'ic_launcher_round.png'),s,s,image(s,s,{bg:true,shape:'round',flake:.35}));
  png(path.join(dir,'ic_launcher_foreground.png'),f,f,image(f,f,{flake:.27}));
}
fs.mkdirSync(path.join(out,'drawable'),{recursive:true});fs.mkdirSync(path.join(out,'mipmap-anydpi-v26'),{recursive:true});
fs.writeFileSync(path.join(out,'drawable/ic_launcher_bg.xml'),'<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android"><gradient android:angle="270" android:startColor="#1E4266" android:endColor="#091524"/></shape>\n');
const adaptive='<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n  <background android:drawable="@drawable/ic_launcher_bg"/>\n  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n';
for(const n of ['ic_launcher','ic_launcher_round'])fs.writeFileSync(path.join(out,'mipmap-anydpi-v26',n+'.xml'),adaptive);
png(path.join(out,'preview-512.png'),512,512,image(512,512,{bg:true,shape:'square',flake:.37}));
const line=([[a,b],[c,d]])=>`M${a.toFixed(3)} ${b.toFixed(3)}L${c.toFixed(3)} ${d.toFixed(3)}`;
fs.writeFileSync(path.join(__dirname,'../assets/icon.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1.35 -1.35 2.7 2.7"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#1e4266"/><stop offset="1" stop-color="#091524"/></linearGradient></defs><rect x="-1.35" y="-1.35" width="2.7" height="2.7" rx=".5" fill="url(#b)"/><g fill="none" stroke-linecap="round"><path d="${FLAKE.map(line).join('')}" stroke="#7fc4f0" stroke-width=".17"/><path d="${FLAKE.map(line).join('')}" stroke="#e8f6ff" stroke-width=".085"/></g></svg>\n`);
module.exports={png,image};
