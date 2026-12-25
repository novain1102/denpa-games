const $=s=>document.querySelector(s);
const button=$('#send'),video=$('video'),volume=$('#volume'),statusLine=$('.status'),about=$('dialog');
const echo=$('#echo'),pen=echo.getContext('2d'),less=matchMedia('(prefers-reduced-motion: reduce)');
const beacons=document.querySelectorAll('#air i');
const words={
  zh:{
    game:'电波接力',brand:'电帕游戏',about:'关于电帕',tag:'汇聚同频，于此共振',
    studio:'电帕是一支来自中国的游戏创作团队。',
    story:'我们散居各地，因热爱游戏和电子音乐而相遇。聊起最初的心愿，才发现大家都想亲手造一个让人舍不得离开的世界。',
    reply:'入夜，窗灯次第亮起。愿这些相隔千里的微光，在你的屏幕里连成一片星空。',
    listen:'听听鼓机猫的回应',send:'发送信号',received:'收到回应。',
    sound:'声音',close:'关闭',full:'全屏',exit:'退出全屏',switch:'切换场景',night:'夜间信号',moon:'月下电塔',lang:'Switch to English'
  },
  en:{
    game:'Signal Relay',brand:'Denpa Games',about:'About',tag:'In sync, we resonate.',
    studio:'Denpa is a game studio from China.',
    story:'Games and electronic music brought us together. We share a simple dream of building a world you never want to leave.',
    reply:'At dusk our windows light up, miles apart. We hope they shine as stars on your screen.',
    listen:'Hear the drum machine cat',send:'Send signal',received:'Signal received.',
    sound:'Sound',close:'Close',full:'Full screen',exit:'Exit full screen',switch:'Switch scene',night:'Night Signal',moon:'Moonlit Towers',lang:'切换到中文'
  }
};
function read(key){try{return localStorage.getItem('denpa.'+key)}catch{return null}}
function save(key,value){try{localStorage.setItem('denpa.'+key,value)}catch{}}
let lang=read('lang')==='en'?'en':'zh', valley=true, frame, label='';
const text=key=>words[lang][key];
function message(key){
  label=key;
  if(statusLine.textContent!==text(key))statusLine.textContent=text(key)||'';
}
function translate(){
  document.documentElement.lang=lang==='zh'?'zh-CN':'en';
  document.title=lang==='zh'?'电帕游戏 · DENPA GAMES':'Denpa Games · Games & Electronic Music';
  document.querySelectorAll('[data-i]').forEach(el=>el.textContent=text(el.dataset.i));
  for (const [selector,key] of [['#lang','lang'],['#volume','sound'],['.close','close'],['#full',document.fullscreenElement?'exit':'full'],['#switch','switch']]){
    const el=$(selector);
    el.setAttribute('aria-label',text(key));
    el.title=text(key);
  }
  $('#lang').textContent=lang==='zh'?'EN':'中';
  $('#scene-name').textContent=text(valley?'night':'moon');
  $('#full').textContent=text(document.fullscreenElement?'exit':'full');
  $('#send span').textContent=text('send');
  message(label);
}
function resize(){
  echo.width=innerWidth;echo.height=innerHeight;
  if(valley&&!document.body.classList.contains('gaming')){
    drawValley();
    beacons.forEach((lamp,i)=>{
      lamp.style.left=towers[i][0]*100+'%';lamp.style.top=towers[i][1]*100+'%';
    });
  }
}
function setScene(){
  resize();
  document.body.classList.toggle('night',!valley);
  translate();
}
// 搜台声和猫的六次按键在同一段视频里，电塔也跟随它的播放位置。
const pulses=[.5,.75,1];
function animate(){
  const t=video.currentTime;
  pen.clearRect(0,0,echo.width,echo.height);
  if(!less.matches && valley){
    towers.forEach(([x,y],side)=>{
      let light=0;
      for(const hit of pulses){
        const phase=(t-2*side-hit);
        if(phase<0 || phase>1) continue;
        light=Math.max(light,1-phase/.21);
        pen.strokeStyle='rgba(255,255,255,'+(.84*(1-phase))+')';
        pen.beginPath();
        pen.arc(x*echo.width,y*echo.height,4+Math.min(innerHeight,innerWidth)*.20*phase,0,Math.PI*2);
        pen.stroke();
      }
      beacons[side].style.setProperty('--pulse',light);
    });
  }else if(!less.matches){
    const rect=button.getBoundingClientRect(), y=rect.top+rect.height/2;
    const side=t<2?-1:1, start=side<0?rect.left-12:rect.right+12;
    const room=side<0?start:innerWidth-start;
    for(const hit of pulses){
      const phase=t%2-hit;
      if(phase<0 || phase>1)continue;
      pen.fillStyle='rgba(255,255,255,'+(.85*Math.sin(Math.PI*phase))+')';
      pen.fillRect(start+side*room*.78*(side<0?phase:1-phase),y,side*room*.18,1);
    }
  }
  message(t<2+pulses[0]?'':'received');
  frame=requestAnimationFrame(animate);
}
function reset(){
  video.pause();
  cancelAnimationFrame(frame);
  pen.clearRect(0,0,echo.width,echo.height);
  document.body.classList.remove('playing');
  message('');
}
let sent=0;
function play(){
  if(++sent===3){
    sent=0;enterRelay();soundtrack.connect();return;
  }
  soundtrack.start();
  video.currentTime=0;
  video.play().catch(error=>{
    if(error.name==='AbortError')return;
    reset();soundtrack.connect();
  });
}
video.muted=true;
volume.setAttribute('aria-pressed','false');
setScene();
window.addEventListener('resize',resize);
video.addEventListener('playing',()=>{
  if(video.paused)return;
  cancelAnimationFrame(frame);
  if(!less.matches)document.body.classList.add('playing');
  animate();
});
video.addEventListener('ended',reset);
button.onclick=play;
$('#lang').onclick=()=>{lang=lang==='zh'?'en':'zh';save('lang',lang);translate()};
$('#switch').onclick=()=>{valley=!valley;setScene();about.close()};
$('#full').hidden=!document.fullscreenEnabled;
$('#full').onclick=async()=>{
  about.close();
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{$('#full').hidden=true}
};
document.addEventListener('fullscreenchange',translate);
$('#intro').onclick=()=>{reset();about.showModal()};
$('.close').onclick=()=>about.close();
$('.reply').onclick=()=>{about.close();button.focus();play()};
about.addEventListener('click',event=>{
  const r=about.getBoundingClientRect();
  if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)about.close();
});
document.addEventListener('keydown',event=>{
  if(event.code==='Space' && event.target===document.body && !document.body.classList.contains('gaming') && !event.repeat && !about.open){event.preventDefault();play()}
});
