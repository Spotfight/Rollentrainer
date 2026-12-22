// Ein Workout aus Blöcken (Einfahren, Intervalle, Pausen, Ausrollen) im ERG-Modus.
// Gleiche Schnittstelle wie der Rampentest: sekunde(probe), weiter() und die
// Ereignisse 'ziel' (neue Watt) und 'phase' ('block' | 'fertig').

import { Emitter } from './events.js';
import { Pulsregler } from './pulsregler.js';

const summe = (bloecke) => bloecke.reduce((s, b) => s + b.sek, 0);

export class Workout extends Emitter {
  /**
   * bloecke: [{ name, sek, von, bis }] – von/bis in % der FTP (Anfang/Ende des Blocks).
   * pulsZiel: { von, bis } in bpm – dann bestimmt der Puls die Leistung.
   */
  constructor({ name, bloecke, ftp, pulsZiel = null }) {
    super();
    this.art = 'workout';
    this.name = name;
    this.bloecke = bloecke;
    this.ftp = ftp;
    this.phase = 'block';
    this.index = 0;
    this.blockSek = 0;
    this.gefahrenSek = 0;   // ohne Übersprungenes
    this.anpassung = 100;   // % – mit +/- verstellbar
    this.wartet = false;    // true = keine Trainerdaten, Workout steht still
    this.gesamtSek = summe(bloecke);
    this.regler = pulsZiel
      ? new Pulsregler({ ftp, ...pulsZiel, watt: (ftp * bloecke[0].von) / 100 })
      : null;
    this.zielWatt = this._watt();
  }

  /** Stand zum Zwischenspeichern; mit Workout.aus() geht es dort weiter. */
  zustand() {
    const { name, bloecke, ftp, index, blockSek, gefahrenSek, anpassung, regler: r } = this;
    return {
      name, bloecke, ftp, index, blockSek, gefahrenSek, anpassung,
      regler: r && { von: r.von, bis: r.bis, watt: r.watt, sek: r.sek },
    };
  }

  static aus({ name, bloecke, ftp, regler, ...stand }) {
    const w = new Workout({ name, bloecke, ftp });
    Object.assign(w, stand);
    if (regler) w.regler = new Pulsregler({ ftp, ...regler });
    w.zielWatt = w._watt();
    return w;
  }

  get block() { return this.bloecke[this.index]; }
  get restSek() { return this.block.sek - this.blockSek; }
  get anteil() {
    if (this.phase === 'fertig') return 1;
    return (summe(this.bloecke.slice(0, this.index)) + this.blockSek) / this.gesamtSek;
  }

  /** Zählt als absolviert, wenn mindestens 80 % wirklich gefahren wurden. */
  get geschafft() {
    return this.phase === 'fertig' && this.gefahrenSek >= this.gesamtSek * 0.8;
  }

  /** Nächster Block mit Startleistung, oder null. */
  get naechster() {
    const b = this.bloecke[this.index + 1];
    return b ? { name: b.name, watt: this._watt(b, 0) } : null;
  }

  sekunde(probe) {
    if (this.phase === 'fertig') return;
    this.wartet = probe.leistung === null || probe.leistung === undefined;
    if (this.wartet) return;
    this.blockSek++;
    this.gefahrenSek++;
    this.regler?.sekunde(probe.puls);
    if (this.blockSek >= this.block.sek) this.weiter();
    else this._zielPruefen();
  }

  /** Länge vor dem Start ändern; nur sinnvoll bei einem einzigen Block (Grundlage). */
  setzeDauer(sek) {
    this.bloecke = [{ ...this.bloecke[0], sek }];
    this.gesamtSek = sek;
  }

  /** Zum nächsten Block (auch per Knopf "Überspringen"). */
  weiter() {
    if (this.phase === 'fertig') return;
    if (this.index === this.bloecke.length - 1) {
      this.phase = 'fertig';
    } else {
      this.index++;
      this.blockSek = 0;
      this._zielPruefen();
    }
    this.emit('phase', this.phase);
  }

  /** Leistung für den Rest anpassen (Schritte von 5 %) bzw. Pulsziel verschieben. */
  aendere(richtung) {
    if (this.regler) this.regler.aendere(richtung);
    else this.anpassung = Math.min(120, Math.max(50, this.anpassung + richtung * 5));
    this._zielPruefen();
  }

  _watt(b = this.block, sek = this.blockSek) {
    if (this.regler) return this.regler.watt;
    const prozent = b.von + (b.bis - b.von) * (sek / b.sek);
    const watt = (this.ftp * prozent * this.anpassung) / 10000;
    // Beim gleitenden Einfahren in 5-W-Schritten, sonst käme jede Sekunde ein Befehl.
    return b.von === b.bis ? Math.round(watt) : Math.round(watt / 5) * 5;
  }

  _zielPruefen() {
    const watt = this._watt();
    if (watt === this.zielWatt) return;
    this.zielWatt = watt;
    this.emit('ziel', watt);
  }
}
