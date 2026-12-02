/* InQuestly – App-Store-Knöpfe in eingebauten Browsern (TikTok, Instagram, Facebook …)
   Diese Apps öffnen den App Store aus ihrem eigenen Browser oft nicht. Dann zeigt die Seite einen kurzen Weg über Safari:
   „In Safari öffnen“ startet dieselbe Seite in Safari, und Safari geht von dort direkt in den App Store.
   Keine Cookies, nichts wird gespeichert, keine Anfragen an Dritte. Sichtprüfung im normalen Browser: ?inapp=tiktok */
(() => {
  'use strict';
  const ua = navigator.userAgent || '', qs = new URLSearchParams(location.search);
  const APPS = [['TikTok', /musical_ly|BytedanceWebview|TikTok|trill_/i], ['Instagram', /Instagram/i], ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i],
    ['Threads', /Barcelona/i], ['Snapchat', /Snapchat/i], ['LinkedIn', /LinkedInApp/i], ['Pinterest', /Pinterest/i]];
  const probe = (qs.get('inapp') || '').toLowerCase();
  const app = (APPS.find(([name, muster]) => muster.test(ua) || probe === name.toLowerCase()) || [])[0];
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || !!probe;
  const en = /^en/i.test(document.documentElement.lang || '');
  const storeLink = el => {
    const a = el && el.closest ? el.closest('a[href]') : null;
    return a && /^https:\/\/apps\.apple\.com\//.test(a.href) ? a : null;
  };

  // Zurück in Safari (nach „In Safari öffnen“): einmal direkt weiter in den App Store
  if (!app && qs.get('laden') === '1') {
    qs.delete('laden');
    const rest = qs.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    const a = [...document.links].find(l => storeLink(l));
    if (a && ios) setTimeout(() => { location.href = a.href; }, 400);
    return;
  }
  if (!app || !ios) return;

  const T = en ? {
    titel: 'Continue in Safari', text: `${app} doesn’t open the App Store from here.`, safari: 'Open in Safari',
    danach: 'Safari then takes you straight to InQuestly in the App Store.', direkt: 'Try the App Store directly',
    hilfe: 'Doesn’t work? Tap <span class="iab-punkte" aria-label="More">•••</span> at the top right and choose “Open in browser”. Or search for “InQuestly” in the App Store.',
    zu: 'Close'
  } : {
    titel: 'Weiter in Safari', text: `${app} öffnet den App Store hier nicht direkt.`, safari: 'In Safari öffnen',
    danach: 'Safari bringt dich danach direkt zu InQuestly im App Store.', direkt: 'Direkt zum App Store versuchen',
    hilfe: 'Klappt nicht? Tippe oben rechts auf <span class="iab-punkte" aria-label="Mehr">•••</span> und dann auf „Im Browser öffnen“. Oder suche im App Store nach „InQuestly“.',
    zu: 'Schließen'
  };

  const CSS = `
.iab { position: fixed; inset: 0; z-index: 100; display: grid; align-items: end; justify-items: center; }
.iab[hidden] { display: none; }
.iab-grund { position: absolute; inset: 0; background: rgba(16, 10, 50, .5); opacity: 0; transition: opacity .25s ease; touch-action: none; }
.iab-blatt { position: relative; width: min(480px, 100% - 20px); margin-bottom: max(10px, env(safe-area-inset-bottom)); background: var(--karte, #fff); color: var(--text, #20184A);
  border-radius: 30px; padding: 26px 22px 22px; box-shadow: 0 24px 60px rgba(16, 8, 70, .35); transform: translateY(110%); transition: transform .38s cubic-bezier(.2, .8, .2, 1);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif; overscroll-behavior: contain; }
.iab-blatt:focus, .iab-blatt:focus-visible { outline: none; }
.iab.an .iab-grund { opacity: 1; }
.iab.an .iab-blatt { transform: none; }
.iab-zu { position: absolute; top: 14px; right: 14px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: var(--nebel, #F3F1FF); cursor: pointer; }
.iab-zu::before, .iab-zu::after { content: ""; position: absolute; left: 10px; right: 10px; top: 15px; height: 2px; border-radius: 2px; background: var(--text-2, #5C5780); transform: rotate(45deg); }
.iab-zu::after { transform: rotate(-45deg); }
.iab-kopf { display: flex; align-items: center; gap: 14px; padding-right: 36px; }
.iab-kopf img { width: 56px; height: 56px; border-radius: 14px; flex: none; box-shadow: 0 2px 8px rgba(0, 0, 0, .16); }
.iab h2 { margin: 0; font: 900 1.5rem/1.05 var(--rund, ui-rounded, system-ui, sans-serif); letter-spacing: -0.02em; }
.iab-kopf p { margin: 6px 0 0; font-size: .9375rem; line-height: 1.4; color: var(--text-2, #5C5780); }
.iab-knopf { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 56px; margin-top: 22px; border-radius: 18px; background: var(--violett, #5A46E6); color: #fff;
  font: 800 1.125rem/1 var(--rund, ui-rounded, system-ui, sans-serif); text-decoration: none; box-shadow: 0 10px 24px rgba(90, 70, 230, .35); }
.iab-knopf svg { width: 22px; height: 22px; flex: none; }
.iab-knopf:active, .iab-zweit:active { transform: scale(.97); }
.iab-klein { margin: 10px 0 0; text-align: center; font-size: .8125rem; color: var(--text-2, #5C5780); }
.iab-zweit { display: flex; align-items: center; justify-content: center; min-height: 50px; margin-top: 14px; border-radius: 16px; background: var(--nebel, #F3F1FF);
  color: var(--violett, #5A46E6); font: 800 1rem/1 var(--rund, ui-rounded, system-ui, sans-serif); text-decoration: none; }
.iab-hilfe { margin: 16px 0 0; font-size: .875rem; line-height: 1.5; color: var(--text-2, #5C5780); text-align: center; }
.iab-punkte { display: inline-block; padding: 1px 7px 3px; border-radius: 99px; background: var(--nebel, #F3F1FF); color: var(--text, #20184A); font-weight: 800; letter-spacing: 1px; }
@media (prefers-color-scheme: dark) { .iab-zweit { color: #C9C2FF; } }
@media (prefers-reduced-motion: reduce) { .iab-grund, .iab-blatt { transition: none; } }`;

  let feld = null, vorher = null;
  const bauen = () => {
    const stil = document.createElement('style'); stil.textContent = CSS; document.head.append(stil);
    feld = document.createElement('div'); feld.className = 'iab'; feld.hidden = true;
    feld.innerHTML = `<div class="iab-grund" data-zu></div>
<div class="iab-blatt" role="dialog" aria-modal="true" aria-labelledby="iab-titel" tabindex="-1">
<button class="iab-zu" type="button" data-zu aria-label="${T.zu}"></button>
<div class="iab-kopf"><img src="/InQuestly/icon-180.png" alt="" width="56" height="56"><div><h2 id="iab-titel">${T.titel}</h2><p>${T.text}</p></div></div>
<a class="iab-knopf" data-safari href="#"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8z"/></svg>${T.safari}</a>
<p class="iab-klein">${T.danach}</p>
<a class="iab-zweit" data-direkt href="#">${T.direkt}</a>
<p class="iab-hilfe">${T.hilfe}</p>
</div>`;
    document.body.append(feld);
    feld.addEventListener('click', e => { if (e.target.closest('[data-zu]')) zu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && feld && !feld.hidden) zu(); });
  };
  const auf = a => {
    if (!feld) bauen();
    vorher = document.activeElement;
    const ziel = new URL(location.href);
    ziel.searchParams.delete('inapp'); ziel.searchParams.set('laden', '1');
    feld.querySelector('[data-safari]').href = 'x-safari-' + ziel.href;   // https://… wird zu x-safari-https://… (ab iOS 17)
    feld.querySelector('[data-direkt]').href = a.href;
    feld.hidden = false;
    void feld.offsetWidth; feld.classList.add('an');
    feld.querySelector('.iab-blatt').focus({ preventScroll: true });   // Fokus aufs Fenster, damit kein Rahmen am Knopf erscheint
  };
  const zu = () => {
    feld.classList.remove('an');
    setTimeout(() => { feld.hidden = true; }, 300);
    if (vorher && vorher.focus) vorher.focus({ preventScroll: true });
  };
  document.addEventListener('click', e => {
    const a = storeLink(e.target);
    if (!a || (feld && feld.contains(a))) return;
    e.preventDefault(); auf(a);
  }, true);
})();
