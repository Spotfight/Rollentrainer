// Ein 100-m-Stück Landschaft: Gelände, Straße, Bäume, Büsche, Leitpfosten, Hütten.
// Wird aus der Nummer berechnet und nach dem Vorbeifahren wieder gelöscht.

import * as T from '../lib/three.js';
import { hoeheBei, lageBei, richtungBei } from './strecke.js';
import { rauschen, stufe, wuerfel, wolkig } from './zufall.js';
import { SEE_HOEHE } from './ferne.js';

export const LAENGE = 100;
const SCHRITT = 5;
const HALBE_STRASSE = 3.2;

// Seitliche Stützstellen des Geländes (links negativ = Seeseite)
const QUER = [-130, -95, -75, -60, -48, -38, -29, -21, -14, -9, -5.5, -3.8, 3.8, 5.5, 9, 14, 21, 30, 42, 58, 80, 110, 150, 200];

/** Geländehöhe neben der Straße. */
export function gelaende(s, quer) {
  const strasse = hoeheBei(s);
  const a = Math.abs(quer);
  const uneben = (wolkig(s / 23, quer / 23 + 50, 3) - 0.5) * 2.6 * stufe(4, 22, a);
  if (quer < 0) {
    const ufer = 34 + 34 * rauschen(s / 170, 3);
    const hang = stufe(5, ufer * 1.35, a);
    return strasse * (1 - hang) + (SEE_HOEHE - 2.5) * hang + uneben * (1 - hang * 0.7) - 0.06;
  }
  const huegel = stufe(10, 210, a) * (22 + 46 * rauschen(s / 240, 8));
  return strasse + huegel + uneben - 0.06;
}

/** Dichte des Waldes 0–1 an einer Stelle. */
function walddichte(s, quer) {
  const n = wolkig(s / 130 + 20, quer / 90 + 20, 3);
  return quer > 0
    ? stufe(0.36, 0.56, n + stufe(20, 110, quer) * 0.25) * stufe(9, 20, quer)
    : stufe(0.52, 0.66, n) * stufe(9, 14, -quer) * 0.7;
}

/** Fügt Körper zu einem zusammen; farben: je Körper [unten, oben]. */
function verschmelze(teile) {
  const orte = [];
  const normalen = [];
  const farben = [];
  for (const { geo, unten, oben } of teile) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals(); // ohne Index: jede Fläche einzeln, also kantig
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const u = new T.Color(unten);
    const o = new T.Color(oben);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      orte.push(p.getX(i), p.getY(i), p.getZ(i));
      normalen.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
      const c = u.clone().lerp(o, (p.getY(i) - min.y) / (max.y - min.y || 1));
      farben.push(c.r, c.g, c.b);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(orte, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normalen, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(farben, 3));
  return g;
}

function kegel(r, h, y, ecken = 7) {
  const g = new T.ConeGeometry(r, h, ecken, 1, true);
  g.rotateY(y);
  g.translate(0, y + h / 2, 0);
  return g;
}

function strassenBild() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#63686c';
  ctx.fillRect(0, 0, 256, 512);
  const z = wuerfel(7);
  for (let i = 0; i < 9000; i++) {
    const h = 70 + z() * 70;
    ctx.fillStyle = `rgba(${h},${h + 3},${h + 6},0.35)`;
    ctx.fillRect(z() * 256, z() * 512, 1 + z() * 2, 1 + z() * 2);
  }
  // Fahrspuren etwas dunkler
  ctx.fillStyle = 'rgba(40,44,48,0.05)';
  [44, 92, 148, 196].forEach((x) => ctx.fillRect(x, 0, 18, 512));
  ctx.fillStyle = '#e9ebe8';
  ctx.fillRect(12, 0, 6, 512);
  ctx.fillRect(238, 0, 6, 512);
  ctx.fillRect(125, 0, 6, 190); // Mittelstreifen, gestrichelt
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** Was sich alle Abschnitte teilen (nur einmal gebaut). */
export function baueVorrat() {
  return {
    boden: new T.MeshLambertMaterial({ vertexColors: true }),
    strasse: new T.MeshLambertMaterial({ map: strassenBild() }),
    ding: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    tanne: verschmelze([
      { geo: new T.CylinderGeometry(0.16, 0.24, 1.6, 5, 1, true).translate(0, 0.6, 0), unten: '#4a3a2c', oben: '#5b4836' },
      { geo: kegel(2.1, 3.4, 1.0), unten: '#1f3f30', oben: '#3a6a48' },
      { geo: kegel(1.65, 3.0, 2.9), unten: '#264a36', oben: '#437650' },
      { geo: kegel(1.1, 2.8, 4.7), unten: '#2d553c', oben: '#5a8d5c' },
    ]),
    laubbaum: verschmelze([
      { geo: new T.CylinderGeometry(0.14, 0.22, 2.4, 5, 1, true).translate(0, 1.1, 0), unten: '#5a4a3a', oben: '#6d5a46' },
      { geo: new T.IcosahedronGeometry(1.7, 1).scale(1, 0.95, 1).translate(0, 3.6, 0), unten: '#4a7038', oben: '#97b75a' },
      { geo: new T.IcosahedronGeometry(1.1, 0).translate(1.0, 2.9, 0.4), unten: '#4a7038', oben: '#86a850' },
    ]),
    busch: verschmelze([
      { geo: new T.IcosahedronGeometry(0.6, 0).scale(1.2, 0.8, 1).translate(0, 0.3, 0), unten: '#3f6034', oben: '#8bab55' },
    ]),
    halm: verschmelze([0, 1, 2, 3, 4].map((i) => ({
      geo: new T.ConeGeometry(0.014, 0.3, 3, 1, true).translate(0, 0.14, 0).rotateZ((2 - i) * 0.22).rotateY(i * 1.3).translate((i - 2) * 0.03, 0, (i % 2) * 0.05),
      unten: '#6d8f42', oben: '#d3dc8c',
    }))),
    stein: verschmelze([
      { geo: new T.IcosahedronGeometry(0.6, 0).scale(1.2, 0.65, 0.9), unten: '#6f7678', oben: '#b4b8b4' },
    ]),
    pfosten: verschmelze([
      { geo: new T.BoxGeometry(0.12, 0.72, 0.1).translate(0, 0.36, 0), unten: '#f1f2ee', oben: '#f1f2ee' },
      { geo: new T.BoxGeometry(0.13, 0.17, 0.11).translate(0, 0.8, 0), unten: '#23282c', oben: '#23282c' },
      { geo: new T.BoxGeometry(0.12, 0.1, 0.1).translate(0, 0.93, 0), unten: '#f1f2ee', oben: '#f1f2ee' },
    ]),
    huette: verschmelze([
      { geo: new T.BoxGeometry(7, 2, 5.5).translate(0, 0.8, 0), unten: '#d9d4c8', oben: '#ece7db' },
      { geo: new T.BoxGeometry(7, 2.2, 5.5).translate(0, 2.9, 0), unten: '#6d4a30', oben: '#8a6040' },
      { geo: new T.ConeGeometry(5.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.92).translate(0, 5.2, 0), unten: '#5a4236', oben: '#7a5a48' },
      { geo: new T.BoxGeometry(1, 1, 0.1).translate(-1.8, 2.9, 2.8), unten: '#f3e3b0', oben: '#f3e3b0' },
      { geo: new T.BoxGeometry(1, 1, 0.1).translate(1.8, 2.9, 2.8), unten: '#f3e3b0', oben: '#f3e3b0' },
    ]),
  };
}

const wiese = [new T.Color('#6f9348'), new T.Color('#8fae58'), new T.Color('#a9b866')];
const waldboden = new T.Color('#4c6439');
const kies = new T.Color('#b9b196');
const bankett = new T.Color('#8f9a68');

function bodenFarbe(s, quer, hoehe, c) {
  const n = wolkig(s / 31, quer / 31 + 80, 3);
  c.copy(wiese[0]).lerp(wiese[1], stufe(0.3, 0.6, n)).lerp(wiese[2], stufe(0.62, 0.8, n));
  c.lerp(waldboden, walddichte(s, quer) * 0.75);
  if (quer < 0) c.lerp(kies, 1 - stufe(SEE_HOEHE + 0.2, SEE_HOEHE + 1.3, hoehe));
  if (Math.abs(quer) < 4.5) c.lerp(bankett, 0.7);
  return c;
}

/** Band aus Querreihen als Netz; punkt(i, j) liefert den Ort. */
function flaeche(reihen, spalten, punkt, farbe, uv) {
  const orte = [];
  const farben = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i < reihen; i++) {
    for (let j = 0; j < spalten; j++) {
      const p = punkt(i, j);
      orte.push(p.x, p.y, p.z);
      if (farbe) { const c = farbe(i, j, p); farben.push(c.r, c.g, c.b); }
      if (uv) uvs.push(...uv(i, j));
      if (i < reihen - 1 && j < spalten - 1) {
        const a = i * spalten + j;
        index.push(a, a + 1, a + spalten, a + 1, a + spalten + 1, a + spalten);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(orte, 3));
  if (farbe) g.setAttribute('color', new T.Float32BufferAttribute(farben, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export class Abschnitt {
  constructor(nummer, vorrat) {
    this.nummer = nummer;
    this.start = lageBei(nummer * LAENGE);
    this.gruppe = new T.Group();
    this._eigene = [];
    const s0 = nummer * LAENGE;
    const reihen = LAENGE / SCHRITT + 1;

    const ort = (s, quer, y) => {
      const m = lageBei(s);
      const r = richtungBei(s);
      return new T.Vector3(m.x - this.start.x + Math.cos(r) * quer, y, m.z - this.start.z + Math.sin(r) * quer);
    };

    const c = new T.Color();
    this._netz(flaeche(reihen, QUER.length,
      (i, j) => { const s = s0 + i * SCHRITT; return ort(s, QUER[j], gelaende(s, QUER[j])); },
      (i, j, p) => bodenFarbe(s0 + i * SCHRITT, QUER[j], p.y, c)), vorrat.boden);
    this._netz(flaeche(reihen, 2,
      (i, j) => { const s = s0 + i * SCHRITT; return ort(s, j ? HALBE_STRASSE : -HALBE_STRASSE, hoeheBei(s) + 0.02); },
      null, (i, j) => [j, (i * SCHRITT) / 10]), vorrat.strasse);

    // Pflanzen verteilen
    const z = wuerfel(nummer + 1);
    const liste = { tanne: [], laubbaum: [], busch: [], halm: [], stein: [], pfosten: [], huette: [] };
    const setze = (art, s, quer, groesse, drehung = z() * 6.28, tiefer = 0.15) => {
      const p = ort(s, quer, gelaende(s, quer) - tiefer);
      liste[art].push({ p, groesse, drehung, ton: 0.82 + z() * 0.36 });
    };
    for (let i = 0; i < 250; i++) {
      const s = s0 + z() * LAENGE;
      const quer = z() < 0.82 ? 9 + 175 * z() ** 1.5 : -(9 + 50 * z());
      if (z() > walddichte(s, quer) || gelaende(s, quer) < SEE_HOEHE + 0.8) continue;
      if (z() < 0.86) setze('tanne', s, quer, 0.65 + z() * 0.95);
      else setze('laubbaum', s, quer, 0.9 + z() * 0.7);
    }
    for (let i = 0; i < 16; i++) {
      const s = s0 + z() * LAENGE;
      const quer = (z() < 0.5 ? -1 : 1) * (6 + z() * 26);
      if (gelaende(s, quer) > SEE_HOEHE + 0.6) setze('busch', s, quer, 0.7 + z() * 1.1);
      const uferNah = -(20 + z() * 50);
      if (Math.abs(gelaende(s, uferNah) - SEE_HOEHE) < 0.7) setze('stein', s, uferNah, 0.5 + z() * 1.4);
    }
    for (let i = 0; i < 420; i++) {
      const quer = (z() < 0.5 ? -1 : 1) * (4 + 9 * z() ** 1.6);
      setze('halm', s0 + z() * LAENGE, quer, 0.8 + z() * 0.9, undefined, 0);
    }
    for (let m = 0; m < LAENGE; m += 25) {
      for (const seite of [-1, 1]) setze('pfosten', s0 + m, seite * 4.3, 1, -richtungBei(s0 + m), 0);
    }
    if (z() < 0.22) {
      const s = s0 + 30 + z() * 40;
      const quer = 34 + z() * 30;
      if (walddichte(s, quer) < 0.35) setze('huette', s, quer, 1, -richtungBei(s) - Math.PI / 2 + (z() - 0.5) * 0.6, 0.3);
    }

    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const e = new T.Euler();
    const v = new T.Vector3();
    for (const [art, orte] of Object.entries(liste)) {
      if (!orte.length) continue;
      const bild = new T.InstancedMesh(vorrat[art], vorrat.ding, orte.length);
      orte.forEach((o, i) => {
        q.setFromEuler(e.set(0, o.drehung, 0));
        bild.setMatrixAt(i, m.compose(o.p, q, v.setScalar(o.groesse)));
        if (art !== 'pfosten' && art !== 'huette') bild.setColorAt(i, c.setRGB(o.ton, o.ton, o.ton * 0.94));
      });
      bild.computeBoundingSphere();
      bild.userData.klein = art === 'halm' || art === 'busch' || art === 'stein';
      this.gruppe.add(bild);
      this._eigene.push(bild);
    }
  }

  _netz(geo, material) {
    this.gruppe.add(new T.Mesh(geo, material));
    this._eigene.push(geo);
  }

  /** Kleinkram nur in der Nähe zeigen. */
  detail(nah) {
    this.gruppe.children.forEach((k) => { if (k.userData.klein) k.visible = nah; });
  }

  entsorge() {
    this._eigene.forEach((e) => e.dispose());
  }
}
