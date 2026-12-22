// Du auf dem Rennrad: einfache Figur, deren Beine in der echten Trittfrequenz
// treten. Maße in Metern; vorn ist −z, der Nullpunkt liegt am Boden unter dem Rad.

import * as T from '../lib/three.js';
import { buendle, leuchtend } from './formen.js';
import { scheinwerfer, schatten } from './wesen.js';

const RAD = 0.34;
const TRETLAGER = [0.28, 0.1];   // Höhe y, Lage z
const KURBEL = 0.17;
const OBERSCHENKEL = 0.45;
const UNTERSCHENKEL = 0.45;
const HUEFTE = [1.02, 0.24];
const SCHULTER = [1.43, -0.17];
const GRIFF = [1.0, -0.5];

export const FARBEN = {
  trikot: '#2fb98a', trikotDunkel: '#1d7d62', hose: '#1b222b', haut: '#d9a27e',
  helm: '#f4f6f5', helmStreifen: '#2fb98a', rahmen: '#e9edf0', reifen: '#1a1d20',
  metall: '#9aa4ac', schuh: '#f1f3f2', socke: '#ffffff', band: '#20262c', licht: '#ff3524', musterFarbe: '#f7f8f6', brille: '#22303a',
  wm1: '#2f6fd0', wm2: '#e2392f', wm3: '#22282e', wm4: '#f2d13a', wm5: '#2fa04f',
};

const OBEN = new T.Vector3(0, 1, 0);
const v = (x, y, z) => new T.Vector3(x, y, z);

/** Trikots der anderen Radler. */
export const TEAMS = [
  { trikot: '#e2493f', trikotDunkel: '#a52f27', helm: '#ffffff', helmStreifen: '#e2493f', rahmen: '#22282e' },
  { trikot: '#f2c230', trikotDunkel: '#c69a18', helm: '#22282e', helmStreifen: '#f2c230', rahmen: '#c8321f' },
  { trikot: '#3f7fd0', trikotDunkel: '#2a5c9c', helm: '#ffffff', helmStreifen: '#3f7fd0', rahmen: '#f2f5f7', haut: '#8d5a3c' },
  { trikot: '#ec7fa8', trikotDunkel: '#b9557c', helm: '#ec7fa8', helmStreifen: '#ffffff', rahmen: '#30363b' },
  { trikot: '#f4f6f5', trikotDunkel: '#c4cace', helm: '#d8382c', helmStreifen: '#ffffff', rahmen: '#2f9fb0', haut: '#c98d66' },
  { trikot: '#7a4fb0', trikotDunkel: '#573682', helm: '#22282e', helmStreifen: '#b79be0', rahmen: '#e9edf0' },
  { trikot: '#f08a3c', trikotDunkel: '#bd6423', helm: '#ffffff', helmStreifen: '#f08a3c', rahmen: '#1f4d3a' },
];

export class Fahrer {
  constructor(farben = {}) {
    this.farben = { ...FARBEN, ...farben };
    this.material = leuchtend(new T.MeshLambertMaterial({ vertexColors: true }));
    this.gruppe = new T.Group();
    this.neigbar = new T.Group(); // alles, was sich in die Kurve legt
    this.gruppe.add(this.neigbar);
    this._materialien = {};
    this._winkel = 0;
    this._richtung = new T.Vector3();
    this.scheinwerfer = [scheinwerfer(), scheinwerfer(6.5, 26)]; // nur nachts sichtbar
    this.gruppe.add(schatten(0.84, 1.96), ...this.scheinwerfer);
    this._rad();
    this._koerper();
    this._fasseZusammen();
    this.bewege(0, 0, 0);
  }

  _farbe(name) {
    return (this._materialien[name] ??= new T.MeshLambertMaterial({ color: this.farben[name] }));
  }

  _netz(geo, farbe, eltern = this.neigbar) {
    const m = new T.Mesh(geo, this._farbe(farbe));
    eltern.add(m);
    return m;
  }

  /** Rohr oder Gliedmaße mit Länge 1; spanne() legt es zwischen zwei Punkte. */
  _stab(r0, r1, farbe, eltern, ecken = 10) {
    return this._netz(new T.CylinderGeometry(r1, r0, 1, ecken, 1).translate(0, 0.5, 0), farbe, eltern);
  }

  _spanne(stab, a, b) {
    this._richtung.subVectors(b, a);
    const l = this._richtung.length();
    stab.position.copy(a);
    stab.quaternion.setFromUnitVectors(OBEN, this._richtung.divideScalar(l || 1));
    stab.scale.set(1, l, 1);
  }

  /** Wie _spanne, aber ohne zu strecken. */
  _lege(teil, a, b) {
    teil.position.copy(a);
    teil.quaternion.setFromUnitVectors(OBEN, this._richtung.subVectors(b, a).normalize());
  }

  _rohr(a, b, r, farbe, r1 = r) {
    this._spanne(this._stab(r, r1, farbe), a, b);
  }

  _kugel(r, farbe, ort, eltern) {
    const k = this._netz(new T.SphereGeometry(r, 14, 10), farbe, eltern);
    if (ort) k.position.copy(ort);
    return k;
  }

  _rad() {
    this.raeder = [0.5, -0.5].map((z) => {
      const rad = new T.Group();
      rad.position.set(0, RAD, z);
      this.neigbar.add(rad);
      this._netz(new T.TorusGeometry(RAD - 0.014, 0.014, 6, 32).rotateY(Math.PI / 2), 'reifen', rad);
      this._netz(new T.TorusGeometry(RAD - 0.042, 0.016, 5, 32).rotateY(Math.PI / 2), 'band', rad);
      this._netz(new T.CylinderGeometry(0.022, 0.022, 0.09, 8).rotateZ(Math.PI / 2), 'metall', rad);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const speiche = this._stab(0.0025, 0.0025, 'metall', rad, 3);
        this._spanne(speiche, v(0, 0, 0), v(0, Math.cos(a) * (RAD - 0.04), Math.sin(a) * (RAD - 0.04)));
      }
      return rad;
    });

    const lager = v(0, ...TRETLAGER);
    const sattelrohr = v(0, 0.78, 0.24);
    const steuerOben = v(0, 0.86, -0.36);
    const steuerUnten = v(0, 0.7, -0.4);
    const hinten = v(0, RAD, 0.5);
    const vorn = v(0, RAD, -0.5);
    this._rohr(lager, sattelrohr, 0.017, 'rahmen');
    this._rohr(sattelrohr, steuerOben, 0.016, 'rahmen');
    this._rohr(lager, steuerUnten, 0.023, 'rahmen');
    this._rohr(steuerUnten, steuerOben, 0.022, 'rahmen');
    for (const x of [-0.045, 0.045]) {
      const aussen = v(x, 0, 0);
      this._rohr(lager.clone().add(aussen), hinten.clone().add(aussen), 0.009, 'rahmen');
      this._rohr(sattelrohr, hinten.clone().add(aussen), 0.008, 'rahmen');
      this._rohr(steuerUnten, vorn.clone().add(aussen), 0.011, 'rahmen');
    }
    this._rohr(sattelrohr, v(0, 0.93, 0.27), 0.013, 'band');
    const sattel = this._kugel(0.07, 'band', v(0, 0.945, 0.26));
    sattel.scale.set(0.95, 0.35, 1.9);

    // Lenker: Vorbau, Oberrohr, Bögen
    this._rohr(steuerOben, v(0, 0.92, -0.45), 0.015, 'band');
    this._rohr(v(-0.2, 0.92, -0.45), v(0.2, 0.92, -0.45), 0.013, 'band');
    for (const x of [-0.2, 0.2]) {
      this._rohr(v(x, 0.92, -0.45), v(x, 0.95, -0.54), 0.017, 'band');
      this._rohr(v(x, 0.95, -0.54), v(x, 0.8, -0.55), 0.014, 'band');
      this._rohr(v(x, 0.8, -0.55), v(x, 0.77, -0.45), 0.014, 'band');
    }

    const blatt = this._netz(new T.TorusGeometry(0.09, 0.008, 4, 24).rotateY(Math.PI / 2), 'metall');
    blatt.position.set(0.055, ...TRETLAGER);
    this.kurbeln = [-1, 1].map(() => this._stab(0.013, 0.011, 'metall'));
    // Trinkflasche und Rücklicht
    this._rohr(v(0, 0.42, 0.0), v(0, 0.56, -0.12), 0.034, 'helmStreifen');
    this._kugel(0.022, 'licht', v(0, 0.86, 0.29));
  }

  _koerper() {
    this.oberkoerper = new T.Group();
    this.neigbar.add(this.oberkoerper);
    const o = this.oberkoerper;

    // Rumpf aus zwei Teilen, damit der Rücken leicht rund ist
    const becken = v(0, HUEFTE[0] + 0.01, HUEFTE[1] + 0.01);
    const ruecken = v(0, 1.3, 0.06);
    const nacken = v(0, SCHULTER[0] + 0.02, SCHULTER[1]);
    const unten = this._stab(0.145, 0.15, 'trikot', o, 14);
    this._spanne(unten, becken, ruecken);
    const obenTeil = this._stab(0.15, 0.13, 'trikot', o, 14);
    this._spanne(obenTeil, ruecken, nacken);
    unten.scale.x = 1.08;
    obenTeil.scale.x = 1.25;
    this._kugel(0.152, 'trikot', ruecken, o).scale.set(1.16, 1, 1);
    this._kugel(0.155, 'hose', becken, o).scale.set(1.12, 0.9, 1.05);
    this._kugel(0.13, 'trikot', nacken, o).scale.set(1.5, 0.85, 0.95);
    // Muster: Ringe oder Punkte rund um den Rumpf
    const { muster } = this.farben;
    if (muster === 'streifen') {
      for (const [a, b, von, breit] of [[becken, ruecken, 0.62, 1.08], [ruecken, nacken, 0.22, 1.2]]) {
        const ring = this._stab(0.157, 0.157, 'musterFarbe', o, 16);
        this._spanne(ring, a.clone().lerp(b, von), a.clone().lerp(b, von + 0.2));
        ring.scale.x = breit * 1.0;
      }
    }
    if (muster === 'halb') {
      const teil = this._stab(0.153, 0.156, 'musterFarbe', o, 16);
      this._spanne(teil, becken.clone().lerp(ruecken, 0.1), ruecken.clone().lerp(nacken, 0.12));
      teil.scale.x = 1.12;
    }
    if (muster === 'regenbogen') {
      for (let i = 0; i < 5; i++) {
        const ring = this._stab(0.158, 0.158, `wm${i + 1}`, o, 16);
        this._spanne(ring, becken.clone().lerp(ruecken, 0.95 - i * 0.12), becken.clone().lerp(ruecken, 1.07 - i * 0.12));
        ring.scale.x = 1.13;
      }
    }
    if (muster === 'punkte') {
      const achse = new T.Vector3();
      const hinten = new T.Vector3();
      [[becken, ruecken, 0.153, 1.08, [0.3, 0.62, 0.94]], [ruecken, nacken, 0.148, 1.22, [0.3, 0.62, 0.94]]].forEach(([a, b, r, breit, reihen], teil) => reihen.forEach((t, k) => {
        achse.subVectors(b, a).normalize();
        hinten.set(0, -achse.z, achse.y); // senkrecht zum Rücken
        for (let i = 0; i < 7; i++) {
          const w = ((i + ((k + teil) % 2) / 2) / 7) * Math.PI * 2;
          const p = a.clone().lerp(b, t).addScaledVector(hinten, Math.cos(w) * r);
          p.x += Math.sin(w) * r * breit;
          this._kugel(0.029, 'musterFarbe', p, o);
        }
      }));
    }
    // Streifen und Trikottaschen: So wirkt der Rücken von hinten nicht leer.
    const taschen = this._netz(new T.BoxGeometry(0.21, 0.11, 0.035), 'trikotDunkel', o);
    taschen.position.set(0, 1.17, 0.285);
    taschen.rotation.x = -0.6;

    const hals = this._stab(0.055, 0.05, 'haut', o);
    this._spanne(hals, nacken, v(0, 1.58, -0.27));
    this._kugel(0.095, 'haut', v(0, 1.62, -0.29), o).scale.set(0.9, 1.12, 1);
    const helm = this._kugel(0.125, 'helm', v(0, 1.67, -0.275), o);
    helm.scale.set(0.92, 0.82, 1.2);
    this._kugel(0.05, 'brille', v(0, 1.625, -0.365), o).scale.set(1.5, 0.5, 0.6);
    for (const x of [-0.05, 0, 0.05]) {
      const streifen = this._kugel(0.125, 'helmStreifen', v(x, 1.673, -0.272), o);
      streifen.scale.set(0.09, 0.84 - Math.abs(x) * 1.3, 1.2);
    }

    // Arme: fest am Lenker
    for (const seite of [-1, 1]) {
      const schulter = v(seite * 0.185, ...SCHULTER);
      const ellbogen = v(seite * 0.245, 1.19, -0.3);
      const hand = v(seite * 0.2, GRIFF[0], GRIFF[1]);
      this._kugel(0.068, 'trikot', schulter, o);
      const aermelEnde = schulter.clone().lerp(ellbogen, 0.7);
      this._spanne(this._stab(0.062, 0.053, 'trikot', o), schulter, aermelEnde);
      this._spanne(this._stab(0.045, 0.04, 'haut', o), aermelEnde, ellbogen);
      this._kugel(0.041, 'haut', ellbogen, o);
      this._spanne(this._stab(0.04, 0.028, 'haut', o), ellbogen, hand);
      this._kugel(0.042, 'band', hand, o).scale.set(0.8, 0.8, 1.2);
    }

    // Beine: je drei feste Teile (Oberschenkel, Unterschenkel, Schuh), nach oben gebaut
    this.beine = [-1, 1].map((seite) => {
      const teil = () => { const g = new T.Group(); this.neigbar.add(g); return g; };
      const glied = (gruppe, r0, r1, von, bis, farbe) => this._spanne(this._stab(r0, r1, farbe, gruppe, 12), v(0, von, 0), v(0, bis, 0));
      const oben = teil();
      glied(oben, 0.088, 0.062, 0, OBERSCHENKEL * 0.72, 'hose');
      glied(oben, 0.062, 0.056, OBERSCHENKEL * 0.72, OBERSCHENKEL, 'haut');
      this._kugel(0.057, 'haut', v(0, OBERSCHENKEL, 0), oben);
      const unten = teil();
      glied(unten, 0.055, 0.056, 0, UNTERSCHENKEL * 0.35, 'haut');
      glied(unten, 0.056, 0.034, UNTERSCHENKEL * 0.35, UNTERSCHENKEL * 0.76, 'haut');
      glied(unten, 0.037, 0.036, UNTERSCHENKEL * 0.76, UNTERSCHENKEL, 'socke');
      const schuh = teil();
      const s = this._kugel(0.05, 'schuh', v(0, 0.05, 0.025), schuh);
      s.scale.set(0.85, 0.8, 2.5);
      s.rotation.x = -0.25;
      this._netz(new T.BoxGeometry(0.08, 0.018, 0.06), 'band', schuh);
      return { seite, oben, unten, schuh };
    });
  }

  /** Alles, was sich gemeinsam bewegt, wird ein Netz: 12 statt 80 Zeichenaufrufe. */
  _fasseZusammen() {
    const fest = (gruppe, ...ohne) => {
      const netze = [];
      const sammle = (o) => { if (ohne.includes(o)) return; if (o.isMesh) netze.push(o); [...o.children].forEach(sammle); };
      sammle(gruppe);
      const m = new T.Mesh(buendle(gruppe, netze), this.material);
      gruppe.add(m);
    };
    for (const b of this.beine) { fest(b.oben); fest(b.unten); fest(b.schuh); }
    this.raeder.forEach((r) => fest(r));
    fest(this.oberkoerper);
    fest(this.neigbar, this.oberkoerper, ...this.raeder, ...this.kurbeln, ...this.beine.flatMap((b) => [b.oben, b.unten, b.schuh]));
  }

  /** Durchsichtig, ohne Schatten und Licht. */
  alsGeist() {
    this.gruppe.children.filter((o) => o !== this.neigbar).forEach((o) => this.gruppe.remove(o));
    this.material.transparent = true;
    this.gruppe.traverse((o) => { o.renderOrder = 6; });
    return this;
  }

  entsorge() {
    this.neigbar.traverse((o) => o.geometry?.dispose());
    this.material.dispose();
  }

  /** Helligkeit, z. B. im Tunnel. */
  setzeLicht(hell) { this.material.color.setScalar(hell); }

  /**
   * Eine Bewegung weiter. dt in s, tempo in m/s, kadenz in U/min.
   * Vorwärts treten heißt: Das Pedal wandert oben nach vorn (−z).
   */
  bewege(dt, tempo, kadenz, neigung = 0) {
    this._winkel = (this._winkel + (kadenz / 60) * Math.PI * 2 * dt) % (Math.PI * 2);
    this.raeder.forEach((r) => { r.rotation.x = (r.rotation.x - (tempo / RAD) * dt) % (Math.PI * 2); });
    this.neigbar.rotation.z = neigung;

    // Oberkörper wiegt beim Treten ganz leicht mit.
    this.oberkoerper.rotation.z = kadenz ? Math.sin(this._winkel) * 0.014 : 0;

    const lager = v(0, ...TRETLAGER);
    this.beine.forEach((b, i) => {
      const w = this._winkel + (i ? Math.PI : 0);
      const pedal = v(b.seite * 0.12, lager.y + Math.cos(w) * KURBEL, lager.z - Math.sin(w) * KURBEL);
      this._spanne(this.kurbeln[i], v(b.seite * 0.075, lager.y, lager.z), v(b.seite * 0.085, pedal.y, pedal.z));
      b.schuh.position.copy(pedal);

      // Ferse unten etwas tiefer, oben etwas höher
      const knoechel = v(b.seite * 0.115, pedal.y + 0.1 + Math.cos(w) * 0.012, pedal.z + 0.1);
      const huefte = v(b.seite * 0.095, ...HUEFTE);
      const knie = this._knie(huefte, knoechel, b.seite * 0.115);
      this._lege(b.oben, huefte, knie);
      this._lege(b.unten, knie, knoechel);
    });
  }

  /** Lage des Knies aus Hüfte und Knöchel (Dreieck mit bekannten Seiten). */
  _knie(huefte, knoechel, x) {
    const dy = knoechel.y - huefte.y;
    const dz = knoechel.z - huefte.z;
    const d = Math.min(Math.hypot(dy, dz), OBERSCHENKEL + UNTERSCHENKEL - 0.002);
    const a = (OBERSCHENKEL ** 2 - UNTERSCHENKEL ** 2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, OBERSCHENKEL ** 2 - a * a));
    // Von den zwei Lösungen die nach vorn (−z)
    const uy = dy / d;
    const uz = dz / d;
    return v(x, huefte.y + uy * a - uz * h, huefte.z + uz * a + uy * h);
  }
}
