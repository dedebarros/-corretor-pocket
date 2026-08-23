const CACHE='corretor-pocket-v2-3';
const ASSETS=['./','./index.html','./css/app.css?v=2.1','./js/db.js?v=2.1','./js/cloud.js?v=2.1','./js/app.js?v=2.1','./manifest.json'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())
));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET') return;
  e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(resp=>{
    const clone=resp.clone();caches.open(CACHE).then(c=>c.put(e.request,clone));return resp;
  }).catch(()=>caches.match('./index.html'))));
});
