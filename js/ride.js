// Eine laufende Fahrt: zählt die Zeit, sammelt jede Sekunde die Messwerte
// und berechnet die Strecke. Die Anzeige hört auf das Ereignis 'sekunde'.

import { Emitter } from './events.js';
import { geraete } from './devices.js';
import * as einstellungen from './settings.js';
import { rolleWeiter, KONSTANTEN } from './physics.js';
import { gueltigeWelt, kursVon } from './welt/welten.js';
import { stimmungBei } from './welt/stimmung.js';

// zielDauerSek und pulsZielVon/-Bis dürfen null sein (z. B. beim Rampentest).
export class Fahrt extends Emitter {
  constructor({ name, zielDauerSek, pulsZielVon, pulsZielBis, art = 'frei', welt = einstellungen.lies('welt'), stimmungNr = einstellungen.lies('stimmungNr') }) {
    super();
    this.name = name;
    this.art = art;             // 'frei' | 'grundlage' | 'intervalle' | 'test'
    this.welt = gueltigeWelt(welt);
    this.stimmungNr = stimmungNr; // die der ersten Runde
    this.startDatum = null;
    this.programmEndeSek = null; // ab hier frei weitergefahren
    this._letzteSek = 0;
    this.zielDauerSek = zielDauerSek;
    this.pulsZielVon = pulsZielVon;
    this.pulsZielBis = pulsZielBis;
    this.proben = [];       // eine Probe pro Sekunde
    this.strecke = 0;       // Meter
    this.tempo = 0;         // m/s, aus Leistung und Steigung berechnet
    this.rennen = null;     // Geist und Wertungen, siehe rennen.js
    this._taktZeit = 0;
    this.imZielSeit = null; // Sekunde, ab der der Puls im Zielbereich ist
    this.laeuft = false;
    this._timer = null;
  }

  start() {
    this.startDatum ??= new Date().toISOString();
    // Bei einer fortgesetzten Fahrt läuft die Uhr dort weiter, wo sie stand.
    this.startZeit = Date.now() - this._letzteSek * 1000;
    this.laeuft = true;
    // Etwas öfter als 1× pro Sekunde prüfen, damit keine Sekunde verloren geht.
    this._timer = setInterval(() => this._pruefe(), 250);
  }

  /** Abgelaufene Sekunden (aus der echten Uhrzeit, damit nichts driftet). */
  get sekunden() {
    return this.laeuft || this._endSek === undefined
      ? Math.floor((Date.now() - this.startZeit) / 1000)
      : this._endSek;
  }

  /** Stand zum Zwischenspeichern; wiederherstellen() ist das Gegenstück. */
  zustand() {
    const { name, art, welt, stimmungNr, zielDauerSek, pulsZielVon, pulsZielBis, startDatum, programmEndeSek, strecke, proben } = this;
    return { name, art, welt, stimmungNr, zielDauerSek, pulsZielVon, pulsZielBis, startDatum, programmEndeSek, strecke, proben };
  }

  static aus(stand) {
    const f = new Fahrt(stand);
    f.startDatum = stand.startDatum;
    f.programmEndeSek = stand.programmEndeSek;
    f.strecke = stand.strecke;
    f.proben = stand.proben;
    f._letzteSek = stand.proben.length;
    return f;
  }

  /** Rundkurs der gewählten Welt. */
  get kurs() { return kursVon(this.welt); }

  /** Nummer und Name der Stimmung; jede Runde kommt die nächste. */
  get stimmungJetzt() { return this.stimmungNr + this.kurs.runde(this.strecke) - 1; }
  get stimmung() { return stimmungBei(this.welt, this.stimmungJetzt, einstellungen.lies('stimmungSaat')); }

  /**
   * Steigung der Straße in %. Sie bremst und beschleunigt immer, auch im ERG-Modus:
   * So sind Rundenzeiten vergleichbar. Ob der Kickr sie spüren lässt, regelt die Ansicht.
   */
  get steigung() { return this.kurs.steigung(this.strecke); }

  /** Strecke zwischen zwei Sekunden weitergedacht, für eine flüssige 3D-Fahrt. */
  get streckeJetzt() {
    if (!this.laeuft || !this._taktZeit) return this.strecke;
    return this.strecke + this.tempo * Math.min(1.2, (Date.now() - this._taktZeit) / 1000);
  }

  /** Fahrzeit in Sekunden, passend zu streckeJetzt. */
  get zeitJetzt() {
    if (!this.laeuft || !this._taktZeit) return this.proben.length;
    return this.proben.length + Math.min(1.2, (Date.now() - this._taktZeit) / 1000);
  }

  /** Zielbereich ändern (pulsgesteuerter Modus). */
  setzePulsZiel(von, bis) {
    this.pulsZielVon = von;
    this.pulsZielBis = bis;
    this.imZielSeit = null;
  }

  _pruefe() {
    const sek = Math.floor((Date.now() - this.startZeit) / 1000);
    // Falls der Browser kurz hing, fehlende Sekunden nachholen.
    while (this._letzteSek < sek) {
      this._letzteSek++;
      this._sekunde(this._letzteSek);
    }
  }

  _sekunde(t) {
    const w = geraete.aktuell();
    // Tempo selbst rechnen: Der Kickr kennt nur sein Schwungrad, das vom Gang abhängt.
    const gewicht = einstellungen.lies('gewicht') + KONSTANTEN.radGewicht;
    this.tempo = rolleWeiter(this.tempo, w.leistung ?? 0, this.steigung, gewicht);
    this.strecke += this.tempo; // 1 Sekunde
    this._taktZeit = Date.now();

    const imZiel = this.pulsZielVon !== null && w.puls !== null && w.puls >= this.pulsZielVon && w.puls <= this.pulsZielBis;
    if (imZiel && this.imZielSeit === null) this.imZielSeit = t;
    if (!imZiel) this.imZielSeit = null;

    const probe = {
      t,
      puls: w.puls,
      leistung: w.leistung,
      kadenz: w.kadenz,
      geschwindigkeit: this.tempo * 3.6,
      strecke: this.strecke,
    };
    this.proben.push(probe);
    this.emit('sekunde', probe);
  }

  stopp() {
    clearInterval(this._timer);
    this._endSek = this.sekunden;
    this.laeuft = false;
  }
}
