// Tageszeit und Wetter. Es gibt keine Auswahl: Jede Fahrt und jede Runde zieht die
// nächste Stimmung aus einem gemischten Stapel, nie zweimal hintereinander dieselbe.

import { wuerfel } from './zufall.js';

const STAPEL = ['tag/klar', 'abend/klar', 'morgen/nebel', 'tag/wolkig', 'nacht/klar', 'tag/regen', 'tag/regenbogen', 'morgen/klar', 'tag/schnee', 'abend/wolkig', 'nacht/schnee'];
const OHNE_SCHNEE = { 'tag/schnee': 'morgen/regen', 'nacht/schnee': 'abend/regen' }; // im Süden

function gemischt(block, saat) {
  const z = wuerfel(saat + block * 7919);
  const s = [...STAPEL];
  for (let i = s.length - 1; i > 0; i--) {
    const j = Math.floor(z() * (i + 1));
    [s[i], s[j]] = [s[j], s[i]];
  }
  return s;
}

/** Stimmung Nummer nr (fortlaufend über alle Fahrten und Runden). */
export function stimmungBei(welt, nr, saat) {
  const n = STAPEL.length;
  const block = Math.floor(nr / n);
  const s = gemischt(block, saat);
  // Erste darf nicht die letzte des vorigen Stapels sein. Getauscht wird mit der
  // zweiten, damit das Ende jedes Stapels unverändert bleibt.
  if (block > 0 && s[0] === gemischt(block - 1, saat).at(-1)) [s[0], s[1]] = [s[1], s[0]];
  const wahl = s[nr % n];
  return welt === 'alpensee' ? wahl : OHNE_SCHNEE[wahl] ?? wahl;
}

// Farben 0–255; licht = Faktor für alles, was ohne Lampen gezeichnet wird.
const ZEITEN = {
  tag: {
    sonne: [255, 233, 200], sonnenKraft: 2.4, oben: [220, 235, 245], unten: [122, 122, 85], kraft: 1.9,
    licht: [1, 1, 1], grau: [190, 198, 204], sonnenHoehe: 0.5, schein: [255, 240, 210],
  },
  morgen: {
    himmel: { oben: [92, 130, 184], mitte: [206, 190, 200], unten: [255, 218, 178] }, dunst: [238, 216, 200],
    sonne: [255, 208, 164], sonnenKraft: 2.2, oben: [232, 222, 240], unten: [126, 116, 96], kraft: 1.6,
    licht: [1.02, 0.86, 0.80], grau: [206, 200, 200], sonnenHoehe: 0.16, schein: [255, 226, 180],
  },
  abend: {
    himmel: { oben: [58, 66, 128], mitte: [212, 122, 116], unten: [255, 180, 100] }, dunst: [226, 172, 148],
    sonne: [255, 160, 92], sonnenKraft: 2.5, oben: [190, 176, 212], unten: [112, 92, 84], kraft: 1.3,
    licht: [0.98, 0.60, 0.50], grau: [150, 134, 142], sonnenHoehe: 0.1, schein: [255, 200, 120],
  },
  nacht: {
    himmel: { oben: [7, 11, 32], mitte: [18, 29, 62], unten: [44, 60, 98] }, dunst: [36, 50, 78],
    sonne: [160, 186, 255], sonnenKraft: 0.65, oben: [104, 134, 190], unten: [40, 44, 54], kraft: 0.85,
    licht: [0.085, 0.125, 0.24], grau: [34, 42, 58], sonnenHoehe: 0.5, schein: [225, 233, 255], nacht: 1,
  },
};

const WETTER = {
  klar: {},
  regenbogen: { grau: 0.25, wolken: 1.2, bogen: 1, nass: 0.7 },
  wolkig: { grau: 0.45, wolken: 1.5, sonne: 0.55, schatten: 0.5, licht: 0.9, nah: 90, fern: 900 },
  nebel: { grau: 0.6, wolken: 0.3, sonne: 0.4, schatten: 0.25, nah: 8, fern: 270, dunstMehr: 1 },
  regen: { grau: 0.8, wolken: 1, sonne: 0.2, schatten: 0.2, licht: 0.72, nah: 40, fern: 640, dunstMehr: 0.6, nass: 1, regen: 1 },
  schnee: { grau: 0.7, wolken: 1, sonne: 0.45, schatten: 0.4, licht: 0.95, nah: 40, fern: 620, dunstMehr: 0.55, schnee: 1, flocken: 1 },
};

const mische = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Alle Werte einer Stimmung für eine Welt: { himmel, werte }. werte lassen sich überblenden. */
export function stimmungWerte(welt, name) {
  const [zeit, wetter] = name.split('/');
  const z = ZEITEN[zeit];
  const w = { grau: 0, wolken: 1, sonne: 1, schatten: 1, licht: 1, nah: 120, fern: 1000, dunstMehr: 0, nass: 0, regen: 0, schnee: 0, flocken: 0, bogen: 0, ...WETTER[wetter] };
  const h = z.himmel ?? welt.himmel;
  const dunst = mische(z.dunst ?? hex(welt.dunst), z.grau, w.grau);
  return {
    himmel: {
      oben: mische(h.oben, z.grau, w.grau),
      mitte: mische(h.mitte, z.grau, w.grau),
      unten: mische(h.unten, dunst, Math.min(1, w.grau * 1.3)),
      wolken: Math.min(1, welt.himmel.wolken * w.wolken * (z.nacht ? 0.45 : 1)),
      wolkenFarbe: mische(z.nacht ? [48, 60, 92] : [250, 248, 244], z.grau, w.grau * 0.6).map((x, i) => x * (z.nacht ? 1 : z.licht[i] * 0.35 + 0.65)),
      sonnenHoehe: z.sonnenHoehe,
      schein: z.schein,
      scheinKraft: Math.max(0, 1 - w.grau * 1.3),
      nacht: !!z.nacht,
    },
    werte: {
      sonne: z.sonne, sonnenKraft: z.sonnenKraft * w.sonne, oben: mische(z.oben, z.grau, w.grau * 0.3), unten: z.unten, kraft: z.kraft,
      licht: z.licht.map((x) => x * w.licht), dunst, nah: w.nah, fern: w.fern, dunstMehr: w.dunstMehr,
      nacht: z.nacht ?? 0, schatten: w.schatten * (z.nacht ? 0.35 : 1), nass: w.nass, regen: w.regen, schnee: w.schnee, flocken: w.flocken, bogen: w.bogen,
    },
  };
}

/** Zwischenstand zweier Werte-Sätze, t = 0–1. */
export function ueberblende(a, b, t) {
  return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) ? mische(v, b[k], t) : v + (b[k] - v) * t]));
}
