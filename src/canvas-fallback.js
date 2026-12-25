import {MAPS,terrainY,mapSeedClouds} from './maps.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const color=(n)=>'#'+Math.max(0,Math.min(0xffffff,n|0)).toString(16).padStart(6,'0');

export async function createCanvasScene(host,world,onTap){
 const canvas=document.createElement('canvas');
 canvas.id='world';
 canvas.setAttribute('aria-label','جهان دوبعدی شبیه‌سازی آب‌وهوا، رندر جایگزین');
 canvas.style.display='block';
 canvas.style.width='100%';
 canvas.style.height='100%';
 canvas.style.touchAction='pan-y';
 const old=host.querySelector('#world');
 if(old)old.replaceWith(canvas);else host.appendChild(canvas);
 const ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
 if(!ctx)throw new Error('Canvas 2D is not available in this browser');
 let width=1,height=1,dpr=1,raf=0,last=0,disposed=false,resizeObserver=null,cameraX=0,worldWidth=Math.max(world.width,(host.clientWidth||900)*3);
 const tickerCallbacks=[];
 function resize(){
  const rect=host.getBoundingClientRect();
  width=Math.max(1,rect.width||host.clientWidth||900);
  height=Math.max(1,rect.height||host.clientHeight||500);
  worldWidth=Math.max(worldWidth,width*3);
  world.width=worldWidth;
  world.height=height;
  cameraX=clamp(cameraX,0,Math.max(0,worldWidth-width));
  dpr=Math.min(window.devicePixelRatio||1,1.5);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 function pathTerrain(){
  ctx.beginPath();ctx.moveTo(0,height);
  for(let x=0;x<=worldWidth;x+=4)ctx.lineTo(x,terrainY(x,worldWidth,height,world.map));
  ctx.lineTo(worldWidth,height);ctx.closePath();
 }
 function drawSky(){
  const g=ctx.createLinearGradient(0,0,0,height);
  const storm=world.pressure<990;
  g.addColorStop(0,storm?'#425d75':'#39729a');
  g.addColorStop(.52,storm?'#718b9b':'#91bdce');
  g.addColorStop(1,'#d7e1d9');
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
  const day=Math.max(0,Math.sin((world.clock-6)/12*Math.PI));
  const sx=width*(.76-.12*Math.cos(world.clock/24*Math.PI*2));
  const sy=height*(.16+.2*(1-day));
  const glow=ctx.createRadialGradient(sx,sy,2,sx,sy,Math.min(width,height)*.28);
  glow.addColorStop(0,'rgba(255,239,190,.48)');glow.addColorStop(1,'rgba(255,239,190,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
  ctx.beginPath();ctx.arc(sx,sy,Math.max(6,Math.min(width,height)*.025),0,Math.PI*2);
  ctx.fillStyle=day>.1?'#fff0c8':'#dceaff';ctx.fill();
  if(world.shader==='noir'){ctx.fillStyle='rgba(8,15,28,.32)';ctx.fillRect(0,0,width,height)}
  if(world.shader==='sunset'){ctx.fillStyle='rgba(255,104,55,.16)';ctx.fillRect(0,0,width,height)}
  if(world.shader==='thermal'){
   const t=ctx.createLinearGradient(0,0,0,height);t.addColorStop(0,'rgba(30,75,210,.35)');t.addColorStop(1,'rgba(255,70,30,.35)');ctx.fillStyle=t;ctx.fillRect(0,0,width,height);
  }
  if(world.shader==='aurora'){
   for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(0,height*(.15+i*.035));ctx.bezierCurveTo(width*.3,height*(.04+i*.04),width*.7,height*(.3+i*.03),width,height*(.12+i*.04));ctx.strokeStyle='rgba(65,255,177,.16)';ctx.lineWidth=18;ctx.stroke()}
  }
 }
 function drawWater(){
  const map=MAPS[world.map]||MAPS.alpine;
  if(map.water==='ocean'||map.water==='seaice'){
   const y=height*.84;ctx.fillStyle=map.water==='seaice'?'#a9d0d9':'#216d91';ctx.fillRect(0,y,worldWidth,height-y);
   for(let i=0;i<16;i++){const yy=y+10+i*7;ctx.beginPath();ctx.moveTo(0,yy);ctx.quadraticCurveTo(worldWidth*.4,yy-5,worldWidth,yy+2);ctx.strokeStyle='rgba(168,229,238,.18)';ctx.lineWidth=1.5;ctx.stroke()}
  }else if(map.water==='lake'){
   const y=height*(.82-(world.lakeLevel||.35)*.08);ctx.beginPath();ctx.ellipse(worldWidth*.52,y,worldWidth*.22,height*.035,0,0,Math.PI*2);ctx.fillStyle='#176b89';ctx.fill();
   ctx.beginPath();ctx.ellipse(worldWidth*.52,y-2,worldWidth*.18,height*.015,0,0,Math.PI*2);ctx.fillStyle='rgba(122,212,223,.3)';ctx.fill();
  }else if(map.water==='river'){
   ctx.beginPath();ctx.moveTo(worldWidth*.06,height*.93);ctx.bezierCurveTo(worldWidth*.3,height*.82,worldWidth*.55,height*.98,worldWidth*.8,height*.86);ctx.strokeStyle='#318eaa';ctx.lineWidth=10;ctx.stroke();
  }
  const surface=world.hydrology?.surface||[];
  surface.forEach((depth,i)=>{if(depth<.012)return;const x=i/surface.length*worldWidth,y=terrainY(x,worldWidth,height,world.map);ctx.beginPath();ctx.ellipse(x,y-1,worldWidth/surface.length*.58,Math.min(8,2+depth*7),0,0,Math.PI*2);ctx.fillStyle='rgba(69,185,209,'+Math.min(.62,.12+depth*.55)+')';ctx.fill()});
 }
 function drawTerrain(){
  const map=MAPS[world.map]||MAPS.alpine;
  pathTerrain();ctx.fillStyle=['desert','canyon','badlands'].includes(map.type)?'#b58a5d':['arctic','glacier','fjord'].includes(map.type)?'#829eaa':map.type==='volcanic'?'#43565a':map.type==='wetland'?'#536e59':map.type==='savanna'||map.type==='steppe'?'#8b8b59':'#425f55';ctx.fill();
  if(map.type==='volcanic'){
   ctx.beginPath();ctx.moveTo(width*.37,height*.67);ctx.lineTo(width*.55,height*.4);ctx.lineTo(width*.72,height*.67);ctx.closePath();ctx.fillStyle='#52636a';ctx.fill();
  }
  if(map.type==='forest'||map.type==='alpine'){
   for(let i=0;i<Math.floor(worldWidth/26);i++){const x=i*26+10,y=terrainY(x,worldWidth,height,world.map);ctx.beginPath();ctx.moveTo(x,y-25);ctx.lineTo(x-12,y+3);ctx.lineTo(x+12,y+3);ctx.closePath();ctx.fillStyle='#173f3b';ctx.fill()}
  }
  if(world.snowpack?.length){
   ctx.beginPath();for(let i=0;i<world.snowpack.length;i++){const x=i/(world.snowpack.length-1)*worldWidth,y=terrainY(x,width,height,world.map)-(world.snowpack[i]||0)*.45;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
   for(let i=world.snowpack.length-1;i>=0;i--){const x=i/(world.snowpack.length-1)*width;ctx.lineTo(x,terrainY(x,width,height,world.map)+2)}
   ctx.closePath();ctx.fillStyle='rgba(234,246,255,.92)';ctx.fill();
  }
 }
 function drawTerrainDetails(){
  const map=MAPS[world.map]||MAPS.alpine,palette=getTerrainPalette(map.type);
  for(let x=0;x<worldWidth;x+=7){
   const y=terrainY(x,worldWidth,height,world.map),n=Math.sin(x*.071+map.seed)*.5+.5;
   ctx.strokeStyle='rgba('+palette[1]+','+(.08+n*.1)+')';ctx.lineWidth=1+(n*1.4);
   ctx.beginPath();ctx.moveTo(x,y+8+n*8);ctx.quadraticCurveTo(x+4,y+11+n*8,x+8,y+7+n*8);ctx.stroke();
  }
  if(['forest','alpine','rainforest','tropical','savanna'].includes(map.type)){
   for(let i=0;i<Math.floor(worldWidth/34);i++){
    const x=i*34+12,y=terrainY(x,worldWidth,height,world.map),h=18+(Math.sin(i*7.7)+1)*13;
    ctx.fillStyle='rgba(20,53,48,.65)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-9,y-h*.55);ctx.lineTo(x-3,y-h*.52);ctx.lineTo(x-12,y-h);ctx.lineTo(x,y-h*1.12);ctx.lineTo(x+12,y-h);ctx.lineTo(x+3,y-h*.52);ctx.lineTo(x+10,y-h*.55);ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(190,220,203,.18)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-2,y-h*.7);ctx.lineTo(x,y-h*1.03);ctx.stroke();
   }
  }
 }
 function drawClouds(){
  for(const cloud of world.clouds||[]){
   const profile=getCloudVisualProfile(cloud.type),scale=cloud.scale||1,storm=cloud.type==='cumulonimbus',cirrus=cloud.type==='cirrus',layer=['stratus','nimbostratus'].includes(cloud.type);
   ctx.save();ctx.translate(cloud.x,cloud.y);ctx.scale(scale,scale);
   const opacity=clamp(.52+(cloud.moisture||.5)*.2+(cloud.opticalDepth||.2)*.18,.38,1);ctx.globalAlpha=opacity;
   if(cirrus){
    for(let i=0;i<13;i++){ctx.beginPath();ctx.moveTo(-170+i*14,-18+i*2);ctx.bezierCurveTo(-75+i*12,-48+i*2,50+i*9,8+i*2,175+i*8,-30+i*2);ctx.strokeStyle='rgba(255,255,255,.24)';ctx.lineWidth=2+(i%4);ctx.shadowColor='#fff';ctx.shadowBlur=10;ctx.stroke()}
   }else{
    const width=profile.width,height=profile.height;
    const base=ctx.createLinearGradient(0,-height*.4,0,height*.55);
    base.addColorStop(0,storm?'rgba(226,237,245,.98)':'rgba(255,255,255,.98)');
    base.addColorStop(.42,storm?'rgba(156,174,190,.98)':'rgba(226,238,245,.98)');
    base.addColorStop(1,storm?'rgba(62,81,101,.96)':'rgba(137,160,178,.9)');
    ctx.fillStyle=base;ctx.shadowColor='rgba(15,35,52,.28)';ctx.shadowBlur=24;ctx.shadowOffsetY=12;
    ctx.beginPath();
    if(layer){ctx.ellipse(0,8,width*.48,height*.22,0,0,Math.PI*2);ctx.ellipse(-width*.2,0,width*.23,height*.2,0,0,Math.PI*2);ctx.ellipse(width*.18,-3,width*.28,height*.2,0,0,Math.PI*2);}
    else if(storm){ctx.ellipse(-width*.08,height*.2,width*.16,height*.25,0,0,Math.PI*2);ctx.ellipse(width*.05,0,width*.25,height*.31,0,0,Math.PI*2);ctx.ellipse(width*.05,-height*.25,width*.23,height*.2,0,0,Math.PI*2);ctx.ellipse(width*.2,-height*.32,width*.24,height*.12,-.08,0,Math.PI*2);}
    else{for(let i=0;i<9;i++){const x=(i-4)*width*.085,y=Math.sin(i*1.8)*height*.09;ctx.ellipse(x,y,width*.14,height*.24,0,0,Math.PI*2);}}
    ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    const highlight=ctx.createRadialGradient(-width*.15,-height*.2,2,0,-height*.12,width*.48);highlight.addColorStop(0,'rgba(255,255,255,.55)');highlight.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=highlight;ctx.beginPath();ctx.ellipse(-width*.08,-height*.13,width*.39,height*.18,0,0,Math.PI*2);ctx.fill();
    if(storm){ctx.fillStyle='rgba(42,59,78,.18)';ctx.beginPath();ctx.ellipse(0,height*.24,width*.35,height*.13,0,0,Math.PI*2);ctx.fill();}
   }
   ctx.restore();
  }
 }
 function drawParticles(){
  const rain=world.drops||[],snow=world.flakes||[],hail=world.hail||[];
  ctx.lineWidth=1.2;ctx.strokeStyle='rgba(194,236,255,.7)';
  for(let i=0;i<Math.min(900,rain.length);i++){const p=rain[i];ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-(p.vx||0)*2,p.y-9);ctx.stroke()}
  for(let i=0;i<Math.min(900,snow.length);i++){const p=snow[i];ctx.beginPath();ctx.arc(p.x,p.y,p.size||2,0,Math.PI*2);ctx.fillStyle='rgba(245,251,255,.92)';ctx.fill()}
  for(let i=0;i<Math.min(200,hail.length);i++){const p=hail[i];ctx.beginPath();ctx.arc(p.x,p.y,(p.size||2)+1,0,Math.PI*2);ctx.fillStyle='#d9f3ff';ctx.fill()}
  for(const p of world.vapor||[]){ctx.beginPath();ctx.arc(p.x,p.y,p.size||3,0,Math.PI*2);ctx.fillStyle='rgba(228,248,251,.2)';ctx.fill()}
  for(const p of world.fog||[]){ctx.beginPath();ctx.ellipse(p.x,p.y,110*(p.scale||1),20*(p.scale||1),0,0,Math.PI*2);ctx.fillStyle='rgba(220,236,242,'+(p.alpha||.12)+')';ctx.fill()}
  for(const p of world.lightnings||[]){ctx.beginPath();ctx.moveTo(p.x,p.y);let x=p.x,y=p.y;for(let i=0;i<6;i++){x+=Math.sin(i*13+p.x)*16;y+=18;ctx.lineTo(x,y)}ctx.strokeStyle='rgba(255,255,255,.95)';ctx.lineWidth=2.5;ctx.stroke()}
  for(const p of world.debris||[]){ctx.beginPath();ctx.arc(p.x,p.y,p.size||2,0,Math.PI*2);ctx.fillStyle='#e7f2f5';ctx.fill()}
 }
 function drawSynoptic(){
  if(world.synopticVisible===false)return;
  for(const center of world.synoptic?.centers||[]){const color=center.type==='low'?'rgba(103,191,255,.7)':'rgba(255,192,109,.7)';ctx.strokeStyle=color;ctx.lineWidth=1.2;for(let ring=1;ring<=4;ring++){ctx.beginPath();ctx.ellipse(center.x,center.y,center.radius*ring*.23,center.radius*ring*.15,0,0,Math.PI*2);ctx.stroke()}ctx.fillStyle=color;ctx.font='bold 17px sans-serif';ctx.fillText(center.type==='low'?'L':'H',center.x-5,center.y+6)}
 }
 function drawFronts(){
  for(const front of world.weatherSystems?.fronts||[]){const x=clamp(front.x,0,width);ctx.strokeStyle=front.type==='cold'?'rgba(75,177,255,.82)':front.type==='warm'?'rgba(255,154,103,.82)':front.type==='occluded'?'rgba(182,154,255,.82)':'rgba(195,140,255,.82)';ctx.lineWidth=2+front.strength*1.5;ctx.beginPath();ctx.moveTo(x,8);ctx.lineTo(x,height*.76);ctx.stroke();for(let y=34;y<height*.7;y+=34){ctx.beginPath();if(front.type==='cold'){ctx.moveTo(x-7,y+6);ctx.lineTo(x,y);ctx.lineTo(x+7,y+6)}else{ctx.arc(x,y,5,0,Math.PI*2)}ctx.stroke()}}
 }
 function render(){
  ctx.clearRect(0,0,width,height);drawSky();ctx.save();ctx.translate(-cameraX,0);drawWater();drawTerrain();drawTerrainDetails();drawClouds();drawParticles();drawFronts();drawSynoptic();
  if(world.wind>16){ctx.strokeStyle='rgba(230,247,252,.23)';ctx.lineWidth=1;for(let i=0;i<18;i++){const x=(i*83+world.simSeconds*world.wind*.18)%worldWidth,y=(i*47)%Math.max(1,height*.7);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18+world.wind*.25,y+Math.sin(world.windDirection)*5);ctx.stroke()}}ctx.restore();
 }
 function loop(now){
  if(disposed)return;
  const deltaMS=last?Math.min(50,now-last):16.67;last=now;
  for(const callback of tickerCallbacks)callback({deltaMS,deltaTime:deltaMS/16.6667});
  raf=requestAnimationFrame(loop);
 }
 const ticker={add(callback){tickerCallbacks.push(callback)},get deltaMS(){return last?16.67:16.67}};
 const app={ticker,renderer:{type:'Canvas2D fallback'},canvas};
 canvas.addEventListener('pointerdown',event=>{const rect=canvas.getBoundingClientRect();onTap?.((event.clientX-rect.left)+cameraX,(event.clientY-rect.top)/rect.height*height)});
 if('ResizeObserver'in window){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host)}else window.addEventListener('resize',resize);
 resize();world.clouds=mapSeedClouds(world.map,worldWidth,height);render();raf=requestAnimationFrame(loop);
 function panBy(delta){cameraX=clamp(cameraX+delta,0,Math.max(0,worldWidth-width));return cameraX}
 function panTo(x){cameraX=clamp(x,0,Math.max(0,worldWidth-width));return cameraX}
 return {app,render,resize,panBy,panTo,get cameraX(){return cameraX},get viewportWidth(){return width},dispose(){disposed=true;cancelAnimationFrame(raf);resizeObserver?.disconnect();window.removeEventListener('resize',resize);canvas.remove();},get rendererName(){return 'Canvas2D fallback'}};
}
