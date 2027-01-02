'use strict';
/* Интерфейс, управление пальцами/мышью, меню и игровой цикл. */
const $=id=>document.getElementById(id);
const TABS=[['inf','Пехота','inf'],['veh','Техника','veh'],['air','Авиация','air'],['sea','Флот','sea'],['tower','Башни','tower'],['bld','Постройки','bld'],['eco','Хозяйство','wheat'],['dip','Союзы','dip'],['hq','Штаб','hq'],['tech','Наука','flask']];
const TARGETS={inf:'пехота',tank:'танки',air:'авиация',struct:'постройки',ship:'корабли',sub:'подлодки'};
const sel={units:new Set(),obj:null,place:null,rally:null,
  clear(){this.mode=null;this.units.clear();this.obj=null;this.place=null;this.rally=null;},
  objects(){const o=this.obj;if(!o||!G)return [];
    if(o.kind==='post')return [{x:o.ref.x,y:o.ref.y,r:1.3,range:postRange(o.ref)}];
    if(o.kind==='bld'){const b=o.ref,d=C.buildings[b.type];return [{x:b.x,y:b.y,r:d.size/2,range:d.tower?bldStats(b).range:d.radius}];}
    if(o.kind==='outpost')return [{x:o.ref.x,y:o.ref.y,r:siteR(o.ref),range:o.ref.owner>=0&&C.sites[o.ref.kind].gun?C.outpost.gunRange:0}];
    if(o.kind==='base')return [{x:o.ref.x,y:o.ref.y,r:2,range:C.baseGun.range}];
    return [{x:o.ref.x,y:o.ref.y,r:.8,range:unitStats(o.ref.side,o.ref.role).range}];}};
const siteR=o=>({post:1.8,village:2.8,town:4.2,factory:3.8,mine:3.2,spring:2.2,bridge:2.6})[o.kind];
const ownerText=s=>s<0?'нейтральный объект':s===0?'ваш объект':'объект: '+fac(s).name;
function siteBonus(o){const k=C.sites[o.kind],g=growth(o.lv-1),r=[`+${num(k.income*g)} припасов/с`,`+${num(k.supply*g)} снабжения`];
  if(k.pop)r.push(`+${k.pop} к лимиту войск`);if(k.prod)r.push(`+${Math.round(k.prod*100)}% к производству`);const res=C.res.sites[o.kind];if(res)for(const x in res)r.push(`+${res[x]} ${RES_GEN[x]}/с`);if(k.regen)r.push('лечит пехоту');return r;}
const siteRows=o=>C.siteTiers[o.kind].map((st,i)=>`<tr><td colspan="2"><b class="${i===o.lv-1?'good':''}">${i<o.lv-1?'✓':i===o.lv-1?'●':'○'} ${i+1}. ${st.name}</b><br>${st.gives}</td></tr>`).join('');
let tab='inf', paused=true, speed=1, upRole=null, dirty=true, toastT=0, tipT=0;
let settings={quality:'auto',hints:true,full:false,norotate:false,hintStep:0};
try{Object.assign(settings,JSON.parse(Save.read('snowwar.settings')||'{}'));}catch(e){}
const saveSettings=()=>Save.write('snowwar.settings',JSON.stringify(settings));
const speedNow=()=>paused?0:speed;
const menuOpen=()=>$('over').style.display==='flex'||$('tech').style.display==='flex';
const fmt=n=>n>=1e4?(n/1e3).toFixed(1)+'k':String(Math.round(n));
const num=n=>n>=20?fmt(n):String(Math.round(n*10)/10);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function setHtml(el,h){if(el._h!==h){el._h=h;el.innerHTML=h;}}
function toast(s){const t=$('toast');t.textContent=s;t.style.opacity=1;toastT=2.6;}
EV.toast=toast;
function autosave(){if(Save.save('auto'))settingsDirty=false;else if(Save.error)toast('Не удалось сохранить: '+Save.error);}
let settingsDirty=false;
EV.changed=important=>{dirty=true;if(important)autosave();};

/* ---------- тексты ---------- */
function vsText(w,splash){
  const m=C.matrix[w],good=[],bad=[];
  for(const k in TARGETS){if(m[k]>=1.2)good.push(TARGETS[k]);else if(m[k]<=.6)bad.push(TARGETS[k]);}
  return `<small class="good">✔ против: ${good.join(', ')||'всех понемногу'}${splash?' · по площади':''}</small><small class="bad">✖ плохо: ${bad.join(', ')||'—'}</small>`;
}
const weapon=w=>`${C.matrix[w].icon} ${C.matrix[w].name}`;
const matrixRow=w=>Object.entries(TARGETS).map(([k,n])=>`<tr><td>${n}</td><td class="${C.matrix[w][k]>=1.2?'good':C.matrix[w][k]<=.6?'bad':''}">×${C.matrix[w][k]}</td></tr>`).join('');
function unitName(s,role){return fac(s).units[role];}
function unitTip(s,role){const st=unitStats(s,role);
  return `<b>${unitName(s,role)}</b><br>${unitBase(s,role).role} · ${weapon(st.w)}<br>HP ${fmt(st.hp)} · урон ${num(st.dmg)} × ${num(st.rate)}/с<br>дальность ${num(st.range)} · скорость ${num(st.speed)} · снабжение ${st.supply}<br>${vsText(st.w,st.splash).replace('</small>','</small><br>')}`;}
function bldTip(s,type){const d=C.buildings[type];
  return `<b>${d.tower?fac(s).towers[type]:d.name}</b><br>${d.desc}<br>HP ${d.hp} · потребляет снабжение: ${d.supply}${d.tower?`<br>${weapon(d.w)} · урон ${d.dmg} · дальность ${d.range}<br>${vsText(d.w,d.splash).replace('</small>','</small><br>')}`:''}`;}

/* ---------- панель ---------- */
function renderTabs(){setHtml($('tabs'),TABS.map(([k,n,i])=>`<button data-tab="${k}" class="${!sel.obj&&tab===k?'on':''}">${ico(i)}${n}</button>`).join(''));}
function card(attr,pic,title,sub,extra,price,money,lock,need={}){
  if(price&&!hasRes(0,need))price=Math.max(price,0),money=-1;
  return `<button class="card ${lock?'locked':price>money?'poor':''}" ${attr}>${art(pic[0],pic[1],lock?`<span class="badge">${ico('lock')}</span>`:'')}<b>${title}</b><small>${sub}</small>${lock?`<small class="need">${lockText(lock)}</small>`:extra}<em>${price?ico('coin')+fmt(price)+resChips(need):''}</em></button>`;}
const nums=st=>`<span class="nums"><i title="Прочность">${ico('heart')}${fmt(st.hp)}</i><i title="Урон">${ico('aim')}${num(st.dmg)}</i><i title="Время">${ico('clock')}${Math.round(st.time)}с</i></span>`;
const upBtn=(attr,label,hint,cost,money)=>`<button ${attr} ${money<cost?'disabled':''}><span>${label}<i>${hint}</i></span><em>${fmt(cost)}</em></button>`;
function catalog(){
  const s=G.sides[0],m=s.money;let h='';
  if(tab==='dip')return dipHtml();
  if(['inf','veh','air','sea'].includes(tab)){
    if(upRole&&C.units[upRole].cat===tab){
      const st=unitStats(0,upRole);
      h+=`<div class="col"><button data-act="upclose"><span>← Назад<i>улучшение: ${unitName(0,upRole)}</i></span></button>`;
      for(const [k,n,v] of [['dmg','Урон',st.dmg],['hp','Прочность',st.hp],['rate','Темп огня',st.rate],['range','Дальность',st.range]]){
        s.levels[upRole]??={};const l=s.levels[upRole][k]||0;s.levels[upRole][k]=l+1;const nx=unitStats(0,upRole)[k];s.levels[upRole][k]=l;
        h+=upBtn(`data-uup="${k}"`,`${n} · ур. ${l}`,`${num(v)} → ${num(nx)}`,unitUpCost(0,upRole,k),m);}
      return h+'</div>';
    }
    if(s.queue.length){h+=`<div class="col"><small class="mute">Очередь (нажмите, чтобы отменить)</small>`+s.queue.slice(0,6).map((q,i)=>`<button data-unq="${i}"><span>${unitName(0,q.role)}</span><em>${Math.ceil(q.left)} с</em></button>`).join('')+'</div>';}
    for(const [role,u] of Object.entries(C.units).sort((a,b)=>a[1].cost-b[1].cost)){
      if(u.cat!==tab)continue;const st=unitStats(0,role),why=canProduce(0,role);
      h+=`<div class="unit">${card(`data-unit="${role}"`,['unit',role],unitName(0,role),unitBase(0,role).role,nums(st)+(why?`<small class="bad">${why}</small>`:vsText(st.w,st.splash)),st.cost,m,locked(0,'unit:'+role),unitRes(0,role))}<button data-upg="${role}" title="Улучшить">${ico('up')}</button></div>`;
    }
  } else if(tab==='tower'||tab==='bld'||tab==='eco'){
    for(const [type,d] of Object.entries(C.buildings)){
      if((d.tower?'tower':d.group||'bld')!==tab)continue;
      h+=card(`data-bld="${type}"`,['bld',type],d.tower?fac(0).towers[type]:d.name,d.tower?d.name:`${d.hp} прочности`,d.tower?vsText(d.w,d.splash):`${yieldLine(type)}<small class="desc">${d.desc}</small>`,bldCost(0,type),m,locked(0,'bld:'+type),bldRes(0,type));
    }
  } else {
    h+='<div class="col"><small class="mute">Исследования действуют на всю армию, уровни не ограничены</small>';
    for(const [k,r] of Object.entries(C.research)){const l=rlv(0,k),a=rmul(0,k);s.research[k]=l+1;const b=rmul(0,k);s.research[k]=l;
      h+=upBtn(`data-res="${k}"`,`${r.name} · ур. ${l}`,k==='income'?`+${num(r.per*Math.pow(l,C.upgrade.growthPower))} → +${num(r.per*Math.pow(l+1,C.upgrade.growthPower))} в секунду`:`+${Math.round((a-1)*100)}% → +${Math.round((b-1)*100)}%`,researchCost(0,k),m);}
    h+=`</div>${doctrineHtml()}${frontHtml()}${staffHtml()}${bankHtml()}${reconHtml()}${convoyHtml()}<div class="col"><button data-act="army"><span>Выбрать всю армию</span></button><button data-act="guide"><span>Справочник: кто против кого</span></button></div>`;
  }
  return h;
}
function details(){
  if(sel.obj.kind==='post')return postDetails(sel.obj.ref);
  const o=sel.obj,r=o.ref,m=G.sides[0].money;
  let h='<div class="info">',btns='<div class="col"><button data-act="desel"><span>✕ Закрыть</span></button>';
  if(o.kind==='bld'){
    const d=C.buildings[r.type],st=bldStats(r),mine=r.side===0;
    h+=`${art('bld',r.type)}<h3>${bldName(r)} · ур. ${r.lv}</h3><div class="mute">${mine?'':'Противник · '}${r.ruined?'РАЗРУШЕНА':r.build>0?`строится ещё ${Math.ceil(r.build)} с`:d.desc}</div><table><tr><td>HP</td><td>${fmt(r.hp)} из ${fmt(st.hp)}</td></tr><tr><td>Эффект уровня</td><td>×${st.eff.toFixed(2)}</td></tr>`;
    if(mine&&C.chains[r.type])h+=chainRows(r);
    if(mine&&r.type==='station')h+=stationRows(r);
    if(r.type==='lab'&&mine)h+=`<tr><td>Наука всех НИИ</td><td>+${Math.round(labRate(0)*10)/10}/с (до ${TECH.science.maxLabs} НИИ)</td></tr>`;
    const mk=mine&&bldMake(r);if(mk)h+=`<tr><td>Выпуск</td><td>${Object.entries(mk).map(([k,v])=>`${ico(RES[k].ico)} +${num(v)}/с`).join(' ')}${r.forest?' · лес рядом':''}</td></tr>`;
    if(mine&&isRaw(r)){const site=placeSite(r),cart=cartOf(r);
      h+=`<tr><td>Состояние</td><td>${rawState(r)}</td></tr>`;
      if(site)h+=`<tr><td>Место</td><td>+${Math.round((C.haul.bonus-1)*100)}% · рядом «${site.name}»</td></tr>`;
      h+=rawNear(r)?'<tr><td>Подвоз</td><td>напрямую: штаб рядом</td></tr>':`<tr><td>Склад на месте</td><td>${Math.floor(r.store||0)} / ${storeCap(r)}</td></tr><tr><td>Подвоз</td><td>${cart?`грузовик в пути: ${Math.floor(cart.goods.n)}`:`грузовик выйдет от ${C.haul.lot}`}</td></tr>`;
      if(!rawNear(r)&&!cart&&(r.store||0)>=1&&!r.ruined&&r.build<=0)btns+='<button data-act="haulnow"><span>Вывезти сейчас<i>не дожидаясь полной партии</i></span></button>';
    }
    if(d.tower)h+=`<tr><td>Оружие</td><td>${weapon(d.w)}${d.splash?', по площади':''}</td></tr><tr><td>Урон</td><td>${num(st.dmg)} × ${num(st.rate)}/с</td></tr><tr><td>Дальность</td><td>${num(st.range)}</td></tr>${matrixRow(d.w)}`;
    h+='</table>';
    if(mine){
      if(r.type==='station'&&!r.ruined&&r.build<=0)btns+=stationBtns(r);
      if(r.ruined)btns+=upBtn('data-act="repair"','Восстановить','вернёт функцию',Math.round(r.spent*.4),m);
      else if(r.build<=0&&nextStep(r)&&!(r.work>0))btns+=chainBtn(r,m);
      if(r.type==='market'&&!r.ruined&&r.build<=0&&chainStep(r).xch)btns+=xchBtns();
      if(!r.ruined&&r.build<=0)btns+=upBtn('data-act="bup"','Улучшить',`×${st.eff.toFixed(2)} → ×${growth(r.lv).toFixed(2)}`,bldUpCost(r),m);
      if(d.size===2&&(r.type==='barracks'||r.type==='factory'))btns+=`<button data-act="rally"><span>⚑ Точка сбора<i>куда идти новым войскам</i></span></button>`;
      btns+=`<button data-act="sell"><span>Продать</span><em>+${fmt(r.spent*C.sellRefund*(r.ruined?.3:1))}</em></button>`;
    }
  } else if(o.kind==='outpost'){
    const k=C.sites[r.kind],who=ownerText(r.owner),inf=r.kind==='post'||r.kind==='town'||r.kind==='village';
    h+=`<h3>${siteTitle(r)}</h3><div class="mute">${who}${r.lv>1?' · укрепление '+r.lv:''}<br>${k.desc}</div><table>${r.owner>=0&&k.gun?`<tr><td>Гарнизон</td><td>${fmt(r.hp)} из ${fmt(fortHp(r))}</td></tr>`:''}<tr><td>Даёт</td><td>${siteBonus(r).join('<br>')}</td></tr>${r.owner===0?siteRows(r):''}</table>
    ${settled(r)&&r.owner===0?`<div>Жителей: ${r.pop||0} · доверие <b>${Math.round(trustOf(r,0))}</b> — ${moodWord(trustOf(r,0))}</div>`:''}<div class="mute">Захват: войска в круге без врагов, ${C.capture.time} с.${r.owner===0&&inf?' Пока объект выбран, новая пехота выходит здесь.':''}${r.owner===0&&r.kind==='factory'?' Пока завод выбран, новая техника выходит здесь.':''}${r.down?'<br><b class="bad">Мост взорван: переправы нет.</b>':''}</div>`;
    if(r.kind==='bridge')btns+=`<button data-act="sendeng"><span>${r.down?'🔧 Починить':'💥 Взорвать'}<i>послать сапёра</i></span><em>${engCost(r.down?'fix':'blow')}</em></button>`;
    if(r.owner===0)btns+=sectorBtns(r);
    if(r.owner===0&&settled(r))btns+=villageBtns(r);
    if(r.owner===0){if(r.lv<SITE_MAX)btns+=upBtn('data-act="fort"','Улучшить: '+C.siteTiers[r.kind][r.lv].name,C.siteTiers[r.kind][r.lv].gives,fortCost(r),m);
      if(r.kind!=='spring'&&r.kind!=='bridge')btns+=`<button data-act="trainhere"><span>${inf?'Нанять пехоту здесь':'Выпускать технику здесь'}</span></button>`;}
  } else if(o.kind==='base'){
    h+=`<h3>${r.side?'Штаб: '+fac(r.side).name:'Ваш штаб'}</h3><table><tr><td>HP</td><td>${fmt(r.hp)} из ${fmt(r.max)}</td></tr>${hqShield()<1?`<tr><td>Прикрытие</td><td>урон ×${hqShield()} до решающей стадии</td></tr>`:''}</table><div class="mute">${r.side?C.styles[G.sides[r.side].style].name+' характер: '+C.styles[G.sides[r.side].style].plan+'.':'Потеря штаба — поражение.'}</div>`;
    if(!r.side)btns+=sectorBtns(r);
    if(r.side)btns+=`<button data-act="opendip"><span>🤝 Переговоры</span></button>`;
  } else {
    h+=`${r.side===0?art('unit',r.role):''}${unitTip(r.side,r.role)}<br><span class="mute">${r.side?fac(r.side).name:''} HP сейчас ${fmt(r.hp)}<br>${devInfo(r)}${r.hero?`<b>★ ${heroOf(r)?.name}</b> · ${heroTrait(r).name}: ${heroTrait(r).desc}<br>`:''}${r.role==='truck'?`Везёт припасов: ${r.cargo}`:`${RANKS[rankOf(r)]} · побед: ${r.xp||0}${C.units[r.role].type==='inf'&&coverOf(r).k?` · укрытие «${coverOf(r).name}» −${Math.round(coverOf(r).k*100)}%`:''}${pinned(r)?' · прижат огнём':''}${frozen(r)?' · замёрз: нужно тепло':r.fire?' · греется у костра':''}${r.pocket?' · В КОТЛЕ':''}${C.units[r.role].type==='tank'?' · борт и корма уязвимее':''}${unitStats(r.side,r.role).w==='art'&&C.units[r.role].type!=='air'?' · с разведкой бьёт в 1,5 раза дальше и точнее':''}`}</span>`;
  }
  return h+'</div>'+btns+'</div>'+extraDetails();
}
/* три ступени цепочки прямо в карточке постройки */
function chainRows(b){
  return C.chains[b.type].map((st,i)=>{
    const cur=tierOf(b),mark=i<cur?'✓':i===cur?'●':i===cur+1&&b.work>0?`⏳ ${Math.ceil(b.work)} с`:'○';
    const need=i>cur?`<br><span class="mute">${C.buildings[b.type].cost*st.cost?Math.round(C.buildings[b.type].cost*mod(0,'cost')*st.cost):0} припасов · ${st.wood} дерева · ${st.time} с · открытие «${NODES[st.tech].name}»${st.eng?' · сапёр рядом':''}</span>`:'';
    return `<tr><td colspan="2"><b class="${i===cur?'good':''}">${mark} ${i+1}. ${st.name}</b><br>${st.gives}${need}</td></tr>`;
  }).join('');
}
function chainBtn(b){
  const why=chainLock(b),n=nextStep(b);
  return `<button data-act="chain" ${why?'disabled':''}><span>⬆ Перестроить: ${n.name}<i>${why||`${n.time} с, постройка продолжает работать`}</i></span><em>${chainCost(b)} + 🪵${n.wood}</em></button>`;
}
function xchBtns(){
  const r=xchRate(0),n=C.exchange.lot,have=resOf(0),m=G.sides[0].money;
  return R_KEYS.map(k=>`<button data-act="xbuy" data-k="${k}" ${m<r.buy?'disabled':''}><span>Купить ${n}: ${RES[k].name}<i>обмен на бирже</i></span><em>−${r.buy}</em></button><button data-act="xsell" data-k="${k}" ${have[k]<n?'disabled':''}><span>Продать ${n}: ${RES[k].name}<i>в запасе ${fmt(have[k])}</i></span><em>+${r.sell}</em></button>`).join('');
}
function renderPanel(){
  if(!G)return;dirty=false;renderTabs();
  if(sel.obj&&sel.obj.ref.hp<=0&&sel.obj.kind==='unit')sel.obj=null;
  if(sel.obj&&sel.obj.kind==='post'&&!(G.posts||[]).includes(sel.obj.ref))sel.obj=null;
  if(sel.obj&&sel.obj.kind==='bld'&&!G.blds.includes(sel.obj.ref))sel.obj=null;
  const el=$('list'),h=sel.obj?details():catalog(),l=el.scrollLeft,t=el.scrollTop;
  el.classList.toggle('detail',!!sel.obj);
  if(el._h!==h){setHtml(el,h);el.scrollLeft=l;el.scrollTop=t;}
}
function renderStats(){
  const e=economy(0),n=SIDES.map(s=>G.outposts.filter(o=>o.owner===s).length),need=domNeed();
  const dom=G.dom?`<span class="warn">⏳ <b>${G.dom.s?fac(G.dom.s).name:'Вы'} ${Math.max(0,Math.ceil(PACE().domTime-G.dom.t))} с</b></span>`:'';
  const pop=G.units.filter(u=>u.side===0&&u.role!=='truck').length+G.sides[0].queue.length;
  const chip=(i,body,cls='',title='')=>`<button data-act="income" class="chip ${cls}" title="${title}">${ico(i)}${body}</button>`,night=nightLevel()>.5;
  const rates=resRates(0);
  setHtml($('stats'),chip('coin',`<span class="nm">Припасы</span><b>${fmt(G.sides[0].money)}</b><small>${signed(e.inc+marketIncome(0)-loanPay(0)).replace('/с','')}/с</small>`,'gold','Припасы (деньги)')
    +R_KEYS.map(k=>{const r=resOf(0)[k],low=r<40;const d=rates.make[k]-rates.use[k];return chip(RES[k].ico,`<span class="nm">${RES_LABEL[k]}</span><b>${fmt(r)}</b><small class="${d<0?'bad':''}">${signed(d)}</small>`,low?'warn':'',RES_LABEL[k])}).join('')
    +chip('supply',`<b>${Math.round(e.use)}/${Math.round(e.prod)}</b>`,e.use>e.prod?'warn':'','Снабжение: расход / выпуск')
    +chip('people',`<b>${armyCount(0).main}/${e.pop}</b>${parkCap(0)?` <small>⚙${Math.min(armyCount(0).veh,parkCap(0))}/${parkCap(0)}</small>`:''}`,'','Войска · ⚙ техника на плацдармах')
    +chip('hq',`<b>${fmt(G.bases[0].hp)}</b>`,'','Прочность штаба')
    +chip('flag',`<b style="color:${LIGHT[0]}">${n[0]}</b>·<b style="color:${LIGHT[1]}">${n[1]}</b>·<b style="color:${LIGHT[2]}">${n[2]}</b><span class="mute">/${need}</span>`,'','Объекты: вы и противники')
    +[1,2].filter(friends).map(s=>chip('dip',`друг: ${fac(s).name}`)).join('')
    +(G.pact&&!G.pact.a?chip('dip',`${fac(G.pact.b).name} ${Math.ceil(G.pact.until-G.time)}с`):'')
    +(G.dom?chip('clock',`<b>${G.dom.s?fac(G.dom.s).name:'Вы'} ${Math.max(0,Math.ceil(PACE().domTime-G.dom.t))}с</b>`,'warn'):'')
    +chip(night?'moon':'sun',`<b>${G.day}</b>`,'','День'));
  setHtml($('bPause'),ico(paused?'play':'pause'));$('bPause').classList.toggle('primary',paused);$('bSpeed').textContent=speed+'×';
  setHtml($('bPause2'),ico(paused?'play':'pause'));
  setHtml($('fullinfo'),`${ico(night?'moon':'sun')} ${ico('coin')} <b>${fmt(G.sides[0].money)}</b> ${ico('people')} <b>${armyCount(0).main}/${e.pop}</b> ${ico('hq')} <b>${fmt(G.bases[0].hp)}</b>`);
  $('bMap').classList.toggle('on',isOverview());
  const a=[];
  if(sel.place){const why=sel.place.tx==null?'Нажмите на свою территорию':canPlace(0,sel.place.type,sel.place.tx,sel.place.ty);
    const need=bldRes(0,sel.place.type,sel.place.tx,sel.place.ty),no=lacks(0,need);
    a.push(`<span>${why||(no.length?'Не хватает: '+no.map(k=>RES[k].name).join(', '):'Место подходит')}</span>`,`<button class="primary" data-act="confirm" ${why||no.length||G.sides[0].money<bldCost(0,sel.place.type)?'disabled':''}>Построить · ${ico('coin')}${fmt(bldCost(0,sel.place.type))}${resChips(need)}</button>`,'<button data-act="desel">Отмена</button>');}
  else if(sel.rally)a.push('<span>Укажите точку сбора</span>','<button data-act="desel">Отмена</button>');
  else if(sel.units.size){for(const id of sel.units)if(!G.units.some(u=>u.id===id))sel.units.delete(id);
    if(sel.units.size)a.push(`<span>Выбрано: <b>${sel.units.size}</b></span>`,`<button data-act="stop">${ico('stop')}Стоп</button>`,`<button data-act="sellunits">${ico('cash')}Продать</button>`,`<button data-act="desel">${ico('x')}</button>`);}
  if(sel.units.size&&!sel.place&&!sel.rally)orderButtons(a);
  extraStats(a);extraActions(a);phaseBadge();
  setHtml($('actions'),a.join(''));
  tutor();
  if(innerHeight>innerWidth)rotateShown??=Date.now();
  $('rotate').style.display=!settings.norotate&&Date.now()-rotateShown<8000&&innerHeight>innerWidth&&!sel.units.size&&!sel.place?'flex':'none';
  $('saved').textContent=Save.error?'⚠ '+Save.error:'';
}

/* ---------- команды ---------- */
const refresh=()=>{dirty=true;renderStats();renderPanel();};
function selectArmy(){sel.clear();for(const u of G.units)if(fighter(u)&&u.role!=='engineer')sel.units.add(u.id);if(!sel.units.size)toast('Войск пока нет');}
const startZoom=()=>innerWidth<700||innerHeight<500?22:30;
function goHome(){cam.x=G.bases[0].x;cam.y=G.bases[0].y;if(isOverview())cam.z=startZoom();clampCam();}
let saved=null;
function toggleMap(){
  if(isOverview()){if(saved)Object.assign(cam,saved);else cam.z=startZoom();}
  else{saved={x:cam.x,y:cam.y,z:cam.z};cam.z=fitZoom();}
  clampCam();
}
let trainAt=-1, rotateShown=null;
function act(ds){
  if(ds.act)return ACTIONS[ds.act]?.(ds);
  if(ds.zoom){zoomBy(+ds.zoom);return;}
  if(!G)return;
  if(ds.tab==='tech'){openTech();return;}
  if(ds.tab){const same=tab===ds.tab&&!sel.obj;tab=ds.tab;upRole=null;sel.obj=null;$('app').classList.toggle('closed',same&&!$('app').classList.contains('closed'));requestAnimationFrame(resize);}
  else if(ds.unit&&locked(0,'unit:'+ds.unit)){openTech(LOCKS['unit:'+ds.unit]);return;}
  else if(ds.bld&&locked(0,'bld:'+ds.bld)){openTech(LOCKS['bld:'+ds.bld]);return;}
  else if(ds.unit){const why=canProduce(0,ds.unit);if(why)toast(why);else if(!produce(0,ds.unit,trainAt))toast('Не хватает припасов');else autosave();}
  else if(ds.upg){upRole=ds.upg;}
  else if(ds.uup){if(upgradeUnit(0,upRole,ds.uup))autosave();}
  else if(ds.unq){const q=G.sides[0].queue.splice(+ds.unq,1)[0];if(q){G.sides[0].money+=unitStats(0,q.role).cost;takeRes(0,unitRes(0,q.role),1);autosave();}}
  else if(ds.bld){sel.clear();sel.place={type:ds.bld,tx:null};toast('Выберите место на своей территории');}
  else if(ds.res){if(upgradeResearch(0,ds.res))autosave();}
  refresh();
}
const ACTIONS={
  pause(){paused=!paused;refresh();},
  speed(){speed=speed%3+1;refresh();},
  menu(){pauseMenu();},
  army(){selectArmy();refresh();},
  home(){goHome();},
  full(){settings.full=!settings.full;saveSettings();applyFull();refresh();},
  map(){toggleMap();refresh();},
  norotate(){settings.norotate=true;saveSettings();refresh();},
  nohint(){settings.hints=false;saveSettings();for(const e of document.querySelectorAll('.pulse'))e.classList.remove('pulse');refresh();},
  desel(){frontierMode=null;sel.clear();trainAt=-1;refresh();},
  stop(){for(const u of G.units)if(sel.units.has(u.id)){u.tx=u.ty=null;u.ax=u.x;u.ay=u.y;u.chase=null;u.job=null;endChain(u);}refresh();},
  sellunits(){for(const u of G.units.filter(u=>sel.units.has(u.id)))sellUnit(u);sel.clear();autosave();refresh();},
  confirm(){const p=sel.place;if(p&&build(0,p.type,p.tx,p.ty)){sel.clear();autosave();}refresh();},
  upclose(){upRole=null;refresh();},
  bup(){if(upgradeBld(sel.obj.ref))autosave();refresh();},
  xbuy(d){if(exchange(0,d.k,1))autosave();refresh();},
  xsell(d){if(exchange(0,d.k,-1))autosave();refresh();},
  chain(){const b=sel.obj.ref,why=chainLock(b);if(why)EV.toast(why[0].toUpperCase()+why.slice(1));else if(startChain(b))autosave();refresh();},
  repair(){if(repairBld(sel.obj.ref))autosave();refresh();},
  sell(){sellBld(sel.obj.ref);sel.clear();autosave();refresh();},
  rally(){sel.rally=sel.obj.ref;sel.obj=null;refresh();},
  fort(){if(upgradeFort(sel.obj.ref,0))autosave();refresh();},
  trainhere(){const o=sel.obj.ref,veh=o.kind==='factory';trainAt=G.outposts.indexOf(o);sel.obj=null;tab=veh?'veh':'inf';toast(`${veh?'Техника':'Пехота'} будет выходить здесь: ${o.name}`);refresh();},
  guide(){guide();},
  report(){paused=true;dialog(reportHtml());},
  reportback(){G.over?EV.over():pauseMenu();},
  resume(){closeMenu();},
  main(){mainMenu();},
  back(){G&&!G.over?pauseMenu():mainMenu();},
  newgame(){newGameMenu();},
  continue(){loadSlot('auto');},
  loadmenu(){slotMenu();},
  settings(){settingsMenu();},
  start(){startFromForm();},
  again(){nextCampaign();},
  doexport(){const a=$('io');a.value=Save.export();a.select();navigator.clipboard?.writeText(a.value).then(()=>toast('Скопировано'),()=>{});},
  doimport(){try{Save.import($('io').value);enterGame();toast('Сохранение загружено');autosave();}catch(e){
    if(!e.carry)return alertBox('Не получилось: '+esc(e.message));
    const c=e.carry;newGame({faction:c.faction,difficulty:c.difficulty,campaign:c.campaign,seed:1+Math.floor(Math.random()*999999),carry:{levels:c.levels,research:c.research}});
    enterGame();autosave();toast('Старый бой не переносится, улучшения взяты на новую карту');}},
  load(ds){loadSlot(ds.slot);},
  carry(ds){const c=Save.info(ds.slot)?.carry;if(!c)return mainMenu();
    newGame({faction:c.faction,difficulty:c.difficulty,campaign:c.campaign,seed:1+Math.floor(Math.random()*999999),carry:{levels:c.levels,research:c.research}});
    if(ds.slot==='auto')Save.remove(Save.key('auto'));enterGame();autosave();},
  store(ds){if(Save.save(ds.slot))toast('Сохранено');slotMenu();},
  del(ds){dialog(`<h2>Удалить сохранение?</h2><div class="row"><button data-act="dodel" data-slot="${ds.slot}">Удалить</button><button class="primary" data-act="loadmenu">Оставить</button></div>`);},
  dodel(ds){Save.remove(Save.key(ds.slot));slotMenu();}
};
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled||longFired)return;
  if(b.dataset.fac){form.faction=b.dataset.fac;newGameMenu();return;}
  if(b.dataset.q){settings.quality=b.dataset.q;saveSettings();applyQuality();settingsMenu();return;}
  act(b.dataset);
});

/* ---------- касания на карте: пан, щипок, тап, долгий тап ---------- */
const touches=new Map();let gest={moved:false,dist:0,long:false},longFired=false;
function zoomBy(k,sx,sy){
  const r=cv.getBoundingClientRect();sx??=r.left+cam.w/2;sy??=r.top+cam.h/2;
  const [wx,wy]=toWorld(sx,sy);cam.z*=k;clampCam();const [ax,ay]=toWorld(sx,sy);cam.x+=wx-ax;cam.y+=wy-ay;clampCam();
}
function siteAt(x,y,slack){
  let best=null,bd=1e9;for(const o of G.outposts){const d=Math.hypot(o.x-x,o.y-y);if(d<Math.max(siteR(o),slack)&&d<bd){bd=d;best=o;}}return best;
}
function pickAt(x,y){
  if(isOverview()){const near=16/cam.z,o=G.outposts.find(o=>Math.hypot(o.x-x,o.y-y)<near);if(o)return {kind:'outpost',ref:o};
    const b=G.bases.find(b=>Math.hypot(b.x-x,b.y-y)<near);return b?{kind:'base',ref:b}:null;}
  const slack=Math.max(.6,22/cam.z);let best=null,bd=slack;
  for(const u of G.units){const d=Math.hypot(u.x-x,u.y-y);if(d<bd&&(u.side===0||canSee(0,u.x,u.y))){bd=d;best={kind:'unit',ref:u};}}
  if(best)return best;
  const b=G.blds.find(b=>{const n=C.buildings[b.type].size;return x>=b.tx-.2&&y>=b.ty-.2&&x<=b.tx+n+.2&&y<=b.ty+n+.2;});if(b)return {kind:'bld',ref:b};
  const cp=(G.posts||[]).find(p=>Math.hypot(p.x-x,p.y-y)<Math.max(1.4,slack));if(cp)return {kind:'post',ref:cp};
  const base=G.bases.find(b=>Math.hypot(b.x-x,b.y-y)<2.2);if(base)return {kind:'base',ref:base};
  const o=siteAt(x,y,slack);if(o)return {kind:'outpost',ref:o};
  return null;
}
function tap(sx,sy){
  if(!G||menuOpen())return;
  const [x,y]=toWorld(sx,sy),hit=pickAt(x,y);
  /* на обзорной карте тап без выбранных войск приближает это место */
  if(isOverview()&&!sel.units.size&&!sel.rally){cam.z=startZoom();cam.x=hit?hit.ref.x:x;cam.y=hit?hit.ref.y:y;clampCam();if(hit){sel.clear();sel.obj=hit;}refresh();return;}
  if(frontierMode){frontierTap(x,y);refresh();return;}
  if(dropMode){dropTap(x,y);refresh();return;}
  if(routeMode){routeTap(x,y);refresh();return;}
  if(barrageMode){barrageTap(x,y);refresh();return;}
  if(sel.mode&&sel.units.size){modeTap(x,y,hit);refresh();return;}
  if(sel.place){const n=C.buildings[sel.place.type].size;sel.place.tx=Math.round(x-n/2);sel.place.ty=Math.round(y-n/2);refresh();return;}
  if(sel.rally){sel.rally.rally={x,y};sel.rally=null;toast('Точка сбора назначена');autosave();refresh();return;}
  const lander=hit?.kind==='unit'&&hit.ref.side===0&&hit.ref.role==='lander'?hit.ref:null,riders=G.units.filter(u=>sel.units.has(u.id)&&canBoard(u));
  if(lander&&riders.length&&!sel.units.has(lander.id)){embark(lander,riders);sel.clear();sel.units.add(lander.id);}
  else if(hit?.kind==='unit'&&fighter(hit.ref)&&!isOverview()){
    const u=hit.ref;
    if(sel.units.has(u.id))for(const o of G.units){if(fighter(o)&&Math.hypot(o.x-u.x,o.y-u.y)<6)sel.units.add(o.id);}
    else{sel.clear();sel.units.add(u.id);}
  } else if(sel.units.size&&!(hit?.kind==='bld'&&(hit.ref.side===0||hit.ref.ruined))){
    giveOrder(x,y,hit&&hit.kind!=='bld'&&hit.kind!=='unit'&&hit.kind!=='post'?hit:null,hit&&(hit.kind==='unit'||hit.kind==='bld')?hit:null);
  } else {sel.clear();sel.obj=hit;trainAt=hit?.kind==='outpost'&&hit.ref.owner===0?G.outposts.indexOf(hit.ref):-1;
    if(trainAt>=0&&hit.ref.kind==='factory')tab='veh';if(hit){$('app').classList.remove('closed');requestAnimationFrame(resize);}}
  refresh();
}
function showTip(html,x,y){const t=$('tip');t.innerHTML=html;t.style.display='block';t.style.left=Math.max(6,Math.min(innerWidth-t.offsetWidth-6,x-t.offsetWidth/2))+'px';t.style.top=Math.max(6,y-t.offsetHeight-24<0?y+24:y-t.offsetHeight-24)+'px';}
const hideTip=()=>$('tip').style.display='none';
function tipAt(el,x,y){
  if(el===cv){const [wx,wy]=toWorld(x,y),h=pickAt(wx,wy);if(!h)return false;const r=h.ref;
    showTip(h.kind==='post'?`<b>Блокпост</b><br>${r.side?fac(r.side).name:'ваш'} · ${fmt(r.hp)}`:h.kind==='unit'?unitTip(r.side,r.role):h.kind==='bld'?bldTip(r.side,r.type):h.kind==='base'?`<b>${r.side?'Штаб: '+fac(r.side).name:'Ваш штаб'}</b><br>HP ${fmt(r.hp)}`:`<b>${C.sites[r.kind].name} «${r.name}»</b><br>${ownerText(r.owner)}<br>${siteBonus(r).join(' · ')}`,x,y);return true;}
  const sq=el.closest?.('[data-sq]');if(sq&&G){assignSquad(+sq.dataset.sq);return true;}
  const c=el.closest?.('[data-unit],[data-bld]');if(!c||!G)return false;
  showTip(c.dataset.unit?unitTip(0,c.dataset.unit):bldTip(0,c.dataset.bld),x,y);return true;
}
/* долгий тап считается в игровом цикле, без таймеров */
let press=null;
document.addEventListener('pointerdown',ev=>{longFired=false;hideTip();press={el:ev.target,x:ev.clientX,y:ev.clientY,t:0};},true);
document.addEventListener('pointermove',ev=>{if(press&&Math.hypot(ev.clientX-press.x,ev.clientY-press.y)>10)press=null;},true);
for(const e of ['pointerup','pointercancel'])document.addEventListener(e,()=>{press=null;},true);
document.addEventListener('contextmenu',ev=>{if(ev.target.tagName!=='TEXTAREA')ev.preventDefault();});
cv.addEventListener('pointerdown',ev=>{try{cv.setPointerCapture(ev.pointerId);}catch(e){}
  if(!touches.size)gest={moved:false,dist:0};
  const mouse=ev.pointerType==='mouse';
  touches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,sx:ev.clientX,sy:ev.clientY,mouse,button:ev.button});
  if(mouse)press=null;});
cv.addEventListener('pointermove',ev=>{
  const p=touches.get(ev.pointerId);if(!p||!G)return;
  const dx=ev.clientX-p.x,dy=ev.clientY-p.y;p.x=ev.clientX;p.y=ev.clientY;
  if(touches.size>=2){const [a,b]=[...touches.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(gest.dist)zoomBy(d/gest.dist,(a.x+b.x)/2,(a.y+b.y)/2);gest.dist=d;gest.moved=true;press=null;drag=null;showBox();return;}
  if(!gest.moved&&Math.hypot(p.x-p.sx,p.y-p.sy)<=10)return;
  gest.moved=true;
  if((p.mouse?p.button===0:boxMode)&&!sel.place){drag={x0:p.sx,y0:p.sy,x1:p.x,y1:p.y};press=null;showBox();}
  else if(!(p.mouse&&p.button===1)){cam.x-=dx/cam.z;cam.y-=dy/cam.z;clampCam();}
});
const release=ev=>{
  const p=touches.get(ev.pointerId);if(!touches.delete(ev.pointerId))return;gest.dist=0;
  if(drag){const b=drag;drag=null;showBox();if(ev.type==='pointerup'){const keep=ev.shiftKey?[...sel.units]:[];boxSelect(b.x0,b.y0,b.x1,b.y1);for(const id of keep)sel.units.add(id);boxMode=false;refresh();}return;}
  if(touches.size||gest.moved||longFired||ev.type!=='pointerup')return;
  if(p.mouse&&p.button===1)return;
  if(p.mouse&&p.button===0&&ev.shiftKey&&!sel.place&&!sel.rally){shiftPick(ev.clientX,ev.clientY);return;}
  if(p.mouse&&p.button===2)orderTo(ev.clientX,ev.clientY,ev.shiftKey);
  else if(p.mouse&&p.button===0&&!sel.place&&!sel.rally){sel.clear();tap(ev.clientX,ev.clientY);}
  else if(!p.mouse||p.button===0)tap(ev.clientX,ev.clientY);
};
cv.addEventListener('pointerup',release);cv.addEventListener('pointercancel',release);
cv.addEventListener('wheel',ev=>{ev.preventDefault();zoomBy(ev.deltaY<0?1.15:.87,ev.clientX,ev.clientY);},{passive:false});

/* ---------- меню ---------- */
function dialog(h){$('over').className='';$('scene')?.remove();document.querySelector('.title')?.remove();$('dlg').innerHTML=h;$('over').style.display='flex';$('dlg').scrollTop=0;$('hint').style.display='none';}
function alertBox(s){dialog(`<p>${s}</p><button class="primary" data-act="back">Понятно</button>`);}
function closeMenu(){$('over').style.display='none';refresh();}
const big=(act,i,name,hint,cls='',extra='')=>`<button class="big ${cls}" data-act="${act}" ${extra}>${ico(i)}<span>${name}${hint?`<small>${hint}</small>`:''}</span></button>`;
/* зимний пейзаж за главным меню */
function scene(){
  const tree=(x,y,k,c)=>`<g transform="translate(${x} ${y}) scale(${k})"><path fill="${c}" d="M0-60 18-28H9L26-2H14L33 26H-33L-14-2H-26L-9-28h-9Z"/><path fill="#e8f4fc" d="M0-60 10-42 2-46-4-38-10-42Z"/></g>`;
  let flakes='',trees='';
  for(let i=0;i<55;i++)flakes+=`<circle class="flake" cx="${(i*73)%400}" cy="${(i*131)%800}" r="${1+i%3*.7}" fill="#fff" opacity="${.35+i%4*.15}" style="animation-duration:${9+i%7*2}s;animation-delay:-${i%11}s"/>`;
  for(let i=0;i<13;i++)trees+=tree(i*34-6,452+(i*29)%34,.55+(i*7%5)*.1,'#173049');
  for(let i=0;i<7;i++)trees+=tree(i<4?i*30-8:300+(i-4)*42,560+(i*37)%40,1+(i%3)*.25,'#0d2136');
  return `<svg id="scene" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0b1a33"/><stop offset=".55" stop-color="#31618c"/><stop offset=".75" stop-color="#c99a8e"/></linearGradient></defs>
  <rect width="400" height="800" fill="url(#sky)"/><circle cx="318" cy="96" r="26" fill="#f4f1dc" opacity=".92"/><circle cx="318" cy="96" r="46" fill="#f4f1dc" opacity=".13"/>
  <path fill="#5c83a8" d="M0 420 70 300l48 62 72-110 82 128 50-58 78 98v80H0Z"/><path fill="#e9f3fb" d="m190 252 30 47-18-9-12 14-14-12-15 8ZM70 300l24 31-14-5-10 10-9-11-13 7Zm252 22 24 30-16-6-9 9-9-10-12 5Z"/>
  <path fill="#9fbdd6" d="M0 440c80-44 150 16 230-12s120-20 170 4v368H0Z"/>${trees}
  <path fill="#d5e6f4" d="M0 570c90-40 170 30 260 6s100-24 140-6v230H0Z"/>
  <g fill="#10263c"><path d="M188 566h64l8 14h-80Z"/><path d="M200 552h34v14h-34Z"/><path d="M230 556h44v5h-44Z"/><circle cx="192" cy="581" r="6"/><circle cx="208" cy="581" r="6"/><circle cx="224" cy="581" r="6"/><circle cx="240" cy="581" r="6"/><path d="M150 582v-20l5-6 5 6v20Zm-20 2v-18l5-6 5 6v18Z"/></g>
  <path fill="#eaf4fc" d="M0 650c120-30 200 34 400-10v160H0Z"/>${flakes}</svg>`;
}
function mainMenu(){
  if(G&&!G.over)autosave();paused=true;
  const a=Save.info('auto');
  dialog(`${a&&!a.bad?big('continue','play','Продолжить',a.text,'primary'):''}
  ${a?.bad?`<p class="bad">Автосохранение: ${esc(a.bad)}.</p>`:''}
  ${a?.carry?big('carry','up','Новая карта с моими улучшениями','','primary','data-slot="auto"'):''}
  ${big('campaign','book','Кампания','6 миссий и ваши герои')}
  ${big('newgame','army','Новая игра','Выбрать страну, карту и сложность',a&&!a.bad?'':'primary')}
  ${big('loadmenu','load','Загрузить / удалить','')}${big('settings','gear','Настройки','')}`);
  $('over').className='home';
  $('over').insertAdjacentHTML('afterbegin',scene()+`<div class="title">${ico('snow')}<h1>SnowWar</h1><p>Зимняя война</p></div>`);
}
const form={faction:'ru',difficulty:'easy',template:'',seed:'',fog:'1',prep:'full',pace:'long'};
const PREP={full:null,short:{recon:120,prepare:180},none:{recon:0,prepare:0}};
function readForm(){for(const k of ['difficulty','template','seed','fog','prep','pace'])if($('f_'+k))form[k]=$('f_'+k).value;}
function newGameMenu(){
  readForm();
  const opt=(v,n,c)=>`<option value="${v}" ${v===c?'selected':''}>${n}</option>`;
  dialog(`<h2>Новая игра</h2><div class="facs">${Object.entries(C.factions).map(([k,f])=>`<button data-fac="${k}" class="${form.faction===k?'on':''}"><span class="flag" style="background:linear-gradient(180deg,${f.flag[0]} 50%,${f.flag[1]} 50%)"></span><b>${f.name}</b><small class="good">＋ ${f.plus}</small><small class="bad">－ ${f.minus}</small></button>`).join('')}</div>
  <p class="mute">Против вас два ИИ из других стран (на «Трёх островах» — один).</p>
  <label>Сложность<select id="f_difficulty">${Object.entries(C.difficulty).map(([k,d])=>opt(k,d.name,form.difficulty)).join('')}</select></label>
  <label>Карта<select id="f_template">${opt('','Случайная',form.template)}${Object.entries(TEMPLATES).map(([k,t])=>opt(k,t.name,form.template)).join('')}</select></label>
  <label>Подготовка к войне<select id="f_prep">${opt('full','5 минут захват + 50 минут оборона',form.prep)}${opt('short','Быстрая: 2 + 3 минуты',form.prep)}${opt('none','Сразу война',form.prep)}</select></label>
  <label>Темп<select id="f_pace">${opt('long','Долгая кампания (стадии войны)',form.pace)}${opt('normal','Обычная партия',form.pace)}</select></label>
  <label>Туман войны<select id="f_fog">${opt('1','Включён',form.fog)}${opt('','Выключен',form.fog)}</select></label>
  <label>Сид карты (пусто — случайный)<input id="f_seed" inputmode="numeric" value="${esc(form.seed)}"></label>
  <div class="row"><button data-act="main">${ico('back')}Назад</button><button class="primary" data-act="start">${ico('army')}В бой</button></div>`);
}
function startFromForm(){
  readForm();
  const seed=parseInt(form.seed,10)||1+Math.floor(Math.random()*999999);
  newGame({faction:form.faction,difficulty:form.difficulty,template:form.template,seed,fog:!!form.fog,pace:form.pace,phases:PREP[form.prep]||undefined});
  enterGame();autosave();toast(`Карта «${TEMPLATES[G.template].name}», сид ${G.seed}`);
}
function nextCampaign(){
  const s=G.sides[0];
  newGame({faction:s.faction,difficulty:G.difficulty,seed:1+Math.floor(Math.random()*999999),campaign:G.campaign+1,fog:G.fog,pace:G.pace,phases:G.phases,carry:{levels:s.levels,research:s.research}});
  enterGame();autosave();
}
function enterGame(){
  sel.clear();upRole=null;trainAt=-1;paused=true;tab='inf';
  $('over').style.display='none';$('app').classList.remove('closed');resize();resetWorld();extraReset();
  cam.z=startZoom();saved=null;cam.x=G.bases[0].x+4;cam.y=G.bases[0].y-4;clampCam();refresh();
  if(G.over)EV.over();
}
function loadSlot(slot){
  const t=Save.read(Save.key(slot));if(!t)return mainMenu();
  try{Save.load(t);enterGame();toast(`Загружено. Пауза. Сид ${G.seed}`);}
  catch(e){dialog(`<h2>Сохранение не открывается</h2><p>${esc(e.message)}</p><div class="row"><button data-act="main">В меню</button><button class="primary" data-act="newgame">Новая игра</button></div>`);}
}
function slotMenu(){
  const inGame=G&&!G.over;
  dialog(`<h2>Сохранения</h2>${SLOTS.map((s,i)=>{const a=Save.info(s);return `<div><b>${i?'Слот '+i:'Автослот'}</b> <span class="mute">${a?a.bad?'повреждён: '+esc(a.bad):a.text+' · '+new Date(a.at).toLocaleString('ru-RU'):'пусто'}</span>
  <div class="row">${a&&!a.bad?`<button data-act="load" data-slot="${s}">Загрузить</button>`:''}${a?.carry?`<button data-act="carry" data-slot="${s}">Взять улучшения</button>`:''}${inGame&&i?`<button data-act="store" data-slot="${s}">Сохранить сюда</button>`:''}${a?`<button data-act="del" data-slot="${s}">Удалить</button>`:''}</div></div>`;}).join('')}<button data-act="back">Назад</button>`);
}
function settingsMenu(){
  dialog(`<h2>Настройки</h2><div>Качество графики</div><div class="row">${[['auto','Авто'],['2','Высокое'],['1','Среднее'],['0','Низкое']].map(([v,n])=>`<button data-q="${v}" class="${settings.quality===v?'on':''}">${n}</button>`).join('')}</div>
  <div class="row"><button data-act="sound">Звук: ${settings.sound===false?'выключен':'включён'}</button><button data-act="tutor">Пройти обучение</button></div>
  <div class="row">${[[.25,'Тихо'],[.6,'Средне'],[1,'Громко']].map(([v,n])=>`<button data-act="vol" data-v="${v}" class="${(settings.volume??.6)===v?'on':''}">${n}</button>`).join('')}</div>
  <button data-act="keys">Управление мышью и клавиатурой</button>
  <h3>Масштаб интерфейса</h3><div class="row">${UI_SCALES.map(v=>`<button data-act="uiscale" data-v="${v}" class="${(settings.uiScale||1)===v?'on':''}">${Math.round(v*100)}%</button>`).join('')}</div>
  <button data-act="fpsmeter">Счётчик кадров: ${settings.fps?'включён':'выключен'}</button>
  <h3>Перенос сохранения</h3><textarea id="io" placeholder="Строка сохранения"></textarea>
  <div class="row">${G&&!G.over?'<button data-act="doexport">Экспорт</button>':''}<button data-act="doimport">Импорт</button></div><button data-act="back">Назад</button>`);
}
function pauseMenu(){
  paused=true;autosave();
  dialog(`<h2>Пауза</h2><p class="mute">Карта «${TEMPLATES[G.template].name}» · сид ${G.seed} · ${G.mission?'миссия «'+G.mission.name+'»':'кампания '+G.campaign}<br>${G.mission?'Задача: '+goalText(G.mission.goal)+'.':`Победа: уничтожить штабы обоих противников или удержать ${Math.round(PACE().domShare*100)}% объектов ${PACE().domTime} с.`}<br>${PACE().name}.</p>
  ${big('resume','play','Вернуться в бой','','primary')}${big('report','report','Сводка боя','')}${big('loadmenu','save','Сохранить / загрузить','')}${big('guide','book','Справочник','')}${big('settings','gear','Настройки','')}${big('main','home','Главное меню','')}`);
}
function guide(){
  paused=true;
  const units=Object.keys(C.units).filter(r=>r!=='truck').map(r=>`<tr><td>${unitName(0,r)}</td><td>${weapon(unitStats(0,r).w)}<br>${vsText(unitStats(0,r).w,unitStats(0,r).splash).replace('</small>','</small><br>')}</td></tr>`).join('');
  dialog(`<h2>Справочник</h2><h3>Урон по типам целей</h3><table><tr><td></td>${Object.values(TARGETS).map(t=>`<td>${t}</td>`).join('')}</tr>${Object.values(C.matrix).map(m=>`<tr><td>${m.icon} ${m.name}</td>${Object.keys(TARGETS).map(k=>`<td class="${m[k]>=1.2?'good':m[k]<=.6?'bad':''}">×${m[k]}</td>`).join('')}</tr>`).join('')}</table>
  <h3>Тактика</h3><table>
  <tr><td>Укрытия</td><td>Пехота получает меньше урона в лесу, развалинах, у скал, построек и домов деревень. Окоп складывается с укрытием.</td></tr>
  <tr><td>Фланги</td><td>Танк спереди получает ×0,8, в борт ×1,25, в корму ×1,6. Свяжите его боем с одной стороны и бейте с другой.</td></tr>
  <tr><td>Подавление</td><td>Под огнём пехота залегает (две оранжевые галочки): медленнее идёт и стреляет. Лучше всех прижимают пулемёты и артиллерия. Тяжело раненые отходят. Комиссар и окоп помогают держаться.</td></tr>
  <tr><td>Артиллерия</td><td>Если цель видит самолёт-разведчик, лыжник, партизан или снайпер, миномёты, САУ и батареи бьют в 1,5 раза дальше и точно. Без разведки снаряды ложатся с разбросом.</td></tr></table>
  <h3>Зима и снабжение</h3><table>
  <tr><td>Мороз</td><td>Ночью и в метель пехота на марше замерзает (❄): медленнее, слабее, теряет здоровье. Греют штаб, постройки, свои объекты и окопы. Стоящие бойцы сами разводят костры, тратя дерево.</td></tr>
  <tr><td>Тонкий лёд</td><td>Ледовые переправы проламываются под плотной колонной техники (например, три танка рядом), от частых проездов и взрывов. Ведите технику по одной. Прорубь замерзает примерно через 2,5 минуты.</td></tr>
  <tr><td>Котлы</td><td>Если все дороги от штаба к объекту идут по чужим сотам, он отрезан (✂): нет дохода и подвоза. Войска там без снабжения, а раненая пехота через минуту может сдаться в плен.</td></tr></table>
  <h3>Инженеры и диверсии</h3><table>
  <tr><td>Мины и проволока</td><td>Ставит сапёр там, где стоит. Мину враг не видит без сапёра или собаки, чужой сапёр её снимает. Проволока тормозит пехоту, техника её давит.</td></tr>
  <tr><td>Понтон</td><td>Сапёр у берега наводит переправу через воду или лёд с подъездом к дороге. Артиллерия может её разбить.</td></tr>
  <tr><td>Диверсия</td><td>Сапёр рядом с вражеской постройкой подрывает её.</td></tr>
  <tr><td>Десант</td><td>С аэродромом во время войны: кнопка «Десант», затем нажмите на разведанное место. Зенитки сбивают часть бойцов.</td></tr>
  <tr><td>Поезда</td><td>На железнодорожной карте конвои между объектами у путей — поезда: груза и прочности намного больше. Их можно подорвать миной.</td></tr></table>
  <h3>Объекты захвата</h3><table>${Object.entries(C.sites).map(([k,s])=>`<tr><td>${ICONS[k]} ${s.name}</td><td>${s.desc}</td></tr>`).join('')}</table>
  <h3>Ваши войска</h3><table>${units}</table><h3>Постройки</h3><table>${Object.entries(C.buildings).map(([k,d])=>`<tr><td>${d.tower?fac(0).towers[k]:d.name}</td><td>${d.desc}</td></tr>`).join('')}</table><button class="primary" data-act="back">Понятно</button>`);
}
EV.over=()=>{
  $('offer').style.display='none';paused=true;const win=G.over==='win';
  Save.remove(Save.key('auto'));
  if(G.mission)return missionOver(win);
  dialog(`<h1>${win?'Победа!':'Поражение'}</h1><p style="text-align:center">${esc(G.why)}${G.winner>0?'<br>Победили: '+fac(G.winner).name:''}<br>День ${G.day} · уничтожено врагов: ${G.stats.kills[0]} · кампания ${G.campaign}</p>
  <button data-act="report">${ico('report')}Сводка боя</button>
  ${win?'<button class="primary" data-act="again">Следующая кампания<br><small>улучшения сохраняются, враг сильнее на 20%</small></button>':''}<button data-act="main">Главное меню</button>`);
};

/* ---------- качество и цикл ---------- */
let frameAvg=16,qualityT=0;
function applyFull(){$('app').classList.toggle('full',settings.full);$('bFull').classList.toggle('on',settings.full);requestAnimationFrame(resize);}
function applyQuality(){R.quality=settings.quality==='auto'?2:+settings.quality;resize();}
let last=performance.now(),acc=0,uiT=0,saveT=0,raf=0;
function frame(now){
  raf=requestAnimationFrame(frame);
  const raw=(now-last)/1000,dt=Math.min(.1,raw);last=now;
  frameAvg+=(Math.min(100,raw*1000)-frameAvg)*.05;
  if(settings.quality==='auto'&&(qualityT+=dt)>3){qualityT=0;
    if(frameAvg>24&&R.quality>0){R.quality--;resize();}else if(frameAvg<17.5&&R.quality<2){R.quality++;resize();}}
  const running=G&&!G.over&&!paused&&!menuOpen();
  if(running){
    acc+=dt*speed;let n=0;
    while(acc>=C.sim.step&&n++<8&&!G.over){step(C.sim.step);acc-=C.sim.step;}
    if(n>=8)acc=0;
    if((saveT+=dt)>=C.sim.autosave){saveT=0;autosave();}
  }
  if(typeof extraFrame==='function')extraFrame(dt,running); /* extra.js может ещё не загрузиться */
  if(typeof techTick==='function')techTick(dt);
  draw(dt,running?acc/C.sim.step:1);
  if(press&&(press.t+=dt)>.45){if(tipAt(press.el,press.x,press.y)){longFired=true;tipT=4;navigator.vibrate?.(15);}press=null;}
  if(tipT>0&&(tipT-=dt)<=0)hideTip();
  if(toastT>0&&(toastT-=dt)<=0)$('toast').style.opacity=0;
  if(G&&(uiT+=dt)>.3){uiT=0;renderStats();if(!touches.size&&!press&&!menuOpen())renderPanel();}
}
/* в фоне симуляция и отрисовка полностью останавливаются */
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(G&&!G.over){autosave();paused=true;}cancelAnimationFrame(raf);raf=0;}
  else if(!raf){last=performance.now();acc=0;raf=requestAnimationFrame(frame);if(G&&!menuOpen())refresh();}
});
for(const e of ['pagehide','beforeunload'])addEventListener(e,()=>{if(G&&!G.over)Save.save('auto');});
/* кнопка «назад» на Android (плагин Capacitor App) */
window.Capacitor?.Plugins?.App?.addListener('backButton',()=>{
  if(!G)return window.Capacitor.Plugins.App.exitApp();
  if(tree.open)return closeTech();
  if(menuOpen()){if(!G.over)closeMenu();}
  else if(frontierMode||sel.units.size||sel.obj||sel.place||sel.rally)ACTIONS.desel();
  else pauseMenu();
});
new ResizeObserver(()=>resize()).observe($('view'));
applyQuality();applyFull();mainMenu();raf=requestAnimationFrame(frame);
let splashT=0;(function fade(t0){requestAnimationFrame(t=>{t0??=t;if(t-t0>1100)$('splash').classList.add('gone');else fade(t0);});})();
