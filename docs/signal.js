const $=s=>document.querySelector(s);
const button=$('#send'),video=$('video'),volume=$('#volume'),statusLine=$('.status'),about=$('dialog');
const echo=$('#echo'),pen=echo.getContext('2d'),less=matchMedia('(prefers-reduced-motion: reduce)');
const words={
  zh:{
    game:'电波接力',brand:'电帕游戏',about:'关于电帕',tag:'汇聚同频，于此共振',
    studio:'我们是一支来自中国的游戏创作团队，也做电子音乐。',
    story:'最初，是通关后舍不得按掉的片尾，是摘下耳机又想再听一遍的旋律。',
    reply:'我们循着那份喜欢，各自走了很远。直到有一天，听见有人轻轻哼出了下一句。',
    listen:'听听鼓机猫的回应',send:'发送信号',stop:'停止播放',sending:'正在发送…',received:'收到回应。',error:'播放失败，请重试。',
    sound:'声音',close:'关闭',full:'全屏',exit:'退出全屏',switch:'切换场景',night:'夜间信号',moon:'月下电塔',lang:'Switch to English'
  },
  en:{
    game:'Signal Relay',brand:'Denpa Games',about:'About',tag:'In sync, we resonate.',
    studio:'We’re a game studio based in China. We make electronic music, too.',
    story:'It started with the credits we couldn’t bring ourselves to skip, and a melody we put our headphones back on to hear one more time.',
    reply:'We each followed that sound a long way. Then one day, someone else hummed the next few notes.',
    listen:'Hear the drum machine cat',send:'Send signal',stop:'Stop',sending:'Sending…',received:'Signal received.',error:'Playback failed. Try again.',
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
  $('#send span').textContent=text(video.paused?'send':'stop');
  message(label);
}
function resize(){
  echo.width=innerWidth;echo.height=innerHeight;
  if(valley&&!document.body.classList.contains('gaming')){
    drawValley();
    document.querySelectorAll('#air i').forEach((lamp,i)=>{
      lamp.style.left=towers[i][0]*100+'%';lamp.style.top=towers[i][1]*100+'%';
    });
  }
}
function setScene(){
  resize();
  document.body.classList.toggle('night',!valley);
  translate();
}
function animate(){
  const t=video.currentTime;
  pen.clearRect(0,0,echo.width,echo.height);
  if(!less.matches && valley){
    towers.forEach(([x,y],side)=>{
      for(const hit of [.5,.75,1]){
        const phase=(t-2*side-hit);
        if(phase<0 || phase>1) continue;
        pen.strokeStyle='rgba(255,255,255,'+(.84*(1-phase))+')';
        pen.beginPath();
        pen.arc(x*echo.width,y*echo.height,4+Math.min(innerHeight,innerWidth)*.20*phase,0,Math.PI*2);
        pen.stroke();
      }
    });
  }else if(!less.matches){
    const rect=button.getBoundingClientRect(), y=rect.top+rect.height/2;
    const side=t<2?-1:1, start=side<0?rect.left-12:rect.right+12;
    const room=side<0?start:innerWidth-start;
    for(const hit of [.5,.75,1]){
      const phase=t%2-hit;
      if(phase<0 || phase>1)continue;
      pen.fillStyle='rgba(255,255,255,'+(.85*Math.sin(Math.PI*phase))+')';
      pen.fillRect(start+side*room*.78*(side<0?phase:1-phase),y,side*room*.18,1);
    }
  }
  message(t<2.5?'sending':'received');
  frame=requestAnimationFrame(animate);
}
function reset(){
  video.pause();
  cancelAnimationFrame(frame);
  pen.clearRect(0,0,echo.width,echo.height);
  video.parentElement.classList.remove('playing');
  button.classList.remove('busy');
  $('#send span').textContent=text('send');
  message('');
}
async function play(){
  if(!video.paused){reset();return}
  video.currentTime=0;
  try{
    soundtrack.start();
    await video.play();
    if(video.paused)return;
    if(!less.matches)video.parentElement.classList.add('playing');
    button.classList.add('busy');
    $('#send span').textContent=text('stop');
    animate();
  }catch(error){
    if(error.name!=='AbortError'){reset();message('error')}
  }
}
video.muted=read('muted')==='true';
volume.setAttribute('aria-pressed','false');
setScene();
window.addEventListener('resize',resize);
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
