// Прогон «ИИ против ИИ» без интерфейса: node tools/simtest.js
const fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'../www/js');
const code=['config','map','sim','ai'].map(f=>fs.readFileSync(path.join(dir,f+'.js'),'utf8')).join('\n');
const test=`
const res=[];let k=0;
for(const tpl of Object.keys(TEMPLATES))for(const diffName of ['easy','medium','hard']){
  const f=Object.keys(C.factions)[k%4],e=Object.keys(C.factions)[(k+1)%4];k++;
  newGame({faction:f,enemy:e,difficulty:diffName,seed:1000+k,template:tpl});
  const gen=Date.now();newGame({faction:f,enemy:e,difficulty:diffName,seed:1000+k,template:tpl});const genMs=Date.now()-gen;
  let t0=Date.now(),steps=0,aiT=0,peak=0,err='';
  while(!G.over&&G.time<3000){step(C.sim.step);steps++;if((aiT-=C.sim.step)<=0){aiT=1.5;aiThink(0);}peak=Math.max(peak,G.units.length);
    for(const u of G.units)if(!isFinite(u.x+u.y+u.hp))throw new Error('NaN');}
  const own=s=>G.outposts.filter(o=>o.owner===s&&o.kind==='post').length;
  log([tpl,diffName,f+'/'+e,'t='+Math.round(G.time),G.over||'-','посты '+own(0)+':'+own(1),'всего '+[0,1].map(s=>G.outposts.filter(o=>o.owner===s).length)+'/'+G.outposts.length,'база '+Math.round(G.bases[0].hp)+':'+Math.round(G.bases[1].hp),'убито '+G.stats.kills,'пик '+peak,((Date.now()-t0)/steps).toFixed(2)+'мс/шаг',
   'карта '+genMs+'мс','зд '+[0,1].map(s=>G.blds.filter(b=>b.side===s).length)].join(' | '));
}
`;
vm.runInNewContext(code+test,{console,Math,Date,log:console.log,Uint8Array,Float64Array,Map});
