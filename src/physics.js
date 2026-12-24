import {MAPS,CLOUDS,terrainY,mapSeedClouds} from './maps.js';
import {createHydrology,addSurfaceWater,stepHydrology} from './hydrology.js';
import {createAtmosphere,updateAtmosphere} from './atmosphere.js';
const R=(a,b)=>a+Math.random()*(b-a),C=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createWorld(width=1000,height=560){
 const map='alpine';return {width,height,map,clock:12,season:'winter',paused:false,speed:1,temperature:-4,humidity:68,pressure:1013,wind:12,windDirection:0,precipitation:'auto',cloudType:'auto',clouds:mapSeedClouds(map,width,height),drops:[],flakes:[],hail:[],vapor:[],fog:[],debris:[],lightnings:[],snowpack:Array.from({length:160},()=>0),lakeLevel:.35,runoff:0,evaporation:0,stormEnergy:0,convection:true,autoPrecip:true,orographic:true,autoAvalanche:false,volcanicAsh:[],events:[],simSeconds:0,temperatureProfile:[-4,-7,-12,-18,-25],hydrology:createHydrology(160),atmosphere:createAtmosphere(),shader:'cinematic'};
}
export function setMap(world,map){world.map=MAPS[map]?map:'alpine';world.clouds=mapSeedClouds(world.map,world.width,world.height);world.drops=[];world.flakes=[];world.hail=[];world.fog=[];world.debris=[];world.snowpack.fill(0);world.lakeLevel=MAPS[world.map].water==='lake'?.48:.2;world.runoff=0;world.hydrology=createHydrology(160);world.events.unshift({time:world.clock,text:'نقشه تغییر کرد: '+MAPS[world.map].name});}
export function emitCloud(world,x,y,type='auto'){
 if(world.clouds.length>=36)return;
 if(type==='auto'){type=world.humidity>84&&world.temperature>8?'cumulonimbus':world.temperature< -16?'cirrus':world.humidity>72?'stratus':'cumulus';}
 if(!CLOUDS[type])type='cumulus';
 world.clouds.push({id:Math.random().toString(36).slice(2),x,y,type,moisture:CLOUDS[type].moisture,water:0,charge:0,vx:Math.cos(world.windDirection)*(.08+world.wind/900),vy:0,age:0,seed:Math.random()*10,scale:CLOUDS[type].scale*R(.75,1.25)});
}
function emit(world,kind,x,y,count=1){
 const list=kind==='snow'?'flakes':kind==='hail'?'hail':kind==='rain'?'drops':kind;
 for(let i=0;i<count;i++){if(world[list].length>=1800)world[list].shift();world[list].push({x:x+R(-55,55),y:y+R(-18,20),vx:Math.cos(world.windDirection)*world.wind*.012+R(-.25,.25),vy:kind==='snow'?R(.65,1.8):kind==='hail'?R(4,8):R(5,9),size:kind==='hail'?R(2,5):R(1,3),life:1,kind});}
}
function vapor(world,x,y,count=1){for(let i=0;i<count;i++)world.vapor.push({x:x+R(-18,18),y:y+R(-2,10),vx:R(-.15,.15),vy:R(-.7,-.2),life:R(2,5),size:R(2,6)});}
function addEvent(world,text){world.events.unshift({time:world.clock,text});world.events=world.events.slice(0,8);}
function waterSurface(world,x,w,h){const m=MAPS[world.map];if(m.water==='ocean'||m.water==='seaice')return h*.86;if(m.water==='lake')return h*(.78-world.lakeLevel*.07);return h*.82;}
function sampleSnow(world,x,w){const i=Math.max(0,Math.min(world.snowpack.length-1,Math.floor(x/w*world.snowpack.length)));return world.snowpack[i]||0;}
function slopeAt(world,x){const w=world.width,h=world.height,dx=5;return Math.abs(terrainY(x+dx,w,h,world.map)-terrainY(x-dx,w,h,world.map))/10;}
function stepWorld(world,dt){
 if(world.paused)return;const s=(dt/16.6667)*world.speed;world.simSeconds+=s;world.clock=(world.clock+s*.008)%24;
 const map=MAPS[world.map],w=world.width,h=world.height;
 const water=map.water!=='none';const sun=Math.max(0,Math.sin((world.clock-6)/12*Math.PI));const dayHeat=(sun-.45)*.012;
 world.temperature+=dayHeat*s*.04;
 // Evaporation, convection and humidity transport
 if(water&&world.temperature>-5){const evap=(world.temperature+8)*.0004*s*(map.water==='ocean'?1.7:1);world.evaporation=C(world.evaporation+evap,0,100);world.humidity=C(world.humidity+evap*.45,0,100);if(Math.random()<.012*s&&world.vapor.length<180)vapor(world,R(0,w),waterSurface(world,0,w,h)-12,2);}
 else if(world.temperature>6&&Math.random()<.004*s&&world.vapor.length<160)vapor(world,R(0,w),h*.7,1);
 if(world.convection&&world.humidity>55&&world.clouds.length<30){
  const lift=(Math.max(0,world.temperature+4)*.00008+world.humidity*.000004)*(world.orographic?1.5:1);
  if(Math.random()<lift*s){const x=R(w*.08,w*.94),y=terrainY(x,w,h,world.map)-R(100,230);emitCloud(world,x,y,'auto');}
 }
 // Pressure-driven storm initiation\n if(world.pressure<990&&world.humidity>82&&world.temperature>8&&world.clouds.filter(q=>q.type==='cumulonimbus').length<3&&Math.random()<.00015*s){emitCloud(world,R(w*.18,w*.82),R(h*.12,h*.3),'cumulonimbus');addEvent(world,'هسته همرفتی طوفان در کم‌فشار شکل گرفت');}\n // Cloud microphysics, movement and orographic lift
 for(let i=world.clouds.length-1;i>=0;i--){
  const q=world.clouds[i];q.age+=s;q.x+=Math.cos(world.windDirection)*(.1+world.wind*.012)*s+q.vx*s;q.y+=Math.sin(world.windDirection)*world.wind*.001*s+Math.sin(q.age*.015+q.seed)*.04*s;
  if(q.x>w+180)q.x=-150;if(q.x< -180)q.x=w+150;
  const terrain=terrainY(C(q.x,0,w),w,h,world.map);const mountainBoost=world.orographic&&terrain<h*.68&&world.wind>10?.0008:0;
  q.moisture=C(q.moisture+(world.humidity/100-.55)*.00045*s+mountainBoost*s,0,1.2);
  q.water=C(q.water+(world.humidity/100-.35)*.0003*s,0,2);
  q.charge=C(q.charge+(q.type==='cumulonimbus'?.0009:.00012)*s,0,1.4);
  const manualMode=world.precipitation!=='auto'&&world.precipitation!=='none';
  const canAuto=world.precipitation==='auto'&&world.autoPrecip&&q.water>.42&&q.moisture>.48;
  const canManual=manualMode&&q.moisture>.28;
  if((canAuto||canManual)&&Math.random()<(canManual?.028:.01+q.water*.008)*s){
   const cold=world.temperature<=1;
   const type=canManual?world.precipitation:(q.type==='cumulonimbus'&&q.charge>.7&&Math.random()<.14?'hail':cold?'snow':'rain');
   emit(world,type,q.x,q.y+35,canManual?3:Math.ceil(q.water*2));
   q.water=Math.max(0,q.water-(canManual?.025:.08));
  }
  if(q.charge>.98&&q.type==='cumulonimbus'&&Math.random()<.003*s){world.lightnings.push({x:q.x,y:q.y+25,life:.22});q.charge*=.45;addEvent(world,'تخلیه الکتریکی در ابر طوفانی');}
  if(q.moisture<.08&&q.age>260){world.clouds.splice(i,1);continue;}
 }
 // Precipitation particles and snow/water surface interaction
 for(const [key,kind] of [['drops','rain'],['flakes','snow'],['hail','hail']]){
  const a=world[key];for(let i=a.length-1;i>=0;i--){const p=a[i];p.x+=p.vx*s;p.y+=p.vy*s;p.life-=.0005*s;
   const ground=terrainY(C(p.x,0,w),w,h,world.map);
   if(p.y>=ground){if(kind==='snow'){const idx=C(Math.floor(p.x/w*world.snowpack.length),0,world.snowpack.length-1);world.snowpack[idx]=C(world.snowpack[idx]+.006*p.size,0,100);}else{addSurfaceWater(world,p.x,kind==='rain'?.012:.02);if(map.water==='lake')world.lakeLevel=C(world.lakeLevel+.00008,0,1);}}
   if(p.y>h+20||p.life<=0||p.y>=ground)a.splice(i,1);
  }
 }
 // Snowmelt and downslope drift
 for(let i=0;i<world.snowpack.length;i++){const melt=Math.min(world.snowpack[i],Math.max(0,world.temperature)*.000035*s);world.snowpack[i]=C(world.snowpack[i]-melt,0,100);if(melt>0)addSurfaceWater(world,i/world.snowpack.length*w,melt*.0018);}
 if(world.temperature>0)world.runoff=C(world.runoff+world.temperature*.00002*s,0,100);
 // Avalanche threshold on steep, overloaded slopes
 if(world.autoAvalanche&&world.map!=='desert'&&Math.random()<.00006*s){const i=Math.floor(R(20,world.snowpack.length-20)),x=i/w*world.width,load=world.snowpack[i],slope=slopeAt(world,x);if(load>30&&slope>.8){triggerAvalanche(world,x);}}
 // Fog near saturated ground; convection dissipates fog in sun
 if(world.humidity>90&&world.temperature<8&&Math.random()<.01*s&&world.fog.length<24){world.fog.push({x:R(0,w),y:R(h*.68,h*.82),scale:R(.6,1.5),vx:world.wind*.002,alpha:R(.08,.2),life:R(10,30)});}
 for(const key of ['vapor','fog','lightnings','debris']){const a=world[key];for(let i=a.length-1;i>=0;i--){const p=a[i];p.x+=(p.vx||0)*s;p.y+=(p.vy||0)*s;p.life-=key==='lightnings'?.0015*s:.002*s;if(p.life<=0||p.y>h+40)a.splice(i,1);}}
 stepHydrology(world,s);
 updateAtmosphere(world,s);
 if(world.map==='volcanic'&&Math.random()<.001*s)world.volcanicAsh.push({x:R(0,w),y:-5,vy:R(.5,1.4),life:10});
 for(let i=world.volcanicAsh.length-1;i>=0;i--){const p=world.volcanicAsh[i];p.y+=p.vy*s;p.life-=.01*s;if(p.life<=0)world.volcanicAsh.splice(i,1);}
}
export function triggerAvalanche(world,x=world.width*.7){
 const w=world.width,h=world.height,center=C(Math.floor(x/w*world.snowpack.length),0,world.snowpack.length-1);
 let mass=0;for(let i=Math.max(0,center-8);i<Math.min(world.snowpack.length,center+8);i++){mass+=world.snowpack[i];world.snowpack[i]*=.18;}
 for(let i=0;i<Math.min(260,30+mass*2);i++)world.debris.push({x:x+R(-30,30),y:h*.45+R(-10,65),vx:R(-2,3),vy:R(1,5),life:R(1,4),size:R(2,8)});
 addEvent(world,'⚠ بهمن: توده برف در دامنه به حرکت درآمد');return mass;
}
export function changeSeason(world,season){world.season=season;const presets={winter:-8,spring:7,summer:22,autumn:10};world.temperature=presets[season]??world.temperature;addEvent(world,'فصل تغییر کرد: '+season);}
export function readWeather(world){if(world.precipitation==='snow'||world.temperature<=0&&world.humidity>72)return'برف';if(world.precipitation==='hail')return'تگرگ';if(world.precipitation==='rain'||world.humidity>90)return'باران و ابر';if(world.wind>70)return'باد شدید';if(world.humidity>65)return'نیمه‌ابری';return'آسمان آرام';}
