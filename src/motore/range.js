// Range preflop per NLHE cash 6-max, rake moderato, a 40, 60, 100 e 150bb.
//
// Da dove vengono: dal solver preflop di tools/preflop (CFR su tutto l'albero
// 6-max, valore al flop con un modello di realizzazione dell'equity: vedi
// tools/preflop/README.md). I risultati stanno in range-40.js, range-60.js,
// range-100.js e range-150.js (generati, non modificarli a mano). È un modello:
// le frequenze sono quelle di un equilibrio del NOSTRO albero semplificato, non
// di un solver commerciale con il postflop vero; vanno bene per allenare l'istinto.
// I range scritti a mano della prima versione stanno in range-manuali.js: si usano
// ancora per gli spot elencati in MANUALI_100 (dove il solver dava risultati poco
// credibili) e restano lì per confronto.
//
// Spot coperti (vedi spotValidi). Ogni spot ha un campo opzionale `stack`
// (40, 60, 100 o 150; default 100):
//   { tipo: 'rfi', hero }                       tutti foldano fino a te
//   { tipo: 'vsOpen', hero, villain }           villain apre; call o 3bet
//   { tipo: 'vs3bet', hero, villain }           hai aperto, villain fa 3bet
//   { tipo: 'vs4bet', hero, villain }           hai fatto 3bet, villain fa 4bet
//                                               (a 40bb la 4bet è all-in: solo call o fold)
//   { tipo: 'squeeze', hero, villain, caller }  villain apre, caller chiama;
//                                               call = overcall, raise = squeeze
//   { tipo: 'vsSqueeze', hero, villain, altro, ruolo: 'apritore'|'caller' }
//        eri nel piatto (avevi aperto o chiamato) e villain fa squeeze;
//        altro è l'altro giocatore; raise = 4bet
//
// Formato dei range: stringhe tipo '77+, A9s+, K9s-K6s, AJo+, A5s:0.5'.
// Le voci successive sovrascrivono le precedenti (utile per 'A2o-A9o, A5o:0.8').

import { TUTTE_LE_MANI, numeroCombo } from './carte.js';
import { STACK_DISPONIBILI, STACK_DEFAULT, TAGLIE_PER_STACK } from './taglie.js';
import { testiManuali } from './range-manuali.js';
import { SPOT as SPOT_40 } from './range-40.js';
import { SPOT as SPOT_60 } from './range-60.js';
import { SPOT as SPOT_100 } from './range-100.js';
import { SPOT as SPOT_150 } from './range-150.js';

export { STACK_DISPONIBILI, STACK_DEFAULT, TAGLIE_PER_STACK };

export const POSIZIONI = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];

// Taglie a 100bb (le altre profondità in taglie.js / taglie(stack)).
export const TAGLIE = TAGLIE_PER_STACK[100];

export function taglie(stack = STACK_DEFAULT) {
  const t = TAGLIE_PER_STACK[stack];
  if (!t) throw new Error('Stack non disponibile: ' + stack + ' (disponibili: ' + STACK_DISPONIBILI.join(', ') + ')');
  return t;
}

// Taglie dei piatti a tre giocatori (in bb, totali), a 100bb.
// Squeeze = taglia della 3bet dalla stessa posizione + circa un'apertura (2.5bb)
// per ogni giocatore che ha già chiamato (soldi in più nel piatto, e due range
// da far foldare):
//   - in posizione (CO, BTN): 3bet IP 7.5 + 2.5 = 10, arrotondato a 11 perché
//     dietro ci sono ancora i bui;
//   - dallo SB: 3bet OOP 10 + 2.5 = 12.5 -> 13 (fuori posizione contro tutti);
//   - dal BB: 10 + 2.5 = 12.5, un filo meno (12) perché chiude l'azione e non
//     deve scoraggiare nessuno dietro.
// 4bet contro uno squeeze = circa 2-2.5 volte lo squeeze: 25bb se chi fa 4bet
// sarà in posizione sullo squeezer (squeeze dai bui, 12-13bb), 27bb se sarà
// fuori posizione (squeeze da CO/BTN, 11bb). Alle altre profondità vedi taglie.js.
export const TAGLIE_SQUEEZE = {
  squeezeIP: TAGLIE.squeezeIP,
  squeezeSB: TAGLIE.squeezeSB,
  squeezeBB: TAGLIE.squeezeBB,
  quattroBetIP: TAGLIE.quattroBetVsSqueezeIP,
  quattroBetOOP: TAGLIE.quattroBetVsSqueezeOOP,
};

const DATI_SOLVER = { 40: SPOT_40, 60: SPOT_60, 100: SPOT_100, 150: SPOT_150 };

// Spot a 100bb per cui si tengono i range scritti a mano invece del solver
// (chiavi come chiaveBase: tipo|hero|villain[|caller][|altro|ruolo]).
export const MANUALI_100 = new Set([
  // il solver ha totali giusti (call 5.8%, 3bet 12.6%) ma un flat poco credibile:
  // 33 e 99 sì, 55-77 in 3bet, A9o/A8o in call e niente KQs/QJs/connettori
  'vsOpen|BTN|CO',
]);

// ---------------------------------------------------------------------------
// Parser

const R = '23456789TJQKA';

function rango(ch) {
  const i = R.indexOf(ch.toUpperCase());
  if (i < 0) throw new Error('Rango non valido: ' + ch);
  return i;
}

function nome(a, b, tipo) {
  // a > b (indici di rango)
  if (a === b) return R[a] + R[b];
  return R[a] + R[b] + tipo;
}

function leggiMano(t) {
  const m = /^([2-9TJQKA])([2-9TJQKA])([so]?)$/i.exec(t);
  if (!m) throw new Error('Mano non valida nel range: ' + t);
  let a = rango(m[1]), b = rango(m[2]);
  if (a < b) { const x = a; a = b; b = x; }
  const tipo = m[3].toLowerCase();
  if (a === b && tipo) throw new Error('Una coppia non può essere s/o: ' + t);
  return { a, b, tipo };
}

function espandi(tok) {
  const out = [];
  const piu = tok.endsWith('+');
  if (piu) tok = tok.slice(0, -1).trim();
  const parti = tok.split('-').map((x) => x.trim());
  if (parti.length > 2) throw new Error('Intervallo non valido: ' + tok);
  if (parti.length === 2) {
    if (piu) throw new Error('Non si possono mescolare + e -: ' + tok);
    const x = leggiMano(parti[0]), y = leggiMano(parti[1]);
    if ((x.a === x.b) !== (y.a === y.b)) throw new Error('Intervallo misto: ' + tok);
    if (x.a === x.b) {
      const lo = Math.min(x.a, y.a), hi = Math.max(x.a, y.a);
      for (let r = lo; r <= hi; r++) out.push(nome(r, r));
      return out;
    }
    if (x.a !== y.a || x.tipo !== y.tipo) throw new Error('Intervallo non valido: ' + tok);
    const tipi = x.tipo ? [x.tipo] : ['s', 'o'];
    const lo = Math.min(x.b, y.b), hi = Math.max(x.b, y.b);
    for (let k = lo; k <= hi; k++) for (const t of tipi) out.push(nome(x.a, k, t));
    return out;
  }
  const x = leggiMano(parti[0]);
  if (x.a === x.b) {
    if (piu) for (let r = x.a; r <= 12; r++) out.push(nome(r, r));
    else out.push(nome(x.a, x.a));
    return out;
  }
  const tipi = x.tipo ? [x.tipo] : ['s', 'o'];
  const fino = piu ? x.a - 1 : x.b;
  for (let k = x.b; k <= fino; k++) for (const t of tipi) out.push(nome(x.a, k, t));
  return out;
}

export function leggiRange(testo) {
  const out = {};
  if (!testo) return out;
  for (let tok of testo.split(',')) {
    tok = tok.trim();
    if (!tok) continue;
    let peso = 1;
    const k = tok.indexOf(':');
    if (k >= 0) {
      peso = Number(tok.slice(k + 1).trim());
      tok = tok.slice(0, k).trim();
      if (!(peso >= 0 && peso <= 1)) throw new Error('Peso non valido in: ' + tok);
    }
    for (const m of espandi(tok)) out[m] = peso;
  }
  for (const m in out) if (!(out[m] > 0)) delete out[m];
  return out;
}

// ---------------------------------------------------------------------------
// Posizioni e taglie

const ORDINE = { UTG: 0, HJ: 1, CO: 2, BTN: 3, SB: 4, BB: 5 };
// Ordine di parola postflop: lo SB parla per primo, il BTN per ultimo.
const ORDINE_POSTFLOP = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };

function inPosizione(a, b) {
  return ORDINE_POSTFLOP[a] > ORDINE_POSTFLOP[b];
}

export function stackDi(spot) {
  return spot && spot.stack != null ? spot.stack : STACK_DEFAULT;
}

function tagliaOpen(pos, T = TAGLIE) {
  return pos === 'SB' ? T.openSB : T.open;
}

// Taglia della 3bet di chi rilancia (treBettor) contro l'apritore.
function taglia3bet(treBettor, apritore, T = TAGLIE) {
  if (treBettor === 'BB' && apritore === 'SB') return T.treBetBBvsSB;
  if (treBettor === 'SB' || treBettor === 'BB') return T.treBetOOP;
  return inPosizione(treBettor, apritore) ? T.treBetIP : T.treBetOOP;
}

function taglia4bet(quattroBettor, altro, T = TAGLIE) {
  return Math.min(T.allIn, inPosizione(quattroBettor, altro) ? T.quattroBetIP : T.quattroBetOOP);
}

// Taglia dello squeeze di chi lo fa (vedi TAGLIE_SQUEEZE).
function tagliaSqueeze(squeezer, T = TAGLIE) {
  if (squeezer === 'SB') return T.squeezeSB;
  if (squeezer === 'BB') return T.squeezeBB;
  return T.squeezeIP;
}

function taglia4betVsSqueeze(hero, squeezer, T = TAGLIE) {
  return Math.min(T.allIn, inPosizione(hero, squeezer) ? T.quattroBetVsSqueezeIP : T.quattroBetVsSqueezeOOP);
}

// Taglia (in bb, totale) del rilancio che l'eroe può fare nello spot.
export function tagliaRilancio(spot) {
  const { tipo, hero, villain } = spot;
  const T = taglie(stackDi(spot));
  if (tipo === 'rfi') return tagliaOpen(hero, T);
  if (tipo === 'vsOpen') return taglia3bet(hero, villain, T);
  if (tipo === 'vs3bet') return taglia4bet(hero, villain, T);
  if (tipo === 'vs4bet') return T.allIn;
  if (tipo === 'squeeze') return tagliaSqueeze(hero, T);
  if (tipo === 'vsSqueeze') return taglia4betVsSqueeze(hero, villain, T);
  throw new Error('Spot non valido');
}

// Puntata (in bb, totale) che l'eroe sta affrontando (null per rfi).
// Per lo squeeze è l'apertura (quanto costa l'overcall), per vsSqueeze lo squeeze.
export function tagliaAvversario(spot) {
  const { tipo, hero, villain } = spot;
  const T = taglie(stackDi(spot));
  if (tipo === 'rfi') return null;
  if (tipo === 'vsOpen') return tagliaOpen(villain, T);
  if (tipo === 'vs3bet') return taglia3bet(villain, hero, T);
  if (tipo === 'vs4bet') return taglia4bet(villain, hero, T);
  if (tipo === 'squeeze') return tagliaOpen(villain, T);
  if (tipo === 'vsSqueeze') return tagliaSqueeze(villain, T);
  throw new Error('Spot non valido');
}

// L'eroe nello spot può rilanciare? No solo se l'avversario è già all-in
// (vs4bet a 40bb, dove la 4bet è all-in).
function puoRilanciare(spot) {
  if (spot.tipo === 'rfi') return true;
  const a = tagliaAvversario(spot);
  return !(a >= taglie(stackDi(spot)).allIn);
}

// ---------------------------------------------------------------------------
// Spot

// Gli spot di una profondità (default 100bb). A 100bb gli oggetti non hanno il
// campo stack (come prima); alle altre profondità sì.
export function spotValidi(stack = STACK_DEFAULT) {
  taglie(stack);
  const out = [];
  for (const hero of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) out.push({ tipo: 'rfi', hero });
  for (const villain of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) {
    for (const hero of POSIZIONI) {
      if (ORDINE[hero] > ORDINE[villain]) out.push({ tipo: 'vsOpen', hero, villain });
    }
  }
  for (const hero of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) {
    for (const villain of POSIZIONI) {
      if (ORDINE[villain] > ORDINE[hero]) out.push({ tipo: 'vs3bet', hero, villain });
    }
  }
  for (const villain of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) {
    for (const hero of POSIZIONI) {
      if (ORDINE[hero] > ORDINE[villain]) out.push({ tipo: 'vs4bet', hero, villain });
    }
  }
  const terne = terneSqueeze();
  for (const [apritore, caller, squeezer] of terne) {
    out.push({ tipo: 'squeeze', hero: squeezer, villain: apritore, caller });
  }
  for (const [apritore, caller, squeezer] of terne) {
    out.push({ tipo: 'vsSqueeze', hero: apritore, villain: squeezer, altro: caller, ruolo: 'apritore' });
    out.push({ tipo: 'vsSqueeze', hero: caller, villain: squeezer, altro: apritore, ruolo: 'caller' });
  }
  if (stack !== STACK_DEFAULT) for (const s of out) s.stack = stack;
  return out;
}

// Chi può chiamare un'apertura lasciando qualcuno dietro: HJ, CO, BTN e lo SB
// (che chiama ogni tanto: allora può fare squeeze solo il BB). Il BB chiuderebbe
// l'azione.
const CALLER_POSSIBILI = ['HJ', 'CO', 'BTN', 'SB'];

function squeezeValido(apritore, caller, squeezer) {
  return apritore in ORDINE && caller in ORDINE && squeezer in ORDINE &&
    CALLER_POSSIBILI.includes(caller) &&
    ORDINE[apritore] < ORDINE[caller] && ORDINE[caller] < ORDINE[squeezer];
}

// Tutte le terne [apritore, caller, squeezer] sensate, in ordine preflop.
function terneSqueeze() {
  const out = [];
  for (const a of POSIZIONI) for (const c of POSIZIONI) for (const s of POSIZIONI) {
    if (squeezeValido(a, c, s)) out.push([a, c, s]);
  }
  return out;
}

// Ruolo dell'eroe in vsSqueeze: dato esplicitamente o ricavato dall'ordine.
function ruoloVsSqueeze(spot) {
  return spot.ruolo || (ORDINE[spot.hero] < ORDINE[spot.altro] ? 'apritore' : 'caller');
}

function controllaSpot(spot) {
  if (!spot || !spot.tipo) throw new Error('Spot mancante');
  const { tipo, hero, villain } = spot;
  taglie(stackDi(spot));
  if (!(hero in ORDINE)) throw new Error('Posizione eroe non valida: ' + hero);
  if (tipo === 'rfi') {
    if (hero === 'BB') throw new Error('Il BB non può aprire');
    return;
  }
  if (!(villain in ORDINE)) throw new Error('Posizione avversario non valida: ' + villain);
  if (tipo === 'squeeze') {
    if (!squeezeValido(villain, spot.caller, hero)) {
      throw new Error('Spot squeeze impossibile: apre ' + villain + ', chiama ' + spot.caller + ', tocca a ' + hero);
    }
    return;
  }
  if (tipo === 'vsSqueeze') {
    const { altro } = spot;
    const ruolo = ruoloVsSqueeze(spot);
    const ok = ruolo === 'apritore' ? squeezeValido(hero, altro, villain)
      : ruolo === 'caller' ? squeezeValido(altro, hero, villain) : false;
    if (!ok) {
      throw new Error('Spot vsSqueeze impossibile: ' + hero + ' (' + ruolo + ') contro lo squeeze di ' +
        villain + ', altro giocatore ' + altro);
    }
    return;
  }
  if (tipo === 'vsOpen' || tipo === 'vs4bet') {
    if (!(ORDINE[hero] > ORDINE[villain]) || villain === 'BB') {
      throw new Error('Spot ' + tipo + ' impossibile: ' + hero + ' contro ' + villain);
    }
  } else if (tipo === 'vs3bet') {
    if (!(ORDINE[villain] > ORDINE[hero]) || hero === 'BB') {
      throw new Error('Spot vs3bet impossibile: ' + hero + ' contro ' + villain);
    }
  } else {
    throw new Error('Tipo di spot sconosciuto: ' + tipo);
  }
}

// Chiave dello spot senza lo stack (è anche la chiave dei file range-S.js).
export function chiaveBase(spot) {
  let k = spot.tipo + '|' + spot.hero + '|' + (spot.villain || '');
  if (spot.tipo === 'squeeze') k += '|' + spot.caller;
  if (spot.tipo === 'vsSqueeze') k += '|' + spot.altro + '|' + ruoloVsSqueeze(spot);
  return k;
}

function chiave(spot) {
  const s = stackDi(spot);
  return (s === STACK_DEFAULT ? '' : s + '@') + chiaveBase(spot);
}

const CACHE_TESTI = new Map();
function leggiCache(testo) {
  let v = CACHE_TESTI.get(testo);
  if (!v) { v = leggiRange(testo); CACHE_TESTI.set(testo, v); }
  return v;
}

// Da dove vengono i dati dello spot: 'solver' o 'manuale'.
export function fonte(spot) {
  controllaSpot(spot);
  const S = stackDi(spot), k = chiaveBase(spot);
  if (S === 100 && MANUALI_100.has(k)) return 'manuale';
  if (DATI_SOLVER[S] && DATI_SOLVER[S][k]) return 'solver';
  if (S === 100 && testiManuali({ ...spot, ruolo: spot.tipo === 'vsSqueeze' ? ruoloVsSqueeze(spot) : spot.ruolo })) return 'manuale';
  return null;
}

// I range "grezzi" (rilancio e call) dello spot, così come scritti nei dati.
export function datiGrezzi(spot) {
  const f = fonte(spot);
  let dati = null;
  if (f === 'solver') dati = DATI_SOLVER[stackDi(spot)][chiaveBase(spot)];
  else if (f === 'manuale') dati = testiManuali({ ...spot, ruolo: spot.tipo === 'vsSqueeze' ? ruoloVsSqueeze(spot) : spot.ruolo });
  if (!dati) throw new Error('Dati mancanti per lo spot ' + JSON.stringify(spot));
  return { raise: leggiCache(dati.raise || ''), call: leggiCache(dati.call || '') };
}

// Il range con cui l'eroe arriva allo spot (le mani con cui ha aperto, chiamato
// o fatto 3bet prima), oppure null se è la sua prima decisione della mano.
// Utile per pescare solo mani coerenti con la storia dello spot.
export function rangeArrivo(spot) {
  controllaSpot(spot);
  const { tipo, hero, villain } = spot;
  const st = spot.stack != null ? { stack: spot.stack } : {};
  if (tipo === 'vs3bet') return rangeDopo({ tipo: 'rfi', hero, ...st }, 'raise');
  if (tipo === 'vs4bet') return rangeDopo({ tipo: 'vsOpen', hero, villain, ...st }, 'raise');
  if (tipo === 'vsSqueeze') {
    if (ruoloVsSqueeze(spot) === 'apritore') return rangeDopo({ tipo: 'rfi', hero, ...st }, 'raise');
    return rangeDopo({ tipo: 'vsOpen', hero, villain: spot.altro, ...st }, 'call');
  }
  return null;
}

const CACHE_STRATEGIE = new Map();

export function strategia(spot) {
  const k = chiave(spot);
  const salvata = CACHE_STRATEGIE.get(k);
  if (salvata) return salvata;
  const { raise, call } = datiGrezzi(spot);
  const rilancio = puoRilanciare(spot);
  const azioni = spot.tipo === 'rfi' ? ['fold', 'raise'] : rilancio ? ['fold', 'call', 'raise'] : ['fold', 'call'];
  // dopo un proprio rilancio (vs3bet, vs4bet, apritore contro lo squeeze) le mani che
  // non arrivano allo spot foldano: serve quando lo spot di partenza è scritto a mano.
  // Il caller contro lo squeeze tiene invece la strategia "controfattuale" del solver
  // per le mani che non avrebbe chiamato (AA e KK restano sempre giocate).
  const arrivo = spot.tipo === 'vs3bet' || spot.tipo === 'vs4bet' ||
    (spot.tipo === 'vsSqueeze' && ruoloVsSqueeze(spot) === 'apritore') ? rangeArrivo(spot) : null;
  const freq = {};
  for (const m of TUTTE_LE_MANI) {
    let r = rilancio ? raise[m] || 0 : 0;
    let c = spot.tipo === 'rfi' ? 0 : (call[m] || 0);
    if (arrivo && !(arrivo[m] > 0)) r = c = 0;
    const s = r + c;
    if (s > 1) { r /= s; c /= s; } // non dovrebbe succedere: i test lo controllano
    const f = Math.max(0, 1 - r - c);
    freq[m] = { fold: arrotonda(f), call: arrotonda(c), raise: arrotonda(r) };
  }
  const ris = { azioni, freq };
  CACHE_STRATEGIE.set(k, ris);
  return ris;
}

function arrotonda(x) {
  return Math.round(x * 1e6) / 1e6;
}

export function rangeDopo(spot, azione) {
  const { freq } = strategia(spot);
  const out = {};
  for (const m in freq) {
    const p = freq[m][azione] || 0;
    if (p > 0) out[m] = p;
  }
  return out;
}

export function percentuale(rangeOggetto) {
  let combo = 0;
  for (const m in rangeOggetto) combo += (rangeOggetto[m] || 0) * numeroCombo(m);
  return (combo / 1326) * 100;
}

// ---------------------------------------------------------------------------
// Testi

const DOVE = { UTG: 'in UTG', HJ: 'in HJ', CO: 'al CO', BTN: 'al BTN', SB: 'in SB', BB: 'in BB' };
const CHI = { UTG: 'UTG', HJ: "l'HJ", CO: 'il CO', BTN: 'il BTN', SB: 'lo SB', BB: 'il BB' };

function bb(x) {
  return String(x) + 'bb';
}

export function descriviSpot(spot) {
  controllaSpot(spot);
  const S = stackDi(spot);
  const testo = descrizione(spot, taglie(S));
  return S === STACK_DEFAULT ? testo : testo + ' (stack ' + S + 'bb)';
}

function descrizione(spot, T) {
  const { tipo, hero, villain } = spot;
  const rilancio = (x) => (x >= T.allIn ? 'va all-in (' + bb(x) + ')' : null);
  if (tipo === 'rfi') return 'Sei ' + DOVE[hero] + ', tutti foldano fino a te';
  if (tipo === 'vsOpen') {
    return 'Sei ' + DOVE[hero] + ', ' + CHI[villain] + ' apre a ' + bb(tagliaOpen(villain, T));
  }
  if (tipo === 'vs3bet') {
    return 'Sei ' + DOVE[hero] + ': hai aperto a ' + bb(tagliaOpen(hero, T)) + ' e ' +
      CHI[villain] + ' fa 3bet a ' + bb(taglia3bet(villain, hero, T));
  }
  if (tipo === 'squeeze') {
    return 'Sei ' + DOVE[hero] + ': ' + CHI[villain] + ' apre a ' + bb(tagliaOpen(villain, T)) + ', ' +
      CHI[spot.caller] + ' chiama, tocca a te';
  }
  if (tipo === 'vsSqueeze') {
    const { altro } = spot;
    const sq = bb(tagliaSqueeze(villain, T));
    if (ruoloVsSqueeze(spot) === 'apritore') {
      return 'Sei ' + DOVE[hero] + ': hai aperto a ' + bb(tagliaOpen(hero, T)) + ', ' + CHI[altro] +
        ' ha chiamato e ' + CHI[villain] + ' fa squeeze a ' + sq + ' (' + CHI[altro] + ' parla dopo di te)';
    }
    return 'Sei ' + DOVE[hero] + ': ' + CHI[altro] + ' ha aperto a ' + bb(tagliaOpen(altro, T)) +
      ', tu hai chiamato, ' + CHI[villain] + ' fa squeeze a ' + sq + ' e ' + CHI[altro] + ' folda';
  }
  const q = taglia4bet(villain, hero, T);
  return 'Sei ' + DOVE[hero] + ': ' + CHI[villain] + ' ha aperto a ' + bb(tagliaOpen(villain, T)) +
    ', tu hai fatto 3bet a ' + bb(taglia3bet(hero, villain, T)) + ' e ' + CHI[villain] +
    ' ' + (rilancio(q) || 'fa 4bet a ' + bb(q));
}

export function nomeAzione(spot, azione) {
  controllaSpot(spot);
  if (azione === 'fold') return 'Fold';
  if (azione === 'call') {
    if (spot.tipo === 'squeeze') return 'Overcall ' + bb(tagliaAvversario(spot));
    return 'Call';
  }
  if (azione !== 'raise') throw new Error('Azione sconosciuta: ' + azione);
  const t = tagliaRilancio(spot);
  if (spot.tipo === 'vs4bet') return 'All-in';
  if (t >= taglie(stackDi(spot)).allIn) return 'All-in ' + bb(t);
  switch (spot.tipo) {
    case 'rfi': return 'Rilancia ' + bb(t);
    case 'vsOpen': return '3bet ' + bb(t);
    case 'vs3bet': return '4bet ' + bb(t);
    case 'squeeze': return 'Squeeze ' + bb(t);
    case 'vsSqueeze': return '4bet ' + bb(t);
    default: return 'All-in';
  }
}
