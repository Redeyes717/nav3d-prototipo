# Nav 3D – Tema 2: contesto per una nuova chat

Questo file riassume il progetto, così una nuova chat può ripartire da qui.

## Cos'è
- È un prototipo web di navigatore GPS 3D immersivo. Il progetto è di Andrea (LUMINAE S.R.L., Rieti).
- Obiettivo finale: un'app nativa per CarPlay (poi Android Auto) con MapLibre Native. Per ora si lavora solo sul prototipo web, finché la grafica non convince.
- Test: iPad M4. Sviluppo dal Mac M1 Ultra.
- Rispondere sempre in italiano.

## Dove sta
- Repository GitHub: `Redeyes717/nav3d-prototipo`, branch `main`, pubblicato con GitHub Pages.
- Tema originale: `index.html`, su https://redeyes717.github.io/nav3d-prototipo/. Non va toccato lavorando al tema 2.
- **Tema 2:** `tema2/index.html`, su https://redeyes717.github.io/nav3d-prototipo/tema2/. È una copia identica del tema originale al commit 1c09c31.
  - Le impostazioni salvate usano chiavi `nav3d2-*`, separate dal tema originale che usa `nav3d-*`.
- Commit: nome `Redeyes717`, email `Redeyes717@users.noreply.github.com`.

## Struttura tecnica (un solo file HTML)
- **Mappa:** MapLibre GL 4.7.1 con stile OpenFreeMap "liberty" (sorgente `openmaptiles`).
- **Edifici:** Overture PMTiles.
- **Rilievo:** terrarium AWS.
- **Livelli 3D in Three.js r128** (ognuno con scena e origine proprie; asse y verso sud):
  - `RF`: case con tetto a falde, come un unico oggetto;
  - `SIG`: semafori;
  - `BRG`: ponti;
  - `JV`: junction view;
  - `T3`: alberi;
  - bussola.
- **Monumenti 3D:** oltre 3.500 modelli pronti in `monumenti/`, condivisi con il tema originale. Li gestisce `MON` (layer `mon3d`); `monCovers` toglie la sagoma dell'edificio quando il modello è caricato. Dettagli in `monumenti/LEGGIMI.md`.
- **Colori:** temi giorno e notte nell'oggetto `THEMES`, attivati da `setTheme`, `recolor` e `recolorExtras`. Gli stili strade sono in `roadStyle()`.
- **Edifici arrotondati:** `buildRounded_()` è un generatore e il calcolo procede a pezzi di massimo 6 ms per fotogramma, gestiti da `WORK`/`workRun`. Anche i compiti in coda (`stage`) possono essere generatori, per esempio `roofsFillGen`.
- **Edifici nascosti:** `makeCull` salta gli edifici fuori dal campo visivo, dietro le montagne o coperti da palazzi. Il controllo si fa da 3 punti di vista: la camera adesso e la camera a +175 e +350 m lungo il percorso.
- **Qualità adattiva:** `QUAL` interviene se gli FPS restano sotto 12 per 2 s. Il raggio degli edifici scende a 100%, 90%, 80%, 70% e infine 60%; le finestre si tolgono solo all'ultimo passo.
- **Ponti e junction view:** `deckGeom` disegna il piano con i colori della strada, oppure del percorso se ci passi. I bordi hanno il colore del contorno strada, lo spessore è sottile e i piloni sono cilindri snelli. La larghezza è quella della linea del percorso (`deckW`). Il 3D completo si disegna solo entro 300 m dal percorso.
- **Alberi:** un solo modello con chioma a uovo morbida verde acqua (`t3Geoms` restituisce `{tree}`).
  - Stanno in una fascia da 40 a 150 m dal percorso, con densità 1,5×.
  - Sono più grandi man mano che ci si allontana dal percorso.
- **Camera:**
  - zoom 19,5, pitch 66, fov 42;
  - in svolta: vista verticale e zoom out (`MAN_PITCH=0`, `MAN_ZOOM_OUT=1.8`);
  - raggio edifici `NAV_R=1800`.
- **Altro:**
  - tunnel, con overlay di stile C;
  - acqua animata;
  - ricerca indirizzi con Photon e Nominatim come alternativa;
  - pillola con la via attuale;
  - pulsanti su due file;
  - indicatore prestazioni (`#perfbtn`).

## Regole di lavoro
- Dopo ogni modifica, controllare la sintassi: estrarre l'ultimo `<script>` in un file .js e lanciare `node --check`.
- Non inserire commenti `//` dentro codice scritto su una sola riga, perché rompono il codice.
- Per le scelte grafiche, preparare prima delle anteprime da confrontare.

## Tema 2: da fare
- Definire con Andrea lo stile del nuovo tema grafico e applicarlo solo a `tema2/index.html`.
