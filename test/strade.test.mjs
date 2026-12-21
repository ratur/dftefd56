// Test del solver a più strade: node test/strade.test.mjs
// (lo spot di flop dura ~1.5 minuti; STRADE_FLOP_S=secondi per cambiarlo, STRADE_FLOP_S=0 per saltarlo)
import {
  risolviStrade, strategiaPerManoStrade, estraiPrimaStrada, strategiaDaEstratto, AZIONE,
} from '../src/solver/strade.js';
import { risolviRiver, strategiaPerMano } from '../src/solver/river.js';
import { rangeDopo } from '../src/motore/range.js';
import { comboDi } from '../src/motore/carte.js';
import { valuta, classificaMano } from '../src/motore/valuta.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }
const pc = (x) => (x * 100).toFixed(1) + '%';

function freqAggregata(sol, percorso, combos, id) {
  let s = 0, n = 0;
  for (const c of combos) {
    const r = strategiaPerManoStrade({ soluzione: sol, percorso, mie: c });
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

function controllaBoard(sol, etichetta) {
  const board = new Set(sol.dati.board);
  let male = 0;
  for (const lista of sol.dati.combo) for (const [a, b] of lista) if (board.has(a) || board.has(b) || a === b) male++;
  verifica(male === 0, `${etichetta}: nessuna combo con carte in comune col board (${male})`);
}

// ---------------------------------------------------------------------------
// Gioco giocattolo al TURN: OOP ha la nuts certa (KK, set che resta davanti su ogni river)
// o aria (J8 che non batte mai QQ), IP ha solo bluff-catcher (QQ). Una sola puntata al
// turn e niente puntate al river: deve tornare la teoria del river.

const BOARD_GIOCO = ['Kd', '9s', '6h', '3c'];
const VALORE = [['Ks', 'Kh'], ['Ks', 'Kc'], ['Kh', 'Kc']];
const ARIA = [['Js', '8h'], ['Jh', '8d'], ['Jd', '8c'], ['Jc', '8s']];
const CATCHER = [['Qs', 'Qh'], ['Qs', 'Qd'], ['Qs', 'Qc'], ['Qh', 'Qd'], ['Qh', 'Qc'], ['Qd', 'Qc']];
const RANGE_GIOCO = {};
for (const [a, b] of [...VALORE, ...ARIA]) RANGE_GIOCO[a + b] = 1;

function giocoTurn(frazione, raggruppa = true) {
  const sol = risolviStrade({
    board: BOARD_GIOCO, rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 100,
    taglie: { turn: { bet: [frazione], raise: [] }, river: { bet: [], raise: [] }, allin: false },
    maxRilanci: 0, iterazioni: 3000, tempoMax: 5000, obiettivo: 0.05, raggruppa,
  });
  const idBet = 'bet' + Math.round(frazione * 100);
  const valoreBet = freqAggregata(sol, [], VALORE, idBet);
  const ariaBet = freqAggregata(sol, [], ARIA, idBet);
  const call = freqAggregata(sol, [idBet], CATCHER, 'call');
  const bluff = (ariaBet * ARIA.length) / (ariaBet * ARIA.length + valoreBet * VALORE.length);
  const bluffTeoria = frazione / (1 + 2 * frazione);
  const callTeoria = 1 / (1 + frazione);
  console.log(`  bet ${pc(frazione)} (${raggruppa ? 'river a gruppi' : 'river carta per carta'}): ${sol.iterazioniFatte} iterazioni, ${sol.ms.toFixed(0)} ms, sfruttabilità ${sol.sfruttabilita.toFixed(3)}%`);
  console.log(`    valore punta ${pc(valoreBet)}, aria punta ${pc(ariaBet)} → quota bluff ${pc(bluff)} (teoria ${pc(bluffTeoria)}); IP chiama ${pc(call)} (MDF ${pc(callTeoria)})`);
  verifica(valoreBet > 0.97, `valore punta sempre (${pc(valoreBet)})`);
  verifica(Math.abs(bluff - bluffTeoria) < 0.03, `quota di bluff ${pc(bluff)} vicina a ${pc(bluffTeoria)}`);
  verifica(Math.abs(call - callTeoria) < 0.03, `frequenza di call ${pc(call)} vicina a ${pc(callTeoria)}`);
  verifica(sol.sfruttabilita < 0.5, `sfruttabilità bassa (${sol.sfruttabilita.toFixed(3)}%)`);
  const ariaChiama = freqAggregata(sol, ['check', idBet], ARIA, 'call');
  verifica(ariaChiama < 0.01, `l'aria non chiama la puntata di IP (${pc(ariaChiama)})`);
  const nutsFolda = freqAggregata(sol, ['check', idBet], VALORE, 'fold');
  verifica(nutsFolda < 0.01, `la nuts non folda (${pc(nutsFolda)})`);
  const evTeoria = (VALORE.length * (10 + frazione * 10 * callTeoria)) / (VALORE.length + ARIA.length);
  console.log(`    EV OOP ${sol.valori.OOP.toFixed(3)} bb (teoria ${evTeoria.toFixed(3)}), EV IP ${sol.valori.IP.toFixed(3)} bb`);
  verifica(Math.abs(sol.valori.OOP - evTeoria) < 0.1, 'EV di OOP vicino alla teoria');
  verifica(Math.abs(sol.valori.OOP + sol.valori.IP - 10) < 1e-6, 'i valori sommano al piatto');
  controllaSomme(sol, 'gioco ' + idBet);
  controllaBoard(sol, 'gioco ' + idBet);
  return sol;
}

sezione('Turn giocattolo: nuts o aria contro bluff-catcher (il river non conta)');
const g100 = giocoTurn(1);
giocoTurn(0.5);
giocoTurn(1, false);

sezione('Coerenza col river: stesso spot risolto dal turn con il river già dato');
{
  // Con un river fisso il solver del river e il sottoalbero del turn devono dire la stessa cosa:
  // controllo indiretto, l'EV del giocattolo al river (teoria) coincide con quello del turn.
  const r = risolviRiver({
    board: [...BOARD_GIOCO, '2d'], rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 100,
    taglie: { bet: [1], raise: [], allin: false }, maxRilanci: 0, iterazioni: 3000, tempoMax: 5000, obiettivo: 0.05,
  });
  console.log(`  EV OOP: river ${r.valori.OOP.toFixed(3)} bb, turn ${g100.valori.OOP.toFixed(3)} bb`);
  verifica(Math.abs(r.valori.OOP - g100.valori.OOP) < 0.05, 'EV del turn uguale a quello del river');
  const cr = strategiaPerMano({ soluzione: r, percorso: ['bet100'], mie: ['Qs', 'Qh'] }).freq.call;
  const ct = strategiaPerManoStrade({ soluzione: g100, percorso: ['bet100'], mie: ['Qs', 'Qh'] }).freq.call;
  verifica(Math.abs(cr - ct) < 0.05, `QQ chiama uguale (river ${pc(cr)}, turn ${pc(ct)})`);
}

sezione('Albero, id ed etichette, assicura, errori');
{
  const r = strategiaPerManoStrade({ soluzione: g100, percorso: [], mie: ['Ks', 'Kh'] });
  verifica(r.giocatore === 'OOP', 'radice: parla OOP');
  verifica(r.azioni.map((a) => a.id).join(',') === 'check,bet100', 'radice: check, bet100 ' + r.azioni.map((a) => a.id));
  verifica(r.ev && Number.isFinite(r.ev.bet100), 'EV per azione al turn');
  const fuori = strategiaPerManoStrade({ soluzione: g100, percorso: [], mie: ['As', 'Ah'] });
  verifica(fuori.fuoriRange === true, 'mano fuori range segnalata');
  let errore = null;
  try { strategiaPerManoStrade({ soluzione: g100, percorso: ['bet33'], mie: ['Qs', 'Qh'] }); } catch (e) { errore = e; }
  verifica(errore && /non disponibile/.test(errore.message), 'azione inesistente → errore chiaro');
  errore = null;
  try { strategiaPerManoStrade({ soluzione: g100, percorso: ['check', 'check'], mie: ['Qs', 'Qh'] }); } catch (e) { errore = e; }
  verifica(errore && /terminale/.test(errore.message), 'percorso che chiude la strada → errore chiaro');
  const s2 = risolviStrade({
    board: BOARD_GIOCO, rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 100,
    taglie: { turn: { bet: [1], raise: [] }, river: { bet: [], raise: [] }, allin: false }, maxRilanci: 0,
    assicura: { ip: [['Js', 'Jh']] }, iterazioni: 200,
  });
  const jj = strategiaPerManoStrade({ soluzione: s2, percorso: ['bet100'], mie: ['Jh', 'Js'] });
  verifica(!jj.fuoriRange && Math.abs(jj.freq.call + jj.freq.fold - 1) < 1e-4, 'assicura aggiunge la combo richiesta');
  // taglie di default e all-in: con stack corto (≤ 2× piatto) c'è sempre l'all-in
  const corto = risolviStrade({ board: BOARD_GIOCO, rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 18, iterazioni: 20 });
  const ids = strategiaPerManoStrade({ soluzione: corto, percorso: [], mie: ['Ks', 'Kh'] }).azioni.map((a) => a.id).join(',');
  verifica(ids === 'check,bet75,allin', 'stack corto: check, bet75, allin (' + ids + ')');
  const lungo = strategiaPerManoStrade({ soluzione: g100, percorso: [], mie: ['Ks', 'Kh'] });
  verifica(!lungo.azioni.some((a) => a.id === 'allin'), 'stack lungo e allin spento: niente all-in');
  let clonabile = true;
  try { structuredClone(g100.dati); } catch { clonabile = false; }
  verifica(clonabile, 'soluzione.dati è clonabile (structured clone)');
}

// ---------------------------------------------------------------------------
// Range realistici: BTN apre, BB chiama; flop Ks 7d 2c, c-bet 33% chiamata, turn 9h.
// Per il turn i range sono ristretti a mano (le combo che hanno "qualcosa" sul flop).

const BTN = rangeDopo({ tipo: 'rfi', hero: 'BTN' }, 'raise');
const BB = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call');

// Range a combo ristretto: tiene le combo per cui tieni(classificazione) è vero.
function restringi(range, board, tieni) {
  const out = {};
  for (const [m, w] of Object.entries(range)) {
    for (const [a, b] of comboDi(m, board)) {
      if (tieni(classificaMano([a, b], board), a, b)) out[a + b] = w;
    }
  }
  return out;
}
const coppiaOPiu = (k) => k.fatta !== 'niente' && k.fatta !== 'asso_alto';
const progetto = (k) => (k.progetti.colore && k.progetti.colore !== 'backdoor') || (k.progetti.scala && k.progetti.scala !== 'backdoor');
const doppioBackdoor = (k) => k.progetti.colore === 'backdoor' && k.progetti.scala === 'backdoor';
const contaCombo = (r) => Object.values(r).filter((w) => w > 0).length;
const alte = (a, b) => 'AKQJT'.includes(a[0]) && 'AKQJT'.includes(b[0]);

const FLOP = ['Ks', '7d', '2c'];
const TURN = [...FLOP, '9h'];
// dopo la c-bet chiamata: BB ha coppia o progetto (o un asso con backdoor), BTN coppia,
// progetto, carte alte o un asso
const BB_TURN = restringi(BB, FLOP, (k) => coppiaOPiu(k) || progetto(k) || (k.fatta === 'asso_alto' && doppioBackdoor(k)));
const BTN_TURN = restringi(BTN, FLOP, (k, a, b) => coppiaOPiu(k) || progetto(k) || k.fatta === 'asso_alto' || alte(a, b));

sezione(`Spot di turn realistico: BB contro BTN su ${TURN.join('')} (piatto 9.1, stack 95.7)`);
{
  console.log(`  combo nei range: BB ${contaCombo(BB_TURN)}, BTN ${contaCombo(BTN_TURN)}`);
  const sol = risolviStrade({
    board: TURN, rangeOOP: BB_TURN, rangeIP: BTN_TURN, pot: 9.1, stack: 95.7,
    taglie: { turn: { bet: [0.75], raise: [3] }, river: { bet: [0.75], raise: [3] }, allin: true },
    maxRilanci: 1, iterazioni: 1000, tempoMax: 2000, obiettivo: 1,
  });
  const nodi = controllaSomme(sol, 'turn realistico');
  controllaBoard(sol, 'turn realistico');
  console.log(`  combo: OOP ${sol.combo.OOP.length}, IP ${sol.combo.IP.length}; nodi d'azione al turn ${nodi}; istanze ${sol.memoria.istanze}, memoria ${sol.memoria.MB.toFixed(1)} MB`);
  console.log(`  ${sol.iterazioniFatte} iterazioni in ${sol.ms.toFixed(0)} ms (preparazione ${sol.tempi.preparazione.toFixed(0)}, iterazioni ${sol.tempi.iterazioni.toFixed(0)}, misure ${sol.tempi.misure.toFixed(0)}), sfruttabilità ${sol.sfruttabilita.toFixed(3)}% del piatto (esatta, carta per carta)`);
  console.log(`  EV: OOP ${sol.valori.OOP.toFixed(2)} bb, IP ${sol.valori.IP.toFixed(2)} bb`);
  verifica(sol.sfruttabilita <= 1, `sfruttabilità ≤ 1% (${sol.sfruttabilita.toFixed(3)}%)`);
  verifica(sol.ms < 2500, `sotto 2.5 s (${sol.ms.toFixed(0)} ms)`);
  verifica(Math.abs(sol.valori.OOP + sol.valori.IP - 9.1) < 1e-6, 'i valori sommano al piatto');

  const r0 = strategiaPerManoStrade({ soluzione: sol, percorso: [], mie: sol.combo.OOP[0] });
  console.log('  radice OOP:', r0.azioni.map((a) => a.etichetta).join(' | '));
  verifica(r0.azioni.map((a) => a.id).join(',') === 'check,bet75', 'radice: check, bet75');
  const fronte = strategiaPerManoStrade({ soluzione: sol, percorso: ['bet75'], mie: sol.combo.IP[0] });
  console.log('  IP contro bet75:', fronte.azioni.map((a) => a.etichetta).join(' | '));
  verifica(fronte.azioni.map((a) => a.id).join(',') === 'fold,call,raise', 'di fronte alla bet: fold, call, raise');
  const dopoRaise = strategiaPerManoStrade({ soluzione: sol, percorso: ['bet75', 'raise'], mie: sol.combo.OOP[0] });
  verifica(dopoRaise.azioni.map((a) => a.id).join(',') === 'fold,call', 'dopo il raise (maxRilanci 1): fold o call');

  // La mano più forte non folda mai; chi perde contro tutto su ogni river non chiama mai.
  const d = sol.dati;
  const forza = (c) => valuta([...TURN, c[0], c[1]]);
  const forze = d.combo.map((l) => l.map(forza));
  // perdente certa: su ogni river possibile perde contro ogni combo avversaria compatibile
  const mazzo = [];
  for (const r of '23456789TJQKA') for (const s of 'shdc') if (!TURN.includes(r + s)) mazzo.push(r + s);
  function perdeSempre(c, avversari) {
    for (const fiume of mazzo) {
      if (fiume === c[0] || fiume === c[1]) continue;
      const v = valuta([...TURN, fiume, c[0], c[1]]);
      for (const o of avversari) {
        if (o.includes(c[0]) || o.includes(c[1]) || o.includes(fiume)) continue;
        if (v >= valuta([...TURN, fiume, o[0], o[1]])) return false;
      }
    }
    return true;
  }
  let nutsFold = 0, ariaCall = 0, controlliAria = 0;
  for (const nodo of d.nodi) {
    if (nodo.tipo !== AZIONE || nodo.azioni[0].id !== 'fold') continue;
    const g = nodo.giocatore, n = d.combo[g].length;
    const f = forze[g];
    const iMax = f.indexOf(Math.max(...f));
    nutsFold = Math.max(nutsFold, nodo.media[iMax]);
    // candidate: le 15 combo più deboli al turn
    const deboli = Array.from({ length: n }, (_, i) => i).sort((a, b) => f[a] - f[b]).slice(0, 15);
    for (const i of deboli) {
      if (!perdeSempre(d.combo[g][i], d.combo[1 - g])) continue;
      controlliAria++;
      ariaCall = Math.max(ariaCall, nodo.media[n + i]);
    }
  }
  verifica(nutsFold < 0.01, `la mano più forte non folda mai (max ${pc(nutsFold)})`);
  verifica(ariaCall < 0.01, `chi perde su ogni river non chiama mai (max ${pc(ariaCall)} su ${controlliAria} casi)`);

  const stampa = (percorso, mie) => {
    const r = strategiaPerManoStrade({ soluzione: sol, percorso, mie });
    if (r.fuoriRange) return;
    const parti = r.azioni.map((a) => `${a.id} ${pc(r.freq[a.id])} (EV ${r.ev[a.id] === null ? '-' : r.ev[a.id].toFixed(1)})`);
    console.log(`  ${r.giocatore} ${mie.join('')} [${percorso.join(' ') || 'radice'}]: ${parti.join(', ')}`);
  };
  stampa([], ['Kd', '9d']);
  stampa([], ['8s', '6s']);
  stampa(['check'], ['Ah', 'Kh']);
  stampa(['check'], ['Qh', 'Jh']);
  stampa(['bet75'], ['Kc', 'Qc']);
  stampa(['check', 'bet75'], ['7h', '6h']);

  // Worker (simulato in Node) con un board di 4 carte
  const ricevuti = [];
  globalThis.self = { postMessage: (m) => ricevuti.push(m) };
  await import('../src/solver/worker.js');
  self.onmessage({
    data: {
      id: 3, tipo: 'risolvi',
      parametri: { board: BOARD_GIOCO, rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 100, taglie: { turn: { bet: [1], raise: [] }, river: { bet: [], raise: [] }, allin: false }, maxRilanci: 0, tempoMax: 3000, obiettivo: 0.1 },
      richieste: [{ percorso: ['bet100'], mie: ['Qs', 'Qh'] }, { percorso: ['bet33'], mie: ['Qs', 'Qh'] }],
    },
  });
  self.onmessage({ data: { id: 4, tipo: 'chiedi', richieste: [{ percorso: [], mie: ['Js', '8h'] }] } });
  self.onmessage({ data: { id: 5, tipo: 'risolvi', parametri: { board: [...BOARD_GIOCO, '2d'], rangeOOP: RANGE_GIOCO, rangeIP: { QQ: 1 }, pot: 10, stack: 100, taglie: { bet: [1], raise: [], allin: false }, maxRilanci: 0 }, richieste: [{ percorso: ['bet100'], mie: ['Qs', 'Qh'] }] } });
  const [a, b, c] = ricevuti;
  verifica(a && a.id === 3 && a.ok && a.strada === 'turn' && a.risultati.length === 2, 'worker: risposta a "risolvi" col turn');
  verifica(a && Math.abs(a.risultati[0].freq.call - 0.5) < 0.05, 'worker: QQ chiama circa metà');
  verifica(a && a.risultati[1].errore, 'worker: errore per richiesta sbagliata');
  verifica(b && b.id === 4 && b.ok && b.risultati[0].freq.check > 0, 'worker: "chiedi" sull\'ultima soluzione');
  verifica(c && c.ok && c.strada === 'river' && Math.abs(c.risultati[0].freq.call - 0.5) < 0.05, 'worker: col river usa ancora il solver del river');
}

// ---------------------------------------------------------------------------
// Flop realistico (pre-risolto di notte): stessi range, ristretti alle combo con qualcosa
// sul flop o due carte alte; c-bet 33/75, turn e river 75, un rilancio per strada.

const secondiFlop = process.env.STRADE_FLOP_S !== undefined ? Number(process.env.STRADE_FLOP_S) : 90;
if (secondiFlop > 0) {
  sezione(`Spot di flop realistico: BB contro BTN su ${FLOP.join('')} (piatto 5.5, stack 97.5, ${secondiFlop} s)`);
  const tieniFlop = (k, a, b) => coppiaOPiu(k) || progetto(k) || doppioBackdoor(k) || k.fatta === 'asso_alto' || alte(a, b);
  const bbFlop = restringi(BB, FLOP, tieniFlop);
  const btnFlop = restringi(BTN, FLOP, tieniFlop);
  console.log(`  combo nei range: BB ${contaCombo(bbFlop)}, BTN ${contaCombo(btnFlop)}`);
  const sol = risolviStrade({
    board: FLOP, rangeOOP: bbFlop, rangeIP: btnFlop, pot: 5.5, stack: 97.5,
    iterazioni: 1e6, tempoMax: secondiFlop * 1000, obiettivo: 1,
    log: (x) => console.log(`    iterazione ${x.iterazione}: sfruttabilità ${x.sfruttabilita.toFixed(2)}% ${x.esatta ? '(esatta)' : '(river a gruppi)'} a ${(x.ms / 1000).toFixed(1)} s`),
  });
  controllaSomme(sol, 'flop realistico');
  controllaBoard(sol, 'flop realistico');
  console.log(`  combo: OOP ${sol.combo.OOP.length}, IP ${sol.combo.IP.length}; istanze ${sol.memoria.istanze}, template ${sol.memoria.template}, memoria ${sol.memoria.MB.toFixed(0)} MB (rss ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB)`);
  console.log(`  ${sol.iterazioniFatte} iterazioni (${sol.campionamento.turn} carte del turn per iterazione) in ${(sol.ms / 1000).toFixed(1)} s (preparazione ${(sol.tempi.preparazione / 1000).toFixed(1)}, iterazioni ${(sol.tempi.iterazioni / 1000).toFixed(1)}, misure ${(sol.tempi.misure / 1000).toFixed(1)}), sfruttabilità esatta ${sol.sfruttabilita.toFixed(3)}% del piatto`);
  verifica(sol.ms < secondiFlop * 1000 * 1.25 + 5000, `rispetta più o meno tempoMax (${(sol.ms / 1000).toFixed(1)} s)`);
  verifica(Number.isFinite(sol.sfruttabilita), 'sfruttabilità misurata');

  const r0 = strategiaPerManoStrade({ soluzione: sol, percorso: [], mie: sol.combo.OOP[0] });
  verifica(r0.azioni.map((a) => a.id).join(',') === 'check,bet33,bet75', 'radice del flop: check, bet33, bet75');

  const estratto = estraiPrimaStrada(sol);
  const testo = JSON.stringify(estratto);
  console.log(`  estratto: ${Object.keys(estratto.nodi).length} nodi (${Object.keys(estratto.nodi).map((k) => k || 'radice').join(' | ')}), ${(testo.length / 1024).toFixed(0)} KB di JSON`);
  const letto = JSON.parse(testo);
  verifica(letto.board.join('') === FLOP.join(''), 'estratto: board');
  let scarto = 0, confronti = 0, mancanti = 0;
  for (const chiave of Object.keys(letto.nodi)) {
    const percorso = chiave ? chiave.split(',') : [];
    const g = letto.nodi[chiave].giocatore === 'OOP' ? 0 : 1;
    for (const c of sol.combo[g === 0 ? 'OOP' : 'IP']) {
      const da = strategiaDaEstratto(letto, percorso, c);
      if (da.fuoriRange) { mancanti++; continue; }
      const vero = strategiaPerManoStrade({ soluzione: sol, percorso, mie: c });
      for (const a of vero.azioni) { scarto = Math.max(scarto, Math.abs(vero.freq[a.id] - da.freq[a.id])); confronti++; }
      if (da.azioni.map((a) => a.etichetta).join('|') !== vero.azioni.map((a) => a.etichetta).join('|')) scarto = Infinity;
    }
  }
  console.log(`  estratto ↔ soluzione: ${confronti} frequenze confrontate, scarto max ${scarto.toFixed(4)}, ${mancanti} (combo, nodo) escluse perché non ci arrivano`);
  verifica(confronti > 0 && scarto <= 0.0006, `strategiaDaEstratto dà le stesse frequenze (scarto ${scarto})`);
  const qq = strategiaDaEstratto(letto, ['bet33'], 'QQ');
  verifica(!qq || qq.fuoriRange || Math.abs(qq.freq.fold + qq.freq.call + (qq.freq.raise || 0) - 1) < 0.01, 'estratto: mano a 169');
  let errore = null;
  try { strategiaDaEstratto(letto, ['bet50'], ['As', 'Ah']); } catch (e) { errore = e; }
  verifica(errore && /non presente/.test(errore.message), 'estratto: nodo inesistente → errore chiaro');
  const stampa = (percorso, mie) => {
    const r = strategiaDaEstratto(letto, percorso, mie);
    if (r.fuoriRange) return;
    console.log(`  ${r.giocatore} ${mie.join('')} [${percorso.join(' ') || 'radice'}]: ${r.azioni.map((a) => `${a.id} ${pc(r.freq[a.id])}`).join(', ')}`);
  };
  stampa([], ['Kd', '9d']);
  stampa(['check'], ['Ah', 'Kh']);
  stampa(['check'], ['Qh', 'Jh']);
  stampa(['check'], ['5s', '4s']);
  stampa(['check', 'bet33'], ['7h', '6h']);
}

console.log(`\n${ok} verifiche passate, ${ko} fallite`);
if (ko) process.exit(1);
