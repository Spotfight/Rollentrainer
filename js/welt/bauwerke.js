// Brücken, Tunnel, Wasserfall. Das Gelände macht dafür Platz: siehe talTiefe/felsHoehe.

import * as T from '../lib/three.js';
import { DUNST, flaeche, kiste, LICHT, stab, verschmelze, ZEIT } from './formen.js';
import { stufe, rauschen } from './zufall.js';

export const SEE_HOEHE = -3;

/** Wasserstand unter einer Brücke. */
export const wasserUnter = (ort, b) => (ort.welt.wasser ? SEE_HOEHE : ort.kurs.hoehe(b.bei) - b.tief);

/** Gelände anpassen: Schlucht unter Brücken, Fels über Tunneln. */
export function formeGelaende(ort, s, quer, hoehe) {
  let h = hoehe;
  const a = Math.abs(quer);
  for (const b of ort.welt.bruecken ?? []) {
    const d = Math.abs(s - b.bei);
    if (d > b.halb + 40) continue;
    const m = 1 - stufe(b.halb, b.halb + 15, d);
    const wand = quer > 0 ? stufe(108, 150, quer) : 0;
    h += (1 - stufe(b.halb + 5, b.halb + 40, d)) * wand * 20; // Felswand hinter dem Tal
    h += (wasserUnter(ort, b) - 1.7 - h) * m * (1 - wand);
  }
  for (const t of ort.welt.tunnel ?? []) {
    const m = 1 - stufe(t.halb - 1, t.halb + 5, Math.abs(s - t.bei));
    if (a < 4.5) h -= m * 3.2; // hinter der Tunnelwand verschwinden
    else if (m) h += m * stufe(3.2, 7.5, a) * (1 - stufe(24, 70, a) * 0.8) * (9.5 + 4 * rauschen(s / 9, quer / 9));
  }
  return h;
}

/** Wie felsig der Boden aussieht, 0–1. */
export function felsAnteil(ort, s, quer) {
  let f = 0;
  for (const b of ort.welt.bruecken ?? []) {
    const d = Math.abs(s - b.bei);
    f = Math.max(f, stufe(b.halb - 8, b.halb + 6, d) * (1 - stufe(b.halb + 12, b.halb + 24, d)) * 0.8,
      quer > 100 ? 1 - stufe(b.halb + 10, b.halb + 35, d) : 0);
  }
  for (const t of ort.welt.tunnel ?? []) {
    f = Math.max(f, (1 - stufe(t.halb + 7, t.halb + 16, Math.abs(s - t.bei))) * (1 - stufe(20, 50, Math.abs(quer))));
  }
  return f;
}

/** Hier darf nichts wachsen oder stehen. */
export function gesperrt(welt, s, quer) {
  return (welt.bruecken ?? []).some((b) => Math.abs(s - b.bei) < b.halb + 11)
    || (welt.tunnel ?? []).some((t) => Math.abs(s - t.bei) < t.halb + 7 && Math.abs(quer) < 13);
}

/** Im Tunnel? 0 = draußen, 1 = ganz drin (für die Helligkeit des Fahrers). */
export function tunnelTiefe(ort, s) {
  const l = ((s % ort.kurs.laenge) + ort.kurs.laenge) % ort.kurs.laenge;
  return (ort.welt.tunnel ?? []).reduce((a, t) => Math.max(a, 1 - stufe(t.halb - 8, t.halb + 1, Math.abs(l - t.bei))), 0);
}

/** Unter einem Dach (Tunnel oder Holzbrücke)? Dort fällt kein Regen. */
export function unterDach(ort, s) {
  const l = ((s % ort.kurs.laenge) + ort.kurs.laenge) % ort.kurs.laenge;
  return (ort.welt.bruecken ?? []).some((b) => b.art === 'holz' && Math.abs(l - b.bei) < b.halb + 13) || tunnelTiefe(ort, s) > 0.85;
}

export function baueMaterialien() {
  const wasserfall = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { zeit: ZEIT, licht: LICHT },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float zeit; uniform vec3 licht; varying vec2 u;
      float z(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9, 78.2))) * 43758.5); }
      float r(vec2 p) { vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(z(p), z(p + vec2(1, 0)), f.x), mix(z(p + vec2(0, 1)), z(p + vec2(1, 1)), f.x), f.y); }
      void main() {
        float n = r(vec2(u.x * 14.0, u.y * 0.35 + zeit * 2.2)) * 0.6 + r(vec2(u.x * 31.0, u.y * 0.8 + zeit * 3.4)) * 0.4;
        float rand = smoothstep(0.0, 0.22, u.x) * smoothstep(1.0, 0.78, u.x);
        gl_FragColor = vec4(mix(vec3(0.62, 0.76, 0.83), vec3(1.0), smoothstep(0.3, 0.7, n)) * min(licht * 1.4, 1.0), rand * (0.55 + n * 0.45));
      }`,
  });
  const fluss = new T.ShaderMaterial({
    uniforms: { zeit: ZEIT, himmel: DUNST, licht: LICHT },
    vertexShader: 'varying vec3 ort; varying vec2 u; void main() { u = uv; vec4 w = modelMatrix * vec4(position, 1.0); ort = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      uniform float zeit; uniform vec3 himmel, licht; varying vec3 ort; varying vec2 u;
      void main() {
        vec2 g = vec2(cos(u.x * 0.9 + u.y * 1.7 + zeit * 1.7 + sin(u.y * 0.4) * 2.0) + cos(u.x * 2.1 - u.y * 2.6 + zeit * 2.9) * 0.5, cos(u.y * 1.3 + sin(u.x * 0.23) * 3.0 - zeit));
        g *= 1.0 - smoothstep(25.0, 110.0, distance(cameraPosition, ort)) * 0.9;
        vec3 n = normalize(vec3(g.x * 0.07, 1.0, g.y * 0.07));
        float f = pow(1.0 - max(0.0, dot(normalize(cameraPosition - ort), n)), 2.2);
        gl_FragColor = vec4(mix(vec3(0.07, 0.21, 0.18) * licht, himmel, clamp(f, 0.0, 0.38)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return {
    wasserfall,
    fluss,
    glatt: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    leuchtet: new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    dunkel: new T.MeshBasicMaterial({ color: '#05080a', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}

/**
 * Baut ein Bauwerk. punkt(s, q, y) liefert den Ort; netz(geo, material) fügt es ein.
 */
export function baueBruecke(ort, b, punkt, netz, mat) {
  const { kurs } = ort;
  const wasser = wasserUnter(ort, b);
  const ende = b.halb + 15;
  const von = b.bei - ende;
  const c = new T.Color();
  const steh = (geo, s, q, y) => { const p = punkt(s, q, y); return geo.rotateY(-kurs.richtung(s)).translate(p.x, p.y, p.z); };
  const strasse = (s) => kurs.hoehe(s);
  /** Band entlang der Brücke: profil(s) liefert [q, y]-Paare. */
  const entlang = (profil, farbe, schritt = 1) => {
    const n = Math.round((2 * ende) / schritt);
    const pr = Array.from({ length: n + 1 }, (_, i) => profil(von + i * schritt));
    netz(flaeche(n + 1, pr[0].length, (i, j) => punkt(von + i * schritt, ...pr[i][j]), (i, j) => c.set(farbe(i, j)).multiplyScalar(0.9 + 0.2 * rauschen(i * 0.9, j * 5))), mat.glatt);
  };
  const teile = [];

  if (b.art === 'stein') {
    const n = Math.max(1, Math.round((2 * b.halb) / 17));
    const feld = (2 * b.halb) / n;
    const bogen = (s) => {
      const x = s - (b.bei - b.halb);
      const oben = strasse(s) - 1;
      if (x < 0 || x > 2 * b.halb) return wasser - 2;
      const mitte = Math.abs((x % feld) - feld / 2);
      const w = feld / 2 - 1.3;
      if (mitte >= w) return wasser - 2;
      const kaempfer = Math.max(wasser - 2, oben - w * 1.25);
      return kaempfer + (oben - kaempfer) * Math.sqrt(1 - (mitte / w) ** 2);
    };
    const grau = b.farbe ?? ['#8f8b80', '#b3ad9e', '#cbc5b4'];
    for (const q of [-1, 1]) {
      entlang((s) => [[q * 3.35, strasse(s)], [q * 3.35, strasse(s) + 0.95], [q * 3.85, strasse(s) + 0.95], [q * 3.8, strasse(s) - 0.5], [q * 3.75, bogen(s)]],
        (i, j) => (j === 1 || j === 2 ? grau[2] : i % 4 < 2 ? grau[0] : grau[1]));
      for (let s = von + 3; s < b.bei + ende; s += 12) {
        teile.push({ geo: steh(kiste(0.7, 1.5, 0.7, 0, 0.6, 0), s, q * 3.65, strasse(s)), unten: grau[0], oben: grau[2] });
        teile.push({ geo: steh(kiste(0.85, 0.14, 0.85, 0, 1.4, 0), s, q * 3.65, strasse(s)), unten: grau[2] });
      }
    }
    entlang((s) => [[-3.75, bogen(s)], [3.75, bogen(s)]], () => '#6f6b62');
  }

  if (b.art === 'holz') {
    const planke = ['#6e4c30', '#7f5a3a', '#8f6844'];
    for (const q of [-1, 1]) {
      entlang((s) => [[q * 3.5, strasse(s)], [q * 3.5, strasse(s) + 1.15]], (i) => planke[i % 3]);
      entlang((s) => [[q * 3.75, strasse(s) + 1.2], [q * 3.75, strasse(s) - 1.1]], (i) => planke[(i + 1) % 3]);
      entlang((s) => [[q * 4.9, strasse(s) + 3.9], [0, strasse(s) + 6]], (i) => (i % 2 ? '#7a4a38' : '#8d5743'), 0.75);
      for (let s = von + 1; s < b.bei + ende; s += 4) {
        const h = strasse(s);
        teile.push({ geo: steh(kiste(0.26, 4.4, 0.26, 0, 2.0, 0), s, q * 3.7, h), unten: '#553820', oben: '#7d5636' });
        teile.push({ geo: steh(stab([0, 2.9, 0], [-q * 1.1, 4.15, 0], 0.09), s, q * 3.6, h), unten: '#6b482c' });
      }
      for (let s = b.bei - b.halb + 3; s <= b.bei + b.halb; s += 14) teile.push({ geo: steh(kiste(1, 16, 1.4, 0, -8.6, 0), s, q * 2.6, strasse(s)), unten: '#7d7a70', oben: '#a19c8f' });
    }
    entlang((s) => [[-3.75, strasse(s) - 1.1], [3.75, strasse(s) - 1.1]], () => '#4d3421');
    for (let s = von + 1; s < b.bei + ende; s += 4) teile.push({ geo: steh(kiste(7.6, 0.28, 0.24, 0, 4.15, 0), s, 0, strasse(s)), unten: '#6b482c' });
    // Blumenkästen und Laternen
    for (let s = b.bei - b.halb; s <= b.bei + b.halb; s += 8) {
      for (const q of [-1, 1]) {
        teile.push({ geo: steh(kiste(0.3, 0.28, 1.5, 0, 1.2, 0), s, q * 3.95, strasse(s)), unten: '#5d8a3a', oben: '#e2493f' });
      }
    }
  }

  if (b.art === 'haenge') {
    const rot = '#c8402f';
    const turm = b.halb * 0.62;
    const kabel = (s) => {
      const d = Math.abs(s - b.bei);
      return d < turm ? 1.6 + 24 * (d / turm) ** 2 : 25.6 - 24.4 * ((d - turm) / (ende - turm));
    };
    for (const q of [-1, 1]) {
      entlang((s) => [[q * 3.4, strasse(s) - 0.05], [q * 3.95, strasse(s) - 0.05], [q * 3.95, strasse(s) - 1.5], [q * 3.2, strasse(s) - 1.9]], () => rot, 5);
      for (const h of [0.55, 1.1]) entlang((s) => [[q * 3.55, strasse(s) + h - 0.05], [q * 3.55, strasse(s) + h + 0.05]], () => '#e9e4dc', 5);
      for (let s = von; s < b.bei + ende; s += 6) {
        const h = strasse(s);
        const k = kabel(s);
        teile.push({ geo: steh(kiste(0.08, 1.15, 0.08, 0, 0.55, 0), s, q * 3.55, h), unten: '#d8d2c8' });
        if (k > 1.5) teile.push({ geo: steh(stab([0, 0, 0], [0, k, 0], 0.035, 0.035, 4), s, q * 3.95, h), unten: '#b8493a' });
        const a = punkt(s, q * 3.95, h + k);
        const e = punkt(s + 6, q * 3.95, strasse(s + 6) + kabel(s + 6));
        teile.push({ geo: stab([a.x, a.y, a.z], [e.x, e.y, e.z], 0.17, 0.17, 5), unten: rot });
      }
      for (const t of [-turm, turm]) {
        teile.push({ geo: steh(kiste(0.95, 46, 1.5, 0, 4, 0), b.bei + t, q * 4.6, strasse(b.bei + t)), unten: '#a8321f', oben: '#db5442' });
        teile.push({ geo: steh(kiste(2.6, 4, 4, 0, wasser - strasse(b.bei + t) + 0.5, 0), b.bei + t, q * 4.6, strasse(b.bei + t)), unten: '#8d8a83', oben: '#b9b5aa' });
      }
    }
    for (const t of [-turm, turm]) {
      for (const h of [9, 17, 25]) teile.push({ geo: steh(kiste(10, 1.1, 1.1, 0, h, 0), b.bei + t, 0, strasse(b.bei + t)), unten: rot });
    }
    entlang((s) => [[-3.2, strasse(s) - 1.9], [3.2, strasse(s) - 1.9]], () => '#8f2c1e', 5);
  }
  if (teile.length) netz(verschmelze(teile), mat.glatt);

  if (!ort.welt.wasser) {
    const q = [-200, -120, -60, -20, 20, 60, 110, 128];
    netz(flaeche(3, q.length, (i, j) => punkt(b.bei + (i - 1) * (b.halb + 9), q[j], wasser), null, (i, j) => [q[j], (i - 1) * b.halb]), mat.fluss);
  }
  if (b.fall) {
    // Auf den Stützstellen des Geländes, damit das Wasser am Fels anliegt
    const q = [110, 150, 200];
    netz(flaeche(3, q.length, (i, j) => {
      const s = b.bei + (i - 1) * 5;
      return punkt(s, q[j], b.gelaende(s, q[j]) + 0.7);
    }, null, (i, j) => [i / 2, q[j]]), mat.wasserfall);
  }
}

export function baueTunnel(ort, t, punkt, netz, mat) {
  const { kurs } = ort;
  const N = 14;
  const c = new T.Color();
  const profil = (j, rx, ry) => { const w = (j / N) * Math.PI; return [Math.cos(w) * rx, Math.sin(w) ** 0.8 * ry]; };
  const von = t.bei - t.halb;
  const reihen = 2 * t.halb + 1;
  // Innenwand: Licht der Lampen fest eingerechnet
  netz(flaeche(reihen, N + 1, (i, j) => {
    const [x, y] = profil(j, 4.3, 5.3);
    const u = 1 + (rauschen(i * 0.6, j * 1.3) - 0.5) * 0.09;
    return punkt(von + i, x * u, kurs.hoehe(von + i) + y * u - 0.05);
  }, (i, j) => {
    const lampe = Math.abs(((i + 5) % 10) - 5) / 5;
    const rand = Math.min(i, reihen - 1 - i);
    const oben = Math.sin((j / N) * Math.PI);
    const hell = 0.10 + 0.42 * (1 - lampe) ** 1.5 * (0.35 + 0.65 * oben) + 0.38 * Math.max(0, 1 - rand / 9);
    return c.set('#d9bd92').multiplyScalar(hell * (0.8 + 0.4 * rauschen(i * 0.8, j * 0.9)));
  }), mat.leuchtet);
  const lampen = [];
  for (let i = 5; i < 2 * t.halb; i += 10) {
    const p = punkt(von + i, 0, kurs.hoehe(von + i) + 5.02);
    lampen.push({ geo: kiste(0.5, 0.12, 1.4).rotateY(-kurs.richtung(von + i)).translate(p.x, p.y, p.z), unten: '#fff3cf' });
  }
  netz(verschmelze(lampen), mat.leuchtet);
  netz(flaeche(reihen, 2, (i, j) => punkt(von + i, j ? 4.2 : -4.2, kurs.hoehe(von + i) + 0.04)), mat.dunkel);

  // Gehsteig zwischen Straße und Wand
  for (const e of [-1, 1]) {
    netz(flaeche(reihen, 3, (i, j) => punkt(von + i, e * [3.22, 3.22, 4.5][j], kurs.hoehe(von + i) + [-0.1, 0.14, 0.14][j]), (i, j) => c.set(j ? '#4d4a43' : '#2f2d29')), mat.leuchtet);
  }

  // Decke aus Fels und gemauerte Portale
  const fels = ['#7d7b74', '#918d83', '#a6a194'];
  const q = [-9, -6.5, -3, 0, 3, 6.5, 9];
  netz(flaeche(Math.floor(reihen / 5) + 1, q.length, (i, j) => {
    const s = von + i * 5;
    const boden = t.gelaende(s, q[j] < 0 ? -9 : 9);
    const y = Math.max(kurs.hoehe(s) + 6.3, boden);
    return punkt(s, q[j], y + (Math.abs(q[j]) < 9 ? 1 + 2 * rauschen(i * 1.7, j * 2.3) : 0));
  }, (i, j) => c.set(fels[Math.floor(rauschen(i * 3.1, j * 3.7) * 2.99)])), mat.glatt);
  for (const e of [-1, 1]) {
    const s = t.bei + e * t.halb;
    const h = kurs.hoehe(s);
    const ringe = [[4.0, 5.0, 0], [5.0, 6.0, 0], [5.0, 6.0, -0.35], [9.6, 9.6, -0.35], [11.5, 12, -2.5]];
    netz(flaeche(ringe.length, N + 1, (i, j) => {
      const [rx, ry, tief] = ringe[i];
      const [x, y] = profil(j, rx, ry);
      return punkt(s + e * (tief + 0.4), x, h + y - 0.1);
    }, (i, j) => c.set(i < 2 ? (j % 2 ? '#d2c9b4' : '#b9b09b') : fels[(i + j) % 3])), mat.glatt);
  }
}
