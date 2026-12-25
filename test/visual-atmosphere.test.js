import test from 'node:test';
import assert from 'node:assert/strict';
import {createTerrainCanvas,createCloudCanvas,drawCloudVolume,getRainCurtainGeometry} from '../src/visual-atmosphere.js';

function mockCanvas(){
 const gradient={addColorStop(){}};
 const ctx=new Proxy({}, {get(target,key){
  if(key==='createLinearGradient'||key==='createRadialGradient')return ()=>gradient;
  if(!(key in target))target[key]=()=>{};
  return target[key];
 },set(target,key,value){target[key]=value;return true;}});
 return {width:0,height:0,getContext:()=>ctx};
}

test('procedural terrain texture is generated and cached by map dimensions',()=>{
 const previous=globalThis.document;
 globalThis.document={createElement:()=>mockCanvas()};
 try{
  const a=createTerrainCanvas({map:'alpine',width:320,height:180,seed:11});
  const b=createTerrainCanvas({map:'alpine',width:320,height:180,seed:11});
  assert.equal(a.width,320);assert.equal(a.height,180);assert.equal(a,b);
 }finally{globalThis.document=previous;}
});

test('cloud volume textures support convective, layered and cirrus types',()=>{
 const previous=globalThis.document;
 globalThis.document={createElement:()=>mockCanvas()};
 try{
  for(const kind of ['cumulus','cumulonimbus','stratus','cirrus']){
   const texture=createCloudCanvas(kind,.42);
   assert.equal(texture.width,360);assert.equal(texture.height,190);
  }
  const ctx=mockCanvas().getContext('2d');
  drawCloudVolume(ctx,{type:'cumulus',x:10,y:20,scale:1,seed:.3,moisture:.7},1200);
 }finally{globalThis.document=previous;}
});

test('rain curtains require active precipitation and stop at terrain',()=>{
 const terrain=x=>300-x*.05;
 const cloud={type:'cumulonimbus',x:200,y:80,scale:1.2,opticalDepth:.8};
 const world={drops:Array.from({length:220},()=>({})),wind:40,windDirection:.5};
 const geometry=getRainCurtainGeometry(cloud,world,800,400,terrain);
 assert.ok(geometry);
 assert.ok(geometry.bottom<=terrain(geometry.x));
 assert.ok(geometry.bottom>geometry.top);
 assert.ok(geometry.alpha>0);
 assert.equal(getRainCurtainGeometry(cloud,{...world,drops:[]},800,400,terrain),null);
});

import {getAtmosphereLighting,getTerrainPalette,getCloudVisualProfile,getLightningFlash} from '../src/visual-quality.js';

test('atmospheric lighting transitions across day dusk night and storm',()=>{
 const noon=getAtmosphereLighting({clock:12,pressure:1013,humidity:40});
 const dusk=getAtmosphereLighting({clock:18,pressure:1013,humidity:65});
 const night=getAtmosphereLighting({clock:0,pressure:1013,humidity:40});
 const storm=getAtmosphereLighting({clock:12,pressure:970,humidity:96});
 assert.ok(noon.daylight>night.daylight);
 assert.ok(dusk.dusk>noon.dusk);
 assert.ok(storm.storm>noon.storm);
 assert.ok(storm.haze>noon.haze);
});

test('biome palettes and cloud lighting profiles return stable render values',()=>{
 assert.notEqual(getTerrainPalette('desert').far,getTerrainPalette('arctic').far);
 const profile=getCloudVisualProfile({moisture:.9,opticalDepth:.8},getAtmosphereLighting({clock:0}));
 assert.ok(profile.alpha>=.4&&profile.alpha<=1);
 assert.equal(typeof profile.tint,'number');
});


test('lightning flash envelope follows existing discharge particle lifetime',()=>{
 assert.equal(getLightningFlash({lightnings:[]}),0);
 const fresh=getLightningFlash({lightnings:[{life:.22}]});
 const fading=getLightningFlash({lightnings:[{life:.08}]});
 assert.ok(fresh>fading);
 assert.ok(fresh<=.92);
 assert.equal(getLightningFlash({lightnings:[{life:0}]}),0);
});
