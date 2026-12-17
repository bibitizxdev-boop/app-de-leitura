/* Lua & Capítulo — service worker
   Deixa o app instalável e funcionando offline.
   A página em si é buscada primeiro na rede (pra sempre pegar a versão
   mais nova quando houver internet); sem internet, abre a cópia guardada. */
var CACHE = "lua-e-capitulo-v1";
var ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(ARQUIVOS.map(function (url) {
        return cache.add(url).catch(function () { /* segue sem esse arquivo */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.map(function (nome) {
        return nome === CACHE ? null : caches.delete(nome);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* fontes etc.: rede normal */

  /* Abrir o app / navegar: rede primeiro, cópia guardada se estiver offline */
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        var copia = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put("./index.html", copia); });
        return res;
      }).catch(function () {
        return caches.match("./index.html").then(function (guardada) {
          return guardada || caches.match("./");
        });
      })
    );
    return;
  }

  /* Ícones e manifest: cópia guardada na hora, atualiza em segundo plano */
  event.respondWith(
    caches.match(req).then(function (guardada) {
      var rede = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copia = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copia); });
        }
        return res;
      }).catch(function () { return guardada; });
      return guardada || rede;
    })
  );
});
