import test from 'node:test';
import assert from 'node:assert/strict';
import {createHydrology,addSurfaceWater,stepHydrology} from '../src/hydrology.js';

function world(){
  return {width:1000,height:560,map:'alpine',temperature:12,clock:12,humidity:55,runoff:0,hydrology:createHydrology(160)};
}

test('hydrology creates bounded soil and water grids',()=>{
  const h=createHydrology(24);
  assert.equal(h.soil.length,24);
  assert.equal(h.surface.length,24);
  assert.ok(h.soil.every(v=>v>=0&&v<=1));
});

test('rain enters the matching surface cell',()=>{
  const w=world();
  addSurfaceWater(w,500,.4);
  const wet=w.hydrology.surface.filter(v=>v>0);
  assert.equal(wet.length,1);
  assert.ok(wet[0]>.39);
});

test('surface water infiltrates and increases soil moisture',()=>{
  const w=world();
  const i=80;
  const before=w.hydrology.soil[i];
  w.hydrology.surface[i]=.8;
  stepHydrology(w,1);
  assert.ok(w.hydrology.soil[i]>before);
  assert.ok(w.hydrology.surface[i]<.8);
});

test('long simulation keeps hydrology values finite and bounded',()=>{
  const w=world();
  for(let i=0;i<1200;i++){
    addSurfaceWater(w,(i%160)/160*w.width,.02);
    stepHydrology(w,1);
  }
  for(const key of ['soil','surface','groundwater']){
    assert.ok(w.hydrology[key].every(v=>Number.isFinite(v)&&v>=0&&v<=1.5));
  }
  assert.ok(Number.isFinite(w.hydrology.riverFlow));
  assert.ok(Number.isFinite(w.runoff));
});
