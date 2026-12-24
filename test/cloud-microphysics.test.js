import test from 'node:test';
import assert from 'node:assert/strict';
import {initializeCloudMicrophysics,stepCloudMicrophysics} from '../src/cloud-microphysics.js';

function setup(overrides={}){
 const cloud={id:'test-cloud',type:'cumulus',x:200,y:100,moisture:.7,water:.2,charge:0,age:10,seed:1,...overrides};
 const world={temperature:18,humidity:96,wind:25,windDirection:0,convection:true,orographic:true,precipitation:'auto',autoPrecip:true,lightnings:[],events:[]};
 return {cloud,world};
}
test('legacy cloud objects are upgraded without losing their existing state',()=>{
 const {cloud}=setup();
 initializeCloudMicrophysics(cloud);
 assert.equal(cloud.water,.2);
 assert.ok(Number.isFinite(cloud.iceWater));
 assert.ok(Number.isFinite(cloud.opticalDepth));
});
test('saturated rising cloud gains condensate and optical depth',()=>{
 const {cloud,world}=setup({water:.1});
 const before=cloud.water;
 stepCloudMicrophysics(cloud,world,8);
 assert.ok(cloud.water>before);
 assert.ok(cloud.opticalDepth>0);
 assert.ok(cloud.updraft>0);
});
test('dry environment evaporates cloud liquid and reduces moisture',()=>{
 const {cloud,world}=setup({water:.8,moisture:.5});
 world.humidity=15;
 const before=cloud.water;
 for(let i=0;i<80;i++)stepCloudMicrophysics(cloud,world,8);
 assert.ok(cloud.water<before);
 assert.ok(cloud.moisture<.5);
});
test('subfreezing cloud transfers liquid water into ice',()=>{
 const {cloud,world}=setup({water:1,iceWater:0});
 world.temperature=-18;
 stepCloudMicrophysics(cloud,world,8);
 assert.ok(cloud.iceWater>0);
 assert.ok(cloud.water<1);
});
test('automatic precipitation emits only after condensate thresholds are reached',()=>{
 const {cloud,world}=setup({water:.9,iceWater:.1});
 const emitted=[];
 for(let i=0;i<500;i++)stepCloudMicrophysics(cloud,world,8,{emit:(kind,x,y,count)=>emitted.push({kind,count})});
 assert.ok(emitted.length>0);
 assert.ok(emitted.every(x=>['rain','snow','hail'].includes(x.kind)));
});
test('cloud water, ice, charge and optical depth remain bounded',()=>{
 const {cloud,world}=setup({type:'cumulonimbus',water:2.2,iceWater:1.7,charge:1.5});
 for(let i=0;i<2000;i++)stepCloudMicrophysics(cloud,world,8);
 for(const key of ['water','iceWater','charge','opticalDepth','updraft','moisture']){
  assert.ok(Number.isFinite(cloud[key]),key);
  assert.ok(cloud[key]>=0,key);
 }
 assert.ok(cloud.water<=2.4);
 assert.ok(cloud.iceWater<=1.8);
 assert.ok(cloud.charge<=1.6);
 assert.ok(cloud.opticalDepth<=2.4);
});
test('manual precipitation setting remains available',()=>{
 const {cloud,world}=setup({water:.2,moisture:.8});
 world.precipitation='snow';
 const emitted=[];
 for(let i=0;i<200;i++)stepCloudMicrophysics(cloud,world,8,{emit:(kind)=>emitted.push(kind)});
 assert.ok(emitted.includes('snow'));
});
