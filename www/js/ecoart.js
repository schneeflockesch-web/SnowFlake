'use strict';
/* Рисунки хозяйственных построек. Координаты в клетках, постройка занимает 2×2. */
const snowCap=(x,y,w,h)=>{rect(x,y,w,h,'#f7fbff');rect(x,y+h-.04,w,.04,'#c3d9ee');};
const gable=(x,y,w,h,c,lit)=>{tri(x-.08,y+h,x+w/2,y,x+w+.08,y+h,c);tri(x-.08,y+h,x+w/2,y,x+w/2,y+h,lit);tri(x+w*.18,y+h*.55,x+w/2,y,x+w*.82,y+h*.55,'#f7fbff');};
const PAINT={
  tbag(x,y,col){
    for(let row=0;row<2;row++)for(let i=0;i<8-row;i++){const a=.5+(i+row*.5)*.74,px=x+.5+Math.cos(a)*(.44-row*.03),py=y+.55+Math.sin(a)*(.34-row*.03)-row*.14;
      oval(ctx,px,py,.17,.11,'#6f6550');oval(ctx,px,py-.035,.155,.095,row?'#cdbd97':'#b5a47e');}
    oval(ctx,x+.5,y+.55,.2,.13,'#7c6b52');rect(x+.44,y-.02,.04,.34,'#5a4330');rect(x+.48,y-.02,.24,.15,col);
  },
  checkpoint(x,y,col){
    for(let i=0;i<4;i++){const bx=x+.05+i*.28;oval2(bx,y+.92,.19,.13,'#9a8c66');oval2(bx,y+.88,.13,.07,'#f4f9fc');}
    rect(x+.05,y-.05,.62,.62,'#8a6342');rect(x+.24,y+.2,.2,.37,'#2b231c');gable(x+.05,y-.38,.62,.34,'#4a5a66','#617484');
    for(let i=0;i<6;i++)rect(x+.05+i*.18,y+.64,.18,.13,i%2?'#f4f9fc':'#d3453a');circle(x+.05,y+.7,.11,'#2b3338');rect(x+.78,y,.3,.2,col);seg(x+.78,y+.6,x+.78,y,'#3b332b',.05);
  },
  oil(x,y,col){
    rect(x+.06,y+.2,1.72,1.55,'#5b636a');rect(x+.1,y+.24,1.64,1.47,'#8b949b');
    for(const [cx,cy,r] of [[x+.55,y+.68,.43],[x+1.35,y+.95,.38]]){oval2(cx+.12,cy+.42,r,r*.45,SHADOW);rect(cx-r,cy-.28,r*2,.62,'#c6d0d6');rect(cx+r*.3,cy-.28,r*.7,.62,'#8d9aa3');oval2(cx,cy+.34,r,r*.38,'#9ba7ae');oval2(cx,cy-.28,r,r*.42,'#eef5fa');oval2(cx,cy-.28,r*.3,r*.14,'#6f7c85');rect(cx-r,cy-.02,r*2,.1,col);}
    seg(x+.55,y+1.15,x+.55,y+1.5,'#2b3338',.1);seg(x+.55,y+1.5,x+1.5,y+1.5,'#2b3338',.1);seg(x+1.35,y+1.3,x+1.35,y+1.5,'#2b3338',.1);
    for(const [bx,by] of [[1.55,1.62],[1.76,1.5],[.2,1.6]]){oval2(x+bx,y+by+.14,.11,.05,SHADOW);rect(x+bx-.1,y+by-.12,.2,.26,'#a8432f');rect(x+bx-.1,y+by-.03,.2,.04,'#5b241a');oval2(x+bx,y+by-.12,.1,.045,'#d9735c');}
  },
  farm(x,y,col){
    rect(x-.02,y+.95,1.88,.85,'#c9b391');for(let i=0;i<7;i++){rect(x+.08+i*.26,y+1,.12,.75,'#8d6f4a');rect(x+.08+i*.26,y+1,.05,.75,'#f4f9fc');}
    rect(x+.15,y+.55,1.05,.6,'#b0493a');for(let i=1;i<6;i++)rect(x+.15+i*.17,y+.55,.02,.6,'#00000035');
    gable(x+.15,y+.08,1.05,.5,'#6f4a37','#8a5f46');
    rect(x+.53,y+.75,.3,.4,'#e8e0d0');seg(x+.55,y+.77,x+.81,y+1.13,'#8a5f46',.04);seg(x+.81,y+.77,x+.55,y+1.13,'#8a5f46',.04);circle(x+.68,y+.42,.08,col);
    for(const [hx,hy] of [[1.55,.75],[1.68,1.12]]){oval2(x+hx+.08,y+hy+.12,.24,.12,SHADOW);oval2(x+hx,y+hy,.23,.2,'#d9a94a');oval2(x+hx-.06,y+hy-.06,.1,.07,'#f2cf7a');snowCap(x+hx-.12,y+hy-.22,.24,.07);}
    for(let i=0;i<8;i++)rect(x+i*.26,y+1.78,.05,.18,'#5d4633');rect(x,y+1.83,1.87,.04,'#5d4633');
  },
  sawmill(x,y,col){
    rect(x+.1,y+.35,1.05,.8,'#8a6c49');for(let i=0;i<5;i++)rect(x+.1,y+.45+i*.15,1.05,.03,'#00000030');
    rect(x+.3,y+.62,.6,.53,'#2b231c');gable(x+.1,y-.02,1.05,.42,'#4d6b4a','#66875f');
    circle(x+.6,y+.9,.2,'#c4ced4');for(let i=0;i<8;i++){const a=i*.785+R.t*4;circle(x+.6+Math.cos(a)*.21,y+.9+Math.sin(a)*.21,.04,'#e6eef2');}circle(x+.6,y+.9,.05,'#5d6a72');
    for(const [lx,ly] of [[.2,1.5],[.48,1.5],[.76,1.5],[.34,1.3],[.62,1.3],[.48,1.1]].map(p=>[p[0]+.95,p[1]])){circle(x+lx,y+ly,.14,'#6e4f33');circle(x+lx,y+ly,.095,'#d2a870');circle(x+lx,y+ly,.035,'#8a6238');}
    snowCap(x+1.33,y+.92,.3,.08);rect(x+.15,y+1.4,.7,.14,'#d2a870');rect(x+.25,y+1.58,.7,.14,'#c29660');circle(x+1.5,y+.55,.09,col);
  },
  ammo(x,y,col){
    oval2(x+1,y+1.45,.95,.35,SHADOW);
    ctx.fillStyle='#68735c';ctx.beginPath();ctx.ellipse(x+.85,y+1.15,.82,.75,0,Math.PI,0);ctx.fill();
    ctx.fillStyle='#f7fbff';ctx.beginPath();ctx.ellipse(x+.85,y+.72,.56,.32,0,Math.PI,0);ctx.fill();
    rect(x+.03,y+1.1,1.64,.3,'#4c5545');rect(x+.55,y+.85,.6,.55,'#232a24');rect(x+.6,y+.9,.23,.5,'#47513f');rect(x+.87,y+.9,.23,.5,'#47513f');rect(x+.55,y+.8,.6,.08,col);
    for(const [cx,cy] of [[1.55,1.35],[1.3,1.55],[.1,1.45]]){rect(x+cx,y+cy,.34,.28,'#8c7150');rect(x+cx+.03,y+cy+.1,.28,.06,'#e8c34a');snowCap(x+cx,y+cy,.34,.07);}
    for(let i=0;i<3;i++){const sx=x+.62+i*.17;rect(sx,y+1.6,.09,.2,'#d0a24a');tri(sx,y+1.6,sx+.045,y+1.48,sx+.09,y+1.6,'#8a5a30');}
  },
  repair(x,y,col){
    rect(x+.05,y+1.05,1.8,.7,'#6c747a');for(let i=0;i<6;i++)rect(x+.1+i*.3,y+1.68,.16,.07,'#f2d48a');
    rect(x+.15,y+.55,1.55,.75,'#7d8c99');ctx.fillStyle='#53687c';ctx.beginPath();ctx.ellipse(x+.925,y+.56,.8,.45,0,Math.PI,0);ctx.fill();
    ctx.fillStyle='#f7fbff';ctx.beginPath();ctx.ellipse(x+.925,y+.32,.52,.2,0,Math.PI,0);ctx.fill();
    rect(x+.42,y+.75,1,.55,'#20272d');rect(x+.55,y+.98,.7,.24,'#6f7b4c');rect(x+.75,y+.86,.3,.16,'#86925d');rect(x+1.02,y+.9,.34,.06,'#3a4228');rect(x+.5,y+1.18,.8,.1,'#15191c');
    circle(x+.925,y+.55,.17,'#0f1a24');seg(x+.85,y+.62,x+1,y+.48,'#f2d48a',.06);circle(x+1.01,y+.47,.055,'#f2d48a');circle(x+.84,y+.63,.04,'#f2d48a');rect(x+.15,y+.72,.2,.14,col);
  },
  market(x,y,col){
    rect(x,y+.25,1.84,1.5,'#c8bca855');
    for(const [sx,sy,c] of [[.08,.3,'#c4453b'],[1,.45,'#3f74a8'],[.45,1.08,'#d29a2e']]){
      oval2(x+sx+.45,y+sy+.62,.45,.14,SHADOW);rect(x+sx+.06,y+sy+.2,.05,.42,'#5d4633');rect(x+sx+.67,y+sy+.2,.05,.42,'#5d4633');rect(x+sx+.04,y+sy+.4,.72,.2,'#a37c57');
      for(let i=0;i<3;i++)circle(x+sx+.18+i*.22,y+sy+.4,.075,['#e07a3a','#c23b31','#e6c15a'][i]);
      for(let i=0;i<6;i++)rect(x+sx+i*.13,y+sy,.13,.22,i%2?'#f7fbff':c);for(let i=0;i<6;i++)circle(x+sx+.065+i*.13,y+sy+.22,.065,i%2?'#f7fbff':c);snowCap(x+sx,y+sy-.05,.78,.07);}
    circle(x+1.55,y+1.45,.09,col);
  },
  school(x,y,col){
    oval2(x+1.05,y+1.5,.95,.3,SHADOW);rect(x+.05,y+.65,1.75,.82,'#d9b36c');rect(x+1.3,y+.65,.5,.82,'#b9914f');
    for(let i=0;i<5;i++){if(i===2)continue;rect(x+.17+i*.33,y+.85,.2,.3,'#f4efe4');rect(x+.195+i*.33,y+.875,.15,.25,'#ffc766');rect(x+.26+i*.33,y+.875,.02,.25,'#6a4a30');}
    rect(x+.8,y+.95,.28,.52,'#6b4330');gable(x+.62,y+.38,.64,.3,'#3f586e','#56738c');
    rect(x+.05,y+.4,1.75,.28,'#56738c');snowCap(x+.05,y+.36,1.75,.14);
    rect(x+.79,y+.02,.3,.4,'#d9b36c');gable(x+.79,y-.3,.3,.32,'#3f586e','#56738c');circle(x+.94,y+.2,.08,'#f2d48a');
    seg(x+1.68,y+1.5,x+1.68,y+.1,'#3b332b',.05);rect(x+1.7,y+.1,.3,.2,col);
    rect(x+.7,y+1.47,.48,.12,'#8d949a');
  }
};
