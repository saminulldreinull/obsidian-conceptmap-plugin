# Kartenchat und MCP

## Im Editor

**Werkzeuge → Kartenchat** oder **⇧ K** öffnet die Seitenleiste. Nutze **⌘ Enter** zum Senden und **Enter** für eine neue Zeile. Über das Reglersymbol oder den Anbieternamen unten öffnest du die Chat-Einstellungen. Hier kannst du die Anmeldung prüfen, den Anbieter wechseln und Notes freigeben. Alle Anfragen starten durch eine bewusste Aktion. Mit **Stoppen** brichst du eine laufende Anfrage ab. Bereits versandte Daten bleiben beim Anbieter.

| Modus | Wirkung |
|---|---|
| Lesen | Fragen beantworten. Selbst eine Antwort mit Änderungsbefehlen erscheint nur als Text. |
| Vorschlagen | Zeigt die einzelnen Schritte. Erst **Übernehmen** ändert die Karte. |
| Bearbeiten | Wendet einen gültigen Vorschlag auf der unveränderten Karte direkt an. Neue Knoten legen Markdown-Seiten an. |

Wenn du eine Teilkarte aufbauen möchtest, probiere im Modus **Vorschlagen** zunächst „Ergänze zwei Beispiele für den ausgewählten Begriff und beschrifte beide Pfeile“. Die KI darf bis zu 24 Schritte vorschlagen. Unterstützt sind Knoten, Querverbindungen, Zettel und Notes hinzufügen, Titel und Pfeiltexte ändern, Knoten und Zettel verschieben und Objektfarben ändern. Löschen, beliebige Pfade setzen sowie bestehende Markdown-Dateien und Notes überschreiben sind ausgeschlossen. Wird die Karte während einer Anfrage geändert, stelle die Frage neu.

Klicke zum Rückgängigmachen in die Karte und drücke **⌘ Z**. Bereits angelegte Markdown-Dateien bleiben erhalten. Bei einem Schreibfehler den Speicherstatus prüfen.

## Umfang einstellen

Die Standardeinstellung **Ganze Karte** enthält auch eingeklappte Knoten. **Nur Auswahl** sendet die gewählten Knoten oder Objekte und die internen Verbindungen. Bei einzeln ausgewählten Kanten bleiben nicht ausgewählte Endpunkte verborgen. Die Freigaben für Notes und Haftnotizen sowie für Kommentartexte ohne Autorenfelder sind getrennt. Prüfe den Text selbst auf Namen oder andere persönliche Daten.

Unter **Weitere Karten und Canvas** kannst du zusätzliche Karten und native Canvas-Dateien dazuladen. Diese Quellen sind nur als Lesekontext verfügbar. Die Auswahlbegrenzung gilt nur für die aktive Karte. Zusätzliche Quellen enthalten die jeweils vollständige Kartenstruktur beziehungsweise Canvas-Textkarten und Dateititel. Verknüpfte Markdown-Inhalte und Bilder werden nicht geladen. Für große Kontexte die Quellen reduzieren. Bei einer anderen Auswahl wird beim nächsten Senden ein neuer Verlauf verwendet.

## Anbieter und Datenschutz

- **ChatGPT über Codex** verwendet die lokale Anmeldung und die für Codex verfügbaren Planlimits. Prüfe die Anmeldung in der Seitenleiste. Falls eine Anmeldung fehlt, kannst du den Browser-Login starten. Auf dem Mac sucht das Plugin zuerst die in der ChatGPT-App enthaltene CLI, danach lokale Installationen. Andere Plattformen benötigen eine kompatible CLI an einem unterstützten Pfad. Eine veraltete CLI ohne die benötigten Optionen bricht ab.
- Die CLI wird für jede Frage in einem neuen temporären Arbeitsordner gestartet. Die Anfrage kommt über die Standardeingabe. Der Aufruf fordert Nur-Lesen, eine flüchtige Sitzung und deaktivierte Shell-, App-, Plugin- und Websuche-Funktionen an. Es gelten weiterhin die Bedingungen und Datenrichtlinien deines Anbieters. Der Prozess läuft im lokalen Benutzerkonto. Der Nur-Lesen-Modus ist keine vollständige Betriebssystem-Isolation.
- **OpenAI API** verwendet die Responses API und wird separat abgerechnet. Trage eine verfügbare Modell-ID und den API-Key ein. Der Schlüssel bleibt im Arbeitsspeicher der Ansicht. Ein Wechsel des Anbieters, ein Kartenwechsel, das Schließen der Kartenansicht oder das Löschen des Chats entfernt ihn aus dem Chatstatus. Das Plugin sendet die API-Anfrage mit deaktivierter Antwortspeicherung und ohne Werkzeuge.
- In der Standardeinstellung werden übertragen der Kartenname, sichtbare und ausgeblendete Knotentitel, Positionen, Verbindungen, Frame-Namen, ausgewählte IDs, die Frage und bis zu sechs bisherige Nachrichten. Auch Dateinamen können als Knotentitel erscheinen. Notes und Haftnotizen sind optional. Der Schalter dafür löscht den Chatverlauf. Nur freigegebene Inhalte verwenden. Das Plugin liest für die Anfrage keine Seiteninhalte, Bilder oder Versionshistorien ein.
- [Codex-Anmeldung](https://developers.openai.com/codex/auth/) · [Nicht interaktiver Aufruf](https://developers.openai.com/codex/noninteractive/) · [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create)

## MCP für externe Assistenten

Der lokale MCP-Server ist ein separater Prozess. Die Dateien unter scripts und src sowie manifest.json im Quellcodeordner zusammenlassen. Node.js ab 20 verwenden. Ein MCP-Client kann einen Prozess pro freigegebener Karte starten. Für den Pfad nutze in Obsidian **Konzeptkarten → Speicherstatus prüfen**. Passe beide Platzhalter im Beispiel an.

~~~json
{
  "mcpServers": {
    "konzeptkarte": {
      "command": "node",
      "args": [
        "/Pfad/zum/Quellcode/scripts/konzeptkarten-mcp.cjs",
        "/Pfad/zum/Vault/Konzeptkarten/map-ID.kmap.json"
      ]
    }
  }
}
~~~

Der Client darf mit `get_map` den aktuellen Kartenstand und mit `find_nodes` einen Suchbegriff im Argument `query` abfragen. Die Werkzeuge lesen bei jedem Aufruf die gespeicherte Datei neu. Das optionale letzte Argument `--notes` gibt zusätzlich Notes und Haftnotizen frei. Es gibt keinen Netzwerkport, keinen Schreibzugriff und keine freie Dateiauswahl durch das Modell. Die Ausgabe kann der angeschlossene MCP-Client an seinen Anbieter übertragen. Konfiguriere daher nur vertrauenswürdige Clients. Der MCP-Server wird nicht automatisch in anderen Anwendungen angemeldet.
