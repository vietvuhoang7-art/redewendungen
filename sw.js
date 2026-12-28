const V='rdt-11fc8bae71c5',FILES=["./", "bricolage.woff2", "icon-180.png", "icon-512.png", "index.html", "manifest.webmanifest", "schibsted.woff2", "start.html", "stock.json", "widget.js", "widget.json"];
const DATA=/\/(stock|widget)\.json$/;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
/* 'rdt-auto' marks that the open pages can update themselves. Pages from before that are reloaded here, once. */
self.addEventListener('activate',e=>e.waitUntil((async()=>{const k=await caches.keys(),old=k.filter(n=>n.startsWith('rdt-')&&n!==V&&n!=='rdt-auto');
  await Promise.all(old.map(n=>caches.delete(n)));await self.clients.claim();
  if(!k.includes('rdt-auto')){await caches.open('rdt-auto');if(old.length)for(const c of await self.clients.matchAll({type:'window'}))c.navigate(c.url).catch(()=>{})}
})()));
self.addEventListener('message',e=>{if(e.data==='version'&&e.ports[0])e.ports[0].postMessage(V)});
const stored=r=>caches.open(V).then(c=>c.match(r,{ignoreSearch:true}));
/* phrases: newest from the network, after 3 seconds or offline the stored ones. Everything else: stored first. */
async function data(r){
  const net=fetch(r.url,{cache:'no-cache'}).then(async x=>{if(!x.ok)throw 0;const c=await caches.open(V);await c.put(r.url,x.clone());return x});
  net.catch(()=>{});
  const old=await stored(r);if(!old)return net;
  return Promise.race([net,new Promise(k=>setTimeout(()=>k(old),3000))]).catch(()=>old);
}
/* pages: the newest from the network, after 2.5 seconds or offline the stored one */
async function page(r){const net=fetch(r.url,{cache:'no-cache'}).then(x=>{if(!x.ok)throw 0;return x});net.catch(()=>{});
  const old=await stored(r);if(!old)return net;
  return Promise.race([net,new Promise(k=>setTimeout(()=>k(old),2500))]).catch(()=>old)}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  e.respondWith(DATA.test(u.pathname)?data(r):r.mode==='navigate'?page(r):stored(r).then(x=>x||fetch(r)))});
