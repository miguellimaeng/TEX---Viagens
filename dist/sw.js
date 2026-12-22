// TEX Viagens: funcionamento sem internet.
// O app (telas, scripts, base mundial) fica guardado no aparelho; as buscas de preços sempre vão à internet.
var VERSION='__VERSION__';
var APP='tex-app-'+VERSION, MAPS='tex-mapas', EXTRA='tex-extra';
var SHELL=['./','index.html','style.css','config.js','account.js','world-data.js','world.js','app.js','globe.js','routes.js','expenses.js','fares.js','services.js','companion.js','phrases.js','offline.js','approve.js','travel-mode.js','diary.js','destination.js','cloud.js','backup.js','planning.js','manifest.webmanifest',
  'assets/leaflet/leaflet.js','assets/leaflet/leaflet.css','assets/leaflet/images/marker-icon.png','assets/leaflet/images/marker-shadow.png','assets/leaflet/images/layers.png',
  'assets/atlas.png','assets/BarlowCondensed_700Bold.ttf','assets/DMSans_400Regular.ttf','assets/icon-192.png','assets/apple-touch-icon.png',
  'assets/florianopolis.jpg','assets/rio.jpg','assets/salvador.jpg','assets/lisboa.jpg'];
self.addEventListener('install',function(e){e.waitUntil(caches.open(APP).then(function(c){return c.addAll(SHELL);}).then(function(){return self.skipWaiting();}));});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(keys){return Promise.all(keys.filter(function(k){return k.indexOf('tex-app-')===0&&k!==APP;}).map(function(k){return caches.delete(k);}));}).then(function(){return self.clients.claim();}));});
var MAX_TILES=1500;
function trimTiles(){caches.open(MAPS).then(function(c){c.keys().then(function(keys){if(keys.length>MAX_TILES)keys.slice(0,keys.length-MAX_TILES).forEach(function(k){c.delete(k);});});});}
self.addEventListener('fetch',function(e){
  var req=e.request,url=new URL(req.url);
  if(req.method!=='GET')return;
  if(url.origin===location.origin&&url.pathname.indexOf('/api/')===0)return; // preços: sempre online
  if(url.hostname==='tile.openstreetmap.org'){ // mapas vistos ficam guardados para usar sem internet
    e.respondWith(caches.open(MAPS).then(function(c){return c.match(req).then(function(hit){
      var net=fetch(req).then(function(res){if(res.ok||res.type==='opaque'){c.put(req,res.clone());trimTiles();}return res;}).catch(function(){return hit;});
      return hit||net;});}));
    return;
  }
  if(url.origin!==location.origin)return;
  if(req.mode==='navigate'){ // página: tenta a versão nova, senão abre a guardada
    e.respondWith(fetch(req).then(function(res){var copy=res.clone();caches.open(APP).then(function(c){c.put('index.html',copy);});return res;}).catch(function(){return caches.match('index.html',{ignoreSearch:true});}));
    return;
  }
  e.respondWith(caches.match(req,{ignoreSearch:true}).then(function(hit){
    return hit||fetch(req).then(function(res){if(res.ok&&url.pathname.indexOf('/assets/')>=0){var copy=res.clone();caches.open(EXTRA).then(function(c){c.put(req,copy);});}return res;});
  }));
});
