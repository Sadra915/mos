import {terrainY} from './maps.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function createHydrology(count=160){
  return {
    soil:Array.from({length:count},()=>.34),
    surface:Array.from({length:count},()=>0),
    groundwater:Array.from({length:count},()=>.18),
    flow:Array.from({length:count},()=>0),
    riverFlow:0,
    totalInfiltration:0,
    totalEvapotranspiration:0
  };
}

export function addSurfaceWater(world,x,amount=.012){
  const h=world.hydrology;
  if(!h?.surface?.length)return;
  const i=clamp(Math.floor(x/Math.max(1,world.width)*h.surface.length),0,h.surface.length-1);
  h.surface[i]=clamp(h.surface[i]+amount,0,1.5);
}

export function stepHydrology(world,step){
  const h=world.hydrology;
  if(!h)return;
  const n=h.surface.length,w=world.width,height=world.height;
  const next=h.surface.slice();
  let flowTotal=0,evapTotal=0,infiltrationTotal=0;
  for(let i=0;i<n;i++){
    const x=(i+.5)/n*w;
    const slope=Math.abs(terrainY(Math.min(w,x+4),w,height,world.map)-terrainY(Math.max(0,x-4),w,height,world.map))/8;
    const water=h.surface[i];
    const soilDeficit=1-h.soil[i];
    const infiltration=Math.min(water,Math.max(0,.0015+soilDeficit*.003)*(1+Math.min(1,slope)));
    next[i]-=infiltration;
    h.soil[i]=clamp(h.soil[i]+infiltration*.72,0,1);
    h.groundwater[i]=clamp(h.groundwater[i]+infiltration*.12,0,1);
    const percolation=Math.min(h.soil[i],Math.max(0,h.soil[i]-.62)*.0008*step);
    h.soil[i]-=percolation;
    h.groundwater[i]=clamp(h.groundwater[i]+percolation,0,1);
    const evapPotential=(Math.max(0,world.temperature+5)*.000018+Math.max(0,world.clock>6&&world.clock<19?.000018:0))*step;
    const evap=Math.min(h.surface[i]+h.soil[i]*.08,evapPotential*(.25+h.soil[i]));
    next[i]=Math.max(0,next[i]-Math.min(next[i],evap));
    h.soil[i]=clamp(h.soil[i]-Math.max(0,evap-next[i])*.12,0,1);
    evapTotal+=evap;
    infiltrationTotal+=infiltration;
    h.flow[i]=0;
  }
  // Route a small share of surface water to the lower adjacent cell.
  for(let i=0;i<n;i++){
    const x=(i+.5)/n*w;
    const left=Math.max(0,i-1),right=Math.min(n-1,i+1);
    const here=terrainY(x,w,height,world.map);
    const candidates=[left,right].filter(j=>j!==i).map(j=>({j,y:terrainY((j+.5)/n*w,w,height,world.map)})).filter(p=>p.y>here);
    if(!candidates.length)continue;
    const target=candidates.reduce((a,b)=>a.y>b.y?a:b).j;
    const moved=Math.min(next[i],Math.max(0,next[i])*.018*step*(.35+Math.min(2,Math.abs(terrainY((target+.5)/n*w,w,height,world.map)-here)/height*12)));
    if(moved>0){next[i]-=moved;h.flow[target]+=moved;flowTotal+=moved;}
  }
  for(let i=0;i<n;i++)h.surface[i]=clamp(next[i]+h.flow[i],0,1.5);
  h.riverFlow=clamp(h.riverFlow*.985+flowTotal*1.8,0,100);
  h.totalInfiltration+=infiltrationTotal;
  h.totalEvapotranspiration+=evapTotal;
  world.runoff=clamp(world.runoff*.998+flowTotal*2,0,100);
  // Return a modest amount of moisture to the atmosphere from wet land.
  world.humidity=clamp(world.humidity+Math.min(.018,evapTotal*.025),0,100);
}
