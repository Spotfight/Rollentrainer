// Modelle für alles, was lebt oder fährt. Vorn ist −z, Nullpunkt am Boden.

import * as T from '../lib/three.js';
import { bewegt, leuchtend, kiste, kugel, schattenBild, stab, verschmelze } from './formen.js';

export const DING = leuchtend(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
/** Für Großes in der Ferne: ohne Dunst, sonst verschwindet es. */
export const FERN = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: false });
let fleckMaterial;
let fleckForm;

/** Weicher Schatten, breite × laenge in Metern. */
export function schatten(breite, laenge) {
  fleckMaterial ??= new T.MeshBasicMaterial({ map: schattenBild(), transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  fleckForm ??= new T.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2);
  const m = new T.Mesh(fleckForm, fleckMaterial);
  m.scale.set(breite, 1, laenge);
  m.position.set(breite * 0.12, 0.05, 0);
  return m;
}

let scheinMaterial;
/** Runder oder länglicher Lichtfleck, nur nachts sichtbar. */
export function lichtMaterial() {
  if (scheinMaterial) return scheinMaterial;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,214,140,0.85)');
  g.addColorStop(0.4, 'rgba(255,196,112,0.32)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const karte = new T.CanvasTexture(c);
  karte.colorSpace = T.SRGBColorSpace;
  scheinMaterial = new T.MeshBasicMaterial({ map: karte, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  return scheinMaterial;
}

/** Scheinwerferlicht auf der Straße vor einem Fahrzeug. */
export function scheinwerfer(breite = 2, laenge = 7) {
  fleckForm ??= new T.CircleGeometry(0.5, 16).rotateX(-Math.PI / 2);
  const m = new T.Mesh(fleckForm, lichtMaterial());
  m.scale.set(breite, 1, laenge);
  m.position.set(0, 0.06, -laenge * 0.5 - 0.6);
  return m;
}

const netz = (teile, material = DING) => new T.Mesh(verschmelze(teile), material);

// ---------- Tiere ----------
// lang = Rumpflänge, hoch = Beinlänge, dick = Rumpfdicke; kopf [Größe, Halslänge, Halsneigung nach vorn 0–1]
const TIERE = {
  reh: { lang: 1.05, hoch: 0.68, dick: 0.36, fell: ['#d9b48a', '#9a6238'], kopf: [0.15, 0.48, 0.45], ohr: 0.2, bein: 0.035, spiegel: '#fff8ea' },
  hirsch: { lang: 1.35, hoch: 0.88, dick: 0.5, fell: ['#a97a4e', '#7a4c2c'], kopf: [0.19, 0.6, 0.45], ohr: 0.2, bein: 0.05, geweih: 0.75, spiegel: '#ecd9b8' },
  hase: { lang: 0.34, hoch: 0.13, dick: 0.19, fell: ['#d6c3a4', '#97795a'], kopf: [0.09, 0.08, 0.6], ohr: 0.2, bein: 0.03, spiegel: '#ffffff' },
  fuchs: { lang: 0.6, hoch: 0.3, dick: 0.2, fell: ['#f3e6d6', '#cf6a28'], kopf: [0.12, 0.16, 0.7], ohr: 0.13, bein: 0.03, schwanz: [0.5, 0.085, '#cf6a28', '#fff6ea'] },
  eichhorn: { lang: 0.2, hoch: 0.07, dick: 0.11, fell: ['#f0dcc4', '#a34d24'], kopf: [0.06, 0.05, 0.6], ohr: 0.07, bein: 0.018, schwanz: [0.26, 0.06, '#8a3d1c', '#a34d24', 1.2] },
  wildschwein: { lang: 1.05, hoch: 0.42, dick: 0.6, fell: ['#4c3d32', '#35291f'], kopf: [0.24, 0.12, 0.95], ohr: 0.14, bein: 0.055, schnauze: 0.32 },
  frischling: { lang: 0.45, hoch: 0.17, dick: 0.26, fell: ['#c79d6a', '#8a6139'], kopf: [0.11, 0.06, 0.95], ohr: 0.07, bein: 0.025, schnauze: 0.14, streifen: '#e6cf9c' },
  pferd: { lang: 1.55, hoch: 0.95, dick: 0.62, fell: ['#8a5230', '#6e3d22'], kopf: [0.22, 0.8, 0.6], ohr: 0.15, bein: 0.07, schnauze: 0.32, maehne: '#1f1511', schwanz: [0.75, 0.07, '#1f1511', '#1f1511', -0.9] },
  schimmel: { lang: 1.55, hoch: 0.95, dick: 0.62, fell: ['#cfcac0', '#efece6'], kopf: [0.22, 0.8, 0.6], ohr: 0.15, bein: 0.07, schnauze: 0.32, maehne: '#ffffff', schwanz: [0.75, 0.07, '#ffffff', '#ffffff', -0.9] },
  kuh: { lang: 1.6, hoch: 0.72, dick: 0.78, fell: ['#d8c4a4', '#8b5a36'], kopf: [0.26, 0.4, 0.95], ohr: 0.18, bein: 0.075, schnauze: 0.26, horn: '#efe8d6', fleck: '#f3ece0', schwanz: [0.7, 0.03, '#8b5a36', '#5a3a22', -1.3] },
  schaf: { lang: 0.95, hoch: 0.38, dick: 0.66, fell: ['#ded7c6', '#f7f3e8'], kopf: [0.15, 0.2, 0.9], ohr: 0.12, bein: 0.045, gesicht: '#3a322c' },
  ziege: { lang: 0.85, hoch: 0.48, dick: 0.4, fell: ['#efe9dc', '#cbbca2'], kopf: [0.13, 0.32, 0.5], ohr: 0.12, bein: 0.04, horn: '#6f6350', schwanz: [0.12, 0.03, '#fff', '#fff', 0.8] },
  hund: { lang: 0.62, hoch: 0.36, dick: 0.24, fell: ['#f6efe0', '#c98c47'], kopf: [0.13, 0.18, 0.6], ohr: 0.12, bein: 0.035, schwanz: [0.32, 0.03, '#c98c47', '#fff6e4', 1] },
  katze: { lang: 0.4, hoch: 0.2, dick: 0.14, fell: ['#f4efe8', '#5f5a55'], kopf: [0.085, 0.1, 0.6], ohr: 0.07, bein: 0.022, schwanz: [0.36, 0.02, '#5f5a55', '#5f5a55', 1.4] },
  murmeltier: { lang: 0.4, hoch: 0.1, dick: 0.24, fell: ['#d3b183', '#8d6a43'], kopf: [0.1, 0.06, 0.6], ohr: 0.04, bein: 0.03, schwanz: [0.16, 0.04, '#5d4630', '#3f3022'] },
  schildkroete: { lang: 0.34, hoch: 0.07, dick: 0.3, fell: ['#7a6a3c', '#4e5a2e'], kopf: [0.055, 0.1, 0.8], ohr: 0, bein: 0.035 },
};

/** Körperteile eines Tieres und seine Beine (Drehpunkt an der Hüfte). */
function tierTeile(art) {
  const t = TIERE[art];
  const [unten, oben] = t.fell;
  const y = t.hoch + t.dick * 0.42;
  const fell = (x, h) => {
    if (t.fleck && Math.sin(x * 9 + h * 7) + Math.sin(h * 11 - x * 4) > 0.75) return t.fleck;
    if (t.streifen && Math.abs(Math.sin(x * 26)) > 0.75) return t.streifen;
    return h > y - t.dick * 0.12 ? oben : unten;
  };
  const rumpf = new T.SphereGeometry(0.5, 10, 7).scale(t.dick * 0.92, t.dick, t.lang * 1.08).translate(0, y, 0);
  const teile = [{ geo: rumpf, farbe: (x, h, z) => (t.streifen ? fell(x, h) : fell(z, h)) }];
  const [kr, hals, vor] = t.kopf;
  const ansatz = [0, y + t.dick * 0.18, -t.lang * 0.42];
  const kopf = [0, ansatz[1] + hals * (1 - vor * 0.75), ansatz[2] - hals * vor - kr * 0.4];
  teile.push({ geo: stab(ansatz, kopf, t.dick * 0.27, kr * 0.62, 7), unten: t.gesicht ?? oben, oben: t.gesicht ?? oben });
  const s = t.schnauze ?? kr * 1.3;
  teile.push({ geo: kugel(kr).scale(0.78, 0.86, 1.05).translate(...kopf), unten: t.gesicht ?? oben, oben: t.gesicht ?? oben });
  teile.push({ geo: stab([0, kopf[1] - kr * 0.1, kopf[2] - kr * 0.5], [0, kopf[1] - kr * 0.55, kopf[2] - kr * 0.5 - s], kr * 0.6, kr * 0.34, 6), unten: t.gesicht ?? unten, oben: t.gesicht ?? oben });
  teile.push({ geo: kugel(kr * 0.2, 0, kopf[1] - kr * 0.5, kopf[2] - kr * 0.5 - s, 0), unten: '#1c1614' });
  for (const x of [-1, 1]) {
    teile.push({ geo: kugel(kr * 0.14, x * kr * 0.68, kopf[1] + kr * 0.15, kopf[2] - kr * 0.55, 0), unten: '#120d0b' });
    if (t.ohr) teile.push({ geo: new T.ConeGeometry(t.ohr * 0.3, t.ohr, 4).scale(1, 1, 0.45).rotateZ(-x * 0.35).translate(x * kr * 0.55, kopf[1] + kr * 0.6 + t.ohr * 0.4, kopf[2] + kr * 0.25), unten: t.gesicht ?? oben });
    if (t.horn) teile.push({ geo: new T.ConeGeometry(kr * 0.13, kr * 0.8, 5).rotateX(0.4).rotateZ(-x * 0.6).translate(x * kr * 0.5, kopf[1] + kr, kopf[2] + kr * 0.4), unten: t.horn });
    if (t.geweih) {
      const f = [x * kr * 0.35, kopf[1] + kr * 0.7, kopf[2]];
      const m = [x * t.geweih * 0.45, f[1] + t.geweih * 0.55, f[2] + 0.12];
      const e = [x * t.geweih * 0.42, f[1] + t.geweih, f[2] - 0.05];
      teile.push({ geo: stab(f, m, 0.03, 0.022, 5), unten: '#d8c7a2' }, { geo: stab(m, e, 0.022, 0.01, 5), unten: '#efe3c6' },
        { geo: stab([(f[0] + m[0]) / 2, (f[1] + m[1]) / 2, f[2]], [x * t.geweih * 0.35, m[1], f[2] - 0.25], 0.02, 0.008, 5), unten: '#efe3c6' },
        { geo: stab(m, [x * t.geweih * 0.72, f[1] + t.geweih * 0.85, f[2] + 0.1], 0.018, 0.008, 5), unten: '#efe3c6' });
    }
  }
  if (t.maehne) teile.push({ geo: stab([0, ansatz[1] + t.dick * 0.28, ansatz[2] + 0.12], [0, kopf[1] + kr, kopf[2] + kr * 0.7], 0.07, 0.05, 4), unten: t.maehne });
  if (t.spiegel) teile.push({ geo: kugel(t.dick * 0.2, 0, y + t.dick * 0.16, t.lang * 0.5, 0), unten: t.spiegel });
  if (t.schwanz) {
    const [l, r, f0, f1, hebt = 0.1] = t.schwanz;
    const a = [0, y + t.dick * 0.25, t.lang * 0.5];
    const e = [0, a[1] + Math.sin(hebt) * l, a[2] + Math.cos(hebt) * l];
    teile.push({ geo: stab(a, e, r * 0.6, r * 1.15, 6), unten: f0 }, { geo: kugel(r * 1.15, ...e, 0), unten: f1 });
  }
  const laenge = t.hoch + t.dick * 0.12;
  const bein = [
    { geo: stab([0, 0, 0], [0, -laenge * 0.5, 0.02], t.bein * 1.6, t.bein, 5), unten: oben },
    { geo: stab([0, -laenge * 0.5, 0.02], [0, -laenge, 0], t.bein, t.bein * 0.85, 5), unten: t.gesicht ?? unten },
  ];
  const huefte = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => [x * t.dick * 0.26, laenge, z * t.lang * 0.36]);
  return { teile, bein, huefte, masse: t };
}

/** Stehendes Tier als eine Form (für Herden). */
export function tierForm(art) {
  const { teile, bein, huefte } = tierTeile(art);
  return verschmelze([...teile, ...huefte.flatMap((h) => bein.map((b) => ({ ...b, geo: b.geo.clone().translate(...h) })))]);
}

const formen = {};

export class Tier {
  constructor(art) {
    const f = (formen[art] ??= (() => {
      const t = tierTeile(art);
      return { koerper: verschmelze(t.teile), bein: verschmelze(t.bein), huefte: t.huefte, masse: t.masse };
    })());
    this.gruppe = new T.Group();
    this.innen = new T.Group();
    this.innen.add(new T.Mesh(f.koerper, DING));
    this.beine = f.huefte.map((h) => {
      const b = new T.Mesh(f.bein, DING);
      b.position.set(...h);
      this.innen.add(b);
      return b;
    });
    this.gruppe.add(this.innen, schatten(f.masse.dick * 2.2, f.masse.lang * 1.7));
    this.masse = f.masse;
    this.phase = Math.random() * 6;
  }

  /** tempo in m/s; springt = Sätze statt Trab. */
  bewege(dt, tempo, springt = false) {
    const l = this.masse.hoch * 2.6 + 0.2;
    this.phase += (dt * tempo * 6.28) / (l * (springt ? 2.4 : 1));
    const weite = Math.min(0.75, tempo * 0.35);
    const versatz = springt ? [0, 0.4, 2.6, 3] : [0, Math.PI, Math.PI, 0];
    this.beine.forEach((b, i) => { b.rotation.x = Math.sin(this.phase + versatz[i]) * weite; });
    this.innen.position.y = springt && tempo ? Math.max(0, Math.sin(this.phase)) * this.masse.hoch * 0.8 : 0;
    this.innen.rotation.x = springt && tempo ? Math.cos(this.phase) * 0.22 : 0;
  }
}

// ---------- Menschen ----------
const HAUT = ['#e3b08c', '#c98d66', '#8d5a3c', '#f0c6a4'];
const HAAR = ['#2b1d14', '#6b4426', '#c79a4f', '#8f8a85', '#a2492a'];
const KLEID = ['#e2493f', '#2f7fb5', '#f2b21c', '#7a4fb0', '#f4f6f5', '#ec7fa8', '#2fa36b', '#f08a3c'];
const eins = (liste) => liste[Math.floor(Math.random() * liste.length)];

/** Kopf, Hals und Rumpf; Hüfte auf Höhe 0.92. */
function rumpfTeile({ haut, haar, hemd, hose, zopf, kappe }) {
  return [
    { geo: new T.CylinderGeometry(0.19, 0.145, 0.5, 9).scale(1, 1, 0.62).translate(0, 1.2, 0), unten: hemd },
    { geo: kugel(0.19, 0, 1.42, 0).scale(1, 1, 0.64), unten: hemd },
    { geo: new T.CylinderGeometry(0.15, 0.155, 0.17, 9).scale(1, 1, 0.68).translate(0, 0.92, 0), unten: hose },
    { geo: stab([0, 1.45, 0], [0, 1.6, -0.02], 0.05), unten: haut },
    { geo: kugel(0.105, 0, 1.69, -0.02).scale(0.92, 1, 1), unten: haut },
    { geo: kugel(0.114, 0, 1.735, 0.012).scale(0.95, 0.9, 1), unten: kappe ?? haar },
    ...(kappe ? [{ geo: kiste(0.13, 0.02, 0.12, 0, 1.75, -0.14), unten: kappe }] : []),
    ...(zopf ? [{ geo: stab([0, 1.73, 0.1], [0, 1.5, 0.2], 0.04, 0.015), unten: haar }] : []),
  ];
}
const arm = (haut, hemd, gebeugt) => [
  { geo: stab([0, 0, 0], [0, -0.27, 0.02], 0.05, 0.042), unten: hemd },
  { geo: gebeugt ? stab([0, -0.27, 0.02], [0, -0.2, -0.24], 0.036, 0.028) : stab([0, -0.27, 0.02], [0, -0.53, -0.03], 0.036, 0.028), unten: haut },
];

export class Laeufer {
  /** art: 'joggen' | 'gehen'; mitHund: Hund läuft nebenher. */
  constructor() {
    const o = { haut: eins(HAUT), haar: eins(HAAR), hemd: eins(KLEID), hose: eins(['#1d232b', '#2c3c55', '#3b3b3b']), zopf: Math.random() < 0.5, kappe: Math.random() < 0.3 ? eins(KLEID) : null };
    this.gruppe = new T.Group();
    this.innen = new T.Group();
    this.gruppe.add(this.innen, schatten(0.7, 0.7));
    this.innen.add(netz(rumpfTeile(o)));
    const armForm = verschmelze(arm(o.haut, o.hemd, true));
    this.arme = [-1, 1].map((x) => this._glied(armForm, this.innen, x * 0.225, 1.45));
    const oben = verschmelze([{ geo: stab([0, 0, 0], [0, -0.44, 0], 0.085, 0.056, 8), unten: o.hose }]);
    const unten = verschmelze([
      { geo: stab([0, 0, 0], [0, -0.4, 0], 0.054, 0.034, 7), unten: o.haut },
      { geo: kiste(0.085, 0.08, 0.26, 0, -0.44, -0.05), unten: eins(['#f2f2f2', '#ff6a3d', '#38c6d9']) },
    ]);
    this.beine = [-1, 1].map((x) => {
      const bein = this._glied(oben, this.innen, x * 0.085, 0.92);
      bein.unten = this._glied(unten, bein, 0, -0.44);
      return bein;
    });
    this.phase = Math.random() * 6;
  }

  _glied(form, eltern, x, y) {
    const m = new T.Mesh(form, DING);
    m.position.set(x, y, 0);
    eltern.add(m);
    return m;
  }

  bewege(dt, tempo) {
    const rennt = tempo > 2;
    this.phase += dt * (rennt ? 8.6 : 2.2 + tempo * 2.6);
    const w = rennt ? 0.72 : 0.4;
    this.beine.forEach((b, i) => {
      const p = this.phase + i * Math.PI;
      b.rotation.x = Math.sin(p) * w + (rennt ? 0.18 : 0);
      b.unten.rotation.x = -(rennt ? 0.25 : 0.05) - Math.max(0, Math.cos(p)) * (rennt ? 1.35 : 0.65);
    });
    this.arme.forEach((a, i) => { a.rotation.x = -Math.sin(this.phase + i * Math.PI) * w * 0.8; });
    this.innen.position.y = Math.abs(Math.cos(this.phase)) * (rennt ? 0.07 : 0.025) - 0.02;
    this.innen.rotation.x = rennt ? -0.09 : 0;
  }
}

/** Stehende Zuschauer, Arme oben (jubeln über das Material). */
export function zuschauerFormen() {
  return [0, 1, 2, 3].map((i) => {
    const o = { haut: HAUT[i], haar: HAAR[i], hemd: KLEID[i], hose: ['#2c3c55', '#3b3b3b', '#7b6a52', '#24303a'][i], zopf: i === 1, kappe: i === 3 ? KLEID[5] : null };
    const teile = rumpfTeile(o);
    for (const x of [-1, 1]) {
      const hoch = i !== 2 || x > 0;
      const hand = hoch ? [x * 0.34, 1.98, -0.1] : [x * 0.3, 0.95, -0.05];
      const ell = hoch ? [x * 0.33, 1.68, -0.05] : [x * 0.27, 1.18, 0.02];
      teile.push({ geo: stab([x * 0.21, 1.45, 0], ell, 0.05, 0.042), unten: o.hemd }, { geo: stab(ell, hand, 0.036, 0.03), unten: o.haut });
      teile.push({ geo: stab([x * 0.085, 0.92, 0], [x * 0.11, 0.06, 0], 0.082, 0.05), unten: o.hose }, { geo: kiste(0.09, 0.08, 0.24, x * 0.11, 0.04, -0.05), unten: '#2a2522' });
      if (i === 0 && x > 0) teile.push({ geo: stab(hand, [x * 0.4, 2.5, -0.1], 0.012), unten: '#ddd' }, { geo: kiste(0.02, 0.3, 0.45, x * 0.4, 2.36, 0.13), unten: '#7fd8b0' });
    }
    return verschmelze(teile);
  });
}

// ---------- Fahrzeuge ----------
const raeder = (r, orte, b = 0.18) => orte.flatMap(([x, z]) => [
  { geo: new T.CylinderGeometry(r, r, b, 12).rotateZ(Math.PI / 2).translate(x, r, z), unten: '#1b1d20' },
  { geo: new T.CylinderGeometry(r * 0.55, r * 0.55, b + 0.03, 8).rotateZ(Math.PI / 2).translate(x, r, z), unten: '#c9ced2' }]);
const GLAS = '#38505f';
const FAHRZEUGE = {
  kleinwagen: () => { const f = eins(['#d8382c', '#8fd0c4', '#f3ecd8', '#f2c230']); return [
    { geo: kiste(1.36, 0.55, 2.9, 0, 0.58, 0), unten: f }, { geo: new T.CylinderGeometry(0.75, 0.94, 0.62, 4).rotateY(Math.PI / 4).scale(1, 1, 1.35).translate(0, 1.13, 0.2), unten: GLAS },
    { geo: kiste(1.02, 0.07, 1.4, 0, 1.46, 0.2), unten: f }, { geo: kiste(1.4, 0.12, 0.12, 0, 0.42, -1.48), unten: '#dfe3e6' },
    ...[-0.48, 0.48].map((x) => ({ geo: kugel(0.12, x, 0.7, -1.44), unten: '#fff8dc' })), ...raeder(0.29, [[-0.62, -0.95], [0.62, -0.95], [-0.62, 0.95], [0.62, 0.95]])]; },
  bulli: () => { const f = eins(['#2f9fb0', '#e2733c', '#7fae4a']); return [
    { geo: kiste(1.55, 0.75, 4, 0, 0.75, 0), unten: f }, { geo: kiste(1.5, 0.75, 3.85, 0, 1.45, 0), unten: '#f7f3e8' },
    { geo: kiste(1.53, 0.42, 3.3, 0, 1.45, 0.1), unten: GLAS }, { geo: kiste(1.25, 0.45, 0.08, 0, 1.45, -1.93), unten: GLAS },
    { geo: kiste(0.55, 0.1, 2.1, -0.4, 1.9, 0.2), unten: '#fbe08a', oben: '#f08a3c' }, { geo: kiste(0.5, 0.1, 2.2, 0.35, 1.9, 0.1), unten: '#ffffff', oben: '#38c6d9' },
    ...[-0.5, 0.5].map((x) => ({ geo: kugel(0.14, x, 0.8, -2), unten: '#fff8dc' })), ...raeder(0.32, [[-0.68, -1.25], [0.68, -1.25], [-0.68, 1.25], [0.68, 1.25]])]; },
  postbus: () => [
    { geo: kiste(1.85, 1.1, 6.6, 0, 0.95, 0), unten: '#f5c518' }, { geo: kiste(1.8, 0.85, 6.3, 0, 1.9, 0), unten: GLAS },
    { geo: kiste(1.85, 0.22, 6.6, 0, 2.42, 0), unten: '#f5c518' }, { geo: kiste(1.87, 0.12, 6.62, 0, 1.1, 0), unten: '#c8321f' },
    ...[-0.65, 0.65].map((x) => ({ geo: kugel(0.14, x, 0.75, -3.3), unten: '#fff8dc' })), ...raeder(0.42, [[-0.8, -2.2], [0.8, -2.2], [-0.8, 2.1], [0.8, 2.1]])],
  traktor: () => [
    { geo: kiste(0.75, 0.6, 1.7, 0, 1.05, -0.65), unten: '#c8321f' }, { geo: kiste(1.05, 0.5, 0.9, 0, 1.0, 0.55), unten: '#a8281a' },
    ...[[-0.5, 0.1], [0.5, 0.1], [-0.5, 1], [0.5, 1]].map(([x, z]) => ({ geo: stab([x, 1.2, z], [x, 2.35, z], 0.035), unten: '#30363b' })),
    { geo: kiste(1.25, 0.09, 1.2, 0, 2.38, 0.55), unten: '#c8321f' }, { geo: stab([0.25, 1.3, -1.1], [0.25, 2.1, -1.1], 0.045), unten: '#30363b' },
    ...rumpfTeile({ haut: HAUT[0], haar: HAAR[3], hemd: '#3f6f9f', hose: '#2c3c55' }).map((t) => ({ ...t, geo: t.geo.translate(0, 0.25, 0.65) })),
    ...raeder(0.72, [[-0.72, 0.6], [0.72, 0.6]], 0.36), ...raeder(0.4, [[-0.6, -1.2], [0.6, -1.2]], 0.24)],
  vespa: () => { const f = eins(['#8fd0c4', '#f3ecd8', '#d8382c']); const h = eins(KLEID); return [
    { geo: kiste(0.36, 0.42, 0.7, 0, 0.55, 0.42), unten: f }, { geo: kiste(0.3, 0.08, 0.7, 0, 0.3, -0.12), unten: f },
    { geo: kiste(0.44, 0.65, 0.08, 0, 0.62, -0.5), unten: f }, { geo: stab([0, 0.9, -0.5], [0, 1.02, -0.46], 0.06), unten: f },
    { geo: kiste(0.62, 0.05, 0.05, 0, 1.04, -0.45), unten: '#30363b' }, { geo: kugel(0.09, 0, 0.98, -0.56), unten: '#fff8dc' }, { geo: kiste(0.28, 0.1, 0.6, 0, 0.81, 0.4), unten: '#4a3528' },
    ...rumpfTeile({ haut: HAUT[1], haar: HAAR[0], hemd: h, hose: '#2c3c55', kappe: '#f4f6f5' }).map((t) => ({ ...t, geo: t.geo.translate(0, 0.02, 0.3) })),
    ...[-1, 1].flatMap((x) => [{ geo: stab([x * 0.2, 1.42, 0.3], [x * 0.27, 1.06, -0.42], 0.05, 0.035), unten: h }, { geo: stab([x * 0.1, 0.92, 0.3], [x * 0.17, 0.78, -0.15], 0.08, 0.06), unten: '#2c3c55' }, { geo: stab([x * 0.17, 0.78, -0.15], [x * 0.15, 0.36, -0.1], 0.055, 0.045), unten: '#2c3c55' }]),
    ...raeder(0.22, [[0, -0.6], [0, 0.6]], 0.1)]; },
};
export function fahrzeug(art) {
  const g = new T.Group();
  g.add(netz(FAHRZEUGE[art]()));
  g.add(art === 'vespa' ? schatten(1, 2.2) : art === 'postbus' ? schatten(3, 8.6) : schatten(2.6, 5));
  g.add(scheinwerfer(art === 'vespa' ? 2.4 : 4, 11));
  return g;
}

// ---------- Vögel und Schmetterlinge ----------
/** Flügelschlag auf der Grafikkarte: je weiter außen, desto stärker. */
const fluegel = (tempo) => bewegt(`
  float schlag = sin(zeit * ${tempo.toFixed(1)} + float(gl_InstanceID) * 1.9);
  transformed.y += abs(position.x) * schlag * weite;
  transformed.x *= 1.0 - 0.25 * abs(schlag) * min(weite, 1.0);`, { userData: { kopf: 'uniform float weite;', uniforms: { weite: { value: 0.7 } } } });

function dreiecke(punkte, farbe) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(punkte.flat(), 3));
  return { geo: g, unten: farbe };
}

/** Schwarm als ein Netz; setze(i, ort, drehung, groesse) platziert ein Tier. */
export class Schwarm {
  constructor(anzahl, { farbe = '#f7f7f4', spitze = '#4a4f54', tempo = 9, falter = false, spann = 0.62 } = {}) {
    this.material = fluegel(tempo);
    this.weite = this.material.userData.uniforms.weite;
    const teile = falter ? [] : [{ geo: kugel(0.09).scale(0.8, 0.8, 2.6), unten: farbe }, { geo: new T.ConeGeometry(0.03, 0.1, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.27), unten: '#f0a35e' }];
    for (const x of [-1, 1]) {
      const m = x * spann * 0.55;
      teile.push(dreiecke([[0, 0.02, -0.12], [m, 0.03, -0.17], [0, 0.02, 0.14]], farbe), dreiecke([[m, 0.03, -0.17], [m, 0.03, 0.06], [0, 0.02, 0.14]], farbe),
        dreiecke([[m, 0.03, -0.17], [x * spann, 0.02, falter ? -0.24 : 0.04], [m, 0.03, 0.06]], falter ? farbe : spitze));
    }
    this.netz = new T.InstancedMesh(verschmelze(teile), this.material, anzahl);
    this.netz.frustumCulled = false;
    this.anzahl = anzahl;
    this._m = new T.Matrix4();
    this._q = new T.Quaternion();
    this._e = new T.Euler();
    this._v = new T.Vector3();
  }

  setze(i, ort, richtung, groesse = 1, kippen = 0) {
    this._q.setFromEuler(this._e.set(0, -richtung, kippen, 'YXZ'));
    this.netz.setMatrixAt(i, this._m.compose(ort, this._q, this._v.setScalar(groesse)));
    this.netz.instanceMatrix.needsUpdate = true;
  }

  entsorge() { this.netz.geometry.dispose(); this.material.dispose(); this.netz.dispose(); }
}

export const FALTER = ['#f2b21c', '#e86a4c', '#7fa8f0', '#ffffff'];

// ---------- Wasser und Luft ----------
export const delfin = () => netz([
  { geo: new T.SphereGeometry(0.5, 10, 8).scale(0.62, 0.66, 2.3), farbe: (x, y) => (y < -0.1 ? '#dfe7ea' : '#5f7688') },
  { geo: stab([0, 0, -1.05], [0, -0.06, -1.5], 0.12, 0.05), unten: '#5f7688' },
  { geo: new T.ConeGeometry(0.2, 0.5, 4).scale(0.25, 1, 1).rotateX(0.5).translate(0, 0.45, 0.1), unten: '#4d6476' },
  { geo: new T.ConeGeometry(0.45, 0.5, 4).scale(1, 1, 0.2).rotateX(-Math.PI / 2).translate(0, 0, 1.25), unten: '#4d6476' }]);

export const segelboot = (farbe) => netz([
  { geo: new T.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(2.2, 2, 7), unten: farbe, oben: '#ffffff' },
  { geo: kiste(1.1, 0.5, 2, 0, 0.2, 0.6), unten: '#e9dfca' }, { geo: stab([0, 0, -0.3], [0, 8.6, -0.3], 0.07), unten: '#d8d8d8' },
  dreiecke([[0.05, 1.2, -0.15], [0.5, 1.2, 3.1], [0.05, 8.4, -0.25]], '#ffffff'),
  dreiecke([[0, 1, -3.2], [0.45, 1.1, -0.5], [0, 7.4, -0.35]], farbe)], FERN);

export const dampfer = () => netz([
  { geo: kiste(5.4, 2, 30, 0, 0.6, 0), unten: '#ffffff', oben: '#f4f6f5' }, { geo: stab([0, 0.6, -15], [0, 0.9, -20], 2.5, 0.3, 6), unten: '#ffffff' },
  { geo: kiste(5.45, 0.4, 30.1, 0, 0.1, 0), unten: '#b83227' }, { geo: kiste(4.6, 1.9, 21, 0, 2.6, 1), unten: '#f7f3e8' }, { geo: kiste(4.65, 0.8, 20, 0, 2.7, 1), unten: GLAS },
  { geo: kiste(3.4, 1.7, 9, 0, 4.4, -2), unten: '#ffffff' }, { geo: kiste(3.45, 0.7, 8, 0, 4.5, -2), unten: GLAS },
  { geo: stab([0, 4, 5], [0, 9, 5.4], 0.8, 0.75, 10), unten: '#d8382c' }, { geo: stab([0, 7.6, 5.28], [0, 9.1, 5.42], 0.8, 0.78, 10), unten: '#1b1d20' }], FERN);

export function ballon(farben) {
  return netz([
    { geo: new T.SphereGeometry(8, 16, 12).scale(1, 1.08, 1).translate(0, 19, 0), farbe: (x, y, z) => farben[(Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) % 16) % farben.length] },
    { geo: new T.CylinderGeometry(5.6, 1.3, 6.4, 16, 1, true).translate(0, 10.4, 0), farbe: (x, y, z) => farben[(Math.floor((Math.atan2(z, x) / Math.PI + 1) * 8) % 16) % farben.length] },
    { geo: kiste(1.8, 1.4, 1.8, 0, 3, 0), unten: '#6d4a30', oben: '#9a6d46' },
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => ({ geo: stab([x * 0.85, 3.6, z * 0.85], [x * 0.95, 7.4, z * 0.95], 0.04), unten: '#5a4636' }))], FERN);
}

export const gleitschirm = (farbe) => netz([
  { geo: new T.CylinderGeometry(6, 6, 2.6, 10, 1, true, Math.PI * 0.22, Math.PI * 0.56).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), farbe: (x) => (Math.floor(x + 20) % 3 ? farbe : '#ffffff') },
  { geo: stab([0, -0.6, 0], [0, -1.6, 0], 0.25, 0.2), unten: '#24303a' }], FERN);

export function windrad() {
  const g = new T.Group();
  g.add(netz([{ geo: stab([0, -10, 0], [0, 60, 0], 2, 1.1, 10), unten: '#e7ebec', oben: '#ffffff' }, { geo: kiste(2.4, 2.4, 6, 0, 61, 0.5), unten: '#f4f6f5' }], FERN));
  g.rotor = netz([0, 1, 2].map((i) => ({ geo: new T.ConeGeometry(1.5, 27, 4).scale(1, 1, 0.25).translate(0, 13.5, 0).rotateZ((i * Math.PI * 2) / 3), unten: '#f7f9f9' })), FERN);
  g.rotor.position.set(0, 61, -3.2);
  g.add(g.rotor);
  return g;
}

export const gondel = () => netz([
  { geo: kiste(3, 2.4, 4, 0, -4.4, 0), unten: '#c8321f' }, { geo: kiste(3.05, 1.1, 4.05, 0, -4, 0), unten: GLAS },
  { geo: kiste(3.1, 0.25, 4.1, 0, -3.1, 0), unten: '#f4f6f5' }, { geo: stab([0, -3.1, 0], [0, 0.2, 0], 0.12), unten: '#30363b' }], FERN);
