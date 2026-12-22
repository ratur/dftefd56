// Test delle schermate del Percorso: node test/percorso-ui.test.mjs
import * as P from '../src/ui/percorso.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

// HTML pulito: niente undefined/NaN/null scritti, tag bilanciati a grandi linee
function pulito(html, descr) {
  verifica(typeof html === 'string', `${descr}: restituisce una stringa`);
  if (typeof html !== 'string') return;
  for (const brutto of ['undefined', 'NaN', '[object Object]', 'Infinity', '>null<', '"null"', '>false<', '>true<']) {
    verifica(!html.includes(brutto), `${descr}: contiene "${brutto}"`);
  }
  const aperti = (html.match(/<(div|button|ul|ol|li|section|header|span|svg|p)[\s>]/g) || []).length;
  const chiusi = (html.match(/<\/(div|button|ul|ol|li|section|header|span|svg|p)>/g) || []).length;
  verifica(aperti === chiusi, `${descr}: tag aperti ${aperti} e chiusi ${chiusi}`);
}
function prova(descr, f) {
  try { const h = f(); pulito(h, descr); return h || ''; } catch (e) { verifica(false, `${descr}: lancia ${e.stack}`); return ''; }
}
const conta = (html, s) => html.split(s).length - 1;
const ha = (html, a, v) => (v == null ? html.includes(`data-a="${a}"`) : html.includes(`data-a="${a}" data-v="${v}"`));

// --- dati finti ---------------------------------------------------------------
const lez = (u, k, tipo = 'teoria') => ({ id: `${u}-l${k}`, titolo: `Lezione ${k} di ${u}`, tipo, schede: [], esercizi: [] });
const UNITA = [
  { id: 'u1', numero: 1, titolo: 'Le carte', descrizione: 'Semi, valori, com\'è fatta una mano', colore: '#3fa36b', icona: '🂡', personaggio: 'regina', lezioni: [lez('u1', 1), lez('u1', 2), lez('u1', 3, 'pratica'), lez('u1', 4, 'ripasso'), lez('u1', 5, 'sfida')], adesivo: 'adesivo-carte' },
  { id: 'u2', numero: 2, titolo: 'Le combinazioni', descrizione: 'Cosa batte cosa', colore: '#e5534b', icona: '🃏', personaggio: 'asso', lezioni: [lez('u2', 1), lez('u2', 2, 'pratica'), lez('u2', 3), lez('u2', 4, 'sfida')], adesivo: 'adesivo-scala-reale' },
  { id: 'u3', numero: 3, titolo: 'Pot odds', descrizione: 'Quando conviene chiamare', colore: '#4a8ff0', icona: '🧮', personaggio: 're', lezioni: [lez('u3', 1), lez('u3', 2), lez('u3', 3)], adesivo: 'adesivo-fiches' },
];
const nodi = [
  ...UNITA[0].lezioni.map((l, k) => ({ id: l.id, unita: 'u1', lezione: l.id, stato: k === 1 ? 'fatta' : 'perfetta', stelle: k === 1 ? 2 : 3, posizione: k })),
  { id: 'u2-l1', unita: 'u2', stato: 'fatta', stelle: 1 },
  { id: 'u2-l2', unita: 'u2', stato: 'aperta', stelle: 0 },
  { id: 'u2-l3', unita: 'u2', stato: 'bloccata', stelle: 0 },
  { id: 'u2-l4', unita: 'u2', stato: 'bloccata', stelle: 0 },
  ...UNITA[2].lezioni.map((l) => ({ id: l.id, unita: 'u3', stato: 'bloccata', stelle: 0 })),
];

sezione('mappaPercorso');
{
  const h = prova('mappa completa', () => P.mappaPercorso(nodi, UNITA, { energia: { valore: 15, max: 25, prossimaTra: 14 * 60000, infinita: false }, serie: 4, adesivi: 3 }));
  verifica(ha(h, 'apri-lezione', 'u2-l2'), 'nodo corrente apribile');
  verifica(ha(h, 'apri-lezione', 'u1-l1'), 'nodo fatto riapribile');
  verifica(!ha(h, 'apri-lezione', 'u2-l3'), 'nodo bloccato non apribile');
  verifica(conta(h, 'INIZIA') === 1, 'un solo INIZIA');
  verifica(conta(h, 'pc-nodo st-') === 12, 'dodici nodi');
  verifica(conta(h, 'class="pc-nodo-box corrente"') === 1, 'un solo nodo corrente');
  verifica(h.includes('UNITÀ 1') && h.includes('Le combinazioni'), 'intestazioni delle unità');
  verifica(h.includes('pc-unita st-fatta') && h.includes('pc-unita st-aperta') && h.includes('pc-unita st-bloccata'), 'unità fatta, aperta e bloccata');
  verifica(ha(h, 'album'), 'bottone album');
  verifica(ha(h, 'energia'), 'barra energia');
  verifica(h.includes('🔥 4'), 'serie di giorni');
  verifica(conta(h, '<path d="M') >= 12, 'linee tratteggiate fra i nodi');
  verifica(h.includes('pc-scrigno aperto'), 'adesivo di fine unità fatta');
  verifica(h.includes('👑'), 'corona sui nodi perfetti');
  const s = prova('mappa senza energia', () => P.mappaPercorso(nodi, UNITA));
  verifica(!ha(s, 'energia'), 'niente energia se non passata');
  prova('mappa vuota', () => P.mappaPercorso([], []));
  prova('mappa null', () => P.mappaPercorso(null, null, null));
  prova('mappa solo nodi', () => P.mappaPercorso(nodi, undefined));
  prova('mappa solo unità', () => P.mappaPercorso(undefined, UNITA));
  prova('mappa nodi strani', () => P.mappaPercorso([{ id: 'x' }, null, { id: 'y', unita: { id: 'z', titolo: 'Z' }, stato: 'boh', stelle: 'tre' }], [{ id: 'u9' }]));
  const tutte = prova('mappa tutta fatta', () => P.mappaPercorso(nodi.map((n) => ({ ...n, stato: 'perfetta', stelle: 3 })), UNITA, { energia: { infinita: true } }));
  verifica(tutte.includes('Hai finito il percorso'), 'traguardo finale');
  verifica(tutte.includes('∞'), 'energia infinita');
  const x = prova('mappa con html nel titolo', () => P.mappaPercorso(nodi, [{ ...UNITA[0], titolo: '<img src=x onerror=alert(1)>', colore: 'red;background:url(x)' }]));
  verifica(!x.includes('<img'), 'titolo escapato');
  verifica(!x.includes('url(x)'), 'colore sicuro');
}

sezione('barraEnergia');
{
  const h = prova('energia piena', () => P.barraEnergia({ valore: 25, max: 25, prossimaTra: 0 }));
  verifica(h.includes('>25<') && !h.includes('+1 tra'), 'piena, senza attesa');
  const m = prova('energia a metà', () => P.barraEnergia({ valore: 12, max: 25, prossimaTra: 90 * 60000 }));
  verifica(m.includes('+1 tra 1 h 30 min'), 'tempo alla prossima fiche');
  const z = prova('energia zero', () => P.barraEnergia({ valore: 0, max: 25, prossimaTra: 30000 }));
  verifica(z.includes('vuota') && z.includes('30 s'), 'vuota');
  verifica(P.barraEnergia(null) === '', 'null → niente');
  prova('energia strana', () => P.barraEnergia({ valore: 'x', max: 0, prossimaTra: NaN }));
}

sezione('schedaTeoria');
{
  const sc = { personaggio: 'jack', espressione: 'felice', testo: 'La **fold equity** è il valore dei fold.\nSeconda riga.', visuale: { carte: ['As', 'Kd'], board: ['Qh', 'Jh', '2c'], numeri: [{ etichetta: 'Piatto', valore: '10bb' }] } };
  const h = prova('scheda', () => P.schedaTeoria(sc, 0, 3));
  verifica(ha(h, 'avanti-scheda') && ha(h, 'esci-lezione'), 'avanti ed esci');
  verifica(h.includes('<b>fold equity</b>') && h.includes('<br>'), 'grassetto e a capo');
  verifica(h.includes('Jack di Fiori'), 'nome del personaggio');
  verifica(h.includes('Avanti'), 'bottone Avanti');
  const u = prova('ultima scheda', () => P.schedaTeoria(sc, 2, 3));
  verifica(u.includes('Proviamo'), 'ultima scheda porta agli esercizi');
  prova('scheda vuota', () => P.schedaTeoria(null));
  prova('scheda con tavolo', () => P.schedaTeoria({ testo: 'x', visuale: { carte: ['Ah', 'Ad'], tavolo: { heroPos: 'BTN', pot: 6.5, posti: [{ pos: 'BTN', stato: 'hero' }, { pos: 'BB', stato: 'attivo', puntata: 1 }, { pos: 'SB', stato: 'fold' }] } } }, 1, 2));
  prova('scheda con tavolo rotto', () => P.schedaTeoria({ testo: 'x', visuale: { tavolo: { heroPos: 'XX', posti: [{ pos: 'ZZ' }] } } }, 5, 2));
  const g = prova('scheda con griglia', () => P.schedaTeoria({ testo: 'x', visuale: { griglia: { evidenzia: ['AKs', 'QQ'] } } }, 0, 1));
  verifica(conta(g, 'pc-on') === 2, 'griglia: due mani evidenziate');
  verifica(conta(g, 'class="cella') === 169, 'griglia 13x13');
  prova('scheda con carte rotte', () => P.schedaTeoria({ testo: 'x', visuale: { carte: ['Zz', null, 5], mani: [{ nome: 'Tu' }] } }, 0, 1));
}

sezione('esercizioHtml');
const scelta = { tipo: 'scelta', concetto: 'mani', domanda: 'Quale mano è più forte?', opzioni: [{ testo: 'Coppia d\'assi', giusta: false, perche: 'Il tris batte la coppia.' }, { testo: 'Tris di 2', giusta: true }, { testo: 'Doppia coppia', giusta: false }], spiegazione: 'Il tris batte doppia coppia e coppia.' };
{
  const h = prova('scelta prima', () => P.esercizioHtml(scelta, { i: 0, n: 8 }));
  verifica(ha(h, 'rispondi', '0') && ha(h, 'rispondi', '2'), 'opzioni con rispondi');
  verifica(ha(h, 'esci-lezione'), 'esci');
  verifica(!ha(h, 'continua'), 'niente continua prima');
  const d = prova('scelta sbagliata', () => P.esercizioHtml(scelta, { i: 2, n: 8, risposta: 0, esito: { giusta: false, giustaRisposta: 1, spiegazione: 'Il tris batte tutto.' } }));
  verifica(ha(d, 'continua'), 'continua dopo');
  verifica(d.includes('pc-esito ko') && d.includes('data-esito="sbagliata"'), 'pannello rosso');
  verifica(d.includes('Tris di 2') && d.includes('Il tris batte la coppia.'), 'risposta giusta e perché');
  verifica(!ha(d, 'rispondi'), 'niente rispondi dopo');
  const g = prova('scelta giusta', () => P.esercizioHtml(scelta, { i: 2, n: 8, risposta: 1, esito: { giusta: true }, serie: 3, xp: 2 }));
  verifica(g.includes('pc-esito ok') && g.includes('🔥3') && g.includes('+2 XP'), 'pannello verde, serie e XP');
  verifica(g.includes('width:37.5%'), 'avanzamento dopo la risposta');
  prova('scelta senza opzioni', () => P.esercizioHtml({ tipo: 'scelta' }, {}));
  prova('esercizio null', () => P.esercizioHtml(null, null));
  prova('tipo sconosciuto', () => P.esercizioHtml({ tipo: 'boh', domanda: 'x' }, { i: 99, n: 0 }));
  const t = prova('scelta nel test', () => P.esercizioHtml(scelta, { i: 2, n: 10, test: true }));
  verifica(t.includes('Test iniziale') && t.includes('Domanda 3 di 10'), 'etichetta del test');
}
{
  const vf = { tipo: 'vero-falso', affermazione: 'Il colore batte la scala.', giusta: true, spiegazione: 'Sì.' };
  const h = prova('vero-falso prima', () => P.esercizioHtml(vf, { i: 0, n: 5 }));
  verifica(ha(h, 'rispondi', 'vero') && ha(h, 'rispondi', 'falso'), 'vero e falso');
  const d = prova('vero-falso dopo', () => P.esercizioHtml(vf, { i: 0, n: 5, risposta: 'falso', esito: { giusta: false } }));
  verifica(d.includes('Risposta giusta: <b>Vero</b>'), 'giusta: Vero');
  prova('vero-falso senza giusta', () => P.esercizioHtml({ tipo: 'vero-falso' }, { risposta: true, esito: { giusta: true } }));
}
{
  const vi = { tipo: 'vincitore', mani: [{ nome: 'Tu', carte: ['As', 'Kd'] }, { nome: 'Luca', carte: ['Qd', 'Qc'] }], board: ['Ah', '7c', '2d', '9s', 'Jh'] };
  const h = prova('vincitore prima', () => P.esercizioHtml(vi, { i: 1, n: 5 }));
  verifica(ha(h, 'rispondi', '0') && ha(h, 'rispondi', '1') && ha(h, 'rispondi', 'pareggio'), 'mani e pareggio');
  const d = prova('vincitore dopo', () => P.esercizioHtml(vi, { i: 1, n: 5, risposta: 1, esito: { giusta: false, giustaRisposta: 0, dettagli: { combinazioni: ['Coppia d\'assi', 'Coppia di donne'] } } }));
  verifica(d.includes('Risposta giusta: <b>Tu</b>') && d.includes('Coppia di donne'), 'vincitore e combinazioni');
  const p = prova('vincitore pareggio', () => P.esercizioHtml(vi, { risposta: 'pareggio', esito: { giusta: true, giustaRisposta: [0, 1] } }));
  verifica(p.includes('pc-pareggio giusta') || p.includes('pc-opz pc-pareggio giusta'), 'pareggio evidenziato');
  prova('vincitore per nome', () => P.esercizioHtml(vi, { risposta: 'Luca', esito: { giusta: false, giustaRisposta: 'Tu' } }));
  prova('vincitore vuoto', () => P.esercizioHtml({ tipo: 'vincitore' }, { esito: { giusta: false, giustaRisposta: 'pareggio' } }));
}
{
  const co = { tipo: 'combinazione', carte: ['As', 'Ad', 'Kc', 'Kh', '7s', '2d', '9c'], opzioni: ['Coppia', 'Doppia coppia', 'Tris', 'Full'] };
  const h = prova('combinazione prima', () => P.esercizioHtml(co, { i: 0, n: 5 }));
  verifica(ha(h, 'rispondi', '3') && h.includes('data-t="Full"'), 'opzioni con indice e testo');
  verifica(h.includes('Le tue carte') && h.includes('Board'), 'carte e board');
  const d = prova('combinazione dopo', () => P.esercizioHtml(co, { risposta: 0, esito: { giusta: false, giustaRisposta: 'Doppia coppia' } }));
  verifica(d.includes('Risposta giusta: <b>Doppia coppia</b>'), 'giusta per nome');
  const s = prova('combinazione senza opzioni', () => P.esercizioHtml({ tipo: 'combinazione', carte: ['As', 'Ad', 'Ac'] }, {}));
  verifica(conta(s, 'data-a="rispondi"') === 10, 'dieci combinazioni di ripiego');
}
{
  const or = { tipo: 'ordina', domanda: 'Dalla più debole alla più forte', elementi: ['Full', 'Coppia', 'Tris', 'Colore'], giusto: ['Coppia', 'Tris', 'Colore', 'Full'] };
  const h = prova('ordina vuoto', () => P.esercizioHtml(or, { i: 0, n: 5 }));
  verifica(ha(h, 'ordina-tocca', '0') && ha(h, 'ordina-tocca', '3'), 'pezzi toccabili');
  verifica(h.includes('data-a="ordina-annulla" disabled'), 'annulla spento all\'inizio');
  verifica(!ha(h, 'rispondi'), 'controlla spento');
  const m = prova('ordina a metà', () => P.esercizioHtml(or, { selezione: [1, 2] }));
  verifica(!ha(m, 'ordina-tocca', '1') && ha(m, 'ordina-tocca', '0'), 'pezzi usati non toccabili');
  verifica(ha(m, 'ordina-annulla') && !m.includes('data-a="ordina-annulla" disabled'), 'annulla acceso');
  const c = prova('ordina completo', () => P.esercizioHtml(or, { selezione: [1, 2, 3, 0] }));
  verifica(ha(c, 'rispondi', '1,2,3,0'), 'controlla con la sequenza');
  const d = prova('ordina dopo sbagliato', () => P.esercizioHtml(or, { selezione: [1, 3, 2, 0], esito: { giusta: false } }));
  verifica(conta(d, 'pc-ord-posto giusta') === 2 && conta(d, 'pc-ord-posto sbagliata') === 2, 'posti giusti e sbagliati');
  verifica(d.includes('Ordine giusto'), 'mostra l\'ordine giusto');
  prova('ordina con doppioni e roba strana', () => P.esercizioHtml(or, { selezione: [1, 1, 9, -1, 'Tris'] }));
  prova('ordina vuoto vuoto', () => P.esercizioHtml({ tipo: 'ordina' }, { esito: { giusta: true } }));
}
{
  const nu = { tipo: 'numero', domanda: 'Quante outs hai per il colore?', risposta: 9, tolleranza: 0, unita: 'outs', visuale: { carte: ['Ah', 'Kh'], board: ['7h', '2h', 'Qc'] } };
  const h = prova('numero vuoto', () => P.esercizioHtml(nu, { i: 0, n: 5 }));
  verifica(ha(h, 'numero-cifra', '7') && ha(h, 'numero-cifra', '0') && ha(h, 'numero-cifra', ',') && ha(h, 'numero-cancella'), 'tastierino');
  verifica(!ha(h, 'rispondi'), 'controlla spento senza cifre');
  const s = prova('numero scritto', () => P.esercizioHtml(nu, { selezione: '12,5' }));
  verifica(ha(s, 'rispondi', '12.5') && s.includes('12,5'), 'rispondi col valore');
  const d = prova('numero dopo', () => P.esercizioHtml({ ...nu, unita: '%', risposta: 25, tolleranza: 3 }, { selezione: '30', risposta: 30, esito: { giusta: false } }));
  verifica(d.includes('25%') && d.includes('±3%'), 'risposta e tolleranza');
  const cb = prova('numero combo', () => P.esercizioHtml({ tipo: 'numero', domanda: 'Quante combo di AA?', risposta: 6, tolleranza: 1, unita: 'combo' }, { selezione: '3', risposta: 3, esito: { giusta: false } }));
  verifica(cb.includes('6 combo') && cb.includes('±1 combo') && !cb.includes('  combo'), 'unità combo con uno spazio solo');
  const sp = prova('numero spr', () => P.esercizioHtml({ tipo: 'numero', domanda: 'Quanto è lo SPR?', risposta: 4, tolleranza: 0.5, unita: '' }, { selezione: '4', risposta: 4, esito: { giusta: true } }));
  verifica(!sp.includes('<span></span>') && !/4 </.test(sp), 'unità vuota: niente spazi o etichette vuote');
  prova('numero spr prima', () => P.esercizioHtml({ tipo: 'numero', domanda: 'SPR?', risposta: 4, unita: '' }, { selezione: '' }));
  prova('numero senza niente', () => P.esercizioHtml({ tipo: 'numero' }, { esito: { giusta: false } }));
}
{
  const de = { tipo: 'decisione', concetto: 'apertura', domanda: 'Sei al bottone con AJo. Cosa fai?', spot: { modo: 'preflop', tipo: 'rfi', hero: 'BTN', mano: 'AJo' }, carte: ['Ah', 'Jd'] };
  const h = prova('decisione prima', () => P.esercizioHtml(de, { i: 3, n: 8 }));
  verifica(h.includes('az-fold') && h.includes('az-raise') && ha(h, 'rispondi', 'raise'), 'bottoni azione');
  verifica(h.includes('class="tavolo"'), 'tavolo dallo spot');
  const d = prova('decisione dopo', () => P.esercizioHtml(de, { i: 3, n: 8, risposta: 'fold', esito: { giusta: false, giustaRisposta: 'raise', dettagli: { freq: { raise: 1, fold: 0 }, voto: 'errore' } } }));
  verifica(d.includes('class="barre"') && d.includes('100%'), 'barre GTO');
  verifica(d.includes('Errore') && d.includes('Risposta giusta: <b>Rilancia</b>'), 'voto e azione giusta');
  const v = prova('decisione vs open', () => P.esercizioHtml({ tipo: 'decisione', spot: { modo: 'preflop', tipo: 'vsOpen', hero: 'BB', villain: 'CO' } }, {}));
  verifica(v.includes('az-call') && v.includes('La tua mano') === false, 'tre azioni preflop');
  const po = prova('decisione postflop', () => P.esercizioHtml({ tipo: 'decisione', spot: { modo: 'postflop', filtro: {} }, carte: ['Kh', 'Kd'], board: ['Qh', '7c', '2s'], azioni: [{ id: 'check', etichetta: 'Check' }, { id: 'bet33', etichetta: 'Punta 33%' }] }, { risposta: 'bet33', esito: { giusta: true, dettagli: { freq: { check: 0.3, bet33: 0.7 } } } }));
  verifica(po.includes('Punta 33%') && po.includes('70%'), 'postflop con frequenze');
  const si = prova('decisione con situazione', () => P.esercizioHtml({ tipo: 'decisione', domanda: 'Bluffi qui?', situazione: 'River, piatto 20bb, l\'avversario checka.', spot: { modo: 'postflop', filtro: {} }, calcolo: { x: 1 } }, {}));
  verifica(si.includes('Bluffi qui?') && si.includes('La situazione'), 'domanda propria e situazione');
  verifica(si.indexOf('La situazione') < si.indexOf('Bluffi qui?'), 'situazione sopra la domanda');
  prova('decisione senza spot', () => P.esercizioHtml({ tipo: 'decisione' }, { esito: { giusta: true } }));
  prova('decisione spot rotto', () => P.esercizioHtml({ tipo: 'decisione', spot: { modo: 'preflop', tipo: 'xyz', hero: 'QQQ' } }, {}));
}

sezione('fineLezione');
{
  const h = prova('fine 3 stelle', () => P.fineLezione({ stelle: 3, xp: 25, adesivi: ['adesivo-carte'], unitaFinita: true, sbloccate: ['u2-l1'], giuste: 8, totale: 8, id: 'u1-l5', titolo: 'Sfida finale' }));
  verifica(ha(h, 'torna-mappa'), 'continua');
  verifica(conta(h, 'pc-stella-grande on') === 3, 'tre stelle accese');
  verifica(h.includes('+25') && h.includes('100%') && h.includes('Unità completata') && h.includes('Le prime carte'), 'xp, precisione, unità, adesivo');
  verifica(!ha(h, 'apri-lezione'), 'niente rifalla con 3 stelle');
  const d = prova('fine 1 stella', () => P.fineLezione({ stelle: 1, xp: 5, adesivi: [], sbloccate: [], id: 'u2-l2' }));
  verifica(ha(d, 'apri-lezione', 'u2-l2'), 'rifalla');
  prova('fine 0 stelle', () => P.fineLezione({ stelle: 0 }));
  prova('fine null', () => P.fineLezione(null));
  prova('fine strana', () => P.fineLezione({ stelle: 9, xp: 'tanti', adesivi: [{ id: 'nuovo', nome: 'Nuovo', emoji: '⭐' }, 'sconosciuto'], unitaFinita: { titolo: 'Le carte' }, sbloccate: [1, 2], giuste: 12, totale: 10 }));
}

sezione('benvenuto e test');
{
  const h = prova('benvenuto', () => P.benvenutoPercorso());
  for (const e of ['mai', 'regole', 'amici', 'online', 'teoria']) verifica(ha(h, 'esperienza', e), `esperienza ${e}`);
  const m = prova('benvenuto mai', () => P.benvenutoPercorso('mai'));
  verifica(ha(m, 'salta-test') && !ha(m, 'inizia-test'), 'mai: niente test');
  const a = prova('benvenuto amici', () => P.benvenutoPercorso({ esperienza: 'amici' }));
  verifica(ha(a, 'inizia-test') && ha(a, 'salta-test') && ha(a, 'cambia-esperienza'), 'proposta del test');
  verifica(a.includes('10 domande'), '10 domande');
  prova('benvenuto strano', () => P.benvenutoPercorso({ esperienza: 'boh' }));
  const r = prova('risultato test', () => P.risultatoTest({ unitaPartenza: 'u3', livello: 'intermedio', spiegazione: 'Le basi le sai.', giuste: 7, totale: 10 }, UNITA));
  verifica(ha(r, 'inizia-percorso') && r.includes('Pot odds') && r.includes('Intermedio') && r.includes('7/10'), 'risultato');
  prova('risultato numero', () => P.risultatoTest({ unitaPartenza: 5, livello: 'esperto' }));
  prova('risultato vuoto', () => P.risultatoTest(null, null));
}

sezione('album');
{
  const ADESIVI = [
    { id: 'a1', nome: 'Le prime carte', emoji: '🂡', rarita: 'comune' },
    { id: 'a2', nome: 'Scala reale', emoji: '👑', rarita: 'raro' },
    { id: 'a3', nome: 'Il solver', emoji: '🧠', rarita: 'epico' },
    { id: 'a4', nome: 'Senza rarità' },
  ];
  const h = prova('album', () => P.albumAdesivi(ADESIVI, ['a1', 'a3']));
  verifica(h.includes('2 di 4') && conta(h, 'pc-album-voce preso') === 2 && h.includes('???'), 'presi e mancanti');
  verifica(ha(h, 'mappa'), 'indietro');
  prova('album vuoto', () => P.albumAdesivi([], []));
  prova('album null', () => P.albumAdesivi(null, null));
}

sezione('energia, pubblicità, premium');
{
  const h = prova('popup energia', () => P.popupEnergiaFinita({ valore: 2, max: 25, prossimaTra: 23 * 60000 }));
  verifica(ha(h, 'guarda-pubblicita') && ha(h, 'vai-premium') && ha(h, 'chiudi-popup'), 'tre azioni');
  verifica(h.includes('23 min') && h.includes('Anteprima'), 'attesa e anteprima');
  prova('popup energia null', () => P.popupEnergiaFinita(null));
  const p = prova('pubblicità 7', () => P.pubblicitaProva(7));
  verifica(p.includes('ANTEPRIMA') && !ha(p, 'fine-pubblicita') && ha(p, 'chiudi-popup'), 'in corso');
  const f = prova('pubblicità finita', () => P.pubblicitaProva(0));
  verifica(ha(f, 'fine-pubblicita'), 'premio alla fine');
  prova('pubblicità strana', () => P.pubblicitaProva('x', null));
  const pr = prova('premium', () => P.paginaPremium());
  verifica(pr.includes('Presto disponibile') && ha(pr, 'mappa'), 'premium');
  verifica(!/data-a="(compra|paga|acquista)/.test(pr), 'nessun pagamento');
}

console.log(`\n${ok} ok, ${ko} falliti`);
process.exit(ko ? 1 : 0);
