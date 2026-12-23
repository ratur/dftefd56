# Percorso: formati in comune

Il **Percorso** è la parte principale dell'app: un corso di poker alla Duolingo, dalle regole
fino al GTO. Quello che c'è oggi (preflop, postflop, mano completa, casuale) diventa
**Allenamento libero**. Testi in italiano con le lettere accentate vere, tono amichevole,
frasi brevi (si legge sul telefono a 375px). Niente contenuti copiati da libri o siti:
spiegazioni scritte da noi.

## Chi tocca cosa
| Lavoro | File (solo questi) |
|---|---|
| Contenuti base (unità 1-4) | `src/percorso/contenuti/base.js`, `test/percorso-base.test.mjs` |
| Contenuti intermedi (unità 5-9) | `src/percorso/contenuti/intermedio.js`, `test/percorso-intermedio.test.mjs` |
| Contenuti avanzati (unità 10-15) | `src/percorso/contenuti/avanzato.js`, `test/percorso-avanzato.test.mjs` |
| Motore | `src/percorso/motore.js`, `src/percorso/generatori.js`, `src/percorso/energia.js`, `src/percorso/indice.js`, `test/percorso-motore.test.mjs`, e in `src/progressi.js` solo il campo `percorso` (normalizza, salvataggio, XP) |
| Schermate | `src/ui/percorso.js`, `percorso.css`, `tools/anteprima-percorso.html`, `test/percorso-ui.test.mjs` |
| Personaggi e adesivi | `src/ui/personaggi.js`, `test/personaggi.test.mjs` |
| Integrazione (dopo) | `src/app.js`, `index.html`, `sw.js`, `style.css` |

Nessuno tocca i file degli altri. Il motore postflop (`src/postflop/*`) e i solver sono in
lavorazione da altri agenti: si usano solo le funzioni esportate, senza modificarli.

## Personaggi (src/ui/personaggi.js)
`personaggio(id, espressione = 'normale', { dimensione = 96 })` → stringa SVG.
| id | chi è | carattere |
|---|---|---|
| `regina` | Regina di Picche | la guida principale: calma, chiara, un po' ironica |
| `asso` | Asso di Cuori | entusiasta, festeggia, incoraggia |
| `jack` | Jack di Fiori | furbo, parla di bluff, fold equity, trappole |
| `re` | Re di Quadri | saggio, la matematica: outs, pot odds, EV |
| `fiche` | Fiche | piccola mascotte, compare nei premi e nell'energia |

Espressioni: `normale`, `felice`, `pensa`, `sorpresa`, `triste`, `festa`.
`ADESIVI = [{ id, nome, emoji?, svg?, rarita: 'comune'|'raro'|'epico' }]`, `adesivo(id, { dimensione })`.

## Unità e lezioni (formato dei contenuti)
Ogni file di contenuti esporta `UNITA = [unità, …]`.
```js
// unità
{ id: 'u1', numero: 1, titolo: 'Le carte', descrizione: 'Semi, valori, com\'è fatta una mano',
  colore: '#3fa36b', icona: '🂡', personaggio: 'regina',
  lezioni: [lezione, …],                 // 4-6 lezioni
  test: [esercizio, …],                  // 3-4 domande per il test iniziale, per questa unità
  adesivo: 'id-adesivo' }                // premio a fine unità

// lezione
{ id: 'u1-l1', titolo: 'I semi e i valori', tipo: 'teoria' | 'pratica' | 'ripasso' | 'sfida',
  schede: [scheda, …],                   // la spiegazione, prima degli esercizi (vuota per 'pratica')
  esercizi: [esercizio, …],              // 5-10 esercizi; possono essere generati
  premio?: 'id-adesivo' }

// scheda di teoria: un personaggio parla, con un'eventuale illustrazione
{ personaggio: 'regina', espressione: 'felice', testo: '…', visuale?: visuale }
```
Una lezione `teoria` ha 2-5 schede e poi esercizi sul concetto. Le lezioni `pratica` mettono il
concetto in situazioni di gioco. `ripasso` mescola le lezioni precedenti (facoltativo). `sfida` chiude l'unità.

### Regole per i contenuti
- Prima il perché, poi gli esercizi: le schede spiegano il motivo con un esempio, e solo dopo si chiede.
- Niente domande banali o quasi uguali nella stessa unità (`test/percorso-doppioni.test.mjs`).
- Le unità 1-3 sono in `base.js`, 4-9 in `intermedio.js`, 10-15 in `avanzato.js`.
- Ordine delle prime: 1 carte e combinazioni, 2 come si gioca una mano, 3 perché conta la posizione,
  4 le mani di partenza, 5 quali mani da quale posto.
- Se si spostano o tolgono lezioni: nuova `VERSIONE_CORSO` in progressi.js e passaggio in `migraCorso`.

## Visuale (cosa disegnare sopra una scheda o un esercizio)
```js
{ carte?: ['As','Kd'],                   // le carte dell'eroe
  board?: ['Qh','Jh','2c'],              // carte comuni
  mani?: [{ nome: 'Tu', carte: ['As','Ks'] }, { nome: 'Luca', carte: ['Qd','Qc'] }],
  tavolo?: { heroPos: 'BTN', pot: 6.5, posti: [{ pos, stato: 'hero'|'attivo'|'fold', puntata }] },
  numeri?: [{ etichetta: 'Piatto', valore: '10bb' }, …],
  griglia?: { evidenzia: ['AKs','QQ'] } }  // tabella 13x13 con mani evidenziate
```
Le carte sono stringhe come `'As'` (rango A K Q J T 9-2, seme s h d c).

## Esercizi
Ogni esercizio ha `tipo`, `concetto` (id breve, es. 'pot-odds') e `spiegazione` (testo dopo la risposta).
```js
{ tipo: 'scelta', domanda, visuale?, opzioni: [{ testo, giusta: true|false, perche?: '…' }] }
{ tipo: 'vero-falso', affermazione, visuale?, giusta: true|false }
{ tipo: 'vincitore', domanda?, mani: [{ nome, carte }], board: [5 carte] }   // risposta calcolata dal motore; anche pareggio
{ tipo: 'combinazione', carte: [7 carte] }            // "che combinazione hai?": opzioni calcolate dal motore
{ tipo: 'ordina', domanda, elementi: ['…'], giusto: ['…'] }                  // es. ordina le combinazioni
{ tipo: 'numero', domanda, visuale?, risposta: 25, tolleranza: 3, unita: '%' | 'bb' | 'outs' }
{ tipo: 'decisione', domanda?, spot: spotDecisione, concetto }               // votato dal motore GTO
{ tipo: 'generato', generatore: 'nome', parametri?: {…} }                    // il motore lo trasforma in uno dei tipi sopra
```
`spotDecisione`:
- preflop: `{ modo: 'preflop', tipo: 'rfi'|'vsOpen'|'vs3bet'|…, hero: 'BTN', villain?: 'CO', mano?: 'AJo', stack?: 100 }`
  (il motore usa `src/motore/range.js` / `src/allenamento/preflop.js`; mano assente = scelta a caso fra le mani interessanti);
- postflop: `{ modo: 'postflop', filtro: { strada, ruolo, stack, rilancio }, carte?, board? }`
  (il motore usa `generaSpotPostflop` e `strategiaPostflop`);
- multiway: `{ modo: 'multiway', filtro: { strada, ruolo, stack, heroPos, tipoPiatto }, puntata? }`
  (il motore usa `generaSpotMultiway` e `strategiaMultiway`).
Il voto di un esercizio `decisione` usa `valutaScelta` di progressi.js: giusto se Perfetto o Corretto.

### Generatori (src/percorso/generatori.js)
`GENERATORI[nome](rng, parametri) → esercizio` (di un tipo concreto). I contenuti li citano per nome.
Il motore ne fornisce almeno: `vincitore-casuale`, `combinazione-casuale`, `kicker`, `outs`,
`regola-2-4`, `pot-odds`, `equity-necessaria`, `preflop-apertura` ({ hero }), `preflop-difesa-bb`,
`preflop-3bet`, `texture-flop`, `cbet`, `fold-equity` (chiede la quota di fold che serve a un bluff),
`mdf`, `spr`, `da-dove-si-apre` ({ posti }), `quale-mano-apri` ({ hero }), `in-posizione` ({ giocatori }).
Nella stessa lezione il motore rifà un esercizio generato finché non è diverso dagli altri (`chiaviEsercizio`). Un contenuto può chiedere un generatore che manca: il motore lo segnala nel test e
lo aggiunge o ripiega su un esercizio fisso.

## Motore (src/percorso/motore.js e indice.js)
`indice.js` importa i tre file di contenuti e esporta `UNITA` ordinate (in un modulo a parte,
così l'interfaccia non dipende dai contenuti in lavorazione).
```js
statoPercorso(dati)                 // → { unitaCorrente, lezioni: { id: { stelle, fatta, ultima } }, … }
nodiMappa(dati)                     // → [{ id, unita, lezione, stato: 'bloccata'|'aperta'|'fatta'|'perfetta', stelle, posizione }]
iniziaLezione(dati, idLezione, rng) // → { id, schede, esercizi (concreti, già generati), n }
correggi(esercizio, risposta)       // → { giusta, giustaRisposta, spiegazione, dettagli }
chiudiLezione(dati, idLezione, esiti) // → { stelle, xp, adesivi: [...], unitaFinita, sbloccate: [...] }
testIniziale(esperienza, rng)       // → 10 esercizi, dal facile al difficile (adattivo se possibile)
esitoTest(esiti)                    // → { unitaPartenza, livello: 'principiante'|..., spiegazione }
applicaTest(dati, esito)            // segna come superate le unità prima della partenza
```
Esperienza (domanda iniziale): `mai` (mai giocato: niente test, si parte dall'unità 1),
`regole` (conosco le regole), `amici` (gioco con gli amici), `online` (gioco spesso / online),
`teoria` (studio la teoria).

Stato salvato in `dati.percorso` (progressi.js lo normalizza):
```js
{ esperienza, testFatto, unitaPartenza, lezioni: { 'u1-l1': { stelle: 3, volte: 2, ultima: '2026-12-22' } },
  corso: 2, adesivi: ['…'], serieGiorni, energia: { valore, aggiornata }, premium: false, monetizzazione: false }
```

## Energia, pubblicità e premium (src/percorso/energia.js): PREPARATI MA SPENTI
Non ci sono pubblicità vere né pagamenti veri: servono un servizio esterno e un account, si
collegheranno in futuro. Tutto dipende da `dati.percorso.monetizzazione` (default `false`):
spenta = energia infinita e nessuna pubblicità. In Impostazioni c'è un interruttore
"Prova energia e pubblicità (anteprima)" per vedere come funzionerà.
```js
ENERGIA = { max: 25, costoLezione: 5, ricaricaMinuti: 30 /* +1 ogni 30 minuti */, premioPubblicita: 5 }
energia(dati, ora)          // → { valore, max, prossimaTra (ms), infinita }
puoGiocare(dati, ora)       // → true/false
consuma(dati, ora)          // all'inizio di una lezione
ricaricaConPubblicita(dati) // dopo la "pubblicità" di prova (10 s, chiaramente segnata come anteprima)
ALLENAMENTO_PUBBLICITA_OGNI = 10  // nell'allenamento libero, con la monetizzazione accesa
```
Premium (2-3 €/mese, futuro): energia infinita e niente pubblicità. Oggi c'è solo la pagina che lo
descrive, con "Presto disponibile"; nessun pagamento.

## Schermate (src/ui/percorso.js)
Stringhe HTML con `data-a` per le azioni, come il resto dell'app.
- `mappaPercorso(nodi, unita, { energia })`: percorso verticale a serpentina, cerchi grandi
  (lezioni) uniti da linee tratteggiate, intestazione colorata per unità col personaggio,
  nodo corrente che pulsa, stelle sotto i nodi fatti, scrigno/adesivo a fine unità.
  Azioni: `apri-lezione` data-v=id.
- `schedaTeoria(scheda, i, n)`: personaggio che parla in un fumetto, visuale sotto, bottone `avanti-scheda`.
- `esercizioHtml(esercizio, stato)`: domanda, visuale, opzioni (`rispondi` data-v), tastierino per
  `numero`, trascina/tocca per `ordina`; barra di avanzamento della lezione in alto; dopo la
  risposta, pannello verde/rosso con la spiegazione e il personaggio felice/triste, bottone `continua`.
- `fineLezione(esito)`: stelle, XP, adesivi nuovi, personaggio in festa.
- `benvenutoPercorso()`: domanda sull'esperienza (`esperienza` data-v), poi `inizia-test` o `salta-test`.
- `risultatoTest(esito)`: livello e unità di partenza.
- `albumAdesivi(adesivi, posseduti)`, `barraEnergia(e)`, `popupEnergiaFinita(e)` (bottoni
  `guarda-pubblicita`, `vai-premium`, `chiudi-popup`), `paginaPremium()`, `pubblicitaProva(secondi)`.
