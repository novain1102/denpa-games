// 《月下接力》· 120 BPM。D、A、E 来自四秒标志音，同一套音色贯穿首页与飞行。
function createScore(c){
  const master=c.createGain(),music=c.createGain(),space=c.createConvolver();
  master.gain.value=.8;master.connect(c.destination);
  music.connect(master);
  const rate=c.sampleRate, tau=2*Math.PI;
  let seed=1427;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  // 一次合成短采样，避免在每个鼓点重复生成噪声。
  function sample(seconds,fn,channels=1){
    const buffer=c.createBuffer(channels,Math.ceil(seconds*rate),rate);
    for(let i=0;i<channels;i++){
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++){
        const t=j/rate;
        data[j]=fn(t)*Math.min(1,(seconds-t)*160);
      }
    }
    return buffer;
  }
  space.buffer=sample(1.8,t=>t<.021?0:noise()*Math.exp(-4*t),2);
  const wet=c.createGain();wet.gain.value=.24;space.connect(wet).connect(master);
  const echo=c.createDelay(),feedback=c.createGain();
  echo.delayTime.value=.5;feedback.gain.value=.135;
  echo.connect(feedback);feedback.connect(echo);feedback.connect(master);
  const kick=sample(.44,t=>Math.tanh(1.5*Math.sin(tau*(49*t+1.7*(1-Math.exp(-76*t)))))*Math.exp(-10*t)+noise()*.13*Math.exp(-420*t));
  const clap=sample(.24,t=>noise()*(.38*Math.exp(-19*t)+.26*Math.exp(-120*(t%.012))*Math.exp(-33*t))+.3*Math.sin(1190*t)*Math.exp(-34*t));
  let lastNoise=0;
  const hat=sample(.15,t=>{
    const n=noise(),out=(n-lastNoise)*Math.exp(-44*t);lastNoise=n;return out;
  });
  // 808 风格的下滑长尾、双谐振鼓腔与响弦，和短踩镲共用同一拍格。
  const sub=sample(.91,t=>Math.tanh(1.6*Math.sin(tau*(55*t+1.42*(1-Math.exp(-90*t)))))*Math.exp(-5.8*t));
  const snare=sample(.32,t=>{
    const body=.53*Math.sin(tau*179*t)+.31*Math.sin(tau*334*t);
    const n=noise(),wire=n-lastNoise*.66;lastNoise=n;
    return body*Math.exp(-26*t)+.56*wire*Math.exp(-15*t);
  });
  const rim=sample(.09,t=>(Math.sin(tau*510*t)+.44*Math.sin(tau*1690*t))*Math.exp(-75*t));
  function acid(at,pitch,accent,slide=0){
    const osc=c.createOscillator(),filter=c.createBiquadFilter(),amp=c.createGain();
    const hz=440*2**((pitch-69)/12);
    osc.type='sawtooth';osc.frequency.setValueAtTime(hz,at);
    if(slide)osc.frequency.exponentialRampToValueAtTime(hz*2**(slide/12),at+.095);
    filter.type='lowpass';filter.Q.value=accent?12:8;
    filter.frequency.setValueAtTime(accent?2200:840,at);
    filter.frequency.exponentialRampToValueAtTime(140,at+(accent?.24:.13));
    amp.gain.setValueAtTime(0,at);amp.gain.linearRampToValueAtTime(accent?.122:.09,at+.005);
    amp.gain.exponentialRampToValueAtTime(.0001,at+(slide?.56:.36));
    osc.connect(filter).connect(amp).connect(music);osc.start(at);osc.stop(at+.6);
  }
  function drum(buffer,at,vol,pitch=1){
    const s=c.createBufferSource(),g=c.createGain();
    s.buffer=buffer;s.playbackRate.value=pitch;g.gain.value=vol;
    s.connect(g).connect(music);s.start(at);
  }
  function wave(...partials){
    return c.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
  }
  const pad=wave(1,.19,.13,.04),pluck=wave(1,.28,.115,.065,.02,.03),bass=wave(1,.35,.18,.08),pure=wave(1);
  function voice(shape,midi,at,duration,level,pan=0,attack=.012,fx=false,slide=0){
    const s=c.createOscillator(),g=c.createGain(),lr=c.createStereoPanner();
    const hz=440*2**((midi-69)/12);
    s.setPeriodicWave(shape);s.frequency.value=hz;
    if(slide)s.frequency.exponentialRampToValueAtTime(hz*2**(slide/12),at+duration*.8);
    g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(level,at+attack);
    g.gain.exponentialRampToValueAtTime(.00006,at+duration);
    lr.pan.value=pan;s.connect(g).connect(lr).connect(fx?master:music);
    if(shape!==bass)lr.connect(space);
    if(shape===pluck&&!fx)lr.connect(echo);
    s.start(at);s.stop(at+duration+.01);
  }
  // 八小节共用一条和声线。首次开声先听见呼叫与回应，再逐层加入节拍。
  const chords=[
    [38,54,57,62,64],[31,55,59,62,69],[35,54,57,62,66],[33,52,57,61,64],
    [31,55,59,62,66],[38,54,57,62,69],[31,55,59,62,64],[33,52,57,62,64]
  ];
  // 每一格为八分音符，空拍留给余音。后八小节让同一个乐句往上走再落回 D。
  const phrases=[
    [62,69,76,0,0,74,73,69],[71,0,69,66,0,62,64,0],
    [66,69,74,0,0,73,71,0],[69,0,64,0,66,64,0,0],
    [62,69,76,0,78,0,76,74],[69,0,66,69,0,0,62,0],
    [64,66,69,0,71,0,69,66],[64,0,0,0,69,0,0,0],
    [74,0,73,69,0,66,69,0],[71,74,76,0,0,74,71,0],
    [69,0,66,0,62,66,69,0],[73,0,69,0,0,64,66,69],
    [71,0,74,76,0,78,76,0],[74,0,69,66,0,69,0,0],
    [67,71,74,0,0,71,69,0],[64,0,69,0,0,0,0,0]
  ];
  let running=false,zone=0;
  function beat(i,at,flying,region,drop=-100){
    const n=Math.floor(i/16),k=i%16,ch=chords[n%8],phrase=n%16;
    // 过塔不重启时钟，游戏与首页只在小节线上交接配器。
    if(k===0){running=flying;zone=running?region:0}
    if(drop>=-8&&drop<0){
      if(drop<-2&&drop%2===0||drop>=-2)drum(snare,at,.08+(drop+8)*.019,1.05+drop*.033);
      return;
    }
    if(drop>=0&&drop<32){
      const k=drop%16;
      if(k%4===0)drum(k===0?sub:kick,at,k===0?.41:.36);
      if(k===4||k===12)drum(snare,at,.22);
      if(k%2===0)drum(hat,at,k%4?.083:.028,k%4?.7:1.32);
      if([0,3,6,8,10,14].includes(k))acid(at,ch[0]+(k===8?24:12),k===0||k===10,k===6?12:k===8?-12:0);
      if(k===2||k===6||k===10)voice(pluck,[62,69,76][(k-2)/4],at,.66,.104);
      return;
    }
    const intro=n<2&&!running;
    const level=running?Math.min(4,2+Math.floor(n/2)):n<8?Math.floor(n/2):[3,4,3,2][Math.floor((n-8)/4)%4];
    if(k===0){
      for(let j=1;j<5;j++){
        const side=j%2===1?-.55:.55;
        voice(pad,ch[j]-.035,at+j*.009,2.85,.037,side,.24);
        voice(pad,ch[j]+.035,at+j*.009,2.7,.023,-side,.32);
      }
      if(level<2)voice(pure,ch[0]+12,at,2.4,.064,0,.065);
    }
    if(intro){
      if(k===2||k===4||k===6){
        const pitch=[62,69,76][k/2-1];
        voice(pluck,pitch,at,1.38,.128,n?.21:-.21,.009);
        voice(pure,pitch+12,at,.7,n?.029:.014,n?-.24:.24);
      }
      if(n===1&&[10,12,14].includes(k))voice(pluck,[74,71,69][k/2-5],at,.84,.093,-.1);
      return;
    }
    // 先建立二、四拍的回应，再让稳定四拍底鼓和反拍低音接手。
    if(k%4===0&&(level>=2||k%8===0))drum(kick,at,[0,.156,.234,.275,.32][level]);
    if(k===4||k===12)drum(clap,at+.006,.033*level+.021,1.08);
    if(k%4===2)drum(hat,at,.011*level+.008,zone===2?1.32:.96);
    if(level>=3&&[3,11].includes(k))drum(hat,at+.012,.018,1.55);
    if(level>=2&&k%4===2){
      const octave=(k===14&&n%2===1)||(zone===1&&k===10);
      voice(bass,ch[0]+(octave?12:0),at,.43,.127,0,.012);
    }
    if(level>=3&&(k===2||k===10)){
      for(const j of [2,3,4])voice(pad,ch[j],at,.42,.025,j===3?-.46:.46,.021);
    }
    if(k%2)return;
    const pitch=phrases[phrase][k/2];
    if(!pitch)return;
    const held=!phrases[phrase][k/2+1];
    const velocity=(running?.097:.128)*(k%4?.78:1);
    voice(pluck,pitch,at,held?1.42:.77,velocity,k%8?-.12:.12,.008);
    if(level>=3&&held){
      voice(pure,pitch+.042,at,1.1,.049,.27,.034);
      if(zone!==2)voice(pure,pitch+12,at,.81,.017,-.33);
    }
  }
  // 起跳给一个极短的触感。拾取只点亮当前和弦，避免额外的旋律抢拍。
  function cue(name,at,i,index=0){
    const ch=chords[Math.floor(i/16)%8];
    if(name==='flap')drum(hat,at,.032,.47);
    if(name==='star')voice(pure,ch[2+index]+12,at,.24,.078,(index-1)*.24,.004);
    if(name==='item'){drum(rim,at,.12);drum(rim,at+.125,.074,1.49)}
    if(name==='boost')acid(at,ch[0]+12,true,12);
    if(name==='link'||name==='perfect')drum(sub,at,.21,2**((ch[0]-33)/12));
    if(name==='perfect')drum(hat,at+.125,.05,.64);
    if(name==='shield'){drum(snare,at,.29);drum(snare,at+.125,.078,1.21)}
    if(name==='miss')voice(bass,ch[0]+12,at,.32,.118,0,.008,true,-12);
  }

  return {beat,cue,master};
}

const soundtrack=(()=>{
  let context,score,timer,sleep,step=0,next=0,flying=false,region=0,paused=false;
  let dropStep=Infinity;
  function schedule(){
    if(next<context.currentTime)next=context.currentTime;
    while(next<context.currentTime+.13){
      score.beat(step,next,flying,region,step-dropStep);step++;next+=.125;
    }
  }
  function sync(){
    if(!context)return;
    const quiet=video.muted||document.hidden||paused||!video.paused;
    clearTimeout(sleep);clearInterval(timer);
    score.master.gain.setTargetAtTime(quiet?0:.8,context.currentTime,quiet?.012:.08);
    if(quiet){
      sleep=setTimeout(()=>context.suspend(),85);
    }else{
      context.resume();schedule();timer=setInterval(schedule,40);
    }
  }
  function start(){
    if(video.muted)return;
    volume.setAttribute('aria-pressed','true');
    if(!window.AudioContext)return;
    if(!context){
      context=new AudioContext();score=createScore(context);next=context.currentTime+.035;
    }
    sync();
  }
  volume.addEventListener('click',()=>{
    video.muted=volume.getAttribute('aria-pressed')==='true';
    save('muted',video.muted);
    if(video.muted){dropStep=Infinity;volume.setAttribute('aria-pressed','false');sync()}
    else start();
  });
  video.addEventListener('play',sync);
  video.addEventListener('pause',sync);
  document.addEventListener('visibilitychange',sync);
  return {
    start,
    // next 是预排的下一格，扣掉预排量才是此刻听到的拍位。
    position(){
      if(!context||video.muted||context.state!=='running')return null;
      return step*.125-(next-context.currentTime);
    },
    fly(on){
      if(on&&!flying)region=0;
      if(!on)dropStep=Infinity;
      flying=on;paused=false;sync();
    },
    drop(){
      if(!score||video.muted)return .5;
      // 蓄势也要手动飞行，落在下一个一拍或三拍上，避免再等整小节。
      dropStep=Math.ceil(step/8)*8;
      return next+(dropStep-step)*.125-context.currentTime;
    },
    pause(on){paused=on;sync()},
    region(n){region=n},
    cue(name,index){
      if(!score||paused||video.muted||step>=dropStep&&step<dropStep+32)return;
      const now=context.currentTime;
      const grid=next-Math.floor((next-now)/.0625)*.0625;
      const at=name==='flap'||grid-now>.04?now:grid;
      const tick=Math.max(0,step-Math.ceil((next-at)/.125));
      score.cue(name,at,tick,index);
    }
  };
})();
