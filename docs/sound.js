// 《月下接力》· 90 BPM / 4/4 拍。飞行时钟每格是一个三十二分音符。
const songTick=1/12,homeTick=60/72/4,runSteps=16*32,dropSteps=16*32,roundSteps=runSteps+dropSteps+8*32,dropSeconds=dropSteps*songTick;

// 主旋律按十六分音符书写。每个音写入起点、音高、长度，标记同时指定道具与星星的位置。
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
// DROP 每四小节一句。先给出动机，移高回答，半速留白，最后从 C 落回 Dm。
const call=[[0,74,2.48],[3,69,1.42],[5,72,1.35],[7,74,3.58],[12,69,2.88]];
const reply=[[0,65,2.42],[3,69,1.46],[5,72,3],[9,69,1.48],[11,74,4.05]];
const refrain=[
  call,reply,
  [[0,70,2.55],[3,67,1.48],[5,69,1.5],[7,70,3.65],[12,74,2.9]],
  [[0,72,4.5],[6,67,1.5],[8,64,2.55],[11,67,1.5],[13,69,1.75]],
  call,
  [[0,65,2.42],[3,69,1.5],[5,72,2.7],[9,74,1.45],[11,77,4.14]],
  [[0,76,2.48],[3,72,1.46],[5,69,1.6],[7,72,3.6],[12,69,2.8]],
  [[0,67,2.6],[3,64,1.5],[5,69,5.9]],
  [[0,70,6.5],[8,74,6.35]],
  [[0,76,4.7],[6,74,1.45],[8,72,5.65]],
  [[0,69,2.88],[4,72,2.75],[8,74,5.5]],
  [[0,72,2.3],[3,69,2.1],[6,67,1.48],[8,69,3.6]],
  call,reply,
  [[0,76,2.42],[3,74,1.46],[5,72,1.45],[7,67,2.55],[10,69,1.45],[12,72,3.2]],
  [[0,74,4.6],[6,69,1.49],[8,72,1.95],[11,74,10.3]]
];
const harmony=[0,1,2,4, 0,1,5,3, 1,4,0,3, 0,1,4,0];
const dropKicks=refrain.map((_,i)=>{
  if(i===8)return [0];
  if(i===9||i===10)return [0,8];
  if(i===11)return [0,4,8];
  return i%4===3?[0,5,8]:[0,5,8,13];
});
const landing=[
  [[5,69,3.8],[10,65,2.7],[13,69,2.1]],
  [[0,65,3.2],[5,69,2],[8,72,4],[13,69,2.3]],
  [[0,67,3.4],[5,70,2.2],[10,69,3.9]],
  [[1,64,3.2],[7,67,2],[10,69,4.8]]
];
const ending=[opening[0],[[0,65,3.5],[5,62,6.4]],[[0,67,2.2],[3,69,1.6],[5,72,5]],[[0,74,9]]];

// 前奏与尾声的拾取点只引用旋律的落点，两个小节经过一座塔。
function quietRow(a,b,slots){
  return {quiet:true,stars:slots.map(k=>[2*k,(k<16?a:b).find(note=>note[0]===k%16)[1]])};
}
const quietChart=[
  quietRow(landing[0],landing[1],[5,13,21,29]),
  quietRow(landing[2],landing[3],[5,10,17,26]),
  quietRow(ending[0],ending[1],[5,12,21]),
  quietRow(ending[2],ending[3],[5,16]),
  quietRow(opening[0],opening[1],[5,16,21]),
  quietRow(opening[2],opening[3],[5,13,21]),
  quietRow(opening[0],opening[1],[5,12,21,28]),
  quietRow(opening[2],opening[3],[5,13,21,29])
];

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
  function cut(fade){
    for(const v of [bus,send])v.gain.setTargetAtTime(0,c.currentTime,fade);
    bus=gain(mix);send=gain(room);
  }
  function play(buf,at,amp,pitch=1){
    const s=c.createBufferSource();
    s.buffer=buf;s.playbackRate.value=pitch;s.connect(gain(bus,amp));s.start(at);
  }
  // 一枚圆底鼓，一次短促的拍击和一把闭镲。短底鼓先落，低音随后接过尾音。
  const kick=sample(.21,t=>{
    const phi=tau*(55*t+1.83*(1-Math.exp(-61*t))+.37*(1-Math.exp(-410*t)));
    const click=Math.sin(tau*(1320*t+2.2*(1-Math.exp(-690*t))))*Math.exp(-480*t);
    return .92*Math.tanh(1.25*Math.sin(phi))*Math.exp(-t*(14+47*t))+.28*click;
  });
  let low=0;
  const high=()=>{const r=rand();low+=.54*(r-low);return r-low};
  const snap=sample(.13,t=>{
    const body=Math.sin(tau*(316*t+.41*(1-Math.exp(-142*t))))*Math.exp(-t*62);
    return .39*body+.21*Math.sin(tau*1240*t)*Math.exp(-t*104)+.58*high()*Math.exp(-t*48);
  });
  const hat=sample(.099,t=>high()*Math.exp(-56*t));
  const rim=sample(.07,t=>(Math.sin(tau*786*t)+.42*Math.sin(tau*1850*t)+.86*high())*Math.exp(-88*t));
  const air=sample(1.62,t=>rand()*(1-Math.exp(-22*t)));
  const snare=sample(.24,t=>{
    const shell=Math.sin(tau*(216*t+.66*(1-Math.exp(-131*t))))*Math.exp(-t*37);
    const wash=(.24*rand()+.48*high())*(.61+.48*Math.exp(-t*36-(t%.009)*235));
    return .43*shell+wash*Math.exp(-t*22);
  });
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
  function bass(at,n,d,accent=false,drive=0,drop=false){
    const len=d*unit,amp=gain(bus,0),g=amp.gain;
    const range=(accent?368:192)+drive*(drop?600:370);
    const f=filter(amp,'lowpass',range,1.05+drive*(drop?1.9:1.5));
    f.frequency.exponentialRampToValueAtTime(94+drive*94,at+len*.68);
    g.setValueAtTime(0,at);g.linearRampToValueAtTime((accent?.38:.32)+drive*.038,at+.021);
    g.linearRampToValueAtTime(.25,at+len*.65);g.linearRampToValueAtTime(0,at+len);
    osc(round,n,0,f,at,len);
    if(drop){
      // 与主低音共用包络；只拉开中频的宽度，低频保持居中。
      const body=filter(gain(amp,.66),'bandpass',accent?720:470,1.84);
      body.frequency.exponentialRampToValueAtTime(320,at+len*.84);
      for(const dir of [-1,1])osc(silk,n+12,dir*18,side(body,dir*.69),at,len);
    }
  }
  // 拨音的明亮泛音在音头收掉，只给尾音和冲刺留宽度。
  function note(at,n,d,vel,wide=false){
    const len=d*unit,a=gain(bus,0),g=a.gain,f=hz(n);
    a.connect(send);
    const lp=filter(a,'lowpass',f*(wide?9:10),.84);
    lp.frequency.exponentialRampToValueAtTime(f*(wide?1.7:1.22),at+(wide?.21:.107));
    g.setValueAtTime(0,at);g.linearRampToValueAtTime(vel,at+(wide?.012:.003));
    if(wide){
      g.exponentialRampToValueAtTime(vel*.7,at+len*.31);
      g.exponentialRampToValueAtTime(vel*.51,at+len*.86);
      g.exponentialRampToValueAtTime(.00003,at+len+.17);
      for(const dir of [-1,1]){
        const lead=osc(silk,n,dir*7,side(lp,dir*.62),at,len+.17);
        // 长音开头短滑入，和前半段拨奏的硬起音拉开。
        if(d>=3){
          lead.detune.setValueAtTime(dir*7-122,at);
          lead.detune.linearRampToValueAtTime(dir*7,at+.052);
        }
      }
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
    [36,52,55], // C
    [29,57,60]  // F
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
  // 首页《窗灯》。72 BPM 的十六分格，电钢琴与低音各自留出换气的位置。
  const tine=table(1,.24,.074,.018,.041),felt=table(1,.32,.083);
  const voicings=[
    [38,54,57,61,64],[37,52,57,59,64],[35,50,54,57,61],[33,52,59,61,64],
    [31,50,54,57,59],[30,49,52,57,61],[28,50,55,59,62],[33,49,55,59,62]
  ];
  const windows=[
    [[6,69],[9,71],[12,76]], [[7,73],[10,71]], [[2,69],[7,66],[12,64]], [],
    [[6,66],[9,69],[12,71]], [[5,69],[10,64]], [[3,67],[8,66],[11,62]], [[6,64]]
  ];
  const reprise=[
    [[3,66],[6,69],[11,76]], [[4,73],[7,71],[12,64]], [[2,66],[9,69]], [[6,64],[10,61]],
    [[5,69],[9,71],[12,78]], [[3,76],[7,73],[10,69]], [[6,67],[11,66]], []
  ];
  function piano(at,n,len,level,pan){
    const out=gain(side(bus,pan),0),g=out.gain;
    out.connect(send);
    const f=hz(n),s=osc(tine,n,pan*6,out,at,len);
    // 一点点音高漂移和渐暗的击弦声。
    s.detune.linearRampToValueAtTime(-pan*7-3,at+len);
    const index=gain(s.frequency);
    index.gain.setValueAtTime(f*.47,at);
    index.gain.exponentialRampToValueAtTime(.01,at+.37);
    osc(felt,n+12,4,index,at,.38);
    g.setValueAtTime(0,at);g.linearRampToValueAtTime(level,at+.015);
    g.exponentialRampToValueAtTime(level*.58,at+.16);
    g.exponentialRampToValueAtTime(level*.12,at+len*.78);
    g.exponentialRampToValueAtTime(.00002,at+len);
  }
  const muffled=sample(.22,t=>.74*Math.sin(tau*(61*t+1.08*(1-Math.exp(-63*t))))*Math.exp(-17*t));
  // 一拍内扫过频段，两次断续后锁到 A。窄带只处理信号，不碰背景乐。
  const duration=4*homeTick;
  const burst=sample(duration,t=>{
    const skip=t>=.345&&t<.505;
    const u=skip?(t-.345)%.08:t;
    const gate=skip?Math.min(1,u/.003,(.056-u)/.004):1;
    const edge=Math.min(1,t/.009,(duration-t)/.25);
    const carrier=skip?1320*u+.45*Math.sin(240*u):880*t+.48*Math.sin(32*t);
    return edge**2*Math.max(0,gate)*(rand()+(skip?.35:.15)*Math.sin(tau*carrier));
  });
  let radio;
  function signal(at){
    radio?.gain.setTargetAtTime(0,at,.008);
    radio=gain(bus,.19);
    const band=filter(radio,'bandpass',2570,2.5);
    band.frequency.setValueAtTime(2570,at);
    for(const [t,hz] of [[.07,1510],[.125,1670],[.22,480],[.30,720],[.345,1260],[.505,1260],[.575,830],[.63,880]])
      band.frequency.exponentialRampToValueAtTime(hz,at+t);
    band.Q.setValueAtTime(2.5,at+.49);
    band.Q.linearRampToValueAtTime(9,at+.68);
    const s=c.createBufferSource();
    s.buffer=burst;s.connect(band);s.start(at);
  }
  function home(step,at){
    const bar=(step>>4)%16,k=step%16,i=bar%8;
    const [root,...chord]=voicings[i];
    const off=at+(k%2?.022:0);
    if(k===0||k===10&&(i===1||i===4||i===6)){
      const len=k===0?3.56:1.23;
      chord.forEach((n,j)=>piano(off+.014*j,n,len,k===0?.068:.036,(j-1.5)*.29));
      if(k===0){
        const a=gain(bus,0),g=a.gain;
        g.setValueAtTime(0,at);g.linearRampToValueAtTime(.151,at+.136);
        g.exponentialRampToValueAtTime(.0001,at+3.4);
        osc(felt,root,0,a,at,3.4);
      }
    }
    if(bar>=2&&bar<15&&(!k||k===11&&bar%4===2))play(muffled,off,k?.087:.139);
    for(const [slot,pitch] of (bar<8?windows:reprise)[i]){
      if(slot!==k)continue;
      piano(off,pitch,1.86,.099,.16);
      piano(off+homeTick*3,pitch,1.3,.021,-.58);
    }
  }
  // 最后一声 D 跨过小节线。低音从切分回到长音，军鼓退到半速，再交给拨音。
  function release(bar,k,at,root){
    if(k===0){
      if(bar<3)play(kick,at,[.56,.45,.31][bar]);
      bass(at+.09,root,bar===0?6.8:bar===1?7.5:9.4,false,[.58,.28,.08,0][bar]);
    }
    if(!bar){
      if(k===5||k===8)play(kick,at,.36);
      if(k===9)bass(at,root,4.38,false,.36);
      if(k===2||k===6||k===12)play(snare,at,k===6?.29:.19,.96);
    }else if(bar===1){
      if(k===4||k===12)play(snap,at,k===4?.22:.145,.94);
      if(k===10)bass(at,root,3.72,false,.14);
    }else if(bar===2&&k===8)play(snap,at,.116,.87);
  }
  function chorus(bar,k,root,at){
    const half=bar>=8&&bar<12;
    if(dropKicks[bar].includes(k))play(kick,at,half?.54:k%8===0?.74:.56);
    if(half){
      if(k===0||k===8&&bar!==8&&bar!==11)
        bass(at+.086,root,bar===8?11.6:6.33,true,.41+.11*(bar-8),true);
      if(bar===11){
        if(k===6){breath(at,unit*7.8,true);swell(at,69,unit*7.85)}
        if([6,9,10,11,12,13].includes(k))play(snap,at,.10+k*.017,1.13);
      }else if(k===4&&bar!==8||k===12)play(snare,at,bar===8?.206:.36);
      return;
    }
    if(bar===7&&k>=11||bar===15&&k>=12)return;
    // 主军鼓落在每组的后半，隔小节才用轻拍回应。
    if(k%8===6)play(snare,at,.47);
    else if(k%8===2&&bar%2)play(snap,at,.175);
    if(k===1||k===9)bass(at,root,bar===15&&k===9?6.2:k===9&&bar%2?2.64:3.66,true,k===1?1.25:.84,true);
    if(k===6||k===14)bass(at,root+(k===14&&bar%2===0?12:0),1.63,false,.85,true);
  }
  function beat(step,at,section){
    if(step%2)return;
    const bar=Math.floor(step/32),k=step%32/2;
    const intro=section==='intro',first=section==='first',run=section==='run';
    const drop=section==='drop',fade=section==='fade',out=section==='out';
    const build=run&&bar>=4;
    const chord=drop?harmony[bar]:out?[0,1,4,0][bar]:bar%4;
    const [root,...pair]=palette[chord];
    if(run&&bar===7&&k>=8){
      if(k===8){breath(at,unit*6.14,true);swell(at,69,unit*6.28)}
      if(k===8||k===10||k===11||k===12||k===13)play(snap,at,.159+(k-8)*.029,1.14);
      return;
    }
    const sparse=intro||out||build&&bar===4;
    const open=build&&bar>=6;
    const push=fade?[.65,.35,.13,0][bar]:drop?(bar>=8&&bar<12?.41:1):build?(bar-3)*.21:run?.14:0;
    if(k===0){
      const depth=drop?.062:out?.027-.004*bar:intro?.026+.004*bar:fade?.053-.006*bar:.036;
      bed(at,pair,depth,open&&bar===7?7:drop&&bar===11?12.75:15.45,push);
      if(drop&&(bar===0||bar===12))breath(at,1.23,false);
    }
    if(drop)chorus(bar,k,root,at);
    else if(fade)release(bar,k,at,root);
    else if(sparse){
      if(k===0&&!out){
        if(intro&&bar>=2||build)play(kick,at,.38);
        bass(at+.083,root,build?5:10,false);
      }
      if(intro&&bar===3&&k===8)swell(at,64,1.23);
      if(build&&k===8)swell(at,69,unit*7.7);
    }else{
      const light=first&&bar<2;
      if(open?k%4===0:k===0||k===10&&!light)
        play(kick,at,k===0?.645:.464);
      if(!open&&(k===4||k===12&&!light))play(snap,at,.32);
      // 闭镲只作开场的两小节引子。后半段由军鼓独自把密度推上去。
      if(first&&!light&&k%4===2)play(hat,at,k===6?.123:.085,.87);
      if(open&&k%4===2)play(snap,at,.045+.008*((bar-6)*16+k),1.14);
      if(open){
        if(k%4===1&&bar!==7)bass(at,root,1.75,k===1||k===9,push);
      }else{
        if(k===0)bass(at+.084,root,light?6.3:4.84,build,push);
        if(!light&&k===6)bass(at,root,2.65,false,push);
        if(!light&&k===10)bass(at+.084,root,build?2.71:4.2,false,push);
        if(build&&!light&&k===14)bass(at,root+12,1.42,false,push);
      }
    }
    let line;
    if(run)line=verse[bar];
    else if(drop)line=refrain[bar];
    else if(fade)line=landing[bar];
    else if(out)line=ending[bar];
    else line=opening[bar%4];
    const event=line.find(v=>v[0]===k);
    if(!event)return;
    const [,n,len]=event;
    if(intro&&bar<2&&k>=8||first&&bar<2&&k===3||intro&&bar===3&&k>9)return;
    const level=drop?(bar>=12?.193:bar>=8?.167:.185):out?.194-.018*bar:first?.218:intro?.213:fade?.19:.248;
    const carry=fade&&bar===0;
    note(at,n,len,level*(len<2?.8:1)*(carry?.65:1),drop||carry&&k===5);
  }
  function cue(name,now,position,n,target){
    if(name==='flap'){
      const beat=Math.round(position/4)*4;
      const close=Math.abs(beat-position)<.63;
      play(rim,now+(close?Math.max(0,beat-position)*songTick:0),close?.094:.042,.91);
      return 0;
    }
    // 拾取只强调旋律本身的音头；迟到不补拍，漏接不删音。
    const wait=target==null?0:Math.max(0,(target-position)*songTick);
    if(name==='shield')play(snap,now,.18,.85);
    else if(target!=null&&position<=target+.36)play(rim,now+wait,name==='star'?.06:.106,hz(n)/523);
    return wait;
  }
  return {beat,home,cue,cut,master,signal};
}

// 试听与实际飞行共用整首曲子，起飞从第一拍开始。
function recordStep(score,i,at){
  i%=roundSteps;
  if(i<128)score.beat(i,at,'intro');
  else if(i<256)score.beat(i-128,at,'first');
  else if(i<runSteps)score.beat(i-256,at,'run');
  else if(i<runSteps+dropSteps)score.beat(i-runSteps,at,'drop');
  else if(i<roundSteps-128)score.beat(i-runSteps-dropSteps,at,'fade');
  else score.beat(i-roundSteps+128,at,'out');
}

const soundtrack=(()=>{
  let context,score,timer,sleep,origin=0,step=0,paused=false,clock=null;
  let muted=read('muted')==='true';
  function schedule(){
    const now=context.currentTime,tick=clock?songTick:homeTick;
    // 后台或主线程卡顿时跳过已经错过的拍，不把它们挤在同一帧重放。
    step=Math.max(step,Math.ceil((now-origin-.016)/tick));
    while(origin+step*tick<now+.13){
      const at=Math.max(now,origin+step*tick);
      if(clock)recordStep(score,step,at);
      else score.home(step,at);
      step++;
    }
  }
  function seek(seconds,fade=.024){
    score.cut(fade);
    origin=context.currentTime-seconds;
    step=Math.ceil(seconds/songTick);
  }
  function sync(){
    if(!context)return;
    const quiet=muted||document.hidden||paused;
    clearTimeout(sleep);clearInterval(timer);timer=0;
    score.master.gain.setTargetAtTime(quiet?0:.82,context.currentTime,quiet?.012:.05);
    if(quiet){
      sleep=setTimeout(()=>context.suspend(),85);
    }else{
      if(clock)seek(clock());
      context.resume();schedule();timer=setInterval(schedule,32);
    }
  }
  function start(){
    if(muted||!window.AudioContext)return;
    volume.setAttribute('aria-pressed','true');
    if(timer&&context.state==='running')return;
    if(!context){
      context=new AudioContext();score=createScore(context);origin=context.currentTime+.035;
    }
    sync();
  }
  volume.addEventListener('click',()=>{
    muted=volume.getAttribute('aria-pressed')==='true';
    save('muted',muted);
    if(muted){volume.setAttribute('aria-pressed','false');sync()}
    else start();
  });
  document.addEventListener('visibilitychange',sync);
  return {
    start,
    signal(){
      start();
      if(score&&!muted&&!document.hidden)score.signal(context.currentTime);
    },
    position(){
      if(!context||muted||context.state!=='running')return null;
      return context.currentTime-origin;
    },
    fly(gameClock){
      if(!gameClock&&!clock)return;
      clock=gameClock;paused=false;
      if(!clock&&score)seek(0,.21);
      sync();
    },
    pause(on){paused=on;sync()},
    cue(name,n,target){
      if(!score||paused||muted)return 0;
      const now=context.currentTime,position=(now-origin)/songTick;
      const tick=position%roundSteps;
      if(tick>=runSteps-16&&tick<runSteps+dropSteps)return 0;
      if(name==='flap'&&tick<.25)return 0;
      return score.cue(name,now,position,n,target);
    }
  };
})();
