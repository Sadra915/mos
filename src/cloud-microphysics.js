const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function initializeCloudMicrophysics(cloud){
 cloud.water=Number.isFinite(cloud.water)?cloud.water:0;
 cloud.iceWater=Number.isFinite(cloud.iceWater)?cloud.iceWater:0;
 cloud.updraft=Number.isFinite(cloud.updraft)?cloud.updraft:0;
 cloud.opticalDepth=Number.isFinite(cloud.opticalDepth)?cloud.opticalDepth:0.2;
 cloud.charge=Number.isFinite(cloud.charge)?cloud.charge:0;
 cloud.moisture=Number.isFinite(cloud.moisture)?cloud.moisture:0.4;
 return cloud;
}

export function stepCloudMicrophysics(cloud,world,step,{emit,addEvent}={}){
 initializeCloudMicrophysics(cloud);
 const s=clamp(step,0,8);
 if(!s)return cloud;
 const rh=clamp(Number(world.humidity)||0,0,100);
 const temp=Number.isFinite(world.temperature)?world.temperature:10;
 const storm=cloud.type==='cumulonimbus';
 const lowLevelLift=clamp((temp+8)*0.012+(rh-58)*0.006+(world.convection?0.16:0),0,1.8);
 const terrainLift=world.orographic&&world.wind>10?clamp((world.wind-10)/90,0,0.65):0;
 cloud.updraft=clamp(cloud.updraft+(lowLevelLift+terrainLift-cloud.updraft)*0.012*s,0,2.2);

 const saturationExcess=Math.max(0,(rh-78)/22);
 const condensation=saturationExcess*(0.0009+cloud.updraft*0.00115)*s;
 const evaporation=Math.max(0,(82-rh)/82)*0.0011*s;
 cloud.water=clamp(cloud.water+condensation-evaporation,0,2.4);
 cloud.moisture=clamp(cloud.moisture+(saturationExcess*0.0008-evaporation*0.65+terrainLift*0.0007)*s,0,1.2);

 if(temp<1){
  const iceGrowth=clamp((1-temp)/28,0,1)*cloud.water*0.004*s;
  cloud.iceWater=clamp(cloud.iceWater+iceGrowth+Math.max(0,(rh-88)/12)*0.00035*s,0,1.8);
  cloud.water=Math.max(0,cloud.water-iceGrowth*0.72);
 }else{
  const melt=Math.min(cloud.iceWater,Math.max(0,temp)*0.0025*s);
  cloud.iceWater-=melt;
  cloud.water=clamp(cloud.water+melt*0.7,0,2.4);
 }

 const collisionCoalescence=Math.max(0,cloud.water-0.48)*0.0065*s;
 const iceAggregation=Math.max(0,cloud.iceWater-0.2)*0.004*s;
 cloud.water=Math.max(0,cloud.water-collisionCoalescence);
 cloud.iceWater=Math.max(0,cloud.iceWater-iceAggregation);
 cloud.opticalDepth=clamp(cloud.water*0.72+cloud.iceWater*0.48+cloud.moisture*0.24,0,2.4);

 const chargeRate=storm?0.0011:0.00008;
 cloud.charge=clamp(cloud.charge+chargeRate*s*(1+cloud.iceWater*0.8),0,1.6);
 if(storm&&cloud.charge>0.98&&Math.random()<0.0025*s){
  world.lightnings=world.lightnings||[];
  if(world.lightnings.length<40)world.lightnings.push({x:cloud.x,y:cloud.y+25,life:0.22});
  cloud.charge*=0.42;
  addEvent?.(world,'تخلیه الکتریکی در ابر طوفانی');
 }

 const manual=world.precipitation!=='auto'&&world.precipitation!=='none';
 const liquidReady=cloud.water>0.58;
 const iceReady=cloud.iceWater>0.34;
 const automatic=world.precipitation==='auto'&&world.autoPrecip!==false&&(liquidReady||iceReady);
 if((automatic||manual)&&typeof emit==='function'){
  const formationStrength=manual?0.03:Math.max(0,cloud.water-0.5)*0.018+Math.max(0,cloud.iceWater-0.28)*0.014;
  if(formationStrength>0&&Math.random()<clamp(formationStrength*s,0,0.65)){
   const hailPossible=storm&&temp>-12&&temp<8&&cloud.charge>0.55&&Math.random()<0.2;
   const kind=manual?world.precipitation:hailPossible?'hail':(temp<=0||cloud.iceWater>cloud.water*0.8?'snow':'rain');
   const count=manual?3:clamp(Math.ceil((cloud.water+cloud.iceWater)*5),1,12);
   emit(kind,cloud.x,cloud.y+35,count);
   if(kind==='snow'||kind==='hail')cloud.iceWater=Math.max(0,cloud.iceWater-0.035);
   else cloud.water=Math.max(0,cloud.water-0.045);
  }
 }
 if(rh<48&&cloud.water<0.08&&cloud.iceWater<0.06)cloud.moisture=Math.max(0,cloud.moisture-0.0018*s);
 return cloud;
}
