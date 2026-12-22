// Service worker di GTO Trainer.
// Strategia: rete prima, cache come ripiego. Durante lo sviluppo si vede subito
// la versione nuova; senza rete l'app parte lo stesso dalla cache.
//
// Quando aggiungi o togli file all'app, aggiorna FILE e alza VERSIONE.

const VERSIONE = 'gto-v10';

const FILE = [
  './',
  './index.html',
  './style.css',
  './temi.css',
  './progressione.css',
  './manifest.webmanifest',
  './icone/icona-192.png',
  './icone/icona-512.png',
  './icone/icona-maskable-512.png',
  './icone/apple-touch-icon.png',
  './icone/favicon.png',
  './src/app.js',
  './src/progressi.js',
  './src/pwa.js',
  './src/motore/carte.js',
  './src/motore/valuta.js',
  './src/motore/range.js',
  './src/motore/range-manuali.js',
  './src/motore/taglie.js',
  './src/motore/range-40.js',
  './src/motore/range-60.js',
  './src/motore/range-100.js',
  './src/motore/range-150.js',
  './src/postflop/strategia.js',
  './src/postflop/texture.js',
  './src/postflop/spot.js',
  './dati/flop/indice.json',
  './src/solver/libreria.js',
  './src/postflop/misure.js',
  './src/postflop/multiway.js',
  './src/mano/simula.js',
  './src/allenamento/preflop.js',
  './src/ui/vista.js',
  './src/allenamento/spiegazioni.js',
  './src/allenamento/solver.js',
  './src/traguardi.js',
  './src/missioni.js',
  './src/sessioni.js',
  './src/sblocchi.js',
  './src/ui/progressione.js',
  './src/solver/river.js',
  './src/solver/worker.js',
  './src/solver/strade.js',
  './percorso.css',
  './sala.css',
  './src/percorso/motore.js',
  './src/percorso/energia.js',
  './src/percorso/generatori.js',
  './src/percorso/indice.js',
  './src/percorso/premi.js',
  './src/percorso/contenuti/base.js',
  './src/percorso/contenuti/intermedio.js',
  './src/percorso/contenuti/avanzato.js',
  './src/ui/percorso.js',
  './src/ui/personaggi.js',
];

// Installazione tollerante: un file per volta, quelli che mancano si saltano.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    (async () => {
      const cache = await caches.open(VERSIONE);
      await Promise.all(
        FILE.map(async (url) => {
          try {
            const risposta = await fetch(url, { cache: 'no-cache' });
            if (risposta.ok) await cache.put(url, risposta);
          } catch (e) {
            // file mancante o rete assente: pazienza, lo prendera' al primo uso
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

// Pulizia delle cache delle versioni vecchie.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    (async () => {
      const nomi = await caches.keys();
      await Promise.all(
        nomi.filter((n) => n.startsWith('gto-') && n !== VERSIONE).map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  if (richiesta.method !== 'GET') return;
  const url = new URL(richiesta.url);
  if (url.origin !== self.location.origin) return; // roba esterna: non la tocco

  evento.respondWith(
    (async () => {
      const cache = await caches.open(VERSIONE);
      try {
        // no-cache: chiede sempre al server se il file e' cambiato (niente copie vecchie
        // della cache HTTP). Per le navigazioni passo la richiesta cosi' com'e'.
        const risposta =
          richiesta.mode === 'navigate'
            ? await fetch(richiesta)
            : await fetch(richiesta, { cache: 'no-cache' });
        // tengo da parte una copia di quello che arriva bene, cosi' offline c'e'
        if (risposta.ok && risposta.type === 'basic') {
          cache.put(richiesta, risposta.clone());
        }
        return risposta;
      } catch (e) {
        const salvata =
          (await cache.match(richiesta, { ignoreSearch: true })) ||
          // aprendo una pagina (es. ./?qualcosa) senza rete, ripiego su index.html
          (richiesta.mode === 'navigate'
            ? (await cache.match('./index.html')) || (await cache.match('./'))
            : undefined);
        if (salvata) return salvata;
        return new Response('Sei offline e questo file non è in cache.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })()
  );
});
