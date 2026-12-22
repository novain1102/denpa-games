// 飞行坐标以塔距和屏幕高度为单位，每次过塔只保留附近两段航线。
(()=>{
  const cat=new Image(), horizon=createHorizon(), bg=scene.getContext('2d');
  cat.src='cat.svg';
  const area=$('#relay'), canvas=$('#flight'), ctx=canvas.getContext('2d');
  const pause=$('#pause'), leave=$('#leave'), help=$('#relay-help');
  const meter=$('#charge'), cells=meter.querySelectorAll('i');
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
  let distance,best=Number(read('relay-distance'))||0,saved=best,energy,orbit,station,u,y,vy,stars,auto;
  let segments,shield,magnet,until,restart,trail,w,h,size,anchor;
  let hitSize,fieldH,fieldY;
  let bird,assistAt,assistY,boost,pace;
  let heldAt,dropAt;
  let jumpAt,linkAt,guardAt,beatOffset;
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
  function hud(){
    odometer();
    const ready=energy===cells.length&&dropAt===null&&mode==='flight';
    meter.setAttribute('aria-valuenow',energy);
    meter.classList.toggle('ready',ready);
    meter.querySelector('span').textContent=energy+'/'+cells.length;
    cells.forEach((el,i)=>el.classList.toggle('on',i<energy));
    const region=Math.floor(station/4)%4;
    $('#district').textContent=t(['月下山谷','午夜城区','潮汐海岸','雾中松林'][region],['Moon Valley','Midnight City','Tidal Coast','Pine Mist'][region]);
    $('#route').textContent=t('电塔 ','Tower ')+String(station+1).padStart(3,'0');
    if(mode==='over'){$('#powers').replaceChildren();return}
    let active=ready?'<b>'+t('长按释放 DROP','Hold for DROP')+'</b>':'';
    if(dropAt!==null)active='<b>'+(auto?'DROP · '+Math.ceil(dropAt+4-time)+' s':t('蓄势 · 轻点上浮','Build · Tap to climb'))+'</b>';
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
  function segment(n){
    const path=p=>mix(top(n),top(n+1),p)-.036-Math.sin(Math.PI*p)*(.053+.073*Math.cos(n*1.75));
    const list=[.2,.465,.73].map((p,i)=>({p,y:path(p)+.027*Math.sin(n*3+i*2),i}));
    // 乌鸦出现的航段只留星星，给玩家让出判断高度的空间。
    const key=['magnet','shield',null,'magnet','boost',null][n%6];
    if(key)list.push({p:.33,y:clamp(path(.33)+(n<5?0:n%2?.064:-.062),.245,.72),key});
    return list;
  }
  function resetGame(){
    mode='ready';time=station=u=stars=magnet=vy=until=energy=shield=orbit=0;
    distance=-1;bird=null;y=top(0)-.036;
    heldAt=dropAt=null;
    jumpAt=linkAt=guardAt=-1;beatOffset=0;padAt.fill(-1);
    auto=false;boost=0;pace=1;
    trail=[];segments=[segment(0),segment(1)];
    pause.disabled=true;$('#notice').textContent='';
    guide(t('信号接通','Signal linked'),touch.matches?
      t('轻点起飞 · 收集六颗星为 DROP 充能','Tap to fly · Six stars power a DROP'):
      t('点击或按空格起飞 · 集满六颗星，长按释放 DROP','Click or press Space to fly. Hold at six stars for a DROP.'));
    hud();
  }
  function pickup(k){
    const msg=title(k)+' · '+t(items[k][2],items[k][3]);
    if(k==='shield')shield=2;
    if(k==='magnet')magnet=2;
    if(k==='boost')boost=2;
    say(msg);soundtrack.cue(k==='boost'?'boost':'item');
  }
  function finish(reason){
    mode='over';heldAt=null;restart=performance.now()+380;pause.disabled=true;
    soundtrack.cue('miss');soundtrack.fly(false);$('#notice').textContent='';
    hud();remember();
    guide(reason+' · '+meters(distance),touch.matches?t('轻点重新出发','Tap to restart'):t('轻点或按空格重新出发','Tap or press Space to restart'));
  }
  function arrive(){
    if(stars){
      linkAt=time;
      soundtrack.cue(stars===3?'perfect':'link');
    }
    magnet=Math.max(0,magnet-1);shield=Math.max(0,shield-1);boost=Math.max(0,boost-1);
    station++;soundtrack.region(Math.floor(station/4)%4);u-=1;stars=0;
    segments.shift();segments.push(segment(station+1));bird=crow(station);hud();remember();
  }
  // 光点沿猫的真实飞行轨迹排列，捡起护盾后再从各自的位置转入轨道。
  function spark(i){
    const gap=Math.min(size*.16,(anchor*w-size*.47)/6);
    const x=-size*.43-(i+1)*gap;
    const t=less.matches?0:time;
    const lag=trail[Math.max(0,trail.length-1-(i+1)*5)];
    const dy=lag&&!less.matches?(lag-y)*fieldH*.48:0;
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
    const protectedFlight=auto||shield>0;
    const radius=protectedFlight?size*.88:hitSize*.54;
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
    if(heldAt!==null&&time-heldAt>=.34){
      heldAt=null;dropAt=time+soundtrack.drop();
      say('');hud();
    }
    // 蓄势和过塔时继续由玩家控制。只在两个小节的重拍之间接管高度。
    if(dropAt!==null){
      const elapsed=time-dropAt;
      if(!auto&&elapsed>=0){
        auto=true;assistAt=station+u;assistY=y;energy=0;hud();
      }else if(elapsed>=4){
        auto=false;dropAt=null;vy=-.19;
        say(t('接手飞行 · 轻点上浮','Your turn · Tap to climb'));hud();
      }else if(auto&&Math.floor(elapsed)!==Math.floor(elapsed-dt))hud();
    }
    const goal=shield?1:0;
    orbit=less.matches?goal:mix(orbit,goal,dt*9);

    if(until&&time>=until){$('#notice').textContent='';until=0}
    // 120 BPM，起步十拍一段，每四段减半拍，最低六拍。
    pace=mix(pace,auto?2.08:boost?1.56:1,dt*5);
    u+=dt*pace/Math.max(3,5-Math.floor(station/4)*.25);
    if(auto){
      const path=segments[0];
      const i=path.findIndex(s=>!s.key&&s.p>u);
      const a=i===0?{p:0,y:top(station)-.036}:path[i===-1?2:i-1],b=i===-1?{p:1,y:top(station+1)-.036}:path[i];
      y=mix(a.y,b.y,(u-a.p)/(b.p-a.p));vy=0;
      y=mix(assistY,y,clamp((station+u-assistAt)/.085,0,1));
    }else{
      vy+=dt*.60;y+=vy*dt;
      if(y<.155){y=.155;vy=Math.max(0,vy)}
      if(y>.84){y=.84;finish(t('坠落','Fell'));return}
    }
    encounter();
    if(mode==='over')return;
    if(!less.matches){
      trail.push(y);
      if(trail.length>31)trail.shift();
    }
    for(const s of segments[0]){
      if(s.hit)continue;
      const dx=(s.p-u)*spacing,dy=s.y-y;
      const radius=magnet&&!s.key?2.5:1;
      if(Math.hypot(dx/Math.max(.036,21/w),dy/Math.max(s.key?.071:.078,24/h)/radius)>1)continue;
      s.hit=true;
      if(s.key)pickup(s.key);
      else{
        padAt[energy<6&&!auto?energy:station%2*3+s.i]=time;
        if(!auto)energy=Math.min(cells.length,energy+1);
        stars++;soundtrack.cue('star',s.i);
      }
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
    const block=pulse(time-guardAt,.29);
    const charge=dropAt!==null&&time<dropAt?1:heldAt===null?0:clamp((time-heldAt-.13)/.21,0,1);
    const run=clamp((pace-1)/1.08,0,1);
    const clock=dropAt!==null&&time>=dropAt?time-dropAt:time+beatOffset;
    const kick=pulse(clock%.5,.29);
    const pitch=auto?0:clamp(vy*.25,-.09,.13);
    const tilt=9+run*(14+3*kick)-charge*5;
    const gaze=-.88*pulse(age-.045,.39)-.42*land;
    ctx.save();
    ctx.translate(x,z);ctx.scale(size/192,size/192);
    ctx.rotate(pitch-.095*hop-.08*block);
    ctx.transform(1,0,-Math.tan(tilt*Math.PI/180),1,-1,6.5);
    // 压拍短收，起跳弹开。助推和 Drop 的加速、减速沿用飞行速度的缓动。
    const press=charge*.12+.13*land+.045*run*kick;
    ctx.scale(1+press*.52,1-press+.072*hop);
    ctx.shadowBlur=4;ctx.fillStyle='#fff';ctx.fill(face);ctx.shadowBlur=0;
    ctx.fillStyle='#101010';
    for(const dx of [-30,30]){
      ctx.save();ctx.translate(dx,-17);
      ctx.scale(1,Math.max(.18,1-.32*run-.42*charge-.92*block));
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
      const height=base*(1-.33*charge-.27*land)+jump+19*star+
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
    // 加速只移动远处的光点。猫身附近只保留一组星粒，避免叠上多道尾焰和残像。
    if(auto&&!less.matches){
      ctx.fillStyle='#ffffff55';
      for(let i=0;i<14;i++){
        const at=w*(1-(i*.618+(time-dropAt)*(.62+i%3*.21))%1);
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
      const phase=less.matches?.31:(time*.81)%1;
      ring(a,b,r*1.08,.95);ring(a,b,r*(1.16+phase*2.12),.85*(1-phase));
      for(const s of list)drawItem(s,n,r);
    }
    if(mode==='flight'){
      ctx.shadowColor='#fff';ctx.shadowBlur=2;ctx.fillStyle='white';
      const count=shield?Math.max(energy,1):energy;
      for(let i=0;i<count;i++){
        const [a,b]=spark(i),d=clamp(size*.086,3,7);
        ctx.save();ctx.translate(x+a,z+b);
        if(orbit>.02)ctx.rotate(orbit*(less.matches?Math.PI/4:time*4+i));
        ctx.fillRect(-d/2,-d/2,d,d);ctx.restore();
      }
      if(bird)drawCrow();
    }
    ctx.shadowColor='black';ctx.shadowBlur=7;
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
      $('#relay-help small').textContent=t('轻点上浮，避开乌鸦和地面。集满六颗星，长按释放 DROP，自动飞行四秒。','Tap to climb. Avoid crows and the ground. Hold at six stars for a four-second DROP flight.');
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
      if(performance.now()<restart)return;
      resetGame();
    }
    if(mode==='ready'){
      mode='flight';soundtrack.fly(true);guide();pause.disabled=false;resume();
    }
    if(auto)return;
    if(energy===cells.length&&dropAt===null)heldAt=time;
    vy=-.30;jumpAt=time;soundtrack.cue('flap');
  }
  let sent=0;
  video.addEventListener('ended',()=>{
    if(++sent!==3)return;
    sent=0;enter();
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
