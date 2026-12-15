# Konzeptkarten 0.27.0

Obsidian-Plugin für Concept Maps mit Markdown-Knoten, frei formbaren Pfeilen, Notes, Haftnotizen und Präsentationen. Das Repository enthält den Plugin-Code, die Dokumentation und synthetische Testdaten. Die interaktiven Karten bleiben im jeweiligen Vault.

## Neu in 0.27.0

- **Karten verwalten** – Doppelklick, Rechtsklick, Umschalt+F10 und die drei Punkte einer Karte öffnen dasselbe Menü. Du kannst einen Link kopieren, umbenennen, Tags vergeben, duplizieren, Versionen öffnen und exportieren. Der Filter findet auch Tags. Kopien verwenden dieselben Markdown-Seiten. Der Papierkorb bewahrt Karte und Versionen bis zur Wiederherstellung auf. Die letzte Karte hinterlässt eine leere Arbeitsfläche.
- **Passwort** – „Karte sperren“ verschlüsselt das Kartendokument samt Versionsständen mit AES-GCM und einem aus dem Passwort abgeleiteten Schlüssel. Der Kartentitel bleibt sichtbar. Ein Entsperren gilt bis zum erneuten Sperren oder Entladen des Plugins. Die Datei bleibt auch beim Speichern verschlüsselt. Ohne Passwort gibt es keine Wiederherstellung. Notizen im Vault, bestehende Metadaten auf Seiten, lokale Entwürfe, frühere Sicherungen, Exporte und Anhänge sind separat lesbar. Die Spiegelung auf Markdown-Seiten und das lokale Klartextarchiv setzen für geschützte Karten aus. Vor der ersten Sperre alle Geräte aktualisieren.
- **Dokumente** – Über die Büroklammer oder per Drag-and-drop speicherst du PDF, DOCX, Markdown, TXT, CSV, TSV oder JSON bis 20 MB als Datei im Vault und erstellst einen verknüpften Knoten. „Dokument von Karte lösen“ entfernt die Zuordnung. Datei und Markdown-Seite bleiben erhalten.
- **KI-Kontext** – Kommentare und Antworten sind im gewählten Umfang standardmäßig dabei. Namen der Autoren werden ausgelassen. In den Chat-Einstellungen kannst du die Diskussionen abwählen. Die KI erhält Dokumenttext erst nach dem Anhängen und Absenden. Eine Datei direkt im Chat wird nur für die Sitzung gehalten. Zum Entfernen dient das ×. Ein Wechsel des Kontexts verwirft den bisherigen Verlauf. Maximal sechs Anhänge. Lange Dokumente werden auszugsweise ausgewertet, PDFs bis Seite 200. Für Scans ist eine vorhandene Textebene erforderlich.
- **Kartendateien** – Jede Karte gehört zu ihrem Vault. Die Übersicht lädt nur dessen eigene bearbeitbare Dateien aus dem Ordner Konzeptkarten. Lokale Verknüpfungen zu anderen Vaults werden nicht in die Liste eingeblendet.

## Neu in 0.26.0

- **Kartenübersicht** – Das Symbol mit den verbundenen Kästchen öffnet Editor und Kartenliste. Die Übersicht hat einen eigenen Reiter links. Das Ordnersymbol führt weiter zum Dateiexplorer. Karten dieses Vaults lassen sich filtern, mit dem Stern anheften und per Eingabetaste öffnen. Über „+“ erstellst du eine Karte. „Karten durchsuchen“ sucht auch in den Inhalten.
- **Einstellungen** – Unter Einstellungen → Konzeptkarten kannst du das Symbol und das automatische Öffnen der Übersicht unabhängig abschalten. Der Befehl „Kartenübersicht öffnen“ bleibt verfügbar. Die Anzeigesprache folgt Obsidian oder lässt sich auf Deutsch oder Englisch stellen. Vorlieben und Favoriten gelten pro Vault und Gerät. Kartendaten und Textmodell behalten ihre Sprache.
- **Verbindungen** – Der Pfeil in der Auswahlleiste ist neutral. Die untere Werkzeugleiste zeigt den aktiven Verbindungsmodus. Esc beendet ihn.
- **Obsidian Canvas** – Die Übersicht zeigt interaktive Konzeptkarten. Native .canvas-Dateien bleiben im Dateiexplorer. Zum Öffnen nativer Canvas-Exporte in Obsidian muss das Canvas-Kernplugin aktiviert sein.

## Neu in 0.25.0

- **Pfeile** – Gerade Verbindungen erhalten abgerundete Übergänge. Auch bei einer von Hand gebogenen Linie läuft der Schaft im rechten Winkel auf die gewählte Seite zu. Beim Verschieben eines Endes schwächt sich eine freie Biegung ab. Fixierte Kurven bleiben erhalten.
- **Offline arbeiten** – Bei erkanntem Verbindungsverlust sichert die erste Änderung an einer vorhandenen Karte ihren Ausgangsstand lokal. Beim Wiederverbinden prüft der Editor den Kartenordner erneut. Für die Dateiübertragung ist ein Sync-Dienst erforderlich.
- **Konflikte** – Änderungen an getrennten Objekten können auch über mehrere Speichervorgänge hinweg zusammengeführt werden. Bei widersprüchlichen Änderungen hilft „Speicher prüfen“ → „Stände vergleichen“ → „Beide behalten“.

## Neu in 0.24.0

- **Diskussionen** – Öffne eine Kommentarblase oder wähle „Antworten“. Mit ⌘ Enter oder Strg Enter sendest du eine Antwort. Entwürfe bleiben während der Sitzung pro Verlauf erhalten. Antworten sind durchsuchbar und erscheinen bei verknüpften Knoten im eingeklappten Markdown-Abschnitt. Verschiedene Antworten können bei bekanntem gemeinsamen Stand zusammengeführt werden.
- **Tastatur** – Auch nach dem Wechsel zur Werkzeugleiste wirken ⌫, Entf, ⌘ X, ⌘ C und ⌘ V auf die Kartenauswahl. In Textfeldern bleiben die üblichen Textbefehle erhalten. Der Desktop prüft beim Ausschneiden die Zwischenablage. Das vollständige Objekt bleibt im aktuellen Vault.
- **Geräte** – Die Kartendatei enthält Positionen, Formatierung, Pfeile, Frames und Diskussionen. Unter „Design → Hintergrund fixieren“ lässt sich auch der Hintergrund vereinheitlichen. Zoom und Bildausschnitt bleiben lokal. Fehlende Schriften und unterschiedliche Schriftwiedergabe können Umbrüche ändern. Eingehende Änderungen werden nach einer kürzeren Sammelphase geprüft.

## Neu in 0.23.0

- **In Obsidian öffnen** – Klicke links auf „Konzeptkarten öffnen“. Ein Rechtsklick zeigt Kartenaktionen und bei bis zu sechs Karten direkte Sprungziele. In der Befehlspalette findest du zehn Befehle unter „Konzeptkarten“. Das Kontextmenü einer verknüpften Markdown-Datei führt zum zugehörigen Knoten.
- **Schmale Fenster** – Werkzeuge, die keinen Platz mehr haben, bleiben über das jeweilige Mehr-Menü erreichbar. Die Minimap klappt bei wenig Platz ein. Nach einer Größenänderung bleibt entweder die ganze Karte eingepasst oder dein manuell gewählter Ausschnitt zentriert.
- **Große Karten** – Der Editor bündelt die Größenmessungen für Knoten und Beschriftungen. Beim Verschieben auf großen Karten aktualisiert er die Miniatur nach dem Ziehen.

## Neu in 0.22.2

- Offene Karten übernehmen Änderungen an verschiedenen Knoten auch dann, wenn LiveSync beide Fassungen unter derselben Revisionsnummer zusammenführt. Der Editor prüft den gemeinsamen Ausgangsstand und vermeidet einen erneuten Schreibvorgang. Bei widersprüchlichen Änderungen bleibt die Warnung erhalten.

## Neu in 0.22.1

- Zugeordnete Notes erscheinen als Text auf der Markdown-Seite. Ein eingeklappter Bereich enthält Beziehungen, Kommentare und Zettel. Jede Karte verwaltet ihren eigenen Abschnitt. Sichere den Vault vor der ersten Aktivierung.
- **⌘ Enter** beendet die Note und lässt die Übersicht geöffnet. Ein freier Zettel entsteht beim Klick auf die gewünschte Stelle.
- **L** startet eine Verbindung. **Esc** bricht ab. Ein Zielklick speichert den Pfeil sofort. Manuelle Bögen gehen bei relativer Verschiebung weich in die automatische Führung über.
- **/** durchsucht diese Karte oder alle Karten nach Kategorien. Die Sprechblasen öffnen Kommentare am Objekt oder an einem frei gewählten Punkt. Oben schaltest du alle Vorschauen ein und aus.

## Neu in 0.21.0

- **MindMup** übernimmt zusätzliche Formatierungen, angenäherte Kurven, unterstützte eingebettete Rasterbilder und auf Wunsch direkt die Graph-Links. Identische Importe werden erkannt.
- **Kartenanalyse** zeigt isolierte Knoten und mögliche Dubletten. Zwei Knoten können nach einem Vergleich zusammengeführt werden. Beide Markdown-Dateien bleiben erhalten.
- **Pfeile und Layout** berücksichtigen Hindernisse und benachbarte Verbindungen. Eigene Kurven bleiben bearbeitbar. Beziehungstypen speichern Text und Stil gemeinsam.
- **Kartenchat** bietet einen visuellen Vergleich vor dem Übernehmen. Detailkarten haben eine interaktive Vorschau unter Referenzen.
- **Präsentation** bietet am Desktop ein separates Regiefenster mit Zeit, Notes und nächstem Schritt. Die Prüfung erkennt auch Kontrastprobleme und überdeckte Beschriftungen.
- **Export** unterstützt Auswahl, Zweig, Frame und ein mehrseitiges PDF mit einer Seite je sichtbarem Frame.
- **Bilder im Vault** prüft Verweise und findet identische Dateien. Das optionale lokale Archiv sichert Karten samt direkt zugeordneten Seiten und Knotenbildern.
- **Termine und Gastfeedback** bieten einen gemeinsamen Kalenderexport, späteres Erinnern und zeitlich begrenzte Annahme von Antworten auf freigegebene Objekte.
- **Touch** unterstützt Verschieben und Zoomen mit zwei Fingern. Die mobile Unterstützung ist experimentell. Kartenchat, Gastfreigaben und Regiefenster erfordern weiterhin die Desktop-App.

## Korrektur in 0.20.1

Beim Aufruf mit ⌘ K öffnet sich die Befehlsauswahl nur einmal, auch wenn Obsidian denselben Tastendruck über zwei Wege meldet.

## Neu in 0.20.0

- **Import & Export** übernimmt MindMup v3 und erstellt native Canvas-Dateien, SVG, PNG und einseitige Bild-PDFs.
- **⌘ K** öffnet die Befehlsauswahl. **⌘ Enter** schließt eine bearbeitete Note ab. **⇧ Ziehen** bewegt einen Elternknoten einzeln.
- **Werkzeuge** bietet eine Präsentationsprüfung, Kommentare mit Namen und Zeitpunkt, Termine und eine abschaltbare Detailreduktion beim Zoomen. Das Layout gruppiert verbundene Bereiche.
- **Kartenchat** arbeitet mit der Karte oder der Auswahl. Weitere Karten und native Canvas-Dateien liefern bei Bedarf schreibgeschützten Kontext.
- **Feedback im Browser** exportiert eine verschlüsselte Offline-Kopie für Gäste. Antworten werden nach Prüfung als Gastkommentare importiert.
- Der Editor kann Änderungen an getrennten Objekten mit gemeinsamer Basis zusammenführen. Der Dateitransport zwischen Geräten bleibt Aufgabe eines separaten Dienstes.

## Neu in 0.19.0

- **Versionshistorie** zeigt zwei Kartenstände nebeneinander. Wähle das Vergleichssymbol bei einer Version. Beim Überfahren oder Fokussieren eines Eintrags leuchtet das betroffene Objekt auf.
- **Kartenspeicher** bietet bei abweichenden, lesbaren Fassungen einen Vergleich. **Beide behalten** erstellt eine eigene Karte mit dem lokalen Versionsverlauf und öffnet die Datei aus dem Vault.
- **Texteditor** bietet unterbrochene Eingaben beim nächsten Öffnen auf demselben Gerät an. Die Wiederherstellung startet als Vorschau. Bei Fehlern springt **Zur Zeile** zur betroffenen Stelle.
- **Ausschneiden** sichert vorab einen automatischen Stand. Eingeklappte Zweige behalten beim Ausschneiden, Kopieren und Duplizieren ihre Kinder.

## Neu in 0.18.0

**⌘ X** schneidet die Auswahl aus. Die erste direkte Rückkehr per **⌘ V** auf dieselbe, unveränderte Karte behält auch externe Beziehungen. Die Seiten bleiben im Vault. Bei engen Pfeilen bekommen beide Kurven Platz. Gestrichelte Linien beginnen und enden mit einem ganzen Strich.

Im Kartenchat sendet **⌘ Enter** die Frage, **Enter** fügt einen Absatz ein. Die Einstellungen erreichst du über das Reglersymbol. Der Texteditor zeigt Zeilennummern. Hinter dem Fragezeichen findest du die Schreibhilfe und das Beispiel.

## Neu in 0.17.0

Rechtsklick auf das Raster öffnet ein Kontextmenü mit Aktionen am Mauszeiger. **⇧ K** öffnet den optionalen Kartenchat. Er startet im Lesemodus. Zusätzlich gibt es Vorschläge mit Freigabe und direkte Änderungen. [Anmeldung, Datenumfang, Grenzen und MCP-Einrichtung](docs/KI.md).

## Neu in 0.16.0

**⌘ C**, **⌘ V** und **⌘ D** kopieren, platzieren und duplizieren Objekte einschließlich verknüpfter Notes. Kopierte Knoten teilen ihre Markdown-Seite. **⇧ E** öffnet den bidirektionalen Texteditor. Live speichert gültige Änderungen nach einer Eingabepause und übernimmt eingehende Kartendateien. Für eine geschützte Vorschau vor der ersten Änderung auf **Live** klicken. Die Pfeillinie endet jetzt hinter der Spitze. Die Anschlüsse lassen sich entlang der Kanten verschieben.

## Korrektur in 0.15.1

Beim Verlassen der Textvorschau bleiben die Linien zu Haftnotizen nach einem Zoomwechsel an ihren Ankern.

## Neu in 0.15.0

Pfeilspitzen und kurze Endstücke stehen senkrecht zur gewählten Knotenseite. Die Mitte der Linie lässt sich weiter frei formen. **?** öffnet die durchsuchbare Liste der Tastenkürzel. **⇧ E** öffnet die aktuelle Karte als Text mit Live-Vorschau. Erst **Übernehmen** schreibt Änderungen. Beispiele und Hinweise zum Speichern findest du in [Start.md](docs/Start.md).

## Neu in 0.14.0

Mit **⇧ F** zeichnest du benannte Flächen unabhängig von einer Auswahl. Die Übersicht unter **Werkzeuge → Gruppen & Frames** und die Tasten **Bild ↑ / Bild ↓** bringen dich zum nächsten Bereich. Der native Canvas-Export übernimmt freie Frames als Gruppen. Kurven folgen beim Umplatzieren ihrer Verbindung. Unter **Linienart** kannst du den Bogen auch fixieren oder zurücksetzen.

## Korrektur in 0.13.1

Die Kartenfarben bleiben bei einem Wechsel der Obsidian-Akzentfarbe stabil. Auch Hauptthemen, Rahmen, Baumverbindungen und ausgewählte Knoten in der Minimap behalten ihre Farben. Auswahl und Bedienelemente folgen weiterhin dem Akzent. Bestehende Kartendateien benötigen keine Umstellung.

## Neu in 0.13.0

Die Oberfläche folgt dem Obsidian-Akzent. Das Punktraster passt sich dem Zoom an. Mit **⇧ Z** hebst du direkte Verbindungen hervor, mit **Z** zeigst du ausschließlich das Umfeld. Die Notes-Übersicht enthält einen eigenen Bereich für Beziehungen und findet auch Pfeile ohne Note. Alle bisherigen Karten bleiben im selben Speicherformat.

## Neu in 0.12.0

Offene Karten übernehmen neue Dateistände direkt im Editor. Während Eingaben, Ziehen und Präsentationen wartet die Aktualisierung. Bei widersprüchlichen Revisionen warnt der Editor und versucht, den bisherigen Stand separat zu sichern. **Kartendateien erneut prüfen** startet einen manuellen Abgleich. Details zum aktuellen Abgleich stehen im Abschnitt Kartenspeicher. Das Plugin ist für Obsidian Desktop freigegeben.

## Installation und Aktualisierung

1. Sichere deinen bestehenden Vault einschließlich der Plugin-Daten. Schließe Obsidian.
2. Kopiere `main.js`, `styles.css` und `manifest.json` in den Vault unter `.obsidian/plugins/konzeptkarten/`. Behalte die vorhandene `data.json` und den Ordner `Konzeptkarten`. Ab Obsidian 1.8.7 übernimmt der Editor die bisherigen Karten beim ersten Start.
3. Aktiviere **Konzeptkarten** in Obsidian. Öffne den Editor über die Befehlspalette oder das Netzwerk-Symbol.


- [Bedienung](docs/Start.md)
- [Kartenspeicher, Konflikte und Rückweg](docs/Speicher.md)

## Entwicklung

Die installierbare main.js liegt fertig vor. Bearbeite die Module in src und führe danach `npm run build` aus. Der Build benötigt nur Node.js. Die Tests erkennen einen veralteten Build. Für den Testlauf benötigst du Node.js und jsdom 26.1.0. Mit Netzwerkzugriff einmal `npm install --ignore-scripts` und anschließend `npm test` ausführen. Die Tests laufen unter einer POSIX-Shell und verwenden einen simulierten Obsidian-Vault. Keine Tests gegen persönliche Vault-Dateien ausführen.


Für ein direkt installierbares Plugin-Archiv aus einem sauberen Git-Stand eignet sich `git archive --format=zip --prefix=konzeptkarten/ -o konzeptkarten.zip HEAD main.js manifest.json styles.css`.

## Datenmodell

- Knoten verweisen auf eine Markdown-Datei. Ein optionaler Bildpfad bindet eine lokale Bilddatei ein. Neue Bildimporte erzeugen pro Knoten eine neue Markdown-Seite.
- Pfeile, Notes und Haftnotizen besitzen eigene IDs. Der Canvas-Export referenziert die Markdown-Dateien. Die interaktive Karte liegt als eigene Datei im Ordner Konzeptkarten.
- Die Einstellung `theme.surface` kennt `obsidian`, `system` und `custom`. Ältere Karten behalten abweichende Hintergrundfarben. Die automatische Kontrastberechnung überschreibt keine explizite Schriftfarbe.
- Die Versionshistorie sichert den Kartenstand. Das optionale Archiv ergänzt zugeordnete Dateien. Eine unabhängige Sicherung des Vaults bleibt sinnvoll.
