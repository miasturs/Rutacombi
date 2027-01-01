const CACHE="rutacombi-shell-v4.3.1";
const CORE=["./","./index.html","./styles.css","./config.js","./app.js","./legal.js","./mapa-admin.js","./mejoras.js","./pantallas.js","./data/lugares.json","./data/transbus.json","./manifest.webmanifest","./assets/rutacombi-logo.png"];

self.addEventListener("install",event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting())
));

self.addEventListener("activate",event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(
    keys.filter(k=>k.startsWith("rutacombi-shell-")&&k!==CACHE).map(k=>caches.delete(k))
  )).then(()=>self.clients.claim())
));

self.addEventListener("fetch",event=>{
  const req=event.request,url=new URL(req.url);
  if(req.method!=="GET"||url.origin!==self.location.origin)return;

  // Navegación: red primero, fallback a index cacheado
  if(req.mode==="navigate"){
    event.respondWith(
      fetch(req).then(res=>{
        const copy=res.clone();
        caches.open(CACHE).then(c=>c.put("./index.html",copy));
        return res;
      }).catch(()=>caches.match("./index.html"))
    );
    return;
  }

  // CORE: RED PRIMERO (así siempre ves la última versión). Fallback a caché offline.
  if(CORE.some(path=>new URL(path,self.location.href).pathname===url.pathname)){
    event.respondWith(
      fetch(req).then(res=>{
        if(res.ok){
          const copy=res.clone();
          caches.open(CACHE).then(c=>c.put(req,copy));
        }
        return res;
      }).catch(()=>caches.match(req))
    );
    return;
  }
});
