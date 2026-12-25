// Muster auf dem Trikot. Es wird flach auf den Stoff gemalt (auf der Grafikkarte,
// aus der Lage am Körper), damit nichts absteht und die Kanten scharf bleiben.

import * as T from '../lib/three.js';
import { leuchtend } from './formen.js';

// Liefern mit "hoch" (m entlang Rücken oder Ärmel), "rund" (0–1 um den Körper herum),
// "umfang" (m), "dick" (m, Abstand von der Körpermitte) und "arm" die Farbe f.
const KANTE = 'float kante(float d) { float w = max(fwidth(d), 0.0008); return smoothstep(-w, w, d); }';
const MUSTER = {
  streifen: 'float d = abs(fract(hoch / 0.105 + 0.25) - 0.5) * 0.105; f = mix(f, zweite, kante(0.024 - d));',
  punkte: `
    float zeile = floor(hoch / 0.056);
    float anzahl = arm ? 6.0 : 14.0;
    vec2 d = vec2((fract(rund * anzahl + mod(zeile, 2.0) * 0.5) - 0.5) * umfang / anzahl, (fract(hoch / 0.056) - 0.5) * 0.056);
    // Am Halsausschnitt läuft das Muster zusammen, dort bleibt der Stoff einfarbig.
    if (arm || (zeile < 4.0 && dick > 0.1)) f = mix(f, zweite, kante(0.0185 - length(d)));`,
  halb: 'if (!arm) f = mix(f, zweite, kante(-0.02 - hoch)); else f = mix(f, zweite, kante(hoch - 0.15));',
  // Eigenes Champion-Trikot: Türkis, Weiß, Gold. Bewusst nicht die Regenbogenstreifen, die sind eine Marke der UCI.
  champion: `
    float b = arm ? (hoch - 0.12) / 0.013 : (0.10 - hoch) / 0.034;
    if (b > 0.0 && b < 4.2) f = b < 2.2 ? vec3(0.008, 0.46, 0.38) : b < 2.8 ? vec3(0.9) : vec3(0.87, 0.456, 0.022);`,
};

export function bemalt(muster, farben) {
  const m = leuchtend(new T.MeshLambertMaterial({ vertexColors: true }));
  const licht = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    licht(s);
    s.uniforms.zweite = { value: new T.Color(farben.musterFarbe) };
    s.vertexShader = `attribute float stoff; varying float vStoff; varying vec3 vOrt;\n${s.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vStoff = stoff; vOrt = position;');
    s.fragmentShader = `uniform vec3 zweite; varying float vStoff; varying vec3 vOrt;\n${KANTE}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `
      vec3 lampe = diffuseColor.rgb;
      #include <color_fragment>
      if (vStoff > 0.5) {
        bool arm = vStoff > 1.5;
        float hoch, rund, umfang, dick = 1.0;
        if (arm) {
          // Ärmel: von der Schulter zum Ellbogen
          vec3 p = vec3(abs(vOrt.x), vOrt.yz) - vec3(0.185, 1.43, -0.17);
          vec3 achse = normalize(vec3(0.06, -0.24, -0.13));
          vec3 quer = normalize(cross(achse, vec3(1.0, 0.0, 0.0)));
          hoch = dot(p, achse);
          rund = atan(dot(p, quer), dot(p, cross(quer, achse))) / 6.28318 + 0.5;
          umfang = 0.36;
        } else {
          // Rumpf: Der Rücken ist ein Kreisbogen um einen Punkt vor dem Bauch.
          vec2 p = vOrt.yz - vec2(0.731, -0.489);
          hoch = 0.79 * (atan(p.x, p.y) - 0.803);
          rund = atan(vOrt.x / 1.15, length(p) - 0.79) / 6.28318 + 0.5;
          umfang = 1.0;
          dick = length(vec2(vOrt.x / 1.15, length(p) - 0.79));
        }
        vec3 f = vColor.rgb;
        ${MUSTER[muster === 'regenbogen' ? 'champion' : muster]}
        diffuseColor.rgb = lampe * f;
      }`);
  };
  m.customProgramCacheKey = () => `trikot-${muster}`;
  return m;
}
