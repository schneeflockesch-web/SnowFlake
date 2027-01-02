'use strict';
/* Сохранения: автослот + 3 ручных, версия формата, миграции, экспорт/импорт. */
const SAVE_VERSION=11;                       // 11 — ступени построек (b.tier, b.work)
                                             //                         // 9 — кампания и герои
                                             //                        // 8 — топливо, еда, дерево                        // 7 — дерево технологий, наука, темп партии
const MIGRATIONS={
  4:data=>{data.saveVersion=5;return data;},       // новые поля добавит warState() при загрузке
  5:data=>{data.saveVersion=6;data.game.phases={recon:0,prepare:0};return data;}, // идущий бой продолжается без подготовки
  6:data=>{data.saveVersion=7;data.game.pace='normal';return data;}, // науку и открытия выдаст techState()
  7:data=>{data.saveVersion=8;for(const s of data.game.sides)s.res={...BALANCE_CONFIG.res.start};return data;},
  8:data=>{data.saveVersion=9;return data;}   // обычный бой: G.mission и u.hero просто отсутствуют
  ,9:data=>{data.saveVersion=10;return data;} // G.friend и переписку добавит warState()/talkOf()
  ,10:data=>{data.saveVersion=11;return data;} // постройки без b.tier — первая ступень
};
const SLOTS=['auto','slot1','slot2','slot3'];
const Save={
  last:0, error:'', mem:{},
  key:s=>'snowwar.'+s,
  write(key,text){
    this.mem[key]=text;                       // запасная копия в памяти (приватный режим)
    try{localStorage.setItem(key,text);this.error='';return true;}
    catch(e){this.error=/quota/i.test(e.name)?'Память переполнена':'Хранилище недоступно';return false;}
  },
  read(key){try{return localStorage.getItem(key)??this.mem[key]??null;}catch(e){return this.mem[key]??null;}},
  remove(key){delete this.mem[key];try{localStorage.removeItem(key);}catch(e){}},
  pack(){
    const game=JSON.stringify(G,(k,v)=>k==='tgRef'||k==='chase'?undefined:v);
    return `{"saveVersion":${SAVE_VERSION},"savedAt":${Date.now()},"map":"${packTiles(MAP.tiles)}","game":${game}}`;
  },
  save(slot='auto'){
    if(!G||G.over)return false;
    const ok=this.write(this.key(slot),this.pack());
    if(ok)this.last=Date.now();
    return ok;
  },
  parse(text){
    let d=JSON.parse(text);
    if(!d||typeof d.saveVersion!=='number')throw new Error('это не сохранение SnowWar');
    while(d.saveVersion<SAVE_VERSION&&MIGRATIONS[d.saveVersion])d=MIGRATIONS[d.saveVersion](d);
    if(d.saveVersion<4&&d.game?.sides){               // старая карта без связной сети дорог: переносим только прокачку
      const g=d.game,me=g.sides[0];
      throw Object.assign(new Error('это бой на карте старой версии, его нельзя продолжить'),{carry:{faction:me.faction,difficulty:g.difficulty,campaign:g.campaign,levels:me.levels,research:me.research}});
    }
    if(d.saveVersion!==SAVE_VERSION)throw new Error('сохранение другой версии игры');
    const g=d.game;
    if(!g||!Array.isArray(g.units)||!Array.isArray(g.outposts)||g.sides?.length!==3||!g.sides.every(s=>BALANCE_CONFIG.factions[s.faction])||!BALANCE_CONFIG.difficulty[g.difficulty]
      ||!g.units.every(u=>BALANCE_CONFIG.units[u.role])||!g.blds.every(b=>BALANCE_CONFIG.buildings[b.type]))throw new Error('сохранение повреждено');
    d.tiles=unpackTiles(d.map,(g.w||240)*(g.h||216));
    return d;
  },
  info(slot){
    const t=this.read(this.key(slot)); if(!t)return null;
    try{const d=this.parse(t),g=d.game;return {at:d.savedAt,text:`${BALANCE_CONFIG.factions[g.sides[0].faction].name} · день ${g.day} · ${g.mission?'миссия «'+g.mission.name+'»':'кампания '+g.campaign} · ${BALANCE_CONFIG.difficulty[g.difficulty].name.toLowerCase()}`};}
    catch(e){return {bad:e.message,carry:e.carry};}
  },
  load(text){const d=this.parse(text);G=d.game;G.mines??=[];G.wires??=[];G.pontoons??=[];setSize(G.w||240,G.h||216);setMap({tiles:d.tiles});warState();techState();ensureDecks();if(!G.mission&&G.phases?.prepare===900&&G.time<G.phases.recon+900)G.phases.prepare=3000;G.walls??=[];updateVision();return true;},
  export(){const bytes=new TextEncoder().encode(this.pack());let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);},
  import(str){const bin=atob(str.trim());const text=new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));this.parse(text);this.load(text);return true;}
};
