// Test dei contenuti avanzati del Percorso (unità 10-15): node test/percorso-avanzato.test.mjs
//
// Controlla: formato (campi, id unici, numero di lezioni/schede/esercizi), carte valide e senza
// doppioni, una sola opzione giusta, conti ricalcolati (fold equity, MDF, SPR, EV, combo...),
// spot `decisione` che esistono davvero (spotValidi con lo stack; generaSpotPostflop col filtro;
// i piatti a tre con generaSpotMultiway, poi prepara + correggi su più semi)
// e le frasi sui range preflop a 40bb che i testi danno per vere.
import { UNITA } from '../src/percorso/contenuti/avanzato.js';
import { spotValidi, strategia, rangeDopo, percentuale, POSIZIONI } from '../src/motore/range.js';
import { TUTTE_LE_MANI, nomeMano, nuovoMazzo } from '../src/motore/carte.js';
import { generaSpotPostflop, generaSpotMultiway } from '../src/postflop/spot.js';
import { prepara } from '../src/percorso/generatori.js';
import { correggi } from '../src/percorso/motore.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

function rngSeme(seme) {
  let a = seme >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PERSONAGGI = ['regina', 'asso', 'jack', 're', 'fiche'];
const ESPRESSIONI = ['normale', 'felice', 'pensa', 'sorpresa', 'triste', 'festa'];
const TIPI_LEZIONE = ['teoria', 'pratica', 'ripasso', 'sfida'];
const TIPI_ESERCIZIO = ['scelta', 'vero-falso', 'vincitore', 'combinazione', 'ordina', 'numero', 'decisione', 'generato'];
const UNITA_NUMERO = ['%', 'bb', 'outs', 'combo', ''];
const GENERATORI_ATTESI = ['vincitore-casuale', 'combinazione-casuale', 'kicker', 'outs', 'regola-2-4', 'pot-odds',
  'equity-necessaria', 'preflop-apertura', 'preflop-difesa-bb', 'preflop-3bet', 'texture-flop', 'cbet',
  'fold-equity', 'mdf', 'spr', 'multiway'];
const MAZZO = new Set(nuovoMazzo());
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEME = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' };

// Il generatori.js del motore, se c'è già: i nomi usati devono esistere.
let GENERATORI = null;
try { ({ GENERATORI } = await import('../src/percorso/generatori.js')); } catch (e) { GENERATORI = null; }

// ------------------------------------------------------------------------------------------------
sezione('Unità e lezioni');
verifica(Array.isArray(UNITA) && UNITA.length === 6, 'UNITA ha 6 unità');
const idUnita = new Set(), idLezioni = new Set(), adesivi = new Set();
const eserciziTutti = []; // [{ es, dove }]
UNITA.forEach((u, i) => {
  const dove = u.id;
  verifica(u.id === 'u' + (10 + i) && u.numero === 10 + i, dove + ': id e numero in ordine');
  verifica(!idUnita.has(u.id), dove + ': id unico'); idUnita.add(u.id);
  for (const k of ['titolo', 'descrizione', 'icona']) verifica(typeof u[k] === 'string' && u[k].length > 0, dove + ': campo ' + k);
  verifica(/^#[0-9a-f]{6}$/i.test(u.colore), dove + ': colore esadecimale');
  verifica(PERSONAGGI.includes(u.personaggio), dove + ': personaggio valido');
  verifica(typeof u.adesivo === 'string' && KEBAB.test(u.adesivo) && !adesivi.has(u.adesivo), dove + ': adesivo con id unico');
  adesivi.add(u.adesivo);
  verifica(Array.isArray(u.lezioni) && u.lezioni.length >= 4 && u.lezioni.length <= 6, dove + ': 4-6 lezioni');
  verifica(Array.isArray(u.test) && u.test.length >= 3 && u.test.length <= 4, dove + ': 3-4 domande di test');
  verifica(u.lezioni[u.lezioni.length - 1].tipo === 'sfida', dove + ': l\'ultima lezione è la sfida');
  verifica(u.lezioni[0].tipo === 'teoria', dove + ': si comincia con la teoria');
  u.lezioni.forEach((l, j) => {
    const dl = l.id;
    verifica(l.id === u.id + '-l' + (j + 1), dl + ': id in ordine (' + u.id + '-l' + (j + 1) + ')');
    verifica(!idLezioni.has(l.id), dl + ': id unico'); idLezioni.add(l.id);
    verifica(typeof l.titolo === 'string' && l.titolo.length > 0, dl + ': titolo');
    verifica(TIPI_LEZIONE.includes(l.tipo), dl + ': tipo valido');
    verifica(Array.isArray(l.schede), dl + ': schede è un array');
    if (l.tipo === 'teoria') verifica(l.schede.length >= 2 && l.schede.length <= 5, dl + ': teoria con 2-5 schede');
    else verifica(l.schede.length === 0, dl + ': ' + l.tipo + ' senza schede');
    verifica(Array.isArray(l.esercizi) && l.esercizi.length >= 5 && l.esercizi.length <= 10, dl + ': 5-10 esercizi');
    if (l.premio !== undefined) verifica(KEBAB.test(l.premio), dl + ': premio con id valido');
    l.schede.forEach((s, k) => {
      const ds = dl + ' scheda ' + (k + 1);
      verifica(PERSONAGGI.includes(s.personaggio), ds + ': personaggio');
      verifica(ESPRESSIONI.includes(s.espressione), ds + ': espressione');
      verifica(typeof s.testo === 'string' && s.testo.length > 10 && s.testo.length < 260, ds + ': testo breve');
      if (s.visuale) controllaVisuale(s.visuale, ds);
    });
    l.esercizi.forEach((es, k) => eserciziTutti.push({ es, dove: dl + ' es ' + (k + 1) }));
  });
  u.test.forEach((es, k) => {
    eserciziTutti.push({ es, dove: dove + ' test ' + (k + 1) });
    verifica(es.tipo !== 'generato' && es.tipo !== 'decisione', dove + ' test ' + (k + 1) + ': domanda fissa (risposta certa)');
  });
});

// ------------------------------------------------------------------------------------------------
function controllaVisuale(v, dove) {
  const carte = [];
  if (v.carte !== undefined) { verifica(Array.isArray(v.carte) && v.carte.length === 2, dove + ': 2 carte dell\'eroe'); carte.push(...(v.carte || [])); }
  if (v.board !== undefined) { verifica(Array.isArray(v.board) && v.board.length >= 3 && v.board.length <= 5, dove + ': board di 3-5 carte'); carte.push(...(v.board || [])); }
  if (v.mani !== undefined) for (const m of v.mani) { verifica(typeof m.nome === 'string' && m.carte.length === 2, dove + ': mano con nome e 2 carte'); carte.push(...m.carte); }
  for (const c of carte) verifica(MAZZO.has(c), dove + ': carta valida ' + c);
  verifica(new Set(carte).size === carte.length, dove + ': carte senza doppioni (' + carte.join(' ') + ')');
  if (v.griglia) for (const m of v.griglia.evidenzia || []) verifica(TUTTE_LE_MANI.includes(m), dove + ': mano della griglia ' + m);
  if (v.numeri) for (const x of v.numeri) verifica(typeof x.etichetta === 'string' && typeof x.valore === 'string', dove + ': numero con etichetta e valore');
  if (v.tavolo) {
    verifica(POSIZIONI.includes(v.tavolo.heroPos), dove + ': posizione dell\'eroe');
    verifica(Number.isFinite(v.tavolo.pot) && v.tavolo.pot > 0, dove + ': piatto del tavolo');
    for (const p of v.tavolo.posti || []) verifica(POSIZIONI.includes(p.pos) && ['hero', 'attivo', 'fold'].includes(p.stato), dove + ': posto ' + p.pos);
    verifica((v.tavolo.posti || []).filter((p) => p.stato === 'hero').map((p) => p.pos).join() === v.tavolo.heroPos, dove + ': un solo posto hero, quello giusto');
  }
}

// ------------------------------------------------------------------------------------------------
// Conti
function valoreCalcolo(c) {
  const p = (x) => x / 100;
  switch (c.formula) {
    case 'fe': return 100 * c.rischio / (c.rischio + c.piatto);
    case 'mdf': return 100 * c.piatto / (c.piatto + c.puntata);
    case 'pot-odds':
    case 'bluff-quota': return 100 * c.puntata / (c.piatto + 2 * c.puntata);
    case 'spr': return c.stack / c.piatto;
    case 'ev-bluff': return p(c.fold) * c.piatto - (1 - p(c.fold)) * c.puntata;
    case 'ev-semibluff': return p(c.fold) * c.piatto + (1 - p(c.fold)) * (p(c.equity) * (c.piatto + 2 * c.puntata) - c.puntata);
    case 'ev-call': return p(c.bluff) * (c.piatto + c.puntata) - (1 - p(c.bluff)) * c.puntata;
    case 'fold-tutti': return 100 * c.fold.reduce((a, f) => a * p(f), 1);
    case 'fold-ciascuno': return 100 * Math.pow(c.rischio / (c.rischio + c.piatto), 1 / c.giocatori);
    case 'chiamata': return 100 * c.chiamata / (c.piatto + c.chiamata);
    case 'differenza': return c.migliore - c.scelta;
    case 'combo': return contaCombo(c.mano, c.morte || []);
    default: return NaN;
  }
}

// combinazioni di una mano ('AA', 'AK', 'AKs', 'AKo') senza le carte morte
function contaCombo(mano, morte) {
  const r1 = mano[0], r2 = mano[1], tipo = mano[2] || '';
  const semi = 'shdc';
  const viste = new Set();
  for (const a of semi) for (const b of semi) {
    const c1 = r1 + a, c2 = r2 + b;
    if (c1 === c2 || morte.includes(c1) || morte.includes(c2)) continue;
    if (tipo === 's' && a !== b) continue;
    if (tipo === 'o' && a === b) continue;
    viste.add([c1, c2].sort().join(''));
  }
  return viste.size;
}

// la pseudo-sicurezza del test di combo: AA = 6, AK = 16, AKs = 4
verifica(contaCombo('AA', []) === 6 && contaCombo('AK', []) === 16 && contaCombo('AKs', []) === 4 && contaCombo('AKo', []) === 12, 'contaCombo di base');

// ------------------------------------------------------------------------------------------------
sezione('Esercizi');
const spotPostflop = new Map();   // filtro JSON -> dove
const spotPreflop = [];
const spotMultiway = [];          // { es, filtro, puntata, dove }
const generatoriUsati = new Map();
const conteggio = {};
let numeriVerificati = 0, scelteVerificate = 0;

for (const { es, dove } of eserciziTutti) {
  conteggio[es.tipo] = (conteggio[es.tipo] || 0) + 1;
  verifica(TIPI_ESERCIZIO.includes(es.tipo), dove + ': tipo valido (' + es.tipo + ')');
  verifica(typeof es.concetto === 'string' && KEBAB.test(es.concetto), dove + ': concetto');
  if (es.tipo !== 'generato') verifica(typeof es.spiegazione === 'string' && es.spiegazione.length > 10, dove + ': spiegazione');
  if (es.visuale) controllaVisuale(es.visuale, dove);

  if (es.tipo === 'scelta') {
    verifica(typeof es.domanda === 'string' && es.domanda.length > 5, dove + ': domanda');
    verifica(Array.isArray(es.opzioni) && es.opzioni.length >= 2 && es.opzioni.length <= 5, dove + ': 2-5 opzioni');
    verifica(es.opzioni.filter((o) => o.giusta === true).length === 1, dove + ': una sola opzione giusta');
    verifica(es.opzioni.every((o) => typeof o.giusta === 'boolean' && typeof o.testo === 'string' && o.testo.length > 0), dove + ': opzioni ben fatte');
    verifica(new Set(es.opzioni.map((o) => o.testo)).size === es.opzioni.length, dove + ': opzioni diverse');
  }
  if (es.tipo === 'vero-falso') {
    verifica(typeof es.affermazione === 'string' && es.affermazione.length > 5, dove + ': affermazione');
    verifica(typeof es.giusta === 'boolean', dove + ': giusta booleano');
  }
  if (es.tipo === 'numero') {
    verifica(typeof es.domanda === 'string', dove + ': domanda');
    verifica(Number.isFinite(es.risposta), dove + ': risposta numerica');
    verifica(Number.isFinite(es.tolleranza) && es.tolleranza >= 0, dove + ': tolleranza');
    verifica(UNITA_NUMERO.includes(es.unita), dove + ': unità (' + es.unita + ')');
    verifica(!!es.calcolo, dove + ': ogni numero ha il suo calcolo da verificare');
    if (es.unita === '%') verifica(es.tolleranza <= 3, dove + ': tolleranza stretta sulle percentuali');
  }
  if (es.calcolo) {
    const c = es.calcolo;
    const v = valoreCalcolo(c);
    verifica(Number.isFinite(v), dove + ': formula conosciuta (' + c.formula + ')');
    if (es.tipo === 'numero') {
      const arrot = Number.isInteger(es.risposta) ? 0.5 : 0.05;
      verifica(Math.abs(es.risposta - v) <= arrot + 1e-9, dove + ': risposta ' + es.risposta + ' = conto ' + v.toFixed(3));
      verifica(Math.abs(es.risposta - v) <= es.tolleranza + 1e-9 || es.tolleranza === 0 && es.risposta === v, dove + ': il conto esatto sta nella tolleranza');
      if (c.formula === 'spr') verifica(es.unita === '', dove + ': lo SPR non ha unità');
      numeriVerificati++;
    }
    if (c.valore !== undefined) verifica(Math.abs(c.valore - v) < 0.06, dove + ': valore atteso ' + c.valore + ' = ' + v.toFixed(3));
    if (c.conviene !== undefined) {
      verifica(es.tipo === 'scelta', dove + ': conviene solo nelle scelte');
      let conviene;
      if (c.formula === 'fe') conviene = c.fold > v;
      else if (c.formula === 'ev-call' || c.formula === 'ev-bluff') conviene = v > 0;
      else if (c.formula === 'fold-tutti') conviene = v > valoreCalcolo({ formula: 'fe', rischio: c.rischio, piatto: c.piatto });
      verifica(conviene === c.conviene, dove + ': conviene = ' + conviene);
      const giusta = (es.opzioni || []).find((o) => o.giusta);
      verifica(giusta && giusta.testo.startsWith(c.conviene ? 'Sì' : 'No'), dove + ': l\'opzione giusta dice ' + (c.conviene ? 'Sì' : 'No'));
      scelteVerificate++;
    }
    // gli ingredienti del conto si leggono nell'esercizio (domanda, visuale, spiegazione)
    const testo = [es.domanda, es.affermazione, es.spiegazione, JSON.stringify(es.visuale || {}), ...(es.opzioni || []).map((o) => o.testo)].join(' ');
    for (const k of ['piatto', 'puntata', 'rischio', 'stack', 'chiamata']) {
      if (c[k] === undefined || c.conviene !== undefined) continue;
      verifica(testo.includes(String(c[k])), dove + ': il ' + k + ' ' + c[k] + ' compare nel testo');
    }
  }
  if (es.tipo === 'decisione') {
    const s = es.spot;
    verifica(s && ['preflop', 'postflop', 'multiway'].includes(s.modo), dove + ': modo dello spot');
    if (s.modo === 'preflop') spotPreflop.push({ s, dove });
    else if (s.modo === 'multiway') {
      const f = s.filtro || {};
      verifica(Object.keys(f).every((k) => ['strada', 'ruolo', 'stack', 'heroPos', 'tipoPiatto'].includes(k)), dove + ': filtro multiway con chiavi note');
      verifica(s.puntata === undefined || typeof s.puntata === 'boolean', dove + ': puntata booleana');
      spotMultiway.push({ es, filtro: f, puntata: s.puntata, dove });
    } else {
      const f = s.filtro || {};
      verifica(Object.keys(f).every((k) => ['strada', 'ruolo', 'stack', 'rilancio', 'inPosizione', 'tipoPiatto'].includes(k)), dove + ': filtro con le chiavi del contratto');
      const k = JSON.stringify(f);
      if (!spotPostflop.has(k)) spotPostflop.set(k, dove);
    }
  }
  if (es.tipo === 'generato') {
    verifica(GENERATORI_ATTESI.includes(es.generatore), dove + ': generatore previsto dal contratto (' + es.generatore + ')');
    if (GENERATORI) verifica(typeof GENERATORI[es.generatore] === 'function', dove + ': generatore presente nel motore (' + es.generatore + ')');
    generatoriUsati.set(es.generatore, (generatoriUsati.get(es.generatore) || 0) + 1);
    if (es.generatore === 'multiway') {
      const p = es.parametri || {};
      const filtro = { ...(p.filtro || {}) };
      for (const k of ['strada', 'ruolo', 'stack', 'heroPos', 'tipoPiatto']) if (p[k] !== undefined) filtro[k] = p[k];
      spotMultiway.push({ es, filtro, puntata: p.puntata, dove });
    }
  }
  // le carte nominate col simbolo nella domanda devono essere quelle disegnate nella visuale
  const testoCarte = [es.domanda, es.affermazione].filter(Boolean).join(' ');
  const nominate = [...testoCarte.matchAll(/([AKQJT2-9])([♠♥♦♣])/g)].map((m) => m[1] + SEME[m[2]]);
  if (nominate.length && es.visuale && (es.visuale.carte || es.visuale.board)) {
    const visibili = new Set([...(es.visuale.carte || []), ...(es.visuale.board || [])]);
    for (const c of nominate) verifica(visibili.has(c), dove + ': la carta ' + c + ' della domanda è nella visuale');
  }
}
console.log('  esercizi:', eserciziTutti.length, JSON.stringify(conteggio));
console.log('  conti verificati:', numeriVerificati, 'numeri,', scelteVerificate, 'scelte "conviene?"');
console.log('  generatori:', JSON.stringify(Object.fromEntries(generatoriUsati)));
verifica(numeriVerificati >= 40, 'almeno 40 esercizi numerici verificati');

// ------------------------------------------------------------------------------------------------
// Le opzioni delle scelte con carte nominate (es. "Q♠J♠") non devono usare carte del board.
sezione('Carte nelle opzioni');
for (const { es, dove } of eserciziTutti) {
  if (es.tipo !== 'scelta' || !es.visuale || !es.visuale.board) continue;
  const occupate = new Set([...(es.visuale.board || []), ...(es.visuale.carte || [])]);
  for (const o of es.opzioni) {
    const carte = [...o.testo.matchAll(/^([AKQJT2-9])([♠♥♦♣])([AKQJT2-9])([♠♥♦♣])/g)]
      .flatMap((m) => [m[1] + { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[m[2]], m[3] + { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[m[4]]]);
    for (const c of carte) verifica(!occupate.has(c), dove + ': l\'opzione "' + o.testo + '" usa ' + c + ', che è già sul tavolo');
    if (carte.length === 2) verifica(carte[0] !== carte[1], dove + ': opzione con due carte diverse');
  }
}

// ------------------------------------------------------------------------------------------------
sezione('Spot preflop');
const chiave = (s) => [s.tipo, s.hero, s.villain || '', s.caller || '', s.altro || ''].join('|');
const ATTESI = {
  // [tipo, hero, villain, mano, stack] -> azione migliore (quella che i testi raccontano)
  'vs4bet|BTN|CO|KJs|40': 'fold',
  'vs4bet|BTN|CO|TT|40': 'call',
  'vs4bet|BTN|CO|AKo|40': 'call',
  'vsOpen|BTN|CO|76s|40': 'fold',
  'vs3bet|CO|BTN|KQo|40': 'call',
  'vs3bet|CO|BTN|AJs|40': 'call',
  'vs3bet|CO|BTN|A5s|40': 'raise',
  'vs3bet|BTN|BB|TT|40': 'raise',
  'vsOpen|BB|BTN|A2s|40': 'call',
};
function migliore(freq) { return Object.keys(freq).reduce((a, b) => (freq[b] > freq[a] ? b : a)); }
for (const { s, dove } of spotPreflop) {
  const stack = s.stack || 100;
  const validi = spotValidi(stack);
  const trovato = validi.find((v) => chiave(v) === chiave(s));
  verifica(!!trovato, dove + ': lo spot esiste a ' + stack + 'bb (' + chiave(s) + ')');
  if (!trovato) continue;
  verifica(TUTTE_LE_MANI.includes(s.mano), dove + ': mano valida ' + s.mano);
  if (s.carte) {
    verifica(s.carte.length === 2 && s.carte.every((c) => MAZZO.has(c)) && nomeMano(s.carte[0], s.carte[1]) === s.mano, dove + ': carte coerenti con la mano');
  }
  const f = strategia(trovato).freq[s.mano];
  const k = [s.tipo, s.hero, s.villain, s.mano, stack].join('|');
  if (ATTESI[k]) verifica(migliore(f) === ATTESI[k] && f[ATTESI[k]] >= 0.6, dove + ': ' + k + ' → ' + ATTESI[k] + ' (' + JSON.stringify(f) + ')');
  else verifica(false, dove + ': spot preflop senza risposta attesa nel test (' + k + ')');
}
// le frasi sui confronti 40bb / 100bb
{
  const kj100 = strategia({ tipo: 'vs4bet', hero: 'BTN', villain: 'CO' }).freq.KJs;
  verifica(kj100.call >= 0.6, 'KJs chiama la 4bet a 100bb (u13-l3): ' + JSON.stringify(kj100));
  const c76 = strategia({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }).freq['76s'];
  verifica(c76.fold < 0.5, '76s si gioca spesso al BTN contro il CO a 100bb: ' + JSON.stringify(c76));
  const call40 = percentuale(rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN', stack: 40 }, 'call'));
  const call100 = percentuale(rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call'));
  verifica(call40 >= 60 && call40 < 75 && call100 > 40 && call100 < 50,
    'il BB chiama quasi il 70% a 40bb e poco più del 40% a 100bb: ' + call40.toFixed(1) + '% / ' + call100.toFixed(1) + '%');
  const sp40 = strategia({ tipo: 'vs3bet', hero: 'CO', villain: 'BTN', stack: 40 });
  verifica(sp40.azioni.includes('raise'), 'a 40bb contro la 3bet si può rilanciare (all-in)');
}

// ------------------------------------------------------------------------------------------------
sezione('Spot postflop');
for (const [k, dove] of spotPostflop) {
  const filtro = JSON.parse(k);
  let rispettati = 0;
  const N = 4;
  for (let seme = 1; seme <= N; seme++) {
    let g = null;
    try { g = generaSpotPostflop(rngSeme(seme * 7919), filtro); } catch (e) { g = null; }
    if (!g) continue;
    const okStrada = !filtro.strada || g.strada === filtro.strada;
    const okRuolo = !filtro.ruolo || g.sit.ruolo === filtro.ruolo;
    const okStack = (g.stackIniziale || 100) === (filtro.stack || 100);
    const okRilancio = !filtro.rilancio || (g.sit.rilanci >= 1 && g.sit.daPagare > 0);
    if (okStrada && okRuolo && okStack && okRilancio) rispettati++;
  }
  verifica(rispettati >= N - 1, dove + ': generaSpotPostflop rispetta il filtro ' + k + ' (' + rispettati + '/' + N + ')');
}
console.log('  filtri postflop diversi:', spotPostflop.size);

// ------------------------------------------------------------------------------------------------
// Piatti a tre: lo spot col filtro si genera davvero (generaSpotMultiway) e l'esercizio si prepara
// e si corregge col motore (prepara + correggi), su più semi. I testi non citano numeri del motore.
sezione('Spot multiway');
verifica(spotMultiway.length >= 6, 'almeno 6 esercizi multiway (' + spotMultiway.length + ')');
for (const { es, filtro, puntata, dove } of spotMultiway) {
  const N = 3;
  let generati = 0, preparati = 0;
  for (let seme = 1; seme <= N; seme++) {
    let g = null;
    try { g = generaSpotMultiway(rngSeme(seme * 104729), filtro); } catch (e) { g = null; }
    if (g && g.numeroGiocatori >= 3
      && (!filtro.strada || g.strada === filtro.strada)
      && (!filtro.ruolo || g.sit.ruolo === filtro.ruolo)
      && (!filtro.heroPos || g.heroPos === filtro.heroPos)
      && (!filtro.tipoPiatto || g.tipoPiatto === filtro.tipoPiatto)
      && (g.stackIniziale || 100) === (filtro.stack || 100)) generati++;

    let p = null;
    try { p = prepara(es, rngSeme(seme * 7919 + 13)); } catch (e) { console.log('  ' + dove + ': prepara ha lanciato ' + e.message); p = null; }
    if (!p) continue;
    const daPagare = (p.visuale?.numeri || []).some((x) => x.etichetta === 'Da pagare');
    const ids = (p.azioni || []).map((a) => a.id);
    const somma = Object.values(p.freq || {}).reduce((a, b) => a + b, 0);
    const okForma = p.tipo === 'decisione' && p.modo === 'multiway' && p.numeroGiocatori >= 3 && p.concetto === es.concetto
      && ids.length >= 2 && Object.keys(p.freq || {}).every((k) => ids.includes(k)) && Math.abs(somma - 1) < 0.02;
    const okFiltro = (!filtro.strada || p.strada === filtro.strada)
      && (!filtro.ruolo || p.categoria.includes(':' + filtro.ruolo + ':'))
      && (!filtro.heroPos || p.visuale?.tavolo?.heroPos === filtro.heroPos)
      && (typeof puntata !== 'boolean' || daPagare === puntata);
    const okSpiega = es.tipo !== 'decisione' || (p.spiegazione || '').startsWith(es.spiegazione);
    let okCorr = false;
    if (okForma) {
      const best = correggi(p, Object.keys(p.freq).reduce((a, b) => (p.freq[b] > p.freq[a] ? b : a)));
      const tutte = ids.map((id) => correggi(p, id));
      okCorr = best.giusta === true && tutte.every((r) => typeof r.giusta === 'boolean' && r.giustaRisposta === best.giustaRisposta)
        && correggi(p, 0).dettagli.azioni.length === ids.length;
    }
    if (okForma && okFiltro && okSpiega && okCorr) preparati++;
    else console.log('  ' + dove + ' seme ' + seme + ': forma ' + okForma + ', filtro ' + okFiltro + ', spiegazione ' + okSpiega + ', correzione ' + okCorr);
  }
  verifica(generati >= N - 1, dove + ': generaSpotMultiway rispetta il filtro ' + JSON.stringify(filtro) + ' (' + generati + '/' + N + ')');
  verifica(preparati === N, dove + ': prepara + correggi danno uno spot a tre col filtro giusto (' + preparati + '/' + N + ')');
  if (es.tipo === 'decisione') verifica(!/\d/.test((es.spiegazione + ' ' + (es.domanda || '')).replace(/\b\dbet\b/g, '')), dove + ': niente numeri del motore nei testi');
}

// ------------------------------------------------------------------------------------------------
console.log('\nAdesivi: ' + [...adesivi].join(', '));
console.log(`\n${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
