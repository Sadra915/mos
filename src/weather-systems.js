const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const TYPES=new Set(['cold','warm','stationary','occluded']);

export function createWeatherSystems(){
 return {fronts:[],nextId:1,autoCooldown:0,updated:0};
}

function ensure(world){
 if(!world.weatherSystems||!Array.isArray(world.weatherSystems.fronts))world.weatherSystems=createWeatherSystems();
 const state=world.weatherSystems;
 if(!Number.isFinite(state.nextId))state.nextId=1;
 if(!Number.isFinite(state.autoCooldown))state.autoCooldown=0;
 if(!Number.isFinite(state.updated))state.updated=0;
 return state;
}

export function addFront(world,type='cold',x=world.width*.5,strength=.72){
 const state=ensure(world);
 if(!TYPES.has(type))type='cold';
 if(state.fronts.length>=4)state.fronts.shift();
 const front={
  id:state.nextId++,
  type,
  x:clamp(Number(x)||world.width*.5,0,world.width),
  strength:clamp(strength,.15,1),
  age:0,
  cloudCooldown:0,
  direction:type==='cold'?-1:type==='warm'?1:0,
  width:clamp(world.width*.16,90,240)
 };
 state.fronts.push(front);
 return front;
}

export function stepWeatherSystems(world,step=1,{emitCloud,addEvent}={}){
 const state=ensure(world),s=clamp(step,0,8);
 if(!s)return state;
 state.updated+=s;
 state.autoCooldown=Math.max(0,state.autoCooldown-s);
 if(world.pressure<1000&&world.humidity>70&&state.fronts.length===0&&state.autoCooldown===0){
  const type=world.temperature>5?'cold':'warm';
  const strength=clamp((1000-world.pressure)/34+world.humidity/260,.28,.92);
  addFront(world,type,world.width*.78,strength);
  state.autoCooldown=1500;
  addEvent?.(world,'سامانه جبهه‌ای در ناحیه کم‌فشار شکل گرفت');
 }
 for(let i=state.fronts.length-1;i>=0;i--){
  const front=state.fronts[i];
  front.age+=s;
  front.cloudCooldown=Math.max(0,front.cloudCooldown-s);
  const windDrift=Math.cos(Number(world.windDirection)||0)*(.018+(world.wind||0)*.0007);
  const frontalMotion=front.direction*(.055+(world.wind||0)*.0011);
  front.x+=(windDrift+frontalMotion)*s;
  const distance=Math.abs(front.x-world.width*.5);
  const influence=clamp(1-distance/(front.width*1.7),0,1)*front.strength;
  if(influence>0){
   const thermal=front.type==='cold'?-1:front.type==='warm'?1:front.type==='occluded'?-.35:0;
   world.temperature=clamp(world.temperature+thermal*.0018*influence*s,-60,60);
   world.humidity=clamp(world.humidity+(front.type==='cold'?.0022:.003)*influence*s,0,100);
   world.pressure=clamp(world.pressure-.0015*influence*s,850,1085);
   world.wind=clamp(world.wind+.0018*influence*s,0,180);
  }
  if(front.cloudCooldown===0&&world.humidity>58&&typeof emitCloud==='function'){
   const cloudType=front.type==='cold'&&world.temperature>2?'cumulonimbus':'stratus';
   emitCloud(clamp(front.x,40,world.width-40),world.height*(.2+.08*(1-front.strength)),cloudType);
   front.cloudCooldown=front.type==='cold'?180:260;
  }
  front.strength=clamp(front.strength-.000018*s,0,1);
  if(front.strength<.12||front.x< -front.width||front.x>world.width+front.width)state.fronts.splice(i,1);
 }
 return state;
}
