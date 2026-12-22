// Ein 100-m-Stück Landschaft: Gelände, Straße, Bäume, Büsche, Leitpfosten, Hütten.
// Wird aus der Nummer berechnet und nach dem Vorbeifahren wieder gelöscht.

import * as T from '../lib/three.js';
import { abschnittBei, wertBei } from './welten.js';
import { rauschen, stufe, wuerfel, wolkig } from './zufall.js';
import { baueBruecke, baueMaterialien, baueTunnel, felsAnteil, formeGelaende, gesperrt, SEE_HOEHE } from './bauwerke.js';
import { bewegt, flaeche, kiste, kugel, schattenBild, stab, strassenbelag, verschmelze, verschneit } from './formen.js';
import { lichtMaterial, tierForm, zuschauerFormen } from './wesen.js';
import { SONNE } from './ferne.js';

export const LAENGE = 100;
const BUNT = new Set(['pfosten', 'huette', 'landhaus', 'strandhaus', 'kirche', 'leuchtturm', 'kuh', 'schaf', 'schatten', 'schwan', 'schirmRot', 'schirmBlau', 'schirmGelb', 'laterne', 'leitplanke', 'schein', 'mensch0', 'mensch1', 'mensch2', 'mensch3', 'fischerboot']);
const BAEUME = { tanne: [3.6, 7.5], laub: [3.4, 5], birke: [2.8, 6.5], zypresse: [1.6, 7.5], pinie: [5.4, 6], olive: [3, 3], palme: [4, 6.5] }; // Schatten: Breite, Höhe
const PFLANZEN = new Set([...Object.keys(BAEUME), 'busch', 'halm', 'schilf', 'blumeGelb', 'blumeWeiss', 'blumeRot', 'sonnenblume', 'lavendel', 'rebe']);
// So viele Abschnitte weit ist Kleines sichtbar (alles andere immer)
const SICHTWEITE = { halm: 2, busch: 3, stein: 2, blumeGelb: 2, blumeWeiss: 2, blumeRot: 2, sonnenblume: 3, rebe: 5, pfosten: 5, kuh: 5, schaf: 5, schilf: 3, pilz: 1, lavendel: 3, schatten: 4, zaun: 4, mauer: 5, leitplanke: 6, laterne: 5, bank: 3, schwan: 5, fass: 3, mensch0: 4, mensch1: 4, mensch2: 4, mensch3: 4 };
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
  return formeGelaende(ort, s, quer, grundHoehe(ort, s, quer));
}

function grundHoehe(ort, s, quer) {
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
  // Flicken und feine Risse
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(48,52,56,${0.14 + z() * 0.14})`;
    ctx.fillRect(24 + z() * 170, z() * 470, 24 + z() * 40, 20 + z() * 60);
  }
  ctx.strokeStyle = 'rgba(38,41,44,0.5)';
  for (let i = 0; i < 9; i++) {
    let x = 24 + z() * 208;
    let y = z() * 440;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) ctx.lineTo(x += (z() - 0.5) * 22, y += 4 + z() * 9);
    ctx.stroke();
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
    for (const y of [1.5, 3.4]) {
      teile.push({ geo: new T.BoxGeometry(1.25, 1.2, 0.1).translate(x, y, tiefe / 2), unten: laden, oben: laden });
      teile.push({ geo: new T.BoxGeometry(0.62, 0.95, 0.14).translate(x, y, tiefe / 2), unten: '#f3e3b0', oben: '#f3e3b0' });
    }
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

function bogen(text, farbe, kariert = true) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12202b';
  ctx.fillRect(0, 0, 1024, 128);
  for (let x = 0; x < (kariert ? 6 : 0); x++) {
    for (let y = 0; y < 4; y++) {
      ctx.fillStyle = (x + y) % 2 ? '#12202b' : '#f2f5f7';
      ctx.fillRect(x * 32, y * 32, 32, 32);
      ctx.fillRect(1024 - (x + 1) * 32, y * 32, 32, 32);
    }
  }
  ctx.fillStyle = kariert ? '#f2f5f7' : farbe;
  ctx.font = '700 84px "Space Grotesk", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 68, kariert ? 600 : 960);
  const karte = new T.CanvasTexture(c);
  karte.colorSpace = T.SRGBColorSpace;
  const g = new T.Group();
  const pfosten = new T.MeshLambertMaterial({ color: farbe });
  for (const x of [-4.4, 4.4]) g.add(new T.Mesh(new T.BoxGeometry(0.45, 5.2, 0.45).translate(x, 2.6, 0), pfosten));
  g.add(new T.Mesh(new T.BoxGeometry(9.25, 1.16, 0.4).translate(0, 5.0, 0), new T.MeshLambertMaterial({ map: karte })));
  return g;
}

/** Feine Körnung für Wiese und Sand, wird mit der Bodenfarbe multipliziert. */
function bodenBild() {
  const G = 256;
  const c = document.createElement('canvas');
  c.width = c.height = G;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e4e4e4';
  ctx.fillRect(0, 0, G, G);
  const z = wuerfel(11);
  for (let i = 0; i < 5200; i++) {
    const h = z() < 0.5 ? 150 + z() * 50 : 238 + z() * 17;
    ctx.strokeStyle = `rgba(${h},${h},${h * 0.96},0.5)`;
    const x = z() * G;
    const y = z() * G;
    const dx = (z() - 0.5) * 5;
    const l = 2 + z() * 7;
    for (const ox of [0, -G, G]) {
      if (x + ox < -8 || x + ox > G + 8) continue;
      ctx.beginPath();
      ctx.moveTo(x + ox, y);
      ctx.lineTo(x + ox + dx, y - l);
      ctx.moveTo(x + ox, y + G);
      ctx.lineTo(x + ox + dx, y + G - l);
      ctx.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const schirm = (farbe) => verschmelze([
  { geo: stab([0, 0, 0], [0.12, 2.2, 0], 0.03), unten: '#e9e4d8' },
  { geo: new T.ConeGeometry(1.35, 0.55, 8, 1, true).rotateZ(-0.05).translate(0.12, 2.15, 0), farbe: (x, y, w) => (Math.floor((Math.atan2(w, x - 0.12) / Math.PI + 1) * 4) % 2 ? farbe : '#ffffff') },
  { geo: kiste(0.62, 0.1, 1.7, -0.9, 0.3, 0), unten: '#ffffff', oben: farbe }, { geo: kiste(0.6, 0.08, 0.6, 0, 0, 0).rotateX(-0.8).translate(-0.9, 0.5, -0.95), unten: farbe },
]);

/** Bunte Wimpel quer über die Straße. */
function wimpelkette() {
  const teile = [-5.6, 5.6].map((x) => ({ geo: stab([x, -0.3, 0], [x, 6.2, 0], 0.07), unten: '#8a8f92' }));
  const farben = ['#e2493f', '#f2c230', '#2f9fb0', '#ffffff', '#7fae4a'];
  const hoch = (x) => 6.1 - 1.1 * (1 - (x / 5.6) ** 2);
  for (let i = 0; i < 16; i++) {
    const x = -5.6 + i * 0.7;
    teile.push({ geo: stab([x, hoch(x), 0], [x + 0.7, hoch(x + 0.7), 0], 0.012, 0.012, 3), unten: '#f0f0f0' });
    teile.push({ geo: new T.ConeGeometry(0.24, 0.55, 3).scale(1, 1, 0.08).rotateX(Math.PI).translate(x + 0.35, hoch(x + 0.35) - 0.28, 0), unten: farben[i % 5] });
  }
  return verschmelze(teile);
}

/** Altes Stadttor mit Durchfahrt. */
function stadttor() {
  const teile = [];
  const stein = (x, y) => (Math.sin(Math.floor(y * 1.4) * 7.1 + Math.floor(x * 0.9) * 3.3) > 0.2 ? '#d3b081' : '#c29c6c');
  for (const x of [-1, 1]) {
    teile.push({ geo: new T.BoxGeometry(4, 9, 3.4, 4, 9, 1).translate(x * 6.1, 4, 0), farbe: stein });
    for (const o of [-1.4, 0, 1.4]) teile.push({ geo: kiste(0.8, 0.9, 3.4, x * 6.1 + o, 8.9, 0), unten: '#c9a878' });
    teile.push({ geo: new T.BoxGeometry(16, 4.2, 1.2, 12, 4, 1).translate(x * 16, 1.6, 0), farbe: stein });
  }
  for (let i = 0; i < 9; i++) {
    const w = ((i + 0.5) / 9) * Math.PI;
    teile.push({ geo: kiste(1.7, 1.0, 3.2).rotateZ(w - Math.PI / 2).translate(Math.cos(w) * 4.6, 3.4 + Math.sin(w) * 2.6, 0), unten: i % 2 ? '#e0c698' : '#cfae7c' });
  }
  teile.push({ geo: new T.BoxGeometry(9, 2.4, 3, 6, 3, 1).translate(0, 7.5, 0), farbe: stein });
  for (let x = -3.6; x <= 3.7; x += 1.45) teile.push({ geo: kiste(0.8, 0.8, 3.1, x, 9.0, 0), unten: '#c9a878' });
  teile.push({ geo: kiste(1.5, 1.7, 0.1, 0, 7.5, 1.6), unten: '#b83227' }, { geo: kiste(0.5, 1.7, 0.12, 0, 7.5, 1.62), unten: '#f2e7cf' });
  return verschmelze(teile);
}

/** Was sich alle Abschnitte teilen (nur einmal gebaut). */
export function baueVorrat() {
  return {
    boden: verschneit(new T.MeshLambertMaterial({ vertexColors: true, map: bodenBild() })),
    strasse: strassenbelag(new T.MeshLambertMaterial({ map: strassenBild() })),
    ding: bewegt('', { userData: { schnee: true } }),
    // Wind: Gras zittert, Bäume wiegen sich
    pflanze: bewegt(`
      float wind = sin(zeit * 1.3 + phase) + 0.5 * sin(zeit * 2.9 + phase * 2.3);
      transformed.x += wind * (0.011 * max(position.y, 0.0) + 0.035 * smoothstep(0.05, 0.5, position.y));
      transformed.z += 0.6 * wind * 0.011 * max(position.y, 0.0);`, { userData: { schnee: true } }),
    schein: new T.CircleGeometry(4.2, 18).rotateX(-Math.PI / 2),
    jubel: bewegt('transformed.y += pow(abs(sin(zeit * 3.4 + phase * 4.0)), 2.0) * 0.16; transformed.x += sin(zeit * 6.0 + phase) * 0.05 * smoothstep(1.4, 2.0, position.y);'),
    schwimmt: bewegt('transformed.y += sin(zeit * 1.1 + phase) * 0.05;'),
    fleck: new T.MeshBasicMaterial({ map: schattenBild(), transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    bau: baueMaterialien(),
    schatten: new T.CircleGeometry(0.5, 12).rotateX(-Math.PI / 2),
    birke: verschmelze([
      { geo: stab([0, -0.2, 0], [0.1, 5.4, 0], 0.13, 0.06), farbe: (x, y) => (Math.sin(y * 9) > 0.55 ? '#3a3833' : '#ece9e0') },
      { geo: new T.IcosahedronGeometry(1.25, 1).scale(0.85, 1.7, 0.85).translate(0.1, 4.8, 0), unten: '#b98f2c', oben: '#f0cf5c' },
      { geo: new T.IcosahedronGeometry(0.7, 0).translate(0.65, 3.4, 0.2), unten: '#a9872c', oben: '#e0b948' },
    ]),
    lavendel: verschmelze([
      { geo: new T.IcosahedronGeometry(0.5, 0).scale(1, 0.6, 1.5).translate(0, 0.22, 0), unten: '#6f7d55', oben: '#8a6fc0' },
      ...[0, 1, 2, 3, 4].map((i) => ({ geo: new T.ConeGeometry(0.1, 0.46, 3, 1, true).rotateZ((i % 3 - 1) * 0.35).translate((i % 3 - 1) * 0.26, 0.55, (i > 2 ? 1 : -1) * 0.32), unten: '#6f56a8', oben: '#a98be0' })),
    ]),
    schilf: verschmelze([0, 1, 2, 3, 4, 5].map((i) => ({ geo: new T.ConeGeometry(0.035, 1.7 + (i % 3) * 0.3, 3, 1, true).translate(0, 0.8, 0).rotateZ((i - 2.5) * 0.09).translate((i - 2.5) * 0.14, 0, (i % 2) * 0.2), unten: '#7d8f4c', oben: '#d9c98a' }))),
    pilz: verschmelze([
      { geo: stab([0, 0, 0], [0, 0.2, 0], 0.045, 0.035), unten: '#f4efe2' }, { geo: new T.SphereGeometry(0.15, 8, 5, 0, 6.29, 0, 1.6).scale(1, 0.75, 1).translate(0, 0.17, 0), farbe: (x, y, w) => (Math.sin(x * 60) * Math.sin(w * 55) > 0.55 ? '#ffffff' : '#d23a2a') },
    ]),
    felsen: verschmelze([
      { geo: new T.IcosahedronGeometry(1.3, 1).scale(1.2, 0.85, 1).translate(0, 0.45, 0), farbe: (x, y, w) => ['#7d7f7d', '#959792', '#aeb0aa', '#8c9a78'][Math.floor(Math.abs(Math.sin(x * 5 + y * 9 + w * 3)) * 3.99)] },
      { geo: new T.IcosahedronGeometry(0.6, 0).translate(1.5, 0.2, 0.5), unten: '#7d7f7d', oben: '#a4a6a0' },
    ]),
    holzstapel: verschmelze([0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = [[-0.6, 0.28], [0, 0.28], [0.6, 0.28], [-0.3, 0.8], [0.3, 0.8], [0, 1.3]][i]; return { geo: new T.CylinderGeometry(0.29, 0.29, 4, 9).rotateX(Math.PI / 2).translate(x, y, 0), farbe: (a, b, c) => (Math.abs(c) > 1.95 ? '#dcb980' : '#6e523a') }; })),
    heuballen: verschmelze([{ geo: new T.CylinderGeometry(0.75, 0.75, 1.25, 14).rotateZ(Math.PI / 2).translate(0, 0.72, 0), farbe: (x, y) => (Math.abs(x) > 0.6 ? '#c9a64c' : Math.sin(y * 20) > 0 ? '#dcbc62' : '#e8cd7c') }]),
    fass: verschmelze([[-0.5, 0.35], [0.35, 0.35], [-0.08, 1.0]].map(([x, y]) => ({ geo: new T.CylinderGeometry(0.36, 0.36, 1.0, 10).rotateX(Math.PI / 2).translate(x, y, 0), farbe: (a, b, c) => (Math.abs(c) > 0.49 ? '#a87a4a' : '#7a5232') }))),
    zaun: verschmelze([
      { geo: kiste(0.13, 1.15, 0.13, 0, 0.5, 0), unten: '#7a5f45', oben: '#a98a68' },
      ...[0.45, 0.85].map((y) => ({ geo: kiste(0.06, 0.12, 3.05, 0, y, 0), unten: '#94755a' })),
    ]),
    mauer: verschmelze([{ geo: new T.BoxGeometry(0.5, 0.95, 5.05, 1, 3, 8).translate(0, 0.35, 0), farbe: (x, y, w) => ['#b39c78', '#c9b28c', '#a08a6a', '#d6c29e'][Math.floor(Math.abs(Math.sin(Math.floor(w * 1.6) * 5.3 + Math.floor(y * 3) * 9.1)) * 3.99)] }]),
    leitplanke: verschmelze([
      { geo: kiste(0.1, 0.8, 0.12, 0, 0.35, 0), unten: '#8f979c' }, { geo: kiste(0.06, 0.13, 4.05, 0.07, 0.72, 0), unten: '#cfd5d8' }, { geo: kiste(0.06, 0.13, 4.05, 0.07, 0.52, 0), unten: '#b3babe' },
    ]),
    laterne: verschmelze([
      { geo: stab([0, -0.2, 0], [0, 3.5, 0], 0.07, 0.04), unten: '#23292e' }, { geo: kiste(0.34, 0.42, 0.34, 0, 3.7, 0), unten: '#fff0c0' }, { geo: new T.ConeGeometry(0.32, 0.28, 4).rotateY(Math.PI / 4).translate(0, 4.05, 0), unten: '#23292e' },
      { geo: kugel(0.3, 0, 2.5, 0.25), farbe: (x, y, w) => (Math.sin(x * 40 + y * 31) > 0 ? '#e2493f' : '#5d8a3a') },
    ]),
    bank: verschmelze([
      { geo: kiste(1.7, 0.07, 0.45, 0, 0.46, 0), unten: '#9a6d46' }, { geo: kiste(1.7, 0.42, 0.06, 0, 0.8, -0.24), unten: '#a97a50' },
      ...[-0.7, 0.7].map((x) => ({ geo: kiste(0.08, 0.5, 0.42, x, 0.22, 0), unten: '#3a4046' })),
    ]),
    fischerboot: verschmelze([
      { geo: new T.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.7, 1.7, 4.6).translate(0, 0.75, 0), farbe: (x, y) => (y > 0.5 ? '#ffffff' : '#2f7fb5') },
      ...[-0.8, 0.5].map((w) => ({ geo: kiste(1.35, 0.08, 0.35, 0, 0.68, w), unten: '#b98a58' })),
    ]),
    schwan: verschmelze([
      { geo: kugel(0.34, 0, 0.14, 0).scale(0.8, 0.75, 1.5), unten: '#e9edf0', oben: '#ffffff' }, { geo: stab([0, 0.2, -0.36], [0, 0.72, -0.44], 0.07, 0.045), unten: '#ffffff' },
      { geo: kugel(0.08, 0, 0.75, -0.48), unten: '#ffffff' }, { geo: new T.ConeGeometry(0.035, 0.17, 5).rotateX(-Math.PI / 2 - 0.2).translate(0, 0.73, -0.6), unten: '#e8772c' },
    ]),
    schirmRot: schirm('#e2493f'),
    schirmBlau: schirm('#2f8fc5'),
    schirmGelb: schirm('#f2c230'),
    schaf: tierForm('schaf'),
    wimpel: wimpelkette(),
    tor: stadttor(),
    ...Object.fromEntries(zuschauerFormen().map((f, i) => [`mensch${i}`, f])),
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
    kuh: tierForm('kuh'),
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
    zielbogen: bogen('START · ZIEL', '#2fb98a'),
    'sprint-von': bogen('SPRINT · 300 m', '#f2c230', false),
    'sprint-bis': bogen('SPRINT · ZIEL', '#f2c230'),
    'berg-von': bogen('BERG · 550 m', '#ff6a5c', false),
    'berg-bis': bogen('GIPFEL', '#e2493f'),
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
    fels: new T.Color(welt.ferne === 'huegel' ? '#b09a74' : '#8b8980'),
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
  c.lerp(ort.farben.fels, felsAnteil(ort, s, quer) * (0.75 + 0.25 * n));
  return c;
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
      (i, j, p) => bodenFarbe(ort, (s0 + i * SCHRITT) % kurs.laenge, quer[j], p.y, c),
      (i, j) => [quer[j] / 5, (i * SCHRITT) / 5]), vorrat.boden);
    this._netz(flaeche(reihen, 2,
      (i, j) => { const s = s0 + i * SCHRITT; return punkt(s, j ? HALBE_STRASSE : -HALBE_STRASSE, kurs.hoehe(s) + 0.02); },
      null, (i, j) => [j, (i * SCHRITT) / 10]), vorrat.strasse);

    // Landschaft verteilen
    const z = wuerfel(platz + 1);
    const liste = {};
    const setze = (art, s, q, groesse = 1, drehung = z() * 6.28, tiefer = 0.15) => {
      if (gesperrt(welt, s, q)) return;
      (liste[art] ??= []).push({ p: punkt(s, q, boden(s, q) - tiefer), groesse, drehung, ton: 0.8 + z() * 0.36, warm: z() });
      if (art === 'laterne') (liste.schein ??= []).push({ p: punkt(s, q * 0.8, kurs.hoehe(s) + 0.08), groesse: 1, drehung: 0 });
      if (BAEUME[art] && Math.abs(q) < 75) wirfSchatten(art, s, q, groesse);
    };
    // Schatten liegt vom Baum weg in Sonnenrichtung flach auf dem Hang
    const wirfSchatten = (art, s, q, groesse) => {
      const [breit, hoch] = BAEUME[art];
      const l = Math.hypot(SONNE.x, SONNE.z);
      const r = kurs.richtung(s);
      const [dx, dz] = [-SONNE.x / l, -SONNE.z / l];
      const weit = hoch * groesse * 0.5;
      const ds = (dx * Math.sin(r) - dz * Math.cos(r)) * weit;
      const dq = (dx * Math.cos(r) + dz * Math.sin(r)) * weit;
      const h = (a, b) => (Math.abs(b) < 3.8 ? kurs.hoehe(a) + 0.03 : boden(a, b));
      const mitte = punkt(s + ds, q + dq, h(s + ds, q + dq) + 0.12);
      const spitze = punkt(s + ds * 2, q + dq * 2, h(s + ds * 2, q + dq * 2) + 0.12);
      if (Math.abs(spitze.y - mitte.y) > weit * 0.7) return; // zu steil
      (liste.schatten ??= []).push({ p: mitte, drehung: Math.atan2(dx, dz), kippen: -Math.atan2(spitze.y - mitte.y, weit), mass: [breit * groesse, 1, hoch * groesse * 1.15] });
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
    // Bauwerke
    const netz = (geo, material) => this._netz(geo, material);
    for (const b of welt.bruecken ?? []) {
      if (b.bei >= s0 && b.bei < s0 + LAENGE) baueBruecke(ort, { ...b, gelaende: boden }, punkt, netz, vorrat.bau);
    }
    for (const t of welt.tunnel ?? []) {
      if (t.bei >= s0 && t.bei < s0 + LAENGE) baueTunnel(ort, { ...t, gelaende: boden }, punkt, netz, vorrat.bau);
    }
    const querUeber = (form, s, material = vorrat.ding) => {
      const m = new T.Mesh(vorrat[form], material);
      m.position.copy(punkt(s, 0, kurs.hoehe(s)));
      m.rotation.y = -kurs.richtung(s);
      this.gruppe.add(m);
    };
    for (const t of welt.tore ?? []) {
      if (t < s0 || t >= s0 + LAENGE) continue;
      querUeber('tor', t);
      for (const q of [-24, -15, -7, 7, 15, 24]) besetzt.push([t, q]);
    }
    for (const w of welt.wertungen) {
      for (const stelle of ['von', 'bis']) {
        const s = w[stelle];
        if (s < s0 || s >= s0 + LAENGE) continue;
        const b = vorrat[`${w.art}-${stelle}`].clone();
        b.position.copy(punkt(s, 0, kurs.hoehe(s)));
        b.rotation.y = -kurs.richtung(s);
        this.gruppe.add(b);
        for (const q of [-5, 5]) besetzt.push([s, q]);
      }
    }
    if (mitte.wimpel) for (const l of [20, 62]) if (!gesperrt(welt, s0 + l, 5)) querUeber('wimpel', s0 + l, vorrat.pflanze);

    // Entlang der Straße: Zäune, Mauern, Laternen
    const laengs = (art, schritt, q, seiten) => {
      for (let l = schritt / 2; l < LAENGE; l += schritt) {
        for (const seite of seiten) if (frei(s0 + l, seite * q)) setze(art, s0 + l, seite * q, 1, -kurs.richtung(s0 + l) + (seite > 0 ? Math.PI : 0), 0.05);
      }
    };
    if (mitte.zaun) laengs('zaun', 3, 6.2, [1]);
    if (mitte.mauer) laengs('mauer', 5, 5.6, [-1, 1]);
    if (mitte.leitplanke) laengs('leitplanke', 4, 4.25, [-1]);
    if (mitte.laternen) laengs('laterne', 25, 5, [-1, 1]);

    const imFeld = (s, q) => abschnittBei(id, s).feld && Math.abs(q) > 7 && Math.abs(q) < 36;
    if (mitte.feld) {
      const rebe = mitte.feld === 'rebe';
      const lavendel = mitte.feld === 'lavendel';
      for (let l = 0; l < LAENGE; l += rebe ? 2.5 : lavendel ? 1.7 : 2) {
        for (let r = 0; r < (rebe ? 10 : 8); r++) {
          for (const seite of [-1, 1]) {
            const s = s0 + l;
            const q = seite * (8 + r * (rebe ? 2.8 : 1.9));
            if (abschnittBei(id, s).feld !== mitte.feld || !frei(s, q)) continue;
            if (rebe) setze('rebe', s, q, 1, -kurs.richtung(s), 0.05);
            else if (lavendel) setze('lavendel', s, q, 1.05, -kurs.richtung(s), 0.05);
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
    // Kleine Dinge am Rand; viele je Abschnitt = Wert aus welten.js
    const streue = (name, arten, qVon, qBis, { seite = 0, groesse = [0.9, 0.3], schau = false, tiefer = 0.05 } = {}) => {
      const n = wertBei(id, s0 + LAENGE / 2, name);
      for (let i = 0; i < n; i++) {
        const s = irgendwo();
        const q = (seite || (z() < 0.5 ? -1 : 1)) * (qVon + z() * (qBis - qVon));
        const art = Array.isArray(arten) ? arten[Math.floor(z() * arten.length)] : arten;
        const [g, dreh] = [groesse[0] + z() * groesse[1], schau ? zurStrasse(s, q) + (z() - 0.5) * 0.5 : z() * 6.28];
        if (trocken(s, q, 0.4) && frei(s, q) && !imFeld(s, q)) setze(art, s, q, g, dreh, tiefer);
      }
    };
    streue('felsen', 'felsen', 8, 45, { groesse: [0.5, 1.2], tiefer: 0.2 });
    streue('pilze', 'pilz', 5, 9, { groesse: [0.8, 1] });
    streue('holzstapel', 'holzstapel', 9, 13, { seite: 1, groesse: [0.9, 0.2] });
    streue('heuballen', 'heuballen', 12, 45);
    streue('faesser', 'fass', 6.5, 9, { schau: true });
    streue('baenke', 'bank', 6, 8, { schau: true, groesse: [1, 0] });
    streue('schirme', ['schirmRot', 'schirmBlau', 'schirmGelb'], 11, 30, { seite: -1 });
    streue('boote', 'fischerboot', 11, 26, { seite: -1 });
    streue('schafe', 'schaf', 9, 38, { seite: 1 });
    // Zuschauer: am dichtesten rund um Start und Ziel
    const amZiel = platz === 0 || platz === proRunde - 1;
    const leute = platz === 0 || amZiel ? 5 : mitte.zuschauer ?? 0; // bewusst wenige
    for (let i = 0; i < leute; i++) {
      const s = amZiel ? (platz === 0 ? s0 + 2 + z() ** 1.5 * 55 : s0 + LAENGE - 2 - z() ** 1.5 * 55) : irgendwo();
      const q = (z() < 0.5 ? -1 : 1) * (4.7 + z() * 1.5);
      // Modelle schauen nach −z, also um 180° gedreht zur Straße
      if (frei(s, q)) setze(`mensch${Math.floor(z() * 4)}`, s, q, 0.92 + z() * 0.14, zurStrasse(s, q) + Math.PI + (z() - 0.5) * 0.7, 0.02);
    }
    if (welt.wasser) {
      for (let i = 0; i < 60; i++) {
        const s = irgendwo();
        const q = -(16 + z() * 60);
        const tief = SEE_HOEHE - boden(s, q);
        if (i < wert(s, 'schilf') && tief > -0.5 && tief < 0.9) setze('schilf', s, q, 0.8 + z() * 0.6);
        if (i < wert(s, 'schwaene') && tief > 0.8 && !gesperrt(welt, s, q)) (liste.schwan ??= []).push({ p: punkt(s, q, SEE_HOEHE), groesse: 0.9 + z() * 0.5, drehung: z() * 6.28 });
      }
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
      for (const seite of mitte.leitplanke ? [1] : [-1, 1]) setze('pfosten', s0 + l, seite * 4.3, 1, -kurs.richtung(s0 + l), 0);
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
      const material = art === 'schatten' ? vorrat.fleck : art === 'schein' ? lichtMaterial() : art === 'schwan' ? vorrat.schwimmt : art.startsWith('mensch') ? vorrat.jubel
        : PFLANZEN.has(art) ? vorrat.pflanze : vorrat.ding;
      const bild = new T.InstancedMesh(vorrat[art], material, orte.length);
      const baum = !!BAEUME[art];
      orte.forEach((o, i) => {
        q.setFromEuler(e.set(o.kippen ?? 0, o.drehung, 0, 'YXZ'));
        if (o.mass) v.set(...o.mass);
        else v.setScalar(o.groesse);
        if (baum) v.y *= 0.88 + o.warm * 0.34; // kein Baum wie der andere
        bild.setMatrixAt(i, m.compose(o.p, q, v));
        if (!BUNT.has(art)) bild.setColorAt(i, c.setRGB(o.ton * (0.94 + o.warm * 0.16), o.ton, o.ton * (0.98 - o.warm * 0.14)));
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
