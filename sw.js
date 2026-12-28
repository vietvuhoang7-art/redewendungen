const V='rdt-0075c47ff0a6',FILES=["./", "bricolage.woff2", "icon-180.png", "icon-512.png", "index.html", "manifest.webmanifest", "schibsted.woff2", "start.html", "stock.json", "widget.js", "widget.json"];
const DATA=/\/(stock|widget)\.json$/;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('rdt-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const stored=r=>caches.open(V).then(c=>c.match(r,{ignoreSearch:true}));
/* phrases: newest from the network, after 3 seconds or offline the stored ones. Everything else: stored first. */
async function data(r){
  const net=fetch(r.url,{cache:'no-cache'}).then(async x=>{if(!x.ok)throw 0;const c=await caches.open(V);await c.put(r.url,x.clone());return x});
  net.catch(()=>{});
  const old=await stored(r);if(!old)return net;
  return Promise.race([net,new Promise(k=>setTimeout(()=>k(old),3000))]).catch(()=>old);
}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith(DATA.test(u.pathname)?data(r):stored(r).then(x=>x||fetch(r)))});
