// Controllo qualità del postflop: coerenza dei numeri, buon senso poker, spiegazioni,
// simulazione della mano completa, tempi del solver. Uso: node test/qualita-postflop.test.mjs
// (QUALITA_COMPLETA=1 per i lotti grandi e 30+ spot del solver al turn).
import { generaSpotPostflop, generaSpotMultiway, campoStack } from '../src/postflop/spot.js';
import { strategiaPostflop, analizzaMano, restringiRange, rangePerCombo, texture } from '../src/postflop/strategia.js';
import { strategiaMultiway } from '../src/postflop/multiway.js';
import { MAX_RILANCI } from '../src/postflop/misure.js';
import { nuovaMano, avanza, agisciHero, riepilogo } from '../src/mano/simula.js';
import { rangeDopo, taglie } from '../src/motore/range.js';
import { comboDi } from '../src/motore/carte.js';
import { valuta } from '../src/motore/valuta.js';
import { parametri, percorsoDa } from '../src/allenamento/solver.js';

const COMPLETA = !!process.env.QUALITA_COMPLETA;
let passati = 0, falliti = 0;
function controlla(cond, msg) {
  if (cond) passati++;
  else { falliti++; console.log('  FALLITO: ' + msg); }
}
function rngSeme(seme) {
  let a = seme >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pc = (x) => (100 * x).toFixed(1) + '%';
const STACK = [40, 60, 100, 150];
// importi in bb con al massimo un decimale
const bbOk = (s) => { const re = /(\d+(?:\.\d+)?)bb/g; let m; while ((m = re.exec(s))) if (/\.\d\d/.test(m[1])) return false; return true; };

// ---------------------------------------------------------------------------
console.log('1) Coerenza dei numeri sugli spot generati');
function difettiSpot(sp, multi, rng) {
  const out = [];
  const sit = sp.sit;
  const st = multi ? strategiaMultiway(sit, { veloce: true, rng }) : strategiaPostflop(sit, { veloce: true, rng });
  const ids = st.azioni.map((a) => a.id);
  const somma = Object.values(st.freq).reduce((a, b) => a + b, 0);
  if (Math.abs(somma - 1) > 1e-6) out.push('somma ' + somma);
  if (Object.keys(st.freq).sort().join() !== ids.slice().sort().join()) out.push('chiavi freq ' + ids.join());
  if (Object.values(st.freq).some((f) => !(f >= 0 && f <= 1))) out.push('freq fuori da 0..1');
  const heroBet = sit.daPagare > 0 ? sit.puntataVillain - sit.daPagare : 0;
  const tetto = sit.stack + heroBet;
  if (sit.daPagare > 0) {
    if (ids.includes('check')) out.push('check con una puntata da pagare');
    if (!ids.includes('fold') || !ids.includes('call')) out.push('manca fold o call');
    if ((sit.rilanci || 0) >= MAX_RILANCI && ids.some((x) => x === 'raise' || x === 'allin')) out.push('rilancio oltre MAX_RILANCI');
  } else if (ids.includes('fold') || ids.includes('call')) out.push('fold/call senza puntata');
  for (const a of st.azioni) {
    if (!(a.importo >= 0)) out.push('importo non numerico ' + a.id);
    if (a.importo > tetto + 0.051) out.push('importo oltre lo stack ' + a.etichetta);
    if (/^bet/.test(a.id) && a.importo >= tetto - 1e-9) out.push('puntata uguale allo stack ' + a.etichetta);
    if (a.id === 'allin' && Math.abs(a.importo - tetto) > 0.051) out.push('all-in diverso dallo stack ' + a.etichetta + ' / ' + tetto);
    if (a.id === 'raise') {
      const m = /a (\d+(?:\.\d)?)bb/.exec(a.etichetta);
      if (!(a.importo > sit.puntataVillain) || !m || Math.abs(Number(m[1]) - a.importo) > 1e-9) out.push('rilancio ' + a.etichetta + ' / ' + a.importo);
    }
    if (a.id === 'call') {
      const m = /(\d+(?:\.\d)?)bb/.exec(a.etichetta);
      if (!m || Math.abs(Number(m[1]) - Math.min(sit.daPagare, sit.stack)) > 0.051) out.push('call ' + a.etichetta + ' / ' + sit.daPagare);
    }
    if (!bbOk(a.etichetta)) out.push('etichetta con 2 decimali ' + a.etichetta);
  }
  const testi = [st.spiegazione, sp.descrizione, ...(sp.storia || [])].join(' | ');
  if (/NaN|undefined|null|Infinity|\[object/.test(testi)) out.push('testo rotto ' + testi.slice(0, 200));
  if (!bbOk(sp.descrizione)) out.push('descrizione con 2 decimali');
  if (!multi && Array.isArray(sit.azioniStrada)) {
    // pot = potInizio + 2 * quanto ha messo l'eroe, stack = stackInizio - quanto ha messo, rilanci contati giusti
    const ultimo = (pos) => ([...sit.azioniStrada].reverse().find((a) => a.pos === pos) || { importo: 0 }).importo;
    const invH = ultimo(sit.heroPos), invV = ultimo(sit.villainPos);
    if (Math.abs(sit.pot - (sit.potInizio + 2 * invH)) > 0.02) out.push('pot incoerente');
    if (Math.abs(sit.stack - (sit.stackInizio - invH)) > 0.02) out.push('stack incoerente');
    if (Math.abs(sit.daPagare - (invV - invH)) > 0.02) out.push('daPagare incoerente');
    let max = 0, r = 0;
    for (const a of sit.azioniStrada) if (a.importo > max + 1e-9) { if (max > 0) r++; max = a.importo; }
    if (r !== (sit.rilanci || 0)) out.push('rilanci ' + r + ' vs ' + sit.rilanci);
  }
  return out;
}
{
  const rng = rngSeme(7);
  const N = COMPLETA ? 1600 : 360;
  const difetti = {};
  let n = 0, nMW = 0, nRil = 0, filtroRil = 0, filtroRilOk = 0;
  for (let i = 0; i < N; i++) {
    const f = { stack: STACK[i % 4] };
    if (i % 7 === 1) f.rilancio = true;
    if (i % 3 === 0) f.strada = ['flop', 'turn', 'river'][(i / 3) % 3 | 0];
    if (i % 5 === 0) f.tipoPiatto = '3bet';
    if (i % 11 === 0) f.inPosizione = i % 2 === 0;
    if (i % 13 === 0) f.ruolo = 'difensore';
    const sp = generaSpotPostflop(rng, f);
    if (f.rilancio) { filtroRil++; if (sp.sit.daPagare > 0 && sp.sit.rilanci >= 1) filtroRilOk++; }
    if (sp.sit.rilanci >= 1 && sp.sit.daPagare > 0) nRil++;
    if (sp.stackIniziale !== f.stack || (f.strada && sp.strada !== f.strada)) (difetti['filtro ignorato'] = (difetti['filtro ignorato'] || 0) + 1);
    for (const d of difettiSpot(sp, false, rng)) difetti[d.split(' ').slice(0, 3).join(' ')] = (difetti[d.split(' ').slice(0, 3).join(' ')] || 0) + 1;
    n++;
    if (i % 3 === 0) {
      const m = generaSpotMultiway(rng, { stack: STACK[(i / 3) % 4 | 0], ...(i % 2 ? { tipoPiatto: '3bet' } : {}), ...(i % 9 === 0 ? { strada: 'river' } : {}) });
      for (const d of difettiSpot(m, true, rng)) difetti['MW ' + d.split(' ').slice(0, 3).join(' ')] = (difetti['MW ' + d.split(' ').slice(0, 3).join(' ')] || 0) + 1;
      nMW++;
    }
  }
  console.log(`   ${n} spot testa a testa (${nRil} di fronte a un rilancio), ${nMW} multiway; difetti: ${JSON.stringify(difetti)}`);
  controlla(!Object.keys(difetti).length, 'difetti negli spot: ' + JSON.stringify(difetti));
  controlla(filtroRilOk === filtroRil, `filtro rilancio rispettato ${filtroRilOk}/${filtroRil}`);
}

// ---------------------------------------------------------------------------
console.log('2) Filtro rilancio: sempre rispettato e veloce, anche al river e a 40bb');
{
  const rng = rngSeme(11);
  let ok = 0, n = 0, tre = 0;
  const t0 = Date.now();
  for (const strada of ['flop', 'turn', 'river']) {
    for (const S of [40, 100, 150]) {
      for (let k = 0; k < 4; k++) {
        const sp = generaSpotPostflop(rng, { strada, stack: S, rilancio: true });
        n++;
        if (sp.strada === strada && sp.sit.daPagare > 0 && sp.sit.rilanci >= 1) ok++;
        if (sp.sit.rilanci >= 2) tre++;
      }
    }
  }
  const ms = (Date.now() - t0) / n;
  console.log(`   ${ok}/${n} spot di fronte a un rilancio (${tre} a una 3bet), ${ms.toFixed(0)} ms a spot`);
  controlla(ok === n, `filtro rilancio: ${ok}/${n}`);
  controlla(ms < 800, `filtro rilancio troppo lento: ${ms.toFixed(0)} ms a spot`);
}

// ---------------------------------------------------------------------------
console.log('3) Preflop della profondità giusta (range e taglie di range.js per lo stack)');
{
  const rng = rngSeme(3);
  controlla(JSON.stringify(campoStack(100)) === '{}' && campoStack(40).stack === 40 && campoStack(50).stack === 40 && campoStack(200).stack === 150, 'campoStack');
  for (const S of [40, 60, 150]) {
    const T = taglie(S);
    let ok = 0, n = 0;
    for (let k = 0; k < 6; k++) {
      const sp = generaSpotPostflop(rng, { stack: S, strada: 'flop', tipoPiatto: 'singolo' });
      const apre = sp.descrizione.match(/apre a ([\d.]+)bb/);
      n++;
      if (apre && [T.open, T.openSB].includes(Number(apre[1]))) ok++;
    }
    controlla(ok === n, `${S}bb: apertura con la taglia di ${S}bb (${ok}/${n})`);
    const s3 = generaSpotPostflop(rng, { stack: S, strada: 'flop', tipoPiatto: '3bet' });
    const tre = Number((s3.descrizione.match(/3bet a ([\d.]+)bb/) || [])[1]);
    controlla([T.treBetIP, T.treBetOOP, T.treBetBBvsSB].includes(tre), `${S}bb: 3bet a ${tre}bb è una taglia di ${S}bb`);
    controlla(Math.abs(s3.sit.stackInizio - (S - tre)) < 0.01, `${S}bb: stack al flop del 3bet pot ${s3.sit.stackInizio}`);
  }
}

// ---------------------------------------------------------------------------
console.log('4) Buon senso poker (frequenze del range intero, strategia veloce)');
function perRange(sit, multi, cb) {
  const tot = {}; let W = 0;
  for (const m in sit.rangeHero) {
    const w = sit.rangeHero[m];
    if (!(w > 0)) continue;
    for (const c of comboDi(m, sit.board)) {
      const s = multi ? strategiaMultiway({ ...sit, mie: c }, { veloce: true }) : strategiaPostflop({ ...sit, mie: c }, { veloce: true });
      for (const k in s.freq) tot[k] = (tot[k] || 0) + w * s.freq[k];
      W += w;
      if (cb) cb(c, s, w);
    }
  }
  for (const k in tot) tot[k] /= W;
  return tot;
}
function valoreNuts(board) {
  let best = -1;
  const mazzo = [];
  for (const r of '23456789TJQKA') for (const s of 'shdc') if (!board.includes(r + s)) mazzo.push(r + s);
  for (let i = 0; i < mazzo.length; i++) for (let j = i + 1; j < mazzo.length; j++) best = Math.max(best, valuta([...board, mazzo[i], mazzo[j]]));
  return best;
}
{
  const rng = rngSeme(21);
  const G = {};
  const gruppo = (k) => (G[k] = G[k] || { n: 0, W: 0, fold: 0, contW: 0, contEq: 0, nutsFoldMax: 0, nutsW: 0, ariaW: 0, ariaCall: 0 });
  const risposta = (sit, k) => {
    const g = gruppo(k); g.n++;
    const vN = valoreNuts(sit.board);
    perRange(sit, false, (c, s, w) => {
      const h = analizzaMano(c, sit.board);
      const f = s.freq.fold || 0;
      g.W += w; g.fold += w * f; g.contW += w * (1 - f); g.contEq += w * (1 - f) * h.eq;
      if (valuta([...sit.board, ...c]) === vN) { g.nutsW += w; g.nutsFoldMax = Math.max(g.nutsFoldMax, f); }
      if (h.v < 0.1 && h.d < 0.03) { g.ariaW += w; g.ariaCall += w * (s.freq.call || 0); }
    });
  };
  const M = COMPLETA ? 14 : 6;
  for (const strada of ['flop', 'turn', 'river']) {
    for (let t = 0, presi = 0; t < 300 && presi < M; t++) {
      const sp = generaSpotPostflop(rng, { strada, stack: STACK[t % 4] });
      if (!(sp.sit.daPagare > 0) || sp.sit.rilanci >= 1) continue;
      presi++; risposta(sp.sit, 'puntata');
    }
    for (let t = 0, presi = 0; t < 300 && presi < M; t++) {
      const sp = generaSpotPostflop(rng, { strada, stack: STACK[t % 4], rilancio: true });
      if (!(sp.sit.daPagare > 0 && sp.sit.rilanci >= 1)) continue;
      presi++; risposta(sp.sit, sp.sit.rilanci >= 2 ? '3bet' : 'rilancio');
    }
  }
  for (const k of Object.keys(G)) {
    const g = G[k];
    console.log(`   contro ${k.padEnd(8)} ${String(g.n).padStart(2)} spot: fold ${pc(g.fold / g.W)}, equity media di chi continua ${pc(g.contEq / g.contW)}, nuts fold max ${pc(g.nutsFoldMax)}, aria che chiama ${g.ariaW ? pc(g.ariaCall / g.ariaW) : '-'}`);
    controlla(g.nutsFoldMax < 0.01, `contro ${k}: le nuts foldano (${pc(g.nutsFoldMax)})`);
    if (k !== 'puntata' && g.ariaW) controlla(g.ariaCall / g.ariaW < 0.05, `contro ${k}: l'aria chiama ${pc(g.ariaCall / g.ariaW)}`);
  }
  controlla(G.rilancio && G.puntata && G.rilancio.contEq / G.rilancio.contW > G.puntata.contEq / G.puntata.contW + 0.05,
    'contro un rilancio il range che continua deve essere più forte che contro una puntata');
  controlla(G.rilancio && G.puntata && G.rilancio.fold / G.rilancio.W > G.puntata.fold / G.puntata.W, 'contro un rilancio si folda più che contro una puntata');
}
{
  // aria pura contro puntate grandi al river (overbet e all-in): fold quasi sempre
  const BTN = rangeDopo({ tipo: 'rfi', hero: 'BTN' }, 'raise');
  const BB = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call');
  const board = ['As', 'Kd', '8c', '4h', '2s'];
  for (const [nome, daPagare, stack] of [['overbet 125%', 25, 70], ['all-in', 45, 45], ['puntata 75%', 15, 70]]) {
    const sit = { board, strada: 'river', pot: 20, stack, daPagare, puntataVillain: daPagare, ruolo: 'difensore', inPosizione: false, rangeHero: BB, rangeVillain: BTN, tipoPiatto: 'singolo', rilanci: 0 };
    let W = 0, fold = 0;
    perRange(sit, false, (c, s, w) => { const h = analizzaMano(c, board); if (h.v < 0.1) { W += w; fold += w * s.freq.fold; } });
    console.log(`   aria del BB contro ${nome} al river: fold ${pc(fold / W)}`);
    controlla(fold / W > 0.97, `aria contro ${nome}: fold solo ${pc(fold / W)}`);
  }
  // l'overbet è polarizzato (turn e river): quasi niente mani medie
  let over = 0, medie = 0, forti = 0;
  for (const b of [['Ks', '7d', '2c', '9h'], ['Ks', '7d', '2c', '9h', '4s'], ['Qh', 'Jd', '5c', '3s', '8d']]) {
    const sit = { board: b, strada: b.length === 4 ? 'turn' : 'river', pot: 20, stack: 80, daPagare: 0, puntataVillain: 0, ruolo: 'aggressore', inPosizione: true, rangeHero: BTN, rangeVillain: BB, tipoPiatto: 'singolo' };
    perRange(sit, false, (c, s, w) => { const o = (s.freq.bet125 || 0) * w; if (!o) return; const v = analizzaMano(c, b).v; over += o; if (v >= 0.8) forti += o; else if (v >= 0.3) medie += o; });
  }
  console.log(`   overbet del BTN: forti ${pc(forti / over)}, medie ${pc(medie / over)}, bluff e progetti ${pc(1 - (forti + medie) / over)}`);
  controlla(over > 0 && medie / over < 0.15 && forti / over > 0.3, 'overbet polarizzato');
}
{
  const rng = rngSeme(31);
  // c-bet IP al flop per stack, multiway contro testa a testa, 50% nei 3bet pot, all-in a 40bb
  const cbet = {};
  for (const S of [40, 100, 150]) {
    let tot = 0, n = 0;
    for (let t = 0; t < 200 && n < (COMPLETA ? 10 : 4); t++) {
      const sp = generaSpotPostflop(rng, { strada: 'flop', ruolo: 'aggressore', inPosizione: true, tipoPiatto: 'singolo', stack: S });
      if (sp.sit.daPagare > 0 || !sp.sit.azioniStrada.every((a) => a.id === 'check')) continue;
      tot += 1 - perRange(sp.sit, false).check; n++;
    }
    cbet[S] = tot / n;
  }
  let mw = 0, nmw = 0;
  for (let t = 0; t < 200 && nmw < (COMPLETA ? 10 : 4); t++) {
    const sp = generaSpotMultiway(rng, { strada: 'flop', ruolo: 'aggressore', tipoPiatto: 'singolo' });
    if (sp.sit.daPagare > 0) continue;
    mw += 1 - perRange(sp.sit, true).check; nmw++;
  }
  mw /= nmw;
  console.log(`   c-bet IP al flop: 40bb ${pc(cbet[40])}, 100bb ${pc(cbet[100])}, 150bb ${pc(cbet[150])}; c-bet dell'aggressore a tre ${pc(mw)}`);
  controlla(mw < cbet[100] - 0.25, 'nei piatti a tre si punta molto meno');
  controlla(cbet[100] > 0.45 && cbet[100] < 0.95, 'c-bet IP credibile');
  let b50 = 0, n50 = 0, allin40 = 0, allin100 = 0;
  for (let t = 0; t < 6; t++) {
    const s3 = generaSpotPostflop(rng, { strada: t % 2 ? 'turn' : 'river', tipoPiatto: '3bet', stack: 100 });
    if (!(s3.sit.daPagare > 0)) { const f = perRange(s3.sit, false); b50 += f.bet50 || 0; n50++; allin100 += f.allin || 0; }
    const s4 = generaSpotPostflop(rng, { strada: t % 2 ? 'turn' : 'river', tipoPiatto: '3bet', stack: 40 });
    if (!(s4.sit.daPagare > 0)) allin40 += perRange(s4.sit, false).allin || 0;
  }
  console.log(`   3bet pot turn/river: puntata 50% ${pc(b50 / Math.max(1, n50))} a 100bb; all-in a 40bb ${pc(allin40 / 6)} contro ${pc(allin100 / 6)} a 100bb`);
  controlla(b50 > 0, 'la puntata del 50% compare nei 3bet pot');
  controlla(allin40 > allin100 + 0.05, 'a 40bb si va all-in di più');
}
{
  // SPR basso: chi chiama un all-in realizza tutta l'equity, quindi chiama almeno quanto con stack profondi
  const BTN = rangeDopo({ tipo: 'rfi', hero: 'BTN' }, 'raise');
  const BB = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call');
  const base = { board: ['Kh', '7h', '2c'], strada: 'flop', pot: 15, daPagare: 30, puntataVillain: 30, ruolo: 'difensore', inPosizione: false, rangeHero: BB, rangeVillain: BTN, tipoPiatto: 'singolo', rilanci: 0 };
  const allin = perRange({ ...base, stack: 30 }, false).call;
  const profondo = perRange({ ...base, stack: 150 }, false).call;
  console.log(`   call contro una puntata di 2 piatti al flop: ${pc(allin)} se è all-in, ${pc(profondo)} con 120bb dietro`);
  controlla(allin > profondo, 'contro un all-in si chiama di più (equity realizzata tutta)');
}

// ---------------------------------------------------------------------------
console.log('5) Spiegazioni coerenti con le frequenze (modalità precisa)');
{
  const rng = rngSeme(5);
  const verbi = { check: /check/, bet: /punt|bluff|overbet/, allin: /all-in/, fold: /lascia/, call: /chiam/, raise: /rilancia/ };
  const errori = [];
  const N = COMPLETA ? 300 : 90;
  for (let i = 0; i < N; i++) {
    const f = { stack: STACK[i % 4] };
    if (i % 3 === 0) f.strada = ['flop', 'turn', 'river'][(i / 3) % 3 | 0];
    if (i % 5 === 0) f.rilancio = true;
    if (i % 4 === 1) f.tipoPiatto = '3bet';
    const multi = i % 4 === 3;
    const sp = multi ? generaSpotMultiway(rng, { stack: f.stack }) : generaSpotPostflop(rng, f);
    const st = multi ? strategiaMultiway(sp.sit, { rng }) : strategiaPostflop(sp.sit, { rng });
    const ord = Object.entries(st.freq).sort((a, b) => b[1] - a[1]);
    const top = ord[0][0];
    const corpo = (st.spiegazione.split('Con ')[1] || '').split(' È uno spot')[0];
    const cl = /^bet/.test(top) ? 'bet' : top;
    const e = [];
    if (!verbi[cl].test(corpo)) e.push('non nomina ' + top);
    if (cl === 'bet' && /: check|fai check|arrenditi|meglio check/.test(corpo)) e.push('dice check ma punta');
    if (top === 'check' && /(^|: )(punta|bluffa|fai un overbet|vai all-in)/.test(corpo)) e.push('dice punta ma check');
    if (top === 'fold' && /: chiama|: rilancia/.test(corpo)) e.push('dice chiama ma folda');
    if (top === 'bet50' && !/metà piatto/.test(st.spiegazione)) e.push('50% senza "metà piatto"');
    if (top === 'bet125' && !/overbet/i.test(st.spiegazione)) e.push('overbet senza nome');
    if (ord[1] && ord[1][1] >= 0.2 && !/spot misto/.test(st.spiegazione)) e.push('spot misto non detto');
    if (/NaN|undefined|null/.test(st.spiegazione)) e.push('testo rotto');
    if (/ e' | perche | piu | puo /.test(st.spiegazione)) e.push('accenti finti');
    if (e.length) errori.push(e.join(', ') + ': ' + JSON.stringify(st.freq) + ' | ' + st.spiegazione.slice(0, 160));
  }
  for (const e of errori.slice(0, 5)) console.log('   ' + e);
  controlla(!errori.length, `spiegazioni incoerenti: ${errori.length}/${N}`);
}

// ---------------------------------------------------------------------------
console.log('6) Mano completa: soldi conservati a ogni passo, preflop dello stack giusto, aderenza');
{
  const rng = rngSeme(9);
  const difetti = {};
  const d = (k) => (difetti[k] = (difetti[k] || 0) + 1);
  const alFlop = { 0: 0, 2: 0, 3: 0, 4: 0 };
  let aderGTO = 0, nGTO = 0, vs4bet40 = 0, spotSenzaStack = 0;
  const N = COMPLETA ? 3000 : 800;
  for (let m = 0; m < N; m++) {
    const S = STACK[m % 4];
    const gto = m % 3 === 0;
    const stato = nuovaMano({ rng, stack: S });
    for (let passo = 0; passo < 80 && !stato.esito; passo++) {
      let r;
      try { r = avanza(stato); } catch (e) { d('avanza: ' + e.message); break; }
      const tot = stato.giocatori.reduce((s, g) => s + g.stack + (stato.esito ? 0 : g.investito), 0);
      if (Math.abs(tot - 6 * S) > 0.011) d('soldi non conservati');
      if (stato.giocatori.some((g) => g.stack < -1e-9)) d('stack negativo');
      if (r.tipo === 'fine') break;
      const ids = r.azioni.map((a) => a.id);
      if (Math.abs(Object.values(r.freqGTO).reduce((a, b) => a + b, 0) - 1) > 1e-6) d('freq non sommano a 1');
      if (/NaN|undefined/.test([r.spiegazione, ...r.azioni.map((a) => a.etichetta)].join(' '))) d('testo rotto');
      if (r.fase === 'preflop') {
        if ((S === 100) !== (r.spot.stack === undefined) || (S !== 100 && r.spot.stack !== S)) spotSenzaStack++;
        if (S === 40 && r.spot.tipo === 'vs4bet') { vs4bet40++; if (ids.includes('raise')) d('raise contro la 4bet all-in a 40bb'); }
      } else {
        if (r.sit.daPagare > 0 && ids.includes('check')) d('check con puntata da pagare');
        if (r.sit.daPagare > 0 && r.sit.rilanci >= MAX_RILANCI && (ids.includes('raise') || ids.includes('allin'))) d('rilancio oltre MAX_RILANCI');
        const hero = r.tavolo.find((g) => g.eHero);
        if (stato.attesa.azioni.some((a) => a.importo > hero.stack + hero.puntataStrada + 0.051)) d('importo oltre lo stack');
      }
      let scelta = ids.reduce((b, x) => (r.freqGTO[x] > r.freqGTO[b] ? x : b), ids[0]);
      if (!gto) {
        let x = rng(); for (const id of ids) { x -= r.freqGTO[id]; if (x < 0) { scelta = id; break; } }
        if (rng() < 0.15) scelta = ids[Math.floor(rng() * ids.length)];
      }
      agisciHero(stato, scelta);
    }
    if (!stato.esito) { d('mano non finita'); continue; }
    if (Math.abs(stato.giocatori.reduce((s, g) => s + g.stack, 0) - 6 * S) > 0.011) d('soldi finali sbagliati');
    alFlop[stato.esito.giocatoriAlFlop]++;
    for (const a of stato.avvisi) if (/stack diversi|spot mancante/.test(a)) d('avviso: ' + a.slice(0, 40));
    const rp = riepilogo(stato);
    if (gto && rp.aderenza !== null) { aderGTO += rp.aderenza; nGTO++; }
  }
  const flop = alFlop[2] + alFlop[3] + alFlop[4];
  console.log(`   ${N} mani: al flop ${flop} (2: ${alFlop[2]}, 3: ${alFlop[3]}, 4: ${alFlop[4]}), aderenza eroe GTO ${(aderGTO / nGTO).toFixed(4)}, vs4bet a 40bb ${vs4bet40}; difetti ${JSON.stringify(difetti)}`);
  controlla(!Object.keys(difetti).length, 'difetti nella mano completa: ' + JSON.stringify(difetti));
  controlla(spotSenzaStack === 0, `spot preflop senza lo stack della mano: ${spotSenzaStack}`);
  controlla(aderGTO / nGTO > 0.999, `aderenza dell'eroe GTO ${aderGTO / nGTO}`);
  controlla(alFlop[2] / flop > 0.6 && alFlop[3] > 0, 'distribuzione dei giocatori al flop');
}

// ---------------------------------------------------------------------------
console.log('6b) River testa a testa: rilanci bilanciati, difesa contro i rilanci vicina alla MDF');
{
  // Spot veri (range di inizio river dai generatori), poi col modello: OOP check, IP punta, OOP
  // check-raise, IP risponde. Range ristretti come nell'app, pesi per combo.
  const rng = rngSeme(41);
  const codici = (board) => board.map((c) => c);
  const lista = (range, board) => {
    const pc = rangePerCombo(range);
    const out = [];
    for (const m in range) {
      if (!(range[m] > 0) && !pc) continue;
      for (const c of comboDi(m, board)) {
        const w = pc ? pc[c[0] + c[1]] || 0 : range[m];
        if (w > 0) out.push({ c, w, r: valuta([...codici(board), ...c]) });
      }
    }
    if (pc) { // combo di mani sparite dal range per mano
      const viste = new Set(out.map((x) => x.c[0] + x.c[1]));
      for (const k in pc) if (!viste.has(k) && pc[k] > 0 && !board.includes(k.slice(0, 2)) && !board.includes(k.slice(2))) out.push({ c: [k.slice(0, 2), k.slice(2)], w: pc[k], r: valuta([...board, k.slice(0, 2), k.slice(2)]) });
    }
    return out;
  };
  const eqContro = (x, L) => {
    let W = 0, V = 0;
    for (const y of L) {
      if (y.c.includes(x.c[0]) || y.c.includes(x.c[1])) continue;
      W += y.w; V += y.w * (x.r > y.r ? 1 : x.r === y.r ? 0.5 : 0);
    }
    return W > 0 ? V / W : 0.5;
  };
  const acc = {};
  const A = (k) => (acc[k] = acc[k] || { ril: 0, bluff: 0, W: 0, fold: 0, Wr: 0, mdf: 0, n: 0, ariaW: 0, ariaCall: 0, nutsW: 0, nutsFold: 0, utile: 0 });
  let spot = 0;
  for (let t = 0; t < 400 && spot < (COMPLETA ? 30 : 10); t++) {
    const sp = generaSpotPostflop(rng, { strada: 'river', inPosizione: false, stack: [60, 100, 150][t % 3] });
    const s0 = sp.sit;
    if (s0.daPagare > 0 || s0.azioniStrada.length) continue;
    const { board, pot: P, stack: S } = s0;
    const ip = { pos: s0.villainPos, ruolo: s0.ruolo === 'aggressore' ? 'difensore' : 'aggressore' };
    const base = { board, strada: 'river', tipoPiatto: s0.tipoPiatto, potInizio: P, stackInizio: S };
    for (const [bet, f] of [['bet33', 0.33], ['bet75', 0.75]]) {
      const B = Math.round(f * P * 10) / 10, T = Math.round(3 * B * 10) / 10;
      if (T >= S || (bet === 'bet33' && texture(board).bagnato) || (bet === 'bet33' && s0.tipoPiatto === '3bet')) continue;
      const az = [{ pos: s0.heroPos, id: 'check', importo: 0 }];
      const sO0 = { ...base, pot: P, stack: S, daPagare: 0, puntataVillain: 0, rilanci: 0, ruolo: s0.ruolo, inPosizione: false, rangeHero: s0.rangeHero, rangeVillain: s0.rangeVillain, heroPos: s0.heroPos, villainPos: s0.villainPos, azioniStrada: [] };
      const RO1 = restringiRange(s0.rangeHeroInizio || s0.rangeHero, board, sO0, 'check');
      const sI1 = { ...base, pot: P, stack: S, daPagare: 0, puntataVillain: 0, rilanci: 0, ruolo: ip.ruolo, inPosizione: true, rangeHero: s0.rangeVillain, rangeVillain: RO1, heroPos: ip.pos, villainPos: s0.heroPos, azioniStrada: az };
      const RI1 = restringiRange(s0.rangeVillain, board, sI1, bet);
      const azB = [...az, { pos: ip.pos, id: bet, importo: B }];
      const sO2 = { ...sO0, daPagare: B, puntataVillain: B, rangeHero: RO1, rangeVillain: RI1, azioniStrada: azB };
      const RO2 = restringiRange(RO1, board, sO2, 'raise');
      const sI3 = { ...sI1, pot: P + 2 * B, stack: S - B, daPagare: T - B, puntataVillain: T, rilanci: 1, rangeHero: RI1, rangeVillain: RO2, azioniStrada: [...azB, { pos: s0.heroPos, id: 'raise', importo: T }] };
      const lO1 = lista(RO1, board), lI1 = lista(RI1, board), lO2 = lista(RO2, board);
      if (!lO2.length || !lI1.length) continue;
      const g = A(bet);
      // risposta di IP al rilancio
      const maxRil = Math.max(...lO2.map((x) => x.r));
      const risp = lI1.map((x) => {
        const st = strategiaPostflop({ ...sI3, mie: x.c }, { veloce: true });
        return { ...x, fold: st.freq.fold || 0, call: st.freq.call || 0, v: analizzaMano(x.c, board).v };
      });
      const cont = risp.map((x) => ({ ...x, w: x.w * (1 - x.fold) }));
      // range che rilancia davvero: range di OOP dopo il check pesato con la frequenza di rilancio
      const lO2pesata = lO1.map((x) => {
        const st = strategiaPostflop({ ...sO2, mie: x.c }, { veloce: true });
        return { ...x, w: x.w * ((st.freq.raise || 0) + (st.freq.allin || 0)) };
      }).filter((x) => x.w > 0);
      // quota di rilancio di OOP e quota di bluff (mani che perdono contro chi continua)
      let W = 0, R = 0, Bl = 0;
      for (const x of lO1) {
        const st = strategiaPostflop({ ...sO2, mie: x.c }, { veloce: true });
        const r = (st.freq.raise || 0) + (st.freq.allin || 0);
        W += x.w; R += x.w * r;
        if (r > 0 && eqContro(x, cont) < 0.2) Bl += x.w * r; // bluff: equity < 20% contro chi chiama (come tools/confronta-river.mjs)
      }
      // quota del range di IP che ha una chiamata in attivo contro il range che rilancia davvero
      const serveR = (T - B) / (P + 2 * T);
      let Wr = 0, F = 0, U = 0;
      for (const x of risp) {
        Wr += x.w; F += x.w * x.fold;
        if (eqContro(x, lO2pesata) >= serveR) U += x.w;
        if (x.v < 0.1) { g.ariaW += x.w; g.ariaCall += x.w * x.call; }
        if (x.r >= maxRil) { g.nutsW += x.w; g.nutsFold = Math.max(g.nutsFold, x.fold); }
      }
      const peso = R / W; // si pesa con quanto spesso si arriva al nodo
      g.ril += peso; g.bluff += Bl / Math.max(R, 1e-9) * peso; g.W += peso;
      g.fold += (F / Wr) * peso; g.utile += (U / Wr) * peso; g.mdf += ((P + B) / (P + B + T)) * peso; g.n++;
      spot++;
    }
  }
  for (const [bet, g] of Object.entries(acc)) {
    const bluff = g.bluff / g.W, difesa = 1 - g.fold / g.W, mdf = g.mdf / g.W, utile = g.utile / g.W;
    console.log(`   contro ${bet} (${g.n} spot): check-raise ${pc(g.ril / g.n)}, bluff nel rilancio ${pc(bluff)}; IP difende ${pc(difesa)} (MDF ${pc(mdf)}, chiamate in attivo ${pc(utile)}), aria che chiama ${pc(g.ariaCall / Math.max(g.ariaW, 1e-9))}, nuts fold max ${pc(g.nutsFold)}`);
    controlla(bluff > 0.18 && bluff < 0.42, `river ${bet}: quota di bluff nel check-raise ${pc(bluff)} (20-40%)`);
    // La difesa sta vicino alla MDF (±12 punti). Se però il range che ha puntato è più forte di
    // quello d'equilibrio (le aperture del modello sono povere di bluff), chiamare di più è giusto:
    // il tetto è allora la quota di mani che chiamano in attivo contro il range che rilancia davvero.
    controlla(difesa > mdf - 0.12 && difesa < Math.max(mdf, utile) + 0.12,
      `river ${bet}: difesa contro il rilancio ${pc(difesa)} fuori da MDF ${pc(mdf)} ±12 (chiamate in attivo ${pc(utile)})`);
    controlla(g.ariaCall / Math.max(g.ariaW, 1e-9) < 0.02, `river ${bet}: l'aria chiama il rilancio`);
    controlla(g.nutsFold < 0.01, `river ${bet}: le nuts foldano contro il rilancio (${pc(g.nutsFold)})`);
  }
  controlla(Object.keys(acc).length === 2, 'river: spot per le due misure');
}

// ---------------------------------------------------------------------------
console.log('7) Solver nel worker: azioni uguali ai bottoni e tempi');
{
  const ricevuti = [];
  globalThis.self = { postMessage: (m) => ricevuti.push(m) };
  await import('../src/solver/worker.js');
  const rng = rngSeme(99);
  const tempi = { turn: [], river: [] };
  let n = 0, uguali = 0;
  const diversi = [];
  const quanti = { turn: COMPLETA ? 32 : 6, river: COMPLETA ? 40 : 30 };
  for (const strada of ['turn', 'river']) {
    for (let i = 0; i < quanti[strada]; i++) {
      const f = { strada, stack: STACK[i % 4], ...(i % 3 === 1 ? { rilancio: true } : {}), ...(i % 4 === 2 ? { tipoPiatto: '3bet' } : {}) };
      const sp = generaSpotPostflop(rng, f);
      const percorso = percorsoDa(sp.sit);
      if (!percorso) continue;
      const t0 = performance.now();
      self.onmessage({ data: { id: i, tipo: 'risolvi', parametri: parametri(sp.sit), richieste: [{ percorso, mie: sp.sit.mie }] } });
      tempi[strada].push(performance.now() - t0);
      const r = ricevuti.pop();
      const app = strategiaPostflop(sp.sit, { veloce: true }).azioni.map((a) => a.id).join();
      const sol = r.ok && !r.risultati[0].errore ? r.risultati[0].azioni.map((a) => a.id).join() : 'errore';
      n++;
      if (app === sol) uguali++; else if (diversi.length < 4) diversi.push(`${strada} ${JSON.stringify(f)} app ${app} / solver ${sol}`);
    }
  }
  const media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const max = (a) => Math.max(...a);
  console.log(`   ${uguali}/${n} nodi uguali; turn ${tempi.turn.length} spot: media ${media(tempi.turn).toFixed(0)} ms, max ${max(tempi.turn).toFixed(0)} ms; river ${tempi.river.length} spot: media ${media(tempi.river).toFixed(0)} ms, max ${max(tempi.river).toFixed(0)} ms`);
  for (const x of diversi) console.log('   diverso: ' + x);
  controlla(uguali === n, `bottoni dell'app diversi dalle azioni del solver: ${n - uguali}/${n}`);
  controlla(max(tempi.turn) < 4600, `turn troppo lento: ${max(tempi.turn).toFixed(0)} ms`);
  controlla(media(tempi.river) < 500 && max(tempi.river) < 1500, `river troppo lento: media ${media(tempi.river).toFixed(0)} ms`);
}

console.log(`\n${passati} controlli passati, ${falliti} falliti`);
if (falliti) process.exit(1);
