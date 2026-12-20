// Gemeinsame Grundlage für Bluetooth-Geräte (Kickr und Pulsgurt).
// Kümmert sich um: Gerät auswählen, Gerät merken, Verbinden, automatisches
// Neuverbinden nach Abbruch und einen immer aktuellen Status.

import { Emitter } from '../events.js';
import * as einstellungen from '../settings.js';

// Pausen zwischen den Neuverbindungs-Versuchen (Sekunden).
const PAUSEN = [2, 3, 5, 8, 10, 15, 20, 30];
const VERBINDEN_TIMEOUT_MS = 12000;

/** Ist Web Bluetooth in diesem Browser überhaupt vorhanden? */
export function bluetoothVorhanden() {
  return typeof navigator !== 'undefined' && !!navigator.bluetooth;
}

/** Wartet ms Millisekunden. */
export const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** Bricht ein Versprechen nach ms ab, damit nichts ewig hängt. */
export function mitTimeout(promise, ms, text) {
  return Promise.race([
    promise,
    new Promise((_, nein) => setTimeout(() => nein(new Error(text)), ms)),
  ]);
}

/**
 * Basisklasse. Unterklassen setzen in ihrem Konstruktor:
 *   this.anzeigeName   z. B. "Kickr Core"
 *   this.dienst        Bluetooth-Dienst-Nummer zum Suchen (z. B. 0x1826)
 *   this.merkSchluessel Name der Einstellung, unter der das Gerät gemerkt wird
 * und implementieren: async _einrichten(server)  (Messwerte abonnieren usw.)
 *
 * Status-Werte: 'getrennt' | 'verbinde' | 'verbunden' | 'neuverbinden'
 */
export class BleGeraet extends Emitter {
  constructor() {
    super();
    this.istDemo = false;
    this.status = 'getrennt';
    this.geraet = null;
    this._manuellGetrennt = false;
    this._neuverbindenLaeuft = false;
    this._beiTrennung = () => this._verbindungVerloren();
  }

  _setzeStatus(status, zusatz = '') {
    this.status = status;
    this.emit('status', { status, zusatz });
  }

  /** Fehler oder Hinweis sichtbar machen. */
  _meldung(text, art = 'fehler') {
    console[art === 'fehler' ? 'warn' : 'log'](`[${this.anzeigeName}] ${text}`);
    this.emit('meldung', { text: `${this.anzeigeName}: ${text}`, art });
  }

  /**
   * Gerät auswählen und verbinden. Muss durch einen Knopfdruck ausgelöst werden,
   * weil Chrome die Geräteauswahl nur nach einer Nutzeraktion erlaubt.
   */
  async verbindenMitAuswahl() {
    if (!bluetoothVorhanden()) {
      this._meldung('Bluetooth wird von diesem Browser nicht unterstützt. Bitte Chrome verwenden.');
      return false;
    }
    let geraet;
    try {
      geraet = await navigator.bluetooth.requestDevice({
        filters: [{ services: [this.dienst] }],
        optionalServices: this.weitereDienste || [],
      });
    } catch (e) {
      // Abbruch im Auswahlfenster ist kein Fehler.
      if (e.name !== 'NotFoundError') this._meldung(`Auswahl fehlgeschlagen: ${e.message}`);
      return false;
    }
    einstellungen.setze({ [this.merkSchluessel]: geraet.id });
    return this._verbindeGeraet(geraet);
  }

  /**
   * Versucht, das gemerkte Gerät ohne Auswahlfenster zu verbinden.
   * Klappt nur, wenn Chrome die Berechtigung behalten hat (getDevices).
   */
  async verbindenGemerkt() {
    if (!bluetoothVorhanden() || !navigator.bluetooth.getDevices) return false;
    const id = einstellungen.lies(this.merkSchluessel);
    if (!id) return false;
    try {
      const geraete = await navigator.bluetooth.getDevices();
      const geraet = geraete.find((g) => g.id === id);
      if (!geraet) return false;
      return await this._verbindeGeraet(geraet);
    } catch (e) {
      console.warn('Gemerktes Gerät nicht verbunden', e);
      return false;
    }
  }

  async _verbindeGeraet(geraet) {
    if (this.geraet && this.geraet !== geraet) {
      this.geraet.removeEventListener('gattserverdisconnected', this._beiTrennung);
      try { this.geraet.gatt.disconnect(); } catch { /* egal */ }
    }
    this.geraet = geraet;
    this._manuellGetrennt = false;
    geraet.removeEventListener('gattserverdisconnected', this._beiTrennung);
    geraet.addEventListener('gattserverdisconnected', this._beiTrennung);
    this._setzeStatus('verbinde');
    try {
      await this._verbindeEinmal();
      return true;
    } catch (e) {
      this._meldung(`Verbinden fehlgeschlagen: ${e.message}`);
      // Nicht aufgeben: im Hintergrund weiter versuchen.
      this._neuVerbinden();
      return false;
    }
  }

  async _verbindeEinmal() {
    const server = await mitTimeout(
      this.geraet.gatt.connect(),
      VERBINDEN_TIMEOUT_MS,
      'Zeitüberschreitung beim Verbinden'
    );
    await this._einrichten(server);
    this._setzeStatus('verbunden');
  }

  _verbindungVerloren() {
    if (this._manuellGetrennt) {
      this._setzeStatus('getrennt');
      return;
    }
    if (this.status === 'verbunden') this._meldung('Verbindung verloren – verbinde neu …', 'info');
    this._neuVerbinden();
  }

  /** Mehrere Versuche mit wachsender Pause. */
  async _neuVerbinden() {
    if (this._neuverbindenLaeuft) return;
    this._neuverbindenLaeuft = true;
    try {
      for (let i = 0; i < PAUSEN.length; i++) {
        if (this._manuellGetrennt || !this.geraet) return;
        this._setzeStatus('neuverbinden', `Versuch ${i + 1}/${PAUSEN.length}`);
        await warte(PAUSEN[i] * 1000);
        if (this._manuellGetrennt || !this.geraet) return;
        if (this.geraet.gatt.connected && this.status === 'verbunden') return;
        try {
          await this._verbindeEinmal();
          this._meldung('wieder verbunden', 'info');
          return;
        } catch (e) {
          console.warn(`Neuverbinden Versuch ${i + 1} fehlgeschlagen`, e);
        }
      }
      this._setzeStatus('getrennt');
      this._meldung('Neuverbinden aufgegeben. Bitte auf die Statusanzeige tippen.');
    } finally {
      this._neuverbindenLaeuft = false;
    }
  }

  /** Verbindung absichtlich trennen (kein Neuverbinden). */
  trennen() {
    this._manuellGetrennt = true;
    if (this.geraet?.gatt.connected) this.geraet.gatt.disconnect();
    this._setzeStatus('getrennt');
  }
}
