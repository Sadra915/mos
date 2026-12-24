import test from 'node:test';
import assert from 'node:assert/strict';
import {createSynopticState,addPressureCenter,pressureAt,sampleWind,stepSynoptic} from '../src/synoptic.js';
function world(){return {width:1800,height:600,pressure:1013,wind:18,windDirection:0,synoptic:createSynopticState()};}
test('low and high centers create opposite pressure anomalies',()=>{
 const w=world();addPressureCenter(w,'low',500,250,24,180);addPressureCenter(w,'high',1200,250,20,180);
 assert.ok(pressureAt(w,500,250)<1013);
 assert.ok(pressureAt(w,1200,250)>1013);
});
test('low center produces inward and rotating local flow',()=>{
 const w=world();addPressureCenter(w,'low',500,250,28,220);
 const left=sampleWind(w,350,250),right=sampleWind(w,650,250);
 assert.ok(left.x>18);
 assert.ok(right.x<18);
 assert.notEqual(left.y,0);
});
test('high center produces outward flow and center count stays bounded',()=>{
 const w=world();addPressureCenter(w,'high',500,250,28,220);
 assert.ok(sampleWind(w,350,250).x<18);
 for(let i=0;i<10;i++)addPressureCenter(w,'low',i*100,200);
 assert.equal(w.synoptic.centers.length,6);
});
test('synoptic state remains finite during long simulation',()=>{
 const w=world();addPressureCenter(w,'low',500,250,30,220);
 for(let i=0;i<10000;i++)stepSynoptic(w,8);
 for(const c of w.synoptic.centers){assert.ok(Number.isFinite(c.x));assert.ok(Number.isFinite(c.strength));assert.ok(c.strength>=0&&c.strength<=34);}
});
