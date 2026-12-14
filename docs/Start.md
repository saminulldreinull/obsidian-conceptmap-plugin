# Konzeptlabor 0.21.0

Öffne über **⌘ P → Konzeptkarten: Karte öffnen** die interaktive Map. Du kannst auch links auf das Netzwerksymbol klicken. Die Datei *Beispiel.canvas* ist eine separate Momentaufnahme für den Standardeditor.

## Schnellstart für 0.21

- **Werkzeuge → Kartenanalyse** zeigt isolierte Knoten, gleiche Titel und gleichartige Pfeile. Wähle zwei Knoten aus und öffne die Analyse, um die Zielseite zu bestimmen. Der Vergleich zeigt die Auswirkungen vor der Bestätigung. Beide Markdown-Dateien bleiben unverändert. Bei direkt verbundenen Knoten, widersprüchlichen Bildern oder Gruppen zuerst den Konflikt klären.
- **Werkzeuge → Formatvorlagen** speichert bei ausgewähltem Pfeil einen Beziehungstyp. Beim Anwenden erhalten alle ausgewählten Pfeile dessen Beschriftung und Stil.
- **Werkzeuge → Referenzen → Detailkarte hier ansehen** bietet eine kleine interaktive Karte und eine Suche. Ein Klick auf einen Knoten springt dorthin. Der Zurück-Pfeil führt wieder zum Ausgangspunkt.
- **Werkzeuge → Bilder im Vault** listet Bilder, Karten und erkannte Dateiverweise. Der Vergleich gleicher Bilder läuft lokal und überspringt Dateien über 32 MB. Auch Bilder ohne erkannten Verweis können noch in anderen Programmen verwendet werden.
- **Kartenchat → Vorschlagen → Auf der Karte vergleichen** zeigt zwei schematische Ansichten. Erst die Bestätigung übernimmt den Vorschlag. Bei einer zwischenzeitlichen Änderung erneut anfragen.
- **Präsentation** bietet am Desktop oben rechts die private Regie. Teile nur das Präsentationsfenster. Lege die Regie mit Timer, aktuellem Thema, Sprechernotizen und nächstem Schritt auf einen separaten Bildschirm. Bei geöffnetem Regiefenster sind eingeblendete Notes in der Hauptansicht deaktiviert. Sichtbare Haftnotizen sind weiterhin Teil der Karte.
- **Touch** funktioniert mit einem Finger für die gewählte Aktion und mit zwei Fingern für Zoom und Verschieben. Auf kleinen Bildschirmen liegt das Werkzeugfenster unter der Karte. Die Desktop-App bietet zusätzlich den Kartenchat, Browserfreigaben und die Regie. Teste die mobile Variante zunächst in einer Kopie des Vaults.

## Tasten und Pfeile

Klicke in die Karte und drücke **?** oder wähle **Werkzeuge → Tastenkürzel**. Suche nach einer Taste oder Tätigkeit, etwa „Frame“. Mit **Esc** schließt du die Liste.

Pfeile treffen die gerade Kante des Knotens im rechten Winkel. Das gilt auch für Doppelpfeile und bei verschobenen Kurvengriffen. Der mittlere Teil kann weiterhin geschwungen oder gerade sein. Für die Endstücke bleibt bei überlappenden Knoten wenig Platz.

## Rechtsklick und Kartenchat

Rechtsklick auf das freie Punktraster öffnet das Kontextmenü. Erstelle einen Hauptknoten, einen Zettel oder füge die letzte kopierte Auswahl an dieser Stelle ein. Die automatische Anordnung wirkt beim Anlegen neuer Knoten. **Jetzt anordnen** berechnet die Positionen einmalig. Du kannst alle Äste ein- oder ausklappen, die sichtbaren Objekte auswählen und individuelle Stile nach Rückfrage zurücksetzen.

**Werkzeuge → Kartenchat** oder **⇧ K** öffnet die KI-Seitenleiste. Sie startet mit **Lesen**. Wähle **Vorschlagen** für eine Liste der Änderungen zur Freigabe oder **Bearbeiten** für direkte Änderungen. Vor dem Senden den Datenumfang prüfen. Standard ist die gesamte aktuelle Karte. Über die Einstellungen kannst du die Übermittlung auf die Auswahl begrenzen, Notes und Kommentare freigeben oder weitere Karten sowie native Canvas-Dateien als Lesekontext hinzufügen. Die ChatGPT-Anmeldung nutzt Codex. Mit eigenem API-Key fallen separate API-Kosten an. Die vollständige Anleitung und die MCP-Konfiguration stehen im Quellcode unter docs/KI.md.

Mit **⌘ Enter** sendest du eine Nachricht. **Enter** erzeugt eine neue Zeile. Mit dem Reglersymbol öffnest du die Einstellungen für Anmeldung, Anbieter und Notes.

## Schnellzugriff und Darstellung

**⌘ K** öffnet auf der Karte die Befehlsauswahl. Im Notes-Text bleibt das Kürzel für Links reserviert. **⌘ Enter** schließt die Note ab und bringt den Fokus zurück zur Karte. Der Notes-Knopf in der Objektleiste zeigt an, ob Text vorhanden ist.

**⇧ Ziehen** bewegt einen Elternknoten alleine. **Werkzeuge → Unterknoten mitbewegen** kehrt die Voreinstellung um. Unter **Details beim Herauszoomen reduzieren** kannst du den vereinfachten Überblick abschalten. Unter 46 % treten Zettel und Verbindungsbeschriftungen zurück, unter 24 % werden zusätzlich Detailtexte ausgeblendet. Zeige auf ein Objekt oder wähle es aus, um Details zu lesen.

**Anordnen** berücksichtigt Knotengrößen und gruppiert getrennte Bereiche. Es schätzt eine günstige Reihenfolge für die Verbindungen. Positionen freier Frames und Zettel musst du gegebenenfalls anpassen. **⌘ Z** nimmt die Anordnung zurück. Vor einem Vortrag prüft **Werkzeuge → Präsentationsprüfung** fehlende Dateien, Verweise und auffällige Ansichten.

## Import und Export

Unter **Import & Export → MindMup importieren** kannst du mehrere .mup-Dateien im Format 3 auswählen. Vor der Übernahme siehst du die Anzahl der Elemente. Jede Datei bekommt einen eigenen Ordner für neue Markdown-Seiten. Identische Dateien werden übersprungen, sofern die Karte bereits mit Version 0.21 oder neuer importiert wurde. Veränderte Dateien erzeugen eine neue Karte. Bestehende Seiten bleiben erhalten. Die Option **Graph-Links** schreibt interne Links direkt in die neuen Markdown-Seiten.

Die Übernahme unterstützt Baumbeziehungen, Querverbindungen, Zettel, grundlegende Formatierung von Notes sowie eingebettete Rasterbilder in unterstützten Bildfeldern. Bei unklarer Formatierung wird der vorhandene Klartext übernommen. Externe Anhänge werden nicht heruntergeladen. Bei mehr als einem Anker folgt der Zettel dem ersten Knoten. Die Geometrie kann abweichen. Bewahre die Originale für Formatierungen, Anhänge, Sonderformen und frühere Zustände auf.

**SVG** erhält Texte und Vektoren. **PNG** und **PDF** verwenden bis zu doppelte Auflösung bei maximal 12.000 Pixeln Kantenlänge und 32 Megapixeln. Wähle die sichtbare Karte, eine Auswahl, einen aktiven Frame oder einen Zweig. Ein ausdrücklich ausgewählter Pfeil schließt seine beiden Endpunkte ein. Bei freien Frames zählen vollständig enthaltene Objekte. Für ein mehrseitiges Bild-PDF wähle **Frames als PDF**. Die Reihenfolge folgt der Frame-Liste. Auf Mobilgeräten speichert der Export die Dateien im Vault. Die Dateien können sensible Titel, Bilder und Haftnotizen enthalten. Prüfe sie vor einer Weitergabe.

## Kommentare und Erinnerungen

Wähle ein Objekt und dann **Weitere Aktionen → Kommentieren**. Ohne Auswahl gilt der Kommentar für die Karte. Deinen Anzeigenamen merkt sich Obsidian auf diesem Gerät. Die Einträge in der Karte enthalten den angegebenen Namen und die Erstellungszeit. Über **Werkzeuge → Kommentare & Termine** findest du offene und erledigte Kommentare sowie Termine über alle Karten.

Wähle die Glocke unter einem Kommentar oder in den drei Punkten einer gespeicherten Note **Erinnerung setzen**. Im geöffneten Vault erfolgt alle 20 Sekunden eine Prüfung. Überfällige Einträge erscheinen bei einem Neustart erneut, bis du sie erledigst. Systemhinweise sind optional und benötigen die Freigabe des Betriebssystems.

Für Handy und Mac wähle **Speichern und .ics laden** und importiere die Datei einmal in einen Kalender, der auf beiden Geräten aktiv ist. Prüfe die Mitteilung am Termin und teste beide Geräte. Der Kalendereintrag enthält einen neutralen Titel. Ändern oder Erledigen in Obsidian passt einen schon importierten Termin nicht automatisch an. Die App selbst bietet keinen Push-Dienst.

**Alle künftigen Termine als .ics** erzeugt eine gemeinsame Kalenderdatei über alle Karten. Überfällige Einträge kannst du um zehn Minuten oder eine Stunde verschieben. Auch hier bleiben bereits importierte Kalendertermine unverändert.

## Feedback von Gästen

Für neue Einladungen gilt eine Annahmefrist von 7, 30 oder 90 Tagen. Importiere die Antwort auf dem Gerät, das die Einladung erzeugt hat. Der Editor merkt sich dort den Fingerabdruck des Schlüssels und die freigegebenen Objekte. **Antworten sperren** beendet die Annahme sofort. Bereits verteilte Kopien bleiben mit dem Schlüssel lesbar. Für ältere Dateien ohne Einladungseintrag musst du eine neue Einladung erzeugen.

1. Wähle die gewünschten Knoten und dann **Import & Export → Feedback im Browser**. Die Option für die ganze Karte umfasst auch eingeklappte Knoten. Die Prüfdatei enthält Titel, Positionen, interne Beziehungen und technische IDs. Notes, Zettel, Markdown-Inhalte, Bilder, Kommentare und Versionsstände bleiben im Vault.
2. Erzeuge eine HTML-Datei. Bewahre den angezeigten zufälligen Schlüssel sicher auf. Übermittle ihn getrennt von der Datei. Er wird beim Import der Antwort wieder benötigt. Der Dialog speichert ihn nicht dauerhaft.
3. Der Gast öffnet die lokale HTML-Datei in einem Browser mit Web Crypto, gibt den Schlüssel ein und speichert Kommentare in einer verschlüsselten Antwortdatei. Prüfe vor dem Eingeben des Schlüssels, dass die HTML-Datei aus einer vertrauenswürdigen Quelle kommt. Die HTML-Anwendung selbst ist nicht signiert.
4. Öffne in der ursprünglichen Karte erneut den Feedbackdialog. Gib den Schlüssel ein, wähle **Antwort prüfen** und bestätige die angezeigten Kommentare. Gastnamen und Zeitangaben sind Selbstauskünfte. Wer den Schlüssel besitzt, kann eine Antwort erstellen. Änderungen am Original erfolgen erst nach Übernahme. Eine weitergegebene Offline-Kopie lässt sich nicht widerrufen oder live aktualisieren.

## Ausschneiden, kopieren und einfügen

Mit **⌘ X** schneidest du die Auswahl aus. Füge sie mit **⌘ V** oder per Rechtsklick und **Hier einfügen** wieder ein. Wenn du sie direkt auf derselben unveränderten Karte einfügst, bleiben auch Pfeile von und zu anderen Knoten erhalten. Auf einer anderen Karte oder nach Zwischenänderungen werden nur die ausgewählten Objekte und ihre internen Verbindungen eingefügt. Die Markdown-Seiten bleiben an ihrem Ort. Du kannst das Ausschneiden mit **⌘ Z** zurücknehmen. Vor jedem erfolgreichen Ausschneiden entsteht eine Version **Vor Ausschneiden**. Die Versionshistorie behält die letzten zwölf automatischen Stände. Die Zwischenablage für vollständige Objekte endet mit dem Schließen des Vaults. Bei eingeklappten Eltern kommen die verborgenen Kinder samt internen Pfeilen und Notes mit.

Klicke in die Karte. Mit **⌘ C** und **⌘ V** kopierst du die Auswahl auch zwischen Karten im geöffneten Vault. **⌘ D** dupliziert sie direkt. Unter Windows und Linux ersetzt Strg die Befehlstaste. Mit **⌘ Z** nimmst du den gesamten Einfügevorgang zurück.

- Ziehe einen Auswahlrahmen oder erweitere die Auswahl mit Umschalt und Klick. Interne Pfeile, Beschriftungen, vollständige Gruppen und angeheftete Notes und Zettel kommen mit. Bei einem freien Frame den Titel anklicken. Vollständig enthaltene sichtbare Elemente werden mitkopiert.
- Jeder kopierte Knoten hat einen eigenen Titel, Stil und Ort in der Karte. Öffnest du seine Obsidian-Seite, bearbeitest du die gemeinsam verwendete Markdown-Datei. Einzeln kopierte Verbindungen stehen neben dem Original. Wähle vor dem Einfügen zwei Knoten, um den Pfeil zwischen diesen zu platzieren.
- Mit **⇧ ⌘ V** überträgst du nur die zuletzt in Konzeptkarten kopierte Beschriftung auf das gewählte Element. Beim Schreiben gelten die normalen Textkürzel. Die Systemzwischenablage enthält lesbare Titel und eine temporäre Kennung. Vollständige Objekte bleiben beim Kopieren im laufenden Plugin.
- Halte beim Ziehen eines Pfeilanschlusses **⌥** gedrückt, wenn du nahe an der Seitenmitte frei platzieren willst. Ein Doppelklick auf den Anschluss aktiviert die Automatik für diesen Punkt. **Linienart → Anschlüsse automatisch setzen** gilt für beide Enden.

## Karte als Text bearbeiten

**Werkzeuge → Texteditor** oder **⇧ E** öffnet die aktuelle Karte. Ergänze eine Zeile pro Objekt. Über das Fragezeichen öffnest du die Schreibhilfe. **Beispiel einfügen** legt im Live-Modus neue Seiten an. Wähle vorher **Entwurf**, wenn du nur die Vorschau ausprobieren möchtest. Behalte beim Umbenennen das Kürzel vor dem Gleichheitszeichen bei, damit bestehende Verknüpfungen und Stile erhalten bleiben.

~~~text
karte = Politik und Macht
a = Politik
b = Macht
c = Medien
e: a => b : umfasst
r: c -> b : beeinflussen
pin p @r = Beispiel ergänzen
note t @b = Welche Formen von Macht gibt es?
frame f = Überblick | {"x":-120,"y":-120,"w":950,"h":460}
gruppe g = Grundlagen | {"keys":["a","b"]}
sicht s = Einstieg | {"keys":["f"]}
~~~

- Mit `=>` ordnest du ein Kind zu. Jeder Knoten darf höchstens einen Elternknoten haben. Für Querverbindungen stehen `->`, `<-`, `<->` und `--` zur Verfügung. Benenne Verbindungen mit einem Kürzel vor dem Doppelpunkt, wenn du Zettel oder Notes daran hängen willst.
- `pin` erzeugt einen Zettel, `note` eine Note. Hinter @ steht das Kürzel eines Knotens oder einer Verbindung. Ohne Anker ist der Eintrag frei. Pro Anker ist eine Note möglich. Geänderte Note-Texte werden als Klartext gespeichert. Unveränderte Notes behalten ihre Formatierung.
- `frame` legt eine Fläche an, `gruppe` bündelt mindestens zwei Knoten oder Zettel und `sicht` speichert einen Präsentationsausschnitt. Die Liste `keys` nennt die zugehörigen Kürzel. Eine Sicht kann auch über x, y, w und h definiert werden.
- **Zeilendetails** ergänzt Werte der aktuellen Zeile. Hinter `|` stehen JSON-Optionen. Beispiele sind `{"x":100,"y":80,"bg":"#e5efff","align":"center"}` für Knoten und `{"dash":"dot","endPort":{"side":"left","t":0.5}}` für Verbindungen mit Beschriftung. Bei einer leeren Beschriftung schreibe etwa `r: a -> b : "" | {"dash":"dash"}`. **Anordnen** berechnet die Anordnung erneut.
- Mit `{"path":"Wissen/Politik.md"}` verwendest du eine vorhandene Seite. Für Bilder im Vault nutze etwa `{"image":"Bilder/Foto.png"}`. Änderungen am angezeigten Titel benennen die Markdown-Datei nicht um.
- Texte mit senkrechtem Strich oder Zeilenumbrüchen in JSON-Anführungszeichen setzen, etwa `"Eins | Zwei\nDrei"`. Kommentarzeilen beginnen mit # und gelten nur in der aktuellen Sitzung.

### Vorschau und Speichern

**Live** ist beim Öffnen aktiv. Du kannst direkt auf der Karte arbeiten. Nach dem Verschieben aktualisiert sich die Zeile des Objekts einschließlich seiner Position. Der Editor zeigt für geänderte Objekte auch Stil und Anschlussdaten. Beim nächsten visuellen Aktualisieren werden die Zeilen neu aus der Karte erzeugt.

Eine gültige Texteingabe erscheint nach rund 130 ms als Vorschau. Nach weiteren 480 ms Ruhe speichert der Editor die Änderung. Bei neuen Markdown-Seiten wartet er rund 1,25 Sekunden. **⌘ Enter** speichert sofort. Während einer offenen Eingabe wartet die Mausbearbeitung. Entfernte Einträge brauchen eine Bestätigung. Bei Fehlern bleibt die letzte gültige Ansicht sichtbar. Zweimal **Esc** verwirft den ausstehenden Text. Bereits gespeicherte Änderungen kannst du in der Karte mit **⌘ Z** zurücknehmen.

Für einen Versuch ohne automatische Speicherung klicke vor dem Tippen auf **Live**, um in den **Entwurf** zu wechseln. Dort schreibt erst **Übernehmen** oder **⌘ Enter**. Bei einer fehlerhaften Eingabe markiert **Zur Zeile** die betreffende Zeile.

Beim Schließen eines Tabs versucht der Editor, offene Änderungen einschließlich ungültiger Eingaben lokal auf diesem Gerät zu sichern. Öffne **⇧ E**, klappe den datierten Entwurf auf und wähle **Als Vorschau öffnen**. Erst **Übernehmen** ändert die Karte. Hat sich die Ausgangskarte geändert, überträgst du passende Stellen mit **Text auswählen** manuell. **Verwerfen** erfordert zwei Klicks. Der lokale Speicher ist ohne zusätzliche Verschlüsselung. Bei einem Absturz oder vollem Speicher kann die Sicherung ausbleiben.

Eingehende Kartendateien aktualisieren auch den geöffneten Live-Editor. Dafür muss ein externer Dienst die Dateien samt Markdown und Medien übertragen. Unfertige Texte bleiben lokal. Bei einem Konflikt den Text kopieren und beide Stände prüfen. Unter **Werkzeuge → Kartenspeicher → Stände vergleichen** kannst du zwei lesbare Kartenfassungen prüfen und **Beide behalten** wählen. Dabei bleiben verknüpfte Markdown-Dateien gemeinsam genutzt. Getrennte Objektänderungen mit bekannter gemeinsamer Basis kann der Editor automatisch übernehmen. Konflikte am selben Objekt bleiben zur Prüfung erhalten.

Neue Knoten verwenden vorhandene gleichnamige Seiten in Konzeptnotizen oder legen sie dort beim Übernehmen an. Die Dateien bleiben beim Entfernen von Knoten, beim Rückgängigmachen der Kartenänderung und bei einem späteren Speicherfehler im Vault. Das Textmodell wird beim Öffnen neu aus der Karte erzeugt.

## Design und Bilder

Die Akzentfarbe von Obsidian gilt für Bedienelemente, Auswahl und Fokus. Die Farben von Knoten, Pfeilen, Beschriftungen, Frames und Haftnotizen bleiben beim Akzentwechsel erhalten. Das gilt auch für die ursprüngliche dunkelgrüne Vorlage. Für unformatierte Elemente wählt die Karte je nach Helligkeit des Hintergrunds gut lesbare Standardfarben.

Das Punktraster dünnt sich beim Herauszoomen automatisch aus. Ab etwa 48 % Zoom wird es auf dem Weg zur Übersicht zunehmend blasser. Bei 12 % verschwindet es. Du kannst es unter **Design → Punktraster** ganz abschalten.

Unter **Design → Darstellung** wählst du pro Karte zwischen **Obsidian** (App-Design), **System** (Gerät) und **Feste Farbe**. Sobald du eine Hintergrundfarbe wählst oder einen Hex-Code eingibst, bleibt sie fest. Beim Zurückwechseln auf die Automatik bleibt deine eigene Farbe für später verfügbar. Bestehende eigene Farben bleiben erhalten. Die frühere Standardfarbe #f7faf9 wird beim ersten Öffnen als automatisch behandelt.

**Bild einfügen** öffnet die Auswahl für Gerät oder Vault. Du kannst PNG, JPEG, GIF, WebP und AVIF auch aus dem Dateimanager auf die Karte ziehen oder bei fokussierter Karte mit ⌘ V einfügen. Bilder aus dem Gerät landen unter Konzeptnotizen/Bilder. Vorhandene Vault-Bilder werden verknüpft. Jeder Bildknoten hat eine eigene Markdown-Seite mit eingebettetem Bild. Die Beschriftung kannst du per Doppelklick ändern oder in der Formatierung ausblenden. Die Breite stellst du unter Form ein. Das Entfernen eines Knotens lässt Bild und Seite im Vault. Bei einem abgebrochenen Import können bereits gespeicherte Dateien im Vault liegen.

## Freie Frames und Gruppen

Über **Werkzeuge → Gruppen & Frames → Frame aufziehen** oder **⇧ F** zeichnest du eine Fläche. Ein Klick platziert einen Frame mit 520 × 320 Einheiten. Du kannst direkt seinen Titel eingeben und mit Enter bestätigen. Esc bricht den Zeichenvorgang ab. Bei der Texteingabe verwirft Esc nur die Namensänderung.

- **Titel anklicken** zeigt vier Griffe zum Vergrößern und Verkleinern. Doppelklick oder F2 bearbeitet den Namen.
- **Titel ziehen** verschiebt vollständig enthaltene sichtbare Knoten und freie Zettel. Angeheftete Zettel folgen ihrem Anker. Halte beim Ansetzen **⌥** gedrückt, um nur die Fläche zu bewegen. Größenänderungen bewegen den Inhalt nicht.
- **Bild ↑ / Bild ↓** wechselt zwischen Frames, auf dem Mac auch **Fn + ↑ / ↓**. Die Übersicht im Werkzeugmenü, die globale Suche und die Kartentour finden auch leere Frames.
- **Entf oder Rückschritt** nach Auswahl des freien Frames entfernt nur die Fläche. Die Objekte bleiben an ihrem Platz. **⌘ Z** macht die Änderung rückgängig.
- **⌘ G** bleibt der Befehl für feste, einklappbare Gruppen aus ausgewählten Elementen. Freie Flächen können sich überlappen und verändern die Eltern-Kind-Beziehungen nicht.

## Adaptive Pfeile

Beim Verschieben oder Verändern der Knoten passt sich die Verbindung an deren Außenkanten an. Ein manuell gezogener Bogen wird bei kürzerer Strecke kleiner und dreht sich mit der Verbindung. Beim Zurückschieben erscheint wieder die ursprüngliche Kurve, solange du sie zwischendurch nicht neu bearbeitest. Verschieben der Ansicht und Zoom verändern die Geometrie nicht.

- **Pfeil → Linienart → Bogen fixieren** erhält den manuellen Versatz der Griffe. Mit **Bogen wieder anpassen** nimmst du die aktuelle Form als neuen Ausgangspunkt.
- **Kurve zurücksetzen** stellt die automatische Führung, die Anschlüsse und die mittige Beschriftung wieder her. Eigene Anschlusspositionen bleiben ansonsten erhalten.
- Die Automatik betrachtet die beiden Endknoten. Für Umwege um andere Objekte ziehst du den Pfeil oder seine Griffe.

## Präsentieren

Öffne oben das **Präsentationssymbol** und wähle einen der vier Modi.

- **Lernmodus** macht aus sichtbaren Beziehungen Frage-Antwort-Paare. Denke erst über den Zielbegriff nach und drücke dann die Leertaste. Die nächste Leertaste führt zur nächsten Frage. Zum Wiederholen gehst du mit ← zurück. Beschrifte Pfeile so, dass die Frage eindeutig ist. Bilder und optionale Notes zum Ziel erscheinen erst in der Auflösung.
- **Kino** beginnt mit dem Hauptthema. Beim Weiterblättern erscheinen die Unterpunkte mit ihren beschrifteten Beziehungen. Ein Unterpunkt mit eigenen Kindern wird zum nächsten Hauptthema.
- **Kapitel** zeigt mehrere Geschwister gleichzeitig und hebt den aktuellen Begriff hervor. Du kannst einen anderen Begriff direkt anklicken.
- **Kartentour** bewegt die Kamera durch deine gespeicherten Ansichten. Ohne eigene Ansichten führt die Tour über Frames oder Knoten.

**F5** startet die Präsentation im Obsidian-Fenster. Sind mindestens zwei eigene Ausschnitte gespeichert, startet die Kartentour. **←** und **→** wechseln den Schritt, **Pos1** und **Ende** springen an den Anfang und das Ende. Über das Gliederungssymbol oder **/** suchst du ein Thema und springst mit Enter dorthin. **S** öffnet die Einstellungen. **Esc** schließt zuerst das offene Menü und danach die Präsentation.

Mit **B** blendest du die Bedienelemente aus. Bewege den Zeiger oder drücke erneut B, um sie wieder anzuzeigen. Klicke in der Themenübersicht auf ein Kapitel oder blättere per Leertaste weiter. Außerhalb des Lernmodus und bei ausreichend Platz wechselst du oben links zwischen Vollansicht, geteilter Ansicht und Bild im Bild. Oben rechts bestimmst du die Reihenfolge, Farben, Helligkeit und Übergänge. Auf Wunsch erscheinen auch eingeklappte Äste und die Notes zum aktuellen Thema oder Pfeil. Eingeblendete Notes sind für alle Zuschauer sichtbar. Die Darstellungsoptionen gelten für die laufende Editorsitzung. Gespeicherte Kartenausschnitte bleiben dauerhaft erhalten.

## Visuelle Werkzeugleiste

Wähle einen Pfeil aus. In der dunklen Werkzeugleiste zeigen die Symbole seine aktuelle Richtung, das Linienmuster und die Strichstärke. Öffne ein Symbol mit dem kleinen Winkel, um die Möglichkeiten nebeneinander zu vergleichen. Violett markiert die gewählte Variante. In breiten Fenstern kannst du die Strichmuster und die fünf Stärken direkt anklicken. Den stufenweise verstellbaren Regler findest du unter dem Punktsymbol.

Bei Knoten und Zetteln zeigt das Ausrichtungsmenü den Zeilenverlauf. Die Schriften und Größen erscheinen als Schriftproben. Das Dreipunktmenü zeigt Symbole und verfügbare Kürzel. Mit den Pfeiltasten wechselst du zwischen Optionen im geöffneten Menü. Enter übernimmt die Auswahl, Esc schließt das Menü. **S** öffnet die Stil-Seitenleiste mit grafischen Schaltern. Deine gespeicherten **Formatvorlagen** zeigen eine Vorschau in ihren eigenen Farben.

## Werkzeuge für mehrere Karten

Über **Werkzeuge** in der oberen Leiste öffnest du die neuen Funktionen. Die Kürzel gelten, wenn die Zeichenfläche den Tastaturfokus hat.

| Funktion | So verwendest du sie |
| --- | --- |
| Smart Guides | Ziehe Knoten, Haftnotizen oder eine Auswahl an eine Kante oder Mitte. Rosa Hilfslinien zeigen, wo die Elemente einrasten. Halte ⌥ beim Ziehen für freie Bewegung. Unter Werkzeuge kannst du die Funktion ganz abschalten. |
| Gruppen & Frames | Wähle mindestens zwei Knoten oder Zettel aus und drücke ⌘ G. Ziehe am Titel, um die Gruppe zu bewegen. Der Pfeil klappt sie ein und aus. Unter Gruppen & Frames kannst du sie benennen und wieder auflösen. ⇧ ⌘ G löst einen ausgewählten Frame auf. Jedes Element kann einer festen Gruppe angehören. Mit ⇧ F zeichnest du unabhängig davon freie Flächen. |
| Globale Suche | Drücke **/** oder klicke oben auf die Lupe. Gib Suchbegriffe ein, wechsle mit ↑ und ↓ und springe mit Enter zum Treffer. Die Suche erfasst alle Konzeptkarten, Knotentitel und Dateipfade, Verbindungen, Haftnotizen, Frames und die Texte der Notes. Sie klappt verdeckte Treffer auf. Für den Inhalt der Markdown-Dateien und separate .canvas-Dateien nutze die Obsidian-Suche. |
| Umfeld hervorheben | Wähle einen Knoten und klicke in der schwebenden Leiste auf das Fokus-Symbol oder drücke **⇧ Z**. Direkte Nachbarn, ein- und ausgehende Pfeile sowie zugehörige Zettel bleiben deutlich. Die übrige Karte tritt in den Hintergrund. Wähle einen anderen Knoten, um den Fokus zu verschieben. Mit **Esc** beendest du die Hervorhebung. |
| Fokusmodus | Markiere einen Knoten und drücke **Z**. Klicke oben auf **1 Ebene**, um auch Nachbarn zweiten Grades zu zeigen. Mit Esc kehrst du zur vorherigen Ansicht zurück. Verschieben und Löschen verändern auch im Fokus die eigentliche Karte. |
| Referenzen | Markiere einen Knoten. **Werkzeuge → Referenzen** zeigt Vorkommen derselben Markdown-Seite und getrennt davon gleichnamige Knoten. Verknüpfe eine vorhandene Karte oder erstelle eine Detailkarte mit derselben Seite als Ausgangspunkt. Der kleine Pfeil am Knoten öffnet sie. Der Zurück-Pfeil oben stellt Auswahl und Ausschnitt wieder her. |
| Formatvorlagen | Markiere einen gestalteten Knoten, Pfeil oder Zettel, benenne die Vorlage und drücke Enter. Wähle in einer beliebigen Karte ein oder mehrere Ziele aus und klicke die Vorlage an. Nur passende Objekttypen ändern sich. |
| Versionshistorie | Benenne einen Stand und drücke Enter. **Mit aktueller Karte vergleichen** zeigt zwei schematische Ansichten im selben Maßstab. Gehe mit Tab oder der Maus durch die Unterschiede. **Als Kopie** öffnet eine eigene Karte. **Wiederherstellen** sichert den aktuellen Stand und lädt nach Bestätigung die gewählte Version. Vor der ersten Änderung und frühestens zehn Minuten später bei der nächsten Änderung entsteht eine automatische Version. Pro Karte bleiben zwölf automatische und alle manuell gesicherten Versionen erhalten. |
| Präsentation | Öffne oben das Präsentationssymbol. Speichere eine Auswahl, die den Objekten folgt, oder einen festen Bildausschnitt. Sortiere die Ansichten mit ↑ und ↓ in der Liste. Mit F5 oder **Präsentation starten** geht es los. Für vorbereitete Ausschnitte wähle Kartentour. Für den automatischen Aufbau wähle Kino oder Kapitel. Mit ← und → wechselst du die Ansicht, mit Esc kehrst du zurück. |

Kartenstände enthalten Layout, Verbindungen, Notes, Zettel, Frames, Kartenverweise und Präsentationsansichten. Sie sichern keine Markdown-Inhalte, anderen Karten oder globalen Vorlagen. Die Versionen liegen mit der jeweiligen Karte im Ordner **Konzeptkarten**. Sichere den Vault einschließlich dieser Datei zusätzlich separat. Der Export als .canvas bleibt eine Momentaufnahme. Freie Frames werden zu benannten Gruppen im Export. Die feste Gruppenzugehörigkeit, Kartenverweise, Präsentationen und Versionen bleiben im Konzeptkarten-Editor.

## Notes auf der rechten Seite

Unter „Alle Notes“ kannst du **Notes**, **Beziehungen** und **Haftnotizen** getrennt auf- und zuklappen. Die Ansicht bleibt pro Karte erhalten, solange der Editor geöffnet ist. Deine Karte selbst bleibt unverändert. Bei einer Suche zeigen die Zahlen neben den drei Schaltern die jeweiligen Treffer. Enter springt zum ersten sichtbaren Treffer. Beim Erstellen oder gezielten Öffnen einer Note klappt der Bereich automatisch auf. Über die drei Punkte an einer Haftnotiz kannst du sie auf der Karte zeigen, bearbeiten oder löschen.

**Beziehungen** zählt alle Verbindungen der Karte. Die Notes zu Pfeilen stehen direkt in diesem Bereich. Unter **Ohne Note** öffnest du über das Plus einen leeren Entwurf. Die Suche findet auch die Beschriftung sowie beide Knoten eines Pfeils. Das Löschen einer Beziehungsnote erhält den Pfeil.

**Alle Notes** zeigt die Gesamtzahl und die Liste aller gespeicherten Notes dieser Karte, auch bei eingeklappten Ästen. **Zur Auswahl** öffnet die Note des gewählten Knotens oder Pfeils. Die übrigen Notes bleiben darunter sichtbar. Klicke direkt neben dem Titel der Note auf den Papierkorb oder nutze **… → Note löschen**. Bei einem leeren Entwurf schließt der Papierkorb das Eingabefeld. Sobald du etwas geschrieben hast, löscht er die gespeicherte Note. Das funktioniert auch in der Vorschau. Dasselbe findest du im Dreipunktmenü des zugehörigen Objekts. **⌘ Z** macht die Löschung rückgängig. Verknüpfte Markdown-Dateien bleiben unberührt.

**Notes** oben öffnet die durchsuchbare Liste der aktuellen Map. Wähle einen Knoten oder eine Verbindung und drücke **T** oder klicke in der schwebenden Leiste auf das Notizbuch. Schreibe direkt in die markierte Karte. Das kleine farbige Notizbuch an einem Objekt zeigt an, dass es eine Note besitzt. Ein Klick darauf öffnet sie wieder.

- **Formatieren** mit den Knöpfen unter dem Text. Du kannst zwei Überschriftenebenen, Fett, Kursiv, Unterstreichen, Durchstreichen, Aufzählungen, Nummerierungen und Links verwenden. ⌘ B, ⌘ I, ⌘ U und ⌘ K funktionieren im Editor. Eingefügter Text übernimmt die Formatierung an der Einfügestelle.
- **Suchen** filtert nach Titel und Inhalt. Enter öffnet den ersten Treffer. Ein Klick auf eine andere Note zeigt das zugehörige Objekt auf der Karte. Esc im Editor gibt den Fokus an die Karte zurück.
- **Freie Note** über **… → Freie Note erstellen**. Das Plus schreibt zur aktuellen Auswahl, sofern sie noch keine Note hat. Sonst legt es eine freie Note an.
- **Native Seite** über **… → Obsidian-Seite öffnen** beim Knoten oder in seiner Note. Mit **O** öffnest du die Datei ebenfalls. Pfeile und freie Notes besitzen keine eigene Markdown-Datei.
- **Speicherung** erfolgt automatisch mit der jeweiligen Map. Zwei Maps können dieselbe Markdown-Datei verwenden und unterschiedliche Notes dazu enthalten. Wenn ein Knoten oder Pfeil aus der Karte entfernt wird, bleibt seine Note als freier Eintrag erhalten. Über das Menü der Note lässt sie sich separat löschen.
- **Export** über **… → Alle Notes als Markdown exportieren** im Kopf der Seitenleiste. Das erzeugt eine eigene Datei im Vault. Bestehende Seiten und der Graph werden durch das Schreiben in Notes nicht verändert. Der normale Canvas-Export enthält die Notes der Seitenleiste nicht.

**Haftnotizen** bleiben als sichtbare Zettel auf der Karte. Das Kürzel **N** heftet einen Zettel an. Die Notes-Seitenleiste öffnest du mit **T**.

## Die Leiste unten

- **Cursor · V** wählt Elemente aus. Klicke erneut auf den aktiven Cursor, um zur Hand zu wechseln.
- **Hand · H** verschiebt die Ansicht beim Ziehen, auch über Knoten, Linien und Zetteln. Die Pfeiltasten verschieben den Ausschnitt. Esc oder V wechselt zur Auswahl.
- Mit **Plus im Quadrat** legst du einen freien Knoten an. Das **Zettelsymbol** daneben erzeugt eine freie Haftnotiz. Ein neuer leerer Zettel verschwindet mit Enter oder beim Wegklicken. Der blasse Hinweis verschwindet beim Schreiben und wird nicht als Text gespeichert.
- **Minus und Plus** ändern den Zoom. Ein Klick auf die Prozentzahl wechselt zwischen Originalgröße und eingepasster Karte. Das Symbol ganz rechts passt die Karte ein.

## Minimap unten links

Die Minimap zeigt die sichtbaren Knoten, Pfeile und Haftnotizen. Der mintgrüne Rahmen ist dein aktueller Bildausschnitt. Orange markiert die Auswahl. Eingeklappte Äste bleiben ausgeblendet.

- **Klicken** zentriert die Hauptansicht auf die gewünschte Stelle.
- **Ziehen** im Rahmen verschiebt den Ausschnitt. Außerhalb springst du direkt zur angeklickten Stelle und kannst anschließend weiterziehen. Esc bricht den Vorgang ab.
- **Scrollen** über der Minimap zoomt um den Mauszeiger.
- **Fadenkreuz** springt zur aktuellen Auswahl. Das Rahmensymbol passt die gesamte Karte ein.
- **M** oder das Kartensymbol klappt die Minimap ein und wieder aus.

## Mehrere Elemente auswählen

Im **Cursormodus (V)** auf freier Fläche die linke Maustaste gedrückt halten und einen Rahmen ziehen. Die Markierung und der Zähler zeigen, was du erfasst. Knoten und Zettel müssen den Rahmen nur berühren. Bei einer Verbindung zählt die Beschriftung, bei einer unbeschrifteten Linie die Mitte. Im **Handmodus (H)** verschiebst du weiterhin die Ansicht.

- **⇧ oder ⌘ + Klick** fügt ein Element hinzu oder wählt es wieder ab. Mit **⇧ oder ⌘ + Rahmen** erweiterst du die Auswahl. Unter Windows funktioniert Strg wie ⌘.
- **⌘ A** markiert alle sichtbaren Elemente der Karte. Während der Texteingabe gilt die Tastenkombination für den Text.
- **Ziehen** an einem markierten Element verschiebt die Auswahl. Nicht markierte, sichtbare Kinder bleiben stehen. Angehängte Zettel folgen ihren Ankern. Pfeiltasten bewegen die Gruppe in kleinen Schritten, mit ⇧ in Zehnerschritten.
- **Werkzeugleiste** ändert Farben, Textfarbe und Fettdruck gemeinsam. Ab zwei Knoten oder Zetteln kannst du diese ausrichten, ab drei auch gleichmäßig verteilen. Das Rahmensymbol passt die Auswahl ins Fenster ein.
- **⌫, Entf oder Papierkorb** entfernt die Auswahl aus dieser Karte und damit auch die Verbindungen gelöschter Knoten. Unmarkierte Haftnotizen bleiben beim Entfernen ihres Ankers als freie Zettel liegen. Markdown-Dateien und bereits geschriebene Links bleiben erhalten.
- **⌘ Z** nimmt eine Gruppenaktion auf einmal zurück. **⇧ ⌘ Z** wiederholt sie. **Esc** bricht einen laufenden Rahmen oder das Verschieben der Gruppe ab. Nach dem Loslassen hebt Esc oder ein Klick auf freie Fläche die Auswahl auf.

## Freie Sicht beim Navigieren

Beim Scrollen und Zoomen verschwindet die schwebende Werkzeugleiste kurz. Die Auswahl bleibt bestehen. Sobald die Bewegung endet, erscheint die Leiste wieder, sofern die Auswahl noch im Bild ist. Die Leiste und ihre Menüs lassen Platz für Kurvengriffe, Anschlüsse und die Raute. In besonders engen Fenstern weichen sie über die Karte aus. Bei weiten Bögen verkürzt die Ansicht die gestrichelten Hilfslinien, damit du die Griffe erreichen kannst. Das ändert die Kurve erst, wenn du den Griff ziehst.

## Verbindungen

Wähle einen Knoten aus und klicke in seiner Leiste auf den schrägen Pfeil oder drücke **L**. Über die untere Leiste kannst du auch zuerst den Pfeil anklicken und dann den Startknoten wählen.

1. Der gestrichelte Ring markiert den Start. Der Vorschaupfeil folgt der Maus. Bewege ihn auf den Zielknoten, bis dieser grün umrandet ist.
2. Optional kannst du die Spitze mit einem Klick auf freie Fläche absetzen. Ein weiterer Klick auf freie Fläche versetzt sie. Mit **Weiterziehen** folgt sie wieder der Maus.
3. Klicke auf den Zielknoten. Beschrifte die Linie, wenn du möchtest. Enter oder Wegklicken übernimmt die Verbindung. Bis dahin kannst du den Entwurf mit Esc verwerfen.

**Verbindung entfernen** geht über einen Klick auf die Linie und das Papierkorbsymbol oder die Löschtaste. Beide Knoten bleiben erhalten. Ein Kind wird beim Entfernen seiner Elternverbindung eigenständig. An der Linie befestigte Zettel bleiben als freie Zettel liegen. **⌘ Z** stellt die Verbindung samt Anheftung wieder her. Bereits in Markdown geschriebene Links bleiben in der Datei. Um die dünne Linie eines Zettels zu entfernen, wähle den Zettel oder seine Linie aus und klicke auf **Lösen**.

## Direkt auf der Karte arbeiten

- **Ein Klick** wählt einen Knoten, eine Haftnotiz oder eine Verbindung aus. Über der Auswahl erscheint eine Werkzeugleiste. Ein Klick auf eine freie Stelle blendet sie aus.
- **Doppelklick** bearbeitet den Text direkt im Objekt. Die Leertaste funktioniert bei einem ausgewählten Objekt genauso. **Enter** oder ein Klick nach draußen übernimmt die Eingabe, **Esc** verwirft sie. **⇧ Enter** fügt beim Bearbeiten eines vorhandenen Titels, einer Haftnotiz oder eines Pfeiltexts einen Zeilenumbruch ein.
- **Neue Knoten** entstehen mit dem Pluszeichen links oder rechts am Knoten. Gib den Namen der Markdown-Datei direkt im neuen Knoten ein. Bestätige mit Enter. Tab speichert und öffnet direkt das nächste Kind. Bei Abbruch entsteht keine leere Datei.
- **Datei öffnen** über **… → Obsidian-Seite öffnen** oder mit **O**. Dort bearbeitest du die vollständige Markdown-Notiz. Der Doppelklick in der Map ändert nur den angezeigten Titel.
- **Karte benennen** über das Stiftsymbol neben dem Namen oben links. Das Plus daneben legt eine weitere Karte an. Beim Canvas-Export wird der Name übernommen. Bereits vorhandene Dateien bleiben erhalten.
- **Haftnotiz anheften** über das Haftnotizsymbol in der schwebenden Leiste oder **N**. Eine dünne Linie verbindet sie mit dem Knoten oder der Beschriftung auf dem Pfeil. Verschiebe sie am gewünschten Ort. Ihr Abstand zum Anker bleibt beim Verschieben erhalten. Über *Haftnotiz* oben entsteht eine freie Notiz. Wähle sie aus und klicke auf die Stecknadel, dann auf den gewünschten Knoten oder Pfeil.
- **Stil** über das Reglersymbol, Rechtsklick oder **S**. Die schwebende Leiste enthält Farben, Schrift, Ausrichtung, Listen und weitere Aktionen unter **…**. *Design* setzt die Standardwerte für die Karte.
- **Pfeile formen** durch Ziehen der Linie. Die runden Griffe verändern die Krümmung, die eckigen den Anschluss am Knoten. Die grüne Raute verschiebt den Zielast und verändert die Länge der Verbindung. Ziehe die Beschriftung auf der Linie, um sie zu versetzen.

## Tastatur und Maus

| Taste oder Aktion | Funktion |
| --- | --- |
| Tab | Kind erstellen. Ohne Auswahl entsteht ein freier Knoten. |
| Enter | Eingabe bestätigen oder bei ausgewähltem Knoten ein Geschwister erstellen |
| P | Elternknoten vor dem ausgewählten Knoten einfügen |
| ⇧ Tab oder Doppelklick auf freie Fläche | Freien Knoten anlegen |
| I | Vorhandene Notiz einfügen. Für eine unabhängige Notiz vorher auf eine freie Stelle klicken. |
| Pfeiltasten | In die gewünschte Richtung wechseln. Ohne Ziel bleibt die Auswahl erhalten. |
| Doppelklick, Leertaste oder F2 | Kartentitel, Verbindungstext oder Haftnotiz bearbeiten |
| ⌘ ⇧ 8 | Markierte Zeilen beim Bearbeiten als Liste formatieren |
| S oder Rechtsklick | Formatierung der Auswahl öffnen |
| T | Notes zur Auswahl öffnen |
| O | Obsidian-Seite in eigenem Tab bearbeiten |
| V / H | Auswählen / Ansicht verschieben |
| L | Verbindung anfangen. Ziel anklicken oder per Pfeiltasten wählen und Enter drücken. |
| B | Verbindungen eines Knotens durchgehen |
| N | Haftnotiz an Auswahl anheften oder ausgewählte Haftnotiz bearbeiten |
| ⇧ Z / Z / Esc | Umfeld hervorheben / isolieren / Fokus beenden |
| F | Teilbaum ein- oder ausklappen |
| Ziehen / ⇧ Ziehen | Mit Teilbaum verschieben / nur den Knoten verschieben |
| ⌫ | Element aus der Karte entfernen. Dateien bleiben erhalten. Kinder werden eigene Teilbäume. |
| ⌘ Z / ⇧ ⌘ Z | Lokale Änderung zurücknehmen / wiederholen, in der laufenden Sitzung für bis zu zehn zuletzt besuchte Karten |
| 0, +, − | Karte einpassen, vergrößern oder verkleinern |
| Esc | Eingabe oder Verbindung abbrechen |

## Was wird gespeichert?

- Jeder neue Begriff erzeugt eine Datei unter `Konzeptnotizen/`. Eine vorhandene Datei gleichen Namens dort wird wiederverwendet. Mit **I** kannst du eine beliebige vorhandene Markdown-Datei wählen. Jeder Dateipfad kommt pro Karte höchstens einmal vor.
- **Doppelklick** bearbeitet den Anzeigenamen des Knotens in dieser Map. Für den eigentlichen Inhalt drücke **O**. Wenn du denselben Begriff in mehreren Maps verwendest, teilen sie die Datei. Jede Karte behält ihr eigenes Layout.
- **Graph-Links** zeigt die Änderungen vorab. Nach Bestätigung werden interne Links in den jeweiligen Ausgangsnotizen ergänzt. Eine umgedrehte Pfeilrichtung vertauscht Quelle und Ziel, Doppelpfeile erzeugen zwei Links. Eine Linie ohne Spitze erzeugt einen Link vom ursprünglichen Start zum Ziel. Die Beispielnotizen enthalten bereits Verweise. Im Standardgraphen erscheinen die Links als Linien. Ihre Beschriftung ist in der Map und im Text der Notiz lesbar.
- Die Vorschau ergänzt nur neue Zeilen. Alte Verweise bleiben beim Ändern oder Entfernen einer Beziehung erhalten. Rückgängig in der Map löscht weder neue Dateien noch bereits geschriebene Links. Prüfe deshalb die Vorschau. Die Aktualisierung mehrerer Dateien ist kein gemeinsamer atomarer Vorgang.
- Die interaktiven Karten mit Positionen, Hierarchie, Beschriftungen, Stilen und Haftnotizen liegen einzeln unter `Konzeptkarten/map-ID.kmap.json`. Der Befehl **Speicherstatus prüfen** zeigt die Dateinamen und Revisionen an. Sichere diesen Ordner zusammen mit den Notizen. Geänderte Kartendateien werden nach einer Eingabe oder Präsentation automatisch geladen. Dabei wird der lokale Rückgängig-Verlauf der betroffenen Karte zurückgesetzt. Mit **Kartendateien erneut prüfen** kannst du die Prüfung manuell starten. Für den Geräteabgleich ist ein separater Sync-Dienst nötig. Bearbeite dieselbe Karte immer nur auf einem Gerät gleichzeitig. Externe Umbenennungen bei deaktiviertem Plugin können Pfade veralten lassen.
- **Import & Export → Obsidian Canvas** exportiert eine eigenständig bearbeitbare Momentaufnahme mit Dateikarten. Die Markdown-Inhalte bleiben geteilt. Layout, Pfeile und Textkarten werden nicht zurücksynchronisiert. Obsidian Canvas kann die individuellen Kurven, Strichmuster, Typografie und Anheftungen dieser Ansicht nicht vollständig abbilden.

## Installation und Aktualisierung

Der Beispiel-Vault enthält die Erweiterung bereits. Falls erforderlich, aktiviere sie unter Einstellungen → Community-Plugins. Für ein Update von 0.1 bis 0.10.0 sichere den bisherigen Vault inklusive des versteckten Ordners .obsidian. Beende Obsidian und ersetze im vorhandenen Plugin-Ordner ausschließlich main.js, styles.css und manifest.json. Behalte deine eigene data.json. Der Editor sichert die alte Sammeldatei im Unterordner recovery und prüft die neuen Kartendateien vor der Umstellung. Die data.json enthält danach globale Einstellungen. Diese Version benötigt Obsidian 1.8.7 oder neuer. Der Finder zeigt versteckte Ordner mit ⌘ ⇧ . an.

Das Plugin enthält keinen eigenen Live-Sync und keine gemeinsame Online-Bearbeitung. Kartenchat und Gastfeedback sind optional.
