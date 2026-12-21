# Come provare e installare GTO Trainer

GTO Trainer è una **web app installabile** (PWA): è fatta di file normali (HTML, CSS,
JavaScript) che il browser apre come una pagina, ma che si possono anche installare sul
telefono con la loro icona e usare senza internet. Serve solo Python sul PC, niente altro.

---

## 1. Provarla sul PC

1. Fai doppio clic su **`Apri.bat`**.
   Si apre una finestra nera (il server) e dopo un paio di secondi il browser su
   `http://localhost:8150`.
2. Per spegnere: chiudi la finestra nera (o premi Ctrl+C dentro).

In alternativa, da un terminale nella cartella: `python server.py` (oppure
`python server.py 8160` per usare un'altra porta).

Su `localhost` funziona tutto, anche il service worker (l'offline): è l'unico indirizzo
`http://` che i browser considerano sicuro.

---

## 2. Aprirla sul telefono (stessa Wi-Fi del PC)

1. Accendi il server sul PC (`Apri.bat`). Nella finestra nera c'è scritta una riga tipo:

   ```
   Sul telefono:  http://192.168.1.23:8150
   ```

2. Sul telefono, collegato **alla stessa Wi-Fi**, apri quell'indirizzo nel browser.
3. Se non si apre: la prima volta Windows può chiedere se lasciar passare Python nel
   firewall → consenti sulle **reti private**. Controlla anche che la rete del PC sia
   impostata come "privata" e non "pubblica".

**Detto onestamente, cosa funziona così e cosa no:**

- L'app si **usa** normalmente, finché il PC è acceso e il telefono è sulla stessa Wi-Fi.
- L'**installazione come app vera** e il **funzionamento offline** invece **no**: i browser
  li permettono solo su indirizzi **HTTPS** (o su `localhost`). Su `http://` con un indirizzo
  IP il service worker non parte, quindi niente offline e niente finestra "Installa app".
- Su **Android con Chrome** puoi comunque fare menu ⋮ → **Aggiungi a schermata Home**: ti
  mette un'icona, ma è solo una scorciatoia alla pagina (serve sempre il PC acceso).
- Su **iPhone** con Safari: Condividi → Aggiungi alla schermata Home funziona come
  scorciatoia, sempre col PC acceso.

---

## 3. Averla installata davvero, anche offline

Bisogna metterla su un **hosting statico HTTPS**. Ce ne sono di gratuiti; basta caricare
la cartella così com'è (non c'è niente da compilare).

> **Attenzione:** una volta pubblicata, **chiunque abbia il link** può aprirla. Dentro non ci
> sono dati personali (i progressi restano salvati sul telefono di chi la usa), ma tienilo
> presente.

### Opzione A — GitHub Pages (consigliata se usi già GitHub)

1. Crea un account su <https://github.com> e un nuovo repository (es. `gto-trainer`).
   Può essere pubblico; con un account gratuito Pages funziona sui repository pubblici.
2. Carica i file della cartella: o col sito (**Add file → Upload files**, trascinando tutto
   tranne la cartella `.git`), oppure da terminale:

   ```
   git add .
   git commit -m "Prima versione"
   git remote add origin https://github.com/TUO-NOME/gto-trainer.git
   git push -u origin main
   ```

3. Nel repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   branch `main`, cartella `/ (root)` → **Save**.
4. Dopo un minuto l'app è su `https://TUO-NOME.github.io/gto-trainer/`.

### Opzione B — Netlify (la più veloce, senza git)

1. Vai su <https://app.netlify.com/drop> (serve un account gratuito).
2. Trascina **la cartella `Poker` intera** nella pagina.
3. Ti dà subito un indirizzo `https://qualcosa.netlify.app`. Nelle impostazioni del sito
   puoi cambiargli nome. Per aggiornare l'app, rifai il trascinamento (in **Deploys**).

### Opzione C — Space statico di Hugging Face

1. Su <https://huggingface.co> → **New Space**, come SDK scegli **Static**.
2. Nella scheda **Files** carica tutti i file della cartella (`index.html` deve stare
   nella cartella principale dello Space).
3. L'app è su `https://huggingface.co/spaces/TUO-NOME/NOME-SPACE`; per installarla usa
   l'indirizzo diretto `https://TUO-NOME-NOME-SPACE.static.hf.space` (lo trovi nel menu ⋮
   dello Space → **Embed this Space**).

### Quando aggiorni l'app

Il service worker scarica sempre la versione nuova quando c'è rete, quindi basta
ricaricare i file sull'hosting. Se aggiungi file nuovi, aggiungili alla lista `FILE` in cima
a `sw.js` e alza il numero in `VERSIONE` (es. `gto-v2`), così finiscono anche nella copia
offline.

---

## 4. Installarla sul telefono (dall'indirizzo HTTPS)

### Android (Chrome)

1. Apri l'indirizzo `https://…` in **Chrome**.
2. Tocca il bottone **Installa** nell'app, oppure menu ⋮ → **Installa app**
   (su alcune versioni si chiama "Aggiungi a schermata Home" → Installa).
3. L'icona compare tra le app. Si apre a schermo pieno, senza barra del browser, e
   funziona anche offline dopo il primo avvio.

### iPhone / iPad (Safari)

1. Apri l'indirizzo `https://…` in **Safari**.
2. Tocca **Condividi** (il quadrato con la freccia verso l'alto).
3. Scorri e tocca **Aggiungi alla schermata Home** → **Aggiungi**.
4. Aprila dall'icona sulla Home: si apre come un'app e funziona anche offline.

Nota per iPhone: se non apri l'app per molte settimane, iOS può cancellare i dati salvati
(e quindi i progressi). Usarla ogni tanto basta a evitarlo.
