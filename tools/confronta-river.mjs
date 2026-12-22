// Confronto RIVER: strategia a regole (src/postflop/strategia.js) contro il solver vero
// (src/solver/river.js). Misura quanto il modello è lontano dall'equilibrio, nodo per nodo e per
// classe di mano, così chi ritocca strategia.js vede se migliora.
//
// Uso:
//   node tools/confronta-river.mjs                       150 spot, seme 1, stack 100
//   node tools/confronta-river.mjs --n 60 --seme 3 --stack 40
//   node tools/confronta-river.mjs --rilancio            solo i nodi di fronte a un rilancio
//   node tools/confronta-river.mjs --json tools/risultati-river/dopo.json
//   node tools/confronta-river.mjs --confronta tools/risultati-river/prima.json tools/risultati-river/dopo.json
//   --precisa: strategia "precisa" (Monte Carlo) invece della veloce: lentissima, usare --n 5-10
//   --src <cartella>: un'altra copia di src (es. la versione di HEAD estratta con git archive)
//   --quiet: niente avanzamento
//   --salva-spot f.json / --spot f.json: salva gli spot generati / rimisura sugli stessi spot
//     (consigliato per prima/dopo: tools/risultati-river/spot.json, 150 spot seme 1 stack 100)
//   --esempi 15: stampa (e salva nel JSON) le 15 decisioni che costano di più e le nuts che foldano
//
// Come funziona:
//  1. Gli spot vengono da generaSpotPostflop({ strada: 'river', inPosizione: false }): flop e turn
//     giocati dalla strategia veloce, range ristretti come nell'app. Si tengono solo quelli in cui
//     l'eroe (OOP) è il primo a parlare al river: lì i due range sono quelli di INIZIO river,
//     gli unici giusti da dare alla radice del solver.
//  2. Il river si risolve una volta per spot con parametri() di src/allenamento/solver.js (le
//     taglie dei bottoni: 33/75/125 o 50/75/125, rilancio 3x, 2 rilanci, all-in con SPR <= 2).
//  3. Si visita TUTTO l'albero, per entrambi i giocatori: in ogni nodo, per ogni combo del range,
//     la frequenza del modello (strategiaPostflop veloce sulla sit del nodo, costruita come
//     spot.js: range ristretti da restringiRange alle azioni precedenti della strada) e quella
//     del solver. Le azioni del modello che nell'albero del solver non ci sono passano alla più
//     simile (idEquivalente di misure.js).
//  4. Pesi: ogni strategia nel "suo" mondo. Una combo pesa quanto la probabilità di arrivare al
//     nodo con quella combo (peso nel range x frequenze proprie lungo il percorso x massa del
//     range avversario arrivato lì, con le carte bloccate). Le frequenze del modello usano i pesi
//     del modello contro il modello, quelle del solver i pesi dell'equilibrio. Distanza ed EV perso
//     usano i pesi del solver.
//
// Definizioni:
//  - classe di mano: equity allo showdown contro il range avversario a inizio river.
//    nuts/molto forte >= 92%, forte >= 75%, media >= 50%, debole con showdown >= 20%, sotto il
//    20% aria (con blocker se la combo toglie al range avversario una parte delle sue mani più
//    forti, il 15% in cima, almeno 1.5 volte la parte che toglie al range intero e almeno il 10%).
//  - nuts (per "fold delle nuts"): perde contro meno dell'1% del range avversario a inizio river.
//  - bluff: una puntata o un rilancio con equity < 20% contro il range che CHIAMA quella azione
//    all'equilibrio (il range del solver, metro comune per modello e solver; se il solver non
//    arriva mai lì, quello del modello; se nessuno chiama, chi continua, poi chi è arrivato).
//  - difesa: call + rilanci di fronte a una puntata o a un rilancio. MDF = (piatto prima
//    dell'azione) / (piatto prima + quanto ha messo chi punta sulla strada).
//  - distanza: variazione totale fra le due strategie su una combo (1/2 somma |f_solver - f_modello|).
//  - EV perso: somma su azioni di (f_solver - f_modello) x EV_solver(azione), in % del piatto a
//    inizio river. È il rimpianto locale del modello in quel nodo, col resto dell'albero giocato
//    all'equilibrio. "per mano" = somma su tutti i nodi pesata con la probabilità di arrivarci,
//    media dei due giocatori.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL, fileURLToPath } from 'node:url';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const RADICE = path.resolve(QUI, '..');

export const CLASSI = ['nuts/molto forte', 'forte', 'media', 'debole con showdown', 'aria con blocker', 'aria'];
export const GRUPPI = ['apre', 'vsPuntata', 'vsRilancio'];
export const TIPI_NODO = ['apre-OOP', 'apre-IP', 'vs33', 'vs50', 'vs75', 'vs125', 'vsAllin', 'vsRilancio', 'vsRilancioAllin', 'vs3bet'];
const NOME_TIPO = {
  'apre-OOP': 'OOP per primo', 'apre-IP': 'IP dopo check', vs33: 'vs puntata 33%', vs50: 'vs puntata 50%',
  vs75: 'vs puntata 75%', vs125: 'vs overbet 125%', vsAllin: 'vs all-in (puntata)', vsRilancio: 'vs rilancio 3x',
  vsRilancioAllin: 'vs rilancio all-in', vs3bet: 'vs 3bet',
};
const NOME_GRUPPO = { apre: 'Nessuna puntata (check o punta)', vsPuntata: 'Contro una puntata', vsRilancio: 'Contro un rilancio (anche 3bet e all-in)' };
const SOGLIA_BLUFF = 0.2;
const SOGLIE_CLASSE = [0.92, 0.75, 0.5, 0.2];

// ---------------------------------------------------------------------------
// Moduli (sempre dinamici: strategia.js cambia spesso)

export async function caricaModuli(src = path.join(RADICE, 'src')) {
  const imp = (rel) => import(pathToFileURL(path.join(src, rel)).href);
  const [strategia, spot, river, misure, ponte, valuta] = await Promise.all([
    imp('postflop/strategia.js'), imp('postflop/spot.js'), imp('solver/river.js'),
    imp('postflop/misure.js'), imp('allenamento/solver.js'), imp('motore/valuta.js'),
  ]);
  const testo = fs.readFileSync(path.join(src, 'postflop/strategia.js'));
  const hash = crypto.createHash('sha1').update(testo).digest('hex').slice(0, 10);
  return { strategia, spot, river, misure, ponte, valuta, src, hash };
}

function rngSeme(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (x) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------------------
// Spot: l'OOP parla per primo al river (range di inizio river per tutti e due)

function generaRadice(M, rng, opz) {
  for (let t = 0; t < 300; t++) {
    let sp;
    try {
      sp = M.spot.generaSpotPostflop(rng, { strada: 'river', inPosizione: false, stack: opz.stack });
    } catch (e) { continue; }
    const s = sp && sp.sit;
    if (!s || s.strada !== 'river' || !s.board || s.board.length !== 5) continue;
    if (s.inPosizione || s.avversari) continue;
    if (!Array.isArray(s.azioniStrada) || s.azioniStrada.length) continue;
    if (!(s.potInizio > 0) || !(s.stackInizio > 0.5)) continue;
    return sp;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Combo: carte, forza, compatibilità

function preparaGiocatore(M, carte, pesi, boardCod) {
  const n = carte.length;
  const c1 = new Uint8Array(n), c2 = new Uint8Array(n), forza = new Int32Array(n);
  const sette = new Int32Array(7);
  for (let i = 0; i < 5; i++) sette[i] = boardCod[i];
  for (let i = 0; i < n; i++) {
    const x = M.valuta.codice(carte[i][0]), y = M.valuta.codice(carte[i][1]);
    c1[i] = x; c2[i] = y;
    sette[5] = x; sette[6] = y;
    forza[i] = M.valuta.valutaCodici(sette, 7);
  }
  return { carte, n, c1, c2, forza, peso: Float64Array.from(pesi) };
}

const conflitto = (A, i, B, j) => A.c1[i] === B.c1[j] || A.c1[i] === B.c2[j] || A.c2[i] === B.c1[j] || A.c2[i] === B.c2[j];

// massa dei pesi di B compatibili con ogni combo di A
function massaCompatibile(A, B, pB) {
  const SC = new Float64Array(52);
  let tot = 0;
  for (let j = 0; j < B.n; j++) { const x = pB[j]; if (!x) continue; tot += x; SC[B.c1[j]] += x; SC[B.c2[j]] += x; }
  const out = new Float64Array(A.n);
  for (let i = 0; i < A.n; i++) {
    let v = tot - SC[A.c1[i]] - SC[A.c2[i]];
    const u = A.uguale[i];
    if (u >= 0) v += pB[u];
    out[i] = v > 0 ? v : 0;
  }
  return out;
}

// equity allo showdown (vinte + metà dei pareggi) e quota di mani che ci battono, contro i pesi pB
function equityContro(A, B, pB, soloI = null) {
  const js = [];
  for (let j = 0; j < B.n; j++) if (pB[j] > 0) js.push(j);
  const eq = new Float64Array(A.n).fill(NaN), perde = new Float64Array(A.n).fill(NaN);
  for (let i = 0; i < A.n; i++) {
    if (soloI && !soloI[i]) continue;
    const f = A.forza[i];
    let tot = 0, punti = 0, sotto = 0;
    for (const j of js) {
      if (conflitto(A, i, B, j)) continue;
      const w = pB[j];
      tot += w;
      const g = B.forza[j];
      if (f > g) punti += w; else if (f === g) punti += 0.5 * w; else sotto += w;
    }
    if (tot > 0) { eq[i] = punti / tot; perde[i] = sotto / tot; }
  }
  return { eq, perde };
}

// classe di ogni combo di A contro il range di B a inizio river, e nuts strette
function classifica(A, B) {
  const { eq, perde } = equityContro(A, B, B.peso);
  // le mani più forti di B: il 15% in cima (per peso)
  const ord = Array.from({ length: B.n }, (_, j) => j).sort((x, y) => B.forza[y] - B.forza[x]);
  let totB = 0;
  for (let j = 0; j < B.n; j++) totB += B.peso[j];
  const forte = new Uint8Array(B.n);
  let acc = 0;
  for (const j of ord) { if (acc >= 0.15 * totB) break; forte[j] = 1; acc += B.peso[j]; }
  const classe = new Int8Array(A.n), nuts = new Uint8Array(A.n), eqR0 = eq;
  for (let i = 0; i < A.n; i++) {
    const e = Number.isFinite(eq[i]) ? eq[i] : 0;
    nuts[i] = Number.isFinite(perde[i]) && perde[i] < 0.01 ? 1 : 0;
    if (e >= SOGLIE_CLASSE[0]) classe[i] = 0;
    else if (e >= SOGLIE_CLASSE[1]) classe[i] = 1;
    else if (e >= SOGLIE_CLASSE[2]) classe[i] = 2;
    else if (e >= SOGLIE_CLASSE[3]) classe[i] = 3;
    else {
      let bF = 0, tF = 0, bT = 0, tT = 0;
      for (let j = 0; j < B.n; j++) {
        const w = B.peso[j];
        const c = conflitto(A, i, B, j);
        tT += w; if (c) bT += w;
        if (forte[j]) { tF += w; if (c) bF += w; }
      }
      const qF = tF > 0 ? bF / tF : 0, qT = tT > 0 ? bT / tT : 0;
      classe[i] = qF >= 0.1 && qF >= 1.5 * qT ? 4 : 5;
    }
  }
  return { classe, nuts, eqR0 };
}

// ---------------------------------------------------------------------------
// Accumulatori

const nuovaStat = () => ({ massa: 0, fold: 0, call: 0, check: 0, aggr: 0, bluff: 0, mdf: 0 });
function nuovoAcc() {
  const acc = { spot: 0, scartati: 0, nodi: {}, gruppi: {}, classi: {}, nuts: {}, tot: { dist: 0, evp: 0, massaS: 0 }, rimappata: { M: 0, massa: 0 }, sfr: 0, ms: 0, esempi: [], esempiNuts: [] };
  for (const t of TIPI_NODO) acc.nodi[t] = { cont: 0, M: nuovaStat(), S: nuovaStat(), Mp: nuovaStat(), dist: 0, evp: 0, massaS: 0 };
  for (const g of GRUPPI) {
    acc.gruppi[g] = { M: nuovaStat(), S: nuovaStat(), Mp: nuovaStat(), dist: 0, evp: 0, massaS: 0 };
    acc.classi[g] = CLASSI.map(() => ({ M: nuovaStat(), S: nuovaStat(), Mp: nuovaStat(), dist: 0, massaS: 0 }));
    acc.nuts[g] = { M: nuovaStat(), S: nuovaStat(), Mp: nuovaStat() };
  }
  return acc;
}

function tipoNodo(g, daPagare, ultimaAgg, rilanci) {
  if (!(daPagare > 1e-9)) return g === 0 ? 'apre-OOP' : 'apre-IP';
  if (rilanci === 0) return ultimaAgg === 'allin' ? 'vsAllin' : 'vs' + String(ultimaAgg).replace('bet', '');
  if (rilanci === 1) return ultimaAgg === 'allin' ? 'vsRilancioAllin' : 'vsRilancio';
  return 'vs3bet';
}
const gruppoDi = (tipo) => (tipo.startsWith('apre') ? 'apre' : tipo === 'vsRilancio' || tipo === 'vsRilancioAllin' || tipo === 'vs3bet' ? 'vsRilancio' : 'vsPuntata');
const eAggr = (id) => /^bet\d+$/.test(id) || id === 'allin' || /^raise/.test(id);

// ---------------------------------------------------------------------------
// Uno spot: soluzione, visita dell'albero, statistiche

function analizzaSpot(M, sp, opz, acc, rng) {
  // (acc.spot = indice dello spot, per gli esempi)
  const sit0 = sp.sit;
  const board = sit0.board;
  const par = M.ponte.parametri(sit0);
  const sol = M.river.risolviRiver(par);
  const dati = sol.dati;
  acc.sfr += sol.sfruttabilita;
  const P = par.pot, S = par.stack;
  const boardCod = board.map(M.valuta.codice);
  const G = [0, 1].map((p) => preparaGiocatore(M, dati.combo[p], dati.pesi[p], boardCod));
  for (let p = 0; p < 2; p++) {
    const A = G[p], B = G[1 - p];
    const mappa = new Map();
    for (let j = 0; j < B.n; j++) mappa.set(B.c1[j] * 52 + B.c2[j], j);
    A.uguale = new Int32Array(A.n);
    for (let i = 0; i < A.n; i++) {
      const a = Math.min(A.c1[i], A.c2[i]), b = Math.max(A.c1[i], A.c2[i]);
      const j = mappa.get(a * 52 + b);
      A.uguale[i] = j === undefined ? -1 : j;
    }
  }
  // (il solver tiene c1 < c2: le chiavi coincidono)
  for (let p = 0; p < 2; p++) Object.assign(G[p], classifica(G[p], G[1 - p]));
  let W = 0;
  { const m0 = massaCompatibile(G[0], G[1], G[1].peso); for (let i = 0; i < G[0].n; i++) W += G[0].peso[i] * m0[i]; }

  const altroRuolo = sit0.ruolo === 'aggressore' ? 'difensore' : 'aggressore';
  const info = [
    { pos: sit0.heroPos, ruolo: sit0.ruolo, range: sit0.rangeHero },
    { pos: sit0.villainPos, ruolo: altroRuolo, range: sit0.rangeVillain },
  ];
  const opzStrat = { veloce: !opz.precisa, rng };
  const AZIONE = M.river.AZIONE;
  const rec = new Array(dati.nodi.length);

  // --- passo 1: frequenze del modello e del solver in tutti i nodi, reach lungo il percorso
  function visita(k, reachS, reachM, rangeM, inv, rilanci, azioniStrada, ultimaAgg) {
    const nodo = dati.nodi[k];
    if (nodo.tipo !== AZIONE) return;
    const g = nodo.giocatore, o = 1 - g, A = G[g], n = A.n, nA = nodo.azioni.length;
    const ids = nodo.azioni.map((a) => a.id);
    const daPagare = Math.max(0, inv[o] - inv[g]);
    const base = {
      board, strada: 'river',
      pot: r2(P + 2 * inv[g]), stack: r2(S - inv[g]),
      daPagare: r2(daPagare), puntataVillain: r2(inv[o]),
      ruolo: info[g].ruolo, inPosizione: g === 1, rangeHero: rangeM[g], rangeVillain: rangeM[o],
      tipoPiatto: sit0.tipoPiatto, heroPos: info[g].pos, villainPos: info[o].pos,
      potInizio: P, stackInizio: S, rilanci, azioniStrada: azioniStrada.map((a) => ({ ...a })),
    };
    const fM = new Float64Array(nA * n);
    const rimappata = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const res = M.strategia.strategiaPostflop({ ...base, mie: A.carte[i] }, opzStrat);
      let tot = 0;
      for (const [id, f] of Object.entries(res.freq)) {
        if (!(f > 0)) continue;
        let a = ids.indexOf(id);
        if (a < 0) {
          const eq = M.misure.idEquivalente(id, nodo.azioni);
          a = ids.indexOf(eq);
          if (a < 0 && eAggr(id)) { for (let b = nA - 1; b >= 0; b--) if (eAggr(ids[b])) { a = b; break; } }
          if (a < 0) a = ids.indexOf(daPagare > 0 ? 'call' : 'check');
          rimappata[i] += f;
        }
        fM[a * n + i] += f; tot += f;
      }
      if (tot > 0 && Math.abs(tot - 1) > 1e-9) for (let a = 0; a < nA; a++) fM[a * n + i] /= tot;
    }
    const tipo = tipoNodo(g, daPagare, ultimaAgg, rilanci);
    rec[k] = { k, g, tipo, gruppo: gruppoDi(tipo), ids, fM, fS: nodo.media, ev: nodo.ev, reachS, reachM, rimappata,
      mdf: daPagare > 0 ? (P + inv[g]) / (P + inv[g] + inv[o]) : NaN };
    for (let a = 0; a < nA; a++) {
      const figlio = dati.nodi[nodo.figli[a]];
      if (figlio.tipo !== AZIONE) continue;
      const id = ids[a];
      const nS = [reachS[0], reachS[1]], nM = [reachM[0], reachM[1]];
      const rs = new Float64Array(n), rm = new Float64Array(n);
      for (let i = 0; i < n; i++) { rs[i] = reachS[g][i] * nodo.media[a * n + i]; rm[i] = reachM[g][i] * fM[a * n + i]; }
      nS[g] = rs; nM[g] = rm;
      const nr = [rangeM[0], rangeM[1]];
      nr[g] = M.strategia.restringiRange(rangeM[g], board, base, id);
      const ni = inv.slice();
      let nril = rilanci, nUlt = ultimaAgg;
      if (eAggr(id)) {
        if (daPagare > 0) nril++;
        ni[g] = Math.min(nodo.azioni[a].importo, S);
        nUlt = id;
      }
      const nAz = [...azioniStrada, { pos: info[g].pos, id, importo: r2(ni[g]) }];
      visita(nodo.figli[a], nS, nM, nr, ni, nril, nAz, nUlt);
    }
  }
  visita(0, [G[0].peso, G[1].peso], [G[0].peso, G[1].peso], [info[0].range, info[1].range], [0, 0], 0, [], null);

  // --- passo 2: statistiche
  for (const r of rec) {
    if (!r) continue;
    if (opz.rilancio && r.gruppo !== 'vsRilancio') continue;
    const g = r.g, o = 1 - g, A = G[g], B = G[o], n = A.n, nA = r.ids.length;
    const nodo = dati.nodi[r.k];
    const iFold = r.ids.indexOf('fold'), iCall = r.ids.indexOf('call'), iCheck = r.ids.indexOf('check');
    const aggrIdx = r.ids.map((id, a) => (eAggr(id) ? a : -1)).filter((a) => a >= 0);
    const pesi = {};
    // Il range che chiama un'azione aggressiva: quello del SOLVER (metro comune per modello e
    // solver: "questa puntata è un bluff contro un difensore all'equilibrio"). Se il solver non
    // arriva mai lì, quello del modello. Se nessuno chiama: chi continua, poi chi è arrivato.
    function rangeCheChiama(c, r, B) {
      for (const X of ['S', 'M']) {
        const reach = (X === 'M' ? r.reachM : r.reachS)[1 - r.g];
        let tr = 0;
        for (let j = 0; j < B.n; j++) tr += reach[j];
        if (!(tr > 1e-12)) continue;
        if (!c) return reach;
        const fc = X === 'M' ? c.fM : c.fS, nc = B.n;
        const ic = c.ids.indexOf('call'), ifo = c.ids.indexOf('fold');
        const chiama = new Float64Array(nc), continua = new Float64Array(nc);
        let tc = 0, tcont = 0;
        for (let j = 0; j < nc; j++) {
          chiama[j] = reach[j] * (ic >= 0 ? fc[ic * nc + j] : 0);
          continua[j] = reach[j] * (1 - (ifo >= 0 ? fc[ifo * nc + j] : 0));
          tc += chiama[j]; tcont += continua[j];
        }
        return tc > 1e-6 * tr ? chiama : tcont > 1e-6 * tr ? continua : reach;
      }
      return r.reachS[1 - r.g];
    }
    // M = frequenze del modello sul range dell'equilibrio (stesse combo del solver: confronto
    // alla pari), S = solver, Mp = modello sul SUO range (quello che arriva lì giocando col modello)
    for (const X of ['M', 'S', 'Mp']) {
      const reach = X === 'Mp' ? r.reachM : r.reachS;
      const mo = massaCompatibile(A, B, reach[o]);
      const w = new Float64Array(n);
      for (let i = 0; i < n; i++) w[i] = (reach[g][i] * mo[i]) / W;
      pesi[X] = w;
      const f = X === 'S' ? r.fS : r.fM;
      // bluff: equity contro chi chiama l'azione aggressiva (nel nodo figlio, stessa strategia)
      const bluff = new Float64Array(n); // massa aggressiva "bluff" per combo
      for (const a of aggrIdx) {
        const pC = rangeCheChiama(rec[nodo.figli[a]], r, B);
        const solo = new Uint8Array(n);
        let qualcuno = false;
        for (let i = 0; i < n; i++) if (w[i] > 0 && f[a * n + i] > 1e-6) { solo[i] = 1; qualcuno = true; }
        if (!qualcuno) continue;
        const { eq } = equityContro(A, B, pC, solo);
        for (let i = 0; i < n; i++) if (solo[i] && Number.isFinite(eq[i]) && eq[i] < SOGLIA_BLUFF) bluff[i] += f[a * n + i];
      }
      const dest = [acc.nodi[r.tipo][X], acc.gruppi[r.gruppo][X]];
      for (let i = 0; i < n; i++) {
        const wi = w[i];
        if (!(wi > 0)) continue;
        let ag = 0;
        for (const a of aggrIdx) ag += f[a * n + i];
        const fo = iFold >= 0 ? f[iFold * n + i] : 0, ca = iCall >= 0 ? f[iCall * n + i] : 0, ch = iCheck >= 0 ? f[iCheck * n + i] : 0;
        const vals = [dest[0], dest[1], acc.classi[r.gruppo][A.classe[i]][X]];
        if (A.nuts[i]) vals.push(acc.nuts[r.gruppo][X]);
        for (const st of vals) {
          st.massa += wi; st.fold += wi * fo; st.call += wi * ca; st.check += wi * ch; st.aggr += wi * ag; st.bluff += wi * bluff[i];
          if (Number.isFinite(r.mdf)) st.mdf += wi * r.mdf;
        }
        if (X === 'M') { acc.rimappata.M += wi * r.rimappata[i]; acc.rimappata.massa += wi; }
      }
    }
    // distanza ed EV perso (pesi del solver)
    const wS = pesi.S;
    const nd = acc.nodi[r.tipo], gr = acc.gruppi[r.gruppo];
    nd.cont++;
    for (let i = 0; i < n; i++) {
      const wi = wS[i];
      if (!(wi > 0)) continue;
      let tv = 0, loss = 0, okEv = !!r.ev;
      for (let a = 0; a < nA; a++) {
        const d = r.fS[a * n + i] - r.fM[a * n + i];
        tv += Math.abs(d);
        if (okEv) { const e = r.ev[a * n + i]; if (Number.isFinite(e)) loss += d * e; else if (Math.abs(d) > 1e-9) okEv = false; }
      }
      tv *= 0.5;
      const lp = okEv ? (loss / P) * 100 : 0;
      const cl = acc.classi[r.gruppo][A.classe[i]];
      for (const st of [nd, gr, acc.tot]) { st.dist += wi * tv; st.evp += wi * lp; st.massaS += wi; }
      cl.dist += wi * tv; cl.massaS += wi;
      if (opz.esempi) {
        const descr = () => ({
          spot: acc.spot, board: board.join(' '), tipo: r.tipo, chi: g === 0 ? 'OOP' : 'IP', percorso: nodo.percorso.join('-') || '(radice)',
          mano: A.carte[i].join(''), classe: CLASSI[A.classe[i]], eqR0: Math.round(A.eqR0[i] * 1000) / 1000,
          modello: Object.fromEntries(r.ids.map((id, a) => [id, Math.round(r.fM[a * n + i] * 1000) / 1000])),
          solver: Object.fromEntries(r.ids.map((id, a) => [id, Math.round(r.fS[a * n + i] * 1000) / 1000])),
          ev: r.ev ? Object.fromEntries(r.ids.map((id, a) => [id, Math.round(r.ev[a * n + i] * 100) / 100])) : null,
          evPersoPiatto: Math.round(lp * 100) / 100, peso: wi * lp,
        });
        acc.esempi.push(descr());
        if (acc.esempi.length > 4000) { acc.esempi.sort((x, y) => y.peso - x.peso); acc.esempi.length = 200; }
        const iF = r.ids.indexOf('fold');
        if (A.nuts[i] && r.gruppo === 'vsRilancio' && iF >= 0 && r.fM[iF * n + i] > 0.05 && acc.esempiNuts.length < 200) acc.esempiNuts.push(descr());
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Riassunto (numeri finali, serializzabili)

const q = (a, b) => (b > 0 ? a / b : null);
function riassumiStat(st) {
  return {
    massa: st.massa, fold: q(st.fold, st.massa), call: q(st.call, st.massa), check: q(st.check, st.massa),
    aggr: q(st.aggr, st.massa), difesa: q(st.call + st.aggr, st.massa), bluff: q(st.bluff, st.aggr), mdf: q(st.mdf, st.massa),
  };
}

function riassumi(acc, opz, M, ms) {
  const nS = acc.spot;
  const out = {
    meta: {
      data: new Date().toISOString(), n: opz.n, seme: opz.seme, stack: opz.stack, rilancio: !!opz.rilancio,
      precisa: !!opz.precisa, spot: nS, scartati: acc.scartati, ms: Math.round(ms),
      sfruttabilitaMedia: nS ? acc.sfr / nS : null, strategiaHash: M.hash, src: path.relative(RADICE, M.src) || 'src',
      sogliaBluff: SOGLIA_BLUFF, soglieClasse: SOGLIE_CLASSE,
    },
    indicatori: {},
    nodi: {},
    gruppi: {},
    classi: {},
  };
  for (const t of TIPI_NODO) {
    const a = acc.nodi[t];
    out.nodi[t] = {
      nodi: a.cont, frequenza: nS ? a.massaS / (2 * nS) : null,
      M: riassumiStat(a.M), S: riassumiStat(a.S), Mp: riassumiStat(a.Mp),
      distanza: q(a.dist, a.massaS), evPersoNodo: q(a.evp, a.massaS), evPersoContributo: nS ? a.evp / (2 * nS) : null,
    };
  }
  for (const g of GRUPPI) {
    const a = acc.gruppi[g];
    out.gruppi[g] = { M: riassumiStat(a.M), S: riassumiStat(a.S), Mp: riassumiStat(a.Mp), distanza: q(a.dist, a.massaS), evPersoContributo: nS ? a.evp / (2 * nS) : null };
    out.classi[g] = {};
    CLASSI.forEach((c, k) => {
      const x = acc.classi[g][k];
      out.classi[g][c] = { M: riassumiStat(x.M), S: riassumiStat(x.S), Mp: riassumiStat(x.Mp), distanza: q(x.dist, x.massaS) };
    });
  }
  const G = out.gruppi, C = out.classi;
  const ariaCall = (X, g) => {
    const a = acc.classi[g][4][X], b = acc.classi[g][5][X];
    return q(a.call + b.call, a.massa + b.massa);
  };
  const nutsFold = (X, g) => q(acc.nuts[g][X].fold, acc.nuts[g][X].massa);
  // bluff nei rilanci: tutte le risposte aggressive a una puntata o a un rilancio
  const bluffRil = (X) => {
    const a = acc.gruppi.vsPuntata[X], b = acc.gruppi.vsRilancio[X];
    return q(a.bluff + b.bluff, a.aggr + b.aggr);
  };
  const freqRil = (X) => {
    const a = acc.gruppi.vsPuntata[X], b = acc.gruppi.vsRilancio[X];
    return q(a.aggr + b.aggr, a.massa + b.massa);
  };
  const MS = (fn) => ({ M: fn('M'), S: fn('S'), Mp: fn('Mp') });
  const da = (grp, campo) => ({ M: G[grp].M[campo], S: G[grp].S[campo], Mp: G[grp].Mp[campo] });
  out.indicatori = {
    puntaQuandoApre: da('apre', 'aggr'),
    bluffNellePuntate: da('apre', 'bluff'),
    rilanciaVsPuntata: da('vsPuntata', 'aggr'),
    rilanciaVsRilancio: da('vsRilancio', 'aggr'),
    rilanciTotali: MS(freqRil),
    bluffNeiRilanci: MS(bluffRil),
    difesaVsPuntata: { ...da('vsPuntata', 'difesa'), MDF_S: G.vsPuntata.S.mdf, MDF_Mp: G.vsPuntata.Mp.mdf },
    difesaVsRilancio: { ...da('vsRilancio', 'difesa'), MDF_S: G.vsRilancio.S.mdf, MDF_Mp: G.vsRilancio.Mp.mdf },
    foldNutsVsPuntata: MS((X) => nutsFold(X, 'vsPuntata')),
    foldNutsVsRilancio: MS((X) => nutsFold(X, 'vsRilancio')),
    callAriaVsPuntata: MS((X) => ariaCall(X, 'vsPuntata')),
    callAriaVsRilancio: MS((X) => ariaCall(X, 'vsRilancio')),
    distanza: q(acc.tot.dist, acc.tot.massaS),
    evPersoPerMano: nS ? acc.tot.evp / (2 * nS) : null,
    azioniRimappate: q(acc.rimappata.M, acc.rimappata.massa),
  };
  void C;
  return out;
}

// ---------------------------------------------------------------------------
// API: misura(opzioni) → risultati

export async function misura(opzioni = {}) {
  const opz = { n: 150, seme: 1, stack: 100, rilancio: false, precisa: false, quiet: true, ...opzioni };
  const M = opzioni.moduli || await caricaModuli(opz.src ? path.resolve(opz.src) : undefined);
  const rng = rngSeme(opz.seme);
  const acc = nuovoAcc();
  const t0 = Date.now();
  let tentativi = 0;
  // spot fissi da file (stessi spot prima e dopo una modifica: il generatore gioca flop e turn
  // con strategia.js, quindi cambiando la strategia cambierebbero anche gli spot)
  let fissi = null;
  if (opz.spot) {
    const d = JSON.parse(fs.readFileSync(opz.spot, 'utf8'));
    fissi = d.spot;
    opz.n = Math.min(opz.n, fissi.length);
    opz.seme = d.seme; opz.stack = d.stack;
  }
  const salvati = [];
  while (acc.spot < opz.n && tentativi < opz.n * 3) {
    tentativi++;
    const sp = fissi ? (fissi[tentativi - 1] ? { sit: fissi[tentativi - 1] } : null) : generaRadice(M, rng, opz);
    if (!sp) { acc.scartati++; if (fissi && tentativi >= fissi.length) break; continue; }
    try {
      analizzaSpot(M, sp, opz, acc, rng);
      acc.spot++;
      if (opz.spotSalva) salvati.push(sp.sit);
    } catch (e) {
      acc.scartati++;
      if (!opz.quiet) console.error('  spot scartato: ' + e.message);
    }
    if (!opz.quiet && (acc.spot % 10 === 0)) {
      process.stderr.write(`\r  ${acc.spot}/${opz.n} spot, ${((Date.now() - t0) / 1000).toFixed(0)} s   `);
    }
  }
  if (!opz.quiet) process.stderr.write('\n');
  if (opz.spotSalva) {
    fs.mkdirSync(path.dirname(path.resolve(opz.spotSalva)), { recursive: true });
    fs.writeFileSync(opz.spotSalva, JSON.stringify({ seme: opz.seme, stack: opz.stack, strategiaHash: M.hash, spot: salvati }));
  }
  const ris = riassumi(acc, opz, M, Date.now() - t0);
  ris.meta.spotFissi = opz.spot ? path.basename(opz.spot) : null;
  if (opz.esempi) {
    acc.esempi.sort((x, y) => y.peso - x.peso);
    ris.esempi = acc.esempi.slice(0, opz.esempi);
    ris.esempiNutsFold = acc.esempiNuts.slice(0, opz.esempi);
  }
  return ris;
}

// ---------------------------------------------------------------------------
// Stampa

const pc = (x) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : (100 * x).toFixed(1));
const pp = (x) => (x === null || x === undefined || !Number.isFinite(x) ? '—' : x.toFixed(2));
function tabella(intest, righe) {
  const larg = intest.map((h, c) => Math.max(String(h).length, ...righe.map((r) => String(r[c]).length)));
  const riga = (r) => r.map((x, c) => (c === 0 ? String(x).padEnd(larg[c]) : String(x).padStart(larg[c]))).join('  ');
  console.log(riga(intest));
  console.log(larg.map((l) => '-'.repeat(l)).join('  '));
  for (const r of righe) console.log(riga(r));
}
const ms = (o, campo) => `${pc(o.M[campo])} / ${pc(o.S[campo])}`;

export function stampa(ris) {
  const m = ris.meta;
  console.log(`\nConfronto river: modello (strategia.js ${m.strategiaHash}, ${m.precisa ? 'precisa' : 'veloce'}) contro solver`);
  console.log(`${m.spot} spot (seme ${m.seme}, stack ${m.stack}${m.rilancio ? ', solo nodi contro rilancio' : ''}), ${(m.ms / 1000).toFixed(0)} s, sfruttabilità media del solver ${pp(m.sfruttabilitaMedia)}% del piatto`);
  console.log('Numeri in %: "M / S" = modello / solver sulle STESSE combo (il range che arriva al nodo all\'equilibrio, pesato con la probabilità di arrivarci).\n');

  const I = ris.indicatori;
  console.log('INDICATORI ("modello" = risposte del modello sulle stesse combo del solver; "suo range" = il modello sul range che gli arriva giocando col modello)');
  const v3 = (nome, x, mdf = false) => [nome,
    pc(x.M) + (mdf ? ` (MDF ${pc(x.MDF_S)})` : ''), pc(x.S), pc(x.Mp) + (mdf ? ` (MDF ${pc(x.MDF_Mp)})` : '')];
  tabella(['', 'modello', 'solver', 'modello, suo range'], [
    v3('punta quando nessuno ha puntato', I.puntaQuandoApre),
    v3('quota di bluff nelle puntate', I.bluffNellePuntate),
    v3('rilancia contro una puntata', I.rilanciaVsPuntata),
    v3('rilancia contro un rilancio (3bet)', I.rilanciaVsRilancio),
    v3('quota di bluff nei rilanci', I.bluffNeiRilanci),
    v3('difesa contro puntata', I.difesaVsPuntata, true),
    v3('difesa contro rilancio', I.difesaVsRilancio, true),
    v3('fold delle nuts contro puntata', I.foldNutsVsPuntata),
    v3('fold delle nuts contro rilancio', I.foldNutsVsRilancio),
    v3('call dell\'aria contro puntata', I.callAriaVsPuntata),
    v3('call dell\'aria contro rilancio', I.callAriaVsRilancio),
  ]);
  console.log(`distanza media ${pc(I.distanza)}%   EV perso dal modello ${pp(I.evPersoPerMano)}% del piatto per mano (per giocatore)   azioni del modello rimappate ${pc(I.azioniRimappate)}%`);

  console.log('\nPER NODO (aggr = punta/rilancia; bluff = quota di bluff nelle azioni aggressive)');
  tabella(['nodo', 'nodi', 'arrivo%', 'aggr M/S', 'fold M/S', 'call M/S', 'difesa M/S', 'MDF', 'bluff M/S', 'aggr/dif Mp', 'dist', 'EVperso@nodo', 'contrib.EV'],
    TIPI_NODO.filter((t) => ris.nodi[t].nodi > 0).map((t) => {
      const x = ris.nodi[t];
      const ap = t.startsWith('apre');
      return [NOME_TIPO[t], x.nodi, pc(x.frequenza), ms(x, 'aggr'), ap ? '—' : ms(x, 'fold'), ap ? '—' : ms(x, 'call'),
        ap ? '—' : ms(x, 'difesa'), ap ? '—' : pc(x.S.mdf), ms(x, 'bluff'), `${pc(x.Mp.aggr)} / ${ap ? '—' : pc(x.Mp.difesa)}`, pc(x.distanza), pp(x.evPersoNodo), pp(x.evPersoContributo)];
    }));
  console.log('Mp = modello sul suo range (aggr / difesa). arrivo% = quante volte si arriva al nodo per mano (all\'equilibrio); EV in % del piatto: @nodo quando ci si arriva, contrib. = sul totale per mano');

  for (const g of GRUPPI) {
    if (!ris.gruppi[g].S.massa && !ris.gruppi[g].M.massa) continue;
    console.log(`\nPER CLASSE DI MANO - ${NOME_GRUPPO[g]}`);
    const cols = g === 'apre' ? ['classe', 'check M/S', 'punta M/S', 'bluff M/S', 'dist'] : ['classe', 'fold M/S', 'call M/S', 'rilancia M/S', 'bluff M/S', 'dist'];
    tabella(cols, CLASSI.map((c) => {
      const x = ris.classi[g][c];
      return g === 'apre'
        ? [c, ms(x, 'check'), ms(x, 'aggr'), ms(x, 'bluff'), pc(x.distanza)]
        : [c, ms(x, 'fold'), ms(x, 'call'), ms(x, 'aggr'), ms(x, 'bluff'), pc(x.distanza)];
    }));
  }
}

// Confronto prima/dopo fra due JSON
export function confronta(a, b) {
  const freccia = (x, y) => `${pc(x)} → ${pc(y)}`;
  console.log(`\nPrima: ${a.meta.data} (strategia ${a.meta.strategiaHash}, ${a.meta.spot} spot)   Dopo: ${b.meta.data} (strategia ${b.meta.strategiaHash}, ${b.meta.spot} spot)`);
  for (const k of ['n', 'seme', 'stack', 'rilancio', 'precisa', 'spotFissi']) {
    if ((a.meta[k] ?? null) !== (b.meta[k] ?? null)) console.log(`ATTENZIONE: ${k} diverso (${a.meta[k]} / ${b.meta[k]}): gli spot non sono gli stessi`);
  }
  if (!a.meta.spotFissi && a.meta.strategiaHash !== b.meta.strategiaHash) console.log('Nota: spot generati e non fissi (--spot): flop e turn li gioca strategia.js, quindi gli spot possono essere diversi.');
  const A = a.indicatori, B = b.indicatori;
  console.log('\nINDICATORI (modello prima → dopo, solver)');
  const voce = (nome, k) => [nome, freccia(A[k].M, B[k].M), pc(B[k].S), delta(A[k].M, B[k].M, A[k].S ?? B[k].S, B[k].S), freccia(A[k].Mp, B[k].Mp)];
  function delta(xa, xb, sa, sb) {
    if (![xa, xb, sa, sb].every(Number.isFinite)) return '';
    const da = Math.abs(xa - sa), db = Math.abs(xb - sb);
    return db < da - 0.005 ? 'più vicino' : db > da + 0.005 ? 'più lontano' : 'uguale';
  }
  tabella(['', 'modello', 'solver', 'rispetto al solver', 'modello, suo range'], [
    voce('punta quando nessuno ha puntato', 'puntaQuandoApre'),
    voce('quota di bluff nelle puntate', 'bluffNellePuntate'),
    voce('rilancia contro una puntata', 'rilanciaVsPuntata'),
    voce('rilancia contro un rilancio', 'rilanciaVsRilancio'),
    voce('quota di bluff nei rilanci', 'bluffNeiRilanci'),
    voce('difesa contro puntata', 'difesaVsPuntata'),
    voce('difesa contro rilancio', 'difesaVsRilancio'),
    voce('fold delle nuts contro puntata', 'foldNutsVsPuntata'),
    voce('fold delle nuts contro rilancio', 'foldNutsVsRilancio'),
    voce('call dell\'aria contro puntata', 'callAriaVsPuntata'),
    voce('call dell\'aria contro rilancio', 'callAriaVsRilancio'),
  ]);
  console.log(`distanza media ${freccia(A.distanza, B.distanza)}%   EV perso per mano ${pp(A.evPersoPerMano)} → ${pp(B.evPersoPerMano)}% del piatto`);

  console.log('\nPER NODO (modello prima → dopo, solver)');
  tabella(['nodo', 'aggr', 'S', 'difesa', 'S', 'bluff', 'S', 'dist', 'contrib.EV'],
    TIPI_NODO.filter((t) => (a.nodi[t]?.nodi || 0) + (b.nodi[t]?.nodi || 0) > 0).map((t) => {
      const x = a.nodi[t], y = b.nodi[t];
      const ap = t.startsWith('apre');
      return [NOME_TIPO[t], freccia(x.M.aggr, y.M.aggr), pc(y.S.aggr), ap ? '—' : freccia(x.M.difesa, y.M.difesa), ap ? '—' : pc(y.S.difesa),
        freccia(x.M.bluff, y.M.bluff), pc(y.S.bluff), freccia(x.distanza, y.distanza), `${pp(x.evPersoContributo)} → ${pp(y.evPersoContributo)}`];
    }));

  for (const g of GRUPPI) {
    if (!b.gruppi[g]?.S.massa) continue;
    console.log(`\nPER CLASSE - ${NOME_GRUPPO[g]} (modello prima → dopo, solver)`);
    const cols = g === 'apre' ? ['classe', 'punta', 'S', 'dist'] : ['classe', 'fold', 'S', 'call', 'S', 'rilancia', 'S', 'dist'];
    tabella(cols, CLASSI.map((c) => {
      const x = a.classi[g][c], y = b.classi[g][c];
      return g === 'apre'
        ? [c, freccia(x.M.aggr, y.M.aggr), pc(y.S.aggr), freccia(x.distanza, y.distanza)]
        : [c, freccia(x.M.fold, y.M.fold), pc(y.S.fold), freccia(x.M.call, y.M.call), pc(y.S.call), freccia(x.M.aggr, y.M.aggr), pc(y.S.aggr), freccia(x.distanza, y.distanza)];
    }));
  }
}

// ---------------------------------------------------------------------------
// Riga di comando

function leggiArgomenti(argv) {
  const opz = { n: 150, seme: 1, stack: 100, rilancio: false, precisa: false, quiet: false, json: null, confronta: null, src: null, esempi: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--n') opz.n = Number(argv[++i]);
    else if (a === '--seme') opz.seme = Number(argv[++i]);
    else if (a === '--stack') opz.stack = Number(argv[++i]);
    else if (a === '--rilancio') opz.rilancio = true;
    else if (a === '--precisa') opz.precisa = true;
    else if (a === '--quiet') opz.quiet = true;
    else if (a === '--esempi') opz.esempi = Number(argv[++i]);
    else if (a === '--json') opz.json = argv[++i];
    else if (a === '--src') opz.src = argv[++i];
    else if (a === '--spot') opz.spot = argv[++i];
    else if (a === '--salva-spot') opz.spotSalva = argv[++i];
    else if (a === '--confronta') opz.confronta = [argv[++i], argv[++i]];
    else if (a === '--help' || a === '-h') opz.aiuto = true;
    else throw new Error('Argomento sconosciuto: ' + a);
  }
  return opz;
}

async function principale() {
  const opz = leggiArgomenti(process.argv.slice(2));
  if (opz.aiuto) {
    console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n').split('// Come funziona')[0]);
    return;
  }
  if (opz.confronta) {
    const [fa, fb] = opz.confronta.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
    confronta(fa, fb);
    return;
  }
  const ris = await misura(opz);
  stampa(ris);
  if (ris.esempi) {
    const riga = (e) => `  [spot ${e.spot}] ${e.board} | ${e.chi} ${e.tipo} (${e.percorso}) | ${e.mano} ${e.classe} eq ${pc(e.eqR0)}% | M ${JSON.stringify(e.modello)} | S ${JSON.stringify(e.solver)} | EV ${JSON.stringify(e.ev)} | perso ${e.evPersoPiatto}% piatto`;
    console.log(`\nESEMPI: le ${ris.esempi.length} decisioni che costano di più (EV perso x probabilità)`);
    for (const e of ris.esempi) console.log(riga(e));
    if (ris.esempiNutsFold.length) {
      console.log('\nNUTS CHE FOLDANO CONTRO UN RILANCIO (modello > 5%)');
      for (const e of ris.esempiNutsFold) console.log(riga(e));
    }
  }
  if (opz.json) {
    fs.mkdirSync(path.dirname(path.resolve(opz.json)), { recursive: true });
    fs.writeFileSync(opz.json, JSON.stringify(ris, null, 1));
    console.log('\nSalvato in ' + opz.json);
  }
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  principale().catch((e) => { console.error(e); process.exit(1); });
}
