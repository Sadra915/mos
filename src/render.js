let PIXI=null;
try{PIXI=await import('https://cdn.jsdelivr.net/npm/pixi.js@8.24.0/dist/pixi.mjs');}
catch(error){console.warn('PixiJS unavailable, using local Canvas2D renderer:',error);}
import {MAPS,CLOUDS,terrainY,mapSeedClouds} from './maps.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const colors={ice:0xe9f7ff,deep:0x193b50,cloud:0xeaf4f8};
function gradientTexture(){
 const el=document.createElement('canvas');el.width=16;el.height=512;const cx=el.getContext('2d');const g=cx.createLinearGradient(0,0,0,512);
 g.addColorStop(0,'#386f9c');g.addColorStop(.42,'#78aeca');g.addColorStop(.78,'#bfd9df');g.addColorStop(1,'#e1e4dc');cx.fillStyle=g;cx.fillRect(0,0,16,512);return PIXI.Texture.from(el);
}
function makeShader(PIXI,kind){
 try{
  if(kind==='sky')return PIXI.Filter.from({gl:{fragment:`
   in vec2 vTextureCoord; out vec4 finalColor; uniform sampler2D uTexture;
   uniform float uTime; uniform float uHaze; uniform float uStorm; uniform float uSunset; uniform float uAurora; uniform float uThermal; uniform float uNoir;
   void main(){vec2 uv=vTextureCoord;vec4 base=texture(uTexture,uv);
    float horizon=smoothstep(.15,.92,uv.y);float clouds=sin(uv.x*11.0+uTime*.015)*sin(uv.y*8.0-uTime*.008);
    vec3 haze=mix(vec3(.58,.73,.79),vec3(.39,.48,.59),uStorm);
    base.rgb=mix(base.rgb,haze,clamp(uHaze*horizon+max(0.0,clouds)*.025,0.0,.62));
    vec3 sunset=vec3(1.0,.43,.22);base.rgb=mix(base.rgb,sunset,uSunset*horizon*.38);
    float wave=sin(uv.x*17.0+uTime*.015)*.5+.5;vec3 aurora=vec3(.12,.95,.63)*smoothstep(.72,.98,wave)*uAurora*(1.0-uv.y);base.rgb+=aurora*.48;vec3 thermal=mix(vec3(.05,.18,.72),vec3(.95,.29,.12),uv.y);base.rgb=mix(base.rgb,thermal,uThermal*.52);float lum=dot(base.rgb,vec3(.299,.587,.114));base.rgb=mix(base.rgb,vec3(lum),uNoir);base.rgb*=1.0-uStorm*.18;finalColor=base;}
  `},resources:{skyUniforms:{uTime:{value:0,type:'f32'},uHaze:{value:.18,type:'f32'},uStorm:{value:0,type:'f32'},uSunset:{value:0,type:'f32'},uAurora:{value:0,type:'f32'},uThermal:{value:0,type:'f32'},uNoir:{value:0,type:'f32'}}}});
  return PIXI.Filter.from({gl:{fragment:`
   in vec2 vTextureCoord; out vec4 finalColor; uniform sampler2D uTexture;
   uniform float uTime; uniform float uWaveAmp; uniform float uWaveFreq;
   void main(){vec2 uv=vTextureCoord;uv.y+=sin(uv.x*uWaveFreq+uTime)*uWaveAmp;
    uv.y+=sin(uv.x*uWaveFreq*.43-uTime*.7)*uWaveAmp*.45;
    vec4 c=texture(uTexture,uv);c.rgb=mix(c.rgb,vec3(.35,.68,.77),.08);finalColor=c;}
  `},resources:{waterUniforms:{uTime:{value:0,type:'f32'},uWaveAmp:{value:.0018,type:'f32'},uWaveFreq:{value:34,type:'f32'}}}});
 }catch(err){console.warn('Atmos shader fallback:',err);return null;}
}
function seededRand(seed){let x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x)}
async function createPixiScene(host,world,onTap){
 const app=new PIXI.Application();
 await app.init({resizeTo:host,antialias:true,autoDensity:true,resolution:Math.min(devicePixelRatio||1,1.5),backgroundAlpha:0,preference:['webgl','canvas'],powerPreference:'high-performance',hello:false,roundPixels:false});
 const old=host.querySelector('#world');if(old)old.replaceWith(app.canvas);else host.appendChild(app.canvas);app.canvas.id='world';app.canvas.setAttribute('aria-label','جهان دوبعدی شبیه‌سازی آب‌وهوا');
 const viewportWidth=app.screen.width;
 world.width=Math.max(world.width,viewportWidth*3);
 world.clouds=mapSeedClouds(world.map,world.width,app.screen.height);
 app.stage.sortableChildren=true;app.stage.eventMode='static';app.stage.hitArea=app.screen;
 const layers={sky:new PIXI.Container(),rays:new PIXI.Container(),mountains:new PIXI.Container(),water:new PIXI.Container(),terrain:new PIXI.Container(),surfaceWater:new PIXI.Container(),snow:new PIXI.Container(),shadows:new PIXI.Container(),clouds:new PIXI.Container(),fog:new PIXI.Container(),precip:new PIXI.Container(),fx:new PIXI.Container(),vapor:new PIXI.Container()};
 Object.entries(layers).forEach(([k,v],i)=>{v.zIndex=i;app.stage.addChild(v)});
 const skySprite=new PIXI.Sprite(gradientTexture());layers.sky.addChild(skySprite);const skyFilter=makeShader(PIXI,'sky');if(skyFilter)skySprite.filters=[skyFilter];
 const waterFilter=makeShader(PIXI,'water');if(waterFilter)layers.water.filters=[waterFilter];
 let cloudNodes=new Map(),W=world.width,H=app.screen.height,frame=0,terrainGraphics=null,snowGraphics=null,waterGraphics=null,hydrologyGraphics=null,lastQuality='medium',cameraX=0;
 function applyCamera(){cameraX=clamp(cameraX,0,Math.max(0,world.width-app.screen.width));for(const layer of Object.values(layers))layer.x=-cameraX;}
 const fogBlur=new PIXI.BlurFilter({strength:12,quality:2});layers.fog.filters=[fogBlur];
 const sunGlow=new PIXI.Graphics();layers.rays.addChild(sunGlow);
 const sun=new PIXI.Graphics();layers.rays.addChild(sun);
 const precip=new PIXI.Graphics();layers.precip.addChild(precip);
 const vapor=new PIXI.Graphics();layers.vapor.addChild(vapor);const fogGraphic=new PIXI.Graphics();layers.fog.addChild(fogGraphic);
 const fx=new PIXI.Graphics();layers.fx.addChild(fx);
 let filterPreset='cinematic';
 function resize(){
  W=world.width;H=app.screen.height;world.height=H;
  skySprite.width=W;skySprite.height=H;app.stage.hitArea=app.screen;applyCamera();
  rebuildMap();
 }
 function rebuildMap(){
  layers.mountains.removeChildren();layers.water.removeChildren();layers.surfaceWater.removeChildren();layers.terrain.removeChildren();layers.snow.removeChildren();layers.shadows.removeChildren();layers.rays.removeChildren();layers.rays.addChild(sunGlow,sun);
  const map=MAPS[world.map]||MAPS.alpine;
  // Distant mountain silhouettes
  const back=new PIXI.Graphics();back.moveTo(0,H*.74);for(let x=0;x<=W;x+=8){let y;if(map.type==='volcanic')y=H*(.63-.23*Math.exp(-(((x/W-.55)*7)**2)));else if(map.type==='desert')y=H*(.69+.018*Math.sin(x*.012));else y=H*(.64-.12*Math.sin(x/W*Math.PI*2+.4)-.05*Math.sin(x*.025));back.lineTo(x,y)}back.lineTo(W,H);back.lineTo(0,H);back.closePath().fill({color:['desert','canyon','badlands'].includes(map.type)?0x97795d:['arctic','glacier','fjord'].includes(map.type)?0x8ca7b7:map.type==='wetland'?0x557c70:0x5c8293,alpha:.72});layers.mountains.addChild(back);
  if(map.type==='volcanic'){const smoke=new PIXI.Graphics();smoke.circle(W*.55,H*.34,18).fill({color:0x56606b,alpha:.18});layers.mountains.addChild(smoke)}
  // Water body
  waterGraphics=new PIXI.Graphics();
  if(map.water==='ocean'||map.water==='seaice'){let y=H*.84;waterGraphics.rect(0,y,W,H-y).fill({color:map.water==='seaice'?0xa9d0d9:0x216d91,alpha:map.water==='seaice'?.78:.96});for(let i=0;i<18;i++){let yy=y+10+i*7;waterGraphics.moveTo(0,yy).quadraticCurveTo(W*.4,yy-5,W,yy+2).stroke({color:0xa8e5ee,alpha:.13,width:1.5})}}
  else if(map.water==='lake'){let ly=H*(.82-world.lakeLevel*.08);waterGraphics.ellipse(W*.52,ly,W*.22,H*.035).fill({color:0x176b89,alpha:.95});waterGraphics.ellipse(W*.52,ly-2,W*.18,H*.015).fill({color:0x7ad4df,alpha:.22})}
  else if(map.water==='river'){waterGraphics.moveTo(W*.06,H*.93).bezierCurveTo(W*.3,H*.82,W*.55,H*.98,W*.8,H*.86).stroke({color:0x318eaa,width:10,alpha:.8});waterGraphics.moveTo(W*.06,H*.93).bezierCurveTo(W*.3,H*.82,W*.55,H*.98,W*.8,H*.86).stroke({color:0xa4e4e6,width:2,alpha:.42})}
  layers.water.addChild(waterGraphics);layers.water.zIndex=map.water==='lake'?4.5:3;hydrologyGraphics=new PIXI.Graphics();layers.surfaceWater.addChild(hydrologyGraphics);
  // Terrain body
  terrainGraphics=new PIXI.Graphics();terrainGraphics.moveTo(0,H);for(let x=0;x<=W;x+=4)terrainGraphics.lineTo(x,terrainY(x,W,H,world.map));terrainGraphics.lineTo(W,H);terrainGraphics.closePath().fill({color:['desert','canyon','badlands'].includes(map.type)?0xb58a5d:['arctic','glacier','fjord'].includes(map.type)?0x829eaa:map.type==='volcanic'?0x43565a:map.type==='wetland'?0x536e59:map.type==='savanna'||map.type==='steppe'?0x8b8b59:0x425f55});
  if(map.type!=='desert'&&map.type!=='coast'){
   terrainGraphics.moveTo(W*.7,H*.39).lineTo(W*.64,H*.55).lineTo(W*.7,H*.51).lineTo(W*.75,H*.58).closePath().fill({color:0xe3eff1});
   terrainGraphics.moveTo(W*.7,H*.39).lineTo(W*.67,H*.49).lineTo(W*.7,H*.46).lineTo(W*.73,H*.53).closePath().fill({color:0xffffff,alpha:.7});
  }
  if(map.type==='desert'){for(let i=0;i<12;i++){let x=i*W/11;terrainGraphics.moveTo(x,H*.86).quadraticCurveTo(x+W*.04,H*.81,x+W*.08,H*.86).stroke({color:0xe1b77b,alpha:.34,width:3})}}
  if(map.type==='forest'||map.type==='alpine'){for(let i=0;i<Math.floor(W/25);i++){let x=i*25+8,y=terrainY(x,W,H,world.map),r=10+seededRand(i+7)*14;terrainGraphics.moveTo(x,y-r).lineTo(x-r*.55,y+4).lineTo(x+r*.55,y+4).closePath().fill({color:0x173f3b});terrainGraphics.moveTo(x,y-r).lineTo(x-r*.16,y-r*.38).lineTo(x+r*.2,y-r*.42).closePath().fill({color:0xb8d6d0,alpha:.55})}}
  layers.terrain.addChild(terrainGraphics);
  snowGraphics=new PIXI.Graphics();layers.snow.addChild(snowGraphics);
  if(world.groundSnow!==undefined)drawSnow();
  if(skyFilter){skySprite.filters=[skyFilter]}
 }
 function drawHydrology(){
  if(!hydrologyGraphics||!world.hydrology?.surface)return;
  hydrologyGraphics.clear();
  const values=world.hydrology.surface,n=values.length;
  for(let i=0;i<n;i++){
   const depth=values[i];if(depth<.012)continue;
   const x=i/n*W,base=terrainY(x,W,H,world.map),width=W/n+1;
   const alpha=Math.min(.62,.12+depth*.55);
   hydrologyGraphics.ellipse(x+width*.5,base-1,width*.58,Math.min(8,2+depth*7)).fill({color:0x45b9d1,alpha});
   if(depth>.22)hydrologyGraphics.moveTo(x,base-2).lineTo(x+width,base-2).stroke({color:0xa6edf3,alpha:alpha*.5,width:1});
  }
 }
 function drawSnow(){
  if(!snowGraphics)return;snowGraphics.clear();
  snowGraphics.moveTo(0,terrainY(0,W,H,world.map)-world.snowpack[0]*.45);
  for(let i=1;i<world.snowpack.length;i++){let x=i/(world.snowpack.length-1)*W;snowGraphics.lineTo(x,terrainY(x,W,H,world.map)-world.snowpack[i]*.45)}
  for(let i=world.snowpack.length-1;i>=0;i--){let x=i/(world.snowpack.length-1)*W;snowGraphics.lineTo(x,terrainY(x,W,H,world.map)+2)}snowGraphics.closePath().fill({color:0xeaf6ff,alpha:.96});
  // snow caps and wind-carved ridges
  for(let i=0;i<world.snowpack.length;i+=7){let x=i/(world.snowpack.length-1)*W,y=terrainY(x,W,H,world.map)-world.snowpack[i]*.45;snowGraphics.moveTo(x,y).lineTo(x+18,y-2).stroke({color:0xffffff,alpha:.32,width:2})}
 }
 function addCloudNode(cloud){
  const root=new PIXI.Container();root.x=cloud.x;root.y=cloud.y;root.zIndex=cloud.y;root.alpha=1;
  const shadow=new PIXI.Graphics(),body=new PIXI.Graphics(),glow=new PIXI.Graphics(),groundShadow=new PIXI.Graphics();const def=CLOUDS[cloud.type]||CLOUDS.cumulus;const scale=cloud.scale||def.scale;
  if(def.kind==='streak'||cloud.type==='cirrus'){
   for(let i=0;i<9;i++){let y=seededRand(i+cloud.seed)*20-10;body.moveTo(-70+i*11,y).quadraticCurveTo(-10+i*8,y-7,75+i*8,y-14).stroke({color:0xf5fbff,alpha:.18+seededRand(i+9)*.22,width:2+seededRand(i+19)*5})}
  }else if(def.kind==='layer'){
   for(let i=0;i<8;i++){let x=-80+i*22;shadow.ellipse(x+3,8+i%2*4,55,18).fill({color:0x596f81,alpha:.16});body.ellipse(x,0+i%2*4,58,18).fill({color:0xb9cbd3,alpha:.7})}
   body.ellipse(0,7,92,19).fill({color:0xe7eef0,alpha:.68});
  }else if(def.kind==='tower'){
   for(let i=0;i<9;i++){let x=-36+seededRand(i+cloud.seed)*80,y=18-i*12,r=22+seededRand(i+2)*18;shadow.ellipse(x+5,y+5,r,r*1.03).fill({color:0x354c63,alpha:.29});body.ellipse(x,y,r,r*1.02).fill({color:i<3?0xb7c9d4:0x8fa5b7,alpha:.88})}
   body.ellipse(0,-62,68,22).fill({color:0xe0e9ed,alpha:.87});body.ellipse(45,-56,58,16).fill({color:0xe3edf1,alpha:.7});
  }else{
   const count=8+Math.round((world.detail||3)*2);for(let i=0;i<count;i++){let x=(seededRand(i+cloud.seed)-.5)*135,y=(seededRand(i+cloud.seed*2)-.5)*42,r=18+seededRand(i+8)*24;shadow.ellipse(x+5,y+7,r*1.1,r*.82).fill({color:0x40596e,alpha:.22});body.ellipse(x,y,r*1.12,r*.84).fill({color:0xb7c9d3,alpha:.78});glow.ellipse(x-5,y-7,r*.65,r*.35).fill({color:0xffffff,alpha:(world.vol||75)/100*.22})}
  }
  root.addChild(shadow,body,glow);root.scale.set(scale);root.alpha=def.opacity;root.filters=cloud.type==='fog'?[new PIXI.BlurFilter({strength:8,quality:2})]:null;
  groundShadow.ellipse(0,0,76*scale,10*scale).fill({color:0x263d4c,alpha:.28});layers.shadows.addChild(groundShadow);
  layers.clouds.addChild(root);cloudNodes.set(cloud.id,{root,shadow,body,glow,groundShadow,type:cloud.type});
 }
 function syncClouds(){
  const ids=new Set(world.clouds.map(x=>x.id));
  for(const [id,node] of cloudNodes){if(!ids.has(id)){node.root.destroy({children:true});node.groundShadow.destroy();cloudNodes.delete(id)}}
  for(const cloud of world.clouds){let node=cloudNodes.get(cloud.id);if(!node){addCloudNode(cloud);node=cloudNodes.get(cloud.id)}node.root.x=cloud.x;node.root.y=cloud.y;node.root.zIndex=cloud.y;node.root.alpha=(CLOUDS[cloud.type]||CLOUDS.cumulus).opacity*clamp(.42+cloud.moisture*.24+(cloud.opticalDepth||0)*.22,0.35,1);node.root.scale.set((cloud.scale||1)*(1+clamp(cloud.updraft||0,0,2)*.035));node.body.tint=(cloud.iceWater||0)>(cloud.water||0)*.8?0xe4f1ff:cloud.type==='cumulonimbus'?0xd5e0e9:0xffffff;node.root.rotation=cloud.type==='cirrus'?.035:0;node.groundShadow.x=cloud.x+24;node.groundShadow.y=terrainY(clamp(cloud.x,0,W),W,H,world.map)+2;node.groundShadow.alpha=world.cloudShadows===false?0:(world.shadows||65)/100*.58;node.glow.alpha=world.cloudGlow===false?0:1;}
 }
 function drawSnowAndParticles(){
  precip.clear();const factor=world.quality==='low'?.35:world.quality==='high'?1:.68;const rainMax=Math.floor(900*factor),flakeMax=Math.floor(900*factor),hailMax=Math.floor(200*factor);
  for(let i=0;i<Math.min(rainMax,world.drops.length);i++){let p=world.drops[i];precip.moveTo(p.x,p.y).lineTo(p.x-p.vx*2,p.y-9).stroke({color:0xc2ecff,alpha:.48*(world.precipFX||80)/100,width:1.15})}
  for(let i=0;i<Math.min(flakeMax,world.flakes.length);i++){let p=world.flakes[i];precip.circle(p.x,p.y,p.size).fill({color:0xf4fbff,alpha:.91})}
  for(let i=0;i<Math.min(hailMax,world.hail.length);i++){let p=world.hail[i];precip.circle(p.x,p.y,p.size+1).fill({color:0xcaf0ff,alpha:.9});precip.circle(p.x-1,p.y-1,Math.max(1,p.size*.35)).fill({color:0xffffff,alpha:.75})}
  for(let p of world.debris){precip.circle(p.x,p.y,p.size).fill({color:0xf0f7fb,alpha:.86})}
  vapor.clear();if(world.vaporFX!==false)for(let p of world.vapor){vapor.circle(p.x,p.y,p.size).fill({color:0xe4f8fb,alpha:.18})}
  fogGraphic.clear();for(let p of world.fog){fogGraphic.ellipse(p.x,p.y,110*p.scale,20*p.scale).fill({color:0xd9e9ee,alpha:p.alpha})}
  fx.clear();
  if(world.synopticVisible!==false)for(const center of world.synoptic?.centers||[]){const col=center.type==='low'?0x67bfff:0xffc06d;for(let ring=1;ring<=4;ring++)fx.circle(center.x,center.y,center.radius*ring*.23).stroke({color:col,alpha:.12+center.strength/110,width:1.2});fx.circle(center.x,center.y,6).fill({color:col,alpha:.9});}
  for(const front of world.weatherSystems?.fronts||[]){const x=clamp(front.x,0,W),color=front.type==='cold'?0x59bfff:front.type==='warm'?0xffa06e:front.type==='occluded'?0xb69aff:0xc38cff;fx.moveTo(x,8).lineTo(x,H*.76).stroke({color,alpha:.35+front.strength*.55,width:2+front.strength*1.5});for(let y=34;y<H*.7;y+=34){if(front.type==='cold'){fx.moveTo(x-7,y+6).lineTo(x,y).lineTo(x+7,y+6).closePath().fill({color,alpha:.9})}else if(front.type==='warm'){fx.circle(x,y,5).fill({color,alpha:.9})}else{fx.moveTo(x-7,y+6).lineTo(x,y).lineTo(x+7,y+6).closePath().fill({color,alpha:.8});fx.circle(x,y+15,4).fill({color,alpha:.8})}}}
  if(world.wind>16){const dir=world.windDirection||0,len=12+world.wind*.33;for(let i=0;i<18;i++){let x=seededRand(i+world.clock*2)*W,y=seededRand(i+46)*H*.72,dx=Math.cos(dir)*len,dy=Math.sin(dir)*len;fx.moveTo(x,y).lineTo(x+dx,y+dy).stroke({color:0xe1f6fb,alpha:Math.min(.34,world.wind/380),width:1.1});fx.moveTo(x+dx,y+dy).lineTo(x+dx-Math.cos(dir-.5)*5,y+dy-Math.sin(dir-.5)*5).stroke({color:0xe1f6fb,alpha:Math.min(.34,world.wind/380),width:1});}}
  if(world.temperature>26&&world.map==='desert'){for(let i=0;i<12;i++){let x=seededRand(i+world.simSeconds*.1)*W,y=H*(.68+seededRand(i+15)*.15);fx.moveTo(x,y).quadraticCurveTo(x+14,y-5,x+27,y).stroke({color:0xf8d5a5,alpha:.11,width:2})}}
  for(let p of world.lightnings){fx.moveTo(p.x,p.y);let x=p.x,y=p.y;for(let i=0;i<6;i++){x+=(seededRand(i+p.x)-.5)*34;y+=16+seededRand(i+10)*19;fx.lineTo(x,y)}fx.stroke({color:0xffffff,alpha:.9,width:2.4})}
  for(let p of world.volcanicAsh){fx.circle(p.x,p.y,2).fill({color:0x53575a,alpha:.48})}
 }
 function drawLighting(time){
  sunGlow.clear();sun.clear();const day=Math.max(0,Math.sin((time-6)/12*Math.PI));const sx=W*(.76-.12*Math.cos(time/24*Math.PI*2)),sy=H*(.16+.2*(1-day));const rr=Math.min(W,H)*.27;
  sunGlow.circle(sx,sy,rr).fill({color:0xffe6a1,alpha:.025+day*(world.bloom||45)/100*.09});sunGlow.circle(sx,sy,rr*.55).fill({color:0xfff0c4,alpha:(world.bloom||45)/100*.07});if(world.sunRays!==false&&day>.12){for(let i=-5;i<=5;i++){sunGlow.moveTo(sx,sy).lineTo(sx+i*W*.12,H*.9).lineTo(sx+(i+.22)*W*.12,H*.9).closePath().fill({color:0xfff0cf,alpha:day*(world.bloom||45)/100*.012})}}
  sun.circle(sx,sy,Math.max(6,Math.min(W,H)*.025)).fill({color:day>.1?0xffefc6:0xd9e8ff,alpha:.96});
  if(day<.08){for(let i=0;i<36;i++){let x=seededRand(i+14)*W,y=seededRand(i+72)*H*.6;sunGlow.circle(x,y,1+seededRand(i+99)*1.3).fill({color:0xffffff,alpha:.35+seededRand(i+33)*.45})}}
  if(skyFilter){const u=skyFilter.resources.skyUniforms.uniforms;u.uTime=time*60;u.uHaze=world.humidity/220;u.uStorm=world.pressure<990?Math.min(.8,(990-world.pressure)/60):0;u.uSunset=world.shader==='sunset'?0.85:clamp(1-Math.abs(time-18)/3,0,1)*.7;u.uAurora=world.shader==='aurora'?1:0;u.uThermal=world.shader==='thermal'?1:0;u.uNoir=world.shader==='noir'?1:0;if(world.shader==='storm')u.uStorm=Math.max(u.uStorm,.7);}
  if(waterFilter){const u=waterFilter.resources.waterUniforms.uniforms;u.uTime=time*45;u.uWaveAmp=.001+world.wind*.000018;u.uWaveFreq=24+world.wind*.12;}
 }
 function render(worldState){
  if(worldState.map!==currentMap){currentMap=worldState.map;rebuildMap();cloudNodes.forEach(n=>{n.root.destroy({children:true});n.groundShadow.destroy()});cloudNodes.clear()}
  if(world.quality!==lastQuality){lastQuality=world.quality;app.ticker.maxFPS=lastQuality==='low'?30:60;fogBlur.strength=lastQuality==='low'?5:lastQuality==='high'?16:10;}syncClouds();drawSnowAndParticles();drawLighting(worldState.clock);
  if(frame++%8===0){drawSnow();drawHydrology();}if(frame%20===0&&world.map==='lake'){waterGraphics.clear();let ly=H*(.82-world.lakeLevel*.08);waterGraphics.ellipse(W*.52,ly,W*.22,H*.035).fill({color:0x176b89,alpha:.95});waterGraphics.ellipse(W*.52,ly-2,W*.18,H*.015).fill({color:0x7ad4df,alpha:.22})}
  if(frame%180===0){const fps=app.ticker.FPS;const el=document.querySelector('#fpsReadout');if(el)el.textContent=Math.round(fps)+' FPS'}
 }
 let currentMap=world.map;resize();app.stage.on('pointerdown',e=>{const p=e.global;onTap?.(p.x+cameraX,p.y)});app.ticker.maxFPS=60;app.ticker.minFPS=24;
 return {app,render,resize,panBy(delta){cameraX+=delta;applyCamera();return cameraX},panTo(x){cameraX=x;applyCamera();return cameraX},get cameraX(){return cameraX},get viewportWidth(){return app.screen.width},dispose(){app.destroy(true,{children:true})},get rendererName(){return app.renderer.type||'WebGL'}};
}

export async function createScene(host,world,onTap){
 if(!PIXI){const {createCanvasScene}=await import('./canvas-fallback.js');return createCanvasScene(host,world,onTap);}
 try{return await createPixiScene(host,world,onTap)}
 catch(error){
  console.warn('PixiJS initialization failed; switching to Canvas2D:',error);
  const {createCanvasScene}=await import('./canvas-fallback.js');
  return createCanvasScene(host,world,onTap);
 }
}
