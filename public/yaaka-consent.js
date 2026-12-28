/*!
 * YAAKA Consent v3.3.1
 * Leichtgewichtiges, DSGVO-orientiertes Consent-Banner für Webflow und statische Seiten.
 * https://yaaka.io · MIT License
 *
 * Einbindung (Webflow: Project Settings > Custom Code > Head Code, ganz oben):
 *   <script src="https://DEINE-DOMAIN/yaaka-consent.js"
 *     data-lang="de"
 *     data-tone="informal"
 *     data-privacy-url="/datenschutz"
 *     data-imprint-url="/impressum"
 *     data-color="#0073e6"></script>
 *
 * Grundprinzip: Blockiert wird nur, was ausdrücklich markiert ist. Webflow-eigene
 * Skripte (jQuery, webflow.js, Interactions) bleiben unberührt.
 *
 * Skripte blockieren:
 *   <script type="text/plain" data-yc="statistics" src="https://..."></script>
 *   <script type="text/plain" data-yc="marketing">fbq('init', '...');</script>
 *
 * iframes blockieren (zuverlässig nur mit data-yc-src statt src):
 *   <iframe data-yc-src="https://www.youtube-nocookie.com/embed/..." data-yc="media"></iframe>
 *
 * Einstellungen erneut öffnen: beliebiges Element mit data-yc-open, z. B. Footer-Link.
 * Prüfmodus: Seite mit ?yc-audit aufrufen oder data-debug="true" setzen, Ergebnis in der Konsole.
 */
(function () {
  'use strict';
  if (window.YC && window.YC.__loaded) return;

  var VERSION = '3.3.1';
  var BRAND_NAME = 'YAAKA';
  var BRAND_URL = 'https://yaaka.io';

  /* ------------------------------------------------------------------ */
  /* Konfiguration                                                       */
  /* ------------------------------------------------------------------ */
  var script = document.currentScript || (function () {
    var s = document.querySelectorAll('script[src*="yaaka-consent"]');
    return s[s.length - 1];
  })();
  var ds = (script && script.dataset) || {};

  function bool(v, def) {
    if (v === undefined) return def;
    return v !== 'false' && v !== '0' && v !== 'off';
  }

  // "12" oder "12px"; alles andere gilt als nicht angegeben
  function px(v, max) {
    var m = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(v || '');
    return m ? Math.min(parseFloat(m[1]), max) : null;
  }
  // "#abc" oder "#aabbcc" -> [r, g, b]
  function hex(v) {
    var m = /^\s*#([0-9a-f]{3}|[0-9a-f]{6})\s*$/i.exec(v || '');
    if (!m) return null;
    var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
    return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); });
  }

  var LANG = (ds.lang || document.documentElement.lang || 'de').slice(0, 2).toLowerCase();
  var LKEY = LANG.charAt(0).toUpperCase() + LANG.slice(1); // data-privacy-url-en -> privacyUrlEn
  var cfg = {
    lang: LANG,
    informal: ds.tone === 'informal',        // Du statt Sie; Vorgabe: formal
    privacyUrl: ds['privacyUrl' + LKEY] || ds.privacyUrl || '/datenschutz',
    imprintUrl: ds['imprintUrl' + LKEY] || ds.imprintUrl || '',
    color: ds.color || '#0073e6',
    radius: px(ds.radius, 32),               // Karte, Platzhalter
    buttonRadius: px(ds.buttonRadius, 999),
    buttonColor: hex(ds.buttonColor),
    buttonText: hex(ds.buttonText),
    theme: ds.theme || 'light',              // light | dark
    layout: ds.layout || 'box',              // box | bar | modal
    position: ds.position || 'bottom-right', // bottom-right | bottom-left | bottom-center (nur bei layout=box)
    cookieName: ds.cookieName || 'yc_consent',
    expiryDays: parseInt(ds.expiryDays || '365', 10),
    rejectExpiryDays: parseInt(ds.rejectExpiryDays || ds.expiryDays || '365', 10),
    policyVersion: ds.policyVersion || '1',
    consentMode: bool(ds.consentMode, true),
    // auto: Wiederaufruf-Button nur, wenn die Seite keinen eigenen Link mit data-yc-open hat
    floatButton: ds.floatButton === undefined || ds.floatButton === 'auto' ? 'auto' : bool(ds.floatButton, true),
    blockIframes: bool(ds.blockIframes, true),
    reloadOnRevoke: bool(ds.reloadOnRevoke, true),
    respectGpc: bool(ds.respectGpc, false),
    branding: bool(ds.branding, true),
    webflowMaps: bool(ds.webflowMaps, true),
    autoBlock: bool(ds.autoBlock, true),
    allow: (ds.allow || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean),
    logEndpoint: ds.logEndpoint || '',
    debug: bool(ds.debug, false) || /[?&]yc-audit\b/.test(location.search),
    categories: (ds.categories || 'necessary,preferences,statistics,marketing,media').split(',').map(function (c) { return c.trim(); })
  };
  if (cfg.categories.indexOf('necessary') < 0) cfg.categories.unshift('necessary');
  // Bis 3.1 gehörten externe Medien zu "marketing". Wer data-categories ohne "media" gesetzt hat, behält das so.
  var MEDIA_IN_MARKETING = cfg.categories.indexOf('media') < 0;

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
      eyebrow: 'Datenschutz',
      activeOf: '{n} von {m} aktiv',
      title: 'Datenschutzeinstellungen',
      intro: 'Wir verwenden Cookies und \u00e4hnliche Technologien. Einige sind f\u00fcr den Betrieb der Website notwendig, andere helfen uns, die Website zu verbessern oder Inhalte externer Anbieter anzuzeigen. Sie k\u00f6nnen Ihre Auswahl jederzeit \u00e4ndern.',
      acceptAll: 'Alle akzeptieren',
      necessaryOnly: 'Nur notwendige',
      settings: 'Einstellungen',
      saveSelection: 'Auswahl speichern',
      back: 'Zur\u00fcck',
      privacy: 'Datenschutzerkl\u00e4rung',
      imprint: 'Impressum',
      reopen: 'Cookie-Einstellungen',
      alwaysOn: 'Immer aktiv',
      services: 'Einzeln freigegebene Dienste',
      brandPrefix: 'Consent by',
      cats: {
        necessary: { label: 'Notwendig', desc: 'Erforderlich f\u00fcr Grundfunktionen wie Seitennavigation, Formulare und das Speichern dieser Einstellung.' },
        preferences: { label: 'Pr\u00e4ferenzen', desc: 'Erm\u00f6glichen das Merken von Einstellungen wie Sprache oder Region.' },
        statistics: { label: 'Statistik', desc: 'Helfen zu verstehen, wie Besucher die Website nutzen, z. B. durch Nutzungsanalysen.' },
        marketing: { label: 'Marketing', desc: 'Werden von Drittanbietern gesetzt, um Werbung auszuspielen und ihren Erfolg zu messen.' },
        media: { label: 'Externe Medien', desc: 'Zeigen Inhalte externer Anbieter direkt auf der Seite, z. B. Videos, Karten oder Terminbuchungen. Dabei werden Daten an den Anbieter \u00fcbertragen.' },
        marketingMedia: { label: 'Marketing & externe Medien', desc: 'Werden von Drittanbietern gesetzt, z. B. f\u00fcr eingebettete Videos, Karten oder Werbung.' }
      },
      ph: {
        eyebrow: 'Externer Inhalt',
        text: 'Dieser Inhalt wird von {provider} bereitgestellt. Beim Laden werden Daten an {provider} \u00fcbertragen.',
        loadOnce: 'Inhalt einmal laden',
        loadAlways: '{provider} immer erlauben'
      }
    },
    en: {
      eyebrow: 'Privacy',
      activeOf: '{n} of {m} active',
      title: 'Privacy settings',
      intro: 'We use cookies and similar technologies. Some are necessary to run this website, others help us improve it or display content from third-party providers. You can change your choice at any time.',
      acceptAll: 'Accept all',
      necessaryOnly: 'Necessary only',
      settings: 'Settings',
      saveSelection: 'Save selection',
      back: 'Back',
      privacy: 'Privacy policy',
      imprint: 'Imprint',
      reopen: 'Cookie settings',
      alwaysOn: 'Always on',
      services: 'Individually allowed services',
      brandPrefix: 'Consent by',
      cats: {
        necessary: { label: 'Necessary', desc: 'Required for basic functions such as navigation, forms and storing this setting.' },
        preferences: { label: 'Preferences', desc: 'Allow the site to remember choices such as language or region.' },
        statistics: { label: 'Statistics', desc: 'Help us understand how visitors use the site, e.g. through usage analytics.' },
        marketing: { label: 'Marketing', desc: 'Set by third parties to show advertising and measure how well it works.' },
        media: { label: 'External media', desc: 'Show content from external providers directly on the page, e.g. videos, maps or appointment booking. This transfers data to the provider.' },
        marketingMedia: { label: 'Marketing & external media', desc: 'Set by third parties, e.g. for embedded videos, maps or advertising.' }
      },
      ph: {
        eyebrow: 'External content',
        text: 'This content is provided by {provider}. Loading it transfers data to {provider}.',
        loadOnce: 'Load once',
        loadAlways: 'Always allow {provider}'
      }
    }
  };
  // Du-Form: nur Texte, die von der Sie-Form oben abweichen. Alle anderen sprechen niemanden direkt an, Englisch kennt nur „you“.
  var INFORMAL = {
    de: {
      intro: I18N.de.intro.replace('Sie k\u00f6nnen Ihre Auswahl', 'Du kannst deine Auswahl')
    }
  };
  var TEXT_LANG = I18N[cfg.lang] ? cfg.lang : 'de';
  var T = I18N[TEXT_LANG];
  if (cfg.informal) keys(INFORMAL[TEXT_LANG]).forEach(function (k) { T[k] = INFORMAL[TEXT_LANG][k]; });
  if (MEDIA_IN_MARKETING) T.cats.marketing = T.cats.marketingMedia;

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
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function warn(msg, extra) { if (!cfg.debug) return; try { console.warn('[YAAKA Consent] ' + msg, extra || ''); } catch (e) {} }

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

  var state = null; // { id, v, t, c: {necessary:true, ...}, s: {youtube:'YouTube'}, src }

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
      // Entscheidung aus 3.1: "Marketing & externe Medien" war dort ein Schalter und gilt für beides weiter
      if (!MEDIA_IN_MARKETING && obj.c.media === undefined) obj.c.media = !!obj.c.marketing;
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
    if (cat === 'media' && MEDIA_IN_MARKETING) cat = 'marketing';
    return !!(state && state.c && state.c[cat]);
  }
  function serviceAllowed(key) { return !!(state && state.s && state.s[key]); }
  function stateFlags() {
    var f = {};
    cfg.categories.forEach(function (k) { f[k] = allowed(k); });
    return f;
  }

  /* Nachweis: Einwilligung an eigenen Endpunkt melden (optional, data-log-endpoint) */
  function logConsent() {
    if (!cfg.logEndpoint || !state) return;
    var payload = JSON.stringify({
      id: state.id, v: state.v, t: state.t, c: state.c, s: keys(state.s), src: state.src || 'banner',
      url: location.origin + location.pathname, lang: cfg.lang, yc: VERSION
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
    var ev = { event: 'yc_consent' };
    cfg.categories.forEach(function (cat) { ev['yc_' + cat] = !!c[cat]; });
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
  /* Dienstekatalog fuer das automatische Blockieren                     */
  /* cat: benoetigte Kategorie; "a|b" = eine von beiden genuegt.         */
  /* inline: Dienst wird auch an seinem Inline-Snippet erkannt.          */
  /* Ausnahmen pro Website: data-allow="recaptcha,google-maps"           */
  /* ------------------------------------------------------------------ */
  var CATALOG = [
    { id: 'google-tag-manager', name: 'Google Tag Manager', cat: 'statistics|marketing', inline: 1, re: /googletagmanager\.com\/(gtm\.js|ns\.html)/i },
    { id: 'google-ads', name: 'Google Ads', cat: 'marketing', inline: 1, re: /googletagmanager\.com\/gtag\/js\?[^"'\s]*id=(AW|DC)-|googleadservices\.com|googlesyndication\.com|doubleclick\.net/i },
    { id: 'google-analytics', name: 'Google Analytics', cat: 'statistics', inline: 1, re: /googletagmanager\.com\/gtag\/js|google-analytics\.com\/(analytics|ga|urchin)\.js/i },
    { id: 'meta-pixel', name: 'Meta Pixel', cat: 'marketing', inline: 1, re: /connect\.facebook\.net/i },
    { id: 'linkedin-insight', name: 'LinkedIn Insight Tag', cat: 'marketing', inline: 1, re: /snap\.licdn\.com|px\.ads\.linkedin\.com/i },
    { id: 'tiktok-pixel', name: 'TikTok Pixel', cat: 'marketing', inline: 1, re: /analytics\.tiktok\.com/i },
    { id: 'pinterest-tag', name: 'Pinterest Tag', cat: 'marketing', inline: 1, re: /s\.pinimg\.com\/ct\//i },
    { id: 'microsoft-ads', name: 'Microsoft Advertising', cat: 'marketing', inline: 1, re: /bat\.bing\.com/i },
    { id: 'microsoft-clarity', name: 'Microsoft Clarity', cat: 'statistics', inline: 1, re: /clarity\.ms\/tag/i },
    { id: 'hotjar', name: 'Hotjar', cat: 'statistics', inline: 1, re: /static\.hotjar\.com|script\.hotjar\.com/i },
    { id: 'hubspot', name: 'HubSpot', cat: 'marketing', re: /js\.hs-scripts\.com|js\.hs-analytics\.net|js\.hs-banner\.com|js\.usemessages\.com|js\.hsadspixel\.net|js\.hsforms\.net|share\.hsforms\.com|meetings\.hubspot\.com/i },
    { id: 'leadinfo', name: 'Leadinfo / Leadfeeder', cat: 'marketing', inline: 1, re: /leadinfo\.net|lfeeder\.com|leadfeeder\.com|albacross\.com/i },
    { id: 'matomo-cloud', name: 'Matomo Cloud', cat: 'statistics', inline: 1, re: /\.matomo\.cloud\//i },
    { id: 'youtube', name: 'YouTube', cat: 'media', re: /youtube(-nocookie)?\.com|youtu\.be|ytimg\.com/i },
    { id: 'vimeo', name: 'Vimeo', cat: 'media', re: /player\.vimeo\.com|vimeo\.com\/video/i },
    { id: 'google-maps', name: 'Google Maps', cat: 'media', re: /maps\.googleapis\.com|maps\.google\.|google\.[a-z.]+\/maps/i },
    { id: 'recaptcha', name: 'Google reCAPTCHA', cat: 'marketing', re: /google\.com\/recaptcha|gstatic\.com\/recaptcha|recaptcha\.net/i },
    { id: 'calendly', name: 'Calendly', cat: 'media', re: /calendly\.com/i },
    { id: 'meta-embed', name: 'Meta', cat: 'media', re: /facebook\.com\/(plugins|v\d)|instagram\.com\/(p|reel|embed)/i },
    { id: 'linkedin-embed', name: 'LinkedIn', cat: 'media', re: /linkedin\.com\/embed/i },
    { id: 'openstreetmap', name: 'OpenStreetMap', cat: 'media', re: /openstreetmap\.org/i }
  ];
  function findService(str, inline) {
    if (!str) return null;
    for (var i = 0; i < CATALOG.length; i++) {
      var sv = CATALOG[i];
      if (inline && !sv.inline) continue;
      if (sv.re.test(str)) return sv;
    }
    return null;
  }
  function allowedExpr(expr) {
    if (!expr) return false;
    return String(expr).split(',').every(function (part) {
      return part.split('|').some(function (c) { return allowed(c.trim()); });
    });
  }
  function svcAllowed(id) { return !!id && (cfg.allow.indexOf(id) >= 0 || serviceAllowed(id)); }
  function svcPermitted(sv) { return svcAllowed(sv.id) || allowedExpr(sv.cat); }
  function isJsType(t) { return !t || /^(text|application)\/(x-)?(java|ecma)script$|^module$/i.test(t); }

  /* Prueft ein Skript oder iframe; liefert den Dienst, wenn es warten muss.
     iframes werden dabei direkt auf data-yc-src umgestellt. */
  function inspectNode(node, parsed) {
    if (!cfg.autoBlock || !node || node.nodeType !== 1) return null;
    var tag = node.tagName;
    if (tag === 'SCRIPT') {
      if (node.hasAttribute('data-yc') || node.hasAttribute('data-yc-released') || node.hasAttribute('data-yc-ignore') || node === script) return null;
      if (!isJsType(node.getAttribute('type'))) return null;
      var src = node.getAttribute('src');
      var sv = src ? findService(src) : findService(node.text, true);
      return sv && !svcPermitted(sv) ? sv : null;
    }
    if (tag === 'IFRAME') {
      if (node.hasAttribute('data-yc-src') || node.hasAttribute('data-yc-ignore')) return null;
      var fsrc = node.getAttribute('src');
      var fv = findService(fsrc);
      if (fv && !svcPermitted(fv)) {
        node.setAttribute('data-yc-src', fsrc);
        node.removeAttribute('src');
        if (!node.hasAttribute('data-yc')) node.setAttribute('data-yc', fv.cat);
        if (!node.hasAttribute('data-yc-service')) node.setAttribute('data-yc-service', fv.id);
        if (!node.hasAttribute('data-yc-provider')) node.setAttribute('data-yc-provider', fv.name);
        if (parsed) node.setAttribute('data-yc-auto', ''); // stand schon im HTML: Anfrage kann bereits erfolgt sein
      }
    }
    return null;
  }

  /* Skripte, die per Code eingefuegt werden (z. B. GTM laedt gtag.js nach),
     werden vor dem Einfuegen angehalten und nach der Einwilligung unveraendert
     eingefuegt. So bleiben ihre onload-Handler erhalten. */
  var held = [], nativeInsert = Node.prototype.insertBefore;
  if (cfg.autoBlock && window.Node) (function () {
    var NP = Node.prototype, nativeAppend = NP.appendChild;
    function hold(node, parent, ref) {
      if (!node || node.nodeType !== 1 || (node.tagName !== 'SCRIPT' && node.tagName !== 'IFRAME')) return false;
      var sv = inspectNode(node);
      if (!sv) return false;
      node.__ycHeld = { parent: parent, ref: ref, svc: sv };
      held.push(node);
      warn(sv.name + ' wartet auf Einwilligung:', node.getAttribute('src') || '(inline)');
      return true;
    }
    NP.appendChild = function (n) { return hold(n, this, null) ? n : nativeAppend.call(this, n); };
    NP.insertBefore = function (n, r) { return hold(n, this, r) ? n : nativeInsert.call(this, n, r); };
    var EP = window.Element && Element.prototype;
    ['append', 'prepend'].forEach(function (m) {
      var orig = EP && EP[m];
      if (!orig) return;
      EP[m] = function () {
        var rest = [];
        for (var i = 0; i < arguments.length; i++) {
          var a = arguments[i];
          if (!(a && a.nodeType === 1 && hold(a, this, m === 'prepend' ? this.firstChild : null))) rest.push(a);
        }
        return orig.apply(this, rest);
      };
    });
  })();
  function releaseHeld() {
    var keep = [];
    held.forEach(function (n) {
      var h = n.__ycHeld;
      if (!svcPermitted(h.svc)) { keep.push(n); return; }
      n.setAttribute('data-yc-released', h.svc.id);
      var p = h.parent && h.parent.isConnected !== false ? h.parent : (document.head || document.documentElement);
      var r = h.ref && h.ref.parentNode === p ? h.ref : null;
      nativeInsert.call(p, n, r);
    });
    held = keep;
  }
  /* Skripte aus dem HTML: werden vor der Ausfuehrung auf text/plain gestellt */
  function autoMarkScript(n) {
    var sv = inspectNode(n);
    if (!sv) return;
    var t = n.getAttribute('type');
    if (t) n.setAttribute('data-yc-type', t);
    n.setAttribute('type', 'text/plain');
    n.setAttribute('data-yc', sv.cat);
    n.setAttribute('data-yc-service', sv.id);
    n.setAttribute('data-yc-auto', '');
  }

  /* ------------------------------------------------------------------ */
  /* Blockierte Skripte freigeben, in Dokumentreihenfolge                */
  /* Externe Skripte ohne async werden abgewartet, bevor das nächste     */
  /* läuft, damit Bibliothek + Init-Code zuverlässig funktionieren.      */
  /* ------------------------------------------------------------------ */
  function scriptAllowed(n) {
    return allowedExpr(n.getAttribute('data-yc')) || svcAllowed(n.getAttribute('data-yc-service'));
  }
  var releasing = false, releaseAgain = false;
  function releaseScripts() {
    if (releasing) { releaseAgain = true; return; }
    var nodes = Array.prototype.filter.call(
      document.querySelectorAll('script[type="text/plain"][data-yc]'),
      function (n) { return !n.__ycDone && scriptAllowed(n); }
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
      old.__ycDone = true;
      var s = document.createElement('script');
      each(old.attributes, function (a) {
        if (a.name === 'type' || a.name === 'data-yc' || a.name === 'data-yc-type' || a.name === 'data-yc-auto') return;
        s.setAttribute(a.name, a.value);
      });
      s.type = old.getAttribute('data-yc-type') || 'text/javascript';
      s.setAttribute('data-yc-released', old.getAttribute('data-yc'));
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
  /* Kontrollleuchten: eine Leuchte pro Kategorie                        */
  /* ------------------------------------------------------------------ */
  function ledsHtml(small, wantCat) {
    return '<span class="yc-leds' + (small ? ' yc-leds-sm' : '') + (cfg.categories.length > 4 ? ' yc-leds-3' : '') + '" aria-hidden="true">' +
      cfg.categories.map(function (k) {
        return '<span class="yc-led' + (k === wantCat ? ' yc-want' : '') + '" data-yc-led="' + esc(k) + '"></span>';
      }).join('') + '</span>';
  }
  function paintLeds(container, flags) {
    if (!container) return;
    each(container.querySelectorAll('[data-yc-led]'), function (l) {
      l.classList.toggle('yc-on', !!flags[l.getAttribute('data-yc-led')]);
    });
  }
  function paintAll() {
    var f = stateFlags();
    if (floatBtn) paintLeds(floatBtn, f);
    each(document.querySelectorAll('.yc-ph'), function (ph) { paintLeds(ph, f); });
    if (root && currentView !== 'settings') paintDialog(f);
  }

  /* ------------------------------------------------------------------ */
  /* iframes blockieren und Platzhalter anzeigen                         */
  /* ------------------------------------------------------------------ */
  function detect(src) { return findService(src); }

  function iframeAllowed(f) {
    if (!f.__yc) return false;
    return allowedExpr(f.__yc.cat) || svcAllowed(f.__yc.key);
  }

  function blockIframe(f) {
    if (f.__yc) return;
    var markedSrc = f.getAttribute('data-yc-src');
    var liveSrc = f.getAttribute('src');
    var src = markedSrc || liveSrc || '';
    if (!src || src === 'about:blank') return;
    var p = detect(src);
    var cat = f.getAttribute('data-yc') || (p && p.cat);
    if (!cat) return;
    var provider = f.getAttribute('data-yc-provider') || (p && p.name) || cat;
    f.__yc = {
      src: src, cat: cat, provider: provider,
      key: f.getAttribute('data-yc-service') || (p && p.id) || slug(provider),
      auto: !markedSrc || f.hasAttribute('data-yc-auto')
    };
    if (!markedSrc) {
      // Automatisch erkannt: Die Anfrage kann bereits erfolgt sein. Nur als Notlösung gedacht.
      f.setAttribute('data-yc-src', src);
      if (!iframeAllowed(f)) f.setAttribute('src', 'about:blank');
      warn('iframe von ' + provider + ' wurde automatisch erkannt. Die Anfrage kann schon vor der Einwilligung erfolgt sein. Bitte src durch data-yc-src ersetzen:', src);
    }
    if (!f.getAttribute('data-yc')) f.setAttribute('data-yc', cat);
    if (iframeAllowed(f)) { loadIframe(f); return; }
    showPlaceholder(f);
  }

  function setFrameSrc(f) {
    if (f.getAttribute('src') !== f.__yc.src) f.setAttribute('src', f.__yc.src);
  }
  function loadIframe(f) {
    if (!f.__yc || f.__yc.loaded) return;
    f.__yc.loaded = true;
    // Solange der Browser die Seite noch aufbaut, ruft uns der MutationObserver auf, während das iframe
    // gerade eingefügt wird. Chrome verwirft eine Adresse, die in diesem Moment gesetzt wird, und das
    // iframe bleibt leer. Einen Schritt später lädt es.
    if (document.readyState === 'loading') setTimeout(function () { setFrameSrc(f); }, 0);
    else setFrameSrc(f);
    if (f.__yc.ph && f.__yc.ph.parentNode) f.__yc.ph.parentNode.removeChild(f.__yc.ph);
    f.style.display = f.__yc.display || '';
  }

  function showPlaceholder(f) {
    if (f.__yc.ph) return;
    injectStyles();
    var ph = document.createElement('div');
    ph.className = 'yc-scope yc-ph yc-theme-' + cfg.theme;
    ph.setAttribute('lang', cfg.lang);
    var w = f.getAttribute('width'), h = f.getAttribute('height');
    if (f.style.width) ph.style.width = f.style.width; else if (w) ph.style.width = /%|px/.test(w) ? w : w + 'px';
    if (f.style.height) ph.style.height = f.style.height; else if (h) ph.style.height = /%|px/.test(h) ? h : h + 'px';
    if (!ph.style.height) ph.style.aspectRatio = '16 / 9';
    var prov = f.__yc.provider;
    var firstCat = f.__yc.cat.split(/[,|]/).pop().trim();
    ph.innerHTML =
      '<div class="yc-ph-inner">' +
        '<div class="yc-eyebrow">' + ledsHtml(false, firstCat) +
          '<span class="yc-eyebrow-label">' + esc(T.ph.eyebrow) + ' \u00b7 ' + esc(prov) + '</span></div>' +
        '<p class="yc-ph-text">' + esc(T.ph.text.replace(/\{provider\}/g, prov)) + '</p>' +
        '<div class="yc-ph-actions">' +
          '<button type="button" class="yc-btn yc-btn-choice" data-yc-ph="once">' + esc(T.ph.loadOnce) + '</button>' +
          '<button type="button" class="yc-btn yc-btn-outline" data-yc-ph="always">' + esc(T.ph.loadAlways.replace(/\{provider\}/g, prov)) + '</button>' +
        '</div>' +
        '<a class="yc-ph-link" href="' + esc(cfg.privacyUrl) + '" target="_blank" rel="noopener">' + esc(T.privacy) + '</a>' +
      '</div>';
    paintLeds(ph, stateFlags());
    ph.querySelector('[data-yc-ph="once"]').addEventListener('click', function () { loadIframe(f); });
    ph.querySelector('[data-yc-ph="always"]').addEventListener('click', function () {
      // Einwilligung nur für diesen Dienst, nicht für die ganze Kategorie
      var s = {};
      keys(state && state.s).forEach(function (k) { s[k] = state.s[k]; });
      s[f.__yc.key] = prov;
      apply(currentConsent(), s, 'placeholder');
    });
    f.__yc.display = f.style.display;
    f.style.display = 'none';
    f.parentNode.insertBefore(ph, f);
    f.__yc.ph = ph;
  }

  /* Webflow-Map-Element: webflow.js laedt sonst die Google Maps API ohne Einwilligung.
     Vor Webflow.ready (unser DOMContentLoaded-Listener steht im Head und laeuft zuerst)
     wird das Element in ein gesperrtes Google-Maps-iframe mit Platzhalter umgebaut. */
  function convertWebflowMaps() {
    if (!cfg.webflowMaps) return;
    each(document.querySelectorAll('.w-widget-map'), function (el) {
      var ll = el.getAttribute('data-widget-latlng');
      if (!ll) return;
      var z = el.getAttribute('data-widget-zoom') || '12';
      var title = el.getAttribute('title') || el.getAttribute('aria-label') || 'Google Maps';
      var h = el.getBoundingClientRect().height;
      el.classList.remove('w-widget-map');
      el.setAttribute('data-yc-map', '');
      if (!el.getBoundingClientRect().height) el.style.height = (h || 400) + 'px';
      var f = document.createElement('iframe');
      f.setAttribute('data-yc-src', 'https://maps.google.com/maps?q=' + encodeURIComponent(ll) + '&z=' + encodeURIComponent(z) + '&hl=' + cfg.lang + '&output=embed');
      f.setAttribute('data-yc', 'media');
      f.setAttribute('data-yc-provider', 'Google Maps');
      f.setAttribute('data-yc-service', 'google-maps');
      f.setAttribute('title', title);
      f.setAttribute('loading', 'lazy');
      f.style.cssText = 'border:0;width:100%;height:100%;display:block';
      el.innerHTML = '';
      el.appendChild(f);
    });
  }

  function scanIframes() {
    var sel = cfg.blockIframes ? 'iframe' : 'iframe[data-yc-src]';
    each(document.querySelectorAll(sel), blockIframe);
  }
  function releaseIframes() {
    each(document.querySelectorAll('iframe[data-yc],iframe[data-yc-src]'), function (f) {
      if (!f.__yc) blockIframe(f);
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
          if (n.tagName === 'SCRIPT') { if (!n.__ycHeld) autoMarkScript(n); continue; }
          var list = n.tagName === 'IFRAME' ? [n] : (n.querySelectorAll ? n.querySelectorAll('iframe') : []);
          each(list, function (f) {
            inspectNode(f, true);
            if (cfg.blockIframes || f.hasAttribute('data-yc-src')) blockIframe(f);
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
    try { document.dispatchEvent(new CustomEvent('yc:consent', { detail: { consent: consent, services: keys(state && state.s) } })); } catch (e) {}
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
    releaseHeld();
    releaseIframes();
    syncToggles();
    hide();
    if (cfg.floatButton) buildFloat();
    paintAll();
  }

  /* ------------------------------------------------------------------ */
  /* Prüfmodus: findet, was trotz Banner vor der Einwilligung lädt       */
  /* ------------------------------------------------------------------ */
  var TRACKERS = /googletagmanager\.com|google-analytics\.com|connect\.facebook\.net|snap\.licdn\.com|ads\.linkedin\.com|static\.hotjar\.com|clarity\.ms|bat\.bing\.com|js\.hs-scripts\.com|js\.hs-analytics\.net|analytics\.tiktok\.com|doubleclick\.net|googleadservices\.com|matomo|plausible\.io|leadinfo|leadfeeder|albacross|google\.com\/recaptcha|gstatic\.com\/recaptcha|recaptcha\.net/i;
  var NO_CONSENT_NEEDED = /yaaka\.io\/track\/|website-files\.com|d3e54v103j8qbb\.cloudfront\.net/i; // YAAKA-Messung (cookielos) und Webflow-Infrastruktur // cookielose YAAKA-Messung, keine Einwilligung nach § 25 TDDDG
  function isExternal(url) {
    try { return new URL(url, location.href).hostname !== location.hostname; } catch (e) { return false; }
  }
  function audit() {
    var out = [];
    function add(level, what, detail) { out.push({ Stufe: level, Befund: what, Detail: detail }); }

    each(document.querySelectorAll('script[src]'), function (s) {
      var src = s.getAttribute('src');
      if (s.type === 'text/plain' || s.hasAttribute('data-yc-released') || s === script || NO_CONSENT_NEEDED.test(src)) return;
      var known = findService(src);
      if (known && cfg.allow.indexOf(known.id) >= 0) { add('info', known.name + ' per data-allow ohne Einwilligung erlaubt', src); return; }
      if (TRACKERS.test(src)) {
        add('kritisch', 'Tracking-Skript l\u00e4dt ohne data-yc', src + (/googletagmanager\.com\/gtm\.js/.test(src) ? ' (nur zul\u00e4ssig, wenn alle Tags in GTM per Consent Mode gesteuert sind)' : ''));
      } else if (isExternal(src)) {
        add('pr\u00fcfen', 'Externes Skript ohne data-yc', src);
      }
    });
    var loaded = [];
    try { loaded = (performance.getEntriesByType('resource') || []).map(function (r) { return r.name; }); } catch (e) {}
    each(document.querySelectorAll('script[data-yc-auto][src]'), function (s) {
      var src = new URL(s.getAttribute('src'), location.href).href;
      if (!scriptAllowed(s) && loaded.indexOf(src) >= 0) add('pr\u00fcfen', 'Automatisch blockiert, Datei aber schon vom Browser vorgeladen (keine Ausf\u00fchrung). F\u00fcr null Anfragen type="text/plain" data-yc setzen', src);
    });
    each(document.querySelectorAll('iframe'), function (f) {
      var src = f.getAttribute('data-yc-src') || f.getAttribute('src') || '';
      if (!src || src === 'about:blank' || !isExternal(src)) return;
      if (f.__yc && cfg.allow.indexOf(f.__yc.key) >= 0) return;
      if (!f.__yc) add('kritisch', TRACKERS.test(src) ? 'Iframe eines Tracking-/Google-Dienstes ohne Einwilligung' : 'Externes iframe ohne Kennzeichnung', src);
      else if (!MEDIA_IN_MARKETING && f.__yc.cat === 'marketing' && (detect(src) || {}).cat === 'media') add('pr\u00fcfen', 'iframe steht noch auf data-yc="marketing". Seit 3.2 geh\u00f6ren Videos und Karten zu "media"', src);
      if (f.__yc && f.__yc.auto) add('kritisch', 'iframe nur automatisch erkannt, Anfrage evtl. schon vor Einwilligung', src);
    });
    each(document.querySelectorAll('link[href*="fonts.googleapis.com"],link[href*="fonts.gstatic.com"],script[src*="webfont.js"]'), function (n) {
      add('kritisch', 'Google Fonts / WebFont Loader von Google-Servern', n.getAttribute('href') || n.getAttribute('src'));
    });
    if (!state) {
      cookieNames().forEach(function (n) {
        if (n && n !== cfg.cookieName) add('pr\u00fcfen', 'Cookie vor Einwilligung gesetzt', n);
      });
    }
    try {
      (performance.getEntriesByType('resource') || []).forEach(function (r) {
        var kv = findService(r.name);
        var pre = document.querySelector('script[data-yc-auto][src="' + r.name.replace(/"/g, '') + '"]');
        if (TRACKERS.test(r.name) && !state && !pre && !(kv && cfg.allow.indexOf(kv.id) >= 0)) add('kritisch', 'Anfrage an Tracking-Dienst vor Einwilligung', r.name);
      });
    } catch (e) {}

    if (cfg.debug) {
      try {
        console.groupCollapsed('[YAAKA Consent] Pr\u00fcfung: ' + out.length + ' Befund(e)');
        if (out.length && console.table) console.table(out); else console.log(out.length ? out : 'Keine Auff\u00e4lligkeiten.');
        console.groupEnd();
      } catch (e) {}
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Gestaltung                                                          */
  /* ------------------------------------------------------------------ */
  function luminance(c) {
    var l = c.map(function (x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  }
  function contrast(a, b) {
    var x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function shift(c, target, part) {
    return c.map(function (x) { return Math.round(x + (target - x) * part); });
  }
  /* Farbe der Auswahl-Buttons. Sie gilt für „Nur notwendige“ und „Alle akzeptieren“ gleich.
     Unter 4,5:1 wird die Fläche von der Schrift weg verschoben, bis es reicht. */
  function buttonColors() {
    var bg = cfg.buttonColor, white = [255, 255, 255], ink = [20, 24, 31];
    if (!bg) return '';
    var fg = cfg.buttonText || (contrast(bg, white) >= contrast(bg, ink) ? white : ink);
    var away = luminance(fg) > 0.1791 ? 0 : 255; // helle Schrift: Fläche dunkler, sonst heller
    var out = bg;
    for (var i = 1; contrast(out, fg) < 4.5 && i <= 50; i++) out = shift(bg, away, i / 50);
    return '.yc-scope,.yc-scope.yc-theme-dark{--yc-btn-bg:rgb(' + out + ');--yc-btn-fg:rgb(' + fg + ');--yc-btn-hover:rgb(' + shift(out, away, 0.14) + ')}' +
      '.yc-scope .yc-btn-choice:hover{filter:none}' +
      // Nur mit Maus: Auf Touchgeräten bliebe der zuletzt berührte Button sonst hervorgehoben.
      '@media (hover:hover){.yc-scope .yc-btn-choice:hover{background:var(--yc-btn-hover);border-color:var(--yc-btn-hover)}}';
  }
  // Rundung der Karte; ohne Angabe gilt je Teil der bisherige Wert, kleine Flächen werden nie runder als bisher
  function round(def, max) {
    return cfg.radius === null ? def + 'px' : Math.min(cfg.radius, max || cfg.radius) + 'px';
  }
  var BTN_RADIUS = cfg.buttonRadius === null ? '10px' : cfg.buttonRadius + 'px';

  var CSS =
    ':root{--yc-accent:' + cfg.color + '}' +
    '.yc-scope{--yc-card:#fff;--yc-ink:#14181f;--yc-muted:#59626f;--yc-line:#e3e6ea;--yc-surface:#f1f3f5;--yc-btn-bg:#14181f;--yc-btn-fg:#fff;--yc-outline:#b9c0c9;--yc-ring:#8a939f;--yc-off:#c9ced6;' +
      '--yc-shadow:0 1px 2px rgba(20,24,31,.06),0 16px 40px rgba(20,24,31,.16);font-size:15px;line-height:1.5;color:var(--yc-ink);text-align:left;letter-spacing:normal;text-transform:none}' +
    '.yc-scope.yc-theme-dark{--yc-card:#171b22;--yc-ink:#eef1f5;--yc-muted:#a3acb9;--yc-line:#2a303a;--yc-surface:#222833;--yc-btn-bg:#eef1f5;--yc-btn-fg:#14181f;--yc-outline:#52606d;--yc-ring:#6b7480;--yc-off:#3a414d;' +
      '--yc-shadow:0 1px 2px rgba(0,0,0,.3),0 18px 48px rgba(0,0,0,.5)}' +
    '.yc-scope,.yc-scope *{box-sizing:border-box}' +
    '.yc-scope button{font:inherit;letter-spacing:normal;text-transform:none;margin:0;-webkit-appearance:none;appearance:none}' +
    '.yc-scope p,.yc-scope h2{margin:0;padding:0;font-family:inherit;letter-spacing:normal;text-transform:none}' +

    /* Wurzel und Dialog */
    '.yc-root{position:fixed;inset:0;z-index:2147483000;display:none;pointer-events:none}' +
    '.yc-root.yc-open{display:block}' +
    '.yc-backdrop{position:absolute;inset:0;background:rgba(10,12,16,.45);pointer-events:auto;display:none}' +
    '.yc-root.yc-layout-modal .yc-backdrop,.yc-root.yc-settings .yc-backdrop{display:block}' +
    '.yc-dialog{position:absolute;background:var(--yc-card);color:var(--yc-ink);border:1px solid var(--yc-line);border-radius:' + round(16) + ';box-shadow:var(--yc-shadow);' +
      'width:min(420px,calc(100% - 32px));max-height:calc(100% - 32px);overflow:auto;pointer-events:auto;padding:22px 22px 6px;outline:none}' +
    '.yc-layout-box.yc-pos-bottom-right .yc-dialog{right:24px;bottom:24px}' +
    '.yc-layout-box.yc-pos-bottom-left .yc-dialog{left:24px;bottom:24px}' +
    '.yc-layout-box.yc-pos-bottom-center .yc-dialog{left:50%;bottom:24px;transform:translateX(-50%)}' +
    '.yc-root.yc-layout-bar .yc-dialog{left:0;right:0;bottom:0;width:100%;max-width:none;border-radius:' + round(16) + ' ' + round(16) + ' 0 0;border-bottom:0;padding:22px max(24px,calc((100% - 1152px) / 2)) 6px}' +
    '.yc-root.yc-layout-modal .yc-dialog{left:50%;top:50%;transform:translate(-50%,-50%);width:min(480px,calc(100% - 32px));padding:24px 24px 6px}' +
    '.yc-root.yc-settings .yc-dialog{left:50%;top:50%;right:auto;bottom:auto;transform:translate(-50%,-50%);width:min(560px,calc(100% - 32px));max-height:calc(100% - 32px);border-radius:' + round(16) + ';border-bottom:1px solid var(--yc-line);padding:24px 28px 6px}' +
    '.yc-view{display:none}.yc-view.yc-active{display:block}' +
    '.yc-scope .yc-dialog:focus,.yc-scope .yc-dialog:focus-visible{outline:none}' +

    /* Kopfzeile mit Kontrollleuchten */
    '.yc-eyebrow{display:flex;align-items:center;gap:10px}' +
    '.yc-eyebrow-label{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--yc-muted)}' +
    '.yc-leds{display:inline-grid;grid-template-columns:repeat(2,8px);gap:5px;padding:5px;border-radius:' + round(8, 8) + ';background:var(--yc-surface);border:1px solid var(--yc-line);flex:none}' +
    '.yc-led{display:block;width:8px;height:8px;border-radius:50%;border:1.5px solid var(--yc-ring);transition:background .15s,box-shadow .15s}' +
    '.yc-led.yc-on{border:0;background:var(--yc-accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--yc-accent) 28%,transparent)}' +
    '.yc-led.yc-want:not(.yc-on){border:1.5px dashed var(--yc-accent)}' +
    '.yc-leds-sm{grid-template-columns:repeat(2,6px);gap:3px;padding:0;background:none;border:0}' +
    '.yc-leds-3{grid-template-columns:repeat(3,8px)}.yc-leds-sm.yc-leds-3{grid-template-columns:repeat(3,6px)}' +
    '.yc-leds-sm .yc-led{width:6px;height:6px}' +
    '.yc-leds-sm .yc-led.yc-on{box-shadow:0 0 0 1.5px color-mix(in srgb,var(--yc-accent) 28%,transparent)}' +

    /* Texte */
    '.yc-title{font-size:19px;line-height:1.3;font-weight:650;color:var(--yc-ink)}' +
    '.yc-text{font-size:14px;line-height:1.55;color:var(--yc-muted)}' +

    /* Kurzhinweis */
    '.yc-main{display:flex;flex-wrap:wrap;align-items:flex-end;gap:16px}' +
    '.yc-main-text{flex:1 1 520px;display:flex;flex-direction:column;gap:10px}' +
    '.yc-choices{flex:1 1 340px;display:flex;gap:8px}' +
    '.yc-layout-bar .yc-main{gap:16px 48px}' +
    '.yc-layout-bar .yc-choices{max-width:420px}' +
    '.yc-foot{flex:1 1 100%;display:flex;align-items:center;justify-content:space-between;gap:4px 16px;flex-wrap:wrap;border-top:1px solid var(--yc-line)}' +
    '.yc-brand-row{flex:1 1 100%;display:flex;justify-content:flex-end;margin-top:-12px}' +

    /* Buttons und Links */
    '.yc-btn{min-height:44px;padding:0 16px;border-radius:' + BTN_RADIUS + ';border:1px solid transparent;font-size:14px;font-weight:600;line-height:1.2;cursor:pointer;transition:filter .15s,background .15s}' +
    '.yc-btn-choice{flex:1 1 0;min-width:130px;background:var(--yc-btn-bg);color:var(--yc-btn-fg);border-color:var(--yc-btn-bg)}' +
    '.yc-btn-choice:hover{filter:brightness(1.25)}' +
    '.yc-theme-dark .yc-btn-choice:hover{filter:brightness(.88)}' +
    '.yc-btn-outline{background:var(--yc-card);color:var(--yc-ink);border-color:var(--yc-outline)}' +
    '.yc-btn-outline:hover{background:var(--yc-surface)}' +
    '.yc-btn-text{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:10px 0;background:none;border:0;font-size:14px;font-weight:600;color:var(--yc-ink);cursor:pointer}' +
    '.yc-btn-text svg{width:16px;height:16px;flex:none}' +
    '.yc-scope .yc-btn:focus-visible,.yc-scope .yc-btn-text:focus-visible,.yc-scope a:focus-visible,.yc-switch input:focus-visible+.yc-slider,.yc-float:focus-visible{outline:3px solid var(--yc-accent);outline-offset:2px}' +
    '.yc-links{display:flex;gap:4px 16px;flex-wrap:wrap;font-size:13px}' +
    '.yc-scope .yc-links a,.yc-scope .yc-ph-link{color:var(--yc-muted);text-decoration:underline;text-underline-offset:2px}' +
    '.yc-scope .yc-links a:hover,.yc-scope .yc-ph-link:hover{color:var(--yc-ink)}' +
    '.yc-scope .yc-brand{min-height:24px;display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--yc-muted);text-decoration:none}' +
    '.yc-brand b{font-weight:700;letter-spacing:.08em;color:var(--yc-ink)}' +

    /* Einstellungsebene */
    '.yc-settings-head{display:flex;flex-direction:column;gap:6px;margin-bottom:8px}' +
    '.yc-cat{display:flex;gap:16px;align-items:flex-start;padding:13px 0;border-top:1px solid var(--yc-line)}' +
    '.yc-cat-body{flex:1;display:flex;flex-direction:column;gap:3px;min-width:0}' +
    '.yc-cat-label{font-size:14px;font-weight:600}' +
    '.yc-cat-desc{font-size:13px;line-height:1.5;color:var(--yc-muted)}' +
    '.yc-pill{font-size:12px;font-weight:600;color:var(--yc-muted);background:var(--yc-surface);border-radius:999px;padding:4px 10px;white-space:nowrap}' +
    '.yc-switch{position:relative;display:inline-block;width:44px;height:26px;flex:none;margin-top:2px}' +
    '.yc-switch input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}' +
    '.yc-slider{position:absolute;inset:0;background:var(--yc-off);border-radius:13px;transition:background .2s;pointer-events:none}' +
    '.yc-slider:before{content:"";position:absolute;width:20px;height:20px;left:3px;top:3px;background:#fff;border-radius:50%;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .2s}' +
    '.yc-switch input:checked+.yc-slider{background:var(--yc-accent)}' +
    '.yc-switch input:checked+.yc-slider:before{transform:translateX(18px)}' +
    '.yc-services{margin-top:2px;padding:12px 14px;background:var(--yc-surface);border-radius:' + round(10, 10) + ';display:flex;flex-direction:column;gap:8px}' +
    '.yc-services[hidden]{display:none}' +
    '.yc-services .yc-cat{border:0;padding:0;align-items:center}' +
    '.yc-services .yc-switch{margin-top:0}' +
    '.yc-settings-actions{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}' +
    '.yc-settings-actions .yc-btn-choice{padding:4px 10px}' +
    '.yc-settings-foot{display:flex;align-items:center;justify-content:space-between;gap:4px 16px;margin-top:6px;flex-wrap:wrap}' +
    '.yc-settings-brand{display:flex;justify-content:flex-end}' +

    /* Wiederaufruf-Button */
    '.yc-float{position:fixed;left:16px;bottom:16px;z-index:2147482999;display:inline-flex;align-items:center;gap:10px;min-height:44px;padding:0 16px 0 14px;border-radius:' + (cfg.buttonRadius === null ? '999px' : BTN_RADIUS) + ';' +
      'border:1px solid var(--yc-line);background:var(--yc-card);color:var(--yc-ink);font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(20,24,31,.06),0 8px 20px rgba(20,24,31,.12)}' +

    /* Platzhalter für eingebettete Inhalte */
    '.yc-ph{display:flex;align-items:center;justify-content:center;background:var(--yc-surface);border:1px solid var(--yc-line);border-radius:' + round(14) + ';max-width:100%;text-align:center;overflow:auto}' +
    '.yc-ph-inner{padding:24px;max-width:460px;display:flex;flex-direction:column;align-items:center;gap:14px}' +
    '.yc-ph .yc-leds{background:var(--yc-card)}' +
    '.yc-ph .yc-eyebrow{flex-wrap:wrap;justify-content:center}' +
    '.yc-ph-text{font-size:15px;line-height:1.55;color:var(--yc-ink)}' +
    '.yc-ph-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}' +
    '.yc-ph-actions .yc-btn-choice{flex:0 0 auto}' +
    '.yc-ph-link{font-size:13px}' +

    /* Mobil: Kurzhinweis als Karte unten, Einstellungen als Sheet */
    '@media (max-width:480px){' +
      '.yc-root.yc-layout-box .yc-dialog,.yc-root.yc-layout-modal .yc-dialog{left:12px;right:12px;bottom:12px;top:auto;width:auto;transform:none;padding:20px 18px 4px}' +
      '.yc-root.yc-layout-bar .yc-dialog{padding:20px 18px 4px}' +
      '.yc-choices .yc-btn-choice{min-height:48px;min-width:0;padding:0 10px}' +
      '.yc-root.yc-settings .yc-dialog{left:0;right:0;bottom:0;top:40px;width:auto;max-height:none;transform:none;border-radius:' + round(18) + ' ' + round(18) + ' 0 0;border-bottom:0;padding:20px 20px 0}' +
      '.yc-settings-actions{position:sticky;bottom:0;background:var(--yc-card);margin:12px -20px 0;padding:12px 20px 16px;border-top:1px solid var(--yc-line)}' +
      '.yc-settings-actions .yc-btn-choice{min-height:48px;min-width:0}' +
      '.yc-settings-actions [data-yc-action="save"]{flex-basis:100%;order:-1}' +
      '.yc-float{left:12px;bottom:12px}' +
    '}' +
    '@media (prefers-reduced-motion:reduce){.yc-led,.yc-slider,.yc-slider:before,.yc-btn{transition:none}}' +
    buttonColors();

  function injectStyles() {
    if (document.getElementById('yc-style')) return;
    var style = document.createElement('style');
    style.id = 'yc-style';
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  var ICON_NEXT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg>';

  /* ------------------------------------------------------------------ */
  /* UI                                                                  */
  /* ------------------------------------------------------------------ */
  var root, dialog, floatBtn, lastFocus, currentView = 'main', ui = {};

  function isModal() { return cfg.layout === 'modal' || currentView === 'settings'; }
  function brandHtml() {
    if (!cfg.branding) return '';
    return '<a class="yc-brand" href="' + BRAND_URL + '" target="_blank" rel="nofollow noopener">' + esc(T.brandPrefix) + ' <b>' + BRAND_NAME + '</b></a>';
  }

  function buildUI() {
    injectStyles();
    root = document.createElement('div');
    root.className = 'yc-scope yc-root yc-layout-' + cfg.layout + ' yc-pos-' + cfg.position + ' yc-theme-' + cfg.theme;
    root.setAttribute('lang', cfg.lang);

    var catsHtml = cfg.categories.map(function (k) {
      var c = T.cats[k] || { label: k, desc: '' };
      var nec = k === 'necessary';
      return '<div class="yc-cat">' +
        '<div class="yc-cat-body"><span class="yc-cat-label">' + esc(c.label) + '</span>' +
        '<p class="yc-cat-desc">' + esc(c.desc) + '</p></div>' +
        (nec
          ? '<span class="yc-pill">' + esc(T.alwaysOn) + '</span>'
          : '<label class="yc-switch"><input type="checkbox" role="switch" data-yc-cat="' + esc(k) + '" aria-label="' + esc(c.label) + '"><span class="yc-slider"></span></label>') +
      '</div>';
    }).join('');

    var links = '<div class="yc-links"><a href="' + esc(cfg.privacyUrl) + '">' + esc(T.privacy) + '</a>' +
      (cfg.imprintUrl ? '<a href="' + esc(cfg.imprintUrl) + '">' + esc(T.imprint) + '</a>' : '') + '</div>';

    root.innerHTML =
      '<div class="yc-backdrop"></div>' +
      '<div class="yc-dialog" role="dialog" aria-modal="false" aria-labelledby="yc-title" aria-describedby="yc-desc" tabindex="-1">' +
        '<div class="yc-view yc-view-main yc-active">' +
          '<div class="yc-main">' +
            '<div class="yc-main-text">' +
              '<div class="yc-eyebrow">' + ledsHtml(false) + '<span class="yc-eyebrow-label">' + esc(T.eyebrow) + '</span></div>' +
              '<h2 class="yc-title" id="yc-title">' + esc(T.title) + '</h2>' +
              '<p class="yc-text" id="yc-desc">' + esc(T.intro) + '</p>' +
            '</div>' +
            '<div class="yc-choices">' +
              '<button type="button" class="yc-btn yc-btn-choice" data-yc-action="necessary">' + esc(T.necessaryOnly) + '</button>' +
              '<button type="button" class="yc-btn yc-btn-choice" data-yc-action="accept-all">' + esc(T.acceptAll) + '</button>' +
            '</div>' +
            '<div class="yc-foot">' +
              '<button type="button" class="yc-btn-text" data-yc-action="settings">' + esc(T.settings) + ICON_NEXT + '</button>' +
              links +
            '</div>' +
            (cfg.branding ? '<div class="yc-brand-row">' + brandHtml() + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="yc-view yc-view-settings">' +
          '<div class="yc-settings-head">' +
            '<div class="yc-eyebrow">' + ledsHtml(false) + '<span class="yc-eyebrow-label" data-yc-count></span></div>' +
            '<h2 class="yc-title">' + esc(T.title) + '</h2>' +
          '</div>' +
          '<div class="yc-cats">' + catsHtml + '</div>' +
          '<div class="yc-services" hidden><span class="yc-eyebrow-label">' + esc(T.services) + '</span><div class="yc-services-list"></div></div>' +
          '<div class="yc-settings-actions">' +
            '<button type="button" class="yc-btn yc-btn-choice" data-yc-action="necessary">' + esc(T.necessaryOnly) + '</button>' +
            '<button type="button" class="yc-btn yc-btn-choice" data-yc-action="save">' + esc(T.saveSelection) + '</button>' +
            '<button type="button" class="yc-btn yc-btn-choice" data-yc-action="accept-all">' + esc(T.acceptAll) + '</button>' +
          '</div>' +
          '<div class="yc-settings-foot">' +
            '<button type="button" class="yc-btn-text" data-yc-action="back">' + ICON_BACK + esc(T.back) + '</button>' +
            links +
          '</div>' +
          (cfg.branding ? '<div class="yc-settings-brand">' + brandHtml() + '</div>' : '') +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    dialog = root.querySelector('.yc-dialog');
    ui.main = root.querySelector('.yc-view-main');
    ui.settings = root.querySelector('.yc-view-settings');
    ui.services = root.querySelector('.yc-services');
    ui.servicesList = root.querySelector('.yc-services-list');
    ui.count = root.querySelector('[data-yc-count]');

    root.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-yc-action]');
      if (!btn) return;
      var a = btn.getAttribute('data-yc-action');
      if (a === 'accept-all') acceptAll();
      else if (a === 'necessary') necessaryOnly();
      else if (a === 'save') saveSelection();
      else if (a === 'settings') showView('settings');
      else if (a === 'back') showView('main');
    });
    // Leuchten zeigen in den Einstellungen live die Auswahl vor dem Speichern
    root.addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('[data-yc-cat]')) paintDialog(draftFlags());
    });
    root.querySelector('.yc-backdrop').addEventListener('click', function () { if (state) hide(); });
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
  }

  function buildFloat() {
    if (floatBtn || !cfg.floatButton) return;
    if (cfg.floatButton === 'auto' && document.querySelector('[data-yc-open]')) return;
    injectStyles();
    floatBtn = document.createElement('button');
    floatBtn.type = 'button';
    floatBtn.className = 'yc-scope yc-float yc-theme-' + cfg.theme;
    floatBtn.setAttribute('data-yc-open', '');
    floatBtn.setAttribute('lang', cfg.lang);
    floatBtn.innerHTML = ledsHtml(true) + '<span>' + esc(T.reopen) + '</span>';
    paintLeds(floatBtn, stateFlags());
    document.body.appendChild(floatBtn);
  }

  function draftFlags() {
    var f = { necessary: true };
    if (!root) return f;
    each(root.querySelectorAll('[data-yc-cat]'), function (i) { f[i.getAttribute('data-yc-cat')] = i.checked; });
    return f;
  }
  function paintDialog(flags) {
    if (!root) return;
    paintLeds(dialog, flags);
    if (ui.count) {
      var n = cfg.categories.filter(function (k) { return flags[k]; }).length;
      ui.count.textContent = T.activeOf.replace('{n}', n).replace('{m}', cfg.categories.length);
    }
  }
  function renderServices() {
    if (!ui.services) return;
    var s = (state && state.s) || {};
    var ks = keys(s);
    ui.services.hidden = !ks.length;
    ui.servicesList.innerHTML = ks.map(function (k) {
      return '<div class="yc-cat"><div class="yc-cat-body"><span class="yc-cat-label">' + esc(s[k]) + '</span></div>' +
        '<label class="yc-switch"><input type="checkbox" role="switch" checked data-yc-service="' + esc(k) +
        '" data-yc-service-name="' + esc(s[k]) + '" aria-label="' + esc(s[k]) + '"><span class="yc-slider"></span></label></div>';
    }).join('');
  }
  function showView(name) {
    currentView = name;
    ui.main.classList.toggle('yc-active', name === 'main');
    ui.settings.classList.toggle('yc-active', name === 'settings');
    root.classList.toggle('yc-settings', name === 'settings');
    dialog.setAttribute('aria-modal', isModal() ? 'true' : 'false');
    if (name === 'settings') { renderServices(); paintDialog(draftFlags()); }
    else paintDialog(stateFlags());
    dialog.scrollTop = 0;
    // Fokus auf den Dialog selbst, nicht auf einen Zustimmungs-Button (kein Vorlenken)
    try { dialog.focus({ preventScroll: true }); } catch (e) { dialog.focus(); }
  }
  function syncToggles() {
    if (!root) return;
    each(root.querySelectorAll('[data-yc-cat]'), function (i) {
      i.checked = allowed(i.getAttribute('data-yc-cat'));
    });
    renderServices();
  }
  function show(view) {
    if (!root) buildUI();
    syncToggles();
    if (!root.classList.contains('yc-open')) lastFocus = document.activeElement;
    root.classList.add('yc-open');
    showView(view || 'main');
  }
  function hide() {
    if (!root || !root.classList.contains('yc-open')) return;
    root.classList.remove('yc-open', 'yc-settings');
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
    var d = draftFlags();
    cfg.categories.forEach(function (k) { c[k] = k === 'necessary' ? true : !!d[k]; });
    each(root.querySelectorAll('[data-yc-service]'), function (i) {
      if (i.checked) s[i.getAttribute('data-yc-service')] = i.getAttribute('data-yc-service-name');
    });
    apply(c, s);
  }

  /* ------------------------------------------------------------------ */
  /* Start                                                               */
  /* ------------------------------------------------------------------ */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-yc-open]');
    if (t) { e.preventDefault(); show('settings'); }
  });

  function init() {
    convertWebflowMaps();
    if (state) { releaseScripts(); releaseHeld(); }
    scanIframes();
    if (!state) show('main');
    else buildFloat();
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
  window.YC = window.YaakaConsent = {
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
      clearStored(); syncToggles(); paintAll(); show('main');
    },
    audit: audit,
    config: cfg
  };
})();
