// Geräteverwaltung: hält den aktuellen Trainer und den aktuellen Pulsgurt.
// Ob echt oder simuliert, entscheidet der Demo-Schalter. Der Rest der App
// spricht nur mit dieser Verwaltung und merkt keinen Unterschied.

import { Emitter } from './events.js';
import * as einstellungen from './settings.js';
import { FtmsTrainer } from './ble/ftms.js';
import { PulsGurt } from './ble/heartrate.js';
import { SimTrainer } from './sim/sim-trainer.js';
import { SimPuls } from './sim/sim-heartrate.js';

// Nach so vielen Sekunden ohne neuen Wert gilt ein Messwert als "fehlt".
const VERALTET_MS = 5000;

class Geraete extends Emitter {
  constructor() {
    super();
    this.trainer = null;
    this.puls = null;
    this._abmelden = { trainer: [], puls: [] };
    // Letzte Messwerte mit Zeitstempel
    this.werte = { leistung: null, kadenz: null, geschwindigkeit: null, puls: null };
    this._zeit = { trainer: 0, puls: 0 };
  }

  start() {
    this._waehleTrainer();
    this._waehlePuls();
  }

  /** Aktuelle Werte; veraltete Werte werden als null geliefert. */
  aktuell() {
    const jetzt = Date.now();
    const trainerFrisch = jetzt - this._zeit.trainer < VERALTET_MS;
    const pulsFrisch = jetzt - this._zeit.puls < VERALTET_MS;
    return {
      leistung: trainerFrisch ? this.werte.leistung : null,
      kadenz: trainerFrisch ? this.werte.kadenz : null,
      geschwindigkeit: trainerFrisch ? this.werte.geschwindigkeit : null,
      puls: pulsFrisch ? this.werte.puls : null,
    };
  }

  /** Demo-Schalter geändert: passende Geräte einsetzen. */
  aktualisiereDemo() {
    this._waehleTrainer();
    this._waehlePuls();
  }

  _waehleTrainer() {
    const demo = einstellungen.lies('demoTrainer');
    if (this.trainer && this.trainer.istDemo === demo) return;
    this._entferne('trainer');
    this.trainer = demo ? new SimTrainer() : new FtmsTrainer();
    this._verdrahte('trainer', this.trainer);
    if (demo) this.trainer.verbinden();
    else this.trainer.verbindenGemerkt();
  }

  _waehlePuls() {
    const demo = einstellungen.lies('demoPuls');
    if (this.puls && this.puls.istDemo === demo) return;
    this._entferne('puls');
    this.puls = demo ? new SimPuls(() => this.aktuell().leistung) : new PulsGurt();
    this._verdrahte('puls', this.puls);
    if (demo) this.puls.verbinden();
    else this.puls.verbindenGemerkt();
  }

  _entferne(art) {
    this._abmelden[art].forEach((f) => f());
    this._abmelden[art] = [];
    this[art]?.trennen();
    this[art] = null;
    this.emit('status', { art, status: 'getrennt', zusatz: '', istDemo: false });
  }

  _verdrahte(art, geraet) {
    const ab = this._abmelden[art];
    ab.push(geraet.on('status', (s) => this.emit('status', { art, ...s, istDemo: geraet.istDemo })));
    ab.push(geraet.on('meldung', (m) => this.emit('meldung', m)));
    ab.push(geraet.on('daten', (d) => {
      if (art === 'trainer') {
        if (d.leistung !== undefined) this.werte.leistung = d.leistung;
        if (d.kadenz !== undefined) this.werte.kadenz = d.kadenz;
        if (d.geschwindigkeit !== undefined) this.werte.geschwindigkeit = d.geschwindigkeit;
        this._zeit.trainer = Date.now();
      } else if (d.puls) {
        this.werte.puls = d.puls;
        this._zeit.puls = Date.now();
      }
      this.emit('daten', { art, ...d });
    }));
    this.emit('status', { art, status: geraet.status, zusatz: '', istDemo: geraet.istDemo });
  }

  /** Verbinden per Knopf (Nutzeraktion nötig für das Auswahlfenster). */
  verbinde(art) {
    const g = this[art];
    if (!g) return;
    if (g.status === 'verbunden') return;
    return g.verbindenMitAuswahl();
  }

  trenne(art) {
    this[art]?.trennen();
  }

  // Steuerbefehle an den Trainer
  setzeZielleistung(watt) { this.trainer?.setzeZielleistung(watt); }
  setzeSimulation(param) { this.trainer?.setzeSimulation(param); }
}

export const geraete = new Geraete();
