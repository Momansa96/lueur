/*
 * Service worker minimal : coquille applicative seulement.
 *
 * Il ne met en cache aucune donnee, et n'en mettra jamais. Le journal et l'humeur
 * vivent en IndexedDB, qui est leur source de verite unique (decision D-001) ; un
 * cache de reponses en creerait une seconde copie, qui divergerait sans qu'on
 * puisse la corriger a distance.
 *
 * Il ne rend pas non plus l'application disponible hors ligne au sens complet : au
 * jalon 0 il se contente de servir la coquille deja visitee. La strategie hors ligne
 * reelle est un livrable du jalon 1.
 */

const CACHE_NAME = 'lueur-shell-v1'
const SHELL = ['/', '/index.html', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)))
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request

  // Seules les navigations sont servies depuis le cache. Tout le reste - et en
  // particulier les futurs appels d'API - passe directement au reseau : une reponse
  // de l'API servie depuis un cache serait une donnee perimee presentee comme fraiche.
  if (request.mode !== 'navigate') return

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match('/index.html')
      return cached ?? Response.error()
    })
  )
})
