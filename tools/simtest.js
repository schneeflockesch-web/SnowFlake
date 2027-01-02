/* Прогон боёв без экрана: все три стороны под управлением ИИ. */
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=['config','techdata','map','maps','sim','eco','people','orders','frontier','commanders','war','tactics','winter','sabotage','forces','tech','campaign','parley','ai'].map(f=>fs.readFileSync(path.join(__dirname,'../www/js',f+'.js'),'utf8')).join('\n');
vm.runInNewContext(code+`
let k=0;
for(const template of (MAPS?MAPS.split(","):Object.keys(TEMPLATES)))for(const difficulty of (ONLY?[ONLY]:['easy','medium','hard'])){
  k++;const g0=Date.now();newGame({faction:'ru',difficulty,seed:1000+k*7,template,phases:{recon:300,prepare:600}});const gen=Date.now()-g0;
  /* доступность: все объекты и штабы связаны дорогой */
  const a=snapRoad(G.bases[0].x,G.bases[0].y),f=flowField(MAP.tiles,a.x|0,a.y|0,false,true);
  const lost=[...G.outposts,...G.bases].filter(o=>{const p=snapRoad(o.x,o.y);return f[idx(p.x|0,p.y|0)]>=1e9||Math.hypot(p.x-o.x,p.y-o.y)>3;}).map(o=>o.kind||'base');
  const t0=Date.now();let t=0,peak=0;
  for(;t<20*(+LIM||5400)&&!G.over;t++){step(.05);if(t%30===0&&!G.out[0])aiThink(0);peak=Math.max(peak,G.units.length);}
  console.log(template,difficulty,'t='+(G.time|0),G.over||'-',G.winner,G.why,'| объекты',SIDES.map(s=>G.outposts.filter(o=>o.owner===s).length).join(':'),'из',G.outposts.length,
    '| захваты',SIDES.map(s=>Object.values(G.stats.cap[s]).reduce((a,b)=>a+b,0)).join(':'),'мосты',SIDES.map(s=>G.stats.cap[s].bridge||0).join(':'),'| деньги NaN?',G.sides.some(s=>!Number.isFinite(s.money)),'| пик',peak,'| конвои',G.stats.convoys.join(':'),'окопы',G.trenches.length,'взорв/восст',G.log.filter(e=>e.text.includes('взорвали:')).length+'/'+G.log.filter(e=>e.text.includes('восстановили:')).length,'союзы',G.log.filter(e=>/^(Союз|Перемирие)/.test(e.text)).length,'| стадия',G.stage,'техн',SIDES.map(s=>G.sides[s].tech.length).join(':'),'наука',SIDES.map(s=>Math.round(G.sides[s].sci)).join(':'),'| '+((Date.now()-t0)/t).toFixed(2)+'мс/шаг карта '+gen+'мс', '| зима пленные',String(G.stats.prisoners||0),'проруби',(G.holes||[]).length,'отрезано',G.outposts.filter(o=>o.cut).length,'мёрзнут',G.units.filter(frozen).length+'/'+G.units.length, lost.length?'НЕТ ДОРОГИ '+lost:'');
}
`,{console,Math,Uint8Array,Uint16Array,Int32Array,Float64Array,Map,Set,Date,ONLY:process.argv[2],MAPS:process.argv[3],LIM:process.argv[4]});
