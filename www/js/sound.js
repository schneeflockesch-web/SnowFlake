'use strict';
/* Все звуки синтезируются на ходу через WebAudio — без файлов. */
const Snd={
  ac:null,out:null,noise:null,wind:null,motor:null,on:true,volume:.6,last:{},
  init(){
    if(this.ac){if(this.ac.state==='suspended'&&!document.hidden)this.ac.resume();return;}
    const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
    try{this.ac=new A();}catch(e){return;}
    const a=this.ac;
    this.out=a.createGain();this.out.gain.value=this.on?this.volume:0;
    const lim=a.createDynamicsCompressor();this.out.connect(lim);lim.connect(a.destination);
    this.noise=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
    const d=this.noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    /* ветер: зацикленный шум через узкий фильтр, громче в метель */
    const src=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),lfo=a.createOscillator(),depth=a.createGain();
    src.buffer=this.noise;src.loop=true;f.type='bandpass';f.frequency.value=420;f.Q.value=1.4;g.gain.value=0;
    lfo.frequency.value=.13;depth.gain.value=170;lfo.connect(depth);depth.connect(f.frequency);
    src.connect(f);f.connect(g);g.connect(this.out);src.start();lfo.start();this.wind=g;
  },
  set(on){this.on=on;if(this.out)this.out.gain.value=on?this.volume:0;},
  engine(n){
    if(!this.ac)return;
    if(!this.motor){if(!n)return;const a=this.ac,o=a.createOscillator(),f=a.createBiquadFilter(),g=a.createGain();o.type='sawtooth';o.frequency.value=52;f.type='lowpass';f.frequency.value=190;g.gain.value=0;o.connect(f);f.connect(g);g.connect(this.out);o.start();this.motor=g;}
    this.motor.gain.setTargetAtTime(Math.min(.09,n*.022),this.ac.currentTime,.25);
  },
  env(node,vol,dur,attack=.004){
    const a=this.ac,g=a.createGain(),t=a.currentTime;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    node.connect(g);g.connect(this.out);return t;
  },
  hiss(vol,dur,type,freq,q=.8){
    const a=this.ac,s=a.createBufferSource(),f=a.createBiquadFilter();s.buffer=this.noise;f.type=type;f.frequency.value=freq;f.Q.value=q;s.connect(f);
    const t=this.env(f,vol,dur);s.start(t,Math.random()*1.2);s.stop(t+dur+.02);
  },
  tone(vol,dur,from,to,type='sine',delay=0){
    const a=this.ac,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+delay;o.type=type;
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(this.out);o.start(t);o.stop(t+dur+.02);
  },
  play(kind,vol=1){
    if(!this.ac||!this.on||this.ac.state!=='running'||vol<.04)return;
    const gap={step:.28,rifle:.07,cannon:.14,boom:.12,flame:.18,shell:.25,chime:1,alert:2,build:.3,click:.05}[kind]||.1,now=this.ac.currentTime;
    if(now-(this.last[kind]??-9)<gap)return;this.last[kind]=now;
    if(kind==='rifle'){this.hiss(.3*vol,.07,'bandpass',1500+Math.random()*900);this.tone(.1*vol,.05,240,90,'triangle');}
    else if(kind==='cannon'){this.tone(.7*vol,.28,150,40);this.hiss(.45*vol,.22,'lowpass',900);}
    else if(kind==='boom'){this.tone(.8*vol,.6,95,30);this.hiss(.7*vol,.7,'lowpass',500);}
    else if(kind==='step')this.hiss(.12*vol,.06,'lowpass',700);
    else if(kind==='flame')this.hiss(.25*vol,.4,'bandpass',600,.6);
    else if(kind==='shell')this.tone(.12*vol,.55,1300,350);
    else if(kind==='chime'){this.tone(.16*vol,.35,660,660);this.tone(.16*vol,.5,990,990,'sine',.12);}
    else if(kind==='alert'){this.tone(.18,.16,880,860,'square');this.tone(.18,.2,660,640,'square',.2);}
    else if(kind==='build'){this.hiss(.3*vol,.12,'lowpass',350);this.tone(.3*vol,.14,120,70);}
    else this.tone(.06,.05,700,600);
  },
  weather(storm,playing){if(this.wind)this.wind.gain.setTargetAtTime(playing?(storm?.3:.05):.015,this.ac.currentTime,.8);}
};
for(const e of ['pointerdown','keydown'])addEventListener(e,()=>Snd.init(),{capture:true});
document.addEventListener('visibilitychange',()=>{if(Snd.ac)document.hidden?Snd.ac.suspend():Snd.ac.resume();});
