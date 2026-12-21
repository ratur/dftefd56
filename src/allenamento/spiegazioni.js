// Spiegazioni preflop: una o due frasi che dicono PERCHÉ il GTO gioca così una mano in uno spot.
// Niente DOM: gira anche in Node.
//
// spiegaPreflop(spot, mano, freq)
//   spot: { tipo: 'rfi'|'vsOpen'|'vs3bet'|'vs4bet'|'squeeze'|'vsSqueeze', hero, villain, caller?, altro?, ruolo? }
//   mano: notazione a 169 ('AKs', 'QQ', 'T9o')
//   freq: { fold, call, raise } (raise = apertura / 3bet / 4bet / all-in secondo il tipo)

const RANGHI = '23456789TJQKA';
const val = (c) => RANGHI.indexOf(c) + 2;

// --- Posizioni e preposizioni ---------------------------------------------
const DA = { UTG: 'da UTG', HJ: "dall'HJ", CO: 'dal CO', BTN: 'dal BTN', SB: 'dallo SB', BB: 'dal BB' };
const DI = { UTG: 'di UTG', HJ: "dell'HJ", CO: 'del CO', BTN: 'del BTN', SB: 'dello SB', BB: 'del BB' };
const IL = { UTG: 'UTG', HJ: "l'HJ", CO: 'il CO', BTN: 'il BTN', SB: 'lo SB', BB: 'il BB' };
const SU = { UTG: 'su UTG', HJ: "sull'HJ", CO: 'sul CO', BTN: 'sul BTN', SB: 'sullo SB', BB: 'sul BB' };
// giocatori che parlano dopo di te preflop
const ORDINE_PRE = { UTG: 0, HJ: 1, CO: 2, BTN: 3, SB: 4, BB: 5 };
// ordine di parola dopo il flop: chi ha indice più alto parla per ultimo
const ORDINE_POST = { SB: 0, BB: 1, UTG: 2, HJ: 3, CO: 4, BTN: 5 };
// giocatori ancora dietro quando apri
const DIETRO = { UTG: 5, HJ: 4, CO: 3, BTN: 2, SB: 1, BB: 0 };

const da = (p) => DA[p] || 'da questa posizione';
const di = (p) => DI[p] || 'dell\'avversario';
const il = (p) => IL[p] || "l'avversario";
const su = (p) => SU[p] || "sull'avversario";

function maiuscola(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

// hash semplice e stabile per scegliere sempre la stessa variante
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// --- Classificazione della mano --------------------------------------------
export function classificaPreflop(mano) {
  const m = String(mano || '');
  const a = m[0], b = m[1] || m[0];
  const hi = Math.max(val(a), val(b));
  const lo = Math.min(val(a), val(b));
  const coppia = a === b;
  const suited = m[2] === 's';
  const gap = hi - lo;
  let cat;
  if (coppia) {
    if (hi >= 12) cat = 'coppiaPremium'; // QQ+
    else if (hi >= 10) cat = 'coppiaAlta'; // TT-JJ
    else if (hi >= 6) cat = 'coppiaMedia'; // 66-99
    else cat = 'coppiaBassa'; // 22-55
  } else if (hi === 14) {
    if (lo === 13) cat = 'AK';
    else if (suited) cat = lo >= 10 ? 'assoSuitedAlto' : lo <= 5 ? 'assoRuota' : 'assoSuitedMedio';
    else cat = lo >= 10 ? 'assoOffAlto' : 'assoOffDebole';
  } else if (lo >= 10) {
    cat = suited ? 'broadwaySuited' : 'broadwayOff';
  } else if (suited) {
    if (gap === 1) cat = 'suitedConnector';
    else if (gap === 2) cat = 'suitedGapper';
    else if (hi === 13) cat = 'reSuited';
    else cat = 'suitedDebole';
  } else if (gap <= 2 && hi >= 7) cat = 'offConnesso';
  else if (hi >= 12 && lo >= 7) cat = 'offAlta';
  else cat = 'offDebole';

  const premium = cat === 'coppiaPremium' || cat === 'AK';
  const forte = premium || cat === 'coppiaAlta' || (hi === 14 && lo === 12); // + AQ
  const bluffAsso = cat === 'assoRuota' || cat === 'assoSuitedMedio';
  const suitedGiocabile = ['suitedConnector', 'suitedGapper', 'broadwaySuited', 'reSuited'].includes(cat);
  const offsuit = !coppia && !suited;
  return { cat, hi, lo, coppia, suited, offsuit, gap, premium, forte, bluffAsso, suitedGiocabile };
}

// mani che dominano una mano offsuit con carte alte: stessa carta alta, kicker migliore (max 3)
function dominatori(mano, c) {
  const alta = mano[0] === mano[1] ? mano[0] : (val(mano[0]) >= val(mano[1]) ? mano[0] : mano[1]);
  const out = [];
  for (const k of ['A', 'K', 'Q', 'J']) {
    if (k === alta || val(k) <= c.lo) continue;
    out.push(val(k) > val(alta) ? k + alta : alta + k);
    if (out.length === 3) break;
  }
  return out.length ? out.join('/') : 'mani migliori';
}

function larghezzaApertura(p) {
  if (p === 'UTG' || p === 'HJ') return 'stretto';
  if (p === 'CO') return 'medio';
  return 'largo';
}

// --- Frequenze --------------------------------------------------------------
function numero(x) {
  const n = Number(x);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizza(freq) {
  const f = { fold: numero(freq?.fold), call: numero(freq?.call), raise: numero(freq?.raise) };
  const tot = f.fold + f.call + f.raise;
  if (tot <= 0) return { fold: 1, call: 0, raise: 0 };
  return { fold: f.fold / tot, call: f.call / tot, raise: f.raise / tot };
}

const pc = (x) => Math.round(x * 100) + '%';

function verbo(tipo, azione) {
  if (azione === 'fold') return 'folda';
  if (azione === 'call') return 'chiama';
  return { rfi: 'apre', vsOpen: 'fa 3bet', vs3bet: 'fa 4bet', vs4bet: 'va all-in', squeeze: 'fa squeeze', vsSqueeze: 'fa 4bet' }[tipo] || 'rilancia';
}

function nomeRilancio(tipo) {
  return { rfi: "l'apertura", vsOpen: 'il 3bet', vs3bet: 'la 4bet', vs4bet: "l'all-in", squeeze: 'lo squeeze', vsSqueeze: 'la 4bet' }[tipo] || 'il rilancio';
}

// --- Motivi: la frase principale -------------------------------------------
// Ogni ramo restituisce { tema, varianti: [...] }. Il tema serve a non ripetere lo stesso
// concetto nella frase di contesto.

function motivoRfi(x) {
  const { mano, c, hero, best } = x;
  const n = DIETRO[hero] ?? 3;
  const tardi = hero === 'CO' || hero === 'BTN' || hero === 'SB';
  if (best === 'raise') {
    if (c.premium) return { tema: 'valore', varianti: [
      `${mano} è una mano premium: si apre da qualunque posizione, e se qualcuno rilancia tanto meglio.`,
      `Con ${mano} non ci sono dubbi: valore puro, si apre sempre per cominciare a costruire il piatto.`,
      `${mano} sta davanti a tutti i range che possono svegliarsi dietro: apertura obbligata.`,
    ] };
    if (c.cat === 'coppiaAlta' || c.cat === 'coppiaMedia') return { tema: 'coppia', varianti: [
      `Le coppie medio-alte come ${mano} si aprono quasi ovunque: hanno già showdown e quando fanno set vincono piatti grossi.`,
      `${mano} è spesso la mano migliore al tavolo già adesso: si apre, e il set ogni tanto ti paga tutto lo stack.`,
    ] };
    if (c.cat === 'coppiaBassa') {
      if (n <= 2) return { tema: 'posizione', varianti: [
        `${maiuscola(da(hero))} con solo ${n === 1 ? 'il BB' : 'i bui'} dietro anche ${mano} si apre: rubi spesso i bui e se ti chiamano giochi per il set.`,
        `Coppia piccola in posizione tarda: aprire ${mano} fa vincere i bui spesso, e quando arriva il set il piatto è tuo.`,
      ] };
      return { tema: 'coppia', varianti: [
        `${mano} si apre anche ${da(hero)}: è pur sempre una coppia, e quando trovi il set vinci un piatto grosso.`,
        `Le coppie piccole aprono ${da(hero)} perché giocano per il set, ma se arriva un 3bet spesso devi lasciarle.`,
      ] };
    }
    if (c.cat === 'assoRuota') return { tema: 'blocker', varianti: [
      `A5s-A2s si aprono più facilmente degli assi offsuit: l'asso blocca AA/AK dietro, e colore e scala alla ruota danno giocabilità.`,
      `${mano} è un'ottima apertura: l'asso toglie combinazioni di AA e AK agli avversari e la mano fa colori al nut e scale basse.`,
    ] };
    if (c.cat === 'assoSuitedAlto' || c.cat === 'assoSuitedMedio') return { tema: 'mano', varianti: [
      `Gli assi suited si aprono quasi da ovunque: fanno colore al nut e l'asso toglie AA/AK dalle mani degli altri.`,
      `${mano} ha carta alta e colore al nut: anche quando il kicker non basta, la mano si gioca bene dopo il flop.`,
    ] };
    if (c.cat === 'broadwaySuited') return { tema: 'mano', varianti: [
      `Due carte alte dello stesso seme: ${mano} fa top pair, colori e scale, e si apre praticamente da tutte le posizioni.`,
      `${mano} è il tipo di mano che il GTO adora aprire: carte alte, suited e connesse fra loro.`,
    ] };
    if (c.cat === 'broadwayOff' || c.cat === 'assoOffAlto' || c.cat === 'AK') {
      if (!tardi) return { tema: 'posizione', varianti: [
        `${mano} si apre ${da(hero)}, ma occhio: contro chi rilancia è spesso dominata, quindi dopo un 3bet non innamorarti.`,
        `Carte alte offsuit come ${mano} entrano nel range ${da(hero)}: top pair con buon kicker vale, ma il colore non c'è.`,
      ] };
      return { tema: 'posizione', varianti: [
        `In posizione tarda ${mano} si apre senza pensarci: fa top pair con buon kicker e con pochi giocatori dietro rischi poco.`,
        `${maiuscola(da(hero))} le carte alte offsuit come ${mano} sono aperture facili: i range che restano dietro sono pochi.`,
      ] };
    }
    if (c.cat === 'suitedConnector' || c.cat === 'suitedGapper') {
      if (tardi) return { tema: 'posizione', varianti: [
        `Suited connector ${da(hero)}: si gioca bene in posizione, fa scale e colori nascosti e intanto ruba i bui.`,
        `${mano} in posizione tarda è un'apertura comoda: quando ti chiamano colpisci flop che gli altri non si aspettano.`,
      ] };
      return { tema: 'mano', varianti: [
        `Anche ${da(hero)} ${mano} entra nel range: suited e connessa, se ti chiamano gioca bene sui flop bassi.`,
        `${mano} non è forte da sola, ma è suited e connessa: il GTO la apre ${da(hero)} per avere anche flop bassi nel range.`,
      ] };
    }
    if (c.suited) return { tema: 'posizione', varianti: [
      `${mano} è una suited debole, ma ${da(hero)} con soli ${n} giocator${n === 1 ? 'e' : 'i'} dietro aprire rende: il colore dà qualcosa in più.`,
      `Con pochi avversari dietro anche ${mano} si apre: i bui foldano spesso e il seme aiuta quando ti chiamano.`,
    ] };
    return { tema: 'posizione', varianti: [
      `${maiuscola(da(hero))} restano ${n === 1 ? 'solo il BB' : 'pochi giocatori'} dietro: anche ${mano} diventa un'apertura che guadagna, perché spesso foldano tutti.`,
      `${mano} è debole, ma qui conta il furto: ${da(hero)} i bui foldano abbastanza da rendere l'apertura profittevole.`,
    ] };
  }
  // fold (o call, che in apertura non esiste)
  if (c.cat === 'coppiaBassa') return { tema: 'posizione', varianti: [
    `${maiuscola(da(hero))} le coppie piccole fanno fatica: con ${n} giocatori dietro rischi un 3bet e di dover foldare senza vedere il flop.`,
    `${mano} vuole vedere il flop a poco prezzo per fare set, ma ${da(hero)} c'è troppa gente dietro che può rilanciare.`,
  ] };
  if (c.cat === 'suitedConnector' || c.cat === 'suitedGapper') return { tema: 'posizione', varianti: [
    `Suited connector: si gioca bene in posizione, ma ${da(hero)} il range è stretto e con ${n} giocatori dietro finiresti spesso fuori posizione.`,
    `${mano} è carina ma vive di posizione e prezzo: ${da(hero)} con ${n} avversari dietro non ha nessuno dei due.`,
  ] };
  if (c.cat === 'assoOffDebole' || c.cat === 'assoOffAlto') return { tema: 'dominata', varianti: [
    `${mano} sembra buona per l'asso, ma il kicker è debole: chi ti chiama o rilancia ha spesso un asso migliore.`,
    `L'asso offsuit con kicker basso è una trappola ${da(hero)}: quando fai coppia d'assi sei spesso dominato da AK, AQ, AJ.`,
  ] };
  if (c.cat === 'broadwayOff' || c.cat === 'offAlta') return { tema: 'dominata', varianti: [
    `${mano} ${da(hero)} è dominata troppo spesso da chi continua (${dominatori(mano, c)}): con ${n} giocatori dietro si folda.`,
    `Le carte alte offsuit come ${mano} sembrano belle, ma contro chi le paga sono spesso dietro a ${dominatori(mano, c)}.`,
  ] };
  if (c.offsuit) return { tema: 'mano', varianti: [
    `Mano offsuit debole: niente colore, poche scale e se ti chiamano sei spesso dominato. Si passa senza rimpianti.`,
    `${mano} non fa quasi mai la mano migliore e non ha colore: ${da(hero)} è un fold facile.`,
  ] };
  if (c.suited && !c.premium && !c.forte) return { tema: 'mano', varianti: [
    `${mano} è suited, ma il colore da solo non basta: ${da(hero)} servono mani con carte più alte o più connesse.`,
    `Il seme non salva ${mano} ${da(hero)}: si fa colore poche volte e le coppie che fai sono deboli.`,
  ] };
  return { tema: 'generico', varianti: [
    `${maiuscola(da(hero))} questa mano non guadagna abbastanza aprendo: meglio aspettare uno spot migliore.`,
    `Qui il GTO preferisce non entrare: con ${n} giocatori dietro ${mano} perde più di quello che vince.`,
  ] };
}

function motivoVsOpen(x) {
  const { mano, c, hero, villain, best, ip } = x;
  const largo = larghezzaApertura(villain);
  if (best === 'raise') {
    if (c.premium) return { tema: 'valore', varianti: [
      `Valore puro: con ${mano} contro l'apertura ${di(villain)} vuoi gonfiare il piatto, il 3bet è d'obbligo.`,
      `${mano} sta davanti a quasi tutto il range ${di(villain)}: 3bet per valore e piatto grosso subito.`,
      `Chiamare con ${mano} sarebbe uno spreco: col 3bet fai pagare tutte le mani peggiori che continuano.`,
    ] };
    if (c.forte) return { tema: 'valore', varianti: [
      `Contro un range d'apertura ${largo} ${mano} è molto avanti: il 3bet prende valore da mani peggiori e semplifica la mano.`,
      `${mano} è abbastanza forte da 3bettare per valore contro ${il(villain)}: tante mani peggiori pagano.`,
    ] };
    if (c.bluffAsso) return { tema: 'blocker', varianti: [
      `Mano da 3bet bluff: l'asso blocca AA/AK e la mano suited ha giocabilità se ti chiamano.`,
      `${mano} è il bluff perfetto: con l'asso in mano è meno probabile che ${il(villain)} abbia AA o AK, e se chiama puoi fare colore o scala.`,
      `Il GTO usa ${mano} come 3bet leggero: blocca le mani forti dell'avversario e non perde molto quando va male.`,
    ] };
    if (c.suited) return { tema: 'bluff', varianti: [
      `3bet in parte come bluff: se ${il(villain)} folda vinci subito, se chiama hai comunque una mano suited che fa scale e colori.`,
      `${mano} non vuole chiamare e giocare un piatto piccolo: col 3bet si prende il piatto spesso e tiene equity quando paga.`,
    ] };
    if (hero === 'SB') return { tema: 'sb', varianti: [
      `Lo SB gioca 3bet-o-fold perché chiamare fuori posizione con il BB dietro è scomodo: ${mano} entra nella parte di 3bet.`,
    ] };
    return { tema: 'bluff', varianti: [
      `Qui il 3bet serve a bilanciare: ${mano} non vuole chiamare, ma come bluff contro un'apertura ${largo} fa il suo lavoro.`,
      `${mano} ha carte alte che bloccano parte del range ${di(villain)}: il 3bet fa foldare tante aperture leggere.`,
    ] };
  }
  if (best === 'call') {
    if (c.premium) return { tema: 'trappola', varianti: [
      `Anche ${mano} a volte si limita a chiamare: tenere mani fortissime nel range di call ti rende difficile da leggere.`,
      `Chiamare con ${mano} è una trappola voluta: il tuo range di call non è mai solo mani medie.`,
    ] };
    if (hero === 'BB') return { tema: 'bb', varianti: [
      `Dal BB hai già 1bb dentro e ottieni un ottimo prezzo: difendi largo, e ${mano} ha abbastanza equity per vedere il flop.`,
      `Il BB chiude l'azione e paga poco per vedere il flop: ${mano} si difende chiamando anche se poi giochi fuori posizione.`,
      `Con lo sconto del BB ${mano} è un call facile contro l'apertura ${di(villain)}: foldare qui regalerebbe troppo.`,
    ] };
    if (c.cat === 'coppiaMedia' || c.cat === 'coppiaBassa' || c.cat === 'coppiaAlta') return { tema: 'set', varianti: [
      `Le coppie ${c.cat === 'coppiaBassa' ? 'piccole' : 'medie'} chiamano per il set: il piatto resta piccolo e quando lo trovi vinci grosso.`,
      `${mano} contro un'apertura gioca bene come call: non teme di essere rilanciata dalle mani peggiori e fa set una volta su 8.`,
    ] };
    if ((c.cat === 'suitedConnector' || c.cat === 'suitedGapper' || c.cat === 'broadwaySuited') && ip) return { tema: 'posizione', varianti: [
      `Mano suited in posizione: chiamare è perfetto, vedi il flop a buon prezzo e hai sempre l'ultima parola.`,
      `${mano} ${da(hero)} contro ${il(villain)} gioca alla grande dopo il flop: ti basta chiamare.`,
    ] };
    if (c.forte || c.cat === 'broadwayOff' || c.cat === 'assoOffAlto' || c.cat === 'assoSuitedAlto' || c.cat === 'broadwaySuited') return { tema: 'valore', varianti: [
      `${mano} è troppo buona per foldare ma non abbastanza per un 3bet di valore contro ${il(villain)}: chiamando tieni dentro le sue mani peggiori.`,
      `Contro l'apertura ${di(villain)} ${mano} è in mezzo: col 3bet faresti foldare solo le mani peggiori, chiamando le tieni in gioco.`,
    ] };
    if (ip) return { tema: 'posizione', varianti: [
      `In posizione puoi permetterti di chiamare con ${mano}: vedi il flop e giochi con l'ultima parola su ogni street.`,
      `La posizione ${su(villain)} vale tanto: ${mano} realizza la sua equity chiamando.`,
    ] };
    return { tema: 'generico', varianti: [
      `${mano} ha abbastanza equity contro il range ${di(villain)} per chiamare, ma non abbastanza forza per il 3bet.`,
      `Chiamare con ${mano} va bene: contro un'apertura ${largo} non sei dominato spesso.`,
    ] };
  }
  // fold
  if (hero === 'SB' && !c.premium) return { tema: 'sb', varianti: [
    `Lo SB gioca 3bet-o-fold perché chiamare fuori posizione con il BB dietro è scomodo, e ${mano} non è adatta al 3bet.`,
    `Dallo SB, fuori posizione e con il BB ancora da parlare, ${mano} non vale un call: o 3bet o fold, e qui prevale il fold.`,
  ] };
  if ((c.cat === 'broadwayOff' || c.cat === 'assoOffAlto' || c.cat === 'assoOffDebole' || c.cat === 'offAlta')) return { tema: 'dominata', varianti: [
    `Offsuit dominata: ${mano} contro un'apertura ${di(villain)} è spesso dominata da ${dominatori(mano, c)}.`,
    `${mano} sembra una bella mano, ma il range ${di(villain)} è pieno di ${dominatori(mano, c)}: quando fai coppia sei spesso dietro.`,
  ] };
  if (hero === 'BB') return { tema: 'bb', varianti: [
    `Anche dal BB, con il prezzo buono, ${mano} contro ${il(villain)} non fa abbastanza equity giocando fuori posizione: si lascia.`,
    `Il BB difende largo, ma non tutto: ${mano} contro l'apertura ${di(villain)} perde troppo dopo il flop.`,
  ] };
  if (c.cat === 'coppiaBassa' || c.cat === 'coppiaMedia') return { tema: 'set', varianti: [
    `Contro un'apertura ${di(villain)} ${mano} chiamando spera quasi solo nel set, e con giocatori ancora dietro il prezzo non c'è.`,
    `${mano} vorrebbe vedere il flop per il set, ma qui rischi uno squeeze dai bui e il piatto non paga abbastanza.`,
  ] };
  if (c.suited) return { tema: 'posizione', varianti: [
    `${mano} gioca bene solo in posizione e con il prezzo giusto: qui contro ${il(villain)} il GTO la lascia.`,
    `Il seme aiuta, ma contro un range ${largo} ${mano} non ha abbastanza per chiamare né per il 3bet.`,
  ] };
  return { tema: 'generico', varianti: [
    `Contro il range ${largo} ${di(villain)} ${mano} non ha valore per il 3bet né giocabilità per chiamare.`,
    `${mano} contro un'apertura ${di(villain)} perde soldi in tutti i modi: fold pulito.`,
  ] };
}

function motivoVs3bet(x) {
  const { mano, c, villain, best, ip } = x;
  if (best === 'raise') {
    if (c.premium) return { tema: 'valore', varianti: [
      `Contro il 3bet ${mano} mette la 4bet per valore: a 100bb vuoi giocare il piatto grosso adesso.`,
      `${mano} è in cima al tuo range: 4bet e se ${il(villain)} va all-in sei felice di pagare.`,
    ] };
    if (c.cat === 'assoRuota' || c.cat === 'assoSuitedMedio' || c.cat === 'assoSuitedAlto') return { tema: 'blocker', varianti: [
      `4bet bluff da manuale: l'asso blocca AA e AK, così è meno probabile che ${il(villain)} abbia una mano che continua.`,
      `${mano} è perfetta per la 4bet leggera: blocca le mani migliori dell'avversario e se ti chiamano hai ancora colore e scale.`,
    ] };
    return { tema: 'bluff', varianti: [
      `4bet come bluff: ${mano} blocca parte delle mani forti ${di(villain)} e fa foldare tanti 3bet leggeri.`,
      `Qui la 4bet con ${mano} serve a non farsi bullizzare: il GTO ha bisogno di qualche bluff accanto ad AA e KK.`,
    ] };
  }
  if (best === 'call') {
    if (c.forte || c.premium) return { tema: 'valore', varianti: [
      `${mano} è forte, ma la 4bet farebbe foldare solo mani peggiori: chiamando tieni dentro i bluff ${di(villain)}.`,
      `Con ${mano} contro il 3bet chiamare è più redditizio: lasci ${il(villain)} continuare a bluffare dopo il flop.`,
    ] };
    if (c.coppia) return { tema: 'set', varianti: [
      `Le coppie medie contro un 3bet chiamano per il set: a 100bb c'è abbastanza da vincere quando lo trovi.`,
      `${mano} chiama il 3bet anche perché quando fai set contro un range forte ti pagano tanto.`,
    ] };
    if (ip) return { tema: 'posizione', varianti: [
      `In posizione contro il 3bet puoi chiamare più largo: ${mano} vede il flop e ha l'ultima parola.`,
      `La posizione ${su(villain)} rende ${mano} un call profittevole anche contro il 3bet.`,
    ] };
    return { tema: 'posizione', varianti: [
      `Chiamare un 3bet fuori posizione è scomodo, ma ${mano} ha abbastanza equity e giocabilità per continuare.`,
      `${mano} difende contro il 3bet anche fuori posizione: foldare troppo regalerebbe il piatto a ${il(villain)}.`,
    ] };
  }
  if (c.cat === 'coppiaBassa' || c.cat === 'coppiaMedia') return { tema: 'set', varianti: [
    `Le coppie piccole contro un 3bet giocano per il set e spesso non hanno il prezzo: il set arriva circa una volta su 8.`,
    `${mano} contro un 3bet spera solo nel set, e con il piatto già gonfio non paga abbastanza.`,
  ] };
  if (c.offsuit) return { tema: 'dominata', varianti: [
    `${mano} andava bene per aprire, non per affrontare un 3bet: contro il range ${di(villain)} è spesso dominata.`,
    `Hai aperto ${mano} per rubare; ora che ${il(villain)} ha rilanciato il furto è fallito e si lascia.`,
  ] };
  return { tema: 'generico', varianti: [
    `Il 3bet ${di(villain)} cambia tutto: il piatto è grosso e ${mano} ${ip ? 'anche in posizione' : 'fuori posizione'} non regge.`,
    `${mano} era nel range d'apertura per giocabilità, ma contro un 3bet non ha abbastanza equity: fold disciplinato.`,
  ] };
}

function motivoVs4bet(x) {
  const { mano, c, villain, best, ip } = x;
  if (best === 'raise') {
    if (c.cat === 'coppiaPremium' && c.hi >= 13) return { tema: 'valore', varianti: [
      `Contro la 4bet si va ai resti: a 100bb ${mano} è troppo forte per fare altro.`,
      `${mano} contro una 4bet è un all-in automatico: vuoi tutto lo stack dentro adesso.`,
    ] };
    if (c.premium || c.forte) return { tema: 'stack', varianti: [
      `A 100bb contro una 4bet ${mano} va spesso all-in: ${il(villain)} ha AA/KK, ma anche bluff come A5s che vuoi far pagare.`,
      `Con ${mano} contro la 4bet il piatto è già enorme: all-in, perché contro i bluff sei molto avanti e contro AA/KK sei vivo.`,
    ] };
    if (c.bluffAsso || c.hi === 14) return { tema: 'blocker', varianti: [
      `All-in come bluff: l'asso blocca AA/AK e quando ${il(villain)} folda vinci un piatto già enorme.`,
      `${mano} va all-in raramente e solo per i blocker: togli AA e AK dal range ${di(villain)}.`,
    ] };
    return { tema: 'bluff', varianti: [
      `All-in come bluff: con il piatto così grosso basta che ${il(villain)} foldi ogni tanto per guadagnare.`,
      `Il GTO mette qualche all-in leggero contro la 4bet: ${mano} è uno di quei bluff.`,
    ] };
  }
  if (best === 'call') {
    if (c.coppia && c.hi <= 9) return { tema: 'set', varianti: [
      `Chiamare una 4bet con ${mano} è al limite: lo stack che resta basta per farsi pagare il set, ma non molto altro.`,
    ] };
    return { tema: 'stack', varianti: [
      `Con ${mano} chiamare la 4bet ${ip ? 'in posizione' : ''} è meglio dell'all-in: tieni dentro i bluff ${di(villain)} e non ti fai sbattere fuori dalle mani peggiori.`.replace('  ', ' '),
      `${mano} contro la 4bet chiama: è troppo buona per foldare, ma all-in ti pagherebbero solo mani migliori.`,
    ] };
  }
  if (c.forte) return { tema: 'stack', varianti: [
    `Anche ${mano} qui si lascia: una 4bet ${di(villain)} contiene soprattutto AA, KK e AK, contro cui sei dietro.`,
    `Fa male, ma contro una 4bet ${di(villain)} ${mano} non ha abbastanza equity: il range che rilancia così è fortissimo.`,
  ] };
  if (c.bluffAsso || c.suitedGiocabile || c.offsuit || c.coppia) return { tema: 'bluff', varianti: [
    `Il tuo 3bet era un bluff: contro la 4bet il range ${di(villain)} è fortissimo e ${mano} non ha equity per continuare.`,
    `${mano} ha fatto il suo lavoro col 3bet; ora che ${il(villain)} ha rilanciato ancora, si folda senza rimpianti.`,
  ] };
  return { tema: 'generico', varianti: [
    `Contro la 4bet il piatto è già enorme e ${mano} non ha abbastanza equity: fold disciplinato.`,
  ] };
}

// Apertura + un call, tocca a te: squeeze, overcall o fold
function motivoSqueeze(x) {
  const { mano, c, hero, villain, caller, best } = x;
  if (best === 'raise') {
    if (c.premium || c.forte) return { tema: 'valore', varianti: [
      `Con ${mano} lo squeeze è per valore: ci sono già due giocatori nel piatto e vuoi farli pagare adesso.`,
      `${mano} contro apertura e call si rilancia forte: il caller ${il(caller)} ha un range limitato e spesso paga con mani peggiori.`,
    ] };
    if (c.bluffAsso || c.hi === 14) return { tema: 'blocker', varianti: [
      `Squeeze bluff con ${mano}: l'asso blocca AA/AK e il caller, che non ha rilanciato, raramente ha una mano per continuare.`,
      `Il caller ${il(caller)} ha un range "capped" (senza le mani migliori): ${mano} con l'asso bloccante è uno squeeze bluff ideale.`,
    ] };
    return { tema: 'bluff', varianti: [
      `Squeeze come bluff: ${il(villain)} deve temere anche il caller dietro, e chi ha solo chiamato folda spesso.`,
      `${mano} fa squeeze perché il piatto è già ricco e due giocatori che foldano ti regalano tutto.`,
    ] };
  }
  if (best === 'call') {
    if (hero === 'BB') return { tema: 'bb', varianti: [
      `Dal BB chiudi l'azione con un prezzo ottimo: con ${mano} si entra nel piatto a tre senza rischiare rilanci dietro.`,
      `Con 1bb già dentro e nessuno dietro, ${mano} dal BB vede il flop multiway: il prezzo compensa la posizione.`,
    ] };
    if (c.coppia) return { tema: 'set', varianti: [
      `${mano} fa overcall per il set: in un piatto a tre, quando lo trovi, i soldi da vincere sono tanti.`,
      `Le coppie giocano benissimo multiway: si entra a buon prezzo e si spera nel set.`,
    ] };
    if (c.suited) return { tema: 'multiway', varianti: [
      `${mano} è una mano da piatti a più giocatori: colore e scale si fanno pagare quando c'è più gente.`,
      `Multiway vincono le mani che fanno punti grossi: ${mano} suited si entra con l'overcall.`,
    ] };
    return { tema: 'multiway', varianti: [
      `${mano} è troppo buona per foldare ma non abbastanza per lo squeeze: l'overcall tiene il piatto piccolo.`,
    ] };
  }
  if (hero === 'SB') return { tema: 'sb', varianti: [
    `Dallo SB, con due giocatori già dentro e il BB dietro, ${mano} non ha una strada buona: o squeeze o fold, e qui fold.`,
  ] };
  if (c.offsuit) return { tema: 'dominata', varianti: [
    `Contro apertura e call ${mano} offsuit è spesso dominata e gioca male in un piatto a tre: fold.`,
    `${mano} va bene contro un giocatore solo, ma con due avversari le carte alte offsuit perdono valore.`,
  ] };
  return { tema: 'generico', varianti: [
    `Con due giocatori già nel piatto servono mani più forti: ${mano} qui si lascia.`,
    `${mano} non ha abbastanza per lo squeeze e fuori dal BB l'overcall non paga: fold.`,
  ] };
}

// Hai aperto o chiamato, e qualcuno ha fatto squeeze
function motivoVsSqueeze(x) {
  const { mano, c, villain, best, ruolo } = x;
  const caller = ruolo === 'caller';
  if (best === 'raise') {
    if (c.premium) return { tema: 'valore', varianti: [
      `Contro lo squeeze ${mano} mette la 4bet per valore: il piatto è già grosso e vuoi giocarlo tutto adesso.`,
    ] };
    return { tema: 'blocker', varianti: [
      `4bet bluff contro lo squeeze: ${mano} blocca le mani forti ${di(villain)}, che squeeza spesso anche leggero.`,
    ] };
  }
  if (best === 'call') {
    if (c.coppia) return { tema: 'set', varianti: [
      `${mano} chiama lo squeeze: il piatto è già ricco e il set si fa pagare.`,
    ] };
    return { tema: 'posizione', varianti: [
      `${mano} è troppo forte per foldare contro lo squeeze, ma la 4bet farebbe scappare i bluff: si chiama.`,
    ] };
  }
  if (caller) return { tema: 'capped', varianti: [
    `Hai solo chiamato, quindi il tuo range non ha le mani migliori: contro lo squeeze ${mano} si folda quasi sempre.`,
    `Da caller sei la parte debole del piatto: lo squeeze ${di(villain)} ti mette in mezzo e ${mano} non regge.`,
  ] };
  return { tema: 'generico', varianti: [
    `Lo squeeze ${di(villain)} arriva con un altro giocatore ancora dentro: ${mano} non ha abbastanza per continuare.`,
    `Contro uno squeeze servono mani forti: ${mano} andava bene per aprire, non per questo piatto.`,
  ] };
}

// --- Frase di contesto (solo per mani pure) --------------------------------
function contesto(x, tema) {
  const { tipo, hero, villain, ip } = x;
  if (tipo === 'rfi') {
    if (hero === 'SB') return tema === 'sb' ? null : [
      `Dallo SB c'è solo il BB dietro: si apre largo, ma poi giochi tutta la mano fuori posizione.`,
    ];
    if (tema === 'posizione') return null;
    const n = DIETRO[hero] ?? 3;
    return [
      `Più sei tardi, meno giocatori hai dietro e più largo apri: ${da(hero)} ne hai ancora ${n}.`,
      `${maiuscola(da(hero))} restano ${n} giocatori da superare: il range d'apertura ${n >= 4 ? 'è stretto' : 'si allarga'}.`,
    ];
  }
  if (tipo === 'vsOpen') {
    if (hero === 'BB') return tema === 'bb' ? null : [`Ricorda che dal BB hai già 1bb dentro: il prezzo è il migliore del tavolo.`];
    if (hero === 'SB') return tema === 'sb' ? null : [`Dallo SB si gioca quasi solo 3bet-o-fold: chiamare con il BB dietro è scomodo.`];
    if (tema === 'posizione') return null;
    if (x.best === 'fold') {
      const dietro = 5 - (ORDINE_PRE[hero] ?? 3);
      return [
        `E con ancora ${dietro} giocator${dietro === 1 ? 'e' : 'i'} da parlare dietro di te, entrare leggeri rischia uno squeeze.`,
        `Contro un'apertura ${di(villain)} conviene essere selettivi: il suo range è ${larghezzaApertura(villain)}.`,
      ];
    }
    return ip
      ? [`Giochi in posizione ${su(villain)}: dopo il flop avrai sempre l'ultima parola.`]
      : [`Occhio: dopo il flop sarai fuori posizione contro ${il(villain)}.`];
  }
  if (tipo === 'vs3bet') {
    if (tema === 'posizione' || x.best === 'fold') return null;
    return ip
      ? [`Il vantaggio è che giochi il resto della mano in posizione.`]
      : [`E ricorda che dopo il flop parli per primo: fuori posizione si chiama meno.`];
  }
  if (tipo === 'squeeze') {
    if (tema === 'bb' || tema === 'sb') return null;
    return [`Lo squeeze è più stretto di un 3bet normale: con due giocatori nel piatto c'è più valore in giro.`];
  }
  if (tipo === 'vsSqueeze') return null;
  if (tipo === 'vs4bet') {
    if (tema === 'stack') return null;
    return [`A 100bb dopo una 4bet resta circa metà stack dietro: ogni decisione qui è quasi un all-in.`];
  }
  return null;
}

// --- Frase sulle frequenze --------------------------------------------------
function fraseFrequenze(tipo, f, best, fMax, h) {
  const ordinate = ['fold', 'call', 'raise']
    .filter((k) => !(tipo === 'rfi' && k === 'call' && f.call === 0))
    .sort((a, b) => f[b] - f[a]);
  if (fMax < 0.85) {
    let usate = ordinate.filter((k) => f[k] >= 0.1);
    if (usate.length < 2) usate = ordinate.slice(0, 2);
    const parti = usate.map((k) => `${verbo(tipo, k)} il ${pc(f[k])}`);
    const elenco = parti.length > 2
      ? parti.slice(0, -1).join(', ') + ' e ' + parti[parti.length - 1]
      : parti.join(' e ');
    const varianti = [
      `Mano mista: il GTO ${elenco}, quindi scegliere una di queste va bene.`,
      `È una mano mista (${elenco}): il GTO la gioca in più modi e nessuna di queste scelte è un errore grave.`,
      `Qui non c'è una risposta unica: il GTO ${elenco}, e scegliere una ${usate.length > 2 ? 'di queste strade' : 'delle due'} va bene.`,
    ];
    return varianti[h % varianti.length];
  }
  const seconda = ordinate.find((k) => k !== best);
  if (fMax < 0.95 && seconda && f[seconda] >= 0.05) {
    const varianti = [
      `È al bordo del range: il GTO ${verbo(tipo, seconda)} ancora il ${pc(f[seconda])} delle volte.`,
      `Siamo al limite: il ${pc(f[seconda])} delle volte il GTO sceglie ${seconda === 'fold' ? 'il fold' : seconda === 'call' ? 'il call' : nomeRilancio(tipo)}.`,
    ];
    return varianti[h % varianti.length];
  }
  return null;
}

// --- Funzione principale ----------------------------------------------------
export function spiegaPreflop(spot, mano, freq) {
  const tipo = spot?.tipo || 'rfi';
  const hero = spot?.hero || 'BTN';
  const villain = spot?.villain || (tipo === 'rfi' ? 'BB' : 'CO');
  const nomeMano = String(mano || '??');
  const c = classificaPreflop(nomeMano);
  const f = normalizza(freq);
  if (tipo === 'rfi') f.call = f.call || 0;
  let best = 'fold';
  for (const k of ['fold', 'call', 'raise']) if (f[k] > f[best] + 1e-9) best = k;
  if (tipo === 'rfi' && best === 'call') best = f.raise >= f.fold ? 'raise' : 'fold';
  const fMax = f[best];
  const ip = (ORDINE_POST[hero] ?? 0) > (ORDINE_POST[villain] ?? 0);
  const h = hash(nomeMano + '|' + tipo + '|' + hero + '|' + villain);

  const ruolo = spot?.ruolo || (tipo === 'vsSqueeze' && spot?.altro && (ORDINE_PRE[spot.altro] ?? 0) < (ORDINE_PRE[hero] ?? 0) ? 'caller' : 'apritore');
  const x = { mano: nomeMano, c, tipo, hero, villain, best, ip, caller: spot?.caller, altro: spot?.altro, ruolo };
  let m;
  if (tipo === 'squeeze') m = motivoSqueeze(x);
  else if (tipo === 'vsSqueeze') m = motivoVsSqueeze(x);
  else if (tipo === 'vsOpen') m = motivoVsOpen(x);
  else if (tipo === 'vs3bet') m = motivoVs3bet(x);
  else if (tipo === 'vs4bet') m = motivoVs4bet(x);
  else m = motivoRfi(x);
  const prima = maiuscola(m.varianti[h % m.varianti.length]);

  let seconda = fraseFrequenze(tipo, f, best, fMax, h >>> 3);
  if (!seconda) {
    const ctx = contesto(x, m.tema);
    // il contesto non sempre: una volta su tre la spiegazione resta di una frase sola
    if (ctx && ctx.length && (h >>> 5) % 3 !== 0) seconda = ctx[(h >>> 7) % ctx.length];
  }
  return seconda ? `${prima} ${maiuscola(seconda)}` : prima;
}
