// Simulierter Kickr ("Demo-Modus"). Verhält sich nach außen genau wie der echte
// Trainer (gleiche Ereignisse und Befehle), damit man ohne Gerät testen kann.

import { Emitter } from '../events.js';
import { leistungFuer, geschwindigkeitFuer, KONSTANTEN } from '../physics.js';
import * as einstellungen from '../settings.js';

const TAKT_MS = 250; // so oft rechnet die Simulation (4× pro Sekunde)

export class SimTrainer extends Emitter {
  constructor() {
    super();
    this.anzeigeName = 'Kickr Core';
    this.istDemo = true;
    this.status = 'getrennt';
    this._ziel = { art: 'sim', steigung: 0 };
    this._leistung = 0;
    this._kadenz = 88;
    this._kadenzZiel = 88;
    this._muedeSek = 0;
    this._gang = null; // virtueller Gang: Meter pro Kurbelumdrehung
    this._timer = null;
  }

  async verbindenMitAuswahl() { return this.verbinden(); }
  async verbindenGemerkt() { return this.verbinden(); }

  async verbinden() {
    if (this._timer) return true;
    this.status = 'verbinde';
    this.emit('status', { status: 'verbinde', zusatz: '' });
    await new Promise((r) => setTimeout(r, 400)); // kurz "verbinden"
    this.status = 'verbunden';
    this.emit('status', { status: 'verbunden', zusatz: '' });
    this._timer = setInterval(() => this._schritt(TAKT_MS / 1000), TAKT_MS);
    return true;
  }

  trennen() {
    clearInterval(this._timer);
    this._timer = null;
    this.status = 'getrennt';
    this.emit('status', { status: 'getrennt', zusatz: '' });
  }

  setzeZielleistung(watt) {
    this._ziel = { art: 'erg', watt };
  }

  setzeSimulation({ steigung = 0 } = {}) {
    this._ziel = { art: 'sim', steigung };
  }

  /** Aktuelle Leistung (für den simulierten Puls). */
  get leistung() { return this._leistung; }

  _schritt(dt) {
    const gesamt = einstellungen.lies('gewicht') + KONSTANTEN.radGewicht;

    // Trittfrequenz: schwankt langsam zwischen 85 und 92 U/min.
    if (Math.random() < dt / 6) this._kadenzZiel = 85 + Math.random() * 7;
    this._kadenz += (this._kadenzZiel - this._kadenz) * Math.min(1, dt / 2) + (Math.random() - 0.5) * 0.6;
    this._kadenz = Math.min(92, Math.max(85, this._kadenz));

    // Ermüdung: weit über FTP hält der virtuelle Fahrer nur ca. 40 s durch,
    // dann bricht die Trittfrequenz ein (damit endet der Rampentest von selbst).
    const zuHart = this._ziel.art === 'erg' && this._ziel.watt > einstellungen.lies('ftp') * 1.35;
    this._muedeSek = zuHart ? this._muedeSek + dt : 0;
    const einbruch = Math.min(45, Math.max(0, this._muedeSek - 40) * 3);

    let geschwindigkeit; // m/s
    if (this._ziel.art === 'erg') {
      // ERG: Leistung läuft mit ca. 2–3 s Verzögerung zum Ziel, plus leichte Schwankung.
      this._leistung += (this._ziel.watt - this._leistung) * Math.min(1, dt / 2.5);
      geschwindigkeit = geschwindigkeitFuer(Math.max(0, this._leistung), 0, gesamt);
    } else {
      // Freie Fahrt: Geschwindigkeit = Trittfrequenz × Gang.
      // Der Widerstand (Steigung, Luft, Rollen) bestimmt dann die Leistung.
      // Der virtuelle Fahrer schaltet, damit die Leistung im angenehmen Bereich bleibt.
      const wunsch = einstellungen.lies('ftp') * 0.65;
      if (this._gang === null) {
        this._gang = (geschwindigkeitFuer(wunsch, 0, gesamt) * 60) / 88;
      }
      geschwindigkeit = (this._kadenz / 60) * this._gang;
      const roh = leistungFuer(geschwindigkeit, this._ziel.steigung, gesamt);
      if (roh > wunsch * 1.3) this._gang *= 1 - 0.07 * dt;      // runterschalten
      else if (roh < wunsch * 0.75) this._gang *= 1 + 0.07 * dt; // hochschalten
      this._leistung += (Math.max(0, roh) - this._leistung) * Math.min(1, dt / 1.0);
    }

    const rauschen = 1 + (Math.random() - 0.5) * 0.04; // ±2 %
    this.emit('daten', {
      leistung: Math.max(0, Math.round(this._leistung * rauschen)),
      kadenz: Math.round(this._kadenz - einbruch),
      geschwindigkeit: geschwindigkeit * 3.6, // km/h
    });
  }
}
