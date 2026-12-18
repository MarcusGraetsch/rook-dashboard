# Dashboard-0051: Ecology-Datenqualität

## Lagebild

Die bisherige Ecology-Seite leitete Energie, CO₂, Wasser und Hardware-CO₂ aus
hardcodierten Modellfaktoren sowie Uptime-/Auslastungsannahmen ab. Der vorhandene
Metrics-Collector führt keinen echten Fetch aus und liefert bei fehlender
Datenbank Demo-Werte. Damit waren die angezeigten Zahlen keine Messwerte dieser
Installation.

## Befunde

- Es gibt keinen angeschlossenen Energie-, Standort- oder Rechenzentrumszähler.
- Es gibt kein Hardware-Inventar mit Lebenszyklusdaten.
- EcoLogits/LLMemissions ist im Workspace nur als beschriebene, nicht ausgeführte
  Forschungsquelle vorhanden; ein öffentlicher Forschungsfaktor wäre keine
  Messung dieser Installation.
- Lokale OpenClaw-Session-Dateien liefern echte Session-/Token-Rohdaten und werden
  deshalb als einzige angeschlossene Quelle ausgewiesen.

## Arbeitsplan

1. Hardcodierte Ecology-Faktoren und Uptime-Schätzungen aus dem Ecology-API-Pfad
   entfernen.
2. Kacheln bei fehlender Quelle sichtbar als nicht verfügbar markieren.
3. Quellenstatus, Herkunft und Zeitstand der verbleibenden Rohdaten anzeigen.
4. Build und TypeScript prüfen.

## Umgesetzte Änderungen

- `src/lib/ecology.ts`: Datenquellenregister eingeführt; nicht angeschlossene
  Quellen und deren betroffene Metriken sind explizit dokumentiert.
- `src/app/api/ecology/route.ts`: API gibt keine Impact-Zahlen mehr aus. Sie liest
  nur lokale Session-/Token-Rohdaten und liefert deren Zeitstand sowie den
  Quellenstatus.
- `src/app/ecology/page.tsx`: Energie-, CO₂-, Wasser- und Hardware-Kacheln zeigen
  „Keine Datenquelle angebunden“ statt Null- oder Schätzwerten. Session-/Token-
  Rohdaten sind getrennt als keine Impact-Schätzung gekennzeichnet.

## Validierung

- `npm exec tsc -- --noEmit`: erfolgreich nach Korrektur der Map-Iteration.
- `npm run build`: im Repository wegen bestehender `.next`-Rechte mit `EACCES`
  fehlgeschlagen (`.next` gehört `nobody:nogroup`).
- `npm run build` in einem frischen temporären Arbeitsverzeichnis mit demselben
  Quellstand: erfolgreich; Compile, TypeScript, Static Pages und Optimization
  liefen durch.
- Die Ecology-Route ist als `force-dynamic` markiert, damit Session-Zeitstände
  nicht beim Build eingefroren werden.

## Offene Risiken und nächste Schritte

- Für Energie, CO₂, Wasser und Hardware fehlen weiterhin Mess-/Inventarquellen.
  Diese vier Quellen sind offene Punkte der kanonischen Task `dashboard-0051`.
- Der Metrics-Collector sollte vor einer späteren Anbindung einen echten,
  nachvollziehbaren Fetch-Adapter und eine Quellenvalidierung erhalten.
- Der direkte Repository-Build benötigt eine Bereinigung der bestehenden
  `.next`-Besitzrechte außerhalb dieses Auftrags.
