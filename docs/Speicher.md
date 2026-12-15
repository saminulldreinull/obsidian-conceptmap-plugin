# Kartenspeicher in Konzeptkarten 0.25.0

## Automatische Markdown-Abschnitte

Nach dem ersten Laden und nach gespeicherten Änderungen gleicht das Plugin auch bereits verknüpfte Markdown-Dateien ab. Eine Note am Knoten erscheint als Klartext. Zugehörige Verbindungen, Notes am Pfeil, Kommentare und Haftnotizen stehen in einem standardmäßig eingeklappten Obsidian-Callout. Freie Einträge bleiben in der Karte. Wer die Datei erhält, kann auch eingeklappte Inhalte lesen. In der Quellansicht sind die Markierungen sichtbar.

Pro Karte gibt es einen Abschnitt mit Prüfsumme. Bearbeite Notes und Kommentare in der Karte und eigenen Text außerhalb des Abschnitts. Beim Entfernen eines Knotens wird nur der zugehörige Kartenabschnitt entfernt. Einträge anderer Karten bleiben erhalten. Bei einem Konflikt kopiere eigene Ergänzungen aus dem Abschnitt heraus, sichere die Datei und stelle den ursprünglichen Block wieder her. **Graph-Links** wiederholt den Abgleich. Der Abgleich arbeitet pro Datei und nur von der Karte zur Seite.

In direkt unter Konzeptnotizen liegenden Seiten erkennt das Plugin die alte erste Überschrift anhand des exakten Dateinamens. Es entfernt diese doppelte Überschrift und übernimmt passende frühere Linkzeilen am Dateiende in die eingeklappten Bereiche. Zusätzliche alte Verweise bleiben separat erhalten. Vor dem ersten Start empfiehlt sich eine vollständige Vault-Sicherung.


## Lokales Kartenarchiv

Unter **Werkzeuge → Versionshistorie → Lokales Kartenarchiv** kannst du die aktive Karte einmalig sichern oder die Automatik für dieses Gerät einschalten. Die Automatik ist standardmäßig aus. Sie prüft nach Änderungen und einer kurzen Schreibpause alle geladenen Karten. Der letzte vollständige Kartenstand enthält direkt verknüpfte Markdown-Seiten und Knotenbilder bis 40 MB je Datei. Die Dateien werden anhand ihres Inhalts erkannt und wiederverwendet.

Das Archiv liegt **unverschlüsselt** im Unterordner \`archiv\` des Plugin-Ordners. Beachte dies beim Teilen oder Synchronisieren dieses Ordners. Einzelne gespeicherte Inhalte können nach Änderungen, Löschungen und Abschalten der Sicherung im Archiv verbleiben. Das Archiv ist kein vollständiges Vault-Backup. Die Versionshistorie, indirekte Anhänge und Dateien anderer Plugins gehören nicht dazu.

Die Wiederherstellung legt eine separate Karte an und ergänzt fehlende Dateien an ihren ursprünglichen Pfaden. Existierende Seiten und Bilder haben Vorrang. Öffne das Archiv aus einer noch lesbaren Karte. Wenn alle Karten fehlen, stelle zuerst den Vault aus einem unabhängigen Backup wieder her.

## Was sich ändert

Für jede Karte gibt es unter **Konzeptkarten** genau eine Datei mit einem stabilen Namen wie `map-politik.kmap.json`. Der Kartentitel kann sich beliebig ändern. Dateinamen und IDs gehören zusammen. Benenne diese Dateien ausschließlich über den Kartentitel im Editor um und verschiebe sie nicht im Dateimanager.

In der Befehlspalette öffnet **Konzeptkarten → Speicherstatus prüfen** eine Liste aller geladenen Karten, Dateipfade und Revisionsnummern. Die Revisionsnummer steigt nur bei einem geänderten Kartenstand. Sie ersetzt nicht die benannten und automatischen Versionsstände.

| Bestandteil | Speicherort |
|---|---|
| Knoten, Pfeile, Notes, Haftnotizen, Portalverweise, Layout, Design, Frames, Präsentationen und Historie je Karte | Konzeptkarten/map-ID.kmap.json |
| Inhalte der Obsidian-Seiten und lokale Bilddateien | Bisherige Pfade im Vault |
| Globale Vorlagen, Hilfslinien und Kennzeichnung des Speicherformats | .obsidian/plugins/konzeptkarten/data.json |
| Zuletzt geöffnete Karte und lokale Reihenfolge | Gerätespeicher des Vaults in Obsidian |
| Unterbrochene Textentwürfe | Lokaler Gerätespeicher des Vaults, ohne zusätzliche Verschlüsselung |
| Original vor der Umstellung und lokale Notfallkopien | .obsidian/plugins/konzeptkarten/recovery/ |

Bei einem eigenen Konfigurationsordner steht dessen Name anstelle von .obsidian. Eine Datensicherung muss den gesamten Vault mitsamt Medien, Karten und Konfiguration umfassen. Die automatische Sicherung der alten Sammeldatei enthält weder die eigentlichen Markdown-Seiten noch die Bilder.

## Änderungen in einer geöffneten Karte

Wenn ein anderer Editor oder ein Sync-Dienst eine neuere Kartendatei in den Vault schreibt, prüft das Plugin die Revision und aktualisiert die Ansicht. Die Textansicht aktualisiert sich auch mit aktivem Cursor. Während du Text eingibst, Elemente ziehst oder präsentierst, wartet es. Ausschnitt, Zoom und noch vorhandene ausgewählte Elemente bleiben bestehen. Der lokale Rückgängig-Verlauf der aktualisierten Karte wird verworfen, damit ein Rückgängig-Schritt keine fremde Änderung entfernt. Gespeicherte Versionen stammen aus der eingehenden Datei.

Neu angelegte Karten erscheinen in der Auswahl. Bleibt ein Dateiereignis aus, öffne die Befehlspalette und wähle **Konzeptkarten → Kartendateien erneut prüfen**. Bei einer fehlenden oder beschädigten Datei, einer älteren Revision oder einer ungeklärten Abweichung mit gleicher Revision bleibt die bisherige Ansicht erhalten. Wenn möglich, legt das Plugin den zuvor eingelesenen Stand einmalig unter `recovery/vor-abweichung-…` ab. Beim nächsten Start zählt die Datei im Vault. Sichere deshalb vor dem Schließen beide Fassungen, wenn eine Warnung erscheint.

## Abgleich getrennter Änderungen

Neue Schreibvorgänge führen eine begrenzte Liste von SHA-256-Prüfsummen früherer Dateistände mit. Diese dient der Zuordnung, nicht der Authentifizierung. Der Editor vergleicht bei einem eingehenden Stand den gemeinsamen Ausgangszustand mit beiden Fassungen. Der Editor behält einen begrenzten Verlauf im Arbeitsspeicher. Eine höhere Revisionsnummer allein reicht für die Übernahme einer geänderten Datei nicht aus. Hat LiveSync zwei Fassungen unter derselben Revisionsnummer schon korrekt zusammengeführt, aktualisiert sich der Editor ohne erneuten Schreibvorgang. Dafür muss das Ergebnis mit dem eigenen Vergleich der drei Stände übereinstimmen. Bei zwei unabhängig bearbeiteten Objekten kann der Editor eine gemeinsame Revision erzeugen. Vor dem Schreiben prüft er den gelesenen Dateitext erneut.

Das gilt für Kartendateien mit bekannten IDs, etwa für zwei verschiedene Knoten. Abweichungen am selben Objekt, konkurrierende Reihenfolgen, unklare Abstammung oder nicht auflösbare Verweise erfordern eine Prüfung. Nach dem Neustart kann die gemeinsame Basis fehlen. Der Mechanismus verarbeitet den regulären Dateipfad, keine beliebig benannten Konfliktkopien eines Sync-Anbieters. Er bietet keinen Buchstabenabgleich in Markdown-Dateien und ersetzt weder ein Backup noch einen Übertragungsdienst.

## Offline arbeiten

Meldet Obsidian die Netzwerkverbindung als getrennt, zeigt die Leiste „Offline · lokal“. Das ist kein Erreichbarkeitstest des Servers. Bei der ersten Offline-Änderung einer vorhandenen Karte sichert das Plugin den Ausgangsstand im Unterordner `recovery` des Plugin-Verzeichnisses. Die lokale Geräteablage enthält dafür nur Dateinamen und Prüfsumme. Die Sicherung enthält die Karte im Klartext wie die lokale Kartendatei selbst. Den Sicherungsordner von der Synchronisation ausschließen. Ältere Sicherungen bleiben erhalten.

Die Liste der Vorgänger behält beim Offline-Speichern einen Platz für diesen Ausgangsstand. So lässt sich eine Abzweigung auch nach zahlreichen Änderungen und einem Neustart noch zuordnen, sofern die Gegenseite den gemeinsamen Stand ebenfalls kennt. Beim Online-Ereignis liest das Plugin das Kartenverzeichnis erneut ein. Später eintreffende Dateien werden wie sonst über die Vault-Ereignisse geprüft. Ob die Übertragung abgeschlossen ist, zeigt der jeweilige Sync-Dienst an.

## Sichere Umstellung

1. Obsidian ab Version 1.8.7 verwenden. Vor dem Update einen vollständigen, überprüften Vault-Stand sichern. Einen laufenden Abgleich während einer Migration pausieren. Die Umstellung zunächst auf einem Gerät durchführen.
2. Nur die drei Plugin-Dateien aus dem Update übernehmen. Die alte data.json unverändert belassen.
3. Beim ersten Start prüft der Editor die Karten und Versionszuordnungen. Er sichert das Original bytegetreu unter recovery/vor-umstellung-… und prüft die Sicherung. Er erzeugt die Kartendateien, liest sie wieder ein und vergleicht den vollständigen Inhalt. Erst danach ersetzt er das alte Sammelformat durch die globalen Einstellungen.
4. Über die Befehlspalette die Karten und über die Versionsübersicht die Historie prüfen. Fehlgeschlagene Übernahmen mit unverändertem Original können erneut gestartet werden. Bereits identische Karten werden übernommen. Abweichende Dateien verhindern das Überschreiben.

## Wenn eine Warnung erscheint

**Speicher prüfen** zeigt den Fehler und gegebenenfalls den Sicherungspfad. Stimmt der lokale Dateistand vor dem Schreiben nicht mit dem eingelesenen Stand überein, bleibt die Datei auf dem Datenträger erhalten. Der Editor versucht, den eigenen Entwurf getrennt unter recovery/lokal-… zu sichern. Ist auch das nicht möglich, lass den Editor offen, stelle die Schreibbarkeit wieder her und wähle „Speichern erneut versuchen“.

Bei zwei lesbaren Fassungen wähle vor einem Neustart **Stände vergleichen**. Links siehst du die geöffnete Karte, rechts den Stand der Vault-Datei. Die Skizzen vereinfachen Objektgrößen. Die Liste vergleicht den Karteninhalt, einschließlich Notes und Formatierungen. Sie vergleicht weder die Historien selbst noch Inhalte verknüpfter Dateien.

**Beide behalten** legt die linke Fassung unter einer neuen Karten-ID samt eigenen Versionen ab. Die rechte Fassung bleibt unverändert im Vault und wird geöffnet. Eine laufende Bearbeitung oder eine weitere Änderung stoppt die Übernahme. Ist die Kopie schon erstellt, nennt die Meldung ihren Pfad. Kontrolliere die Kartenauswahl vor einem erneuten Versuch. Beide Karten verwenden weiter dieselben Markdown-Dateien und Medien. Bei dieser manuellen Auswahl werden die Fassungen getrennt erhalten.

Bei fehlenden oder unlesbaren Dateien zuerst alle verfügbaren Fassungen und Sicherungen separat sichern. Eine fehlerhafte Einzeldatei wird mit Warnung übersprungen. Falls keine einzige Karte mehr lesbar ist, stoppt der Editor. Die Wiederherstellung aus einer Sicherung hat dann Vorrang.

## Lokale Textentwürfe

Beim Schließen des Tabs, beim Entladen des Plugins und bei einem vom Fenster gemeldeten Seitenwechsel versucht das Plugin, geänderten Modelltext lokal zu sichern. Dieser Text kann die gesamte Karte einschließlich Notes enthalten. Er gehört weder zur Kartendatei noch zum regulären Vault-Backup. Entwürfe bleiben bis zur erfolgreichen Übernahme oder zum bewussten Verwerfen auf diesem Gerät. Es gibt keine garantierte Sicherung bei Absturz, Stromausfall oder vollem Gerätespeicher. Unbearbeitete KI-Vorschläge werden ausgelassen.

## Rückweg

Für den ursprünglichen Stand den vorab gesicherten Vault in einem separaten Ordner öffnen. Für den aktuellen Stand in einem älteren Editor gibt es zusätzlich einen Offline-Export. Beende Obsidian, arbeite an einer Kopie und rufe aus dem Quellcodeordner folgenden Befehl mit angepassten Pfaden auf.

```sh
node scripts/export-legacy.cjs "/Pfad/zur/Vault-Kopie" "/Pfad/zu/neue-Sammeldatei.json"
```

Der Export erzeugt eine neue Datei und überschreibt keine bestehende. Vergleiche die erwarteten Karten und Versionszahlen. Erfasst werden nur vorhandene Kartendateien. Notfallkopien und bereits fehlende Dateien werden nicht ergänzt. Bei der älteren Plugin-Version 0.10.0 in der Vault-Kopie kann diese Datei als data.json verwendet werden. Die Exportreihenfolge ist alphabetisch nach Dateipfad, die erste Karte wird aktiv. Die Reihenfolge und der aktive Tab sind geräteabhängig.

## Grenzen des Dateiabgleichs

Diese Version trennt die Speicherstände. Sie installiert keinen Synchronisationsdienst. Die Prüfung beim Schreiben erkennt Abweichungen, die bereits im lokalen Dateisystem sichtbar sind. Sie verhindert keine Konflikte, wenn zwei Geräte offline vom gleichen Ausgangsstand aus schreiben. Eine externe Synchronisierung muss später den Ordner Konzeptkarten samt JSON-Dateien sowie Markdown und Bilder berücksichtigen. Keine parallelen Synchronisierer auf denselben Pfaden einsetzen. Bis zum Mehrgerätetest nur auf einem Gerät gleichzeitig in der Karte schreiben.
