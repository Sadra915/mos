export const MAPS={
 alpine:{name:'دره آلپ · کوهستان یخی',type:'mountain',water:'none',sky:0x75b2d0,seed:11},
 lake:{name:'دریاچه کوهستانی · حوضه آبریز',type:'lake',water:'lake',sky:0x70b5d4,seed:22},
 coast:{name:'ساحل اقیانوسی · بادهای دریایی',type:'coast',water:'ocean',sky:0x6daac9,seed:33},
 arctic:{name:'توندرا قطبی · یخ‌بندان',type:'arctic',water:'seaice',sky:0x9dbbc9,seed:44},
 forest:{name:'دره جنگلی · مه صبحگاهی',type:'forest',water:'river',sky:0x73aebc,seed:55},
 desert:{name:'حوضه بیابانی · گرمای خشک',type:'desert',water:'none',sky:0xc2a27c,seed:66},
 volcanic:{name:'جزیره آتشفشانی · اقیانوس گرم',type:'volcanic',water:'ocean',sky:0x668ca4,seed:77}
};
export const CLOUDS={
 cumulus:{name:'کومولوس',moisture:.55,opacity:1,scale:1.0,kind:'puffy'},
 stratus:{name:'استراتوس',moisture:.72,opacity:.88,scale:1.5,kind:'layer'},
 cirrus:{name:'سیروس',moisture:.25,opacity:.42,scale:1.2,kind:'streak'},
 cumulonimbus:{name:'کومولونیمبوس',moisture:.96,opacity:1,scale:1.35,kind:'tower'},
 altocumulus:{name:'آلتوکومولوس',moisture:.5,opacity:.72,scale:.82,kind:'cells'},
 fog:{name:'مه',moisture:1,opacity:.32,scale:1.8,kind:'fog'}
};
export function terrainY(x,w,h,map='alpine'){
 const n=x/w;
 switch(map){
  case 'lake': return h*(.75-.16*Math.exp(-(((n-.5)*5)**2))-.1*Math.exp(-(((n-.12)*8)**2))+.025*Math.sin(n*15));
  case 'coast': return h*(.72+.05*Math.sin(n*8)+.035*Math.sin(n*19)-.1*Math.exp(-(((n-.2)*8)**2)));
  case 'arctic': return h*(.78+.018*Math.sin(n*17)+.012*Math.sin(n*43));
  case 'forest': return h*(.77-.1*Math.exp(-(((n-.48)*6)**2))-.05*Math.exp(-(((n-.18)*8)**2))+.02*Math.sin(n*24));
  case 'desert': return h*(.73+.04*Math.sin(n*8)+.035*Math.sin(n*16));
  case 'volcanic': return h*(.78-.36*Math.exp(-(((n-.53)*8)**2))+.018*Math.sin(n*17));
  default: return h*(.78-.25*Math.exp(-(((n-.7)*4)**2))-.13*Math.exp(-(((n-.24)*5)**2))+.025*Math.sin(n*12));
 }
}
export function mapSeedClouds(map,w,h){const types=map==='coast'?['stratus','cumulus']:map==='arctic'?['cirrus','stratus']:map==='volcanic'?['cumulus','cumulonimbus']:['cumulus','altocumulus','cirrus'];return Array.from({length:7},(_,i)=>({id:crypto.randomUUID?.()||String(Math.random()),x:Math.random()*w,y:h*(.14+Math.random()*.25),type:types[i%types.length],moisture:.35+Math.random()*.45,water:0,charge:0,vx:(Math.random()-.5)*.12,vy:0,age:Math.random()*200,seed:Math.random()*10,scale:.65+Math.random()*.75}));}
