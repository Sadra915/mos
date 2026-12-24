const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createSynopticState(){return {centers:[],nextId:1,elapsed:0};}
function ensure(world){
 if(!world.synoptic||!Array.isArray(world.synoptic.centers))world.synoptic=createSynopticState();
 const state=world.synoptic;
 if(!Number.isFinite(state.nextId))state.nextId=1;
 if(!Number.isFinite(state.elapsed))state.elapsed=0;
 return state;
}
export function addPressureCenter(world,type='low',x=world.width*.5,y=world.height*.4,strength=18,radius=190){
 const state=ensure(world);
 if(type!=='low'&&type!=='high')type='low';
 if(state.centers.length>=6)state.centers.shift();
 const center={id:state.nextId++,type,x:clamp(Number(x)||0,0,world.width),y:clamp(Number(y)||0,0,world.height),strength:clamp(Number(strength)||18,6,34),radius:clamp(Number(radius)||190,70,Math.max(90,world.width*.28)),age:0};
 state.centers.push(center);
 return center;
}
export function pressureAt(world,x,y){
 let pressure=Number(world.pressure)||1013;
 for(const center of ensure(world).centers){
  const dx=x-center.x,dy=y-center.y;
  const r=Math.max(1,center.radius),falloff=Math.exp(-(dx*dx+dy*dy)/(2*r*r));
  pressure+=(center.type==='low'?-1:1)*center.strength*falloff;
 }
 return clamp(pressure,850,1085);
}
export function sampleWind(world,x,y){
 let vx=Math.cos(Number(world.windDirection)||0)*(Number(world.wind)||0);
 let vy=Math.sin(Number(world.windDirection)||0)*(Number(world.wind)||0);
 for(const center of ensure(world).centers){
  const dx=x-center.x,dy=y-center.y,dist=Math.max(1,Math.hypot(dx,dy));
  const r=Math.max(1,center.radius),falloff=Math.exp(-(dist*dist)/(2*r*r));
  const influence=center.strength*.72*falloff;
  const nx=dx/dist,ny=dy/dist;
  const radial=center.type==='low'?-1:1;
  const rotation=center.type==='low'?1:-1;
  vx+=influence*(radial*nx*.34+rotation*(-ny)*.82);
  vy+=influence*(radial*ny*.34+rotation*nx*.82);
 }
 const speed=Math.hypot(vx,vy);
 if(speed>180){vx=vx/speed*180;vy=vy/speed*180;}
 return {x:vx,y:vy,speed:Math.hypot(vx,vy),direction:Math.atan2(vy,vx)};
}
export function stepSynoptic(world,step=1){
 const state=ensure(world),s=clamp(step,0,8);
 if(!s)return state;
 state.elapsed+=s;
 for(let i=state.centers.length-1;i>=0;i--){
  const center=state.centers[i];
  center.age+=s;
  center.strength=clamp(center.strength-.000004*s,0,34);
  center.x=clamp(center.x+Math.cos(Number(world.windDirection)||0)*(world.wind||0)*.00008*s,0,world.width);
  if(center.strength<5.8||center.age>120000)state.centers.splice(i,1);
 }
 return state;
}
