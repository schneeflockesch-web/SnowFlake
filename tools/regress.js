/* Регрессия: захватить объект → получить вражескую башню → снести её → захватить следующую. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const code=['config','techdata','map','maps','sim','eco','people','orders','frontier','commanders','war','tactics','winter','sabotage','forces','tech','campaign','parley','ai'].map(f=>fs.readFileSync(path.join(__dirname,'../www/js',f+'.js'),'utf8')).join('\n');
vm.runInNewContext(code+`
newGame({faction:'ru',difficulty:'easy',seed:7,template:'plain',phases:{recon:0,prepare:0}});
for(const s of G.sides)s.tech=Object.keys(NODES);
const sites=G.outposts.filter(o=>o.kind==='village').slice(0,2);
const tower=(tx,ty,ruined)=>{const b={id:++G.uid,side:1,type:'tmg',tx,ty,x:tx+.5,y:ty+.5,lv:1,build:0,spent:130,cd:9,ruined,hp:ruined?0:600,rally:null};G.blds.push(b);rebuildOcc();return b;};
const cellOf=o=>{const s=G.bases.length+G.outposts.indexOf(o);for(let i=0;i<N;i++)if(MAP.sector[i]===s&&passable(i%MW,(i/MW)|0)&&Math.hypot(i%MW-o.x,(i/MW|0)-o.y)>3)return [i%MW,(i/MW)|0];};
for(const [n,o] of sites.entries()){
  o.owner=1;const t=tower(...cellOf(o),false);
  capture(o,0);
  assert.strictEqual(o.owner,0,'объект захвачен');
  assert.strictEqual(t.side,0,'башня перешла вместе с объектом '+n);
  assert.ok(reprofile(t,'tat')||G.sides[0].money<reprofileCost(t,'tat'),'башню можно переделать');
  t.build=0;sellBld(t);assert.ok(!G.blds.includes(t),'башню можно снести');
}
/* разрушенная чужая башня на ничьей земле */
G.sides[0].money=5000;
const u=G.units.find(u=>u.side===0),[x,y]=[u.x|0,u.y|0];
const a=tower(x,y,true);assert.strictEqual(canClaim(0,a),'');assert.ok(claimBld(0,a)&&a.side===0,'захват руин');
const b=tower(x+2,y,true);assert.ok(razeBld(0,b)&&!G.blds.includes(b),'снос руин');
console.log('OK: регрессия захвата и сноса пройдена');
`,{console,assert,Math,Uint8Array,Uint16Array,Int32Array,Float64Array,Map,Set,Date});
