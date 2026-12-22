// Ein 100-m-Stück Landschaft: Gelände, Straße, Bäume, Büsche, Leitpfosten, Hütten.
// Wird aus der Nummer berechnet und nach dem Vorbeifahren wieder gelöscht.

import * as T from '../lib/three.js';
import { abschnittBei, wertBei } from './welten.js';
import { rauschen, stufe, wuerfel, wolkig } from './zufall.js';
import { SEE_HOEHE } from './ferne.js';

export const LAENGE = 100;
const OHNE_TON = new Set(['pfosten', 'huette', 'landhaus', 'strandhaus', 'kirche', 'leuchtturm', 'kuh']);
// So viele Abschnitte weit ist Kleines sichtbar (alles andere immer)
const SICHTWEITE = { halm: 2, busch: 3, stein: 2, blumeGelb: 2, blumeWeiss: 2, blumeRot: 2, sonnenblume: 3, rebe: 5, pfosten: 5, kuh: 5 };
const SCHRITT = 5;
const HALBE_STRASSE = 3.2;

// Seitliche Stützstellen des Geländes (links negativ = Seeseite)
const RECHTS = [3.8, 5.5, 9, 14, 21, 30, 42, 58, 80, 110, 150, 200];
const LINKS_SEE = [-130, -95, -75, -60, -48, -38, -29, -21, -14, -9, -5.5, -3.8];
const LINKS_LAND = RECHTS.map((q) => -q).reverse();

/**
 * Geländehöhe neben der Straße. ort: { id, welt, kurs }.
 * s läuft nur über eine Runde, damit jede Runde gleich aussieht.
 */
export function gelaende(ort, s, quer) {
  const strasse = ort.kurs.hoehe(s);
  const a = Math.abs(quer);
  const uneben = (wolkig(s / 23, quer / 23 + 50, 3) - 0.5) * 2.6 * stufe(4, 22, a);
  if (quer < 0 && ort.welt.wasser) {
    const ufer = 34 + 34 * rauschen(s / 170, 3);
    const hang = stufe(5, ufer * 1.35, a);
    return strasse * (1 - hang) + (SEE_HOEHE - 2.5) * hang + uneben * (1 - hang * 0.7) - 0.06;
  }
  const hang = wertBei(ort.id, s, 'hang');
  const huegel = quer > 0
    ? stufe(10, 210, a) * (22 + 46 * rauschen(s / 240, 8)) * hang
    : stufe(14, 210, a) * (34 * rauschen(s / 260, 15) - 5) * hang;
  return strasse + huegel + uneben - 0.06;
}

/** Dichte des Waldes 0–1 an einer Stelle. */
function walddichte(ort, s, quer) {
  const mal = wertBei(ort.id, s, 'wald');
  const n = wolkig(s / 130 + 20, quer / 90 + 20, 3);
  const dichte = quer > 0 || !ort.welt.wasser
    ? stufe(0.36, 0.56, n + stufe(20, 110, Math.abs(quer)) * 0.25) * stufe(9, 20, Math.abs(quer))
    : stufe(0.52, 0.66, n) * stufe(9, 14, -quer) * 0.7;
  // Dichte über 1 füllt auch die Lücken, unter 1 dünnt sie aus.
  return Math.min(1, dichte * mal + Math.max(0, mal - 1) * 0.35 * stufe(8, 16, Math.abs(quer)));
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

function blume(farbe) {
  return verschmelze([
    { geo: new T.ConeGeometry(0.012, 0.3, 3, 1, true).translate(0, 0.15, 0), unten: '#5f8a3c', oben: '#7da04c' },
    { geo: new T.IcosahedronGeometry(0.05, 0).translate(0, 0.32, 0), unten: farbe, oben: farbe },
  ]);
}

function haus({ breite, tiefe, wand, dach, dachArt, laden, hoehe = 4.6 }) {
  const teile = [{ geo: new T.BoxGeometry(breite, hoehe, tiefe).translate(0, hoehe / 2, 0), unten: wand[0], oben: wand[1] }];
  if (dachArt === 'flach') {
    teile.push({ geo: new T.BoxGeometry(breite + 0.3, 0.35, tiefe + 0.3).translate(0, hoehe + 0.1, 0), unten: dach, oben: dach });
  } else {
    teile.push({ geo: new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(breite + 1, 1.7, tiefe + 1).translate(0, hoehe + 0.85, 0), unten: dach, oben: dach });
  }
  for (const x of [-breite / 3.4, breite / 3.4]) {
    for (const y of [1.5, 3.4]) teile.push({ geo: new T.BoxGeometry(1, 1.15, 0.12).translate(x, y, tiefe / 2), unten: laden, oben: laden });
  }
  teile.push({ geo: new T.BoxGeometry(1.1, 2.1, 0.14).translate(0, 1.05, tiefe / 2), unten: laden, oben: laden });
  return verschmelze(teile);
}

function palme() {
  const teile = [];
  for (let i = 0; i < 4; i++) {
    teile.push({ geo: new T.CylinderGeometry(0.13 - i * 0.012, 0.16 - i * 0.012, 1.5, 6, 1, true).rotateZ(-0.05 * i).translate(0.05 * i * i, 0.7 + i * 1.42, 0), unten: '#7a6248', oben: '#a08660' });
  }
  for (let i = 0; i < 9; i++) {
    const wedel = new T.ConeGeometry(0.34, 2.6, 4, 1, true).scale(1, 1, 0.16).translate(0, 1.3, 0);
    wedel.rotateX(1.35 + (i % 3) * 0.32).rotateY((i / 9) * Math.PI * 2).translate(0.42, 5.8, 0);
    teile.push({ geo: wedel, unten: '#4f8a3e', oben: '#7fb354' });
  }
  return verschmelze(teile);
}

function zielbogen() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12202b';
  ctx.fillRect(0, 0, 1024, 128);
  for (let x = 0; x < 6; x++) {
    for (let y = 0; y < 4; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#12202b' : '#f2f5f7';
      ctx.fillRect(x * 32, y * 32, 32, 32);
      ctx.fillRect(1024 - (x + 1) * 32, y * 32, 32, 32);
    }
  }
  ctx.fillStyle = '#7fd8b0';
  ctx.font = '700 84px "Space Grotesk", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START · ZIEL', 512, 68);
  const karte = new T.CanvasTexture(c);
  karte.colorSpace = T.SRGBColorSpace;
  const g = new T.Group();
  const pfosten = new T.MeshLambertMaterial({ color: '#2fb98a' });
  for (const x of [-4.4, 4.4]) g.add(new T.Mesh(new T.BoxGeometry(0.45, 5.2, 0.45).translate(x, 2.6, 0), pfosten));
  g.add(new T.Mesh(new T.BoxGeometry(9.25, 1.16, 0.4).translate(0, 5.0, 0), new T.MeshLambertMaterial({ map: karte })));
  return g;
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
    laub: verschmelze([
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
    zypresse: verschmelze([
      { geo: new T.CylinderGeometry(0.12, 0.16, 0.8, 5, 1, true).translate(0, 0.35, 0), unten: '#5a4636', oben: '#5a4636' },
      { geo: new T.IcosahedronGeometry(1, 1).scale(0.78, 3.6, 0.78).translate(0, 4.1, 0), unten: '#27442f', oben: '#4d6f42' },
    ]),
    pinie: verschmelze([
      { geo: new T.CylinderGeometry(0.15, 0.26, 4.6, 6, 1, true).translate(0, 2.2, 0), unten: '#6b4f3a', oben: '#8a6648' },
      { geo: new T.IcosahedronGeometry(1, 1).scale(2.7, 0.95, 2.7).translate(0, 5.1, 0), unten: '#2f5535', oben: '#6d9150' },
      { geo: new T.IcosahedronGeometry(1, 0).scale(1.5, 0.7, 1.5).translate(1.1, 4.5, 0.5), unten: '#2f5535', oben: '#5b8046' },
    ]),
    olive: verschmelze([
      { geo: new T.CylinderGeometry(0.14, 0.28, 1.5, 5, 1, true).rotateZ(0.12).translate(0, 0.7, 0), unten: '#6d6152', oben: '#857762' },
      { geo: new T.IcosahedronGeometry(1.25, 1).scale(1.1, 0.8, 1).translate(-0.2, 2.2, 0), unten: '#5f7452', oben: '#a9b48c' },
      { geo: new T.IcosahedronGeometry(0.8, 0).translate(0.8, 1.9, 0.3), unten: '#5f7452', oben: '#98a67c' },
    ]),
    palme: palme(),
    rebe: verschmelze([
      { geo: new T.BoxGeometry(0.5, 0.85, 2.1).translate(0, 0.9, 0), unten: '#4d6b2f', oben: '#86a548' },
      { geo: new T.BoxGeometry(0.07, 0.6, 0.07).translate(0, 0.28, 0), unten: '#6a5238', oben: '#6a5238' },
    ]),
    sonnenblume: verschmelze([
      { geo: new T.ConeGeometry(0.05, 1.35, 3, 1, true).translate(0, 0.65, 0), unten: '#55752f', oben: '#6f8f3a' },
      { geo: new T.ConeGeometry(0.26, 0.2, 4, 1, true).translate(0, 0.75, 0), unten: '#5d7f33', oben: '#7c9c43' },
      { geo: new T.ConeGeometry(0.27, 0.07, 7).rotateX(1.25).translate(0, 1.38, 0.05), unten: '#f2b21c', oben: '#ffd23e' },
      { geo: new T.CylinderGeometry(0.11, 0.11, 0.05, 5).rotateX(1.25).translate(0, 1.385, 0.085), unten: '#5a3a1c', oben: '#5a3a1c' },
    ]),
    blumeGelb: blume('#ffd84a'),
    blumeWeiss: blume('#fdfdf6'),
    blumeRot: blume('#e8604c'),
    kuh: verschmelze([
      { geo: new T.BoxGeometry(0.62, 0.72, 1.6).translate(0, 1.05, 0), unten: '#e9e2d6', oben: '#7a5136' },
      { geo: new T.BoxGeometry(0.34, 0.38, 0.55).translate(0, 1.32, 1.02), unten: '#f3ece0', oben: '#7a5136' },
      ...[[-0.22, 0.6], [0.22, 0.6], [-0.22, -0.6], [0.22, -0.6]].map(([x, y]) => (
        { geo: new T.BoxGeometry(0.14, 0.75, 0.14).translate(x, 0.36, y), unten: '#e9e2d6', oben: '#8a6246' })),
    ]),
    landhaus: haus({ breite: 8.5, tiefe: 6.5, wand: ['#d9a868', '#ecc98e'], dach: '#b5613c', laden: '#5d6b4a' }),
    strandhaus: haus({ breite: 7, tiefe: 6, wand: ['#eef0ec', '#ffffff'], dach: '#dfe3e0', dachArt: 'flach', laden: '#2f7fb5', hoehe: 4.8 }),
    kirche: verschmelze([
      { geo: new T.BoxGeometry(7, 6, 12).translate(0, 3, 0), unten: '#e4dccb', oben: '#f4eee0' },
      { geo: new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(8, 3, 13).translate(0, 7.5, 0), unten: '#8f4f38', oben: '#a8644a' },
      { geo: new T.BoxGeometry(3.6, 13, 3.6).translate(0, 6.5, 7), unten: '#e4dccb', oben: '#f8f2e6' },
      { geo: new T.ConeGeometry(2.7, 6, 4, 1).rotateY(Math.PI / 4).translate(0, 16, 7), unten: '#7d4634', oben: '#a8644a' },
      { geo: new T.BoxGeometry(1.2, 1.2, 0.2).translate(0, 10.6, 8.85), unten: '#22303a', oben: '#22303a' },
    ]),
    leuchtturm: verschmelze([0, 1, 2, 3, 4].map((i) => (
      { geo: new T.CylinderGeometry(2.0 - i * 0.2, 2.2 - i * 0.2, 3.4, 14, 1, true).translate(0, 1.7 + i * 3.4, 0), unten: i % 2 ? '#d2453a' : '#fafaf5', oben: i % 2 ? '#d2453a' : '#fafaf5' })).concat([
      { geo: new T.CylinderGeometry(1.7, 1.7, 0.3, 14).translate(0, 17.2, 0), unten: '#2a343c', oben: '#2a343c' },
      { geo: new T.CylinderGeometry(0.9, 0.9, 1.7, 10).translate(0, 18.2, 0), unten: '#ffe9a0', oben: '#fff6cf' },
      { geo: new T.ConeGeometry(1.35, 1.2, 12).translate(0, 19.6, 0), unten: '#d2453a', oben: '#d2453a' },
    ])),
    zielbogen: zielbogen(),
    huette: verschmelze([
      { geo: new T.BoxGeometry(7, 2, 5.5).translate(0, 0.8, 0), unten: '#d9d4c8', oben: '#ece7db' },
      { geo: new T.BoxGeometry(7, 2.2, 5.5).translate(0, 2.9, 0), unten: '#6d4a30', oben: '#8a6040' },
      { geo: new T.ConeGeometry(5.6, 2.6, 4, 1).rotateY(Math.PI / 4).scale(1.12, 1, 0.92).translate(0, 5.2, 0), unten: '#5a4236', oben: '#7a5a48' },
      { geo: new T.BoxGeometry(1, 1, 0.1).translate(-1.8, 2.9, 2.8), unten: '#f3e3b0', oben: '#f3e3b0' },
      { geo: new T.BoxGeometry(1, 1, 0.1).translate(1.8, 2.9, 2.8), unten: '#f3e3b0', oben: '#f3e3b0' },
    ]),
  };
}

/** Farben einer Welt einmal umrechnen. */
export function bodenFarben(welt) {
  return {
    wiese: welt.wiese.map((f) => new T.Color(f)),
    waldboden: new T.Color(welt.waldboden),
    ufer: new T.Color(welt.ufer),
    ton: new Map(welt.abschnitte.filter((a) => a.ton).map((a) => [a, new T.Color(a.ton)])),
  };
}

function bodenFarbe(ort, s, quer, hoehe, c) {
  const { wiese, waldboden, ufer, ton } = ort.farben;
  const n = wolkig(s / 31, quer / 31 + 80, 3);
  c.copy(wiese[0]).lerp(wiese[1], stufe(0.3, 0.6, n)).lerp(wiese[2], stufe(0.62, 0.8, n));
  // Eigener Farbton des Abschnitts, an den Grenzen halb gemischt
  for (const [weg, anteil] of [[-35, 0.36], [35, 0.5]]) {
    const t = ton.get(abschnittBei(ort.id, s + weg));
    if (t) c.lerp(t, anteil);
  }
  c.lerp(waldboden, walddichte(ort, s, quer) * 0.75);
  if (quer < 0 && ort.welt.wasser) c.lerp(ufer, 1 - stufe(SEE_HOEHE + 0.2, SEE_HOEHE + (ort.welt.ferne === 'insel' ? 3 : 1.3), hoehe));
  if (Math.abs(quer) < 4.5) c.lerp(ufer, 0.35);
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
  /** nummer zählt über alle Runden; ort: { id, welt, kurs, farben }. */
  constructor(nummer, vorrat, ort) {
    const { kurs, welt, id } = ort;
    const proRunde = kurs.laenge / LAENGE;
    const platz = ((nummer % proRunde) + proRunde) % proRunde; // Stelle auf der Runde
    const s0 = platz * LAENGE;
    this.start = kurs.lage(s0);
    this.gruppe = new T.Group();
    this._eigene = [];
    const reihen = LAENGE / SCHRITT + 1;
    const quer = [...(welt.wasser ? LINKS_SEE : LINKS_LAND), ...RECHTS];

    const punkt = (s, q, y) => {
      const m = kurs.lage(s);
      const r = kurs.richtung(s);
      return new T.Vector3(m.x - this.start.x + Math.cos(r) * q, y, m.z - this.start.z + Math.sin(r) * q);
    };
    // Die Höhe am Ende der Runde muss genau zum Anfang passen: s auf die Runde begrenzen.
    const boden = (s, q) => gelaende(ort, s % kurs.laenge, q);

    const c = new T.Color();
    this._netz(flaeche(reihen, quer.length,
      (i, j) => { const s = s0 + i * SCHRITT; return punkt(s, quer[j], boden(s, quer[j])); },
      (i, j, p) => bodenFarbe(ort, (s0 + i * SCHRITT) % kurs.laenge, quer[j], p.y, c)), vorrat.boden);
    this._netz(flaeche(reihen, 2,
      (i, j) => { const s = s0 + i * SCHRITT; return punkt(s, j ? HALBE_STRASSE : -HALBE_STRASSE, kurs.hoehe(s) + 0.02); },
      null, (i, j) => [j, (i * SCHRITT) / 10]), vorrat.strasse);

    // Landschaft verteilen
    const z = wuerfel(platz + 1);
    const liste = {};
    const setze = (art, s, q, groesse = 1, drehung = z() * 6.28, tiefer = 0.15) => {
      (liste[art] ??= []).push({ p: punkt(s, q, boden(s, q) - tiefer), groesse, drehung, ton: 0.82 + z() * 0.36 });
    };
    const trocken = (s, q, h = 0.8) => !welt.wasser || q > 0 || boden(s, q) > SEE_HOEHE + h;
    const zurStrasse = (s, q) => -kurs.richtung(s) - Math.sign(q) * (Math.PI / 2);
    const irgendwo = () => s0 + z() * LAENGE;
    const wert = (s, name) => wertBei(id, s, name);
    const mitte = abschnittBei(id, s0 + LAENGE / 2);

    // Häuser zuerst, damit Bäume ihnen ausweichen
    const besetzt = [];
    for (let i = 0; i < 4; i++) {
      for (const seite of [-1, 1]) {
        const s = s0 + 12 + i * 25;
        const q = seite * (15 + z() * 9);
        if (z() > wert(s, 'haeuser') || !trocken(s, q * 1.5, 1.2)) continue;
        setze(welt.haus, s, q, 0.85 + z() * 0.3, zurStrasse(s, q) + (z() - 0.5) * 0.25, 0.4);
        besetzt.push([s, q]);
      }
    }
    const einzeln = (art, stelle, q, tiefer) => {
      if (stelle < s0 || stelle >= s0 + LAENGE) return;
      setze(art, stelle, q, 1, zurStrasse(stelle, q), tiefer);
      besetzt.push([stelle, q]);
    };
    if (mitte.kirche) einzeln('kirche', mitte.kirche, 38, 0.5);
    if (mitte.leuchtturm) einzeln('leuchtturm', mitte.leuchtturm, -19, 0.6);
    const frei = (s, q) => besetzt.every(([a, b]) => Math.abs(a - s) > 9 || Math.abs(b - q) > 9);

    // Felder in Reihen neben der Straße
    const imFeld = (s, q) => abschnittBei(id, s).feld && Math.abs(q) > 7 && Math.abs(q) < 36;
    if (mitte.feld) {
      const rebe = mitte.feld === 'rebe';
      for (let l = 0; l < LAENGE; l += rebe ? 2.5 : 2) {
        for (let r = 0; r < (rebe ? 10 : 8); r++) {
          for (const seite of [-1, 1]) {
            const s = s0 + l;
            const q = seite * (8 + r * (rebe ? 2.8 : 1.9));
            if (abschnittBei(id, s).feld !== mitte.feld || !frei(s, q)) continue;
            if (rebe) setze('rebe', s, q, 1, -kurs.richtung(s), 0.05);
            else setze('sonnenblume', s + z() * 0.8, q + z() * 0.7, 0.85 + z() * 0.35, 0.6 + z() * 0.5, 0);
          }
        }
      }
    }

    for (let i = 0; i < 230; i++) {
      const s = irgendwo();
      const q = z() < 0.8 || !welt.wasser ? (9 + 175 * z() ** 1.5) * (welt.wasser || z() < 0.6 ? 1 : -1) : -(9 + 50 * z());
      if (z() > walddichte(ort, s % kurs.laenge, q) || !trocken(s, q) || !frei(s, q) || imFeld(s, q)) continue;
      const mix = Object.entries(abschnittBei(id, s).baeume);
      let los = z();
      const art = (mix.find(([, anteil]) => (los -= anteil) <= 0) ?? mix[0])[0];
      setze(art, s, q, 0.65 + z() * (art === 'tanne' ? 0.95 : 0.6));
    }
    for (let l = 0; l < LAENGE; l += 12.5) {
      const s = s0 + l + 6;
      const art = abschnittBei(id, s).allee;
      if (!art) continue;
      for (const seite of [-1, 1]) {
        if (frei(s, seite * 7) && trocken(s, seite * 7)) setze(art, s, seite * (6.6 + z() * 0.5), 0.8 + z() * 0.25);
      }
    }
    for (let i = 0; i < 40; i++) {
      const s = irgendwo();
      const q = (z() < 0.5 ? -1 : 1) * (6 + z() * 26);
      if (i < wert(s, 'buesche') && trocken(s, q, 0.6) && frei(s, q) && !imFeld(s, q)) setze('busch', s, q, 0.7 + z() * 1.1);
      const ufer = -(20 + z() * 50);
      if (i < 18 && welt.wasser && Math.abs(boden(s, ufer) - SEE_HOEHE) < 0.7) setze('stein', s, ufer, 0.5 + z() * 1.4);
      if (i < wert(s, 'kuehe')) setze('kuh', s, (z() < 0.3 && !welt.wasser ? -1 : 1) * (10 + z() * 30), 0.95 + z() * 0.15, undefined, 0.03);
    }
    for (let i = 0; i < 150; i++) {
      const s = irgendwo();
      const q = (z() < 0.5 ? -1 : 1) * (5 + 14 * z());
      if (i < wert(s, 'blumen') && trocken(s, q) && !imFeld(s, q)) setze(['blumeGelb', 'blumeWeiss', 'blumeRot'][Math.floor(z() * 3)], s, q, 0.8 + z() * 0.6, undefined, 0);
    }
    for (let i = 0; i < 380; i++) {
      const q = (z() < 0.5 ? -1 : 1) * (4 + 9 * z() ** 1.6);
      setze('halm', irgendwo(), q, 0.8 + z() * 0.9, undefined, 0);
    }
    for (let l = 0; l < LAENGE; l += 25) {
      if (platz === 0 && l === 0) continue; // dort steht der Zielbogen
      for (const seite of [-1, 1]) setze('pfosten', s0 + l, seite * 4.3, 1, -kurs.richtung(s0 + l), 0);
    }
    if (platz === 0) {
      const bogen = vorrat.zielbogen.clone();
      bogen.position.copy(punkt(0, 0, kurs.hoehe(0)));
      bogen.rotation.y = -kurs.richtung(0);
      this.gruppe.add(bogen);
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
        if (!OHNE_TON.has(art)) bild.setColorAt(i, c.setRGB(o.ton, o.ton, o.ton * 0.94));
      });
      bild.computeBoundingSphere();
      bild.userData.sicht = SICHTWEITE[art] ?? Infinity;
      this.gruppe.add(bild);
      this._eigene.push(bild);
    }
  }

  _netz(geo, material) {
    this.gruppe.add(new T.Mesh(geo, material));
    this._eigene.push(geo);
  }

  /** Kleinkram nur in der Nähe zeigen; weit = Abschnitte bis zur Kamera. */
  detail(weit) {
    this.gruppe.children.forEach((k) => { if (k.userData.sicht) k.visible = weit <= k.userData.sicht; });
  }

  entsorge() {
    this._eigene.forEach((e) => e.dispose());
  }
}
