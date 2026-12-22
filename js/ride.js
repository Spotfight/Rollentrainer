// Eine laufende Fahrt: zählt die Zeit, sammelt jede Sekunde die Messwerte
// und berechnet die Strecke. Die Anzeige hört auf das Ereignis 'sekunde'.

import { Emitter } from './events.js';
import { geraete } from './devices.js';

// zielDauerSek und pulsZielVon/-Bis dürfen null sein (z. B. beim Rampentest).
export class Fahrt extends Emitter {
  constructor({ name, zielDauerSek, pulsZielVon, pulsZielBis, art = 'frei' }) {
    super();
    this.name = name;
    this.art = art;             // 'frei' | 'grundlage' | 'intervalle' | 'test'
    this.startDatum = null;
    this.programmEndeSek = null; // ab hier frei weitergefahren
    this._letzteSek = 0;
    this.zielDauerSek = zielDauerSek;
    this.pulsZielVon = pulsZielVon;
    this.pulsZielBis = pulsZielBis;
    this.proben = [];       // eine Probe pro Sekunde
    this.strecke = 0;       // Meter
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
    const { name, art, zielDauerSek, pulsZielVon, pulsZielBis, startDatum, programmEndeSek, strecke, proben } = this;
    return { name, art, zielDauerSek, pulsZielVon, pulsZielBis, startDatum, programmEndeSek, strecke, proben };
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
    const kmh = w.geschwindigkeit ?? 0;
    this.strecke += kmh / 3.6; // 1 Sekunde

    const imZiel = this.pulsZielVon !== null && w.puls !== null && w.puls >= this.pulsZielVon && w.puls <= this.pulsZielBis;
    if (imZiel && this.imZielSeit === null) this.imZielSeit = t;
    if (!imZiel) this.imZielSeit = null;

    const probe = {
      t,
      puls: w.puls,
      leistung: w.leistung,
      kadenz: w.kadenz,
      geschwindigkeit: kmh,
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
