# YAAKA Consent

Ein leichtgewichtiges, selbst gehostetes Consent-Banner für Webflow und statische Websites. Keine Abhängigkeiten, keine externen Dienste, eine einzige JavaScript-Datei.

Grundprinzip: **Bekannte Dienste werden automatisch bis zur Einwilligung angehalten**, ohne dass auf der Website etwas markiert werden muss. Alles andere läuft unverändert, Webflow-Skripte, Animationen und eigene Skripte also immer. Für Unbekanntes gibt es die manuelle Markierung und einen Prüfmodus, der meldet, was durchrutscht.

Was YAAKA Consent leistet:

- Zwei Ebenen: Kurzhinweis mit „Nur notwendige“, „Alle akzeptieren“ (beide identisch gestaltet) und „Einstellungen“; darunter die Kategorien Notwendig, Präferenzen, Statistik, Marketing und Externe Medien mit Beschreibung und Schalter.
- Blockiert Skripte bis zur Einwilligung (`type="text/plain" data-yc="…"`) und gibt sie in Dokumentreihenfolge frei. Externe Skripte ohne `async` werden abgewartet, sodass Bibliothek und Init-Code zuverlässig nacheinander laufen.
- Blockiert iframes (`data-yc-src`) und zeigt einen Platzhalter mit „Inhalt einmal laden“ und „{Anbieter} immer erlauben“. Die dauerhafte Freigabe gilt nur für diesen Dienst, nicht für die ganze Kategorie.
- Widerruf: Wird eine Kategorie oder ein Dienst zurückgenommen, löscht YAAKA Consent die zugehörigen Cookies (z. B. `_ga`, `_fbp`) und lädt die Seite neu, damit laufende Skripte und geladene iframes wirklich gestoppt werden.
- Google Consent Mode v2: Default „denied“ vor allem anderen; bei wiederkehrenden Besuchern folgt das Update sofort, noch bevor GTM lädt. Für GTM zusätzlich das Event `yc_consent` im `dataLayer`.
- Nachweis: Jede Entscheidung bekommt eine Consent-ID und kann an einen eigenen Endpunkt gemeldet werden (`data-log-endpoint`).
- Speichert die Entscheidung als Cookie und im localStorage, mit Ablauf und Versionsnummer. Für Ablehnungen kann eine eigene, kürzere Frist gesetzt werden.
- Barrierefrei: `role="dialog"`, Fokus beim Öffnen auf dem Dialog (nicht auf „Akzeptieren“), Fokusfalle nur im modalen Zustand, Tastaturbedienung, Escape, `prefers-reduced-motion`.
- Kontrollleuchten: Eine Leuchte pro Kategorie zeigt im Banner, in den Einstellungen (live), im Wiederaufruf-Button und im Platzhalter den aktuellen Stand der Einwilligung.
- Robust gegen Seiten-CSS: eigene Klassen mit Präfix `yc-`, Schrift wird von der Website übernommen, Texte sind ASCII-sicher kodiert (keine Umlaut-Fehler bei fehlendem Zeichensatz-Header).
- Deutsch und Englisch eingebaut, Farbe, Layout, Position und Dark Mode per Attribut.
- Dezentes Label „Consent by YAAKA“ mit `rel="nofollow"` unten rechts im Banner.

## Einbindung in Webflow

Project Settings → Custom Code → **Head Code, ganz oben** (nicht Footer):

```html
<script src="https://DEINE-DOMAIN/yaaka-consent.js"
  data-lang="de"
  data-privacy-url="/datenschutz"
  data-imprint-url="/impressum"
  data-color="#0073e6"></script>
```

Danach alle Skripte, die eine Einwilligung brauchen, direkt darunter einfügen und mit `type="text/plain"` und `data-yc` markieren:

```html
<!-- Google Analytics 4 -->
<script type="text/plain" data-yc="statistics" async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXX"></script>
<script type="text/plain" data-yc="statistics">
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXX');
</script>

<!-- Meta Pixel -->
<script type="text/plain" data-yc="marketing">
  !function(f,b,e,v,n,t,s){ /* … */ }(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', '1234567890'); fbq('track', 'PageView');
</script>
```

Ein Skript darf mehrere Kategorien verlangen: `data-yc="statistics,marketing"` wird nur ausgeführt, wenn beide erlaubt sind. Für ES-Module `data-yc-type="module"` ergänzen.

**Nie markieren:** jQuery, webflow.js, GSAP, Lottie, Slider oder andere Bibliotheken, von denen Layout oder Animationen abhängen. Sie setzen keine Tracking-Cookies und sind technisch notwendig. Wird eine solche Bibliothek blockiert, fallen die Animationen aus.

Google Tag Manager kann alternativ immer geladen werden, wenn alle Tags im GTM per Consent Mode bzw. über das Event `yc_consent` gesteuert werden. Für eigene Trigger stehen die Variablen `yc_statistics`, `yc_marketing` usw. bereit.

Ein Link zum erneuten Öffnen gehört in den Footer:

```html
<a href="#" data-yc-open>Cookie-Einstellungen</a>
```

## Eingebettete Inhalte

Zuverlässig blockiert werden nur iframes, bei denen `src` durch `data-yc-src` ersetzt ist. Nur dann verlässt vor der Einwilligung keine Anfrage den Browser.

```html
<iframe data-yc-src="https://www.youtube-nocookie.com/embed/VIDEO_ID" data-yc="media" width="560" height="315"></iframe>
<iframe data-yc-src="https://…" data-yc="media" data-yc-provider="Anbietername" data-yc-service="anbieter"></iframe>
```

In Webflow: Embed-Element statt des eingebauten Video- oder Map-Elements verwenden und `src` durch `data-yc-src` ersetzen.

Bekannte Anbieter (YouTube, Vimeo, Google Maps, OpenStreetMap, Meta, LinkedIn, Calendly, HubSpot) erkennt YAAKA Consent zusätzlich automatisch am normalen `src`. Das ist nur eine Notlösung: Ob die Anfrage vorher schon rausgeht, hängt vom Timing des Browsers ab. Der Prüfmodus meldet jedes so erkannte iframe als kritisch.

## Webflow-Map-Element

Das eingebaute Map-Element von Webflow lädt die Google Maps API (und Google Fonts) ohne Einwilligung. YAAKA Consent baut jedes `.w-widget-map` vor dem Start von webflow.js in eine Google-Maps-Einbettung um, die erst nach Einwilligung (Kategorie Externe Medien oder Dienst „Google Maps“) lädt. Position und Zoom werden aus dem Element übernommen; im Designer ändert sich nichts. Abschalten mit `data-webflow-maps="false"`.

## Automatisches Blockieren (ab v3.1)

YAAKA Consent erkennt bekannte Dienste an ihrer Adresse und hält sie bis zur Einwilligung an:

| Dienst | Kategorie |
|---|---|
| Google Tag Manager | Statistik oder Marketing (eine genügt; Tags im Container steuert der Consent Mode) |
| Google Analytics (gtag.js, analytics.js) | Statistik |
| Google Ads, DoubleClick | Marketing |
| Meta Pixel, LinkedIn Insight, TikTok, Pinterest, Microsoft Advertising | Marketing |
| Microsoft Clarity, Hotjar, Matomo Cloud | Statistik |
| HubSpot, Leadinfo/Leadfeeder | Marketing |
| YouTube, Vimeo, Google Maps, Calendly, Meta- und LinkedIn-Einbettungen, OpenStreetMap | Externe Medien (mit Platzhalter) |
| Google reCAPTCHA | Marketing (siehe Ausnahmen) |

Das gilt für Skripte im HTML, für Inline-Snippets (GTM, Pixel) und für Skripte und iframes, die per JavaScript nachgeladen werden (etwa gtag.js aus GTM heraus). Nachgeladene Skripte werden vor dem Einfügen angehalten und später unverändert eingefügt, ihre `onload`-Handler bleiben erhalten.

**Ausnahmen pro Website:** `data-allow="recaptcha"` (kommagetrennte Dienst-IDs: google-tag-manager, google-analytics, google-ads, meta-pixel, linkedin-insight, tiktok-pixel, pinterest-tag, microsoft-ads, microsoft-clarity, hotjar, hubspot, leadinfo, matomo-cloud, youtube, vimeo, google-maps, recaptcha, calendly, meta-embed, linkedin-embed, openstreetmap). Einzelne Elemente nimmt `data-yc-ignore` aus. Ganz abschalten: `data-auto-block="false"`.

**Grenzen, die jedes clientseitige Consent-Tool hat:**
- YAAKA Consent muss das erste Skript im Head sein. Was davor steht, läuft. Deshalb Google Analytics nicht über das GA-Feld in den Webflow-Einstellungen einbinden, sondern als GTM- oder gtag-Snippet im Custom Code unterhalb von YAAKA Consent.
- Ein `<script src>` direkt im HTML wird nicht ausgeführt, kann vom Browser aber vorab geladen werden (eine Anfrage, keine Cookies). Das GTM-Snippet ist davon nicht betroffen. Wer null Anfragen will, markiert solche Tags mit `type="text/plain" data-yc="statistics"`.
- Ein iframe mit `src` direkt im HTML hat seine Anfrage oft schon gestellt, bevor es angehalten wird. Für Videos und Karten deshalb `data-yc-src` verwenden. Das Webflow-Map-Element wird automatisch richtig umgebaut.
- Der Prüfmodus meldet alle drei Fälle.

## Prüfmodus

Seite mit `?yc-audit` aufrufen (oder `data-debug="true"` setzen) und die Browser-Konsole öffnen. YAAKA Consent listet:

- Tracking-Skripte, die ohne `data-yc` laden (GA, GTM, Meta, LinkedIn, Hotjar, Clarity, HubSpot, TikTok u. a.)
- sonstige externe Skripte ohne Markierung (zum Prüfen)
- externe iframes ohne Markierung oder nur automatisch erkannt
- Google Fonts bzw. WebFont Loader von Google-Servern
- Cookies und Anfragen an Tracking-Dienste vor der Einwilligung

Per API: `YC.audit()` liefert dieselbe Liste als Array. Empfehlung: vor jedem Livegang eines Kundenprojekts einmal im privaten Fenster mit `?yc-audit` prüfen, bevor eine Entscheidung getroffen ist.

## Checkliste Webflow-Projekt

1. yaaka-consent.js ganz oben im Head Code.
2. Alle Tracking- und Marketing-Skripte markiert, Webflow-Bibliotheken nicht.
3. Videos und Karten als Embed mit `data-yc-src`.
4. Schriften in Webflow hochladen statt Google Fonts zu verwenden (Webflow lädt Google Fonts sonst von Google-Servern).
5. Footer-Link mit `data-yc-open`.
6. Formulare mit reCAPTCHA prüfen (Google-Dienst).
7. Privates Fenster, `?yc-audit`: keine kritischen Befunde.

## Konfiguration über data-Attribute

| Attribut | Standard | Bedeutung |
|---|---|---|
| `data-lang` | `de` (sonst `<html lang>`) | `de` oder `en` |
| `data-tone` | `formal` | Anrede im Deutschen: `formal` (Sie) oder `informal` (Du). Englisch bleibt gleich |
| `data-privacy-url` | `/datenschutz` | Link zur Datenschutzerklärung, gern mit Sprungmarke, z. B. `/rechtliches#datenschutz` |
| `data-imprint-url` | leer | Link zum Impressum (optional), gern mit Sprungmarke |
| `data-privacy-url-en`, `data-imprint-url-en` usw. | leer | Sprachabhängige Links, z. B. für Webflow-Lokalisierung mit `/de` und `/en`; gilt die Sprache aus `data-lang` bzw. `<html lang>` |
| `data-allow` | leer | Dienst-IDs, die ohne Einwilligung laden dürfen, z. B. `recaptcha` |
| `data-auto-block` | `true` | Automatisches Blockieren bekannter Dienste |
| `data-webflow-maps` | `true` | Webflow-Map-Elemente automatisch in eine gesperrte Google-Maps-Karte mit Platzhalter umbauen |
| `data-color` | `#0073e6` | Akzentfarbe für Schalter und Kontrollleuchten |
| `data-radius` | wie bisher (Karte 16) | Rundung der Karte und der Platzhalter in Pixeln, 0 bis 32 |
| `data-button-radius` | wie bisher (10) | Rundung der Buttons in Pixeln, `999` für ganz rund. Gilt auch für den schwebenden Button |
| `data-button-color` | neutral | Fläche von „Nur notwendige“ und „Alle akzeptieren“, z. B. `#dd452f`. Immer für beide gleich |
| `data-button-text` | passend zur Fläche | Schrift dieser Buttons. Unter einem Kontrast von 4,5:1 wird die Fläche so weit abgedunkelt oder aufgehellt, bis es reicht |
| `data-theme` | `light` | `light` oder `dark` |
| `data-layout` | `box` | `box` (Karte), `bar` (Leiste unten), `modal` (zentriert mit Abdunklung) |
| `data-position` | `bottom-right` | `bottom-right`, `bottom-left`, `bottom-center` (nur bei `box`) |
| `data-categories` | `necessary,preferences,statistics,marketing,media` | Kategorien, die angezeigt werden. Ohne `media` gehören externe Medien wie bis 3.1 zu Marketing |
| `data-expiry-days` | `365` | Gültigkeit einer Einwilligung |
| `data-reject-expiry-days` | wie `data-expiry-days` | Gültigkeit einer reinen Ablehnung, danach wird erneut gefragt |
| `data-policy-version` | `1` | Bei Änderung wird erneut gefragt |
| `data-consent-mode` | `true` | Google Consent Mode v2 aktiv |
| `data-reload-on-revoke` | `true` | Seite nach Widerruf neu laden |
| `data-cookies` | leer | Zusätzliche Cookies, die beim Widerruf gelöscht werden, z. B. `statistics:_pk_*;marketing:_ttp` |
| `data-log-endpoint` | leer | URL, an die jede Entscheidung gemeldet wird (Nachweis) |
| `data-respect-gpc` | `false` | Global Privacy Control des Browsers als Ablehnung werten, ohne Banner |
| `data-debug` | `false` | Prüfmodus dauerhaft aktiv |
| `data-branding` | `true` | Label „Consent by YAAKA“ anzeigen |
| `data-float-button` | `auto` | Schwebender Button „Cookie-Einstellungen“ unten links. `auto`: nur, wenn die Seite keinen eigenen Link mit `data-yc-open` hat; `true` immer, `false` nie |
| `data-block-iframes` | `true` | Automatische iframe-Erkennung (Notlösung, siehe oben) |
| `data-cookie-name` | `yc_consent` | Name des Consent-Cookies |

Standardmäßig beim Widerruf gelöschte Cookies: Statistik `_ga`, `_ga_*`, `_gid`, `_gat*`, `_hj*`, `_clck`, `_clsk`, `_pk_*`, `mtm_*`; Marketing `_fbp`, `_fbc`, `_gcl_*`, `li_*`, `lidc`, `bcookie`, `_uet*`, `hubspotutk`, `__hs*`, `_ttp`, `_tt_*`, `_pin_*`. Cookies, die Drittanbieter auf ihrer eigenen Domain setzen, kann keine Website löschen.

## Nachweis der Einwilligung

Mit `data-log-endpoint="https://consent.deine-agentur.de/log.php"` sendet YAAKA Consent bei jeder Entscheidung per `sendBeacon` ein JSON: Consent-ID, Zeitpunkt, Richtlinienversion, Kategorien, freigegebene Dienste, Quelle (Banner, Platzhalter, GPC), Seite und Version. IP-Adresse und Browserkennung werden nicht übermittelt. Ein minimaler Endpunkt liegt unter `server/consent-log.php`.

Wird der Endpunkt zentral für Kundenwebsites betrieben, verarbeitest du Daten im Auftrag der Kunden. Das gehört in den AV-Vertrag.

## JavaScript-API

```js
YC.open();                 // Einstellungen anzeigen
YC.get();                  // { necessary: true, statistics: false, … } oder null
YC.has('statistics');      // true / false
YC.has('service:youtube'); // einzeln freigegebener Dienst
YC.services();             // ['youtube', …]
YC.id();                   // Consent-ID
YC.acceptAll();
YC.necessaryOnly();
YC.set({ marketing: true });
YC.reset();                // Entscheidung und Tracking-Cookies löschen, Banner erneut zeigen
YC.audit();                // Prüfbefunde als Array
YC.on(function (consent) { /* wird sofort und bei jeder Änderung aufgerufen */ });

document.addEventListener('yc:consent', function (e) { console.log(e.detail.consent, e.detail.services); });
```

## Umstieg von 3.3.0 auf 3.3.1

Neu ist `data-tone="informal"` für die Du-Form. Ohne die Angabe siezt das Banner wie bisher.

## Umstieg von 3.2 auf 3.3

Ohne neue Angaben sieht das Banner aus wie bisher. Neu sind `data-radius`, `data-button-radius`, `data-button-color` und `data-button-text`. „Nur notwendige“, „Auswahl speichern“ und „Alle akzeptieren“ sehen immer gleich aus. „Auswahl speichern“ passt jetzt auch mit breiteren Schriften in eine Zeile.

## Umstieg von 3.1 auf 3.2

„Externe Medien“ (`media`) ist jetzt eine eigene Kategorie neben „Marketing“. Wer eine Karte sehen will, muss keine Werbung mehr zulassen.

- **Frühere Entscheidungen gelten weiter.** Wer „Marketing & externe Medien“ erlaubt hatte, hat beides erlaubt; wer abgelehnt hatte, beides abgelehnt. Es wird nicht neu gefragt.
- **Bekannte Dienste** (YouTube, Vimeo, Google Maps, OpenStreetMap, Calendly, Einbettungen von Meta und LinkedIn) wechseln von selbst.
- **Von Hand markierte iframes** mit `data-yc="marketing"` warten weiter auf Marketing. Videos und Karten bitte auf `data-yc="media"` umstellen. Der Prüfmodus meldet sie.
- **Eigenes `data-categories` ohne `media`:** alles bleibt wie bis 3.1, auch die Beschriftung „Marketing & externe Medien“.

Behoben: In Chrome blieben gekennzeichnete iframes leer, wenn die Einwilligung von einem früheren Besuch stammte.

## Verkleinerte Datei erzeugen

Nach jeder Änderung an `public/yaaka-consent.js`, danach die Datei nach `dist/consent/` und `dist/webflow-cloud/` kopieren:

```sh
(echo '/*! YAAKA Consent v3.3.1 | MIT | yaaka.io */'; npx terser@5.51.4 public/yaaka-consent.js -c passes=2 -m -f ascii_only=true,comments=false) > public/yaaka-consent.min.js
```

## Deployment mit IONOS Deploy Now

Das Repo ist mit Deploy Now verbunden, der Ordner `public/` wird als statische Site ausgeliefert. Nach jedem Push auf `main` steht die Datei unter `https://DEINE-DEPLOY-NOW-DOMAIN/yaaka-consent.js` bereit. Für den produktiven Einsatz empfiehlt sich eine eigene Subdomain, z. B. `consent.deine-agentur.de`, damit die URL in allen Kundenprojekten stabil bleibt.

`index.html` ist eine Demo-Seite mit blockiertem YouTube-Video, Google-Maps-Platzhalter und Beispielskripten. Zum lokalen Testen reicht ein statischer Server im Ordner `public`, etwa `npx serve public`.

## Selbst hosten oder von YAAKA laden

Am datensparsamsten ist es, `yaaka-consent.js` herunterzuladen und auf dem eigenen Webserver auszuliefern: Dann erfährt niemand außer dem Websitebetreiber von den Seitenaufrufen. Wird die Datei stattdessen von einem YAAKA-Server geladen, gehen bei jedem Aufruf IP-Adresse und Referrer der Besucher an YAAKA; dafür braucht es einen Vertrag zur Auftragsverarbeitung und Hosting in der EU. Dasselbe gilt für einen zentral betriebenen `data-log-endpoint`.

## Rechtlicher Hinweis

YAAKA Consent setzt die technischen Anforderungen um, die sich aus DSGVO und TDDDG ergeben: keine nicht notwendigen Cookies und Anfragen vor der Einwilligung (bei korrekter Markierung), gleichwertige Ablehnung, granulare Auswahl, jederzeitiger und wirksamer Widerruf, Speicherung und Nachweis der Entscheidung. Ob Kategorien, Texte und Datenschutzerklärung im Einzelfall ausreichen, muss pro Website geprüft werden. Dieses Projekt ist keine Rechtsberatung.

## Lizenz

MIT License
