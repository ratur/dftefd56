// Pre-risoluzione notturna dei flop: per ogni (configurazione, flop) non ancora fatto risolve
// con il solver multi-strada (src/solver/strade.js), salva la strategia del flop in
// dati/flop/<config>/<flop>.json (formato compatto di src/solver/libreria.js) e aggiorna
// dati/flop/indice.json. Riprendibile: se si interrompe, al giro dopo salta quello già fatto.
//
// Uso:
//   node tools/presolvi.mjs                      tutte le configurazioni, tutti i flop
//   node tools/presolvi.mjs --config singolo_BTN_BB,singolo_CO_BB --max 20
//   node tools/presolvi.mjs --processi 7 --tempo 90 --obiettivo 0.5
//   node tools/presolvi.mjs --stima              cosa manca e quanto ci vorrà, senza risolvere
// Opzioni:
//   --config a,b       solo queste configurazioni (nomi in tools/flop.mjs --configurazioni)
//   --flop Ks7h4d,...  solo questi flop (qualsiasi forma: vengono resi canonici)
//   --max N            al massimo N flop in questo giro
//   --processi K       quanti flop in parallelo (default: core - 1, ma non più di quanti
//                      ne stanno nell'80% della RAM, vedi --mb-per-flop)
//   --mb-per-flop MB   memoria che serve a un flop (default 4500, misurato col solver di oggi)
//   --tempo S          tempo massimo per flop, in secondi (default 1200)
//   --iterazioni N     iterazioni massime per flop (default 1e6: decidono tempo e obiettivo)
//   --obiettivo X      sfruttabilità a cui fermarsi, in % del piatto (default 1)
//   --campionamento k  carte del turn per iterazione (default: decide il solver)
//   --rifai            risolve di nuovo anche i flop già fatti
//   --memoria MB       limite di memoria di ogni processo di calcolo
//   --motore percorso  modulo con risolviStrade/estraiPrimaStrada (default src/solver/strade.js)
//   --cartella dir     dove salvare (default dati/flop)
//   --senza-veglia     non impedire a Windows di andare in sospensione mentre lavora
//
// Tempi misurati il 21-12-2026 (PC dell'utente, 16 thread, solver strade.js ANCORA IN LAVORAZIONE),
// singolo_BTN_BB su Ks7h4d con i range interi (~1100 combo per parte):
//   - 6 iterazioni in 234 s senza campionamento, 59 iterazioni in 242 s con 4 carte del turn per
//     iterazione; sfruttabilità ancora 120-140% del piatto (lontanissima dall'obiettivo 0.5%);
//     ogni misura esatta della sfruttabilità costa ~60-100 s;
//   - memoria ~4 GB per flop (quindi su questo PC al massimo ~5 flop in parallelo, non 15);
//   - file compatto 21 KB per flop (152 KB in chiaro), 10 nodi del flop.
// Con questi numeri il lotto non si può ancora lanciare: servirebbero ore per flop. Il conto da
// rifare quando il solver è pronto: ore = 9 configurazioni x 120 flop x secondi per flop / (3600 x
// processi). Per stare in una notte (8 h) con 5 processi bisogna scendere a ~2 minuti per flop
// (lotto intero ~7-8 h); con 30 s per flop ne bastano 2 di ore.

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism, cpus, totalmem } from 'node:os';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { configurazioni, SOTTOINSIEME, taglieLibreria } from './flop.mjs';
import { comprimiEstratto, formaCanonica, carteDiFlop } from '../src/solver/libreria.js';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const RADICE = path.resolve(QUI, '..');
let CARTELLA = path.join(RADICE, 'dati', 'flop');
let INDICE = path.join(CARTELLA, 'indice.json');

// ---------------------------------------------------------------------------
// Processo di calcolo

if (!isMainThread) {
  const { motore } = workerData;
  const { risolviStrade, estraiPrimaStrada } = await import(motore);
  const cfgs = new Map(configurazioni().map((c) => [c.nome, c]));
  parentPort.on('message', (lavoro) => {
    const t0 = Date.now();
    try {
      const c = cfgs.get(lavoro.config);
      const parametri = {
        board: carteDiFlop(lavoro.flop), rangeOOP: c.rangeOOP, rangeIP: c.rangeIP, pot: c.pot, stack: c.stack,
        tempoMax: lavoro.tempo * 1000, obiettivo: lavoro.obiettivo,
        // le misure che l'app propone al flop (src/postflop/misure.js) e albero ridotto: al river
        // niente rilanci (misurato: ~1,5% in 15 min invece di 61% in 5)
        ...taglieLibreria(),
      };
      if (lavoro.iterazioni) parametri.iterazioni = lavoro.iterazioni;
      if (lavoro.campionamento) parametri.campionamento = { turn: lavoro.campionamento };
      const sol = risolviStrade(parametri);
      const estratto = estraiPrimaStrada(sol);
      estratto.meta = {
        ...(estratto.meta || {}), config: c.nome, oop: c.oop, ip: c.ip, pot: c.pot, stack: c.stack,
        iterazioni: sol.iterazioniFatte, ms: Date.now() - t0,
      };
      if (estratto.sfruttabilita === undefined) estratto.sfruttabilita = sol.sfruttabilita;
      const testo = JSON.stringify(comprimiEstratto(estratto));
      parentPort.postMessage({ ok: true, ...lavoro, testo, sfruttabilita: sol.sfruttabilita, iterazioni: sol.iterazioniFatte, ms: Date.now() - t0 });
    } catch (e) {
      parentPort.postMessage({ ok: false, ...lavoro, errore: String((e && e.stack) || e), ms: Date.now() - t0 });
    }
  });
}

// ---------------------------------------------------------------------------
// Utilità

function opzioni(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2);
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) o[k] = true;
    else { o[k] = v; i++; }
  }
  return o;
}

function scriviAtomico(file, testo) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp' + process.pid;
  fs.writeFileSync(tmp, testo);
  fs.renameSync(tmp, file);
}

function durata(ms) {
  if (!Number.isFinite(ms)) return '?';
  const m = Math.round(ms / 60000);
  if (m < 1) return Math.round(ms / 1000) + ' s';
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
}

const oraDi = (d) => d.toTimeString().slice(0, 5);

function leggiIndice(cfgs) {
  let indice = { versione: 1, aggiornato: null, configurazioni: {} };
  try { indice = JSON.parse(fs.readFileSync(INDICE, 'utf8')); } catch (e) { /* primo giro */ }
  indice.configurazioni = indice.configurazioni || {};
  // file risolti che l'indice non conosce (interruzione fra file e indice): li recupera
  for (const c of cfgs) {
    const dir = path.join(CARTELLA, c.nome);
    const voce = voceConfig(indice, c);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      const flop = f.slice(0, -5);
      if (voce.flop[flop]) continue;
      try {
        const file = path.join(dir, f);
        const dati = JSON.parse(fs.readFileSync(file, 'utf8'));
        const st = fs.statSync(file);
        voce.flop[flop] = { sfr: arrotonda(dati.sfruttabilita), data: st.mtime.toISOString().slice(0, 10), kb: Math.round(st.size / 1024), ms: dati.meta && dati.meta.ms };
      } catch (e) { /* file rovinato: verrà rifatto */ }
    }
  }
  return indice;
}

function voceConfig(indice, c) {
  const v = indice.configurazioni[c.nome] || (indice.configurazioni[c.nome] = { flop: {} });
  Object.assign(v, { tipo: c.tipo, oop: c.oop, ip: c.ip, pot: c.pot, stack: c.stack, flop: v.flop || {} });
  return v;
}

const arrotonda = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);

// Impedisce la sospensione di Windows finché questo processo è vivo (come fanno i lettori video):
// un PowerShell nascosto chiama SetThreadExecutionState e si chiude quando finiamo.
function restaSveglio() {
  if (process.platform !== 'win32') return null;
  const script = [
    "$f = '[DllImport(\"kernel32.dll\")] public static extern uint SetThreadExecutionState(uint e);'",
    '$t = Add-Type -MemberDefinition $f -Name Veglia -Namespace Presolvi -PassThru',
    '$null = $t::SetThreadExecutionState([uint32]2147483649)',
    'while (Get-Process -Id ' + process.pid + ' -ErrorAction SilentlyContinue) { Start-Sleep -Seconds 30 }',
  ].join('; ');
  try {
    const cod = Buffer.from(script, 'utf16le').toString('base64');
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', cod], { stdio: 'ignore', windowsHide: true });
    p.on('error', () => {});
    return p;
  } catch (e) { return null; }
}

// ---------------------------------------------------------------------------
// Processo principale

async function principale() {
  const o = opzioni(process.argv.slice(2));
  if (o.cartella) { CARTELLA = path.resolve(String(o.cartella)); INDICE = path.join(CARTELLA, 'indice.json'); }
  const tutte = configurazioni();
  let cfgs = tutte;
  if (o.config) {
    const voluti = String(o.config).split(',');
    cfgs = tutte.filter((c) => voluti.includes(c.nome));
    const sconosciute = voluti.filter((v) => !tutte.some((c) => c.nome === v));
    if (sconosciute.length) {
      console.log('Configurazioni sconosciute: ' + sconosciute.join(', '));
      console.log('Quelle che ci sono: ' + tutte.map((c) => c.nome).join(', '));
      process.exit(1);
    }
  }
  let flop = SOTTOINSIEME;
  if (o.flop) flop = String(o.flop).split(',').map((f) => formaCanonica(carteDiFlop(f.trim())).flop);

  const indice = leggiIndice(cfgs);
  const lavori = [];
  for (const c of cfgs) {
    voceConfig(indice, c);
    for (const f of flop) {
      const file = path.join(CARTELLA, c.nome, f + '.json');
      if (!o.rifai && fs.existsSync(file) && indice.configurazioni[c.nome].flop[f]) continue;
      lavori.push({ config: c.nome, flop: f });
    }
  }
  const max = o.max ? Number(o.max) : Infinity;
  if (lavori.length > max) lavori.length = max;

  const nCore = typeof availableParallelism === 'function' ? availableParallelism() : cpus().length;
  // la RAM conta quanto i core: un flop di piatto singolo col solver di oggi tiene ~4 GB
  const mbPerFlop = Number(o['mb-per-flop']) || 4500;
  const perMemoria = Math.max(1, Math.floor((totalmem() / 1048576) * 0.8 / mbPerFlop));
  const K = Math.max(1, Math.min(Number(o.processi) || Math.max(1, nCore - 1), perMemoria, lavori.length || 1));
  if (Number(o.processi) > perMemoria) {
    console.log('Attenzione: ' + o.processi + ' processi non stanno in memoria (~' + mbPerFlop + ' MB ciascuno): ne uso ' + perMemoria + '.');
  }
  const tempo = Number(o.tempo) || 1200;
  const obiettivo = o.obiettivo !== undefined ? Number(o.obiettivo) : 1;
  // di default si ferma per tempo o per obiettivo, non per numero di iterazioni
  const iterazioni = o.iterazioni ? Number(o.iterazioni) : 1e6;

  // tempo medio per flop già misurato (per la stima iniziale)
  const misurati = [];
  for (const nome in indice.configurazioni) for (const f in indice.configurazioni[nome].flop) {
    const ms = indice.configurazioni[nome].flop[f].ms;
    if (ms > 0) misurati.push(ms);
  }
  const mediaVecchia = misurati.length ? misurati.reduce((a, b) => a + b, 0) / misurati.length : tempo * 1000;

  const fatti = cfgs.map((c) => c.nome + ' ' + Object.keys(indice.configurazioni[c.nome].flop).length + '/' + flop.length);
  console.log('Libreria dei flop: ' + CARTELLA);
  console.log('Già fatti: ' + fatti.join(', '));
  console.log('Da fare in questo giro: ' + lavori.length + ' flop, ' + K + ' in parallelo, al massimo ' + tempo + ' s ciascuno, obiettivo ' + obiettivo + '% del piatto.');
  console.log('Stima: ' + durata((lavori.length * mediaVecchia) / K) + (misurati.length ? ' (media misurata ' + Math.round(mediaVecchia / 1000) + ' s per flop)' : ' (nessuna misura ancora: uso il tempo massimo)'));
  if (o.stima || !lavori.length) {
    if (!lavori.length) console.log('Niente da fare: è tutto risolto.');
    return;
  }

  const motore = o.motore ? pathToFileURL(path.resolve(String(o.motore))).href : pathToFileURL(path.join(RADICE, 'src', 'solver', 'strade.js')).href;
  if (!o.motore && !fs.existsSync(fileURLToPath(motore))) {
    console.log('Manca il solver: ' + fileURLToPath(motore));
    process.exit(1);
  }
  const veglia = o['senza-veglia'] ? null : restaSveglio();

  const t0 = Date.now();
  let prossimo = 0, finiti = 0, errori = 0, kbTot = 0;
  const workers = [];
  let chiusi = 0;

  await new Promise((fine) => {
    const assegna = (w) => {
      if (prossimo >= lavori.length) { w.terminate(); return; }
      const l = lavori[prossimo++];
      w.postMessage({ ...l, tempo, obiettivo, iterazioni, campionamento: o.campionamento ? Number(o.campionamento) : undefined });
    };
    const fineWorker = () => { if (++chiusi === workers.length) fine(); };
    const opzioniWorker = { workerData: { motore } };
    if (o.memoria) opzioniWorker.resourceLimits = { maxOldGenerationSizeMb: Number(o.memoria) };
    for (let i = 0; i < K; i++) {
      const w = new Worker(new URL(import.meta.url), opzioniWorker);
      workers.push(w);
      w.on('message', (r) => {
        finiti++;
        const quanti = '[' + finiti + '/' + lavori.length + ']';
        if (r.ok) {
          const file = path.join(CARTELLA, r.config, r.flop + '.json');
          scriviAtomico(file, r.testo);
          const kb = Math.round(Buffer.byteLength(r.testo) / 1024);
          kbTot += kb;
          indice.configurazioni[r.config].flop[r.flop] = { sfr: arrotonda(r.sfruttabilita), data: new Date().toISOString().slice(0, 10), kb, ms: r.ms };
          indice.aggiornato = new Date().toISOString();
          scriviAtomico(INDICE, JSON.stringify(indice));
          const trascorso = Date.now() - t0;
          const mancano = lavori.length - finiti;
          const stima = finiti >= K ? (trascorso / finiti) * mancano : (mancano * (trascorso / finiti)) / K;
          console.log(quanti + ' ' + r.config.padEnd(15) + ' ' + r.flop + '  ' + String(Math.round(r.ms / 1000)).padStart(4) + ' s  sfrutt. ' +
            (Number.isFinite(r.sfruttabilita) ? r.sfruttabilita.toFixed(2) + '%' : '?') + '  ' + kb + ' KB  | mancano ' + mancano +
            (mancano ? ', ~' + durata(stima) + ' (fine verso le ' + oraDi(new Date(Date.now() + stima)) + ')' : ''));
        } else {
          errori++;
          console.log(quanti + ' ERRORE ' + r.config + ' ' + r.flop + ': ' + r.errore.split('\n').slice(0, 3).join(' | '));
        }
        assegna(w);
      });
      w.on('error', (e) => {
        errori++;
        console.log('Un processo di calcolo si è fermato: ' + String((e && e.message) || e));
      });
      w.on('exit', fineWorker);
      assegna(w);
    }
    process.on('SIGINT', () => {
      console.log('\nInterrotto. Quello già salvato resta: al prossimo avvio riparte da qui.');
      for (const w of workers) w.terminate();
      if (veglia) veglia.kill();
      process.exit(130);
    });
  });

  if (veglia) veglia.kill();
  const ok = finiti - errori;
  console.log('\nFatto: ' + ok + ' flop in ' + durata(Date.now() - t0) + (errori ? ', ' + errori + ' errori' : '') +
    (ok ? ', in media ' + Math.round(kbTot / ok) + ' KB per flop' : '') + '.');
}

// avvio (in fondo: prima devono esistere tutte le funzioni e le costanti qui sopra)
if (isMainThread) await principale();
