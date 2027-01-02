'use strict';
/* Рисунки хозяйственных построек. Координаты в клетках, постройка занимает 2×2. */
const snowCap=(x,y,w,h)=>{rect(x,y,w,h,'#f7fbff');rect(x,y+h-.04,w,.04,'#c3d9ee');};
const gable=(x,y,w,h,c,lit)=>{tri(x-.08,y+h,x+w/2,y,x+w+.08,y+h,c);tri(x-.08,y+h,x+w/2,y,x+w/2,y+h,lit);tri(x+w*.18,y+h*.55,x+w/2,y,x+w*.82,y+h*.55,'#f7fbff');};
/* пристройки второй и третьей ступени: рисуются поверх базовой картинки */
const depotBox=(x,y)=>{rect(x,y,.22,.2,'#b98b52');rect(x,y+.08,.22,.03,'#6e4f33');rect(x,y,.22,.05,'#f7fbff');};
const siloTank=(x,y,r,h,c)=>{oval2(x+.08,y+h+.04,r*1.1,r*.45,SHADOW);rect(x-r,y,r*2,h,c);rect(x+r*.25,y,r*.75,h,'#00000025');oval2(x,y+h,r,r*.4,c);oval2(x,y,r,r*.45,'#eef5fa');};
const TIER_ART={
  farm(x,y,col,t){
    /* теплица и силосная башня */
    rect(x-.05,y+1.22,.92,.46,'#3f7a5a');for(let i=0;i<5;i++){rect(x+i*.19,y+1.25,.15,.4,'#bfe8e0');rect(x+i*.19,y+1.25,.05,.4,'#ffffffaa');}rect(x-.08,y+1.2,.98,.07,'#e9f4f6');
    siloTank(x+1.45,y-.12,.22,.85,'#c9ced2');rect(x+1.23,y+.2,.44,.07,col);
    if(t<2)return;
    siloTank(x+1.8,y+.15,.18,.65,'#b9c0c5');
    rect(x+.98,y+1.3,.82,.45,'#7d5a35');gable(x+.98,y+1.04,.82,.28,'#96702c','#bb9140');rect(x+1.28,y+1.48,.22,.27,'#2b231c');
    depotBox(x+.86,y+1.72);depotBox(x+1.82,y+1.62);depotBox(x+1.86,y+1.38);
    seg(x-.02,y+.55,x-.02,y-.2,'#3b332b',.06);rect(x,y-.2,.42,.26,col);rect(x+.07,y-.13,.28,.11,'#f7fbff');
    if(t<3)return;
    /* вторая теплица и элеватор */
    rect(x+.05,y+1.74,.8,.22,'#bfe8e0');for(let i=0;i<5;i++)rect(x+.05+i*.17,y+1.74,.04,.22,'#3f7a5a');
    rect(x+1.1,y-.55,.26,.75,'#d9d2c2');gable(x+1.06,y-.74,.34,.2,'#96702c','#bb9140');
    if(t<4)return;
    siloTank(x+.35,y-.4,.2,.7,'#e0d9c8');siloTank(x+.72,y-.4,.2,.7,'#e0d9c8');rect(x+.15,y-.05,.78,.07,'#ffd34d');
  },
  warehouse(x,y,col,t){
    /* погрузочная рампа, ящики и грузовик */
    rect(x-.08,y+1.42,1.15,.18,'#8a8f93');for(let i=0;i<4;i++)depotBox(x-.02+i*.27,y+1.22);
    rect(x+1.12,y+1.45,.45,.34,'#5f6a55');rect(x+1.57,y+1.52,.25,.27,col);circle(x+1.22,y+1.82,.09,'#1d262b');circle(x+1.68,y+1.82,.09,'#1d262b');
    if(t<2)return;
    /* кран и второй ангар */
    rect(x+1.3,y+.55,.62,.55,'#7d5a35');gable(x+1.3,y+.3,.62,.28,'#4a5a66','#617484');rect(x+1.5,y+.78,.22,.32,'#2b231c');
    seg(x+.05,y+1.4,x+.05,y-.35,'#e0b23a',.09);seg(x-.05,y-.3,x+.9,y-.3,'#e0b23a',.08);seg(x+.75,y-.3,x+.75,y+.02,'#2b3338',.03);depotBox(x+.64,y+.02);
    if(t<3)return;
    /* заглублённый бункер */
    oval2(x+.45,y+1.98,.55,.2,'#6f7a83');rect(x+.28,y+1.86,.34,.18,'#2b231c');snowCap(x+.1,y+1.76,.7,.08);
    if(t<4)return;
    rect(x+1.35,y-.35,.55,.4,'#4a5a66');gable(x+1.35,y-.55,.55,.2,'#33424e','#4a5a66');rect(x+1.52,y-.22,.2,.12,'#ffd34d');
  },
  market(x,y,col,t){
    /* торговые палатки под полосатыми навесами */
    for(let k=0;k<2;k++){const px=x-.05+k*.75;rect(px+.05,y+1.45,.04,.35,'#5d4633');rect(px+.55,y+1.45,.04,.35,'#5d4633');rect(px+.08,y+1.62,.5,.18,'#a37c57');for(let i=0;i<5;i++)rect(px+i*.128,y+1.32,.128,.18,i%2?'#f7fbff':(k?'#2f8f5b':'#c9432f'));}
    for(const [cx,cy] of [[1.62,1.62],[1.76,1.52],[1.7,1.74]])circle(x+cx,y+cy,.08,'#e0b23a');
    if(t<2)return;
    /* здание биржи с колоннами и флагом */
    if(t>=3){rect(x-.08,y-.35,.6,.6,'#c9c2b2');for(let i=0;i<3;i++)rect(x+.02+i*.18,y-.2,.08,.4,'#f7fbff');circle(x+.22,y-.47,.13,'#ffd34d');}
    if(t>=4){tri(x-.14,y-.35,x+.22,y-.78,x+.58,y-.35,'#e0b23a');}
    rect(x+1.15,y+.15,.75,.75,'#d9d2c2');for(let i=0;i<4;i++)rect(x+1.22+i*.18,y+.35,.07,.5,'#f7fbff');tri(x+1.08,y+.17,x+1.52,y-.22,x+1.96,y+.17,'#b9ae97');rect(x+1.12,y+.88,.81,.09,'#8a8f93');
    circle(x+1.52,y+.02,.1,'#ffd34d');seg(x+1.52,y-.22,x+1.52,y-.6,'#3b332b',.05);rect(x+1.52,y-.6,.34,.2,col);
  },
  house(x,y,col,t){
    /* соседние дома, потом многоэтажка */
    const small=(px,py,c)=>{rect(px,py+.2,.55,.42,'#c9a27a');gable(px,py,.55,.22,c,'#b8574a');rect(px+.1,py+.32,.13,.14,'#ffd34d');rect(px+.33,py+.34,.13,.28,'#5a4330');};
    small(x-.1,y+1.18,'#963f37');small(x+1.32,y+1.2,'#3f586e');
    if(t<2)return;
    rect(x+1.38,y-.4,.55,1.35,'#8d99a3');rect(x+1.76,y-.4,.17,1.35,'#6f7a83');for(let r=0;r<5;r++)for(let c=0;c<2;c++)rect(x+1.46+c*.22,y-.28+r*.23,.11,.12,(r+c)%3?'#ffd34d':'#33424e');rect(x+1.34,y-.47,.63,.1,'#f7fbff');rect(x+1.6,y-.68,.04,.22,'#3b332b');rect(x+1.64,y-.68,.24,.14,col);
    if(t<3)return;
    rect(x+.05,y-.35,.42,.95,'#a3aeb8');for(let r=0;r<4;r++)rect(x+.13,y-.22+r*.2,.25,.08,r%2?'#ffd34d':'#33424e');
    if(t<4)return;
    rect(x+.7,y-.75,.38,1.1,'#7f8d99');for(let r=0;r<5;r++)rect(x+.78,y-.62+r*.2,.22,.08,'#ffd34d');seg(x+.89,y-.75,x+.89,y-1.05,'#3b332b',.05);rect(x+.89,y-1.05,.22,.13,col);
  },
  radar(x,y,col,t){
    seg(x+.25,y+.9,x+.25,y+.15,'#3b332b',.05);circle(x+.25,y+.15,.08,'#d3453a');
    if(t<2)return;
    oval2(x+.75,y+.55,.26,.3,'#e6eef2');rect(x+.6,y+.78,.3,.14,'#5d6a72');
    if(t<3)return;
    rect(x+1.75,y+.7,.1,1,'#5d6a72');for(let i=0;i<4;i++)rect(x+1.62,y+.75+i*.18,.36,.05,'#c9d3da');
    if(t<4)return;
    circle(x+.72,y+.12,.34,'#eef5fa');circle(x+.64,y+.03,.1,'#ffffff');rect(x+.5,y+.42,.44,.08,col);
  },
  factory(x,y,col,t){
    /* пристройки растут со ступенью: трубы, конвейер, танковый двор */
    rect(x+1.55,y-.1,.16,.75,'#7a3d30');rect(x+1.53,y-.14,.2,.08,'#f7fbff');
    if(t<2)return;
    rect(x-.08,y+1.72,1.3,.2,'#3b4248');for(let i=0;i<6;i++)circle(x+.04+i*.22,y+1.82,.07,'#8d9aa3');
    if(t<3)return;
    rect(x+1.8,y+.05,.16,.6,'#7a3d30');rect(x+.25,y+1.55,.45,.2,'#5f6a55');rect(x+.6,y+1.6,.25,.07,'#2b3338');
    if(t<4)return;
    rect(x+1.25,y+1.5,.55,.28,'#5f6a55');circle(x+1.52,y+1.5,.14,'#4c5644');rect(x+1.6,y+1.45,.36,.07,'#2b3338');rect(x-.05,y-.35,.4,.25,col);seg(x-.05,y+.4,x-.05,y-.35,'#3b332b',.05);
  },
  plant(x,y,col,t){
    siloTank(x+1.6,y-.05,.2,.7,'#c9ced2');
    if(t<2)return;
    for(let i=0;i<4;i++)depotBox(x-.05+i*.28,y+1.7);
    if(t<3)return;
    rect(x+1.25,y+1.4,.65,.4,'#6f5a42');gable(x+1.25,y+1.2,.65,.2,'#4f6b3d','#678650');for(let i=0;i<3;i++)circle(x+1.38+i*.18,y+1.65,.05,'#ffd34d');
    if(t<4)return;
    siloTank(x+1.95,y+.2,.18,.6,'#e0d9c8');seg(x+.05,y+.4,x+.05,y-.5,'#e0b23a',.08);seg(x-.05,y-.45,x+.8,y-.45,'#e0b23a',.07);rect(x+.55,y-.35,.2,.15,col);
  },
  barracks(x,y,col,t){
    /* плац с мишенями и вышка */
    rect(x-.08,y+1.42,1.2,.42,'#cfd8de');for(let i=0;i<4;i++){const px=x+.08+i*.27;seg(px,y+1.8,px,y+1.55,'#5d4633',.04);circle(px,y+1.53,.1,'#f4f9fc');circle(px,y+1.53,.055,'#c9432f');}
    rect(x+1.25,y+1.25,.65,.5,'#6f5a42');gable(x+1.25,y+1.02,.65,.26,'#4f6b3d','#678650');rect(x+1.48,y+1.48,.18,.27,'#2b231c');
    if(t<2)return;
    rect(x+1.55,y-.25,.34,1.1,'#8a6342');rect(x+1.48,y-.45,.48,.3,'#5a4330');rect(x+1.56,y-.38,.3,.13,'#ffd34d');tri(x+1.42,y-.45,x+1.72,y-.75,x+2.02,y-.45,'#4f6b3d');seg(x+1.72,y-.75,x+1.72,y-1,'#3b332b',.04);rect(x+1.72,y-1,.3,.17,col);
  },
  ammo(x,y,col,t){
    /* штабеля снарядов и второй бункер */
    for(let r=0;r<2;r++)for(let i=0;i<4-r;i++){const px=x+.02+i*.2+r*.1,py=y+1.68-r*.2;rect(px,py,.13,.2,'#8a8f6a');tri(px,py,px+.065,py-.1,px+.13,py,'#d9a94a');}
    ctx.fillStyle='#59644f';ctx.beginPath();ctx.ellipse(x+1.55,y+1.7,.42,.42,0,Math.PI,0);ctx.fill();rect(x+1.45,y+1.45,.2,.25,'#2b231c');
    if(t<2)return;
    for(const px of [x+1.45,x+1.75]){rect(px,y-.3,.18,.85,'#7a4a3d');rect(px-.02,y-.33,.22,.08,'#f7fbff');circle(px+.09,y-.48,.11,'#c9d1d6aa');}
    rect(x-.05,y-.1,.36,.36,'#e0b23a');tri(x+.02,y+.2,x+.13,y-.04,x+.24,y+.2,'#2b231c');rect(x-.05,y-.17,.36,.07,col);
  },
  repair(x,y,col,t){
    /* эстакада с танком и кран */
    rect(x-.08,y+1.55,1.05,.14,'#8a8f93');rect(x+.02,y+1.69,.1,.18,'#6f7a83');rect(x+.76,y+1.69,.1,.18,'#6f7a83');rect(x+.08,y+1.3,.78,.25,'#4d5746');rect(x+.28,y+1.14,.34,.18,'#5f6a55');rect(x+.6,y+1.19,.42,.06,'#1d262b');
    for(let i=0;i<4;i++)circle(x+.18+i*.2,y+1.53,.07,'#1d262b');
    if(t<2)return;
    seg(x+1.8,y+1.75,x+1.8,y-.15,'#e0b23a',.09);seg(x+1.92,y-.1,x+.9,y-.1,'#e0b23a',.08);seg(x+1.05,y-.1,x+1.05,y+.3,'#2b3338',.03);circle(x+1.05,y+.38,.1,'#c4ced4');circle(x+1.05,y+.38,.04,'#5d6a72');
    rect(x+1.15,y+1.4,.55,.4,'#46525c');rect(x+1.15,y+1.35,.55,.08,col);circle(x+1.42,y+1.62,.09,'#ffd34d');
  },
  hospital(x,y,col,t){
    /* санитарные палатки и крылатый корпус */
    const tent=(px,py)=>{tri(px,py+.45,px+.34,py,px+.68,py+.45,'#e3ddd0');tri(px,py+.45,px+.34,py,px+.34,py+.45,'#f7fbff');rect(px+.29,py+.18,.1,.2,'#c9432f');rect(px+.24,py+.23,.2,.1,'#c9432f');};
    tent(x-.12,y+1.3);tent(x+1.28,y+1.32);
    if(t<2)return;
    rect(x+1.35,y-.25,.6,1.15,'#e3ddd0');rect(x+1.78,y-.25,.17,1.15,'#c9c2b4');for(let r=0;r<4;r++)for(let c=0;c<2;c++)rect(x+1.45+c*.22,y+.05+r*.2,.11,.11,'#7fb4d8');rect(x+1.3,y-.32,.7,.09,'#c9432f');circle(x+1.65,y-.55,.19,'#f7fbff');rect(x+1.61,y-.68,.08,.26,'#c9432f');rect(x+1.52,y-.59,.26,.08,'#c9432f');rect(x-.02,y-.1,.3,.18,col);
  },
  school(x,y,col,t){
    /* спортплощадка и башня с часами */
    rect(x-.08,y+1.45,1,.4,'#cfd8de');seg(x+.05,y+1.78,x+.05,y+1.5,'#5d4633',.05);seg(x+.75,y+1.78,x+.75,y+1.5,'#5d4633',.05);seg(x+.05,y+1.5,x+.75,y+1.5,'#5d4633',.05);circle(x+.42,y+1.72,.09,'#c9432f');
    rect(x+1.3,y+1.2,.62,.55,'#b98b6a');gable(x+1.3,y+.98,.62,.25,'#4a5a66','#617484');for(let i=0;i<3;i++)rect(x+1.38+i*.18,y+1.36,.11,.15,'#ffd34d');
    if(t<2)return;
    rect(x+1.5,y-.25,.4,1.15,'#c9a27a');tri(x+1.42,y-.25,x+1.7,y-.7,x+1.98,y-.25,'#6f4a37');circle(x+1.7,y,.14,'#f7fbff');seg(x+1.7,y,x+1.7,y-.09,'#1d262b',.03);seg(x+1.7,y,x+1.77,y,'#1d262b',.03);seg(x+1.7,y-.7,x+1.7,y-.95,'#3b332b',.04);rect(x+1.7,y-.95,.3,.16,col);
  },
  lab(x,y,col,t){
    /* антенны и купол обсерватории */
    seg(x+.12,y+1.8,x+.12,y+1.05,'#8a8f93',.06);circle(x+.12,y+1.05,.14,'#eef5fa');circle(x+.12,y+1.05,.06,'#6265bb');
    rect(x+1.25,y+1.35,.65,.42,'#8d99a3');ctx.fillStyle='#dfe8ee';ctx.beginPath();ctx.arc(x+1.57,y+1.36,.32,Math.PI,0);ctx.fill();seg(x+1.57,y+1.3,x+1.8,y+1.02,'#46489a',.09);
    if(t<2)return;
    rect(x+1.45,y-.2,.45,1,'#6265bb');for(let r=0;r<4;r++)rect(x+1.53,y-.08+r*.21,.29,.09,'#bfe8f4');rect(x+1.4,y-.27,.55,.09,'#f7fbff');seg(x+1.67,y-.27,x+1.67,y-.75,'#3b332b',.04);circle(x+1.67,y-.78,.08,'#ff9d3d');rect(x-.02,y-.1,.34,.2,col);
  },
  airfield(x,y,col,t){
    /* второй ангар и топливозаправщик; на третьей ступени — вышка и радар */
    ctx.fillStyle='#59644f';ctx.beginPath();ctx.arc(x+2.2,y+.75,.55,Math.PI,0);ctx.fill();rect(x+1.65,y+.75,1.1,.16,'#3c4436');
    rect(x+1.4,y+2.35,.75,.32,'#c6d0d6');rect(x+2.15,y+2.3,.3,.37,col);circle(x+1.55,y+2.72,.1,'#1d262b');circle(x+2.3,y+2.72,.1,'#1d262b');
    if(t<2)return;
    rect(x+3.2,y+1.6,.4,1.2,'#9ba7ae');rect(x+3.05,y+1.25,.7,.42,'#2f4f66');rect(x+3.1,y+1.33,.6,.2,'#9fe0f0');rect(x+3.0,y+1.18,.8,.1,'#f7fbff');
    seg(x+.45,y+3.1,x+.45,y+2.55,'#8a8f93',.08);ctx.save();ctx.translate(x+.45,y+2.5);ctx.rotate(-.5);oval2(0,0,.42,.16,'#e6eef2');ctx.restore();
  },
  port(x,y,col,t){
    /* причал с краном; на третьей ступени — штаб флота */
    rect(x-.15,y+1.55,1.3,.2,'#8a6c49');for(let i=0;i<5;i++)rect(x-.1+i*.28,y+1.72,.07,.2,'#5d4633');
    seg(x+.2,y+1.55,x+.2,y+.2,'#e0b23a',.09);seg(x+.1,y+.25,x+1,y+.25,'#e0b23a',.08);seg(x+.85,y+.25,x+.85,y+.75,'#2b3338',.03);depotBox(x+.74,y+.75);
    if(t<2)return;
    rect(x+1.25,y+.2,.7,.95,'#d9d2c2');for(let i=0;i<3;i++)rect(x+1.33+i*.21,y+.45,.09,.5,'#2f4f66');tri(x+1.18,y+.22,x+1.6,y-.2,x+2.02,y+.22,'#2f6656');circle(x+1.6,y+.06,.09,'#ffd34d');
    seg(x+1.6,y-.2,x+1.6,y-.75,'#3b332b',.05);rect(x+1.6,y-.75,.36,.2,col);circle(x+1.6,y+1.5,.16,'#2b3338');seg(x+1.6,y+1.25,x+1.6,y+1.85,'#2b3338',.07);seg(x+1.4,y+1.72,x+1.8,y+1.72,'#2b3338',.07);
  },
  oil(x,y,col,t){
    /* ректификационная колонна с площадками */
    rect(x+1.58,y-.35,.26,1.05,'#aab6bd');rect(x+1.74,y-.35,.1,1.05,'#7d8a92');oval2(x+1.71,y-.35,.13,.07,'#eef5fa');
    for(const hy of [-.1,.2,.48])rect(x+1.5,y+hy,.42,.06,'#d9a94a');seg(x+1.58,y+.6,x+1.35,y+.75,'#2b3338',.08);
    circle(x+1.71,y-.46,.09,'#ff9d3d');circle(x+1.71,y-.49,.045,'#ffd34d');
    if(t<2)return;
    rect(x-.06,y+1.62,.95,.3,'#3b4248');for(let i=0;i<3;i++){rect(x+.04+i*.3,y+1.4,.14,.34,i%2?'#e0b23a':'#c9432f');rect(x+.07+i*.3,y+1.45,.08,.08,'#eef5fa');}
    rect(x+.02,y+1.3,.9,.08,col);
    rect(x+1.02,y+1.68,.55,.22,'#c6d0d6');oval2(x+1.02,y+1.79,.06,.11,'#8d9aa3');rect(x+1.6,y+1.64,.24,.26,col);circle(x+1.14,y+1.93,.08,'#1d262b');circle(x+1.5,y+1.93,.08,'#1d262b');circle(x+1.72,y+1.93,.08,'#1d262b');
    if(t<3)return;
    /* реакторные шары */
    for(const px of [.2,.62]){circle(x+px,y-.18,.21,'#c6d0d6');circle(x+px-.06,y-.25,.07,'#eef5fa');rect(x+px-.04,y+.02,.08,.22,'#5d6a72');}
    if(t<4)return;
    /* обваловка и знак хранилища */
    rect(x-.12,y+1.98,2.15,.12,'#6f6550');rect(x+.86,y-.42,.4,.26,'#ffd34d');rect(x+.93,y-.35,.26,.1,'#1d262b');
  },
  sawmill(x,y,col,t){
    /* сушильный цех с трубой и штабель досок */
    rect(x-.05,y+1.25,.95,.55,'#96704a');for(let i=1;i<6;i++)rect(x-.05+i*.16,y+1.25,.025,.55,'#00000030');gable(x-.05,y+1,.95,.28,'#5a4330','#74583f');rect(x+.3,y+1.48,.25,.32,'#2b231c');
    rect(x+.72,y+.82,.14,.4,'#7a3d30');rect(x+.7,y+.8,.18,.07,'#f7fbff');
    for(let i=0;i<4;i++)rect(x+1.05,y+1.78-i*.09,.75,.07,i%2?'#d2a870':'#b98b52');
    if(t<2)return;
    /* кран-балка */
    seg(x+1.75,y+1.4,x+1.75,y-.3,'#e0b23a',.09);seg(x+1.9,y-.3,x+.95,y-.3,'#e0b23a',.08);seg(x+1.75,y-.05,x+1.35,y-.3,'#b88f24',.05);seg(x+1.1,y-.3,x+1.1,y+.12,'#2b3338',.03);rect(x+.95,y+.12,.32,.11,'#d2a870');
    rect(x-.02,y-.15,.34,.45,'#8a8f93');rect(x-.05,y-.2,.4,.1,col);rect(x+.08,y+.05,.12,.12,'#ffd34d');
    if(t<3)return;
    /* сборный дом на площадке */
    rect(x+.42,y-.05,.52,.4,'#d2a870');gable(x+.42,y-.3,.52,.26,'#8a4a3a','#a85f4a');rect(x+.6,y+.12,.15,.23,'#2b231c');
    if(t<4)return;
    /* инженерный цех: ежи и шестерня */
    for(const px of [.1,.45,.8]){seg(x+px,y+1.86,x+px+.22,y+2.04,'#3b4248',.06);seg(x+px+.22,y+1.86,x+px,y+2.04,'#3b4248',.06);}
    circle(x+1.38,y+.55,.17,'#8d9aa3');circle(x+1.38,y+.55,.07,'#2b3338');
  }
};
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
  radar(x,y,col){
    /* будка оператора, мачта и вращающаяся антенна */
    oval2(x+1,y+1.5,.95,.35,SHADOW);
    rect(x+.1,y+1.05,.85,.65,'#6d7a66');gable(x+.1,y+.82,.85,.26,'#4c5545','#68735c');rect(x+.32,y+1.3,.2,.4,'#2b231c');rect(x+.6,y+1.2,.22,.16,'#ffd34d');rect(x+.1,y+1.64,.85,.06,col);
    seg(x+1.4,y+1.7,x+1.4,y+.4,'#5d6a72',.1);seg(x+1.15,y+1.7,x+1.4,y+.9,'#5d6a72',.05);seg(x+1.65,y+1.7,x+1.4,y+.9,'#5d6a72',.05);
    const w=.15+.45*Math.abs(Math.cos(R.t*1.6));
    oval2(x+1.4,y+.32,w,.3,'#c9d3da');oval2(x+1.4,y+.32,w*.6,.18,'#8d9aa3');circle(x+1.4,y+.32,.05,'#d3453a');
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
