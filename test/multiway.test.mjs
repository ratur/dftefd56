// Test della strategia postflop multiway e del generatore di spot a tre.
// Uso: node test/multiway.test.mjs
import { rangeDopo } from '../src/motore/range.js';
import { comboDi } from '../src/motore/carte.js';
import { strategiaPostflop, statisticheRange, azioniOrdinate, analizzaMano } from '../src/postflop/strategia.js';
import { strategiaMultiway, restringiRangeMultiway, sitMultiway, equityMulti } from '../src/postflop/multiway.js';
import { generaSpotMultiway } from '../src/postflop/spot.js';
import { texture } from '../src/postflop/texture.js';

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
const f2 = (x) => (x * 100).toFixed(0) + '%';
const somma = (freq) => Object.values(freq).reduce((a, b) => a + b, 0);
const rng = rngSeme(2024);

// Piatto tipico: CO apre, BTN chiama, BB overcalla. Al flop parla il BB, poi CO, poi BTN.
const CO = rangeDopo({ tipo: 'rfi', hero: 'CO' }, 'raise');
const BTNc = rangeDopo({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }, 'call');
const BBc = rangeDopo({ tipo: 'squeeze', hero: 'BB', villain: 'CO', caller: 'BTN' }, 'call');
const BBhu = rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'CO' }, 'call');
const POT = 8, STACK = 97.5;

// il CO (aggressore) dopo il check del BB, col BTN dietro
const coCbet = (board, mie) => sitMultiway({
  heroPos: 'CO', board, piatto: POT, aggressore: 'CO',
  giocatori: [
    { pos: 'BB', range: BBc, stack: STACK, puntata: 0, giaAgito: true },
    { pos: 'CO', mie, range: CO, stack: STACK, puntata: 0 },
    { pos: 'BTN', range: BTNc, stack: STACK, puntata: 0 },
  ],
});
// il BTN di fronte alla puntata del CO, col BB (che aveva fatto check) ancora da parlare
const btnVsCbet = (board, mie, b) => sitMultiway({
  heroPos: 'BTN', board, piatto: POT + b, aggressore: 'CO', chiPunta: 'CO',
  giocatori: [
    { pos: 'BB', range: BBc, stack: STACK, puntata: 0, giaAgito: true },
    { pos: 'CO', range: CO, stack: STACK - b, puntata: b, giaAgito: true },
    { pos: 'BTN', mie, range: BTNc, stack: STACK, puntata: 0 },
  ],
});
// il BB per primo, senza puntata (l'aggressore parla dopo)
const bbPrimo = (board, mie) => sitMultiway({
  heroPos: 'BB', board, piatto: POT, aggressore: 'CO',
  giocatori: [
    { pos: 'BB', mie, range: BBc, stack: STACK, puntata: 0 },
    { pos: 'CO', range: CO, stack: STACK, puntata: 0 },
    { pos: 'BTN', range: BTNc, stack: STACK, puntata: 0 },
  ],
});

/** La taglia/azione nominata nella spiegazione deve essere quella più frequente. */
function coerenzaSpiegazione(st) {
  const top = azioniOrdinate(st.freq)[0][0];
  const testo = st.spiegazione;
  if (/\b(e|piu|perche|puo|cosi|gia)'/i.test(testo)) return 'accenti con apostrofo';
  if (!/Piatto a [34] giocatori/.test(testo)) return 'non dice quanti giocatori';
  const mano = testo.split(' È uno spot misto')[0];
  const i = mano.indexOf('Con ');
  if (i < 0) return 'manca la parte sulla mano';
  const parte = mano.slice(i);
  const vuole = { check: /check/, bet33: /piccol/, bet50: /metà piatto|media/, bet75: /grande/, allin: /all-in/, fold: /lascia/, call: /chiam/, raise: /rilanci/ }[top];
  if (!vuole) return 'azione sconosciuta ' + top;
  if (!vuole.test(parte)) return 'manca ' + top;
  if (top === 'bet33' && /grande/.test(parte)) return 'piccola ma dice grande';
  if ((top === 'bet75' || top === 'allin') && /piccol/.test(parte)) return 'grande ma dice piccola';
  if (top !== 'check' && /fai check|: check\./.test(parte)) return 'dice check';
  const [, sec] = azioniOrdinate(st.freq);
  if (sec && sec[1] >= 0.2 && !testo.includes('spot misto')) return 'misto non detto';
  return true;
}

function mediaRange(fn, range, board, filtroCombo = null) {
  const tot = {}; let w = 0;
  for (const m in range) {
    for (const c of comboDi(m, board)) {
      if (filtroCombo && !filtroCombo(c)) continue;
      const s = fn(c);
      for (const k in s.freq) tot[k] = (tot[k] || 0) + s.freq[k] * range[m];
      w += range[m];
    }
  }
  for (const k in tot) tot[k] /= w || 1;
  return { freq: tot, peso: w };
}

// ---------------------------------------------------------------------------
console.log('1) Casi sensati');
{
  const b = ['Kh', '7d', '2c'];
  const s = strategiaMultiway(coCbet(b, ['7s', '7h']), { rng });
  console.log('   set di 7 su K72r, CO aggressore 3-way:', JSON.stringify(s.freq), '|', s.spiegazione);
  controlla(1 - s.freq.check >= 0.7, 'set senza puntata davanti: punta spesso');
  const r = strategiaMultiway(btnVsCbet(b, ['2s', '2h'], 2.6), { rng });
  console.log('   set di 2 vs c-bet 33% (BTN, BB dietro):', JSON.stringify(r.freq), '|', r.spiegazione);
  controlla(r.freq.raise >= 0.5, 'set di fronte a una puntata: rilancia spesso');
  const bb = strategiaMultiway(bbPrimo(b, ['Ks', 'Kc']), { rng });
  console.log('   BB con top set per primo:', JSON.stringify(bb.freq), '|', bb.spiegazione);
  controlla(bb.freq.check >= 0.4, 'il BB con un mostro spesso fa check verso l\'aggressore (check-raise)');
  const aria = strategiaMultiway(coCbet(['Kh', '9d', '2c'], ['5s', '4h']), { rng });
  console.log('   aria 54 su K92r:', JSON.stringify(aria.freq), '|', aria.spiegazione);
  controlla(aria.freq.check >= 0.9, 'aria in multiway: check quasi sempre');
  const tp = strategiaMultiway(btnVsCbet(b, ['Kd', 'Qs'], 2.6), { rng });
  console.log('   KQ vs c-bet 33%:', JSON.stringify(tp.freq), '|', tp.spiegazione);
  controlla(tp.freq.fold <= 0.5, 'top pair buona non folda quasi mai contro una puntata piccola');
  for (const st of [s, r, bb, aria, tp]) controlla(Math.abs(somma(st.freq) - 1) < 1e-6, 'freq somma 1');
}

// ---------------------------------------------------------------------------
console.log('2) Aria e set su più board (range intero, veloce)');
const BOARD = {
  'K-7-2 arcobaleno': ['Kh', '7d', '2c'],
  'A-K-2 arcobaleno': ['As', 'Kd', '2c'],
  '8-4-2 basso secco': ['8d', '4c', '2h'],
  'T-9-8 bicolore': ['Th', '9h', '8c'],
  'J-8-3 monotone': ['Js', '8s', '3s'],
  'Q-Q-5 accoppiato': ['Qs', 'Qd', '5c'],
};
for (const [nome, b] of Object.entries(BOARD)) {
  const tex = texture(b);
  const eAria = (c) => { const h = analizzaMano(c, b, tex); return h.v < 0.2 && h.d < 0.1; };
  const eSet = (c) => { const h = analizzaMano(c, b, tex); return h.cl.fatta === 'tris' && h.cl.set; };
  const ariaCO = mediaRange((c) => strategiaMultiway(coCbet(b, c), { veloce: true }), CO, b, eAria);
  const ariaBB = mediaRange((c) => strategiaMultiway(bbPrimo(b, c), { veloce: true }), BBc, b, eAria);
  const setCO = mediaRange((c) => strategiaMultiway(coCbet(b, c), { veloce: true }), CO, b, eSet);
  const setBTN = mediaRange((c) => strategiaMultiway(btnVsCbet(b, c, 2.6), { veloce: true }), BTNc, b, eSet);
  const pAria = 1 - (ariaCO.freq.check ?? 1), pAriaBB = 1 - (ariaBB.freq.check ?? 1);
  console.log('   ' + nome.padEnd(18) + ' aria punta: CO ' + f2(pAria) + ', BB ' + f2(pAriaBB) +
    ' | set: CO punta ' + (setCO.peso ? f2(1 - setCO.freq.check) : '-') + ', BTN vs 33% rilancia ' + (setBTN.peso ? f2(setBTN.freq.raise) : '-'));
  controlla(pAria < 0.06, nome + ': l\'aria dell\'aggressore non punta quasi mai (' + f2(pAria) + ')');
  controlla(pAriaBB < 0.04, nome + ': l\'aria del BB non punta quasi mai (' + f2(pAriaBB) + ')');
  if (setCO.peso) controlla(1 - setCO.freq.check > 0.6, nome + ': i set dell\'aggressore puntano spesso');
  if (setBTN.peso) controlla(setBTN.freq.raise > 0.45, nome + ': i set di fronte a una puntata rilanciano spesso');
}

// ---------------------------------------------------------------------------
console.log('3) C-bet del range del CO: testa a testa contro il BB vs a tre (BB e BTN)');
for (const [nome, b] of Object.entries(BOARD)) {
  const hu = mediaRange((c) => strategiaPostflop({
    mie: c, board: b, strada: 'flop', pot: 6, stack: STACK, daPagare: 0, puntataVillain: 0,
    ruolo: 'aggressore', inPosizione: true, rangeHero: CO, rangeVillain: BBhu, tipoPiatto: 'singolo',
  }, { veloce: true }), CO, b).freq;
  const mw = mediaRange((c) => strategiaMultiway(coCbet(b, c), { veloce: true }), CO, b).freq;
  const cHU = 1 - hu.check, cMW = 1 - mw.check;
  console.log('   ' + nome.padEnd(18) + ' testa a testa ' + f2(cHU).padStart(4) + ' | a tre ' + f2(cMW).padStart(4) +
    ' (33%: ' + f2(mw.bet33) + ', 75%: ' + f2(mw.bet75) + ')');
  controlla(cMW < cHU - 0.25, nome + ': c-bet a tre molto più basso che testa a testa');
  controlla(cMW > 0.08, nome + ': c-bet a tre non nullo');
}

// ---------------------------------------------------------------------------
console.log('4) Difesa contro la c-bet (range del BTN, BB dietro)');
for (const [nome, b] of Object.entries(BOARD)) {
  const d33 = mediaRange((c) => strategiaMultiway(btnVsCbet(b, c, 2.6), { veloce: true }), BTNc, b).freq;
  const d75 = mediaRange((c) => strategiaMultiway(btnVsCbet(b, c, 6), { veloce: true }), BTNc, b).freq;
  console.log('   ' + nome.padEnd(18) + ' vs 33%: fold ' + f2(d33.fold) + ', raise ' + f2(d33.raise) + ' | vs 75%: fold ' + f2(d75.fold) + ', raise ' + f2(d75.raise));
  controlla(d75.fold >= d33.fold - 0.01, nome + ': contro la puntata grande si folda di più');
  controlla(d33.raise < 0.2, nome + ': i rilanci sono pochi (quasi solo valore)');
}

// ---------------------------------------------------------------------------
console.log('5) restringiRangeMultiway ed equity contro più range');
{
  const b = ['Jd', '9c', '4h'];
  const sit = coCbet(b, null);
  const dopo75 = restringiRangeMultiway(CO, b, sit, 'bet75');
  const dopoCheck = restringiRangeMultiway(CO, b, sit, 'check');
  const m0 = statisticheRange(CO, b).media, m75 = statisticheRange(dopo75, b).media, mc = statisticheRange(dopoCheck, b).media;
  console.log('   equity media del range CO su J94: intero ' + m0.toFixed(3) + ', dopo bet75 ' + m75.toFixed(3) + ', dopo check ' + mc.toFixed(3));
  controlla(m75 > m0 + 0.05, 'dopo una puntata grande il range è molto più forte');
  controlla(mc < m0, 'dopo un check il range è più debole');
  let ok = true;
  for (const m in dopo75) if (!(dopo75[m] > 0 && dopo75[m] <= CO[m] + 1e-9)) ok = false;
  controlla(ok, 'i pesi ristretti stanno fra 0 e il peso originale');
  const e1 = equityMulti(['Ah', 'Ad'], [BTNc], ['Kh', '7d', '2c'], 3000, rngSeme(1));
  const e2 = equityMulti(['Ah', 'Ad'], [BTNc, BBc], ['Kh', '7d', '2c'], 3000, rngSeme(2));
  console.log('   AA su K72r: equity contro uno ' + f2(e1) + ', contro due ' + f2(e2));
  controlla(e1 > 0.7 && e2 < e1 - 0.05 && e2 > 0.5, 'equity contro due avversari più bassa che contro uno');
}

// ---------------------------------------------------------------------------
console.log('6) generaSpotMultiway: 200 spot');
{
  const r = rngSeme(31337);
  const conteggi = { flop: 0, turn: 0, river: 0, aggressore: 0, difensore: 0, faccia: 0, senzaPuntata: 0, conPagato: 0, conDietro: 0 };
  const posizioni = {};
  let errori = 0, incoerenti = 0;
  const t0 = performance.now();
  const spots = [];
  const ORD = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
  for (let i = 0; i < 200; i++) {
    const sp = generaSpotMultiway(r);
    spots.push(sp);
    const s = sp.sit;
    const errs = [];
    const carte = [...s.mie, ...s.board, ...Object.values(sp.maniAvversari || {}).flat()];
    if (new Set(carte).size !== carte.length) errs.push('carte duplicate');
    if (carte.length !== 2 + s.board.length + 4) errs.push('carte mancanti');
    const nB = { flop: 3, turn: 4, river: 5 }[sp.strada];
    if (s.board.length !== nB || s.strada !== sp.strada) errs.push('board/strada');
    if (!(s.pot > 0) || !(s.stack > 0)) errs.push('pot/stack');
    if (!Array.isArray(s.avversari) || s.avversari.length !== 2 || s.avversari.some((a) => !a.range || !a.inGioco)) errs.push('avversari');
    if (s.numeroGiocatori !== 3 || sp.numeroGiocatori !== 3 || sp.posizioniInGioco.length !== 3) errs.push('numero giocatori');
    if (!sp.posizioniInGioco.includes(sp.heroPos) || s.heroPos !== sp.heroPos) errs.push('heroPos');
    const ultimo = sp.posizioniInGioco.slice().sort((a, b) => ORD[a] - ORD[b])[2];
    if (s.inPosizione !== (ultimo === sp.heroPos)) errs.push('posizione');
    if ((s.daPagare > 0) !== (sp.villainPos !== null)) errs.push('villainPos');
    if (sp.villainPos && (sp.villainPos === sp.heroPos || !sp.manoVillain)) errs.push('villain');
    if (s.avversari.some((a) => a.dietroHero !== (ORD[a.pos] > ORD[sp.heroPos]))) errs.push('dietroHero');
    if (!sp.storia.length || typeof sp.descrizione !== 'string' || !sp.descrizione.includes('Tocca a te')) errs.push('storia');
    const st = strategiaMultiway(s, { veloce: true, rng: r });
    const ids = st.azioni.map((a) => a.id);
    if (Math.abs(somma(st.freq) - 1) > 1e-6 || Object.values(st.freq).some((x) => x < 0)) errs.push('freq');
    if (s.daPagare === 0 && (!ids.includes('check') || ids.some((x) => !['check', 'bet33', 'bet50', 'bet75', 'bet125', 'allin'].includes(x)))) errs.push('azioni senza puntata');
    if (s.daPagare > 0 && (!ids.includes('fold') || !ids.includes('call') || ids.some((x) => !['fold', 'call', 'raise', 'allin'].includes(x)))) errs.push('azioni con puntata');
    if (st.azioni.some((a) => !(a.importo >= 0) || a.importo > s.stack + Math.max(0, s.puntataVillain - s.daPagare) + 1e-9)) errs.push('importi');
    if (errs.length) { errori++; if (errori <= 5) console.log('   spot non valido:', errs.join(', '), sp.descrizione); }
    conteggi[sp.strada]++; conteggi[s.ruolo]++;
    if (s.daPagare > 0) {
      conteggi.faccia++;
      if (s.avversari.some((a) => a.pos !== s.chiPunta && a.puntata >= s.puntataVillain)) conteggi.conPagato++;
      if (s.avversari.some((a) => a.pos !== s.chiPunta && a.puntata < s.puntataVillain)) conteggi.conDietro++;
    } else conteggi.senzaPuntata++;
    posizioni[sp.heroPos] = (posizioni[sp.heroPos] || 0) + 1;
    if (coerenzaSpiegazione(st) !== true) incoerenti++;
  }
  const ms = (performance.now() - t0) / 200;
  console.log('   ' + JSON.stringify(conteggi) + ' — tempo medio ' + ms.toFixed(1) + ' ms a spot');
  console.log('   eroe: ' + JSON.stringify(posizioni));
  console.log('   esempio: ' + spots[5].descrizione);
  console.log('            ' + spots[5].storia.join(' | '));
  controlla(errori === 0, 'tutti gli spot validi (' + errori + ' non validi)');
  controlla(conteggi.flop > conteggi.turn && conteggi.turn > 0, 'soprattutto flop, a volte turn');
  controlla(conteggi.faccia > 10 && conteggi.senzaPuntata > 10, 'spot con e senza puntata da pagare');
  controlla(conteggi.conPagato > 0 && conteggi.conDietro > 0, 'puntate con chi ha già pagato e con chi deve ancora parlare');
  controlla(conteggi.aggressore > 0 && conteggi.difensore > 0, 'eroe aggressore e difensore');
  controlla(Object.keys(posizioni).length >= 5, 'eroe in quasi tutte le posizioni (' + Object.keys(posizioni).join(', ') + ')');
  controlla(incoerenti === 0, 'spiegazioni veloci coerenti (' + incoerenti + ' incoerenti)');

  const f1 = generaSpotMultiway(r, { strada: 'turn', ruolo: 'difensore' });
  controlla(f1.strada === 'turn' && f1.sit.ruolo === 'difensore', 'il filtro strada/ruolo funziona');
  const f3 = generaSpotMultiway(r, { heroPos: 'BB' });
  controlla(f3.heroPos === 'BB', 'il filtro heroPos funziona');

  console.log('7) Spiegazioni coerenti (modalità precisa) e tempi');
  let bad = 0, maxMs = 0, tot = 0;
  for (const sp of spots.slice(0, 60)) {
    const t = performance.now();
    const st = strategiaMultiway(sp.sit, { rng: r });
    const d = performance.now() - t;
    tot += d; maxMs = Math.max(maxMs, d);
    if (Math.abs(somma(st.freq) - 1) > 1e-6) bad++;
    const esito = coerenzaSpiegazione(st);
    if (esito !== true) { bad++; if (bad <= 5) console.log('   incoerente (' + esito + '):', JSON.stringify(st.freq), st.spiegazione); }
  }
  console.log('   precisa: media ' + (tot / 60).toFixed(1) + ' ms, massimo ' + maxMs.toFixed(1) + ' ms');
  controlla(bad === 0, 'spiegazioni precise coerenti (' + bad + '/60 incoerenti)');
  controlla(maxMs < 200, 'precisa < 200 ms');

  const N = 5000;
  const sitV = spots.map((sp) => sp.sit);
  for (const s of sitV) strategiaMultiway(s, { veloce: true }); // riempie le cache dei range
  const t1 = performance.now();
  for (let i = 0; i < N; i++) strategiaMultiway(sitV[i % sitV.length], { veloce: true });
  const veloce = (performance.now() - t1) / N;
  console.log('   veloce: ' + veloce.toFixed(3) + ' ms');
  controlla(veloce < 0.3, 'veloce < 0.3 ms');
}

// ---------------------------------------------------------------------------
console.log('8) Piatti a tre nuovi: river, 3bet (squeeze chiamato), stack, rilanci');
{
  const r = rngSeme(4242);
  const conta = { river: 0, '3bet': 0, rilancio: 0, allinRilancio: 0 };
  let errori = 0;
  for (let i = 0; i < 300; i++) {
    const sp = generaSpotMultiway(r);
    const s = sp.sit;
    if (sp.strada === 'river') conta.river++;
    if (sp.tipoPiatto === '3bet') conta['3bet']++;
    if (s.daPagare > 0 && s.rilanci >= 1) conta.rilancio++;
    const st = strategiaMultiway(s, { veloce: true, rng: r });
    if (st.azioni.some((a) => a.id === 'allin') && s.daPagare > 0) conta.allinRilancio++;
    if (!(s.potInizio > 0) || !(s.stackInizio > 0) || !Array.isArray(s.azioniStrada)) errori++;
  }
  console.log('   ' + JSON.stringify(conta));
  controlla(errori === 0, 'potInizio, stackInizio e azioniStrada nella sit (' + errori + ' senza)');
  controlla(conta.river > 0, 'a volte si arriva al river a tre');
  controlla(conta['3bet'] > 0, 'a volte il piatto a tre è 3bet (squeeze chiamato)');

  const tre = generaSpotMultiway(r, { tipoPiatto: '3bet' });
  controlla(tre.tipoPiatto === '3bet' && tre.sit.tipoPiatto === '3bet' && /squeeze|3bet/i.test(tre.descrizione), 'il filtro tipoPiatto 3bet funziona: ' + tre.descrizione);
  const fiv = generaSpotMultiway(r, { strada: 'river' });
  controlla(fiv.strada === 'river' && fiv.sit.board.length === 5, 'il filtro strada river funziona');
  // nei 3bet a tre la puntata media al posto della piccola
  let medie = 0, piccole = 0;
  for (let i = 0; i < 40; i++) {
    const sp = generaSpotMultiway(r, { tipoPiatto: '3bet', strada: 'turn' });
    if (sp.sit.daPagare > 0) continue;
    const ids = strategiaMultiway(sp.sit, { veloce: true }).azioni.map((a) => a.id);
    if (ids.includes('bet50')) medie++;
    if (ids.includes('bet33')) piccole++;
  }
  controlla(medie > 0 && piccole === 0, '3bet a tre al turn: 50% e non 33% (' + medie + '/' + piccole + ')');

  for (const S of [40, 150]) {
    const sp = generaSpotMultiway(r, { stack: S });
    const tot = sp.sit.stackInizio + (sp.sit.potInizio - 0) / 3;
    controlla(sp.stackIniziale === S && sp.sit.stackInizio < S && sp.sit.stackInizio > S - 30, 'stack ' + S + ': stack effettivo coerente (' + sp.sit.stackInizio + ', ' + tot.toFixed(1) + ')');
  }
  // con 40bb in un 3bet a tre lo SPR è basso: l'all-in compare
  let allin = 0;
  for (let i = 0; i < 20; i++) {
    const sp = generaSpotMultiway(r, { stack: 40, tipoPiatto: '3bet' });
    if (strategiaMultiway(sp.sit, { veloce: true }).azioni.some((a) => a.id === 'allin')) allin++;
  }
  controlla(allin > 0, 'con 40bb in un 3bet a tre si vede l\'all-in (' + allin + '/20)');
}

// ---------------------------------------------------------------------------
console.log('9) River a tre: bluff-raise rari e difesa condivisa contro i rilanci');
{
  // linea: flop BB check, CO punta 33%, BTN e BB chiamano; turn check, check, check; river
  const sitR = (heroPos, board, piatto, g, chiPunta = null, rilanci = null) => sitMultiway({
    heroPos, board, piatto, aggressore: 'CO', chiPunta, rilanci,
    giocatori: ['BB', 'CO', 'BTN'].map((p) => ({ pos: p, range: g[p].r, stack: g[p].s - (g[p].p || 0), puntata: g[p].p || 0, giaAgito: !!g[p].a })),
  });
  const G = (r, s, extra = {}) => {
    const g = {};
    for (const p of ['BB', 'CO', 'BTN']) g[p] = { r: r[p], s, ...(extra[p] || {}) };
    return g;
  };
  const rangesRiver = (board) => {
    const b3 = board.slice(0, 3), b4 = board.slice(0, 4), cb = 2.64;
    const r = { BB: BBc, CO, BTN: BTNc };
    r.BB = restringiRangeMultiway(r.BB, b3, sitR('BB', b3, POT, G(r, STACK)), 'check');
    r.CO = restringiRangeMultiway(r.CO, b3, sitR('CO', b3, POT, G(r, STACK, { BB: { a: 1 } })), 'bet33');
    r.BTN = restringiRangeMultiway(r.BTN, b3, sitR('BTN', b3, POT + cb, G(r, STACK, { BB: { a: 1 }, CO: { a: 1, p: cb } }), 'CO'), 'call');
    r.BB = restringiRangeMultiway(r.BB, b3, sitR('BB', b3, POT + 2 * cb, G(r, STACK, { BB: { a: 1 }, CO: { a: 1, p: cb }, BTN: { a: 1, p: cb } }), 'CO'), 'call');
    const P = POT + 3 * cb, S = STACK - cb;
    r.BB = restringiRangeMultiway(r.BB, b4, sitR('BB', b4, P, G(r, S)), 'check');
    r.CO = restringiRangeMultiway(r.CO, b4, sitR('CO', b4, P, G(r, S, { BB: { a: 1 } })), 'check');
    r.BTN = restringiRangeMultiway(r.BTN, b4, sitR('BTN', b4, P, G(r, S, { BB: { a: 1 }, CO: { a: 1 } })), 'check');
    return { r, P, S };
  };
  // media sul range + controlli combo per combo (nuts mai fold, aria mai call)
  const errori = { nutsFold: 0, ariaCall: 0 };
  const studia = (range, board, fn) => {
    const tex = texture(board);
    let w = 0, fold = 0, rilancio = 0, bluff = 0;
    for (const m in range) {
      for (const c of comboDi(m, board)) {
        const h = analizzaMano(c, board, tex);
        const f = fn(c).freq;
        const ril = (f.raise || 0) + (f.allin || 0);
        if (h.v >= 0.97 && f.fold > 1e-9) errori.nutsFold++;
        if (h.v < 0.2 && f.call > 1e-9) errori.ariaCall++;
        w += range[m]; fold += range[m] * f.fold; rilancio += range[m] * ril;
        if (h.v < 0.3) bluff += range[m] * ril;
      }
    }
    return { difesa: 1 - fold / w, rilancio: rilancio / w, bluff: rilancio > 0 ? bluff / rilancio : 0 };
  };
  const BR = {
    'K72-5-9': ['Kh', '7d', '2c', '5s', '9h'],
    'AK2-8-3 tre picche': ['As', 'Ks', '2c', '8s', '3d'],
    'T98-6-2': ['Th', '9h', '8c', '6d', '2s'],
    'KJ4-7-3 tre quadri': ['Kd', 'Jd', '4c', '7d', '3s'],
    '962-Q-A': ['9c', '6d', '2h', 'Qs', 'Ac'],
    '765-K-K': ['7c', '6h', '5d', 'Kc', 'Ks'],
  };
  const V = { veloce: true };
  const acc = { rA: 0, bA: 0, bD: 0, dC: 0, dE: 0, coll: 0 };
  let maxBluff = 0, n = 0, mdf = 0;
  for (const [nome, board] of Object.entries(BR)) {
    const { r, P, S } = rangesRiver(board);
    const b = Math.round(0.75 * P * 10) / 10, R = 3 * b;
    const rBB = r.BB;
    r.BB = restringiRangeMultiway(r.BB, board, sitR('BB', board, P, G(r, S)), 'check');
    // A) BTN contro la puntata del CO, il BB ha fatto check: bluff-raise ammessi (rari)
    const gA = G(r, S, { BB: { a: 1 }, CO: { a: 1, p: b } });
    const A = studia(r.BTN, board, (c) => strategiaMultiway({ ...sitR('BTN', board, P + b, gA, 'CO'), mie: c }, V));
    // D) CO contro la puntata del BB col BTN che deve ancora parlare: bluff quasi nulli
    const gD = G({ ...r, BB: rBB }, S, { BB: { a: 1, p: b } });
    const D = studia(r.CO, board, (c) => strategiaMultiway({ ...sitR('CO', board, P + b, gD, 'BB'), mie: c }, V));
    // C) il CO (range che punta 75%) contro il check-raise del BB, col BTN (ha chiamato) dietro
    const rCb = restringiRangeMultiway(r.CO, board, sitR('CO', board, P, G(r, S, { BB: { a: 1 } })), 'bet75');
    const rTc = restringiRangeMultiway(r.BTN, board, { ...sitR('BTN', board, P + b, gA, 'CO') }, 'call');
    const gC = G({ ...r, CO: rCb, BTN: rTc }, S, { BB: { a: 1, p: R }, CO: { a: 1, p: b }, BTN: { a: 1, p: b } });
    const C = studia(rCb, board, (c) => strategiaMultiway({ ...sitR('CO', board, P + 2 * b + R, gC, 'BB', 1), mie: c }, V));
    // E) il BTN contro lo stesso rilancio dopo il call del CO
    const gE = G({ ...r, CO: rCb, BTN: rTc }, S, { BB: { a: 1, p: R }, CO: { a: 1, p: R }, BTN: { a: 1, p: b } });
    const E = studia(rTc, board, (c) => strategiaMultiway({ ...sitR('BTN', board, P + 2 * R + b, gE, 'BB', 1), mie: c }, V));
    const coll = 1 - (1 - C.difesa) * (1 - E.difesa);
    mdf = 1 - R / (R + P + 2 * b);
    console.log('   ' + nome.padEnd(19) + ' rilanci ' + f2(A.rilancio) + ' (bluff ' + f2(A.bluff) + ', con chi deve parlare ' + f2(D.bluff) +
      ') | contro il check-raise: CO difende ' + f2(C.difesa) + ', BTN dopo il call ' + f2(E.difesa) + ', insieme ' + f2(coll));
    acc.rA += A.rilancio; acc.bA += A.bluff; acc.bD += D.bluff; acc.dC += C.difesa; acc.dE += E.difesa; acc.coll += coll;
    maxBluff = Math.max(maxBluff, A.bluff);
    n++;
  }
  for (const k in acc) acc[k] /= n;
  console.log('   medie: rilanci ' + f2(acc.rA) + ', bluff nei rilanci ' + f2(acc.bA) + ' (con chi deve parlare ' + f2(acc.bD) + ') | difesa CO ' + f2(acc.dC) +
    ', BTN dopo il call ' + f2(acc.dE) + ', collettiva ' + f2(acc.coll) + ' (MDF ' + f2(mdf) + ')');
  controlla(errori.nutsFold === 0, 'al river le nuts non foldano mai (' + errori.nutsFold + ' combo)');
  controlla(errori.ariaCall === 0, "al river l'aria non chiama mai (" + errori.ariaCall + ' combo)');
  controlla(acc.rA < 0.08, 'al river i rilanci a tre sono rari (' + f2(acc.rA) + ')');
  controlla(acc.bA > 0.02 && acc.bA < 0.15 && maxBluff < 0.2, 'bluff nei rilanci al river: pochi ma non zero (media ' + f2(acc.bA) + ', massimo ' + f2(maxBluff) + ')');
  controlla(acc.bD < acc.bA / 2 && acc.bD < 0.03, 'con un giocatore che deve ancora parlare i bluff-raise quasi spariscono (' + f2(acc.bD) + ')');
  controlla(acc.dE < acc.dC - 0.1, 'chi ha già chiamato il rilancio davanti rende la difesa più stretta (' + f2(acc.dE) + ' contro ' + f2(acc.dC) + ')');
  controlla(acc.dC > 0.3 && acc.dC < 0.85, 'chi ha puntato difende una parte credibile contro il rilancio (' + f2(acc.dC) + ')');
  controlla(acc.coll > mdf - 0.2 && acc.coll < mdf + 0.3, 'difesa collettiva vicina alla MDF (' + f2(acc.coll) + ', MDF ' + f2(mdf) + ')');

  // spiegazione di un bluff-raise: AK2-8-3 con Q♠ (blocca il colore nuts), BTN contro la puntata del CO
  const board = BR['AK2-8-3 tre picche'];
  const { r, P, S } = rangesRiver(board);
  const b = Math.round(0.75 * P * 10) / 10;
  r.BB = restringiRangeMultiway(r.BB, board, sitR('BB', board, P, G(r, S)), 'check');
  const st = strategiaMultiway({ ...sitR('BTN', board, P + b, G(r, S, { BB: { a: 1 }, CO: { a: 1, p: b } }), 'CO'), mie: ['Qs', 'Jh'] }, { rng: rngSeme(9) });
  console.log('   Q♠J♥ su A♠K♠2♣8♠3♦:', JSON.stringify(st.freq), '|', st.spiegazione);
  controlla(st.freq.call === 0 && (st.freq.raise || 0) + (st.freq.allin || 0) > 0.03 && /bluff/.test(st.spiegazione), 'aria col blocker al colore nuts: niente call, qualche bluff-raise spiegato');
  controlla(coerenzaSpiegazione(st) === true, 'spiegazione del bluff-raise coerente');
}

console.log('\n' + passati + ' controlli passati, ' + falliti + ' falliti');
process.exit(falliti ? 1 : 0);
