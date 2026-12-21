// Ponte fra l'interfaccia e il solver (che gira in un Web Worker per non bloccare lo schermo).
// River e turn si risolvono dal vivo; il flop arriva dalla libreria pre-risolta (src/solver/libreria.js).
// Dato uno spot (sit, come lo usa strategiaPostflop), risolve l'equilibrio con i range dei due
// giocatori e restituisce la strategia per la mano di hero. Se qualcosa non torna, restituisce null e
// l'app resta sulla strategia approssimata.

let worker = null;
let prossimoId = 1;
const attese = new Map();

function prendiWorker() {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('../solver/worker.js', import.meta.url), { type: 'module' });
  } catch (e) {
    return null;
  }
  worker.onmessage = (e) => {
    const r = attese.get(e.data?.id);
    if (r) { attese.delete(e.data.id); r(e.data); }
  };
  worker.onerror = () => {
    for (const r of attese.values()) r({ ok: false, errore: 'worker' });
    attese.clear();
    worker = null;
  };
  return worker;
}

// id della puntata dell'avversario come la chiama il solver
function idPuntata(sit) {
  if (sit.puntataVillain >= sit.stack - 0.05) return 'allin';
  const perc = sit.puntataVillain / sit.pot;
  return Math.abs(perc - 0.33) <= Math.abs(perc - 0.75) ? 'bet33' : 'bet75';
}

// Dove si trova hero nell'albero del river. Al river OOP parla per primo.
export function percorsoDa(sit) {
  if (!sit.daPagare) return sit.inPosizione ? ['check'] : [];
  return sit.inPosizione ? [idPuntata(sit)] : ['check', idPuntata(sit)];
}

function parametri(sit) {
  const mie = [sit.mie[0], sit.mie[1]];
  const allin = sit.stack <= 2 * sit.pot || (sit.daPagare && sit.puntataVillain >= sit.stack - 0.05);
  if (sit.strada === 'turn') {
    return {
      board: sit.board,
      rangeOOP: sit.inPosizione ? sit.rangeVillain : sit.rangeHero,
      rangeIP: sit.inPosizione ? sit.rangeHero : sit.rangeVillain,
      pot: sit.pot,
      stack: sit.stack,
      taglie: { turn: { bet: [0.33, 0.75], raise: [3] }, river: { bet: [0.75], raise: [3] }, allin },
      maxRilanci: 1,
      iterazioni: 300,
      tempoMax: 4000,
      obiettivo: 1,
      assicura: sit.inPosizione ? { ip: [mie] } : { oop: [mie] },
    };
  }
  return {
    board: sit.board,
    rangeOOP: sit.inPosizione ? sit.rangeVillain : sit.rangeHero,
    rangeIP: sit.inPosizione ? sit.rangeHero : sit.rangeVillain,
    pot: sit.pot,
    stack: sit.stack,
    taglie: { bet: [0.33, 0.75], raise: [3], allin: sit.stack <= 2 * sit.pot || (sit.daPagare && sit.puntataVillain >= sit.stack - 0.05) },
    maxRilanci: 1,
    iterazioni: 600,
    tempoMax: 2500,
    obiettivo: 0.3,
    assicura: sit.inPosizione ? { ip: [mie] } : { oop: [mie] },
  };
}

// idAmmessi: se dato (mano completa), tiene solo le azioni che la simulazione permette e rinormalizza
export function risolviPerHero(sit, { idAmmessi = null, tempoLimite = 9000 } = {}) {
  const w = prendiWorker();
  const ok = (sit.strada === 'river' && sit.board?.length === 5) || (sit.strada === 'turn' && sit.board?.length === 4);
  if (!w || !ok || (sit.avversari && sit.avversari.filter((a) => a.inGioco !== false).length > 1)) return Promise.resolve(null);
  const id = prossimoId++;
  const percorso = percorsoDa(sit);
  return new Promise((risolvi) => {
    const timer = setTimeout(() => { attese.delete(id); risolvi(null); }, tempoLimite);
    attese.set(id, (r) => {
      clearTimeout(timer);
      const ris = r.ok && r.risultati?.[0];
      if (!ris || ris.errore || ris.fuoriRange || !ris.freq) return risolvi(null);
      let azioni = ris.azioni;
      let freq = { ...ris.freq };
      if (idAmmessi) {
        azioni = azioni.filter((a) => idAmmessi.includes(a.id));
        if (!azioni.length) return risolvi(null);
        const tot = azioni.reduce((s, a) => s + (freq[a.id] || 0), 0);
        if (tot <= 0.001) return risolvi(null);
        freq = Object.fromEntries(azioni.map((a) => [a.id, (freq[a.id] || 0) / tot]));
      }
      risolvi({ azioni, freq, ev: ris.ev || {}, sfruttabilita: r.sfruttabilita, ms: r.ms, strada: sit.strada });
    });
    try {
      w.postMessage({ id, tipo: 'risolvi', parametri: parametri(sit), richieste: [{ percorso, mie: sit.mie }] });
    } catch (e) {
      clearTimeout(timer);
      attese.delete(id);
      risolvi(null);
    }
  });
}

// Spiegazione breve a partire dagli EV del solver
export function spiegaSoluzione(res, etichette) {
  const voci = res.azioni
    .filter((a) => res.ev[a.id] != null)
    .map((a) => `${etichette?.[a.id] || a.etichetta}: ${res.ev[a.id].toFixed(1)}bb`);
  const sfr = res.sfruttabilita != null ? ` (distanza dall'equilibrio ${res.sfruttabilita.toFixed(2)}% del piatto)` : '';
  return `Risolto dal solver (${res.strada || 'river'}) con i range dei due giocatori${sfr}. Valore atteso di ogni azione con la tua mano: ${voci.join(' · ')}. Le azioni con EV quasi uguale sono quelle che il GTO mischia.`;
}
