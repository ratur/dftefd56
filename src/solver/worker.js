// Web Worker (modulo) che fa girare i solver senza bloccare l'interfaccia.
//
//   const w = new Worker(new URL('./solver/worker.js', import.meta.url), { type: 'module' });
//
// Quale solver: dipende dalle carte di parametri.board
//   - 5 carte → risolviRiver (src/solver/river.js)
//   - 4 carte (turn) o 3 (flop) → risolviStrade (src/solver/strade.js); le richieste
//     valgono solo per i nodi della PRIMA strada (quella del board passato)
//
// Messaggi in entrata:
//   { id, tipo: 'risolvi', parametri, richieste?, vuoiDati? }
//       parametri: gli stessi di risolviRiver / risolviStrade (board, rangeOOP, rangeIP, pot, stack, taglie, ...)
//       richieste: [{ percorso, mie }]  → una risposta di strategiaPerMano(Strade) per ciascuna
//       vuoiDati: true → allega la soluzione serializzabile (river: tutto l'albero; turn/flop: la prima strada)
//     (se manca `tipo` ma c'è `parametri`, vale 'risolvi')
//   { id, tipo: 'chiedi', richieste: [{ percorso, mie }] }
//       interroga l'ultima soluzione calcolata, senza risolvere di nuovo
//
// Messaggi in uscita:
//   { id, ok: true, strada, sfruttabilita, iterazioniFatte, ms, valori, risultati: [...], dati? }
//       strada: 'river' | 'turn' | 'flop'
//       risultati[k] = { giocatore, azioni: [{ id, etichetta, importo }], freq, ev } oppure { errore }
//   { id, ok: false, errore }

import { risolviRiver, strategiaPerMano } from './river.js';
import { risolviStrade, strategiaPerManoStrade } from './strade.js';

const ambito = typeof self !== 'undefined' ? self : globalThis;
let ultima = null; // { strada, dati }

function rispondiRichieste(richieste) {
  return (richieste || []).map((r) => {
    try {
      const arg = { soluzione: ultima.dati, percorso: r.percorso || [], mie: r.mie };
      return ultima.strada === 'river' ? strategiaPerMano(arg) : strategiaPerManoStrade(arg);
    } catch (e) {
      return { errore: String(e && e.message || e) };
    }
  });
}

ambito.onmessage = (evento) => {
  const msg = evento.data || {};
  const id = msg.id;
  try {
    const tipo = msg.tipo || (msg.parametri ? 'risolvi' : 'chiedi');
    if (tipo === 'risolvi') {
      const parametri = msg.parametri || {};
      const nCarte = Array.isArray(parametri.board) ? parametri.board.length : 0;
      const strada = nCarte === 3 ? 'flop' : nCarte === 4 ? 'turn' : 'river';
      const sol = strada === 'river' ? risolviRiver(parametri) : risolviStrade(parametri);
      ultima = { strada, dati: sol.dati };
      const risposta = {
        id, ok: true, strada,
        sfruttabilita: sol.sfruttabilita,
        iterazioniFatte: sol.iterazioniFatte,
        ms: sol.ms,
        valori: sol.valori,
        risultati: rispondiRichieste(msg.richieste),
      };
      if (msg.vuoiDati) risposta.dati = sol.dati;
      ambito.postMessage(risposta);
    } else if (tipo === 'chiedi') {
      if (!ultima) throw new Error('Nessuna soluzione: manda prima un messaggio "risolvi"');
      ambito.postMessage({
        id, ok: true, strada: ultima.strada,
        sfruttabilita: ultima.dati.sfruttabilita,
        iterazioniFatte: ultima.dati.iterazioniFatte,
        ms: 0,
        valori: ultima.dati.valori,
        risultati: rispondiRichieste(msg.richieste),
      });
    } else {
      throw new Error('Tipo di messaggio sconosciuto: ' + tipo);
    }
  } catch (e) {
    ambito.postMessage({ id, ok: false, errore: String(e && e.message || e) });
  }
};
