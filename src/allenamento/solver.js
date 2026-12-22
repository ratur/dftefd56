// Ponte fra l'interfaccia e il solver (che gira in un Web Worker per non bloccare lo schermo).
// River e turn si risolvono dal vivo; il flop arriva dalla libreria pre-risolta (src/solver/libreria.js).
// Dato uno spot (sit, come lo usa strategiaPostflop), risolve l'equilibrio con i range dei due
// giocatori e restituisce la strategia per la mano di hero. Se qualcosa non torna, restituisce null e
// l'app resta sulla strategia approssimata.
//
// Le taglie sono quelle di src/postflop/misure.js, così i bottoni dell'app coincidono con le azioni
// del solver nel nodo dell'eroe:
//  - river: le misure del river (33/75/125, o 50/75/125 nei piatti 3bet e sui board bagnati),
//    rilancio 3x, fino a 2 rilanci; l'all-in c'è se c'è nel nodo dell'eroe (SPR basso). Misurato:
//    ~0.1 s in media (3 misure e 2 rilanci), al massimo ~0.25 s su spot reali.
//  - turn: al turn le misure del turn e rilancio 3x (i bottoni); il turn resta più semplice del
//    river: un solo rilancio al turn (due solo se l'eroe ha già di fronte un rilancio, per avere
//    il nodo della 3bet) e il river DENTRO l'albero del turn solo 75% senza rilanci. Misurato in
//    Node con tempoMax 4 s su spot reali: sfruttabilità ~1-1.5% del piatto (con 2 rilanci al turn
//    e il river con rilanci si restava al 2-5%). Limite: quando l'eroe rilancia al turn, nel
//    solver l'avversario può solo foldare o chiamare (niente 3bet).
//
// Il percorso nell'albero si legge da sit.azioniStrada (le azioni della strada, come le scrivono
// generatori e simulazione) e il piatto e lo stack da sit.potInizio e sit.stackInizio. Senza quei
// campi vale il vecchio caso semplice (nessuna puntata dell'eroe sulla strada).
// I range della radice sono quelli di inizio strada (sit.rangeHeroInizio / rangeVillainInizio,
// scritti da generatori e simulazione); senza, si usano rangeHero / rangeVillain.

import { misurePuntata, RILANCIO, MAX_RILANCI, SPR_ALLIN, idMisura } from '../postflop/misure.js';
import { texture } from '../postflop/texture.js';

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

const conStoria = (sit) => Array.isArray(sit.azioniStrada) && sit.potInizio > 0 && sit.stackInizio > 0;

// le misure di puntata della strada dell'eroe (come i bottoni dell'app)
function misureDi(sit, strada = sit.strada) {
  return misurePuntata(strada, texture(sit.board), sit.tipoPiatto || 'singolo');
}

// id della puntata dell'avversario come la chiama il solver (caso semplice senza storia)
function idPuntata(sit) {
  if (sit.puntataVillain >= sit.stack - 0.05) return 'allin';
  const perc = sit.puntataVillain / sit.pot;
  let migliore = null, dMin = Infinity;
  for (const f of misureDi(sit)) {
    const d = Math.abs(Math.log(perc / f));
    if (d < dMin) { dMin = d; migliore = idMisura(f); }
  }
  return migliore;
}

/**
 * Dove si trova hero nell'albero della strada (OOP parla per primo): gli id di sit.azioniStrada,
 * che sono gli stessi del solver. null se la strada non si può rappresentare testa a testa
 * (azioni di un terzo giocatore, un fold) o se non tocca all'eroe.
 */
export function percorsoDa(sit) {
  if (Array.isArray(sit.azioniStrada)) {
    const azioni = sit.azioniStrada;
    if (sit.heroPos && sit.villainPos && azioni.some((a) => a.pos && a.pos !== sit.heroPos && a.pos !== sit.villainPos)) return null;
    if (azioni.some((a) => a.id === 'fold')) return null;
    if (azioni.length % 2 !== (sit.inPosizione ? 1 : 0)) return null;
    return azioni.map((a) => a.id);
  }
  if (!sit.daPagare) return sit.inPosizione ? ['check'] : [];
  return sit.inPosizione ? [idPuntata(sit)] : ['check', idPuntata(sit)];
}

// all-in nel nodo dell'eroe con le regole di misure.js (al river il flag vale per tutto l'albero)
function allinNelNodo(sit) {
  const heroBet = sit.daPagare > 0 ? Math.max(0, sit.puntataVillain - sit.daPagare) : 0;
  if (!(sit.daPagare > 0)) return sit.stack <= SPR_ALLIN * sit.pot + 1e-9;
  return sit.stack + heroBet <= SPR_ALLIN * (sit.pot + sit.daPagare) + 1e-9 || sit.puntataVillain >= sit.stack + heroBet - 0.05;
}

export function parametri(sit) {
  const mie = [sit.mie[0], sit.mie[1]];
  const storia = conStoria(sit);
  const pot = storia ? sit.potInizio : sit.pot;
  const stack = storia ? sit.stackInizio : sit.stack;
  // la radice dell'albero va coi range di INIZIO strada: il percorso (azioniStrada) li restringe
  // già dentro il solver; rangeHero/rangeVillain sono ristretti anche dalle azioni di questa strada
  // e usarli qui conterebbe due volte la puntata dell'avversario (e il check dell'eroe)
  const rH = sit.rangeHeroInizio || sit.rangeHero;
  const rV = sit.rangeVillainInizio || sit.rangeVillain;
  const comuni = {
    board: sit.board,
    rangeOOP: sit.inPosizione ? rV : rH,
    rangeIP: sit.inPosizione ? rH : rV,
    pot,
    stack,
    assicura: sit.inPosizione ? { ip: [mie] } : { oop: [mie] },
  };
  if (sit.strada === 'turn') {
    return {
      ...comuni,
      // all-in: lo decide strade.js nodo per nodo con le stesse regole di misure.js
      taglie: {
        turn: { bet: misureDi(sit, 'turn'), raise: [RILANCIO], allin: true },
        river: { bet: [0.75], raise: [RILANCIO], allin: true },
      },
      maxRilanci: { turn: (sit.rilanci || 0) >= 1 && sit.daPagare > 0 ? MAX_RILANCI : 1, river: 0 },
      iterazioni: 300,
      tempoMax: 4000,
      obiettivo: 1,
    };
  }
  return {
    ...comuni,
    taglie: { bet: misureDi(sit, 'river'), raise: [RILANCIO], allin: allinNelNodo(sit) },
    maxRilanci: MAX_RILANCI,
    iterazioni: 600,
    tempoMax: 2500,
    obiettivo: 0.3,
  };
}

// idAmmessi: se dato (mano completa), tiene solo le azioni che la simulazione permette e rinormalizza
export function risolviPerHero(sit, { idAmmessi = null, tempoLimite = 9000 } = {}) {
  const w = prendiWorker();
  const ok = (sit.strada === 'river' && sit.board?.length === 5) || (sit.strada === 'turn' && sit.board?.length === 4);
  if (!w || !ok || (sit.avversari && sit.avversari.filter((a) => a.inGioco !== false).length > 1)) return Promise.resolve(null);
  const percorso = percorsoDa(sit);
  if (!percorso) return Promise.resolve(null);
  const id = prossimoId++;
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
