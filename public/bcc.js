/*!
 * Bernd's Cookie Consent (BCC) v2.1.0
 * Leichtgewichtiges, DSGVO-orientiertes Consent-Banner für Webflow und statische Seiten.
 * MIT License
 *
 * Einbindung (Webflow: Project Settings > Custom Code > Head Code, ganz oben):
 *   <script src="https://DEINE-DOMAIN/bcc.js"
 *     data-lang="de"
 *     data-privacy-url="/datenschutz"
 *     data-imprint-url="/impressum"
 *     data-color="#0073e6"></script>
 *
 * Grundprinzip: Blockiert wird nur, was ausdrücklich markiert ist. Webflow-eigene
 * Skripte (jQuery, webflow.js, Interactions) bleiben unberührt.
 *
 * Skripte blockieren:
 *   <script type="text/plain" data-bcc="statistics" src="https://..."></script>
 *   <script type="text/plain" data-bcc="marketing">fbq('init', '...');</script>
 *
 * iframes blockieren (zuverlässig nur mit data-bcc-src statt src):
 *   <iframe data-bcc-src="https://www.youtube-nocookie.com/embed/..." data-bcc="marketing"></iframe>
 *
 * Einstellungen erneut öffnen: beliebiges Element mit data-bcc-open, z. B. Footer-Link.
 * Prüfmodus: Seite mit ?bcc-audit aufrufen oder data-debug="true" setzen, Ergebnis in der Konsole.
 */
(function () {
  'use strict';
  if (window.BCC && window.BCC.__loaded) return;

  var VERSION = '2.1.0';

  /* ------------------------------------------------------------------ */
  /* Konfiguration                                                       */
  /* ------------------------------------------------------------------ */
  var script = document.currentScript || (function () {
    var s = document.querySelectorAll('script[src*="bcc"]');
    return s[s.length - 1];
  })();
  var ds = (script && script.dataset) || {};

  function bool(v, def) {
    if (v === undefined) return def;
    return v !== 'false' && v !== '0' && v !== 'off';
  }

  var cfg = {
    lang: (ds.lang || document.documentElement.lang || 'de').slice(0, 2).toLowerCase(),
    privacyUrl: ds.privacyUrl || '/datenschutz',
    imprintUrl: ds.imprintUrl || '',
    color: ds.color || '#0073e6',
    theme: ds.theme || 'light',              // light | dark
    layout: ds.layout || 'box',              // box | bar | modal
    position: ds.position || 'bottom-right', // bottom-right | bottom-left | bottom-center (nur bei layout=box)
    cookieName: ds.cookieName || 'bcc_consent',
    expiryDays: parseInt(ds.expiryDays || '365', 10),
    rejectExpiryDays: parseInt(ds.rejectExpiryDays || ds.expiryDays || '365', 10),
    policyVersion: ds.policyVersion || '1',
    consentMode: bool(ds.consentMode, true),
    floatButton: bool(ds.floatButton, false),
    blockIframes: bool(ds.blockIframes, true),
    reloadOnRevoke: bool(ds.reloadOnRevoke, true),
    respectGpc: bool(ds.respectGpc, false),
    logEndpoint: ds.logEndpoint || '',
    debug: bool(ds.debug, false) || /[?&]bcc-audit\b/.test(location.search),
    categories: (ds.categories || 'necessary,preferences,statistics,marketing').split(',').map(function (c) { return c.trim(); }),
    companyName: ds.company || ''
  };
  if (cfg.categories.indexOf('necessary') < 0) cfg.categories.unshift('necessary');

  /* Cookies, die beim Widerruf einer Kategorie gelöscht werden (* = Platzhalter).
     Ergänzen per data-cookies="statistics:_pk_*,_pk_ses*;marketing:_ttp" */
  var COOKIES = {
    preferences: [],
    statistics: ['_ga', '_ga_*', '_gid', '_gat*', '_hj*', '_clck', '_clsk', '_pk_*', 'mtm_*'],
    marketing: ['_fbp', '_fbc', '_gcl_*', 'li_*', 'lidc', 'bcookie', '_uet*', 'hubspotutk', '__hs*', '_ttp', '_tt_*', '_pin_*']
  };
  if (ds.cookies) {
    ds.cookies.split(';').forEach(function (part) {
      var p = part.split(':');
      if (p.length < 2) return;
      var cat = p[0].trim();
      COOKIES[cat] = (COOKIES[cat] || []).concat(p[1].split(',').map(function (x) { return x.trim(); }).filter(Boolean));
    });
  }

  /* ------------------------------------------------------------------ */
  /* Texte                                                               */
  /* ------------------------------------------------------------------ */
  var I18N = {
    de: {
      title: 'Datenschutzeinstellungen',
      intro: 'Wir verwenden Cookies und ähnliche Technologien. Einige sind für den Betrieb der Website notwendig, andere helfen uns, die Website zu verbessern oder Inhalte externer Anbieter anzuzeigen. Sie können Ihre Auswahl jederzeit unter „Cookie-Einstellungen“ ändern.',
      acceptAll: 'Alle akzeptieren',
      necessaryOnly: 'Nur notwendige',
      settings: 'Einstellungen',
      saveSelection: 'Auswahl speichern',
      back: 'Zurück',
      privacy: 'Datenschutzerklärung',
      imprint: 'Impressum',
      reopen: 'Cookie-Einstellungen',
      close: 'Schließen',
      alwaysOn: 'Immer aktiv',
      services: 'Einzeln freigegebene Dienste',
      cats: {
        necessary: { label: 'Notwendig', desc: 'Erforderlich für Grundfunktionen wie Seitennavigation, Formulare und das Speichern dieser Einstellung.' },
        preferences: { label: 'Präferenzen', desc: 'Ermöglichen das Merken von Einstellungen wie Sprache oder Region.' },
        statistics: { label: 'Statistik', desc: 'Helfen zu verstehen, wie Besucher die Website nutzen, z. B. durch Nutzungsanalysen.' },
        marketing: { label: 'Marketing & externe Medien', desc: 'Werden von Drittanbietern gesetzt, z. B. für eingebettete Videos, Karten oder Werbung.' }
      },
      ph: {
        text: 'Dieser Inhalt wird von {provider} bereitgestellt. Beim Laden werden Daten an {provider} übertragen.',
        loadOnce: 'Inhalt einmal laden',
        loadAlways: '{provider} immer erlauben'
      }
    },
    en: {
      title: 'Privacy settings',
      intro: 'We use cookies and similar technologies. Some are necessary to run this website, others help us improve it or display content from third-party providers. You can change your choice at any time under "Cookie settings".',
      acceptAll: 'Accept all',
      necessaryOnly: 'Necessary only',
      settings: 'Settings',
      saveSelection: 'Save selection',
      back: 'Back',
      privacy: 'Privacy policy',
      imprint: 'Imprint',
      reopen: 'Cookie settings',
      close: 'Close',
      alwaysOn: 'Always on',
      services: 'Individually allowed services',
      cats: {
        necessary: { label: 'Necessary', desc: 'Required for basic functions such as navigation, forms and storing this setting.' },
        preferences: { label: 'Preferences', desc: 'Allow the site to remember choices such as language or region.' },
        statistics: { label: 'Statistics', desc: 'Help us understand how visitors use the site, e.g. through usage analytics.' },
        marketing: { label: 'Marketing & external media', desc: 'Set by third parties, e.g. for embedded videos, maps or advertising.' }
      },
      ph: {
        text: 'This content is provided by {provider}. Loading it transfers data to {provider}.',
        loadOnce: 'Load once',
        loadAlways: 'Always allow {provider}'
      }
    }
  };
  var T = I18N[cfg.lang] || I18N.de;

  /* ------------------------------------------------------------------ */
  /* Hilfsfunktionen                                                     */
  /* ------------------------------------------------------------------ */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function uuid() {
    try { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function keys(o) { return o ? Object.keys(o) : []; }
  function warn(msg, extra) { if (!cfg.debug) return; try { console.warn('[BCC] ' + msg, extra || ''); } catch (e) {} }

  /* ------------------------------------------------------------------ */
  /* Speicherung                                                         */
  /* ------------------------------------------------------------------ */
  function readCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function writeCookie(name, value, days) {
    var d = new Date();
    d.setTime(d.getTime() + days * 864e5);
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + d.toUTCString() + '; path=/; SameSite=Lax' + secure;
  }
  function removeCookie(name) {
    var exp = '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie = name + exp;
    var parts = location.hostname.split('.');
    for (var i = 0; i < parts.length - 1; i++) {
      var dom = parts.slice(i).join('.');
      document.cookie = name + exp + '; domain=' + dom;
      document.cookie = name + exp + '; domain=.' + dom;
    }
  }
  function cookieNames() {
    return document.cookie ? document.cookie.split('; ').map(function (c) { return c.split('=')[0]; }) : [];
  }
  function deleteCookiesFor(cat) {
    var pats = (COOKIES[cat] || []).map(function (p) {
      return new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
    });
    if (!pats.length) return;
    cookieNames().forEach(function (n) {
      if (n === cfg.cookieName) return;
      if (pats.some(function (re) { return re.test(n); })) removeCookie(n);
    });
  }

  var state = null; // { id, v, t, c: {necessary:true, ...}, s: {youtube:'YouTube'} }

  function isRejection(c, s) {
    return !cfg.categories.some(function (k) { return k !== 'necessary' && c[k]; }) && !keys(s).length;
  }
  function load() {
    var raw = readCookie(cfg.cookieName);
    if (!raw) { try { raw = localStorage.getItem(cfg.cookieName); } catch (e) {} }
    if (!raw) return null;
    try {
      var obj = JSON.parse(raw);
      if (!obj || obj.v !== cfg.policyVersion || !obj.c) return null;
      var days = isRejection(obj.c, obj.s) ? cfg.rejectExpiryDays : cfg.expiryDays;
      if (obj.t && Date.now() - obj.t > days * 864e5) return null;
      obj.s = obj.s || {};
      return obj;
    } catch (e) { return null; }
  }
  function save(consent, services, source) {
    state = { id: (state && state.id) || uuid(), v: cfg.policyVersion, t: Date.now(), c: consent, s: services || {} };
    if (source) state.src = source;
    var raw = JSON.stringify(state);
    var days = isRejection(consent, services) ? cfg.rejectExpiryDays : cfg.expiryDays;
    writeCookie(cfg.cookieName, raw, days);
    try { localStorage.setItem(cfg.cookieName, raw); } catch (e) {}
  }
  function clearStored() {
    state = null;
    removeCookie(cfg.cookieName);
    try { localStorage.removeItem(cfg.cookieName); } catch (e) {}
  }
  function allowed(cat) {
    if (cat === 'necessary') return true;
    return !!(state && state.c && state.c[cat]);
  }
  function serviceAllowed(key) { return !!(state && state.s && state.s[key]); }

  /* Nachweis: Einwilligung an eigenen Endpunkt melden (optional, data-log-endpoint) */
  function logConsent() {
    if (!cfg.logEndpoint || !state) return;
    var payload = JSON.stringify({
      id: state.id, v: state.v, t: state.t, c: state.c, s: keys(state.s), src: state.src || 'banner',
      url: location.origin + location.pathname, lang: cfg.lang, bcc: VERSION
    });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(cfg.logEndpoint, new Blob([payload], { type: 'text/plain' }))) return;
      fetch(cfg.logEndpoint, { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'text/plain' } });
    } catch (e) {}
  }

  /* ------------------------------------------------------------------ */
  /* Google Consent Mode v2                                              */
  /* Default und (bei wiederkehrenden Besuchern) Update sofort, vor GTM. */
  /* ------------------------------------------------------------------ */
  function pushConsentMode(c) {
    if (!cfg.consentMode) return;
    var g = function (v) { return v ? 'granted' : 'denied'; };
    window.gtag('consent', 'update', {
      ad_storage: g(c.marketing),
      ad_user_data: g(c.marketing),
      ad_personalization: g(c.marketing),
      analytics_storage: g(c.statistics),
      functionality_storage: g(c.preferences),
      personalization_storage: g(c.preferences)
    });
    var ev = { event: 'bcc_consent' };
    cfg.categories.forEach(function (cat) { ev['bcc_' + cat] = !!c[cat]; });
    window.dataLayer.push(ev);
  }

  state = load();

  // Global Privacy Control: auf Wunsch als Ablehnung werten, ohne Banner
  if (!state && cfg.respectGpc && navigator.globalPrivacyControl === true) {
    var gpc = {};
    cfg.categories.forEach(function (k) { gpc[k] = k === 'necessary'; });
    save(gpc, {}, 'gpc');
    logConsent();
  }

  if (cfg.consentMode) {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    window.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
      functionality_storage: 'denied',
      personalization_storage: 'denied',
      security_storage: 'granted',
      wait_for_update: 500
    });
    if (state) pushConsentMode(state.c);
  }

  /* ------------------------------------------------------------------ */
  /* Blockierte Skripte freigeben, in Dokumentreihenfolge                */
  /* Externe Skripte ohne async werden abgewartet, bevor das nächste     */
  /* läuft, damit Bibliothek + Init-Code zuverlässig funktionieren.      */
  /* ------------------------------------------------------------------ */
  function scriptAllowed(n) {
    return n.getAttribute('data-bcc').split(',').every(function (c) { return allowed(c.trim()); });
  }
  var releasing = false, releaseAgain = false;
  function releaseScripts() {
    if (releasing) { releaseAgain = true; return; }
    var nodes = Array.prototype.filter.call(
      document.querySelectorAll('script[type="text/plain"][data-bcc]'),
      function (n) { return !n.__bccDone && scriptAllowed(n); }
    );
    if (!nodes.length) return;
    releasing = true;
    var i = 0;
    (function next() {
      if (i >= nodes.length) {
        releasing = false;
        if (releaseAgain) { releaseAgain = false; releaseScripts(); }
        return;
      }
      var old = nodes[i++];
      old.__bccDone = true;
      var s = document.createElement('script');
      Array.prototype.forEach.call(old.attributes, function (a) {
        if (a.name === 'type' || a.name === 'data-bcc' || a.name === 'data-bcc-type') return;
        s.setAttribute(a.name, a.value);
      });
      s.type = old.getAttribute('data-bcc-type') || 'text/javascript';
      s.setAttribute('data-bcc-released', old.getAttribute('data-bcc'));
      var external = old.hasAttribute('src');
      var wait = external && !old.hasAttribute('async');
      if (external) {
        s.async = old.hasAttribute('async');
        if (wait) {
          var done = false;
          s.onload = s.onerror = function () { if (!done) { done = true; next(); } };
        }
      } else {
        s.text = old.textContent;
      }
      if (old.parentNode) old.parentNode.replaceChild(s, old);
      else document.head.appendChild(s);
      if (!wait) next();
    })();
  }

  /* ------------------------------------------------------------------ */
  /* iframes blockieren und Platzhalter anzeigen                         */
  /* ------------------------------------------------------------------ */
  var PROVIDERS = [
    { re: /youtube(-nocookie)?\.com|youtu\.be/i, name: 'YouTube', cat: 'marketing' },
    { re: /vimeo\.com/i, name: 'Vimeo', cat: 'marketing' },
    { re: /google\.[a-z.]+\/maps|maps\.google|maps\.googleapis/i, name: 'Google Maps', cat: 'marketing' },
    { re: /openstreetmap\.org/i, name: 'OpenStreetMap', cat: 'marketing' },
    { re: /facebook\.com|instagram\.com/i, name: 'Meta', cat: 'marketing' },
    { re: /linkedin\.com/i, name: 'LinkedIn', cat: 'marketing' },
    { re: /calendly\.com/i, name: 'Calendly', cat: 'marketing' },
    { re: /hubspot\.com|hsforms/i, name: 'HubSpot', cat: 'marketing' }
  ];

  function detect(src) {
    for (var i = 0; i < PROVIDERS.length; i++) if (PROVIDERS[i].re.test(src)) return PROVIDERS[i];
    return null;
  }

  function iframeAllowed(f) {
    if (!f.__bcc) return false;
    var catsOk = f.__bcc.cat.split(',').every(function (c) { return allowed(c.trim()); });
    return catsOk || serviceAllowed(f.__bcc.key);
  }

  function blockIframe(f) {
    if (f.__bcc) return;
    var markedSrc = f.getAttribute('data-bcc-src');
    var liveSrc = f.getAttribute('src');
    var src = markedSrc || liveSrc || '';
    if (!src || src === 'about:blank') return;
    var p = detect(src);
    var cat = f.getAttribute('data-bcc') || (p && p.cat);
    if (!cat) return;
    var provider = f.getAttribute('data-bcc-provider') || (p && p.name) || cat;
    f.__bcc = {
      src: src, cat: cat, provider: provider,
      key: f.getAttribute('data-bcc-service') || slug(provider),
      auto: !markedSrc
    };
    if (!markedSrc) {
      // Automatisch erkannt: Die Anfrage kann bereits erfolgt sein. Nur als Notlösung gedacht.
      f.setAttribute('data-bcc-src', src);
      if (!iframeAllowed(f)) f.setAttribute('src', 'about:blank');
      warn('iframe von ' + provider + ' wurde automatisch erkannt. Die Anfrage kann schon vor der Einwilligung erfolgt sein. Bitte src durch data-bcc-src ersetzen:', src);
    }
    if (!f.getAttribute('data-bcc')) f.setAttribute('data-bcc', cat);
    if (iframeAllowed(f)) { loadIframe(f); return; }
    showPlaceholder(f);
  }

  function loadIframe(f) {
    if (!f.__bcc || f.__bcc.loaded) return;
    f.__bcc.loaded = true;
    if (f.getAttribute('src') !== f.__bcc.src) f.setAttribute('src', f.__bcc.src);
    if (f.__bcc.ph && f.__bcc.ph.parentNode) f.__bcc.ph.parentNode.removeChild(f.__bcc.ph);
    f.style.display = f.__bcc.display || '';
  }

  function showPlaceholder(f) {
    if (f.__bcc.ph) return;
    var ph = document.createElement('div');
    ph.className = 'bcc-ph';
    var w = f.getAttribute('width'), h = f.getAttribute('height');
    if (f.style.width) ph.style.width = f.style.width; else if (w) ph.style.width = /%|px/.test(w) ? w : w + 'px';
    if (f.style.height) ph.style.height = f.style.height; else if (h) ph.style.height = /%|px/.test(h) ? h : h + 'px';
    if (!ph.style.height) ph.style.aspectRatio = '16 / 9';
    var prov = f.__bcc.provider;
    ph.innerHTML =
      '<div class="bcc-ph-inner">' +
        '<p>' + esc(T.ph.text.replace(/\{provider\}/g, prov)) + '</p>' +
        '<div class="bcc-ph-actions">' +
          '<button type="button" class="bcc-btn bcc-btn-primary" data-bcc-ph="once">' + esc(T.ph.loadOnce) + '</button>' +
          '<button type="button" class="bcc-btn bcc-btn-secondary" data-bcc-ph="always">' + esc(T.ph.loadAlways.replace(/\{provider\}/g, prov)) + '</button>' +
        '</div>' +
        '<a href="' + esc(cfg.privacyUrl) + '" target="_blank" rel="noopener">' + esc(T.privacy) + '</a>' +
      '</div>';
    ph.querySelector('[data-bcc-ph="once"]').addEventListener('click', function () { loadIframe(f); });
    ph.querySelector('[data-bcc-ph="always"]').addEventListener('click', function () {
      // Einwilligung nur für diesen Dienst, nicht für die ganze Kategorie
      var s = {};
      keys(state && state.s).forEach(function (k) { s[k] = state.s[k]; });
      s[f.__bcc.key] = prov;
      apply(currentConsent(), s, 'placeholder');
    });
    f.__bcc.display = f.style.display;
    f.style.display = 'none';
    f.parentNode.insertBefore(ph, f);
    f.__bcc.ph = ph;
  }

  function scanIframes() {
    if (!cfg.blockIframes) {
      Array.prototype.forEach.call(document.querySelectorAll('iframe[data-bcc-src]'), blockIframe);
      return;
    }
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), blockIframe);
  }
  function releaseIframes() {
    Array.prototype.forEach.call(document.querySelectorAll('iframe[data-bcc],iframe[data-bcc-src]'), function (f) {
      if (!f.__bcc) blockIframe(f);
      if (iframeAllowed(f)) loadIframe(f);
    });
  }

  // Markierte iframes immer, unmarkierte bekannte Anbieter optional abfangen, sobald sie ins DOM kommen
  if (window.MutationObserver) {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n.nodeType !== 1) continue;
          var list = n.tagName === 'IFRAME' ? [n] : (n.querySelectorAll ? n.querySelectorAll('iframe') : []);
          Array.prototype.forEach.call(list, function (f) {
            if (cfg.blockIframes || f.hasAttribute('data-bcc-src')) blockIframe(f);
          });
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ------------------------------------------------------------------ */
  /* Consent anwenden                                                    */
  /* ------------------------------------------------------------------ */
  var listeners = [];
  function currentConsent() {
    var c = {};
    cfg.categories.forEach(function (k) { c[k] = k === 'necessary' ? true : allowed(k); });
    return c;
  }
  function notify(consent) {
    try { document.dispatchEvent(new CustomEvent('bcc:consent', { detail: { consent: consent, services: keys(state && state.s) } })); } catch (e) {}
    listeners.forEach(function (fn) { try { fn(consent); } catch (e) {} });
  }
  function apply(consent, services, source) {
    var prev = state;
    if (!services) services = (prev && prev.s) || {};
    var revokedCats = prev ? cfg.categories.filter(function (k) { return prev.c[k] && !consent[k]; }) : [];
    var revokedServices = prev ? keys(prev.s).filter(function (k) { return !services[k]; }) : [];

    save(consent, services, source || 'banner');
    pushConsentMode(consent);
    logConsent();

    if (revokedCats.length || revokedServices.length) {
      // Widerruf: Cookies der Kategorie löschen; bereits laufende Skripte und geladene
      // iframes lassen sich nur durch Neuladen der Seite stoppen.
      revokedCats.forEach(deleteCookiesFor);
      notify(consent);
      if (cfg.reloadOnRevoke) { hide(); location.reload(); return; }
    } else {
      notify(consent);
    }
    releaseScripts();
    releaseIframes();
    syncToggles();
    hide();
  }

  /* ------------------------------------------------------------------ */
  /* Prüfmodus: findet, was trotz Banner vor der Einwilligung lädt       */
  /* ------------------------------------------------------------------ */
  var TRACKERS = /googletagmanager\.com|google-analytics\.com|connect\.facebook\.net|snap\.licdn\.com|ads\.linkedin\.com|static\.hotjar\.com|clarity\.ms|bat\.bing\.com|js\.hs-scripts\.com|js\.hs-analytics\.net|analytics\.tiktok\.com|doubleclick\.net|googleadservices\.com|matomo|plausible\.io|leadinfo|leadfeeder|albacross/i;
  function isExternal(url) {
    try { return new URL(url, location.href).hostname !== location.hostname; } catch (e) { return false; }
  }
  function audit() {
    var out = [];
    function add(level, what, detail) { out.push({ Stufe: level, Befund: what, Detail: detail }); }

    Array.prototype.forEach.call(document.querySelectorAll('script[src]'), function (s) {
      var src = s.getAttribute('src');
      if (s.type === 'text/plain' || s.hasAttribute('data-bcc-released') || s === script) return;
      if (TRACKERS.test(src)) {
        add('kritisch', 'Tracking-Skript lädt ohne data-bcc', src + (/googletagmanager\.com\/gtm\.js/.test(src) ? ' (nur zulässig, wenn alle Tags in GTM per Consent Mode gesteuert sind)' : ''));
      } else if (isExternal(src)) {
        add('prüfen', 'Externes Skript ohne data-bcc', src);
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) {
      var src = f.getAttribute('data-bcc-src') || f.getAttribute('src') || '';
      if (!src || src === 'about:blank' || !isExternal(src)) return;
      if (!f.__bcc) add('kritisch', 'Externes iframe ohne Kennzeichnung', src);
      else if (f.__bcc.auto) add('kritisch', 'iframe nur automatisch erkannt, Anfrage evtl. schon vor Einwilligung', src);
    });
    Array.prototype.forEach.call(document.querySelectorAll('link[href*="fonts.googleapis.com"],link[href*="fonts.gstatic.com"],script[src*="webfont.js"]'), function (n) {
      add('kritisch', 'Google Fonts / WebFont Loader von Google-Servern', n.getAttribute('href') || n.getAttribute('src'));
    });
    if (!state) {
      cookieNames().forEach(function (n) {
        if (n && n !== cfg.cookieName) add('prüfen', 'Cookie vor Einwilligung gesetzt', n);
      });
    }
    try {
      (performance.getEntriesByType('resource') || []).forEach(function (r) {
        if (TRACKERS.test(r.name) && !state) add('kritisch', 'Anfrage an Tracking-Dienst vor Einwilligung', r.name);
      });
    } catch (e) {}

    if (cfg.debug) {
      try {
        console.groupCollapsed('[BCC] Prüfung: ' + out.length + ' Befund(e)');
        if (out.length && console.table) console.table(out); else console.log(out.length ? out : 'Keine Auffälligkeiten.');
        console.groupEnd();
      } catch (e) {}
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* UI                                                                  */
  /* ------------------------------------------------------------------ */
  var CSS =
    ':root{--bcc-accent:' + cfg.color + '}' +
    '.bcc-root{position:fixed;inset:0;z-index:2147483000;display:none;font-size:15px;line-height:1.5;color:#1f2933;pointer-events:none}' +
    '.bcc-root.bcc-open{display:block}' +
    '.bcc-root *{box-sizing:border-box;font-family:inherit}' +
    '.bcc-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.45);pointer-events:auto;opacity:0;transition:opacity .2s}' +
    '.bcc-open .bcc-backdrop{opacity:1}' +
    '.bcc-dialog{position:absolute;background:#fff;border-radius:12px;box-shadow:0 12px 40px rgba(0,0,0,.25);width:min(440px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;pointer-events:auto;padding:22px 24px;outline:none}' +
    '.bcc-layout-box.bcc-pos-bottom-right .bcc-dialog{right:16px;bottom:16px}' +
    '.bcc-layout-box.bcc-pos-bottom-left .bcc-dialog{left:16px;bottom:16px}' +
    '.bcc-layout-box.bcc-pos-bottom-center .bcc-dialog{left:50%;bottom:16px;transform:translateX(-50%)}' +
    '.bcc-layout-box .bcc-backdrop{display:none}' +
    '.bcc-layout-bar .bcc-dialog{left:0;right:0;bottom:0;width:100%;max-width:none;border-radius:12px 12px 0 0}' +
    '.bcc-layout-bar .bcc-backdrop{display:none}' +
    '.bcc-layout-modal .bcc-dialog{left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100% - 32px))}' +
    '.bcc-root.bcc-settings .bcc-backdrop{display:block}' +
    '.bcc-title{font-size:18px;font-weight:600;margin:0 0 8px}' +
    '.bcc-text{margin:0 0 14px;font-size:14px}' +
    '.bcc-links{font-size:13px;margin-top:12px;display:flex;gap:14px;flex-wrap:wrap}' +
    '.bcc-links a,.bcc-ph a{color:var(--bcc-accent);text-decoration:underline}' +
    '.bcc-actions{display:flex;gap:8px;flex-wrap:wrap}' +
    '.bcc-actions .bcc-btn-choice{flex:1 1 0;min-width:140px}' +
    '.bcc-btn{appearance:none;border:1px solid transparent;border-radius:8px;padding:10px 14px;font-size:14px;font-weight:600;cursor:pointer;line-height:1.2;transition:filter .15s}' +
    '.bcc-btn:hover{filter:brightness(.92)}' +
    '.bcc-btn:focus-visible,.bcc-switch input:focus-visible+.bcc-slider{outline:3px solid var(--bcc-accent);outline-offset:2px}' +
    /* Gleichwertige Entscheidungs-Buttons: identische Gestaltung für Zustimmen und Ablehnen */
    '.bcc-btn-choice{background:var(--bcc-accent);color:#fff;border-color:var(--bcc-accent)}' +
    '.bcc-btn-primary{background:var(--bcc-accent);color:#fff}' +
    '.bcc-btn-secondary{background:#fff;color:#1f2933;border-color:#c5ccd3}' +
    '.bcc-btn-link{background:none;color:#1f2933;text-decoration:underline;font-weight:500;padding-left:4px;padding-right:4px}' +
    '.bcc-cat{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid #e5e9ed}' +
    '.bcc-cat:first-of-type{border-top:0}' +
    '.bcc-cat-body{flex:1}' +
    '.bcc-cat-label{font-weight:600;font-size:14px;display:block}' +
    '.bcc-cat-desc{font-size:13px;color:#52606d;margin:2px 0 0}' +
    '.bcc-cat-always{font-size:12px;color:#52606d;white-space:nowrap;padding-top:4px}' +
    '.bcc-services{margin-top:4px;padding-top:10px;border-top:1px solid #e5e9ed}' +
    '.bcc-services[hidden]{display:none}' +
    '.bcc-services-title{font-weight:600;font-size:13px;margin:0 0 4px}' +
    '.bcc-services .bcc-cat{padding:8px 0;border-top:0}' +
    '.bcc-switch{position:relative;display:inline-block;width:42px;height:24px;flex:none;margin-top:2px}' +
    '.bcc-switch input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}' +
    '.bcc-slider{position:absolute;inset:0;background:#c5ccd3;border-radius:24px;transition:background .2s;pointer-events:none}' +
    '.bcc-slider:before{content:"";position:absolute;width:18px;height:18px;left:3px;top:3px;background:#fff;border-radius:50%;transition:transform .2s}' +
    '.bcc-switch input:checked+.bcc-slider{background:var(--bcc-accent)}' +
    '.bcc-switch input:checked+.bcc-slider:before{transform:translateX(18px)}' +
    '.bcc-switch input:disabled+.bcc-slider{opacity:.5}' +
    '.bcc-view{display:none}.bcc-view.bcc-active{display:block}' +
    '.bcc-float{position:fixed;left:16px;bottom:16px;z-index:2147482999;background:var(--bcc-accent);color:#fff;border:0;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:600;line-height:1.2;font-family:inherit;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.2)}' +
    '.bcc-ph{display:flex;align-items:center;justify-content:center;background:#f1f4f7;border:1px dashed #c5ccd3;border-radius:8px;max-width:100%;color:#1f2933;font-size:14px;line-height:1.5;text-align:center}' +
    '.bcc-ph-inner{padding:20px;max-width:420px}' +
    '.bcc-ph-inner p{margin:0 0 12px}' +
    '.bcc-ph-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:10px}' +
    '.bcc-ph a{font-size:13px}' +
    '.bcc-theme-dark .bcc-dialog{background:#1f2933;color:#f5f7fa}' +
    '.bcc-theme-dark .bcc-btn-secondary{background:#323f4b;color:#f5f7fa;border-color:#52606d}' +
    '.bcc-theme-dark .bcc-btn-link{color:#f5f7fa}' +
    '.bcc-theme-dark .bcc-cat,.bcc-theme-dark .bcc-services{border-color:#3e4c59}' +
    '.bcc-theme-dark .bcc-cat-desc,.bcc-theme-dark .bcc-cat-always{color:#9aa5b1}' +
    '.bcc-theme-dark .bcc-slider{background:#52606d}' +
    '.bcc-theme-dark .bcc-links a{color:#8ec5ff}' +
    '@media (max-width:480px){.bcc-dialog{padding:18px 16px}.bcc-layout-box .bcc-dialog{left:8px!important;right:8px!important;bottom:8px!important;width:auto;transform:none!important}}' +
    '@media (prefers-reduced-motion:reduce){.bcc-backdrop,.bcc-slider,.bcc-slider:before{transition:none}}';

  var root, dialog, lastFocus, currentView = 'main', ui = {};

  function isModal() { return cfg.layout === 'modal' || currentView === 'settings'; }

  function buildUI() {
    var style = document.createElement('style');
    style.id = 'bcc-style';
    style.textContent = CSS;
    document.head.appendChild(style);

    root = document.createElement('div');
    root.className = 'bcc-root bcc-layout-' + cfg.layout + ' bcc-pos-' + cfg.position + ' bcc-theme-' + cfg.theme;
    root.setAttribute('lang', cfg.lang);

    var catsHtml = cfg.categories.map(function (k) {
      var c = T.cats[k] || { label: k, desc: '' };
      var nec = k === 'necessary';
      return '<div class="bcc-cat">' +
        '<label class="bcc-switch"><input type="checkbox" data-bcc-cat="' + esc(k) + '"' + (nec ? ' checked disabled' : '') +
          ' aria-label="' + esc(c.label) + '"><span class="bcc-slider"></span></label>' +
        '<div class="bcc-cat-body"><span class="bcc-cat-label">' + esc(c.label) + '</span>' +
        '<p class="bcc-cat-desc">' + esc(c.desc) + '</p></div>' +
        (nec ? '<span class="bcc-cat-always">' + esc(T.alwaysOn) + '</span>' : '') +
      '</div>';
    }).join('');

    var links = '<div class="bcc-links"><a href="' + esc(cfg.privacyUrl) + '">' + esc(T.privacy) + '</a>' +
      (cfg.imprintUrl ? '<a href="' + esc(cfg.imprintUrl) + '">' + esc(T.imprint) + '</a>' : '') + '</div>';

    root.innerHTML =
      '<div class="bcc-backdrop"></div>' +
      '<div class="bcc-dialog" role="dialog" aria-modal="false" aria-labelledby="bcc-title" aria-describedby="bcc-desc" tabindex="-1">' +
        '<div class="bcc-view bcc-view-main bcc-active">' +
          '<h2 class="bcc-title" id="bcc-title">' + esc(T.title) + '</h2>' +
          '<p class="bcc-text" id="bcc-desc">' + esc(T.intro) + '</p>' +
          '<div class="bcc-actions">' +
            '<button type="button" class="bcc-btn bcc-btn-choice" data-bcc-action="necessary">' + esc(T.necessaryOnly) + '</button>' +
            '<button type="button" class="bcc-btn bcc-btn-choice" data-bcc-action="accept-all">' + esc(T.acceptAll) + '</button>' +
          '</div>' +
          '<div class="bcc-actions" style="margin-top:6px">' +
            '<button type="button" class="bcc-btn bcc-btn-link" data-bcc-action="settings">' + esc(T.settings) + '</button>' +
          '</div>' + links +
        '</div>' +
        '<div class="bcc-view bcc-view-settings">' +
          '<h2 class="bcc-title">' + esc(T.title) + '</h2>' +
          '<div class="bcc-cats">' + catsHtml + '</div>' +
          '<div class="bcc-services" hidden><p class="bcc-services-title">' + esc(T.services) + '</p><div class="bcc-services-list"></div></div>' +
          '<div class="bcc-actions" style="margin-top:14px">' +
            '<button type="button" class="bcc-btn bcc-btn-choice" data-bcc-action="necessary">' + esc(T.necessaryOnly) + '</button>' +
            '<button type="button" class="bcc-btn bcc-btn-choice" data-bcc-action="save">' + esc(T.saveSelection) + '</button>' +
            '<button type="button" class="bcc-btn bcc-btn-choice" data-bcc-action="accept-all">' + esc(T.acceptAll) + '</button>' +
          '</div>' +
          '<div class="bcc-actions" style="margin-top:6px">' +
            '<button type="button" class="bcc-btn bcc-btn-link" data-bcc-action="back">' + esc(T.back) + '</button>' +
          '</div>' + links +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    dialog = root.querySelector('.bcc-dialog');
    ui.main = root.querySelector('.bcc-view-main');
    ui.settings = root.querySelector('.bcc-view-settings');
    ui.services = root.querySelector('.bcc-services');
    ui.servicesList = root.querySelector('.bcc-services-list');

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bcc-action]');
      if (!btn) return;
      var a = btn.getAttribute('data-bcc-action');
      if (a === 'accept-all') acceptAll();
      else if (a === 'necessary') necessaryOnly();
      else if (a === 'save') saveSelection();
      else if (a === 'settings') showView('settings');
      else if (a === 'back') showView('main');
    });
    root.querySelector('.bcc-backdrop').addEventListener('click', function () { if (state) hide(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (state) hide();
        else if (currentView === 'settings') showView('main');
        return;
      }
      if (e.key !== 'Tab' || !isModal()) return;
      var f = dialog.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])');
      f = Array.prototype.filter.call(f, function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    if (cfg.floatButton) {
      var fb = document.createElement('button');
      fb.type = 'button';
      fb.className = 'bcc-float';
      fb.textContent = T.reopen;
      fb.setAttribute('data-bcc-open', '');
      document.body.appendChild(fb);
    }
  }

  function renderServices() {
    if (!ui.services) return;
    var s = (state && state.s) || {};
    var ks = keys(s);
    ui.services.hidden = !ks.length;
    ui.servicesList.innerHTML = ks.map(function (k) {
      return '<div class="bcc-cat"><label class="bcc-switch"><input type="checkbox" checked data-bcc-service="' + esc(k) +
        '" data-bcc-service-name="' + esc(s[k]) + '" aria-label="' + esc(s[k]) + '"><span class="bcc-slider"></span></label>' +
        '<div class="bcc-cat-body"><span class="bcc-cat-label">' + esc(s[k]) + '</span></div></div>';
    }).join('');
  }
  function showView(name) {
    currentView = name;
    ui.main.classList.toggle('bcc-active', name === 'main');
    ui.settings.classList.toggle('bcc-active', name === 'settings');
    root.classList.toggle('bcc-settings', name === 'settings');
    dialog.setAttribute('aria-modal', isModal() ? 'true' : 'false');
    if (name === 'settings') renderServices();
    // Fokus auf den Dialog selbst, nicht auf einen Zustimmungs-Button (kein Vorlenken)
    try { dialog.focus({ preventScroll: true }); } catch (e) { dialog.focus(); }
  }
  function syncToggles() {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('[data-bcc-cat]'), function (i) {
      i.checked = allowed(i.getAttribute('data-bcc-cat'));
    });
    renderServices();
  }
  function show(view) {
    if (!root) buildUI();
    syncToggles();
    if (!root.classList.contains('bcc-open')) lastFocus = document.activeElement;
    root.classList.add('bcc-open');
    showView(view || 'main');
  }
  function hide() {
    if (!root || !root.classList.contains('bcc-open')) return;
    root.classList.remove('bcc-open', 'bcc-settings');
    currentView = 'main';
    if (lastFocus && lastFocus.focus && lastFocus !== document.body) { try { lastFocus.focus(); } catch (e) {} }
  }
  function acceptAll() {
    var c = {};
    cfg.categories.forEach(function (k) { c[k] = true; });
    apply(c, (state && state.s) || {});
  }
  function necessaryOnly() {
    var c = {};
    cfg.categories.forEach(function (k) { c[k] = k === 'necessary'; });
    apply(c, {});
  }
  function saveSelection() {
    var c = {}, s = {};
    cfg.categories.forEach(function (k) {
      var i = root.querySelector('[data-bcc-cat="' + k + '"]');
      c[k] = k === 'necessary' ? true : !!(i && i.checked);
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-bcc-service]'), function (i) {
      if (i.checked) s[i.getAttribute('data-bcc-service')] = i.getAttribute('data-bcc-service-name');
    });
    apply(c, s);
  }

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-bcc-open]');
    if (t) { e.preventDefault(); show('settings'); }
  });

  function init() {
    if (state) releaseScripts();
    scanIframes();
    if (!state) show('main');
    else if (cfg.floatButton) buildUI();
    if (cfg.debug) {
      if (document.readyState === 'complete') setTimeout(audit, 500);
      else window.addEventListener('load', function () { setTimeout(audit, 500); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* ------------------------------------------------------------------ */
  /* Öffentliche API                                                     */
  /* ------------------------------------------------------------------ */
  window.BCC = {
    __loaded: true,
    version: VERSION,
    open: function () { show('settings'); },
    close: hide,
    acceptAll: acceptAll,
    necessaryOnly: necessaryOnly,
    set: function (partial) {
      var c = currentConsent();
      for (var k in partial) if (k in c && k !== 'necessary') c[k] = !!partial[k];
      apply(c);
    },
    get: function () { return state ? JSON.parse(JSON.stringify(state.c)) : null; },
    services: function () { return keys(state && state.s); },
    id: function () { return state ? state.id : null; },
    has: function (cat) {
      if (cat && cat.indexOf('service:') === 0) return serviceAllowed(cat.slice(8));
      return allowed(cat);
    },
    on: function (fn) { listeners.push(fn); if (state) fn(currentConsent()); },
    reset: function () {
      cfg.categories.forEach(function (k) { if (k !== 'necessary') deleteCookiesFor(k); });
      clearStored(); syncToggles(); show('main');
    },
    audit: audit,
    config: cfg
  };
})();
