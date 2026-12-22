// Regen, Schneeflocken und Regenbogen.

import * as T from '../lib/three.js';
import { flaeche, LICHT, ZEIT } from './formen.js';

const KASTEN = [26, 13, 26]; // Tropfen gibt es nur in diesem Raum um die Kamera

/** Tropfen oder Flocken; die Bewegung rechnet die Grafikkarte. */
function fall(anzahl, { breit, hoch, tempo, treiben, farbe, rund }) {
  const orte = [];
  const ecken = [];
  const index = [];
  for (let i = 0; i < anzahl; i++) {
    const o = KASTEN.map((k) => Math.random() * k);
    for (const e of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { orte.push(...o); ecken.push(...e); }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(orte, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(ecken, 2));
  g.setIndex(index);
  const f = (x) => x.toFixed(3);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { zeit: ZEIT, licht: LICHT, versatz: { value: new T.Vector3() }, deck: { value: 0 } },
    vertexShader: `
      uniform float zeit; uniform vec3 versatz; varying vec2 u; varying float nah;
      void main() {
        vec3 k = vec3(${KASTEN.map(f).join(',')});
        vec3 p = position;
        p.y -= zeit * ${f(tempo)};
        p.xz += vec2(sin(zeit * 0.9 + position.y * 3.0), cos(zeit * 0.7 + position.x * 2.0)) * ${f(treiben)};
        p.xz -= versatz.xz;
        p = mod(p, k) - k * 0.5 + cameraPosition;
        vec4 v = viewMatrix * vec4(p, 1.0);
        v.xy += uv * vec2(${f(breit)}, ${f(hoch)});
        u = uv;
        nah = smoothstep(0.6, 2.0, -v.z);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform vec3 licht; uniform float deck; varying vec2 u; varying float nah;
      void main() {
        float a = ${rund ? '1.0 - smoothstep(0.3, 1.0, length(u))' : '(1.0 - abs(u.x)) * (1.0 - u.y * u.y)'};
        gl_FragColor = vec4(${farbe} * (licht * 0.75 + 0.25), a * deck * nah);
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 20;
  return m;
}

function regenbogen() {
  const farben = ['#7a4fd0', '#3f7fd0', '#2fb9b0', '#58c040', '#f2e230', '#f08a3c', '#e2392f'].map((f) => new T.Color(f));
  const n = farben.length;
  const g = flaeche(41, n, (i, j) => {
    const w = (i / 40) * Math.PI;
    const r = 1500 + j * 17;
    return new T.Vector3(Math.cos(w) * r, Math.sin(w) * r - 420, 0);
  }, (i, j) => farben[j]);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, fog: false }));
  // Gegenüber der Sonne
  m.position.set(2300, 0, -640);
  m.rotation.y = -Math.PI / 2 - 0.27;
  return m;
}

export class Wetter {
  constructor() {
    this.gruppe = new T.Group();
    this.regen = fall(1100, { breit: 0.012, hoch: 0.34, tempo: 11, treiben: 0, farbe: 'vec3(0.80, 0.87, 0.93)', rund: false });
    this.flocken = fall(1300, { breit: 0.035, hoch: 0.035, tempo: 1.25, treiben: 0.5, farbe: 'vec3(1.0)', rund: true });
    this.bogen = regenbogen();
    this.gruppe.add(this.regen, this.flocken, this.bogen);
  }

  /** draussen: 0 = unter einem Dach. kx, kz: Weltort der Kamera. */
  bewege(werte, kx, kz, draussen) {
    for (const [m, k] of [[this.regen, werte.regen * 0.8], [this.flocken, werte.flocken * 0.9]]) {
      m.material.uniforms.deck.value = k * draussen;
      m.material.uniforms.versatz.value.set(kx, 0, kz);
      m.visible = k * draussen > 0.01;
    }
    this.bogen.visible = werte.bogen > 0.01;
    this.bogen.material.opacity = werte.bogen * 0.42;
  }
}
