import {MAPS,terrainY,mapSeedClouds} from './maps.js';
import {createTerrainCanvas,createCloudCanvas,getRainCurtainGeometry} from './visual-atmosphere.js';
import {getAtmosphereLighting,getLightningFlash} from './visual-quality.js';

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
  const light=getAtmosphereLighting(world),day=light.daylight,dusk=light.dusk,storm=light.storm>.5;
  const g=ctx.createLinearGradient(0,0,0,height);
  g.addColorStop(0,storm?'#344c62':dusk?'#604e70':day?'#39729a':'#101d37');
  g.addColorStop(.52,storm?'#718b9b':dusk?'#d18478':day?'#91bdce':'#263b59');
  g.addColorStop(1,storm?'#b4c0bf':dusk?'#e7b08c':day?'#d7e1d9':'#526176');
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height);
  const haze=ctx.createLinearGradient(0,height*.48,0,height*.9);haze.addColorStop(0,'rgba(215,232,237,0)');haze.addColorStop(.55,'rgba(215,232,237,'+(light.haze*.12)+')');haze.addColorStop(1,'rgba(215,232,237,'+(light.haze*.3)+')');ctx.fillStyle=haze;ctx.fillRect(0,height*.48,width,height*.42);
  const sx=width*(.76-.12*Math.cos(world.clock/24*Math.PI*2));
  const sy=height*(.16+.2*(1-day));
  const glow=ctx.createRadialGradient(sx,sy,2,sx,sy,Math.min(width,height)*.28);
  glow.addColorStop(0,'rgba(255,239,190,.48)');glow.addColorStop(1,'rgba(255,239,190,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
   if(day<.08){for(let i=0;i<52;i++){const x=((i*173)%997)/997*width,y=((i*83)%389)/389*height*.62;ctx.fillStyle='rgba(255,255,255,'+(0.22+(i%4)*.1)+')';ctx.fillRect(x,y,1.3,1.3)}}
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
   for(let i=0;i<16;i++){const yy=y+10+i*7,phase=(world.simSeconds||0)*(.55+(world.wind||0)*.018)+i*.72,amp=2+Math.min(7,(world.wind||0)*.055);ctx.beginPath();ctx.moveTo(0,yy+Math.sin(phase)*amp);ctx.quadraticCurveTo(worldWidth*.4,yy-5+Math.sin(phase+1.4)*amp,worldWidth,yy+2+Math.sin(phase+2.6)*amp);ctx.strokeStyle='rgba(168,229,238,'+(.12+Math.min(.12,(world.wind||0)*.001))+')';ctx.lineWidth=1.1+Math.min(1.2,(world.wind||0)*.012);ctx.stroke()}
    drawWaterReflections(y);
  }else if(map.water==='lake'){
   const y=height*(.82-(world.lakeLevel||.35)*.08);ctx.beginPath();ctx.ellipse(worldWidth*.52,y,worldWidth*.22,height*.035,0,0,Math.PI*2);ctx.fillStyle='#176b89';ctx.fill();
   ctx.beginPath();ctx.ellipse(worldWidth*.52,y-2,worldWidth*.18,height*.015,0,0,Math.PI*2);ctx.fillStyle='rgba(122,212,223,.3)';ctx.fill();drawWaterReflections(y);
  }else if(map.water==='river'){
   ctx.beginPath();ctx.moveTo(worldWidth*.06,height*.93);ctx.bezierCurveTo(worldWidth*.3,height*.82,worldWidth*.55,height*.98,worldWidth*.8,height*.86);ctx.strokeStyle='#318eaa';ctx.lineWidth=10;ctx.stroke();
  }
  const surface=world.hydrology?.surface||[];
  surface.forEach((depth,i)=>{if(depth<.012)return;const x=i/surface.length*worldWidth,y=terrainY(x,worldWidth,height,world.map);ctx.beginPath();ctx.ellipse(x,y-1,worldWidth/surface.length*.58,Math.min(8,2+depth*7),0,0,Math.PI*2);ctx.fillStyle='rgba(69,185,209,'+Math.min(.62,.12+depth*.55)+')';ctx.fill()});
 }
 function drawWaterReflections(surfaceY){
  const light=getAtmosphereLighting(world);if(light.daylight<.06||world.quality==='low')return;
  const band=ctx.createLinearGradient(0,surfaceY-16,0,surfaceY+26);
  band.addColorStop(0,'rgba(255,235,190,0)');band.addColorStop(.48,'rgba(255,239,205,'+(light.sunIntensity*.12)+')');band.addColorStop(1,'rgba(255,235,190,0)');
  ctx.fillStyle=band;ctx.fillRect(0,surfaceY-16,worldWidth,42);
  for(let i=0;i<28;i++){
   const x=((i*137+Math.floor((world.simSeconds||0)*(.8+(world.wind||0)*.025)*12))%997)/997*worldWidth;
   const y=surfaceY+4+(i%7)*3;
   ctx.strokeStyle='rgba(255,244,218,'+(light.sunIntensity*(.08+(i%3)*.035))+')';ctx.lineWidth=.7+(i%2)*.6;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+8+(i%5)*4,y);ctx.stroke();
  }
 }
 function drawTerrain(){
  const map=MAPS[world.map]||MAPS.alpine;
  const texture=createTerrainCanvas({map:world.map,width:worldWidth,height:height,seed:map.seed||1});
  ctx.drawImage(texture,0,0);
  if(world.snowpack?.length){
   ctx.beginPath();
   for(let i=0;i<world.snowpack.length;i++){const x=i/(world.snowpack.length-1)*worldWidth,y=terrainY(x,worldWidth,height,world.map)-(world.snowpack[i]||0)*.45;i?ctx.lineTo(x,y):ctx.moveTo(x,y)}
   for(let i=world.snowpack.length-1;i>=0;i--){const x=i/(world.snowpack.length-1)*worldWidth;ctx.lineTo(x,terrainY(x,worldWidth,height,world.map)+2)}
   ctx.closePath();ctx.fillStyle='rgba(235,247,255,.94)';ctx.fill();
   ctx.strokeStyle='rgba(255,255,255,.65)';ctx.lineWidth=1.5;ctx.stroke();
  }
 }
 function drawCloudShadows(){
  if(world.cloudShadows===false)return;
  for(const cloud of world.clouds||[]){
   const x=cloud.x+24,y=terrainY(Math.max(0,Math.min(worldWidth,cloud.x)),worldWidth,height,world.map);
   ctx.beginPath();ctx.ellipse(x,y-1,Math.max(28,(cloud.scale||1)*82),Math.max(5,(cloud.scale||1)*13),0,0,Math.PI*2);
   ctx.fillStyle='rgba(28,48,59,'+Math.max(0,Math.min(.24,(world.shadows||65)/100*.22))+')';ctx.fill();
  }
 }
 function drawRainCurtains(){
  if(world.precipFX===0)return;
  for(const cloud of world.clouds||[]){
   const g=getRainCurtainGeometry(cloud,world,worldWidth,height,x=>terrainY(x,worldWidth,height,world.map));if(!g)continue;
   const drift=g.slant,segments=world.quality==='low'?2:4;
   for(let i=0;i<segments;i++){
    const offset=(i-(segments-1)/2)*g.halfWidth*.34,x=g.x+offset,top=g.top+Math.abs(offset)*.12;
    ctx.beginPath();ctx.moveTo(x-g.halfWidth*.12,top);ctx.lineTo(x+g.halfWidth*.12,top);ctx.lineTo(x+drift+g.halfWidth*.035,g.bottom);ctx.lineTo(x+drift-g.halfWidth*.035,g.bottom);ctx.closePath();
    ctx.fillStyle='rgba(155,205,225,'+(g.alpha*(1-i*.1)*(world.precipFX||80)/100)+')';ctx.fill();
   }
  }
 }
 function drawClouds(){
  for(const cloud of world.clouds||[]){
   const texture=createCloudCanvas(cloud.type||'cumulus',cloud.seed||0);
   const scale=cloud.scale||1;
   ctx.save();ctx.globalAlpha=clamp(.56+(cloud.moisture||.5)*.24+(cloud.opticalDepth||.2)*.2,.35,1);
   ctx.translate(cloud.x,cloud.y);ctx.rotate(cloud.type==='cirrus'?.025:Math.sin((world.simSeconds||0)*.0003+(cloud.seed||0))*.008);
   ctx.scale(scale,scale);ctx.drawImage(texture,-180,-95);ctx.restore();
  }
 }
 function drawParticles(){
  const rain=world.drops||[],snow=world.flakes||[],hail=world.hail||[];
  ctx.lineWidth=1.2;ctx.strokeStyle='rgba(194,236,255,.7)';
  for(let i=0;i<Math.min(900,rain.length);i++){const p=rain[i];ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-(p.vx||0)*2,p.y-9);ctx.stroke()}
  for(let i=0;i<Math.min(900,snow.length);i++){const p=snow[i];ctx.beginPath();ctx.arc(p.x,p.y,p.size||2,0,Math.PI*2);ctx.fillStyle='rgba(245,251,255,.92)';ctx.fill()}
  for(let i=0;i<Math.min(200,hail.length);i++){const p=hail[i];ctx.beginPath();ctx.arc(p.x,p.y,(p.size||2)+1,0,Math.PI*2);ctx.fillStyle='#d9f3ff';ctx.fill()}
  for(const p of world.vapor||[]){ctx.beginPath();ctx.arc(p.x,p.y,p.size||3,0,Math.PI*2);ctx.fillStyle='rgba(228,248,251,.2)';ctx.fill()}
  for(const p of world.fog||[]){const drift=(world.simSeconds||0)*(.12+(world.wind||0)*.004);ctx.save();ctx.translate(p.x+Math.sin(drift+p.x*.01)*9,p.y);const rx=110*(p.scale||1),ry=18*(p.scale||1);const mist=ctx.createRadialGradient(0,0,ry*.12,0,0,rx);mist.addColorStop(0,'rgba(226,240,245,'+Math.min(.22,(p.alpha||.12)*1.25)+')');mist.addColorStop(.58,'rgba(215,232,239,'+(p.alpha||.12)+')');mist.addColorStop(1,'rgba(215,232,239,0)');ctx.fillStyle=mist;ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();ctx.restore()}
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
  ctx.clearRect(0,0,width,height);drawSky();ctx.save();ctx.translate(-cameraX,0);drawWater();drawTerrain();drawCloudShadows();drawClouds();drawRainCurtains();drawParticles();drawFronts();drawSynoptic();
  if(world.wind>16){ctx.strokeStyle='rgba(230,247,252,.23)';ctx.lineWidth=1;for(let i=0;i<18;i++){const x=(i*83+world.simSeconds*world.wind*.18)%worldWidth,y=(i*47)%Math.max(1,height*.7);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+18+world.wind*.25,y+Math.sin(world.windDirection)*5);ctx.stroke()}}ctx.restore();
  const flash=getLightningFlash(world);if(flash>.015){ctx.fillStyle='rgba(232,244,255,'+(flash*.34)+')';ctx.fillRect(0,0,width,height)}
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
