// Ein geschlossener Rundkurs. Lage, Richtung, Höhe und Steigung hängen nur von
// der gefahrenen Strecke s (Meter) ab und wiederholen sich jede Runde.
// Ohne 3D nutzbar: Die Steigung geht auch bei gezeichnetem Hintergrund an den Kickr.

const SCHRITT = 5;
const TAU = Math.PI * 2;

export class Kurs {
  /**
   * laenge: Meter (Vielfaches von 100). drehung: −1 = links herum, +1 = rechts herum.
   * formen: [Wellen pro Runde, Ausschlag in rad, Phase] – macht aus dem Kreis eine Straße.
   * wellen: [Wellen pro Runde, größte Steigung in %, Phase]
   */
  constructor({ laenge, drehung, formen, wellen }) {
    this.laenge = laenge;
    this.drehung = drehung;
    this._formen = formen.map(([n, a, p]) => ({ k: (TAU * n) / laenge, a, p }));
    this._wellen = wellen.map(([n, g, p]) => ({ k: (TAU * n) / laenge, g, p }));

    // Straße ablaufen. Der kleine Rest zum Startpunkt wird über die Runde verteilt.
    const n = laenge / SCHRITT;
    const punkte = [[0, 0]];
    for (let i = 0; i < n; i++) {
      const r = this.richtung((i + 0.5) * SCHRITT);
      punkte.push([punkte[i][0] + Math.sin(r) * SCHRITT, punkte[i][1] - Math.cos(r) * SCHRITT]);
    }
    const [ex, ez] = punkte[n];
    this._punkte = punkte.map(([x, z], i) => [x - (ex * i) / n, z - (ez * i) / n]);
    this.mitte = this._punkte.reduce((a, [x, z]) => ({ x: a.x + x / (n + 1), z: a.z + z / (n + 1) }), { x: 0, z: 0 });

    this._boden = 0;
    let tief = Infinity;
    for (let s = 0; s < laenge; s += 20) tief = Math.min(tief, this.hoehe(s));
    this._boden = tief;
  }

  /** Fahrtrichtung in rad; 0 = −z. Wächst jede Runde um eine volle Drehung. */
  richtung(s) {
    return this._formen.reduce((r, f) => r + f.a * (Math.sin(f.k * s + f.p) - Math.sin(f.p)), (this.drehung * TAU * s) / this.laenge);
  }

  /** Steigung in %. */
  steigung(s) {
    return this._wellen.reduce((a, w) => a + w.g * Math.sin(w.k * s + w.p), 0);
  }

  /** Höhe in Metern, tiefster Punkt der Runde = 0. */
  hoehe(s) {
    return this._wellen.reduce((a, w) => a - (w.g / 100 / w.k) * Math.cos(w.k * s + w.p), 0) - this._boden;
  }

  /** Lage { x, z } in Metern. */
  lage(s) {
    const l = ((s % this.laenge) + this.laenge) % this.laenge;
    const i = Math.min(Math.floor(l / SCHRITT), this._punkte.length - 2);
    const t = l / SCHRITT - i;
    const a = this._punkte[i];
    const b = this._punkte[i + 1];
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t };
  }

  /** Nächste Stelle der Straße: { s, quer } mit quer = Abstand, rechts positiv. */
  naechste(x, z) {
    let best = Infinity;
    let s = 0;
    for (let i = 0; i < this._punkte.length - 1; i += 6) {
      const [px, pz] = this._punkte[i];
      const d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; s = i * SCHRITT; }
    }
    const p = this.lage(s);
    const r = this.richtung(s);
    const rechts = (x - p.x) * Math.cos(r) + (z - p.z) * Math.sin(r);
    return { s, quer: Math.sign(rechts || 1) * Math.sqrt(best) };
  }

  runde(strecke) { return Math.floor(strecke / this.laenge) + 1; }
}

/** Zeiten der vollen Runden in Sekunden, aus den Messwerten pro Sekunde. */
export function rundenzeiten(proben, laenge) {
  const zeiten = [];
  let letzte = 0;
  proben.forEach((p, i) => {
    const vorher = proben[i - 1]?.strecke ?? 0;
    if (Math.floor(p.strecke / laenge) === Math.floor(vorher / laenge)) return;
    zeiten.push(p.t - letzte);
    letzte = p.t;
  });
  return zeiten;
}
