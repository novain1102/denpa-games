// 《月下接力》· 90 BPM / 4/4 拍。飞行时钟每格是一个三十二分音符。
const songTick=1/12,dropSteps=96,dropSeconds=dropSteps*songTick;

// 主旋律按十六分音符书写。每个音写入起点、音高、长度，带标记的音由玩家演奏。
const verse=[
  [[0,69,2.4],[3,72,1.3],[5,74,3.4,'star'],[9,69,3.6,'magnet'],[15,65,2.4,'star']],
  [[2,62,3.1],[6,65,2.2],[9,69,2.4,'star'],[12,65,3]],
  [[0,67,2.2],[3,69,2.6,'star'],[7,70,2.5,'shield'],[10,74,2],[13,69,3,'star']],
  [[1,72,2.1],[4,69,2.4],[7,67,2.1,'star'],[10,64,4.5]],
  [[0,69,2.4],[3,72,1.3],[5,74,4.8,'star'],[11,69,3.3,'star'],[15,65,2.7]],
  [[3,62,2,'star'],[6,65,2],[9,69,1.5],[11,72,3.6,'boost']],
  [[0,70,2.1],[3,69,1.3],[5,67,3,'star'],[9,62,2.8],[13,65,2.3,'star']],
  [[0,64,2],[3,67,1.3],[5,69,3,'star']]
];
const relayChart=Array.from({length:4},()=>({stars:[]}));
verse.forEach((bar,i)=>{
  const row=relayChart[i>>1];
  for(const [slot,n,,role] of bar){
    const tick=(i%2)*32+slot*2;
    if(role==='star')row.stars.push([tick,n]);
    else if(role)row.item=[tick,n,role];
  }
});
const opening=[
  [[0,69,2.7],[3,72,1.4],[5,74,5.3],[12,69,3.6]],
  [[0,65,2.7],[3,69,1.4],[5,72,4.3],[12,65,3]],
  [[0,67,2.5],[3,69,1.5],[5,70,4],[10,74,2.8],[13,69,2.8]],
  [[1,72,2.6],[5,69,3.8],[10,67,2.3],[13,64,2.4]]
];
const refrain=[
  [[0,74,5],[6,72,1.6],[8,69,3],[12,65,3.7]],
  [[0,67,2.1],[3,69,1.3],[5,72,3.8],[9,67,2.5],[12,64,3.5]],
  [[0,69,2.3],[3,72,1.4],[5,74,7.8]]
];
const ending=[opening[0],[[0,65,3.5],[5,62,6.4]],[[0,67,2.2],[3,69,1.6],[5,72,5]],[[0,74,9]]];

function createScore(c){
  const rate=c.sampleRate,tau=2*Math.PI,hz=n=>440*2**((n-69)/12);
  const unit=songTick*2;
  let seed=7583;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  function sample(seconds,fn,channels=1){
    const buffer=c.createBuffer(channels,Math.ceil(seconds*rate),rate);
    for(let i=0;i<channels;i++){
      const data=buffer.getChannelData(i);
      for(let j=0;j<data.length;j++)data[j]=fn(j/rate,j)*Math.min(1,(data.length-j)*240/rate);
    }
    return buffer;
  }
  function gain(to,level=1){
    const a=c.createGain();a.gain.value=level;a.connect(to);return a;
  }
  function filter(to,type,freq,q=.64){
    const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;f.connect(to);return f;
  }
  const master=gain(c.destination,.82),mix=c.createWaveShaper();
  mix.curve=Float32Array.from({length:4097},(_,i)=>Math.tanh((i/2048-1)*1.58));
  mix.connect(master);
  // 所有乐音共用一片短的立体声尾响。鼓和低音不进混响。
  const room=c.createConvolver();
  room.buffer=sample(2.78,t=>t<.032?0:rand()*Math.min(1,(t-.032)*33)*Math.exp(-2.62*(t-.032)),2);
  room.connect(filter(filter(gain(mix,.465),'lowpass',4500),'highpass',320));
  let bus=gain(mix),send=gain(room);
  function cut(){
    for(const v of [bus,send])v.gain.setTargetAtTime(0,c.currentTime,.012);
    bus=gain(mix);send=gain(room);
  }
  function play(buf,at,amp,pitch=1){
    const s=c.createBufferSource();
    s.buffer=buf;s.playbackRate.value=pitch;s.connect(gain(bus,amp));s.start(at);
  }
  // 一枚圆底鼓，一次短促的拍击和一把闭镲。短底鼓先落，低音随后接过尾音。
  const kick=sample(.31,t=>{
    const phi=tau*(50*t+2.12*(1-Math.exp(-51*t))+.29*(1-Math.exp(-315*t)));
    return Math.tanh(1.54*Math.sin(phi))*Math.exp(-t*(10+22*t))+.15*rand()*Math.exp(-530*t);
  });
  let low=0;
  const high=()=>{const r=rand();low+=.54*(r-low);return r-low};
  const snap=sample(.21,t=>{
    const body=Math.sin(tau*(198*t+.45*(1-Math.exp(-119*t))))*Math.exp(-t*42);
    const air=.25*rand()+.385*high();
    return .54*body+.145*Math.sin(tau*341*t)*Math.exp(-t*53)+air*(Math.exp(-t*32)*.71+Math.exp(-t*56-(t%.010)*178)*.58);
  });
  const hat=sample(.099,t=>high()*Math.exp(-56*t));
  const rim=sample(.07,t=>(Math.sin(tau*786*t)+.42*Math.sin(tau*1850*t)+.86*high())*Math.exp(-88*t));
  const air=sample(1.62,t=>rand()*(1-Math.exp(-22*t)));
  function table(...levels){
    return c.createPeriodicWave(new Float32Array(levels.length+1),new Float32Array([0,...levels]));
  }
  const round=table(1,.73,.48,.29,.22,.17,.14,.12,.1,.07,.05,.04,.03,.02);
  const silk=table(1,.49,.34,.24,.18,.135,.12,.11,.08,.074,.064,.048,.04,.029,.02,.013);
  const wire=table(1,.31,.17,.047,.15,.091,.05,.018,.04);
  function osc(shape,n,cents,node,at,len){
    const s=c.createOscillator();
    s.setPeriodicWave(shape);s.frequency.value=hz(n);s.detune.value=cents;
    s.connect(node);s.start(at);s.stop(at+len+.008);
    return s;
  }
  function side(to,p){
    const lr=c.createStereoPanner();lr.pan.value=p;lr.connect(to);return lr;
  }
  // 低音起音让开底鼓。冲刺时打开同一音色的滤波器，保留单一的低频线。
  function bass(at,n,d,accent=false,drive=0){
    const len=d*unit,amp=gain(bus,0),g=amp.gain;
    const range=(accent?368:192)+drive*370;
    const f=filter(amp,'lowpass',range,1.05+drive*1.5);
    f.frequency.exponentialRampToValueAtTime(94+drive*94,at+len*.68);
    g.setValueAtTime(0,at);g.linearRampToValueAtTime((accent?.38:.32)+drive*.038,at+.021);
    g.linearRampToValueAtTime(.25,at+len*.65);g.linearRampToValueAtTime(0,at+len);
    osc(round,n,0,f,at,len);
  }
  // 拨音的明亮泛音在音头收掉，只给尾音和冲刺留宽度。
  function note(at,n,d,vel,wide=false){
    const len=d*unit,a=gain(bus,0),g=a.gain,f=hz(n);
    a.connect(send);
    const lp=filter(a,'lowpass',f*(wide?5.45:10),.84);
    lp.frequency.exponentialRampToValueAtTime(f*(wide?2.38:1.22),at+(wide?.29:.107));
    g.setValueAtTime(0,at);g.linearRampToValueAtTime(vel,at+(wide?.012:.003));
    if(wide){
      g.exponentialRampToValueAtTime(vel*.7,at+len*.31);
      g.exponentialRampToValueAtTime(vel*.41,at+len*.86);
      g.exponentialRampToValueAtTime(.00003,at+len+.17);
      for(const dir of [-1,1])osc(silk,n,dir*5,side(lp,dir*.45),at,len+.17);
    }else{
      g.exponentialRampToValueAtTime(vel*.424,at+.13);
      g.exponentialRampToValueAtTime(.00003,at+len+.26);
      const s=osc(wire,n,0,lp,at,len+.26);
      const mod=c.createOscillator(),index=gain(s.frequency);
      mod.frequency.value=f*3.004;
      index.gain.setValueAtTime(f*2.96,at);
      index.gain.exponentialRampToValueAtTime(.001,at+.096);
      mod.connect(index);mod.start(at);mod.stop(at+.11);
    }
  }
  function bed(at,pair,amount,beats,pump=0){
    const duration=beats*unit;
    const a=gain(bus,0),g=a.gain;
    a.connect(send);
    g.setValueAtTime(0,at);g.linearRampToValueAtTime(amount,at+.26);
    for(let k=4;k<beats-2;k+=4){
      const t=at+k*unit;
      g.linearRampToValueAtTime(amount*.9,t-.046);
      g.linearRampToValueAtTime(amount*(.9-pump*.8),t);
      g.linearRampToValueAtTime(amount,t+.24);
    }
    g.linearRampToValueAtTime(amount*.8,at+duration-.09);
    g.linearRampToValueAtTime(0,at+duration+.12);
    const lp=filter(a,'lowpass',820);
    lp.frequency.exponentialRampToValueAtTime(960+1300*pump,at+duration*.78);
    for(const dir of [-1,1]){
      const lr=side(lp,dir*.85);
      for(const n of pair)osc(silk,n,dir*6,lr,at,duration+.12);
    }
  }
  const palette=[
    [26,53,57], // Dm
    [34,53,62], // Bb
    [31,58,62], // Gm
    [33,55,60], // Am
    [36,52,55]  // C
  ];
  function breath(at,length,up){
    const src=c.createBufferSource(),a=gain(bus,0),g=a.gain;
    src.buffer=air;
    const f=filter(a,'bandpass',up?540:6500,1.1);
    f.frequency.exponentialRampToValueAtTime(up?4800:1250,at+length);
    g.setValueAtTime(up?0:.042,at);
    g.linearRampToValueAtTime(up?.025:0,at+length-.093);
    g.linearRampToValueAtTime(0,at+length);
    src.connect(f);src.start(at);src.stop(at+length);
  }
  function swell(at,n,length){
    // 反向淡入的和声延续前一个长音，在落点前收干净。
    const a=gain(bus,0),f=filter(a,'lowpass',320);
    a.connect(send);
    a.gain.setValueAtTime(.0012,at);
    a.gain.exponentialRampToValueAtTime(.036,at+length-.24);
    a.gain.linearRampToValueAtTime(0,at+length);
    f.frequency.exponentialRampToValueAtTime(1170,at+length-.15);
    osc(silk,n,-4,side(f,-.74),at,length);
    osc(silk,n,4,side(f,.74),at,length);
  }
  const dropBars=[1,4,0,0,1,4,0,0];
  const pickup=(step)=>verse[Math.floor(step/32)%8].find(v=>v[3]&&v[0]*2===step%32);
  // 同一个节拍贯穿全曲。先有低频脉搏，再出现反拍，最后把长音打开。
  function beat(step,at,section,take=0,roll=Infinity,full=false){
    if(step%2)return;
    const bar=Math.floor(step/32)%8,k=step%32/2;
    const intro=section==='intro',first=section==='first',run=section==='run';
    const drop=section==='drop',fade=section==='fade',out=section==='out';
    const build=run&&bar>=4;
    const release=run&&take>0&&bar===0;
    const chord=drop?dropBars[bar]:out?[0,1,4,0][bar]:bar%4;
    const [root,...pair]=palette[chord];
    const lift=roll<=16;
    if(lift){
      if(k===8){breath(at,unit*6.14,true);swell(at,69,unit*6.28)}
      if(k===8||k===10||k===11||k===12||k===13)play(snap,at,.159+(k-8)*.029,1.14);
      return;
    }
    const peak=drop&&bar!==7;
    const sparse=intro||out||release||fade&&bar>=2||build&&bar===4;
    const open=build&&bar>=6;
    const push=peak?1:build?(bar-3)*.21:run?.14:0;
    if(k===0){
      const depth=peak?.067:out?.027-.004*bar:intro?.026+.004*bar:fade?.035-.002*bar:.036;
      bed(at,pair,depth,open&&bar===7?7:15.45,push);
      if(drop&&bar%4===0)breath(at,1.23,false);
    }
    if(sparse){
      if(k===0&&!out){
        if(intro&&bar>=2||fade||release||build)play(kick,at,.38);
        bass(at+.083,root,fade?7:build?5:10,false);
      }
      if(intro&&bar===3&&k===8)swell(at,64,1.23);
      if(build&&k===8)swell(at,69,unit*7.7);
    }else{
      const light=first&&bar<2||fade||drop&&!peak;
      const rest=drop&&!peak&&k>=8||fade&&bar===1&&k>=12;
      if(!rest){
        if((peak||open)?k%4===0:k===0||k===10&&!light)
          play(kick,at,fade?.46:k===0||peak?.645:.464);
        if(k===4||k===12&&!light)play(snap,at,peak?.392:fade?.21:.32);
        if(k%4===2&&!light)play(hat,at,peak?.174:k===6?.123:.085,peak?.63:.87);
        if(peak&&k%4===3)play(hat,at,.053,1.16);
        if(open&&k%4===0)play(hat,at,.073,1.19);
        if(open&&k%4===2)play(snap,at,.045+.008*((bar-6)*16+k),1.14);
        if(peak||open){
          if(k%4===1&&!(open&&bar===7))bass(at,root,open?1.75:2.86,k===1||k===9,push);
        }else{
          if(k===0)bass(at+.084,root,light?6.3:4.84,build,push);
          if(!light&&k===6)bass(at,root,2.65,false,push);
          if(!light&&k===10)bass(at+.084,root,build?2.71:4.2,false,push);
          if(build&&!light&&k===14)bass(at,root+12,1.42,false,push);
        }
      }
    }
    let line;
    if(run)line=verse[bar];
    else if(drop)line=bar===3?[[2,65,2],[6,64,2],[10,62,3]]:bar===7?[]:refrain[bar%4];
    else if(out)line=ending[bar];
    else line=opening[bar%4];
    const event=line.find(v=>v[0]===k);
    if(!event)return;
    const [,pitch,len,role]=event;
    if(run&&role&&!full)return;
    if(intro&&bar<2&&k>=8||first&&bar<2&&k===3||fade&&k>=9||intro&&bar===3&&k>9)return;
    const n=drop&&bar===4&&k===0?77:pitch;
    const level=drop?.186:out?.194-.018*bar:first?.218:intro?.213:fade?.19:.248;
    note(at,n,len,level*(len<2?.8:1),drop);
  }
  function cue(name,now,position,_note,target,base=0){
    if(name==='flap'){
      const beat=Math.round(position/4)*4;
      const close=Math.abs(beat-position)<.63;
      play(hat,now,close?.11:.045,1.14);
      if(close)play(rim,now+Math.max(0,beat-position)*songTick,.09,.96);
      return 0;
    }
    if(name==='miss'){play(kick,now,.26,.72);return 0}
    const tick=target==null||target<position-.15?Math.ceil(position-.10):target;
    const wait=Math.max(0,(tick-position)*songTick),at=now+wait;
    if(name==='shield')play(snap,at,.24,.85);
    else if(name==='perfect')play(hat,at,.09,.77);
    else if(name!=='link'){
      // 错过助推会改变后续拾取时刻。只有谱面空出的音才补旋律，其余用轻敲回应。
      const point=pickup(tick-base);
      if(point)note(at,point[1],point[2],.248);
      else play(rim,at,.095,1.16);
    }
    return wait;
  }
  return {beat,cue,cut,master};
}

// 32 小节，一次起伏。完整演奏版补齐谱面上由玩家触发的旋律音。
function recordStep(score,i,at){
  i%=1024;
  const bar=i>>5;
  if(bar<4)score.beat(i,at,'intro');
  else if(bar<8)score.beat(i-128,at,'first');
  else if(bar<16)score.beat(i-256,at,'run',0,512-i,true);
  else if(bar<24)score.beat(i-512,at,'drop');
  else if(bar<28)score.beat(i-768,at,'fade');
  else score.beat(i-896,at,'out');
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
      // 留足两拍蓄势和调度提前量，在 90 BPM 的小节第一拍落下。
      dropStep=Math.ceil((time/songTick+18)/32)*32;
      return dropStep*songTick;
    },
    pause(on){paused=on;sync()},
    cue(name,n,target){
      if(!score||paused||video.muted)return 0;
      const now=context.currentTime,position=(now-origin)/songTick;
      if(position>=dropStep-16&&position<dropStep+dropSteps)return 0;
      const start=position>=dropStep+dropSteps?dropStep+dropSteps:base;
      return score.cue(name,now,position,n,target,start);
    }
  };
})();
