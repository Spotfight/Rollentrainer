// 3D-Welt "Alpensee": hält Abschnitte rund um die Kamera bereit und zeichnet.
// Die Kamera bleibt immer nahe am Nullpunkt, die Welt zieht vorbei. So bleibt
// das Bild auch nach vielen Kilometern ruhig.

import * as T from '../lib/three.js';
import { Abschnitt, baueVorrat, LAENGE } from './abschnitt.js';
import { baueBerge, baueHimmel, baueSee, DUNST, SONNE } from './ferne.js';
import { hoeheBei, lageBei, richtungBei, steigungBei } from './strecke.js';

const SICHT = 10;            // Abschnitte nach vorn
const AUGENHOEHE = 1.55;
const SPUR = 1.5;            // rechte Fahrspur
const MIN_BILD_MS = 14;      // höchstens ca. 60 Bilder pro Sekunde
const PRUEF_MS = 2500;       // so oft wird die Geschwindigkeit bewertet
const STUFEN = [1.5, 1.2, 1, 0.8, 0.65]; // Bildpunkte pro CSS-Punkt

export class Welt {
  /** quelle(): liefert { strecke, tempo }. onZuLangsam: Gerät schafft es nicht. */
  constructor(canvas, quelle, onZuLangsam) {
    this.canvas = canvas;
    this.quelle = quelle;
    this.onZuLangsam = onZuLangsam;
    this.automatik = true;
    this.laeuft = false;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.stufe = 0;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stopp();
      this.onZuLangsam?.();
    });

    this.szene = new T.Scene();
    this.szene.fog = new T.Fog(DUNST, 120, SICHT * LAENGE);
    this.kamera = new T.PerspectiveCamera(58, 1, 0.3, 8000);
    this.szene.add(new T.HemisphereLight('#dcebf5', '#7a7a55', 1.9));
    const sonne = new T.DirectionalLight('#ffe9c8', 2.4);
    sonne.position.copy(SONNE);
    this.szene.add(sonne);

    this.himmel = baueHimmel();
    this.berge = baueBerge();
    this.see = baueSee();
    this.szene.add(this.himmel, this.berge, this.see);
    this.vorrat = baueVorrat();
    this.abschnitte = new Map();
    this.s = this.quelle().strecke;
    this.neigung = 0;
  }

  start() {
    if (this.laeuft) return;
    this.laeuft = true;
    this.s = this.quelle().strecke;
    this._letztes = 0;
    this._messung = { zeit: 0, bilder: 0 };
    this._warm = 0;
    const bild = (jetzt) => {
      if (!this.laeuft) return;
      requestAnimationFrame(bild);
      const dt = jetzt - this._letztes;
      if (dt < MIN_BILD_MS) return;
      this._letztes = jetzt;
      this._bild(Math.min(dt, 100) / 1000);
      this._messe(dt);
    };
    requestAnimationFrame(bild);
  }

  stopp() { this.laeuft = false; }

  /** Zu langsam? Erst Auflösung senken, dann aufgeben. */
  _messe(dt) {
    if (!this.automatik || dt > 1000) return; // App war im Hintergrund
    if (this._warm < 40) { this._warm++; return; } // Anlaufen zählt nicht
    const m = this._messung;
    m.zeit += dt;
    m.bilder++;
    if (m.zeit < PRUEF_MS) return;
    const schnitt = m.zeit / m.bilder;
    this._messung = { zeit: 0, bilder: 0 };
    if (schnitt <= 24) return;
    if (this.stufe < STUFEN.length - 1) this.stufe++;
    else if (schnitt > 60) {
      this.stopp();
      this.onZuLangsam?.();
    }
  }

  _groesse() {
    const B = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    const dichte = Math.min(window.devicePixelRatio || 1, STUFEN[this.stufe]);
    if (B === this._B && H === this._H && dichte === this._dichte) return;
    Object.assign(this, { _B: B, _H: H, _dichte: dichte });
    this.renderer.setPixelRatio(dichte);
    this.renderer.setSize(B, H, false);
    this.kamera.aspect = B / H;
    this.kamera.updateProjectionMatrix();
  }

  _bild(dt) {
    if (!this.canvas.clientWidth) return;
    this._groesse();

    // Weich fahren und dabei an der echten Strecke bleiben.
    const { strecke, tempo } = this.quelle();
    const fehler = strecke - this.s;
    this.s = Math.abs(fehler) > 60 ? strecke : Math.max(0, this.s + tempo * dt + fehler * Math.min(1, dt * 1.2));

    const s = this.s;
    const mitte = lageBei(s);
    const r = richtungBei(s);
    const kx = mitte.x + Math.cos(r) * SPUR;
    const kz = mitte.z + Math.sin(r) * SPUR;
    this._abschnitte(Math.floor(s / LAENGE), kx, kz);

    const y = hoeheBei(s) + AUGENHOEHE;
    this.kamera.position.set(0, y, 0);
    // Leicht in die Kurve schauen und legen
    const blick = richtungBei(s + 14);
    this.neigung += ((richtungBei(s + 8) - r) * -0.35 * Math.min(1, tempo / 6) - this.neigung) * Math.min(1, dt * 2);
    this.kamera.rotation.set(Math.atan(steigungBei(s + 6) / 100) - 0.05, -blick, this.neigung, 'YXZ');

    // Ferne zieht mit; die Berge wandern ganz langsam vorbei.
    this.berge.rotation.y = -Math.sin(s / 9000) * 0.25;
    const u = this.see.material.uniforms;
    u.zeit.value += dt;
    u.versatz.value.set(kx % 5000, 0, kz % 5000);

    this.renderer.render(this.szene, this.kamera);
  }

  _abschnitte(hier, kx, kz) {
    const von = Math.max(0, hier - 1);
    const bis = hier + SICHT;
    for (const [n, a] of this.abschnitte) {
      if (n >= von && n <= bis) continue;
      this.szene.remove(a.gruppe);
      a.entsorge();
      this.abschnitte.delete(n);
    }
    // Pro Bild höchstens einen bauen, außer die nächste Umgebung fehlt.
    for (let n = von; n <= bis; n++) {
      if (this.abschnitte.has(n)) continue;
      const a = new Abschnitt(n, this.vorrat);
      this.abschnitte.set(n, a);
      this.szene.add(a.gruppe);
      if (n > hier + 2) break;
    }
    for (const [n, a] of this.abschnitte) {
      a.gruppe.position.set(a.start.x - kx, 0, a.start.z - kz);
      a.detail(n <= hier + 2);
    }
  }
}
