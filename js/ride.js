// Eine laufende Fahrt: zählt die Zeit, sammelt jede Sekunde die Messwerte
// und berechnet die Strecke. Die Anzeige hört auf das Ereignis 'sekunde'.

import { Emitter } from './events.js';
import { geraete } from './devices.js';

// zielDauerSek und pulsZielVon/-Bis dürfen null sein (z. B. beim Rampentest).
export class Fahrt extends Emitter {
  constructor({ name, zielDauerSek, pulsZielVon, pulsZielBis }) {
    super();
    this.name = name;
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
    this.startZeit = Date.now();
    this._letzteSek = 0;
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

  /** Einfache Zusammenfassung (ausführlicher in Etappe 4). */
  zusammenfassung() {
    const mittel = (feld) => {
      const werte = this.proben.map((p) => p[feld]).filter((v) => v !== null && v !== undefined);
      return werte.length ? werte.reduce((a, b) => a + b, 0) / werte.length : null;
    };
    const pulse = this.proben.map((p) => p.puls).filter(Boolean);
    return {
      dauer: this.sekunden,
      strecke: this.strecke,
      leistung: mittel('leistung'),
      puls: mittel('puls'),
      pulsMax: pulse.length ? Math.max(...pulse) : null,
      kadenz: mittel('kadenz'),
    };
  }
}
