// Web Worker (modulo) che fa girare il solver del river senza bloccare l'interfaccia.
//
//   const w = new Worker(new URL('./solver/worker.js', import.meta.url), { type: 'module' });
//
// Messaggi in entrata:
//   { id, tipo: 'risolvi', parametri, richieste?, vuoiDati? }
//       parametri: gli stessi di risolviRiver (board, rangeOOP, rangeIP, pot, stack, taglie, ...)
//       richieste: [{ percorso, mie }]  → una risposta di strategiaPerMano per ciascuna
//       vuoiDati: true → allega la soluzione intera serializzabile (può pesare qualche centinaio di KB)
//     (se manca `tipo` ma c'è `parametri`, vale 'risolvi')
//   { id, tipo: 'chiedi', richieste: [{ percorso, mie }] }
//       interroga l'ultima soluzione calcolata, senza risolvere di nuovo
//
// Messaggi in uscita:
//   { id, ok: true, sfruttabilita, iterazioniFatte, ms, valori, risultati: [...], dati? }
//       risultati[k] = { giocatore, azioni: [{ id, etichetta, importo }], freq, ev } oppure { errore }
//   { id, ok: false, errore }

import { risolviRiver, strategiaPerMano } from './river.js';

const ambito = typeof self !== 'undefined' ? self : globalThis;
let ultima = null;

function rispondiRichieste(richieste) {
  return (richieste || []).map((r) => {
    try {
      return strategiaPerMano({ soluzione: ultima, percorso: r.percorso || [], mie: r.mie });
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
      const sol = risolviRiver(msg.parametri || {});
      ultima = sol.dati;
      const risposta = {
        id, ok: true,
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
        id, ok: true,
        sfruttabilita: ultima.sfruttabilita,
        iterazioniFatte: ultima.iterazioniFatte,
        ms: 0,
        valori: ultima.valori,
        risultati: rispondiRichieste(msg.richieste),
      });
    } else {
      throw new Error('Tipo di messaggio sconosciuto: ' + tipo);
    }
  } catch (e) {
    ambito.postMessage({ id, ok: false, errore: String(e && e.message || e) });
  }
};
