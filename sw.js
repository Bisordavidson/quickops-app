const CACHE="quickops-shell-v10";
const CORE=["./","./index.html","./styles.css?v=10","./app.js?v=10",
  "./jszip.browser.js","./manifest.webmanifest","./icon-192.png","./icon-512.png",
  "./Manrope_400Regular.ttf","./Manrope_700Bold.ttf","./SpaceGrotesk_700Bold.ttf"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("quickops-shell-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==location.origin&&url.hostname!=="cdn.jsdelivr.net")return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    if(req.mode==="navigate"){
      try{const res=await fetch(req);if(res.ok)await cache.put("./index.html",res.clone());return res}
      catch{return (await cache.match("./index.html"))||Response.error()}
    }
    const hit=await cache.match(req);if(hit)return hit;
    const res=await fetch(req);
    if(res.ok||res.type==="opaque")await cache.put(req,res.clone());
    return res;
  })());
});
