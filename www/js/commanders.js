/* Живой ИИ: командир у каждой стороны — имя, характер, память обид, сообщения и месть. */
const CMD_NAMES={ru:'Комбриг Волков',de:'Оберст Краузе',fr:'Полковник Дюран',us:'Полковник Миллер'};
/* revenge — сколько обиды терпит; ratio — насколько осторожно атакует; guard — добавка к гарнизонам; raid — пауза между рейдами */
const TEMPER={
  hot:{name:'горячий',hint:'быстро злится и мстит',revenge:9,ratio:.8,guard:0,raid:1},
  calm:{name:'осторожный',hint:'крепко держит своё, бьёт наверняка',revenge:16,ratio:1.2,guard:1,raid:1.3},
  sly:{name:'хитрый',hint:'любит рейды по тылам',revenge:13,ratio:1,guard:0,raid:.6}};
const LINES={
  hello:{hot:'Эта зима будет короткой. Для вас.',calm:'Доброго дня. Держитесь своей земли, и мы поладим.',sly:'Какие у вас хорошие дороги… Присмотрю за обозами.'},
  war:{hot:'Перемирие кончилось. Встречайте!',calm:'Время вышло. Мои рубежи готовы, а ваши?',sly:'Начинается самое интересное. Считайте свои грузовики.'},
  lost:{hot:'«{site}» был мой! Я за ним вернусь.',calm:'Вы взяли «{site}». Я это записал.',sly:'Берите «{site}» пока. Долго не удержите.'},
  took:{hot:'«{site}» теперь наш. Ещё желаете?',calm:'«{site}» под надёжной охраной.',sly:'Спасибо за «{site}», очень кстати.'},
  gate:{hot:'Уберите шлагбаум, или я его снесу!',calm:'Ваш блокпост закрыл нам дорогу. Откройте по-хорошему.',sly:'Закрытая дорога? Партизанам она не помеха.'},
  raze:{hot:'Вы жжёте мои постройки? Ответите!',calm:'Постройку восстановим. А обиду запомним.',sly:'Ломать легко. Проверим вашу стройку.'},
  losses:{hot:'Мои бойцы не останутся неотомщёнными!',calm:'Тяжёлый день. Отводим людей и думаем.',sly:'Неплохо. Но это была не вся армия.'},
  revenge:{hot:'Иду за «{site}». Прячьтесь!',calm:'Пора вернуть своё: «{site}».',sly:'Угадайте, куда я иду? Ладно, скажу: «{site}».'},
  betray:{hot:'Предатель! Договоров больше не будет.',calm:'Вы нарушили слово. Это меняет всё.',sly:'Ай-ай. А я как раз хотел нарушить первым.'},
  beaten:{hot:'Ещё… не конец…',calm:'Достойная кампания. Признаю поражение.',sly:'Что ж, перехитрили.'},
  pocket:{hot:'Окружили?! Прорвёмся!',calm:'Мои люди в кольце. Высылаю помощь.',sly:'Котёл… Думаете, крышка плотная?'},
  trap:{hot:'Ваши в мешке! Сдавайтесь!',calm:'Ваши бойцы окружены. Подумайте о них.',sly:'Какие замёрзшие гости. Подождём.'},
  pressed:{hot:'К моему штабу?! Все назад, в бой!',calm:'Давление на штаб. Стягиваю резервы.',sly:'Зашли далеко. Дверь за вами закроют.'},
  nice:{hot:'Вежливость? Ладно, принято.',calm:'Благодарю. Уважение взаимно.',sly:'Как мило. Я почти поверил.'},
  rude:{hot:'Что?! Ну держитесь!',calm:'Угрозы оставьте себе. Мы усилим охрану.',sly:'Громко сказано. Запомню.'}};
const temperOf=s=>{const c=cmdOf(s);return TEMPER[c.type];};
function cmdOf(s){
  const mem=G.ai[s];
  return mem.cmd??=(()=>{const keys=['hot','calm','sly'];return {type:keys[((G.seed||0)+s*(1+((G.seed||0)>>2)%2))%3],anger:[0,0,0],said:{},last:'',next:0,revengeT:0,lost:null};})();
}
const cmdName=s=>CMD_NAMES[G.sides[s].faction]||fac(s).name;
const moodText=a=>a>=14?'в ярости':a>=8?'зол':a>=3?'раздражён':'спокоен';
/* сообщение игроку: не чаще раза в минуту от командира, одна и та же тема — раз в 3 минуты */
function cmdSay(s,key,force,site){
  if(!s||G.over)return false;const c=cmdOf(s);
  if(!force&&(G.time<c.next||G.time-(c.said[key]??-999)<180))return false;
  c.said[key]=G.time;c.next=G.time+60;
  c.last=LINES[key][c.type].replace('«{site}»',/^«/.test(site)?site:'«'+(site||'')+'»');
  G.msg={from:s,text:c.last,until:G.time+22,reply:!['nice','rude','beaten'].includes(key)};
  note(s,'plan',`${cmdName(s)}: «${c.last.replace(/[«»]/g,'"')}»`);
  if(typeof showMsg==='function')showMsg();
  return true;
}
function cmdReply(kind){
  const m=G.msg;if(!m||!m.reply)return;const s=m.from,c=cmdOf(s);
  if(G.time<(c.replyT||0)){G.msg=null;return;}           // вежливостью и угрозами нельзя сыпать без конца
  c.replyT=G.time+90;
  if(kind==='nice'){relate(s,5);c.anger[0]=Math.max(0,c.anger[0]-4);}
  else{relate(s,-8);c.anger[0]+=4;}
  cmdSay(s,kind,true);
}
function grudge(s,by,n){if(s>0&&by>=0&&by!==s){const a=cmdOf(s).anger;a[by]=Math.min(30,a[by]+n);}}
const siteValue=o=>o.capital?8:C.sites[o.kind].value;
/* раз в секунду: что случилось с каждым командиром */
function commandersStep(dt){
  if((G.cmdT=(G.cmdT||0)-dt)>0)return;G.cmdT=1;
  const ai=SIDES.filter(s=>s>0);
  G.seen??={owners:G.outposts.map(o=>o.owner),blds:{},lost:[...G.stats.lost],war:warOn(),out:[...G.out]};
  const w=G.seen;
  G.outposts.forEach((o,i)=>{
    const was=w.owners[i];if(was===o.owner)return;w.owners[i]=o.owner;
    if(was>0&&o.owner>=0&&!G.out[was]){grudge(was,o.owner,siteValue(o)+2);cmdOf(was).lost={i,by:o.owner};if(o.owner===0){remember(was,`игрок отнял объект ${o.name}`);cmdSay(was,'lost',false,o.name);playerHarmed(was,'захватили '+o.name);}}
    if(was===0&&o.owner>0)cmdSay(o.owner,'took',false,o.name);
  });
  const now={};
  for(const b of G.blds)if(!b.ruined)now[b.id]={s:b.side,x:b.x,y:b.y};
  for(const id in w.blds){
    const b=w.blds[id];if(now[id]||b.s<=0||G.out[b.s]||!warOn())continue;
    const foe=G.units.find(u=>hostile(b.s,u.side)&&Math.hypot(u.x-b.x,u.y-b.y)<9);
    if(foe){grudge(b.s,foe.side,4);if(foe.side===0){cmdSay(b.s,'raze');playerHarmed(b.s,'разрушили постройку');}}
  }
  w.blds=now;
  if(warOn()&&!w.war){w.war=true;const s=ai.find(s=>!G.out[s]);if(s)cmdSay(s,'war',true);}
  for(const s of ai){
    if(G.out[s]){if(!w.out[s]){w.out[s]=true;cmdSay(s,'beaten',true);}continue;}
    const c=cmdOf(s),mem=G.ai[s];
    for(const k of [0,1,2])c.anger[k]=Math.max(0,c.anger[k]-.015);
    if(!c.hi&&G.time>6+s*30){c.hi=true;cmdSay(s,'hello',true);}
    if(G.stats.lost[s]-w.lost[s]>=6){w.lost[s]=G.stats.lost[s];if(warOn()){c.anger[0]+=2;cmdSay(s,'losses');}}
    /* закрытый блокпост игрока не пускает его людей */
    const gate=(G.posts||[]).find(p=>p.side===0&&p.mode==='closed'&&p.hp>0&&G.units.some(u=>u.side===s&&G.time-(u.stopped??-99)<1.5&&Math.hypot(u.x-p.x,u.y-p.y)<4));
    if(gate&&cmdSay(s,'gate'))grudge(s,0,3);
    cmdSiege(s,c,mem);
    cmdRevenge(s,c,mem);
    cmdUseTools(s);
  }
  if(G.msg&&G.time>=G.msg.until)G.msg=null;
}
/* котлы и давление на штаб: помощь своим и отход резервов домой */
function cmdSiege(s,c,mem){
  if(!warOn())return;
  for(const k of G.cauldrons||[]){
    if(k.side===s){cmdSay(s,'pocket');if(G.time>=(mem.reliefT||0)){mem.reliefT=G.time+40;relief(s,k);}}
    else if(k.side===0&&hostile(s,0))cmdSay(s,'trap');
  }
  const home=G.bases[s],foes=G.units.filter(u=>hostile(s,u.side)&&u.hp>0&&Math.hypot(u.x-home.x,u.y-home.y)<22);
  if(foes.length<C.recon.press||G.time<(mem.pressT||0))return;
  mem.pressT=G.time+60;cmdSay(s,'pressed');mem.op=null;
  const back=G.units.filter(u=>u.side===s&&u.hp>0&&!u.pocket&&u.tx===null&&!u.tgRef&&!['truck','engineer'].includes(u.role)&&C.units[u.role].cat!=='sea'&&Math.hypot(u.x-home.x,u.y-home.y)>26).slice(0,14);
  for(const u of back)delete mem.job[u.id];
  if(back.length){const f=foes[0];order(back,f.x,f.y);}
}
/* накопилась обида — отдельная операция за отнятым объектом */
function cmdRevenge(s,c,mem){
  const t=TEMPER[c.type],l=c.lost;
  if(!l||!warOn()||G.time<c.revengeT||!hostile(s,l.by)||spares(s,l.by)||c.anger[l.by]<t.revenge)return;
  const o=G.outposts[l.i];if(o.owner!==l.by){c.lost=null;return;}
  if(mem.op?.revenge||G.units.filter(u=>u.side===s&&!['truck','engineer','recon'].includes(u.role)&&C.units[u.role].cat!=='sea').length<8)return;
  for(const id in mem.job)if(mem.job[id]==='op')delete mem.job[id];
  const home=G.bases[s],near=[home,...G.outposts.filter(p=>p.owner===s)].sort((a,b)=>Math.hypot(a.x-o.x,a.y-o.y)-Math.hypot(b.x-o.x,b.y-o.y));
  const from=near.find(p=>Math.hypot(p.x-o.x,p.y-o.y)>14)||home;
  mem.op={site:l.i,x:from.x,y:from.y,stage:'gather',since:G.time,from:0,reason:`месть за объект ${o.name}`,revenge:true};
  c.revengeT=G.time+240;c.anger[l.by]*=.4;
  note(s,'plan',`Месть: ${cmdName(s)} собирает силы, чтобы вернуть ${siteTitle(o)}.`);
  if(l.by===0)cmdSay(s,'revenge',true,o.name);
}
/* блокпосты, сопровождение и патрули */
function cmdUseTools(s){
  const units=G.units.filter(u=>u.side===s&&u.hp>0);
  const foes=G.units.filter(u=>hostile(s,u.side)&&canSee(s,u.x,u.y));
  const posts=(G.posts||[]).filter(p=>p.side===s&&p.hp>0);
  for(const p of posts)p.mode=warOn()&&foes.some(u=>Math.hypot(u.x-p.x,u.y-p.y)<14)?'closed':'inspect';
  const idle=u=>u.tx===null&&!u.tgRef&&!u.escort&&!u.patrol&&(G.ai[s].job[u.id]??'wait')==='wait';
  for(const u of units){
    const a=C.units[u.role].aura;if(!a||!idle(u))continue;
    const lead=units.filter(l=>l!==u&&!C.units[l.role].aura&&(a==='fix'?C.units[l.role].type==='tank':C.units[l.role].type==='inf')&&l.role!=='engineer'&&Math.hypot(l.x-u.x,l.y-u.y)<25)
      .sort((p,q)=>Math.hypot(p.x-u.x,p.y-u.y)-Math.hypot(q.x-u.x,q.y-u.y))[0];
    if(lead)u.escort=lead.id;
  }
  let patrols=units.filter(u=>u.patrol).length;
  for(const p of posts){
    if(patrols>=2)break;
    const u=units.find(u=>u.role==='rifle'&&idle(u)&&Math.hypot(u.x-p.x,u.y-p.y)<14);if(!u)continue;
    u.patrol={a:[u.x,u.y],b:[p.x,p.y],to:0};patrols++;
  }
}
if(typeof document!=='undefined'&&document.getElementById){
  const box=document.createElement('div');box.id='msg';const notes=document.getElementById('notes');
  notes&&notes.insertBefore(box,document.getElementById('alert'));
}
var showMsg=function(){
  const el=typeof document!=='undefined'&&document.getElementById&&document.getElementById('msg');if(!el)return;
  const m=G?.msg;
  if(!m||G.over||G.time>=m.until){el.style.display='none';return;}
  const s=m.from;
  setHtml(el,`<span><b style="color:${LIGHT[s]}">${cmdName(s)}</b> <small>${fac(s).name} · ${temperOf(s).name}</small></span><p>${esc(m.text)}</p><button data-act="parley">Ответить</button>${m.reply?'<button data-act="msgnice">Уважаю</button><button data-act="msgrude">Угрожать</button>':''}<button data-act="msgclose" title="Закрыть">✕</button>`);
  el.style.display='flex';
};
if(typeof ACTIONS!=='undefined'){
  ACTIONS.msgnice=()=>{cmdReply('nice');showMsg();autosave();refresh();};
  ACTIONS.msgrude=()=>{cmdReply('rude');showMsg();autosave();refresh();};
  ACTIONS.msgclose=()=>{G.msg=null;showMsg();};
  setInterval(()=>{if(G)showMsg();},500);
}
