'use strict';
/* Окно разговора с командиром. */
const Parley={side:0,busy:false,sample:null,note:'',wasPaused:false,draft:''};
/* внутри Claude страница может спросить настоящий ИИ; в APK и ПК-версии этого нет */
try{window.claude?.use?.('sample').then(f=>{Parley.sample=f;if($('say'))parleyDialog();},()=>{});}catch(e){}
const useLLM=()=>!!Parley.sample&&settings.llm!==false;
function parleyDialog(){
  const s=Parley.side,m=talkOf(s),r=Math.round(G.rel[s]);
  const typed=$('say')?.value??Parley.draft;
  dialog(`<h2 style="color:${LIGHT[s]}">${cmdName(s)}</h2><p class="mute">${fac(s).name} · ${temperOf(s).name} · отношения ${r>0?'+':''}${r} (${friends(s)?'друзья':relWord(r)})</p>
  <div id="chat">${m.chat.map(c=>`<p class="${c.me?'me':'them'}">${esc(c.text)}${!c.me&&(c.d||c.done)?`<small>${c.d?(c.d>0?'+':'')+c.d+' к отношениям':''}${c.done?(c.d?' · ':'')+'принято: '+(c.done==='leave'?'отвод войск':c.done==='attack'?'удар по третьему':c.done==='pledge'?'ваше обещание':INTENTS[c.done]):''}</small>`:''}</p>`).join('')||'<p class="mute">Напишите что угодно: предложите дружбу, попросите помощи, пригрозите или похвалите.</p>'}${Parley.busy?'<p class="them mute">Печатает…</p>':''}</div>
  <p class="mute">${Parley.note||(useLLM()?'Отвечает ИИ Claude: тратятся ваши лимиты Claude.':'Офлайн-режим: понимает основные фразы.')} Добрые слова действуют не чаще раза в ${PAR().gainCool} с боя.</p>
  <div class="row"><input id="say" maxlength="300" placeholder="Ваше сообщение" autocomplete="off"><button class="primary" data-act="parsend" ${Parley.busy?'disabled':''}>Отправить</button></div>
  <div class="row">${Parley.sample?`<button data-act="parllm">${useLLM()?'Выключить ИИ Claude':'Включить ИИ Claude'}</button>`:''}${friends(s)?'<button data-act="parbreak">Разорвать дружбу</button>':''}<button data-act="parclose">Закрыть</button></div>`);
  const box=$('say');box.value=typed;Parley.draft='';
  box.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter')parleySend();});
  if(matchMedia('(pointer:fine)').matches)box.focus();
  const c=$('chat');c.scrollTop=c.scrollHeight;
}
async function parleySend(){
  const box=$('say'),text=box?.value.trim(),s=Parley.side,game=G;
  if(!text||Parley.busy||G.over||G.out[s])return;
  box.value='';Parley.note='';
  if(useLLM()){
    Parley.busy=true;parleyDialog();
    try{
      const r=await Parley.sample(parleyPrompt(s,text),{modelTier:'default',cache:false});
      if(G===game)parleyParse(s,text,r.text);
    }catch(e){
      if(G===game){offlineReply(s,text);Parley.note=e?.code==='rate_limited'?'Лимит Claude исчерпан, ответ в офлайн-режиме.':'ИИ Claude не ответил, ответ в офлайн-режиме.';if(e?.code==='not_granted')Parley.sample=null;}
    }
    Parley.busy=false;
  } else offlineReply(s,text);
  autosave();
  if(G===game&&$('say'))parleyDialog();
}
Object.assign(ACTIONS,{
  parley(ds){const s=+ds.n||G.msg?.from;if(!s||G.out[s])return;Parley.side=s;Parley.note='';Parley.wasPaused=paused;paused=true;parleyDialog();},
  parsend(){parleySend();},
  parllm(){settings.llm=settings.llm===false;saveSettings();parleyDialog();},
  parbreak(){endFriend(Parley.side,'вы её разорвали',true);autosave();parleyDialog();},
  parclose(){paused=Parley.wasPaused;closeMenu();}
});
