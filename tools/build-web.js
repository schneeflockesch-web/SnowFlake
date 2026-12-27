// Собирает игру в один HTML-файл для браузера: dist/snowwar.html
const fs=require('fs'),path=require('path'),www=path.join(__dirname,'../www'),read=f=>fs.readFileSync(path.join(www,f),'utf8');
const html=read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/,(_,f)=>`<style>\n${read(f)}</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>`<script>\n${read(f)}</script>`);
fs.mkdirSync(path.join(__dirname,'../dist'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../dist/snowwar.html'),html);
console.log('dist/snowwar.html',(html.length/1024).toFixed(0)+' КБ');
