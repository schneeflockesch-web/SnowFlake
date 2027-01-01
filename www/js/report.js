'use strict';
/* Сводка боя: кто что делал, что захватывал и зачем. */
const clock=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
function reportHtml(){
  const kinds=Object.keys(C.sites);
  const block=s=>{
    const st=G.stats,got=kinds.filter(k=>st.cap[s][k]).map(k=>`${ICONS[k]} ${C.sites[k].name.toLowerCase()}: ${st.cap[s][k]}`).join(', ')||'ничего';
    const now=G.outposts.filter(o=>o.owner===s).length;
    return `<h3 style="color:${LIGHT[s]}">${s?fac(s).name+' (ИИ)':'Вы — '+fac(0).name}${G.out[s]?' · выбыли':''}</h3>
    ${s?`<div class="mute">${C.styles[G.sides[s].style].name} характер: ${C.styles[G.sides[s].style].plan}.</div>`:''}
    <table><tr><td>Объектов сейчас</td><td>${now} из ${G.outposts.length}</td></tr><tr><td>Захватывали</td><td>${got}</td></tr><tr><td>Потеряли объектов</td><td>${st.taken[s]}</td></tr>
    <tr><td>Нанято · потеряно · уничтожено</td><td>${st.made[s]} · ${st.lost[s]} · ${st.kills[s]}</td></tr><tr><td>Построено зданий</td><td>${st.built[s]}</td></tr></table>`;
  };
  const who=s=>s<0?'':`<b style="color:${LIGHT[s]}">${s?fac(s).name:'Вы'}</b>`;
  const list=G.log.slice(-250).map(e=>`<tr><td>${clock(e.t)}</td><td>${who(e.s)}: ${esc(e.text)}</td></tr>`).join('');
  return `<h2>Сводка боя</h2><p class="mute">Длительность ${clock(G.time|0)} · карта «${TEMPLATES[G.template].name}»${G.why?'<br>Итог: '+(G.winner===0?'победа ваша. ':G.winner>0?'победили '+fac(G.winner).name+'. ':'')+G.why:''}</p>
  ${SIDES.map(block).join('')}${statsTables()}<h3>Ход войны</h3><table>${list}</table><button class="primary" data-act="reportback">Назад</button>`;
}
