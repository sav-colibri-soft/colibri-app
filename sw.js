// === scripts/web-sw.js — source du GARDIEN HORS LIGNE de Colibri web (v1.0.2) — 08/12/2026 ===
// v1.0.2 : la RACINE de l'application (« /app/ », « /app/?… »), demandée autrement qu'en navigation, est
//          servie par 'index.html' en cache comme une navigation. Constat JD 08/12 : à chaque ouverture,
//          en ligne comme hors ligne, Chrome demandait « /app/ » hors navigation (vérification hors ligne
//          de l'application installable) → absent du cache depuis v1.0.1 → réseau → « The FetchEvent for
//          https://colibri-soft.com/app/ resulted in a network error » + « Failed to fetch » (ligne 62).
//          Les ouvertures réelles n'étaient pas touchées (navigation → 'index.html'). Aucune précopie en plus.
// v1.0.1 : './' retiré de la précopie (doublon de index.html, ~6 Mo de moins à la 1re visite).
// PWA S5a. Ce fichier n'est PAS publié tel quel : build.py --web le copie en web/sw.js en
// remplaçant les deux repères :
//   6.30.1385  → version de package.json (ex. 6.30.1335)
//   0bc44e8a2265e58e8b5d36bd93d7a6bf25a11729f54b88ca96f1d326ac823c23 → SHA-256 de web/index.html (détecte une republication au même numéro)
// Tout changement de l'un ou de l'autre change sw.js octet pour octet → le navigateur installe
// le nouveau gardien EN ATTENTE ; Colibri (webshim) affiche alors le bandeau
// « Une nouvelle version de Colibri est prête » et n'active qu'au clic (message SKIP_WAITING).
//
// Stratégie :
//   - install  : précopie des fichiers de l'application (requêtes cache:'reload' → ignore le
//                cache HTTP de l'hébergeur), PAS d'activation automatique (pas de skipWaiting) ;
//                le nouveau gardien prend la main au clic sur « Recharger maintenant », ou de lui-même
//                quand toutes les fenêtres Colibri ont été fermées (prochaine ouverture = nouvelle version) ;
//   - activate : purge des anciens caches colibri-* ; prise en main des pages ouvertes ;
//   - fetch    : cache d'abord (Colibri s'ouvre hors ligne), réseau en repli.
// Les DONNÉES ne passent jamais ici : elles restent dans le dossier du PC (webshim).
// RÈGLES : pas de template literals ; aucune dépendance externe.
// ============================================================

'use strict';

var VERSION    = '6.30.1385';
var EMPREINTE  = '0bc44e8a2265e58e8b5d36bd93d7a6bf25a11729f54b88ca96f1d326ac823c23';
var CACHE      = 'colibri-' + VERSION + '-' + EMPREINTE.slice(0, 12);
// './' n'est PAS précopié : une navigation est toujours servie par 'index.html' (voir fetch),
// ce qui évite de télécharger deux fois les ~6 Mo de Colibri à la première visite.
var FICHIERS   = ['index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){
    return Promise.all(FICHIERS.map(function(f){
      return fetch(new Request(f, { cache: 'reload' })).then(function(r){
        if (!r.ok) throw new Error(f + ' : HTTP ' + r.status);
        return c.put(f, r);
      });
    }));
  }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(noms){
    return Promise.all(noms.filter(function(n){ return n.indexOf('colibri-') === 0 && n !== CACHE; })
      .map(function(n){ return caches.delete(n); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('message', function(e){
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data && e.data.type === 'VERSION' && e.ports && e.ports[0]) e.ports[0].postMessage({ version: VERSION, empreinte: EMPREINTE });
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  var nav = (req.mode === 'navigate');
  // v1.0.2 — racine de la portée (« ./ », avec ou sans paramètres) = la même page que 'index.html'
  var racine = (new URL(req.url).pathname === new URL('./', self.registration.scope).pathname);
  e.respondWith(caches.open(CACHE).then(function(c){
    var cle = (nav || racine) ? 'index.html' : req;
    return c.match(cle, { ignoreSearch: true }).then(function(r){
      return r || fetch(req);
    });
  }));
});
