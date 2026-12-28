/* Bulle oder Bär live – Übungscharts aus Mustern, im Browser erzeugt.
   Wie das Mini-Spiel „Bulle oder Bär?“ auf der Startseite: ein Gerippe aus Schlüsselpunkten plus Rauschen ergibt die sichtbaren
   Kerzen, ein zweites Gerippe den verdeckten Verlauf. Die Formen stammen aus den Mustern der App (js/content.js).
   Drei Szenen sind ehrliche Fehlausbrüche: Das Muster sieht aus wie immer und scheitert trotzdem.
   gerippe: [x 0…1 über die sichtbaren Kerzen, y 0…1 Preis]   weiter: [x 0…1 über die verdeckten Kerzen, y]   linien: Schlüsselpunkt-Paare
   Die Ticker sind erfunden. */
const Muster = (() => {
  'use strict';
  const SICHT = 60, VERDECKT = 20;
  const spiegel = pts => pts.map(([x, y]) => [x, 1 - y]);
  const gespiegelt = (s, mehr) => ({ ...s, gerippe: spiegel(s.gerippe), weiter: spiegel(s.weiter), auf: !s.auf, ...mehr });

  const AUFWAERTS = { id: 'aufwaerts', name: 'Aufwärtstrend', auf: true,
    gerippe: [[0, .1], [.13, .34], [.22, .22], [.4, .52], [.5, .4], [.68, .7], [.8, .56], [.92, .66], [1, .61]],
    weiter: [[.3, .74], [.55, .7], [1, .93]], linien: [[2, 6], [1, 5]],
    warum: 'Höhere Hochs und höhere Tiefs: Der Aufwärtstrend lief weiter.' };
  const SKS = { id: 'sks', name: 'Schulter-Kopf-Schulter', auf: false,
    gerippe: [[0, .1], [.15, .62], [.27, .45], [.42, .9], [.57, .45], [.72, .63], [.87, .46], [1, .53]],
    weiter: [[.22, .42], [.45, .36], [.6, .4], [1, .2]], linien: [[2, 4]],
    warum: 'Die rechte Schulter blieb klar unter dem Kopf, dann brach die Nackenlinie.' };
  const FLAGGE = { id: 'bullenflagge', name: 'Bullenflagge', auf: true, ruhig: true,
    gerippe: [[0, .08], [.1, .14], [.38, .85], [.5, .72], [.62, .8], [.74, .66], [.86, .74], [1, .65]],
    weiter: [[.25, .8], [.6, .92], [1, 1.04]], linien: [[2, 6], [3, 5]],
    warum: 'Nach dem steilen Anstieg nur eine kurze Pause, dann ging es mit Schwung weiter nach oben.' };
  const DREIECK = { id: 'dreieck-auf', name: 'Aufsteigendes Dreieck', auf: true, ruhig: true,
    gerippe: [[0, .12], [.18, .7], [.32, .38], [.48, .7], [.62, .5], [.76, .7], [.88, .6], [1, .68]],
    weiter: [[.2, .8], [.55, .88], [1, .98]], linien: [[1, 5], [2, 6]],
    warum: 'Die Käufer stiegen jedes Mal früher ein, bis der flache Widerstand brach.' };

  const SZENEN = [
    AUFWAERTS,
    gespiegelt(AUFWAERTS, { id: 'abwaerts', name: 'Abwärtstrend', warum: 'Tiefere Hochs und tiefere Tiefs: Die Verkäufer blieben am Drücker.' }),
    { id: 'ausbruch', name: 'Ausbruch über den Widerstand', auf: true,
      gerippe: [[0, .2], [.24, .72], [.36, .44], [.54, .72], [.67, .5], [.84, .72], [.92, .62], [1, .7]],
      weiter: [[.18, .82], [.55, .9], [1, 1.02]], linien: [[1, 1]],
      warum: 'Dreimal am selben Widerstand, dann brach der Kurs nach oben aus.' },
    { id: 'doppeltop', name: 'Doppeltop', auf: false,
      gerippe: [[0, .14], [.28, .86], [.48, .5], [.72, .85], [.9, .55], [1, .58]],
      weiter: [[.25, .47], [.5, .4], [.65, .44], [1, .26]], linien: [[1, 3], [2, 2]],
      warum: 'Zweimal am selben Hoch gescheitert, danach brach die Unterstützung.' },
    { id: 'unterstuetzung', name: 'Unterstützung hält', auf: true,
      gerippe: [[0, .72], [.18, .26], [.32, .58], [.5, .27], [.66, .62], [.88, .31], [1, .28]],
      weiter: [[.25, .38], [.6, .52], [1, .64]], linien: [[1, 1]],
      warum: 'An der alten Unterstützung griffen die Käufer wieder zu.' },
    SKS,
    gespiegelt(SKS, { id: 'sks-invers', name: 'Inverse Schulter-Kopf-Schulter', warum: 'Nach dem tiefsten Punkt kam kein neues Tief mehr, dann der Ausbruch über die Nackenlinie.' }),
    FLAGGE,
    gespiegelt(FLAGGE, { id: 'baerenflagge', name: 'Bärenflagge', warum: 'Nach dem Absturz nur eine schwache Erholung, dann ging es weiter nach unten.' }),
    DREIECK,
    gespiegelt(DREIECK, { id: 'dreieck-ab', name: 'Fallendes Dreieck', warum: 'Die Hochs sanken immer weiter, bis die flache Unterstützung nachgab.' }),
    { id: 'tasse', name: 'Tasse mit Henkel', auf: true, ruhig: true,
      gerippe: [[0, .45], [.08, .82], [.2, .5], [.34, .28], [.5, .3], [.64, .55], [.76, .8], [.87, .68], [1, .76]],
      weiter: [[.2, .86], [.55, .94], [1, 1.04]], linien: [[1, 6]],
      warum: 'Runder Boden, kurzer Rücksetzer am Henkel, dann der Ausbruch über den Tassenrand.' },
    /* Ehrliche Fehlausbrüche: sichtbar dasselbe Muster wie oben, verdeckt läuft es anders */
    { ...FLAGGE, id: 'flagge-scheitert', name: 'Gescheiterte Bullenflagge', auf: false, falle: true,
      weiter: [[.12, .7], [.3, .62], [.65, .46], [1, .38]],
      warum: 'Sah aus wie eine Pause im Anstieg, doch die Käufer kamen nicht zurück: Muster sind keine Garantie.' },
    { ...DREIECK, id: 'bullenfalle', name: 'Bullenfalle', auf: false, falle: true,
      weiter: [[.12, .8], [.25, .76], [.45, .62], [1, .45]],
      warum: 'Der Kurs sprang kurz über den Widerstand und fiel gleich zurück: Wer dort kaufte, saß in der Falle.' },
    gespiegelt({ ...DREIECK, auf: false, weiter: [[.12, .8], [.25, .76], [.45, .62], [1, .45]] }, { id: 'baerenfalle', name: 'Bärenfalle', falle: true,
      warum: 'Der Kurs rutschte kurz unter die Unterstützung und drehte dann nach oben: Die Verkäufer saßen in der Falle.' })
  ];
  const TICKER = ['KRN', 'ZET', 'LUX', 'ORA', 'VEX', 'NOM', 'TAL', 'ORB', 'MXA', 'LUN', 'NVX', 'ALP'];

  /* Zufall mit Startwert (mulberry32), damit eine Runde sich bei Bedarf genau wiederholen lässt */
  function zufall(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = r => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  /* Weicher Übergang zwischen den Schlüsselpunkten (Kosinus), wie in der Chart-Engine der App */
  function wert(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
      if (x <= x1) { const t = x1 === x0 ? 1 : (x - x0) / (x1 - x0); return y0 + (y1 - y0) * (1 - Math.cos(Math.PI * t)) / 2; }
    }
    return pts[pts.length - 1][1];
  }

  /* Kerzen aus Zielkursen: ruhige und hektische Phasen wechseln sich ab, Abweichungen ziehen zum Gerippe zurück,
     Hoch und Tief kommen aus einem kleinen Verlauf innerhalb des Tages, das Volumen folgt der Bewegung */
  function kerzenBauen(ziele, r, spanne, opt) {
    const sig0 = spanne * 0.014;
    let vorher = ziele[0], h = 1, rest = 0, zuletzt = 0;
    return ziele.map((ziel, i) => {
      const o = opt[i] || {};
      h = 0.82 * h + 0.18 * (0.55 + r() * 1.1) + (Math.abs(zuletzt) > 2.2 * sig0 ? 0.25 : 0);
      let sig = sig0 * h * (o.ruhig ? 0.6 : 1);
      if (r() < 0.03) sig *= 2.2;
      rest = 0.45 * rest + gauss(r) * sig * 0.9;
      const schluss = ziel + rest, auf = vorher + gauss(r) * sig * 0.22;
      let hoch = Math.max(auf, schluss), tief = Math.min(auf, schluss);
      for (let k = 1; k <= 5; k++) { const x = auf + (schluss - auf) * k / 6 + gauss(r) * sig * 0.55; hoch = Math.max(hoch, x); tief = Math.min(tief, x); }
      hoch += Math.abs(gauss(r)) * sig * 0.25; tief -= Math.abs(gauss(r)) * sig * 0.25;
      zuletzt = schluss - vorher; vorher = schluss;
      const v = (0.55 + 1.35 * Math.abs(schluss - auf) / sig0 + 0.4 * (hoch - tief) / sig0) * Math.exp(gauss(r) * 0.28) * (o.vol || 1);
      return { o: auf, h: hoch, l: tief, c: schluss, v };
    });
  }

  /* Eine Szene erzeugen. Ergebnis: { kerzen, N, M, auf, linien, ticker }. Die Richtung des verdeckten Teils ist garantiert
     (sonst neuer Versuch mit dem nächsten Startwert), und der Ausschlag ist groß genug, um ihn auf dem Stream zu sehen. */
  function erzeugen(szene, seed) {
    const N = SICHT, M = VERDECKT;
    let letzter = null;
    for (let versuch = 0; versuch < 60; versuch++) {
      const r = zufall((seed + versuch * 7919) >>> 0);
      const basis = 20 + r() * 180, spanne = basis * (0.16 + r() * 0.1);
      const P = y => basis + (y - 0.5) * spanne;
      const g = szene.gerippe.map(([x, y], i) => [x, y + (i > 0 && i < szene.gerippe.length - 1 ? (r() - 0.5) * 0.03 : 0)]);
      const w = [[0, g[g.length - 1][1]], ...szene.weiter];
      const ziele = [], opt = [];
      for (let i = 0; i < N; i++) {
        const spaet = i >= N * 0.62;
        ziele.push(P(wert(g, i / (N - 1)))); opt.push({ ruhig: szene.ruhig && spaet, vol: szene.ruhig && spaet ? 0.7 : 1 });
      }
      for (let j = 1; j <= M; j++) { ziele.push(P(wert(w, j / M))); opt.push({ vol: j <= 3 ? (szene.falle ? 1.25 : 2.2 - (j - 1) * 0.4) : 1 }); }
      const kerzen = kerzenBauen(ziele, r, spanne, opt);
      const a = kerzen[N - 1].c, z = kerzen[N + M - 1].c;
      const punkte = g.map(([x, y]) => ({ i: Math.round(x * (N - 1)), p: P(y) }));
      const linien = (szene.linien || []).map(([ia, ib]) => {
        const A = punkte[ia], x2 = N + 3;
        if (ia === ib) return { x1: A.i, y1: A.p, x2, y2: A.p };
        const B = punkte[ib], steigung = (B.p - A.p) / ((B.i - A.i) || 1);
        return { x1: A.i, y1: A.p, x2, y2: A.p + steigung * (x2 - A.i) };
      });
      letzter = { kerzen, N, M, auf: z > a, linien, versuch, ticker: TICKER[Math.floor(r() * TICKER.length)] };
      if ((z > a) === szene.auf && Math.abs(z - a) >= spanne * 0.14 && kerzen.every(k => k.l > 0)) return letzter;
    }
    return letzter;
  }

  return { SZENEN, TICKER, SICHT, VERDECKT, zufall, erzeugen };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Muster;
