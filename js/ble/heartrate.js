// Polar H10 (oder jeder andere Pulsgurt) über den Bluetooth Heart Rate Service.

import { BleGeraet } from './common.js';

const DIENST = 0x180d;
const MESSUNG = 0x2a37;

/**
 * Wertet eine Pulsmessung aus. Bit 0 der Flags sagt,
 * ob der Puls 8 Bit (0) oder 16 Bit (1) groß ist.
 */
export function lesePuls(dv) {
  const flags = dv.getUint8(0);
  return flags & 0x01 ? dv.getUint16(1, true) : dv.getUint8(1);
}

export class PulsGurt extends BleGeraet {
  constructor() {
    super();
    this.anzeigeName = 'Polar H10';
    this.dienst = DIENST;
    this.merkSchluessel = 'pulsId';
  }

  async _einrichten(server) {
    const dienst = await server.getPrimaryService(DIENST);
    const messung = await dienst.getCharacteristic(MESSUNG);
    messung.addEventListener('characteristicvaluechanged', (e) => {
      const puls = lesePuls(e.target.value);
      // 0 heißt beim H10 meist: Gurt hat keinen Hautkontakt.
      if (puls > 0) this.emit('daten', { puls });
    });
    await messung.startNotifications();
  }
}
