// Test di missioni, sessioni a punti e sblocchi: node test/missioni.test.mjs
import { readFileSync } from 'node:fs';
import { assicuraMissioni, aggiornaMissioni, elencoMissioni, lunediDi, GIORNALIERE, SETTIMANALI } from '../src/missioni.js';
import { nuovaSessione, aggiungiASessione, statoSessione, votoDa, BONUS_XP } from '../src/sessioni.js';
import { SBLOCCHI, sbloccatiFino, nuoviSblocchi, classiTema, classeCornice, avatarSbloccati, prossimoSblocco } from '../src/sblocchi.js';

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
function piuGiorni(g, n) {
  const [a, m, d] = g.split('-').map(Number);
  const x = new Date(Date.UTC(a, m - 1, d + n));
  return x.toISOString().slice(0, 10);
}
const testoOk = (t) => typeof t === 'string' && t.trim().length > 3 && !/undefined|NaN|null|\$\{|\[object|e'/.test(t);
const decisione = (extra = {}) => ({
  tipo: 'decisione', modo: 'preflop', categoria: 'pre:rfi:CO', gruppo: 'pre-apertura',
  esito: 'perfetto', punteggio: 1, perditaBb: 0, numeroGiocatori: 2, strada: null, serie: 1, giorno: '2026-12-21', ...extra,
});

// --- Pool ---------------------------------------------------------------------
sezione('Pool delle missioni');
verifica(GIORNALIERE.length >= 18, `almeno 18 giornaliere (${GIORNALIERE.length})`);
verifica(SETTIMANALI.length >= 7, `almeno 7 settimanali (${SETTIMANALI.length})`);
verifica(new Set([...GIORNALIERE, ...SETTIMANALI].map((t) => t.id)).size === GIORNALIERE.length + SETTIMANALI.length, 'id unici nel pool');
for (const t of GIORNALIERE) {
  verifica(t.xp >= 40 && t.xp <= 80, `XP giornaliera ${t.id} fra 40 e 80`);
  verifica(testoOk(t.titolo) && testoOk(t.descrizione), `testi ${t.id}`);
  verifica(t.obiettivo >= 1, `obiettivo ${t.id}`);
}
for (const t of SETTIMANALI) {
  verifica(t.xp >= 200 && t.xp <= 300, `XP settimanale ${t.id} fra 200 e 300`);
  verifica(testoOk(t.titolo) && testoOk(t.descrizione), `testi ${t.id}`);
}

// --- Determinismo e duplicati -------------------------------------------------
sezione('Determinismo per data, nessun duplicato');
{
  const a = {}, b = {};
  assicuraMissioni(a, '2026-12-21');
  assicuraMissioni(b, '2026-12-21');
  verifica(JSON.stringify(a.missioni) === JSON.stringify(b.missioni), 'stesse missioni per lo stesso giorno');
  const prima = JSON.stringify(a.missioni);
  assicuraMissioni(a, '2026-12-21');
  verifica(JSON.stringify(a.missioni) === prima, 'assicuraMissioni è idempotente');

  const visti = new Set();
  let diverseDaIeri = 0;
  let prec = null;
  for (let i = 0; i < 120; i++) {
    const g = piuGiorni('2026-01-01', i);
    const d = {};
    const el = assicuraMissioni(d, g);
    const ids = el.giornaliere.map((m) => m.id);
    verifica(ids.length === 3, `${g}: 3 giornaliere`);
    verifica(new Set(ids).size === 3, `${g}: giornaliere senza duplicati`);
    const fam = el.giornaliere.map((m) => GIORNALIERE.find((t) => t.id === m.id).famiglia);
    verifica(new Set(fam).size === 3, `${g}: famiglie diverse`);
    verifica(el.settimanale && el.settimanale.tipo === 'settimanale', `${g}: una settimanale`);
    verifica(el.giornaliere.every((m) => m.scade === g && !m.completata && m.fatto === 0), `${g}: scadenza e stato iniziale`);
    ids.forEach((x) => visti.add(x));
    if (prec && ids.join() !== prec) diverseDaIeri++;
    prec = ids.join();
  }
  verifica(visti.size >= 15, `in 120 giorni escono molte missioni diverse (${visti.size})`);
  verifica(diverseDaIeri >= 100, `quasi ogni giorno cambiano (${diverseDaIeri}/119)`);
}

sezione('Punti deboli');
{
  const d = {};
  const el = assicuraMissioni(d, '2026-12-21', [{ id: 'pre-difesa-bb', nome: 'Difesa dal BB' }, { id: 'river', nome: 'River' }]);
  const deb = el.giornaliere[0];
  verifica(deb.id === 'debole:pre-difesa-bb', 'la prima giornaliera è sul primo punto debole');
  verifica(deb.descrizione.includes('Difesa dal BB'), 'la descrizione nomina il gruppo');
  verifica(!el.giornaliere.some((m) => m.id === 'difesa-bb'), 'niente doppione della stessa situazione');
  verifica(new Set(el.giornaliere.map((m) => m.id)).size === 3, '3 giornaliere diverse anche coi punti deboli');
  // un gruppo che nessuno conosce non rompe niente
  const x = {};
  const ex = assicuraMissioni(x, '2026-12-21', [{ id: 'gruppo-misterioso', nome: 'Boh' }]);
  verifica(ex.giornaliere.length === 3, 'gruppo sconosciuto: comunque 3 missioni');
  aggiornaMissioni(x, decisione({ gruppo: 'gruppo-misterioso', punteggio: 0.9 }));
  verifica(elencoMissioni(x).giornaliere[0].fatto === 1, 'gruppo sconosciuto: la missione avanza col suo gruppo');
  aggiornaMissioni(x, decisione({ gruppo: undefined, categoria: undefined }));
  aggiornaMissioni(x, { tipo: 'sconosciuto', giorno: '2026-12-21' });
  verifica(true, 'eventi strani non lanciano eccezioni');
}

// --- Rinnovo ------------------------------------------------------------------
sezione('Rinnovo giornaliero e settimanale');
{
  verifica(lunediDi('2026-12-21') === '2026-12-21', '21-12-2026 è lunedì');
  verifica(lunediDi('2026-12-27') === '2026-12-21', 'domenica 27 sta nella settimana del 21');
  verifica(lunediDi('2026-12-28') === '2026-12-28', 'lunedì 28 apre una settimana nuova');
  verifica(lunediDi('2027-01-01') === '2026-12-28', 'a capodanno la settimana parte dal 28');

  const d = {};
  assicuraMissioni(d, '2026-12-21');
  const sett = d.missioni.settimanale.id;
  verifica(d.missioni.settimanale.scade === '2026-12-27', 'la settimanale scade domenica');
  aggiornaMissioni(d, decisione());
  const fattoSett = d.missioni.settimanale.fatto;
  assicuraMissioni(d, '2026-12-22');
  verifica(d.missioni.giorno === '2026-12-22' && d.missioni.giornaliere.every((m) => m.scade === '2026-12-22' && m.fatto === 0), 'il giorno dopo le giornaliere sono nuove');
  verifica(d.missioni.settimanale.id === sett && d.missioni.settimanale.fatto === fattoSett, 'la settimanale resta con i suoi progressi');
  assicuraMissioni(d, '2026-12-28');
  verifica(d.missioni.settimana === '2026-12-28' && d.missioni.settimanale.scade === '2027-01-03' && d.missioni.settimanale.fatto === 0, 'lunedì dopo: settimanale nuova');
  // l'evento con un giorno nuovo rinnova da solo
  aggiornaMissioni(d, decisione({ giorno: '2026-12-29' }));
  verifica(d.missioni.giorno === '2026-12-29', 'aggiornaMissioni rinnova le missioni scadute');
  // le settimane cambiano missione abbastanza
  const sett6 = new Set();
  for (let i = 0; i < 10; i++) { const x = {}; assicuraMissioni(x, piuGiorni('2026-01-05', 7 * i)); sett6.add(x.missioni.settimanale.id); }
  verifica(sett6.size >= 4, `in 10 settimane almeno 4 settimanali diverse (${sett6.size})`);
}

// --- Progresso e completamento ------------------------------------------------
sezione('Progresso e completamento');
function conMissione(id, giorno = '2026-12-21') {
  const d = {};
  assicuraMissioni(d, giorno);
  const t = [...GIORNALIERE, ...SETTIMANALI].find((x) => x.id === id);
  const tipo = GIORNALIERE.includes(t) ? 'giornaliera' : 'settimanale';
  const m = { id, modello: id, titolo: t.titolo, descrizione: t.descrizione, fatto: 0, obiettivo: t.obiettivo, xp: t.xp, completata: false, scade: giorno, tipo };
  if (tipo === 'giornaliera') d.missioni.giornaliere = [m]; else { d.missioni.giornaliere = []; d.missioni.settimanale = m; }
  d.provata = id;
  return d;
}
// la missione messa da conMissione (la settimanale resta anche quando cambiano le giornaliere)
const prima = (d) => [...d.missioni.giornaliere, d.missioni.settimanale].find((m) => m && m.id === d.provata);
{
  const d = conMissione('difesa-bb');
  let completate = [];
  for (let i = 0; i < 14; i++) completate.push(...aggiornaMissioni(d, decisione({ gruppo: 'pre-difesa-bb', punteggio: 0.85 })));
  aggiornaMissioni(d, decisione({ gruppo: 'pre-difesa-bb', punteggio: 0.5 }));
  aggiornaMissioni(d, decisione({ gruppo: 'pre-apertura', punteggio: 1 }));
  verifica(prima(d).fatto === 14 && completate.length === 0, 'contano solo le difese dal BB sopra soglia');
  completate = aggiornaMissioni(d, decisione({ gruppo: 'pre-difesa-bb', punteggio: 0.8 }));
  verifica(completate.length === 1 && completate[0].id === 'difesa-bb' && completate[0].xp === 60 && testoOk(completate[0].titolo), 'alla quindicesima si completa e torna { id, titolo, xp }');
  const ancora = aggiornaMissioni(d, decisione({ gruppo: 'pre-difesa-bb', punteggio: 1 }));
  verifica(ancora.length === 0 && prima(d).fatto === 15 && prima(d).completata, 'completata una volta sola, il conteggio non va oltre');
  verifica(elencoMissioni(d).giornaliere[0].completata === true, 'elencoMissioni la mostra completata');
}
{
  const d = conMissione('serie-10');
  for (let i = 0; i < 7; i++) aggiornaMissioni(d, decisione({ esito: 'corretto' }));
  aggiornaMissioni(d, decisione({ esito: 'errore', punteggio: 0 }));
  verifica(prima(d).fatto === 7, 'la serie tiene il massimo raggiunto');
  let c = [];
  for (let i = 0; i < 10; i++) c.push(...aggiornaMissioni(d, decisione()));
  verifica(c.length === 1 && prima(d).completata, 'serie di 10 completata');
}
{
  const d = conMissione('river-pulito');
  for (let i = 0; i < 6; i++) aggiornaMissioni(d, decisione({ modo: 'postflop', gruppo: 'river', strada: 'river', perditaBb: 0.4 }));
  aggiornaMissioni(d, decisione({ modo: 'postflop', gruppo: 'post-cbet', strada: 'flop', perditaBb: 3 }));
  verifica(prima(d).fatto === 6, 'le decisioni fuori dal river non contano');
  aggiornaMissioni(d, decisione({ modo: 'postflop', gruppo: 'river', strada: 'river', perditaBb: 1.2 }));
  verifica(prima(d).fatto === 0, 'un errore grave al river riparte da zero');
  aggiornaMissioni(d, decisione({ modo: 'mano', categoria: 'mano:river', gruppo: undefined, strada: undefined, perditaBb: 0.1 }));
  verifica(prima(d).fatto === 1, 'il river si riconosce anche dalla categoria');
}
{
  const d = conMissione('mani-5');
  let c = [];
  for (let i = 0; i < 5; i++) c.push(...aggiornaMissioni(d, { tipo: 'mano', bb: -2, aderenza: 0.6, giorno: '2026-12-21' }));
  aggiornaMissioni(d, decisione());
  verifica(c.length === 1 && prima(d).completata, '5 mani complete');
}
{
  const d = conMissione('multiway');
  aggiornaMissioni(d, decisione({ numeroGiocatori: 3, punteggio: 0.9, gruppo: 'post-cbet' }));
  aggiornaMissioni(d, decisione({ numeroGiocatori: 2, punteggio: 1, gruppo: 'multiway' }));
  aggiornaMissioni(d, decisione({ numeroGiocatori: 3, punteggio: 0.3 }));
  verifica(prima(d).fatto === 2, 'piatti a tre: dal numero di giocatori o dal gruppo');
}
{
  const d = conMissione('obiettivo');
  const c = aggiornaMissioni(d, { tipo: 'obiettivo', giorno: '2026-12-21' });
  verifica(c.length === 1 && c[0].xp === 40, 'evento obiettivo completa "chiudi l\'obiettivo"');
}
{
  const d = conMissione('sett-gradino');
  aggiornaMissioni(d, { tipo: 'gradino', direzione: 'giu', giorno: '2026-12-21' });
  verifica(prima(d).fatto === 0, 'scendere di gradino non conta');
  const c = aggiornaMissioni(d, { tipo: 'gradino', direzione: 'su', giorno: '2026-12-22' });
  verifica(c.length === 1 && c[0].xp === 200, 'salire di gradino completa la settimanale');
}
{
  const d = conMissione('sett-fila');
  const giorni = ['2026-12-21', '2026-12-21', '2026-12-22', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];
  for (const g of giorni) aggiornaMissioni(d, decisione({ giorno: g }));
  verifica(prima(d).fatto === 4 && !prima(d).completata, 'giorni di fila: il buco del 23 riparte da 1 (fila 24-27 = 4)');
  const e = conMissione('sett-fila');
  let c = [];
  for (let i = 0; i < 5; i++) c.push(...aggiornaMissioni(e, decisione({ giorno: piuGiorni('2026-12-21', i) })));
  verifica(c.length === 1, '5 giorni di fila completati');
}
{
  const d = conMissione('sett-varieta');
  for (const g of ['pre-apertura', 'pre-apertura', 'pre-difesa-bb', 'post-cbet', 'river', 'multiway']) aggiornaMissioni(d, decisione({ gruppo: g }));
  verifica(prima(d).fatto === 5, 'situazioni diverse contate una volta');
  const c = aggiornaMissioni(d, decisione({ gruppo: 'post-difesa' }));
  verifica(c.length === 1, 'sei situazioni: completata');
}
{
  // ogni modello si può completare con eventi adatti, senza eccezioni
  const generatori = [
    (g) => decisione({ giorno: g }),
    (g) => decisione({ giorno: g, gruppo: 'pre-difesa-bb' }),
    (g) => decisione({ giorno: g, gruppo: 'post-cbet', modo: 'postflop', strada: 'flop' }),
    (g) => decisione({ giorno: g, gruppo: 'post-difesa', modo: 'postflop', strada: 'turn' }),
    (g) => decisione({ giorno: g, gruppo: 'river', modo: 'postflop', strada: 'river' }),
    (g) => decisione({ giorno: g, gruppo: 'multiway', modo: 'postflop', numeroGiocatori: 3, strada: 'flop' }),
    (g) => ({ tipo: 'mano', bb: 5, aderenza: 0.9, giorno: g }),
    (g) => ({ tipo: 'obiettivo', giorno: g }),
    (g) => ({ tipo: 'gradino', direzione: 'su', giorno: g }),
    (g) => decisione({ giorno: g, gruppo: 'pre-3bet' }),
  ];
  for (const t of [...GIORNALIERE, ...SETTIMANALI]) {
    const d = conMissione(t.id);
    let fatte = 0;
    const settimanale = SETTIMANALI.includes(t);
    for (let i = 0; i < 700 && !fatte; i++) {
      const g = settimanale ? piuGiorni('2026-12-21', Math.min(6, Math.floor(i / 90))) : '2026-12-21';
      fatte += aggiornaMissioni(d, generatori[i % generatori.length](g)).filter((x) => x.id === t.id).length;
    }
    verifica(fatte === 1, `${t.id} si può completare`);
  }
}

// --- Sessioni -----------------------------------------------------------------
sezione('Sessioni a punti: giocatori simulati');
// spot simulato: frequenze GTO (metà puri, metà mix) e bb persi per azione:
// le azioni nel mix costano quasi zero (sono indifferenti), quelle fuori range costano 0.5-4 bb.
function spot(caso) {
  const k = 2 + Math.floor(caso() * 3);
  let f;
  if (caso() < 0.55) {
    f = Array(k).fill(0); f[Math.floor(caso() * k)] = 1;
  } else {
    f = Array.from({ length: k }, () => (caso() < 0.35 ? 0 : caso()));
    if (f.every((x) => x === 0)) f[0] = 1;
    const s = f.reduce((a, b) => a + b, 0); f = f.map((x) => x / s);
  }
  const fMax = Math.max(...f);
  const scala = 0.5 + caso() * 3.5;
  const perdite = f.map((x) => (x >= 0.08 ? (1 - x / fMax) * 0.08 : scala * (1 - x / fMax)));
  return { f, fMax, perdite, migliore: f.indexOf(fMax) };
}
function eventoDa(sp, scelta) {
  const x = sp.f[scelta];
  const punteggio = Math.min(1, x / sp.fMax);
  const esito = x >= sp.fMax - 1e-9 ? 'perfetto' : x >= 0.25 || punteggio >= 0.6 ? 'corretto' : x >= 0.08 ? 'impreciso' : 'errore';
  return { tipo: 'decisione', modo: 'preflop', categoria: `pre:test:${scelta}`, gruppo: 'pre-apertura', esito, punteggio, perditaBb: sp.perdite[scelta] };
}
function giocatore(sceglie, blocchi, seme) {
  const caso = rngSeme(seme);
  const s = nuovaSessione();
  const voti = [];
  let risultato = null;
  for (let i = 0; i < blocchi * 20; i++) {
    const sp = spot(caso);
    const r = aggiungiASessione(s, eventoDa(sp, sceglie(sp, caso)));
    if (r) { voti.push(r.voto); risultato = r; }
  }
  return { voti, risultato };
}
const conta = (voti) => voti.reduce((o, v) => ((o[v] = (o[v] || 0) + 1), o), {});
{
  const migliore = giocatore((sp) => sp.migliore, 50, 1);
  verifica(migliore.voti.length === 50, '50 blocchi da 20 decisioni');
  verifica(migliore.voti.every((v) => v === 'S'), `sempre la migliore → S (${JSON.stringify(conta(migliore.voti))})`);
  verifica(migliore.risultato.bonusXp === 80 && migliore.risultato.n === 20, 'S vale 80 XP, n = 20');

  const aCaso = giocatore((sp, c) => Math.floor(c() * sp.f.length), 200, 2);
  const cc = conta(aCaso.voti);
  verifica((cc.D || 0) / aCaso.voti.length >= 0.8, `a caso → D quasi sempre (${JSON.stringify(cc)})`);
  verifica(!cc.S && !cc.A, 'a caso non prende mai S o A');

  const buono = giocatore((sp, c) => (c() < 0.8 ? sp.migliore : Math.floor(c() * sp.f.length)), 200, 3);
  const cb = conta(buono.voti);
  const ab = ((cb.A || 0) + (cb.B || 0)) / buono.voti.length;
  verifica(ab >= 0.6, `"buono" (migliore 4 su 5) → soprattutto A o B (${JSON.stringify(cb)})`);

  // chi gioca l'azione minore del mix: precisione bassa ma perdita ~0 → non D
  const mix = giocatore((sp) => { const i = sp.f.findIndex((x, j) => x >= 0.08 && j !== sp.migliore); return i >= 0 ? i : sp.migliore; }, 100, 4);
  const cm = conta(mix.voti);
  verifica(!cm.D, `azione minore del mix → mai D (${JSON.stringify(cm)})`);
}
{
  verifica(votoDa(1, 0) === 'S' && votoDa(0, 3) === 'D', 'estremi della tabella');
  verifica(votoDa(0.9, 0.2) === 'A' && votoDa(0.75, 0.45) === 'B' && votoDa(0.6, 0.8) === 'C', 'voti intermedi');
  verifica(BONUS_XP.S === 80 && BONUS_XP.A === 50 && BONUS_XP.B === 30 && BONUS_XP.C === 15 && BONUS_XP.D === 5, 'bonus XP per voto');

  const s = nuovaSessione();
  verifica(aggiungiASessione(s, { tipo: 'mano', bb: 3 }) === null && s.decisioni.length === 0, 'gli eventi mano non entrano nella sessione');
  let r = null;
  for (let i = 0; i < 20; i++) {
    const e = decisione({ categoria: `cat-${i}`, perditaBb: i === 7 ? 2.5 : i === 3 ? 0 : 0.1 + i * 0.001 });
    r = aggiungiASessione(s, e);
    if (i < 19) verifica(r === null, `decisione ${i + 1}: niente risultato`);
    if (i === 9) verifica(statoSessione(s).n === 10 && statoSessione(s).su === 20, 'statoSessione a metà');
  }
  verifica(r && r.peggiore.categoria === 'cat-7' && r.peggiore.perditaBb === 2.5, 'peggiore = la perdita più alta, con la sua categoria');
  verifica(r.migliore.categoria === 'cat-3', 'migliore = la perdita più bassa');
  verifica(s.decisioni.length === 0 && s.blocchi === 1, 'dopo il blocco si riparte da zero');
  verifica(typeof r.precisione === 'number' && typeof r.perditaMedia === 'number', 'precisione e perditaMedia numeriche');
}

// --- Sblocchi -----------------------------------------------------------------
sezione('Sblocchi');
{
  const extra = SBLOCCHI.filter((s) => s.id !== 'classico');
  const livelli = [...new Set(extra.map((s) => s.livello))].sort((a, b) => a - b);
  verifica(livelli[0] === 2 && livelli[livelli.length - 1] >= 48, `da livello 2 a circa 50 (${livelli[0]}..${livelli[livelli.length - 1]})`);
  for (let i = 1; i < livelli.length; i++) verifica(livelli[i] - livelli[i - 1] >= 2 && livelli[i] - livelli[i - 1] <= 3, `passo fra ${livelli[i - 1]} e ${livelli[i]} di 2-3 livelli`);
  verifica(new Set(SBLOCCHI.map((s) => `${s.tipo}:${s.id}`)).size === SBLOCCHI.length, 'nessuno sblocco doppio');
  for (const s of SBLOCCHI) {
    verifica(['tavolo', 'dorso', 'avatar', 'cornice'].includes(s.tipo), `${s.id}: tipo valido`);
    verifica(testoOk(s.nome) && typeof s.anteprima === 'string' && s.anteprima.length > 0, `${s.tipo}:${s.id}: nome e anteprima`);
  }
  for (const tipo of ['tavolo', 'dorso', 'cornice']) verifica(SBLOCCHI.some((s) => s.tipo === tipo && s.id === 'classico' && s.livello === 1), `${tipo} classico al livello 1`);
  for (const tipo of ['tavolo', 'dorso', 'avatar', 'cornice']) verifica(extra.filter((s) => s.tipo === tipo).length >= 5, `almeno 5 ${tipo} da sbloccare`);

  verifica(nuoviSblocchi(1, 1).length === 0, 'nessuno sblocco senza salire');
  verifica(nuoviSblocchi(1, 2).map((s) => s.id).join() === 'blu', 'livello 2: feltro blu');
  const tra = nuoviSblocchi(5, 14);
  verifica(tra.every((s) => s.livello > 5 && s.livello <= 14) && tra.length === 5, `fra 5 e 14: 5 sblocchi (${tra.map((s) => s.id).join(', ')})`);
  verifica(nuoviSblocchi(13, 14).length === 1 && nuoviSblocchi(14, 15).length === 0, 'estremi: livPrima escluso, livDopo compreso');
  verifica(sbloccatiFino(10).length === nuoviSblocchi(0, 10).length, 'sbloccatiFino = tutto fino lì');
  verifica(sbloccatiFino(100).length === SBLOCCHI.length, 'a livello alto c\'è tutto');
  verifica(avatarSbloccati(1).length === 0 && avatarSbloccati(14).join('') === '🐙🦁', 'avatar extra');
  verifica(prossimoSblocco(2).livello === 4 && prossimoSblocco(99) === null, 'prossimo sblocco');

  verifica(classiTema({ tavolo: 'blu', dorso: 'nero' }) === 'tavolo-blu dorso-nero', 'classiTema base');
  verifica(classiTema({ tavolo: 'classico', dorso: 'classico', cornice: 'classico' }) === '', 'classico non aggiunge classi');
  verifica(classiTema({ tavolo: 'nero-oro', cornice: 'oro' }) === 'tavolo-nero-oro cornice-oro', 'classiTema con cornice');
  verifica(classiTema({ tavolo: 'inesistente', dorso: undefined }) === '' && classiTema() === '' && classiTema(null) === '', 'valori strani ignorati');
  verifica(classeCornice('fiamma') === 'cornice-fiamma' && classeCornice('classico') === '' && classeCornice('blu') === '', 'classeCornice');

  // ogni classe degli sblocchi esiste in temi.css
  const css = readFileSync(new URL('../temi.css', import.meta.url), 'utf8');
  for (const s of SBLOCCHI) {
    if (s.tipo === 'avatar' || s.id === 'classico') continue;
    const cl = `${s.tipo}-${s.id}`;
    verifica(new RegExp(`\\.${cl}(?![\\w-])`).test(css), `temi.css definisce .${cl}`);
  }
  verifica(/prefers-reduced-motion/.test(css), 'temi.css rispetta prefers-reduced-motion');
  const graffe = [...css].reduce((a, c) => a + (c === '{' ? 1 : c === '}' ? -1 : 0), 0);
  verifica(graffe === 0, 'temi.css: graffe bilanciate');
}

console.log(`\n${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
