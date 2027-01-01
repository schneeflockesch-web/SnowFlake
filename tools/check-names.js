/* имена, которые молча затирают друг друга в общем пространстве скриптов */
const fs=require('fs'),dir=require('path').join(__dirname,'../www/js/');const names={},acts={};
for(const f of fs.readdirSync(dir)){const s=fs.readFileSync(dir+f,'utf8');
  for(const m of s.matchAll(/^(?:async )?(?:const|let|function) ([A-Za-z_$][\w$]*)/gm))(names[m[1]]??=[]).push(f);
  for(const m of s.matchAll(/^\s*ACTIONS\.(\w+)\s*=/gm))(acts[m[1]]??=[]).push(f);
  const o=s.match(/const ACTIONS=\{([\s\S]*?)\n\};/);if(o)for(const m of o[1].matchAll(/^  (\w+)\s*[(:]/gm))(acts[m[1]]??=[]).push(f+':obj');}
let bad=0;for(const [t,o] of [['имя',names],['действие',acts]])for(const k in o)if(o[k].length>1){bad++;console.log('дубль',t,k,o[k].join(' '));}
console.log(bad?'ДУБЛИ: '+bad:'дублей нет');process.exit(bad?1:0);
