/**
 * Service Worker per Hevy Gym Tracker
 * Gestisce caching offline per installazione PWA
 */

const CACHE_NAME = "hevy-gym-v6"; // v6: dischi, riscaldamento/drop set, note macchinario, settimana e muscoli
const ASSETS_TO_CACHE = [
  "./",
  "./index.html",
  "./css/style.css",
  "./fonts/barlow-latin-400-normal.woff2",
  "./fonts/barlow-latin-500-normal.woff2",
  "./fonts/barlow-latin-600-normal.woff2",
  "./fonts/barlow-latin-700-normal.woff2",
  "./fonts/barlow-condensed-latin-600-normal.woff2",
  "./fonts/barlow-condensed-latin-700-normal.woff2",
  "./fonts/barlow-condensed-latin-800-normal.woff2",
  "./js/data.js",
  "./js/anatomy.js",
  "./js/store.js",
  "./js/timer.js",
  "./js/charts.js",
  "./js/share.js",
  "./js/cloud-config.js",
  "./js/cloud.js",
  "./js/friends.js",
  "./js/app.js",
  "./manifest.json",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

const MACHINE_ASSETS = [
  "./machines/panatta-pl-chest-press.webp",
  "./machines/panatta-pl-incline-chest-press.webp",
  "./machines/panatta-pl-decline-chest-press.webp",
  "./machines/panatta-sel-chest-press.webp",
  "./machines/panatta-sel-pec-fly-rear-delt.webp",
  "./machines/panatta-sel-pectoral-machine.webp",
  "./machines/panatta-pl-lat-pulldown.webp",
  "./machines/panatta-pl-high-row.webp",
  "./machines/panatta-pl-row.webp",
  "./machines/panatta-pl-tbar-row.webp",
  "./machines/panatta-sel-lat-pulldown.webp",
  "./machines/panatta-sel-low-row.webp",
  "./machines/panatta-sel-vertical-row.webp",
  "./machines/panatta-pendulum-squat.webp",
  "./machines/panatta-super-squat.webp",
  "./machines/panatta-pl-hack-squat.webp",
  "./machines/panatta-pl-leg-press-45.webp",
  "./machines/panatta-pl-lying-leg-curl.webp",
  "./machines/panatta-pl-hip-thrust.webp",
  "./machines/panatta-sel-horizontal-leg-press.webp",
  "./machines/panatta-sel-leg-extension.webp",
  "./machines/panatta-sel-lying-leg-curl.webp",
  "./machines/panatta-sel-seated-leg-curl.webp",
  "./machines/panatta-sel-abductor-adductor.webp",
  "./machines/panatta-pl-shoulder-press.webp",
  "./machines/panatta-sel-shoulder-press.webp",
  "./machines/panatta-sel-lateral-raise.webp",
  "./machines/panatta-sel-arm-machine.webp"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        await cache.addAll(ASSETS_TO_CACHE);
      } catch (err) {
        console.warn("Alcuni file core non sono stati pre-caricati nella cache:", err);
      }
      // Pre-cache best-effort delle immagini dei macchinari /machines/ (se presenti sul server)
      await Promise.allSettled(
        MACHINE_ASSETS.map(async (assetUrl) => {
          try {
            const res = await fetch(assetUrl);
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch (_) {
            // Immagine opzionale assente: gestita da fallbackIcon SVG nell'app
          }
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Ignora richieste non-GET o chrome-extension
  if (event.request.method !== "GET" || !event.request.url.startsWith("http")) {
    return;
  }

  const reqUrl = new URL(event.request.url);
  const isSameOrigin = reqUrl.origin === self.location.origin;
  const isMachineOrIcon =
    isSameOrigin &&
    (reqUrl.pathname.includes("/machines/") || reqUrl.pathname.includes("/icons/"));

  if (isMachineOrIcon) {
    // Cache-First per miniature macchinari /machines/ e icone PWA
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        }).catch(() => Response.error());
      })
    );
    return;
  }

  // Network-First per HTML/CSS/JS dell'app con fallback automatico offline in cache
  event.respondWith(
    fetch(event.request).then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200 && isSameOrigin) {
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
      }
      return networkResponse;
    }).catch(() => {
      return caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        if (event.request.mode === "navigate") {
          return caches.match("./index.html");
        }
        return Response.error();
      });
    })
  );
});

// Tocco sulla notifica "Recupero terminato": riporta in primo piano l'app
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});
