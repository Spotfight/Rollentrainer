// 3D-Welt: hält Abschnitte rund um die Kamera bereit und zeichnet.
// Die Kamera bleibt immer nahe am Nullpunkt, die Welt zieht vorbei. So bleibt
// das Bild auch nach vielen Kilometern ruhig.

import * as T from '../lib/three.js';
import { Abschnitt, baueVorrat, bodenFarben, LAENGE } from './abschnitt.js';
import { baueFernland, baueSee, maleHimmel, SONNE } from './ferne.js';
import { FARBEN, Fahrer } from './fahrer.js';
import { Leben } from './leben.js';
import { DUNST, DUNST_MEHR, LICHT, NACHT, NASS, SCHNEE, ZEIT } from './formen.js';
import { stimmungWerte, ueberblende } from './stimmung.js';
import { Wetter } from './wetter.js';
import { lichtMaterial } from './wesen.js';
import { tunnelTiefe, unterDach } from './bauwerke.js';
import { gueltigeWelt, kursVon, WELTEN } from './welten.js';

const SICHT = 10;            // Abschnitte nach vorn
const KAMERA_ABSTAND = 4.0;   // hinter dem Fahrer
const KAMERA_HOEHE = 2.05;
const SPUR = 1.5;            // rechte Fahrspur
const WECHSEL_SEK = 25;      // so lange dauert der Übergang zur nächsten Stimmung
const SPUR_UEBERHOLEN = 0.7;
const MIN_BILD_MS = 14;      // höchstens ca. 60 Bilder pro Sekunde
const PRUEF_MS = 2500;       // so oft wird die Geschwindigkeit bewertet
const STUFEN = [1.5, 1.2, 1, 0.8, 0.65]; // Bildpunkte pro CSS-Punkt

export class Welt {
  /** quelle(): liefert { strecke, tempo, kadenz, welt, stimmung, farben, geist }. onZuLangsam: Gerät schafft es nicht. */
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
    this.himmelslicht = new T.HemisphereLight('#ffffff', '#ffffff', 1);
    this.sonne = new T.DirectionalLight('#ffffff', 1);
    this.sonne.position.copy(SONNE);
    this.szene.add(this.himmelslicht, this.sonne);
    this.wetter = new Wetter();
    this.szene.add(this.wetter.gruppe);

    this.vorrat = baueVorrat();
    this._zieheAn(this.quelle().farben);
    this.abschnitte = new Map();
    this.neigung = 0;
    this.spur = SPUR;
    this._wechsle(this.quelle().welt);
  }

  /** Figur in den gewählten Farben. */
  _zieheAn(farben) {
    if (this.fahrer) {
      this.szene.remove(this.fahrer.gruppe);
      this.fahrer.entsorge();
    }
    this.farben = farben;
    this.fahrer = new Fahrer(farben);
    this.szene.add(this.fahrer.gruppe);
  }

  /** Geist der besten Runde, halb durchsichtig neben oder vor dir. */
  _zeigeGeist(stand, dt, kx, kz) {
    const nah = stand && stand.abstand > -2.5 && stand.abstand < 220;
    if (nah && !this.geist) {
      const hell = Object.fromEntries(Object.keys(FARBEN).map((k) => [k, '#c4ecff']));
      this.geist = new Fahrer({ ...hell, hose: '#7fb6d8', band: '#7fb6d8', reifen: '#7fb6d8' }).alsGeist();
      this.szene.add(this.geist.gruppe);
      this._geistDeck = 0;
    }
    if (!this.geist) return;
    const { kurs } = this;
    if (stand) {
      // Sprung (neue Runde): neu einblenden statt über die Straße rutschen
      if (Math.abs(stand.abstand - (this._geistAb ?? 1e9)) > 15) { this._geistAb = stand.abstand; this._geistDeck = 0; }
      this._geistAb += (stand.abstand - this._geistAb) * Math.min(1, dt * 3);
    }
    this._geistDeck += ((nah ? 0.7 : 0) - this._geistDeck) * Math.min(1, dt * 3);
    const { gruppe, material } = this.geist;
    gruppe.visible = !!stand && this._geistDeck > 0.02;
    if (!gruppe.visible) return;
    material.opacity = this._geistDeck;
    const s = Math.max(0, this.s + this._geistAb);
    const r = kurs.richtung(s);
    const ort = kurs.lage(s);
    const spur = SPUR - 1.5;
    gruppe.position.set(ort.x + Math.cos(r) * spur - kx, kurs.hoehe(s) + 0.02, ort.z + Math.sin(r) * spur - kz);
    gruppe.rotation.set(Math.atan(kurs.steigung(s) / 100), -r, 0, 'YXZ');
    const kurve = (kurs.richtung(s + 4) - kurs.richtung(s - 4)) / 8;
    this.geist.bewege(dt, stand.tempo, stand.tempo > 0.5 ? 85 : 0, -Math.atan((stand.tempo ** 2 * kurve) / 9.81));
  }

  /** Neue Tageszeit und neues Wetter, sofort oder als langer Übergang. */
  _stimme(name, sofort) {
    this.stimmung = name;
    const { himmel, werte } = stimmungWerte(this.ort.welt, name);
    const maler = maleHimmel(himmel);
    if (!sofort) {
      this._maler = { maler, werte }; // in kleinen Stücken, siehe _blende
      return;
    }
    this._maler = null;
    let r;
    do r = maler.next(); while (!r.done);
    this._zeigeHimmel(r.value, werte, true);
  }

  _zeigeHimmel(neu, werte, sofort) {
    this._himmelWeg(this.himmelAlt);
    this.himmelAlt = null;
    if (sofort) this._himmelWeg(this.himmel);
    else {
      this.himmelAlt = this.himmel;
      this.himmelAlt.renderOrder = -11;
      this.himmelAlt.material.opacity = 1;
    }
    this.himmel = neu;
    this.szene.add(this.himmel);
    this._von = sofort ? werte : this.werte;
    this._nach = werte;
    this._anteil = sofort ? 1 : 0;
    this._setzeWerte(sofort ? werte : this.werte);
    this.himmel.material.opacity = this._anteil;
  }

  _himmelWeg(h) {
    if (!h) return;
    this.szene.remove(h);
    h.geometry.dispose();
    h.material.map.dispose();
    h.material.dispose();
  }

  _blende(dt) {
    if (this._maler) {
      const r = this._maler.maler.next();
      if (!r.done) return;
      const { werte } = this._maler;
      this._maler = null;
      this._zeigeHimmel(r.value, werte, false);
    }
    if (this._anteil >= 1) return;
    this._anteil = Math.min(1, this._anteil + dt / WECHSEL_SEK);
    this.himmel.material.opacity = this._anteil;
    this._setzeWerte(ueberblende(this._von, this._nach, this._anteil));
    if (this._anteil < 1) return;
    this._himmelWeg(this.himmelAlt);
    this.himmelAlt = null;
  }

  _setzeWerte(w) {
    this.werte = w;
    const farbe = (ziel, [r, g, b]) => ziel.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace);
    farbe(this.sonne.color, w.sonne);
    this.sonne.intensity = w.sonnenKraft;
    farbe(this.himmelslicht.color, w.oben);
    farbe(this.himmelslicht.groundColor, w.unten);
    this.himmelslicht.intensity = w.kraft;
    farbe(DUNST.value, w.dunst);
    this.szene.fog.color.copy(DUNST.value);
    this.szene.fog.near = w.nah;
    this.szene.fog.far = Math.min(w.fern, SICHT * LAENGE);
    LICHT.value.setRGB(...w.licht);
    DUNST_MEHR.value = w.dunstMehr;
    SCHNEE.value = w.schnee;
    NASS.value = w.nass;
    NACHT.value = w.nacht;
    const schein = lichtMaterial();
    schein.visible = w.nacht > 0.02;
    schein.opacity = w.nacht * 0.75;
    this.vorrat.fleck.opacity = 0.8 * w.schatten;
    if (this.see) this.see.material.uniforms.glitzern.value = w.schatten;
    this.leben.trueb = w.dunstMehr > 0.4;
  }

  /** Andere Welt: Altes freigeben, Himmel, Fernland und Wasser neu bauen. */
  _wechsle(wunsch) {
    const id = gueltigeWelt(wunsch);
    for (const a of this.abschnitte.values()) {
      this.szene.remove(a.gruppe);
      a.entsorge();
    }
    this.abschnitte.clear();
    for (const teil of [this.fernland, this.see]) {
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
    this.fernland = baueFernland(welt, this.kurs);
    this.see = welt.wasser ? baueSee(welt) : null;
    this.szene.add(this.fernland);
    if (this.see) this.szene.add(this.see);
    this.leben = new Leben(this.ort);
    this.szene.add(this.leben.gruppe);
    this._stimme(this.quelle().stimmung, true);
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
    const { strecke, tempo, kadenz, welt, stimmung, farben, geist } = this.quelle();
    if (welt !== this.wunsch) this._wechsle(welt);
    if (farben !== this.farben) this._zieheAn(farben);
    // Vor dem Losfahren gleich, unterwegs fließend
    if (stimmung !== this.stimmung) this._stimme(stimmung, strecke < 5 || Math.abs(strecke - this.s) > 60);
    this._blende(dt);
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
    this._zeigeGeist(geist, dt, kx, kz);
    this.leben.gruppe.position.set(-kx, 0, -kz);
    this._dach = (this._dach ?? 1) + ((unterDach(this.ort, s) ? 0 : 1) - (this._dach ?? 1)) * Math.min(1, dt * 5);
    this.wetter.bewege(this.werte, kx, kz, this._dach);

    this.fernland.position.set(kurs.mitte.x - kx, 0, kurs.mitte.z - kz);
    if (this.see) {
      const u = this.see.material.uniforms;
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
