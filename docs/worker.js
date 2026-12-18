const prefix='little-flight-'+self.registration.scope+'-';
const current=prefix+'5';
const files=['./','index.html','manifest.webmanifest','style.css','game.js','engine.js',
  'fleet.js','sky.js','airliner.glb','rescue.glb','routes.js','relief.js','resorts.js','world.js','islands.js','rail.js','rail.bin','nunito.woff2','concorde.glb','icon180.png','icon192.png','icon512.png',
  'mustang.glb','b52.glb','blackbird.glb','concorde.webp','mustang.webp','b52.webp','blackbird.webp',
  'cloud0.webp','cloud1.webp','cloud2.webp','cloud3.webp'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(current).then(c=>c.addAll(files.map(path=>new Request(path,{cache:'reload'}))))
));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==current)await caches.delete(key);
  await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope))return;
  event.respondWith(caches.open(current).then(async c=>(await c.match(request,{ignoreSearch:true}))||fetch(request)))
})
