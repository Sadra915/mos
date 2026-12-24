import test from 'node:test';
import assert from 'node:assert/strict';
import {createAtmosphere,updateAtmosphere,dewPoint} from '../src/atmosphere.js';

function world(overrides={}) {
 const w={temperature:24,humidity:70,pressure:1013,wind:18,windDirection:0.4,convection:true,atmosphere:createAtmosphere()};
 return Object.assign(w,overrides);
}
test('dew point remains below air temperature for unsaturated air',()=>{
 const td=dewPoint(24,60);
 assert.ok(Number.isFinite(td));
 assert.ok(td<24);
});
test('vertical profile contains increasing altitude and falling pressure',()=>{
 const w=world();
 const a=updateAtmosphere(w,8);
 assert.equal(a.levels.length,14);
 assert.equal(a.levels[0].altitude,0);
 assert.ok(a.levels.at(-1).altitude>10000);
 assert.ok(a.levels[0].pressure>a.levels.at(-1).pressure);
});
test('diagnostics remain finite and bounded in hot humid and cold dry air',()=>{
 for(const input of [{temperature:35,humidity:98,wind:95},{temperature:-25,humidity:12,wind:0}]) {
  const a=updateAtmosphere(world(input),8);
  for(const v of Object.values(a.diagnostics)) assert.ok(Number.isFinite(v));
  assert.ok(a.diagnostics.cape>=0&&a.diagnostics.cape<=6000);
  assert.ok(a.diagnostics.cin>=0&&a.diagnostics.cin<=1500);
 }
});
test('profile refreshes after accumulated simulation steps',()=>{
 const w=world();
 const first=updateAtmosphere(w,8).levels[0].temperature;
 w.temperature=30;
 updateAtmosphere(w,8);
 assert.notEqual(w.atmosphere.levels[0].temperature,first);
});
