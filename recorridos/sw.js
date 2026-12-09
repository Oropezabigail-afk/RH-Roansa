/* Service worker de ROANSA Recorridos.
   - Archivos propios de la app: red primero (siempre la versión más nueva), caché si no hay señal.
   - Librerías de CDN (supabase, jsPDF, Chart.js): caché primero.
   - Supabase (datos, login, archivos): nunca se guarda en caché. */
var CACHE = "roansa-recorridos-v3";
var SHELL = ["./", "./index.html", "./recorridos-comun.js", "./recorridos-pdf.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
var CDN = ["cdn.jsdelivr.net", "cdnjs.cloudflare.com"];

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(SHELL.map(function(u){ return c.add(u).catch(function(){}); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener("fetch", function(e){
  var req = e.request;
  if(req.method !== "GET") return;
  var url = new URL(req.url);
  if(url.hostname.indexOf("supabase.co") !== -1) return;
  if(url.origin === self.location.origin){
    e.respondWith(fetch(req, { cache: "no-cache" }).then(function(res){
      if(res && res.ok){ var copia = res.clone(); caches.open(CACHE).then(function(c){ c.put(req, copia); }); }
      return res;
    }).catch(function(){ return caches.match(req); }));
    return;
  }
  if(CDN.indexOf(url.hostname) !== -1){
    e.respondWith(caches.match(req).then(function(hit){
      return hit || fetch(req).then(function(res){
        var copia = res.clone();
        caches.open(CACHE).then(function(c){ c.put(req, copia); });
        return res;
      });
    }));
  }
});
