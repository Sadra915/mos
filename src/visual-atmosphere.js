import {terrainY,MAPS} from './maps.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const cloudCache=new Map();
const terrainCache=new Map();
const hash=(n,s)=>{const x=Math.sin(n*127.1+s*311.7)*43758.5453;return x-Math.floor(x)};

/** Procedural, deterministic surface art inspired by layered terrain shading and material maps. */
export function createTerrainCanvas({map='alpine',width=1200,height=500,seed=1}={}){
 const key=map+':'+Math.ceil(width)+'x'+Math.ceil(height)+':'+seed;if(terrainCache.has(key))return terrainCache.get(key);
 const canvas=document.createElement('canvas');canvas.width=Math.max(2,Math.ceil(width));canvas.height=Math.max(2,Math.ceil(height));
 const c=canvas.getContext('2d');if(!c)return canvas;
 const def=MAPS[map]||MAPS.alpine;
 const palette=({desert:['#806044','#c49a68','#e5c28c'],canyon:['#673f35','#a86d50','#d39a6e'],badlands:['#694a3e','#a97d61','#d2a27d'],arctic:['#536b78','#91aeb9','#e2f0f3'],glacier:['#526f82','#9fc6d7','#f2fbff'],fjord:['#455f70','#88aab7','#e7f2f4'],volcanic:['#303c40','#596a68','#a0a49a'],wetland:['#334e43','#637e58','#a5aa78'],savanna:['#6d6940','#a69b58','#d5c27b'],steppe:['#5c6048','#92936b','#c4b989']})[def.type]||['#304d45','#63816a','#b5c29a'];
 const grad=c.createLinearGradient(0,height*.55,0,height);grad.addColorStop(0,palette[2]);grad.addColorStop(.28,palette[1]);grad.addColorStop(1,palette[0]);
 c.beginPath();c.moveTo(0,height);
 for(let x=0;x<=width;x+=2)c.lineTo(x,terrainY(x,width,height,map));
 c.lineTo(width,height);c.closePath();c.fillStyle=grad;c.fill();
 // Slope lighting and erosion contours
 for(let x=0;x<width;x+=3){
  const y=terrainY(x,width,height,map),prev=terrainY(Math.max(0,x-3),width,height,map),next=terrainY(Math.min(width,x+3),width,height,map);
  const slope=(next-prev)/6,light=clamp(.5-slope*.9,.12,.92);
  c.strokeStyle=light>.5?'rgba(239,235,207,'+(light-.5)*.24+')':'rgba(12,28,30,'+(.5-light)*.42+')';
  c.lineWidth=2;c.beginPath();c.moveTo(x,y);c.lineTo(x+3,y+3);c.stroke();
 }
 // Material-specific micro texture, deterministic and stable between frames.
 const count=Math.floor(width*height/210);
 for(let i=0;i<count;i++){
  const x=hash(i+1,seed)*width,y=hash(i+71,seed+3)*height;
  if(y<terrainY(x,width,height,map))continue;
  const r=.35+hash(i+151,seed)*1.8;
  c.fillStyle=hash(i+211,seed)>.5?'rgba(245,231,197,.12)':'rgba(13,27,25,.16)';
  c.beginPath();c.ellipse(x,y,r*1.7,r,hash(i+17,seed),0,Math.PI*2);c.fill();
 }
 if(['desert','canyon','badlands'].includes(def.type)){
  for(let i=0;i<Math.floor(width/22);i++){const x=i*22+hash(i,seed)*16,y=terrainY(x,width,height,map);c.strokeStyle='rgba(75,43,33,.25)';c.lineWidth=1+hash(i,seed+4)*2;c.beginPath();c.moveTo(x,y+5);c.quadraticCurveTo(x+10,y+12,x+20,y+7);c.stroke()}
 }
 if(['forest','tropical','wetland','savanna'].includes(def.type)){
  const spacing=def.type==='tropical'?13:21;
  for(let x=7;x<width;x+=spacing){const y=terrainY(x,width,height,map),h=7+hash(x,seed)*15;
   c.fillStyle=def.type==='savanna'?'rgba(44,63,34,.78)':'rgba(17,52,43,.86)';
   if(def.type==='savanna'){c.strokeStyle='rgba(46,66,34,.8)';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y);c.lineTo(x+hash(x,seed+2)*5-2,y-h);c.stroke();c.beginPath();c.ellipse(x,y-h,5,2,0,0,Math.PI*2);c.fill()}
   else{c.beginPath();c.moveTo(x,y-h);c.lineTo(x-h*.45,y+1);c.lineTo(x+h*.45,y+1);c.closePath();c.fill();c.fillStyle='rgba(151,187,144,.2)';c.fillRect(x-1,y-h*.65,1, h*.5)}
  }
 }
 // Atmospheric depth at distant ridge and a soft contact shadow at the foot.
 const haze=c.createLinearGradient(0,height*.45,0,height*.88);haze.addColorStop(0,'rgba(214,231,232,.02)');haze.addColorStop(1,'rgba(14,32,35,.23)');
 c.fillStyle=haze;c.fillRect(0,height*.45,width,height*.43);
 terrainCache.set(key,canvas);return canvas;
}

/** Soft multi-lobe cloud volume with lit rims, cool undersides and subtle internal density. */
export function createCloudCanvas(kind='cumulus',seed=1){
 const key=kind+':'+Math.round((seed||0)*4);if(cloudCache.has(key))return cloudCache.get(key);
 const canvas=document.createElement('canvas');canvas.width=360;canvas.height=190;
 const c=canvas.getContext('2d');if(!c)return canvas;
 const tower=kind==='cumulonimbus',layer=['stratus','nimbostratus'].includes(kind),cirrus=kind==='cirrus';
 c.save();c.translate(180,105);
 if(cirrus){
  for(let i=0;i<12;i++){const y=-30+i*5;c.strokeStyle='rgba(246,251,255,'+(.12+(i%4)*.035)+')';c.lineWidth=2+(i%3);c.beginPath();c.moveTo(-165+i*4,y+8);c.bezierCurveTo(-75,y-22,50,y+5,168-i*3,y-24);c.stroke()}
 }else{
  const lobes=layer?10:tower?15:13;
  for(let i=0;i<lobes;i++){
   const x=layer?-165+i*36:(hash(i+1,seed)-.5)*(tower?135:245);
   const y=layer?8+(i%2)*3:(hash(i+19,seed)-.5)*(tower?112:54)-(tower?12:0);
   const rx=layer?48: tower?30+hash(i+31,seed)*22:25+hash(i+31,seed)*26;
   const ry=layer?25:tower?32+hash(i+51,seed)*28:25+hash(i+51,seed)*24;
   const g=c.createRadialGradient(x-rx*.25,y-ry*.55,2,x,y,Math.max(rx,ry)*1.2);
   g.addColorStop(0,'rgba(255,255,255,.98)');g.addColorStop(.42,tower?'rgba(218,229,238,.96)':'rgba(245,250,252,.96)');
   g.addColorStop(.78,tower?'rgba(108,129,148,.94)':'rgba(174,194,207,.9)');g.addColorStop(1,'rgba(90,113,132,0)');
   c.fillStyle=g;c.beginPath();c.ellipse(x,y,rx*1.35,ry,0,0,Math.PI*2);c.fill();
  }
  // Flat, shaded cloud base creates depth instead of a row of white circles.
  const base=c.createLinearGradient(0,0,0,85);base.addColorStop(0,'rgba(205,219,229,0)');base.addColorStop(.45,'rgba(100,122,143,.2)');base.addColorStop(1,'rgba(54,73,91,.38)');
  c.fillStyle=base;c.beginPath();c.ellipse(0,26,layer?170:145,tower?52:39,0,0,Math.PI*2);c.fill();
  if(tower){
   const cap=c.createRadialGradient(0,-75,4,0,-75,105);cap.addColorStop(0,'rgba(255,255,255,.9)');cap.addColorStop(1,'rgba(232,243,250,0)');
   c.fillStyle=cap;c.beginPath();c.ellipse(0,-76,112,30,0,0,Math.PI*2);c.fill();
  }
 }
 c.restore();cloudCache.set(key,canvas);return canvas;
}

/** Deterministic rain-shaft geometry shared by WebGL and Canvas2D renderers. */
export function getRainCurtainGeometry(cloud,world,width,height,terrainAt){
 const drops=world.drops?.length||0;
 if(!drops||!['cumulonimbus','nimbostratus'].includes(cloud.type))return null;
 const scale=cloud.scale||1;
 const top=cloud.y+34*scale;
 const x=cloud.x+(world.windDirection?Math.sin(world.windDirection)*12:0);
 const ground=terrainAt(Math.max(0,Math.min(width,x)));
 const bottom=Math.min(height,ground-3);
 if(bottom-top<18)return null;
 const storm=cloud.type==='cumulonimbus';
 const strength=Math.min(1,drops/180);
 return {x,top,bottom,halfWidth:(storm?54:34)*scale,slant:Math.max(-1,Math.min(1,Math.sin(world.windDirection||0)))*(world.wind||0)*.42,alpha:Math.max(.055,Math.min(storm?.28:.18,(cloud.opticalDepth||.2)*.2+strength*(storm?.19:.11)))};
}

export function drawCloudVolume(ctx,cloud,time=0){
 const texture=createCloudCanvas(cloud.type,cloud.seed||0);
 const s=(cloud.scale||1)*(cloud.type==='cirrus'?1.1:1);
 ctx.save();ctx.globalAlpha=clamp(.56+(cloud.moisture||.5)*.24+(cloud.opticalDepth||.2)*.2,.35,1);
 ctx.translate(cloud.x,cloud.y);ctx.rotate(cloud.type==='cirrus'?.025:Math.sin(time*.0003+(cloud.seed||0))*.008);
 ctx.scale(s,s);ctx.drawImage(texture,-180,-95);ctx.restore();
}
