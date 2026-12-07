/* Deutsch A1 service worker: offline shell + cached audio.
   Code and HTML are network-first so a new deploy shows up on the next visit;
   audio and fonts are cache-first so replays and offline study are instant. */
var V = 'a1-shell-635ad8c';
var MEDIA = 'a1-media';
var SHELL = ['./', './index.html', './main.css', './theme.css', './main.js', './manifest.webmanifest', './favicon.svg', './icons/icon-192.png', './icons/icon-512.png'];
var MEDIA_MAX = 400;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(V).then(function (c) {
      return Promise.all(SHELL.map(function (u) {
        return c.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (ks) {
      return Promise.all(ks.map(function (k) {
        if (k !== V && k !== MEDIA) return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function trimMedia() {
  caches.open(MEDIA).then(function (c) {
    c.keys().then(function (ks) {
      if (ks.length <= MEDIA_MAX) return;
      return Promise.all(ks.slice(0, ks.length - MEDIA_MAX).map(function (r) { return c.delete(r); }));
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  var path = url.pathname;
  var isCode = /\.(js|css|webmanifest)$/.test(path) || path.slice(-1) === '/';
  var isMedia = /\.(mp3|m4a|wav|woff2?|otf|ttf|png|jpg|jpeg|webp|svg)$/.test(path);

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(V).then(function (c) { c.put('./index.html', cp); });
        return r;
      }).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  if (isCode) {
    e.respondWith(
      fetch(req).then(function (r) {
        if (r && r.ok) { var cp = r.clone(); caches.open(V).then(function (c) { c.put(req, cp); }); }
        return r;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  if (isMedia) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        if (hit) return hit;
        return fetch(req).then(function (r) {
          if (r && r.ok) {
            var cp = r.clone();
            caches.open(MEDIA).then(function (c) { c.put(req, cp).then(trimMedia); });
          }
          return r;
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        if (r && r.ok) { var cp = r.clone(); caches.open(V).then(function (c) { c.put(req, cp); }); }
        return r;
      });
    })
  );
});
