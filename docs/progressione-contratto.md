# Progressione: formati in comune (ELO, fasce, missioni, sblocchi)

Tre lavori in parallelo, ognuno sui suoi file. Questo file fissa i formati che li collegano.
Testi dell'interfaccia in italiano con le lettere accentate vere (è, non e').

## Chi tocca cosa
- **ELO e livelli**: solo `src/progressi.js` e `test/progressi.test.mjs` (nuovo).
- **Missioni, sessioni, sblocchi**: `src/missioni.js`, `src/sessioni.js`, `src/sblocchi.js`, `temi.css`, `test/missioni.test.mjs` (tutti nuovi).
- **Schermate**: `src/ui/progressione.js`, `progressione.css`, `tools/anteprima-progressione.html`, `test/progressione-ui.test.mjs` (tutti nuovi).
- Nessuno tocca `src/app.js`, `style.css`, `index.html`, `sw.js`, `src/solver/*`: li collega dopo l'agente principale.

## Oggetto fascia (da `fasciaDi(elo)` in progressi.js)
```js
{
  id: 'oro',            // bronzo | argento | oro | platino | diamante | maestro | solver
  nome: 'Oro',
  gradino: 2,           // 1, 2, 3 (Solver ha solo 1)
  etichetta: 'Oro II',  // romano: I, II, III. Il gradino III è il più alto della fascia
  colore: '#e8b931',
  min: 1100, max: 1150, // limiti ELO del gradino
  progresso: 0.4,       // 0..1 dentro il gradino
  prossima: 'Oro III',  // null se in cima
}
```

## Gruppi di situazione
`gruppoDi(categoria)` in progressi.js trasforma la `categoria` attuale di una decisione
(es. `pre:rfi:CO`, `post:flop:aggressore:ip`, `post:turn:difensore:oop:mw`, `mano:river`)
in un gruppo più largo. Circa 12-18 gruppi, ognuno `{ id, nome }`, es.
`{ id: 'pre-apertura', nome: 'Aperture' }`, `{ id: 'pre-difesa-bb', nome: 'Difesa dal BB' }`,
`{ id: 'post-cbet', nome: 'C-bet' }`, `{ id: 'post-difesa', nome: 'Difesa contro c-bet' }`,
`{ id: 'river', nome: 'River' }`, `{ id: 'multiway', nome: 'Piatti a tre' }`.
`mappaSituazioni()` restituisce `[{ id, nome, elo, n, fascia, perditaMedia }]` (perditaMedia in bb a decisione).

## Storico ELO
`storicoElo(modo, giorni = 30)` → `[{ g: '2026-12-21', elo: 1034 }]`, un valore per giorno giocato
(l'ultimo del giorno). `modo` è preflop | postflop | mano | medio.

## Risultato di `registra(voce)` (campi nuovi, quelli vecchi restano)
```js
{
  perditaBb: 0.8,          // bb persi rispetto alla scelta migliore (0 se migliore)
  perditaStimata: true,    // false se viene dagli EV del solver
  provvisorio: true,       // meno di 30 decisioni in questa modalità
  fasciaPrima, fasciaDopo, // oggetti fascia della modalità
  cambioFascia: 'su',      // 'su' | 'giu' | null (cambio di fascia intera, non di gradino)
  cambioGradino: 'su',     // 'su' | 'giu' | null
  gruppo: { id, nome }, eloGruppo: 1012,
  missioni: [],            // missioni appena completate: [{ titolo, xp }] (le riempie l'integrazione)
  sblocchi: [],            // oggetti sbloccati salendo di livello (li riempie l'integrazione)
}
```
`voce` può portare in più: `ev` ({ azione: EV in bb }, dal solver), `pot` (bb nel piatto),
`strada`, `numeroGiocatori`.

## Evento per missioni e sessioni
Dopo ogni decisione l'integrazione chiama le funzioni di missioni/sessioni con:
```js
{ tipo: 'decisione', modo, categoria, gruppo: 'pre-difesa-bb', esito: 'perfetto',
  punteggio: 0.9, perditaBb: 0.2, numeroGiocatori: 2, strada: 'flop' | null,
  serie: 7, giorno: '2026-12-21' }
```
e a fine mano completa con `{ tipo: 'mano', bb: 12.5, aderenza: 0.82, giorno }`.

## Missioni (src/missioni.js)
```js
assicuraMissioni(dati, giorno)   // crea o rinnova dati.missioni; idempotente
aggiornaMissioni(dati, evento)   // → [{ id, titolo, xp }] appena completate (gli XP li aggiunge chi chiama)
elencoMissioni(dati)             // → { giornaliere: [m, m, m], settimanale: m }
// m = { id, titolo, descrizione, fatto: 7, obiettivo: 15, xp: 60, completata: false, scade: '2026-12-21' }
```

## Sessioni a punti (src/sessioni.js)
```js
nuovaSessione()                  // → { decisioni: [], ... } (20 decisioni a blocco)
aggiungiASessione(s, evento)     // → null, oppure a blocco finito:
// { voto: 'A', precisione: 0.87, perditaMedia: 0.31, bonusXp: 40, migliore, peggiore, n: 20 }
```

## Sblocchi (src/sblocchi.js)
```js
SBLOCCHI = [{ livello: 3, tipo: 'tavolo' | 'dorso' | 'avatar' | 'cornice', id, nome, anteprima }]
sbloccatiFino(livello)           // → elenco
nuoviSblocchi(livPrima, livDopo) // → elenco
classiTema(scelte)               // scelte = { tavolo, dorso, cornice } → 'tavolo-blu dorso-rosso'
```
Le classi vanno sul `<body>`; `temi.css` le definisce sopra i selettori di `style.css`.
Il default di ogni tipo si chiama `classico` e non cambia niente.
