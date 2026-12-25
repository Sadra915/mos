const CACHE='atmos2d-v14';
const FILES=['./','./index.html','./styles.css','./app.js','./manifest.webmanifest','./src/main.js','./src/maps.js','./src/physics.js','./src/hydrology.js','./src/atmosphere.js','./src/cloud-microphysics.js','./src/canvas-fallback.js','./src/weather-systems.js','./src/synoptic.js','./src/render.js','./src/visual-atmosphere.js','./src/visual-quality.js'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('atmos2d-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
 const url=event.request.url;
 if(url.startsWith('https://cdn.jsdelivr.net/npm/pixi.js@8.24.0/')){
  event.respondWith(caches.open(CACHE).then(async cache=>{const cached=await cache.match(event.request);if(cached)return cached;const response=await fetch(event.request);if(response.ok)cache.put(event.request,response.clone());return response;}));
  return;
 }
 if(event.request.method!=='GET'||new URL(url).origin!==self.location.origin)return;
 event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{const clone=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,clone));return response;}).catch(()=>caches.match('./index.html'))));
});