'use strict';
/* Кнопки и рисунок: плацдарм, свои дороги, стены, специализации объектов. */
let frontierMode=null;
const ROAD_NAMES={1:'Колея',2:'Дорога',3:'Шоссе'};
function frontierTap(x,y){
  const m=frontierMode;
  if(!m.a){m.a={x,y};toast('Начало отмечено. Кликните, где конец');return;}
  if(m.type==='road'){
    const r=buildRoadLine(0,m.a.x,m.a.y,x,y,m.lv);
    if(r.why)toast(r.why[0].toUpperCase()+r.why.slice(1));else{toast(`${ROAD_NAMES[m.lv]}: ${r.n} клеток за ${r.money} припасов${r.wood?' и '+r.wood+' дерева':''}`);autosave();}
  } else {
    const n=buildWalls(0,lineCells(m.a.x,m.a.y,x,y));
    toast(n?`Стена: ${n} секций`:'Здесь стену не поставить или не хватает припасов и дерева');if(n)autosave();
  }
  m.a=null;
}
const wallResult=n=>{toast(n?`Построено секций: ${n}`:'Нечего строить: уже стоит, нет места или не хватает припасов и дерева');if(n)autosave();refresh();};
Object.assign(ACTIONS,{
  roadmode(d){const lv=+d.k;frontierMode={type:'road',lv,a:null};sel.clear();toast(`${ROAD_NAMES[lv]}: кликните начало, потом конец. Esc — выйти`);refresh();},
  wallline(){frontierMode={type:'wall',a:null};sel.clear();toast('Стена: кликните начало, потом конец. Esc — выйти');refresh();},
  fcancel(){frontierMode=null;refresh();},
  wallring(){const b=G.bases[0];wallResult(buildWalls(0,ringCells(b.x,b.y,F2.ringHq)));},
  sitewall(){const o=sel.obj.ref;wallResult(buildWalls(0,ringCells(o.x,o.y,F2.ringSite),1,G.outposts.indexOf(o)));},
  wallup(){const n=upgradeWalls(0);toast(n?`Улучшено секций: ${n}`:'Нечего улучшать или не хватает припасов и дерева');if(n)autosave();refresh();},
  sitespec(d){if(setSpec(sel.obj.ref,0,d.k))autosave();else toast('Не хватает припасов или дерева');refresh();},
  callveh(){const n=callVehicles(0,sel.obj.ref);toast(n?`Техника идёт на плацдарм: ${n}`:'Свободной техники вдали нет');refresh();}
});

const fBtn=(act,title,sub,price,off)=>`<button ${act} ${off?'disabled':''}><span>${title}<i>${sub}</i></span>${price?`<em>${price}</em>`:''}</button>`;
const plainCatalog=catalog;
catalog=function(){
  let h=plainCatalog();
  if(tab!=='bld')return h;
  const R=F2.road,W=F2.wall[1],a=armyCount(0),mine=(G.walls||[]).filter(w=>!w.side);
  h+=`<div class="col"><small class="mute">Дороги: клик — начало, клик — конец</small>`+
    [1,2,3].map(lv=>fBtn(`data-act="roadmode" data-k="${lv}"`,ROAD_NAMES[lv],lv===3?'всё едет на 30% быстрее':lv===2?'быстрый путь для техники':'дешёвый проезд',`${R[lv].cost}${R[lv].wood?' +🪵'+R[lv].wood:''} за клетку`)).join('')+
    (frontierMode?fBtn('data-act="fcancel"','✕ Выйти из режима','',''):'')+`</div>`+
    `<div class="col"><small class="mute">Стены · секций: ${mine.length}</small>`+
    fBtn('data-act="wallring"','Стена вокруг штаба','по периметру, свои проходят свободно',`${W.cost} +🪵${W.wood} секция`)+
    fBtn('data-act="wallline"','Стена отрезком','от клика до клика','')+
    fBtn('data-act="wallup"','Усилить стены','частокол → бетон → бастион','')+
    `<small class="mute">Техника на плацдармах: ${Math.min(a.veh,a.cap)}/${a.cap}</small></div>`;
  return h;
};
const plainExtra=extraDetails;
extraDetails=function(){
  let h=plainExtra();const o=sel.obj,r=o.ref,m=G.sides[0].money;
  if(o.kind==='bld'&&r.type==='bridgehead'&&!r.side){const a=armyCount(0);
    h+=`<div class="col"><small class="mute">Техника: ${a.veh} · мест на плацдармах ${a.cap}</small>${fBtn('data-act="callveh"','Вся техника на базу','едет сюда чиниться','')}</div>`;}
  if(o.kind==='outpost'&&r.owner===0&&r.kind!=='bridge'){
    h+=`<div class="col">`+fBtn('data-act="sitewall"','Обнести стеной','квадрат вокруг объекта',`${F2.wall[1].cost} +🪵${F2.wall[1].wood} секция`);
    if(r.kind!=='spring'){
      if(!canSpec(r))h+=`<small class="mute">Развитие объекта откроется с укрепления ${F2.spec.needLv} (сейчас ${r.lv||1})</small>`;
      else{
        h+=`<small class="mute">${r.spec?`Здесь: ${F2.spec[r.spec.k].name}, ур. ${r.spec.lv}`:'Выберите одно развитие'}</small>`;
        for(const k of ['guns','air','camp','park','hq']){
          if(r.spec&&(r.spec.k!==k||r.spec.lv>1))continue;const l=r.spec?1:0,c=F2.spec.cost[l],w=F2.spec.wood[l];
          h+=fBtn(`data-act="sitespec" data-k="${k}"`,(l?'Усилить: ':'')+F2.spec[k].name,F2.spec[k].desc[l],`${c} +🪵${w}`,m<c);
        }
      }
    }
    h+=`</div>`;
  }
  return h;
};

/* ---------- рисунок ---------- */
const WALL_LOOK=[null,['#7a5a3a','#a8835a'],['#7d868c','#b5bec4'],['#4f585f','#8f9aa2']];
function drawWalls(){
  for(const w of G.walls||[]){
    if(!onScreen(w.x,w.y,2)||w.side&&!canSee(0,w.x+.5,w.y+.5))continue;
    const [dark,light]=WALL_LOOK[w.lv],x=w.x+.5,y=w.y+.5,t=w.lv===1?.24:w.lv===2?.36:.46;
    const arms=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>wallAt(w.x+dx,w.y+dy));
    for(const [dx,dy] of arms)seg(x,y+.12,x+dx*.5,y+dy*.5+.12,'#2b262640',t);
    for(const [dx,dy] of arms){seg(x,y,x+dx*.5,y+dy*.5,dark,t);seg(x,y-.08,x+dx*.5,y+dy*.5-.08,light,t*.5);}
    rect(x-t*.7,y-t*.9,t*1.4,t*1.5,dark);rect(x-t*.5,y-t*.9,t,t*.7,light);rect(x-t*.7,y-t*.98,t*1.4,.09,'#f7fbff');
    rect(x-.09,y-.04,.18,.09,fac(w.side).color);
    if(w.hp<wallHp(w.lv)){rect(x-.4,y-.6,.8,.09,'#2b2626');rect(x-.4,y-.6,.8*w.hp/wallHp(w.lv),.09,'#e0a63a');}
  }
  const m=frontierMode?.a;if(m){circle(m.x,m.y,.4,'#ffd34daa');circle(m.x,m.y,.15,'#141c20');}
}
function drawSpecs(){
  for(const o of G.outposts)if(o.spec&&o.owner>=0&&onScreen(o.x,o.y,4)){
    if(o.owner&&!canSee(0,o.x,o.y))continue;const x=o.x-2.2,y=o.y+1.2;circle(x,y,.55,'#141c20dd');circle(x,y,.48,fac(o.owner).color);
    text({guns:'✹',air:'✈',camp:'⚑',park:'⚙',hq:'★'}[o.spec.k],x,y+.24,.68,'#fff');if(o.spec.lv>1)text('II',x+.6,y+.5,.45,'#ffd34d');
  }
}
/* шоссе: асфальт и разметка поверх обычной дороги */
function drawHighways(g,x0,y0){
  const lv=G?.roadLv;if(!lv)return;
  const path=new Path2D(),road=(x,y)=>inMap(x,y)&&lv[idx(x,y)]===3;
  for(let y=y0-2;y<y0+CH+2;y++)for(let x=x0-2;x<x0+CH+2;x++){
    if(!road(x,y))continue;const p=(a,b)=>[(a-x0+.5)*CPX,(b-y0+.5)*CPX];
    let any=false;for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1]])if(road(x+dx,y+dy)){any=true;path.moveTo(...p(x,y));path.lineTo(...p(x+dx/2,y+dy/2));}
    if(!any){path.moveTo(...p(x,y));path.lineTo(...p(x,y));}
  }
  g.lineCap=g.lineJoin='round';
  for(const [w,c] of [[1.15,'#e8eef2'],[.92,'#3f474d'],[.72,'#565f66']]){g.lineWidth=w*CPX;g.strokeStyle=c;g.stroke(path);}
  g.setLineDash([9,10]);g.lineWidth=2.5;g.strokeStyle='#ffd34d';g.stroke(path);g.setLineDash([]);
}
PAINT.bridgehead=(x,y,col)=>{
  rect(x+.05,y+.25,2.9,2.65,'#9aa2a6');for(let i=1;i<3;i++){rect(x+.05,y+.25+i*.88,2.9,.04,'#7f878c');rect(x+.05+i*.97,y+.25,.04,2.65,'#7f878c');}
  for(const hx of [.15,1.2]){rect(x+hx,y+.35,.95,.8,'#5f6a55');oval2(x+hx+.48,y+.38,.48,.28,'#748063');rect(x+hx+.22,y+.65,.52,.5,'#23292c');rect(x+hx,y+.17,.95,.08,'#f7fbff');}
  for(const [bx,by] of [[2.45,.6],[2.7,.75],[2.45,.95]]){circle(x+bx,y+by,.15,'#8a3d30');circle(x+bx,y+by,.07,'#c9675a');}
  for(const vx of [.35,1.15,1.95]){rect(x+vx,y+1.9,.6,.5,'#46523f');rect(x+vx+.1,y+2.0,.4,.3,'#5f6a55');rect(x+vx+.27,y+1.6,.07,.45,'#1d262b');rect(x+vx,y+2.4,.6,.09,'#23292c');}
  seg(x+2.75,y+2.7,x+2.75,y+1.5,'#3b332b',.07);rect(x+2.75,y+1.5,.5,.3,col);
};
TIER_ART.bridgehead=(x,y,col,t)=>{
  if(t>=1){rect(x+2.3,y+1.9,.5,.5,'#6d5a48');seg(x+2.55,y+1.9,x+2.1,y+1.35,'#3b332b',.08);}
  if(t>=2)for(const [a,b] of [[.1,2.75],[.5,2.75],[2.3,2.75],[2.7,2.75]])oval2(x+a,y+b,.22,.13,'#8f8567');
  if(t>=3){circle(x+2.6,y+.35,.3,'#59604a');rect(x+2.6,y+.28,.7,.12,'#1d262b');}
  if(t>=4){rect(x-.05,y-.3,.35,.9,'#8d99a3');rect(x-.12,y-.42,.5,.18,'#33424e');rect(x-.05,y-.5,.35,.07,'#f7fbff');}
};
