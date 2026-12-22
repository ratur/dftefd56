// Adesivi speciali del Percorso: oltre a quelli di fine unità (nei contenuti), ogni adesivo
// dell'album ha qui la sua regola. Si controllano alla fine di ogni lezione (motore.js,
// chiudiLezione), così l'adesivo nuovo compare nella schermata di fine lezione.

// Unità con 3 stelle in tutte le lezioni → adesivo
export const UNITA_PERFETTE = {
  u1: 'adesivo-carte', u2: 'adesivo-coppia-assi', u3: 'adesivo-mazziere', u4: 'adesivo-tavolo',
  u5: 'adesivo-griglia', u6: 'adesivo-outs', u7: 'adesivo-equity', u8: 'adesivo-scudo',
  u9: 'adesivo-lente', u10: 'adesivo-occhiali-bluff', u11: 'adesivo-bilancia', u12: 'adesivo-river',
  u13: 'adesivo-fiches', u14: 'adesivo-maschera', u15: 'adesivo-solver',
};

// x: { p (dati.percorso), dati, elenco (unità), fatte, perfette, oggi, sfidaPerfetta, migliorata }
const PREMI = [
  { id: 'adesivo-prima-lezione', come: 'Finisci la tua prima lezione', se: (x) => x.fatte >= 1 },
  { id: 'adesivo-test-iniziale', come: 'Fai il test iniziale e poi una lezione', se: (x) => x.p.testFatto && x.p.esperienza !== 'mai' },
  { id: 'adesivo-prima-mano', come: 'Gioca una mano completa nell\'Allenamento, poi finisci una lezione', se: (x) => (x.dati.partite?.mano || 0) > 0 },
  { id: 'adesivo-lezione-perfetta', come: 'Finisci una lezione senza errori', se: (x) => x.perfette >= 1 },
  { id: 'adesivo-perfette-10', come: 'Prendi 3 stelle in 10 lezioni', se: (x) => x.perfette >= 10 },
  { id: 'adesivo-diamante', come: 'Prendi 3 stelle in 30 lezioni', se: (x) => x.perfette >= 30 },
  { id: 'adesivo-quadrifoglio', come: 'Vinci una sfida di fine unità senza errori', se: (x) => x.sfidaPerfetta },
  { id: 'adesivo-fiche', come: 'Rifai una lezione e migliora le tue stelle', se: (x) => x.migliorata },
  { id: 'adesivo-energia', come: 'Fai 3 lezioni diverse nello stesso giorno', se: (x) => x.oggi >= 3 },
  { id: 'adesivo-razzo', come: 'Finisci 25 lezioni', se: (x) => x.fatte >= 25 },
  { id: 'adesivo-serie-3', come: 'Fai lezione 3 giorni di fila', se: (x) => (x.p.serieMigliore || 0) >= 3 },
  { id: 'adesivo-serie-7', come: 'Fai lezione 7 giorni di fila', se: (x) => (x.p.serieMigliore || 0) >= 7 },
  { id: 'adesivo-serie-30', come: 'Fai lezione 30 giorni di fila', se: (x) => (x.p.serieMigliore || 0) >= 30 },
  { id: 'adesivo-regina', come: 'Finisci 5 unità', se: (x) => x.p.unitaFinite.length >= 5 },
  { id: 'adesivo-corona', come: 'Finisci 10 unità', se: (x) => x.p.unitaFinite.length >= 10 },
  { id: 'adesivo-trofeo', come: 'Finisci tutte le unità del Percorso', se: (x) => x.elenco.length > 0 && x.elenco.every((u) => x.p.unitaFinite.includes(u.id)) },
];

// Adesivi speciali meritati adesso e non ancora presi (id)
export function premiMeritati(dati, elenco, { giorno = null, migliorata = false } = {}) {
  const p = dati.percorso;
  const rec = Object.values(p.lezioni).filter((l) => l.volte > 0);
  const x = {
    p, dati, elenco, migliorata,
    fatte: rec.length,
    perfette: rec.filter((l) => l.stelle >= 3).length,
    oggi: rec.filter((l) => l.ultima === giorno).length,
    sfidaPerfetta: elenco.some((u) => u.lezioni.some((l) => l.tipo === 'sfida' && p.lezioni[l.id]?.stelle >= 3)),
  };
  const ids = PREMI.filter((r) => r.se(x)).map((r) => r.id);
  for (const u of elenco) {
    if (UNITA_PERFETTE[u.id] && u.lezioni.every((l) => p.lezioni[l.id]?.stelle >= 3)) ids.push(UNITA_PERFETTE[u.id]);
  }
  return ids.filter((id) => !p.adesivi.includes(id));
}

// Come si vince ogni adesivo: { id: testo }, per l'album
export function comeSiVincono(elenco) {
  const come = Object.fromEntries(PREMI.map((r) => [r.id, r.come]));
  for (const u of elenco) {
    if (u.adesivo) come[u.adesivo] = `Finisci l'unità ${u.numero}: ${u.titolo}`;
    if (UNITA_PERFETTE[u.id]) come[UNITA_PERFETTE[u.id]] = `3 stelle in tutta l'unità ${u.numero}: ${u.titolo}`;
    for (const l of u.lezioni) if (l.premio) come[l.premio] = `Finisci la lezione "${l.titolo}" (unità ${u.numero})`;
  }
  return come;
}
