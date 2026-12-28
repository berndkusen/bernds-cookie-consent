# YAAKA Consent: Auslieferung über Webflow Cloud

Dieses Paket ist ein eigenes Repo (Vorschlag: `yaaka-consent-dist`, privat, im Account bzw. in der Organisation der Agentur oder von YAAKA, nicht beim Kunden).
Es enthält nur die fertige Datei, keinen Quellcode. Quelle und Doku: Repo `bernds-cookie-consent`.

## Einrichten pro Webflow-Kundenseite
1. Webflow: Site settings → Webflow Cloud → neues Projekt aus diesem Repo, Branch `main`, Mount-Pfad `/consent`.
2. Danach erreichbar unter `https://<domain>/consent/yaaka-consent.min.js` (Staging und Live gleich).
3. Im Head der Site als erstes Element: `<script src="/consent/yaaka-consent.min.js" ...></script>`.

Gleicher Pfad wie bei selbst gehosteten Seiten (umsatzhoch.io: Ordner `consent/` im Webroot).

## Aktualisieren
Neue `yaaka-consent.min.js` hier ersetzen und auf `main` pushen. Alle verbundenen Sites deployen automatisch neu. Cache 1 Stunde.

## Warum nicht im Repo des Kunden
Das Kunden-Repo (z. B. 3D-Viewer) geht bei der Übergabe an den Kunden; der Banner ist Produkt der Agentur und wird zentral gepflegt.
