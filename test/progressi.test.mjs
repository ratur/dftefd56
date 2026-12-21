// Test di ELO, fasce, livelli, situazioni, storico e migrazione: node test/progressi.test.mjs
// Usa un localStorage finto; la calibrazione simula 5 tipi di giocatore su spot veri dei generatori.
// Con CALIBRA=1 stampa solo la tabella di calibrazione con più decisioni.

// --- localStorage finto (prima di importare progressi.js) -----------------------
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => { memoria.set(k, String(v)); },
  removeItem: (k) => { memoria.delete(k); },
};

function oggi() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function giornoFa(n) {
  const d = new Date(Date.now() - n * 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Profilo vecchio "vero" (versione 1, ~150 decisioni, ~2000 XP) già nel localStorage:
// al primo import di progressi.js deve migrare.
const ID_VECCHIO = 'profilovecchio';
const categorieVecchie = {
  'pre:rfi:CO': { n: 20, punti: 18.5, errori: 1, modo: 'preflop' },
  'pre:rfi:BTN': { n: 25, punti: 22, errori: 2, modo: 'preflop' },
  'pre:vsOpen:BB': { n: 30, punti: 19, errori: 7, modo: 'preflop' },
  'pre:vs3bet:CO': { n: 10, punti: 8.5, errori: 1, modo: 'preflop' },
  'post:flop:aggressore:ip': { n: 25, punti: 21, errori: 2, modo: 'postflop' },
  'post:flop:difensore:oop': { n: 15, punti: 9, errori: 4, modo: 'postflop' },
  'post:river:aggressore:ip': { n: 5, punti: 3, errori: 1, modo: 'postflop' },
  'mano:preflop': { n: 12, punti: 10, errori: 1, modo: 'mano' },
  'mano:flop': { n: 8, punti: 6, errori: 1, modo: 'mano' },
};
const datiVecchi = {
  xp: 1990,
  elo: { preflop: 1180, postflop: 1060, mano: 1020 },
  partite: { preflop: 85, postflop: 45, mano: 20 },
  serie: 3, serieMigliore: 14,
  giorni: { [giornoFa(1)]: { decisioni: 60, punti: 48 }, [giornoFa(2)]: { decisioni: 90, punti: 70 } },
  ultimoGiorno: giornoFa(1), giorniDiFila: 2,
  categorie: categorieVecchie,
  errori: [{ tipo: 'preflop', modo: 'preflop', descrizione: 'x' }],
  storico: [{ t: 1, modo: 'preflop', categoria: 'pre:rfi:CO', esito: 'perfetto', punteggio: 1 }],
  mani: { giocate: 6, bb: 12, aderenzaTot: 4.8 },
  impostazioni: { suoni: false, vibrazione: true },
  traguardi: { 'decisioni-1': 111, 'decisioni-100': 222, 'serie-10': 333, 'livello-5': 444 },
};
localStorage.setItem('gto-trainer-profili', JSON.stringify({ attivo: ID_VECCHIO, elenco: [{ id: ID_VECCHIO, nome: 'Elia', avatar: '🦈', creato: 1 }] }));
localStorage.setItem('gto-trainer-v1:' + ID_VECCHIO, JSON.stringify(datiVecchi));

const P = await import('../src/progressi.js');
const { generaSpotPreflop } = await import('../src/allenamento/preflop.js');
const { generaSpotPostflop, strategiaPostflop } = await import('../src/postflop/strategia.js');
const { generaSpotMultiway } = await import('../src/postflop/spot.js');
const { strategiaMultiway } = await import('../src/postflop/multiway.js');
const { postiPreflop } = await import('../src/ui/vista.js');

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
const SOLO_CALIBRA = process.env.CALIBRA === '1';

// =====================================================================================
if (!SOLO_CALIBRA) {
  sezione('Migrazione di un profilo vecchio');
  const d = P.stato();
  verifica(d.versione === P.VERSIONE_DATI, 'versione aggiornata');
  verifica(d.xp >= datiVecchi.xp, `XP non persi (${datiVecchi.xp} → ${d.xp})`);
  const livVecchio = (() => { let n = 1, r = datiVecchi.xp; const per = (k) => Math.round(80 + 30 * Math.pow(k, 1.35)); while (r >= per(n)) { r -= per(n); n++; } return n; })();
  verifica(P.livello().n >= livVecchio, `livello non scende (vecchio ${livVecchio}, nuovo ${P.livello().n})`);
  console.log(`  XP ${datiVecchi.xp} → ${d.xp}, livello vecchio ${livVecchio} → nuovo ${P.livello().n} (${P.livello().titolo})`);
  verifica(d.elo.preflop === 1180 && d.elo.postflop === 1060 && d.elo.mano === 1020, 'ELO invariati');
  verifica(d.partite.preflop === 85 && d.serieMigliore === 14, 'partite e serie invariate');
  verifica(Object.keys(d.traguardi).length === 4 && d.traguardi['serie-10'] === 333, 'traguardi conservati');
  verifica(d.impostazioni.suoni === false, 'impostazioni conservate');
  verifica(d.errori.length === 1 && d.storico.length === 1, 'errori e storico conservati');
  verifica(d.categorie['pre:vsOpen:BB'].n === 30, 'categorie conservate');
  const sit = d.situazioni;
  verifica(sit['pre-difesa-bb'] && sit['pre-difesa-bb'].n === 30, 'situazione difesa BB stimata dalle categorie');
  verifica(sit['pre-rubata'].n === 25 && sit['pre-apertura'].n === 20, 'aperture divise fra rubata e apertura');
  verifica(sit['pre-difesa-bb'].elo < d.elo.preflop && sit['pre-rubata'].elo > d.elo.preflop,
    `la difesa BB (63%) parte sotto, la rubata (88%) sopra l'ELO preflop (${sit['pre-difesa-bb'].elo} / ${sit['pre-rubata'].elo})`);
  verifica(sit['post-difesa'].elo < sit['post-cbet'].elo, 'postflop: difesa sotto c-bet');
  verifica(Math.abs(sit['pre-difesa-bb'].elo - d.elo.preflop) <= 200, 'scarto della stima entro 200');
  verifica(sit['mano-preflop'].n === 12 && sit['mano-postflop'].n === 8, 'gruppi delle mani complete');
  for (const m of ['preflop', 'postflop', 'mano', 'medio']) {
    const s = P.storicoElo(m);
    verifica(s.length === 1 && s[0].g === oggi(), `storico ${m}: un punto oggi`);
  }
  verifica(P.storicoElo('preflop')[0].elo === 1180, 'punto di oggi col valore attuale');
  verifica(P.storicoElo('medio')[0].elo === P.eloMedio(), 'storico medio = ELO medio');
  verifica(P.puntiDeboli(10).filter((s) => s.id.startsWith('pre-'))[0].id === 'pre-difesa-bb', 'fra i gruppi preflop il più debole è la difesa dal BB');
  verifica(P.puntiDeboli(1)[0].id === 'post-difesa', 'il più debole: difesa contro c-bet (60% su un ELO postflop più basso)');
  verifica(P.puntiDeboli(10).every((s) => s.n >= 10), 'punti deboli solo con 10+ decisioni');
  verifica(!P.puntiDeboli(10).some((s) => s.id === 'river'), 'il river (5 decisioni) non è fra i punti deboli');
  verifica(P.puntiForti(1)[0].elo >= P.puntiDeboli(1)[0].elo, 'punti forti sopra i deboli');
  const mappa = P.mappaSituazioni();
  verifica(mappa.every((s) => s.id && s.nome && Number.isFinite(s.elo) && s.n > 0 && s.fascia?.etichetta && Number.isFinite(s.perditaMedia)), 'mappaSituazioni nel formato del contratto');
  // salvata subito, la seconda lettura non rimigra
  const salvato = JSON.parse(localStorage.getItem('gto-trainer-v1:' + ID_VECCHIO));
  verifica(salvato.versione === P.VERSIONE_DATI && salvato.xp === d.xp, 'migrazione salvata');
  const ancora = P.normalizza(salvato);
  verifica(ancora.xp === salvato.xp && !ancora.migrazione?.appenaFatta, 'normalizza su dati nuovi non cambia gli XP');
  // altro profilo vecchio letto con datiDi
  localStorage.setItem('gto-trainer-v1:altro', JSON.stringify({ xp: 5000, elo: { preflop: 1300 } }));
  const altro = P.datiDi('altro');
  verifica(altro.versione === P.VERSIONE_DATI && altro.elo.postflop === 1000 && altro.storicoElo.medio, 'datiDi normalizza un profilo vecchio');

  sezione('Import di un backup vecchio');
  const backup = JSON.stringify({ app: 'gto-trainer', formato: 1, profilo: { nome: 'Vecchio', avatar: '🦊' }, dati: { ...datiVecchi, xp: 9000 } });
  P.importaProfilo(backup);
  const imp = P.stato();
  verifica(imp.versione === P.VERSIONE_DATI && imp.xp >= 9000 && imp.situazioni['pre-difesa-bb'], 'backup vecchio migrato all\'import');
  verifica(Array.isArray(imp.storicoElo.preflop) && imp.storicoElo.preflop.length === 1, 'storico creato all\'import');
  // un backup rovinato non rompe niente
  P.importaProfilo(JSON.stringify({ app: 'gto-trainer', dati: { xp: 'boh', elo: { preflop: null }, situazioni: { x: null }, storicoElo: { medio: [null, { g: 3 }] } } }));
  const rov = P.stato();
  verifica(rov.xp === 0 && rov.elo.preflop === 1000 && !rov.situazioni.x && rov.storicoElo.medio.length === 0, 'backup rovinato normalizzato');
  P.cambiaProfilo(ID_VECCHIO);

  // ===================================================================================
  sezione('stimaPerdita: ordine dei casi');
  const pre = { pot: 1.5, strada: 'preflop', modo: 'preflop' };
  const foldPuro = P.stimaPerdita({ fold: 0, raise: 1 }, 'fold', pre);
  const bordoMix = P.stimaPerdita({ fold: 0.55, raise: 0.45 }, 'raise', pre);
  const bordoZero = P.stimaPerdita({ fold: 0.55, call: 0.45, raise: 0 }, 'raise', { pot: 4, strada: 'preflop' });
  const puroZero = P.stimaPerdita({ fold: 0, call: 1, raise: 0 }, 'fold', { pot: 4, strada: 'preflop' });
  const raro = P.stimaPerdita({ fold: 0.9, raise: 0.1 }, 'raise', pre);
  const migliore = P.stimaPerdita({ fold: 0.3, raise: 0.7 }, 'raise', pre);
  console.log(`  fold di un 100%: ${foldPuro} bb · mix 55/45: ${bordoMix} · azione rara 10%: ${raro} · bordo, azione 0%: ${bordoZero} · puro 100%, fold: ${puroZero} (piatto 4bb)`);
  verifica(migliore === 0, 'azione migliore: 0');
  verifica(bordoMix === 0, 'azione del mix (45%): 0');
  verifica(raro > 0 && raro < foldPuro * 0.35, 'azione rara del mix: poco');
  verifica(bordoZero < puroZero * 0.6, 'sbaglio su mano di bordo molto meno del fold di una mano pura');
  verifica(foldPuro > 0.3 && foldPuro < 1, 'fold di un\'apertura pura dal BTN fra 0,3 e 1 bb');
  const vs4 = P.stimaPerdita({ fold: 0, call: 0.2, raise: 0.8 }, 'fold', { strada: 'preflop', categoria: 'pre:vs4bet:BTN' });
  verifica(vs4 > foldPuro * 5, `piatto più grande, perdita più grande (contro 4bet ${vs4} bb)`);
  const flop = P.stimaPerdita({ check: 0, bet33: 1 }, 'check', { pot: 6, strada: 'flop' });
  const river = P.stimaPerdita({ check: 0, bet33: 1 }, 'check', { pot: 6, strada: 'river' });
  verifica(river > flop && flop > 0, 'stesso errore: il river costa più del flop');
  verifica(P.stimaPerdita({ fold: 0, call: 1 }, 'fold', { modo: 'postflop', categoria: 'post:turn:difensore:oop' }) > 0, 'senza piatto usa il piatto tipico');

  sezione('Punteggio ELO: frequenza e perdita');
  const v = (freq, s) => P.valutaScelta(freq, s);
  const sMigliore = P.punteggioElo(v({ fold: 0.3, raise: 0.7 }, 'raise'));
  const sMix = P.punteggioElo(v({ fold: 0.55, raise: 0.45 }, 'raise'));
  const sRaro = P.punteggioElo(v({ fold: 0.9, raise: 0.1 }, 'raise'));
  const sBordo = P.punteggioElo(v({ fold: 0.55, call: 0.45, raise: 0 }, 'raise'));
  const sGrosso = P.punteggioElo(v({ fold: 0, raise: 1 }, 'fold'));
  console.log(`  migliore ${sMigliore.toFixed(2)} · mix ${sMix.toFixed(2)} · raro ${sRaro.toFixed(2)} · bordo a 0% ${sBordo.toFixed(2)} · errore pieno ${sGrosso.toFixed(2)}`);
  verifica(sMigliore === 1 && sMix > sRaro && sRaro > sBordo && sBordo > sGrosso, 'ordine: migliore > mix > raro > bordo > errore pieno');
  verifica(sGrosso < 0.03, 'errore pieno ≈ 0');
  verifica(P.punteggioElo(v({ fold: 0, raise: 1 }, 'fold'), 0.1) > P.punteggioElo(v({ fold: 0, raise: 1 }, 'fold'), 1), 'a parità di frequenza, meno bb persi = punteggio più alto');

  sezione('registra: EV del solver e campi nuovi');
  P.azzera();
  const r1 = P.registra({ modo: 'postflop', categoria: 'post:river:difensore:oop', freq: { fold: 0.2, call: 0.8 }, scelta: 'fold', ev: { fold: 0, call: 2.4 }, pot: 20 });
  verifica(r1.perditaStimata === false && Math.abs(r1.perditaBb - 2.4) < 1e-9, 'perdita dagli EV del solver');
  const r2 = P.registra({ modo: 'postflop', categoria: 'post:river:difensore:oop', freq: { fold: 0.2, call: 0.8 }, scelta: 'call', ev: { fold: 0, call: 2.4 }, pot: 20 });
  verifica(r2.perditaBb === 0 && r2.perditaStimata === false, 'scelta migliore: 0 bb');
  const r3 = P.registra({ modo: 'preflop', categoria: 'pre:rfi:BTN', freq: { fold: 0, raise: 1 }, scelta: 'fold', pot: 1.5 });
  verifica(r3.perditaStimata === true && r3.perditaBb > 0.3, 'perdita stimata senza EV');
  verifica(r3.gruppo.id === 'pre-rubata' && Number.isFinite(r3.eloGruppo), 'gruppo ed ELO del gruppo');
  verifica(r3.provvisorio === true, 'provvisorio sotto 30 decisioni');
  verifica(r3.fasciaPrima?.etichetta && r3.fasciaDopo?.etichetta, 'fasce prima e dopo');
  verifica(Array.isArray(r3.missioni) && !r3.missioni.length && Array.isArray(r3.sblocchi) && !r3.sblocchi.length, 'missioni e sblocchi vuoti');
  verifica(['su', 'giu', null].includes(r3.cambioFascia) && ['su', 'giu', null].includes(r3.cambioGradino), 'cambi nel formato');
  for (const k of ['traguardi', 'esito', 'punteggio', 'fScelta', 'fMax', 'migliore', 'xp', 'deltaElo', 'elo', 'difficolta', 'salitoDiLivello', 'obiettivoAppenaRaggiunto', 'serie']) {
    verifica(k in r3, 'campo vecchio ' + k);
  }
  verifica(P.stato().storico[0].perditaBb === r3.perditaBb, 'perditaBb nello storico');
  verifica(P.stato().situazioni['river'].n === 2 && P.stato().situazioni['river'].perdita === 2.4, 'situazione river: n e perdita');
  // cambio di fascia (fuori dal periodo provvisorio): si forza l'ELO vicino al confine e si sbaglia
  const errore = () => P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0, raise: 1 }, scelta: 'fold', pot: 1.5 });
  P.stato().partite.preflop = 60;
  P.stato().fasceUfficiali.preflop = 3; // Argento I
  P.stato().elo.preflop = 895;
  const r4a = errore();
  verifica(r4a.elo < 900 && r4a.fasciaDopo.id === 'argento' && r4a.cambioFascia === null, `isteresi: a ${r4a.elo} resta Argento (si scende sotto ${900 - P.MARGINE_DISCESA})`);
  P.stato().elo.preflop = 876;
  P.stato().fasceUfficiali.preflop = 3;
  const r4 = errore();
  verifica(r4.fasciaPrima.id === 'argento' && r4.fasciaDopo.id === 'bronzo' && r4.cambioFascia === 'giu' && r4.cambioGradino === 'giu', 'scendere di fascia: giu/giu');
  P.stato().elo.preflop = 965;
  P.stato().fasceUfficiali.preflop = 3;
  const r5 = P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0, raise: 1 }, scelta: 'raise', pot: 1.5, difficolta: 1400 });
  verifica(r5.cambioGradino === 'su' && r5.cambioFascia === null, `salire di gradino dentro la fascia (${r5.fasciaPrima.etichetta} → ${r5.fasciaDopo.etichetta})`);
  // periodo provvisorio: nessun annuncio; alla trentesima decisione il piazzamento
  P.stato().partite.postflop = 5;
  P.stato().elo.postflop = 1099;
  const r6 = P.registra({ modo: 'postflop', categoria: 'post:flop:aggressore:ip', freq: { check: 0, bet33: 1 }, scelta: 'bet33', pot: 6, difficolta: 1500 });
  verifica(r6.elo >= 1100 && r6.cambioFascia === null && r6.cambioGradino === null, 'provvisorio: nessun annuncio anche passando in Oro');
  P.stato().partite.postflop = 29;
  const r7 = P.registra({ modo: 'postflop', categoria: 'post:flop:aggressore:ip', freq: { check: 0, bet33: 1 }, scelta: 'bet33', pot: 6 });
  verifica(r7.piazzamento === true && r7.cambioFascia === 'su' && r7.fasciaPrima === null && r7.fasciaDopo?.etichetta, 'piazzamento alla trentesima decisione');
  verifica(P.fasciaUfficiale('postflop').etichetta === r7.fasciaDopo.etichetta, 'fasciaUfficiale coerente');
  for (let i = 0; i < 40; i++) P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0.5, raise: 0.5 }, scelta: 'raise' });
  verifica(P.registra({ modo: 'preflop', categoria: 'pre:rfi:UTG', freq: { fold: 0.5, raise: 0.5 }, scelta: 'raise' }).provvisorio === false, 'non più provvisorio dopo 30');
  const fine = P.registraManoFinita(10, 0.8);
  verifica(fine.bonus === 12 && Array.isArray(fine.missioni) && Array.isArray(fine.sblocchi), 'registraManoFinita compatibile');

  sezione('K che cala dolcemente');
  const Ks = [0, 10, 25, 50, 100, 200, 300, 1000].map((n) => P.fattoreK(n));
  console.log('  K a 0/10/25/50/100/200/300/1000 decisioni: ' + Ks.map((k) => k.toFixed(1)).join(' / '));
  verifica(Ks[0] === 40, 'K iniziale 40');
  verifica(Ks.every((k, i) => i === 0 || k <= Ks[i - 1]), 'K non cresce');
  verifica(Ks[Ks.length - 1] === 14, 'K minimo 14');
  let salto = 0;
  for (let n = 0; n < 500; n++) salto = Math.max(salto, P.fattoreK(n) - P.fattoreK(n + 1));
  verifica(salto < 1, `nessun gradino (salto massimo ${salto.toFixed(2)})`);

  sezione('Fasce');
  const etich = [];
  for (let e = 100; e <= 2300; e += 10) {
    const f = P.fasciaDi(e);
    verifica(f.progresso >= 0 && f.progresso <= 1 && f.min <= e && (f.max == null || e < f.max), `fascia coerente a ${e}`);
    if (etich[etich.length - 1] !== f.etichetta) etich.push(f.etichetta);
  }
  console.log('  ' + P.FASCE.map((f) => `${f.nome} ${f.gradini.join('/')}${Number.isFinite(f.max) ? '-' + f.max : '+'}`).join(' · '));
  verifica(etich.length === 19, `19 gradini in ordine (${etich.length})`);
  verifica(etich[0] === 'Bronzo I' && etich[1] === 'Bronzo II' && etich[2] === 'Bronzo III' && etich[18] === 'Solver', 'Bronzo I…III, Solver in cima');
  const sol = P.fasciaDi(3000);
  verifica(sol.id === 'solver' && sol.gradino === 1 && sol.prossima === null && sol.progresso === 1 && sol.max === null, 'Solver unico');
  verifica(P.FASCE.every((f, i) => f.min === f.gradini[0] && (i === 0 || f.min === P.FASCE[i - 1].max)), 'FASCE con min/max contigui (formato del grafico)');
  const oro = P.fasciaDi(1200);
  verifica(oro.id === 'oro' && oro.etichetta === 'Oro II' && oro.prossima === 'Oro III' && /^#[0-9a-f]{6}$/i.test(oro.colore), 'oggetto fascia del contratto');
  verifica(P.fasciaDi(1299).prossima === 'Platino I', 'prossima passa alla fascia dopo');
  verifica(P.gradoElo(1200) === 'Oro II', 'gradoElo = etichetta');
  verifica(P.fasciaDi(50).etichetta === 'Bronzo I' && P.fasciaDi(NaN).etichetta, 'valori strani gestiti');

  sezione('Gruppi di situazione');
  const casi = {
    'pre:rfi:UTG': 'pre-apertura', 'pre:rfi:CO': 'pre-apertura', 'pre:rfi:BTN': 'pre-rubata', 'pre:rfi:SB': 'pre-rubata',
    'pre:vsOpen:BB': 'pre-difesa-bb', 'pre:vsOpen:BTN': 'pre-contro-apertura', 'pre:vs3bet:CO': 'pre-vs3bet',
    'pre:vs4bet:BB': 'pre-vs4bet', 'pre:squeeze:BTN': 'pre-squeeze', 'pre:vsSqueeze:CO': 'pre-squeeze',
    'post:flop:aggressore:ip': 'post-cbet', 'post:flop:difensore:oop': 'post-difesa', 'post:turn:aggressore:oop': 'post-turn-attacco',
    'post:turn:difensore:ip': 'post-turn-difesa', 'post:river:aggressore:ip': 'river', 'post:turn:difensore:oop:mw': 'multiway',
    'post:flop:aggressore:ip:mw': 'multiway', 'mano:preflop': 'mano-preflop', 'mano:flop': 'mano-postflop', 'mano:turn': 'mano-postflop',
    'mano:river': 'mano-river', 'boh': 'altro', [undefined]: 'altro',
  };
  for (const [c, g] of Object.entries(casi)) verifica(P.gruppoDi(c === 'undefined' ? undefined : c).id === g, `${c} → ${g}`);
  verifica(P.GRUPPI.length >= 12 && P.GRUPPI.length <= 18, `fra 12 e 18 gruppi (${P.GRUPPI.length})`);
  verifica(P.GRUPPI.every((g) => g.id && g.nome), 'gruppi con id e nome');
  // tutte le categorie che i generatori producono finiscono in un gruppo vero
  const rngG = rngSeme(7);
  const viste = new Set();
  for (let i = 0; i < 300; i++) viste.add(generaSpotPreflop({ rng: rngG }).categoria);
  for (const c of viste) verifica(P.gruppoDi(c).id !== 'altro', 'categoria preflop vera ' + c);

  sezione('Storico ELO');
  P.azzera();
  const st = P.stato().storicoElo;
  for (let i = 400; i >= 1; i--) st.preflop.push({ g: giornoFa(i), elo: 1000 + i });
  P.registra({ modo: 'preflop', categoria: 'pre:rfi:CO', freq: { fold: 0, raise: 1 }, scelta: 'raise' });
  P.registra({ modo: 'preflop', categoria: 'pre:rfi:CO', freq: { fold: 0, raise: 1 }, scelta: 'raise' });
  const lista = P.stato().storicoElo.preflop;
  verifica(lista.length === 365, `al massimo 365 giorni (${lista.length})`);
  verifica(lista[lista.length - 1].g === oggi() && lista[lista.length - 1].elo === P.stato().elo.preflop, 'un solo punto oggi, l\'ultimo valore');
  verifica(lista.filter((p) => p.g === oggi()).length === 1, 'niente doppioni nello stesso giorno');
  verifica(P.storicoElo('preflop', 30).length === 30, 'storicoElo(modo, 30): 30 punti');
  verifica(P.storicoElo('preflop', 7).every((p) => p.g >= giornoFa(6)), 'finestra di 7 giorni');
  verifica(P.storicoElo('medio').length === 1 && P.storicoElo('mano').length === 0, 'medio aggiornato, mano vuoto');

  sezione('Curva dei livelli');
  const xpA = (L) => P.xpPerArrivareA(L);
  console.log('  XP per salire: ' + [1, 2, 3, 5, 10, 15, 16, 20, 40, 60].map((n) => `L${n} ${P.xpPerLivello(n)}`).join(' · '));
  console.log('  XP totali per arrivare: ' + [2, 5, 10, 20, 40, 60].map((n) => `L${n} ${xpA(n)}`).join(' · '));
  verifica(P.livello(0).n === 1 && P.livello(P.xpPerLivello(1)).n === 2 && P.livello(P.xpPerLivello(1) - 1).n === 1, 'soglie dei primi livelli');
  verifica(P.livello(xpA(20)).n === 20 && P.livello(xpA(20) - 1).n === 19, 'xpPerArrivareA coerente con livello()');
  verifica(P.xpPerLivello(1) <= 100 && P.xpPerLivello(3) <= 300, 'primi livelli veloci');
  verifica(P.xpPerLivello(20) === P.xpPerLivello(40) && P.xpPerLivello(40) === P.xpPerLivello(60), 'ritmo costante dopo il tetto');
  verifica(P.livello(1990).n >= 7, 'il profilo vero (~2000 XP) resta almeno al 7');
  verifica(P.titoloDi(1) === 'Pesce' && P.titoloDi(60) === 'Solver umano' && P.titoloDi(59) === 'Leggenda', 'titoli fino al 60');
  for (let i = 1; i < P.TITOLI.length; i++) verifica(P.TITOLI[i][0] > P.TITOLI[i - 1][0], 'titoli in ordine');
  const l = P.livello(xpA(12) + 10);
  verifica(l.n === 12 && l.dentro === 10 && l.serve === P.xpPerLivello(12) && l.titolo === 'Regolare', 'oggetto livello');
}

// =====================================================================================
// Calibrazione: 5 giocatori su spot veri.
sezione('Calibrazione ELO');
const rng = rngSeme(2026);
const t0 = Date.now();
const N_PRE = SOLO_CALIBRA ? 1500 : 700;
const N_POST = SOLO_CALIBRA ? 500 : 220;
const spotPre = [];
for (let i = 0; i < N_PRE; i++) {
  const s = generaSpotPreflop({ rng });
  spotPre.push({ modo: 'preflop', categoria: s.categoria, freq: s.freq, pot: postiPreflop(s.spot).pot, strada: 'preflop', D: P.difficolta(s.freq, s.difficoltaExtra || 0) });
}
const spotPost = [];
for (let i = 0; i < N_POST; i++) {
  let g, multi = false;
  if (rng() < 0.15) { try { g = generaSpotMultiway(rng, {}); multi = true; } catch (e) { g = null; } }
  if (!g) { g = generaSpotPostflop(rng, {}); multi = false; }
  const sit = g.sit;
  const strat = multi ? strategiaMultiway(sit, { veloce: true, rng }) : strategiaPostflop(sit, { veloce: false, rng });
  const extra = ({ flop: 80, turn: 140, river: 200 }[sit.strada] || 0) + (multi ? 60 : 0);
  spotPost.push({
    modo: 'postflop', categoria: `post:${sit.strada}:${sit.ruolo}:${sit.inPosizione ? 'ip' : 'oop'}${multi ? ':mw' : ''}`,
    freq: strat.freq, pot: sit.pot, strada: sit.strada, D: P.difficolta(strat.freq, extra),
  });
}
console.log(`  ${spotPre.length} spot preflop e ${spotPost.length} postflop generati in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const media = (a) => a.reduce((x, y) => x + y, 0) / a.length;
console.log(`  difficoltà media: preflop ${Math.round(media(spotPre.map((s) => s.D)))}, postflop ${Math.round(media(spotPost.map((s) => s.D)))}`);

const azioniDi = (freq) => Object.keys(freq);
const migliore = (freq) => azioniDi(freq).reduce((a, b) => (freq[b] > freq[a] ? b : a));
const pesca = (freq, r) => { let x = r() * Object.values(freq).reduce((a, b) => a + b, 0); for (const k of azioniDi(freq)) { x -= freq[k]; if (x <= 0) return k; } return azioniDi(freq).pop(); };
const aCaso = (freq, r) => { const a = azioniDi(freq); return a[Math.floor(r() * a.length)]; };
const diBordo = (freq) => Math.max(...Object.values(freq)) < 0.8;

const GIOCATORI = {
  'a caso': (f, r) => aCaso(f, r),
  'pesce (chiama troppo)': (f, r) => {
    // chiama il 65% delle volte che può; per il resto metà migliore e metà a caso
    if ('call' in f && r() < 0.65) return 'call';
    if ('check' in f && r() < 0.5) return 'check';
    return r() < 0.5 ? migliore(f) : aCaso(f, r);
  },
  'buono (15% sui bordi, 5% altrove)': (f, r) => {
    // sbaglia il 15% delle mani di bordo e il 5% delle altre (un giocatore vero sbaglia anche fuori dai mix)
    if (r() < (diBordo(f) ? 0.15 : 0.05)) { const altre = azioniDi(f).filter((a) => a !== migliore(f)); if (altre.length) return altre[Math.floor(r() * altre.length)]; }
    return migliore(f);
  },
  'proporzionale al GTO': (f, r) => pesca(f, r),
  'sempre la migliore': (f) => migliore(f),
};

const DECISIONI = SOLO_CALIBRA ? 2500 : 900;
const risultati = {};
for (const [nome, sceglie] of Object.entries(GIOCATORI)) {
  P.azzera();
  const r = rngSeme(99);
  const ultimi = { preflop: [], postflop: [] };
  const xpPrima = P.stato().xp;
  let xpDec = 0, perdite = { preflop: 0, postflop: 0 };
  for (let i = 0; i < DECISIONI; i++) {
    for (const [modo, pool] of [['preflop', spotPre], ['postflop', spotPost]]) {
      const s = pool[Math.floor(r() * pool.length)];
      const ris = P.registra({ modo, categoria: s.categoria, freq: s.freq, scelta: sceglie(s.freq, r), difficolta: s.D, pot: s.pot, strada: s.strada });
      xpDec += ris.xp;
      perdite[modo] += ris.perditaBb;
      if (i >= DECISIONI * 0.6) ultimi[modo].push(ris.elo);
    }
  }
  const pre = Math.round(media(ultimi.preflop)), post = Math.round(media(ultimi.postflop));
  const dev = Math.round(Math.sqrt(media(ultimi.preflop.map((x) => (x - pre) ** 2))));
  const deboli = P.puntiDeboli(2).map((g) => g.nome).join(', ');
  risultati[nome] = { pre, post, xpTot: P.stato().xp - xpPrima, xpDec: xpDec / (2 * DECISIONI) };
  console.log(`  ${nome.padEnd(24)} preflop ${String(pre).padStart(4)} ±${String(dev).padStart(2)} (${P.fasciaDi(pre).etichetta.padEnd(12)}) postflop ${String(post).padStart(4)} (${P.fasciaDi(post).etichetta.padEnd(12)}) · ${risultati[nome].xpDec.toFixed(1)} XP/decisione (${(risultati[nome].xpTot / (2 * DECISIONI)).toFixed(1)} con bonus) · perdita media ${(perdite.preflop / DECISIONI).toFixed(2)}/${(perdite.postflop / DECISIONI).toFixed(2)} bb · deboli: ${deboli}`);
}
const mediaModi = (n) => (risultati[n].pre + risultati[n].post) / 2;
verifica(Math.abs(mediaModi('a caso') - 750) <= 120, `a caso ≈ 750 (${mediaModi('a caso')})`);
verifica(['bronzo'].includes(P.fasciaDi(mediaModi('a caso')).id), 'a caso in Bronzo');
verifica(P.fasciaDi(mediaModi('pesce (chiama troppo)')).id === 'argento', 'pesce in Argento');
verifica(['platino', 'diamante'].includes(P.fasciaDi(mediaModi('buono (15% sui bordi, 5% altrove)')).id), 'buono in Platino/Diamante');
verifica(['maestro', 'solver'].includes(P.fasciaDi(mediaModi('sempre la migliore')).id), 'sempre la migliore ≥ Maestro (media delle modalità)');
verifica(mediaModi('a caso') < mediaModi('pesce (chiama troppo)') && mediaModi('pesce (chiama troppo)') < mediaModi('buono (15% sui bordi, 5% altrove)') && mediaModi('buono (15% sui bordi, 5% altrove)') < mediaModi('sempre la migliore'), 'ordine dei giocatori');
// ritmo dei livelli col giocatore buono (XP con i bonus del giorno: 25 decisioni = +50)
const xpBuono = risultati['buono (15% sui bordi, 5% altrove)'].xpDec + P.XP_OBIETTIVO_GIORNO / 40; // ~40 decisioni al giorno
const decPerLivello = P.XP_LIVELLO_PIENO / xpBuono;
console.log(`  giocatore buono: ~${xpBuono.toFixed(1)} XP a decisione (40 al giorno) → un livello ogni ~${Math.round(decPerLivello)} decisioni dal 16 in poi`);
console.log('  decisioni per arrivare ai livelli 10 / 20 / 40: ' + [10, 20, 40].map((L) => Math.round(P.xpPerArrivareA(L) / xpBuono)).join(' / '));
verifica(decPerLivello >= 140 && decPerLivello <= 210, 'un livello ogni 150-200 decisioni circa');

console.log(`\nRisultato: ${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
