/* InQuestly – App-Store-Knöpfe in eingebauten Browsern (TikTok, Instagram, Facebook …)
   TikTok & Co. blockieren auf dem iPhone den Sprung in den App Store. Zuverlässig ist nur ihr Menü „•••“ → „Im Browser öffnen“.
   Deshalb zeigt die Seite nur das: einen Pfeil nach oben rechts und zwei kurze Schritte. Die Adresse bekommt ?laden=1,
   und Safari öffnet dann von selbst den App Store. Keine Cookies, nichts wird gespeichert, keine Anfragen an Dritte.
   laden=N merkt sich, welcher Store-Link angetippt wurde (1 = erster), damit dessen Kampagne (ct=…) erhalten bleibt.
   Eingebunden auf index.html, quiz.html, go.html, presse.html, schule.html und allen Blog-Seiten (../inapp.js).
   Sichtprüfung im normalen Browser: ?inapp=tiktok */
(() => {
  'use strict';
  const ua = navigator.userAgent || '', qs = new URLSearchParams(location.search);
  const APPS = [/musical_ly|BytedanceWebview|TikTok|trill_/i, /Instagram/i, /FBAN|FBAV|FB_IAB|FBIOS/i, /Barcelona/i, /Snapchat/i, /LinkedInApp/i, /Pinterest/i];
  const probe = !!qs.get('inapp');
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || probe;
  // Eingebaute Browser auf dem iPhone haben kein „Safari/“ in der Kennung (Safari, Chrome und Firefox schon)
  const inApp = ios && !navigator.standalone && (probe || APPS.some(m => m.test(ua)) || !/Safari\//.test(ua));
  const en = /^en/i.test(document.documentElement.lang || '');
  const T = en
    ? { s1: 'Tap <i class="iab-punkte">•••</i> at the top right', s2: 'Choose “Open in browser”', hilfe: 'How to open this page in Safari', fast: 'Almost there', knopf: 'Open in the App Store', zu: 'Close' }
    : { s1: 'Tippe oben rechts auf <i class="iab-punkte">•••</i>', s2: 'Wähle „Im Browser öffnen“', hilfe: 'So öffnest du die Seite in Safari', fast: 'Fast geschafft', knopf: 'Im App Store öffnen', zu: 'Schließen' };
  const storeLink = el => {
    const a = el && el.closest ? el.closest('a[href]') : null;
    return a && /^https:\/\/apps\.apple\.com\//.test(a.href) ? a : null;
  };
  const storeLinks = () => [...document.links].filter(l => storeLink(l));
  const nr = /^[1-9][0-9]?$/.test(qs.get('laden') || '') ? Number(qs.get('laden')) : 0;

  const CSS = `
.iab { position: fixed; inset: 0; z-index: 100; }
.iab[hidden] { display: none; }
.iab-grund { position: absolute; inset: 0; background: rgba(16, 10, 50, .55); opacity: 0; transition: opacity .25s ease; }
.iab.an .iab-grund { opacity: 1; }
.iab-tipp { position: absolute; top: 6px; right: 12px; display: grid; justify-items: end; gap: 6px; opacity: 0; transform: translateY(-6px);
  transition: opacity .25s ease, transform .35s cubic-bezier(.2, .8, .2, 1); }
.iab.an .iab-tipp { opacity: 1; transform: none; }
.iab-tipp:focus, .iab-blatt:focus { outline: none; }
.iab-pfeil { width: 44px; height: 44px; margin-right: 8px; color: #fff; filter: drop-shadow(0 4px 10px rgba(0, 0, 0, .35)); animation: iab-hops 1.1s ease-in-out infinite; }
.iab-karte { list-style: none; margin: 0; padding: 14px 18px 14px 14px; display: grid; gap: 10px; max-width: min(330px, calc(100vw - 24px));
  background: var(--karte, #fff); color: var(--text, #20184A); border-radius: 20px; box-shadow: 0 16px 40px rgba(16, 8, 70, .35); }
.iab-karte li { display: flex; align-items: center; gap: 12px; font: 800 1.0625rem/1.25 var(--rund, ui-rounded, system-ui, sans-serif); }
.iab-karte b { flex: none; width: 28px; height: 28px; border-radius: 9px; display: grid; place-items: center; background: var(--violett, #5A46E6); color: #fff; font-weight: 900; font-size: .9375rem; }
.iab-punkte { font-style: normal; display: inline-block; padding: 0 7px 2px; border-radius: 99px; background: var(--nebel, #F3F1FF); font-weight: 900; letter-spacing: 1px; }
.iab-blatt { position: absolute; left: 50%; bottom: max(10px, env(safe-area-inset-bottom)); width: min(420px, calc(100% - 20px)); padding: 22px 20px 20px;
  background: var(--karte, #fff); color: var(--text, #20184A); border-radius: 28px; box-shadow: 0 24px 60px rgba(16, 8, 70, .35);
  transform: translate(-50%, 110%); transition: transform .38s cubic-bezier(.2, .8, .2, 1); }
.iab.an .iab-blatt { transform: translate(-50%, 0); }
.iab-blatt h2 { margin: 0 44px 0 0; font: 900 1.4rem/1.1 var(--rund, ui-rounded, system-ui, sans-serif); letter-spacing: -0.02em; }
.iab-knopf { display: flex; align-items: center; justify-content: center; min-height: 54px; margin-top: 16px; border-radius: 18px; background: var(--violett, #5A46E6); color: #fff;
  font: 800 1.0625rem/1 var(--rund, ui-rounded, system-ui, sans-serif); text-decoration: none; }
.iab-knopf:active { transform: scale(.97); }
.iab-zu { position: absolute; top: 14px; right: 14px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: var(--nebel, #F3F1FF); cursor: pointer; }
.iab-zu::before, .iab-zu::after { content: ""; position: absolute; left: 10px; right: 10px; top: 15px; height: 2px; border-radius: 2px; background: var(--text-2, #5C5780); transform: rotate(45deg); }
.iab-zu::after { transform: rotate(-45deg); }
.iab-zeigt .kopf { opacity: 0; pointer-events: none; transition: opacity .2s ease; }
@keyframes iab-hops { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@media (prefers-reduced-motion: reduce) { .iab-grund, .iab-tipp, .iab-blatt { transition: none; } .iab-pfeil { animation: none; } }`;

  let feld = null, vorher = null;
  const bauen = html => {
    const stil = document.createElement('style'); stil.textContent = CSS; document.head.append(stil);
    feld = document.createElement('div'); feld.className = 'iab'; feld.hidden = true; feld.innerHTML = html;
    document.body.append(feld);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !feld.hidden) zu(); });
  };
  const zeigen = fokus => {
    vorher = document.activeElement;
    feld.hidden = false; void feld.offsetWidth; feld.classList.add('an');
    feld.querySelector(fokus).focus({ preventScroll: true });
  };
  const zu = () => {
    feld.classList.remove('an'); document.documentElement.classList.remove('iab-zeigt');
    setTimeout(() => { feld.hidden = true; }, 280);
    if (vorher && vorher.focus) vorher.focus({ preventScroll: true });
  };

  // Zurück in Safari (nach „Im Browser öffnen“): App Store öffnen, für alle Fälle mit Knopf
  if (!inApp && nr) {
    qs.delete('laden');
    const rest = qs.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    const alle = storeLinks(), a = alle[nr - 1] || alle[0];
    if (!a) return;
    bauen(`<div class="iab-grund" data-zu></div><div class="iab-blatt" role="dialog" aria-modal="true" aria-labelledby="iab-titel" tabindex="-1">
<button class="iab-zu" type="button" data-zu aria-label="${T.zu}"></button><h2 id="iab-titel">${T.fast}</h2><a class="iab-knopf" data-weiter href="#">${T.knopf}</a></div>`);
    feld.querySelector('[data-weiter]').href = a.href;
    feld.addEventListener('click', e => { if (e.target.closest('[data-zu]')) zu(); });
    zeigen('.iab-blatt');
    if (ios) setTimeout(() => { location.href = a.href; }, 500);
    return;
  }
  if (!inApp) return;

  const auf = link => {
    if (!feld) {
      bauen(`<div class="iab-grund"></div><div class="iab-tipp" role="dialog" aria-modal="true" aria-label="${T.hilfe}" tabindex="-1">
<svg class="iab-pfeil" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V4M5 11l7-7 7 7"/></svg>
<ol class="iab-karte"><li><b>1</b><span>${T.s1}</span></li><li><b>2</b><span>${T.s2}</span></li></ol></div>`);
      feld.addEventListener('click', zu);   // Tippen irgendwo schließt den Hinweis
    }
    // Die Adresse merkt sich den Wunsch: Öffnet man sie über „•••“ in Safari, geht es dort direkt in den App Store
    const ziel = new URL(location.href);
    const i = storeLinks().indexOf(link);
    ziel.searchParams.delete('inapp'); ziel.searchParams.set('laden', String(i >= 0 && i < 99 ? i + 1 : 1));
    if (!probe) history.replaceState(null, '', ziel.pathname + ziel.search + ziel.hash);
    document.documentElement.classList.add('iab-zeigt');   // eigene Kopfzeile ausblenden, damit der Pfeil frei auf „•••“ zeigt
    zeigen('.iab-tipp');
  };
  document.addEventListener('click', e => {
    const a = storeLink(e.target);
    if (!a || (feld && feld.contains(a))) return;
    e.preventDefault(); auf(a);
  }, true);
})();
