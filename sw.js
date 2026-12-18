// App única: cachea la app, el motor, los datos del SRD y los personajes.
const CACHE="companion-v12";
const FILES=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png",
  "app/rules.js","app/sheet.js","app/generator.js","app/wizard.js","app/drive.js","app/config.js","app/cloud.js","data/i18n/es.json","data/custom/shared.json",
  ...["classes","spells","species","backgrounds","feats","weapons","armor","items"].map(k=>`data/srd-5.2/${k}.json`),
  "characters/index.json","characters/herneval.json","herneval/portrait.svg"];
self.addEventListener("install",e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"}))))); self.skipWaiting(); });
self.addEventListener("activate",e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith("companion-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener("fetch",e=>{ if(e.request.method!=="GET" || new URL(e.request.url).origin!==location.origin) return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{ if(res.ok){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(e.request,copy)); } return res; }).catch(()=>e.request.mode==="navigate"?caches.match("index.html"):Response.error())));
});
