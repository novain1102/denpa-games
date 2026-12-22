// 十六段航程首尾相接。远山、建筑和近景各自环绕一周，塔与猫由游戏层绘制。
function createHorizon(){
  let w,h,sky,moon,layers,seed;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grey=Array.from({length:256},(_,i)=>'rgb('+i+','+i+','+i+')');
  const fade=t=>t*t*(3-2*t);
  const mix=(a,b,t)=>a+(b-a)*t;
  const clip=t=>Math.min(1,Math.max(0,t));
  function surface(width,height){
    const el=document.createElement('canvas');
    el.width=width;el.height=height;
    return el.getContext('2d');
  }

  // 周期噪声在水平方向拼接，云层与地平线不会在循环处跳变。
  function noise(cols,rows){
    const values=Float32Array.from({length:cols*(rows+1)},rand);
    return (x,y=0)=>{
      const u=x*cols,v=y*rows,a=Math.floor(u)%cols,b=(a+1)%cols,i=Math.floor(v)*cols;
      const t=fade(u%1);
      return mix(mix(values[i+a],values[i+b],t),mix(values[i+a+cols],values[i+b+cols],t),fade(v%1));
    };
  }

  function atmosphere(){
    const sw=Math.ceil(w/4)*4,c=surface(sw,h);
    const image=c.createImageData(sw,h),data=image.data;
    const octaves=[1,2,4,8,16].map(k=>noise(k*Math.ceil(sw/h*3),k*13));
    const bayer=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    for(let y=0;y<h;y++){
      const v=y/h,dawn=fade(clip((v-.32)/.5));
      for(let x=0;x<sw;x++){
        const u=x/sw;
        let n=0,amount=.52;
        for(const sample of octaves){n+=sample(u,v)*amount;amount*=.5}
        const cloud=clip((n-.44)*5)*fade(clip((v-.1)/.48));
        const light=14+165*dawn*dawn+(12+68*dawn)*cloud;
        const grain=(bayer[(y%4)*4+x%4]+rand()*4)/20;
        const i=(y*sw+x)*4;
        data[i]=data[i+1]=data[i+2]=14+Math.floor((light-14)/18+grain)*18;
        data[i+3]=255;
      }
    }
    c.putImageData(image,0,0);
    for(let i=0;i<w*h/640;i++){
      const x=Math.floor(rand()*sw),y=Math.floor(rand()*h*.6),a=rand()**4;
      if(a>.96){c.fillStyle=grey[83];c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5)}
      c.fillStyle=grey[45+Math.floor(a*205)];c.fillRect(x,y,1,1);
    }
    sky=c.createPattern(c.canvas,'repeat-x');
    const r=Math.round(Math.min(w*.056,h*.062)),m=surface(r*6,r*6);
    const halo=m.createRadialGradient(3*r,3*r,r,3*r,3*r,3*r);
    halo.addColorStop(0,'#ffffff25');halo.addColorStop(1,'#ffffff00');
    m.fillStyle=halo;m.fillRect(0,0,6*r,6*r);
    const crater=noise(7,7);
    for(let y=0;y<2*r;y++)for(let x=0;x<2*r;x++){
      if((x-r)**2+(y-r)**2>r*r)continue;
      const a=crater(x/(2*r),y/(2*r))*.8+rand()*.2;
      m.fillStyle=grey[247-14*Math.floor(7*clip(a-.3))];m.fillRect(2*r+x,2*r+y,1,1);
    }
    // 月亮固定在远空，仅在尺寸改变时对齐一次像素。
    moon={canvas:m.canvas,x:Math.round(w*.235-3*r),y:Math.round(h*(w<h?.177:.21)-3*r)};
  }

  // 只缓存地平线下半部。跨边界的枝叶、房屋和悬线从另一端续画。
  function landscape(speed){
    const width=Math.round(w*16*speed),step=width/16,base=Math.floor(h*.54);
    const c=surface(width,h-base);
    const lights=[],beacons=[];
    function box(x,y,a,b,color){
      x=(Math.round(x)+width)%width;y=Math.round(y)-base;
      a=Math.max(1,Math.round(a));b=Math.max(1,Math.round(b));
      c.fillStyle=grey[color];c.fillRect(x,y,a,b);
      if(x+a>width)c.fillRect(x-width,y,a,b);
    }
    function line(x,y,x2,y2,color){
      const count=Math.ceil(Math.max(Math.abs(x2-x),Math.abs(y2-y)))||1;
      for(let i=0;i<=count;i++)box(mix(x,x2,i/count),mix(y,y2,i/count),1,1,color);
    }
    function region(x,center){
      const d=Math.abs((x/step+16)%16-center);
      return fade(clip(2.5-Math.min(d,16-d)));
    }
    function ridge(cycles){
      const broad=noise(cycles,1),fine=noise(cycles*4,1),rough=noise(cycles*14,1);
      return x=>broad(x/width)*.64+fine(x/width)*.25+rough(x/width)*.11;
    }
    function fir(x,y,tall,tone){
      box(x,y-tall,1,tall+1,tone);
      for(let j=1;j<tall*.88;j++){
        const r=j*(.065+rand()*.115);
        box(x-r,y-tall+j,2*r+1,1,tone);
        if(rand()<.5)box(x-r,y-tall+j+1,2*r+1,1,tone);
      }
    }
    function town(row){
      for(let x=0;x<width;){
        const city=region(x,6),valley=region(x,2),coast=region(x,10);
        const a=Math.floor(h*(.018+rand()*.047)*(1+city*.55))+3;
        if(rand()<city+valley*.91+coast*.07){
          const y=h*(.78+rand()*.085+.068*row-city*(.045+rand()*.135)-valley*.044);
          const tone=[49,29,15][row];
          box(x,y,a,h,tone);
          if(rand()<.65)box(x+a*.2,y-3,a*.55,4,tone);
          if(rand()<.25){
            const pole=h*(.01+city*.036);
            box(x+3,y-pole,1,pole,tone);box(x,y-pole+1,7,1,tone);
            if(city>.5){
              box(x+3,y-pole-1,1,1,238);
              lights.push({x:x+3,y:Math.round(y-pole-1),width:1,lit:238,tone,roof:true});
            }
          }
          const stride=row===0?4:5;
          for(let j=4;j<h-y;j+=stride){
            if(rand()<.27)continue;
            for(let i=2;i<a-2;i+=stride){
              if(rand()<.43){
                const lit=80+Math.floor(rand()*145);
                box(x+i,y+j,stride-3,1,lit);
                if(lit%3===0&&y+j<h*.88)lights.push({x:x+i,y:Math.round(y+j),width:stride-3,lit,tone});
              }
            }
          }
        }
        x+=a;
      }
    }
    return {step,base,canvas:c.canvas,box,line,region,ridge,fir,town,width,lights,beacons};
  }

  function mountains(){
    const layer=landscape(.18),{width,region,ridge,box}=layer;
    for(let k=0;k<3;k++){
      const contour=ridge(18+4*k);
      for(let x=0;x<width;x++){
        const m=region(x,2)+region(x,14);
        const y=h*(.73+.042*k+(contour(x)-.52)*(.08+.22*m));
        const tone=[112,81,56][k];
        box(x,y,1,h,tone);
        for(let j=0;j<4;j++)box(x,y+h*.075*rand()**2,1,1,tone-11);
      }
    }
    return layer;
  }

  function shore(){
    const layer=landscape(.32),{width,step,box,line,region,ridge,fir,town}=layer;
    const contour=ridge(24),sea=.765*h;
    for(let x=0;x<width;x++){
      const coast=region(x,10),trees=region(x,14);
      const y=mix(h*(.81+(.5-contour(x))*.185),sea,coast);
      box(x,y,1,h,44);
      if(trees>0&&rand()<.26)fir(x,y+1,h*trees*(.02+.1*rand()),44);
      if(coast>.12){
        for(let i=0;i<7;i++){
          const dy=rand()**2*h*.225;
          box(x,y+dy,1+dy*.12,1,rand()<.5?34:64);
        }
      }
    }
    town(0);
    // 灯塔和水面的碎光
    for(const x of [9.3*step,10.9*step]){
      layer.beacons.push({x:Math.round(x),y:Math.round(sea-h*.105)-4,sea:Math.round(sea)});
      for(let j=0;j<h*.105;j++)box(x-2-j*.075,sea-h*.105+j,5+j*.15,1,17);
      box(x-5,sea-h*.105-2,11,3,12);
      box(x-3,sea-h*.105-7,7,5,248);
      line(x-5,sea-h*.105-8,x,sea-h*.105-12,17);
      line(x+5,sea-h*.105-8,x,sea-h*.105-12,17);
      for(let i=0;i<46;i++){
        const dy=rand()*h*.16;
        box(x+(rand()-.5)*(dy*.56+8),sea+dy,1+rand()*6,1,90+Math.floor(rand()*120));
      }
    }
    return layer;
  }

  function streets(){
    const layer=landscape(.46),{width,box,region,ridge,fir,town}=layer;
    town(1);town(2);
    const contour=ridge(39);
    for(let x=0;x<width;x++){
      const trees=region(x,14),coast=region(x,10);
      const y=h*(.8+.12*contour(x)+.13*coast);
      box(x,y,1,h,20);
      if(rand()<.15)fir(x,y+2,h*(.015+rand()*(.025+trees*.183)),20);
    }
    return layer;
  }

  function foreground(){
    const layer=landscape(.56),{box,line,width,region,ridge}=layer;
    const contour=ridge(37);
    for(let x=0;x<width;x++)box(x,h*(.92+.075*contour(x)),1,h,9);
    const n=Math.max(5,Math.round(width/(h*.49)));
    const poles=Array.from({length:n},(_,i)=>[i*width/n,h*(.71+rand()*.14+.11*region(i*width/n,10))]);
    poles.push([width,poles[0][1]]);
    for(let i=0;i<n;i++){
      const [x,y]=poles[i],[X,Y]=poles[i+1];
      box(x-1,y,3,h,8);
      for(let j=0;j<3;j++){
        const off=4+j*6;
        box(x-6,y+off,13,2,8);
        box(x-5,y+off-2,2,2,8);box(x+4,y+off-2,2,2,8);
        let last=y+off;
        for(let k=1;k<=16;k++){
          const u=k/16,top=mix(y,Y,u)+off+(X-x)*(.32+j*.046)*u*(1-u);
          line(mix(x,X,u-1/16),last,mix(x,X,u),top,8);last=top;
        }
      }
    }
    return layer;
  }

  function resize(width,height){
    if(w===width&&h===height)return;
    w=width;h=height;seed=1998;
    atmosphere();
    layers=[mountains(),shore(),streets(),foreground()];
    // 只在生成时检查一次遮挡，避免后排的灯透过前排建筑或山坡。
    for(const layer of layers){
      if(!layer.lights.length)continue;
      const {canvas,width,base}=layer;
      const pixels=canvas.getContext('2d').getImageData(0,0,width,canvas.height).data;
      layer.lights=layer.lights.filter(lamp=>pixels[((lamp.y-base)*width+lamp.x)*4]===lamp.lit);
    }
  }
  function glow(ctx,x,y,r,level){
    const halo=ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,'#fff');halo.addColorStop(1,'#fff0');
    ctx.globalAlpha=level;ctx.fillStyle=halo;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function illuminate(ctx,layer,left,t){
    ctx.save();
    for(const lamp of layer.lights){
      const x=(lamp.x-left+layer.width)%layer.width;
      if(x>w)continue;
      const {y,tone,roof,lit}=lamp;
      const phase=t*(roof?1.8:.62+lit%7*.09)+lamp.x*.13+y*1.37;
      const level=fade(clip(.72+Math.sin(phase)*(roof?.67:1.5)));
      ctx.globalAlpha=1;ctx.fillStyle=grey[Math.round(mix(tone,roof?254:lit,level))];
      ctx.fillRect(x,y,lamp.width,1);
      if(roof||lit>195)glow(ctx,x+.5,y+.5,roof?6:3,level*(roof?.62:.24));
    }
    for(const lamp of layer.beacons){
      // 两座灯塔的扫光与水面共用相位，碎光随波错开。
      const reach=Math.min(w*.46,h*.43);
      const x=(lamp.x-left+layer.width+reach)%layer.width-reach,y=lamp.y;
      if(x>w+reach)continue;
      const phase=t*.96+lamp.x*.01,turn=Math.sin(phase);
      const beam=reach*turn,intensity=(1+Math.cos(phase))/2;
      if(Math.abs(beam)>2){
        const cone=ctx.createLinearGradient(x,y,x+beam,y);
        cone.addColorStop(0,'#fff');cone.addColorStop(1,'#fff0');
        ctx.fillStyle=cone;ctx.globalAlpha=.13+.32*intensity;
        ctx.beginPath();ctx.moveTo(x,y-1);
        ctx.lineTo(x+beam,y-Math.abs(beam)*.13);
        ctx.lineTo(x+beam,y+Math.abs(beam)*.065);ctx.lineTo(x,y+1);ctx.fill();
      }
      glow(ctx,x,y,10+intensity*15,.23+.6*intensity);
      ctx.fillStyle='white';
      for(let i=0;i<25;i++){
        const p=i/25,wave=Math.sin(3*t-i*2.18);
        const dx=(Math.sin(i*36)+wave*.42)*(2+p*h*.052)+turn*p*12;
        ctx.globalAlpha=(1-p)*(.27+.54*intensity)*(.58+.42*wave);
        ctx.fillRect(Math.round(x+dx),lamp.sea+Math.round(h*.14*p),2+i%6,1);
      }
    }
    ctx.restore();
  }
  function draw(ctx,distance,time,reduced){
    // 星空只跟随里程，保留小数位移。停在起飞点时只有灯光随时间变化。
    const offset=distance*w*.019;
    ctx.save();ctx.translate(-offset,0);
    ctx.fillStyle=sky;ctx.fillRect(offset,0,w,h);ctx.restore();
    ctx.drawImage(moon.canvas,moon.x,moon.y);
    for(const layer of layers){
      const x=Math.round((distance+.45)*layer.step-w*.5);
      const left=(x%layer.width+layer.width)%layer.width;
      ctx.drawImage(layer.canvas,-left,layer.base);
      if(left+w>layer.width)ctx.drawImage(layer.canvas,layer.width-left,layer.base);
      if(!reduced&&(layer.lights.length||layer.beacons.length))illuminate(ctx,layer,left,time);
    }
  }
  return {resize,draw};
}
