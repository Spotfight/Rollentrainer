// Werkzeuge für Formen und Materialien, die alle Teile der Welt brauchen.

import * as T from '../lib/three.js';

/** Laufende Zeit für Wind, Wellen und Flügel (einmal pro Bild gesetzt). */
export const ZEIT = { value: 0 };

// Stimmung, von allen Materialien geteilt (gesetzt in welt.js)
export const LICHT = { value: new T.Color(1, 1, 1) };  // Helligkeit für alles ohne Lampen
export const DUNST = { value: new T.Color(1, 1, 1) };
export const DUNST_MEHR = { value: 0 };
export const SCHNEE = { value: 0 };
export const NASS = { value: 0 };
export const NACHT = { value: 0 };

// Schnee liegt auf allem, was nach oben zeigt.
const SCHNEE_OBEN = 'vColor.rgb = mix(vColor.rgb, vec3(0.90, 0.93, 0.97), schnee * smoothstep(0.12, 0.62, objectNormal.y) * 0.9);';
// Warmgelbe Flächen (Laternen, Fenster, Scheinwerfer) und Rücklichter leuchten nachts.
const LEUCHTEN = `#include <emissivemap_fragment>
  if (vColor.r > 0.85 && vColor.g > 0.68 && vColor.b > 0.35 && vColor.b < 0.73) totalEmissiveRadiance += vColor.rgb * nacht * 1.1;
  if (vColor.r > 0.93 && vColor.g < 0.06) totalEmissiveRadiance += vColor.rgb * (0.5 + nacht);`;

/** Lässt Lichter nachts leuchten. */
export function leuchtend(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.nacht = NACHT;
    s.fragmentShader = `uniform float nacht;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', LEUCHTEN);
  };
  m.customProgramCacheKey = () => 'leuchtend';
  return m;
}

/** Wiese: Schnee deckt fast alles zu, einzelne Flecken bleiben. */
export function verschneit(m) {
  m.onBeforeCompile = (s) => {
    s.uniforms.schnee = SCHNEE;
    s.fragmentShader = `uniform float schnee;\n${s.fragmentShader}`.replace('#include <color_fragment>', `
      float korn = diffuseColor.r;
      #include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.95) * (0.82 + korn * 0.22), schnee * smoothstep(0.3, 0.75, korn + 0.12));`);
  };
  m.customProgramCacheKey = () => 'verschneit';
  return m;
}

/** Straße: nass dunkler mit Spiegelung, bei Schnee am Rand weiß. */
export function strassenbelag(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { schnee: SCHNEE, nass: NASS, dunst: DUNST });
    s.fragmentShader = `uniform float schnee, nass; uniform vec3 dunst;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', `#include <map_fragment>
        float mitte = abs(vMapUv.x - 0.5) * 2.0;
        float spur = smoothstep(0.10, 0.0, abs(mitte - 0.47)); // Fahrrinnen bleiben frei
        float decke = smoothstep(0.62, 0.98, mitte + sin(vMapUv.y * 9.0) * 0.05) + smoothstep(0.24, 0.0, mitte) * 0.4;
        diffuseColor.rgb *= 1.0 - 0.45 * nass;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.90, 0.95), schnee * clamp(decke + 0.14 - spur * 0.2, 0.0, 0.95));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float flach = 1.0 - abs(dot(normalize(vViewPosition), normal));
        float pfuetze = 0.55 + 0.45 * sin(vMapUv.y * 5.0 + sin(vMapUv.x * 7.0) * 2.0) * sin(vMapUv.x * 11.0 + vMapUv.y * 2.0);
        pfuetze = mix(pfuetze, 0.5, smoothstep(8.0, 45.0, length(vViewPosition)));
        totalEmissiveRadiance += dunst * nass * flach * flach * flach * pfuetze * 0.75;`);
  };
  m.customProgramCacheKey = () => 'strasse';
  return m;
}

/**
 * Fügt Körper zu einem zusammen, kantig schattiert. Farbe je Körper:
 * unten/oben (Verlauf) oder farbe(x, y, z) je Dreieck.
 */
export function verschmelze(teile) {
  const orte = [];
  const normalen = [];
  const farben = [];
  const c = new T.Color();
  for (const { geo, unten, oben = unten, farbe } of teile) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.computeVertexNormals(); // ohne Index: jede Fläche einzeln, also kantig
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    const u = new T.Color(unten);
    const o = new T.Color(oben);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      orte.push(p.getX(i), p.getY(i), p.getZ(i));
      normalen.push(n.getX(i), n.getY(i), n.getZ(i));
      if (farbe) {
        if (i % 3 === 0) {
          const m = (f) => (p[f](i) + p[f](i + 1) + p[f](i + 2)) / 3;
          c.set(farbe(m('getX'), m('getY'), m('getZ')));
        }
      } else c.copy(u).lerp(o, (p.getY(i) - min.y) / (max.y - min.y || 1));
      farben.push(c.r, c.g, c.b);
    }
  }
  return netzAus(orte, normalen, farben);
}

function netzAus(orte, normalen, farben) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(orte, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normalen, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(farben, 3));
  return g;
}

/** Viele einfarbige Netze zu einer Form (bezogen auf wurzel). Spart Zeichenaufrufe. */
export function buendle(wurzel, netze) {
  wurzel.updateWorldMatrix(true, true);
  const heim = new T.Matrix4().copy(wurzel.matrixWorld).invert();
  const orte = [];
  const normalen = [];
  const farben = [];
  for (const n of netze) {
    const g = (n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone())
      .applyMatrix4(new T.Matrix4().multiplyMatrices(heim, n.matrixWorld));
    const { r, g: gr, b } = n.material.color;
    orte.push(...g.attributes.position.array);
    normalen.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) farben.push(r, gr, b);
    n.geometry.dispose();
    n.removeFromParent();
  }
  return netzAus(orte, normalen, farben);
}

/** Lambert-Material mit Bewegung auf der Grafikkarte; formel ändert "transformed". */
export function bewegt(formel, optionen = {}) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...optionen });
  m.onBeforeCompile = (s) => {
    s.uniforms.zeit = ZEIT;
    s.uniforms.nacht = NACHT;
    s.uniforms.schnee = SCHNEE;
    s.fragmentShader = `uniform float nacht;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', LEUCHTEN);
    if (optionen.userData?.uniforms) Object.assign(s.uniforms, optionen.userData.uniforms);
    s.vertexShader = `uniform float zeit, schnee;\n${optionen.userData?.kopf ?? ''}\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float phase = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.23;
      #else
        float phase = 0.0;
      #endif
      ${optionen.userData?.schnee ? SCHNEE_OBEN : ''}
      ${formel}`);
  };
  m.customProgramCacheKey = () => formel + !!optionen.userData?.schnee;
  return m;
}

/** Band aus Querreihen als Netz; punkt(i, j) liefert den Ort. */
export function flaeche(reihen, spalten, punkt, farbe, uv) {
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

/** Weicher dunkler Fleck als Schatten. */
export function schattenBild() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}

export const kiste = (b, h, t, x = 0, y = 0, z = 0) => new T.BoxGeometry(b, h, t).translate(x, y, z);
export const kugel = (r, x = 0, y = 0, z = 0, fein = 1) => new T.IcosahedronGeometry(r, fein).translate(x, y, z);
/** Stab zwischen zwei Punkten [x, y, z]. */
export function stab(a, b, r0, r1 = r0, ecken = 6) {
  const von = new T.Vector3(...a);
  const d = new T.Vector3(...b).sub(von);
  const l = d.length();
  return new T.CylinderGeometry(r1, r0, l, ecken, 1).translate(0, l / 2, 0)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.divideScalar(l)))
    .translate(von.x, von.y, von.z);
}
