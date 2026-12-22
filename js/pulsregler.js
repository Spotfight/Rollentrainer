// Pulsgesteuerter Modus: passt die Leistung langsam an, bis der Puls im
// Zielbereich liegt. Ruhe geht vor Genauigkeit: Der Puls reagiert erst nach
// rund einer Minute, deshalb kleine Schritte und ein Blick auf den Trend.

const TAKT_SEK = 15;        // so oft wird nachgeregelt
const MAX_SCHRITT = 5;      // Watt pro Takt
const WATT_PRO_SCHLAG = 0.4;
const VORSCHAU_SEK = 40;    // Trend so weit vorausdenken
const ANLAUF_SEK = 240;     // am Anfang steigt der Puls von allein: noch nicht erhöhen
const MITTEL_SEK = 10;
const ABSTAND_SEK = 20;     // Abstand der beiden Mittelwerte für den Trend

const mittel = (liste) => liste.reduce((a, b) => a + b, 0) / liste.length;

export class Pulsregler {
  constructor({ ftp, von, bis, watt, sek = 0 }) {
    this.von = von;
    this.bis = bis;
    this.minWatt = Math.round(ftp * 0.4);
    this.maxWatt = Math.round(ftp * 0.8);
    this.watt = this._begrenze(watt);
    this.sek = sek;
    this.ohnePuls = false;
    this._pulse = [];
  }

  _begrenze(w) { return Math.min(this.maxWatt, Math.max(this.minWatt, Math.round(w))); }

  sekunde(puls) {
    this.sek++;
    this.ohnePuls = !puls;
    if (!puls) { this._pulse = []; return; } // Watt halten, danach neu messen
    this._pulse.push(puls);
    if (this._pulse.length > MITTEL_SEK + ABSTAND_SEK) this._pulse.shift();
    if (this._pulse.length < MITTEL_SEK + ABSTAND_SEK || this.sek % TAKT_SEK !== 0) return;

    const jetzt = mittel(this._pulse.slice(-MITTEL_SEK));
    const vorher = mittel(this._pulse.slice(0, MITTEL_SEK));
    const trend = ((jetzt - vorher) / ABSTAND_SEK) * VORSCHAU_SEK;
    const erwartet = jetzt + Math.min(10, Math.max(-10, trend));

    // Totzone = Zielbereich, mit 1 Schlag Abstand zum Rand.
    let fehler = 0;
    if (erwartet < this.von + 1) fehler = this.von + 1 - erwartet;
    else if (erwartet > this.bis - 1) fehler = this.bis - 1 - erwartet;
    if (fehler > 0 && this.sek < ANLAUF_SEK) return;
    if (!fehler) return;
    const schritt = Math.min(MAX_SCHRITT, Math.max(1, Math.abs(fehler) * WATT_PRO_SCHLAG));
    this.watt = this._begrenze(this.watt + Math.sign(fehler) * schritt);
  }

  /** +/-: Zielbereich um 5 bpm verschieben; ohne Pulssignal stattdessen 5 W. */
  aendere(richtung) {
    if (this.ohnePuls) {
      this.watt = this._begrenze(this.watt + richtung * 5);
    } else if (this.von + richtung * 5 >= 80 && this.bis + richtung * 5 <= 190) {
      this.von += richtung * 5;
      this.bis += richtung * 5;
    }
  }
}
