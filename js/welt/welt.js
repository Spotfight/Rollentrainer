// 3D-Welt: hält Abschnitte rund um die Kamera bereit und zeichnet.
// Die Kamera bleibt immer nahe am Nullpunkt, die Welt zieht vorbei. So bleibt
// das Bild auch nach vielen Kilometern ruhig.

import * as T from '../lib/three.js';
import { Abschnitt, baueVorrat, bodenFarben, LAENGE } from './abschnitt.js';
import { baueFernland, baueHimmel, baueSee, SONNE } from './ferne.js';
import { Fahrer } from './fahrer.js';
import { Leben } from './leben.js';
import { ZEIT } from './formen.js';
import { tunnelTiefe } from './bauwerke.js';
import { gueltigeWelt, kursVon, WELTEN } from './welten.js';

const SICHT = 10;            // Abschnitte nach vorn
const KAMERA_ABSTAND = 4.0;   // hinter dem Fahrer
const KAMERA_HOEHE = 2.05;
const SPUR = 1.5;            // rechte Fahrspur
const SPUR_UEBERHOLEN = 0.7;
const MIN_BILD_MS = 14;      // höchstens ca. 60 Bilder pro Sekunde
const PRUEF_MS = 2500;       // so oft wird die Geschwindigkeit bewertet
const STUFEN = [1.5, 1.2, 1, 0.8, 0.65]; // Bildpunkte pro CSS-Punkt

export class Welt {
  /** quelle(): liefert { strecke, tempo, kadenz, welt }. onZuLangsam: Gerät schafft es nicht. */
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
    this.kamera = new T.PerspectiveCamera(58, 1, 0.3, 8000);
    this.szene.add(new T.HemisphereLight('#dcebf5', '#7a7a55', 1.9));
    const sonne = new T.DirectionalLight('#ffe9c8', 2.4);
    sonne.position.copy(SONNE);
    this.szene.add(sonne);

    this.vorrat = baueVorrat();
    this.fahrer = new Fahrer();
    this.szene.add(this.fahrer.gruppe);
    this.abschnitte = new Map();
    this.neigung = 0;
    this.spur = SPUR;
    this._wechsle(this.quelle().welt);
  }

  /** Andere Welt: Altes freigeben, Himmel, Fernland und Wasser neu bauen. */
  _wechsle(wunsch) {
    const id = gueltigeWelt(wunsch);
    for (const a of this.abschnitte.values()) {
      this.szene.remove(a.gruppe);
      a.entsorge();
    }
    this.abschnitte.clear();
    for (const teil of [this.himmel, this.fernland, this.see]) {
      if (!teil) continue;
      this.szene.remove(teil);
      teil.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
    }
    if (this.leben) {
      this.szene.remove(this.leben.gruppe);
      this.leben.entsorge();
    }
    const welt = WELTEN[id];
    this.kurs = kursVon(id);
    this.ort = { id, welt, kurs: this.kurs, farben: bodenFarben(welt) };
    this.szene.fog = new T.Fog(welt.dunst, 120, SICHT * LAENGE);
    this.himmel = baueHimmel(welt.himmel);
    this.fernland = baueFernland(welt, this.kurs);
    this.see = welt.wasser ? baueSee(welt) : null;
    this.szene.add(this.himmel, this.fernland);
    if (this.see) this.szene.add(this.see);
    this.leben = new Leben(this.ort);
    this.szene.add(this.leben.gruppe);
    this.wunsch = wunsch;
    this.s = this.quelle().strecke;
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
    const { strecke, tempo, kadenz, welt } = this.quelle();
    if (welt !== this.wunsch) this._wechsle(welt);
    const { kurs } = this;
    const fehler = strecke - this.s;
    this.s = Math.abs(fehler) > 60 ? strecke : Math.max(0, this.s + tempo * dt + fehler * Math.min(1, dt * 1.2));

    ZEIT.value = (ZEIT.value + dt) % 3600;
    this.leben.sparsam = this.stufe >= 3;
    this.leben.bewege(dt, this.s, tempo);
    // Zum Überholen sanft zur Mitte ausscheren
    const alt = this.spur;
    this.spur += ((this.leben.ausweichen ? SPUR_UEBERHOLEN : SPUR) - this.spur) * Math.min(1, dt * 1.6);
    const schwenk = dt ? (this.spur - alt) / dt : 0;

    // f = Fahrer, s = Kamera ein Stück dahinter
    const f = this.s;
    const s = f - KAMERA_ABSTAND;
    const mitte = kurs.lage(s);
    const r = kurs.richtung(s);
    const kx = mitte.x + Math.cos(r) * this.spur;
    const kz = mitte.z + Math.sin(r) * this.spur;
    this._abschnitte(Math.floor(s / LAENGE), kx, kz);

    const y = kurs.hoehe(s) + KAMERA_HOEHE;
    this.kamera.position.set(0, y, 0);
    const blick = kurs.richtung(s + 9);
    this.kamera.rotation.set(Math.atan(kurs.steigung(s + 6) / 100) - 0.18, -blick, 0, 'YXZ');

    // Fahrer: legt sich passend zu Tempo und Kurve hinein (tan = v²/(r·g))
    const rf = kurs.richtung(f);
    const kurve = (kurs.richtung(f + 4) - kurs.richtung(f - 4)) / 8;
    this.neigung += (-Math.atan((tempo * tempo * kurve) / 9.81) - this.neigung) * Math.min(1, dt * 3);
    const ort = kurs.lage(f);
    const g = this.fahrer.gruppe;
    g.position.set(ort.x + Math.cos(rf) * this.spur - kx, kurs.hoehe(f) + 0.02, ort.z + Math.sin(rf) * this.spur - kz);
    g.rotation.set(Math.atan(kurs.steigung(f) / 100), -rf, 0, 'YXZ');
    this.fahrer.bewege(dt, tempo, kadenz, this.neigung - schwenk * 0.12);
    this.fahrer.setzeLicht(1 - 0.5 * tunnelTiefe(this.ort, f));
    this.leben.gruppe.position.set(-kx, 0, -kz);

    this.fernland.position.set(kurs.mitte.x - kx, 0, kurs.mitte.z - kz);
    if (this.see) {
      const u = this.see.material.uniforms;
      u.zeit.value += dt;
      u.versatz.value.set(kx, 0, kz);
    }

    this.renderer.render(this.szene, this.kamera);
  }

  _abschnitte(hier, kx, kz) {
    const von = hier - 1;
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
      const a = new Abschnitt(n, this.vorrat, this.ort);
      this.abschnitte.set(n, a);
      this.szene.add(a.gruppe);
      if (n > hier + 2) break;
    }
    for (const [n, a] of this.abschnitte) {
      a.gruppe.position.set(a.start.x - kx, 0, a.start.z - kz);
      a.detail(n - hier);
    }
  }
}
