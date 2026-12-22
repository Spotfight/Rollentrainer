// Alles, was sich von selbst bewegt: andere Radler, Gegenverkehr, Jogger,
// Tiere am Weg, Vögel, Boote, Ballone. Rein optisch – ohne Einfluss auf Training
// und Messwerte. Orte sind Weltorte; welt.js verschiebt die Gruppe zur Kamera.

import * as T from '../lib/three.js';
import { Fahrer, TEAMS } from './fahrer.js';
import { gelaende } from './abschnitt.js';
import { fernHoehe } from './ferne.js';
import { gesperrt, SEE_HOEHE } from './bauwerke.js';
import { abschnittBei } from './welten.js';
import { stab, verschmelze } from './formen.js';
import { ballon, dampfer, delfin, FALTER, fahrzeug, FERN, gleitschirm, gondel, Laeufer, Schwarm, segelboot, Tier, windrad } from './wesen.js';

const zufall = (a, b) => a + Math.random() * (b - a);
const eins = (liste) => liste[Math.floor(Math.random() * liste.length)];
const HALBE_STRASSE = 3.6;

export class Leben {
  constructor(ort) {
    this.ort = ort;
    this.gruppe = new T.Group();
    this.zeit = 0;
    this.trueb = false;      // Nebel/Regen: Großes in der Ferne ausblenden
    this.sparsam = false;    // auf langsamen Geräten weniger los
    this.ausweichen = false; // true: Der eigene Fahrer schert zum Überholen aus
    this.begegnungen = [];
    this._eigene = [];
    this._naechste = null;
    this._letztesTier = '';
    this._verkehr();
    this._ferne();
    this._voegel();
  }

  _dazu(objekt) {
    this.gruppe.add(objekt);
    return objekt;
  }

  /** Setzt ein Objekt an die Straße. dreh = Drehung gegen die Fahrtrichtung. */
  _stelle(objekt, s, q, dreh = 0, hoch = 0) {
    const { kurs } = this.ort;
    const m = kurs.lage(s);
    const r = kurs.richtung(s);
    const y = Math.abs(q) <= HALBE_STRASSE ? kurs.hoehe(s) + 0.02 : gelaende(this.ort, ((s % kurs.laenge) + kurs.laenge) % kurs.laenge, q);
    objekt.position.set(m.x + Math.cos(r) * q, y + hoch, m.z + Math.sin(r) * q);
    objekt.rotation.y = -r - dreh;
  }

  _ortBei(s, q, y) {
    const m = this.ort.kurs.lage(s);
    const r = this.ort.kurs.richtung(s);
    return new T.Vector3(m.x + Math.cos(r) * q, y, m.z + Math.sin(r) * q);
  }

  // ---------- Verkehr ----------
  _verkehr() {
    const teams = [...TEAMS].sort(() => Math.random() - 0.5);
    const radler = (n) => {
      const f = new Fahrer(teams[n]);
      this._dazu(f.gruppe);
      return { objekt: f.gruppe, bewege: (dt, v) => f.bewege(dt, Math.abs(v), 58 + Math.abs(v) * 4, 0) };
    };
    const laeufer = () => {
      const l = new Laeufer();
      this._dazu(l.gruppe);
      const hund = Math.random() < 0.45 ? new Tier('hund') : null;
      if (hund) {
        hund.gruppe.position.set(0.62, 0, -0.5);
        l.gruppe.add(hund.gruppe);
      }
      return { objekt: l.gruppe, bewege: (dt, v) => { l.bewege(dt, Math.abs(v)); hund?.bewege(dt, Math.abs(v)); } };
    };
    // art, Abstand zum Start, Spur
    this.verkehr = [
      { art: 'langsam', bau: () => radler(0), d: 45, q: 2.45 },
      { art: 'langsam', bau: () => radler(1), d: 190, q: 2.6 },
      { art: 'schnell', bau: () => radler(2), d: -25, q: -0.45, warte: 12 },
      { art: 'schnell', bau: () => radler(3), d: -29, q: -0.25, warte: 12 },
      { art: 'gegen', bau: () => radler(4), d: 170, q: -1.6 },
      { art: 'laeufer', bau: () => laeufer(), d: 75, q: -2.9 },
      { art: 'laeufer', bau: () => laeufer(), d: 150, q: -2.95 },
      { art: 'laeufer', bau: () => laeufer(), d: 260, q: -2.9 },
    ];
    this._gegenNr = 0;
    for (const v of this.verkehr) v.v = this._tempo(v.art, 7);
    this.verkehr[3].v = this.verkehr[2].v;
  }

  _tempo(art, meins) {
    if (art === 'langsam') return Math.max(2.8, meins * zufall(0.66, 0.84));
    if (art === 'schnell') return Math.max(6.5, meins + zufall(1.3, 2.4));
    if (art === 'gegen') return -zufall(6.5, 9);
    return eins([2.7, 3.0, -2.6, -2.9, 1.35, -1.3]);
  }

  /** Neues Gegenüber: mal Radler, mal ein Fahrzeug der Gegend. */
  _neuesGegen(v) {
    const liste = this.ort.welt.verkehr;
    const art = liste[++this._gegenNr % liste.length];
    if (v.objekt !== v.radler) {
      this.gruppe.remove(v.objekt);
      v.objekt.children[0].geometry.dispose();
    }
    if (art === 'radler') {
      Object.assign(v, { objekt: v.radler, bewege: v.radlerBewege, v: this._tempo('gegen'), q: -1.6 });
    } else {
      v.objekt = this._dazu(fahrzeug(art));
      v.bewege = () => {};
      v.v = art === 'traktor' ? -5.5 : -zufall(9, 12);
      v.q = art === 'vespa' ? -1.5 : -1.65;
    }
    v.radler.visible = art === 'radler';
  }

  _bewegeVerkehr(dt, s, tempo) {
    let eng = false;
    let gebaut = false;
    for (const [i, v] of this.verkehr.entries()) {
      if (!v.objekt) {
        // Einer pro Bild, damit der Start nicht stockt
        if (gebaut) continue;
        gebaut = true;
        Object.assign(v, v.bau());
        v.radler = v.objekt;
        v.radlerBewege = v.bewege;
      }
      const partner = v.art === 'schnell' && i === 3 ? this.verkehr[2] : null;
      if (v.warte > 0 && !partner) {
        v.warte -= dt;
        v.d = -24;
      } else v.d += (v.v - tempo) * dt;
      if (partner) v.d = partner.d - 3.4;
      const weg = v.art === 'schnell' ? v.d > 230 || v.d < -60 : v.d < -16 || v.d > 420;
      if (weg && !partner) {
        v.v = this._tempo(v.art, tempo);
        if (v.art === 'schnell') {
          v.d = -24;
          v.warte = zufall(25, 70);
          this.verkehr[3].v = v.v;
        } else v.d = v.art === 'gegen' ? zufall(300, 400) : zufall(130, 300);
        if (v.art === 'gegen') this._neuesGegen(v);
        // Nicht in einen anderen auf derselben Spur setzen
        while (this.verkehr.some((o) => o !== v && o.art === v.art && Math.abs(o.d - v.d) < 14)) v.d += 16;
      }
      const sichtbar = v.d > -12 && v.d < 330 && !(this.sparsam && (i === 1 || i === 3 || i === 7));
      v.objekt.visible = sichtbar;
      if (!sichtbar) continue;
      if (v.art === 'langsam' && v.d > -3.5 && v.d < 16 && v.v < tempo) eng = true;
      const stelle = s + v.d;
      this._stelle(v.objekt, stelle, v.q, v.v < 0 ? Math.PI : 0);
      v.objekt.rotation.order = 'YXZ';
      v.objekt.rotation.x = Math.atan(this.ort.kurs.steigung(stelle) / 100) * Math.sign(v.v);
      if (v.d < 160) v.bewege(dt, v.v);
    }
    this.ausweichen = eng;
  }

  // ---------- Begegnungen mit Tieren ----------
  _neueBegegnung(s) {
    const { kurs, id, welt } = this.ort;
    const stelle = s + zufall(90, 130);
    const l = ((stelle % kurs.laenge) + kurs.laenge) % kurs.laenge;
    const auswahl = abschnittBei(id, l).tiere ?? [];
    let art = eins(auswahl);
    if (art === this._letztesTier && auswahl.length > 1) art = eins(auswahl);
    const amWasser = art === 'delfine';
    if (!art || (!amWasser && (gesperrt(welt, l, 5) || gesperrt(welt, l + 15, 5)))) return;
    this._letztesTier = art;
    const b = this[`_${art}`]?.(stelle) ?? this._einzelnes(art, stelle);
    this.begegnungen.push(b);
  }

  _tiere(arten) {
    return arten.map((a) => { const t = new Tier(a); this._dazu(t.gruppe); return t; });
  }

  _weg(tiere) { tiere.forEach((t) => this.gruppe.remove(t.gruppe)); }

  /** Reh, Hirsch, Ziegen: stehen da, schauen und springen dann davon. */
  _scheu(arten, s0, qVon, ab, flucht) {
    const tiere = this._tiere(arten);
    const lage = tiere.map((_, i) => ({ s: s0 + i * zufall(2, 4), q: qVon + zufall(0, 5), dreh: zufall(-2.6, -0.4), v: 0 }));
    let flieht = false;
    return {
      ende: s0 + 12,
      schritt: (dt, s) => {
        if (s0 - s < ab) flieht = true;
        tiere.forEach((t, i) => {
          const o = lage[i];
          if (flieht) {
            o.v = Math.min(flucht, o.v + dt * 9);
            o.dreh += (1.25 - o.dreh) * Math.min(1, dt * 5);
            o.q += Math.sin(o.dreh) * o.v * dt;
            o.s += Math.cos(o.dreh) * o.v * dt;
          }
          this._stelle(t.gruppe, o.s, o.q, o.dreh);
          t.bewege(dt, o.v, true);
          t.gruppe.visible = o.q < 85;
        });
      },
      weg: () => this._weg(tiere),
    };
  }

  _reh(s) { return this._scheu(eins([['reh', 'reh'], ['reh', 'reh', 'reh'], ['reh']]), s, 7.5, 27, 10); }
  _hirsch(s) { return this._scheu(eins([['hirsch'], ['hirsch', 'reh']]), s, 8.5, 24, 9); }
  _ziegen(s) { return this._scheu(['ziege', 'ziege', 'ziege'], s, 6.5, 14, 4); }

  /** Läuft vor dir über die Straße, einzeln oder als ganze Familie. */
  _quert(arten, s0, ab, v, springt, abstand = 1) {
    const tiere = this._tiere(arten);
    const seite = this.ort.welt.wasser ? 1 : eins([-1, 1]);
    const lage = arten.map((_, i) => ({ q: seite * (6 + i * abstand), s: s0 + zufall(-0.4, 0.4) }));
    let los = false;
    return {
      ende: s0 + 10,
      schritt: (dt, s, tempo) => {
        if (s0 - s < ab + tempo * 1.2) los = true;
        tiere.forEach((t, i) => {
          if (los) lage[i].q -= seite * v * dt;
          this._stelle(t.gruppe, lage[i].s, lage[i].q, -seite * Math.PI / 2);
          t.bewege(dt, los ? v : 0, springt);
          t.gruppe.visible = Math.abs(lage[i].q) < 26;
        });
      },
      weg: () => this._weg(tiere),
    };
  }

  _hase(s) { return this._quert(['hase'], s, 16, 7.5, true); }
  _eichhorn(s) { return this._quert(['eichhorn'], s, 12, 5, true); }
  _fuchs(s) { return this._quert(['fuchs'], s, 28, 4, false); }
  _wildschweine(s) { return this._quert(['wildschwein', 'frischling', 'frischling', 'frischling', 'frischling'], s, 38, 4.2, false, 1.25); }
  _schildkroete(s) { return this._quert(['schildkroete'], s, 70, 0.22, false); }

  _einzelnes(art, s) { return this._quert([art], s, 20, 3, false); }

  /** Katze und Hund trotten am Rand entlang. */
  _trottet(art, s0, v) {
    const [t] = this._tiere([art]);
    const q = eins([-1, 1]) * zufall(4.1, 4.8);
    let l = s0;
    return {
      ende: s0 + 25,
      schritt: (dt) => { l += v * dt; this._stelle(t.gruppe, l, q); t.bewege(dt, Math.abs(v)); },
      weg: () => this._weg([t]),
    };
  }

  _katze(s) { return this._trottet('katze', s, 0.7); }
  _hundefrei(s) { return this._trottet('hund', s, 1.6); }

  /** Murmeltiere machen Männchen und verschwinden im Bau. */
  _murmeltier(s0) {
    const tiere = this._tiere(['murmeltier', 'murmeltier', 'murmeltier']);
    const lage = tiere.map((_, i) => ({ s: s0 + i * 3.5, q: zufall(5, 7.5), tief: 0, ab: zufall(9, 18) }));
    return {
      ende: s0 + 14,
      schritt: (dt, s) => tiere.forEach((t, i) => {
        const o = lage[i];
        if (o.s - s < o.ab) o.tief = Math.min(1, o.tief + dt * 2.4);
        this._stelle(t.gruppe, o.s, o.q, -0.6 - i * 0.7, -o.tief * 0.75);
        t.innen.rotation.x = 1.15;
        t.innen.position.set(0, 0.12, -0.12);
        t.gruppe.visible = o.tief < 1;
      }),
      weg: () => this._weg(tiere),
    };
  }

  /** Pferde galoppieren eine Weile neben dir her. */
  _pferde(s0) {
    const tiere = this._tiere(['pferd', 'schimmel', 'pferd']);
    const lage = [0, 1, 2].map((i) => ({ d: -i * 2.6, q: 10 + i * 2.2 }));
    let zeit = 0;
    let l = s0;
    return {
      ende: Infinity,
      fertig: false,
      schritt(dt, s, tempo) {
        const dabei = l - s < 22;
        if (dabei) zeit += dt;
        const v = !dabei ? 0 : zeit < 14 ? Math.max(6, tempo + (l - s < 9 ? 1 : -0.3)) : Math.max(0, 6 - (zeit - 14) * 2);
        l += v * dt;
        const zeichne = this.leben;
        tiere.forEach((t, i) => {
          zeichne._stelle(t.gruppe, l + lage[i].d, lage[i].q + Math.sin(zeit * 0.6 + i) * 0.4);
          t.bewege(dt, v, v > 4);
        });
        if (l - s < -14) this.fertig = true;
      },
      leben: this,
      weg: () => this._weg(tiere),
    };
  }

  /** Vögel sitzen auf der Straße und fliegen auf, wenn du kommst. */
  _auffliegen(s0, farbe, spitze, groesse) {
    const n = 12;
    const schwarm = new Schwarm(n, { farbe, spitze, tempo: 15 });
    this._dazu(schwarm.netz);
    schwarm.weite.value = 0.03;
    const { kurs } = this.ort;
    const voegel = Array.from({ length: n }, () => {
      const s = s0 + zufall(-4, 4);
      const q = zufall(-2.8, 3);
      return { ort: this._ortBei(s, q, kurs.hoehe(s) + 0.13), richtung: zufall(0, 6.3), warte: zufall(0, 0.5), v: new T.Vector3() };
    });
    let auf = false;
    return {
      ende: s0 + 40,
      schritt: (dt, s, tempo) => {
        if (s0 - s < 9 + tempo * 1.3) auf = true;
        if (auf) schwarm.weite.value = Math.min(0.85, schwarm.weite.value + dt * 3);
        const vorn = kurs.richtung(s0);
        voegel.forEach((o, i) => {
          if (auf && (o.warte -= dt) < 0) {
            if (!o.v.lengthSq()) {
              const w = vorn + zufall(-1.1, 1.1);
              o.v.set(Math.sin(w) * zufall(6, 9), zufall(2.6, 4.6), -Math.cos(w) * zufall(6, 9));
              o.richtung = w;
            }
            o.ort.addScaledVector(o.v, dt);
          }
          schwarm.setze(i, o.ort, o.richtung, groesse);
        });
      },
      weg: () => { this.gruppe.remove(schwarm.netz); schwarm.entsorge(); },
    };
  }

  _moewen(s) { return this._auffliegen(s, '#ffffff', '#5a6066', 0.8); }
  _tauben(s) { return this._auffliegen(s, '#8f98a6', '#4c5563', 0.65); }

  _falter(s0) {
    const schwaerme = FALTER.slice(0, 3).map((f) => new Schwarm(5, { farbe: f, falter: true, tempo: 21, spann: 0.1 }));
    schwaerme.forEach((w) => { w.weite.value = 1; this._dazu(w.netz); });
    return {
      ende: s0 + 10,
      schritt: () => schwaerme.forEach((w, k) => {
        for (let i = 0; i < 5; i++) {
          const p = this.zeit * 0.9 + i * 2.1 + k * 4;
          const s = s0 + i * 1.6 + k * 2 + Math.sin(p * 0.7) * 1.6;
          const q = 3.6 + (i % 3) + Math.cos(p) * 1.2;
          w.setze(i, this._ortBei(s, q, this.ort.kurs.hoehe(s) + 1.1 + Math.sin(p * 1.7) * 0.5), p, 1.3);
        }
      }),
      weg: () => schwaerme.forEach((w) => { this.gruppe.remove(w.netz); w.entsorge(); }),
    };
  }

  /** Delfine springen neben der Küstenstraße. */
  _delfine(s0) {
    const tiere = [0, 1, 2].map(() => this._dazu(delfin()));
    let l = s0 - 20;
    return {
      ende: s0 + 60,
      schritt: (dt, s, tempo) => {
        l += Math.max(4, tempo * 0.9) * dt;
        tiere.forEach((t, i) => {
          const p = ((this.zeit * 0.42 + i * 0.27) % 1) * 2 - 0.5; // 0–1 = über Wasser
          const y = SEE_HOEHE + 11 * p * (1 - p) - 0.6;
          this._stelle(t, l + i * 4, -64 - i * 5);
          t.position.y = y;
          t.rotation.order = 'YXZ';
          t.rotation.x = (0.5 - p) * 1.9;
          t.visible = y > SEE_HOEHE - 1.8;
        });
      },
      weg: () => tiere.forEach((t) => { this.gruppe.remove(t); t.geometry.dispose(); }),
    };
  }

  // ---------- Vögel am Himmel ----------
  _voegel() {
    const w = this.ort.welt.voegel;
    this.schwarm = new Schwarm(w.anzahl, w);
    this.schwarm.weite.value = w.tempo < 5 ? 0.22 : 0.6;
    this._dazu(this.schwarm.netz);
    this._schwarmS = null;
  }

  _bewegeVoegel(dt, s) {
    const w = this.ort.welt.voegel;
    // Kreist um einen Punkt, der gemächlich mitzieht
    this._schwarmS ??= s + 90;
    this._schwarmS += (s + 90 - this._schwarmS) * Math.min(1, dt * 0.12);
    const mitte = this._ortBei(this._schwarmS, -12, this.ort.kurs.hoehe(s) + 20);
    const o = new T.Vector3();
    for (let i = 0; i < w.anzahl; i++) {
      const kreis = 24 + (i % 4) * 7;
      const p = this.zeit * (7 / kreis) + i * 0.42;
      o.set(mitte.x + Math.sin(p) * kreis * 1.5, mitte.y + Math.sin(p * 0.7 + i) * 4 + (i % 3) * 2.5, mitte.z + Math.cos(p) * kreis);
      this.schwarm.setze(i, o, Math.atan2(Math.cos(p) * 1.5, Math.sin(p)), w.groesse, -0.35);
    }
  }

  // ---------- Großes in der Ferne ----------
  _ferne() {
    const { welt, kurs, id } = this.ort;
    this.ferne = []; // Funktionen, die jedes Bild laufen
    const eigen = (o) => { this._eigene.push(o); return this._dazu(o); };
    if (welt.wasser) {
      const farben = ['#d8382c', '#2f7fb5', '#f2b21c', '#2fa36b', '#ffffff', '#ec7fa8', '#7a4fb0'];
      farben.forEach((f, i) => {
        const b = eigen(segelboot(f));
        const s0 = (i / farben.length) * kurs.laenge + 150;
        const q = -(130 + (i % 3) * 75);
        this.ferne.push((zeit) => {
          this._stelle(b, s0 + zeit * (1.2 + (i % 3) * 0.4), q, Math.sin(zeit * 0.05 + i) * 0.3);
          b.position.y = SEE_HOEHE + 0.1 + Math.sin(zeit * 0.9 + i) * 0.12;
          b.rotation.z = 0.12 + Math.sin(zeit * 0.7 + i) * 0.04;
        });
      });
      const schiff = eigen(dampfer());
      this.ferne.push((zeit) => {
        this._stelle(schiff, 700 - zeit * 3.2, id === 'kueste' ? -420 : -300, Math.PI);
        schiff.position.y = SEE_HOEHE + 0.3;
      });
    }
    if (id === 'alpensee') {
      this._seilbahn(eigen, 4250);
      [['#f08a3c', 3950, 260, 150], ['#38c6d9', 4300, 200, 120], ['#e2493f', 900, 240, 170]].forEach(([f, s, q, h], i) => {
        const g = eigen(gleitschirm(f));
        const m = this._ortBei(s, q * 0.6, h);
        this.ferne.push((zeit) => {
          const p = zeit * 0.16 + i * 2;
          g.position.set(m.x + Math.sin(p) * 60, m.y + Math.sin(p * 0.4) * 18, m.z + Math.cos(p) * 60);
          g.rotation.set(0, -Math.atan2(Math.cos(p), Math.sin(p)), -0.3, 'YXZ');
        });
      });
    }
    if (id === 'toskana') {
      const muster = [['#d8382c', '#f2c230'], ['#2f7fb5', '#ffffff'], ['#7a4fb0', '#ec7fa8', '#f2c230'], ['#2fa36b', '#ffffff', '#d8382c'], ['#f08a3c', '#fff3d0']];
      muster.forEach((m, i) => {
        const b = eigen(ballon(m));
        const ort = this._ortBei(420 + i * 1520, (i % 2 ? 150 : -170), kurs.hoehe(420 + i * 1520) + 32 + (i % 3) * 24);
        this.ferne.push((zeit) => b.position.set(ort.x + Math.sin(zeit * 0.02 + i) * 35, ort.y + Math.sin(zeit * 0.11 + i * 2) * 5, ort.z + Math.cos(zeit * 0.017 + i) * 35));
      });
      for (let i = 0; i < 6; i++) {
        const w = eigen(windrad());
        const p = this._ortBei(2300 + i * 130, 560 + (i % 2) * 90, 0);
        w.position.set(p.x, fernHoehe(welt, kurs, p.x, p.z), p.z);
        w.rotation.y = 0.9;
        this.ferne.push((zeit) => { w.rotor.rotation.z = zeit * 0.9 + i; });
      }
    }
  }

  _seilbahn(eigen, s) {
    const { welt, kurs } = this.ort;
    const punkte = [70, 230, 430, 640, 860].map((q, i) => {
      const p = this._ortBei(s, q, 0);
      const boden = q < 190 ? gelaende(this.ort, s, q) : fernHoehe(welt, kurs, p.x, p.z);
      return { x: p.x, boden, y: boden + (i === 0 || i === 4 ? 9 : 26), z: p.z };
    });
    const teile = [];
    punkte.forEach((p, i) => {
      if (i === 0 || i === 4) {
        teile.push({ geo: new T.BoxGeometry(12, 9, 12).translate(p.x, p.boden + 3, p.z), unten: '#d9d4c8', oben: '#8a6040' }, { geo: new T.ConeGeometry(10, 4.5, 4).rotateY(Math.PI / 4).translate(p.x, p.boden + 9.6, p.z), unten: '#5a4236' });
      } else teile.push({ geo: stab([p.x, p.boden - 6, p.z], [p.x, p.y, p.z], 1.1, 0.6), unten: '#8f979c' });
      const n = punkte[i + 1];
      if (n) for (const x of [-3, 3]) teile.push({ geo: stab([p.x + x, p.y, p.z], [n.x + x, n.y, n.z], 0.14, 0.14, 4), unten: '#2c3338' });
    });
    eigen(new T.Mesh(verschmelze(teile), FERN));
    [0, 1].forEach((k) => {
      const g = eigen(gondel());
      this.ferne.push((zeit) => {
        const t = (0.5 - 0.5 * Math.cos(zeit * 0.025 + k * Math.PI)) * 3.98 + 0.01; // zwei Kabinen im Gegenverkehr
        const [a, b] = [punkte[Math.floor(t)], punkte[Math.floor(t) + 1]];
        const f = t % 1;
        g.position.set(a.x + (b.x - a.x) * f + (k ? 3 : -3), a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
      });
    });
  }

  /** Ein Bild weiter. s = Strecke des Fahrers, tempo in m/s. */
  bewege(dt, s, tempo) {
    // Nach einem Sprung (z. B. fortgesetzte Fahrt) alte Begegnungen vergessen
    if (this._s !== undefined && Math.abs(s - this._s) > 50) {
      this.begegnungen.forEach((b) => b.weg());
      this.begegnungen = [];
      this._naechste = null;
      this._schwarmS = null;
    }
    this._s = s;
    this.zeit += dt;
    this._bewegeVerkehr(dt, s, tempo);
    this._bewegeVoegel(dt, s);
    this._eigene.forEach((o) => { o.visible = !this.trueb; });
    if (!this.trueb) this.ferne.forEach((f) => f(this.zeit));
    this._naechste ??= s + 15;
    if (s >= this._naechste && this.begegnungen.length < 3) {
      this._naechste = s + zufall(140, 300);
      this._neueBegegnung(s);
    }
    this.begegnungen = this.begegnungen.filter((b) => {
      b.schritt(dt, s, tempo);
      if (s <= b.ende && !b.fertig) return true;
      b.weg();
      return false;
    });
  }

  entsorge() {
    this.begegnungen.forEach((b) => b.weg());
    this.schwarm.entsorge();
    this._eigene.forEach((o) => o.traverse((n) => n.geometry?.dispose()));
    this.verkehr.forEach((v) => [v.objekt, v.radler].forEach((o) => o?.traverse((n) => { if (n.geometry?.attributes.color) n.geometry.dispose(); })));
  }
}
