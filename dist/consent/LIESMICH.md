# YAAKA Consent: Einbau in jede Website

Diesen Ordner `consent` unverändert ins Hauptverzeichnis (Webroot) der Website kopieren.
Danach muss `https://<domain>/consent/yaaka-consent.min.js` im Browser die Datei zeigen.

Gilt für jeden Server und jedes System (eigener Server, Plesk, TYPO3, WordPress, Joomla, statische Seiten).
Ausnahme Webflow-Hosting: dort keine Dateien hochladen, sondern in der Site eine Webflow-Cloud-App
aus dem Repo `berndkusen/yaaka-cookie-consent` anlegen (Branch `main`, Path `/consent`).

## Einbinden

Als ERSTES Element im `<head>` jeder Seite (Template, Header-Bereich des CMS):

```html
<script src="/consent/yaaka-consent.min.js"
  data-lang="de"
  data-privacy-url="/datenschutz"
  data-imprint-url="/impressum"
  data-color="#0073e6"></script>
```

Anpassen: Links zu Datenschutz und Impressum, Akzentfarbe. Bei Bedarf:
- `data-allow="recaptcha"`, wenn Formulare reCAPTCHA zwingend brauchen
- `data-privacy-url-en` / `data-imprint-url-en` für englische Seiten
- Wiederaufruf: Ohne eigenen Link erscheint nach der Entscheidung automatisch der Button „Cookie-Einstellungen“ unten links. Hat die Seite einen eigenen Link mit `data-yc-open` (z. B. im Footer), entfällt der Button. `data-float-button="true"` erzwingt ihn, `"false"` schaltet ihn ab.

Google Tag Manager, Analytics, Pixel usw. ganz normal UNTER diesem Tag einfügen, ohne Markierung.
Videos und Karten als `<iframe data-yc-src="…">` statt `src`.

## Prüfen

Seite im privaten Fenster mit `?yc-audit` öffnen, Browser-Konsole: Liste aller Befunde.

## Inhalt

- `yaaka-consent.min.js`: der Banner (Version siehe erste Zeile der Datei)
- `index.html`: leere Seite, falls jemand `/consent/` direkt aufruft

Die Datei ist reines ASCII; Umlaute funktionieren unabhängig vom Zeichensatz des Servers. Server-Konfiguration ist nicht nötig.

Aktualisieren: nur `yaaka-consent.min.js` ersetzen. Quelle und Doku: Repo `bernds-cookie-consent`.
