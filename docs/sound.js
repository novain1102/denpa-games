// 《月下接力 / Carrier Cut》· 180 BPM。16 格一小节，冲刺六小节。
const songTick=1/12,dropSteps=96,dropSeconds=dropSteps*songTick;
// 四句的拾取谱。每对数是十六分位置和 MIDI 音高；末句由助推压到三小节。
const relayChart=[
  {stars:[[10,74],[30,81],[50,76]],item:[18,77,'magnet']},
  {stars:[[6,77],[26,74],[46,79]],item:[14,72,'shield']},
  {stars:[[10,74],[22,76],[38,77]],item:[54,81,'boost']},
  {stars:[[10,79],[26,81],[42,84]]}
];
function createScore(c){
  const rate=c.sampleRate,tau=2*Math.PI,hz=n=>440*2**((n-69)/12);
  let seed=1427;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  function sample(seconds,fn,channels=1){
    const buffer=c.createBuffer(channels,Math.ceil(seconds*rate),rate);
    for(let i=0;i<channels;i++){
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++)data[j]=fn(j/rate,j)*Math.min(1,(data.length-j)*260/rate);
    }
    return buffer;
  }
  const master=c.createGain(),mix=c.createWaveShaper(),space=c.createConvolver();
  mix.curve=Float32Array.from({length:2049},(_,i)=>Math.tanh((i/1024-1)*1.55));
  master.gain.value=.82;mix.connect(master).connect(c.destination);
  const wet=c.createGain();wet.gain.value=.19;
  space.buffer=sample(1.36,t=>t<.023?0:noise()*Math.exp(-5.1*t),2);
  space.connect(wet).connect(mix);
  const delay=c.createDelay(),feedback=c.createGain();
  delay.delayTime.value=songTick*3;feedback.gain.value=.22;
  delay.connect(feedback);feedback.connect(delay);feedback.connect(mix);
  let bus=c.createGain();bus.connect(mix);
  function cut(){
    const old=bus,t=c.currentTime;
    old.gain.setTargetAtTime(0,t,.012);
    bus=c.createGain();bus.connect(mix);
  }
  // 低频的长尾和短底鼓分开编排，军鼓叠双鼓腔、响弦与短促的拍手声。
  let last=0,hold=0;
  const fizz=()=>{const n=noise(),v=n-last;last=n;return v};
  const kick=sample(.32,t=>Math.tanh(2.3*Math.sin(tau*(51*t+1.82*(1-Math.exp(-73*t)))))*Math.exp(-13*t)+noise()*.25*Math.exp(-355*t));
  const snare=sample(.34,t=>{
    const shell=Math.sin(tau*(183*t+.86*(1-Math.exp(-115*t))))+.36*Math.sin(tau*322*t);
    const wire=noise()*.52+fizz()*.26;
    return .64*Math.tanh(shell*2.2)*Math.exp(-26*t)+wire*(Math.exp(-14*t)+.55*Math.exp(-43*t));
  });
  const clap=sample(.27,t=>fizz()*.7*Math.exp(-18*t)+noise()*Math.exp(-150*(t%.011)-38*t));
  const hat=sample(.105,t=>fizz()*Math.exp(-47*t));
  const metal=[412,539,716,858,1073,1519];
  const open=sample(.32,t=>{
    const plates=metal.reduce((v,f)=>v+Math.sign(Math.sin(tau*f*t)),0);
    return (fizz()*.69+.28*Math.sin(plates*1.7))*Math.exp(-12*t);
  });
  const rim=sample(.091,t=>(Math.sin(tau*510*t)+.57*Math.sin(tau*1690*t))*Math.exp(-68*t));
  const hiss=sample(2,(t,j)=>{if(j%7===0)hold=noise();return (.74*fizz()+hold*.34)*Math.min(1,t*80)},2);
  const chip=sample(.087,(t,j)=>{
    if(j%17===0)hold=noise();
    return (Math.round(4*Math.sin(tau*1370*t+hold*2))/4+fizz()*.36)*Math.exp(-57*t);
  });
  function hit(buffer,at,gain,pitch=1,pan=0){
    const src=c.createBufferSource(),amp=c.createGain();
    src.buffer=buffer;src.playbackRate.value=pitch;amp.gain.value=gain;src.connect(amp);
    if(pan){const side=c.createStereoPanner();side.pan.value=pan;amp.connect(side).connect(bus)}
    else amp.connect(bus);
    src.start(at);
  }
  function air(at,length,level,reverse=false){
    const src=c.createBufferSource(),filter=c.createBiquadFilter(),amp=c.createGain();
    src.buffer=hiss;src.loop=true;filter.type='bandpass';filter.Q.value=1.34;
    filter.frequency.setValueAtTime(reverse?440:7900,at);
    filter.frequency.exponentialRampToValueAtTime(reverse?10100:1200,at+length);
    amp.gain.setValueAtTime(reverse?.002:level,at);
    amp.gain.linearRampToValueAtTime(reverse?level:.0001,at+length-.012);
    amp.gain.linearRampToValueAtTime(0,at+length);
    src.connect(filter).connect(amp).connect(bus);src.start(at);src.stop(at+length);
  }
  function wave(...partials){
    return c.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
  }
  const glass=wave(1,.22,.17,.06,.18,.04,.08),reed=wave(1,.32,.055,.13,.02,.08);
  const sub=wave(1,.35,.15,.08),pure=wave(1),key=wave(1,.36,.15,.11,.13);
  // 音头、保持和释放分别控制，延迟只接旋律与切片。
  function tone(shape,n,at,length,level,pan=0,fx=0,slide=0){
    const s=c.createOscillator(),a=c.createGain(),lr=c.createStereoPanner();
    const low=shape===sub,pad=shape===reed;
    s.setPeriodicWave(shape);s.frequency.setValueAtTime(hz(n),at);
    if(low)s.frequency.setValueAtTime(hz(n)*1.48,at);
    if(low)s.frequency.exponentialRampToValueAtTime(hz(n),at+.036);
    if(slide){
      s.frequency.setValueAtTime(hz(n),at+length*.54);
      s.frequency.exponentialRampToValueAtTime(hz(n+slide),at+length*.92);
    }
    a.gain.setValueAtTime(0,at);
    a.gain.linearRampToValueAtTime(level,at+(pad?.052:low?.008:.003));
    if(low||pad)a.gain.linearRampToValueAtTime(level*(low?.66:.8),at+length*.78);
    else a.gain.exponentialRampToValueAtTime(level*.22,at+length*.53);
    a.gain.exponentialRampToValueAtTime(.00008,at+length);
    lr.pan.value=pan;s.connect(a).connect(lr).connect(bus);
    if(fx)lr.connect(space);
    if(fx===2)lr.connect(delay);
    s.start(at);s.stop(at+length+.003);
  }
  // 一条带滑音的 303 式锯齿，包络重音打开共振峰；双锯齿低音只在反句出现。
  const curve=Float32Array.from({length:1025},(_,i)=>Math.tanh(2.8*(i/512-1)));
  function bass(n,at,steps,accent=false,slide=0,reese=false){
    const length=steps*songTick,filter=c.createBiquadFilter(),a=c.createGain();
    filter.type='lowpass';filter.Q.value=reese?1.6:accent?13:9;
    const bright=accent?2390:890;
    filter.frequency.setValueAtTime(reese?170:bright,at);
    if(reese)filter.frequency.exponentialRampToValueAtTime(accent?1240:520,at+length*.52);
    filter.frequency.exponentialRampToValueAtTime(reese?160:124,at+length*.96);
    for(const detune of reese?[-21,21]:[0]){
      const s=c.createOscillator();s.type='sawtooth';s.detune.value=detune;
      s.frequency.setValueAtTime(hz(n),at);
      if(slide){
        s.frequency.setValueAtTime(hz(n),at+length*.42);
        s.frequency.exponentialRampToValueAtTime(hz(n+slide),at+length*.84);
      }
      s.connect(filter);s.start(at);s.stop(at+length+.005);
    }
    const drive=c.createWaveShaper();drive.curve=curve;
    const peak=reese?(accent?.152:.116):accent?.124:.085;
    a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(peak,at+.005);
    a.gain.linearRampToValueAtTime(peak*.69,at+length*.81);
    a.gain.linearRampToValueAtTime(0,at+length);
    filter.connect(drive).connect(a).connect(bus);
  }
  // 载波略微滑入，调制深度随音头退去，尾音留下微弱的振动。
  function lead(n,at,length,level,side){
    const s=c.createOscillator(),mod=c.createOscillator(),index=c.createGain();
    const a=c.createGain(),lr=c.createStereoPanner(),f=hz(n);
    s.type='triangle';s.frequency.setValueAtTime(f*.976,at);
    s.frequency.exponentialRampToValueAtTime(f,at+.028);
    mod.frequency.value=f*2.006;
    index.gain.setValueAtTime(f*1.78,at);
    index.gain.exponentialRampToValueAtTime(f*.19,at+.146);
    mod.connect(index).connect(s.frequency);
    a.gain.setValueAtTime(0,at);a.gain.linearRampToValueAtTime(level,at+.005);
    a.gain.exponentialRampToValueAtTime(level*.44,at+length*.65);
    a.gain.exponentialRampToValueAtTime(.0001,at+length);
    lr.pan.value=side;s.connect(a).connect(lr).connect(bus);lr.connect(space);lr.connect(delay);
    mod.start(at);s.start(at);mod.stop(at+length);s.stop(at+length);
  }
  function glitch(at,count,base,level){
    for(let j=0;j<count;j++){
      const t=at+j*songTick*.5;
      hit(chip,t,level*(1-.6*j/count),base*(j%3===1?.71:1),j%2?.62:-.62);
      if(!(j%2))hit(snare,t,level*.56,1.7+j*.09);
    }
  }
  // D 小调的八小节循环。第一次留下呼叫的空隙，第二次把相同音程移到高音区。
  const roots=[26,26,34,36,26,29,31,33];
  const chords=[
    [53,57,64],[53,60,64],[50,53,57],[52,55,62],
    [53,57,64],[53,57,60],[53,58,62],[52,55,61]
  ];
  // 格、音高、门长。D–A–E 的后半句下降，尾音在下一句换色。
  const hook=[
    [[0,62,3],[3,69,2],[6,76,5],[13,72,2]],
    [[2,69,3],[8,65,2],[11,64,5]],
    [[0,62,4],[7,69,1],[9,72,3],[14,69,2]],
    [[3,67,3],[6,64,2],[11,62,4]],
    [[0,74,2],[3,69,3],[6,76,5],[13,77,2]],
    [[2,76,2],[5,72,3],[11,69,4]],
    [[0,67,3],[3,74,3],[8,70,2],[13,69,2]],
    [[2,64,3],[6,61,3],[11,57,3]]
  ];
  // 底鼓留给低频后半拍的反推。四种低音句依次回答同一条鼓线。
  const lines=[
    [[0,0,5],[7,12,2],[10,0,5,12]],
    [[0,0,3],[3,12,2],[6,0,4],[13,7,3,-7]],
    [[0,0,7],[9,7,2],[11,0,5]],
    [[0,0,3],[6,0,3],[10,12,4,-12]]
  ];
  function beat(step,at,section,take=0,roll=Infinity){
    const bar=Math.floor(step/16)%16,b=bar%8,k=step%16;
    const intro=section==='sky',end=section==='out',run=section==='run',drop=section==='drop';
    const peak=drop,thin=intro&&bar<4||end&&bar>=4||run&&take%2===1&&bar<2;
    const breakBar=run&&(bar===7||bar===12||bar===13||bar===14);
    const root=roots[b],late=take%2,turn=b%4===3,cut=turn&&k>=14;
    // 底噪会随段落开合，换段前留一格全休止。
    if(k===0)air(at,16*songTick,thin?.075:.058);
    if(roll<=16){
      const u=1-roll/16;
      if(roll===16){air(at,14.9*songTick,.39,true);hit(kick,at,.54);tone(sub,26,at,.78,.29)}
      if(roll===1)return;
      if(roll<=8||k%2===0)hit(snare,at,.093+.235*u,.73+u*.74);
      if(roll<=4)hit(snare,at+songTick/2,.156,1.2+u*.44);
      if(roll===4)glitch(at,5,1.32,.123);
      return;
    }
    if((peak&&b===0||intro&&bar===4||run&&bar===0)&&k===0)air(at,.72,.31);
    if(k===12&&turn&&!end)air(at,4*songTick,.14,true);
    if(cut){
      if(k===14&&!thin)glitch(at,b===7?3:4,late?.62:.91,.18);
      return;
    }
    if(thin){
      if(k===0&&(!end||bar===4))hit(kick,at,.36);
      if(k===8&&bar%2===1&&!end)hit(rim,at,.19,.78,.28);
      if(k===14&&intro&&bar===2)glitch(at,3,.84,.13);
    }else{
      const half=run&&bar<4&&!late||intro||end||breakBar;
      // 先给半拍感，再把军鼓移到第二、四拍，底鼓保持切分。
      const kickHit=k===0||k===10&&b!==1||b%4===1&&k===7||peak&&k===6&&b%2===0;
      if(kickHit)hit(kick,at,k===0?.64:k===10?.56:.46);
      if(half?k===8:k===4||k===12){
        hit(snare,at,peak?.57:.5);hit(clap,at+.009,.136,1.08,.14);
        hit(rim,at,.128,.78,-.16);
      }
      if(!half&&(k===7||k===15&&b%2||k===2&&b===5))hit(snare,at+.008,.085,k===7?1.21:.86,-.29);
      if(!(k%2))hit(k%8===2&&!half?open:hat,at,k%4===2?.111:.049,k%4?.94:1.1,k%4?-.19:.22);
      if(!half&&[3,9,13].includes(k))hit(hat,at+.007,k===3?.053:.035,1.36,.32);
      if(peak){
        if(k===3||k===11)hit(snare,at+.009,.098,1.49,-.27);
        if(k===6||k===14)hit(open,at,.091,.72,.36);
        if(k===14&&b%2===0)glitch(at,3,1.47,.107);
        if(k===8&&b===3)glitch(at,5,.69,.175);
      }
    }
    if(k===0&&!peak){
      const gate=thin||breakBar?1.59:run&&bar>=8?.42:1.17;
      for(const [j,n] of chords[b].entries()){
        tone(reed,n-.053,at+j*.012,gate,thin?.036:.024,-.65,1);
        tone(reed,n+.053,at+j*.012,gate,thin?.036:.024,.65,1);
      }
    }
    if(thin){
      if(k===0&&(!end||bar<7))tone(sub,root,at,1.12,.216);
    }else{
      const line=lines[(b+(late?2:0))%4];
      for(const [slot,n,len,slide=0] of line)if(slot===k){
        const note=root+n;
        tone(sub,note,at+.012,len*songTick,.33,0,0,slide);
        if(peak&&k!==7||run&&bar>=4&&!breakBar&&b%2===0&&k===0)
          bass(note+12,at+.024,len-.28,peak&&k===0,peak?slide:0,true);
      }
      // 酸性回句只在低音留空时出现，第二轮开头留两小节回落。
      if((peak||run&&bar>=4&&!breakBar)&&b%2===1){
        if(k===3||k===9&&b%4===1)bass(root+12,at,2.4,k===9,k===9?7:0);
        if(k===6||k===13&&peak)bass(root+24,at,1.3,false,k===6?-5:0);
      }
    }
    if(end&&bar>=6&&k>6)return;
    for(const [slot,n,len] of hook[b]){
      if(k!==slot)continue;
      const pitch=peak&&n<69||late&&b<4&&slot<4?n+12:n;
      const amp=thin?.103:peak?.124:.093;
      lead(pitch,at,len*songTick+.092,amp,b%2?.18:-.19);
      if(len>=4||peak||breakBar)tone(glass,pitch+(peak?-12.08:.08),at+.009,len*songTick+.16,peak?.097:.058,b%2?-.42:.43,1);
      if((peak||late)&&slot===6&&b%2===0){
        for(let j=1;j<=2;j++)tone(glass,n-12,at+songTick*j,.076,.069/j,j===1?.58:-.58);
      }
    }
  }
  function answer(name,at,n){
    const power=name==='item'||name==='boost';
    tone(key,n,at,power?.47:.32,power?.146:.123,.23,2);
    tone(pure,n+12,at,.131,.047,-.25,1);
    if(name==='load'||power)hit(rim,at,.126,1.27);
    if(power)glitch(at+songTick,2,1.44,.076);
    if(name==='boost')bass(38,at,3.8,true,12);
  }
  function cue(name,now,position,n=74,target){
    if(name==='miss'){tone(sub,38,now,.42,.22,0,0,-12);return 0}
    if(name==='flap'){
      const beat=Math.round(position/4)*4;
      const tight=Math.abs(position-beat)<=.63;
      hit(hat,now,tight?.065:.039,.63);
      if(tight){
        const at=now+Math.max(0,beat-position)*songTick;
        hit(rim,at,.11,.83);
        tone(key,beat%8?57:50,at,.21,.124,-.14);
      }
      return 0;
    }
    const next=Math.ceil(position-.10);
    const tick=target!==undefined&&target>=position-.12?target:next;
    const wait=Math.max(0,(tick-position)*songTick);
    const at=now+wait;
    if(name==='link'||name==='perfect'){
      if(name==='perfect')hit(open,at,.104,.93);
    }else if(name==='shield'){
      hit(snare,at,.29,1.1);glitch(at+songTick,3,.76,.11);
    }else{
      answer(name,at,n);
    }
    return wait;
  }
  return {beat,cue,answer,cut,master};
}

// 独立播放的 60 小节和游戏用同一份谱。两轮主段各有 16 小节铺陈和 6 小节冲刺。
function recordStep(score,i,at){
  i%=60*16;
  const bar=Math.floor(i/16);
  if(bar<8||bar>=52){
    score.beat(bar<8?i:i-52*16,at,bar<8?'sky':'out');
    return;
  }
  const take=bar>=30?1:0;
  const step=(i-128)%352;
  if(step>=256){score.beat(step-256,at,'drop',take);return}
  score.beat(step,at,'run',take,256-step);
  const row=step>>6,k=step%64,part=relayChart[row];
  for(const [index,[slot,n]] of part.stars.entries()){
    if(k===slot)score.answer(index===2&&row<2?'item':'star',at,n);
  }
  if(part.item&&k===part.item[0])score.answer(row===2?'boost':'load',at,part.item[1]);
}


const soundtrack=(()=>{
  let context,score,timer,sleep,origin=0,step=0,paused=false,clock=null;
  let dropStep=Infinity,base=0,take=0;
  function schedule(){
    const now=context.currentTime;
    // 后台或主线程卡顿时跳过已经错过的拍，不把它们挤在同一帧重放。
    step=Math.max(step,Math.ceil((now-origin-.016)/songTick));
    while(origin+step*songTick<now+.13){
      const at=Math.max(now,origin+step*songTick);
      if(!clock)recordStep(score,step,at);
      else if(step<dropStep)score.beat(step-base,at,'run',take,dropStep-step);
      else if(step<dropStep+dropSteps)score.beat(step-dropStep,at,'drop',take);
      else score.beat(step-dropStep-dropSteps,at,'run',take+1);
      step++;
    }
  }
  function seek(seconds){
    score.cut();
    origin=context.currentTime-seconds;
    step=Math.ceil(seconds/songTick);
  }
  function sync(){
    if(!context)return;
    const quiet=video.muted||document.hidden||paused||!video.paused;
    clearTimeout(sleep);clearInterval(timer);
    score.master.gain.setTargetAtTime(quiet?0:.82,context.currentTime,quiet?.012:.05);
    if(quiet){
      sleep=setTimeout(()=>context.suspend(),85);
    }else{
      if(clock)seek(clock());
      context.resume();schedule();timer=setInterval(schedule,32);
    }
  }
  function start(){
    if(video.muted)return;
    volume.setAttribute('aria-pressed','true');
    if(!window.AudioContext)return;
    if(!context){
      context=new AudioContext();score=createScore(context);origin=context.currentTime+.035;
    }
    sync();
  }
  volume.addEventListener('click',()=>{
    video.muted=volume.getAttribute('aria-pressed')==='true';
    save('muted',video.muted);
    if(video.muted){volume.setAttribute('aria-pressed','false');sync()}
    else start();
  });
  video.addEventListener('play',sync);
  video.addEventListener('pause',sync);
  document.addEventListener('visibilitychange',sync);
  return {
    start,
    position(){
      if(!context||video.muted||context.state!=='running')return null;
      return context.currentTime-origin;
    },
    fly(gameClock){
      if(!gameClock&&!clock)return;
      clock=gameClock;paused=false;dropStep=Infinity;base=take=0;
      if(!clock&&score)seek(0);
      sync();
    },
    drop(time){
      if(Number.isFinite(dropStep)){base=dropStep+dropSteps;take++}
      // 留出至少一小节滚奏和调度提前量，落在下一个完整的第一拍。
      dropStep=Math.ceil((time/songTick+18)/16)*16;
      return dropStep*songTick;
    },
    pause(on){paused=on;sync()},
    cue(name,n,target){
      if(!score||paused||video.muted)return 0;
      const now=context.currentTime,position=(now-origin)/songTick;
      if(position>=dropStep-16&&position<dropStep+dropSteps)return 0;
      return score.cue(name,now,position,n,target);
    }
  };
})();
