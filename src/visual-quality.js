import {MAPS} from './maps.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/** Shared time/weather lighting model used by both renderers. */
export function getAtmosphereLighting(world={}){
 const rawClock=Number(world.clock);
 const clock=((Number.isFinite(rawClock)?rawClock:12)%24+24)%24;
 const daylight=clamp(Math.sin((clock-6)/12*Math.PI),0,1);
 const dusk=clamp(1-Math.abs(clock-18)/3,0,1);
 const dawn=clamp(1-Math.abs(clock-6)/2.5,0,1);
 const night=1-daylight;
 const storm=clamp((990-(Number(world.pressure)||1013))/65,0,1);
 const humidity=clamp((Number(world.humidity)||0)/100,0,1);
 const haze=clamp(humidity*.42+storm*.48,0,.82);
 const horizonGlow=clamp(daylight*.22+dusk*.42+dawn*.28+humidity*.12,0,.72);
 const warmth=clamp(dusk*.92+dawn*.68,0,1);
 return {clock,daylight,dusk,dawn,night,storm,humidity,haze,horizonGlow,warmth,
  sunIntensity:clamp(daylight*(1-storm*.55),0,1),
  skyTop:night>.8?'#101d37':storm>.55?'#344c62':'#39729a',
  horizon: warmth>.2?'#e7b08c':night>.8?'#526176':'#d7e1d9'};
}

/** Biome color accents for distant terrain and cloud-light adaptation. */
export function getTerrainPalette(map='alpine'){
 const type=(MAPS[map]||MAPS.alpine).type;
 const palettes={
  desert:{far:0x9b8064,near:0xc39a6c,glow:0xffd49a},
  canyon:{far:0x815b50,near:0xb77b5c,glow:0xf2bd91},
  arctic:{far:0x7895a5,near:0xb9d1da,glow:0xe4f4ff},
  glacier:{far:0x718da0,near:0xaac9d9,glow:0xe9f8ff},
  fjord:{far:0x617b8a,near:0x9bb7c1,glow:0xd9edf5},
  volcanic:{far:0x4c5556,near:0x6c7772,glow:0xf0b28a},
  wetland:{far:0x536e61,near:0x80977a,glow:0xd5d7a9},
  tropical:{far:0x3e6d61,near:0x6f9c7d,glow:0xc4e2bb},
  savanna:{far:0x77734d,near:0xb0a36b,glow:0xe8d29a},
  steppe:{far:0x68725e,near:0x9fa184,glow:0xd9d3ad}
 };
 return palettes[type]||{far:0x49677a,near:0x78959a,glow:0xd5e9e9};
}

/** Atmospheric tint and opacity for cloud sprites across the day/night cycle. */
export function getCloudVisualProfile(cloud={},lighting=getAtmosphereLighting({})){
 const density=clamp((cloud.opticalDepth||.25)*.7+(cloud.moisture||.5)*.3,.15,1);
 const nightTint=0x9eafc5,stormTint=0x9aa9b6;
 const tint=lighting.night>.7?nightTint:lighting.storm>.5?stormTint:lighting.warmth>.35?0xffe3ce:0xffffff;
 return {alpha:clamp(.42+density*.48,.4,1),tint,density};
}


/** Normalized short-lived flash envelope from the existing cloud-discharge particles. */
export function getLightningFlash(world={}){
 const events=Array.isArray(world.lightnings)?world.lightnings:[];
 let energy=0;
 for(const event of events){
  const remaining=clamp((Number(event.life)||0)/.22,0,1);
  energy+=remaining*remaining;
 }
 return clamp(energy*.72,0,.92);
}
