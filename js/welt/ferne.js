// Alles, was weit weg ist und mit der Kamera mitzieht: Himmel, Berge, See.
// Licht und Dunst sind fest in die Farben eingerechnet – das spart Rechenzeit.

import * as T from '../lib/three.js';
import { rauschen, wolkig, stufe } from './zufall.js';

export const SEE_HOEHE = -3;
export const DUNST = new T.Color('#c9d8df');
export const SONNE = new T.Vector3(-0.8, 0.5, 0.22).normalize();

/** Himmel als einmal gemaltes Bild; unten gespiegelt, damit der See ihn zeigt. */
export function baueHimmel() {
  const B = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = B;
  c.height = H;
  const ctx = c.getContext('2d');
  const bild = ctx.createImageData(B, H);
  const oben = [62, 118, 176];
  const mitte = [142, 184, 212];
  const unten = [226, 226, 214];
  for (let y = 0; y < H; y++) {
    const hoch = 1 - y / (H - 1); // 1 = Zenit, 0 = Horizont
    for (let x = 0; x < B; x++) {
      const w = (x / B) * Math.PI * 2;
      const a = hoch < 0.3 ? unten : mitte;
      const b = hoch < 0.3 ? mitte : oben;
      const t = hoch < 0.3 ? hoch / 0.3 : (hoch - 0.3) / 0.7;
      // Wolken: im Kreis abgetastet, damit keine Naht entsteht; zum Horizont hin flacher.
      const r = 2.2;
      const n = wolkig(Math.cos(w) * r + 5, Math.sin(w) * r + 5 + hoch * 9, 5);
      const wolke = stufe(0.5, 0.74, n) * stufe(0.05, 0.2, hoch) * (1 - stufe(0.55, 0.95, hoch)) * 0.85;
      // Schein um die Sonne
      const el = (hoch * Math.PI) / 2;
      const nah = Math.max(0, Math.cos(el) * Math.sin(w) * SONNE.x - Math.cos(el) * Math.cos(w) * SONNE.z + Math.sin(el) * SONNE.y);
      const schein = nah ** 12 * 0.45 + nah ** 350 * 0.9;
      const i = (y * B + x) * 4;
      for (let k = 0; k < 3; k++) {
        const f = a[k] + (b[k] - a[k]) * t;
        const mitWolke = f + ([250, 248, 244][k] - f) * wolke;
        bild.data[i + k] = mitWolke + ([255, 240, 210][k] - mitWolke) * Math.min(1, schein);
      }
      bild.data[i + 3] = 255;
    }
  }
  ctx.putImageData(bild, 0, 0);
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
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: karte, side: T.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10;
  return m;
}

/** Höhe des Fernlands: Winkel 0 = geradeaus, positiv = rechts. */
function fernHoehe(winkel, r) {
  const x = Math.sin(winkel) * r;
  const z = -Math.cos(winkel) * r;
  // Links liegt der See: Dort beginnt das Land erst am anderen Ufer.
  const seeseite = stufe(-0.12, -0.42, winkel) * stufe(-3.0, -2.6, winkel);
  const ufer = 950 + seeseite * (1050 + 260 * rauschen(winkel * 4 + 30));
  const land = stufe(ufer - 30, ufer + 420, r);
  // Bergkämme: gefaltetes Rauschen ergibt scharfe Grate.
  let grat = 0;
  let kraft = 0.55;
  let f = 1 / 1150;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(rauschen(x * f + 40, z * f + 70) * 2 - 1);
    grat += kraft * n * n;
    f *= 2.1;
    kraft *= 0.47;
  }
  const gebirge = stufe(ufer + 150, 3700, r) * (0.55 + 0.75 * rauschen(winkel * 1.6 + 12));
  return -8 + land * (14 + 40 * wolkig(x / 260, z / 260, 3)) + gebirge * grat * 1500;
}

/** Berge ringsum, plus Spiegelbild unter der Wasserfläche. */
export function baueBerge() {
  const WINKEL = 230;
  const RADIEN = [900, 1050, 1250, 1500, 1750, 2000, 2150, 2300, 2450, 2600, 2760, 2920, 3080, 3240, 3400, 3560, 3730, 3900, 4100, 4400, 4900];
  const punkt = (i, j) => {
    const w = ((i % WINKEL) / WINKEL) * Math.PI * 2 - Math.PI;
    // Jede zweite Reihe versetzt und leicht verwackelt: natürlichere Flächen
    const r = RADIEN[j] + (rauschen(i * 7.3, j * 3.1) - 0.5) * 90;
    const ww = w + ((j % 2) * Math.PI) / WINKEL;
    return new T.Vector3(Math.sin(ww) * r, fernHoehe(ww > Math.PI ? ww - 2 * Math.PI : ww, r), -Math.cos(ww) * r);
  };
  const netz = [];
  for (let j = 0; j < RADIEN.length; j++) {
    netz.push(Array.from({ length: WINKEL }, (_, i) => punkt(i, j)));
  }
  const orte = [];
  const farben = [];
  const schnee = new T.Color('#f7fafc');
  const fels = new T.Color('#6f7f92');
  const wald = new T.Color('#2f5a46');
  const wiese = new T.Color('#7d9c62');
  const schatten = new T.Color('#4a6c9c');
  const c = new T.Color();
  const ab = new T.Vector3();
  const ac = new T.Vector3();
  const n = new T.Vector3();
  const dreieck = (a, b, d) => {
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(d, a)).normalize();
    if (n.y < 0) n.negate();
    const h = (a.y + b.y + d.y) / 3;
    const mx = (a.x + b.x + d.x) / 3;
    const mz = (a.z + b.z + d.z) / 3;
    const fleck = rauschen(mx / 120 + 9, mz / 120 + 4);
    c.copy(wiese).lerp(wald, stufe(0.3, 0.55, fleck + h / 900));
    c.lerp(fels, stufe(230, 400, h + fleck * 120));
    // Schnee liegt oben und bleibt an steilen Wänden nicht haften.
    c.lerp(schnee, stufe(400, 620, h + fleck * 200) * stufe(0.22, 0.46, n.y));
    const licht = Math.max(0, n.dot(SONNE));
    c.lerp(schatten, 0.6 * (1 - stufe(0.05, 0.7, licht))).multiplyScalar(0.72 + 0.42 * stufe(0, 0.8, licht));
    // Dunst: unten dicht, Gipfel klar.
    const weit = Math.hypot(mx, mz);
    c.lerp(DUNST, Math.min(0.94, 0.12 + 0.62 * (1 - stufe(0, 300, h)) * stufe(500, 1500, weit) + 0.1 * stufe(2500, 5000, weit)));
    for (const p of [a, b, d]) {
      orte.push(p.x, p.y, p.z);
      farben.push(c.r, c.g, c.b);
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
  geo.setAttribute('color', new T.Float32BufferAttribute(farben, 3));
  const material = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
  const gruppe = new T.Group();
  const berge = new T.Mesh(geo, material);
  const spiegel = new T.Mesh(geo, material);
  spiegel.scale.y = -1;
  spiegel.position.y = 2 * SEE_HOEHE;
  gruppe.add(berge, spiegel);
  return gruppe;
}

/** Wasserfläche: halb durchsichtig, darunter liegt das Spiegelbild. */
export function baueSee() {
  const geo = new T.CircleGeometry(4800, 64);
  geo.rotateX(-Math.PI / 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: {
      zeit: { value: 0 },
      versatz: { value: new T.Vector3() }, // Kameraort, damit die Wellen liegen bleiben
      sonne: { value: SONNE },
      dunst: { value: DUNST },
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
      uniform float zeit; uniform vec3 versatz, sonne, dunst;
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
        vec3 tief = mix(vec3(0.02, 0.13, 0.17), vec3(0.05, 0.24, 0.27), nah);
        float glanz = pow(max(0.0, dot(reflect(blick, n), sonne)), 180.0) * 0.9;
        // Zarte Streifen von Wind auf dem fernen Wasser
        float wind = smoothstep(0.55, 1.0, sin(p.y * 0.011 + sin(p.x * 0.006) * 2.0)) * (1.0 - nah) * 0.10;
        float deck = clamp(1.0 - fresnel * 0.95 + wind, 0.16, 0.95);
        vec3 farbe = mix(tief, dunst, smoothstep(700.0, 2300.0, weit) * 0.25 + wind) + glanz;
        gl_FragColor = vec4(farbe, clamp(deck + glanz, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const see = new T.Mesh(geo, material);
  see.position.y = SEE_HOEHE;
  return see;
}
