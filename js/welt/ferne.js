// Alles, was weit weg ist und mit der Kamera mitzieht: Himmel, Fernland, Wasser.
// Licht und Dunst sind fest in die Farben eingerechnet – das spart Rechenzeit.

import * as T from '../lib/three.js';
import { rauschen, wolkig, stufe } from './zufall.js';

import { SEE_HOEHE } from './bauwerke.js';
import { DUNST, DUNST_MEHR, LICHT, SCHNEE, ZEIT } from './formen.js';
export const SONNE = new T.Vector3(-0.8, 0.5, 0.22).normalize();

const eine = (liste) => liste[Math.floor(Math.random() * liste.length)];

/**
 * Himmel als einmal gemaltes Bild; unten gespiegelt, damit der See ihn zeigt.
 * Malt in kleinen Stücken (Generator), damit es während der Fahrt nicht ruckelt.
 */
export function* maleHimmel({ oben, mitte, unten, wolken, wolkenFarbe, sonnenHoehe, schein: scheinFarbe, scheinKraft, nacht }) {
  const sonne = new T.Vector3(SONNE.x, sonnenHoehe, SONNE.z).normalize();
  const B = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = B;
  c.height = H;
  const ctx = c.getContext('2d');
  const bild = ctx.createImageData(B, H);
  for (let y = 0; y < H; y++) {
    if (y % 4 === 3) yield;
    const hoch = 1 - y / (H - 1); // 1 = Zenit, 0 = Horizont
    for (let x = 0; x < B; x++) {
      const w = (x / B) * Math.PI * 2;
      const a = hoch < 0.3 ? unten : mitte;
      const b = hoch < 0.3 ? mitte : oben;
      const t = hoch < 0.3 ? hoch / 0.3 : (hoch - 0.3) / 0.7;
      // Wolken: im Kreis abgetastet, damit keine Naht entsteht; zum Horizont hin flacher.
      const r = 2.2;
      const n = wolkig(Math.cos(w) * r + 5, Math.sin(w) * r + 5 + hoch * 9, 5);
      const wolke = stufe(0.5, 0.74, n) * stufe(0.05, 0.2, hoch) * (1 - stufe(0.55, 0.95, hoch)) * wolken;
      // Schein um die Sonne
      const el = (hoch * Math.PI) / 2;
      const nah = Math.max(0, Math.cos(el) * Math.sin(w) * sonne.x - Math.cos(el) * Math.cos(w) * sonne.z + Math.sin(el) * sonne.y);
      const schein = (nacht ? nah ** 60 * 0.16 + (nah > 0.9992 ? 1 : 0) : nah ** 12 * 0.45 + nah ** 350 * 0.9) * scheinKraft;
      const i = (y * B + x) * 4;
      for (let k = 0; k < 3; k++) {
        const f = a[k] + (b[k] - a[k]) * t;
        const mitWolke = f + (wolkenFarbe[k] - f) * wolke;
        bild.data[i + k] = mitWolke + (scheinFarbe[k] - mitWolke) * Math.min(1, schein);
      }
      bild.data[i + 3] = 255;
    }
  }
  ctx.putImageData(bild, 0, 0);
  if (nacht) {
    for (let i = 0; i < 750 * scheinKraft; i++) {
      const hoch = Math.random() ** 0.8;
      ctx.fillStyle = `rgba(${eine([255, 215, 240])},${eine([235, 245, 255])},255,${0.25 + Math.random() ** 3 * 0.75})`;
      ctx.fillRect(Math.random() * B, (1 - hoch) * H * 0.93, 0.7 + Math.random() * 0.5, 0.7 + Math.random() * 0.5);
    }
  }
  const karte = new T.CanvasTexture(c);
  karte.colorSpace = T.SRGBColorSpace;
  karte.wrapS = T.RepeatWrapping;

  const geo = new T.SphereGeometry(7000, 48, 24);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    // v nur aus dem Betrag der Höhe: untere Hälfte = Spiegelbild
    uv.setY(i, Math.asin(Math.min(1, Math.abs(pos.getY(i)) / 7000)) / (Math.PI / 2));
    // Die Kugel beginnt bei −x; das Bild bei −z (Fahrtrichtung), im Uhrzeigersinn.
    const u = uv.getX(i);
    uv.setX(i, u - 0.25);
  }
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: karte, side: T.BackSide, fog: false, transparent: true, depthWrite: false }));
  m.renderOrder = -10;
  return m;
}

/** Bergkämme: gefaltetes Rauschen ergibt scharfe Grate (0–ca. 1). */
function grate(x, z) {
  let summe = 0;
  let kraft = 0.55;
  let f = 1 / 1150;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(rauschen(x * f + 40, z * f + 70) * 2 - 1);
    summe += kraft * n * n;
    f *= 2.1;
    kraft *= 0.47;
  }
  return summe;
}

const TIEF = -9; // Seegrund

// Höhe des Fernlands je Art. quer = Abstand zur Straße (rechts positiv), h = Straßenhöhe dort.
// Nahe der Straße liegt es immer etwas unter dem genauen Gelände der Abschnitte.
const FERNLAND = {
  berge: (x, z, quer, h) => {
    if (quer <= 0) return TIEF;
    const land = TIEF + (h - 5 - TIEF) * stufe(0, 110, quer);
    const huegel = stufe(190, 480, quer) * (25 + 60 * wolkig(x / 260, z / 260, 3));
    return land + huegel + stufe(380, 2500, quer) * (0.55 + 0.75 * rauschen(x / 2300 + 7, z / 2300 + 3)) * grate(x, z) * 1500;
  },
  huegel: (x, z, quer, h) => {
    const a = Math.abs(quer);
    const huegel = stufe(200, 800, a) * (10 + 190 * wolkig(x / 700 + 5, z / 700 + 5, 3) ** 1.5);
    return h - 9 + huegel + stufe(2600, 4600, a) * grate(x + 900, z) * 620;
  },
  insel: (x, z, quer, h) => {
    if (quer > 0) return TIEF + (h - 5 - TIEF) * stufe(0, 110, quer) + stufe(170, 640, quer) * (70 + 330 * grate(x * 1.6, z * 1.6));
    // Draußen im Meer ein paar kleine Inseln
    return TIEF + stufe(1300, 2000, -quer) * stufe(0.6, 0.78, rauschen(x / 900 + 21, z / 900 + 8)) * (90 + 260 * grate(x, z));
  },
};

/** Höhe des Fernlands an einem Weltort (für Seilbahn, Windräder …). */
export function fernHoehe(welt, kurs, x, z) {
  const n = kurs.naechste(x, z);
  return FERNLAND[welt.ferne](x - kurs.mitte.x, z - kurs.mitte.z, n.quer, kurs.hoehe(n.s));
}

const F = (hex) => new T.Color(hex);
const FELDER = ['#a9a552', '#c9b862', '#8f9a48', '#d6c072', '#b58f52', '#7f8c45'].map(F);
const BODEN = {
  berge(c, x, z, h, steil, fleck) {
    c.copy(F_WIESE).lerp(F_WALD, stufe(0.3, 0.55, fleck + h / 900));
    c.lerp(F_FELS, stufe(230, 400, h + fleck * 120));
    // Schnee liegt oben und bleibt an steilen Wänden nicht haften.
    c.lerp(F_SCHNEE, stufe(400, 620, h + fleck * 200) * stufe(0.22, 0.46, steil));
  },
  huegel(c, x, z, h, steil, fleck) {
    // Flickenteppich aus Feldern
    const wahl = rauschen(Math.floor(x / 170 + z / 900) * 3.7, Math.floor(z / 150) * 5.3);
    c.copy(FELDER[Math.min(5, Math.floor(wahl * 6))]).lerp(F_MACCHIA, stufe(0.55, 0.7, fleck) * 0.8);
    c.lerp(F_FERNBLAU, stufe(180, 420, h));
  },
  insel(c, x, z, h, steil, fleck) {
    c.copy(F_SAND).lerp(F_MACCHIA, stufe(-1, 14, h)).lerp(F_WIESE, stufe(0.4, 0.7, fleck) * 0.6);
    c.lerp(F_KALK, stufe(140, 300, h + fleck * 90) * 0.75);
  },
};
const F_WIESE = F('#7d9c62');
const F_WALD = F('#2f5a46');
const F_FELS = F('#6f7f92');
const F_SCHNEE = F('#f7fafc');
const F_MACCHIA = F('#5f7a45');
const F_FERNBLAU = F('#7f93a8');
const F_SAND = F('#eadbb0');
const F_KALK = F('#c4b9a4');
const F_SCHATTEN = F('#4a6c9c');

/** Land rings um den Kurs, fest in der Welt; bei Wasser mit Spiegelbild. */
export function baueFernland(welt, kurs) {
  const WINKEL = 220;
  const RADIEN = [60, 180, 320, 450, 560, 660, 760, 860, 960, 1060, 1160, 1270, 1390, 1520, 1670, 1840, 2020, 2200, 2380, 2560, 2740, 2920, 3100, 3300, 3520, 3780, 4100, 4500, 5100, 6000];
  const hoehe = FERNLAND[welt.ferne];
  const netz = RADIEN.map((radius, j) => Array.from({ length: WINKEL }, (_, i) => {
    const r = radius + (rauschen(i * 7.3, j * 3.1) - 0.5) * Math.min(90, radius * 0.2);
    const w = ((i + (j % 2) / 2) / WINKEL) * Math.PI * 2;
    const x = Math.sin(w) * r;
    const z = -Math.cos(w) * r;
    const n = kurs.naechste(x + kurs.mitte.x, z + kurs.mitte.z);
    const p = new T.Vector3(x, hoehe(x, z, n.quer, kurs.hoehe(n.s)), z);
    p.quer = n.quer;
    return p;
  }));

  const orte = [];
  const farben = [];
  const abstaende = [];
  const c = new T.Color();
  const ab = new T.Vector3();
  const ac = new T.Vector3();
  const n = new T.Vector3();
  const dreieck = (a, b, d) => {
    if (Math.max(a.y, b.y, d.y) <= TIEF + 0.01) return; // Seegrund sieht niemand
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(d, a)).normalize();
    if (n.y < 0) n.negate();
    const h = (a.y + b.y + d.y) / 3;
    const mx = (a.x + b.x + d.x) / 3;
    const mz = (a.z + b.z + d.z) / 3;
    BODEN[welt.ferne](c, mx, mz, h, n.y, rauschen(mx / 120 + 9, mz / 120 + 4));
    const licht = Math.max(0, n.dot(SONNE));
    c.lerp(F_SCHATTEN, (welt.ferne === 'huegel' ? 0.3 : 0.6) * (1 - stufe(0.05, 0.7, licht)));
    c.multiplyScalar(0.72 + 0.42 * stufe(0, 0.8, licht));
    for (const p of [a, b, d]) {
      orte.push(p.x, p.y, p.z);
      farben.push(c.r, c.g, c.b);
      abstaende.push(p.quer);
    }
  };
  for (let j = 0; j < RADIEN.length - 1; j++) {
    for (let i = 0; i < WINKEL; i++) {
      const k = (i + 1) % WINKEL;
      const [a, b, d, e] = [netz[j][i], netz[j][k], netz[j + 1][i], netz[j + 1][k]];
      if (j % 2) { dreieck(a, e, d); dreieck(a, b, e); } else { dreieck(a, b, d); dreieck(b, e, d); }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(orte, 3));
  geo.setAttribute('farbe', new T.Float32BufferAttribute(farben, 3));
  geo.setAttribute('quer', new T.Float32BufferAttribute(abstaende, 1));
  geo.computeBoundingSphere();
  // Dunst: unten dicht, Gipfel klar.
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { dunst: DUNST, licht: LICHT, schnee: SCHNEE, dunstMehr: DUNST_MEHR, hoch: { value: welt.dunstHoehe } },
    vertexShader: `
      attribute vec3 farbe; attribute float quer; varying float vQuer; varying float vWeit; uniform vec3 dunst, licht; uniform float hoch, schnee, dunstMehr; varying vec3 ton;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float weit = distance(w.xyz, cameraPosition);
        vQuer = quer; vWeit = weit;
        float d = 0.86 * (1.0 - smoothstep(10.0, hoch, position.y)) * smoothstep(150.0, 1100.0, weit)
                + 0.30 * smoothstep(900.0, 5500.0, weit);
        d = max(min(d, 0.92), dunstMehr * smoothstep(60.0, mix(1100.0, 330.0, dunstMehr), weit));
        vec3 f = mix(farbe, vec3(0.87, 0.91, 0.96) * (0.55 + 0.6 * farbe.g), schnee * 0.8 * step(-2.5, position.y));
        ton = mix(f * licht, dunst, d);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      varying vec3 ton; varying float vQuer; varying float vWeit;
      void main() {
        // Neben der Straße liegt nahe der Kamera schon das genaue Gelände.
        if (vWeit < 620.0 && abs(vQuer) < 175.0) discard;
        gl_FragColor = vec4(ton, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const gruppe = new T.Group();
  gruppe.add(new T.Mesh(geo, material));
  if (welt.wasser) {
    const spiegel = new T.Mesh(geo, material);
    spiegel.scale.y = -1;
    spiegel.position.y = 2 * SEE_HOEHE;
    gruppe.add(spiegel);
  }
  return gruppe;
}

/** Wasserfläche: halb durchsichtig, darunter liegt das Spiegelbild. */
export function baueSee(welt) {
  const geo = new T.CircleGeometry(4800, 64);
  geo.rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      zeit: ZEIT,
      licht: LICHT,
      glitzern: { value: 1 },
      dunstMehr: DUNST_MEHR,
      versatz: { value: new T.Vector3() }, // Kameraort, damit die Wellen liegen bleiben
      sonne: { value: SONNE },
      dunst: DUNST,
      farbeTief: { value: new T.Vector3(...welt.see.tief) },
      farbeNah: { value: new T.Vector3(...welt.see.nah) },
    },
    vertexShader: `
      varying vec3 ort;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        ort = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      precision highp float;
      uniform float zeit, glitzern, dunstMehr; uniform vec3 versatz, sonne, dunst, licht, farbeTief, farbeNah;
      varying vec3 ort;
      void main() {
        vec2 p = ort.xz + versatz.xz;
        float weit = length(ort.xz);
        float nah = 1.0 - smoothstep(60.0, 700.0, weit);
        // Kleine Wellen aus ein paar Sinuskurven; in der Ferne glatt.
        vec2 g = vec2(0.0);
        g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 0.9 + zeit * 1.1);
        g += vec2(-0.5, 0.86) * cos(dot(p, vec2(-0.5, 0.86)) * 1.7 + zeit * 1.6) * 0.7;
        g += vec2(0.2, -0.98) * cos(dot(p, vec2(0.2, -0.98)) * 0.37 - zeit * 0.7) * 0.9;
        g += vec2(0.97, -0.2) * cos(dot(p, vec2(0.97, -0.2)) * 3.1 + zeit * 2.3) * 0.4;
        vec3 n = normalize(vec3(g.x * 0.022 * nah, 1.0, g.y * 0.022 * nah));
        vec3 blick = normalize(ort - cameraPosition);
        float fresnel = pow(1.0 - max(0.0, dot(-blick, n)), 4.0);
        vec3 tief = mix(farbeTief, farbeNah, nah) * licht;
        float glanz = pow(max(0.0, dot(reflect(blick, n), sonne)), 180.0) * 0.9 * glitzern;
        // Zarte Streifen von Wind auf dem fernen Wasser
        float wind = smoothstep(0.55, 1.0, sin(p.y * 0.011 + sin(p.x * 0.006) * 2.0)) * (1.0 - nah) * 0.10;
        float deck = clamp(1.0 - fresnel * 0.95 + wind, 0.16, 0.95);
        vec3 farbe = mix(tief, dunst, smoothstep(700.0, 2300.0, weit) * 0.25 + wind) + glanz;
        farbe = mix(farbe, dunst, dunstMehr * smoothstep(60.0, mix(1100.0, 330.0, dunstMehr), weit));
        gl_FragColor = vec4(farbe, clamp(deck + glanz, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const see = new T.Mesh(geo, material);
  see.position.y = SEE_HOEHE;
  return see;
}
