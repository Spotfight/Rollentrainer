// Wahoo Kickr Core über Bluetooth FTMS (Fitness Machine Service).
// Liest Leistung, Trittfrequenz und Geschwindigkeit und steuert den Widerstand:
//  - ERG-Modus: feste Zielleistung in Watt
//  - Simulation: Steigung (der Kickr rechnet den Widerstand selbst aus)

import { BleGeraet, mitTimeout } from './common.js';

const DIENST = 0x1826;
const INDOOR_BIKE_DATA = 0x2ad2;
const CONTROL_POINT = 0x2ad9;
const MASCHINEN_STATUS = 0x2ada;

// Befehle an den Control Point
const OP = {
  KONTROLLE_ANFORDERN: 0x00,
  ZURUECKSETZEN: 0x01,
  ZIELLEISTUNG: 0x05,
  START: 0x07,
  SIMULATION: 0x11,
  ANTWORT: 0x80,
};

const ANTWORT_TEXT = {
  0x01: 'Erfolg',
  0x02: 'Befehl wird nicht unterstützt',
  0x03: 'Ungültiger Wert',
  0x04: 'Befehl fehlgeschlagen',
  0x05: 'Steuerung nicht erlaubt',
};

const BEFEHL_NAME = {
  [OP.KONTROLLE_ANFORDERN]: 'Steuerung anfordern',
  [OP.ZURUECKSETZEN]: 'Zurücksetzen',
  [OP.ZIELLEISTUNG]: 'Zielleistung',
  [OP.START]: 'Start',
  [OP.SIMULATION]: 'Steigung',
};

/**
 * Wertet "Indoor Bike Data" aus. Welche Felder enthalten sind, steht in den
 * Flag-Bits am Anfang. Die Felder kommen in fester Reihenfolge.
 * Exportiert, damit es sich ohne Gerät prüfen lässt.
 */
export function leseIndoorBikeData(dv) {
  const flags = dv.getUint16(0, true);
  let o = 2;
  const daten = {};
  // Bit 0 "More Data": ACHTUNG umgekehrt – 0 bedeutet, die Geschwindigkeit IST enthalten.
  if (!(flags & 0x0001)) { daten.geschwindigkeit = dv.getUint16(o, true) / 100; o += 2; } // km/h
  if (flags & 0x0002) o += 2;                                                     // Ø Geschwindigkeit
  if (flags & 0x0004) { daten.kadenz = dv.getUint16(o, true) / 2; o += 2; }       // 0,5 U/min
  if (flags & 0x0008) o += 2;                                                     // Ø Trittfrequenz
  if (flags & 0x0010) o += 3;                                                     // Gesamtstrecke (24 Bit)
  if (flags & 0x0020) o += 2;                                                     // Widerstandsstufe
  if (flags & 0x0040) { daten.leistung = dv.getInt16(o, true); o += 2; }          // Watt
  if (flags & 0x0080) o += 2;                                                     // Ø Leistung
  if (flags & 0x0100) o += 5;                                                     // Energie
  if (flags & 0x0200) { daten.puls = dv.getUint8(o); o += 1; }                    // Puls (falls Trainer ihn liefert)
  return daten;
}

export class FtmsTrainer extends BleGeraet {
  constructor() {
    super();
    this.anzeigeName = 'Kickr Core';
    this.dienst = DIENST;
    this.merkSchluessel = 'trainerId';
    this.controlPoint = null;
    this._warteAufAntwort = null; // {opcode, erfuellt, abgelehnt}
    this._kette = Promise.resolve(); // Befehle nacheinander senden
    this._ziel = null;            // letzter gewünschter Zustand {art:'erg'|'sim', ...}
    this._zielGesendet = null;
    this._sendetZiel = false;
  }

  async _einrichten(server) {
    const dienst = await server.getPrimaryService(DIENST);

    const daten = await dienst.getCharacteristic(INDOOR_BIKE_DATA);
    daten.addEventListener('characteristicvaluechanged', (e) => {
      this.emit('daten', leseIndoorBikeData(e.target.value));
    });
    await daten.startNotifications();

    this.controlPoint = await dienst.getCharacteristic(CONTROL_POINT);
    this.controlPoint.addEventListener('characteristicvaluechanged', (e) => this._antwort(e.target.value));
    await this.controlPoint.startNotifications(); // Antworten kommen als "Indication"

    // Status ist optional – nicht jeder Trainer hat ihn.
    try {
      const status = await dienst.getCharacteristic(MASCHINEN_STATUS);
      status.addEventListener('characteristicvaluechanged', (e) => this._maschinenStatus(e.target.value));
      await status.startNotifications();
    } catch {
      /* nicht vorhanden – kein Problem */
    }

    this._kette = Promise.resolve();
    this._warteAufAntwort = null;
    await this._befehl(OP.KONTROLLE_ANFORDERN);
    await this._befehl(OP.START);
    // Nach (Neu-)Verbindung den letzten Wunsch wiederherstellen.
    this._zielGesendet = null;
    this._sendeZiel();
  }

  _maschinenStatus(dv) {
    const code = dv.getUint8(0);
    if (code === 0xff) {
      this._meldung('Steuerung verloren – fordere neu an', 'info');
      this._befehl(OP.KONTROLLE_ANFORDERN).then(() => {
        this._zielGesendet = null;
        this._sendeZiel();
      }).catch(() => {});
    }
  }

  _antwort(dv) {
    if (dv.getUint8(0) !== OP.ANTWORT) return;
    const opcode = dv.getUint8(1);
    const ergebnis = dv.getUint8(2);
    const w = this._warteAufAntwort;
    if (!w || w.opcode !== opcode) return;
    this._warteAufAntwort = null;
    if (ergebnis === 0x01) w.erfuellt();
    else w.abgelehnt(new Error(`${BEFEHL_NAME[opcode] || 'Befehl'}: ${ANTWORT_TEXT[ergebnis] || `Code ${ergebnis}`}`));
  }

  /**
   * Einen Befehl senden und auf die Antwort warten.
   * Befehle laufen streng nacheinander, damit sich nichts überschneidet.
   */
  _befehl(opcode, nutzdaten = []) {
    const lauf = this._kette.then(async () => {
      if (!this.controlPoint) throw new Error('Nicht verbunden');
      const antwort = new Promise((erfuellt, abgelehnt) => {
        this._warteAufAntwort = { opcode, erfuellt, abgelehnt };
      });
      await this.controlPoint.writeValueWithResponse(new Uint8Array([opcode, ...nutzdaten]));
      await mitTimeout(antwort, 4000, `${BEFEHL_NAME[opcode]}: keine Antwort vom Trainer`);
    });
    // Fehler sichtbar machen, die Kette aber weiterlaufen lassen.
    this._kette = lauf.catch((e) => {
      this._warteAufAntwort = null;
      this._meldung(e.message);
    });
    return lauf;
  }

  /** ERG-Modus: Trainer hält diese Leistung, egal wie schnell man tritt. */
  setzeZielleistung(watt) {
    this._ziel = { art: 'erg', watt: Math.round(watt) };
    this._sendeZiel();
  }

  /**
   * Simulation: Steigung in % (und optional Wind m/s, Crr, Cw kg/m).
   */
  setzeSimulation({ steigung = 0, wind = 0, crr = 0.004, cw = 0.51 } = {}) {
    this._ziel = { art: 'sim', steigung, wind, crr, cw };
    this._sendeZiel();
  }

  /**
   * Sendet immer nur den NEUESTEN Wunsch. Kommen schnell mehrere Änderungen,
   * werden Zwischenstände übersprungen – das schont die Verbindung.
   */
  async _sendeZiel() {
    if (this._sendetZiel || !this.controlPoint || !this.geraet?.gatt.connected) return;
    this._sendetZiel = true;
    try {
      while (this._ziel && JSON.stringify(this._ziel) !== JSON.stringify(this._zielGesendet)) {
        const ziel = this._ziel;
        try {
          if (ziel.art === 'erg') {
            const w = Math.max(0, Math.min(2000, ziel.watt));
            await this._befehl(OP.ZIELLEISTUNG, [w & 0xff, (w >> 8) & 0xff]);
          } else {
            const b = new DataView(new ArrayBuffer(6));
            b.setInt16(0, Math.round(ziel.wind * 1000), true);     // 0,001 m/s
            b.setInt16(2, Math.round(ziel.steigung * 100), true);  // 0,01 %
            b.setUint8(4, Math.round(ziel.crr * 10000));           // 0,0001
            b.setUint8(5, Math.round(ziel.cw * 100));              // 0,01 kg/m
            await this._befehl(OP.SIMULATION, [...new Uint8Array(b.buffer)]);
          }
          this._zielGesendet = ziel;
        } catch {
          // Fehler wurde schon gemeldet. Nicht endlos wiederholen.
          this._zielGesendet = ziel;
        }
      }
    } finally {
      this._sendetZiel = false;
    }
  }
}
