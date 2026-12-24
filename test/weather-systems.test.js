import test from 'node:test';
import assert from 'node:assert/strict';
import {createWeatherSystems,addFront,stepWeatherSystems} from '../src/weather-systems.js';

function world(overrides={}){
 return {width:1000,height:560,temperature:16,humidity:82,pressure:1013,wind:22,windDirection:0,weatherSystems:createWeatherSystems(),...overrides};
}
test('front creation preserves type, position and bounded strength',()=>{
 const w=world();
 const f=addFront(w,'cold',640,1.4);
 assert.equal(f.type,'cold');
 assert.equal(f.x,640);
 assert.equal(f.strength,1);
 assert.equal(w.weatherSystems.fronts.length,1);
});
test('cold front advects temperature and increases moisture near its passage',()=>{
 const w=world();
 addFront(w,'cold',500,.9);
 const before=w.temperature,humidity=w.humidity;
 stepWeatherSystems(w,8);
 assert.ok(w.temperature<before);
 assert.ok(w.humidity>humidity);
});
test('warm front produces cloud bands through callback',()=>{
 const w=world();
 addFront(w,'warm',500,.8);
 const clouds=[];
 stepWeatherSystems(w,1,{emitCloud:(x,y,type)=>clouds.push({x,y,type})});
 assert.equal(clouds.length,1);
 assert.equal(clouds[0].type,'stratus');
});
test('low pressure and moist air can initiate an automatic frontal system',()=>{
 const w=world({pressure:980,humidity:90,temperature:14});
 const events=[];
 stepWeatherSystems(w,1,{addEvent:(_,message)=>events.push(message)});
 assert.equal(w.weatherSystems.fronts.length,1);
 assert.ok(events.length>0);
});
test('front count remains capped and state stays finite over long runs',()=>{
 const w=world();
 for(let i=0;i<8;i++)addFront(w,'stationary',500,.9);
 assert.equal(w.weatherSystems.fronts.length,4);
 for(let i=0;i<4000;i++)stepWeatherSystems(w,8);
 assert.ok(w.weatherSystems.fronts.length<=4);
 assert.ok(Number.isFinite(w.temperature));
 assert.ok(w.temperature>=-60&&w.temperature<=60);
 assert.ok(w.humidity>=0&&w.humidity<=100);
});
