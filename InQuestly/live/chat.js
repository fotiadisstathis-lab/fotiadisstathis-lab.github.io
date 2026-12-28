/* Bulle oder Bär live – Twitch-Chat lesen, anonym und nur lesend.
   Die Seite öffnet die Verbindung erst, wenn du auf „Verbinden“ oder „Start“ drückst (oder die Adresse ?kanal=…&start=1 enthält).
   Gesendet werden nur die Gast-Anmeldung (justinfan), JOIN und die Antwort auf PING. Chat-Nachrichten schickt die Seite nie,
   gespeichert wird nichts: Namen und Stimmen leben nur im Arbeitsspeicher, bis du die Seite schließt.
   Der Parser ist eine reine Funktion und wird mit tests/live-spiel.js geprüft (node tests/live-spiel.js). */
const LiveChat = (() => {
  'use strict';
  const ADRESSE = 'wss://irc-ws.chat.twitch.tv:443';

  /* Unsichtbare Zeichen, die Chat-Programme anhängen (z. B. gegen den Doppel-Nachricht-Filter), und Variantenwähler hinter Emoji */
  const UNSICHTBAR = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0\u{e0000}-\u{e007f}]/gu;
  const BULLE = new Set(['!bulle', '!bull', 'bulle', 'bull']);
  const BAER = new Set(['!bär', '!baer', '!bear', 'bär', 'baer', 'bear']);

  /* Werte in IRCv3-Tags sind maskiert: \s Leerzeichen, \: Semikolon, \\ Backslash, \r und \n Zeilenumbruch */
  const tagWert = v => v.replace(/\\(.?)/g, (_, c) => c === 's' ? ' ' : c === ':' ? ';' : c === 'r' ? '\r' : c === 'n' ? '\n' : c);

  /* Eine IRC-Zeile in ihre Teile zerlegen: @tags :prefix BEFEHL param … :text */
  function zeileLesen(zeile) {
    let rest = String(zeile ?? '').replace(/[\r\n]+$/, '');
    if (!rest) return null;
    const tags = {};
    let prefix = '', i;
    if (rest[0] === '@') {
      i = rest.indexOf(' '); if (i < 0) return null;
      for (const teil of rest.slice(1, i).split(';')) {
        if (!teil) continue;
        const g = teil.indexOf('=');
        if (g < 0) tags[teil] = ''; else tags[teil.slice(0, g)] = tagWert(teil.slice(g + 1));
      }
      rest = rest.slice(i + 1).replace(/^ +/, '');
    }
    if (rest[0] === ':') {
      i = rest.indexOf(' '); if (i < 0) return null;
      prefix = rest.slice(1, i); rest = rest.slice(i + 1).replace(/^ +/, '');
    }
    let text = null;
    if (rest[0] === ':') { text = rest.slice(1); rest = ''; }
    else { i = rest.indexOf(' :'); if (i >= 0) { text = rest.slice(i + 2); rest = rest.slice(0, i); } }
    const params = rest.split(' ').filter(Boolean), befehl = (params.shift() || '').toUpperCase();
    if (!befehl) return null;
    return { tags, prefix, nick: prefix.split('!')[0], befehl, params, text };
  }

  /* Erstes Wort einer Nachricht → 'bulle', 'baer' oder null. Groß/klein egal, Satzzeichen am Wortende zählen nicht. */
  function stimmeAus(text, tags = {}) {
    let t = String(text ?? '').normalize('NFC').replace(UNSICHTBAR, '');
    const aktion = /^\u0001ACTION (.*?)\u0001?$/s.exec(t);          // „/me bulle“
    if (aktion) t = aktion[1];
    t = t.trim();
    const eltern = tags['reply-parent-user-login'];                 // Antwort im Thread: Twitch setzt „@name “ davor
    if (eltern && t.toLowerCase().startsWith('@' + eltern.toLowerCase())) t = t.slice(eltern.length + 1).trim();
    const wort = (t.split(/\s+/)[0] || '').toLowerCase().replace(/[.,;:!?…)\]"'»«“”]+$/u, '');
    if (!wort) return null;
    if (BULLE.has(wort) || /^(?:\u{1F402})+$/u.test(wort)) return 'bulle';
    if (BAER.has(wort) || /^(?:\u{1F43B})+$/u.test(wort)) return 'baer';
    return null;
  }

  /* Anzeigename: display-name, sonst der Login. Steuerzeichen und spitze Klammern fliegen raus, höchstens 25 Zeichen. */
  const anzeigename = (name, login) => {
    const n = String(name || login || '').replace(/[\u0000-\u001f\u007f-\u009f<>]/g, '').replace(UNSICHTBAR, '').trim();
    return (n || String(login || '')).slice(0, 25);
  };

  /* Bedeutung einer zerlegten Zeile für das Spiel */
  function deuten(m) {
    if (!m) return null;
    const kanalVon = p => String(p || '').replace(/^#/, '').toLowerCase();
    switch (m.befehl) {
      case 'PING': return { art: 'ping', antwort: 'PONG :' + (m.text ?? m.params[0] ?? 'tmi.twitch.tv') };
      case 'PRIVMSG': {
        const login = String(m.tags.login || m.nick || '').toLowerCase();
        const text = m.text ?? '';
        return { art: 'nachricht', kanal: kanalVon(m.params[0]), id: m.tags['user-id'] || login, login,
          name: anzeigename(m.tags['display-name'], login), text, stimme: stimmeAus(text, m.tags) };
      }
      case 'ROOMSTATE': return { art: 'beigetreten', kanal: kanalVon(m.params[0]) };
      case '366': return { art: 'beigetreten', kanal: kanalVon(m.params[1]) };
      case '001': return { art: 'angemeldet' };
      case 'RECONNECT': return { art: 'neu' };
      case 'NOTICE': return { art: 'hinweis', id: m.tags['msg-id'] || '', text: m.text || '' };
      default: return { art: 'sonst', befehl: m.befehl };
    }
  }

  /* Kanalname aus der Eingabe: „twitch.tv/name“, „@name“ oder „#Name“ werden zu „name“. Leer, wenn ungültig. */
  function kanalAus(eingabe) {
    let s = String(eingabe ?? '').trim().toLowerCase();
    const url = /(?:^|\/\/|\.)twitch\.tv\/(?:popout\/)?([a-z0-9_]+)/.exec(s);
    if (url) s = url[1];
    s = s.replace(/^[@#]+/, '').replace(/\/.*$/, '');
    return /^[a-z0-9_]{2,25}$/.test(s) ? s : '';
  }

  /* Verbindung mit Wiederverbinden (1, 2, 4, 8, 16, höchstens 30 Sekunden, etwas gestreut).
     ruf.zustand(name, info): 'verbinde' | 'verbunden' | 'wartet' | 'getrennt' | 'fehlt'   ruf.nachricht(ereignis) */
  function verbinden(kanal, ruf, optionen = {}) {
    const Sockel = optionen.WebSocket || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    const nick = 'justinfan' + String(Math.floor(10000 + Math.random() * 90000));
    let ws = null, aus = false, versuch = 0, wieder = 0, wache = 0, antwort = 0, drin = false;
    const melde = (z, info = {}) => { try { ruf.zustand && ruf.zustand(z, { kanal, ...info }); } catch (e) { /* Anzeige darf die Verbindung nicht stören */ } };
    const stillAlarm = () => {                    // Twitch schickt etwa alle 5 Minuten PING; bleibt alles still, ist die Leitung tot
      clearTimeout(wache);
      wache = setTimeout(() => { if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) {} planen(); } }, 6.5 * 60e3);
    };
    function oeffnen() {
      clearTimeout(wieder); if (aus) return;
      if (!Sockel) { melde('getrennt', { fehler: 'kein-websocket' }); return; }
      drin = false; melde('verbinde', { versuch });
      let s;
      try { s = new Sockel(ADRESSE); } catch (e) { planen(); return; }
      ws = s;
      s.onopen = () => {
        if (s !== ws) return;
        s.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
        s.send('PASS SCHMOOPIIE');
        s.send('NICK ' + nick);
        s.send('JOIN #' + kanal);
        stillAlarm();
        clearTimeout(antwort);
        antwort = setTimeout(() => { if (s === ws && !drin) melde('wartet'); }, 10000);
      };
      s.onmessage = e => {
        if (s !== ws) return;
        stillAlarm();
        for (const zeile of String(e.data).split(/\r?\n/)) {
          if (!zeile) continue;
          const d = deuten(zeileLesen(zeile));
          if (!d) continue;
          if (d.art === 'ping') { try { s.send(d.antwort); } catch (er) {} }
          else if (d.art === 'beigetreten' && d.kanal === kanal && !drin) { drin = true; versuch = 0; clearTimeout(antwort); melde('verbunden'); }
          else if (d.art === 'neu') { ws = null; try { s.close(); } catch (er) {} planen(true); return; }
          else if (d.art === 'hinweis' && (d.id === 'msg_channel_suspended' || /does not exist|has been suspended/i.test(d.text))) {
            aus = true; ws = null; try { s.close(); } catch (er) {} clearTimeout(wache); clearTimeout(antwort); melde('fehlt'); return;
          }
          else if (d.art === 'nachricht' && d.kanal === kanal) { try { ruf.nachricht && ruf.nachricht(d); } catch (er) {} }
        }
      };
      s.onclose = () => { if (s !== ws) return; ws = null; clearTimeout(wache); clearTimeout(antwort); if (!aus) planen(); };
      s.onerror = () => { /* onclose folgt und plant den nächsten Versuch */ };
    }
    function planen(sofort) {
      if (aus) return;
      const warte = sofort ? 400 : Math.min(30000, 1000 * 2 ** Math.min(versuch, 5)) * (0.85 + Math.random() * 0.3);
      versuch++;
      melde('getrennt', { sekunden: Math.max(1, Math.round(warte / 1000)) });
      clearTimeout(wieder); wieder = setTimeout(oeffnen, warte);
    }
    oeffnen();
    return {
      kanal,
      trennen() {
        aus = true; clearTimeout(wieder); clearTimeout(wache); clearTimeout(antwort);
        if (ws) { const s = ws; ws = null; try { s.close(); } catch (e) {} }
      },
      get verbunden() { return drin && !!ws; }
    };
  }

  return { zeileLesen, deuten, stimmeAus, kanalAus, anzeigename, verbinden, ADRESSE };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = LiveChat;
