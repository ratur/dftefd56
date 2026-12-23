// Test del motore del Percorso: node test/percorso-motore.test.mjs
// Sblocchi, stelle, ripetizione degli sbagliati, test iniziale, correzione di ogni tipo di
// esercizio, generatori (200 esercizi ciascuno), energia, migrazione dei profili, e il controllo
// di tutti i contenuti presenti (ogni lezione si avvia, ogni esercizio si corregge).

// --- localStorage finto con un profilo di prima del Percorso (prima di importare progressi.js) ---
const memoria = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
  setItem: (k, v) => { memoria.set(k, String(v)); },
  removeItem: (k) => { memoria.delete(k); },
};
const ID = 'profiloprima';
const datiPrima = {
  versione: 2, xp: 1234,
  elo: { preflop: 1100, postflop: 1050, mano: 1000 },
  partite: { preflop: 40, postflop: 20, mano: 0 },
  giorni: {}, categorie: {}, errori: [], storico: [], traguardi: {},
  impostazioni: { suoni: false, vibrazione: true },
};
localStorage.setItem('gto-trainer-profili', JSON.stringify({ attivo: ID, elenco: [{ id: ID, nome: 'Prova', avatar: '🦈', creato: 1 }] }));
localStorage.setItem('gto-trainer-v1:' + ID, JSON.stringify(datiPrima));

const P = await import('../src/progressi.js');
const M = await import('../src/percorso/motore.js');
const G = await import('../src/percorso/generatori.js');
const E = await import('../src/percorso/energia.js');
const { UNITA } = await import('../src/percorso/indice.js');

let ok = 0, ko = 0;
function controlla(cond, msg) {
  if (cond) ok++;
  else { ko++; console.log('  NO: ' + msg); }
}
function sezione(t) { console.log('\n' + t); }

// --- Risposte giuste e sbagliate per ogni tipo ------------------------------------------
function giusta(es) {
  switch (es.tipo) {
    case 'scelta': return es.opzioni.findIndex((o) => o.giusta);
    case 'vero-falso': return !!es.giusta;
    case 'numero': return es.risposta;
    case 'ordina': return es.giusto.slice();
    case 'vincitore': case 'combinazione': return es.risposta;
    case 'decisione': return Object.entries(es.freq).sort((a, b) => b[1] - a[1])[0][0];
    default: throw new Error('tipo ' + es.tipo);
  }
}
// null se non esiste una risposta sbagliata (es. decisione con tutte le azioni accettabili)
function sbagliata(es) {
  switch (es.tipo) {
    case 'scelta': { const i = es.opzioni.findIndex((o) => !o.giusta); return i >= 0 ? i : null; }
    case 'vero-falso': return !es.giusta;
    case 'numero': return es.risposta + (es.tolleranza || 0) + 7;
    case 'ordina': return es.giusto.slice().reverse();
    case 'vincitore': case 'combinazione': return es.opzioni.find((o) => o !== es.risposta);
    case 'decisione': {
      const a = es.azioni.find((x) => P.valutaScelta(es.freq, x.id).esito === 'errore' || P.valutaScelta(es.freq, x.id).esito === 'impreciso');
      return a ? a.id : null;
    }
    default: return null;
  }
}

// --- Unità finte ------------------------------------------------------------------------------
function vf(n, giustaV = true) { return { tipo: 'vero-falso', concetto: 'prova', affermazione: 'Affermazione ' + n, giusta: giustaV, spiegazione: 'Perché sì.' }; }
function unitaFinta(numero, nLezioni = 3) {
  const id = 'f' + numero;
  return {
    id, numero, titolo: 'Unità ' + numero, descrizione: '', colore: '#333', icona: '♠', personaggio: 'regina',
    adesivo: 'adesivo-' + id,
    test: [vf(numero * 10 + 1), vf(numero * 10 + 2, false), vf(numero * 10 + 3)],
    lezioni: Array.from({ length: nLezioni }, (_, i) => ({
      id: `${id}-l${i + 1}`, titolo: 'Lezione ' + (i + 1), tipo: i === nLezioni - 1 ? 'sfida' : 'teoria',
      schede: [{ personaggio: 'regina', espressione: 'normale', testo: 'Ciao' }],
      esercizi: Array.from({ length: 8 }, (_, k) => vf(k, k % 2 === 0)),
      premio: i === 0 ? 'premio-' + id : undefined,
    })),
  };
}
const FINTE = [3, 1, 2].map((n) => unitaFinta(n)); // in disordine: l'elenco si ordina da solo
const reale = M.impostaUnita(FINTE);

const ORA = new Date(2026, 11, 22, 12, 0).getTime();
const GIORNO = 86400000;

sezione('Mappa e sblocchi');
{
  const d = {};
  let nodi = M.nodiMappa(d);
  controlla(d.percorso && d.percorso.lezioni, 'percorso creato al volo');
  controlla(nodi.length === 9, '9 nodi: ' + nodi.length);
  controlla(nodi[0].id === 'f1-l1' && nodi[0].stato === 'aperta' && nodi[0].corrente, 'la prima lezione è aperta e corrente');
  controlla(nodi.slice(1).every((n) => n.stato === 'bloccata'), 'le altre sono bloccate');
  controlla(nodi.every((n) => n.posizione.x >= -1 && n.posizione.x <= 1), 'posizione x fra -1 e 1');
  controlla(new Set(nodi.slice(0, 3).map((n) => n.posizione.x)).size === 3, 'serpentina: x diverse nella stessa unità');
  controlla(nodi[3].posizione.x === 0 && nodi[4].posizione.x < 0, 'l\u2019unità dopo gira dall\u2019altra parte');
  let errore = null;
  try { M.iniziaLezione(d, 'f1-l2', M.rngDaSeme(1)); } catch (e) { errore = e; }
  controlla(errore && /bloccata/.test(errore.message), 'una lezione bloccata non parte');

  const r1 = M.chiudiLezione(d, 'f1-l1', Array(8).fill(true), ORA);
  controlla(r1.stelle === 3 && r1.primaVolta, 'nessun errore = 3 stelle');
  controlla(r1.sbloccate.length === 1 && r1.sbloccate[0] === 'f1-l2', 'si apre la lezione dopo: ' + r1.sbloccate);
  controlla(r1.adesivi.includes('premio-f1'), 'premio della lezione');
  controlla(r1.xp === 10 + 16 + 5, 'XP prima volta con 3 stelle: ' + r1.xp);
  nodi = M.nodiMappa(d);
  controlla(nodi[0].stato === 'perfetta' && nodi[1].stato === 'aperta', 'stato perfetta e aperta');
  M.chiudiLezione(d, 'f1-l2', Array(8).fill(true), ORA);
  const r3 = M.chiudiLezione(d, 'f1-l3', Array(8).fill(true), ORA);
  controlla(r3.unitaFinita && r3.adesivi.includes('adesivo-f1'), 'unità finita con adesivo');
  controlla(r3.sbloccate.includes('f2-l1'), 'finita l\u2019unità si apre la prossima');
  controlla(r3.xp === Math.round(26 * 1.5) + 5, 'la sfida dà ×1,5: ' + r3.xp);
  const st = M.statoPercorso(d, ORA);
  controlla(st.unitaCorrente === 'f2' && st.lezioneCorrente === 'f2-l1', 'unità corrente: ' + st.unitaCorrente);
  controlla(st.unita[0].finita && st.unita[1].aperta && !st.unita[2].aperta, 'unità finita, aperta, chiusa');
  controlla(st.serieGiorni === 1, 'serie di 1 giorno');
  M.chiudiLezione(d, 'f2-l1', [true], ORA + GIORNO);
  controlla(M.statoPercorso(d, ORA + GIORNO).serieGiorni === 2, 'serie di 2 giorni');
  controlla(M.statoPercorso(d, ORA + 3 * GIORNO).serieGiorni === 0, 'serie persa dopo un giorno saltato');
}

sezione('Stelle e ripetizioni');
{
  controlla(M.stelleDa(0, 8) === 3 && M.stelleDa(1, 8) === 2 && M.stelleDa(2, 8) === 2 && M.stelleDa(3, 8) === 1, 'stelle da errori (8 esercizi)');
  controlla(M.stelleDa(1, 3) === 2 && M.stelleDa(2, 3) === 1, 'stelle con pochi esercizi');
  const d = {};
  const a = M.chiudiLezione(d, 'f1-l1', [true, false, true, false, false, true, true, true, true, true, true], ORA);
  controlla(a.stelle === 1, '3 errori = 1 stella');
  const b = M.chiudiLezione(d, 'f1-l1', Array(8).fill(true), ORA);
  controlla(b.stelle === 3 && b.migliorate && !b.primaVolta && b.xp < a.xp + 5 + 1 && b.xp === 13 + 5, 'rifatta meglio: 3 stelle e metà XP più bonus: ' + b.xp);
  const c = M.chiudiLezione(d, 'f1-l1', [false, true, true, true, true, true, true, true, true], ORA);
  controlla(c.stelle === 2 && d.percorso.lezioni['f1-l1'].stelle === 3, 'le stelle migliori restano');
  controlla(c.xp === Math.max(3, Math.round(26 * 0.25)) && c.xp < b.xp, 'rifatta peggio: pochi XP: ' + c.xp);
  controlla(d.percorso.lezioni['f1-l1'].volte === 3, 'volte contate');
}

sezione('Sessione: gli sbagliati tornano in fondo');
{
  const d = {};
  const lez = M.iniziaLezione(d, 'f1-l1', M.rngDaSeme(7));
  controlla(lez.n === 8 && lez.schede.length === 1 && lez.premio === 'premio-f1', 'lezione avviata con 8 esercizi');
  const s = M.sessioneLezione(lez);
  const visti = [];
  let primo = true;
  let giri = 0;
  while (!s.finita && giri++ < 50) {
    const es = M.esercizioCorrente(s);
    visti.push(es.id);
    // il primo esercizio si sbaglia due volte
    const sbaglia = es.id === lez.esercizi[0].id && (primo || visti.filter((x) => x === es.id).length === 2);
    primo = false;
    const r = M.rispondi(s, sbaglia ? !es.giusta : es.giusta);
    controlla(r.giusta === !sbaglia, 'correzione nella sessione');
  }
  controlla(visti.length === 10, 'esercizi visti 8 + 2 ripetizioni: ' + visti.length);
  controlla(visti[8] === lez.esercizi[0].id && visti[9] === lez.esercizi[0].id, 'lo sbagliato torna in fondo finché non è giusto');
  controlla(M.avanzamento(s) === 1, 'avanzamento pieno');
  const fine = M.chiudiLezione(d, 'f1-l1', s, ORA);
  controlla(fine.errori === 2 && fine.stelle === 2, 'stelle dalla sessione: ' + fine.stelle);
}

sezione('Ripasso');
{
  const d = {};
  M.chiudiLezione(d, 'f1-l1', [true], ORA);
  M.chiudiLezione(d, 'f1-l2', [true, false], ORA);
  const r = M.ripasso(d, M.rngDaSeme(3), 6, ORA);
  controlla(r.id === 'ripasso' && r.n === 6, 'ripasso di 6 esercizi');
  const rr = M.iniziaLezione(d, 'ripasso', M.rngDaSeme(4));
  controlla(rr.n === 8, 'iniziaLezione("ripasso")');
  const c = M.chiudiLezione(d, 'ripasso', Array(8).fill(true), ORA);
  controlla(c.xp > 0 && d.percorso.ripassi === 1, 'ripasso chiuso');
  // lezione di ripasso senza esercizi propri: li prende dalle lezioni prima
  const conRipasso = unitaFinta(1);
  conRipasso.lezioni[2] = { id: 'f1-l3', titolo: 'Ripasso', tipo: 'ripasso', schede: [], esercizi: [] };
  const prima = M.impostaUnita([conRipasso]);
  const lr = M.iniziaLezione({}, 'f1-l3', M.rngDaSeme(2), { forza: true });
  controlla(lr.n === 8, 'lezione di ripasso vuota riempita: ' + lr.n);
  M.impostaUnita(prima);
}

sezione('Test iniziale (unità finte)');
{
  const t0 = M.testIniziale('mai', M.rngDaSeme(1));
  controlla(t0.saltato && t0.finito && t0.n === 0, '"mai": niente test');
  const d0 = {};
  M.impostaEsperienza(d0, 'mai');
  controlla(d0.percorso.testFatto && d0.percorso.unitaPartenza === 1, '"mai": unità 1');
  const t = M.testIniziale('online', M.rngDaSeme(5));
  while (!t.finito) M.rispondiTest(t, t.corrente.giusta);
  const es = M.esitoTest(t);
  controlla(es.unitaPartenza === 3, 'sempre giusto con 3 unità: parte dalla 3: ' + es.unitaPartenza);
  const d = {};
  M.applicaTest(d, es);
  const nodi = M.nodiMappa(d);
  controlla(nodi.filter((n) => n.saltata).length === 6 && nodi.find((n) => n.id === 'f3-l1').stato === 'aperta', 'unità prima della partenza superate');
  controlla(M.statoPercorso(d).unitaCorrente === 'f3', 'unità corrente dopo il test');
  const r = M.chiudiLezione(d, 'f1-l1', [true], ORA);
  controlla(!r.unitaFinita && !r.adesivi.includes('adesivo-f1'), 'rifare un\u2019unità saltata dà stelle, non l\u2019adesivo dell\u2019unità');
}

// --- Correzione di ogni tipo -------------------------------------------------------------------
sezione('Correzione di ogni tipo');
{
  const sc = { tipo: 'scelta', opzioni: [{ testo: 'A', giusta: false, perche: 'No, A no.' }, { testo: 'B', giusta: true }], spiegazione: 'B è giusta.' };
  let c = M.correggi(sc, 1);
  controlla(c.giusta && c.giustaRisposta === 1, 'scelta per indice');
  c = M.correggi(sc, 'A');
  controlla(!c.giusta && /A no/.test(c.spiegazione) && c.dettagli.indiceGiusto === 1, 'scelta sbagliata per testo, col perché');
  c = M.correggi({ tipo: 'vero-falso', affermazione: 'x', giusta: false, spiegazione: '' }, 'falso');
  controlla(c.giusta && c.giustaRisposta === false, 'vero-falso');
  c = M.correggi({ tipo: 'numero', risposta: 25, tolleranza: 3, unita: '%' }, '27,5');
  controlla(c.giusta, 'numero con la virgola dentro la tolleranza');
  c = M.correggi({ tipo: 'numero', risposta: 25, tolleranza: 3, unita: '%' }, 29);
  controlla(!c.giusta && c.dettagli.scarto === 4, 'numero fuori tolleranza');
  const ord = { tipo: 'ordina', elementi: ['Coppia', 'Tris', 'Colore'], giusto: ['Colore', 'Tris', 'Coppia'] };
  controlla(M.correggi(ord, ['Colore', 'Tris', 'Coppia']).giusta && !M.correggi(ord, ['Tris', 'Colore', 'Coppia']).giusta, 'ordina');
  controlla(M.correggi(ord, [2, 1, 0]).giusta, 'ordina per indici');

  // vincitore: full contro colore
  const v = G.prepara({ tipo: 'vincitore', mani: [{ nome: 'Tu', carte: ['Kh', 'Kd'] }, { nome: 'Luca', carte: ['Ah', '2h'] }], board: ['Ks', '7h', '7c', '9h', '3h'] });
  controlla(v.risposta === 'Tu' && v.opzioni.includes('Pareggio'), 'vincitore: il full batte il colore');
  controlla(M.correggi(v, 'Tu').giusta && !M.correggi(v, 'Luca').giusta && M.correggi(v, 0).giusta, 'vincitore corretto per nome e indice');
  controlla(/Full/.test(v.spiegazione) && /Colore/.test(v.spiegazione), 'spiegazione con le due mani: ' + v.spiegazione);
  // si gioca il board
  const pb = G.prepara({ tipo: 'vincitore', mani: [{ nome: 'Tu', carte: ['2c', '3d'] }, { nome: 'Sara', carte: ['4c', '5d'] }], board: ['As', 'Ks', 'Qd', 'Jc', 'Th'] });
  controlla(pb.risposta === 'Pareggio' && /board/.test(pb.spiegazione), 'scala sul board: pareggio');
  // kicker
  const k = G.prepara({ tipo: 'vincitore', mani: [{ nome: 'Tu', carte: ['Ah', 'Kd'] }, { nome: 'Sara', carte: ['As', 'Qd'] }], board: ['Ac', '8s', '6d', '4h', '2c'] });
  controlla(k.risposta === 'Tu' && /kicker/.test(k.spiegazione), 'vince il kicker: ' + k.spiegazione);
  // combinazione
  const cb = G.prepara({ tipo: 'combinazione', carte: ['9h', '9d', '9s', '4c', '4d', 'Kh', '2s'] }, M.rngDaSeme(1));
  controlla(cb.risposta === 'Full' && cb.opzioni.includes('Full') && cb.opzioni.length === 4, 'combinazione: full');
  controlla(M.correggi(cb, 'Full').giusta && !M.correggi(cb, cb.opzioni.find((o) => o !== 'Full')).giusta, 'combinazione corretta');
  controlla(G.descriviMano(['As', 'Ks', 'Qs', 'Js', 'Ts']) === 'Scala reale' && G.descriviMano(['5h', '4d', '3c', '2s', 'Ah']) === 'Scala al Cinque', 'nomi delle scale');
  // decisione preflop con la mano data
  const dp = G.prepara({ tipo: 'decisione', concetto: 'apertura', spot: { modo: 'preflop', tipo: 'rfi', hero: 'BTN', mano: 'AA' } }, M.rngDaSeme(2));
  controlla(dp.freq && dp.azioni.length >= 2 && dp.mano === 'AA' && dp.visuale.carte.length === 2 && dp.visuale.tavolo.heroPos === 'BTN', 'decisione preflop costruita');
  const cdp = M.correggi(dp, 'raise');
  controlla(cdp.giusta && cdp.dettagli.esito === 'perfetto' && cdp.dettagli.freq.raise > 0.9, 'AA dal BTN: raise perfetto');
  controlla(!M.correggi(dp, 'fold').giusta, 'AA dal BTN: fold sbagliato');
  const d72 = G.prepara({ tipo: 'decisione', spot: { modo: 'preflop', tipo: 'rfi', hero: 'UTG', mano: '72o' } }, M.rngDaSeme(2));
  controlla(M.correggi(d72, 'fold').giusta && !M.correggi(d72, 'raise').giusta, '72o da UTG: fold');
  // decisione postflop
  const dpo = G.prepara({ tipo: 'decisione', spot: { modo: 'postflop', filtro: { strada: 'flop', ruolo: 'aggressore' } } }, M.rngDaSeme(3));
  controlla(dpo.modo === 'postflop' && dpo.visuale.board.length === 3 && Object.keys(dpo.freq).length >= 2, 'decisione postflop costruita');
  controlla(M.correggi(dpo, giusta(dpo)).giusta, 'decisione postflop: l\u2019azione più frequente è giusta');
  const dpb = G.prepara({ tipo: 'decisione', spot: { modo: 'postflop', filtro: { strada: 'flop' }, carte: ['As', 'Ad'], board: ['Ah', '7c', '2d'] } }, M.rngDaSeme(4));
  controlla(dpb.visuale.carte.join() === 'As,Ad' && dpb.visuale.board.join() === 'Ah,7c,2d', 'decisione postflop con carte e board dati');
  const dmw = G.prepara({ tipo: 'decisione', domanda: 'In tre: cosa fai?', spot: { modo: 'multiway', filtro: { strada: 'flop' } } }, M.rngDaSeme(5));
  controlla(dmw.modo === 'multiway' && dmw.numeroGiocatori >= 3 && dmw.visuale.tavolo.posti.filter((x) => x.stato !== 'fold').length >= 3, 'decisione multiway a tre');
  controlla(dmw.domanda === 'In tre: cosa fai?' && dmw.situazione && dmw.situazione !== dmw.domanda, 'la domanda dei contenuti resta, la situazione a parte');
  controlla(M.correggi(dmw, giusta(dmw)).giusta, 'decisione multiway corretta');
  const dsq = G.prepara({ tipo: 'decisione', spot: { modo: 'preflop', tipo: 'squeeze', hero: 'BB', villain: 'CO', caller: 'BTN' } }, M.rngDaSeme(6));
  controlla(dsq.spotMotore.tipo === 'squeeze' && dsq.spotMotore.caller === 'BTN' && dsq.spotMotore.villain === 'CO', 'squeeze col caller');
  const dkj = G.prepara({ tipo: 'decisione', spot: { modo: 'preflop', tipo: 'rfi', hero: 'CO', mano: 'KJs', carte: ['Ks', 'Js'] } }, M.rngDaSeme(6));
  controlla(dkj.visuale.carte.join() === 'Ks,Js', 'carte fisse rispettate');
  // generato con generatore mancante
  const mm = G.prepara({ tipo: 'generato', generatore: 'non-esiste', ripiego: { tipo: 'vero-falso', affermazione: 'x', giusta: true } });
  controlla(mm.tipo === 'vero-falso' && /non-esiste/.test(mm.avviso), 'generatore mancante: ripiego e avviso');
}

sezione('Outs ed equity calcolati');
{
  controlla(G.contaOuts(['Ah', '5h'], ['Kh', '9h', '2c']).tutte.length === 9, 'progetto di colore: 9 outs');
  controlla(G.contaOuts(['9c', '8d'], ['7s', '6h', '2c']).tutte.length === 8, 'scala bilaterale: 8 outs');
  controlla(G.contaOuts(['9c', '8d'], ['Js', '7h', '2c']).tutte.length === 4, 'scala interna: 4 outs');
  controlla(G.contaOuts(['9h', '8h'], ['7h', '6h', 'Kc']).tutte.length === 15, 'colore + bilaterale: 15 outs');
  const eq = G.equityManoVsMano(['As', 'Ad'], ['Kc', 'Kd'], [], 20000, M.rngDaSeme(9));
  controlla(Math.abs(eq - 0.82) < 0.02, 'AA contro KK ≈ 82%: ' + eq.toFixed(3));
  controlla(Math.abs(G.probOuts(9, 47, 2) - 0.35) < 0.005, '9 outs dal flop al river ≈ 35%');
}

sezione('Generatori: 200 esercizi corretti e vari');
{
  for (const [nome, gen] of Object.entries(G.GENERATORI)) {
    const rng = M.rngDaSeme('gen-' + nome);
    const quanti = ['cbet', 'difesa-cbet', 'postflop', 'multiway'].includes(nome) ? 60 : 200;
    const firme = new Set();
    let errori = 0, senzaTesto = 0, primo = null;
    const t0 = Date.now();
    for (let i = 0; i < quanti; i++) {
      let es;
      try { es = gen(rng, {}); } catch (e) { errori++; primo ||= e.message; continue; }
      try {
        const c = M.correggi(es, giusta(es));
        if (!c.giusta) { errori++; primo ||= 'risposta giusta rifiutata: ' + JSON.stringify(es).slice(0, 200); }
        const w = sbagliata(es);
        if (w !== null && M.correggi(es, w).giusta && es.tipo !== 'decisione') { errori++; primo ||= 'risposta sbagliata accettata: ' + JSON.stringify(es).slice(0, 200); }
        if (!es.concetto || !(es.spiegazione || '').length || !(es.domanda || es.affermazione)) senzaTesto++;
        firme.add(JSON.stringify([es.domanda, es.visuale, es.mani, es.board, es.carte, es.risposta, es.elementi, es.opzioni?.map((o) => o.testo ?? o)]));
      } catch (e) { errori++; primo ||= e.message; }
    }
    const varieta = firme.size / quanti;
    controlla(errori === 0, `${nome}: ${errori} errori (${primo})`);
    controlla(senzaTesto === 0, `${nome}: ${senzaTesto} senza domanda, concetto o spiegazione`);
    // chi è in posizione: i casi possibili sono poche decine
    controlla(varieta >= (nome === 'in-posizione' ? 0.1 : 0.3), `${nome}: varietà ${varieta.toFixed(2)}`);
    console.log(`  ${nome.padEnd(22)} ${quanti} esercizi, ${firme.size} diversi, ${Date.now() - t0} ms`);
  }
  // accenti veri nei testi (niente apostrofi al posto degli accenti)
  const testi = Object.values(G.GENERATORI).map((g) => g(M.rngDaSeme(11), {})).map((e) => (e.domanda || '') + ' ' + (e.spiegazione || '')).join(' ');
  controlla(!/\b(perche|piu|puo|e')\b/i.test(testi.replace(/perch[ée]/g, '')), 'accenti veri nei testi');
  // parametri
  const ap = G.GENERATORI['preflop-apertura'](M.rngDaSeme(1), { hero: 'CO' });
  controlla(ap.spotMotore.hero === 'CO' && ap.spotMotore.tipo === 'rfi', 'preflop-apertura con hero');
  const bb = G.GENERATORI['preflop-difesa-bb'](M.rngDaSeme(1), {});
  controlla(bb.spotMotore.hero === 'BB' && bb.spotMotore.tipo === 'vsOpen', 'preflop-difesa-bb');
  const cb = G.GENERATORI.cbet(M.rngDaSeme(1), {});
  controlla(cb.freq.check !== undefined && !('fold' in cb.freq), 'cbet: nessuna puntata da pagare');
  const fe = G.GENERATORI['fold-equity'](M.rngDaSeme(1), { variante: 'numero', piatto: 10, puntata: 10 });
  controlla(fe.risposta === 50, 'fold equity: puntata pari al piatto = 50%');
  const md = G.GENERATORI.mdf(M.rngDaSeme(1), { piatto: 10, puntata: 5 });
  controlla(Math.abs(md.risposta - 66.7) < 0.05, 'MDF mezzo piatto = 66,7%');
  const po = G.GENERATORI['pot-odds'](M.rngDaSeme(1), { variante: 'percentuale', piatto: 10, puntata: 5 });
  controlla(po.risposta === 25, 'pot odds: mezzo piatto = 25%');
  const sp = G.GENERATORI.spr(M.rngDaSeme(1), { piatto: 10, stack: 95 });
  controlla(sp.risposta === 9.5, 'SPR 95/10');
}

// --- Energia -----------------------------------------------------------------------------------
sezione('Energia');
{
  const d = { percorso: P.percorsoVuoto() };
  let e = E.energia(d, ORA);
  controlla(e.infinita && e.valore === E.ENERGIA.max, 'monetizzazione spenta: energia infinita');
  for (let i = 0; i < 20; i++) controlla(E.consuma(d, ORA) === true, 'spenta: si gioca sempre') ;
  controlla(E.puoGiocare(d, ORA) && !E.contaAllenamento(d), 'spenta: niente pubblicità');
  E.impostaMonetizzazione(d, true);
  e = E.energia(d, ORA);
  controlla(!e.infinita && e.valore === 25, 'accesa: piena a 25');
  for (let i = 0; i < 5; i++) E.consuma(d, ORA);
  e = E.energia(d, ORA);
  controlla(e.valore === 0 && !E.puoGiocare(d, ORA) && E.consuma(d, ORA) === false, 'cinque lezioni e poi stop');
  controlla(e.prossimaTra === 30 * 60000, 'prossimo punto fra 30 minuti');
  e = E.energia(d, ORA + 61 * 60000);
  controlla(e.valore === 2 && e.prossimaTra === 29 * 60000, 'ricarica: +1 ogni 30 minuti: ' + e.valore);
  e = E.ricaricaConPubblicita(d, ORA + 61 * 60000);
  controlla(e.valore === 7 && d.percorso.pubblicitaViste === 1, 'pubblicità di prova: +5');
  controlla(E.energia(d, ORA + 91 * 60000).valore === 8, 'la ricarica continua dopo la pubblicità');
  controlla(E.consuma(d, ORA + 91 * 60000) && E.energia(d, ORA + 91 * 60000).valore === 3, 'consumo dopo la ricarica');
  controlla(E.energia(d, ORA + 100 * 3600000).valore === 25, 'dopo tanto tempo torna piena (non oltre il massimo)');
  let pubbl = 0;
  for (let i = 0; i < 30; i++) if (E.contaAllenamento(d)) pubbl++;
  controlla(pubbl === 3, 'allenamento: una pubblicità ogni 10');
  E.impostaPremium(d, true);
  controlla(E.energia(d, ORA).infinita && E.puoGiocare(d, ORA) && !E.contaAllenamento(d), 'premium: infinita e senza pubblicità');
  controlla(E.testoAttesa(90500) === '1:31', 'testo attesa');
}

// --- Migrazione e XP nel profilo ---------------------------------------------------------------
sezione('Profilo: migrazione e XP');
{
  const d = P.stato();
  controlla(d.xp === 1234 && d.elo.preflop === 1100, 'il profilo di prima resta com\u2019era');
  controlla(d.percorso && d.percorso.unitaPartenza === 1 && !d.percorso.testFatto && d.percorso.monetizzazione === false, 'percorso aggiunto coi valori di partenza');
  const n = P.normalizza({ percorso: { lezioni: { a: { stelle: 9, volte: '2' }, b: null }, adesivi: ['x', 'x', 3], esperienza: 'boh', energia: { valore: 'a' } } }).percorso;
  controlla(n.lezioni.a.stelle === 3 && n.lezioni.a.volte === 2 && !n.lezioni.b && n.adesivi.length === 1 && n.esperienza === null && n.energia.valore === null, 'percorso rovinato riparato');
  const prima = d.xp;
  M.impostaUnita(FINTE);
  const esito = M.chiudiLezione(d, 'f1-l1', Array(8).fill(true));
  const r = P.registraLezione(esito);
  controlla(d.xp >= prima + esito.xp && r.xp === esito.xp, 'gli XP della lezione vanno nel profilo');
  const salvato = JSON.parse(localStorage.getItem('gto-trainer-v1:' + ID));
  controlla(salvato.percorso.lezioni['f1-l1'].stelle === 3, 'percorso salvato');
}

// --- Contenuti veri -----------------------------------------------------------------------------
M.impostaUnita(reale);
sezione(`Contenuti presenti: ${UNITA.length} unità`);
{
  const usati = new Set();
  const mancanti = new Set();
  const visiti = (es) => { if (es?.tipo === 'generato') { usati.add(es.generatore); if (!G.GENERATORI[es.generatore]) mancanti.add(es.generatore); } };
  for (const u of UNITA) for (const l of u.lezioni) for (const es of l.esercizi || []) visiti(es);
  for (const u of UNITA) for (const es of u.test || []) visiti(es);
  controlla(mancanti.size === 0, 'generatori mancanti: ' + [...mancanti].join(', '));
  console.log('  generatori usati: ' + [...usati].sort().join(', '));

  const ids = new Set();
  let lezioni = 0, esercizi = 0;
  const problemi = [];
  const rng = M.rngDaSeme('contenuti');
  for (const u of UNITA) {
    for (const l of u.lezioni) {
      if (ids.has(l.id)) problemi.push('id ripetuto ' + l.id);
      ids.add(l.id);
      let lez;
      try { lez = M.iniziaLezione({}, l.id, rng, { forza: true }); } catch (e) { problemi.push(`${l.id}: non parte (${e.message})`); continue; }
      lezioni++;
      if (lez.avvisi.length) problemi.push(`${l.id}: ${lez.avvisi.join('; ')}`);
      lez.esercizi.forEach((es, i) => {
        esercizi++;
        try {
          const c = M.correggi(es, giusta(es));
          if (!c.giusta) problemi.push(`${l.id} es.${i + 1} (${es.tipo}): la risposta giusta non passa`);
          const w = sbagliata(es);
          if (w !== null && es.tipo !== 'decisione' && M.correggi(es, w).giusta) problemi.push(`${l.id} es.${i + 1} (${es.tipo}): passa anche una risposta sbagliata`);
          if (typeof c.spiegazione !== 'string') problemi.push(`${l.id} es.${i + 1}: spiegazione mancante`);
        } catch (e) { problemi.push(`${l.id} es.${i + 1} (${es.tipo}): ${e.message}`); }
      });
    }
    for (const [i, t] of (u.test || []).entries()) {
      try {
        const es = G.prepara(t, rng);
        if (!M.correggi(es, giusta(es)).giusta) problemi.push(`${u.id} test ${i + 1}: la risposta giusta non passa`);
      } catch (e) { problemi.push(`${u.id} test ${i + 1}: ${e.message}`); }
    }
  }
  for (const x of problemi.slice(0, 30)) console.log('  ' + x);
  controlla(problemi.length === 0, `${problemi.length} problemi nei contenuti`);
  console.log(`  ${lezioni} lezioni avviate, ${esercizi} esercizi corretti`);

  // un nuovo profilo percorre davvero le lezioni in ordine
  if (UNITA.length) {
    const d = {};
    let passi = 0;
    for (;;) {
      const st = M.statoPercorso(d);
      if (!st.lezioneCorrente || passi > 500) break;
      const lez = M.iniziaLezione(d, st.lezioneCorrente, rng);
      const s = M.sessioneLezione(lez);
      while (!s.finita) { const es = M.esercizioCorrente(s); M.rispondi(s, giusta(es)); }
      M.chiudiLezione(d, lez.id, s);
      passi++;
    }
    const st = M.statoPercorso(d);
    controlla(st.completato && st.stelle === st.stelleMax, `percorso completo giocando in ordine (${passi} lezioni, ${st.stelle}/${st.stelleMax} stelle)`);
    controlla(d.percorso.unitaFinite.length === UNITA.length, 'tutte le unità finite');
  }

  // test iniziale sui contenuti veri
  if (UNITA.length >= 5) {
    for (const esp of ['regole', 'amici', 'online', 'teoria']) {
      const tg = M.testIniziale(esp, M.rngDaSeme('t' + esp));
      while (!tg.finito) M.rispondiTest(tg, giusta(tg.corrente));
      const eg = M.esitoTest(tg);
      const ultimo = UNITA[UNITA.length - 1].numero;
      controlla(tg.esiti.length === 10, `${esp}: 10 domande (${tg.esiti.length})`);
      controlla(eg.unitaPartenza >= ultimo - 1 && ['avanzato', 'esperto'].includes(eg.livello), `${esp}, sempre giusto: parte dall'unità ${eg.unitaPartenza} (${eg.livello})`);
      const ts = M.testIniziale(esp, M.rngDaSeme('s' + esp));
      while (!ts.finito) M.rispondiTest(ts, null);
      const es2 = M.esitoTest(ts);
      controlla(es2.unitaPartenza === UNITA[0].numero && es2.livello === 'principiante', `${esp}, sempre sbagliato: unità ${es2.unitaPartenza}`);
      // dal facile al difficile per chi risponde bene
      const u = tg.esiti.map((x) => x.unita);
      controlla(u.every((x, i) => i === 0 || x >= u[i - 1]), `${esp}: le domande salgono (${u.join(' ')})`);
    }
    // a metà: giusto fino all'unità 6, sbagliato dopo
    const tm = M.testIniziale('online', M.rngDaSeme('meta'));
    while (!tm.finito) M.rispondiTest(tm, tm.corrente.unitaTest <= 6 ? giusta(tm.corrente) : null);
    const em = M.esitoTest(tm);
    controlla(em.unitaPartenza >= 5 && em.unitaPartenza <= 8, `bravo fino alla 6: parte dalla ${em.unitaPartenza} (${em.livello}): ${em.spiegazione}`);
  }
}

console.log(`\n${ok} ok, ${ko} falliti`);
if (ko) process.exit(1);
