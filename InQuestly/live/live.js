/* Bulle oder Bär live – Ablauf: Einrichten, Runde mit Abstimmung, Auflösung, Ende.
   Keine Dateien oder Skripte von Dritten, kein Tracking. Die einzige Verbindung nach außen ist der Twitch-Chat (chat.js),
   und die öffnest du selbst mit „Verbinden“ oder „Start“.
   Adresse: ?kanal=<twitch> ?runden=5|10|15 ?zeit=15|20|30 ?p=<partner-code> ?start=1 (startet sofort) */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const bewegung = matchMedia('(prefers-reduced-motion: reduce)');
  const ruhig = () => bewegung.matches;
  const NS = 'http://www.w3.org/2000/svg', NB = '\u00a0';

  /* ---------- Bühne: 1920 × 1080, passt sich jedem Fenster an ---------- */
  const buehne = $('#buehne');
  const passen = () => buehne.style.setProperty('--s', String(Math.min(innerWidth / 1920, innerHeight / 1080)));
  addEventListener('resize', passen); passen();

  /* ---------- Einstellungen, auch aus der Adresse ---------- */
  const adresse = new URLSearchParams(location.search);
  const ganzzahl = (v, min, max) => { if (v == null || v === '') return null; const n = Number.parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };
  const RUNDEN = [5, 10, 15], ZEITEN = [15, 20, 30];
  const partner = (() => { const p = String(adresse.get('p') || '').trim().toLowerCase(); return /^[a-z0-9-]{2,30}$/.test(p) ? p : ''; })();
  const APP_URL = 'https://fotiadisapps.de/InQuestly/?ct=' + (partner || 'live');
  const kanalRoh = adresse.get('kanal') || '';
  const einst = {
    modus: 'twitch',
    kanal: LiveChat.kanalAus(kanalRoh),
    runden: ganzzahl(adresse.get('runden'), 3, 20) || 10,
    zeit: ganzzahl(adresse.get('zeit'), 10, 120) || 20
  };
  const direkt = adresse.get('start') === '1';
  if (direkt && !kanalRoh) einst.modus = 'manuell';
  let festerStart = ganzzahl(adresse.get('seed'), 1, 2147483646);   // gleiche Rundenfolge, z. B. für mehrere Klassen

  /* ---------- Zahlen und Daten auf Deutsch ---------- */
  const betrag = v => Math.abs(v).toFixed(1).replace('.', ',') + NB + '%';
  const prozent = v => { const t = Math.abs(v).toFixed(1); return (Number(t) === 0 ? '' : v > 0 ? '+' : '−') + t.replace('.', ',') + NB + '%'; };
  const datum = iso => { const [j, m, t] = iso.split('-'); return `${t}.${m}.${j}`; };
  const stimmenWort = n => n === 1 ? 'Stimme' : 'Stimmen';
  const SEITE = { bulle: 'Bulle', baer: 'Bär' };

  /* ---------- QR-Code zur App-Seite (Kennung ct für die Store-Statistik, kein Tracking) ---------- */
  function qrZeichnen(feld, px) {
    feld.textContent = '';
    if (window.QRCode) {
      try {
        new QRCode(feld, { text: APP_URL, width: px, height: px, colorDark: '#20184A', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
        feld.removeAttribute('title');
        for (const b of feld.querySelectorAll('img')) b.alt = '';
        return;
      } catch (e) { /* unten Ersatztext */ }
    }
    const p = document.createElement('p'); p.className = 'qr-ersatz'; p.textContent = 'fotiadisapps.de/InQuestly'; feld.append(p);
  }
  qrZeichnen($('#qr-klein'), 256);
  qrZeichnen($('#qr-gross'), 808);

  /* ---------- Chart: sichtbarer Teil, verdecktes Ende, Aufdecken mit mitlaufender Skala ---------- */
  const Chart = (() => {
    const svg = $('#chart'), W = 1184, H = 640, PT = 18, PH = 492, VT = 540, VH = 88, PL = 8, PR = 8;
    let d = null, slot = 0, breite = 0, teile = [], basis = null, jetzt = null, vmax = 1, gezeigt = 0, teil = 0, laeuft = 0, abschluss = null;
    let linienDaten = [], pilleKiste = null;
    let gZone, gVol, gKerzen, gLinien, gMarke, startLinie;
    const knoten = (name, attr, eltern) => { const e = document.createElementNS(NS, name); for (const k in attr) e.setAttribute(k, attr[k]); if (eltern) eltern.append(e); return e; };
    const setz = (e, k, v) => e.setAttribute(k, v);
    const r1 = v => Math.round(v * 10) / 10;
    const X = i => PL + slot * (i + 0.5);
    const Y = p => PT + (jetzt.hi - p) / (jetzt.hi - jetzt.lo) * PH;

    function laden(daten) {
      if (laeuft) cancelAnimationFrame(laeuft);
      laeuft = 0; abschluss = null; d = daten; linienDaten = []; pilleKiste = null;
      svg.textContent = ''; svg.classList.remove('offen', 'neu');
      const n = d.N + d.M; slot = (W - PL - PR) / n; breite = Math.max(3, slot * 0.62);
      const clip = knoten('clipPath', { id: 'preisfeld' }, knoten('defs', {}, svg));
      knoten('rect', { x: 0, y: PT - 8, width: W, height: PH + 16 }, clip);
      const gitter = knoten('g', { class: 'gitter' }, svg);
      for (let k = 0; k <= 4; k++) { const y = PT + PH * k / 4; knoten('line', { x1: PL, x2: W - PR, y1: y, y2: y }, gitter); }
      knoten('line', { x1: PL, x2: W - PR, y1: VT + VH, y2: VT + VH, class: 'grundlinie' }, gitter);
      // Die Skala hängt nur am sichtbaren Teil: Freiraum oben oder unten verrät nichts über das Ende
      let lo = Infinity, hi = -Infinity, vm = 0;
      for (let i = 0; i < d.N; i++) { const k = d.kerzen[i]; lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); vm = Math.max(vm, k.v); }
      const rand = (hi - lo) * 0.14;
      vmax = vm || 1;
      basis = { lo: lo - rand, hi: hi + rand, v: vmax }; jetzt = { ...basis };
      // Verdeckter Bereich: Fragezeichen und Hinweis dort, wo die gepunktete Linie des letzten Schlusskurses nicht durchläuft
      gZone = knoten('g', { class: 'zone' }, svg);
      const zx = X(d.N) - slot / 2 + 4, zb = W - zx - 2, ys = Y(d.kerzen[d.N - 1].c), block = 250;
      const oben = [12, ys - 22], unten = [ys + 22, H - 12], feld = unten[1] - unten[0] >= oben[1] - oben[0] ? unten : oben;
      const top = Math.max(feld[0], Math.min(feld[1] - block, (feld[0] + feld[1]) / 2 - block / 2));
      knoten('rect', { x: r1(zx), y: 2, width: r1(zb), height: H - 4, rx: 26, class: 'zone-feld' }, gZone);
      knoten('text', { x: r1(zx + zb / 2), y: r1(top + 176), 'text-anchor': 'middle', class: 'zone-frage' }, gZone).textContent = '?';
      knoten('text', { x: r1(zx + zb / 2), y: r1(top + 238), 'text-anchor': 'middle', class: 'zone-text' }, gZone).textContent = d.M + ' ' + (d.tage || 'Handelstage');
      startLinie = knoten('line', { class: 'start-linie' }, svg);
      gVol = knoten('g', { class: 'vol' }, svg);
      gKerzen = knoten('g', { class: 'kerzen' }, svg);
      gLinien = knoten('g', { class: 'linien', 'clip-path': 'url(#preisfeld)' }, svg);
      gMarke = knoten('g', { class: 'marke' }, svg);
      teile = d.kerzen.map(k => {
        const g = knoten('g', { class: 'k ' + (k.c >= k.o ? 'auf' : 'ab') }, gKerzen);
        return { g, docht: knoten('line', { class: 'docht' }, g), koerper: knoten('rect', { class: 'koerper', rx: 1.5 }, g), vol: knoten('rect', { rx: 1.5 }, gVol) };
      });
      gezeigt = d.N; teil = 0; zeichnen();
      if (!ruhig()) { void svg.getBoundingClientRect(); svg.classList.add('neu'); }
    }

    function zeichnen() {
      for (let i = 0; i < teile.length; i++) {
        const t = teile[i], k = d.kerzen[i], f = i < gezeigt ? 1 : i === gezeigt ? teil : 0;
        if (f <= 0) { setz(t.g, 'display', 'none'); setz(t.vol, 'display', 'none'); continue; }
        t.g.removeAttribute('display'); t.vol.removeAttribute('display');
        // Eine neue Kerze wächst aus ihrem Eröffnungskurs heraus
        const c = k.o + (k.c - k.o) * f, h = k.o + (k.h - k.o) * f, l = k.o + (k.l - k.o) * f, x = r1(X(i));
        const yo = Y(k.o), yc = Y(c), hoehe = Math.max(2.4, Math.abs(yo - yc)), mitte = (yo + yc) / 2;
        setz(t.docht, 'x1', x); setz(t.docht, 'x2', x); setz(t.docht, 'y1', r1(Y(h))); setz(t.docht, 'y2', r1(Y(l)));
        setz(t.koerper, 'x', r1(x - breite / 2)); setz(t.koerper, 'y', r1(mitte - hoehe / 2)); setz(t.koerper, 'width', r1(breite)); setz(t.koerper, 'height', r1(hoehe));
        const vh = Math.max(2, Math.min(1, k.v / (jetzt.v / 0.8)) * VH * f);
        setz(t.vol, 'x', r1(x - breite / 2)); setz(t.vol, 'y', r1(VT + VH - vh)); setz(t.vol, 'width', r1(breite)); setz(t.vol, 'height', r1(vh));
      }
      const ys = r1(Y(d.kerzen[d.N - 1].c));
      setz(startLinie, 'x1', r1(X(d.N - 1))); setz(startLinie, 'x2', W - PR - 8); setz(startLinie, 'y1', ys); setz(startLinie, 'y2', ys);
    }

    /* Ziel der Skala: alles Gezeigte passt hinein. Volumen höchstens bis zum Dreifachen des sichtbaren Maximums, darüber volle Höhe. */
    function zielBereich(g, t) {
      let lo = Infinity, hi = -Infinity, v = 0;
      const bis = Math.min(d.kerzen.length, g + (t > 0 ? 1 : 0));
      for (let i = 0; i < bis; i++) {
        const k = d.kerzen[i], f = i < g ? 1 : t;
        lo = Math.min(lo, k.o + (k.l - k.o) * f); hi = Math.max(hi, k.o + (k.h - k.o) * f); v = Math.max(v, k.v * f);
      }
      const rand = (hi - lo) * 0.08;
      return { lo: Math.min(basis.lo, lo - rand), hi: Math.max(basis.hi, hi + rand), v: Math.min(Math.max(basis.v, v), basis.v * 3) };
    }

    /* Die verdeckten Kerzen erscheinen nacheinander (etwa 1,5 s). Läuft der Kurs aus dem Bild, zoomt die Skala weich mit. */
    function aufdecken(dauer = 1500) {
      return new Promise(fertig => {
        svg.classList.add('offen');
        let notfall = 0;
        const ende = () => {
          if (laeuft) cancelAnimationFrame(laeuft);
          clearTimeout(notfall);
          laeuft = 0; abschluss = null;
          gezeigt = d.N + d.M; teil = 0; jetzt = zielBereich(gezeigt, 0); zeichnen();
          fertig();
        };
        if (ruhig()) { ende(); return; }
        abschluss = ende;
        notfall = setTimeout(ende, dauer + 1500);   // falls der Browser keine Bilder zeichnet (Tab im Hintergrund)
        const t0 = performance.now(); let zuletzt = t0;
        const schritt = t => {
          const p = Math.min(1, (t - t0) / dauer), pos = p * d.M;
          gezeigt = d.N + Math.floor(pos); teil = pos - Math.floor(pos);
          if (p >= 1) { gezeigt = d.N + d.M; teil = 0; }
          const z = zielBereich(gezeigt, teil), a = 1 - Math.exp(-(t - zuletzt) / 110);
          zuletzt = t;
          jetzt = { lo: jetzt.lo + (z.lo - jetzt.lo) * a, hi: jetzt.hi + (z.hi - jetzt.hi) * a, v: jetzt.v + (z.v - jetzt.v) * a };
          zeichnen();
          const nah = Math.abs(z.lo - jetzt.lo) + Math.abs(z.hi - jetzt.hi) < (z.hi - z.lo) * 0.003;
          if (p < 1 || !nah) laeuft = requestAnimationFrame(schritt); else ende();
        };
        laeuft = requestAnimationFrame(schritt);
      });
    }
    const abkuerzen = () => { if (abschluss) abschluss(); };

    function linienZeigen(linien) {
      gLinien.textContent = ''; linienDaten = linien || [];
      for (const l of linien || []) knoten('line', { x1: r1(X(l.x1)), y1: r1(Y(l.y1)), x2: r1(X(l.x2)), y2: r1(Y(l.y2)) }, gLinien);
      if (ruhig()) gLinien.classList.add('an'); else requestAnimationFrame(() => requestAnimationFrame(() => gLinien.classList.add('an')));
    }

    function pilleZeigen(text, auf) {
      gMarke.textContent = '';
      const n = d.kerzen.length, g = knoten('g', { class: 'pille ' + (auf ? 'auf' : 'ab') }, gMarke);
      const hoehe = 62, rect = knoten('rect', { rx: 31, height: hoehe }, g), txt = knoten('text', { 'text-anchor': 'middle' }, g);
      txt.textContent = text;
      let w = text.length * 23 + 48;
      try { w = Math.ceil(txt.getComputedTextLength()) + 50; } catch (e) { /* Schätzung */ }
      // Über oder unter den Kerzen, über denen die Pille steht; wenn oben (unten) kein Platz ist, auf die andere Seite
      const x = W - PR - w - 6, i0 = Math.max(0, Math.floor((x - PL) / slot) - 1);
      let hoch = -Infinity, tief = Infinity;
      for (let i = i0; i < n; i++) { hoch = Math.max(hoch, d.kerzen[i].h); tief = Math.min(tief, d.kerzen[i].l); }
      const ueber = Y(hoch) - 22 - hoehe, unter = Y(tief) + 22, passtUeber = ueber >= PT - 8, passtUnter = unter + hoehe <= PT + PH + 8;
      let y = auf ? (passtUeber ? ueber : passtUnter ? unter : null) : (passtUnter ? unter : passtUeber ? ueber : null);
      if (y === null) y = Y(hoch) - PT > PT + PH - Y(tief) ? PT : PT + PH - hoehe;
      y = Math.max(PT - 8, Math.min(PT + PH + 8 - hoehe, y));
      setz(rect, 'x', r1(x)); setz(rect, 'y', r1(y)); setz(rect, 'width', w);
      pilleKiste = [x - 10, y - 10, x + w + 10, y + hoehe + 10, 1];
      setz(txt, 'x', r1(x + w / 2)); setz(txt, 'y', r1(y + 44));
      knoten('circle', { cx: r1(X(n - 1)), cy: r1(Y(d.kerzen[n - 1].c)), r: 9 }, g);
    }

    /* Platz für den Stempel (w × h, um 7° gedreht): links vom aufgedeckten Teil, dort wo er die wenigsten Kerzen,
       Linien und Volumenbalken verdeckt. Reicht der Platz nicht, wird er etwas kleiner. Ergebnis: Mitte cx, cy und Größe g. */
    function stempelOrt(w, h) {
      const n = d.kerzen.length, rechts = X(d.N) - slot / 2 - 8, kisten = [];
      for (let i = 0; i < n; i++) {
        const k = d.kerzen[i], x = X(i), vh = Math.max(2, Math.min(1, k.v / (jetzt.v / 0.8)) * VH);
        kisten.push([x - breite / 2 - 8, Y(k.h) - 10, x + breite / 2 + 8, Y(k.l) + 10, 1]);
        kisten.push([x - breite / 2, VT + VH - vh, x + breite / 2, VT + VH, 0.15]);
      }
      for (const l of linienDaten) for (let t = 0; t <= 1.0001; t += 0.05) {
        const x = X(l.x1 + (l.x2 - l.x1) * t), y = Y(l.y1 + (l.y2 - l.y1) * t);
        kisten.push([x - 7, y - 7, x + 7, y + 7, 1]);
      }
      if (pilleKiste) kisten.push(pilleKiste);
      const c = Math.cos(7 * Math.PI / 180), s = Math.sin(7 * Math.PI / 180);
      let bester = null;
      for (const g of [1, 0.88, 0.76]) {
        const hw = (w * c + h * s) * g / 2, hh = (w * s + h * c) * g / 2;
        const xMin = hw + 12, xMax = Math.max(xMin, rechts - hw), yMin = hh + 10, yMax = Math.max(yMin, H - hh - 10);
        for (let cx = xMin; cx <= xMax + 0.1; cx += 12) for (let cy = yMin; cy <= yMax + 0.1; cy += 12) {
          let f = 0;
          for (const [a, b, e, u, gw] of kisten) {
            const ox = Math.min(e, cx + hw) - Math.max(a, cx - hw); if (ox <= 0) continue;
            const oy = Math.min(u, cy + hh) - Math.max(b, cy - hh); if (oy > 0) f += ox * oy * gw;
          }
          const anteil = f / (4 * hw * hh), wert = anteil + (1 - g) * 0.25 + (cx - xMin) * 1e-6;
          if (!bester || wert < bester.wert) bester = { cx, cy, g, wert, anteil };
        }
        if (bester.anteil < 0.05) break;
      }
      return bester;
    }

    return { laden, aufdecken, abkuerzen, linienZeigen, pilleZeigen, stempelOrt, get laeuft() { return !!abschluss; } };
  })();

  /* ---------- Zustand ---------- */
  const zustand = { ansicht: 'einrichten', phase: '', spiel: null };
  let chat = null, chatInfo = { zustand: 'aus', kanal: '' };
  let stimmen = new Map(), zaehler = { bulle: 0, baer: 0 }, verlauf = [];
  let uhrTakt = 0, endeUm = 0, sperrTimer = 0, fertigSeit = 0, zeichnenGeplant = false;

  function ansichtZeigen(name) {
    zustand.ansicht = name;
    for (const a of ['einrichten', 'runde', 'ende']) $('#' + a).hidden = a !== name;
    $('#recht').hidden = name !== 'einrichten';
    const fokus = document.activeElement;
    if (fokus && fokus !== document.body && fokus.closest && fokus.closest('[hidden]')) fokus.blur();
  }

  /* ---------- Einrichten ---------- */
  const formular = $('#formular'), kanalFeld = $('#kanal'), setupStatus = $('#setup-status'), obsFeld = $('#obs-link');
  kanalFeld.value = kanalRoh;

  function chipsBauen(feld, name, werte, aktuell, einheit) {
    const liste = [...new Set([...werte, aktuell])].sort((a, b) => a - b), reihe = document.createElement('div');
    reihe.className = 'chip-reihe';
    for (const w of liste) {
      const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
      l.className = 'chip'; i.type = 'radio'; i.name = name; i.value = String(w); i.checked = w === aktuell; i.setAttribute('aria-label', `${w} ${einheit}`);
      s.textContent = String(w); l.append(i, s); reihe.append(l);
    }
    feld.append(reihe);
  }
  chipsBauen($('#chips-runden'), 'runden', RUNDEN, einst.runden, 'Runden');
  chipsBauen($('#chips-zeit'), 'zeit', ZEITEN, einst.zeit, 'Sekunden');

  function modusSetzen(m) {
    einst.modus = m;
    for (const o of $$('.option')) { const an = o.dataset.modus === m; o.classList.toggle('an', an); $('input[name="modus"]', o).checked = an; }
    obsAktualisieren();
  }
  for (const o of $$('.option')) o.addEventListener('click', e => {
    if (einst.modus === o.dataset.modus) return;
    modusSetzen(o.dataset.modus);
    if (o.dataset.modus === 'twitch' && !e.target.closest('input, button')) kanalFeld.focus();
  });
  for (const r of $$('input[name="modus"]')) r.addEventListener('change', () => { if (r.checked) modusSetzen(r.value); });
  kanalFeld.addEventListener('focus', () => { if (einst.modus !== 'twitch') modusSetzen('twitch'); });
  kanalFeld.addEventListener('input', () => { einst.kanal = LiveChat.kanalAus(kanalFeld.value); obsAktualisieren(); });
  kanalFeld.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); verbindenKlick(); } });
  formular.addEventListener('change', e => {
    if (e.target.name === 'runden') einst.runden = Number(e.target.value);
    if (e.target.name === 'zeit') einst.zeit = Number(e.target.value);
    obsAktualisieren();
  });

  function obsAktualisieren() {
    const p = new URLSearchParams();
    if (einst.modus === 'twitch' && einst.kanal) p.set('kanal', einst.kanal);
    if (einst.runden !== 10) p.set('runden', String(einst.runden));
    if (einst.zeit !== 20) p.set('zeit', String(einst.zeit));
    if (partner) p.set('p', partner);
    p.set('start', '1');
    const basis = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : 'https://fotiadisapps.de/InQuestly/live/';
    obsFeld.value = basis + '?' + p.toString();
  }
  $('#kopieren').addEventListener('click', async () => {
    const knopf = $('#kopieren');
    let ok = false;
    try { await navigator.clipboard.writeText(obsFeld.value); ok = true; } catch (e) { obsFeld.focus(); obsFeld.select(); }
    knopf.textContent = ok ? 'Kopiert' : 'Markiert';
    setTimeout(() => { knopf.textContent = 'Kopieren'; }, 1800);
  });

  function setupMelden(z, text) { setupStatus.dataset.zustand = z; setupStatus.textContent = text; }
  function setupStatusZeigen(letzte) {
    const { zustand: z, kanal: k, sekunden } = chatInfo, kn = '#' + k;
    if (z === 'aus') { setupMelden('', ''); return; }
    setupMelden(z,
      z === 'verbinde' ? `Verbinde mit ${kn} …`
      : z === 'verbunden' ? (letzte ? `Verbunden mit ${kn}. ${letzte.name} sagt ${SEITE[letzte.stimme]}.` : `Verbunden mit ${kn}. Schreib zum Test !bulle in deinen Chat.`)
      : z === 'wartet' ? `Noch keine Antwort von ${kn}. Stimmt der Name?`
      : z === 'getrennt' ? `Verbindung weg. Neuer Versuch in ${sekunden} s.`
      : z === 'fehlt' ? `Den Kanal ${kn} gibt es nicht, oder er ist gesperrt.` : '');
  }

  function verbindenKlick() {
    if (einst.modus !== 'twitch') modusSetzen('twitch');
    const k = LiveChat.kanalAus(kanalFeld.value);
    if (!k) {
      setupMelden('fehler', kanalFeld.value.trim() ? 'Diesen Kanalnamen gibt es so nicht. Erlaubt sind Buchstaben, Ziffern und _.' : 'Gib zuerst den Namen deines Twitch-Kanals ein.');
      if (zustand.ansicht === 'einrichten') kanalFeld.focus();
      return false;
    }
    einst.kanal = k; obsAktualisieren();
    if (!(chat && chat.kanal === k && chatInfo.zustand !== 'fehlt')) {
      if (chat) chat.trennen();
      chatInfo = { zustand: 'verbinde', kanal: k };
      chat = LiveChat.verbinden(k, { zustand: chatZustand, nachricht: chatNachricht });
    }
    return true;
  }
  $('#verbinden').addEventListener('click', verbindenKlick);

  function chatZustand(z, info) {
    chatInfo = { zustand: z, kanal: info.kanal, sekunden: info.sekunden };
    setupStatusZeigen(); quelleZeigen();
  }

  formular.addEventListener('submit', e => { e.preventDefault(); starten(); });
  function starten() {
    if (einst.modus === 'twitch') { if (!verbindenKlick()) return; }
    else if (chat) { chat.trennen(); chat = null; chatInfo = { zustand: 'aus', kanal: '' }; setupStatusZeigen(); }
    spielStarten();
  }

  /* ---------- Spiel ---------- */
  function mischen(liste, r) { const a = [...liste]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* Muster und Markt-Momente im Wechsel, gemischt, ohne Wiederholung in einem Spiel */
  function rundenPlan(anzahl, r, start) {
    const muster = mischen(Muster.SZENEN, r), faelle = mischen(FAELLE, r), ticker = mischen(Muster.TICKER, r), marktZuerst = r() < 0.5, plan = [];
    let a = 0, b = 0;
    for (let k = 0; k < anzahl; k++) {
      let markt = (k % 2 === 0) === marktZuerst;
      if (markt && b >= faelle.length) markt = false;
      if (!markt && a >= muster.length) markt = true;
      if (markt && b < faelle.length) {
        const f = faelle[b++], kerzen = f.k.map(([o, h, l, c, v]) => ({ o, h, l, c, v }));
        plan.push({ art: 'markt', fall: f, daten: { kerzen, N: kerzen.length - 20, M: 20, tage: /-USD$/.test(f.sym) ? 'Tage' : 'Handelstage' }, richtig: f.pct > 0 ? 'bulle' : 'baer' });
      } else if (a < muster.length) {
        const s = muster[a], daten = Muster.erzeugen(s, (start + (k + 1) * 2654435761) >>> 0);
        daten.ticker = ticker[a++ % ticker.length];   // jeder Fantasiename nur einmal pro Spiel
        plan.push({ art: 'muster', szene: s, daten, richtig: daten.auf ? 'bulle' : 'baer' });
      }
    }
    return plan;
  }

  function spielStarten() {
    const start = festerStart || (Math.floor(Math.random() * 2147483645) + 1);
    festerStart = null;
    zustand.spiel = { start, modus: einst.modus, zeit: einst.zeit, runden: rundenPlan(einst.runden, Muster.zufall(start), start), i: 0, ergebnisse: [], rangliste: new Map() };
    const manuell = einst.modus === 'manuell';
    $('#bestenliste').hidden = manuell; $('#zaehlen').hidden = !manuell;
    ansichtZeigen('runde');
    rundeStarten();
  }

  const UMFANG = 427.26;
  function uhrText(status, sub) { $('#uhr-status').textContent = status; $('#uhr-sub').textContent = sub; }
  function uhrZahl(text, lang) { const z = $('#uhr-zahl'); z.textContent = text; z.classList.toggle('lang', !!lang); }

  function rundeStarten() {
    const s = zustand.spiel, r = s.runden[s.i], markt = r.art === 'markt', manuell = s.modus === 'manuell';
    clearInterval(uhrTakt); clearTimeout(sperrTimer);
    zustand.phase = 'abstimmung';
    stimmen = new Map(); zaehler = { bulle: 0, baer: 0 }; verlauf = [];
    $('#tafel-titel').textContent = markt ? 'Markt-Chart' : r.daten.ticker;
    $('#tafel-info').textContent = markt ? 'Name verborgen' : 'Übungschart';
    $('#tafel-rechts').textContent = 'Tageschart';
    Chart.laden(r.daten);
    $('#chart').setAttribute('aria-label', `${markt ? 'Markt-Chart' : 'Übungschart'} mit ${r.daten.N} Tageskerzen, die nächsten ${r.daten.M} sind verdeckt.`);
    const st = $('#stempel'); st.hidden = true; st.className = 'stempel';
    $('#frage-block').hidden = false; $('#aufloesung').hidden = true;
    const anl = $('#anleitung'); anl.classList.remove('erklaerung');
    anl.textContent = manuell ? 'Stimmt ab: Bulle oder Bär?' : 'Schreib !bulle oder !bär in den Chat.';
    $('#aktion-text').textContent = 'Auflösen';
    $('#runde-zahl').textContent = `Runde ${s.i + 1} von ${s.runden.length}`;
    for (const z of $$('.seite')) z.classList.remove('gewinner', 'verlierer');
    for (const k of $$('.zaehl')) k.disabled = false;
    $('#uhr').className = 'uhr';
    uhrText('Abstimmung läuft', manuell ? '→ Bulle, ← Bär' : '!bulle oder !bär');
    endeUm = performance.now() + s.zeit * 1000;
    uhrTakt = setInterval(ticken, 100); ticken();
    stimmenZeichnen(); ranglisteZeichnen(false);
  }

  function ticken() {
    if (zustand.phase !== 'abstimmung') return;
    const gesamt = zustand.spiel.zeit * 1000, rest = Math.max(0, endeUm - performance.now()), sek = Math.ceil(rest / 1000);
    $('#uhr-lauf').style.strokeDashoffset = String(UMFANG * (1 - rest / gesamt));
    if ($('#uhr-zahl').textContent !== String(sek)) uhrZahl(String(sek));
    $('#uhr').classList.toggle('knapp', sek <= 5);
    if (rest <= 0) sperren();
  }

  function sperren() {
    if (zustand.phase !== 'abstimmung') return;
    clearInterval(uhrTakt); zustand.phase = 'zu';
    for (const k of $$('.zaehl')) k.disabled = true;
    $('#uhr').className = 'uhr zu';
    $('#uhr-lauf').style.strokeDashoffset = '0';
    uhrText('Abstimmung zu', 'Gleich kommt die Auflösung');
    $('#anleitung').textContent = 'Abstimmung geschlossen.';
    stimmenZeichnen();
    sperrTimer = setTimeout(aufloesen, ruhig() ? 250 : 750);
  }

  function auswerten(r) {
    const { bulle, baer } = zaehler, gesamt = bulle + baer, richtigAnz = r.richtig === 'bulle' ? bulle : baer;
    const mehrheit = bulle > baer ? 'bulle' : baer > bulle ? 'baer' : null;
    return { art: r.art, richtig: r.richtig, bulle, baer, gesamt, anteil: gesamt ? richtigAnz / gesamt : null, mehrheit, chatRichtig: mehrheit ? mehrheit === r.richtig : null };
  }

  async function aufloesen() {
    if (zustand.phase !== 'zu') return;
    clearTimeout(sperrTimer);
    zustand.phase = 'aufdecken';
    const s = zustand.spiel, r = s.runden[s.i], markt = r.art === 'markt';
    $('#aktion-text').textContent = s.i + 1 < s.runden.length ? 'Nächste Runde' : 'Zum Ergebnis';
    await Chart.aufdecken(1500);
    if (zustand.spiel !== s || zustand.ansicht !== 'runde' || zustand.phase !== 'aufdecken') return;
    const e = auswerten(r);
    s.ergebnisse.push(e);

    const anl = $('#anleitung');
    if (markt) {
      const f = r.fall;
      Chart.pilleZeigen(prozent(f.pct), f.pct > 0);
      $('#tafel-titel').textContent = f.name;
      $('#tafel-info').textContent = `${datum(f.von)} bis ${datum(f.bis)}`;
      $('#tafel-rechts').textContent = 'Verlauf nachgebildet';
      $('#aufl-name').textContent = f.ereignis; $('#aufl-chip').hidden = true;
      anl.textContent = `Nach dem ${datum(f.stichtag)} ${f.pct > 0 ? 'stieg' : 'fiel'} der Kurs in 20 ${/-USD$/.test(f.sym) ? 'Tagen' : 'Handelstagen'} um ${betrag(f.pct)}.`;
    } else {
      Chart.linienZeigen(r.daten.linien);
      $('#aufl-name').textContent = r.szene.name; $('#aufl-chip').hidden = !r.szene.falle;
      anl.textContent = r.szene.warum;
    }
    anl.classList.add('erklaerung');
    $('#frage-block').hidden = true;
    const au = $('#aufloesung'); au.hidden = false;
    if (!ruhig()) { au.style.animation = 'none'; void au.offsetWidth; au.style.animation = ''; }
    $('#chart').setAttribute('aria-label', `Chart aufgedeckt: Der Kurs ${r.richtig === 'bulle' ? 'stieg' : 'fiel'}.`);

    for (const z of $$('.seite')) { const g = z.dataset.seite === r.richtig; z.classList.toggle('gewinner', g); z.classList.toggle('verlierer', !g); }
    const wer = s.modus === 'twitch' ? 'Der Chat' : 'Die Mehrheit';
    if (!e.gesamt) { $('#uhr').className = 'uhr offen'; uhrZahl('–'); uhrText('Keine Stimmen', 'keine Mehrheit'); }
    else {
      $('#uhr').className = 'uhr ' + (e.chatRichtig === true ? 'gut' : e.chatRichtig === false ? 'schlecht' : 'offen');
      uhrZahl(Math.round(e.anteil * 100) + NB + '%', true);
      uhrText('lagen richtig', e.chatRichtig === true ? `${wer} hatte recht.` : e.chatRichtig === false ? `${wer} lag daneben.` : 'Gleichstand, keine Mehrheit.');
    }
    stempeln(r.richtig);
    if (s.modus === 'twitch') { ranglisteAktualisieren(r); ranglisteZeichnen(true); }
    zustand.phase = 'fertig'; fertigSeit = performance.now();
  }

  function stempeln(seite) {
    const st = $('#stempel'), tafel = $('#tafel');
    $('#stempel-wort').textContent = SEITE[seite];
    st.dataset.seite = seite;
    st.className = 'stempel';
    st.style.setProperty('--g', '1'); st.style.visibility = 'hidden'; st.hidden = false;
    const w = st.offsetWidth, h = st.offsetHeight, ort = Chart.stempelOrt(w, h);
    st.style.left = Math.round(ort.cx - w / 2) + 'px'; st.style.top = Math.round(ort.cy - h / 2) + 'px';
    st.style.setProperty('--g', String(ort.g)); st.style.visibility = '';
    if (ruhig()) return;
    void st.offsetWidth; st.classList.add('knall');
    tafel.classList.remove('ruck');
    setTimeout(() => { void tafel.offsetWidth; tafel.classList.add('ruck'); }, 290);
  }

  function leertaste() {
    if (zustand.ansicht !== 'runde') return;
    if (zustand.phase === 'abstimmung') sperren();
    else if (zustand.phase === 'zu') aufloesen();
    else if (zustand.phase === 'aufdecken') Chart.abkuerzen();
    else if (zustand.phase === 'fertig' && performance.now() - fertigSeit > 350) weiter();
  }
  function weiter() {
    const s = zustand.spiel;
    s.i++;
    if (s.i >= s.runden.length) spielEnde(); else rundeStarten();
  }
  $('#aktion').addEventListener('click', leertaste);

  /* ---------- Stimmen ---------- */
  function chatNachricht(d) {
    if (!d.stimme) return;
    if (zustand.ansicht === 'einrichten') { if (chatInfo.zustand === 'verbunden') setupStatusZeigen({ name: d.name, stimme: d.stimme }); return; }
    if (zustand.ansicht !== 'runde' || zustand.phase !== 'abstimmung' || !zustand.spiel || zustand.spiel.modus !== 'twitch') return;
    const alt = stimmen.get(d.id);
    if (alt) { alt.name = d.name; if (alt.stimme === d.stimme) return; zaehler[alt.stimme]--; }
    stimmen.set(d.id, { stimme: d.stimme, name: d.name });   // eine Stimme pro Person, die letzte vor dem Schluss zählt
    zaehler[d.stimme]++;
    zeichnenPlanen();
  }
  function zeichnenPlanen() {          // bei vielen Stimmen höchstens etwa 15 Mal pro Sekunde neu zeichnen
    if (zeichnenGeplant) return;
    zeichnenGeplant = true;
    setTimeout(() => { zeichnenGeplant = false; stimmenZeichnen(); }, 66);
  }
  function stimmenZeichnen() {
    const g = zaehler.bulle + zaehler.baer, a = g ? Math.round(zaehler.bulle / g * 100) : 0, anteil = { bulle: a, baer: 100 - a };
    for (const seite of ['bulle', 'baer']) {
      $('#anzahl-' + seite).textContent = String(zaehler[seite]);
      $('#anteil-' + seite).textContent = g ? anteil[seite] + NB + '%' : '–';
      $('#balken-' + seite).style.width = (g ? zaehler[seite] / g * 100 : 0).toFixed(2) + '%';
    }
    quelleZeigen();
  }
  function quelleZeigen() {
    const el = $('#quelle');
    if (!zustand.spiel) return;
    const n = zaehler.bulle + zaehler.baer, { zustand: z, kanal: k, sekunden } = chatInfo;
    if (zustand.spiel.modus === 'manuell') { el.dataset.zustand = 'manuell'; el.textContent = `${n} ${stimmenWort(n)} gezählt`; return; }
    el.dataset.zustand = z;
    el.textContent = z === 'verbunden' ? `${n} ${stimmenWort(n)} aus #${k}`
      : z === 'verbinde' ? `Verbinde mit #${k} …`
      : z === 'wartet' ? `Warte auf #${k} …`
      : z === 'getrennt' ? `Chat getrennt, neuer Versuch in ${sekunden} s`
      : z === 'fehlt' ? `#${k} nicht gefunden` : `${n} ${stimmenWort(n)}`;
  }

  function zaehlen(seite, n) {
    if (zustand.ansicht !== 'runde' || zustand.phase !== 'abstimmung' || zustand.spiel.modus !== 'manuell') return;
    zaehler[seite] += n; verlauf.push([seite, n]);
    stimmenZeichnen();
    if (ruhig()) return;
    const k = $(`.zaehl[data-seite="${seite}"][data-n="${n}"]`);
    if (k) { k.classList.remove('puls'); void k.offsetWidth; k.classList.add('puls'); setTimeout(() => k.classList.remove('puls'), 130); }
  }
  function zuruecknehmen() {
    if (zustand.phase !== 'abstimmung') return;
    const l = verlauf.pop();
    if (!l) return;
    zaehler[l[0]] = Math.max(0, zaehler[l[0]] - l[1]);
    stimmenZeichnen();
  }
  for (const k of $$('.zaehl')) k.addEventListener('click', () => zaehlen(k.dataset.seite, Number(k.dataset.n)));

  /* ---------- Bestenliste ---------- */
  function ranglisteAktualisieren(r) {
    const rl = zustand.spiel.rangliste;
    for (const e of rl.values()) e.neu = false;
    for (const [id, st] of stimmen) {
      let e = rl.get(id);
      if (!e) { e = { name: st.name, richtig: 0, stimmen: 0, seit: rl.size, neu: false }; rl.set(id, e); }
      e.name = st.name; e.stimmen++;
      if (st.stimme === r.richtig) { e.richtig++; e.neu = true; }
    }
  }
  const top5 = () => [...zustand.spiel.rangliste.values()].filter(e => e.richtig > 0)
    .sort((a, b) => b.richtig - a.richtig || (a.stimmen - a.richtig) - (b.stimmen - b.richtig) || a.seit - b.seit).slice(0, 5);
  function listeFuellen(ol, leer, liste, plus) {
    ol.textContent = '';
    let platz = 0, vorher = null;
    liste.forEach((e, i) => {
      if (!vorher || vorher.richtig !== e.richtig || vorher.stimmen !== e.stimmen) platz = i + 1;
      vorher = e;
      const li = document.createElement('li'), p = document.createElement('span'), n = document.createElement('span'), z = document.createElement('span');
      p.className = 'platz'; p.textContent = String(platz);
      n.className = 'name'; n.textContent = e.name;
      z.className = 'punkte';
      if (plus && e.neu) { li.className = 'neu'; const pl = document.createElement('span'); pl.className = 'plus'; pl.textContent = '+1'; z.append(pl); }
      z.append(document.createTextNode(String(e.richtig)));
      li.append(p, n, z); ol.append(li);
    });
    leer.hidden = liste.length > 0;
  }
  function ranglisteZeichnen(plus) { if (zustand.spiel && zustand.spiel.modus === 'twitch') listeFuellen($('#liste'), $('#liste-leer'), top5(), plus); }

  /* ---------- Ende ---------- */
  function spielEnde() {
    clearInterval(uhrTakt); clearTimeout(sperrTimer);
    const s = zustand.spiel, n = s.ergebnisse.length, richtig = s.ergebnisse.filter(e => e.chatRichtig === true).length;
    zustand.phase = 'ende';
    $('#ende-titel').textContent = `${s.modus === 'twitch' ? 'Der Chat lag' : 'Ihr lagt'} ${richtig} von ${n} Mal richtig`;
    const streifen = $('#streifen');
    streifen.textContent = '';
    s.ergebnisse.forEach((e, i) => {
      const li = document.createElement('li'), svg = document.createElementNS(NS, 'svg'), pfad = document.createElementNS(NS, 'path'), txt = document.createElement('span');
      li.className = e.chatRichtig === true ? 'ja' : e.chatRichtig === false ? 'nein' : 'offen';
      svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
      pfad.setAttribute('d', e.chatRichtig === true ? 'M5 12.5l4.5 4.5L19 7.5' : e.chatRichtig === false ? 'M6.5 6.5l11 11M17.5 6.5l-11 11' : 'M6 12h12');
      txt.className = 'unsichtbar'; txt.textContent = `Runde ${i + 1}: ${e.chatRichtig === true ? 'richtig' : e.chatRichtig === false ? 'daneben' : 'keine Mehrheit'}`;
      svg.append(pfad); li.append(svg, txt); streifen.append(li);
    });
    if (s.modus === 'twitch') {
      listeFuellen($('#ende-top'), $('#ende-leer'), top5(), false);
      $('#ende-liste').hidden = false; $('#ende-summe').hidden = true;
    } else {
      const summe = s.ergebnisse.reduce((a, e) => a + e.gesamt, 0);
      $('#ende-summe').textContent = `${summe} ${stimmenWort(summe)} in ${n} Runden gezählt. Die Grundlagen zu jedem Muster gibt es gratis in der App.`;
      $('#ende-liste').hidden = true; $('#ende-summe').hidden = false;
    }
    ansichtZeigen('ende');
  }
  $('#nochmal').addEventListener('click', spielStarten);
  $('#zurueck').addEventListener('click', () => {
    clearInterval(uhrTakt); clearTimeout(sperrTimer);
    zustand.spiel = null; zustand.phase = '';
    ansichtZeigen('einrichten'); setupStatusZeigen();
  });

  /* ---------- Tasten: Leertaste schließt die Abstimmung oder geht weiter; ohne Chat zählen die Pfeile ---------- */
  const imFeld = t => t && t.closest && t.closest('input, textarea, select, [contenteditable="true"]');
  addEventListener('keydown', e => {
    if (zustand.ansicht !== 'runde' || e.metaKey || e.ctrlKey || e.altKey || imFeld(e.target)) return;
    if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!e.repeat) leertaste(); return; }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Backspace') return;
    e.preventDefault();
    if (e.repeat || !zustand.spiel || zustand.spiel.modus !== 'manuell') return;
    if (e.key === 'ArrowRight') zaehlen('bulle', e.shiftKey ? 10 : 1);
    else if (e.key === 'ArrowLeft') zaehlen('baer', e.shiftKey ? 10 : 1);
    else zuruecknehmen();
  });
  addEventListener('keyup', e => { if (zustand.ansicht === 'runde' && (e.code === 'Space' || e.key === ' ') && !imFeld(e.target)) e.preventDefault(); });

  /* ---------- Los ---------- */
  modusSetzen(einst.modus);
  if (direkt && kanalRoh && !einst.kanal) { ansichtZeigen('einrichten'); verbindenKlick(); }
  else if (direkt) starten();
  else ansichtZeigen('einrichten');

  /* Nur lesend, für Tests und Fehlersuche */
  window.BulleOderBaerLive = Object.freeze({
    get zustand() {
      const s = zustand.spiel, r = s && s.runden[s.i];
      return { ansicht: zustand.ansicht, phase: zustand.phase, runde: s ? s.i : -1, art: r ? r.art : '', richtig: r ? r.richtig : '', chat: chatInfo.zustand };
    },
    get plan() { return zustand.spiel ? zustand.spiel.runden.map(r => r.art === 'markt' ? `markt:${r.fall.sym}@${r.fall.stichtag}` : `muster:${r.szene.id}`) : []; },
    appAdresse: APP_URL
  });
})();
