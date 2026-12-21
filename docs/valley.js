const scene = document.querySelector('#scene');
const towers = [];
function drawValley() {
  const w = scene.width = Math.round(innerWidth / Math.max(1.55, innerWidth/980));
  const h = scene.height = Math.round(innerHeight * w/innerWidth);
  const sky=document.querySelector('#sky'),mist=document.querySelector('#mist');
  sky.width=mist.width=w;sky.height=mist.height=h;
  let c=sky.getContext('2d');
  const portrait=w<h, haze=mist.getContext('2d'),clouds=haze.createImageData(w,h);
  let seed=1998;
  const rand=()=>((seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296);
  const gray = n => 'rgb('+n+','+n+','+n+')';
  function rect(x,y,a,b,n) {
    c.fillStyle=gray(n); c.fillRect(Math.round(x),Math.round(y),Math.round(a),Math.round(b));
  }
  function line(x,y,X,Y,n,size=1) {
    const count=Math.ceil(Math.max(Math.abs(X-x), Math.abs(Y-y)));
    for (let i=0; i<=count; i++) rect(x+(X-x)*i/count,y+(Y-y)*i/count,size,size,n);
  }
  const noise=Float32Array.from({length:65536},rand);
  const at=(x,y)=>noise[(x&255)+(y&255)*256];
  const mix=(a,b,t)=>a+(b-a)*t*t*(3-2*t);
  function field(x,y) {
    const u=Math.floor(x),v=Math.floor(y);
    return mix(mix(at(u,v),at(u+1,v),x-u),mix(at(u,v+1),at(u+1,v+1),x-u),y-v);
  }
  function f(x,y) {
    let n=0,a=.52;
    for(let i=0;i<6;i++){n+=field(x,y)*a;x=x*2.03+3;y=y*2.07+7;a*=.49}
    return n;
  }
  const img=c.createImageData(w,h),pix=img.data;
  const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
  const mx=w*(portrait?.20:.23),my=h*(portrait?.167:.26),r=Math.min(w*.049,h*.063);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const X=x/w,Y=y/h,edge=Math.abs(X-.5)*2,d=Math.hypot(x-mx,y-my)/r;
      const halo=35*Math.exp(-d*.80);
      const horizon=Math.max(0,(Y-.18)*1.57);
      const n=f(x/h*4,y/h*14+X*1.2);
      let cloud=Math.min(1,Math.max(0,(n-.53)*5))*Math.max(0,Math.min(1,(Y-.17)*4));
      const radial=portrait ? (Math.hypot(edge/1.02,Math.max(0,Y-.15)/.675)-1)*9
                            : Math.max((edge-.23)/.412,(Y-.58)/.232);
      const mask=mix(0,1,Math.min(1,Math.max(0,radial)));
      let l=16+(horizon*horizon*169+cloud*27+halo)*mask;
      if(d<=1) l=245-Math.max(0,f(x/r*3,y/r*3)-.48)*190;
      const threshold=(bayer[(x%4)+(y%4)*4] + rand()*3)/19;
      l=16+Math.floor((l-16)/25+threshold)*25;
      const i=(y*w+x)*4;
      pix[i]=pix[i+1]=pix[i+2]=l;pix[i+3]=255;
      if(d>1.08&&cloud>0){
        clouds.data[i]=clouds.data[i+1]=clouds.data[i+2]=255;
        clouds.data[i+3]=Math.floor(cloud*mask*3.2+threshold)*24;
      }
    }
  }
  c.putImageData(img,0,0);
  haze.putImageData(clouds,0,0);
  const layer=document.querySelector('#skyline');
  layer.style.setProperty('--moon-x',(mx+.5)/w*100+'%');
  layer.style.setProperty('--moon-y',(my+.5)/h*100+'%');
  layer.style.setProperty('--moon-size',2*r/w*100+'%');
  layer.querySelectorAll('i,.veil').forEach(el=>el.remove());
  for(let i=0;i<w*h/600;i++){
    const x=rand()*w,y=rand()*h*.72;
    if(Math.abs(x/w-.5)<(portrait?.36:.19) && y/h>.10) continue;
    if(Math.hypot(x-mx,y-my)<r*1.05 || y/h<.1 && (x/w<.24 || x/w>.74)) continue;
    let a=rand()**3;
    if(a>.965){rect(x-2,y,5,1,103);rect(x,y-2,1,5,103)}
    rect(x,y,1,1,60+190*a);
    if(i%(portrait?4:9)===0&&a<.45&&y<h*.46){
      const light=document.createElement('i');
      light.style.cssText=`left:${(Math.round(x)+.5)/w*100}%;top:${(Math.round(y)+.5)/h*100}%;animation-delay:-${i%103/10}s;animation-duration:${9+i%7}s`;
      layer.append(light);
    }
  }
  // 只生成一小片月前云，沿用夜空的点阵噪声，动画只平移这块纹理。
  const veil=document.createElement('canvas');
  veil.className='veil';
  veil.width=Math.ceil(5*r);veil.height=Math.ceil(1.6*r);
  c=veil.getContext('2d');
  for(let y=0;y<veil.height;y++)for(let x=0;x<veil.width;x++){
    const u=x/veil.width,v=y/veil.height;
    const edge=1-((u-.5)*2)**2-((v-.55)*2.3)**2;
    const density=(f(u*2+12,v*5)-.32)*2.4*edge;
    if(edge>0&&density>0){
      c.globalAlpha=Math.min(.62,Math.floor(density*8+bayer[(x%4)+4*(y%4)]/16)/8);
      rect(x,y,1,1,81);
    }
  }
  layer.append(veil);
  c=scene.getContext('2d');
  for(let k=0;k<4;k++){
    for(let x=0;x<w;x++){
      const edge=Math.abs(x/w-.5)*2;
      const z=f(x/h*3.2,10*k+.45);
      const y=h*(.87+(k-1)*.05-(portrait?.14:.22)*edge**1.5+(z-.48)*.32);
      const col=[121,82,51,28][k];
      rect(x,y,1,h,col);
      for(let j=0;j<9;j++){
        const depth=rand()**1.7;
        if (rand()>.45) rect(x,y+h*.08*depth,1,1,col-17);
      }
      if(k>=2 && rand()>.52) {
        const height=1+rand()*h*.018;
        for(let j=0;j<height;j++) rect(x-j*.2,y-height+j,1+.4*j,1,col);
      }
    }
  }
  // 山谷里层层叠叠的窗灯
  const windows=[];
  for(let row=0;row<3;row++){
    let x=-4;
    while(x<w){
      const wid=4+rand()*h*.053;
      const top=h*(.82+.05*row+rand()*.11-.035*Math.abs(x/w-.5));
      const shade=[49,31,16][row];
      rect(x,top,wid,h,shade);
      if(rand()<.4)rect(x+2,top-3,wid*.48,4,shade);
      if(rand()<.2){line(x+2,top,x+2,top-9,shade);rect(x-1,top-8,7,1,shade)}
      for(let i=2;i<wid-3;i+=4)for(let j=3;j<h-top;j+=4){
        if(rand()<.29){
          const width=rand()>.7?2:1,light=Math.round(74+rand()*166);
          rect(x+i,top+j,width,1,light);
          if(light<128||light>172)windows.push([Math.round(x+i),Math.round(top+j),width,light,shade]);
        }
      }
      x+=wid-.25;
    }
  }
  function mast(x,top,H,id) {
    const b=top+H,shade=10;
    const width=t=>(.006+.109*t*t)*H*(portrait?.72:1);
    const a=(t,s=1)=>x+s*width(t), y=t=>top+t*H;
    towers[id]=[x/w,top/h];
    for(let i=0;i<14;i++){
      const t=i/14,u=(i+1)/14;
      for(let s of [-1,1]){
        line(a(t,s),y(t),a(u,s),y(u),shade,H>165?2:1);
        line(a(t,s),y(t),a(u,-s),y(u),shade);
        line(a(t,s),y(t),x,y(t),shade);
      }
    }
    for(let j=0;j<3;j++) {
      const t=.23+.15*j;
      for(let s of [-1,1]){
        const arm=x+s*(.085+j*.022)*H*(portrait?.75:1);
        line(arm,y(t),x,y(t),shade,2);
        line(arm,y(t),a(t-.068,s),y(t-.068),shade);
        line(arm,y(t),arm,y(t)+5,shade);
        const target=s===1?w+1:-1;
        if((x>w/2)!=(s===1))continue;
        for(let i=Math.floor(Math.min(arm,target));i<Math.max(arm,target);i++){
          const u=(i-arm)/(target-arm);
          rect(i,y(t)+6+H*(u*(1-u)*(portrait?.15:.27)-u*.065),1,1,shade);
        }
      }
    }
    rect(x-1,top+H*.13,4,H*.07,shade);
    rect(x-1,top-1,3,3,255);rect(x-3,top,7,1,255);rect(x,top-3,1,7,255);
  }
  mast(w*(portrait?.113:.185),h*(portrait?.603:.54),h*(portrait?.32:.4),0);
  mast(w*(portrait?.873:.797),h*(portrait?.535:.317),h*(portrait?.41:.626),1);
  // 近景屋顶与电线
  for(let x=0;x<w;x++){
    const y=h*(.978-.18*Math.abs(x/w-.5)**1.8+.072*(f(x/h*8,20)-.5));
    rect(x,y,1,h,10);
    for(let i=0;i<2;i++)line(x,y,x+rand()*5,y-rand()*h*.02,10);
  }
  const poles = portrait ? [[-.02,.711],[.26,.81],[.52,.9],[.76,.835],[1.02,.79]]
    : [[-.04,.53],[.061,.681],[.31,.884],[.535,.933],[.704,.82],[.948,.61],[1.11,.504]];
  for(let i=0;i<poles.length-1;i++){
    const [x,y]=poles[i], [X,Y]=poles[i+1];
    const scale=!portrait && (i===1||i===5)?3:1;
    rect(x*w-scale*.5,y*h,scale,h,9);
    for(let k=0;k<3;k++){
      const dy=scale*(2+k*3);
      rect(x*w-3*scale,y*h+dy,7*scale,1,9);
      for(let j=Math.round(w*x);j<=w*X;j++){
        const t=(j/w-x)/(X-x);
        rect(j,(y+(Y-y)*t)*h+dy*(1-.5*t)+w*(X-x)*(.32+k*.041)*t*(1-t),1,1,9);
      }
    }
  }
  // 只选未被遮挡的窗。露出原墙色后，亮灯也能完全熄灭。
  const air=document.querySelector('#air'),start=Math.floor(.78*h);
  air.querySelectorAll('b').forEach(el=>el.remove());
  const street=c.getImageData(0,start,w,h-start).data,lit=new Set();
  for(const [x,y,width,tone,shade] of windows){
    const block=Math.floor(x/18)+':'+Math.floor(y/20),i=((y-start)*w+x)*4;
    if(x<0||x+width>w||lit.has(block)||street[i]!==tone||street[i+4*(width-1)]!==tone)continue;
    lit.add(block);
    rect(x,y,width,1,shade);
    const lamp=document.createElement('b'),period=12+rand()*7;
    const phase=(tone>172?.17:.70)+rand()*.4;
    lamp.style.cssText=`left:${x/w*100}%;top:${y/h*100}%;width:${width/w*100}%;height:${100/h}%;--tone:${gray(tone)};--cycle:${period}s;--phase:-${phase*period}s`;
    air.append(lamp);
  }
}
