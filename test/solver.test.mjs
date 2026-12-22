// Test del solver del river: node test/solver.test.mjs
import { risolviRiver, strategiaPerMano, trovaNodo, AZIONE } from '../src/solver/river.js';
import { valuta } from '../src/motore/valuta.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }
const pc = (x) => (x * 100).toFixed(1) + '%';

// Frequenza aggregata di un'azione su un gruppo di combo (pesata col peso nel range).
function freqAggregata(sol, percorso, combos, id) {
  let s = 0, n = 0;
  for (const c of combos) {
    const r = strategiaPerMano({ soluzione: sol, percorso, mie: c });
    if (r.fuoriRange) continue;
    s += r.freq[id]; n++;
  }
  return s / n;
}

function controllaSomme(sol, etichetta) {
  const d = sol.dati;
  let peggiore = 0, nodiAzione = 0;
  for (const nodo of d.nodi) {
    if (nodo.tipo !== AZIONE) continue;
    nodiAzione++;
    const n = d.combo[nodo.giocatore].length, nA = nodo.azioni.length;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let a = 0; a < nA; a++) {
        const f = nodo.media[a * n + i];
        if (!(f >= -1e-6 && f <= 1 + 1e-6)) peggiore = Infinity;
        s += f;
      }
      peggiore = Math.max(peggiore, Math.abs(s - 1));
    }
  }
  verifica(peggiore < 1e-4, `${etichetta}: frequenze che sommano a 1 in ogni nodo (scarto max ${peggiore})`);
  return nodiAzione;
}

// ---------------------------------------------------------------------------
// Gioco giocattolo: OOP ha nuts (KK, set) o aria (87s), IP ha solo bluff-catcher (QQ).
// Board Kd 9s 6h 3c 2d: nessuna carta in comune fra i range, quindi niente effetti di blocco.

const BOARD_GIOCO = ['Kd', '9s', '6h', '3c', '2d'];
const VALORE = [['Ks', 'Kh'], ['Ks', 'Kc'], ['Kh', 'Kc']];
const ARIA = [['8s', '7s'], ['8h', '7h'], ['8d', '7d'], ['8c', '7c']];
const CATCHER = [['Qs', 'Qh'], ['Qs', 'Qd'], ['Qs', 'Qc'], ['Qh', 'Qd'], ['Qh', 'Qc'], ['Qd', 'Qc']];

function giocoGiocattolo(frazione) {
  const sol = risolviRiver({
    board: BOARD_GIOCO,
    rangeOOP: { KK: 1, '87s': 1 },
    rangeIP: { QQ: 1 },
    pot: 10, stack: 100,
    taglie: { bet: [frazione], raise: [], allin: false },
    maxRilanci: 0, iterazioni: 3000, tempoMax: 5000, obiettivo: 0.05,
  });
  const idBet = 'bet' + Math.round(frazione * 100);
  const valoreBet = freqAggregata(sol, [], VALORE, idBet);
  const ariaBet = freqAggregata(sol, [], ARIA, idBet);
  const call = freqAggregata(sol, [idBet], CATCHER, 'call');
  const bluff = (ariaBet * ARIA.length) / (ariaBet * ARIA.length + valoreBet * VALORE.length);
  // Teoria: bluff/(bluff+valore) = b/(1+2b); chi difende chiama 1/(1+b) (MDF).
  const bluffTeoria = frazione / (1 + 2 * frazione);
  const callTeoria = 1 / (1 + frazione);
  console.log(`  bet ${pc(frazione)} del piatto: ${sol.iterazioniFatte} iterazioni, ${sol.ms.toFixed(0)} ms, sfruttabilità ${sol.sfruttabilita.toFixed(3)}%`);
  console.log(`    valore punta ${pc(valoreBet)}, aria punta ${pc(ariaBet)} → quota bluff ${pc(bluff)} (teoria ${pc(bluffTeoria)})`);
  console.log(`    IP chiama ${pc(call)} (teoria MDF ${pc(callTeoria)})`);
  verifica(valoreBet > 0.97, `valore punta sempre (${pc(valoreBet)})`);
  verifica(Math.abs(bluff - bluffTeoria) < 0.03, `quota di bluff ${pc(bluff)} vicina a ${pc(bluffTeoria)}`);
  verifica(Math.abs(call - callTeoria) < 0.03, `frequenza di call ${pc(call)} vicina a ${pc(callTeoria)}`);
  verifica(sol.sfruttabilita < 0.5, `sfruttabilità bassa (${sol.sfruttabilita.toFixed(3)}%)`);
  // L'aria che affronta una puntata non chiama mai; la nuts non folda mai.
  const ariaChiama = freqAggregata(sol, ['check', idBet], ARIA, 'call');
  verifica(ariaChiama < 0.01, `l'aria non chiama la puntata di IP (${pc(ariaChiama)})`);
  const nutsFolda = freqAggregata(sol, ['check', idBet], VALORE, 'fold');
  verifica(nutsFolda < 0.01, `la nuts non folda (${pc(nutsFolda)})`);
  // Valore atteso di OOP: teoria = P * (quota valore) + vinte dai bluff (EV 0 per l'aria) ...
  // il valore lo prende solo dai KK: P + b*P*call (quando IP chiama) → normalizzato sul range.
  const evTeoria = (VALORE.length * (10 + frazione * 10 * callTeoria)) / (VALORE.length + ARIA.length);
  console.log(`    EV OOP ${sol.valori.OOP.toFixed(3)} bb (teoria ${evTeoria.toFixed(3)}), EV IP ${sol.valori.IP.toFixed(3)} bb`);
  verifica(Math.abs(sol.valori.OOP - evTeoria) < 0.1, `EV di OOP vicino alla teoria`);
  verifica(Math.abs(sol.valori.OOP + sol.valori.IP - 10) < 1e-6, `i valori sommano al piatto`);
  controllaSomme(sol, 'gioco ' + idBet);
  return sol;
}

sezione('Gioco giocattolo: nuts o aria contro bluff-catcher');
const g100 = giocoGiocattolo(1);
giocoGiocattolo(0.5);

sezione('Albero, id ed etichette');
{
  const r = strategiaPerMano({ soluzione: g100, percorso: [], mie: ['Ks', 'Kh'] });
  verifica(r.giocatore === 'OOP', 'radice: parla OOP');
  verifica(r.azioni.map((a) => a.id).join(',') === 'check,bet100', 'radice: check, bet100 ' + r.azioni.map((a) => a.id));
  const fuori = strategiaPerMano({ soluzione: g100, percorso: [], mie: ['As', 'Ah'] });
  verifica(fuori.fuoriRange === true, 'mano fuori range segnalata');
  let errore = null;
  try { strategiaPerMano({ soluzione: g100, percorso: ['bet33'], mie: ['Qs', 'Qh'] }); } catch (e) { errore = e; }
  verifica(errore && /non disponibile/.test(errore.message), 'azione inesistente → errore chiaro');
  // 'mie' come mano a 169
  const qq = strategiaPerMano({ soluzione: g100, percorso: ['bet100'], mie: 'QQ' });
  verifica(Math.abs(qq.freq.call + qq.freq.fold - 1) < 1e-4, 'strategia per mano a 169 (QQ)');
  // assicura: una mano fuori range ottiene comunque una strategia
  const s2 = risolviRiver({
    board: BOARD_GIOCO, rangeOOP: { KK: 1, '87s': 1 }, rangeIP: { QQ: 1 }, pot: 10, stack: 100,
    taglie: { bet: [1], raise: [], allin: false }, maxRilanci: 0, assicura: { ip: [['Js', 'Jh']] },
  });
  const jj = strategiaPerMano({ soluzione: s2, percorso: ['bet100'], mie: ['Jh', 'Js'] });
  verifica(!jj.fuoriRange && Math.abs(jj.freq.call + jj.freq.fold - 1) < 1e-4, 'assicura aggiunge la combo richiesta');
}

// ---------------------------------------------------------------------------
// Spot realistico: BTN (IP) contro BB (OOP) su Ks 7d 2c 9h 4s.

sezione('Spot realistico: BB contro BTN su Ks7d2c9h4s');
const BOARD = ['Ks', '7d', '2c', '9h', '4s'];
const BB = {
  '99': 1, '77': 1, '44': 1, '22': 0.5, '88': 1, '66': 1, '55': 0.5, 'TT': 0.5, 'JJ': 0.3,
  'K9s': 1, 'K7s': 1, 'K4s': 1, 'K2s': 1, 'KJs': 1, 'KTs': 1, 'K8s': 1, 'K6s': 1, 'K5s': 1, 'K3s': 1,
  'KQo': 0.6, 'KJo': 1, 'KTo': 1, 'K9o': 1, 'K8o': 0.5,
  'A7s': 1, 'A9s': 1, 'A5s': 1, 'A4s': 1, 'A3s': 0.5, 'A7o': 0.5,
  '97s': 1, '87s': 1, 'T9s': 1, '98s': 1, '76s': 1, '75s': 1, 'J9s': 1, 'Q9s': 1, 'T7s': 1,
  '65s': 1, '86s': 1, '53s': 1, 'QJs': 0.5, 'JTs': 0.5, 'T8s': 1, '97o': 0.5, '87o': 0.3,
};
const BTN = {
  'AA': 1, 'KK': 1, 'QQ': 0.5, 'JJ': 0.5, 'TT': 0.5, '99': 1, '77': 1, '44': 0.5, '22': 0.5,
  'AKs': 1, 'AKo': 1, 'KQs': 1, 'KQo': 1, 'KJs': 1, 'KJo': 1, 'KTs': 1, 'KTo': 0.7, 'K9s': 1, 'K8s': 0.5,
  'A9s': 1, 'A7s': 1, '97s': 1, 'T9s': 0.5, '98s': 1, '87s': 0.5, '86s': 1, '65s': 1, '54s': 1, '53s': 1,
  'QJs': 1, 'JTs': 1, 'QTs': 1, 'J8s': 1, 'T8s': 1, 'A5s': 1, 'A4s': 1, 'A3s': 1, 'A2s': 1,
  'Q9s': 0.5, 'J9s': 0.5, '76s': 0.5,
};
{
  const sol = risolviRiver({
    board: BOARD, rangeOOP: BB, rangeIP: BTN, pot: 25, stack: 80,
    taglie: { bet: [0.33, 0.75], raise: [3], allin: true }, maxRilanci: 1,
    iterazioni: 1000, tempoMax: 2500,
  });
  const nodi = controllaSomme(sol, 'spot realistico');
  console.log(`  combo: OOP ${sol.combo.OOP.length}, IP ${sol.combo.IP.length}; nodi d'azione ${nodi}, nodi totali ${sol.albero.length}`);
  console.log(`  ${sol.iterazioniFatte} iterazioni in ${sol.ms.toFixed(0)} ms, sfruttabilità ${sol.sfruttabilita.toFixed(3)}% del piatto`);
  console.log(`  EV: OOP ${sol.valori.OOP.toFixed(2)} bb, IP ${sol.valori.IP.toFixed(2)} bb (piatto 25)`);
  verifica(sol.sfruttabilita < 0.5, `sfruttabilità sotto 0.5% (${sol.sfruttabilita.toFixed(3)}%)`);
  verifica(sol.ms < 1500, `sotto 1.5 s (${sol.ms.toFixed(0)} ms)`);

  const radice = strategiaPerMano({ soluzione: sol, percorso: [], mie: ['Kd', '9d'] });
  console.log('  radice OOP:', radice.azioni.map((a) => a.etichetta).join(' | '));
  verifica(radice.azioni.map((a) => a.id).join(',') === 'check,bet33,bet75,allin', 'radice: check, bet33, bet75, allin');
  verifica(radice.azioni[1].etichetta === 'Punta 33% (8.3bb)', 'etichetta bet33: ' + radice.azioni[1].etichetta);
  verifica(radice.azioni[3].etichetta === 'All-in 80bb', 'etichetta all-in: ' + radice.azioni[3].etichetta);
  const fronte = strategiaPerMano({ soluzione: sol, percorso: ['bet75'], mie: ['Ac', 'Kc'] });
  console.log('  IP contro bet75:', fronte.azioni.map((a) => a.etichetta).join(' | '));
  verifica(fronte.azioni.map((a) => a.id).join(',') === 'fold,call,raise,allin', 'di fronte alla bet: fold, call, raise, allin');
  verifica(fronte.azioni[1].etichetta === 'Call 18.8bb', 'etichetta call: ' + fronte.azioni[1].etichetta);
  verifica(fronte.azioni[2].etichetta === 'Rilancia a 56.3bb', 'etichetta raise: ' + fronte.azioni[2].etichetta);
  const dopoRaise = strategiaPerMano({ soluzione: sol, percorso: ['bet33', 'raise'], mie: ['9s', '9d'] });
  verifica(dopoRaise.azioni.map((a) => a.id).join(',') === 'fold,call', 'dopo il raise (maxRilanci 1): solo fold o call');

  // Nuts mai fold, mani che non battono niente mai call, in ogni nodo di fronte a una puntata.
  const d = sol.dati;
  const forza = (c) => valuta([...BOARD, c[0], c[1]]);
  const forze = d.combo.map((l) => l.map(forza));
  let nutsFold = 0, ariaCall = 0, controlliAria = 0;
  for (const nodo of d.nodi) {
    if (nodo.tipo !== AZIONE || nodo.azioni[0].id !== 'fold') continue;
    const g = nodo.giocatore, n = d.combo[g].length;
    const f = forze[g], minAvv = Math.min(...forze[1 - g]);
    const iMax = f.indexOf(Math.max(...f));
    nutsFold = Math.max(nutsFold, nodo.media[0 * n + iMax]);
    for (let i = 0; i < n; i++) {
      if (f[i] < minAvv) { controlliAria++; ariaCall = Math.max(ariaCall, nodo.media[1 * n + i]); }
    }
  }
  verifica(nutsFold < 0.01, `la mano più forte non folda mai (max ${pc(nutsFold)})`);
  verifica(ariaCall < 0.01, `chi non batte niente non chiama mai (max ${pc(ariaCall)} su ${controlliAria} casi)`);

  // Qualche mano di esempio
  const stampa = (percorso, mie) => {
    const r = strategiaPerMano({ soluzione: sol, percorso, mie });
    const parti = r.azioni.map((a) => `${a.id} ${pc(r.freq[a.id])} (EV ${r.ev[a.id] === null ? '-' : r.ev[a.id].toFixed(1)})`);
    console.log(`  ${r.giocatore} ${mie.join('')} [${percorso.join(' ') || 'radice'}]: ${parti.join(', ')}`);
  };
  stampa([], ['Kd', '9d']);
  stampa([], ['8s', '6s']);
  stampa(['check'], ['Ah', 'Kh']);
  stampa(['check'], ['5h', '4h']);
  stampa(['bet75'], ['Kc', 'Qc']);
  stampa(['check', 'bet75'], ['Kh', 'Th']);
}

sezione('Spot largo (range molto ampi, 800-900 combo per parte)');
{
  const largo = (soglia) => {
    const r = {};
    const R = 'AKQJT98765432';
    for (let i = 0; i < 13; i++) for (let j = i; j < 13; j++) {
      const forza = 26 - i - j; // grezzo: carte alte = più peso
      if (i === j) r[R[i] + R[j]] = 1;
      else {
        if (forza > soglia - 6) r[R[i] + R[j] + 's'] = 1;
        if (forza > soglia) r[R[i] + R[j] + 'o'] = 0.7;
      }
    }
    return r;
  };
  const sol = risolviRiver({
    board: ['Qh', '8d', '5c', 'Js', '2h'], rangeOOP: largo(12), rangeIP: largo(10), pot: 20, stack: 90,
    iterazioni: 1000, tempoMax: 2500,
  });
  controllaSomme(sol, 'spot largo');
  console.log(`  combo: OOP ${sol.combo.OOP.length}, IP ${sol.combo.IP.length}; ${sol.iterazioniFatte} iterazioni in ${sol.ms.toFixed(0)} ms, sfruttabilità ${sol.sfruttabilita.toFixed(3)}%`);
  verifica(sol.sfruttabilita < 0.5, `spot largo: sfruttabilità sotto 0.5% (${sol.sfruttabilita.toFixed(3)}%)`);
  verifica(sol.ms < 1500, `spot largo: sotto 1.5 s (${sol.ms.toFixed(0)} ms)`);
  // con 2 rilanci e 3 taglie, solo per vedere i tempi
  const sol2 = risolviRiver({
    board: ['Qh', '8d', '5c', 'Js', '2h'], rangeOOP: largo(12), rangeIP: largo(10), pot: 20, stack: 90,
    taglie: { bet: [0.33, 0.75, 1.5], raise: [2.5], allin: true }, maxRilanci: 2, iterazioni: 1000, tempoMax: 2500,
  });
  console.log(`  albero più grande (3 bet, 2 rilanci): ${sol2.albero.length} nodi, ${sol2.iterazioniFatte} iterazioni in ${sol2.ms.toFixed(0)} ms, sfruttabilità ${sol2.sfruttabilita.toFixed(3)}%`);
  controllaSomme(sol2, 'albero più grande');
}

// ---------------------------------------------------------------------------
// Worker (simulato in Node: basta un "self" con postMessage).

sezione('Worker');
{
  const ricevuti = [];
  globalThis.self = { postMessage: (m) => ricevuti.push(m) };
  await import('../src/solver/worker.js');
  self.onmessage({
    data: {
      id: 7, tipo: 'risolvi',
      parametri: { board: BOARD_GIOCO, rangeOOP: { KK: 1, '87s': 1 }, rangeIP: { QQ: 1 }, pot: 10, stack: 100, taglie: { bet: [1], raise: [], allin: false }, maxRilanci: 0 },
      richieste: [{ percorso: ['bet100'], mie: ['Qs', 'Qh'] }, { percorso: ['bet33'], mie: ['Qs', 'Qh'] }],
    },
  });
  self.onmessage({ data: { id: 8, tipo: 'chiedi', richieste: [{ percorso: [], mie: ['8s', '7s'] }] } });
  const [a, b] = ricevuti;
  verifica(a && a.id === 7 && a.ok && a.risultati.length === 2, 'worker: risposta a "risolvi"');
  verifica(a && Math.abs(a.risultati[0].freq.call - 0.5) < 0.05, 'worker: QQ chiama circa metà');
  verifica(a && a.risultati[1].errore, 'worker: errore per richiesta sbagliata');
  verifica(b && b.id === 8 && b.ok && b.risultati[0].freq.check > 0, 'worker: "chiedi" sull\'ultima soluzione');
  // dati serializzabili
  let clonabile = true;
  try { structuredClone(risolviRiver({ board: BOARD_GIOCO, rangeOOP: { KK: 1 }, rangeIP: { QQ: 1 }, pot: 10, stack: 100 }).dati); } catch { clonabile = false; }
  verifica(clonabile, 'soluzione.dati è clonabile (structured clone)');
}

// ---------------------------------------------------------------------------
// Bottoni dell'app = azioni del solver nel nodo dell'eroe (taglie di src/allenamento/solver.js,
// regole di src/postflop/misure.js), sugli spot dei generatori e della mano completa, con rilanci.

sezione('Coerenza bottoni ↔ solver (turn e river)');
{
  const { parametri, percorsoDa } = await import('../src/allenamento/solver.js');
  const { generaSpotPostflop, strategiaPostflop } = await import('../src/postflop/strategia.js');
  const { risolviStrade, strategiaPerManoStrade } = await import('../src/solver/strade.js');
  const { nuovaMano, avanza, agisciHero } = await import('../src/mano/simula.js');
  let a = 0x5eed;
  const rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // costruisce l'albero (poche iterazioni: conta solo la forma) e legge le azioni del nodo dell'eroe
  const azioniSolver = (sit) => {
    const par = { ...parametri(sit), iterazioni: 1, tempoMax: 60000, obiettivo: 0 };
    const percorso = percorsoDa(sit);
    if (!percorso) return null;
    if (sit.strada === 'river') {
      const sol = risolviRiver(par);
      return strategiaPerMano({ soluzione: sol, percorso, mie: sit.mie }).azioni.map((x) => x.id);
    }
    const sol = risolviStrade({ ...par, campionamento: { turn: 1 } });
    return strategiaPerManoStrade({ soluzione: sol, percorso, mie: sit.mie }).azioni.map((x) => x.id);
  };
  let n = 0, uguali = 0, controRilancio = 0;
  const diversi = [];
  const prova = (sit, idsApp) => {
    let ids;
    try { ids = azioniSolver(sit); } catch (e) { ids = 'errore: ' + e.message; }
    if (ids === null) return;
    n++;
    if (sit.daPagare > 0 && sit.rilanci >= 1) controRilancio++;
    if (Array.isArray(ids) && ids.join() === idsApp.join()) uguali++;
    else if (diversi.length < 5) diversi.push(sit.strada + ' ' + sit.board.join('') + ' ' + JSON.stringify(percorsoDa(sit)) + ' app ' + idsApp.join() + ' / solver ' + ids);
  };
  for (let i = 0; i < 32; i++) {
    const strada = i % 2 ? 'river' : 'turn';
    // tutti gli stack dell'app, piatti singoli e 3bet, con e senza rilancio davanti
    const stack = [100, 40, 60, 150][(i >> 1) % 4];
    const sp = generaSpotPostflop(rng, { strada, stack, ...(i % 3 === 0 ? { rilancio: true } : {}), ...(i % 5 === 2 ? { tipoPiatto: '3bet' } : {}) });
    prova(sp.sit, strategiaPostflop(sp.sit, { veloce: true }).azioni.map((x) => x.id));
  }
  // mano completa: le azioni offerte all'eroe al turn e al river testa a testa
  let decisioniMano = 0;
  for (let m = 0; m < 400 && decisioniMano < 16; m++) {
    const stato = nuovaMano({ rng, stack: [40, 100, 60, 150][m % 4] });
    for (let k = 0; k < 40; k++) {
      const r = avanza(stato);
      if (r.tipo === 'fine') break;
      if ((r.fase === 'turn' || r.fase === 'river') && r.numeroGiocatori === 2 && decisioniMano < 16) {
        decisioniMano++;
        prova(r.sit, r.azioni.map((x) => x.id));
      }
      const ids = r.azioni.map((x) => x.id);
      const scelta = ids.includes('raise') && rng() < 0.3 ? 'raise' : ids.reduce((b, x) => (r.freqGTO[x] > r.freqGTO[b] ? x : b), ids[0]);
      agisciHero(stato, scelta);
    }
  }
  console.log(`  ${uguali}/${n} nodi con le stesse azioni (${controRilancio} di fronte a un rilancio)`);
  for (const d of diversi) console.log('  diverso: ' + d);
  verifica(n >= 30 && uguali === n, `bottoni dell'app uguali alle azioni del solver (${uguali}/${n})`);
  verifica(controRilancio > 0, 'provati anche nodi di fronte a un rilancio');
}

// La radice dell'albero va coi range di INIZIO strada: il percorso (azioniStrada) restringe già
// dentro il solver. Con i range ristretti dalle azioni della strada (rangeHero/rangeVillain) la
// puntata dell'avversario contava due volte e l'eroe foldava troppo.
sezione('Radice del solver: range di inizio strada');
{
  const { parametri } = await import('../src/allenamento/solver.js');
  const { generaSpotPostflop } = await import('../src/postflop/spot.js');
  let a = 0xbada55;
  const rng = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let conPuntata = 0, giusti = 0, ristretti = 0, primi = 0, primiUguali = 0;
  for (let i = 0; i < 40; i++) {
    const sit = generaSpotPostflop(rng, { strada: i % 2 ? 'river' : 'turn' }).sit;
    const par = parametri(sit);
    const [rO, rI] = sit.inPosizione ? [sit.rangeVillainInizio, sit.rangeHeroInizio] : [sit.rangeHeroInizio, sit.rangeVillainInizio];
    if (!sit.azioniStrada.length) { primi++; if (sit.rangeHeroInizio === sit.rangeHero && sit.rangeVillainInizio === sit.rangeVillain) primiUguali++; }
    if (!(sit.daPagare > 0)) continue;
    conPuntata++;
    if (par.rangeOOP === rO && par.rangeIP === rI) giusti++;
    if (sit.rangeVillain !== sit.rangeVillainInizio) ristretti++;
  }
  verifica(conPuntata >= 5 && giusti === conPuntata, `parametri() usa i range di inizio strada (${giusti}/${conPuntata} spot di fronte a una puntata)`);
  verifica(ristretti > 0, `di fronte a una puntata il range dell'avversario per le regole è già ristretto (${ristretti}/${conPuntata})`);
  verifica(primi === 0 || primiUguali === primi, `alla prima azione della strada i range di inizio sono quelli di ora (${primiUguali}/${primi})`);
  // senza i campi nuovi (vecchi stati salvati) si usano rangeHero/rangeVillain
  const sitVecchia = { mie: ['As', 'Kd'], board: ['2c', '7d', '9h', 'Js', '3c'], strada: 'river', pot: 10, stack: 90, daPagare: 0, puntataVillain: 0,
    inPosizione: true, rangeHero: { AKo: 1 }, rangeVillain: { QQ: 1 }, tipoPiatto: 'singolo' };
  const pv = parametri(sitVecchia);
  verifica(pv.rangeIP === sitVecchia.rangeHero && pv.rangeOOP === sitVecchia.rangeVillain, 'senza range di inizio strada: quelli di ora');
}

console.log(`\n${ok} verifiche passate, ${ko} fallite`);
if (ko) process.exit(1);
