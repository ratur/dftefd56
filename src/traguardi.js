// Traguardi (medaglie): calcolati SOLO dall'oggetto dei progressi, senza DOM.
//
// TRAGUARDI: [{ id, nome, descrizione, icona, livello: 'bronzo'|'argento'|'oro',
//               controlla(stato) -> bool, progresso(stato) -> { ora, obiettivo } }]
// nuoviTraguardi(stato) -> i traguardi soddisfatti che non sono ancora in stato.traguardi

// --- Letture sicure dallo stato ---------------------------------------------
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

function decisioniTotali(s) {
  const p = s?.partite || {};
  return num(p.preflop) + num(p.postflop) + num(p.mano);
}

function elo(s, modo) {
  const e = s?.elo?.[modo];
  return Number.isFinite(e) ? e : 1000;
}

function categoria(s, chiave) {
  const c = s?.categorie?.[chiave];
  return { n: num(c?.n), punti: num(c?.punti), errori: num(c?.errori) };
}

// somma di tutte le categorie che iniziano con un prefisso (es. 'pre:vs4bet:')
function categoriePrefisso(s, prefisso) {
  let n = 0, punti = 0;
  for (const [k, c] of Object.entries(s?.categorie || {})) {
    if (k.startsWith(prefisso)) { n += num(c?.n); punti += num(c?.punti); }
  }
  return { n, punti };
}

const precisione = (c) => (c.n > 0 ? c.punti / c.n : 0);

// XP per passare dal livello n al n+1: copia della curva di progressi.js (xpPerLivello), tenuta
// qui per non importare progressi.js (che importa questo file). Se cambi una, cambia anche l'altra.
const XP_LIVELLO_PIENO = 2400;
export function xpPerLivello(n) {
  const k = Math.max(1, Math.floor(num(n) || 1));
  if (k <= 6) return 80 + 90 * (k - 1);
  return Math.min(XP_LIVELLO_PIENO, 530 + 150 * (k - 6));
}

export function livelloDaXp(xp) {
  let n = 1;
  let resto = Math.max(0, num(xp));
  while (resto >= xpPerLivello(n) && n < 1000) {
    resto -= xpPerLivello(n);
    n++;
  }
  return n;
}

// XP totali che servono per arrivare al livello L partendo da 0
function xpPerArrivareA(L) {
  let t = 0;
  for (let n = 1; n < L; n++) t += xpPerLivello(n);
  return t;
}

// giorni di fila: il massimo fra il contatore salvato e la serie più lunga trovata nei giorni
function giorniDiFilaMigliori(s) {
  const date = Object.keys(s?.giorni || {})
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && num(s.giorni[d]?.decisioni) > 0)
    .map((d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)))
    .sort((a, b) => a - b);
  let migliore = date.length ? 1 : 0, ora = date.length ? 1 : 0;
  for (let i = 1; i < date.length; i++) {
    const diff = Math.round((date[i] - date[i - 1]) / 86400000);
    if (diff === 1) ora++;
    else if (diff > 1) ora = 1;
    migliore = Math.max(migliore, ora);
  }
  return Math.max(migliore, num(s?.giorniDiFila));
}

function giornoMigliore(s) {
  let m = 0;
  for (const g of Object.values(s?.giorni || {})) m = Math.max(m, num(g?.decisioni));
  return m;
}

// la serie più lunga di decisioni "perfette" nello storico (ultime 300)
function perfettiDiFila(s) {
  let migliore = 0, ora = 0;
  for (const v of s?.storico || []) {
    if (v?.esito === 'perfetto') { ora++; migliore = Math.max(migliore, ora); }
    else ora = 0;
  }
  return migliore;
}

function aderenzaMedia(s) {
  const g = num(s?.mani?.giocate);
  return g > 0 ? num(s?.mani?.aderenzaTot) / g : 0;
}

// --- Costruttori per i traguardi ripetitivi --------------------------------
function soglia(id, nome, descrizione, icona, livello, valore, obiettivo) {
  return {
    id, nome, descrizione, icona, livello,
    controlla: (s) => valore(s) >= obiettivo,
    progresso: (s) => ({ ora: Math.max(0, Math.min(obiettivo, Math.floor(valore(s)))), obiettivo }),
  };
}

// precisione su una categoria con un minimo di decisioni.
// progresso: prima conta le decisioni fino al minimo, poi mostra la precisione in % sull'obiettivo.
function precisa(id, nome, descrizione, icona, livello, leggi, minimo, percento) {
  return {
    id, nome, descrizione, icona, livello,
    controlla: (s) => {
      const c = leggi(s);
      return c.n >= minimo && precisione(c) * 100 >= percento;
    },
    progresso: (s) => {
      const c = leggi(s);
      if (c.n < minimo) return { ora: c.n, obiettivo: minimo };
      return { ora: Math.min(percento, Math.round(precisione(c) * 100)), obiettivo: percento };
    },
  };
}

// Traguardi ELO: all'inizio di una fascia (limiti di FASCE in progressi.js, copiati qui per non
// importare quel modulo: Oro 1100, Platino 1300, Diamante 1450, Maestro 1600).
const MODI_ELO = { preflop: 'nel preflop', postflop: 'nel postflop', mano: 'nelle mani complete' };
const INIZIO_FASCIA = {
  oro: ['Oro', 1100], platino: ['Platino', 1300], diamante: ['Diamante', 1450], maestro: ['Maestro', 1600],
};
function traguardoElo(modo, fascia, nome, icona, livello) {
  const [nomeFascia, valore] = INIZIO_FASCIA[fascia];
  return soglia(`elo-${modo}-${fascia}`, nome, `Arriva in ${nomeFascia} (ELO ${valore}) ${MODI_ELO[modo]}`, icona, livello,
    (s) => elo(s, modo), valore);
}

// I traguardi ELO di prima avevano soglie tonde (1200, 1400, 1600, 1800): chi li aveva presi tiene
// la medaglia della fascia corrispondente (sotto o uguale), senza riprenderne gli XP.
const ELO_VECCHI = { 1200: 'oro', 1400: 'platino', 1600: 'diamante', 1800: 'maestro' };
const ELO_VECCHI_MANO = { 1200: 'oro', 1600: 'maestro' };
export function migraTraguardi(presi) {
  const out = { ...(presi || {}) };
  for (const k of Object.keys(out)) {
    const m = /^elo-(preflop|postflop|mano)-(\d+)$/.exec(k);
    if (!m) continue;
    const nuovo = (m[1] === 'mano' ? ELO_VECCHI_MANO : ELO_VECCHI)[m[2]];
    if (nuovo && !out[`elo-${m[1]}-${nuovo}`]) out[`elo-${m[1]}-${nuovo}`] = out[k];
    delete out[k];
  }
  return out;
}

const POSIZIONI_APERTURA = ['UTG', 'HJ', 'CO', 'BTN', 'SB'];
const POSIZIONI_DIFESA = ['HJ', 'CO', 'BTN', 'SB', 'BB'];
function posizioniAllenate(s, tipo, lista, minimo) {
  return lista.filter((p) => categoria(s, `pre:${tipo}:${p}`).n >= minimo).length;
}

// --- L'elenco ---------------------------------------------------------------
export const TRAGUARDI = [
  // decisioni totali
  soglia('decisioni-1', 'Seduto al tavolo', 'Prendi la tua prima decisione', '🪑', 'bronzo', decisioniTotali, 1),
  soglia('decisioni-100', 'Regular del giovedì', '100 decisioni prese', '🃏', 'bronzo', decisioniTotali, 100),
  soglia('decisioni-1000', 'Grinder', '1000 decisioni prese', '⚙️', 'argento', decisioniTotali, 1000),
  soglia('decisioni-5000', 'Volume da pro', '5000 decisioni prese', '🏭', 'oro', decisioniTotali, 5000),

  // serie di risposte giuste
  soglia('serie-10', 'In fiamme', '10 risposte giuste di fila', '🔥', 'bronzo', (s) => num(s?.serieMigliore), 10),
  soglia('serie-25', 'Run good', '25 risposte giuste di fila', '🍀', 'argento', (s) => num(s?.serieMigliore), 25),
  soglia('serie-50', 'Heater infinito', '50 risposte giuste di fila', '☄️', 'oro', (s) => num(s?.serieMigliore), 50),
  soglia('perfetti-15', 'Copia del solver', '15 decisioni perfette di fila', '🤖', 'oro', perfettiDiFila, 15),

  // costanza
  soglia('giorni-3', 'Abitudinario', 'Allenati 3 giorni di fila', '📅', 'bronzo', giorniDiFilaMigliori, 3),
  soglia('giorni-7', 'Settimana da reg', 'Allenati 7 giorni di fila', '🗓️', 'argento', giorniDiFilaMigliori, 7),
  soglia('giorni-30', 'Mese da grinder', 'Allenati 30 giorni di fila', '🏆', 'oro', giorniDiFilaMigliori, 30),
  soglia('maratona', 'Sessione maratona', '100 decisioni in un solo giorno', '🏃', 'argento', giornoMigliore, 100),

  // ELO per modalità
  traguardoElo('preflop', 'oro', 'Range in tasca', '📈', 'bronzo'),
  traguardoElo('preflop', 'platino', 'Tabellina preflop', '📊', 'argento'),
  traguardoElo('preflop', 'diamante', 'Chart vivente', '🧠', 'argento'),
  traguardoElo('preflop', 'maestro', 'Maestro del preflop', '👑', 'oro'),
  traguardoElo('postflop', 'oro', 'Legge il board', '🔍', 'bronzo'),
  traguardoElo('postflop', 'platino', 'Cbet con criterio', '🎯', 'argento'),
  traguardoElo('postflop', 'diamante', 'River senza paura', '🌊', 'argento'),
  traguardoElo('postflop', 'maestro', 'Mago del postflop', '🧙', 'oro'),
  traguardoElo('mano', 'oro', 'Mani da adulto', '🤝', 'bronzo'),
  traguardoElo('mano', 'maestro', 'Squalo al tavolo', '🦈', 'oro'),

  // precisione su categorie
  precisa('muro-bb', 'Muro del BB', 'Almeno 85% di precisione difendendo il BB contro un\'apertura (50+ decisioni)', '🧱', 'argento',
    (s) => categoria(s, 'pre:vsOpen:BB'), 50, 85),
  precisa('ladro-bui', 'Ladro di bui', 'Almeno 85% di precisione aprendo dal BTN (50+ decisioni)', '🦝', 'argento',
    (s) => categoria(s, 'pre:rfi:BTN'), 50, 85),
  precisa('ghiaccio-4bet', 'Sangue freddo', 'Almeno 80% di precisione contro le 4bet (30+ decisioni)', '🧊', 'oro',
    (s) => categoriePrefisso(s, 'pre:vs4bet:'), 30, 80),
  precisa('river-pulito', 'Ultima parola', 'Almeno 80% di precisione sul river nel postflop (40+ decisioni)', '🏁', 'oro',
    (s) => categoriePrefisso(s, 'post:river:'), 40, 80),

  // copertura delle posizioni
  soglia('giro-tavolo', 'Giro del tavolo', 'Almeno 10 aperture allenate da ogni posizione (UTG, HJ, CO, BTN, SB)', '🔄', 'bronzo',
    (s) => posizioniAllenate(s, 'rfi', POSIZIONI_APERTURA, 10), POSIZIONI_APERTURA.length),
  soglia('difesa-totale', 'Difesa a zona', 'Almeno 10 difese contro apertura allenate da ogni posizione (HJ, CO, BTN, SB, BB)', '🛡️', 'argento',
    (s) => posizioniAllenate(s, 'vsOpen', POSIZIONI_DIFESA, 10), POSIZIONI_DIFESA.length),

  // mani complete
  soglia('mani-10', 'Prima sessione', 'Gioca 10 mani complete', '🎲', 'bronzo', (s) => num(s?.mani?.giocate), 10),
  soglia('mani-100', 'Cento mani live', 'Gioca 100 mani complete', '🎰', 'argento', (s) => num(s?.mani?.giocate), 100),
  {
    id: 'aderenza-alta', nome: 'Fotocopia del GTO', descrizione: 'Aderenza media al GTO dell\'85% su almeno 20 mani complete',
    icona: '🖨️', livello: 'oro',
    controlla: (s) => num(s?.mani?.giocate) >= 20 && aderenzaMedia(s) >= 0.85,
    progresso: (s) => (num(s?.mani?.giocate) < 20
      ? { ora: num(s?.mani?.giocate), obiettivo: 20 }
      : { ora: Math.min(85, Math.round(aderenzaMedia(s) * 100)), obiettivo: 85 }),
  },
  soglia('bb-100', 'Un buy-in in tasca', 'Vinci 100bb in totale nelle mani complete', '💰', 'argento', (s) => num(s?.mani?.bb), 100),

  // livelli XP
  ...[[5, 'Fuori dal guscio', '🐣', 'bronzo'], [15, 'Grinder certificato', '🎖️', 'argento'], [30, 'Squalo patentato', '🏅', 'oro']]
    .map(([L, nome, icona, livello]) => ({
      id: `livello-${L}`, nome, descrizione: `Raggiungi il livello ${L}`, icona, livello,
      controlla: (s) => livelloDaXp(s?.xp) >= L,
      progresso: (s) => {
        const obiettivo = xpPerArrivareA(L);
        return { ora: Math.min(obiettivo, Math.floor(Math.max(0, num(s?.xp)))), obiettivo };
      },
    })),
];

export function nuoviTraguardi(stato) {
  const gia = stato?.traguardi || {};
  return TRAGUARDI.filter((t) => {
    if (Object.prototype.hasOwnProperty.call(gia, t.id)) return false;
    try { return !!t.controlla(stato || {}); } catch (e) { return false; }
  });
}
