// Die Welten: Kurs, Farben und Abschnitte mit wechselnder Landschaft.
// Eine neue Welt braucht nur einen weiteren Eintrag in WELTEN.

import { Kurs } from './strecke.js';

// Werte eines Abschnitts (alle optional):
//  wald 0–2 Dichte · hang Höhe der Hügel rechts · baeume { Art: Anteil }
//  allee Baumart am Straßenrand · feld Pflanze in Reihen · haeuser 0–1
//  blumen, kuehe Anzahl je 100 m · ton Bodenfarbe
const LEER = { wald: 0.3, hang: 0.6, haeuser: 0, blumen: 0, kuehe: 0, buesche: 16 };

export const WELTEN = {
  alpensee: {
    name: 'Alpensee',
    wasser: true,
    kurs: {
      laenge: 6000, drehung: -1,
      formen: [[2, 0.35, 0.4], [4, 0.26, 1.1], [9, 0.13, 2.0]],
      wellen: [[2, 1.1, 0], [5, 1.2, 0.5], [11, 0.6, 1.0]],
    },
    himmel: { oben: [62, 118, 176], mitte: [142, 184, 212], unten: [226, 226, 214], wolken: 0.85 },
    dunst: '#c9d8df',
    dunstHoehe: 300,
    see: { tief: [0.02, 0.13, 0.17], nah: [0.05, 0.24, 0.27] },
    wiese: ['#6f9348', '#8fae58', '#a9b866'],
    waldboden: '#4c6439',
    ufer: '#b9b196',
    ferne: 'berge',
    haus: 'huette',
    abschnitte: [
      { name: 'Seeufer', bis: 1300, wald: 0.35, hang: 0.45, blumen: 20, baeume: { tanne: 0.8, laub: 0.2 } },
      { name: 'Bergwald', bis: 2700, wald: 1.7, hang: 1.35, baeume: { tanne: 0.94, laub: 0.06 }, ton: '#58793f' },
      { name: 'Seedorf', bis: 3500, wald: 0.12, hang: 0.3, haeuser: 0.85, blumen: 60, kirche: 3100, allee: 'laub', baeume: { laub: 0.8, tanne: 0.2 } },
      { name: 'Almwiesen', bis: 4900, wald: 0.18, hang: 0.95, haeuser: 0.08, kuehe: 5, blumen: 150, baeume: { tanne: 0.6, laub: 0.4 }, ton: '#93b552' },
      { name: 'Seewald', bis: 6000, wald: 1.1, hang: 0.7, baeume: { tanne: 0.55, laub: 0.45 } },
    ],
  },

  toskana: {
    name: 'Toskana',
    wasser: false,
    kurs: {
      laenge: 8000, drehung: 1,
      formen: [[2, 0.4, 2.2], [5, 0.3, 0.3], [11, 0.12, 1.0]],
      wellen: [[2, 1.4, 0], [6, 2.0, 0.4], [13, 1.2, 2.0]],
    },
    himmel: { oben: [84, 134, 190], mitte: [176, 200, 214], unten: [246, 226, 188], wolken: 0.45 },
    dunst: '#e3d9c2',
    dunstHoehe: 170,
    wiese: ['#a3a850', '#c4b75f', '#d8c67a'],
    waldboden: '#7d8245',
    ufer: '#c9b486',
    ferne: 'huegel',
    haus: 'landhaus',
    abschnitte: [
      { name: 'Zypressenallee', bis: 1500, wald: 0.12, hang: 0.5, allee: 'zypresse', baeume: { zypresse: 0.6, pinie: 0.4 } },
      { name: 'Weinberge', bis: 3300, wald: 0.04, hang: 0.8, feld: 'rebe', haeuser: 0.05, baeume: { zypresse: 0.7, olive: 0.3 }, ton: '#a89a5c' },
      { name: 'Bergdorf', bis: 4100, wald: 0.12, hang: 0.45, haeuser: 0.95, kirche: 3700, baeume: { zypresse: 0.6, pinie: 0.4 } },
      { name: 'Olivenhain', bis: 5600, wald: 0.62, hang: 0.6, baeume: { olive: 0.95, zypresse: 0.05 }, ton: '#b0a660' },
      { name: 'Sonnenblumen', bis: 7000, wald: 0.04, hang: 0.4, feld: 'sonnenblume', haeuser: 0.04, baeume: { pinie: 0.5, zypresse: 0.5 }, ton: '#8f9a45' },
      { name: 'Pinienwald', bis: 8000, wald: 0.8, hang: 0.7, baeume: { pinie: 0.8, zypresse: 0.2 } },
    ],
  },

  kueste: {
    name: 'Küste',
    wasser: true,
    kurs: {
      laenge: 7000, drehung: 1,
      formen: [[3, 0.36, 0.9], [5, 0.26, 2.4], [11, 0.12, 0.2]],
      wellen: [[3, 0.8, 0], [7, 0.9, 1.2], [15, 0.4, 0.3]],
    },
    himmel: { oben: [40, 116, 196], mitte: [122, 186, 226], unten: [214, 234, 238], wolken: 0.7 },
    dunst: '#cfe3ea',
    dunstHoehe: 220,
    see: { tief: [0.01, 0.16, 0.30], nah: [0.03, 0.42, 0.46] },
    wiese: ['#8aa556', '#a5b566', '#c2bd78'],
    waldboden: '#6f7f45',
    ufer: '#ecdcb0',
    ferne: 'insel',
    haus: 'strandhaus',
    abschnitte: [
      { name: 'Palmenstrand', bis: 1700, wald: 0.35, hang: 0.25, allee: 'palme', baeume: { palme: 1 }, ton: '#d9cc94' },
      { name: 'Klippen', bis: 3100, wald: 0.15, hang: 1.5, blumen: 60, leuchtturm: 2500, buesche: 34, baeume: { pinie: 1 } },
      { name: 'Hafendorf', bis: 3900, wald: 0.1, hang: 0.35, haeuser: 0.95, baeume: { palme: 0.7, pinie: 0.3 }, ton: '#cfc089' },
      { name: 'Pinienküste', bis: 5500, wald: 0.8, hang: 0.8, baeume: { pinie: 0.9, palme: 0.1 } },
      { name: 'Dünen', bis: 7000, wald: 0.04, hang: 0.4, buesche: 40, baeume: { palme: 0.6, pinie: 0.4 }, ton: '#e2d09a' },
    ],
  },
};

export const STANDARD_WELT = 'alpensee';
export const gueltigeWelt = (id) => (WELTEN[id] ? id : STANDARD_WELT);

const kurse = {};
/** Kurs einer Welt (wird nur einmal berechnet). */
export function kursVon(id) {
  const g = gueltigeWelt(id);
  return (kurse[g] ??= new Kurs(WELTEN[g].kurs));
}

/** Abschnitt an der Stelle s. */
export function abschnittBei(id, s) {
  const { abschnitte, kurs } = WELTEN[gueltigeWelt(id)];
  const l = ((s % kurs.laenge) + kurs.laenge) % kurs.laenge;
  return abschnitte.find((a) => l < a.bis);
}

const UEBERGANG = 70; // m vor und nach der Grenze gleitend

/** Zahlenwert eines Abschnitts, an den Grenzen weich überblendet. */
export function wertBei(id, s, name) {
  const wert = (x) => abschnittBei(id, x)[name] ?? LEER[name];
  return (wert(s - UEBERGANG) + wert(s - UEBERGANG / 3) + wert(s + UEBERGANG / 3) + wert(s + UEBERGANG)) / 4;
}
