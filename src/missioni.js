// Missioni giornaliere e settimanali. Modulo puro: lavora sull'oggetto `dati` del profilo
// (non salva niente, non tocca il DOM). Chi chiama salva il profilo dopo.
//
// dati.missioni = {
//   giorno: '2026-12-21',          // giorno delle giornaliere attuali
//   settimana: '2026-12-21',       // lunedì della settimana della settimanale
//   giornaliere: [m, m, m],
//   settimanale: m,
// }
// m = { id, modello, titolo, descrizione, fatto, obiettivo, xp, completata, scade, tipo, gruppo?, stato? }
//
// Regola delle missioni "di precisione" (es. 15 difese dal BB con almeno l'80%):
// conta come progresso solo una decisione del gruppo con punteggio >= soglia.
// Le decisioni sotto soglia non fanno perdere niente (tranne nelle missioni "senza errori",
// dove un errore grave rimette il contatore a zero: lo dice la descrizione).
//
// Scelta deterministica: il seme viene dalla data, quindi riaprendo l'app lo stesso giorno
// le missioni sono le stesse. assicuraMissioni non rifà le missioni se sono già di oggi.

// --- Date ---------------------------------------------------------------------
function oggiLocale() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function aData(g) {
  const [a, m, d] = g.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}
function daData(d) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
function piuGiorni(g, n) {
  const d = aData(g);
  d.setUTCDate(d.getUTCDate() + n);
  return daData(d);
}
export function lunediDi(g) {
  const d = aData(g);
  return piuGiorni(g, -((d.getUTCDay() + 6) % 7));
}
function giorniFra(a, b) {
  return Math.round((aData(b) - aData(a)) / 86400000);
}

// --- Caso col seme ------------------------------------------------------------
function hash(t) {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seme) {
  let a = seme >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function mescola(lista, caso) {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(caso() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- Lettura degli eventi -----------------------------------------------------
const idGruppo = (e) => (e.gruppo && typeof e.gruppo === 'object' ? e.gruppo.id : e.gruppo) || null;
const PERDITA_DA_ESITO = { perfetto: 0, corretto: 0.2, impreciso: 0.6, errore: 1.5 };
function perdita(e) {
  if (Number.isFinite(e.perditaBb)) return e.perditaBb;
  return PERDITA_DA_ESITO[e.esito] ?? 1;
}
function punteggio(e) {
  if (Number.isFinite(e.punteggio)) return e.punteggio;
  return e.esito === 'perfetto' ? 1 : e.esito === 'corretto' ? 0.8 : e.esito === 'impreciso' ? 0.4 : 0;
}
const giusta = (e) => e.esito === 'perfetto' || e.esito === 'corretto';
const strada = (e) => e.strada || (/(^|:)(flop|turn|river)(:|$)/.exec(e.categoria || '')?.[2] ?? null);
const multiway = (e) => idGruppo(e) === 'multiway' || (e.numeroGiocatori || 0) >= 3;
const alRiver = (e) => idGruppo(e) === 'river' || strada(e) === 'river';

// --- Modelli ------------------------------------------------------------------
// passo(m, e) aggiorna m.fatto (e m.stato se serve). Ogni modello ha una famiglia:
// nello stesso giorno non escono due missioni della stessa famiglia.
const conta = (filtro) => (m, e) => { if (e.tipo === 'decisione' && filtro(e)) m.fatto++; };
const contaMano = (filtro) => (m, e) => { if (e.tipo === 'mano' && filtro(e)) m.fatto++; };
const serie = (giustaQui) => (m, e) => {
  if (e.tipo !== 'decisione') return;
  m.stato ||= { s: 0 };
  m.stato.s = giustaQui(e) ? m.stato.s + 1 : 0;
  m.fatto = Math.max(m.fatto, m.stato.s);
};

export const GIORNALIERE = [
  { id: 'difesa-bb', famiglia: 'pre-difesa-bb', titolo: 'Muro dal BB', descrizione: '15 difese dal BB con almeno l\u201980% di precisione', obiettivo: 15, xp: 60,
    passo: conta((e) => idGruppo(e) === 'pre-difesa-bb' && punteggio(e) >= 0.8) },
  { id: 'aperture', famiglia: 'pre-apertura', titolo: 'Apri bene', descrizione: '20 aperture con almeno l\u201980% di precisione', obiettivo: 20, xp: 50,
    passo: conta((e) => idGruppo(e) === 'pre-apertura' && punteggio(e) >= 0.8) },
  { id: 'cbet', famiglia: 'post-cbet', titolo: 'C-bet da manuale', descrizione: '12 decisioni di c-bet con almeno il 70% di precisione', obiettivo: 12, xp: 60,
    passo: conta((e) => idGruppo(e) === 'post-cbet' && punteggio(e) >= 0.7) },
  { id: 'difesa-cbet', famiglia: 'post-difesa', titolo: 'Non mollare', descrizione: '12 difese contro c-bet con almeno il 70% di precisione', obiettivo: 12, xp: 60,
    passo: conta((e) => idGruppo(e) === 'post-difesa' && punteggio(e) >= 0.7) },
  { id: 'river-pulito', famiglia: 'river', titolo: 'River pulito', descrizione: '10 decisioni al river senza errori gravi (perdita sotto 1 bb): un errore grave riparte da zero', obiettivo: 10, xp: 70,
    passo: (m, e) => {
      if (e.tipo !== 'decisione' || !alRiver(e)) return;
      if (perdita(e) < 1) m.fatto++;
      else m.fatto = 0;
    } },
  { id: 'multiway', famiglia: 'multiway', titolo: 'In tre al piatto', descrizione: '8 decisioni in piatti a tre o più con almeno il 70% di precisione', obiettivo: 8, xp: 70,
    passo: conta((e) => multiway(e) && punteggio(e) >= 0.7) },
  { id: 'flop', famiglia: 'strada', titolo: 'Occhio al flop', descrizione: '10 decisioni al flop con almeno l\u201980% di precisione', obiettivo: 10, xp: 50,
    passo: conta((e) => strada(e) === 'flop' && punteggio(e) >= 0.8) },
  { id: 'turn', famiglia: 'strada', titolo: 'Turn tranquillo', descrizione: '10 decisioni al turn perdendo meno di mezzo bb', obiettivo: 10, xp: 60,
    passo: conta((e) => strada(e) === 'turn' && perdita(e) < 0.5) },
  { id: 'serie-10', famiglia: 'serie', titolo: 'In serie', descrizione: 'Una serie di 10 risposte giuste', obiettivo: 10, xp: 50,
    passo: serie(giusta) },
  { id: 'senza-errori', famiglia: 'serie', titolo: 'Zero errori', descrizione: '20 decisioni di fila senza un errore netto', obiettivo: 20, xp: 60,
    passo: serie((e) => e.esito !== 'errore') },
  { id: 'perfetti', famiglia: 'qualita', titolo: 'Perfezionista', descrizione: '15 scelte perfette', obiettivo: 15, xp: 60,
    passo: conta((e) => e.esito === 'perfetto') },
  { id: 'piccole-perdite', famiglia: 'qualita', titolo: 'Niente regali', descrizione: '25 decisioni perdendo meno di 0,3 bb', obiettivo: 25, xp: 50,
    passo: conta((e) => perdita(e) < 0.3) },
  { id: 'decisioni-40', famiglia: 'volume', titolo: 'Allenamento pieno', descrizione: 'Prendi 40 decisioni', obiettivo: 40, xp: 50,
    passo: conta(() => true) },
  { id: 'preflop-25', famiglia: 'volume', titolo: 'Ripasso preflop', descrizione: '25 decisioni in modalità Preflop', obiettivo: 25, xp: 40,
    passo: conta((e) => e.modo === 'preflop') },
  { id: 'postflop-20', famiglia: 'volume', titolo: 'Dopo il flop', descrizione: '20 decisioni in modalità Postflop', obiettivo: 20, xp: 50,
    passo: conta((e) => e.modo === 'postflop') },
  { id: 'mani-5', famiglia: 'mani', titolo: 'Mani intere', descrizione: 'Gioca 5 mani complete', obiettivo: 5, xp: 50,
    passo: contaMano(() => true) },
  { id: 'mani-aderenza', famiglia: 'mani', titolo: 'Da solver', descrizione: '3 mani complete con aderenza almeno dell\u201980%', obiettivo: 3, xp: 70,
    passo: contaMano((e) => (e.aderenza || 0) >= 0.8) },
  { id: 'mani-attivo', famiglia: 'mani', titolo: 'In attivo', descrizione: 'Chiudi 3 mani complete in vincita', obiettivo: 3, xp: 50,
    passo: contaMano((e) => (e.bb || 0) > 0) },
  { id: 'obiettivo', famiglia: 'obiettivo', titolo: 'Giornata chiusa', descrizione: 'Raggiungi l\u2019obiettivo di oggi', obiettivo: 1, xp: 40,
    passo: (m, e) => { if (e.tipo === 'obiettivo') m.fatto++; } },
  { id: 'senza-svarioni', famiglia: 'qualita', titolo: 'Niente svarioni', descrizione: '30 decisioni senza errori netti (gli errori non tolgono niente)', obiettivo: 30, xp: 40,
    passo: conta((e) => e.esito !== 'errore') },
];

// Missione sul punto debole: costruita dal primo di puntiDeboli ({ id, nome }).
function missioneDebole(p) {
  return {
    id: `debole:${p.id}`, famiglia: p.id, gruppo: p.id,
    titolo: `Punto debole: ${p.nome}`,
    descrizione: `12 decisioni in \u201c${p.nome}\u201d con almeno il 70% di precisione`,
    obiettivo: 12, xp: 80,
  };
}
const passoDebole = (m, e) => {
  if (e.tipo === 'decisione' && idGruppo(e) === m.gruppo && punteggio(e) >= 0.7) m.fatto++;
};

export const SETTIMANALI = [
  { id: 'sett-300', titolo: 'Settimana piena', descrizione: '300 decisioni in questa settimana', obiettivo: 300, xp: 250,
    passo: conta(() => true) },
  { id: 'sett-fila', titolo: 'Costanza', descrizione: 'Allenati 5 giorni di fila', obiettivo: 5, xp: 300,
    passo: (m, e) => {
      if (e.tipo !== 'decisione' || !e.giorno) return;
      m.stato ||= { ultimo: null, fila: 0 };
      if (m.stato.ultimo === e.giorno) return;
      m.stato.fila = m.stato.ultimo && giorniFra(m.stato.ultimo, e.giorno) === 1 ? m.stato.fila + 1 : 1;
      m.stato.ultimo = e.giorno;
      m.fatto = Math.max(m.fatto, m.stato.fila);
    } },
  { id: 'sett-gradino', titolo: 'Si sale', descrizione: 'Sali di un gradino in classifica', obiettivo: 1, xp: 200,
    passo: (m, e) => { if (e.tipo === 'gradino' && e.direzione === 'su') m.fatto++; } },
  { id: 'sett-mani', titolo: 'Al tavolo', descrizione: 'Gioca 25 mani complete', obiettivo: 25, xp: 250,
    passo: contaMano(() => true) },
  { id: 'sett-obiettivi', titolo: 'Cinque su sette', descrizione: 'Raggiungi l\u2019obiettivo giornaliero 5 volte', obiettivo: 5, xp: 300,
    passo: (m, e) => { if (e.tipo === 'obiettivo') m.fatto++; } },
  { id: 'sett-perfetti', titolo: 'Cento perfette', descrizione: '100 scelte perfette', obiettivo: 100, xp: 250,
    passo: conta((e) => e.esito === 'perfetto') },
  { id: 'sett-serie', titolo: 'Serie lunga', descrizione: 'Una serie di 25 risposte giuste', obiettivo: 25, xp: 250,
    passo: serie(giusta) },
  { id: 'sett-precise', titolo: 'Mano ferma', descrizione: '150 decisioni con almeno l\u201980% di precisione', obiettivo: 150, xp: 250,
    passo: conta((e) => punteggio(e) >= 0.8) },
  { id: 'sett-varieta', titolo: 'Giro completo', descrizione: 'Gioca in 6 situazioni diverse', obiettivo: 6, xp: 200,
    passo: (m, e) => {
      const g = e.tipo === 'decisione' && idGruppo(e);
      if (!g) return;
      m.stato ||= { gruppi: [] };
      if (!m.stato.gruppi.includes(g)) m.stato.gruppi.push(g);
      m.fatto = m.stato.gruppi.length;
    } },
];

const PER_ID = new Map([...GIORNALIERE, ...SETTIMANALI].map((t) => [t.id, t]));

function crea(t, tipo, scade) {
  const m = {
    id: t.id, modello: t.id.startsWith('debole:') ? 'debole' : t.id,
    titolo: t.titolo, descrizione: t.descrizione,
    fatto: 0, obiettivo: t.obiettivo, xp: t.xp, completata: false, scade, tipo,
  };
  if (t.gruppo) m.gruppo = t.gruppo;
  return m;
}

function scegliGiornaliere(giorno, puntiDeboli) {
  const caso = rng(hash(`giorno:${giorno}`));
  const scelte = [];
  const famiglie = new Set();
  const debole = Array.isArray(puntiDeboli) && puntiDeboli.find((p) => p && p.id);
  if (debole) {
    const t = missioneDebole({ id: debole.id, nome: debole.nome || debole.id });
    scelte.push(t);
    famiglie.add(t.famiglia);
  }
  for (const t of mescola(GIORNALIERE, caso)) {
    if (scelte.length >= 3) break;
    if (famiglie.has(t.famiglia)) continue;
    scelte.push(t);
    famiglie.add(t.famiglia);
  }
  return scelte.map((t) => crea(t, 'giornaliera', giorno));
}

function scegliSettimanale(lunedi) {
  const caso = rng(hash(`settimana:${lunedi}`));
  const t = SETTIMANALI[Math.floor(caso() * SETTIMANALI.length)];
  return crea(t, 'settimanale', piuGiorni(lunedi, 6));
}

// --- API ----------------------------------------------------------------------
// Crea o rinnova dati.missioni. Idempotente: se le giornaliere sono già di `giorno` e la
// settimanale della stessa settimana, non cambia niente (puntiDeboli conta solo al rinnovo).
export function assicuraMissioni(dati, giorno = oggiLocale(), puntiDeboli = null) {
  const lunedi = lunediDi(giorno);
  const ms = dati.missioni && typeof dati.missioni === 'object' ? dati.missioni : {};
  if (ms.giorno !== giorno || !Array.isArray(ms.giornaliere)) {
    ms.giorno = giorno;
    ms.giornaliere = scegliGiornaliere(giorno, puntiDeboli);
  }
  if (ms.settimana !== lunedi || !ms.settimanale) {
    ms.settimana = lunedi;
    ms.settimanale = scegliSettimanale(lunedi);
  }
  dati.missioni = ms;
  return elencoMissioni(dati);
}

// Fa avanzare le missioni con un evento (decisione, mano, gradino, obiettivo).
// Se l'evento porta `giorno`, prima rinnova le missioni scadute.
// Restituisce le missioni appena completate: [{ id, titolo, xp }] (gli XP li aggiunge chi chiama).
export function aggiornaMissioni(dati, evento) {
  if (!evento || !evento.tipo) return [];
  if (evento.giorno) assicuraMissioni(dati, evento.giorno);
  const ms = dati.missioni;
  if (!ms) return [];
  const fatte = [];
  for (const m of [...(ms.giornaliere || []), ms.settimanale].filter(Boolean)) {
    if (m.completata) continue;
    const passo = m.modello === 'debole' ? passoDebole : PER_ID.get(m.modello)?.passo;
    if (!passo) continue; // missione di una versione vecchia: si ignora
    try { passo(m, evento); } catch (e) { continue; }
    if (m.fatto >= m.obiettivo) {
      m.fatto = m.obiettivo;
      m.completata = true;
      fatte.push({ id: m.id, titolo: m.titolo, xp: m.xp });
    }
  }
  return fatte;
}

function pulita(m) {
  if (!m) return null;
  const { stato, ...resto } = m;
  return { ...resto };
}

// { giornaliere: [m, m, m], settimanale: m } (copie, senza lo stato interno)
export function elencoMissioni(dati) {
  const ms = dati.missioni || {};
  return {
    giornaliere: (ms.giornaliere || []).map(pulita),
    settimanale: pulita(ms.settimanale),
  };
}
