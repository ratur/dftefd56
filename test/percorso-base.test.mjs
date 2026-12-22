// Test dei contenuti del Percorso, unità 1-4: node test/percorso-base.test.mjs
// Controlla il formato (docs/percorso-contratto.md) e la correttezza di ogni
// esercizio con risposta fissa, usando il valutatore di mani dell'app.
import { UNITA } from '../src/percorso/contenuti/base.js';
import { valuta } from '../src/motore/valuta.js';
import { TUTTE_LE_MANI } from '../src/motore/carte.js';
import { strategia, rangeDopo, percentuale } from '../src/motore/range.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

// ---------------------------------------------------------------------------
// Costanti del contratto

const PERSONAGGI = ['regina', 'asso', 'jack', 're', 'fiche'];
const ESPRESSIONI = ['normale', 'felice', 'pensa', 'sorpresa', 'triste', 'festa'];
const TIPI_LEZIONE = ['teoria', 'pratica', 'ripasso', 'sfida'];
const TIPI_ESERCIZIO = ['scelta', 'vero-falso', 'vincitore', 'combinazione', 'ordina', 'numero', 'decisione', 'generato'];
const GENERATORI = ['vincitore-casuale', 'combinazione-casuale', 'kicker', 'outs', 'regola-2-4', 'pot-odds',
  'equity-necessaria', 'preflop-apertura', 'preflop-difesa-bb', 'preflop-3bet', 'texture-flop', 'cbet',
  'fold-equity', 'mdf', 'spr'];
const POSIZIONI = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const POSTFLOP = ['SB', 'BB', 'UTG', 'HJ', 'CO', 'BTN'];
const UNITA_NUMERO = ['%', 'bb', 'outs'];
const CARTA = /^[AKQJT2-9][shdc]$/;

// Nomi delle combinazioni (come in valuta.js), più la scala reale = 9.
const CATEGORIE = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore', 'Scala reale'];
const RANGHI = '23456789TJQKA';
const PLURALI = { Assi: 'A', Re: 'K', Regine: 'Q', Jack: 'J', '10': 'T' };
const ETICHETTE_RANGO = { A: 12, K: 11, Q: 10, J: 9, '10': 8, '9': 7, '8': 6, '7': 5, '6': 4, '5': 3, '4': 2, '3': 1, '2': 0 };
const STRADE = ['Preflop', 'Flop', 'Turn', 'River'];
const AZIONI_PER_FICHE = ['Fold', 'Call', 'Raise'];

function cat(carte) {
  const v = valuta(carte);
  const n = v >> 20;
  if (n === 8 && ((v >> 16) & 15) === 12) return 9;
  return n;
}

// Vincitori: nomi delle mani col valore massimo.
function vincitori(mani, board) {
  const valori = mani.map((m) => valuta([...m.carte, ...board]));
  const max = Math.max(...valori);
  return mani.filter((m, i) => valori[i] === max).map((m) => m.nome);
}

// 'K♥' / '10♠' -> 'Kh' / 'Ts'
const SEMI_SIMBOLO = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' };
function leggiCarta(t) {
  const m = /^(10|[AKQJ2-9])([♠♥♦♣])$/.exec(t);
  if (!m) return null;
  return (m[1] === '10' ? 'T' : m[1]) + SEMI_SIMBOLO[m[2]];
}
function leggiCarte(testo) {
  const pezzi = testo.trim().split(/\s+/);
  const carte = pezzi.map(leggiCarta);
  return carte.every(Boolean) ? carte : null;
}

function rfi(hero) { return strategia({ tipo: 'rfi', hero }); }
function pctRfi(hero) { return percentuale(rangeDopo({ tipo: 'rfi', hero }, 'raise')); }

// ---------------------------------------------------------------------------
// Controlli di formato

function controllaCarte(lista, dove) {
  verifica(Array.isArray(lista), dove + ': lista di carte');
  for (const c of lista || []) verifica(CARTA.test(c), dove + ': carta non valida ' + c);
}

function carteDellaVisuale(v) {
  const tutte = [];
  if (v.carte) tutte.push(...v.carte);
  if (v.board) tutte.push(...v.board);
  if (v.mani) for (const m of v.mani) tutte.push(...m.carte);
  return tutte;
}

function controllaVisuale(v, dove) {
  verifica(v && typeof v === 'object', dove + ': visuale è un oggetto');
  const noti = ['carte', 'board', 'mani', 'tavolo', 'numeri', 'griglia'];
  for (const k of Object.keys(v)) verifica(noti.includes(k), dove + ': campo visuale sconosciuto ' + k);
  if (v.carte) controllaCarte(v.carte, dove + ' carte');
  if (v.board) {
    controllaCarte(v.board, dove + ' board');
    verifica(v.board.length >= 3 && v.board.length <= 5, dove + ': board da 3 a 5 carte');
  }
  if (v.mani) {
    for (const m of v.mani) {
      verifica(typeof m.nome === 'string' && m.nome.length > 0, dove + ': nome della mano');
      controllaCarte(m.carte, dove + ' mano ' + m.nome);
      verifica(m.carte.length === 2, dove + ': mano di 2 carte');
    }
  }
  const tutte = carteDellaVisuale(v);
  verifica(new Set(tutte).size === tutte.length, dove + ': carte doppie nella visuale ' + tutte.join(' '));
  if (v.tavolo) {
    const t = v.tavolo;
    verifica(POSIZIONI.includes(t.heroPos), dove + ': heroPos');
    verifica(typeof t.pot === 'number' && t.pot >= 0, dove + ': pot');
    verifica(Array.isArray(t.posti) && t.posti.length === 6, dove + ': 6 posti');
    for (const p of t.posti || []) {
      verifica(POSIZIONI.includes(p.pos), dove + ': posto ' + p.pos);
      verifica(['hero', 'attivo', 'fold'].includes(p.stato), dove + ': stato ' + p.stato);
      verifica((p.stato === 'hero') === (p.pos === t.heroPos), dove + ': hero al posto giusto');
      if ('puntata' in p) verifica(typeof p.puntata === 'number' && p.puntata > 0, dove + ': puntata');
    }
    // il piatto disegnato è la somma delle puntate, se ce ne sono
    const somma = (t.posti || []).reduce((a, p) => a + (p.puntata || 0), 0);
    if (somma > 0) verifica(Math.abs(somma - t.pot) < 1e-9, dove + ': pot = somma delle puntate (' + somma + ' vs ' + t.pot + ')');
  }
  if (v.numeri) {
    for (const n of v.numeri) verifica(typeof n.etichetta === 'string' && typeof n.valore === 'string', dove + ': numeri');
  }
  if (v.griglia) {
    for (const m of v.griglia.evidenzia) verifica(TUTTE_LE_MANI.includes(m), dove + ': mano di griglia ' + m);
  }
}

// Errori di battitura tipici: apostrofo al posto dell'accento.
const SENZA_ACCENTO = /(^|[^\p{L}])(e|perche|piu|puo|cosi|gia|cioe|pero|meta|sara|avra|fara|potra|puo|la|li|si|no|ne)'(?=$|[\s.,;:!?)])/iu;
function controllaTesti(oggetto, dove) {
  const visita = (x, percorso) => {
    if (typeof x === 'string') {
      const m = SENZA_ACCENTO.exec(x);
      // "là", "lì", "sì", "né": accettiamo solo le forme con l'accento vero
      verifica(!m, dove + percorso + ': apostrofo al posto dell\'accento in "' + x + '"');
      verifica(!/\s{2,}/.test(x) && x === x.trim(), dove + percorso + ': spazi in più in "' + x + '"');
    } else if (Array.isArray(x)) x.forEach((y, i) => visita(y, percorso + '[' + i + ']'));
    else if (x && typeof x === 'object') for (const k of Object.keys(x)) visita(x[k], percorso + '.' + k);
  };
  visita(oggetto, '');
}

// ---------------------------------------------------------------------------
// Correttezza delle risposte

const contatori = { vincitore: 0, combinazione: 0, ordina: 0, sceltaMani: 0, vfMani: 0, preflop: 0, generato: 0, totale: 0 };
const generatoriUsati = new Set();

// Controlli scritti a mano per esercizi particolari (cercati dal testo).
const SPECIALI = [
  {
    trova: 'Quante delle tue carte fanno parte',
    prova: (e) => {
      const tutte = [...e.visuale.carte, ...e.visuale.board];
      const conUna = valuta([e.visuale.carte[0], ...e.visuale.board]);
      const senza = valuta(e.visuale.board);
      const giusta = e.opzioni.find((o) => o.giusta).testo;
      return conUna === valuta(tutte) && senza < conUna && giusta === '1';
    },
  },
  {
    trova: 'un avversario può avere una mano migliore della tua',
    // il board da solo è la scala reale: nessuno può batterlo
    prova: (e) => cat(e.visuale.board) === 9 && e.giusta === false,
  },
  {
    trova: 'la tua coppia di 7 non serve a niente',
    prova: (e) => valuta(e.visuale.board) === valuta([...e.visuale.carte, ...e.visuale.board]) && e.giusta === true,
  },
  {
    trova: 'Da dove si apre il range più stretto?',
    prova: (e) => {
      const pos = e.opzioni.map((o) => o.testo);
      const pct = pos.map(pctRfi);
      const min = pos[pct.indexOf(Math.min(...pct))];
      return e.opzioni.find((o) => o.giusta).testo === min;
    },
  },
  {
    trova: 'Con QJo',
    prova: (e) => rfi('UTG').freq.QJo.raise === 0 && rfi('BTN').freq.QJo.raise === 1 &&
      e.opzioni.find((o) => o.giusta).testo === 'La apri dal BTN, la foldi da UTG' &&
      POSIZIONI.slice(1, 5).some((p) => rfi(p).freq.QJo.raise > 0), // quindi "la foldi sempre" è falsa
  },
  {
    trova: '72o (7 e 2 di semi diversi)',
    prova: (e) => e.giusta === false && rfi('UTG').freq['72o'].raise === 0,
  },
  {
    trova: 'Dal bottone si aprono più mani che da UTG',
    prova: (e) => e.giusta === (pctRfi('BTN') > pctRfi('UTG')),
  },
  {
    trova: 'Da UTG conviene aprire meno mani che dal bottone',
    prova: (e) => e.giusta === (pctRfi('UTG') < pctRfi('BTN')),
  },
  {
    trova: 'Dal CO si aprono più mani che da UTG, ma meno che dal BTN',
    prova: (e) => e.giusta === (pctRfi('UTG') < pctRfi('CO') && pctRfi('CO') < pctRfi('BTN')),
  },
  {
    trova: 'quante mani apre un buon giocatore da UTG',
    prova: (e) => {
      const p = pctRfi('UTG');
      return e.opzioni.find((o) => o.giusta).testo === 'Circa una su sei' && p > 12 && p < 22;
    },
  },
];
const specialiTrovati = new Map();

function testoDi(e) { return e.domanda || e.affermazione || ''; }

function controllaRisposta(e, dove) {
  contatori.totale++;
  for (const sp of SPECIALI) {
    if (testoDi(e).includes(sp.trova)) {
      specialiTrovati.set(sp.trova, (specialiTrovati.get(sp.trova) || 0) + 1);
      verifica(sp.prova(e), dove + ': controllo speciale "' + sp.trova + '"');
    }
  }

  if (e.tipo === 'vincitore') {
    contatori.vincitore++;
    verifica(e.mani.length >= 2, dove + ': almeno due mani');
    verifica(e.board.length === 5, dove + ': board di 5 carte');
    const v = vincitori(e.mani, e.board);
    const sp = e.spiegazione;
    if (v.length > 1) {
      verifica(/divid|divis|pareggio/i.test(sp), dove + ': è un pareggio ma la spiegazione non lo dice (' + v.join(', ') + ')');
    } else {
      const nome = v[0];
      const dice = nome === 'Tu' ? /vinci tu/i : new RegExp('vince ' + nome, 'i');
      verifica(dice.test(sp), dove + ': vince ' + nome + ' ma la spiegazione dice: ' + sp);
      verifica(!/divid|divis|pareggio/i.test(sp), dove + ': non è un pareggio');
    }
    for (const m of e.mani) {
      if (v.includes(m.nome)) continue;
      const dice = m.nome === 'Tu' ? /vinci tu/i : new RegExp('vince ' + m.nome, 'i');
      verifica(!dice.test(sp), dove + ': la spiegazione fa vincere chi perde (' + m.nome + ')');
    }
  }

  if (e.tipo === 'combinazione') {
    contatori.combinazione++;
    verifica(e.carte.length === 7, dove + ': 7 carte');
    const c = cat(e.carte);
    const nome = CATEGORIE[c].toLowerCase();
    verifica(e.spiegazione.toLowerCase().includes(nome), dove + ': è ' + nome + ' ma la spiegazione dice: ' + e.spiegazione);
  }

  if (e.tipo === 'ordina') {
    contatori.ordina++;
    verifica(e.elementi.length === e.giusto.length && [...e.elementi].sort().join() === [...e.giusto].sort().join(),
      dove + ': elementi e giusto hanno le stesse voci');
    verifica(e.elementi.join() !== e.giusto.join(), dove + ': gli elementi partono già in ordine');
    verifica(new Set(e.giusto).size === e.giusto.length, dove + ': voci doppie');
    let ordine = null;
    if (e.giusto.every((x) => CATEGORIE.includes(x))) {
      ordine = [...e.giusto].sort((a, b) => CATEGORIE.indexOf(b) - CATEGORIE.indexOf(a));
    } else if (e.giusto.every((x) => x in ETICHETTE_RANGO)) {
      ordine = [...e.giusto].sort((a, b) => ETICHETTE_RANGO[b] - ETICHETTE_RANGO[a]);
    } else if (e.giusto.every((x) => STRADE.includes(x))) {
      ordine = [...e.giusto].sort((a, b) => STRADE.indexOf(a) - STRADE.indexOf(b));
    } else if (e.giusto.every((x) => POSIZIONI.includes(x))) {
      const rif = /flop in poi/.test(e.domanda) ? POSTFLOP : POSIZIONI;
      ordine = [...e.giusto].sort((a, b) => rif.indexOf(a) - rif.indexOf(b));
    } else if (e.giusto.every((x) => AZIONI_PER_FICHE.includes(x))) {
      ordine = [...e.giusto].sort((a, b) => AZIONI_PER_FICHE.indexOf(a) - AZIONI_PER_FICHE.indexOf(b));
    }
    verifica(ordine !== null, dove + ': ordinamento non riconosciuto dal test');
    if (ordine) verifica(ordine.join() === e.giusto.join(), dove + ': ordine sbagliato, atteso ' + ordine.join(' > '));
  }

  if (e.tipo === 'scelta') {
    const giuste = e.opzioni.filter((o) => o.giusta);
    verifica(e.opzioni.length >= 2, dove + ': almeno due opzioni');
    verifica(giuste.length === 1, dove + ': una sola opzione giusta');
    verifica(new Set(e.opzioni.map((o) => o.testo)).size === e.opzioni.length, dove + ': opzioni doppie');
    for (const o of e.opzioni) verifica(typeof o.giusta === 'boolean', dove + ': giusta booleana');
    const testi = e.opzioni.map((o) => o.testo);
    const giusta = giuste[0] && giuste[0].testo;
    const v = e.visuale || {};

    // Chi vince? (opzioni = nomi o Pareggio)
    if (v.mani && v.board && v.board.length === 5 && testi.every((t) => t === 'Pareggio' || v.mani.some((m) => m.nome === t))) {
      contatori.sceltaMani++;
      const w = vincitori(v.mani, v.board);
      const atteso = w.length > 1 ? 'Pareggio' : w[0];
      verifica(giusta === atteso, dove + ': vince ' + atteso + ', non ' + giusta);
    }
    // Che combinazione hai? (opzioni = nomi di combinazioni)
    if (v.carte && v.board && testi.every((t) => CATEGORIE.includes(t))) {
      contatori.sceltaMani++;
      const c = cat([...v.carte, ...v.board]);
      verifica(giusta === CATEGORIE[c], dove + ': la combinazione è ' + CATEGORIE[c] + ', non ' + giusta);
    }
    // Che coppia hai?
    if (v.carte && v.board && testi.every((t) => /^Coppia di .+$|^Nessuna coppia$/.test(t))) {
      contatori.sceltaMani++;
      const val = valuta([...v.carte, ...v.board]);
      const n = val >> 20;
      let atteso;
      if (n === 0) atteso = 'Nessuna coppia';
      else if (n === 1) {
        const r = RANGHI[(val >> 16) & 15];
        const nome = Object.keys(PLURALI).find((k) => PLURALI[k] === r) || r;
        atteso = 'Coppia di ' + nome;
      }
      verifica(atteso !== undefined, dove + ': la mano non è né coppia né carta alta');
      verifica(giusta === atteso, dove + ': atteso ' + atteso + ', non ' + giusta);
    }
    // Quali sono le 5 carte migliori?
    const cinque = testi.map(leggiCarte);
    if (cinque.every((c) => c && c.length === 5) && v.carte && v.board) {
      contatori.sceltaMani++;
      const disponibili = [...v.carte, ...v.board];
      const migliore = valuta(disponibili);
      e.opzioni.forEach((o, i) => {
        verifica(cinque[i].every((c) => disponibili.includes(c)) && new Set(cinque[i]).size === 5,
          dove + ': opzione con carte che non ci sono: ' + o.testo);
        const val = valuta(cinque[i]);
        if (o.giusta) verifica(val === migliore, dove + ': la giusta non è la mano migliore: ' + o.testo);
        else verifica(val < migliore, dove + ': una sbagliata vale quanto la migliore: ' + o.testo);
      });
    }
    // Qual è la carta più alta?
    const singole = testi.map(leggiCarte);
    if (singole.every((c) => c && c.length === 1)) {
      contatori.sceltaMani++;
      const r = singole.map((c) => RANGHI.indexOf(c[0][0]));
      const max = Math.max(...r);
      verifica(r.filter((x) => x === max).length === 1, dove + ': più carte alte uguali');
      verifica(r[e.opzioni.findIndex((o) => o.giusta)] === max, dove + ': la giusta non è la carta più alta');
      if (v.carte || v.board) {
        const tutte = carteDellaVisuale(v);
        const alta = Math.max(...tutte.map((c) => RANGHI.indexOf(c[0])));
        verifica(alta === max, dove + ': nella visuale c\'è una carta più alta delle opzioni');
      }
    }
    // Quale mano apri da <posizione>? (opzioni con il nome della mano fra parentesi)
    const nomiMano = testi.map((t) => (/\(([AKQJT2-9]{2}[so]?)\)/.exec(t) || [])[1]);
    const pos = (/\b(UTG|HJ|CO|BTN|SB)\b/.exec(e.domanda) || [])[1];
    if (nomiMano.every(Boolean) && pos) {
      contatori.preflop++;
      const s = rfi(pos);
      e.opzioni.forEach((o, i) => {
        const r = s.freq[nomiMano[i]].raise;
        verifica(o.giusta ? r === 1 : r === 0, dove + ': ' + nomiMano[i] + ' da ' + pos + ' si apre al ' + r * 100 + '%');
      });
    }
  }

  if (e.tipo === 'vero-falso') {
    verifica(typeof e.giusta === 'boolean', dove + ': giusta booleana');
    const v = e.visuale || {};
    const m = /^Hai (?:un|una) (.+?)\.$/.exec(e.affermazione);
    if (m && v.carte && v.board) {
      contatori.vfMani++;
      const nome = m[1].toLowerCase();
      const idx = CATEGORIE.findIndex((c) => c.toLowerCase() === nome);
      verifica(idx >= 0, dove + ': combinazione sconosciuta ' + nome);
      const c = cat([...v.carte, ...v.board]);
      verifica((c === idx) === e.giusta, dove + ': hai ' + CATEGORIE[c] + ', l\'affermazione è "' + e.affermazione + '"');
    }
    if (/si divide/.test(e.affermazione) && v.mani && v.board) {
      contatori.vfMani++;
      verifica((vincitori(v.mani, v.board).length > 1) === e.giusta, dove + ': pareggio sbagliato');
    }
  }

  if (e.tipo === 'numero') {
    verifica(typeof e.risposta === 'number' && Number.isFinite(e.risposta), dove + ': risposta numerica');
    verifica(typeof e.tolleranza === 'number' && e.tolleranza >= 0, dove + ': tolleranza');
    verifica(UNITA_NUMERO.includes(e.unita), dove + ': unità ' + e.unita);
  }

  if (e.tipo === 'decisione') {
    contatori.preflop++;
    const sp = e.spot;
    verifica(sp && sp.modo === 'preflop' && sp.tipo === 'rfi' && POSIZIONI.includes(sp.hero), dove + ': spot preflop rfi');
    const f = rfi(sp.hero).freq[sp.mano];
    verifica(!!f, dove + ': mano ' + sp.mano);
    if (f) {
      verifica(f.raise === 0 || f.raise === 1, dove + ': ' + sp.mano + ' da ' + sp.hero + ' è mista (' + f.raise + '): voto ambiguo');
      const dice = f.raise === 1 ? /si apre/ : /si folda/;
      verifica(dice.test(e.spiegazione), dove + ': ' + sp.mano + ' da ' + sp.hero + (f.raise ? ' si apre' : ' si folda') + ', la spiegazione dice: ' + e.spiegazione);
    }
  }
}

function controllaEsercizio(e, dove) {
  verifica(TIPI_ESERCIZIO.includes(e.tipo), dove + ': tipo ' + e.tipo);
  if (e.tipo === 'generato') {
    contatori.generato++;
    generatoriUsati.add(e.generatore);
    verifica(GENERATORI.includes(e.generatore), dove + ': generatore sconosciuto ' + e.generatore);
    if (e.generatore === 'preflop-apertura') {
      verifica(e.parametri && POSIZIONI.slice(0, 5).includes(e.parametri.hero), dove + ': preflop-apertura con hero valido');
    }
    return;
  }
  verifica(typeof e.concetto === 'string' && /^[a-z0-9-]+$/.test(e.concetto), dove + ': concetto');
  verifica(typeof e.spiegazione === 'string' && e.spiegazione.length > 5, dove + ': spiegazione');
  const obbligatori = {
    scelta: ['domanda', 'opzioni'], 'vero-falso': ['affermazione', 'giusta'], vincitore: ['mani', 'board'],
    combinazione: ['carte'], ordina: ['domanda', 'elementi', 'giusto'], numero: ['domanda', 'risposta', 'tolleranza', 'unita'],
    decisione: ['spot'],
  }[e.tipo];
  for (const k of obbligatori) verifica(e[k] !== undefined, dove + ': manca ' + k);
  if (e.visuale) controllaVisuale(e.visuale, dove);
  // carte valide e senza doppioni in tutto l'esercizio
  const carte = [];
  if (e.carte) { controllaCarte(e.carte, dove); carte.push(...e.carte); }
  if (e.tipo === 'vincitore') {
    controllaCarte(e.board, dove + ' board');
    carte.push(...e.board);
    for (const m of e.mani) { controllaCarte(m.carte, dove + ' ' + m.nome); verifica(m.carte.length === 2, dove + ': 2 carte'); carte.push(...m.carte); }
    verifica(new Set(e.mani.map((m) => m.nome)).size === e.mani.length, dove + ': nomi doppi');
  }
  verifica(new Set(carte).size === carte.length, dove + ': carte doppie ' + carte.join(' '));
  controllaRisposta(e, dove);
}

// ---------------------------------------------------------------------------

sezione('Unità');
verifica(Array.isArray(UNITA) && UNITA.length === 4, '4 unità');
const idLezioni = new Set();
const adesivi = [];
let nEsercizi = 0, nTest = 0;
UNITA.forEach((u, i) => {
  const du = u.id;
  verifica(u.id === 'u' + (i + 1) && u.numero === i + 1, du + ': id e numero');
  for (const k of ['titolo', 'descrizione', 'icona']) verifica(typeof u[k] === 'string' && u[k].length > 0, du + ': ' + k);
  verifica(/^#[0-9a-f]{6}$/i.test(u.colore), du + ': colore');
  verifica(PERSONAGGI.includes(u.personaggio), du + ': personaggio');
  verifica(typeof u.adesivo === 'string' && u.adesivo.startsWith('adesivo-'), du + ': adesivo');
  adesivi.push(u.adesivo);
  verifica(u.lezioni.length >= 4 && u.lezioni.length <= 6, du + ': da 4 a 6 lezioni');
  verifica(u.test.length >= 3 && u.test.length <= 4, du + ': da 3 a 4 domande di test');
  const tipi = u.lezioni.map((l) => l.tipo);
  verifica(tipi[0] === 'teoria', du + ': si comincia con la teoria');
  verifica(tipi[tipi.length - 1] === 'sfida', du + ': si chiude con la sfida');
  verifica(tipi.includes('ripasso'), du + ': c\'è un ripasso');
  controllaTesti(u, du);

  u.lezioni.forEach((l, j) => {
    const dl = l.id;
    verifica(l.id === u.id + '-l' + (j + 1), dl + ': id in ordine');
    verifica(!idLezioni.has(l.id), dl + ': id unico');
    idLezioni.add(l.id);
    verifica(typeof l.titolo === 'string' && l.titolo.length > 0, dl + ': titolo');
    verifica(TIPI_LEZIONE.includes(l.tipo), dl + ': tipo');
    verifica(Array.isArray(l.schede), dl + ': schede');
    if (l.tipo === 'teoria') verifica(l.schede.length >= 2 && l.schede.length <= 5, dl + ': da 2 a 5 schede');
    if (l.tipo === 'pratica') verifica(l.schede.length === 0, dl + ': pratica senza schede');
    verifica(l.esercizi.length >= 5 && l.esercizi.length <= 10, dl + ': da 5 a 10 esercizi (' + l.esercizi.length + ')');
    if (l.premio) { verifica(l.premio.startsWith('adesivo-'), dl + ': premio'); adesivi.push(l.premio); }
    l.schede.forEach((s, k) => {
      const ds = dl + ' scheda ' + (k + 1);
      verifica(PERSONAGGI.includes(s.personaggio), ds + ': personaggio');
      verifica(ESPRESSIONI.includes(s.espressione), ds + ': espressione');
      verifica(typeof s.testo === 'string' && s.testo.length > 10 && s.testo.length <= 240, ds + ': testo fra 10 e 240 caratteri (' + s.testo.length + ')');
      if (s.visuale) controllaVisuale(s.visuale, ds);
    });
    l.esercizi.forEach((e, k) => controllaEsercizio(e, dl + ' es. ' + (k + 1)));
    nEsercizi += l.esercizi.length;
  });
  u.test.forEach((e, k) => {
    verifica(e.tipo !== 'generato', du + ' test ' + (k + 1) + ': fisso, non generato');
    controllaEsercizio(e, du + ' test ' + (k + 1));
  });
  nTest += u.test.length;
});
verifica(new Set(adesivi).size === adesivi.length, 'adesivi unici');

sezione('Controlli speciali');
for (const sp of SPECIALI) verifica(specialiTrovati.get(sp.trova) >= 1, 'controllo speciale senza esercizio: ' + sp.trova);

sezione('Dati delle schede');
// "circa una su sei" da UTG, "circa due su cinque" dal BTN (schede dell'unità 4)
verifica(pctRfi('UTG') > 12 && pctRfi('UTG') < 22, 'UTG apre circa una mano su sei: ' + pctRfi('UTG').toFixed(1) + '%');
verifica(pctRfi('BTN') > 34 && pctRfi('BTN') < 47, 'BTN apre circa due mani su cinque: ' + pctRfi('BTN').toFixed(1) + '%');
// scheda "kicker": Tu A-K contro Jack A-9
{
  const sch = UNITA[1].lezioni[2].schede[1].visuale;
  verifica(vincitori(sch.mani, sch.board).join() === 'Tu', 'scheda kicker: vince Tu');
  const sch2 = UNITA[1].lezioni[2].schede[3].visuale;
  verifica(vincitori(sch2.mani, sch2.board).length === 2, 'scheda pareggio: piatto diviso');
  const es = UNITA[0].lezioni[2].schede[2].visuale; // coppia di Re con Q, 9, 7
  verifica(valuta([...es.carte, ...es.board]) === valuta(['Kh', 'Kd', 'Qs', '9s', '7c']), 'scheda 5 su 7: K K Q 9 7');
  const tr = UNITA[1].lezioni[3].schede;
  verifica(cat([...tr[0].visuale.carte, ...tr[0].visuale.board]) === 4, 'scheda trappole: A-2-3-4-5 è scala');
  verifica(cat(tr[1].visuale.board) === 0, 'scheda trappole: Q-K-A-2-3 non è scala');
  verifica(cat([...tr[3].visuale.carte, ...tr[3].visuale.board]) === 5, 'scheda trappole: colore con quattro cuori sul board');
}

sezione('Riepilogo');
console.log('  esercizi nelle lezioni: ' + nEsercizi + ', domande di test: ' + nTest);
console.log('  verificati col motore: ' + JSON.stringify(contatori));
console.log('  generatori usati: ' + [...generatoriUsati].join(', '));
console.log('  adesivi: ' + adesivi.join(', '));

console.log('\n' + ok + ' ok, ' + ko + ' falliti');
if (ko) process.exit(1);
