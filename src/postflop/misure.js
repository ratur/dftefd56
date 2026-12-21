// Misure delle puntate e dei rilanci POSTFLOP, uguali per tutti i pezzi dell'app:
// strategia a regole (testa a testa e multiway), generatori di spot, simulazione della mano,
// ponte col solver (src/allenamento/solver.js) e libreria dei flop (tools/flop.mjs, presolvi.mjs).
// Se si cambia qualcosa qui, i bottoni dell'app e le azioni del solver restano allineati.
//
// Regole (le stesse con cui src/solver/strade.js costruisce l'albero):
//  - puntata (nessuno ha ancora puntato sulla strada): al massimo 3 misure, in frazioni del piatto
//    a inizio strada (vedi misurePuntata). Una misura che arriva allo stack diventa all-in;
//    l'all-in c'è anche quando lo stack è al massimo 2 volte il piatto (SPR basso);
//  - rilancio: "a 3 volte" la puntata totale dell'avversario sulla strada (id 'raise'), oppure
//    all-in (id 'allin') se lo stack rimasto a inizio strada è al massimo 2 volte il piatto con le
//    puntate dentro, o se il 3x arriva allo stack. Al massimo 2 rilanci per strada (puntata,
//    rilancio, 3bet o all-in): dopo il secondo si può solo foldare o chiamare.
//  - importi: per bet, raise e all-in `importo` è il TOTALE messo sulla strada dopo l'azione
//    ("rilancia a"); per il call è quanto si aggiunge.
//
// Id delle azioni: check, bet33, bet50, bet75, bet125, allin, fold, call, raise.

export const MAX_RILANCI = 2;
export const SPR_ALLIN = 2;
export const RILANCIO = 3;

const arr1 = (x) => Math.round(x * 10) / 10;
const EPS = 1e-9;

export function formattaBB(x) {
  const r = arr1(x);
  return (Number.isInteger(r) ? String(r) : r.toFixed(1)) + 'bb';
}

/**
 * Le misure di puntata (frazioni del piatto) di un nodo senza puntate davanti.
 *  - flop: 33% e 75% (le stesse della libreria pre-risolta: l'albero del flop deve restare piccolo);
 *  - turn e river testa a testa: 33%, 75% e overbet 125%; nei piatti 3bet e sui board bagnati la
 *    piccola diventa 50% (SPR più basso, protezione);
 *  - multiway: 33% e 75% (50% e 75% nei piatti 3bet), niente overbet.
 * tex: texture(board) (basta il campo `bagnato`).
 */
export function misurePuntata(strada, tex, tipoPiatto = 'singolo', multi = false) {
  if (strada === 'flop' || !strada) return [0.33, 0.75];
  const media = tipoPiatto === '3bet' || !!(tex && tex.bagnato);
  if (multi) return tipoPiatto === '3bet' ? [0.5, 0.75] : [0.33, 0.75];
  return media ? [0.5, 0.75, 1.25] : [0.33, 0.75, 1.25];
}

export const idMisura = (f) => 'bet' + Math.round(f * 100);

/** Frazione del piatto di un id di puntata ('bet75' → 0.75), null se non è una puntata. */
export function frazioneDi(id) {
  const m = /^bet(\d+)$/.exec(id || '');
  return m ? Number(m[1]) / 100 : null;
}

export const ePuntata = (id) => frazioneDi(id) !== null;
export const eAggressiva = (id) => ePuntata(id) || id === 'allin' || id === 'raise' || /^raise\d/.test(id || '');

function etichettaPuntata(f, importo) {
  const perc = Math.round(f * 100);
  if (perc > 100) return 'Overbet ' + perc + '% (' + formattaBB(importo) + ')';
  return 'Punta ' + perc + '% (' + formattaBB(importo) + ')';
}

/**
 * Azioni possibili in un nodo. Campi (come nella `sit` di strategiaPostflop):
 *   pot (soldi nel mezzo meno quello che si deve pagare), stack (stack effettivo rimasto),
 *   daPagare, puntataVillain (totale dell'avversario sulla strada), rilanci (quanti rilanci ci
 *   sono già stati sulla strada), strada, tex, tipoPiatto, multi.
 * → [{ id, etichetta, importo }]
 */
export function azioniPossibili({ pot, stack, daPagare = 0, puntataVillain = 0, rilanci = 0, strada, tex, tipoPiatto, multi = false }) {
  const azioni = [];
  if (!(daPagare > 0)) {
    azioni.push({ id: 'check', etichetta: 'Check', importo: 0 });
    if (!(stack > 0.05)) return azioni;
    let allin = stack <= SPR_ALLIN * pot + EPS;
    for (const f of misurePuntata(strada, tex, tipoPiatto, multi)) {
      const imp = arr1(f * pot);
      if (!(imp > 0)) continue;
      if (f * pot >= stack - EPS) { allin = true; continue; } // come il solver: confronto senza arrotondare
      azioni.push({ id: idMisura(f), etichetta: etichettaPuntata(f, imp), importo: imp });
    }
    if (allin) azioni.push({ id: 'allin', etichetta: 'All-in (' + formattaBB(stack) + ')', importo: arr1(stack) });
    return azioni;
  }
  const heroBet = Math.max(0, (puntataVillain || daPagare) - daPagare);
  const base = puntataVillain || daPagare;
  azioni.push({ id: 'fold', etichetta: 'Fold', importo: 0 });
  const c = Math.min(daPagare, stack);
  azioni.push({ id: 'call', etichetta: (c >= stack - EPS ? 'Call all-in ' : 'Call ') + formattaBB(c), importo: arr1(c) });
  // rilancio: solo se restano fiches dopo il call e non si è arrivati al tetto dei rilanci
  if (stack > daPagare + EPS && rilanci < MAX_RILANCI) {
    const tetto = stack + heroBet; // stack a inizio strada: il totale massimo sulla strada
    const potTot = pot + daPagare; // tutto quello che c'è nel mezzo, puntate comprese
    let allin = tetto <= SPR_ALLIN * potTot + EPS;
    const a = arr1(RILANCIO * base);
    if (RILANCIO * base >= tetto - EPS) allin = true;
    else {
      const nome = rilanci >= 1 ? '3bet a ' : 'Rilancia a ';
      azioni.push({ id: 'raise', etichetta: nome + formattaBB(a), importo: a });
    }
    if (allin) azioni.push({ id: 'allin', etichetta: 'All-in (' + formattaBB(tetto) + ')', importo: arr1(tetto) });
  }
  return azioni;
}

/** L'azione aggressiva (bet, raise, all-in) di `azioni` più vicina a un importo totale (scala logaritmica). */
export function aggressivaPiuVicina(azioni, importo) {
  let migliore = null, dMin = Infinity;
  for (const a of azioni) {
    if (!eAggressiva(a.id) || !(a.importo > 0) || !(importo > 0)) continue;
    const d = Math.abs(Math.log(a.importo / importo));
    if (d < dMin) { dMin = d; migliore = a.id; }
  }
  return migliore;
}

/**
 * Se `id` non c'è fra le azioni (per es. bet125 che con questo stack è diventato all-in),
 * l'azione più simile: per le puntate la misura più vicina (o l'all-in), per il rilancio
 * l'all-in o il call, per l'all-in la puntata o il rilancio più grande.
 */
export function idEquivalente(id, azioni) {
  if (azioni.some((a) => a.id === id)) return id;
  const ids = azioni.map((a) => a.id);
  const f = frazioneDi(id);
  if (f !== null) {
    let migliore = null, dMin = Infinity;
    for (const x of ids) {
      const g = frazioneDi(x);
      if (g === null) continue;
      const d = Math.abs(Math.log(g / f));
      if (d < dMin) { dMin = d; migliore = x; }
    }
    if (f >= 1 && ids.includes('allin')) return 'allin';
    if (migliore) return migliore;
    return ids.includes('allin') ? 'allin' : ids.includes('raise') ? 'raise' : ids.includes('call') ? 'call' : id;
  }
  if (id === 'raise') return ids.includes('allin') ? 'allin' : ids.includes('call') ? 'call' : id;
  if (id === 'allin') {
    if (ids.includes('raise')) return 'raise';
    const puntate = ids.filter((x) => frazioneDi(x) !== null).sort((a, b) => frazioneDi(b) - frazioneDi(a));
    if (puntate.length) return puntate[0];
    return ids.includes('call') ? 'call' : id;
  }
  return id;
}

// ---------------------------------------------------------------------------
// Libreria dei flop pre-risolti: le stesse misure che l'app propone al flop, albero piccolo
// (un rilancio per strada al flop e al turn, niente rilanci al river: ~20 minuti a flop).
export const TAGLIE_LIBRERIA = {
  flop: { bet: misurePuntata('flop'), raise: [RILANCIO] },
  turn: { bet: [0.75], raise: [RILANCIO] },
  river: { bet: [0.75], raise: [RILANCIO] },
  allin: true,
};
export const MAX_RILANCI_LIBRERIA = { flop: 1, turn: 1, river: 0 };
