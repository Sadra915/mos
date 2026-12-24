import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,terrainY,mapSeedClouds} from '../src/maps.js';

test('world atlas contains at least sixteen distinct biomes',()=>{
 assert.ok(Object.keys(MAPS).length>=16);
 assert.ok(new Set(Object.values(MAPS).map(m=>m.type)).size>=14);
});
test('all terrain profiles remain finite and within the playable vertical range',()=>{
 for(const key of Object.keys(MAPS)){
  for(let i=0;i<=100;i++){
   const y=terrainY(i*24,2400,600,key);
   assert.ok(Number.isFinite(y),key+' terrain must be finite');
   assert.ok(y>0&&y<600,key+' terrain must stay within the world');
  }
 }
});
test('cloud seeding scales with expanded world width',()=>{
 const small=mapSeedClouds('alpine',900,500);
 const large=mapSeedClouds('alpine',2400,500);
 assert.ok(large.length>=small.length);
 assert.ok(large.every(c=>c.x>=0&&c.x<=2400));
});
