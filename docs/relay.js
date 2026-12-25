// 飞行坐标以塔距和屏幕高度为单位，每次过塔只保留附近两段航线。
const enterRelay=(()=>{
  const horizon=createHorizon(), bg=scene.getContext('2d');
  const area=$('#relay'), canvas=$('#flight'), ctx=canvas.getContext('2d');
  const pause=$('#pause'), leave=$('#leave'), help=$('#relay-help');
  const meter=$('#charge'),reading=meter.querySelector('span'),rail=meter.querySelector('canvas').getContext('2d');
  let collected,chargeAt,available;
  const t=(cn,en)=>lang==='zh'?cn:en;
  const touch=matchMedia('(pointer: coarse)');
  const mix=(a,b,u)=>a+(b-a)*u;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const circle=Math.PI*2,spacing=.71;
  const items={
    magnet:['磁场','Magnet','吸引附近的星星','Pull stars closer','M5 4V13a7 7 0 0 0 14 0V4M5 8H8M16 8H19'],
    shield:['护盾','Shield','弹开一次乌鸦','Deflect one crow','M12 2L20 5V11Q20 17 12 22Q4 17 4 11V5Z'],
    boost:['助推器','Boost','加速前进，轻点上浮','Speed up, tap to climb','M2 4L10 12L2 20M12 4L20 12L12 20']
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+items[k][4]+'"/></svg>';
  const title=k=>t(items[k][0],items[k][1]);
  const itemShapes=Object.fromEntries(Object.keys(items).map(k=>[k,new Path2D(items[k][4])]));
  let mode='off',paused=false,previousScene,time,last,frameId;
  let distance,best=Number(read('relay-distance'))||0,saved=best,energy,orbit,station,u,y,vy,auto;
  let segments,shield,magnet,until,endedAt,trail,w,h,size,anchor;
  let hitSize,fieldH,fieldY;
  let bird,assistAt,assistY,boost,pace;
  const capacity=3;
  let pending,charges,dropAt,nextDrop,baseStation,endStation,span;
  let speeds,dropRoute;
  const phraseTime=64*songTick;
  const introRows=runSteps/64-relayChart.length;
  const build=()=>charges*capacity+energy;
  let jumpAt,pickAt,liftAt,linkAt,guardAt,beatOffset;
  const padAt=new Array(6);
  function fit(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=w*ratio;canvas.height=h*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    hitSize=clamp(Math.min(w,h)*.092,39,84);
    size=Math.max(hitSize,clamp(Math.min(w,h)*.15,48,64));
    anchor=w<h?.226:.215;
    // 飞行和碰撞仍用同一套坐标。给顶部操作和底部状态留空间，旋转屏幕不改变航线。
    const ceiling=Math.max(h*.155,$('header').offsetHeight+size*.45,w<h?h*.177+w*.056+size*.4:0);
    const floor=Math.min(h*.84,h-parseFloat(getComputedStyle($('#powers')).bottom)-32-size*.41,
      h-parseFloat(getComputedStyle($('#hud')).bottom)-58-size*.41);
    fieldH=(floor-ceiling)/(.84-.155);
    fieldY=ceiling-.155*fieldH;
    const scale=Math.max(1.55,w/900,h/640);
    scene.width=Math.round(w/scale);scene.height=Math.round(h/scale);
    horizon.resize(scene.width,scene.height);
  }
  function guide(a='',b=''){$('#guide strong').textContent=a;$('#guide span').textContent=b}
  function say(s){
    $('#notice').textContent=s;until=time+1.62;
  }
  function meters(n){return String(n).padStart(4,'0')+' m'}
  function odometer(){
    const n=Math.floor((station+u)*100);
    if(n===distance)return;
    distance=n;
    $('#distance').textContent=meters(n);
    if(n>best)best=n;
    $('#best').textContent=t('最远 ','Best ')+meters(best);
  }
  function remember(){if(best>saved){save('relay-distance',best);saved=best}}
  // 底层随乐句前进，拾星推动亮边，最后两拍和滚奏一起收满。
  function drawCharge(){
    const left=nextDrop-time;
    const duration=nextDrop===runSteps*songTick?nextDrop:(roundSteps-dropSteps)*songTick;
    const progress=clamp(1-left/duration,0,1);
    const age=time-chargeAt;
    const pulse=less.matches?0:clamp(1-age/.44,0,1);
    const stored=clamp((collected-pulse**3)/available,0,1);
    const fill=mode==='ready'?0:auto?clamp(1+left/dropSeconds,0,1):
      mix(.6*progress+.4*stored,1,clamp(1-left/(16*songTick),0,1));
    const pct=Math.round(fill*100);
    const label=auto?Math.ceil(dropSeconds+left)+' s':pct+'%';
    if(label!==reading.textContent)reading.textContent=label;
    if(meter.getAttribute('aria-valuenow')!==String(pct))meter.setAttribute('aria-valuenow',pct);
    rail.clearRect(0,0,450,72);
    rail.fillStyle='#202020';rail.fillRect(8,25,434,22);
    rail.strokeStyle='#aaa';rail.lineWidth=2;rail.strokeRect(8,25,434,22);
    if(fill<=0)return;
    const tip=8+434*fill;
    const heat=less.matches?0:auto?Math.exp(-kickAge()*9):pulse;
    const beam=rail.createLinearGradient(8,0,tip,0);
    beam.addColorStop(0,'#9b9b9b');beam.addColorStop(1,'#fff');
    rail.fillStyle=beam;rail.fillRect(8,25,tip-8,22);
    rail.fillStyle='#fff';rail.shadowColor='white';rail.shadowBlur=9+12*heat;
    rail.fillRect(tip-2,20-heat*3,5,32+heat*6);
    rail.shadowBlur=0;
    if(less.matches)return;
    for(let i=0;i<10;i++){
      const phase=(time*(.63+i*.061)+i*.378)%1;
      const f=auto?phase:1-phase;
      const x=tip-f*(29+19*(i%5));
      if(x<8)continue;
      const z=36+(i%2?1:-1)*(12+f*(9+(i%3)*6));
      rail.globalAlpha=(.72+.27*heat)*Math.sin(Math.PI*phase);
      rail.fillRect(x,z,4+(i%3)*2,4);
    }
    rail.globalAlpha=1;
  }
  function hud(){
    odometer();
    meter.classList.toggle('ready',dropAt!==null);
    const region=Math.floor(station/4)%4;
    $('#district').textContent=t(['月下山谷','午夜城区','潮汐海岸','雾中松林'][region],['Moon Valley','Midnight City','Tidal Coast','Pine Mist'][region]);
    $('#route').textContent=t('电塔 ','Tower ')+String(station+1).padStart(3,'0');
    if(mode==='over'){$('#powers').replaceChildren();return}
    let active='';
    if(dropAt!==null){
      const cue=build()===12?t('满能冲刺','Full power'):t('准备冲刺','Get ready');
      $('#powers').innerHTML=auto?'':'<b>'+cue+'</b>';
      return;
    }
    if(pending)active='<b class="loading">'+icon(pending)+'<span>'+title(pending)+'</span><small>'+energy+'/'+capacity+'</small></b>';
    else if(energy===capacity)active='<b>'+t('满能 · 拾取道具','Full · Grab an item')+'</b>';
    for(const [key,n] of [['shield',shield],['boost',boost],['magnet',magnet]]){
      if(n>0){
        const unit=t(' 塔',' left');
        active+='<b aria-label="'+title(key)+' '+n+unit+'">'+icon(key)+'<span>'+title(key)+'</span><small>'+n+
          '<span>'+unit+'</span></small></b>';
      }
    }
    $('#powers').innerHTML=active;
  }

  function top(n){return n===0?.55:.485+.084*Math.sin(n*2.38)+.056*Math.sin(n*.94)}
  // 星路和猫使用同一条速度曲线，每八拍一段，终点落在塔上。
  function dropPosition(phrase){
    let pos=assistAt;
    for(let i=0;i<speeds.length-1;i++){
      const f=clamp(phrase-i,0,1);
      pos+=speeds[i]*f+(speeds[i+1]-speeds[i])*f**3*(1-.5*f);
    }
    return pos;
  }
  function planDrop(){
    const first=baseStation+relayChart.length;
    assistAt=first+(64-span)/64;
    const entry=span===48?1.56:1;
    endStation=first+(build()===12?29:28);
    // 八拍为一段，半速段下沉，最后一次主题回归时达到峰值。
    speeds=[entry,3.7,4,4.45,3.25,2.35,0,4.4,1];
    speeds[6]=endStation-assistAt-(entry+1)/2-speeds.slice(1,-1).reduce((a,b)=>a+b);
    dropRoute=Array.from({length:endStation-first},()=>[]);
    refrain.forEach((notes,bar)=>{
      for(const [slot] of notes){
        const pos=dropPosition((bar*16+slot)/32),p=pos%1;
        // 贴近塔顶的音交给塔灯回应，避免星星叠在塔尖。
        if(p>.068&&p<.932)dropRoute[Math.floor(pos)-first].push({p,y:arc(Math.floor(pos),p)});
      }
    });
  }
  function arc(n,p){
    return mix(top(n),top(n+1),.5-.5*Math.cos(Math.PI*p))-.036-.043*Math.sin(Math.PI*p)**2;
  }
  function segment(n){
    const first=baseStation+relayChart.length;
    if(n>=first&&n<endStation)return dropRoute[n-first];
    const row=n-(n>=first?endStation+quietChart.length:baseStation);
    const part=row<0?quietChart[quietChart.length+row]:relayChart[row];
    const ticks=n===station?span:row===3&&boost>1?48:64;
    const path=p=>mix(top(n),top(n+1),p)-.036-Math.sin(Math.PI*p)*(.053+.073*Math.cos(n*1.75));
    const list=part.stars.map(([slot,note],i)=>{
      const p=slot/ticks;
      return {p,note,i:i%3,quiet:part.quiet,y:clamp(path(p)+.018*Math.sin(n*3+i*2),.24,.72)};
    });
    if(part.item){
      const [slot,note,key]=part.item,p=slot/ticks;
      list.push({p,note,key,y:clamp(path(p),.24,.72)});
    }
    return list;
  }
  function startCharge(rows){
    collected=0;chargeAt=-1;
    available=12+quietChart.slice(-rows).reduce((n,row)=>n+row.stars.length,0);
  }
  function resetGame(){
    mode='ready';time=station=u=magnet=vy=until=energy=shield=orbit=0;
    area.classList.remove('finished');pause.hidden=false;
    distance=-1;bird=null;y=top(0)-.036;
    dropAt=pending=null;charges=0;baseStation=introRows;span=64;nextDrop=runSteps*songTick;
    startCharge(introRows);
    jumpAt=pickAt=liftAt=linkAt=guardAt=-1;beatOffset=0;padAt.fill(-1);
    auto=false;boost=0;pace=1;
    trail=[];segments=[segment(0),segment(1)];
    pause.disabled=true;$('#notice').textContent='';
    guide(t('信号接通','Signal linked'),touch.matches?
      t('轻点起飞 · 跟随旋律拾星','Tap to fly · Follow the stars'):
      t('点击或按空格起飞 · 跟随旋律拾星','Click or press Space to fly · Follow the stars'));
    hud();
  }
  // 前三组三星各启动一件道具，最后一组提升冲刺峰值。
  function slotOpen(){return !pending&&charges<3&&dropAt===null}
  function collect(s){
    let cue=s.key?'load':'star';
    if(s.key){
      pending=s.key;
      if(energy<capacity)say(title(pending)+' · '+t('拾星充能','Collect stars to charge'));
    }else{
      collected++;chargeAt=time;
      if(!s.quiet&&energy<capacity)energy++;
    }
    if(!s.quiet&&energy===capacity&&pending){
      const k=pending;
      pending=null;energy=0;charges++;
      if(k==='shield')shield=2;
      if(k==='magnet')magnet=2;
      if(k==='boost'){boost=2;segments[1]=segment(station+1)}
      say(title(k)+' · '+(charges===3?t('再拾三颗星强化冲刺','Three more stars for extra speed'):t(items[k][2],items[k][3])));
      cue=k==='boost'?'boost':'item';
    }
    // 启动道具的最后一颗星只奏一次重音，琴键随应答音弹出。
    const note=s.key?1:s.i;
    const target=Math.round(time/songTick+(s.p-u)*span);
    const delay=soundtrack.cue(cue,s.note,target);
    padAt[station%2*3+note]=time+delay;
    if(charges===3&&energy===capacity&&dropAt===null){
      dropAt=nextDrop;
      planDrop();
      say('');
    }
  }
  function finish(reason){
    mode='over';endedAt=performance.now();pause.disabled=pause.hidden=true;
    soundtrack.fly(false);$('#notice').textContent='';
    hud();remember();
    area.classList.add('finished');
    $('#result').setAttribute('aria-label',t('接力结束','Relay over')+' · '+reason);
    $('#result small').textContent=t('本次飞行','Distance');
    $('#result b').textContent=distance;
    $('#result div+div small').textContent=t('最远纪录','Best');
    $('#result div+div b').textContent=best;
    $('#retry span').textContent=t('再飞一次','Fly again');
  }
  // 仍在上升时，拾取给现有速度再加一段推力。连吃限速，靠近顶边收力。
  function bounce(rise=-vy){
    const speed=clamp(rise+.19,.33,.46);
    vy=-Math.min(speed,Math.sqrt(2*Math.max(0,y-.162)));
    liftAt=time;
  }
  function touchTower(){
    if(Math.abs(top(station)-y)>Math.max(.091,24/h))return;
    linkAt=time;
    if(!auto)bounce();
  }
  function arrive(){
    magnet=Math.max(0,magnet-1);shield=Math.max(0,shield-1);boost=Math.max(0,boost-1);
    station++;u-=1;
    touchTower();
    if(!auto){
      const lastRun=station===baseStation+relayChart.length-1;
      const next=lastRun&&boost?48:64;
      u*=span/next;span=next;
      if(lastRun)planDrop();
    }
    segments.shift();segments.push(segment(station+1));
    if(!auto||bird?.turn===undefined||time-bird.turn>=1.32)bird=crow(station);
    hud();remember();
  }
  // 助推时只在仪表蓄星，速度回落后再恢复随身方块。
  function wake(i){
    const gap=Math.min(size*.16,(anchor*w-size*.47)/6);
    const x=-size*.43-(i+1)*gap;
    const t=less.matches?0:time;
    const lag=trail[Math.max(0,trail.length-1-(i+1)*5)];
    const dy=lag&&!less.matches?(lag-y)*fieldH*.48:0;
    return [x,dy+Math.sin(t*5-i*.68)*size*(.036+i*.008)];
  }
  function spark(i,lag=0){
    const [x,z]=wake(i);
    const a=(less.matches?0:time*3.7-lag)+i*circle/capacity;
    return [mix(x,Math.cos(a)*size*.69,orbit),mix(z,Math.sin(a)*size*.59,orbit)];
  }
  function crow(n){
    const crossing=auto?Math.floor(dropPosition(5.9)):baseStation+2;
    if(n!==crossing)return null;
    const level=auto?arc(n,.46):segments[0][1].y;
    return {height:clamp(level+(n%2?.16:-.16),.21,.77),cross:.46,done:false};
  }
  function birdX(){return (anchor+(bird.cross-u)*(1.27+.36*(bird.dive||0)))*w}
  function encounter(travel){
    if(!bird||bird.turn!==undefined)return;
    // 提前收翅，锁定一次截击点。起跳之后不会追着改向。
    const remaining=(bird.cross-u)*travel;
    if(bird.lock===undefined){
      bird.brace=remaining<1.02;
      if(remaining<=.76){
        bird.lock=u;
        bird.from=bird.height;
        const ceiling=.155+(hitSize*.54+5)/fieldH;
        bird.target=auto?arc(station,bird.cross):clamp(y+clamp(.065+vy*.25,0,.11),Math.max(.2,ceiling),.8);
      }
    }
    if(bird.lock!==undefined){
      const f=clamp((u-bird.lock)/(bird.cross-bird.lock),0,1);
      bird.dive=f*(.65+.35*f);
      bird.height=mix(bird.from,bird.target,bird.dive);
    }
    if(bird.done)return;
    const dx=birdX()-anchor*w,dy=(bird.height-y)*fieldH;
    const protectedFlight=auto||shield>0;
    const radius=protectedFlight?size*.88:Math.min(.081*fieldH,hitSize*.54);
    if(Math.hypot(dx,dy)>radius){
      if(dx<-radius)bird.done=true;
      return;
    }
    bird.done=true;
    if(!protectedFlight){finish(t('撞到乌鸦','Crow hit'));return}
    bird.turn=time;bird.launch=birdX()/w;
    if(!auto){
      guardAt=time;shield=0;
      say(t('护盾弹开了乌鸦','Crow deflected'));soundtrack.cue('shield');hud();
    }
  }

  function step(dt){
    time+=dt;
    if(mode!=='flight')return;
    // 音乐决定起点和终点。漏接只影响道具和峰值速度，不推迟乐句。
    if(dropAt===null&&time>=nextDrop-16*songTick){
      dropAt=nextDrop;say('');hud();
    }
    if(dropAt!==null){
      const elapsed=time-dropAt;
      if(!auto&&elapsed>=0){
        auto=true;assistY=y;
        station=Math.floor(assistAt);u=assistAt-station;
        if(u===0)touchTower();
        segments=[segment(station),segment(station+1)];
        pending=bird=null;energy=charges=boost=magnet=shield=0;hud();
      }else if(elapsed>=dropSeconds){
        dt=elapsed-dropSeconds;
        nextDrop+=roundSteps*songTick;
        auto=false;dropAt=null;pace=1;
        station=endStation;baseStation=station+quietChart.length;u=0;span=64;bird=null;
        startCharge(quietChart.length);
        y=top(station)-.036;touchTower();
        segments=[segment(station),segment(station+1)];
        say(t('接手飞行 · 轻点上浮','Your turn · Tap to climb'));hud();
      }else if(auto&&Math.floor(elapsed*3)!==Math.floor((elapsed-dt)*3))hud();
    }
    const goal=shield?1:0;
    orbit=less.matches?goal:mix(orbit,goal,dt*9);

    if(until&&time>=until){$('#notice').textContent='';until=0}
    let travel;
    if(auto){
      const phrase=(time-dropAt)/phraseTime,i=Math.min(speeds.length-2,Math.floor(phrase)),f=phrase-i;
      pace=mix(speeds[i],speeds[i+1],f*f*(3-2*f));
      travel=phraseTime/pace;
      const pos=dropPosition(phrase);
      u=pos-station;
      const blend=clamp((time-dropAt)/.57,0,1);
      y=mix(assistY,arc(Math.floor(pos),pos%1),blend*blend*(3-2*blend));vy=0;
    }else{
      pace=mix(pace,boost?1.56:1,dt*5);
      travel=span*songTick;
      u+=dt/travel;
      vy+=dt*(time-liftAt<4*songTick?1:.60);y+=vy*dt;
      if(y<.155){y=.155;vy=Math.max(0,vy)}
      if(y>.84){y=.84;finish(t('坠落','Fell'));return}
    }
    encounter(travel);
    if(mode==='over')return;
    if(!less.matches&&Math.floor(time*100)!==Math.floor((time-dt)*100)){
      trail.push(y);
      if(trail.length>31)trail.shift();
    }
    for(const s of segments[0]){
      if(s.hit||(s.key&&!slotOpen()))continue;
      // 自动段的星光在音头绽开，手动段维持宽松的碰撞判定。
      if(auto){
        if(u>=s.p){s.hit=pickAt=time;s.hitY=s.y}
        continue;
      }
      const dx=(s.p-u)*travel,dy=s.y-y;
      const radius=magnet&&!s.key?2.5:1;
      if(Math.hypot(dx/.145,dy/Math.max(.091,24/h)/radius)>1)continue;
      s.hit=time;
      s.hitY=magnet&&!s.key?y:s.y;
      pickAt=time;bounce();
      if(dropAt===null)collect(s);
      hud();
    }
    if(u>=1&&(!auto||station+1<endStation))arrive();
    odometer();
  }
  function sx(n){return (anchor+(n-station-u)*spacing)*w}
  function sy(v){return fieldY+v*fieldH}
  function star(r){
    ctx.fillStyle='#fff';ctx.beginPath();
    for(let i=0;i<8;i++){
      const radius=r*(i%2?.32:.88);
      ctx.lineTo(radius*Math.cos(i*circle/8),radius*Math.sin(i*circle/8));
    }
    ctx.fill();
  }
  function tower(n){
    const x=sx(n),z=sy(top(n)),len=h-z,base=clamp(len*.13,17,w*.074);
    if(x<-base*2||x>w+base*2)return;
    ctx.save();ctx.translate(x,z);
    ctx.strokeStyle='#080808';ctx.lineWidth=1.55;
    ctx.beginPath();
    for(let i=0;i<9;i++){
      const a=i/9,b=(i+1)/9,r=2+base*a*a,R=2+base*b*b;
      for(const sign of [-1,1]){
        ctx.moveTo(sign*r,a*len);ctx.lineTo(sign*R,b*len);
        ctx.moveTo(sign*r,a*len);ctx.lineTo(-sign*R,b*len);
      }
      if(i>=1&&i<=3){
        const end=r+base*(.36+.24*i);
        ctx.moveTo(-end,b*len);ctx.lineTo(0,(b-.084)*len);ctx.lineTo(end,b*len);ctx.closePath();
      }else{ctx.moveTo(-R,b*len);ctx.lineTo(R,b*len)}
    }
    ctx.shadowColor='#fff5';ctx.shadowBlur=2;ctx.stroke();
    const flash=n===station&&mode==='flight'&&!less.matches?pulse(time-linkAt,.48):0;
    if(flash)ring(0,0,size*(.16+.48*Math.sqrt((time-linkAt)/.48)),flash*.86);
    ctx.shadowBlur=9+flash*9;ctx.shadowColor='#fff';ctx.fillStyle='#fff';ctx.fillRect(-2.5,-2.5,5,5);
    if(flash)star(3+size*.28*flash);
    ctx.restore();
  }
  function ring(x,z,r,alpha){
    ctx.beginPath();ctx.arc(x,z,r,0,circle);ctx.strokeStyle='rgba(255,255,255,'+alpha+')';ctx.stroke();
  }
  function drawItem(s,n,r){
    const x=sx(n+s.p),z=sy(s.y);
    // 只让即将接触的那颗星提前呼吸一次，给视线留出落点。
    if(mode==='flight'&&!auto&&!less.matches&&!s.hit&&n===station){
      r*=1+.17*pulse(.55-(s.p-u)*span*songTick,.5);
    }
    if(s.hit){
      const f=(time-s.hit)/.32;
      if(!less.matches&&f<1){
        ctx.save();ctx.translate(x,sy(s.hitY));ctx.rotate(Math.PI/4);
        ctx.globalAlpha=1-f;ctx.fillStyle='white';
        for(let i=0;i<4;i++){
          ctx.fillRect(r*(.8+1.28*f),-1,r*.65*(1-f),2);
          ctx.rotate(Math.PI/2);
        }
        ctx.restore();
      }
      return;
    }
    if((s.key&&!slotOpen())||x<-2*r||x>w+2*r||n+s.p<station+u-.085)return;
    ctx.save();
    if(magnet&&!s.key&&!less.matches&&Math.abs(s.y-y)<.18){
      const pull=clamp(1-Math.abs(n+s.p-station-u)/.17,0,1);
      ctx.translate(x,mix(z,sy(y),pull*pull));
    }else ctx.translate(x,z);
    if(s.key){
      ctx.scale(r/10,r/10);
      ctx.fillStyle='white';ctx.beginPath();
      for(let i=0;i<8;i++){
        const a=(i+.5)*circle/8;
        ctx.lineTo(16*Math.cos(a),16*Math.sin(a));
      }
      ctx.closePath();ctx.fill();ctx.lineWidth=.9;
      ctx.strokeStyle='#fff9';ctx.scale(1.22,1.22);ctx.stroke();
      ctx.scale(.76,.76);ctx.translate(-12,-12);
      ctx.shadowBlur=0;ctx.strokeStyle='#101010';ctx.lineWidth=3;ctx.stroke(itemShapes[s.key]);
    }else{
      ctx.fillStyle='#101010';ctx.beginPath();ctx.arc(0,0,r*1.14,0,circle);ctx.fill();
      ring(0,0,r*1.17,.58);
      star(r);
    }
    ctx.restore();
  }
  function drawCrow(){
    if(!bird)return;
    const age=bird.turn===undefined?-1:time-bird.turn;
    if(age>1.32)return;
    const moonX=.235*w,moonY=(w<h?.177:.21)*h;
    if(age>.98){
      if(!less.matches)ring(moonX,moonY,size*(.33+age-.98),Math.max(0,(1.32-age)*2));
      return;
    }
    const striking=bird.brace&&!bird.done;
    const flap=striking?(bird.lock===undefined?-16:-4):less.matches?-9:Math.round(Math.cos(time*13)*8-4);
    const shape=new Path2D();
    for(const [a,b] of [[-15,0],[-11,-2],[-10,-5],[-4,-5],[-1,-2],[6,flap],[11,flap-2],[7,0],[14,-1],[11,3],[5,3],[1,6],[-5,6],[-10,1]])shape.lineTo(a,b);
    shape.closePath();
    for(let i=age>0&&!less.matches?4:0;i>=0;i--){
      const p=clamp((age-i*.032)/.98,0,1);
      if(i&&p===0)continue;
      const x=age<0?birdX():mix(bird.launch*w,moonX,p)+Math.sin(Math.PI*p)*w*.17;
      const z=mix(sy(bird.height),moonY,1-(1-p)**2);
      if(x<-size||x>w+size)continue;
      ctx.save();ctx.translate(x,z);
      const scale=hitSize/35*(1-.95*p);
      ctx.scale(scale,scale);
      if(striking&&bird.lock!==undefined){
        ctx.rotate(-Math.atan2((bird.target-bird.from)*fieldH,(bird.cross-bird.lock)*1.45*w));
      }
      if(!less.matches)ctx.rotate(p*circle*2);
      ctx.globalAlpha=(i?.35-i*.065:1)*(less.matches?1-p:1);
      ctx.fillStyle=i?'#dcdcdc':'#090909';ctx.lineWidth=.9;ctx.strokeStyle='#eee';ctx.shadowBlur=2;
      ctx.fill(shape);ctx.stroke(shape);ctx.fillStyle='white';ctx.fillRect(-9,-3,striking?4:2,2);
      ctx.restore();
    }
  }

  function thrust(){return Math.sqrt(clamp((pace-1)/(auto?4.4:2.45),0,1))}
  function kickAge(){
    const tick=(time-dropAt)/songTick,bar=Math.min(dropKicks.length-1,Math.floor(tick/32)),k=tick%32;
    const prev=dropKicks[bar].reduce((prev,slot)=>slot*2<=k?slot:prev);
    return (k-2*prev)*songTick;
  }
  function drive(x,z){
    ctx.save();ctx.translate(x,z);ctx.shadowBlur=0;
    // 幻影紧贴猫身，喷流只在助推段出现。
    if(pace>1.05){
      const rush=thrust();
      for(let i=Math.ceil(rush*3);i>0;i--){
        const past=trail[trail.length-1-4*i];
        if(past===undefined)continue;
        ctx.save();ctx.globalAlpha=rush*(.28-.064*i);
        drawCat(-size*.32*i,(past-y)*fieldH,true);ctx.restore();
      }
    }
    if(shield&&!auto&&(boost||pace>1.05)){
      ctx.strokeStyle='#fffc';ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(0,0,size*.62,-1.14,1.14);ctx.stroke();
    }
    if(magnet&&!auto){
      for(let i=0;i<2;i++){
        const f=(time*1.36+i*.5)%1;
        ctx.strokeStyle='rgba(255,255,255,'+(.75*Math.sin(f*Math.PI))+')';
        ctx.beginPath();ctx.arc(0,0,size*(1.02-f*.42),-.56,.56);ctx.stroke();
      }
    }
    if(dropAt!==null&&!auto){
      const wait=Math.min(1,dropAt-time);
      ring(0,0,size*(.52+wait*.48),.68*(1-wait));
    }
    if(auto){
      const beat=Math.min(1,kickAge()/.48);
      ring(0,0,size*(.51+beat*.39),.46*(1-beat)**2);
    }else if(boost){
      // 两束喷流和幻影共用航迹，中心留空。
      ctx.strokeStyle='#fff';
      for(const side of [-1,1]){
        const phase=(time*2.4+(side+1)*.25)%1;
        const offset=side*size*.15;
        for(let i=0;i<6;i++){
          const [a,b]=wake(i-1),[c,d]=wake(i);
          const power=1-i/6;
          ctx.globalAlpha=power*(.65+.35*Math.cos((phase-i*.14)*circle));
          ctx.lineWidth=size*.068*power;
          ctx.beginPath();ctx.moveTo(a,b+offset);ctx.lineTo(c,d+offset);ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // 猫脸沿用主稿的 192 格画板。旋钮只转刻度，六键的行程只改变画面，不动碰撞区。
  const face=new Path2D('M-68 -61L-35 -40H35L68 -61V8H-68Z');
  const dial=new Path2D('M9.776 -2A10 9.5 0 1 0 9.776 2h-8v-4Z');
  // 从右往左排键，旋钮仍然朝向航线。
  const keyX=i=>52-i*24;
  function dials(gaze,open){
    for(const dx of [-30,30]){
      ctx.save();ctx.translate(dx,-17);ctx.scale(1,open);
      ctx.rotate(gaze);ctx.fill(dial);ctx.restore();
    }
  }
  function pulse(age,length){
    if(age<0||age>=length)return 0;
    const p=age/length;
    return Math.sin(Math.PI*Math.sqrt(p))*(1-p);
  }
  function drawCat(x,z,echo=false){
    const live=!less.matches&&mode==='flight';
    const react=(at,length)=>live?pulse(time-at,length):0;
    const age=live?time-jumpAt:-1,hop=pulse(age,.38),land=react(linkAt,.32);
    const snap=react(pickAt,.105),towerLift=react(linkAt+.065,.4);
    const lift=Math.max(react(pickAt+.065,.32),towerLift);
    const block=react(guardAt,.29);
    const charge=dropAt!==null&&!auto?1:0;
    const run=live?thrust():0;
    const clock=dropAt!==null&&time>=dropAt?time-dropAt:time+beatOffset;
    const beat=4*songTick,kick=live?pulse(auto?kickAge():clock%beat,.75*beat):0;
    const tilt=(10+run*(14+3*kick)-charge*4)*Math.PI/180;
    // 屏幕坐标的 Y 轴朝下。上跳时仍让耳尖至少比键面向右前倾六度。
    const pitch=auto||!live?0:clamp(vy*.25,-.09,.13);
    const gaze=-.88*pulse(age-.045,.39)-.42*land-.61*lift;
    ctx.save();
    ctx.translate(x,z-(auto?size*Math.max(.22*lift,.36*towerLift):0));ctx.scale(size/192,size/192);
    ctx.rotate(Math.max(Math.PI/30-tilt,pitch-.095*hop-.08*block-.076*lift));
    ctx.transform(1,0,-Math.tan(tilt),1,-1,6.5);
    // 压拍短收，起跳弹开。助推和 Drop 的加速、减速沿用飞行速度的缓动。
    const press=charge*.12+.13*land+.045*run*kick+.18*snap-.15*lift;
    ctx.scale(1+press*.52,1-press+.072*hop);
    ctx.shadowBlur=echo?0:4;ctx.fillStyle='#fff';ctx.fill(face);ctx.shadowBlur=0;
    ctx.fillStyle='#101010';
    dials(gaze,Math.max(.18,1-.32*run-.42*charge-.92*block));
    ctx.fillRect(-6.68,-13-3*hop+3*charge-2*land,14,5);
    // 每拍轮到一组三键。起跳时前组先弹出，后组晚一点回应，拾星则单独触发对应键。
    ctx.fillStyle='#fff';ctx.shadowBlur=echo?0:3;
    const opacity=ctx.globalAlpha;
    for(let i=0;i<6;i++){
      const phase=(clock+2*beat-(i>=3?beat:0)-(i%3)*songTick)%(2*beat);
      const note=live?pulse(phase,2*songTick):0,star=react(padAt[i],.35);
      const lag=age-i*.033;
      const jump=25*pulse(lag-.024,.29)-14*pulse(lag,.09);
      const base=i%3?20:32;
      const height=base*(1-.33*charge-.27*land)+jump+28*star+17*lift-15*snap+
        (10+run*8+(auto?4:0))*note+run*kick*6;
      ctx.globalAlpha=opacity*(1-.45*star-.26*note);
      ctx.fillRect(keyX(i),16,16,clamp(height,10,55));
    }
    ctx.restore();
  }
  // 小猫停在电线上，落下时线缆轻颤，信号从脚下向两端传开。
  function perch(age){
    const t=less.matches?0:Math.max(0,age-.24);
    const scale=Math.min(w*.35,h*.21,194)/192;
    const flex=scale*7*Math.sin(t*13)*Math.exp(-6*t);
    const rest=h*.418+flex;
    const sag=h*.19+flex,breath=Math.sin(t*2.4);
    ctx.save();ctx.translate(w/2,rest);
    for(let i=2;i>=0;i--){
      const edge=sag-h*.19*i*.29,dy=i*scale*10;
      ctx.beginPath();ctx.moveTo(-w/2,dy-edge);ctx.quadraticCurveTo(0,dy+edge,w/2,dy-edge);
      ctx.strokeStyle='#060606';ctx.lineWidth=i?1.4:3.5;ctx.stroke();
      ctx.strokeStyle=i?'#ffffff38':'#ffffffaa';ctx.lineWidth=i?.5:1;ctx.stroke();
    }
    const phase=(t/3.5+.12)%1;
    for(const side of [-1,1]){
      ctx.save();ctx.translate(side*w*.5*phase,-sag*phase*phase);
      ctx.globalAlpha=Math.sin(phase*Math.PI);
      ctx.shadowBlur=7;ctx.shadowColor='white';star(6);ctx.restore();
    }
    ctx.scale(scale,scale);
    ctx.translate(0,-48-Math.exp(-t*9)*t*340);
    ctx.transform(1,0,-.158,1,5,0);
    ctx.fillStyle='white';ctx.shadowColor='#000a';ctx.shadowBlur=6;
    ctx.save();ctx.translate(0,2*breath);ctx.fill(face);ctx.restore();ctx.shadowBlur=0;
    for(let i=0;i<6;i++)ctx.fillRect(keyX(i),16+2*breath,16,(i%3?20:32)-2*breath);
    ctx.fillStyle='#101010';
    ctx.save();ctx.translate(0,2*breath);dials(0,.32);ctx.restore();
    ctx.fillRect(-7,-12+breath,14,5);
    ctx.restore();
  }
  function draw(){
    // 结算沿用最后一帧的镜头位置，只让灯光和水面继续变化。
    if(mode!=='over')drawCharge();
    const ending=mode==='over';
    const age=ending&&!less.matches?(performance.now()-endedAt)/1000:0;
    horizon.draw(bg,station+u,time,less.matches);
    ctx.clearRect(0,0,w,h);
    if(ending&&(less.matches||age>=.24)){perch(age);return}
    const x=anchor*w,z=sy(y)+(mode==='ready'&&!less.matches?Math.sin(time*3)*3:0);
    const r=clamp(hitSize*.193,8.4,13);
    ctx.save();ctx.lineWidth=1.3;
    if((auto||boost)&&mode==='flight'&&!less.matches){
      ctx.fillStyle='rgba(255,255,255,'+(.09+.31*thrust())+')';
      for(let i=0;i<(auto?18:9);i++){
        const at=w*(1-(i*.618+(station+u)*(1.6+i%3*.5))%1);
        const lineY=h*(.18+((i*13)%29)/43);
        if(Math.abs(at-x)>size*1.6||Math.abs(lineY-z)>size)ctx.fillRect(at,lineY,size*(.23+.18*(i%4)),1);
      }
    }
    for(let i=station;i<=station+2;i++)tower(i);
    ctx.shadowColor='black';ctx.shadowBlur=4;
    for(const [j,list] of segments.entries()){
      const n=station+j;
      if(sx(n)>w)continue;
      ctx.strokeStyle='#ffffff81';ctx.setLineDash([2,8]);ctx.beginPath();
      ctx.moveTo(sx(n),sy(top(n)));
      for(const s of list)if(!s.key)ctx.lineTo(sx(n+s.p),sy(s.y));
      const a=sx(n+1),b=sy(top(n+1));
      ctx.lineTo(a,b);ctx.stroke();ctx.setLineDash([]);
      const phase=less.matches?.31:(time/(16*songTick))%1;
      ring(a,b,r*1.08,.95);ring(a,b,r*(1.16+phase*2.12),.85*(1-phase));
      for(const s of list)drawItem(s,n,r);
    }
    if(mode==='flight'){
      if(!less.matches)drive(x,z);
      ctx.shadowColor='#fff';ctx.shadowBlur=2;ctx.fillStyle='white';
      const count=auto||boost||pace>1.05?0:shield?capacity:energy;
      for(let i=0;i<count;i++){
        const [a,b]=spark(i),d=clamp(size*.086,3,7);
        if(orbit>.1&&!less.matches){
          for(let j=1;j<=2;j++){
            const [tx,ty]=spark(i,j*.115),k=d*(1-.24*j);
            ctx.globalAlpha=orbit*(.63-.19*j);
            ctx.fillRect(x+tx-k/2,z+ty-k/2,k,k);
          }
          ctx.globalAlpha=1;
        }
        ctx.save();ctx.translate(x+a,z+b);
        if(orbit>.02)ctx.rotate(orbit*(less.matches?Math.PI/4:time*4+i));
        ctx.fillRect(-d/2,-d/2,d,d);ctx.restore();
      }
      if(bird)drawCrow();
    }
    if(ending){
      ctx.translate(x,z+size*age*(10*age-1.9));
      ctx.rotate(-age*4.5);
      ctx.translate(-x,-z);
    }
    ctx.shadowColor='black';ctx.shadowBlur=7;
    drawCat(x,z);
    ctx.restore();
  }
  function loop(now){
    if(mode==='off'||paused)return;
    if(mode==='over'&&now-endedAt>450&&now-last<40){
      frameId=requestAnimationFrame(loop);return;
    }
    let dt=clamp((now-last)/1000,0,.15);last=now;
    const audioTime=mode==='flight'?soundtrack.position():null;
    if(audioTime!==null){
      const drift=audioTime-time-dt;
      dt=Math.max(0,dt+(Math.abs(drift)>.12?drift:clamp(drift*.12,-.002,.002)));
    }
    while(dt>0){
      const slice=Math.min(dt,1/90);step(slice);dt-=slice;
    }
    beatOffset=audioTime===null?0:audioTime-time;
    draw();
    if(less.matches&&mode!=='flight')return;
    frameId=requestAnimationFrame(loop);
  }
  function resume(){
    cancelAnimationFrame(frameId);last=performance.now();frameId=requestAnimationFrame(loop);
  }
  function togglePause(){
    if(pause.disabled)return;
    paused=!paused;soundtrack.pause(paused);help.hidden=!paused;
    pause.textContent=paused?t('继续','Resume'):t('暂停','Pause');
    if(paused){
      cancelAnimationFrame(frameId);
      $('#relay-help strong').textContent=t('已暂停','Paused');
      $('#inventory').innerHTML=Object.keys(items).map(k=>'<div>'+icon(k)+'<b>'+title(k)+'</b><span>'+t(items[k][2],items[k][3])+'</span></div>').join('');
      $('#relay-help small').textContent=t('拾星加快蓄能。主段每三颗星启动一件道具。进入 DROP 后自动飞行，轻点可弹动琴键。乌鸦收翅时起跳躲开。','Stars charge the bar. In the verse, three power an item. Tap to dodge a diving crow. During the DROP, flight is automatic. Tap to play the pads.');
    }else resume();
  }
  function enter(){
    reset();soundtrack.start();previousScene=valley;valley=true;document.body.classList.add('gaming');setScene();
    $('main').hidden=$('#intro').hidden=$('#lang').hidden=true;
    area.hidden=leave.hidden=pause.hidden=false;
    pause.textContent=t('暂停','Pause');leave.textContent=t('退出','Exit');
    canvas.setAttribute('aria-label',text('game'));
    canvas.focus({preventScroll:true});paused=false;fit();resetGame();draw();resume();
  }
  function exitGame(){
    remember();mode='off';soundtrack.fly(false);cancelAnimationFrame(frameId);
    help.hidden=area.hidden=leave.hidden=pause.hidden=true;
    $('main').hidden=$('#intro').hidden=$('#lang').hidden=false;
    document.body.classList.remove('gaming');
    valley=previousScene;setScene();button.focus({preventScroll:true});
  }
  function input(){
    if(paused){togglePause();return}
    if(mode==='over'){
      if(performance.now()-endedAt<380)return;
      resetGame();
    }
    if(mode==='ready'){
      mode='flight';time=0;soundtrack.fly(()=>time);guide();pause.disabled=false;resume();
    }
    if(auto){
      // 冲刺期间仍可敲击六键，不改变旋律或航线。
      if(time-jumpAt>.18)jumpAt=time;
      return;
    }
    // 点击和拾取相差一个十六分音符以内时，先拾取也能接上起跳。
    if(time-liftAt<2*songTick){
      if(jumpAt<liftAt)bounce(.30);
    }else{vy=-.30;liftAt=-1}
    jumpAt=time;soundtrack.cue('flap');
  }
  window.addEventListener('pagehide',remember);
  leave.onclick=exitGame;
  $('#retry').onclick=()=>{canvas.focus({preventScroll:true});input()};
  pause.onclick=()=>{togglePause();canvas.focus({preventScroll:true})};
  volume.addEventListener('click',()=>{
    if(mode!=='off')canvas.focus({preventScroll:true});
  });
  canvas.onpointerdown=e=>{if(e.isPrimary&&e.button===0){e.preventDefault();canvas.focus({preventScroll:true});input()}};
  document.addEventListener('keydown',e=>{
    if(mode==='off'||e.defaultPrevented)return;
    if(e.repeat){if(e.code==='Space')e.preventDefault();return}
    if(e.key==='Escape'){exitGame();return}
    if(e.code==='KeyP'){togglePause();return}
    if(e.target.tagName==='BUTTON')return;
    if(e.code==='Space'||e.code==='ArrowUp'||e.code==='Enter'){e.preventDefault();input()}
  });
  window.addEventListener('resize',()=>{if(mode!=='off'){fit();draw()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='flight'&&!paused)togglePause()});
  less.addEventListener('change',()=>{if(mode==='ready'||mode==='over')resume()});
  return enter;
})();
