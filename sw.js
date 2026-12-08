/* Global Max Islamic — Service Worker
   অ্যাপ শেল (HTML/CSS/JS/ফন্ট) ক্যাশ করে; ডাটা রিকোয়েস্ট সবসময় নেটওয়ার্কে যায়। */
var CACHE = 'gml-shell-v1';

var LOCAL = ['./', './index.html'];

var CDN = [
  'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap',
  'https://fonts.maateen.me/adorsho-lipi/font.css',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];

/* এই হোস্টগুলো কখনো ক্যাশ হবে না: ডাটা সরাসরি নেটওয়ার্ক থেকে আসবে */
var DATA_HOSTS = [
  'firestore.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebasestorage.googleapis.com'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      var jobs = [c.addAll(LOCAL).catch(function () {})];
      CDN.forEach(function (u) {
        jobs.push(
          fetch(u, { mode: 'no-cors' })
            .then(function (r) { return c.put(u, r); })
            .catch(function () {})
        );
      });
      return Promise.all(jobs);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  if (DATA_HOSTS.indexOf(url.hostname) !== -1) return; /* ডাটা: SW হস্তক্ষেপ করবে না */

  /* পেজ নেভিগেশন: আগে নেটওয়ার্ক, না পেলে ক্যাশ */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (r) {
        var copy = r.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return r;
      }).catch(function () {
        return caches.match('./index.html').then(function (m) { return m || caches.match('./'); });
      })
    );
    return;
  }

  /* স্ট্যাটিক ফাইল/ফন্ট: ক্যাশ থেকে দ্রুত দেখাও, পেছনে আপডেট করো */
  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && (r.ok || r.type === 'opaque')) {
          var copy = r.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});
