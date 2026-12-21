# Erweiterung travel-sv

- [x] Zugangsfußwege zu und von Haltestellen je Richtung zusammenführen.
- [x] ÖPNV-orientierte Bus- und Transitkartenebene ergänzen.

- [x] U-Bahn- und Schnellbahnnetz als dritte Kartenebene ergänzen.

- [x] Installierbare PWA-Metadaten und Offline-Shell vervollständigen.
- [x] Kartenkacheln mit begrenzter Laufzeit und Cachegröße zwischenspeichern.
- [ ] Offlineverhalten und PWA-Build prüfen.

- [x] 500-Fehler beim Laden einer Reise reproduzieren und Ursache protokollieren.
- [x] Produktnamen und Farben für ICE, Regionalverkehr, U-Bahn und Bus vereinheitlichen.
- [x] Fußwege mit Zeit und Distanz in einer Zeile darstellen.
- [x] Fehlerseite auf eine kurze, verständliche Darstellung reduzieren.
- [x] Fehlerbehandlung, Build und GitHub-Übertragung prüfen.

- [x] Alternativverbindung der geteilten Reise reproduzieren und Fallback ohne bestätigte Fahrt verhindern.
- [ ] Reale Alternativverbindung, Tests, Build und GitHub-Übertragung prüfen.
- [x] Vorschaukarten mit tatsächlichen Fuß-, Fahr- und Transitgeometrien statt Direktlinien darstellen.
- [x] Zoomsteuerung der großen Karte unten rechts platzieren.
- [x] Reiseabschluss speichern und ausschließlich im Reiseeditor des Erstellers anzeigen.
- [x] Fußwegbeine ohne Stationsunterzeilen, nur mit Distanz und Dauer anzeigen.
- [x] Gleis und Umstiegszeit in Transitdetails deutlich hervorheben.
- [x] Umstiegsanzeige in der Detailansicht vergrößern.
- [x] Transitprodukte wie RE und FlixBus lesbar normalisieren.
- [x] Kompletten Fußwegblock mit Chevron statt Kartentext anklickbar machen.
- [x] Leaflet ausschließlich im Browser laden, damit Reiseeditor beim Neuladen nicht mit 500 fehlschlägt.
- [x] Kartenladeansatz aus der Referenz auf SSR-Sicherheit und Übertragbarkeit prüfen.
- [x] Bahnstationen in Transitdetails mit bahnhof.de-Bahnhofskarte verlinken.
- [x] Bahnhofskartenlinks über HAFAS-Station-IDs statt aus Stationsnamen ableiten.
- [x] Buslinien mit Produkttyp und Nummer ausgeben, etwa „Bus 200“.
- [x] Zugangsfußwege über eine echte Fußroute statt über Direktlinien in der Karte zeigen.
- [x] „Walk to station“ neutral statt violett hervorheben.
- [x] „OTHER“-Verkehrsmodi prüfen und ohne echte Fahrzeugkennung nicht als ÖPNV ausgeben.
- [x] Providerausfall oder fehlende bestätigte Fallbackfahrt ohne Datenverlust und mit klarem Status behandeln.
- [x] Verbleibenden Leaflet-Import vollständig aus dem Server-Rendering entfernen.
- [x] Kombinierten Ausfall von DB Transport REST und bestätigtem Transitous-Fallback im Editor nachvollziehbar anzeigen.

- [x] Neue Stopps auf Ort und Bundesland normalisieren.
- [x] Schwebende Plus-Schaltfläche auf Mobilgeräten entfernen.

- [x] U-, S-, Bus-, Tram- und Bahnlinien unterschiedlich einfärben.
- [x] Fußweg- und Haltestellenabschnitte kompakt darstellen.
- [x] Frühere und spätere Transitverbindungen per Steuerung ergänzen.
- [x] Deutschlandticket-Filter speichern und Transitabfragen anpassen.
- [ ] Verbindungsdarstellung, Filter, Build und GitHub-Übertragung prüfen.

- [x] DB Transport REST mit kostenfreiem Transitous-Fallback integrieren.
- [x] Fehlerseiten mit Request-ID und klaren Handlungsoptionen gestalten.
- [x] Reiseoberfläche aufräumen und visuell konsistent verfeinern.
- [x] Fallback, Fehlerseiten, Build und GitHub-Übertragung prüfen.

- [ ] Kostenfreie Transitoptionen und Nutzungslizenzen prüfen.
- [ ] Kostenfreie Strategie für Deutschland und internationale Ziele festlegen.

- [x] Alternative Transit-APIs für Haltestellenzugang, Echtzeitdaten und Umsteigepuffer vergleichen.
- [x] Kompatibilität, Kosten und technische Empfehlung dokumentieren.

- [x] Reale HAFAS-Antwort und aktuelles Bestätigungskriterium prüfen.
- [x] Fahrzeugabschnitte unabhängig von optionalen Linienfeldern erkennen.
- [x] Transitfälle, Build und GitHub-Übertragung prüfen.

- [x] Mindestumsteigezeit-Migration in Neon ausführen.
- [x] Neue Datenbankspalte prüfen und GitHub-Stand bestätigen.

- [x] Unbestätigte Direktverbindungen ohne Transitdaten verhindern.
- [x] Nächste schnelle Bahn- und Bushaltestellen für die Verbindungswahl bewerten.
- [x] Konfigurierbare Mindestumsteigezeit ergänzen und anwenden.
- [x] Route, Fehlerfälle, Einstellungen, Tests und GitHub-Übertragung prüfen.

- [x] Bestehende Seiten, Komponenten und Stilbasis erfassen.
- [x] Papier-und-Tinte-Farb-, Typografie- und Rahmenprinzipien übertragen.
- [x] Reiseoberfläche mit editorischen Karten, Linien und Bewegungsdetails verfeinern.
- [ ] Darstellung, Build und GitHub-Übertragung prüfen.
- [x] Local-first-Reisebearbeitung in den Hauptbranch übertragen.
- [x] Lokales Speichern und Save-Status im Reiseeditor reparieren und prüfen.

## Open (deployment)

- [ ] Apply `drizzle/0005_perf_indexes.sql` to the production database.
- [ ] Apply `drizzle/0006_app_events.sql` to the production database.
- [ ] Set `ADMIN_EMAILS` (comma-separated) in the deployment environment so `/admin` is reachable.
