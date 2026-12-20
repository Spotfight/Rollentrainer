// Simulierter Pulsgurt. Der Puls folgt der Leistung mit Verzögerung
// (Zeitkonstante ca. 45 s) und steigt bei langer Belastung leicht an (Drift).

import { Emitter } from '../events.js';
import * as einstellungen from '../settings.js';

const ZEITKONSTANTE = 45; // Sekunden

export class SimPuls extends Emitter {
  /** quelleLeistung: Funktion, die die aktuelle Leistung in Watt liefert. */
  constructor(quelleLeistung) {
    super();
    this.anzeigeName = 'Polar H10';
    this.istDemo = true;
    this.status = 'getrennt';
    this._quelle = quelleLeistung;
    this._puls = 72;
    this._belastungSek = 0;
    this._timer = null;
  }

  async verbindenMitAuswahl() { return this.verbinden(); }
  async verbindenGemerkt() { return this.verbinden(); }

  async verbinden() {
    if (this._timer) return true;
    this.status = 'verbunden';
    this.emit('status', { status: 'verbunden', zusatz: '' });
    this._timer = setInterval(() => this._schritt(1), 1000);
    return true;
  }

  trennen() {
    clearInterval(this._timer);
    this._timer = null;
    this.status = 'getrennt';
    this.emit('status', { status: 'getrennt', zusatz: '' });
  }

  _schritt(dt) {
    const ftp = einstellungen.lies('ftp');
    const leistung = this._quelle() || 0;
    if (leistung > 50) this._belastungSek += dt;

    // Gleichgewichtspuls: bei 65 % FTP ca. 124, bei FTP ca. 157.
    const drift = Math.min(10, (this._belastungSek / 60) * 0.12); // max. +10 bpm
    let ziel = 62 + 95 * (leistung / ftp) + drift;
    ziel = Math.min(185, Math.max(70, ziel));

    this._puls += (ziel - this._puls) * (dt / ZEITKONSTANTE);
    const angezeigt = Math.round(this._puls + (Math.random() - 0.5) * 1.6);
    this.emit('daten', { puls: Math.min(185, Math.max(70, angezeigt)) });
  }
}
