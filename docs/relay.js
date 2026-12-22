// 飞行坐标以塔距和屏幕高度为单位，每次过塔只保留附近两段航线。
(()=>{
  const cat=new Image(), horizon=createHorizon(), bg=scene.getContext('2d');
  cat.src='cat.svg';
  const area=$('#relay'), canvas=$('#flight'), ctx=canvas.getContext('2d');
  const pause=$('#pause'), leave=$('#leave'), help=$('#relay-help');
  const t=(cn,en)=>lang==='zh'?cn:en;
  const touch=matchMedia('(pointer: coarse)');
  const mix=(a,b,u)=>a+(b-a)*u;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const circle=Math.PI*2;
  const items={
    magnet:['磁场','Magnet','吸引附近的星星','Pull stars closer','M5 4V13a7 7 0 0 0 14 0V4M5 8H8M16 8H19'],
    shield:['护盾','Shield','星能绕身挡乌鸦','Stars block crows','M12 2L20 5V11Q20 17 12 22Q4 17 4 11V5Z'],
    pilot:['自动飞行','Auto','每颗星多飞一秒','One extra sec per star','M2 6L12 11L22 6L19 14L12 18L5 14Z'],
    boost:['助推器','Boost','加速穿过乌鸦','Dash past crows','M2 4L10 12L2 20M12 4L20 12L12 20'],
    cell:['补给','Charge','回血或补充星能','Refill life or stars','M12 3V21M3 12H21']
  };
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+items[k][4]+'"/></svg>';
  const title=k=>t(items[k][0],items[k][1]);
  const itemShapes=Object.fromEntries(Object.keys(items).map(k=>[k,new Path2D(items[k][4])]));
  let mode='off',paused=false,previousScene,time,last,frameId;
  let distance,best=Number(read('relay-distance'))||0,saved=best,lives,energy,fuel,orbit,station,u,y,vy,dock,stars,missed,auto;
  let segments,shield,magnet,until,restart,trail,bursts,w,h,size,anchor;
  let spacing,hitSize,fieldH,fieldY;
  let bird,refill,assistAt,assistY,boost,pace;
  let heldAt,dropAt;
  let jumpAt,linkAt,guardAt,hurtAt,beatOffset;
  const padAt=new Array(6);
  function fit(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const ratio=Math.min(devicePixelRatio,2);
    canvas.width=w*ratio;canvas.height=h*ratio;
    ctx.setTransform(ratio,0,0,ratio,0,0);
    hitSize=clamp(Math.min(w,h)*.092,39,84);
    size=Math.max(hitSize,clamp(Math.min(w,h)*.15,48,64));
    anchor=w<h?.226:.215;
    spacing=w<h?.77:.71;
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
  function hud(){
    odometer();
    $('#charge').setAttribute('aria-label',t('剩余电量 ','Charge ')+lives);
    document.querySelectorAll('#charge i').forEach((el,i)=>el.classList.toggle('lost',i>=lives));
    const region=Math.floor(station/4)%4;
    $('#district').textContent=t(['月下山谷','午夜城区','潮汐海岸','雾中松林'][region],['Moon Valley','Midnight City','Tidal Coast','Pine Mist'][region]);
    $('#route').textContent=t('电塔 ','Tower ')+String(station+1).padStart(3,'0');
    if(mode==='over'){$('#powers').replaceChildren();return}
    let active=energy===6&&!auto?'<b>'+t('长按释放 DROP','Hold for DROP')+'</b>':'';
    if(dropAt!==null)active='<b>'+ (time<dropAt?t('蓄势','Build'):'DROP') +'</b>';
    for(const [key,n] of [['shield',shield],['pilot',dropAt===null?Math.ceil(auto):0],['boost',boost],['magnet',magnet]]){
      if(n>0){
        const unit=key==='pilot'?' s':t(' 塔',' left');
        active+='<b aria-label="'+title(key)+' '+n+unit+'">'+icon(key)+'<span>'+title(key)+'</span><small>'+n+
          (key==='pilot'?unit:'<span>'+unit+'</span>')+'</small></b>';
      }
    }
    $('#powers').innerHTML=active;
  }

  function top(n){return n===0?.55:.485+.084*Math.sin(n*2.38)+.056*Math.sin(n*.94)}
  function segment(n){
    const path=p=>mix(top(n),top(n+1),p)-.036-Math.sin(Math.PI*p)*(.053+.073*Math.cos(n*1.75));
    const list=[.2,.465,.73].map((p,i)=>({p,y:path(p)+.027*Math.sin(n*3+i*2),i}));
    const key=['magnet','shield','cell','pilot','boost','cell'][n%6];
    const p=n%3===2?.62:.33;
    list.push({p,y:clamp(path(p)+(n<5?0:n%2?.064:-.062),.245,.72),key});
    return list;
  }
  function resetGame(){
    mode='ready';time=station=u=stars=magnet=vy=until=energy=fuel=shield=orbit=0;
    distance=-1;lives=3;dock=bird=null;missed=false;y=top(0)-.036;
    heldAt=dropAt=null;
    jumpAt=linkAt=guardAt=hurtAt=-1;beatOffset=0;padAt.fill(-1);
    auto=boost=0;pace=1;refill=assistAt=-1;
    trail=[];bursts=[];segments=[segment(0),segment(1)];
    pause.disabled=true;$('#notice').textContent='';
    guide(t('信号接通','Signal linked'),t('轻点或按空格上浮。收集星星，避开乌鸦。','Tap or press Space to climb. Catch stars and dodge crows.'));
    hud();
  }
  function pickup(k){
    if(dropAt!==null){energy=Math.min(6,energy+1);return}
    let msg=title(k)+' · '+t(items[k][2],items[k][3]);
    if(k==='shield'){
      shield=2;
      energy=Math.max(1,energy);
    }
    if(k==='magnet')magnet=2;
    if(k==='pilot'){
      // 先用拾取时的尾迹确定航时，途中收集的星光留给下一次。
      auto=2+energy;fuel=energy;energy=0;
      assistY=y;assistAt=u;
      msg=t('自动飞行 · ','Autopilot · ')+auto+t(' 秒',' s');
    }
    if(k==='boost')boost=2;
    if(k==='cell'){
      refill=time;
      if(lives<3){lives++;msg=t('补给 · 恢复一格电量','Charge +1')}
      else{energy=Math.min(6,energy+2);msg=t('补给 · 星能补充','Tail recharged')}
    }
    say(msg);soundtrack.cue(k==='boost'?'boost':'item');
  }
  function damage(reason){
    if(missed)return;
    missed=true;hurtAt=time;
    lives--;soundtrack.cue('miss');say(reason+t(' · 电量 −1',' · Charge −1'));
    if(!lives){
      mode='over';soundtrack.fly(false);restart=performance.now()+380;pause.disabled=true;$('#notice').textContent='';
      odometer();remember();
      guide(t('信号中断  ·  ','Signal lost  ·  ')+meters(distance),touch.matches?t('轻点重新出发','Tap to restart'):t('轻点或按空格重新出发','Tap or press Space to restart'));
    }
    hud();
  }
  function arrive(){
    if(stars){
      linkAt=time;
      if(!less.matches)bursts.push([station+1,top(station+1),time,2]);
      soundtrack.cue(stars===3?'perfect':'link');
    }
    assistAt=-1;
    magnet=Math.max(0,magnet-1);shield=Math.max(0,shield-1);boost=Math.max(0,boost-1);
    station++;soundtrack.region(Math.floor(station/4)%4);u-=1;stars=0;missed=false;dock=null;vy=-.295;
    segments.shift();segments.push(segment(station+1));bird=crow(station);hud();remember();
  }
  // 光点沿猫的真实飞行轨迹排列，捡起护盾后再从各自的位置转入轨道。
  function spark(i){
    const gap=Math.min(size*.16,(anchor*w-size*.47)/6);
    const x=-size*.43-(i+1)*gap;
    const t=less.matches?0:time;
    const lag=trail[Math.max(0,trail.length-1-(i+1)*5)];
    const dy=lag?(lag[1]-y)*fieldH*.48:0;
    const z=dy+Math.sin(t*5-i*.68)*size*(.036+i*.008);
    const a=t*3.7+i*circle/Math.max(energy,1);
    return [mix(x,Math.cos(a)*size*.69,orbit),mix(z,Math.sin(a)*size*.59,orbit)];
  }
  function crow(n){
    if(n<2||n%3!==2)return null;
    const level=segments[0][1].y;
    const offset=n===2?-.046:n%2?.105:-.112;
    return {height:clamp(level+offset,.28,.69),cross:n===2?.40:n%2?.56:.35,done:false};
  }
  function birdX(){return (anchor+(bird.cross-u)*1.27)*w}
  function encounter(){
    if(!bird||bird.done)return;
    const dx=birdX()-anchor*w,dy=(bird.height-y)*fieldH;
    if(shield&&orbit>.8&&energy){
      for(let i=0;i<energy;i++){
        const [a,b]=spark(i);
        if(Math.hypot(dx-a,dy-b)>hitSize*.47)continue;
        energy--;guardAt=time;if(!energy)shield=0;
        bird.done=true;bird.turn=time;bird.launch=birdX()/w;
        say(t('星盾弹开了乌鸦','Crow deflected'));soundtrack.cue('shield');hud();return;
      }
    }
    if(Math.hypot(dx,(bird.height-y)*h)<hitSize*.54){
      bird.done=true;
      if(!auto&&!boost)damage(t('撞到乌鸦','Crow hit'));
      else {bird.turn=time;bird.launch=birdX()/w}
    }else if(dx<-size*.58)bird.done=true;
  }

  function step(dt){
    time+=dt;
    if(mode!=='flight')return;
    if(heldAt!==null&&time-heldAt>=.34&&energy===6&&!auto){
      heldAt=null;dropAt=time+soundtrack.drop();auto=dropAt-time+4.65;
      assistAt=u;assistY=y;energy=fuel=boost=0;
      say('');hud();
    }
    const drop=dropAt!==null&&time>=dropAt&&time<dropAt+4;
    if(drop&&time-dropAt<dt)hud();
    if(dropAt!==null&&time>=dropAt+4){dropAt=null;hud()}
    if(auto){
      const before=Math.ceil(auto);
      auto=Math.max(0,auto-dt);
      fuel=Math.min(fuel,Math.max(0,Math.ceil(auto-2)));
      if(!auto){vy=-.24;say(t('接手飞行 · 轻点上浮','Your turn · Tap to climb'))}
      if(Math.ceil(auto)!==before)hud();
    }
    const goal=shield&&energy?1:0;
    orbit=less.matches?goal:mix(orbit,goal,dt*9);

    if(until&&time>=until){$('#notice').textContent='';until=0}
    // 120 BPM，起步十拍一段，每四段减半拍，最低六拍。
    pace=mix(pace,drop?2.08:boost?1.56:1,dt*5);
    u+=dt*pace/Math.max(3,5-Math.floor(station/4)*.25);
    if(u>=.835){
      dock??=y;
      const p=clamp((u-.835)/.165,0,1);
      y=mix(dock,top(station+1)-.036,p*p*(3-2*p));
    }else if(auto){
      const path=segments[0];
      const i=path.findIndex(s=>!s.key&&s.p>u);
      const a=i===0?{p:0,y:top(station)-.036}:path[i===-1?2:i-1],b=i===-1?{p:1,y:top(station+1)-.036}:path[i];
      y=mix(a.y,b.y,(u-a.p)/(b.p-a.p));vy=0;
      if(assistAt>=0)y=mix(assistY,y,clamp((u-assistAt)/.085,0,1));
    }else{
      vy+=dt*.60;y+=vy*dt;
      if(y<.155){y=.155;vy=Math.max(0,vy)}
      if(y>.84){
        damage(t('坠落','Fell'));
        if(mode==='over')return;
        y=.84;vy=-.61;
      }
    }
    encounter();
    if(mode==='over')return;
    if(!less.matches){
      trail.push([station+u,y,time]);
      while(trail.length&&time-trail[0][2]>.4)trail.shift();
      while(bursts.length&&time-bursts[0][2]>.53)bursts.shift();
    }
    for(const s of segments[0]){
      if(s.hit)continue;
      const dx=(s.p-u)*spacing,dy=s.y-y;
      const radius=magnet&&!s.key?2.5:1;
      if(Math.hypot(dx/Math.max(.036,21/w),dy/Math.max(s.key?.071:.078,24/h)/radius)>1)continue;
      s.hit=true;
      if(s.key)pickup(s.key);
      else{
        padAt[station%2*3+s.i]=time;
        stars++;energy=Math.min(6,energy+1);soundtrack.cue('star',s.i);
      }
      if(!less.matches)bursts.push([station+s.p,s.y,time,1]);
      hud();
    }
    if(u>=1)arrive();
    odometer();
  }
  function sx(n){return (anchor+(n-station-u)*spacing)*w}
  function sy(v){return fieldY+v*fieldH}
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
    const flash=less.matches?0:clamp(1-(station+u-n)*2.8,0,1);
    if(n===station&&mode==='flight'&&flash>0){
      const length=Math.min(w*.36,240)*flash;
      const beam=ctx.createLinearGradient(-length,0,length,0);
      beam.addColorStop(0,'#fff0');beam.addColorStop(.5,'#fff');beam.addColorStop(1,'#fff0');
      ctx.fillStyle=beam;ctx.fillRect(-length,-1,length*2,2);
    }
    ctx.shadowBlur=9;ctx.shadowColor='#fff';ctx.fillStyle='#fff';ctx.fillRect(-2.5,-2.5,5,5);
    ctx.restore();
  }
  function ring(x,z,r,alpha){
    ctx.beginPath();ctx.arc(x,z,r,0,circle);ctx.strokeStyle='rgba(255,255,255,'+alpha+')';ctx.stroke();
  }
  function drawItem(s,n,r){
    const x=sx(n+s.p),z=sy(s.y);
    if(s.hit||x<-2*r||x>w+2*r||n+s.p<station+u-.085)return;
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
      ctx.fillStyle='#fff';ctx.beginPath();
      for(let i=0;i<8;i++){
        const radius=r*(i%2?.32:.88);
        ctx.lineTo(radius*Math.cos(i*circle/8),radius*Math.sin(i*circle/8));
      }
      ctx.fill();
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
    const flap=less.matches?-9:Math.round(Math.cos(time*13)*8-4);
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
      if(!less.matches)ctx.rotate(p*circle*2);
      ctx.globalAlpha=(i?.35-i*.065:1)*(less.matches?1-p:1);
      ctx.fillStyle=i?'#dcdcdc':'#090909';ctx.lineWidth=.9;ctx.strokeStyle='#eee';ctx.shadowBlur=2;
      ctx.fill(shape);ctx.stroke(shape);ctx.fillStyle='white';ctx.fillRect(-9,-3,2,2);
      ctx.restore();
    }
  }

  function aura(x,z){
    ctx.save();ctx.translate(x,z);ctx.scale(size,size);
    ctx.shadowBlur=4;ctx.lineWidth=.032;ctx.strokeStyle='white';
    const t0=less.matches?0:time;
    if(magnet){
      for(let i=0;i<2;i++){
        const u=(t0*1.45+i*.5)%1;
        ctx.globalAlpha=.2+u*.74;
        ctx.beginPath();ctx.arc(0,0,.92-u*.42,-.72,.72);ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
    if(auto){
      for(let j=0;j<3;j++){
        const high=-.14-Math.sin(t0*7)*.065+j*.104;
        ctx.fillRect(-.92+j*.115,high,.44-j*.09,.058);
      }
    }
    if(boost){
      for(let j=0;j<3;j++){
        const d=(t0*3+j*.33)%1;
        ctx.globalAlpha=1-d;
        ctx.fillRect(-1.45-d*.54,(j-1)*.135,1-d*.31,.04);
      }
      ctx.globalAlpha=1;
    }
    if(time-refill<.88){
      ctx.globalAlpha=1-(time-refill)/.88;
      ctx.translate(0,-.5-(less.matches?0:time-refill)*.46);
      ctx.fillRect(-.13,-.036,.26,.072);ctx.fillRect(-.036,-.13,.072,.26);
    }
    ctx.restore();
  }

  // 猫脸沿用主稿的 192 格画板。旋钮只转刻度，六键的行程只改变画面，不动碰撞区。
  const face=new Path2D('M-68 -61L-35 -40H35L68 -61V8H-68Z');
  const dial=new Path2D('M9.776 -2A10 9.5 0 1 0 9.776 2h-8v-4Z');
  function pulse(age,length){
    if(age<0||age>=length)return 0;
    const p=age/length;
    return Math.sin(Math.PI*Math.sqrt(p))*(1-p);
  }
  function drawCat(x,z){
    if(less.matches||mode!=='flight'){
      if(cat.naturalWidth)ctx.drawImage(cat,x-size/2,z-size/2,size,size);
      return;
    }
    const age=time-jumpAt,hop=pulse(age,.38),land=pulse(time-linkAt,.32);
    const impact=pulse(time-hurtAt,.44),block=pulse(time-guardAt,.29);
    const charge=dropAt!==null&&time<dropAt?1:heldAt===null?0:clamp((time-heldAt-.13)/.21,0,1);
    const run=clamp((pace-1)/1.08,0,1);
    const clock=dropAt!==null&&time>=dropAt?time-dropAt:time+beatOffset;
    const kick=pulse(clock%.5,.29);
    const pitch=auto||dock!==null?0:clamp(vy*.25,-.09,.13);
    const tilt=9+run*(14+3*kick)-charge*5;
    const gaze=-.88*pulse(age-.045,.39)-.42*land+.35*impact;
    ctx.save();
    ctx.translate(x,z);ctx.scale(size/192,size/192);
    ctx.rotate(pitch-.095*hop+.18*impact-.08*block);
    ctx.transform(1,0,-Math.tan(tilt*Math.PI/180),1,-1,6.5);
    // 压拍短收，起跳弹开。助推和 Drop 的加速、减速沿用飞行速度的缓动。
    const press=charge*.12+.13*land+.09*impact+.045*run*kick;
    ctx.scale(1+press*.52,1-press+.072*hop);
    ctx.shadowBlur=4;ctx.fillStyle='#fff';ctx.fill(face);ctx.shadowBlur=0;
    ctx.fillStyle='#101010';
    for(const dx of [-30,30]){
      ctx.save();ctx.translate(dx,-17);
      ctx.scale(1,Math.max(.18,1-.32*run-.42*charge-impact-.92*block));
      ctx.rotate(gaze);ctx.fill(dial);ctx.restore();
    }
    ctx.fillRect(-6.68,-13-3*hop+3*charge-2*land,14,5);
    // 每拍轮到一组三键。起跳时前组先弹出，后组晚一点回应，拾星则单独触发对应键。
    ctx.fillStyle='#fff';ctx.shadowBlur=3;
    for(let i=0;i<6;i++){
      const beat=(clock+1-(i>=3?.5:0)-(i%3)*.125)%1;
      const note=pulse(beat,.23),star=pulse(time-padAt[i],.35);
      const lag=age-i*.033;
      const jump=25*pulse(lag-.024,.29)-14*pulse(lag,.09);
      const base=i%3?20:32;
      const height=base*(1-.33*charge-.27*land-.2*impact)+jump+19*star+
        (7+run*11+(auto?4:0))*note+run*kick*6;
      ctx.globalAlpha=1-.45*star-.26*note;
      ctx.fillRect(-68+i*24,16,16,clamp(height,10,55));
    }
    ctx.restore();
  }
  function draw(){
    horizon.draw(bg,station+u,time,less.matches);
    ctx.clearRect(0,0,w,h);
    if(!paused&&mode==='flight'){
      const musicTime=soundtrack.position();
      if(musicTime!==null)beatOffset=musicTime-time;
    }
    const x=anchor*w,z=sy(y)+(mode==='ready'&&!less.matches?Math.sin(time*3)*3:0);
    const r=clamp(hitSize*.193,8.4,13);
    ctx.save();ctx.lineWidth=1.3;
    if(dropAt!==null&&!less.matches){
      const age=time-dropAt;
      if(age<0)ring(x,z,size*(.5+Math.min(1,-age)*.7),.75);
      else{
        const beat=(age*2)%1;
        ring(x,z,size*(.52+beat*.39),.65*(1-beat));
        ctx.fillStyle='#ffffff66';
        for(let i=0;i<22;i++){
          const at=w*(1-(i*.618+age*(.62+i%3*.21))%1);
          ctx.fillRect(at,h*(.18+((i*13)%29)/43),size*(.2+.18*(i%4)),1+i%2);
        }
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
      const phase=less.matches?.31:(time*.81)%1;
      ring(a,b,r*1.08,.95);ring(a,b,r*(1.16+phase*2.12),.85*(1-phase));
      for(const s of list)drawItem(s,n,r);
    }
    if(!less.matches){
      for(const [a,b,born,power] of bursts){
        const f=(time-born)/.53;
        ring(sx(a),sy(b),r*(1+f*2.65)*power,1-f);
      }
      for(const [a,b,born] of trail){
        ctx.fillStyle='rgba(255,255,255,'+(.6*(1-(time-born)/.4))+')';
        ctx.fillRect(sx(a),sy(b),size*.055,2.2);
        if(auto){
          ctx.fillRect(sx(a)-8,sy(b)+6,5,1);ctx.fillRect(sx(a)-8,sy(b)-6,5,1);
        }
      }
    }
    if(mode==='flight'){
      ctx.shadowColor='#fff';ctx.shadowBlur=7;ctx.fillStyle='#fff';
      // 蓄能在尾部依次点亮。自动飞行时原有能量逐粒消耗，新星光单独保留。
      const count=Math.min(6,energy+fuel);
      for(let i=0;i<count;i++){
        const [a,b]=spark(i);
        const d=clamp(size*.102,4,8);
        const burning=i>=energy;
        ctx.save();
        ctx.translate(x+a,z+b);
        if(orbit>.02&&!burning){
          ctx.rotate(orbit*(less.matches?Math.PI/4:time*4+i));
          for(let j=1;j<=3;j++){
            const angle=time*3.7+i*circle/Math.max(1,energy)-j*.108;
            if(!less.matches){
              ctx.save();ctx.rotate(-orbit*(time*4+i));
              ctx.globalAlpha=(.53-j*.13)*orbit;
              ctx.fillRect(Math.cos(angle)*size*.69-a-d*.32,Math.sin(angle)*size*.59-b-d*.32,d*.64,d*.64);
              ctx.restore();
            }
          }
        }
        ctx.fillStyle='white';
        if(burning){ctx.strokeStyle='white';ctx.lineWidth=1.3;ctx.strokeRect(-d/2,-d/2,d,d)}
        else ctx.fillRect(-d/2,-d/2,d,d);
        ctx.restore();
      }
      if(bird)drawCrow();
      aura(x,z);
    }
    ctx.shadowColor='black';ctx.shadowBlur=7;
    if(!less.matches&&pace>1.05&&mode==='flight'){
      const rush=clamp((pace-1)/1.08,0,1);
      for(let i=1;i<=Math.ceil(rush*3);i++){
        const past=trail[Math.max(0,trail.length-1-4*i)];
        if(!past)break;
        ctx.save();
        ctx.globalAlpha=rush*(.28-.064*i);
        ctx.translate(x-size*.32*i,sy(past[1]));ctx.transform(1,0,-.27*rush,1,0,0);
        if(cat.naturalWidth)ctx.drawImage(cat,-size/2,-size/2,size,size);
        ctx.restore();
      }
    }
    drawCat(x,z);
    ctx.restore();
  }
  function loop(now){
    if(mode==='off'||paused)return;
    let dt=clamp((now-last)/1000,0,.065);last=now;
    while(dt>0){
      const slice=Math.min(dt,1/90);step(slice);dt-=slice;
    }
    draw();
    if(mode==='over'||(less.matches&&mode==='ready'))return;
    frameId=requestAnimationFrame(loop);
  }
  function resume(){
    cancelAnimationFrame(frameId);last=performance.now();frameId=requestAnimationFrame(loop);
  }
  function togglePause(){
    if(pause.disabled)return;
    heldAt=null;paused=!paused;soundtrack.pause(paused);help.hidden=!paused;
    pause.textContent=paused?t('继续','Resume'):t('暂停','Pause');
    if(paused){
      cancelAnimationFrame(frameId);
      $('#relay-help strong').textContent=t('已暂停','Paused');
      $('#inventory').innerHTML=Object.keys(items).map(k=>'<div>'+icon(k)+'<b>'+title(k)+'</b><span>'+t(items[k][2],items[k][3])+'</span></div>').join('');
      $('#relay-help small').textContent=touch.matches?
        t('轻点上浮，攒满六颗星后长按释放 DROP。轻点继续。','Tap to climb. Hold at six stars for a DROP. Tap to resume.'):
        t('攒满六颗星，长按屏幕或空格释放 DROP。轻点继续。','Hold the screen or Space at six stars for a DROP. Tap to resume.');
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
    if(mode==='flight'&&!paused&&station===0&&auto){auto=0;hud()}
    if(paused){togglePause();return}
    if(energy===6&&!auto)heldAt=time;
    if(mode==='over'){
      if(performance.now()<restart)return;
      resetGame();
    }
    if(mode==='ready'){
      mode='flight';soundtrack.fly(true);guide();pause.disabled=false;resume();
    }
    if(dock===null&&!auto){vy=-.30;jumpAt=time;soundtrack.cue('flap')}
  }
  let sent=0;
  video.addEventListener('ended',()=>{
    if(++sent!==3)return;
    sent=0;enter();input();
    auto=3;guide();say(t('信号接通 · 轻点上浮','Linked · Tap to climb'));hud();
  });
  window.addEventListener('pagehide',remember);
  leave.onclick=exitGame;
  pause.onclick=()=>{togglePause();canvas.focus({preventScroll:true})};
  volume.addEventListener('click',()=>{if(mode!=='off')canvas.focus({preventScroll:true})});
  canvas.onpointerdown=e=>{if(e.isPrimary&&e.button===0){e.preventDefault();canvas.focus({preventScroll:true});input()}};
  const release=()=>{heldAt=null};
  for(const name of ['pointerup','pointercancel','keyup','blur'])window.addEventListener(name,release);
  document.addEventListener('keydown',e=>{
    if(mode==='off')return;
    if(e.repeat){if(e.code==='Space')e.preventDefault();return}
    if(e.key==='Escape'){exitGame();return}
    if(e.code==='KeyP'){togglePause();return}
    if(e.target.tagName==='BUTTON')return;
    if(e.code==='Space'||e.code==='ArrowUp'||e.code==='Enter'){e.preventDefault();input()}
  });
  window.addEventListener('resize',()=>{if(mode!=='off'){fit();draw()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='flight'&&!paused)togglePause()});
  less.addEventListener('change',()=>{if(mode==='ready')resume()});
  cat.onload=()=>{if(mode==='ready')draw()};
})();
