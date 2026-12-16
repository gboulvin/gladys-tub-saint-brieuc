# TUB Saint-Brieuc

Die nächsten Busse Ihrer Haltestelle im TUB-Netz (Saint-Brieuc Armor Agglomération) in Gladys.

Die Integration liest den **Soll-Fahrplan**, den das Netz als offene Daten (GTFS-Datei) veröffentlicht. Verspätungen und Ausfälle kennt sie nicht: Der Echtzeit-Feed des Netzes ist nicht dokumentiert. Nur Cloud-Zugriff, ohne Konto und ohne API-Schlüssel. Funktioniert in Frankreich.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **TUB Saint-Brieuc** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** der Integration:

- **Name der Haltestelle**: der Name Ihrer Haltestelle wie im TUB-Fahrplan, zum Beispiel `Gare Centre`. Groß-/Kleinschreibung und Akzente spielen keine Rolle. Alle Steige mit diesem Namen werden überwacht.
- **Linie (optional)**: nur eine Linie verfolgen (`B`, `teo`...). Leer bedeutet alle Linien.
- **Warnung vor dem Bus (Min.)**: Vorlaufzeit des Auslösers „Bus nähert sich“ (standardmäßig 5).
- **Angezeigte Abfahrten**: Anzahl der Abfahrten im Gerät und im Widget (standardmäßig 5).

Klicken Sie auf **Haltestelle und Fahrplan testen**: Die Integration nennt den nächsten Bus oder schlägt ähnliche Haltestellennamen vor, falls Ihre nicht gefunden wird. Pro Installation wird eine Haltestelle verfolgt.

Der Fahrplan (1,3 MB) wird einmal täglich heruntergeladen und im Datenvolumen der Integration gespeichert. Schlägt der Download fehl, wird die vorherige Datei verwendet.

## Verwendung

Das Gerät **TUB - Name der Haltestelle** erscheint im Tab Entdeckung. Fügen Sie es hinzu und nutzen Sie es in Dashboards und Szenen:

- **Nächster Bus**: Minuten bis zur nächsten Abfahrt (jede Minute aktualisiert);
- **Nächste Abfahrten**: die Liste, zum Beispiel `08:00 B → Langueux Poste (5 min)`.

## Szenen und Dashboards

- **Auslöser „Bus nähert sich“**: wird einmal pro Bus ausgelöst, wenn er innerhalb der Warnzeit abfährt. Optionaler Filter: die Linie. Variablen: `line`, `destination`, `minutes`, `time`.
- **Aktion „Nächsten Bus abfragen“**: liest die nächste Abfahrt, optional für eine Linie. Ausgaben: `found`, `minutes`, `line`, `destination`, `time`.
- **Aktion „Fahrplan aktualisieren“**: lädt den Fahrplan des Netzes erneut herunter. Ausgabe: `departures`.
- **Widget „Nächste Busse“**: Minuten bis zum nächsten Bus, Liste der nächsten Abfahrten und eine Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-tub-saint-brieuc/issues).
