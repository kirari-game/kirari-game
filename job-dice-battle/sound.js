// 効果音とBGM。すべてその場で合成(音声ファイルなし)。
const Snd=(()=>{
 let C,out,noise,timer,step=0,next=0,on=true,hot=false;
 try{on=localStorage.getItem('jobdice-snd')!=='0'}catch{}
 const hz=n=>440*2**((n-69)/12);
 function tone(f,t,len,type='square',v=.12,to){const o=C.createOscillator(),g=C.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g).connect(out);o.start(t);o.stop(t+len)}
 function hiss(t,len,v,f,to,type='lowpass'){const s=C.createBufferSource(),q=C.createBiquadFilter(),g=C.createGain();s.buffer=noise;q.type=type;q.frequency.setValueAtTime(f,t);if(to)q.frequency.exponentialRampToValueAtTime(to,t+len);
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+len);s.connect(q).connect(g).connect(out);s.start(t,Math.random()*.4,len)}
 const run=(t,a,gap,len,type,v)=>a.forEach((n,i)=>tone(hz(n),t+i*gap,len,type,v));
 const FX={
  tap:t=>tone(620,t,.06,'square',.06),hop:(t,i)=>tone(300+i*45,t,.11,'triangle',.25,480+i*45),
  dice:t=>{let x=0;for(let i=0;i<9;i++){hiss(t+x,.05,.5,2600-i*120);tone(180+Math.random()*120,t+x,.04,'square',.07);x+=.05+i*.014}},
  land:t=>{hiss(t,.08,.6,1200);run(t+.03,[79,84],.07,.14,'square',.1)},
  turn:t=>run(t,[76,83],.09,.2,'triangle',.2),
  near:t=>{hiss(t,.28,.7,900,5200,'bandpass');hiss(t+.12,.2,.4,3000,700,'bandpass')},slash:t=>{hiss(t,.12,.8,5000,900,'bandpass');hiss(t+.13,.14,.8,6500,1200,'bandpass')},
  line:t=>{tone(900,t,.16,'triangle',.25,220);hiss(t,.14,.4,5000,1500,'bandpass')},snipe:t=>{tone(180,t,.18,'sawtooth',.12,1300);hiss(t+.16,.35,.8,7000,600,'bandpass')},
  circle:t=>{tone(160,t,.5,'sine',.6,40);hiss(t,.6,.7,2600,150)},meteor:t=>{tone(1500,t,.4,'sine',.18,140);hiss(t+.36,.7,1,1800,80);tone(110,t+.36,.6,'sine',.7,30)},
  dash:t=>{hiss(t,.3,.6,400,3500);tone(110,t+.24,.2,'square',.25,50)},warp:t=>{run(t,[60,67,74,81,88],.045,.12,'sine',.22);hiss(t+.26,.16,.6,5000,900,'bandpass')},
  ring:t=>{run(t,[84,88,91],.05,.3,'sine',.2);hiss(t+.08,.25,.5,6000,1200,'bandpass')},holy:t=>run(t,[72,79,84,88,91,96],.06,.4,'sine',.18),
  poison:t=>{hiss(t,.08,.6,6000);[0,.09,.16,.25,.31].forEach((d,i)=>tone(200+i*60,t+.08+d,.09,'sine',.28,420+i*70))},
  hurt:t=>{tone(230,t,.16,'square',.2,70);hiss(t,.12,.7,1800)},heal:t=>run(t,[72,76,79,84],.07,.25,'triangle',.22),coin:t=>run(t,[83,88,91],.07,.22,'square',.09),
  lava:t=>{hiss(t,1.5,1,700,70);tone(60,t,1.3,'sawtooth',.2,32)},out:t=>{run(t,[64,60,55,48],.1,.22,'sawtooth',.13);hiss(t+.35,.5,.7,1400,80)},
  patch:t=>run(t,[67,71,74,79,83,86],.05,.2,'square',.09),
  win:t=>run(t,[72,72,72,76,79,76,79,84],.13,.3,'square',.12),lose:t=>run(t,[67,65,64,60],.2,.35,'triangle',.2)};
 // 戦いの曲。後半(マグマ)で少し速くなる
 const LEAD=[69,0,72,69,0,76,74,72,71,0,74,71,0,67,71,0,69,0,72,76,0,81,79,76,77,0,76,74,76,0,0,0],BASS=[45,45,45,45,43,43,43,43,41,41,41,41,40,40,43,43];
 function music(){if(!on||C.state!=='running')return;if(next<C.currentTime)next=C.currentTime+.05;
  while(next<C.currentTime+.3){const i=step++%32;if(LEAD[i])tone(hz(LEAD[i]),next,.13,'square',.02);tone(hz(BASS[i>>1]+(i%2?12:0)),next,.13,'triangle',.09);if(i%4===2)hiss(next,.07,.1,2500);if(i%2===0)hiss(next,.02,.04,8000);next+=hot?.125:.15}}
 function unlock(){if(!on)return;if(!C){try{C=new(window.AudioContext||window.webkitAudioContext)()}catch{return}
   out=C.createDynamicsCompressor();out.connect(C.destination);noise=C.createBuffer(1,C.sampleRate*2,C.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;timer=setInterval(music,100)}
  if(C.state!=='running')C.resume().catch(()=>{})}
 document.addEventListener('visibilitychange',()=>{if(C)document.hidden?C.suspend():on&&C.resume().catch(()=>{})});
 return{get on(){return on},set hot(v){hot=v},unlock,play(k,a=0){if(on&&C&&FX[k])try{FX[k](C.currentTime+.01,a)}catch(e){console.error(e)}},
  toggle(){on=!on;try{localStorage.setItem('jobdice-snd',on?'1':'0')}catch{}on?unlock():C&&C.suspend()}};
})();
