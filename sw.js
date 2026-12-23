// Работа без интернета. При каждом обновлении приложения увеличивай VERSION.
const PREFIX = 'horizon-', VERSION = 'v5', CACHE = PREFIX + VERSION; // чужие кэши на том же адресе не трогаем
const FILES = ['./', 'index.html', 'style.css', 'manifest.json', ...['app', 'ui', 'dom', 'logic', 'stats', 'fuel', 'motion', 'models', 'train', 'grams', 'store', 'lock', 'cosmos', 'home', 'tasks', 'money', 'health', 'sport', 'goals', 'diary', 'study', 'graphs', 'charts', 'search'].map((f) => `js/${f}.js`), ...['icon-192', 'icon-512', 'apple-touch-icon'].map((f) => `icons/${f}.png`), ...['tasks', 'money', 'health', 'sport', 'diary', 'goals', 'study', 'cup', 'medal'].flatMap((f) => [`models/${f}.webp`, `models/${f}-spin.webp`])];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith(PREFIX) && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
