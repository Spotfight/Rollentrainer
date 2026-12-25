// Service Worker: speichert die App-Dateien, damit sie auch offline startet.
//
// Strategie "erst Netz, dann Speicher": Wenn Internet da ist, kommt immer die
// neueste Version (wichtig, solange wir viel ändern). Ohne Internet wird die
// zuletzt gespeicherte Version genommen. Schriften kommen aus dem Speicher.

const SPEICHER = 'rollentrainer-v17';

const DATEIEN = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './img/start.webp',
  './js/app.js',
  './js/events.js',
  './js/settings.js',
  './js/zones.js',
  './js/physics.js',
  './js/screen.js',
  './js/devices.js',
  './js/ride.js',
  './js/ramptest.js',
  './js/workout.js',
  './js/workouts.js',
  './js/plan.js',
  './js/pulsregler.js',
  './js/speicher.js',
  './js/auswertung.js',
  './js/lib/three.js',
  './js/welt/strecke.js',
  './js/welt/welten.js',
  './js/welt/zufall.js',
  './js/welt/ferne.js',
  './js/welt/abschnitt.js',
  './js/welt/fahrer.js',
  './js/welt/trikot.js',
  './js/welt/formen.js',
  './js/welt/bauwerke.js',
  './js/welt/wesen.js',
  './js/welt/leben.js',
  './js/welt/stimmung.js',
  './js/welt/wetter.js',
  './js/welt/welt.js',
  './js/ble/common.js',
  './js/ble/ftms.js',
  './js/ble/heartrate.js',
  './js/sim/sim-trainer.js',
  './js/sim/sim-heartrate.js',
  './js/ui/ride-view.js',
  './js/ui/background.js',
  './js/ui/hr-chart.js',
  './js/ui/diagramm.js',
  './js/ui/verlauf.js',
  './js/ui/look.js',
  './js/look.js',
  './js/rennen.js',
  './js/erfolge.js',
  './js/ui/erfolge.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // Alte Speicherstände aufräumen
  e.waitUntil(
    caches.keys().then((namen) =>
      Promise.all(namen.filter((n) => n !== SPEICHER).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const anfrage = e.request;
  if (anfrage.method !== 'GET') return;
  const url = new URL(anfrage.url);

  // Google Fonts: einmal laden, dann aus dem Speicher.
  if (url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com')) {
    e.respondWith(
      caches.match(anfrage).then((treffer) =>
        treffer ||
        fetch(anfrage).then((antwort) => {
          const kopie = antwort.clone();
          caches.open(SPEICHER).then((c) => c.put(anfrage, kopie));
          return antwort;
        })
      )
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Eigene Dateien: erst Netz, bei Fehler aus dem Speicher.
  // cache: 'no-cache' = beim Server nachfragen, ob es eine neuere Version gibt,
  // statt eine bis zu 10 Minuten alte Datei aus dem Browser-Zwischenspeicher zu nehmen.
  e.respondWith(
    fetch(anfrage, { cache: 'no-cache' })
      .then((antwort) => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          caches.open(SPEICHER).then((c) => c.put(anfrage, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(anfrage, { ignoreSearch: true }).then((t) => t || caches.match('./index.html')))
  );
});
