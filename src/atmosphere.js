const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const LEVELS=[0,250,500,750,1000,1500,2000,3000,4000,5000,7000,9000,11000,13000];
const saturationVaporPressure=t=>6.112*Math.exp((17.67*t)/(t+243.5));
export function dewPoint(temp,rh){
 const safeRh=clamp(rh,1,100),g=Math.log(safeRh/100)+17.625*temp/(243.04+temp);
 return 243.04*g/(17.625-g);
}
export function createAtmosphere(world){
 return {levels:[],diagnostics:{lcl:0,freezingLevel:0,cape:0,cin:0,shear06:0,dewPoint:0},updatedAt:0};
}
export function updateAtmosphere(world,step=1){
 const state=world.atmosphere||(world.atmosphere=createAtmosphere(world));
 state.updatedAt=(state.updatedAt||0)+step;
 if(state.levels.length&&state.updatedAt<8)return state;
 state.updatedAt=0;
 const t0=Number.isFinite(world.temperature)?world.temperature:15;
 const rh=clamp(world.humidity||0,0,100);
 const td=dewPoint(t0,rh);
 const lcl=Math.max(0,125*(t0-td));
 const surfacePressure=clamp(world.pressure||1013,850,1085);
 const surfaceWind=Math.max(0,world.wind||0);
 const direction=Number.isFinite(world.windDirection)?world.windDirection:0;
 const lapse=world.convection&&rh>70?6.2:6.5;
 const levels=LEVELS.map(z=>{
  const km=z/1000;
  const temp=t0-lapse*km;
  const pressure=surfacePressure*Math.exp(-z/8434);
  const humidity=clamp(rh*Math.exp(-z/2600),0,100);
  const wind=surfaceWind*(1+Math.min(2.2,km*.19))+(km*km*1.7);
  const windDirection=direction+km*.025;
  return {altitude:z,temperature:temp,pressure,humidity,wind,windDirection};
 });
 let cape=0,cin=0;
 for(let i=1;i<levels.length;i++){
  const z0=levels[i-1].altitude,z1=levels[i].altitude,dz=(z1-z0)/1000;
  const parcel0=t0-Math.min(z0,lcl)/1000*9.8-Math.max(0,z0-lcl)/1000*6.0;
  const parcel1=t0-Math.min(z1,lcl)/1000*9.8-Math.max(0,z1-lcl)/1000*6.0;
  const env0=levels[i-1].temperature,env1=levels[i].temperature;
  const buoyancy=((parcel0-env0)+(parcel1-env1))*.5*9.81/Math.max(180,env0+273.15);
  if(buoyancy>0)cape+=buoyancy*dz*1000;
  else if(z0<lcl)cin+=buoyancy*dz*1000;
 }
 const windAt=z=>surfaceWind*(1+Math.min(2.2,z/1000*.19))+((z/1000)**2*1.7);
 const shear06=Math.abs(windAt(6000)-windAt(0));
 state.levels=levels;
 state.diagnostics={lcl,freezingLevel:Math.max(0,t0/Math.max(.1,lapse)*1000),cape:clamp(cape,0,6000),cin:clamp(Math.abs(cin),0,1500),shear06,dewPoint:td};
 return state;
}
