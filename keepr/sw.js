const C='keepr-v1',LOGOS='keepr-logos';
const FILES=['./','index.html','manifest.json','icon-180.png','icon-192.png','icon-512.png','lib/JsBarcode.all.min.js','lib/qrcode.js','lib/html5-qrcode.min.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==LOGOS).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
 const u=e.request.url;if(e.request.method!=='GET')return;
 // Logos: einmal laden, dann vom Handy (auch offline)
 if(u.startsWith('https://cdn.brandfetch.io/')){
  e.respondWith(caches.open(LOGOS).then(c=>c.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}))));return}
 if(!u.startsWith(self.location.origin))return;
 // App-Dateien: erst Netz (für Updates), sonst Cache
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():self.clients.openWindow('./')))});
