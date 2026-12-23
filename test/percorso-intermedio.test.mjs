// Test dei contenuti intermedi del Percorso (unità 4-9). Uso: node test/percorso-intermedio.test.mjs
// Controlla il formato (docs/percorso-contratto.md) e rifà ogni conto: outs col valutatore,
// pot odds, regola del 2 e del 4, implied odds, probabilità preflop, spot del motore GTO
// (preflop con range.js, postflop col generatore), texture e vantaggi di range.
import { UNITA, APERTURE_SCHEDE } from '../src/percorso/contenuti/intermedio.js';
import { valuta, equity, equityRangeVsRange } from '../src/motore/valuta.js';
import { TUTTE_LE_MANI, numeroCombo, comboDi, nuovoMazzo } from '../src/motore/carte.js';
import { spotValidi, strategia, rangeArrivo, rangeDopo, percentuale, chiaveBase } from '../src/motore/range.js';
import { generaSpotPostflop } from '../src/postflop/spot.js';
import { texture } from '../src/postflop/texture.js';
import { strategiaPostflop } from '../src/postflop/strategia.js';
import { valutaScelta } from '../src/progressi.js';

let falliti = 0, passati = 0;
function controlla(cond, msg) {
  if (cond) passati++;
  else { falliti++; console.log('  FALLITO: ' + msg); }
}
function rngSeme(seme) {
  let a = seme >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const vicino = (a, b, tol) => Math.abs(a - b) <= tol + 1e-9;

// --- costanti del contratto --------------------------------------------------------------------
const PERSONAGGI = ['regina', 'asso', 'jack', 're', 'fiche'];
const ESPRESSIONI = ['normale', 'felice', 'pensa', 'sorpresa', 'triste', 'festa'];
const TIPI_LEZIONE = ['teoria', 'pratica', 'ripasso', 'sfida'];
const TIPI_ESERCIZIO = ['scelta', 'vero-falso', 'vincitore', 'combinazione', 'ordina', 'numero', 'decisione', 'generato'];
const UNITA_NUMERO = ['%', 'bb', 'outs'];
const GENERATORI = ['vincitore-casuale', 'combinazione-casuale', 'kicker', 'outs', 'regola-2-4', 'pot-odds',
  'equity-necessaria', 'preflop-apertura', 'preflop-difesa-bb', 'preflop-3bet', 'texture-flop', 'cbet',
  'fold-equity', 'mdf', 'spr', 'equity-mano', 'da-dove-si-apre', 'quale-mano-apri'];
const POSIZIONI = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const CARTE = new Set(nuovoMazzo());
const SIMBOLI = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' };
const CATEGORIA = { coppia: 1, tris: 3, scala: 4, colore: 5, full: 6 };

// 'K♠ 7♦ 2♣' -> ['Ks','7d','2c'] (null se il testo non è una lista di carte)
function carteDaTesto(t) {
  const parti = t.trim().split(/\s+/);
  const out = [];
  for (const p of parti) {
    const m = /^([2-9TJQKA])([♠♥♦♣])$/.exec(p);
    if (!m) return null;
    out.push(m[1] + SIMBOLI[m[2]]);
  }
  return out;
}
const numeroDaTesto = (t) => { const m = /(\d+(?:[.,]\d+)?)/.exec(t); return m ? Number(m[1].replace(',', '.')) : null; };
const giusta = (es) => es.opzioni.find((o) => o.giusta);

// --- conti -------------------------------------------------------------------------------------
const cat = (carte) => valuta(carte) >> 20;

// outs: carte che portano l'eroe almeno alla categoria voluta, usando le sue carte (il board da
// solo non ci arriva); con `contro`, solo quelle con cui l'eroe batte ancora l'avversario
function contaOuts(mie, board, verso, contro) {
  const minimo = CATEGORIA[verso];
  const viste = new Set([...mie, ...board, ...(contro || [])]);
  let n = 0;
  for (const c of CARTE) {
    if (viste.has(c)) continue;
    const b = [...board, c];
    if (b.length > 5) throw new Error('board troppo lungo');
    if (cat([...mie, ...b]) < minimo) continue;
    if (cat(b) >= minimo) continue; // ci arriva il board da solo: non è un out tuo
    if (contro && !(valuta([...mie, ...b]) > valuta([...contro, ...b]))) continue;
    n++;
  }
  return n;
}
// probabilità esatta (%) di colpire con `outs` vedendo `carte` carte (1 o 2)
function probEsatta(outs, carte, invisibili) {
  const N = invisibili ?? (carte === 2 ? 47 : 46);
  if (carte === 1) return 100 * outs / N;
  return 100 * (1 - ((N - outs) / N) * ((N - 1 - outs) / (N - 1)));
}
const equitaNecessaria = (piatto, call) => 100 * call / (piatto + call);
// bb da vincere dopo per andare in pari: e(piatto + W) = (1 − e)·call
function implicite({ outs, invisibili, piatto, call }) {
  return ((invisibili - outs) * call) / outs - piatto;
}
function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }
const PROB = {
  // almeno tris al flop con una coppia in mano: 1 − C(48,3)/C(50,3)
  'tris-al-flop': 100 * (1 - binom(48, 3) / binom(50, 3)),
  // colore del proprio seme entro il river con due carte suited: almeno 3 delle 11 rimaste su 5
  'colore-suited': 100 * [3, 4, 5].reduce((s, k) => s + binom(11, k) * binom(39, 5 - k), 0) / binom(50, 5),
};

// strategia preflop (freq della mano) per uno spot di range.js
function freqPreflop(spot, mano) {
  const { modo, mano: _m, ...s } = spot;
  return strategia(s).freq[mano];
}
function migliore(freq) {
  let best = null;
  for (const k of Object.keys(freq)) if (best === null || freq[k] > freq[best]) best = k;
  return best;
}
const CHIAVI_VALIDE = new Set([...spotValidi(100)].map(chiaveBase));
const quotaGiocata = (spot) => percentuale(rangeDopo(spot, 'raise')) + (spot.tipo === 'rfi' ? 0 : percentuale(rangeDopo(spot, 'call')));
const apertura = (hero) => percentuale(rangeDopo({ tipo: 'rfi', hero }, 'raise'));

// range dei due giocatori in un piatto singolo (chi apre, chi chiama)
const RANGE_CACHE = new Map();
function rangeCoppia(apre, chiama) {
  const k = apre + chiama;
  if (!RANGE_CACHE.has(k)) {
    RANGE_CACHE.set(k, {
      a: rangeDopo({ tipo: 'rfi', hero: apre }, 'raise'),
      c: rangeDopo({ tipo: 'vsOpen', hero: chiama, villain: apre }, 'call'),
    });
  }
  return RANGE_CACHE.get(k);
}
const EQ_CACHE = new Map();
function eqApritore(apre, chiama, board) {
  const k = apre + chiama + board.join('');
  if (!EQ_CACHE.has(k)) {
    const { a, c } = rangeCoppia(apre, chiama);
    EQ_CACHE.set(k, equityRangeVsRange(a, c, board, 12000, rngSeme(7)));
  }
  return EQ_CACHE.get(k);
}
// quota (pesata) delle combo di un range che sul board hanno almeno doppia coppia
function quotaForti(range, board) {
  let tot = 0, forti = 0;
  for (const m in range) for (const [x, y] of comboDi(m, board)) {
    tot += range[m];
    if (cat([x, y, ...board]) >= 2) forti += range[m];
  }
  return forti / tot;
}
// frequenza media di puntata (e quota di puntate grandi) del BTN dopo il check del BB al flop
const CB_CACHE = new Map();
function cbetBTN(board) {
  const k = board.join('');
  if (CB_CACHE.has(k)) return CB_CACHE.get(k);
  const { a: BTN, c: BB } = rangeCoppia('BTN', 'BB');
  const sit0 = { strada: 'flop', pot: 5.5, stack: 97.5, daPagare: 0, puntataVillain: 0, tipoPiatto: 'singolo',
    board, ruolo: 'aggressore', inPosizione: true, rangeHero: BTN, rangeVillain: BB };
  let tot = 0, punta = 0, grande = 0;
  for (const m in BTN) for (const c of comboDi(m, board)) {
    const s = strategiaPostflop({ ...sit0, mie: c }, { veloce: true });
    for (const id in s.freq) {
      if (id === 'check') continue;
      punta += s.freq[id] * BTN[m];
      if (/75|125|all/.test(id)) grande += s.freq[id] * BTN[m];
    }
    tot += BTN[m];
  }
  const r = { punta: punta / tot, grandeSuPuntate: punta > 0 ? grande / punta : 0 };
  CB_CACHE.set(k, r);
  return r;
}

// --- controlli di formato ------------------------------------------------------------------------
function controllaCarte(v, dove) {
  if (!v) return;
  const tutte = [];
  for (const k of ['carte', 'board']) if (v[k]) {
    controlla(Array.isArray(v[k]), dove + ': ' + k + ' non è una lista');
    tutte.push(...v[k]);
  }
  if (v.board) controlla(v.board.length >= 3 && v.board.length <= 5, dove + ': board di ' + v.board.length + ' carte');
  if (v.carte) controlla(v.carte.length === 2, dove + ': carte dell\'eroe non sono 2');
  if (v.mani) for (const m of v.mani) {
    controlla(typeof m.nome === 'string' && m.nome && Array.isArray(m.carte) && m.carte.length === 2, dove + ': mano non valida');
    tutte.push(...m.carte);
  }
  for (const c of tutte) controlla(CARTE.has(c), dove + ': carta non valida ' + c);
  controlla(new Set(tutte).size === tutte.length, dove + ': carte doppie ' + tutte.join(' '));
}
function controllaVisuale(v, dove) {
  if (v == null) return;
  controlla(typeof v === 'object', dove + ': visuale non è un oggetto');
  const noti = ['carte', 'board', 'mani', 'tavolo', 'numeri', 'griglia'];
  for (const k of Object.keys(v)) controlla(noti.includes(k), dove + ': campo visuale sconosciuto ' + k);
  controllaCarte(v, dove);
  if (v.numeri) for (const x of v.numeri) controlla(typeof x.etichetta === 'string' && typeof x.valore === 'string', dove + ': numero non valido');
  if (v.griglia) for (const m of v.griglia.evidenzia) controlla(TUTTE_LE_MANI.includes(m), dove + ': mano di griglia non valida ' + m);
  if (v.tavolo) {
    controlla(POSIZIONI.includes(v.tavolo.heroPos), dove + ': heroPos non valido');
    controlla(typeof v.tavolo.pot === 'number', dove + ': pot non numerico');
    const pos = v.tavolo.posti.map((p) => p.pos);
    controlla(new Set(pos).size === pos.length && pos.every((p) => POSIZIONI.includes(p)), dove + ': posti non validi');
    controlla(v.tavolo.posti.filter((p) => p.stato === 'hero').length === 1, dove + ': il tavolo deve avere un solo hero');
    for (const p of v.tavolo.posti) controlla(['hero', 'attivo', 'fold'].includes(p.stato), dove + ': stato del posto non valido');
    const hero = v.tavolo.posti.find((p) => p.stato === 'hero');
    controlla(hero && hero.pos === v.tavolo.heroPos, dove + ': heroPos diverso dal posto hero');
  }
}

let nDecisioniPost = 0;
const postFiltri = new Map();

function controllaEsercizio(e, dove) {
  controlla(TIPI_ESERCIZIO.includes(e.tipo), dove + ': tipo sconosciuto ' + e.tipo);
  controlla(typeof e.concetto === 'string' && /^[a-z0-9-]+$/.test(e.concetto), dove + ': concetto mancante o non valido');
  if (e.tipo !== 'generato') controlla(typeof e.spiegazione === 'string' && e.spiegazione.length > 10, dove + ': spiegazione mancante');
  controllaVisuale(e.visuale, dove);
  const v = e.verifica || {};

  if (e.tipo === 'scelta') {
    controlla(typeof e.domanda === 'string' && e.domanda, dove + ': domanda mancante');
    controlla(Array.isArray(e.opzioni) && e.opzioni.length >= 2 && e.opzioni.length <= 4, dove + ': da 2 a 4 opzioni');
    controlla(e.opzioni.filter((o) => o.giusta === true).length === 1, dove + ': serve una sola opzione giusta');
    controlla(e.opzioni.every((o) => typeof o.testo === 'string' && o.testo && typeof o.giusta === 'boolean'), dove + ': opzione non valida');
    const testi = e.opzioni.map((o) => o.testo);
    controlla(new Set(testi).size === testi.length, dove + ': opzioni doppie');
    // carte scritte nelle opzioni: valide
    for (const t of testi) { const c = carteDaTesto(t); if (c) for (const x of c) controlla(CARTE.has(x), dove + ': carta non valida in opzione ' + t); }
  } else if (e.tipo === 'vero-falso') {
    controlla(typeof e.affermazione === 'string' && e.affermazione, dove + ': affermazione mancante');
    controlla(typeof e.giusta === 'boolean', dove + ': giusta non booleano');
  } else if (e.tipo === 'numero') {
    controlla(typeof e.domanda === 'string' && e.domanda, dove + ': domanda mancante');
    controlla(Number.isFinite(e.risposta) && Number.isFinite(e.tolleranza) && e.tolleranza >= 0, dove + ': risposta o tolleranza non valide');
    if (e.unita != null) controlla(UNITA_NUMERO.includes(e.unita), dove + ': unità non valida ' + e.unita);
  } else if (e.tipo === 'ordina') {
    controlla(Array.isArray(e.elementi) && Array.isArray(e.giusto) && e.elementi.length === e.giusto.length, dove + ': ordina non valido');
    controlla([...e.elementi].sort().join('|') === [...e.giusto].sort().join('|'), dove + ': giusto non è un ordine degli elementi');
    controlla(e.elementi.join('|') !== e.giusto.join('|'), dove + ': elementi già in ordine');
  } else if (e.tipo === 'generato') {
    controlla(GENERATORI.includes(e.generatore), dove + ': generatore sconosciuto ' + e.generatore);
    if (e.parametri && e.parametri.hero) controlla(['UTG', 'HJ', 'CO', 'BTN', 'SB'].includes(e.parametri.hero), dove + ': hero non valido');
  } else if (e.tipo === 'decisione') {
    const s = e.spot;
    controlla(s && (s.modo === 'preflop' || s.modo === 'postflop'), dove + ': spot senza modo');
    if (s.modo === 'preflop') controllaPreflop(e, dove);
    else {
      controlla(s.filtro && ['flop', 'turn', 'river'].includes(s.filtro.strada), dove + ': filtro postflop senza strada');
      nDecisioniPost++;
      postFiltri.set(JSON.stringify(s.filtro), dove);
    }
  }

  // --- verifiche dei conti ---
  if (v.outs) {
    const vis = e.visuale;
    let mie = vis.carte, contro = v.contro;
    if (!mie && vis.mani) { mie = vis.mani[0].carte; contro = contro || null; }
    const k = contaOuts(mie, vis.board, v.outs, contro);
    if (e.tipo === 'numero' && !v.regola) controlla(k === e.risposta, dove + ': outs ricontati ' + k + ', risposta ' + e.risposta);
    if (v.regola) controlla(k === v.regola.outs, dove + ': outs ricontati ' + k + ', regola su ' + v.regola.outs);
    if (contro) controlla(vis.mani && vis.mani[1] && vis.mani[1].carte.join() === contro.join(), dove + ': contro diverso dalle carte mostrate');
  }
  if (v.equitaNecessaria) {
    const x = equitaNecessaria(v.equitaNecessaria.piatto, v.equitaNecessaria.call);
    if (e.tipo === 'numero') controlla(vicino(e.risposta, x, e.tolleranza) && e.tolleranza <= 2, dove + ': equity necessaria ' + x.toFixed(2) + ', risposta ' + e.risposta);
    else if (e.tipo === 'scelta') {
      controlla(vicino(numeroDaTesto(giusta(e).testo), x, 0.5), dove + ': equity necessaria ' + x.toFixed(2) + ', opzione ' + giusta(e).testo);
      for (const o of e.opzioni) if (!o.giusta) controlla(!vicino(numeroDaTesto(o.testo), x, 3), dove + ': opzione sbagliata troppo vicina ' + o.testo);
    }
  }
  if (v.quota) {
    const r = v.quota.piatto / v.quota.call;
    controlla(giusta(e).testo === r + ' a 1', dove + ': quota ' + r + ' a 1, opzione ' + giusta(e).testo);
  }
  if (v.decisione) {
    const d = v.decisione;
    const vis = e.visuale;
    const k = contaOuts(vis.carte, vis.board, d.verso);
    controlla(k === d.outs, dove + ': outs ricontati ' + k + ' invece di ' + d.outs);
    controlla(vis.board.length === (d.carte === 2 ? 3 : 4), dove + ': carte da vedere non coerenti col board');
    const eq = probEsatta(d.outs, d.carte, d.carte === 2 ? 47 : 46);
    const serve = equitaNecessaria(d.piatto, d.call);
    controlla(Math.abs(eq - serve) >= 2, dove + ': decisione troppo al limite (' + eq.toFixed(1) + ' contro ' + serve.toFixed(1) + ')');
    const attesa = eq > serve ? 'Call' : 'Fold';
    controlla(giusta(e).testo.startsWith(attesa), dove + ': equity ' + eq.toFixed(1) + '% contro ' + serve.toFixed(1) + '%, giusta ' + attesa);
    const nv = vis.numeri || [];
    const piatto = nv.find((x) => /^Piatto/.test(x.etichetta)), paga = nv.find((x) => /^Da pagare/.test(x.etichetta));
    if (piatto) controlla(piatto.valore === d.piatto + 'bb', dove + ': piatto mostrato ' + piatto.valore + ' invece di ' + d.piatto + 'bb');
    if (paga) controlla(paga.valore === d.call + 'bb', dove + ': da pagare mostrato ' + paga.valore);
  }
  if (v.regola) {
    const { outs, carte, corretta } = v.regola;
    let x = outs * (carte === 2 ? 4 : 2);
    if (corretta && outs > 8) x -= outs - 8;
    controlla(e.risposta === x, dove + ': regola dà ' + x + ', risposta ' + e.risposta);
    controlla(Math.abs(x - probEsatta(outs, carte)) <= 4, dove + ': la regola è lontana dal vero');
  }
  if (v.esatta) {
    const x = probEsatta(v.esatta.outs, v.esatta.carte);
    if (e.tipo === 'scelta') {
      controlla(vicino(numeroDaTesto(giusta(e).testo), x, 2), dove + ': esatta ' + x.toFixed(1) + ', opzione ' + giusta(e).testo);
      for (const o of e.opzioni) if (!o.giusta) controlla(!vicino(numeroDaTesto(o.testo), x, 5), dove + ': opzione sbagliata vicina ' + o.testo);
    } else if (e.tipo === 'vero-falso') {
      controlla((x >= v.almeno && x <= v.alPiu) === e.giusta, dove + ': esatta ' + x.toFixed(1));
    }
  }
  if (v.implicite) {
    const x = implicite(v.implicite);
    if (e.tipo === 'numero') controlla(vicino(e.risposta, x, Math.min(e.tolleranza, 2)), dove + ': implied ' + x.toFixed(2) + ', risposta ' + e.risposta);
    else {
      controlla(vicino(numeroDaTesto(giusta(e).testo), x, 3), dove + ': implied ' + x.toFixed(2) + ', opzione ' + giusta(e).testo);
      for (const o of e.opzioni) if (!o.giusta) controlla(!vicino(numeroDaTesto(o.testo), x, 30), dove + ': opzione sbagliata vicina ' + o.testo);
    }
  }
  if (v.combo) {
    const x = v.combo.reduce((s, m) => s + numeroCombo(m), 0);
    if (e.tipo === 'numero') controlla(e.risposta === x, dove + ': combo ' + x + ', risposta ' + e.risposta);
    else if (e.tipo === 'vero-falso') controlla(e.giusta === (numeroCombo(v.combo[0]) === numeroCombo(v.combo[1])), dove + ': combo');
  }
  if (v.comboCoppie) controlla(e.risposta === TUTTE_LE_MANI.filter((m) => m.length === 2).reduce((s, m) => s + numeroCombo(m), 0), dove + ': combo di coppie');
  if (v.ogniQuante) controlla(1326 / numeroCombo(v.ogniQuante.mano) === v.ogniQuante.valore && numeroDaTesto(giusta(e).testo) === v.ogniQuante.valore, dove + ': ogni quante');
  if (v.probabilita) {
    const x = PROB[v.probabilita];
    controlla(Number.isFinite(x), dove + ': probabilità sconosciuta ' + v.probabilita);
    if (e.tipo === 'numero') controlla(vicino(e.risposta, x, e.tolleranza), dove + ': probabilità ' + x.toFixed(2) + ', risposta ' + e.risposta);
    else controlla((x >= v.almeno && x <= v.alPiu) === e.giusta, dove + ': probabilità ' + x.toFixed(2));
  }
  if (v.equity) {
    const { mie, contro, almeno, alPiu } = v.equity;
    const r = {}; r[nome2(contro)] = 1;
    const x = equity(mie, r, [], 30000, rngSeme(3));
    controlla((x >= almeno && x <= alPiu) === e.giusta, dove + ': equity ' + x.toFixed(3));
  }
  if (v.equityMassima) {
    const x = Object.fromEntries(Object.entries(v.equityMassima.mani).map(([t, c]) => [t, equity(c, { [nome2(v.equityMassima.contro)]: 1 }, [], 20000, rngSeme(4))]));
    const g = giusta(e).testo;
    for (const o of e.opzioni) if (!o.giusta) controlla(x[g] > x[o.testo] + 0.05, dove + ': ' + o.testo + ' ' + x[o.testo]?.toFixed(3) + ' contro ' + x[g]?.toFixed(3));
  }
  if (v.equityRange) {
    const x = equity(v.equityRange.mano, rangeDopo({ tipo: 'rfi', hero: v.equityRange.apre }, 'raise'), [], 30000, rngSeme(6));
    controlla(vicino(x, v.equityRange.circa, 0.02), dove + ': equity contro il range ' + x.toFixed(3));
  }
  if (v.preflopCoppia) {
    const f = strategia(v.preflopCoppia.spot).freq;
    controlla(f[v.preflopCoppia.apre].raise >= 0.98 && f[v.preflopCoppia.butta].raise <= 0.02, dove + ': una si apre e l\'altra no');
  }
  if (v.preflopCoppiaPosti) {
    const { mano, apre, butta } = v.preflopCoppiaPosti;
    controlla(freqPreflop({ tipo: 'rfi', hero: apre }, mano).raise >= 0.98 && freqPreflop({ tipo: 'rfi', hero: butta }, mano).raise <= 0.02, dove + ': ' + mano);
  }
  if (v.contiene) {
    const a = strategia({ tipo: 'rfi', hero: v.contiene.dentro }).freq, b = strategia({ tipo: 'rfi', hero: v.contiene.fuori }).freq;
    controlla(TUTTE_LE_MANI.every((m) => a[m].raise < 0.5 || b[m].raise >= 0.5) === e.giusta, dove + ': range contenuto');
  }
  if (v.preflop) {
    const f = freqPreflop({ ...v.preflop.spot }, v.preflop.mano);
    controlla((migliore(f) === v.preflop.afferma) === e.giusta, dove + ': il motore con ' + v.preflop.mano + ' fa ' + migliore(f));
  }
  if (v.aperture) {
    for (let i = 1; i < e.giusto.length; i++) controlla(apertura(e.giusto[i]) > apertura(e.giusto[i - 1]), dove + ': aperture non in ordine');
  }
  if (v.apertura) controlla((apertura(v.apertura.piu) > apertura(v.apertura.meno)) === e.giusta, dove + ': confronto aperture');
  if (v.aperturaPercentuale) controlla(vicino(e.risposta, apertura(v.aperturaPercentuale), Math.min(e.tolleranza, 3)), dove + ': apertura ' + apertura(v.aperturaPercentuale).toFixed(1));
  if (v.difesa) {
    const a = quotaGiocata({ tipo: 'vsOpen', hero: 'BB', villain: v.difesa.piu });
    const b = quotaGiocata({ tipo: 'vsOpen', hero: 'BB', villain: v.difesa.meno });
    controlla((a > b) === e.giusta, dove + ': difesa ' + a.toFixed(1) + ' contro ' + b.toFixed(1));
  }
  if (v.sporco) {
    const { contro, verso, carte } = v.sporco;
    const vis = e.visuale, mie = vis.mani[0].carte;
    for (const o of e.opzioni) {
      const c = carte[o.testo];
      controlla(c && CARTE.has(c), dove + ': carta dell\'opzione mancante ' + o.testo);
      const b = [...vis.board, c];
      const completa = cat([...mie, ...b]) >= CATEGORIA[verso];
      const vince = valuta([...mie, ...b]) > valuta([...contro, ...b]);
      controlla(completa, dove + ': ' + o.testo + ' non completa il progetto');
      controlla(o.giusta === !vince, dove + ': ' + o.testo + (vince ? ' vince' : ' perde'));
    }
  }
  if (v.texture) {
    const t = texture(e.visuale.board);
    controlla(t[v.texture] === true, dove + ': texture ' + t.descrizione + ' non è ' + v.texture);
    const NOMI = { secco: 'Secco', bagnato: 'Bagnato', accoppiato: 'Accoppiato', monotone: 'Monotone' };
    controlla(giusta(e).testo === NOMI[v.texture], dove + ': opzione giusta ' + giusta(e).testo);
    for (const o of e.opzioni) if (!o.giusta && o.testo.toLowerCase() in t) controlla(t[o.testo.toLowerCase()] !== true, dove + ': anche ' + o.testo + ' è vera');
    if (e.opzioni.some((o) => o.testo === 'Arcobaleno')) controlla(new Set(e.visuale.board.map((c) => c[1])).size !== 3, dove + ': il board è anche arcobaleno');
  }
  if (v.piuBagnato || v.piuSecco) {
    const u = e.opzioni.map((o) => ({ o, u: texture(carteDaTesto(o.testo)).umido }));
    const g = u.find((x) => x.o.giusta).u;
    for (const x of u) if (!x.o.giusta) controlla(v.piuBagnato ? x.u < g : x.u > g, dove + ': ' + x.o.testo + ' umido ' + x.u.toFixed(2) + ' contro ' + g.toFixed(2));
  }
  if (v.vantaggio) {
    const { apre, chiama } = v.vantaggio;
    if (v.vantaggio.massimo) {
      const eq = e.opzioni.map((o) => ({ o, x: eqApritore(apre, chiama, carteDaTesto(o.testo)) }));
      const g = eq.find((x) => x.o.giusta).x;
      for (const x of eq) if (!x.o.giusta) controlla(g > x.x + 0.03, dove + ': ' + x.o.testo + ' ' + x.x.toFixed(3) + ' contro ' + g.toFixed(3));
    } else {
      const x = eqApritore(apre, chiama, v.vantaggio.board);
      controlla(v.vantaggio.chi === 'apre' ? x > 0.55 : x < 0.45, dove + ': equity di chi apre ' + x.toFixed(3));
    }
  }
  if (v.nuts) {
    const { apre, chiama, piu } = v.nuts;
    const board = v.nuts.board || e.visuale.board;
    const { a, c } = rangeCoppia(apre, chiama);
    const qa = quotaForti(a, board), qc = quotaForti(c, board);
    const afferma = piu === chiama ? qc > qa : qa > qc;
    controlla(afferma === e.giusta, dove + ': mani forti ' + apre + ' ' + (100 * qa).toFixed(1) + '%, ' + chiama + ' ' + (100 * qc).toFixed(1) + '%');
  }
  if (v.cbetPiuSpesso) {
    const f = e.opzioni.map((o) => ({ o, x: cbetBTN(carteDaTesto(o.testo)).punta }));
    const g = f.find((x) => x.o.giusta).x;
    for (const x of f) if (!x.o.giusta) controlla(g > x.x + 0.1, dove + ': c-bet su ' + x.o.testo + ' ' + x.x.toFixed(2) + ' contro ' + g.toFixed(2));
  }
}
const nome2 = (c) => { // ['Ad','Kc'] -> 'AKo'
  const R = '23456789TJQKA';
  const [x, y] = R.indexOf(c[0][0]) >= R.indexOf(c[1][0]) ? c : [c[1], c[0]];
  if (x[0] === y[0]) return x[0] + y[0];
  return x[0] + y[0] + (x[1] === y[1] ? 's' : 'o');
};

function controllaPreflop(e, dove) {
  const { modo, mano, ...s } = e.spot;
  controlla(CHIAVI_VALIDE.has(chiaveBase(s)), dove + ': spot preflop inesistente ' + JSON.stringify(s));
  if (!CHIAVI_VALIDE.has(chiaveBase(s))) return;
  if (mano == null) {
    controlla(e.attesa == null, dove + ': attesa senza mano');
    return;
  }
  controlla(TUTTE_LE_MANI.includes(mano), dove + ': mano non valida ' + mano);
  const arrivo = rangeArrivo(s);
  if (arrivo) controlla(arrivo[mano] > 0, dove + ': ' + mano + ' non arriva a questo spot');
  const f = strategia(s).freq[mano];
  const best = migliore(f);
  controlla(['fold', 'call', 'raise'].includes(e.attesa), dove + ': attesa mancante');
  controlla(best === e.attesa, dove + ': il motore con ' + mano + ' preferisce ' + best + ' (' + JSON.stringify(f) + '), attesa ' + e.attesa);
  controlla(f[e.attesa] >= 0.75, dove + ': ' + mano + ' non è abbastanza netta: ' + JSON.stringify(f));
  controlla(valutaScelta(f, e.attesa).esito === 'perfetto', dove + ': valutaScelta non dà perfetto');
  // le altre azioni devono essere sbagliate (né perfette né corrette)
  for (const a of Object.keys(f)) if (a !== e.attesa) {
    const es = valutaScelta(f, a).esito;
    controlla(es !== 'perfetto' && es !== 'corretto', dove + ': anche ' + a + ' sarebbe ' + es);
  }
}

// --- unità e lezioni ---------------------------------------------------------------------------
controlla(Array.isArray(UNITA) && UNITA.length === 6, 'servono 6 unità');
const idLezioni = new Set();
const adesivi = new Set();
let nEsercizi = 0, nGenerati = 0, nDecisioni = 0;
const generatoriUsati = new Set();
UNITA.forEach((u, i) => {
  const dove = u.id || ('unità ' + i);
  controlla(u.id === 'u' + (i + 4) && u.numero === i + 4, dove + ': id o numero sbagliati');
  controlla(typeof u.titolo === 'string' && u.titolo && typeof u.descrizione === 'string' && u.descrizione, dove + ': titolo/descrizione');
  controlla(/^#[0-9a-f]{6}$/i.test(u.colore), dove + ': colore non valido');
  controlla(typeof u.icona === 'string' && u.icona, dove + ': icona mancante');
  controlla(PERSONAGGI.includes(u.personaggio), dove + ': personaggio sconosciuto');
  controlla(typeof u.adesivo === 'string' && /^adesivo-[a-z0-9-]+$/.test(u.adesivo) && !adesivi.has(u.adesivo), dove + ': adesivo non valido o doppio');
  adesivi.add(u.adesivo);
  controlla(Array.isArray(u.lezioni) && u.lezioni.length >= 4 && u.lezioni.length <= 6, dove + ': servono 4-6 lezioni');
  const tipi = u.lezioni.map((l) => l.tipo);
  controlla(tipi.includes('teoria') && tipi.includes('pratica') && tipi[tipi.length - 1] === 'sfida', dove + ': servono teoria, pratica e sfida finale');
  for (const l of u.lezioni) {
    const dl = l.id || '?';
    controlla(typeof l.id === 'string' && l.id.startsWith(u.id + '-l') && !idLezioni.has(l.id), dl + ': id lezione non valido o doppio');
    idLezioni.add(l.id);
    controlla(typeof l.titolo === 'string' && l.titolo, dl + ': titolo mancante');
    controlla(TIPI_LEZIONE.includes(l.tipo), dl + ': tipo lezione sconosciuto');
    controlla(Array.isArray(l.schede), dl + ': schede mancanti');
    if (l.tipo === 'teoria') controlla(l.schede.length >= 2 && l.schede.length <= 5, dl + ': la teoria vuole 2-5 schede');
    if (l.tipo === 'pratica') controlla(l.schede.length === 0, dl + ': la pratica non ha schede');
    l.schede.forEach((s, k) => {
      const ds = dl + ' scheda ' + (k + 1);
      controlla(PERSONAGGI.includes(s.personaggio), ds + ': personaggio sconosciuto ' + s.personaggio);
      controlla(ESPRESSIONI.includes(s.espressione), ds + ': espressione sconosciuta ' + s.espressione);
      controlla(typeof s.testo === 'string' && s.testo.length > 10 && s.testo.length <= 230, ds + ': testo vuoto o troppo lungo (' + (s.testo || '').length + ')');
      controllaVisuale(s.visuale, ds);
    });
    controlla(Array.isArray(l.esercizi) && l.esercizi.length >= 5 && l.esercizi.length <= 10, dl + ': servono 5-10 esercizi (' + l.esercizi.length + ')');
    // la pratica fa usare il concetto: niente lezioni fatte solo di generati
    controlla(l.esercizi.some((e) => e.tipo !== 'generato'), dl + ': solo esercizi generati');
    l.esercizi.forEach((e, k) => {
      controllaEsercizio(e, dl + ' es ' + (k + 1));
      nEsercizi++;
      if (e.tipo === 'generato') { nGenerati++; generatoriUsati.add(e.generatore); }
      if (e.tipo === 'decisione') nDecisioni++;
    });
  }
  controlla(Array.isArray(u.test) && u.test.length >= 3 && u.test.length <= 4, dove + ': il test vuole 3-4 domande');
  u.test.forEach((e, k) => {
    controlla(e.tipo !== 'generato', dove + ' test ' + (k + 1) + ': meglio domande fisse nel test iniziale');
    controllaEsercizio(e, dove + ' test ' + (k + 1));
  });
});

// --- fatti scritti nelle schede ------------------------------------------------------------------
controlla(vicino(apertura('UTG'), 17, 2) && vicino(apertura('HJ'), 21, 2) && vicino(apertura('CO'), 28, 2) && vicino(apertura('BTN'), 41, 2),
  'schede u5-l3: aperture ' + POSIZIONI.slice(0, 4).map((p) => p + ' ' + apertura(p).toFixed(1)).join(', '));
controlla(vicino(apertura('SB'), 40, 1.5), 'scheda u5-l4: SB ' + apertura('SB').toFixed(1));
// griglie delle schede: UTG tutto quello che apre sempre, poi quello che si aggiunge a ogni posto
{
  const f = (pos, m) => strategia({ tipo: 'rfi', hero: pos }).freq[m].raise;
  const ordine = ['UTG', 'HJ', 'CO', 'BTN'];
  const viste = new Set();
  for (const pos of ordine) {
    for (const m of APERTURE_SCHEDE[pos]) {
      controlla(!viste.has(m), 'griglia ' + pos + ': ' + m + ' doppia'); viste.add(m);
      controlla(f(pos, m) >= 0.5, 'griglia ' + pos + ': ' + m + ' si apre al ' + f(pos, m));
      if (pos !== 'UTG') controlla(f(ordine[ordine.indexOf(pos) - 1], m) < 0.5, 'griglia ' + pos + ': ' + m + ' si apriva già prima');
    }
    const mancano = TUTTE_LE_MANI.filter((m) => f(pos, m) >= 0.5 && !viste.has(m));
    controlla(!mancano.length, 'griglia ' + pos + ': mancano ' + mancano.join(' '));
  }
}
// esempi detti a voce nelle schede dell'unità 5
for (const [pos, si, no] of [
  ['UTG', 'A9o A5s 55', 'A5o Q9o JTo 98s 44'], ['HJ', '44 T9s QJo A7o', '98s'], ['CO', '98s KTo QTo A4o 33', 'J9o A3o'],
  ['BTN', 'K7o K6o 76s 87s A2o 22', 'Q7o J8o T8o 94s'], ['SB', 'K2s', '76s 87s'],
]) {
  const f = strategia({ tipo: 'rfi', hero: pos }).freq;
  for (const m of si.split(' ')) controlla(f[m].raise >= 0.98, 'schede u5: ' + pos + ' apre ' + m + ' (' + f[m].raise + ')');
  for (const m of no.split(' ')) controlla(f[m].raise <= 0.02, 'schede u5: ' + pos + ' butta ' + m + ' (' + f[m].raise + ')');
}
for (const [mie, contro, atteso] of [[['As', '9d'], 'AKo', 0.26], [['Js', 'Ts'], 'AKo', 0.41]]) {
  const x = equity(mie, { [contro]: 1 }, [], 30000, rngSeme(5));
  controlla(vicino(x, atteso, 0.02), 'scheda u4-l3: ' + mie.join('') + ' contro ' + contro + ' ' + x.toFixed(3));
}
// AA contro 1 e contro 4 mani a caso (scheda u4-l4)
for (const [n, atteso] of [[1, 0.85], [4, 0.56]]) {
  const r = rngSeme(11 + n); let punti = 0; const G = 30000;
  const mazzo = nuovoMazzo().filter((c) => c !== 'As' && c !== 'Ah');
  for (let g = 0; g < G; g++) {
    for (let i = 0; i < 5 + 2 * n; i++) { const j = i + Math.floor(r() * (mazzo.length - i)); [mazzo[i], mazzo[j]] = [mazzo[j], mazzo[i]]; }
    const b = mazzo.slice(0, 5), io = valuta(['As', 'Ah', ...b]);
    let pari = 1, perde = false;
    for (let k = 0; k < n; k++) { const v = valuta([mazzo[5 + 2 * k], mazzo[6 + 2 * k], ...b]); if (v > io) { perde = true; break; } if (v === io) pari++; }
    if (!perde) punti += 1 / pari;
  }
  controlla(vicino(punti / G, atteso, 0.012), 'scheda u4-l4: AA contro ' + n + ' ' + (punti / G).toFixed(3));
}
controlla(vicino(PROB['tris-al-flop'], 12, 0.5), 'scheda u4-l2: tris al flop ' + PROB['tris-al-flop'].toFixed(2));
controlla(vicino(PROB['colore-suited'], 6, 0.5), 'scheda u4-l2: colore suited ' + PROB['colore-suited'].toFixed(2));

// unità 6: esempi delle schede
controlla(contaOuts(['Ah', 'Kh'], ['Qh', '7h', '2c'], 'colore') === 9, 'scheda u6-l1: colore 9');
controlla(contaOuts(['8s', '7d'], ['6h', '5c', 'Kd'], 'scala') === 8, 'scheda u6-l1: bilaterale 8');
controlla(contaOuts(['9s', '8d'], ['6h', '5c', 'Kd'], 'scala') === 4, 'scheda u6-l1: gutshot 4');
controlla(contaOuts(['Ac', 'Kd'], ['9h', '6s', '3c'], 'coppia') === 6, 'scheda u6-l1: overcard 6');
controlla(contaOuts(['9h', '8h'], ['7h', '6h', '2c'], 'scala') === 15, 'scheda u6-l2: progetto doppio 15');
controlla(contaOuts(['9c', '8c'], ['Th', '7h', '2s', 'Kc'], 'scala') === 8 &&
  contaOuts(['9c', '8c'], ['Th', '7h', '2s', 'Kc'], 'scala', ['Ah', '3h']) === 6, 'scheda u6-l2: 8 outs, 6 puliti');
controlla(probEsatta(9, 1).toFixed(1) === '19.6' && Math.round(probEsatta(9, 2)) === 35, 'scheda u6-l3: 19,6% e 35%');
controlla(Math.round(probEsatta(15, 2)) === 54, 'scheda u6-l3: 15 outs 54%');
// unità 7
controlla(equitaNecessaria(15, 5) === 25, 'scheda u7-l1: 25%');
const frazioni = [[1 / 3, 20], [0.5, 25], [2 / 3, 29], [1, 33]];
for (const [b, atteso] of frazioni) controlla(Math.round(100 * b / (1 + 2 * b)) === atteso, 'scheda u7-l1: puntata ' + b.toFixed(2) + ' -> ' + atteso + '%');
controlla(vicino(100 * 0.25 / 1.5, 17, 0.5), 'scheda u7-l2: un quarto di piatto vuole il 17%');
controlla(contaOuts(['Kh', 'Jh'], ['9h', '4h', '2c', '6s'], 'colore') === 9, 'scheda u7-l2: colore 9');
controlla(implicite({ outs: 4, invisibili: 46, piatto: 20, call: 10 }) === 85, 'scheda u7-l3: 85bb');
// unità 8
controlla(vicino(equitaNecessaria(4, 1.5), 27, 0.5), 'scheda u8-l2: 27%');
controlla(quotaGiocata({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }) > 50, 'scheda u8-l2: il BB difende più di metà contro il BTN');
{ const q = quotaGiocata({ tipo: 'vsOpen', hero: 'BB', villain: 'UTG' }); controlla(q > 25 && q < 35, 'scheda u8-l2: poco più di un quarto contro UTG (' + q.toFixed(1) + ')'); }
for (const [spot, mano, az] of [
  [{ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'K2s', 'call'], [{ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'Q8o', 'call'],
  [{ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, '98o', 'call'], [{ tipo: 'vsOpen', hero: 'BB', villain: 'UTG' }, 'K9o', 'fold'],
  [{ tipo: 'vsOpen', hero: 'SB', villain: 'BTN' }, 'A5s', 'raise'], [{ tipo: 'vsOpen', hero: 'SB', villain: 'BTN' }, 'A5o', 'fold'],
  [{ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, '77', 'call'], [{ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, '76s', 'call'],
  [{ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, 'A8o', 'fold'],
]) controlla(migliore(strategia(spot).freq[mano]) === az, 'schede u8: ' + JSON.stringify(spot) + ' ' + mano + ' ' + az);
controlla(vicino(equitaNecessaria(13, 7.5), 37, 0.5), 'scheda u8-l3: 37%');
// unità 9: equity e mani forti
controlla(vicino(eqApritore('BTN', 'BB', ['Ks', '7d', '2c']), 0.59, 0.025), 'scheda u9-l2: K72 BTN ≈ 59% (' + eqApritore('BTN', 'BB', ['Ks', '7d', '2c']).toFixed(3) + ')');
{
  const x = eqApritore('BTN', 'BB', ['7h', '6h', '5c']);
  controlla(x > 0.47 && x < 0.55, 'scheda u9-l2: 765 quasi metà e metà (' + x.toFixed(3) + ')');
  const { a, c } = rangeCoppia('BTN', 'BB');
  controlla(quotaForti(c, ['7h', '6h', '5c']) > quotaForti(a, ['7h', '6h', '5c']), 'scheda u9-l2: su 765 il BB ha più mani fortissime');
}
for (const [b, t] of [[['Ks', '7d', '2c'], 'secco'], [['Jh', 'Th', '8c'], 'bagnato'], [['8s', '8d', '3c'], 'accoppiato'], [['Kh', '8h', '4h'], 'monotone']]) {
  controlla(texture(b)[t] === true, 'scheda u9-l1: ' + b.join('') + ' ' + t);
}
{
  const k72 = cbetBTN(['Ks', '7d', '2c']), b765 = cbetBTN(['7h', '6h', '5c']);
  controlla(k72.punta > 0.8 && k72.grandeSuPuntate < 0.1, 'scheda u9-l3: K72 punta quasi 9 su 10, quasi sempre piccolo (' + k72.punta.toFixed(2) + ', grandi ' + k72.grandeSuPuntate.toFixed(2) + ')');
  controlla(b765.punta < k72.punta - 0.15 && b765.grandeSuPuntate > k72.grandeSuPuntate + 0.2, 'scheda u9-l3: 765 punta meno e più grande (' + b765.punta.toFixed(2) + ', grandi ' + b765.grandeSuPuntate.toFixed(2) + ')');
}

// --- spot postflop: il filtro deve generare spot della strada giusta -----------------------------
for (const [k, dove] of postFiltri) {
  const filtro = JSON.parse(k);
  for (let s = 1; s <= 4; s++) {
    let spot = null;
    try { spot = generaSpotPostflop(rngSeme(100 + s), filtro); } catch (err) { /* sotto */ }
    controlla(spot && spot.strada === filtro.strada, dove + ': il filtro ' + k + ' non genera spot al ' + filtro.strada);
    if (spot && filtro.ruolo) controlla(spot.sit.ruolo === filtro.ruolo, dove + ': ruolo ' + spot.sit.ruolo + ' invece di ' + filtro.ruolo);
  }
}

console.log('Unità ' + UNITA.length + ', lezioni ' + idLezioni.size + ', esercizi ' + nEsercizi +
  ' (generati ' + nGenerati + ', decisioni ' + nDecisioni + ', di cui postflop ' + nDecisioniPost + ')');
console.log('Generatori: ' + [...generatoriUsati].sort().join(', '));
console.log('Adesivi: ' + [...adesivi].join(', '));
console.log((falliti ? 'FALLITI ' + falliti : 'Tutto ok') + ' (' + passati + ' controlli passati)');
if (falliti) process.exit(1);
