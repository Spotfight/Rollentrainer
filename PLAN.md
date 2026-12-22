# Rollentrainer – Plan

Persönliche Web-App für das Indoor-Training auf dem Wahoo Kickr Core mit Polar H10.
Nur für mich, Daten bleiben auf dem Gerät.

## Fortschritt

- [x] **Etappe 1:** Grundgerüst (Dateistruktur, PWA, Navigation), Bluetooth Kickr + H10, simulierter Kickr/Puls, Fahrbildschirm im Design (Hintergrund statisch gezeichnet), Start/Stopp, Wake Lock, Vollbild
- [x] **Etappe 2:** Profil, Rampentest, Zonenberechnung
- [x] **Etappe 3:** Trainingsplan und Workouts im ERG-Modus
- [x] **Etappe 4:** Pulsgesteuerter Modus, Fahrten speichern, Zusammenfassung, Verlauf, Vergleich mit früheren Trainings
- [x] **Etappe 5:** 3D-Welten als Rundkurse, Physik + Steigung an Kickr
- [x] **Etappe 6:** Geist, Sprint und Berg, Bestenliste, Level und Abzeichen, Startbild, dezente Anzeigen
- [ ] **Etappe 7:** Richtige Android-App, Training läuft im Hintergrund weiter

## Stand / Notizen

- **Etappe 1 (erledigt):** Freie Fahrt mit einstellbarer Zielleistung (ERG) zum Testen.
  Die Pulszonen kommen vorläufig aus einer geschätzten Pulsschwelle (147 bpm → Z2 ≈ 120–130 bpm),
  bis in Etappe 2 der Rampentest echte Werte liefert.
  Nachgebessert: Demo-Schalter direkt auf der Startseite und im „Bereit?“-Fenster,
  automatisches Vollbild beim Start einer Fahrt, Kachel „App installieren“.
- **Etappe 2 (erledigt, mit Demo geprüft, noch nicht am echten Kickr):** Profil bearbeitbar mit Zonentabellen,
  Rampentest mit Auswertung, Vergleich zum letzten Test, Übernahme ins Profil und Erinnerung nach 8 Wochen.
  Pulsschwelle = Puls, als der 1-Minuten-Durchschnitt die neue FTP erreicht. Ohne Kickr-Daten hält der Test an.
  Einfahren und Ausrollen lassen sich abkürzen. Demo-Tests zählen nicht für Vergleich und Erinnerung echter Tests.
- **Etappe 3 (erledigt, mit Demo geprüft, noch nicht am echten Kickr):** Fortlaufender Trainingsplan mit Abhaken,
  Workouts im ERG-Modus, Hinweis auf Ruhetage, danach freies Weiterfahren. +/- ändert alle Blöcke um 5 %.
  Zyklus 1: Sweet Spot, VO2max, Sweet Spot; Zyklus 2 umgekehrt. Abgehakt wird ab 80 % gefahrener Zeit, Demo nie.
- **Etappe 4 (erledigt, mit Demo geprüft, noch nicht am echten Kickr):** Grundlage wird vom Puls gesteuert,
  Fahrten ab 1 Min werden gespeichert, Verlauf mit „Watt bei Grundlagenpuls“, Vergleich zweier Fahrten.
  Die laufende Fahrt wird alle 10 s zwischengespeichert und lässt sich nach einem Abbruch fortsetzen (bis 6 Std).
  Länge von freier Fahrt und Grundlage ist vor dem Start einstellbar (15–180 Min, Standard bleibt).
  Puls-Drift ohne die ersten 5 Min und ohne das freie Weiterfahren. Demo-Fahrten zählen nie mit echten zusammen.
- **Etappe 5 (erledigt, mit Demo geprüft, noch nicht am Handy und am echten Kickr):** drei Rundkurse, vor dem Start wählbar:
  Alpensee (6 km), Toskana (8 km), Küste (7 km), jeweils mit sechs bis sieben wechselnden Abschnitten, Startbogen,
  kleiner Karte und Rundenzeiten; dazu Brücken, Tunnel, andere Radler, Jogger, Zuschauer und Tiere (nur Optik);
  Tageszeit und Wetter wechseln von selbst (jede Fahrt und jede Runde anders, bewusst ohne Auswahl);
  Trikot, Helm und Rad sind im Profil wählbar, das Goldtrikot gibt es nach der ersten Bestzeit;
  die Kamera folgt der eigenen Figur auf dem Rad.
  Three.js liegt als Auszug im Projekt (`js/lib`) statt auf einem CDN, damit die App offline läuft.
  Reicht die Leistung nicht, sinkt erst die Auflösung, dann schaltet die App auf den gezeichneten Hintergrund.
  Tempo und Strecke rechnet die App selbst aus Watt, Gewicht und Steigung. „Strecke“ in der freien Fahrt
  schickt die Steigung an den Kickr (Standard 50 % spürbar, mit +/- verstellbar).
- **Hosting:** Repo ist öffentlich, GitHub Pages ist aktiv: https://spotfight.github.io/Rollentrainer/

## Dateistruktur

```
index.html              Einstiegsseite mit allen Bildschirmen
manifest.webmanifest    PWA-Beschreibung (Name, Icon, Querformat)
sw.js                   Service Worker (Offline-Start)
css/style.css           Gestaltung
icons/                  App-Icons
js/app.js               Start der App, Navigation, Verknüpfung aller Teile
js/settings.js          Einstellungen (localStorage)
js/zones.js             Puls- und Leistungszonen
js/physics.js           Geschwindigkeit aus Leistung und Steigung
js/events.js            Kleines Ereignis-System
js/screen.js            Wake Lock und Vollbild
js/devices.js           Geräteverwaltung (echt oder Demo austauschbar)
js/ble/common.js        Gemeinsames für Bluetooth (Verbinden, Neuverbinden)
js/ble/ftms.js          Wahoo Kickr Core über FTMS
js/ble/heartrate.js     Polar H10 über Heart Rate Service
js/sim/sim-trainer.js   Simulierter Kickr (Demo)
js/sim/sim-heartrate.js Simulierter Pulsgurt (Demo)
js/ramptest.js          Rampentest: Ablauf und Auswertung
js/workout.js           Workout aus Blöcken (ERG)
js/plan.js              Trainingsplan: Wochen, Einheiten, nächste Einheit
js/pulsregler.js        Pulsgesteuerter Modus: Leistung nach Puls regeln
js/speicher.js          Fahrten in der IndexedDB
js/auswertung.js        Zusammenfassung, Drift, Vergleichsfahrt
js/ride.js              Eine laufende Fahrt (Sekundentakt, Strecke, Verlauf)
js/lib/three.js         Auszug aus Three.js
js/welt/strecke.js      Rundkurs: Lage, Höhe, Steigung, Rundenzeiten
js/welt/welten.js       Die Welten: Kurs, Farben, Abschnitte (hier kommt eine neue Welt dazu)
js/welt/zufall.js       Wiederholbarer Zufall
js/welt/ferne.js        Himmel, Fernland, Wasser
js/welt/abschnitt.js    100-m-Stücke: Gelände, Straße, Bäume
js/welt/formen.js       Werkzeuge für Formen, Wind und Schatten
js/welt/bauwerke.js     Brücken, Tunnel, Wasserfall und das Gelände dazu
js/welt/wesen.js        Modelle: Tiere, Menschen, Fahrzeuge, Boote, Ballone
js/welt/stimmung.js     Tageszeit und Wetter: gemischter Stapel, Farben und Licht
js/welt/wetter.js       Regen, Schneeflocken, Regenbogen
js/welt/trikot.js       Muster, flach auf den Stoff gemalt
js/workouts.js          12 typische Workouts zum Auswählen (unabhängig vom Plan)
js/rennen.js            Geist, Sprint- und Bergwertung, Bestenliste
js/erfolge.js           Punkte, Level, Abzeichen
js/ui/erfolge.js        Seite „Erfolge“
js/look.js              Farben für Trikot, Helm und Rad, Goldtrikot
js/ui/look.js           Profil-Bereich „Dein Look“ mit Vorschau
js/welt/leben.js        Was sich bewegt: Verkehr, Jogger, Tiere, Vögel, Ferne
js/welt/fahrer.js       Figur auf dem Rad, tritt in echter Trittfrequenz
js/welt/welt.js         Kamera, Zeichnen, Qualitätsanpassung
js/ui/ride-view.js      Anzeige des Fahrbildschirms
js/ui/background.js     Gezeichnete Alpensee-Landschaft
js/ui/hr-chart.js       Mini-Pulsverlauf
js/ui/diagramm.js       Liniendiagramm (SVG)
js/ui/verlauf.js        Seiten Verlauf und Fahrt im Detail
```

---

## Vollständiger Plan

### Rahmen
- Statische Web-App ohne Build-Schritt, ausgeliefert über GitHub Pages (dieses Repo, Branch main, Root).
- Läuft in Chrome auf Android (Samsung Galaxy S20 FE), soll auch in Chrome am PC funktionieren.
- Reines HTML/CSS/JavaScript (ES-Module erlaubt). Keine Frameworks. Einzige Ausnahme: Three.js für die 3D-Welt.
- Oberfläche komplett auf Deutsch. Querformat. Große Touch-Flächen (mind. 44 px).
- Grundsatz: Es muss zuverlässig funktionieren, ohne Schnickschnack. Lieber wenige Funktionen, die sicher laufen.
- Als PWA (manifest + Service Worker), damit sie auf den Startbildschirm kann und offline startet.
- Daten nur lokal auf dem Gerät speichern (localStorage für Einstellungen, IndexedDB für Fahrten). Nichts wird hochgeladen.
- Bildschirm darf während der Fahrt nicht ausgehen (Screen Wake Lock), Vollbild-Knopf.

### Design (Fahrbildschirm)
- Ruhige Landschaft im Hintergrund (Alpensee: Berge mit Schnee, See, Wald, Wiese, Straße), darüber halbtransparente dunkle Panels (rgba(12,20,28,0.78), abgerundet 18–20 px).
- Schrift: Inter für Text, Space Grotesk für große Zahlen (Google Fonts). Akzent Mint #7fd8b0 (= im Zielbereich), Orange #f0a35e (= zu hoch), Text #f2f5f7, Nebentext #b9c6d0.
- Oben links: Verbindungsstatus als Pillen („Kickr Core verbunden“, „Polar H10 verbunden“, Punkt grün/grau). Oben rechts: Name der Einheit.
- Links groß: Herzfrequenz (riesige Zahl), Zonenleiste Z1–Z5 mit aktueller Zone, darunter „Im Zielbereich seit …“.
- Rechts: Panel für den aktuellen Modus (z. B. Pulsgesteuert mit Ziel-Pulsbereich und +/-, oder Intervalle: aktueller Block, Zielwatt, Restzeit, nächster Block). Darunter Mini-Pulsverlauf der letzten 10 Min.
- Unten: 4 Kacheln Leistung (W), Trittfrequenz (U/min), Zeit (abgelaufen / Ziel), Strecke (km). Darunter Fortschrittsbalken der Einheit.

### Geräte
Wahoo Kickr Core über Bluetooth FTMS (Fitness Machine Service 0x1826):
- Indoor Bike Data (0x2AD2, notify): Flags laut FTMS-Spezifikation; Leistung, Trittfrequenz (0,5 U/min), Geschwindigkeit.
- Fitness Machine Control Point (0x2AD9, write + indicate): Request Control (0x00), Start/Resume (0x07), Set Target Power (0x05, sint16 W) für ERG, Set Indoor Bike Simulation Parameters (0x11: Wind, Steigung in 0,01 %, Crr, Cw). Antworten auswerten, Fehler sichtbar machen.
- Fitness Machine Status (0x2ADA) mitlesen, falls vorhanden.

Polar H10 über Heart Rate Service (0x180D), Heart Rate Measurement (0x2A37): Flags beachten (8/16-Bit-Puls).

Für beide:
- Verbinden per Knopf, Gerät merken, automatisch neu verbinden bei Abbruch (mehrere Versuche mit Pause), Status immer sichtbar.
- Fehlt der Puls während einer pulsgesteuerten Fahrt: Watt halten und Warnung anzeigen.
- Gemeinsame Schnittstelle (Adapter), damit echter und simulierter Kickr austauschbar sind.

Simulierter Kickr („Demo-Modus“):
- Reagiert auf ERG-Zielwatt (Leistung folgt mit kurzer Verzögerung, leichte Schwankung) und auf Steigung (frei fahren: Leistung aus simulierter Trittfrequenz und Widerstand).
- Trittfrequenz 85–92 U/min mit leichter Schwankung.
- Simulierter Puls folgt der Leistung verzögert (Zeitkonstante ca. 45 s), ca. 70–185, leichter Drift.
- Optional simulierter Pulsgurt, falls der echte H10 nicht verbunden ist.
- Deutlich als „Demo“ gekennzeichnet.

### Profil
Gewicht (kg), Alter, FTP (W), Pulszonen. Vor dem ersten Test: Grundlagenbereich 120–130 bpm, FTP-Schätzung 180 W. Alles manuell änderbar.

### Rampentest
- ERG: Einfahren 5 Min bei 100 W, dann Start bei 100 W und alle 60 s +20 W.
- Ende: Stopp-Knopf oder Trittfrequenz < 60 U/min für 5 s. Danach 5 Min ausrollen bei 80 W.
- FTP = 0,75 × beste 1-Minuten-Durchschnittsleistung.
- LTHR ≈ Puls zum Zeitpunkt, als die Leistung der neuen FTP entsprach.
- Leistungszonen (Coggan, % FTP): Z1 <55, Z2 56–75, Z3 76–90, Z4 91–105, Z5 106–120, Z6 >120.
- Pulszonen (Friel, % LTHR): Z1 <81, Z2 81–89, Z3 90–93, Z4 94–99, Z5 ≥100. Grundlagen-Ziel = Z2.
- Ergebnis mit Vergleich zum letzten Test, ins Profil übernehmen (mit Bestätigung).
- Erinnerung: neuer Test alle 8 Wochen.

### Trainingsplan
3 Einheiten pro Woche, je 45–60 Min, mindestens ein Ruhetag dazwischen (nur Hinweis).
4-Wochen-Zyklus: Woche 1–3 steigend, Woche 4 Erholung.
- Einheit 1: Grundlage 45 Min, pulsgesteuert in Z2.
- Einheit 2: Intervalle, wöchentlich im Wechsel. Immer 10 Min Einfahren (50→65 % FTP) und 5 Min Ausrollen (50 %).
  - Sweet Spot 90 % FTP, Pausen 5 Min bei 55 %: W1 2×12, W2 2×15, W3 2×18 Min.
  - VO2max 112 % FTP, Pausen gleich lang bei 50 %: W1 4×3, W2 4×4, W3 5×4 Min.
- Einheit 3: Grundlage 60 Min, pulsgesteuert in Z2.
- Woche 4: nur 2 × 45 Min locker (unteres Z2).
- Am Anfang und alle 8 Wochen ersetzt der Rampentest die Intervalleinheit.
- Startseite: „Nächste Einheit“ mit großem Start-Knopf; andere Einheit oder freie Fahrt jederzeit wählbar; Erledigtes wird abgehakt.
- Nach dem Workout: „Training geschafft!“, die Fahrt geht als freies Fahren weiter, bis ich stoppe.

### Pulsgesteuerter Modus
- Ziel-Pulsbereich (Standard Z2), +/- in 5er-Schritten.
- Start ca. 65 % FTP. Alle 15 s nachregeln, max. ±5 W pro Schritt, Totzone im Bereich. Grenzen 40–80 % FTP.
- Ruhiges Regelverhalten ist wichtiger als exaktes Treffen.

### Fahrten speichern & Auswertung
- Pro Sekunde: Zeit, Puls, Leistung, Trittfrequenz, Geschwindigkeit, Strecke.
- Zusammenfassung: Dauer, Strecke, Ø/Max Puls, Ø Leistung, Ø Trittfrequenz, Zeit in Zonen; bei Grundlage zusätzlich Puls-Drift (Leistung/Puls 1. vs. 2. Hälfte in %).
- Verlauf: Liste aller Fahrten, Fortschrittsgrafik „Watt bei Grundlagenpuls“ über die Wochen.
- Vergleich (Wunsch): Ergebnisse eines Trainings mit früheren Trainings vergleichen, z. B. Ø Leistung, Ø Puls, Strecke und Dauer nebeneinander.
- Laufende Fahrt regelmäßig zwischenspeichern: Beendet Android die App, lässt sich das Training danach fortsetzen.

### Physik
Geschwindigkeit aus Leistung, Steigung und Gesamtgewicht (Fahrer + 9 kg Rad), CdA 0,32, Crr 0,005, Luftdichte 1,225.
In freier Fahrt und auf Rundstrecken wird die Steigung an den Kickr gesendet (auf 50 % abgeschwächt). In ERG-Workouts keine Steigung.

### 3D-Welt (Etappe 5)
- Three.js, stilisiert aber stimmungsvoll: Alpensee mit Schneebergen, Spiegelung, Wald, Wiese, Nadelbäume, Asphaltstraße, Morgenlicht, Dunst.
- Geschlossene Rundkurse mit sanften Kurven und Steigungen (bis ±4 %). Kamera hinter dem Fahrer.
- Flüssig auf dem S20 FE (Ziel 60 fps, automatische Qualitätsanpassung).
- Weitere Welten lassen sich in `welten.js` ergänzen.

### Rundstrecke, Wettkampf mit dir selbst, Level (Etappe 6, fertig)
- Geist deiner besten Runde fährt durchsichtig mit, Abstand in Sekunden bei der Karte (nicht im Rampentest).
- Je Welt ein Sprint (300 m) und eine Bergwertung (550 m) mit Bögen; Zeit läuft in der Karte mit.
- Die Steigung bremst jetzt auch im ERG-Modus das Tempo (`mitBergen`), damit Zeiten vergleichbar sind. Ältere Fahrten zählen nicht in die Bestenliste.
- Level (10 Punkte pro km, 100 pro Abzeichen), 12 Abzeichen und freifahrbare Farben; Demo-Fahrten zählen nie mit.
- Im Training gibt es keine Aufforderung zum Sprint, nur die Zeit danach.
- Wenige Zuschauer und dezente, durchscheinende Anzeigen: ausdrücklicher Wunsch.
- Startseite mit Bild aus der eigenen Alpensee-Welt (`img/start.webp`).

### Richtige App (Etappe 7, Wunsch)
- Ziel: Kurz aus der App wechseln (z. B. Spotify neu starten), ohne dass das Training abbricht.
- Zeit, Aufzeichnung, Workout-Steuerung und Bluetooth zu Kickr und H10 laufen im Hintergrund weiter.
- Idee: Vorhandene Web-App in eine Android-App verpacken (z. B. Capacitor), mit Vordergrunddienst und dauerhafter Benachrichtigung („Training läuft“). Bluetooth dann nativ statt über Web Bluetooth.
- Grund: Im Browser kann Android die Seite im Hintergrund bremsen, einfrieren oder beenden; das lässt sich dort nicht sicher verhindern.
- Test: Während der Fahrt mehrere Minuten in Spotify bleiben, danach fehlen keine Daten und das Training läuft noch.

### Bildschirme
Start (Nächste Einheit + Start, Freie Fahrt, Rampentest, Verlauf, Profil & Geräte), Fahrt, Zusammenfassung, Verlauf, Profil & Geräte.

### Arbeitsweise
- Code in Dateien/Module gegliedert, auf Deutsch kommentiert.
- Nach jeder Etappe: committen, pushen, PLAN.md abhaken, kurze Testanleitung.
- Wenn etwas technisch nicht wie geplant geht: kurz erklären, einfachste zuverlässige Lösung wählen.
