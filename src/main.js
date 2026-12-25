import {createWorld,stepWorld,emitCloud,triggerAvalanche,setMap,readWeather,changeSeason} from './physics.js';
import {MAPS,CLOUDS} from './maps.js';
import {createScene} from './render.js';
import {addFront} from './weather-systems.js';
import {addPressureCenter,createSynopticState} from './synoptic.js';

const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const fa=n=>new Intl.NumberFormat('fa-IR').format(Math.round(n));
const host=$('.world-wrap');
const world=createWorld(host.clientWidth||900,host.clientHeight||500);
const toast=(text)=>{const el=$('#eventToast');el.textContent=text;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),2500)};
const updateValue=(id,value,suffix='')=>{const el=$(id);if(el)el.textContent=fa(value)+suffix};
let scene=null;
const floatingPanel=$('#floatingPanel');
const panelDragHandle=$('#panelDragHandle');
const panelToggleBtn=$('#panelToggleBtn');
panelToggleBtn?.addEventListener('click',()=>{
 const collapsed=floatingPanel.classList.toggle('collapsed');
 panelToggleBtn.setAttribute('aria-expanded',String(!collapsed));
 panelToggleBtn.textContent=collapsed?'＋':'−';
});
if(floatingPanel&&panelDragHandle){
 let dragState=null;
 panelDragHandle.addEventListener('pointerdown',event=>{
  if(event.target.closest('button'))return;
  const rect=floatingPanel.getBoundingClientRect();
  dragState={pointerId:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top};
  panelDragHandle.setPointerCapture(event.pointerId);
  event.preventDefault();
 });
 panelDragHandle.addEventListener('pointermove',event=>{
  if(!dragState||dragState.pointerId!==event.pointerId)return;
  const maxLeft=Math.max(0,window.innerWidth-floatingPanel.offsetWidth);
  const maxTop=Math.max(0,window.innerHeight-floatingPanel.offsetHeight);
  const left=Math.max(0,Math.min(maxLeft,dragState.left+event.clientX-dragState.x));
  const top=Math.max(0,Math.min(maxTop,dragState.top+event.clientY-dragState.y));
  floatingPanel.style.left=left+'px';
  floatingPanel.style.top=top+'px';
  floatingPanel.style.right='auto';
  floatingPanel.style.bottom='auto';
 });
 const stopDrag=event=>{
  if(!dragState||dragState.pointerId!==event.pointerId)return;
  dragState=null;
  if(panelDragHandle.hasPointerCapture?.(event.pointerId))panelDragHandle.releasePointerCapture(event.pointerId);
 };
 panelDragHandle.addEventListener('pointerup',stopDrag);
 panelDragHandle.addEventListener('pointercancel',stopDrag);
}
world.vaporFX=true;
let recording=false,recordFrames=[],lastRecordAt=0,playback=null,playFrame=0;
const saveKey='atmos2d_saves_v2';
function snapshot(){return JSON.parse(JSON.stringify({clock:world.clock,temperature:world.temperature,humidity:world.humidity,pressure:world.pressure,wind:world.wind,windDirection:world.windDirection,precipitation:world.precipitation,map:world.map,clouds:world.clouds,drops:world.drops,flakes:world.flakes,hail:world.hail,vapor:world.vapor,fog:world.fog,debris:world.debris,lightnings:world.lightnings,snowpack:world.snowpack,lakeLevel:world.lakeLevel,runoff:world.runoff,evaporation:world.evaporation,stormEnergy:world.stormEnergy,temperatureProfile:world.temperatureProfile,hydrology:world.hydrology,atmosphere:world.atmosphere,weatherSystems:world.weatherSystems,synoptic:world.synoptic,season:world.season}));}
function restore(frame){Object.assign(world,JSON.parse(JSON.stringify(frame)));if(!world.synoptic)world.synoptic=createSynopticState();for(const [id,key,suffix] of [['temperature','temperature','°C'],['humidity','humidity','٪'],['pressure','pressure',' hPa'],['wind','wind',' km/h']]){$('#'+id).value=world[key];updateValue('#'+id+'Value',world[key],suffix)}$('#mapPreset').value=world.map;$('#sceneName').textContent=MAPS[world.map]?.name||'نقشه سفارشی';
 const events=world.events.slice(0,3);$('#eventItems').innerHTML=events.length?events.map(e=>'<span class="event-line">'+e.text+'</span>').join(''):'در انتظار تغییرات آب‌وهوا…';}
function renderSaved(){let list=[];try{list=JSON.parse(localStorage.getItem(saveKey)||'[]')}catch{};$('#savedList').innerHTML=list.length?list.map((x,i)=>'<div class="saved-item"><span>'+x.name+' · '+new Date(x.date).toLocaleDateString('fa-IR')+'</span><button data-load="'+i+'">بارگذاری</button></div>').join(''):'<div class="empty-saves">هنوز آزمایشی ذخیره نشده است.</div>';$$('[data-load]').forEach(b=>b.onclick=()=>{restore(list[+b.dataset.load].state);toast('آزمایش بارگذاری شد')});}

let soundingTick=0;
function syncSounding(){
 const a=world.atmosphere;
 if(!a?.levels?.length)return;
 const d=a.diagnostics;
 updateValue('#soundingDewPoint',d.dewPoint,' °C');
 updateValue('#soundingLcl',d.lcl,' m');
 updateValue('#soundingFreezing',d.freezingLevel,' m');
 updateValue('#soundingCape',d.cape,' J/kg');
 updateValue('#soundingCin',d.cin,' J/kg');
 updateValue('#soundingShear',d.shear06,' km/h');
 updateValue('#frontCount',world.weatherSystems?.fronts?.length||0,' جبهه');
 updateValue('#pressureCenterCount',world.synoptic?.centers?.length||0,' مرکز');
 const rows=a.levels.slice().reverse().map(level=>'<div class="sounding-row"><b>'+fa(level.altitude/1000)+' km</b><span>'+fa(level.temperature)+'°C</span><span>'+fa(level.humidity)+'٪</span><span>'+fa(level.pressure)+' hPa</span><span>'+fa(level.wind)+' km/h</span></div>').join('');
 const target=$('#soundingRows');if(target)target.innerHTML=rows;
}

function syncMapNav(){
 const view=scene?.viewportWidth||host.clientWidth||900;
 const count=Math.max(1,Math.ceil(world.width/view));
 const index=Math.min(count-1,Math.round((scene?.cameraX||0)/view));
 const label=$('#mapRegion');if(label)label.textContent='منطقه '+fa(index+1)+' از '+fa(count);
 const prev=$('#mapPrevBtn'),next=$('#mapNextBtn');if(prev)prev.disabled=index===0;if(next)next.disabled=index>=count-1;
}
function syncHud(){
 $('#weatherLabel').textContent=readWeather(world);
 updateValue('#tempReadout',world.temperature,'°');updateValue('#humidityReadout',world.humidity,'٪');updateValue('#windReadout',world.wind,' km/h');
 $('#clock').textContent=fa(Math.floor(world.clock))+':'+fa(Math.floor((world.clock%1)*60)).padStart(2,'۰');
 updateValue('#cloudCount',world.clouds.length);updateValue('#snowDepth',world.snowpack.reduce((a,b)=>a+b,0)/world.snowpack.length,' cm');updateValue('#runoff',world.hydrology?.riverFlow??world.runoff);updateValue('#soilMoistureReadout',(world.hydrology?.soil?.reduce((a,b)=>a+b,0)||0)/(world.hydrology?.soil?.length||1)*100,'٪');
 $('#sceneName').textContent=MAPS[world.map]?.name||'نقشه سفارشی';
}
const scenario={
 mountain:{map:'alpine',temperature:-13,humidity:96,pressure:985,wind:72,precipitation:'auto',snow:48,cloud:'cumulonimbus'},
 supercell:{map:'coast',temperature:19,humidity:94,pressure:972,wind:88,precipitation:'auto',snow:0,cloud:'cumulonimbus'},
 blizzard:{map:'arctic',temperature:-21,humidity:88,pressure:978,wind:112,precipitation:'snow',snow:72,cloud:'stratus'},
 heatwave:{map:'desert',temperature:37,humidity:18,pressure:1029,wind:9,precipitation:'none',snow:0,cloud:'cirrus'},
 fog:{map:'forest',temperature:4,humidity:99,pressure:1018,wind:3,precipitation:'none',snow:0,cloud:'stratus'},
 calm:{map:'lake',temperature:17,humidity:56,pressure:1022,wind:7,precipitation:'none',snow:0,cloud:'cumulus'},
 'lake-effect':{map:'lake',temperature:-8,humidity:93,pressure:997,wind:54,precipitation:'snow',snow:22,cloud:'cumulonimbus'},
 monsoon:{map:'coast',temperature:25,humidity:98,pressure:990,wind:48,precipitation:'rain',snow:0,cloud:'cumulonimbus'}
};
function activateScenario(name){
 const p=scenario[name];if(!p)return;
 setMap(world,p.map);scene?.panTo(0);Object.assign(world,{temperature:p.temperature,humidity:p.humidity,pressure:p.pressure,wind:p.wind,precipitation:p.precipitation,cloudType:p.cloud});
 world.snowpack.fill(p.snow||0);world.clouds.length=0;
 for(let i=0;i<8;i++)emitCloud(world,world.width*(.08+Math.random()*.84),world.height*(.13+Math.random()*.32),p.cloud);
 for(const [id,key,suffix] of [['temperature','temperature','°C'],['humidity','humidity','٪'],['pressure','pressure',' hPa'],['wind','wind',' km/h']]){$('#'+id).value=world[key];updateValue('#'+id+'Value',world[key],suffix)}
 $('#mapPreset').value=world.map;$('#sceneName').textContent=MAPS[world.map].name;toast('سناریو فعال شد: '+p.map);$$('.tab')[0].click();
}
for(const [id,key,suffix] of [['temperature','temperature','°C'],['humidity','humidity','٪'],['pressure','pressure',' hPa'],['wind','wind',' km/h']]){
 $('#'+id).addEventListener('input',e=>{world[key]=Number(e.target.value);updateValue('#'+id+'Value',world[key],suffix)});
}
$$('[data-precip]').forEach(btn=>btn.addEventListener('click',()=>{$$('[data-precip]').forEach(x=>x.classList.toggle('selected',x===btn));world.precipitation=btn.dataset.precip;toast('بارش: '+btn.textContent)}));
$$('[data-speed]').forEach(btn=>btn.addEventListener('click',()=>{$$('[data-speed]').forEach(x=>x.classList.toggle('selected',x===btn));world.speed=Number(btn.dataset.speed)}));
$$('.tab').forEach(btn=>btn.addEventListener('click',()=>{$$('.tab').forEach(x=>x.classList.toggle('active',x===btn));$$('.tab-panel').forEach(x=>x.classList.toggle('active',x.id==='panel-'+btn.dataset.tab))}));
$('#mapPreset').addEventListener('change',e=>{setMap(world,e.target.value);world.snowpack.fill(0);scene?.panTo(0);$('#sceneName').textContent=MAPS[world.map].name;syncMapNav();toast('نقشه جدید بارگذاری شد: '+MAPS[world.map].name)});
$('#cloudType').addEventListener('change',e=>world.cloudType=e.target.value);
$('#windDirection').addEventListener('change',e=>{world.windDirection=Number(e.target.value);toast('جهت باد تغییر کرد')});
$('#seasonPreset').addEventListener('change',e=>{changeSeason(world,e.target.value);$('#temperature').value=world.temperature;updateValue('#tempValue',world.temperature,'°C');toast('فصل جدید: '+e.target.options[e.target.selectedIndex].text)});
$('#cloudBurstBtn').addEventListener('click',()=>{const types=world.cloudType==='auto'?['cumulus','stratus','cirrus','cumulonimbus','altocumulus']:Array(5).fill(world.cloudType);types.forEach((type,i)=>emitCloud(world,world.width*(.15+i*.16),world.height*(.18+Math.random()*.24),type));toast('چند توده ابر وارد جو شدند')});
$('#seedCloudBtn').addEventListener('click',()=>{emitCloud(world,world.width*.55,world.height*.26,world.cloudType);toast('ابر تازه ایجاد شد')});
$('#avalancheBtn').addEventListener('click',()=>{const mass=triggerAvalanche(world);toast('بهمن آغاز شد · برف لغزیده: '+fa(mass))});
$('#evaporateBtn').addEventListener('click',()=>{world.humidity=Math.min(100,world.humidity+18);for(let i=0;i<45;i++)world.vapor.push({x:Math.random()*world.width,y:world.height*.7+Math.random()*30,vx:(Math.random()-.5)*.4,vy:-.3-Math.random()*.9,life:2+Math.random()*4,size:2+Math.random()*4});$('#humidity').value=world.humidity;updateValue('#humidityValue',world.humidity,'٪');toast('تبخیر شدید آغاز شد؛ بخار در حال صعود است')});
$('#fogBtn').addEventListener('click',()=>{for(let i=0;i<14;i++)world.fog.push({x:Math.random()*world.width,y:world.height*(.68+Math.random()*.12),scale:.7+Math.random()*1.7,vx:(Math.random()-.5)*.14,alpha:.1+Math.random()*.1,life:30+Math.random()*25});toast('مه نزدیک سطح زمین تشکیل شد')});
$('#lakeBtn').addEventListener('click',()=>{setMap(world,'lake');world.lakeLevel=Math.min(1,world.lakeLevel+.35);$('#mapPreset').value='lake';toast('حوضه دریاچه پرآب شد')});
$('#lightningBtn').addEventListener('click',()=>{world.lightnings.push({x:world.width*.57,y:world.height*.24,life:.22});toast('تخلیه الکتریکی در آسمان')});
$('#coldFrontBtn').addEventListener('click',()=>{addFront(world,'cold',(scene?.cameraX||0)+(scene?.viewportWidth||host.clientWidth)*.78,.82);toast('جبهه سرد وارد سامانه شد')});
$('#warmFrontBtn').addEventListener('click',()=>{addFront(world,'warm',(scene?.cameraX||0)+(scene?.viewportWidth||host.clientWidth)*.22,.72);toast('جبهه گرم وارد سامانه شد')});
$('#resetBtn').addEventListener('click',()=>{if(confirm('پارامترها و جهان از نو ساخته شوند؟'))location.reload()});
$('#pauseBtn').addEventListener('click',()=>{world.paused=!world.paused;$('#pauseGlyph').textContent=world.paused?'▶':'Ⅱ';$('#engineStatus').textContent=world.paused?'شبیه‌سازی متوقف است':'موتور فیزیک فعال'});
$('#fullscreenBtn').addEventListener('click',()=>document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.());
for(const [id,key] of [['autoConvection','convection'],['autoPrecip','autoPrecip'],['orographicLift','orographic'],['autoAvalanche','autoAvalanche'],['vaporFX','vaporFX']])$('#'+id).addEventListener('change',e=>world[key]=e.target.checked);
for(const [id,key] of [['quality','quality'],['cloudDetail','detail'],['volumetric','vol'],['shadows','shadows'],['bloom','bloom'],['precipFX','precipFX']]){
 $('#'+id).addEventListener('input',e=>{world[key]=id==='quality'?e.target.value:Number(e.target.value);const out=$('#'+id+'Value');if(out)out.textContent=fa(world[key])+(id==='cloudDetail'?'':'٪')});
}
$('#shaderPreset').addEventListener('change',e=>{world.shader=e.target.value;toast('پروفایل شیدر: '+e.target.options[e.target.selectedIndex].text)});
$$('[data-scenario]').forEach(btn=>btn.addEventListener('click',()=>activateScenario(btn.dataset.scenario)));
world.activeTool='cloud';
$$('[data-tool]').forEach(btn=>btn.addEventListener('click',()=>{$$('[data-tool]').forEach(x=>x.classList.toggle('active',x===btn));world.activeTool=btn.dataset.tool;toast('ابزار فعال: '+btn.dataset.label)}));
$('#recordBtn').addEventListener('click',()=>{
 if(!recording){recording=true;recordFrames=[];lastRecordAt=0;$('#recordBtn').textContent='■ توقف ضبط';$('#recordBtn').classList.add('recording');$('#recordStatus').textContent='در حال ضبط';toast('ضبط جهان آغاز شد')}
 else{recording=false;world._lastFrames=recordFrames.slice();$('#recordBtn').textContent='● شروع ضبط';$('#recordBtn').classList.remove('recording');$('#recordStatus').textContent='آماده پخش';$('#playBtn').disabled=!recordFrames.length;$('#timeline').disabled=!recordFrames.length;$('#timeline').max=Math.max(1,recordFrames.length-1);$('#timelineDuration').textContent=fa(recordFrames.length*.5)+' ثانیه';toast('ضبط پایان یافت: '+fa(recordFrames.length)+' فریم')}
});
$('#playBtn').addEventListener('click',()=>{if(!world._lastFrames?.length)return;playback=world._lastFrames;playFrame=0;world.paused=true;toast('بازپخش آغاز شد')});
$('#timeline').addEventListener('input',e=>{const f=world._lastFrames?.[Number(e.target.value)];if(f)restore(f)});
$('#saveBtn').addEventListener('click',()=>{let list=[];try{list=JSON.parse(localStorage.getItem(saveKey)||'[]')}catch{}list.unshift({name:'آزمایش '+fa(list.length+1),date:Date.now(),state:snapshot()});localStorage.setItem(saveKey,JSON.stringify(list.slice(0,20)));renderSaved();toast('وضعیت جهان روی دستگاه ذخیره شد')});
$('#loadBtn').addEventListener('click',()=>{let list=[];try{list=JSON.parse(localStorage.getItem(saveKey)||'[]')}catch{}if(list[0]){restore(list[0].state);toast('آخرین آزمایش بازیابی شد')}else toast('ذخیره‌ای پیدا نشد')});
renderSaved();
$('#mapPrevBtn').addEventListener('click',()=>{scene?.panBy(-(scene?.viewportWidth||host.clientWidth)*.82);syncMapNav()});
$('#mapNextBtn').addEventListener('click',()=>{scene?.panBy((scene?.viewportWidth||host.clientWidth)*.82);syncMapNav()});
$('#mapHomeBtn').addEventListener('click',()=>{scene?.panTo(0);syncMapNav()});
try{scene=await createScene(host,world,(x,y)=>{
 const tool=world.activeTool||'cloud';
 if(tool==='cloud'){emitCloud(world,x,y,world.cloudType);toast('ابر جدید در لایه جو تشکیل شد');return;}
 if(tool==='heat'){world.temperature=Math.min(45,world.temperature+5);$('#temperature').value=world.temperature;updateValue('#tempValue',world.temperature,'°C');toast('گرمایش موضعی: دمای هوا افزایش یافت');}
 if(tool==='moisture'){world.humidity=Math.min(100,world.humidity+12);$('#humidity').value=world.humidity;updateValue('#humidityValue',world.humidity,'٪');toast('افزایش رطوبت در آزمایش');}
 if(tool==='pressure'){world.pressure=Math.max(900,world.pressure-8);$('#pressure').value=world.pressure;updateValue('#pressureValue',world.pressure,' hPa');toast('هسته کم‌فشار تقویت شد');}
 if(tool==='wind'){world.wind=Math.min(160,world.wind+12);$('#wind').value=world.wind;updateValue('#windValue',world.wind,' km/h');toast('باد تقویت شد');}
 if(tool==='low'||tool==='high'){addPressureCenter(world,tool,x,y,tool==='low'?22:18,Math.max(100,world.width*.1));toast(tool==='low'?'مرکز کم‌فشار ساخته شد':'مرکز پرفشار ساخته شد');}
});}
catch(error){console.error('Graphics engine failed after UI initialization:',error);$('#engineStatus').textContent='موتور گرافیکی در حالت محدود';toast('رندرگر در دسترس نیست؛ کنترل‌های شبیه‌سازی فعال هستند');scene={app:{ticker:{add(){}}},render(){},dispose(){},panBy(){return 0},panTo(){return 0},get cameraX(){return 0},get viewportWidth(){return host.clientWidth||900}};}
syncMapNav();
scene.app.ticker.add(ticker=>{
 const dt=Math.min(40,ticker.deltaMS||16);
 if(playback){const f=playback[playFrame++];if(f){restore(f);$('#timeline').value=playFrame-1}else{playback=null;world.paused=false;$('#timeline').value=0}}
 else stepWorld(world,dt);
 if(recording&&performance.now()-lastRecordAt>500){recordFrames.push(snapshot());lastRecordAt=performance.now();if(recordFrames.length>300)recordFrames.shift()}
 scene.render(world);syncHud();if(++soundingTick%30===0)syncSounding();
});
window.addEventListener('beforeunload',()=>scene.dispose());
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
