// Test delle schermate di progressione: node test/progressione-ui.test.mjs
import * as G from '../src/ui/progressione.js';

let ok = 0, ko = 0;
function verifica(cond, descr) {
  if (cond) ok++;
  else { ko++; console.log('  FALLITO: ' + descr); }
}
function sezione(t) { console.log('\n== ' + t); }

// HTML pulito: niente undefined/NaN/null scritti, niente [object Object], tag bilanciati a grandi linee
function pulito(html, descr) {
  verifica(typeof html === 'string', `${descr}: restituisce una stringa`);
  if (typeof html !== 'string') return;
  for (const brutto of ['undefined', 'NaN', '[object Object]', 'Infinity', '>null<', '"null"']) {
    verifica(!html.includes(brutto), `${descr}: contiene "${brutto}"`);
  }
  const aperti = (html.match(/<(div|button|ul|li|section|svg|g|figure|span)[\s>]/g) || []).length;
  const chiusi = (html.match(/<\/(div|button|ul|li|section|svg|g|figure|span)>/g) || []).length;
  verifica(aperti === chiusi, `${descr}: tag aperti ${aperti} e chiusi ${chiusi}`);
}
function prova(descr, f) {
  try { const h = f(); pulito(h, descr); return h || ''; } catch (e) { verifica(false, `${descr}: lancia ${e.message}`); return ''; }
}
const conta = (html, s) => html.split(s).length - 1;

const F = (id, nome, gradino, min, max, progresso, prossima, colore = '#e8b931') => ({ id, nome, gradino, etichetta: `${nome} ${['', 'I', 'II', 'III'][gradino]}`, colore, min, max, progresso, prossima });
const oro2 = F('oro', 'Oro', 2, 1100, 1150, 0.4, 'Oro III');
const solver = { id: 'solver', nome: 'Solver', gradino: 1, etichetta: 'Solver', colore: '#ff6b81', min: 1650, max: null, progresso: 1, prossima: null };
const OGGI = '2026-12-21'; // lunedì

sezione('badgeFascia');
{
  const h = prova('badge oro', () => G.badgeFascia(oro2));
  verifica(h.includes('Oro II') && h.includes('>II<'), 'etichetta e gradino romano');
  verifica(h.includes('width:40.0%'), 'barra al 40%');
  verifica(h.includes('ancora 30 punti per') && h.includes('Oro III'), 'punti mancanti alla prossima');
  verifica(!h.includes('provvisorio'), 'non provvisorio se non chiesto');
  const p = prova('badge provvisorio', () => G.badgeFascia(oro2, { provvisorio: true }));
  verifica(p.includes('provvisorio'), 'scritta provvisorio');
  const s = prova('badge solver', () => G.badgeFascia(solver));
  verifica(s.includes('In cima') && s.includes('★'), 'solver in cima con stella');
  prova('badge piccolo', () => G.badgeFascia(oro2, { piccolo: true }));
  prova('badge piccolo provvisorio', () => G.badgeFascia(oro2, { piccolo: true, provvisorio: true }));
  prova('badge null', () => G.badgeFascia(null));
  prova('badge null piccolo', () => G.badgeFascia(undefined, { piccolo: true }));
  prova('badge senza campi', () => G.badgeFascia({ id: 'boh' }));
  const x = prova('badge con html nel nome', () => G.badgeFascia({ ...oro2, etichetta: '<script>x</script>' }));
  verifica(!x.includes('<script>'), 'il nome viene escapato');
  const c = prova('badge colore strano', () => G.badgeFascia({ ...oro2, colore: 'red;background:url(x)' }));
  verifica(!c.includes('url(x)'), 'colore non valido scartato');
}

sezione('graficoElo e selettore');
{
  const vuoto = prova('grafico vuoto', () => G.graficoElo([]));
  verifica(vuoto.includes('nessun dato'), 'messaggio senza dati');
  prova('grafico null', () => G.graficoElo(null));
  prova('grafico punti rotti', () => G.graficoElo([{ g: 'x', elo: NaN }, { elo: 1000 }, null]));
  const uno = prova('grafico un punto', () => G.graficoElo([{ g: OGGI, elo: 1034 }]));
  verifica(uno.includes('1034') && !uno.includes('<svg'), 'un punto: valore e niente curva');
  const punti = Array.from({ length: 12 }, (_, i) => ({ g: `2026-12-${String(i + 5).padStart(2, '0')}`, elo: 1000 + i * 12 - (i % 3) * 20 }));
  const h = prova('grafico 12 punti', () => G.graficoElo(punti, { altezza: 180 }));
  verifica(h.includes('<svg') && h.includes('pg-g-linea') && h.includes('pg-g-area'), 'linea e area');
  verifica(conta(h, 'class="pg-g-punto"') === 12, 'un punto toccabile per giorno');
  verifica(h.includes('aria-label="ELO dal'), 'descrizione accessibile');
  verifica(h.includes('viewBox="0 0 340 180"'), 'altezza passata');
  verifica(/fill="#e8b931" fill-opacity/.test(h), 'banda della fascia Oro (fasce di ripiego)');
  const disordinati = [...punti].reverse();
  verifica(G.graficoElo(disordinati) === G.graficoElo(punti), 'ordina i punti per data');
  const piatto = prova('grafico piatto', () => G.graficoElo([{ g: '2026-12-01', elo: 1000 }, { g: '2026-12-02', elo: 1000 }]));
  verifica(piatto.includes('= 0'), 'variazione zero');
  const stessoGiorno = prova('grafico stesso giorno', () => G.graficoElo([{ g: OGGI, elo: 1000 }, { g: OGGI, elo: 1010 }]));
  verifica(stessoGiorno.includes('<svg'), 'due punti nello stesso giorno');
  const top = prova('grafico solver', () => G.graficoElo(punti.map((p, i) => ({ g: p.g, elo: 1600 + i * 15 }))));
  verifica(top.includes('Solver'), 'banda Solver in cima');
  const fasce = [{ id: 'oro', nome: 'Oro', colore: '#ffcc00', min: 1050, max: 1100, gradino: 1 }, { id: 'oro', nome: 'Oro', colore: '#ffcc00', min: 1100, max: 1200, gradino: 2 }];
  const conF = prova('grafico con fasce passate', () => G.graficoElo(punti, { fasce }));
  verifica(conF.includes('#ffcc00') && conta(conF, 'fill="#ffcc00"') === 1, 'gradini uniti in una banda sola');

  const sel = prova('selettore', () => G.selettoreGrafico('postflop'));
  verifica(conta(sel, 'data-a="grafico-modo"') === 4, 'quattro chip');
  for (const m of ['preflop', 'postflop', 'mano', 'medio']) verifica(sel.includes(`data-v="${m}"`), `chip ${m}`);
  verifica(/class="chip on" data-a="grafico-modo" data-v="postflop"/.test(sel), 'chip attivo');
  prova('selettore senza modo', () => G.selettoreGrafico());
}

sezione('rigaPerdita');
{
  verifica(G.rigaPerdita(0).includes('nessuna perdita'), '0 → nessuna perdita');
  verifica(G.rigaPerdita(0.8).includes('−0,8bb'), 'virgola italiana e meno vero');
  verifica(G.rigaPerdita(0.8, true).includes('≈−0,8bb'), 'stimata con ≈');
  verifica(G.rigaPerdita(0.04).includes('−0,04bb'), 'due decimali sotto 0,1');
  verifica(G.rigaPerdita(0.1).includes('pg-p-lieve'), 'lieve');
  verifica(G.rigaPerdita(0.5).includes('pg-p-media'), 'media');
  verifica(G.rigaPerdita(2.5).includes('pg-p-grave'), 'grave');
  verifica(G.rigaPerdita(-0.8).includes('−0,8bb'), 'segno ignorato');
  verifica(G.rigaPerdita(undefined) === '' && G.rigaPerdita(NaN) === '' && G.rigaPerdita(null) === '', 'vuota se manca');
}

sezione('mappaSituazioni');
{
  const fa = (id) => F(id, id[0].toUpperCase() + id.slice(1), 1, 1000, 1050, 0.5, 'X');
  const lista = [
    { id: 'a', nome: 'Aperture', elo: 1180, n: 200, fascia: fa('oro'), perditaMedia: 0.1 },
    { id: 'b', nome: 'Difesa dal BB', elo: 940, n: 80, fascia: fa('argento'), perditaMedia: 0.9 },
    { id: 'c', nome: 'C-bet', elo: 1260, n: 120, fascia: fa('platino'), perditaMedia: 0.05 },
    { id: 'd', nome: 'Difesa contro c-bet', elo: 890, n: 64, fascia: fa('bronzo'), perditaMedia: 1.4 },
    { id: 'e', nome: 'River', elo: 1100, n: 22, fascia: fa('oro'), perditaMedia: 0.3 },
    { id: 'f', nome: 'Piatti a tre', elo: 1300, n: 4, fascia: fa('platino'), perditaMedia: 0.7 },
    { id: 'g', nome: '3bet', elo: 1050, n: 30, fascia: fa('oro'), perditaMedia: 0.4 },
    { id: 'h', nome: 'Contro 3bet', elo: 1010, n: 30, fascia: fa('argento'), perditaMedia: 0.6 },
    { id: 'i', nome: 'Nuovo', elo: null, n: 0, fascia: null, perditaMedia: null },
    { id: 'l', nome: 'Un nome lunghissimo per una situazione che non entra mai su una riga del telefono', elo: 1000, n: 12, fascia: fa('argento'), perditaMedia: 0 },
  ];
  const h = prova('mappa', () => G.mappaSituazioni(lista));
  verifica(conta(h, 'data-a="allena-gruppo"') === lista.length, 'un bottone allena per riga');
  for (const r of lista) verifica(h.includes(`data-v="${r.id}"`), `bottone per ${r.id}`);
  verifica(h.indexOf('data-v="f"') < h.indexOf('data-v="c"') && h.indexOf('data-v="c"') < h.indexOf('data-v="a"'), 'ordinata per ELO');
  verifica(conta(h, 'class="pg-forte"') === 3, 'tre punti forti');
  verifica(conta(h, 'class="pg-debole"') === 3, 'tre punti deboli');
  verifica(conta(h, 'class="pg-pochi"') === 2, 'due gruppi con pochi dati');
  verifica(conta(h, 'pochi dati') === 2, 'scritta pochi dati');
  verifica(h.includes('1 decisione') === false && h.includes('0 decisioni'), 'singolare/plurale');
  const forteF = h.slice(h.indexOf('data-v="f"') - 2000, h.indexOf('data-v="f"'));
  verifica(!forteF.slice(forteF.lastIndexOf('<li')).includes('pg-forte'), 'i pochi dati non sono punti forti');
  const v = prova('mappa vuota', () => G.mappaSituazioni([]));
  verifica(!v.includes('data-a'), 'mappa vuota senza bottoni');
  prova('mappa null', () => G.mappaSituazioni(null));
  const poche = prova('mappa con 2 righe', () => G.mappaSituazioni(lista.slice(0, 2)));
  verifica(conta(poche, 'class="pg-forte"') === 2 && conta(poche, 'class="pg-debole"') === 0, 'con 2 righe: niente doppioni forti/deboli');
}

sezione('schermataPromozione');
{
  const argento3 = F('argento', 'Argento', 3, 1000, 1050, 0.9, 'Oro I', '#b9c4cc');
  const oro1 = F('oro', 'Oro', 1, 1050, 1100, 0.05, 'Oro II');
  const su = prova('promozione su', () => G.schermataPromozione({ fasciaPrima: argento3, fasciaDopo: oro1, direzione: 'su' }));
  verifica(su.includes('data-a="chiudi-popup"') && su.includes('pg-promo') && su.includes('pg-coriandoli'), 'festosa con chiudi');
  verifica(su.includes('Argento III') && su.includes('Oro I'), 'prima e dopo');
  verifica(/<button class="grande" data-a="chiudi-popup">[^<]+<\/button>/.test(su), 'bottone chiudi con solo testo (il click arriva al bottone)');
  const giu = prova('promozione giù', () => G.schermataPromozione({ fasciaPrima: oro1, fasciaDopo: argento3, direzione: 'giu' }));
  verifica(!giu.includes('pg-coriandoli') && giu.includes('pg-discesa') && giu.includes('data-a="chiudi-popup"'), 'sobria in discesa');
  const s = prova('promozione solver', () => G.schermataPromozione({ fasciaPrima: oro1, fasciaDopo: solver }));
  verifica(s.includes('Sei in cima'), 'solver in cima');
  prova('promozione vuota', () => G.schermataPromozione({}));
  prova('promozione senza argomenti', () => G.schermataPromozione());
}

sezione('missioni');
{
  const m = { id: 'm1', titolo: '15 decisioni perfette', descrizione: 'Scegli la mossa migliore', fatto: 7, obiettivo: 15, xp: 60, completata: false, scade: OGGI };
  const h = prova('carta missione', () => G.cartaMissione(m, { oggi: OGGI }));
  verifica(h.includes('7/15') && h.includes('+60') && h.includes('scade stasera'), 'progresso, xp, scadenza');
  verifica(G.cartaMissione({ ...m, scade: '2026-12-22' }, { oggi: OGGI }).includes('scade domani'), 'domani');
  verifica(G.cartaMissione({ ...m, scade: '2026-12-27' }, { oggi: OGGI }).includes('scade domenica'), 'domenica');
  verifica(G.cartaMissione({ ...m, scade: '2027-01-15' }, { oggi: OGGI }).includes('scade il 15 gen'), 'data lontana');
  verifica(G.cartaMissione({ ...m, scade: '2026-12-20' }, { oggi: OGGI }).includes('scaduta'), 'scaduta');
  const fatta = prova('carta completata', () => G.cartaMissione({ ...m, fatto: 15, completata: true }, { oggi: OGGI }));
  verifica(fatta.includes('pg-missione fatta') && fatta.includes('✓') && fatta.includes('completata'), 'completata spuntata');
  verifica(G.cartaMissione({ ...m, fatto: 20 }, { oggi: OGGI }).includes('15/15'), 'non supera l’obiettivo');
  prova('carta vuota', () => G.cartaMissione({}, { oggi: OGGI }));
  prova('carta null', () => G.cartaMissione(null));
  prova('carta senza oggi', () => G.cartaMissione(m));
  const pan = prova('pannello', () => G.pannelloMissioni({ giornaliere: [m, { ...m, id: 'm2', completata: true, fatto: 15 }, { ...m, id: 'm3', titolo: 'Titolo lunghissimo '.repeat(6) }], settimanale: { ...m, id: 's', obiettivo: 200, fatto: 134, xp: 300, scade: '2026-12-27' }, oggi: OGGI }));
  verifica(pan.includes('1/3') && pan.includes('Missione della settimana') && conta(pan, 'class="pg-missione') === 4, 'pannello completo');
  const pv = prova('pannello vuoto', () => G.pannelloMissioni({}));
  verifica(!pv.includes('Missione della settimana'), 'pannello vuoto senza settimanale');
  prova('pannello senza argomenti', () => G.pannelloMissioni());
}

sezione('riepilogoSessione');
{
  const s = { voto: 'A', precisione: 0.87, perditaMedia: 0.31, bonusXp: 40, migliore: { gruppo: { id: 'river', nome: 'River' }, perditaBb: 0 }, peggiore: { gruppo: 'post-difesa', perditaBb: 1.2 }, n: 20 };
  const h = prova('riepilogo', () => G.riepilogoSessione(s));
  verifica(h.includes('pg-voto-a') && h.includes('>A<') && h.includes('87%') && h.includes('+40') && h.includes('0,3'), 'voto, precisione, bonus, perdita');
  verifica(h.includes('River') && h.includes('post-difesa') && h.includes('Migliore') && h.includes('Peggiore'), 'migliore e peggiore');
  verifica(conta(h, 'data-a="chiudi-popup"') === 2, 'velo e bottone chiudono');
  for (const v of ['S', 'B', 'C', 'D']) verifica(G.riepilogoSessione({ ...s, voto: v }).includes(`pg-voto-${v.toLowerCase()}`), `voto ${v}`);
  prova('riepilogo vuoto', () => G.riepilogoSessione({}));
  prova('riepilogo null', () => G.riepilogoSessione(null));
  prova('riepilogo stringhe', () => G.riepilogoSessione({ ...s, migliore: 'Aperture', peggiore: { nome: 'Nome lungo '.repeat(8), perditaBb: 4 } }));
}

sezione('sblocchi');
{
  const SB = [
    { livello: 3, tipo: 'tavolo', id: 'blu', nome: 'Feltro blu', anteprima: 'radial-gradient(#2d6fb0, #1b3f6b)' },
    { livello: 8, tipo: 'tavolo', id: 'rosso', nome: 'Feltro rosso', anteprima: '#8b2222' },
    { livello: 4, tipo: 'dorso', id: 'blu', nome: 'Dorso blu', anteprima: 'repeating-linear-gradient(45deg, #23508b 0 4px, #1a3d6d 4px 8px)' },
    { livello: 2, tipo: 'avatar', id: 'squalo', nome: 'Squalo', anteprima: '🦈' },
    { livello: 10, tipo: 'avatar', id: 'robot', nome: 'Robot', anteprima: '🤖' },
    { livello: 6, tipo: 'cornice', id: 'argento', nome: 'Argento', anteprima: '#b9c4cc' },
    { livello: 1, tipo: 'strano', id: 'x', nome: 'X' },
  ];
  const h = prova('griglia', () => G.grigliaSblocchi(SB, 5, { tavolo: 'blu', avatar: 'squalo' }));
  for (const t of ['Tavoli', 'Dorsi', 'Avatar', 'Cornici']) verifica(h.includes(`<h3>${t}</h3>`), `sezione ${t}`);
  verifica(h.includes('data-a="scegli-tema" data-t="tavolo" data-v="blu"'), 'tavolo blu sbloccato');
  verifica(!h.includes('data-v="rosso"') && h.includes('livello 8') && h.includes('🔒'), 'tavolo rosso bloccato col lucchetto');
  verifica(h.includes('data-t="dorso" data-v="blu"'), 'dorso blu sbloccato');
  verifica(/class="pg-sb on" data-a="scegli-tema" data-t="tavolo" data-v="blu"/.test(h), 'scelta attiva evidenziata');
  verifica(/class="pg-sb on" data-a="scegli-tema" data-t="dorso" data-v="classico"/.test(h), 'dorso classico attivo per default');
  verifica(h.includes('data-t="cornice" data-v="classico"'), 'cornice classica sempre presente');
  verifica(!h.includes('data-v="x"'), 'tipo sconosciuto ignorato');
  verifica(!h.includes('url('), 'niente url nelle anteprime');
  prova('griglia vuota', () => G.grigliaSblocchi([], 1, {}));
  prova('griglia null', () => G.grigliaSblocchi(null, undefined, null));
  const cattiva = prova('griglia anteprima cattiva', () => G.grigliaSblocchi([{ livello: 1, tipo: 'tavolo', id: 'z', nome: 'Z', anteprima: 'red;}</style><script>' }], 1, {}));
  verifica(!cattiva.includes('<script>'), 'anteprima non valida scartata');
  const a = prova('avviso sblocco', () => G.avvisoSblocco([SB[0], SB[3]]));
  verifica(a.includes('Nuovi sblocchi!') && a.includes('data-a="chiudi-popup"') && a.includes('data-a="vedi-sblocchi"'), 'avviso con bottoni');
  verifica(G.avvisoSblocco([SB[0]]).includes('Nuovo sblocco!'), 'singolare');
  verifica(G.avvisoSblocco([]) === '' && G.avvisoSblocco(null) === '', 'vuoto se niente');
}

console.log(`\n${ok} ok, ${ko} falliti`);
if (ko) process.exit(1);
