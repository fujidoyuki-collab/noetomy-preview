const VERSION="phase11d-rc1-headercompact7";
const HASHES={
  "index.html": "9008f582df444d9ae49ac01ea411fe42bdddad7a19489e9668cebb63946ac635",
  "icon-180.png": "557827e0eab402943d3494be62f9f0645ddeebded36035385188cbdc74189512",
  "icon-192.png": "2ade8e9d66e6df5e41044c8c0754b35d4de5a707defe2c6e8510d3d87ec0c94b",
  "icon-512.png": "78ba0bb8e5ead265a83e29a3e000e5879ac7d0ede69eb5da26bffc0726d405f5",
  "fonts/NotoSerifTC-VariableFont_wght-0.woff2": "782a854ed7818671fde72803488dd891cda5279fea5829a139ab477293e4bdcf",
  "fonts/NotoSerifTC-VariableFont_wght-1.woff2": "5ec0167569007d9a22ca3fb8d9a45635561c935d08ef035f7b8dc66ebe20ddde",
  "fonts/NotoSerifTC-VariableFont_wght-2.woff2": "a5f8428e593cd77d2f27ec423f3fadcec82100b59dc369b83e84ab602079231c",
  "fonts/NotoSerifTC-VariableFont_wght-3.woff2": "fd2a2cc30fa292750c1039d8032e5349d6ac4480afd6f189c07b5ab876b42bd7",
  "fonts/NotoSansTC-VariableFont_wght-0.woff2": "661780b9e0d9f6eb7bd67d1c8298129b833a83daf338fb28858e6cb41482a039",
  "fonts/NotoSansTC-VariableFont_wght-1.woff2": "bc16e6a40b7441e8419ea73e399953afa3e3969619d98a2ba79a85793001ddf9",
  "fonts/NotoSansTC-VariableFont_wght-2.woff2": "9e918b0e405ad9b213c14ec3e67d25cbdfe9835add604801db43295d6af19dec",
  "fonts/NotoSansTC-VariableFont_wght-3.woff2": "3ba12899e05950aed7f347dd15badfecc8a447f9ba3c26e08923803f51d6c6d1",
  "fonts/Cinzel-VariableFont_wght-0.woff2": "d6ac32bb9d187f121946f343cfa0d77f8d20912a49a3d3d45fde7b4ca8e1d61e",
  "fonts/IBMPlexMono-Regular-0.woff2": "34240054a620376550e89cafd031d4305988d992a48ed3e61e545e34c66c23c8",
  "fonts/IBMPlexMono-Bold-0.woff2": "a585716d217d0d111c2aac1194e475420ca9b3238806b747209f18d82b787bcc"
};
const PREFIX='noetomy-static:'+self.registration.scope+':';
const CACHE=PREFIX+VERSION;
const home=new URL('index.html',self.registration.scope).href;
const urls=new Map(Object.entries(HASHES).map(([p,h])=>[new URL(p,self.registration.scope).href,h]));
async function verified(response,hash){if(!response.ok||response.redirected)throw Error('resource unavailable');const bytes=await response.clone().arrayBuffer();const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==hash)throw Error('resource hash mismatch');return response;}
async function validHit(c,url,hash){const hit=await c.match(url);if(!hit)return null;try{return await verified(hit,hash);}catch{return null;}}
async function repair(c,url,hash,onWriteFailure){const hit=await validHit(c,url,hash);if(hit)return hit;const fresh=await verified(await fetch(url,{cache:'no-store',credentials:'same-origin',redirect:'error'}),hash);try{await c.put(url,fresh.clone());}catch(err){if(!onWriteFailure)throw err;await onWriteFailure();}return fresh;}
self.addEventListener('install',e=>e.waitUntil((async()=>{const existed=await caches.has(CACHE);const c=await caches.open(CACHE);try{for(const [url,hash] of urls)await repair(c,url,hash);}catch(err){if(!existed)await caches.delete(CACHE);throw err;}})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();for(const name of await caches.keys()){if(name.startsWith(PREFIX)&&name!==CACHE)await caches.delete(name);}})()));
async function complete(){if(!await caches.has(CACHE))return false;const c=await caches.open(CACHE);for(const [url,hash] of urls)if(!await validHit(c,url,hash))return false;return true;}
self.addEventListener('message',e=>{if(e.data?.type==='NOETOMY_OFFLINE_STATUS'&&e.ports[0])e.waitUntil(complete().then(ready=>e.ports[0].postMessage({version:VERSION,ready})).catch(()=>e.ports[0].postMessage({version:VERSION,ready:false})));});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);const root=new URL(self.registration.scope);if(u.origin!==root.origin)return;const key=e.request.mode==='navigate'&&(u.pathname===root.pathname||u.pathname===new URL(home).pathname)?home:u.href;if(!urls.has(key))return;e.respondWith((async()=>{const c=await caches.open(CACHE);return repair(c,key,urls.get(key),async()=>{try{for(const client of await self.clients.matchAll({type:"window"}))client.postMessage({type:"NOETOMY_CACHE_WRITE_FAILED"});}catch{}});})());});
self.addEventListener('message',e=>{
 if(e.data?.type!=='NOETOMY_ACTIVATE_UPDATE'||!e.ports?.[0])return;
 const port=e.ports[0];
 e.waitUntil((async()=>{
  try{
   const source=e.source,scope=self.registration.scope;
   if(!source?.id||!source.url?.startsWith(scope)){port.postMessage({ok:false,reason:'invalid-client'});return;}
   if(!await complete()){port.postMessage({ok:false,reason:'incomplete'});return;}
   const windows=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).filter(c=>c.url.startsWith(scope)&&c.id!==source.id);
   if(windows.length){port.postMessage({ok:false,reason:'other-clients'});return;}
   await self.skipWaiting();port.postMessage({ok:true});
  }catch{port.postMessage({ok:false,reason:'incomplete'});}
 })());
});
