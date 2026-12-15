const C='zauberkochbuch-v1';
const FILES=['./','index.html','manifest.json','icon-180.png','icon-192.png','icon-512.png','fonts/fraunces-latin.woff2','fonts/fraunces-latin-ext.woff2','fonts/nunito-latin.woff2','fonts/nunito-latin-ext.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.location.origin))return;
 // erst Netz (damit Updates ankommen), ohne Netz vom Handy
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
