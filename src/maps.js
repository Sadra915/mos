export const MAPS={
 alpine:{name:'دره آلپ · کوهستان یخی',type:'mountain',water:'none',sky:0x75b2d0,seed:11},
 lake:{name:'دریاچه کوهستانی · حوضه آبریز',type:'lake',water:'lake',sky:0x70b5d4,seed:22},
 coast:{name:'ساحل اقیانوسی · بادهای دریایی',type:'coast',water:'ocean',sky:0x6daac9,seed:33},
 arctic:{name:'توندرا قطبی · یخ‌بندان',type:'arctic',water:'seaice',sky:0x9dbbc9,seed:44},
 forest:{name:'دره جنگلی · مه صبحگاهی',type:'forest',water:'river',sky:0x73aebc,seed:55},
 desert:{name:'حوضه بیابانی · گرمای خشک',type:'desert',water:'none',sky:0xc2a27c,seed:66},
 volcanic:{name:'جزیره آتشفشانی · اقیانوس گرم',type:'volcanic',water:'ocean',sky:0x668ca4,seed:77},
 canyon:{name:'دره سرخ · فرسایش سنگی',type:'canyon',water:'river',sky:0xb98d72,seed:88},
 savanna:{name:'ساوانای طلایی · علفزار گرم',type:'savanna',water:'river',sky:0xb7ad7d,seed:99},
 wetlands:{name:'تالاب مه‌آلود · آبگیرهای کم‌عمق',type:'wetland',water:'lake',sky:0x7ca9a5,seed:111},
 rainforest:{name:'جنگل بارانی استوایی',type:'tropical',water:'river',sky:0x68a99c,seed:122},
 plateau:{name:'فلات مرتفع · بادهای سرد',type:'plateau',water:'none',sky:0x91a9b5,seed:133},
 glacier:{name:'یخچال عظیم · شکاف‌های یخی',type:'glacier',water:'seaice',sky:0xa8c6d6,seed:144},
 islands:{name:'مجمع‌الجزایر · آب‌های فیروزه‌ای',type:'island',water:'ocean',sky:0x72b8c5,seed:155},
 badlands:{name:'سرزمین فرسوده · تپه‌های لایه‌ای',type:'badlands',water:'none',sky:0xb58d75,seed:166},
 steppe:{name:'استپ بادخیز · دشت‌های باز',type:'steppe',water:'none',sky:0x9fb3a0,seed:177},
 fjord:{name:'فیورد شمالی · آبدره یخی',type:'fjord',water:'ocean',sky:0x8eafc1,seed:188},
};

export const CLOUDS={
 cumulus:{name:'کومولوس',moisture:.55,opacity:1,scale:1.0,kind:'puffy'},
 stratus:{name:'استراتوس',moisture:.72,opacity:.88,scale:1.5,kind:'layer'},
 cirrus:{name:'سیروس',moisture:.25,opacity:.42,scale:1.2,kind:'streak'},
 cumulonimbus:{name:'کومولونیمبوس',moisture:.96,opacity:1,scale:1.35,kind:'tower'},
 altocumulus:{name:'آلتوکومولوس',moisture:.5,opacity:.72,scale:.82,kind:'cells'},
 fog:{name:'مه',moisture:1,opacity:.32,scale:1.8,kind:'fog'}
};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ridge=(n,center,width)=>Math.exp(-Math.pow((n-center)*width,2));
function rough(n,seed,amp=1){
 let v=0;
 for(let i=1;i<=5;i++)v+=Math.sin((n*(i*7.13)+seed*.173)*Math.PI*2)/(i*1.35);
 return v*amp;
}
export function terrainY(x,w,h,map='alpine'){
 const n=clamp(x/Math.max(1,w),0,1);
 switch(map){
  case 'lake': return h*(.75-.16*ridge(n,.5,5)-.1*ridge(n,.12,8)+.025*Math.sin(n*15));
  case 'coast': return h*(.72+.05*Math.sin(n*8)+.035*Math.sin(n*19)-.1*ridge(n,.2,8));
  case 'arctic': return h*(.78+.018*Math.sin(n*17)+.012*Math.sin(n*43));
  case 'forest': return h*(.77-.1*ridge(n,.48,6)-.05*ridge(n,.18,8)+.02*Math.sin(n*24));
  case 'desert': return h*(.73+.04*Math.sin(n*8)+.035*Math.sin(n*16));
  case 'volcanic': return h*(.78-.36*ridge(n,.53,8)+.018*Math.sin(n*17));
  case 'canyon': return h*(.76-.12*ridge(n,.24,10)-.17*ridge(n,.72,12)+.025*Math.sin(n*31));
  case 'savanna': return h*(.76+.045*Math.sin(n*8)+.018*Math.sin(n*23)+rough(n,99,.025));
  case 'wetlands': return h*(.79+.012*Math.sin(n*28)+.008*Math.sin(n*51));
  case 'tropical': return h*(.77-.08*ridge(n,.16,7)-.11*ridge(n,.53,8)-.06*ridge(n,.86,9)+.025*Math.sin(n*24));
  case 'plateau': return h*(.75-.12*ridge(n,.48,7)-.09*ridge(n,.82,8)+.018*Math.sin(n*34));
  case 'glacier': return h*(.78-.2*ridge(n,.18,5)-.29*ridge(n,.63,7)-.12*ridge(n,.9,11)+.02*Math.sin(n*32));
  case 'islands': return h*(.83-.25*ridge(n,.16,18)-.2*ridge(n,.43,16)-.29*ridge(n,.75,20)-.13*ridge(n,.92,25));
  case 'badlands': return h*(.76+rough(n,166,.055)+.025*Math.sin(n*47));
  case 'steppe': return h*(.77+.025*Math.sin(n*9)+.018*Math.sin(n*21)+rough(n,177,.018));
  case 'fjord': return h*(.78-.24*ridge(n,.12,9)-.3*ridge(n,.51,12)-.22*ridge(n,.88,10)+.014*Math.sin(n*39));
  default: return h*(.78-.25*ridge(n,.7,4)-.13*ridge(n,.24,5)+.025*Math.sin(n*12));
 }
}
export function mapSeedClouds(map,w,h){
 const types=map==='coast'||map==='wetlands'||map==='rainforest'?['stratus','cumulus','cumulonimbus']:map==='arctic'||map==='glacier'||map==='fjord'?['cirrus','stratus']:map==='volcanic'?['cumulus','cumulonimbus']:['cumulus','altocumulus','cirrus'];
 return Array.from({length:Math.max(8,Math.min(18,Math.round(w/180)))},(_,i)=>({id:crypto.randomUUID?.()||String(Math.random()),x:Math.random()*w,y:h*(.14+Math.random()*.25),type:types[i%types.length],moisture:.35+Math.random()*.45,water:0,charge:0,vx:(Math.random()-.5)*.12,vy:0,age:Math.random()*200,seed:Math.random()*10,scale:.65+Math.random()*.75}));
}
