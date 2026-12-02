/* InQuestly – App-Store-Knöpfe in eingebauten Browsern (TikTok, Instagram, Facebook …)
   TikTok & Co. blockieren auf dem iPhone den Sprung in den App Store und meist auch nach Safari. Zuverlässig ist nur ihr eigenes
   Menü „•••“ → „Im Browser öffnen“. Deshalb zeigt die Seite genau diesen Weg (mit Pfeil nach oben rechts) und hängt ?laden=1 an die
   Adresse: Safari öffnet dann von selbst den App Store. Keine Cookies, nichts wird gespeichert, keine Anfragen an Dritte.
   Sichtprüfung im normalen Browser: ?inapp=tiktok */
(() => {
  'use strict';
  const ua = navigator.userAgent || '', qs = new URLSearchParams(location.search);
  const APPS = [['TikTok', /musical_ly|BytedanceWebview|TikTok|trill_/i], ['Instagram', /Instagram/i], ['Facebook', /FBAN|FBAV|FB_IAB|FBIOS/i],
    ['Threads', /Barcelona/i], ['Snapchat', /Snapchat/i], ['LinkedIn', /LinkedInApp/i], ['Pinterest', /Pinterest/i]];
  const probe = (qs.get('inapp') || '').toLowerCase();
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || !!probe;
  const name = (APPS.find(([n, muster]) => muster.test(ua) || probe === n.toLowerCase()) || [])[0];
  // Eingebaute Browser auf dem iPhone haben kein „Safari/“ in der Kennung (Safari, Chrome und Firefox schon)
  const inApp = ios && !navigator.standalone && (!!name || !!probe || !/Safari\//.test(ua));
  const en = /^en/i.test(document.documentElement.lang || '');
  const app = name || (en ? 'This app' : 'Diese App');
  const storeLink = el => {
    const a = el && el.closest ? el.closest('a[href]') : null;
    return a && /^https:\/\/apps\.apple\.com\//.test(a.href) ? a : null;
  };
  const T = en ? {
    titel: 'Download InQuestly', text: `${app} doesn’t open the App Store. Two taps and Safari does it:`,
    s1: 'Tap <span class="iab-punkte">•••</span> at the top right', s2: 'Choose “Open in browser”', s3: 'Safari opens InQuestly in the App Store',
    kopieren: 'Copy link', kopiert: 'Copied – paste it in Safari', direkt: 'Try directly:', safari: 'Open Safari', store: 'Open App Store',
    suche: 'Or search for “InQuestly” in the App Store.', zu: 'Close', pfeil: 'Tap here',
    weiterT: 'Almost there', weiterX: 'Safari is opening the App Store. If nothing happens:', weiterK: 'Open in the App Store'
  } : {
    titel: 'So lädst du InQuestly', text: `${app} öffnet den App Store nicht. Mit zwei Tipps geht es über Safari:`,
    s1: 'Tippe oben rechts auf <span class="iab-punkte">•••</span>', s2: 'Wähle „Im Browser öffnen“', s3: 'Safari öffnet InQuestly im App Store',
    kopieren: 'Link kopieren', kopiert: 'Kopiert – in Safari einfügen', direkt: 'Direkt versuchen:', safari: 'Safari öffnen', store: 'App Store öffnen',
    suche: 'Oder suche im App Store nach „InQuestly“.', zu: 'Schließen', pfeil: 'Hier tippen',
    weiterT: 'Fast geschafft', weiterX: 'Safari öffnet jetzt den App Store. Falls nicht:', weiterK: 'Im App Store öffnen'
  };

  const CSS = `
.iab { position: fixed; inset: 0; z-index: 100; display: grid; align-items: end; justify-items: center; }
.iab[hidden] { display: none; }
.iab-grund { position: absolute; inset: 0; background: rgba(16, 10, 50, .55); opacity: 0; transition: opacity .25s ease; touch-action: none; }
.iab-blatt { position: relative; width: min(480px, 100% - 20px); margin-bottom: max(10px, env(safe-area-inset-bottom)); background: var(--karte, #fff); color: var(--text, #20184A);
  border-radius: 30px; padding: 24px 22px 20px; box-shadow: 0 24px 60px rgba(16, 8, 70, .35); transform: translateY(110%); transition: transform .38s cubic-bezier(.2, .8, .2, 1);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, sans-serif; overscroll-behavior: contain; }
.iab-blatt:focus, .iab-blatt:focus-visible { outline: none; }
.iab.an .iab-grund { opacity: 1; }
.iab.an .iab-blatt { transform: none; }
.iab-zu { position: absolute; top: 14px; right: 14px; width: 32px; height: 32px; border: 0; border-radius: 50%; background: var(--nebel, #F3F1FF); cursor: pointer; }
.iab-zu::before, .iab-zu::after { content: ""; position: absolute; left: 10px; right: 10px; top: 15px; height: 2px; border-radius: 2px; background: var(--text-2, #5C5780); transform: rotate(45deg); }
.iab-zu::after { transform: rotate(-45deg); }
.iab-kopf { display: flex; align-items: center; gap: 14px; padding-right: 36px; }
.iab-kopf img { width: 52px; height: 52px; border-radius: 13px; flex: none; box-shadow: 0 2px 8px rgba(0, 0, 0, .16); }
.iab h2 { margin: 0; font: 900 1.4rem/1.05 var(--rund, ui-rounded, system-ui, sans-serif); letter-spacing: -0.02em; }
.iab-kopf p { margin: 6px 0 0; font-size: .9375rem; line-height: 1.4; color: var(--text-2, #5C5780); }
.iab-schritte { list-style: none; counter-reset: s; margin: 18px 0 0; padding: 0; display: grid; gap: 10px; }
.iab-schritte li { counter-increment: s; display: grid; grid-template-columns: 34px 1fr; gap: 12px; align-items: center; font: 800 1.0625rem/1.3 var(--rund, ui-rounded, system-ui, sans-serif); }
.iab-schritte li::before { content: counter(s); width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; background: var(--violett, #5A46E6); color: #fff; font-weight: 900; }
.iab-schritte li:last-child { color: var(--text-2, #5C5780); font-weight: 700; }
.iab-schritte li:last-child::before { background: var(--nebel, #F3F1FF); color: var(--violett, #5A46E6); }
.iab-punkte { display: inline-block; padding: 1px 8px 3px; border-radius: 99px; background: var(--nebel, #F3F1FF); color: var(--text, #20184A); font-weight: 900; letter-spacing: 1px; }
.iab-knopf { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; min-height: 54px; margin-top: 18px; border: 0; border-radius: 18px; cursor: pointer;
  background: var(--violett, #5A46E6); color: #fff; font: 800 1.0625rem/1 var(--rund, ui-rounded, system-ui, sans-serif); text-decoration: none; box-shadow: 0 10px 24px rgba(90, 70, 230, .3); }
.iab-knopf.hell { background: var(--nebel, #F3F1FF); color: var(--violett, #5A46E6); box-shadow: none; }
.iab-knopf svg { width: 20px; height: 20px; flex: none; }
.iab-knopf:active { transform: scale(.97); }
.iab-klein { margin: 14px 0 0; text-align: center; font-size: .875rem; line-height: 1.5; color: var(--text-2, #5C5780); }
.iab-klein a { color: var(--violett, #5A46E6); font-weight: 700; }
.iab-zeiger { position: fixed; top: 6px; right: 12px; z-index: 101; display: grid; justify-items: end; gap: 4px; pointer-events: none; opacity: 0; transition: opacity .3s ease .15s; }
.iab.an .iab-zeiger { opacity: 1; }
.iab-zeiger svg { width: 46px; height: 46px; color: #fff; margin-right: 6px; filter: drop-shadow(0 4px 10px rgba(0, 0, 0, .35)); animation: iab-hops 1.1s ease-in-out infinite; }
.iab-zeiger span { font: 800 .9375rem/1 var(--rund, ui-rounded, system-ui, sans-serif); color: var(--violett, #5A46E6); background: #fff; padding: 9px 12px; border-radius: 99px; box-shadow: 0 6px 18px rgba(0, 0, 0, .25); }
.iab-zeigt .kopf { opacity: 0; pointer-events: none; transition: opacity .2s ease; }
@keyframes iab-hops { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
@media (prefers-color-scheme: dark) { .iab-knopf.hell, .iab-klein a { color: #C9C2FF; } }
@media (prefers-reduced-motion: reduce) { .iab-grund, .iab-blatt, .iab-zeiger { transition: none; } .iab-zeiger svg { animation: none; } }`;

  let feld = null, vorher = null;
  const stil = () => { if (!document.getElementById('iab-stil')) { const s = document.createElement('style'); s.id = 'iab-stil'; s.textContent = CSS; document.head.append(s); } };
  const bauen = html => {
    stil();
    feld = document.createElement('div'); feld.className = 'iab'; feld.hidden = true; feld.innerHTML = html;
    document.body.append(feld);
    feld.addEventListener('click', e => { if (e.target.closest('[data-zu]')) zu(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && feld && !feld.hidden) zu(); });
  };
  const zeigen = () => {
    vorher = document.activeElement;
    feld.hidden = false; void feld.offsetWidth; feld.classList.add('an');
    feld.querySelector('.iab-blatt').focus({ preventScroll: true });
  };
  const zu = () => {
    feld.classList.remove('an'); document.documentElement.classList.remove('iab-zeigt');
    setTimeout(() => { feld.hidden = true; }, 300);
    if (vorher && vorher.focus) vorher.focus({ preventScroll: true });
  };
  const kopf = `<button class="iab-zu" type="button" data-zu aria-label="${T.zu}"></button>
<div class="iab-kopf"><img src="/InQuestly/icon-180.png" alt="" width="52" height="52"><div><h2 id="iab-titel">%T</h2><p>%X</p></div></div>`;

  // Zurück in Safari (nach „Im Browser öffnen“): App Store öffnen und für alle Fälle einen Knopf zeigen
  if (!inApp && qs.get('laden') === '1') {
    qs.delete('laden');
    const rest = qs.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
    const a = [...document.links].find(l => storeLink(l));
    if (!a) return;
    bauen(`<div class="iab-grund" data-zu></div><div class="iab-blatt" role="dialog" aria-modal="true" aria-labelledby="iab-titel" tabindex="-1">
${kopf.replace('%T', T.weiterT).replace('%X', T.weiterX)}<a class="iab-knopf" data-weiter href="#">${T.weiterK}</a></div>`);
    feld.querySelector('[data-weiter]').href = a.href;
    zeigen();
    if (ios) setTimeout(() => { location.href = a.href; }, 500);
    return;
  }
  if (!inApp) return;

  const auf = a => {
    if (!feld) {
      bauen(`<div class="iab-grund" data-zu></div>
<div class="iab-zeiger" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V4M5 11l7-7 7 7"/></svg><span>${T.pfeil}: •••</span></div>
<div class="iab-blatt" role="dialog" aria-modal="true" aria-labelledby="iab-titel" tabindex="-1">
${kopf.replace('%T', T.titel).replace('%X', T.text)}
<ol class="iab-schritte"><li><span>${T.s1}</span></li><li><span>${T.s2}</span></li><li><span>${T.s3}</span></li></ol>
<button class="iab-knopf hell" type="button" data-kopieren><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg><span>${T.kopieren}</span></button>
<p class="iab-klein">${T.direkt} <a data-safari href="#">${T.safari}</a> · <a data-direkt href="#">${T.store}</a><br>${T.suche}</p>
</div>`);
      feld.querySelector('[data-kopieren]').addEventListener('click', async e => {
        const knopf = e.currentTarget, text = knopf.querySelector('span'), adresse = location.href;
        try { await navigator.clipboard.writeText(adresse); }
        catch (_) { const f = document.createElement('textarea'); f.value = adresse; f.setAttribute('readonly', ''); f.style.position = 'fixed'; f.style.opacity = '0'; document.body.append(f); f.select(); document.execCommand('copy'); f.remove(); }
        text.textContent = T.kopiert; setTimeout(() => { text.textContent = T.kopieren; }, 2600);
      });
    }
    // Die Adresse merkt sich den Wunsch: Öffnet man sie über „•••“ in Safari, geht es dort direkt in den App Store
    const ziel = new URL(location.href);
    ziel.searchParams.delete('inapp'); ziel.searchParams.set('laden', '1');
    if (!probe) history.replaceState(null, '', ziel.pathname + ziel.search + ziel.hash);
    feld.querySelector('[data-safari]').href = 'x-safari-' + ziel.href;   // https://… wird zu x-safari-https://… (ab iOS 17, wenn die App es zulässt)
    feld.querySelector('[data-direkt]').href = a.href;
    document.documentElement.classList.add('iab-zeigt');   // eigene Kopfzeile ausblenden, damit der Pfeil frei auf „•••“ zeigt
    zeigen();
  };
  document.addEventListener('click', e => {
    const a = storeLink(e.target);
    if (!a || (feld && feld.contains(a))) return;
    e.preventDefault(); auf(a);
  }, true);
})();
