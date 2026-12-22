// Rampentest: Ablauf (Einfahren → Rampe → Ausrollen) und Auswertung.
// Kennt weder Anzeige noch Bluetooth: bekommt jede Sekunde eine Probe und
// meldet über Ereignisse, was zu tun ist:
//  - 'ziel'       neue Zielleistung (Watt)
//  - 'phase'      neue Phase ('rampe' | 'ausrollen' | 'fertig')
//  - 'rampenende' { grund: 'knopf' | 'kadenz', ergebnis }

import { Emitter } from './events.js';

export const ABLAUF = {
  einfahrenSek: 5 * 60,
  einfahrenWatt: 100,
  startWatt: 100,
  stufeWatt: 20,
  stufeSek: 60,
  ausrollenSek: 5 * 60,
  ausrollenWatt: 80,
  minKadenz: 60,     // darunter …
  minKadenzSek: 5,   // … so lange am Stück = Ende der Rampe
};

const FTP_FAKTOR = 0.75;
const FENSTER = 60; // Sekunden für die beste Minute

/**
 * Wertet die Rampe aus. proben: eine pro Sekunde, { leistung, puls }.
 * Liefert null, wenn die Rampe kürzer als eine Minute war.
 * lthr ist null, wenn an der entscheidenden Stelle kein Puls da war.
 */
export function werteRampeAus(proben) {
  if (proben.length < FENSTER) return null;

  // Gleitender 1-Minuten-Durchschnitt; mittel[i] gehört zur Probe i + FENSTER - 1.
  const mittel = [];
  let summe = 0;
  proben.forEach((p, i) => {
    summe += p.leistung;
    if (i >= FENSTER) summe -= proben[i - FENSTER].leistung;
    if (i >= FENSTER - 1) mittel.push(summe / FENSTER);
  });
  const besteMinute = Math.max(...mittel);
  const ftp = Math.round(besteMinute * FTP_FAKTOR);
  if (ftp <= 0) return null;

  // Pulsschwelle: Puls, als der Minutendurchschnitt die neue FTP erreicht hat.
  // Der Puls hinkt der Leistung hinterher, der Durchschnitt auch – das passt zusammen.
  const stelle = mittel.findIndex((m) => m >= ftp) + FENSTER - 1;
  const pulse = proben.slice(stelle - 4, stelle + 1).map((p) => p.puls).filter(Boolean);
  const lthr = pulse.length
    ? Math.round(pulse.reduce((a, b) => a + b, 0) / pulse.length)
    : null;

  const alle = proben.map((p) => p.puls).filter(Boolean);
  return {
    ftp,
    lthr,
    besteMinute: Math.round(besteMinute),
    pulsMax: alle.length ? Math.max(...alle) : null,
  };
}

export class Rampentest extends Emitter {
  constructor() {
    super();
    this.art = 'test';
    this.phase = 'einfahren';
    this.phaseSek = 0;        // Sekunden in der aktuellen Phase
    this.zielWatt = ABLAUF.einfahrenWatt;
    this.wartet = false;      // true = keine Trainerdaten, Test steht still
    this.ergebnis = null;
    this._proben = [];
    this._langsamSek = 0;
  }

  /** Restzeit der Phase bzw. der aktuellen Rampenstufe in Sekunden. */
  get restSek() {
    if (this.phase === 'einfahren') return ABLAUF.einfahrenSek - this.phaseSek;
    if (this.phase === 'rampe') return ABLAUF.stufeSek - (this.phaseSek % ABLAUF.stufeSek);
    if (this.phase === 'ausrollen') return ABLAUF.ausrollenSek - this.phaseSek;
    return 0;
  }

  /** Anteil 0–1 der Phase bzw. Rampenstufe (für den Fortschrittsbalken). */
  get anteil() {
    const dauer = { einfahren: ABLAUF.einfahrenSek, rampe: ABLAUF.stufeSek, ausrollen: ABLAUF.ausrollenSek }[this.phase];
    return dauer ? 1 - this.restSek / dauer : 1;
  }

  /** Nummer der aktuellen Rampenstufe, ab 1. */
  get stufe() {
    return Math.floor(this.phaseSek / ABLAUF.stufeSek) + 1;
  }

  /** Eine Sekunde weiter. */
  sekunde(probe) {
    if (this.phase === 'fertig') return;

    // Verbindung zum Trainer weg: anhalten, damit kein falsches Ergebnis entsteht.
    // Beim Ausrollen ist das egal, da läuft die Zeit weiter.
    this.wartet = this.phase !== 'ausrollen' && (probe.leistung === null || probe.leistung === undefined);
    if (this.wartet) return;

    this.phaseSek++;
    if (this.phase === 'einfahren') {
      if (this.phaseSek >= ABLAUF.einfahrenSek) this._rampeStarten();
    } else if (this.phase === 'rampe') {
      this._rampenSekunde(probe);
    } else if (this.phaseSek >= ABLAUF.ausrollenSek) {
      this._wechsle('fertig', 0);
    }
  }

  /** Knopf: Einfahren abkürzen, Rampe beenden oder Ausrollen beenden. */
  weiter() {
    if (this.phase === 'einfahren') this._rampeStarten();
    else if (this.phase === 'rampe') this._rampeBeenden('knopf');
    else if (this.phase === 'ausrollen') this._wechsle('fertig', 0);
  }

  _rampenSekunde(probe) {
    this._proben.push({ leistung: probe.leistung, puls: probe.puls });

    // Fehlende Trittfrequenz (null) zählt nicht als "zu langsam".
    const langsam = typeof probe.kadenz === 'number' && probe.kadenz < ABLAUF.minKadenz;
    this._langsamSek = langsam ? this._langsamSek + 1 : 0;
    if (this._langsamSek >= ABLAUF.minKadenzSek) return this._rampeBeenden('kadenz');

    const watt = ABLAUF.startWatt + (this.stufe - 1) * ABLAUF.stufeWatt;
    if (watt !== this.zielWatt) {
      this.zielWatt = watt;
      this.emit('ziel', watt);
    }
  }

  _rampeStarten() {
    this._wechsle('rampe', ABLAUF.startWatt);
  }

  _rampeBeenden(grund) {
    this.ergebnis = werteRampeAus(this._proben);
    this._wechsle('ausrollen', ABLAUF.ausrollenWatt);
    this.emit('rampenende', { grund, ergebnis: this.ergebnis });
  }

  _wechsle(phase, watt) {
    this.phase = phase;
    this.phaseSek = 0;
    this.wartet = false;
    this.zielWatt = watt;
    if (phase !== 'fertig') this.emit('ziel', watt);
    this.emit('phase', phase);
  }
}
