// Test dell'allenamento preflop alle varie profondità di stack: node test/preflop-stack.test.mjs
//
// Controlla per 40, 60, 100 e 150bb: generazione degli spot, frequenze che sommano a 1,
// spiegazioni senza "undefined", tavolo con gli stack giusti, legenda e nomi coerenti.
// Se il motore dei range non supporta ancora uno stack, l'allenamento deve ricadere su 100bb
// senza rompersi (e il test lo segnala come avviso, non come errore).
import * as Range from '../src/motore/range.js';
import {
  generaSpotPreflop, creaSpot, chiaveSpot, strategiaCache, rangeDiArrivo, stackDisponibili,
  stackFunziona, leggiStack, spotDelloStack, conStack,
} from '../src/allenamento/preflop.js';
import { spiegaPreflop } from '../src/allenamento/spiegazioni.js';
import { postiPreflop, legenda, nomeRilancio } from '../src/ui/vista.js';
import { TUTTE_LE_MANI } from '../src/motore/carte.js';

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

function testoValido(t) {
  return typeof t === 'string' && t.trim().length > 20 && !/undefined|NaN|null|\$\{|\[object|Infinity/.test(t);
}

const STACK = [40, 60, 100, 150];
const supportati = STACK.filter((s) => stackDisponibili().includes(s) && stackFunziona(s));

sezione('Stack disponibili');
console.log('  motore: STACK_DISPONIBILI = ' + JSON.stringify(Range.STACK_DISPONIBILI) + ', funzionanti: ' + supportati.join(', '));
verifica(supportati.includes(100), '100bb funziona sempre');
for (const s of STACK) if (!supportati.includes(s)) console.log(`  AVVISO: ${s}bb non è ancora supportato dal motore dei range (si ricade su 100bb)`);
verifica(leggiStack('40') === (supportati.includes(40) ? 40 : 100), "leggiStack('40')");
verifica(leggiStack(undefined) === 100, 'leggiStack senza valore = 100');
verifica(leggiStack('tutti') === null, "leggiStack('tutti') = null (a caso)");
verifica(leggiStack(77) === 100, 'stack sconosciuto: si ricade su 100');
verifica(!('stack' in conStack({ tipo: 'rfi', hero: 'BTN', stack: 100 })), 'a 100bb lo spot non ha il campo stack');

// --- Generazione ---------------------------------------------------------------
for (const s of STACK) {
  sezione(`Generazione a ${s}bb`);
  const atteso = supportati.includes(s) ? s : 100;
  const rng = rngSeme(1000 + s);
  const tipiVisti = new Set();
  let crash = 0;
  for (let i = 0; i < 400; i++) {
    let sp;
    try { sp = generaSpotPreflop({ stack: String(s), rng }); } catch (e) {
      crash++;
      if (crash <= 3) console.log('  errore: ' + e.message);
      continue;
    }
    tipiVisti.add(sp.spot.tipo);
    const st = sp.spot.stack ?? 100;
    if (i < 3 || st !== atteso) verifica(st === atteso, `spot a ${s}bb ha stack ${st} (atteso ${atteso})`);
    verifica(sp.stack === atteso, `sp.stack = ${atteso}`);
    // frequenze
    const somma = sp.azioni.reduce((a, x) => a + (sp.freq[x.id] || 0), 0);
    if (Math.abs(somma - 1) > 1e-6) verifica(false, `frequenze che sommano a 1 (${sp.mano} ${sp.descrizione}: ${somma})`);
    else ok++;
    if (Object.values(sp.freq).some((f) => !(f >= 0 && f <= 1))) verifica(false, `frequenze fra 0 e 1 (${sp.mano} ${sp.descrizione})`);
    // testi
    if (!testoValido(sp.spiegazione)) verifica(false, `spiegazione valida: ${sp.mano} ${sp.descrizione} -> ${sp.spiegazione}`);
    else ok++;
    if (!testoValido(sp.descrizione)) verifica(false, `descrizione valida: ${sp.descrizione}`);
    if (sp.azioni.some((a) => !a.etichetta || /undefined|NaN/.test(a.etichetta))) verifica(false, `etichette azioni: ${JSON.stringify(sp.azioni)}`);
    // categoria per l'ELO senza lo stack
    verifica(sp.categoria === `pre:${sp.spot.tipo}:${sp.spot.hero}`, `categoria senza stack (${sp.categoria})`);
    // mano coerente con il range di arrivo
    const arr = rangeDiArrivo(sp.spot);
    if (arr && !(arr[sp.mano] > 0)) verifica(false, `mano ${sp.mano} fuori dal range di arrivo di ${sp.descrizione}`);
    // tavolo
    const { posti, pot, stack } = postiPreflop(sp.spot);
    verifica(stack === atteso, `tavolo a ${atteso}bb`);
    if (posti.some((p) => !(p.stack >= 0) || Math.abs(p.stack + p.puntata - atteso) > 1e-9)) {
      verifica(false, `stack del tavolo: ${JSON.stringify(posti)}`);
    }
    if (!(pot > 1.4)) verifica(false, `piatto ${pot}`);
    // legenda e nome del rilancio
    const leg = legenda(sp.spot);
    if (/undefined|NaN/.test(leg)) verifica(false, 'legenda senza undefined');
    if (!sp.azioni.some((a) => a.id === 'raise') && /c-raise/.test(leg)) verifica(false, `legenda senza rilancio quando non si può rilanciare (${sp.descrizione})`);
  }
  verifica(crash === 0, `nessun crash a ${s}bb (${crash})`);
  verifica(tipiVisti.size === 6, `tutti i tipi di spot escono a ${s}bb (${[...tipiVisti].join(', ')})`);
}

sezione("Stack 'tutti': pesca fra gli stack");
{
  const rng = rngSeme(7);
  const visti = new Set();
  for (let i = 0; i < 200; i++) visti.add(generaSpotPreflop({ stack: 'tutti', rng }).stack);
  verifica([...visti].every((s) => supportati.includes(s)), 'solo stack supportati');
  verifica(visti.size === supportati.length, `escono tutti gli stack supportati (${[...visti].join(', ')})`);
}

sezione('Filtri tipo e posizione con lo stack');
for (const s of supportati) {
  const rng = rngSeme(s);
  for (const tipo of ['rfi', 'vsOpen', 'vs3bet', 'vs4bet', 'squeeze', 'vsSqueeze']) {
    const sp = generaSpotPreflop({ tipo, stack: s, rng });
    verifica(sp.spot.tipo === tipo && (sp.spot.stack ?? 100) === s, `${tipo} a ${s}bb`);
  }
  const sp = generaSpotPreflop({ tipo: 'rfi', posizione: 'BTN', stack: s, rng });
  verifica(sp.spot.hero === 'BTN', `apertura dal BTN a ${s}bb`);
}

// --- Cache e chiavi --------------------------------------------------------------
sezione('Cache per stack');
{
  const base = { tipo: 'rfi', hero: 'CO' };
  const chiavi = new Set(supportati.map((s) => chiaveSpot(conStack(base, s))));
  verifica(chiavi.size === supportati.length, 'una chiave diversa per ogni stack');
  verifica(chiaveSpot(base) === chiaveSpot({ ...base, stack: 100 }), '100bb con o senza campo stack: stessa chiave');
  if (supportati.length > 1) {
    const a = strategiaCache(conStack(base, supportati[0]));
    const b = strategiaCache(conStack(base, 100));
    verifica(a !== b, 'strategie diverse in cache per stack diversi');
  }
}

// --- Tutti gli spot e tutte le mani --------------------------------------------
sezione('Spiegazioni per tutti gli spot e tutte le mani');
for (const s of supportati) {
  let errati = 0, totale = 0, frasiStack = 0;
  for (const spot of spotDelloStack(s)) {
    const strat = strategiaCache(spot);
    for (const m of TUTTE_LE_MANI) {
      const f = strat.freq[m];
      const somma = strat.azioni.reduce((a, k) => a + (f[k] || 0), 0);
      if (Math.abs(somma - 1) > 1e-5) { errati++; if (errati <= 3) console.log(`  somma ${somma} in ${JSON.stringify(spot)} ${m}`); }
      const freq = Object.fromEntries(strat.azioni.map((k) => [k, f[k] || 0]));
      const t = spiegaPreflop(spot, m, freq);
      totale++;
      if (!testoValido(t)) { errati++; if (errati <= 3) console.log(`  testo: ${JSON.stringify(spot)} ${m}: ${t}`); }
      if (s !== 100 && t.includes(`${s}bb`)) frasiStack++;
    }
  }
  verifica(errati === 0, `${s}bb: ${totale} spiegazioni e frequenze valide (${errati} errori)`);
  if (s !== 100) {
    console.log(`  ${s}bb: ${Math.round((frasiStack / totale) * 100)}% delle spiegazioni parla dello stack`);
    verifica(frasiStack / totale > 0.5, `a ${s}bb la maggior parte delle spiegazioni parla dello stack`);
  }
}

// --- Coerenza con le taglie ---------------------------------------------------
sezione('Taglie e nomi del rilancio');
for (const s of supportati) {
  const T = typeof Range.taglie === 'function' ? Range.taglie(s) : Range.TAGLIE;
  const rfi = conStack({ tipo: 'rfi', hero: 'CO' }, s);
  const { posti } = postiPreflop(conStack({ tipo: 'vsOpen', hero: 'BTN', villain: 'CO' }, s));
  verifica(posti.find((p) => p.pos === 'CO').puntata === T.open, `apertura del CO a ${s}bb = ${T.open}`);
  verifica(Range.tagliaRilancio(rfi) === T.open, `tagliaRilancio rfi a ${s}bb`);
  for (const spot of spotDelloStack(s)) {
    if (spot.tipo === 'rfi') continue;
    const { posti: p } = postiPreflop(spot);
    const v = p.find((x) => x.pos === spot.villain);
    const atteso = Range.tagliaAvversario(spot);
    if (Math.abs(v.puntata - atteso) > 1e-9) verifica(false, `puntata di ${spot.villain} sul tavolo = ${atteso} (${Range.descriviSpot(spot)}: ${v.puntata})`);
    else ok++;
    const allin = Range.tagliaRilancio(spot) >= T.allIn;
    const nome = nomeRilancio(spot.tipo, spot);
    if (allin !== (nome === 'All-in')) verifica(false, `nome del rilancio coerente a ${s}bb (${Range.descriviSpot(spot)}: ${nome})`);
    else ok++;
  }
}
if (supportati.includes(40)) {
  const sp = creaSpot({ tipo: 'vs4bet', hero: 'BTN', villain: 'CO', stack: 40 }, 'AKs', null);
  verifica(!sp.azioni.some((a) => a.id === 'raise'), 'a 40bb contro la 4bet (all-in) non si rilancia');
  verifica(/all-in/i.test(sp.spiegazione), `a 40bb la spiegazione contro la 4bet parla di all-in: ${sp.spiegazione}`);
  const v3 = creaSpot({ tipo: 'vs3bet', hero: 'CO', villain: 'BTN', stack: 40 }, 'A5s', null);
  verifica(/all-in/i.test(v3.azioni.find((a) => a.id === 'raise').etichetta), `a 40bb la 4bet si chiama all-in (${v3.azioni.map((a) => a.etichetta).join(' / ')})`);
}

// --- Ripasso -------------------------------------------------------------------
sezione('Ripasso: lo spot conserva lo stack');
for (const s of supportati) {
  const sp = generaSpotPreflop({ stack: s, rng: rngSeme(s + 3) });
  const salvato = JSON.parse(JSON.stringify({ spot: sp.spot, mano: sp.mano, carte: sp.carte }));
  const di = creaSpot(salvato.spot, salvato.mano, salvato.carte);
  verifica(di.stack === s && di.descrizione === sp.descrizione, `ripasso a ${s}bb`);
  verifica(JSON.stringify(di.freq) === JSON.stringify(sp.freq), `ripasso a ${s}bb: stesse frequenze`);
}
{
  // un errore salvato con uno stack che il motore non conosce: ricade su 100bb senza crash
  let ok2 = true;
  try { creaSpot({ tipo: 'rfi', hero: 'BTN', stack: 33 }, 'AKs', ['As', 'Ks']); } catch (e) { ok2 = false; }
  verifica(ok2, 'ripasso con stack sconosciuto non rompe');
}

console.log(`\nRisultato: ${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
