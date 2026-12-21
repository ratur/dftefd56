// Tutto quello che fa di GTO Trainer un'app installabile:
// registrazione del service worker e bottone "Installa".
// In Node (test) le funzioni non fanno niente e non si rompono.

const NEL_BROWSER = typeof window !== 'undefined' && typeof navigator !== 'undefined';

const AIUTO_IPHONE = 'In Safari tocca Condividi (il quadrato con la freccia) → «Aggiungi alla schermata Home»';

/** true se l'app è aperta come app installata (non in una scheda del browser). */
export function eInstallata() {
  if (!NEL_BROWSER) return false;
  const standalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches);
  return Boolean(standalone || navigator.standalone === true); // navigator.standalone: iPhone
}

/** true su iPhone/iPad, dove non esiste beforeinstallprompt. */
export function eIOS() {
  if (!NEL_BROWSER) return false;
  const ua = navigator.userAgent || '';
  const iPadDesktop = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // iPad che si finge Mac
  return /iPhone|iPad|iPod/.test(ua) || iPadDesktop;
}

/**
 * Registra ./sw.js. Restituisce una Promise con la registrazione, oppure null
 * se il service worker non è disponibile (Node, browser vecchio, pagina non sicura:
 * su http:// con un indirizzo IP il browser non lo permette).
 */
export function registraPWA() {
  if (!NEL_BROWSER || !('serviceWorker' in navigator)) return Promise.resolve(null);
  if (window.isSecureContext === false) return Promise.resolve(null);
  const registra = () =>
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((errore) => {
      console.warn('Service worker non registrato:', errore);
      return null;
    });
  if (document.readyState === 'complete') return registra();
  return new Promise((risolvi) => {
    window.addEventListener('load', () => risolvi(registra()), { once: true });
  });
}

/**
 * Prepara il bottone di installazione.
 * - Android / Chrome / Edge: il bottone compare quando il browser dice che si può
 *   installare; al clic apre la finestra di installazione.
 * - iPhone / iPad: il bottone compare e al clic mostra come fare a mano.
 * - Già installata o browser che non lo permette: il bottone resta nascosto.
 * Il bottone viene mostrato/nascosto con l'attributo hidden.
 *
 * Restituisce { installata, ios }.
 */
export function preparaInstallazione(bottone) {
  const installata = eInstallata();
  const ios = eIOS();
  if (!NEL_BROWSER || !bottone) return { installata, ios };

  const testoIniziale = bottone.textContent.trim() || "Installa l'app";
  const nascondi = () => {
    bottone.hidden = true;
  };
  const mostra = (testo) => {
    bottone.textContent = testo;
    bottone.hidden = false;
  };

  nascondi();
  if (installata) return { installata, ios };

  if (ios) {
    let aiutoAperto = false;
    mostra(testoIniziale);
    bottone.setAttribute('aria-expanded', 'false');
    bottone.addEventListener('click', () => {
      aiutoAperto = !aiutoAperto;
      bottone.textContent = aiutoAperto ? AIUTO_IPHONE : testoIniziale;
      bottone.setAttribute('aria-expanded', String(aiutoAperto));
    });
    return { installata, ios };
  }

  let richiesta = null; // l'evento beforeinstallprompt messo da parte
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault(); // niente barra automatica: decide l'utente col bottone
    richiesta = evento;
    mostra(testoIniziale);
  });

  bottone.addEventListener('click', async () => {
    if (!richiesta) return;
    const r = richiesta;
    richiesta = null; // il prompt si può usare una volta sola
    nascondi();
    r.prompt();
    try {
      await r.userChoice;
    } catch (e) {
      /* niente */
    }
  });

  window.addEventListener('appinstalled', () => {
    richiesta = null;
    nascondi();
  });

  return { installata, ios };
}
