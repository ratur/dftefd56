// Test del motore: node test/motore.test.mjs
import {
  nuovoMazzo, mescola, nomeMano, GRIGLIA, TUTTE_LE_MANI, numeroCombo, comboDi, comboACaso, vicini,
} from '../src/motore/carte.js';
import {
  valuta, categoria, equity, equityRangeVsRange, classificaMano,
} from '../src/motore/valuta.js';
import {
  POSIZIONI, leggiRange, strategia, rangeDopo, spotValidi, descriviSpot, nomeAzione, percentuale,
  datiGrezzi, tagliaRilancio, tagliaAvversario, rangeArrivo, TAGLIE, TAGLIE_SQUEEZE,
} from '../src/motore/range.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

// RNG con seme (mulberry32) per test ripetibili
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
const carte = (s) => s.trim().split(/\s+/);

// ---------------------------------------------------------------------------
sezione('Carte');
{
  const m = nuovoMazzo();
  verifica(m.length === 52 && new Set(m).size === 52, 'mazzo di 52 carte distinte');
  const m2 = mescola(nuovoMazzo(), rngSeme(1));
  verifica(m2.length === 52 && new Set(m2).size === 52, 'mescola conserva le carte');
  verifica(nomeMano('Kd', 'As') === 'AKo', 'nomeMano AKo');
  verifica(nomeMano('Th', '9h') === 'T9s', 'nomeMano T9s');
  verifica(nomeMano('Qs', 'Qd') === 'QQ', 'nomeMano QQ');
  verifica(GRIGLIA[0][1] === 'AKs' && GRIGLIA[1][0] === 'AKo' && GRIGLIA[12][12] === '22', 'griglia');
  verifica(TUTTE_LE_MANI.length === 169 && new Set(TUTTE_LE_MANI).size === 169, '169 mani');
  const tot = TUTTE_LE_MANI.reduce((s, x) => s + numeroCombo(x), 0);
  verifica(tot === 1326, 'totale combo 1326');
  verifica(comboDi('AKs').length === 4 && comboDi('AKo').length === 12 && comboDi('QQ').length === 6, 'comboDi');
  verifica(comboDi('AKs', ['As']).length === 3, 'comboDi con carte morte');
  verifica(comboDi('QQ', ['Qs', 'Qh']).length === 1, 'comboDi coppia con morte');
  verifica(comboACaso('AA', ['As', 'Ah', 'Ad']) === null, 'comboACaso impossibile = null');
  const v = vicini('AA');
  verifica(v.length === 3 && v.includes('AKs') && v.includes('AKo') && v.includes('KK'), 'vicini di AA');
  verifica(vicini('T9s').length === 8, 'vicini di T9s');
}

// ---------------------------------------------------------------------------
sezione('Valutatore');
{
  const mani = [
    ['scala colore', 'As Ks Qs Js Ts 2d 3c'],
    ['scala colore bassa', '9h 8h 7h 6h 5h Ad Ac'],
    ['poker', 'Ad Ac Ah As Kd 2c 3c'],
    ['full', 'Kd Kc Kh Qs Qd 2c 3c'],
    ['colore', 'Ah 9h 7h 4h 2h Kd Kc'],
    ['scala', 'Td 9c 8h 7s 6d 2c 2h'],
    ['tris', '7d 7c 7h As Kd 2c 3h'],
    ['doppia', 'Ad Ac Kh Ks Qd 2c 3h'],
    ['coppia', 'Ad Ac Kh Js 9d 4c 3h'],
    ['carta alta', 'Ad Qc Th 8s 6d 4c 3h'],
  ];
  for (let i = 0; i < mani.length - 1; i++) {
    const a = valuta(carte(mani[i][1])), b = valuta(carte(mani[i + 1][1]));
    verifica(a > b, mani[i][0] + ' > ' + mani[i + 1][0]);
  }
  const conf = (x, y, descr) => verifica(valuta(carte(x)) > valuta(carte(y)), descr);
  const pari = (x, y, descr) => verifica(valuta(carte(x)) === valuta(carte(y)), descr);
  conf('Ah Ad 9c 7s 4d 3c 2h', 'Ah Ad 8c 7s 4d 3c 2h', 'kicker della coppia');
  conf('6c 5d 4h 3s 2d Kc Kh', '5c 4d 3h 2s Ad Qc Jh', 'scala 2-6 > scala A-5');
  conf('5c 4d 3h 2s Ad Qc Jh', 'Kc Kd Kh 9s 2d', 'scala A-5 > tris');
  conf('Ah Ad Kc Ks Qd 2c 3h', 'Ah Ad Kc Ks Jd Tc 3h', 'doppia coppia: kicker');
  conf('Ah Ad Kc Ks 2d 2c 3h', 'Ah Ad Qc Qs Jd Tc 3h', 'doppia coppia: seconda coppia conta');
  pari('Ah Ad Kc Ks 2d 2c Qh', 'Ah Ad Kc Ks Qd 3c 4h', 'tre coppie: conta il kicker migliore');
  conf('Ah 9h 7h 4h 3h 2h Kd', 'Kh Qh Jh 9h 2h Ad Ac', 'colore con 6 carte del seme: le 5 più alte');
  conf('Ah Kh 7h 4h 3h 2h 5d', 'Ah Qh 7h 4h 3h 2h 5d', 'colore: seconda carta conta');
  conf('Kd Kc Kh 2s 2d', 'Qd Qc Qh As Ad', 'full: conta il tris');
  conf('Kd Kc Kh Qs Qd Qh 3c', 'Kd Kc Kh Js Jd 2h 3c', 'due tris = full col secondo tris come coppia');
  pari('Ts Js Qs Ks As', 'Td Jd Qd Kd Ad', 'scala reale = scala reale');
  conf('Ad Ac Ah As Kd', 'Ad Ac Ah As Qd', 'poker: kicker');
  pari('Ad Kd Qc Jh 9s', 'Ac Kh Qd Js 9h', 'mani di 5 carte identiche per rango');
  conf('Ad Kd Qc Jh 9s 3c', 'Ad Kd Qc Jh 8s 7c', 'mano a 6 carte');
  conf('5h 4h 3h 2h Ah Kd Kc', 'Ac Ad Ah As Kd 2c 3c', 'scala colore A-5 > poker');

  const nomi = ['Carta alta', 'Coppia', 'Doppia coppia', 'Tris', 'Scala', 'Colore', 'Full', 'Poker', 'Scala colore'];
  const attese = [9, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  const casi = [mani[0][1], mani[1][1], mani[2][1], mani[3][1], mani[4][1], mani[5][1], mani[6][1], mani[7][1], mani[8][1], mani[9][1]];
  const catAttese = [8, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  casi.forEach((c, i) => {
    const k = categoria(carte(c));
    verifica(k.n === catAttese[i] && k.nome === nomi[catAttese[i]], 'categoria di ' + c + ' = ' + nomi[catAttese[i]] + ' (avuto ' + k.nome + ')');
  });
  void attese;
  verifica(categoria(carte('5c 4d 3h 2s Ad')).n === 4, 'categoria scala A-5');
}

// ---------------------------------------------------------------------------
sezione('Equity');
{
  const rng = rngSeme(42);
  const e1 = equity(['Ah', 'As'], { KK: 1 }, [], 20000, rng);
  console.log('  AA vs KK: ' + e1.toFixed(3));
  verifica(e1 > 0.80 && e1 < 0.84, 'AA vs KK ~0.81-0.83');
  const e2 = equity(['Ah', 'Kh'], { QQ: 1 }, [], 20000, rng);
  console.log('  AKs vs QQ: ' + e2.toFixed(3));
  verifica(e2 > 0.44 && e2 < 0.48, 'AKs vs QQ ~0.46');
  const e3 = equity(['7h', '7d'], { AKo: 1, AKs: 1, AQs: 1 }, ['7c', 'Ad', '2s'], 5000, rng);
  console.log('  set di 7 vs AK/AQ su 7A2: ' + e3.toFixed(3));
  verifica(e3 > 0.85, 'set sul flop molto avanti');
  const e4 = equity(['Ah', 'Kd'], { '22': 1 }, ['Ac', 'Kc', '2d', '9h', '5s'], 100, rng);
  verifica(e4 === 0, 'river completo: doppia coppia perde col set (avuto ' + e4 + ')');
  const e5 = equity(['Ah', 'Kd'], { AKo: 1 }, [], 5000, rng);
  verifica(Math.abs(e5 - 0.5) < 0.03, 'AKo vs AKo ~0.5 (avuto ' + e5.toFixed(3) + ')');
  const pesato = equity(['Ah', 'As'], { KK: 1, '72o': 0.0001 }, [], 5000, rng);
  verifica(pesato > 0.79 && pesato < 0.85, 'i pesi del range contano');

  // tempo di 1500 iterazioni (dopo un riscaldamento)
  const rangeLargo = leggiRange('22+, A2s+, K9s+, QTs+, JTs, ATo+, KJo+');
  for (let i = 0; i < 20; i++) equity(['Ah', 'Kh'], rangeLargo, [], 1500);
  const N = 50;
  let t0 = performance.now();
  for (let i = 0; i < N; i++) equity(['Ah', 'Kh'], rangeLargo, [], 1500);
  const tPre = (performance.now() - t0) / N;
  t0 = performance.now();
  for (let i = 0; i < N; i++) equity(['Ah', 'Kh'], rangeLargo, ['Qd', '7c', '2h'], 1500);
  const tFlop = (performance.now() - t0) / N;
  console.log('  tempo 1500 iterazioni: preflop ' + tPre.toFixed(2) + ' ms, flop ' + tFlop.toFixed(2) + ' ms');
  verifica(tPre < 30 && tFlop < 30, 'equity 1500 iterazioni ben sotto 100 ms');

  const rr = equityRangeVsRange({ AA: 1, KK: 1 }, { '72o': 1, '83o': 1 }, [], 2000, rng);
  verifica(rr > 0.8, 'range vs range: AA/KK contro spazzatura (avuto ' + rr.toFixed(3) + ')');
  const rr2 = equityRangeVsRange({ AKs: 1 }, { AKs: 1 }, ['2c', '7d', '9h'], 2000, rng);
  verifica(Math.abs(rr2 - 0.5) < 0.05, 'range vs range simmetrico ~0.5');
}

// ---------------------------------------------------------------------------
sezione('classificaMano');
{
  const caso = (mie, board, controllo, descr) => {
    const r = classificaMano(carte(mie), carte(board));
    const esito = controllo(r);
    verifica(esito, descr + ' -> ' + JSON.stringify(r));
  };
  caso('As Kd', 'Kh 7c 2s', (r) => r.fatta === 'top_pair' && r.kicker === 'alto' && !r.usaEntrambe, 'top pair kicker alto');
  caso('Ks 4d', 'Kh 7c 2s', (r) => r.fatta === 'top_pair' && r.kicker === 'basso', 'top pair kicker basso');
  caso('Ks Td', 'Kh 7c 2s', (r) => r.fatta === 'top_pair' && r.kicker === 'medio', 'top pair kicker medio');
  caso('Qs Qd', 'Jh 7c 2s', (r) => r.fatta === 'overpair' && r.overcard === 2 && r.usaEntrambe, 'overpair');
  caso('7s 7d', 'Kh 7c 2s', (r) => r.fatta === 'tris' && r.set === true, 'set');
  caso('Ks 7d', '7h 7c 2s', (r) => r.fatta === 'tris' && r.set === false, 'trips');
  caso('Ah 5h', 'Kh 9h 2c', (r) => r.fatta === 'asso_alto' && r.progetti.colore === 'diretto' && r.progetti.coloreNut, 'progetto colore nut diretto');
  caso('Jh 5h', 'Kh 9h 2c', (r) => r.progetti.colore === 'diretto' && !r.progetti.coloreNut, 'progetto colore non nut');
  caso('9s 8d', 'Th 7c 2s', (r) => r.progetti.scala === 'bilaterale' && r.fatta === 'niente', 'bilaterale');
  caso('9s 8d', 'Jh 7c 2s', (r) => r.progetti.scala === 'interna', 'interna (gutshot)');
  caso('Ah Qd', 'Kc Kh 5s', (r) => r.fatta === 'coppia_del_board', 'coppia del board');
  caso('Ah Kd', 'Ac Kh 5s', (r) => r.fatta === 'doppia' && r.usaEntrambe, 'doppia coppia');
  caso('Ts 9d', 'Kh 9c 2s', (r) => r.fatta === 'seconda_coppia', 'seconda coppia');
  caso('As 2d', 'Kh 9c 2s', (r) => r.fatta === 'coppia_bassa', 'coppia bassa');
  caso('4s 4d', 'Kh 9c 7s', (r) => r.fatta === 'sottocoppia', 'sottocoppia');
  caso('Js Jd', 'Kh 9c 7s', (r) => r.fatta === 'seconda_coppia', 'pocket pair fra prima e seconda carta');
  caso('8s 6d', 'Th 9c 7s', (r) => r.fatta === 'scala' && r.usaEntrambe && r.progetti.scala === null, 'scala fatta');
  caso('Ah 3h', 'Kh 9h 2h', (r) => r.fatta === 'colore' && r.progetti.colore === null, 'colore fatto');
  caso('Qh Jd', 'Th 4h 2c', (r) => r.progetti.colore === 'backdoor' && r.progetti.scala === 'backdoor' && r.overcard === 2, 'backdoor colore e scala');
  caso('5s 4d', 'Ah 3c 9s', (r) => r.progetti.scala === 'interna', 'interna verso la scala A-5');
  caso('9s 8d', 'Th 7c 2s 3d 4h', (r) => r.progetti.scala === null && r.progetti.colore === null, 'al river niente progetti');
  caso('Ah Kd', '7c 7h 7s 2d 2h', (r) => r.delBoard === true, 'il board fa già il full');
  caso('Kd Qd', '2c 7h 9s Kh', (r) => r.fatta === 'top_pair' && r.kicker === 'alto', 'top pair al turn');
  const ordine = [
    classificaMano(carte('7s 7d'), carte('Kh 7c 2s')).forza,
    classificaMano(carte('As Kd'), carte('Kh 7c 2s')).forza,
    classificaMano(carte('Ts 9d'), carte('Kh 9c 2s')).forza,
    classificaMano(carte('Ah Qd'), carte('Kc Th 5s')).forza,
  ];
  verifica(ordine[0] > ordine[1] && ordine[1] > ordine[2] && ordine[2] > ordine[3], 'forza ordinata: set > top pair > seconda > asso alto');
}

// ---------------------------------------------------------------------------
sezione('Parser dei range');
{
  const uguali = (a, b) => {
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    return ka.length === kb.length && ka.every((k, i) => k === kb[i] && Math.abs(a[k] - b[k]) < 1e-9);
  };
  verifica(uguali(leggiRange('QQ+'), { QQ: 1, KK: 1, AA: 1 }), 'QQ+');
  verifica(uguali(leggiRange('22-44'), { 22: 1, 33: 1, 44: 1 }), '22-44');
  verifica(uguali(leggiRange('A9s+'), { A9s: 1, ATs: 1, AJs: 1, AQs: 1, AKs: 1 }), 'A9s+');
  verifica(uguali(leggiRange('K9s-K7s'), { K9s: 1, K8s: 1, K7s: 1 }), 'K9s-K7s');
  verifica(uguali(leggiRange('KQ'), { KQs: 1, KQo: 1 }), 'KQ senza s/o');
  verifica(uguali(leggiRange('AJo+, A5s:0.5'), { AJo: 1, AQo: 1, AKo: 1, A5s: 0.5 }), 'AJo+ e peso');
  verifica(uguali(leggiRange('A2o-A4o, A3o:0.25'), { A2o: 1, A3o: 0.25, A4o: 1 }), "l'ultima voce vince");
  verifica(uguali(leggiRange('T9+'), { T9s: 1, T9o: 1 }), 'T9+ (kicker fino a sotto la carta alta)');
  verifica(uguali(leggiRange('KAs'), { AKs: 1 }), 'ordine dei ranghi normalizzato');
  verifica(uguali(leggiRange('22+, 33:0'), (() => { const o = leggiRange('22+'); delete o['33']; return o; })()), 'peso 0 rimuove');
  verifica(Math.abs(percentuale(leggiRange('22+')) - (78 / 1326 * 100)) < 1e-9, 'percentuale delle coppie');
  let errore = false;
  try { leggiRange('AXs'); } catch { errore = true; }
  verifica(errore, 'stringa sbagliata = errore');
}

// ---------------------------------------------------------------------------
sezione('Range preflop');
{
  const spot = spotValidi();
  console.log('  spot coperti: ' + spot.length);
  const conta = (t) => spot.filter((s) => s.tipo === t).length;
  verifica(conta('rfi') === 5 && conta('vsOpen') === 15 && conta('vs3bet') === 15 && conta('vs4bet') === 15,
    '5 rfi + 15 vsOpen + 15 vs3bet + 15 vs4bet');
  // 16 squeeze con caller HJ/CO/BTN + 4 con lo SB che chiama (squeeze del BB)
  verifica(conta('squeeze') === 20 && conta('vsSqueeze') === 40, '20 squeeze + 40 vsSqueeze (avuto ' +
    conta('squeeze') + ' + ' + conta('vsSqueeze') + ')');
  verifica(spot.length === 110, '110 spot in tutto');

  for (const s of spot) {
    const g = datiGrezzi(s);
    for (const m of TUTTE_LE_MANI) {
      const tot = (g.raise[m] || 0) + (s.tipo === 'rfi' ? 0 : (g.call[m] || 0));
      if (tot > 1 + 1e-9) verifica(false, 'dati grezzi oltre 1: ' + JSON.stringify(s) + ' ' + m + ' = ' + tot);
    }
    const st = strategia(s);
    let tuttoOk = Object.keys(st.freq).length === 169;
    for (const m of TUTTE_LE_MANI) {
      const f = st.freq[m];
      const somma = f.fold + f.call + f.raise;
      if (Math.abs(somma - 1) > 1e-6 || f.fold < 0 || f.call < 0 || f.raise < 0) tuttoOk = false;
    }
    verifica(tuttoOk, 'frequenze che sommano a 1: ' + JSON.stringify(s));
    verifica(st.freq.AA.fold === 0, 'AA mai foldato: ' + JSON.stringify(s));
    if (s.hero !== 'BB') verifica(st.freq['72o'].fold === 1, '72o foldato fuori dal BB: ' + JSON.stringify(s));
    if (s.tipo === 'rfi') {
      verifica(st.azioni.join() === 'fold,raise' && TUTTE_LE_MANI.every((m) => st.freq[m].call === 0), 'rfi senza call');
    } else {
      verifica(st.azioni.join() === 'fold,call,raise', 'azioni fold/call/raise');
    }
    verifica(typeof descriviSpot(s) === 'string' && descriviSpot(s).length > 10, 'descrizione');
  }

  // benchmark GTO noti: UTG 15-18, HJ 19-22, CO 26-30, BTN 42-48, SB 40-50; il solver
  // (tools/preflop) dà BTN e SB un filo sotto (vedi tools/preflop/README.md)
  const fasce = { UTG: [15, 18], HJ: [19, 22], CO: [26, 30], BTN: [40, 48], SB: [37, 50] };
  console.log('  Aperture (RFI):');
  for (const pos of ['UTG', 'HJ', 'CO', 'BTN', 'SB']) {
    const p = percentuale(rangeDopo({ tipo: 'rfi', hero: pos }, 'raise'));
    console.log('    ' + pos.padEnd(4) + p.toFixed(1) + '%');
    verifica(p >= fasce[pos][0] && p <= fasce[pos][1], 'RFI ' + pos + ' in fascia ' + fasce[pos].join('-') + ' (avuto ' + p.toFixed(1) + ')');
  }
  const catena = ['UTG', 'HJ', 'CO', 'BTN'];
  for (let i = 0; i < catena.length - 1; i++) {
    const a = strategia({ tipo: 'rfi', hero: catena[i] }).freq;
    const b = strategia({ tipo: 'rfi', hero: catena[i + 1] }).freq;
    // dal solver: qualche mano mista al bordo può uscire un filo meno aperta dopo
    const rotte = TUTTE_LE_MANI.filter((m) => b[m].raise < a[m].raise - 0.25);
    verifica(rotte.length <= 3, 'monotonicità ' + catena[i] + ' -> ' + catena[i + 1] + (rotte.length ? ': ' + rotte.join(' ') : ''));
    verifica(percentuale(rangeDopo({ tipo: 'rfi', hero: catena[i + 1] }, 'raise')) > percentuale(rangeDopo({ tipo: 'rfi', hero: catena[i] }, 'raise')),
      'apre di più ' + catena[i + 1] + ' che ' + catena[i]);
  }

  console.log('  Risposte alle aperture (3bet / call / totale):');
  for (const s of spot.filter((x) => x.tipo === 'vsOpen')) {
    const r = percentuale(rangeDopo(s, 'raise')), c = percentuale(rangeDopo(s, 'call'));
    console.log('    ' + (s.hero + ' vs ' + s.villain).padEnd(11) + r.toFixed(1).padStart(5) + '% ' + c.toFixed(1).padStart(5) + '% ' + (r + c).toFixed(1).padStart(5) + '%');
  }
  const bbBtn = percentuale(rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call')) +
    percentuale(rangeDopo({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'raise'));
  verifica(bbBtn > 55, 'il BB difende largo contro il BTN (' + bbBtn.toFixed(1) + '%)');
  // lo SB ora fa flat call ogni tanto (il solver lo trova utile), ma resta soprattutto 3bet-o-fold
  for (const v of ['UTG', 'HJ', 'CO', 'BTN']) {
    const c = percentuale(rangeDopo({ tipo: 'vsOpen', hero: 'SB', villain: v }, 'call'));
    verifica(c > 0 && c < 8, 'SB: qualche call ma poco contro ' + v + ' (avuto ' + c.toFixed(1) + ')');
  }
  // HJ e CO hanno un po' di call, ma meno del BTN contro la stessa apertura
  const pc = (hero, villain, az) => percentuale(rangeDopo({ tipo: 'vsOpen', hero, villain }, az));
  for (const [h, v] of [['HJ', 'UTG'], ['CO', 'UTG'], ['CO', 'HJ']]) {
    const c = pc(h, v, 'call');
    verifica(c >= 1 && c <= 8, h + ' contro ' + v + ': call contenuto 1-8% (avuto ' + c.toFixed(1) + ')');
    verifica(c < pc('BTN', v, 'call'), h + ' chiama meno del BTN contro ' + v);
  }
  for (const [v, lo, hi] of [['UTG', 25, 35], ['HJ', 28, 42]]) {
    const d = pc('BB', v, 'call') + pc('BB', v, 'raise');
    verifica(d >= lo && d <= hi, 'BB difende ' + lo + '-' + hi + '% contro ' + v + ' (avuto ' + d.toFixed(1) + ')');
  }
  const difesaBB = ['UTG', 'HJ', 'CO', 'BTN'].map((v) => pc('BB', v, 'call') + pc('BB', v, 'raise'));
  verifica(difesaBB.every((x, i) => i === 0 || x > difesaBB[i - 1]), 'la difesa del BB cresce con aperture più tarde');

  // coerenza: chi continua contro 3bet/4bet/squeeze aveva la mano nel range di arrivo
  for (const s of spot.filter((x) => x.tipo === 'vs3bet' || x.tipo === 'vs4bet' ||
    (x.tipo === 'vsSqueeze' && x.ruolo === 'apritore'))) {
    const arrivo = rangeArrivo(s);
    const st = strategia(s).freq;
    const fuori = TUTTE_LE_MANI.filter((m) => st[m].fold < 1 && !(arrivo[m] > 0));
    verifica(fuori.length === 0, 'continua solo con mani del range di arrivo: ' + JSON.stringify(s) +
      (fuori.length ? ' -> ' + fuori.join(' ') : ''));
  }

  console.log('  Contro 3bet (4bet / call) e contro 4bet (all-in / call), esempi:');
  for (const s of [
    { tipo: 'vs3bet', hero: 'UTG', villain: 'CO' }, { tipo: 'vs3bet', hero: 'BTN', villain: 'BB' },
    { tipo: 'vs3bet', hero: 'SB', villain: 'BB' }, { tipo: 'vs4bet', hero: 'BTN', villain: 'CO' },
    { tipo: 'vs4bet', hero: 'BB', villain: 'UTG' },
  ]) {
    const r = percentuale(rangeDopo(s, 'raise')), c = percentuale(rangeDopo(s, 'call'));
    console.log('    ' + descriviSpot(s) + ' -> ' + r.toFixed(1) + '% / ' + c.toFixed(1) + '%');
  }

  verifica(nomeAzione({ tipo: 'rfi', hero: 'CO' }, 'raise') === 'Rilancia 2.5bb', 'nomeAzione rfi');
  verifica(nomeAzione({ tipo: 'rfi', hero: 'SB' }, 'raise') === 'Rilancia 3bb', 'nomeAzione rfi SB');
  verifica(nomeAzione({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }, 'raise') === '3bet 7.5bb', 'nomeAzione 3bet IP');
  verifica(nomeAzione({ tipo: 'vsOpen', hero: 'SB', villain: 'BTN' }, 'raise') === '3bet 10bb', 'nomeAzione 3bet SB');
  verifica(nomeAzione({ tipo: 'vsOpen', hero: 'BB', villain: 'SB' }, 'raise') === '3bet 9bb', 'nomeAzione 3bet BB vs SB');
  verifica(nomeAzione({ tipo: 'vs3bet', hero: 'BTN', villain: 'BB' }, 'raise') === '4bet 22bb', 'nomeAzione 4bet IP');
  verifica(nomeAzione({ tipo: 'vs3bet', hero: 'UTG', villain: 'CO' }, 'raise') === '4bet 24bb', 'nomeAzione 4bet OOP');
  verifica(nomeAzione({ tipo: 'vs4bet', hero: 'BB', villain: 'BTN' }, 'raise') === 'All-in', 'nomeAzione all-in');
  verifica(nomeAzione({ tipo: 'vsOpen', hero: 'BB', villain: 'BTN' }, 'call') === 'Call', 'nomeAzione call');
  verifica(descriviSpot({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }) === 'Sei al BTN, il CO apre a 2.5bb', 'descriviSpot vsOpen');
  verifica(descriviSpot({ tipo: 'rfi', hero: 'UTG' }) === 'Sei in UTG, tutti foldano fino a te', 'descriviSpot rfi');
  let errore = false;
  try { strategia({ tipo: 'vsOpen', hero: 'UTG', villain: 'BTN' }); } catch { errore = true; }
  verifica(errore, 'spot impossibile = errore');
  verifica(POSIZIONI.length === 6, 'posizioni');
}

// ---------------------------------------------------------------------------
sezione('Piatti a tre (squeeze)');
{
  const spot = spotValidi();
  const pct = (s, az) => percentuale(rangeDopo(s, az));
  const sq = spot.filter((s) => s.tipo === 'squeeze');
  const vsq = spot.filter((s) => s.tipo === 'vsSqueeze');

  for (const s of sq) {
    const tre = { tipo: 'vsOpen', hero: s.hero, villain: s.villain };
    const r = pct(s, 'raise');
    // col solver lo squeeze può essere un po' più largo del 3bet (c'è il call morto in
    // più nel piatto), ma non molto: al massimo +40%
    verifica(r < 1.4 * pct(tre, 'raise'), 'squeeze non molto più largo del 3bet: ' + JSON.stringify(s) + ' (' +
      r.toFixed(1) + '% contro ' + pct(tre, 'raise').toFixed(1) + '%)');
    verifica(strategia(s).freq.KK.raise >= 0.9, 'KK squeeza: ' + JSON.stringify(s));
    verifica(tagliaAvversario(s) === 2.5, 'overcall costa 2.5bb: ' + JSON.stringify(s));
  }
  // overcall: il BB (chiude l'azione) più largo di chi è in posizione, lo SB poco
  for (const [v, c] of [['UTG', 'HJ'], ['UTG', 'CO'], ['HJ', 'CO']]) {
    const bbC = pct({ tipo: 'squeeze', hero: 'BB', villain: v, caller: c }, 'call');
    const btnC = pct({ tipo: 'squeeze', hero: 'BTN', villain: v, caller: c }, 'call');
    const sbC = pct({ tipo: 'squeeze', hero: 'SB', villain: v, caller: c }, 'call');
    verifica(bbC > btnC, 'overcall del BB più largo di quello del BTN (' + v + '/' + c + ': ' +
      bbC.toFixed(1) + '% contro ' + btnC.toFixed(1) + '%)');
    verifica(sbC < 4 && sbC < bbC, 'lo SB overcalla poco (meno del BB) (' + v + '/' + c + ': call ' + sbC.toFixed(1) + '%)');
  }
  {
    const bbC = pct({ tipo: 'squeeze', hero: 'BB', villain: 'UTG', caller: 'HJ' }, 'call');
    const coC = pct({ tipo: 'squeeze', hero: 'CO', villain: 'UTG', caller: 'HJ' }, 'call');
    verifica(bbC > coC, 'overcall del BB più largo di quello del CO');
  }

  for (const s of vsq) {
    const f = strategia(s).freq;
    verifica(f.AA.fold === 0 && f.KK.fold === 0, 'AA e KK continuano sempre: ' + JSON.stringify(s));
  }
  // il caller e l'apritore foldano entrambi una parte del range. Con il solver il caller
  // folda una parte più piccola del SUO range (che è già filtrato: niente mani deboli),
  // ma continua con meno mani in assoluto, contando solo quelle che arrivano allo spot.
  const continuaInArrivo = (s) => {
    const arrivo = rangeArrivo(s), f = strategia(s).freq;
    let combo = 0;
    for (const m in arrivo) combo += arrivo[m] * (1 - f[m].fold) * numeroCombo(m);
    return (combo / 1326) * 100;
  };
  // si guarda la parte del proprio range che folda
  const foldDelRange = (s) => {
    const arrivo = rangeArrivo(s), f = strategia(s).freq;
    let tot = 0, fold = 0;
    for (const m in arrivo) {
      tot += arrivo[m] * numeroCombo(m);
      fold += arrivo[m] * f[m].fold * numeroCombo(m);
    }
    return fold / tot;
  };
  for (const s of vsq.filter((x) => x.ruolo === 'caller')) {
    const gemello = vsq.find((x) => x.ruolo === 'apritore' && x.villain === s.villain && x.hero === s.altro && x.altro === s.hero);
    const fc = foldDelRange(s), fa = foldDelRange(gemello);
    verifica(gemello && fc > 0.1 && fa > 0.3, 'il caller e l\'apritore foldano parte del range: ' + s.hero + ' vs ' + s.villain +
      ' (caller ' + (fc * 100).toFixed(0) + '%, apritore ' + s.altro + ' ' + (fa * 100).toFixed(0) + '%)');
    verifica(continuaInArrivo(s) < continuaInArrivo(gemello),
      'il caller continua con meno mani dell\'apritore: ' + JSON.stringify(s));
  }

  // taglie e testi
  verifica(TAGLIE_SQUEEZE.squeezeIP === 11 && TAGLIE.squeezeSB === 13 && TAGLIE.squeezeBB === 12, 'taglie squeeze');
  const s1 = { tipo: 'squeeze', hero: 'BTN', villain: 'HJ', caller: 'CO' };
  verifica(descriviSpot(s1) === "Sei al BTN: l'HJ apre a 2.5bb, il CO chiama, tocca a te", 'descriviSpot squeeze: ' + descriviSpot(s1));
  verifica(nomeAzione(s1, 'call') === 'Overcall 2.5bb', 'nomeAzione overcall');
  verifica(nomeAzione(s1, 'raise') === 'Squeeze 11bb', 'nomeAzione squeeze IP');
  verifica(nomeAzione({ tipo: 'squeeze', hero: 'SB', villain: 'CO', caller: 'BTN' }, 'raise') === 'Squeeze 13bb', 'squeeze SB');
  verifica(nomeAzione({ tipo: 'squeeze', hero: 'BB', villain: 'CO', caller: 'BTN' }, 'raise') === 'Squeeze 12bb', 'squeeze BB');
  const v1 = { tipo: 'vsSqueeze', hero: 'CO', villain: 'BB', altro: 'BTN', ruolo: 'apritore' };
  verifica(nomeAzione(v1, 'raise') === '4bet 25bb' && tagliaRilancio(v1) === 25 && tagliaAvversario(v1) === 12, '4bet IP contro squeeze');
  const v2 = { tipo: 'vsSqueeze', hero: 'UTG', villain: 'BTN', altro: 'HJ', ruolo: 'apritore' };
  verifica(nomeAzione(v2, 'raise') === '4bet 27bb', '4bet OOP contro squeeze');
  verifica(nomeAzione(v2, 'call') === 'Call' && nomeAzione(v2, 'fold') === 'Fold', 'call/fold contro squeeze');
  // il ruolo si può omettere: si ricava dall'ordine
  const v3 = { tipo: 'vsSqueeze', hero: 'HJ', villain: 'BTN', altro: 'UTG' };
  verifica(strategia(v3) === strategia({ ...v3, ruolo: 'caller' }), 'ruolo ricavato dall\'ordine');
  for (const [s, err] of [
    [{ tipo: 'squeeze', hero: 'CO', villain: 'HJ', caller: 'BTN' }, 'caller dopo hero'],
    [{ tipo: 'squeeze', hero: 'SB', villain: 'BTN', caller: 'BB' }, 'il BB non può essere il caller'],
    [{ tipo: 'squeeze', hero: 'BTN', villain: 'CO', caller: 'CO' }, 'stesso giocatore'],
    [{ tipo: 'vsSqueeze', hero: 'UTG', villain: 'HJ', altro: 'CO', ruolo: 'apritore' }, 'squeezer prima del caller'],
    [{ tipo: 'vsSqueeze', hero: 'UTG', villain: 'BTN', altro: 'HJ', ruolo: 'caller' }, 'ruolo sbagliato'],
  ]) {
    let errore = false;
    try { strategia(s); } catch { errore = true; }
    verifica(errore, 'spot impossibile = errore (' + err + ')');
  }

  console.log('  Squeeze (squeeze / overcall):');
  for (const s of [
    { tipo: 'squeeze', hero: 'CO', villain: 'UTG', caller: 'HJ' },
    { tipo: 'squeeze', hero: 'BTN', villain: 'HJ', caller: 'CO' },
    { tipo: 'squeeze', hero: 'SB', villain: 'UTG', caller: 'BTN' },
    { tipo: 'squeeze', hero: 'SB', villain: 'CO', caller: 'BTN' },
    { tipo: 'squeeze', hero: 'BB', villain: 'UTG', caller: 'HJ' },
    { tipo: 'squeeze', hero: 'BB', villain: 'CO', caller: 'BTN' },
  ]) {
    console.log('    ' + descriviSpot(s) + ' -> ' + pct(s, 'raise').toFixed(1) + '% / ' + pct(s, 'call').toFixed(1) + '%');
  }
  console.log('  Contro squeeze (4bet / call / fold del proprio range):');
  for (const s of [
    { tipo: 'vsSqueeze', hero: 'UTG', villain: 'BTN', altro: 'HJ', ruolo: 'apritore' },
    { tipo: 'vsSqueeze', hero: 'HJ', villain: 'BTN', altro: 'UTG', ruolo: 'caller' },
    { tipo: 'vsSqueeze', hero: 'CO', villain: 'BB', altro: 'BTN', ruolo: 'apritore' },
    { tipo: 'vsSqueeze', hero: 'BTN', villain: 'BB', altro: 'CO', ruolo: 'caller' },
  ]) {
    console.log('    ' + descriviSpot(s) + ' -> ' + pct(s, 'raise').toFixed(1) + '% / ' +
      pct(s, 'call').toFixed(1) + '% / ' + (foldDelRange(s) * 100).toFixed(0) + '%');
  }
}

console.log('\n' + ok + ' controlli passati, ' + ko + ' falliti');
process.exit(ko ? 1 : 0);
