// Die Welten: Kurs, Farben und Abschnitte mit wechselnder Landschaft.
// Eine neue Welt braucht nur einen weiteren Eintrag in WELTEN.

import { Kurs } from './strecke.js';

// Werte eines Abschnitts (alle optional):
//  wald 0–2 Dichte · hang Höhe der Hügel rechts · baeume { Art: Anteil }
//  allee Baumart am Straßenrand · feld Pflanze in Reihen · haeuser 0–1
//  ton Bodenfarbe · Anzahl je 100 m: blumen, kuehe, schafe, felsen, zuschauer …
//  zaun, mauer, leitplanke, laternen, wimpel: 1 = vorhanden
//  tiere: Begegnungen, die unterwegs vorkommen (siehe leben.js)
// wertungen: Sprint und Berg, Meter in der Runde. Die id beginnt mit der Art.
// Je Welt: bruecken, tunnel, tore mit Stelle "bei" in Metern; verkehr = wer entgegenkommt.
const LEER = { wald: 0.3, hang: 0.6, haeuser: 0, blumen: 0, kuehe: 0, buesche: 16 };

export const WELTEN = {
  alpensee: {
    name: 'Alpensee',
    wasser: true,
    bruecken: [
      { art: 'stein', bei: 1760, halb: 28, fall: true },
      { art: 'holz', bei: 5250, halb: 26 },
    ],
    tunnel: [{ bei: 2300, halb: 32 }],
    wertungen: [
      { id: 'sprint-seeufer', art: 'sprint', name: 'Sprint Seeufer', von: 750, bis: 1050 },
      { id: 'berg-alm', art: 'berg', name: 'Berg Alm', von: 3500, bis: 4050 },
    ],
    verkehr: ['radler', 'postbus', 'radler', 'traktor', 'radler', 'kleinwagen'],
    voegel: { farbe: '#4a4038', spitze: '#2c2622', groesse: 2.6, anzahl: 3, tempo: 3 },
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
      { name: 'Seeufer', bis: 1200, wald: 0.35, hang: 0.45, blumen: 30, baenke: 2, schilf: 30, schwaene: 5, baeume: { tanne: 0.6, birke: 0.2, laub: 0.2 }, tiere: ['reh', 'moewen', 'hase', 'katze'] },
      { name: 'Bergwald', bis: 2700, wald: 1.7, hang: 1.35, pilze: 14, holzstapel: 1, felsen: 6, baeume: { tanne: 0.94, laub: 0.06 }, ton: '#58793f', tiere: ['hirsch', 'reh', 'fuchs', 'eichhorn', 'wildschweine'] },
      { name: 'Seedorf', bis: 3500, wald: 0.12, hang: 0.3, haeuser: 0.85, blumen: 60, kirche: 3100, allee: 'laub', laternen: 1, wimpel: 1, zuschauer: 2, baenke: 3, schwaene: 4, baeume: { laub: 0.8, tanne: 0.2 }, tiere: ['katze', 'moewen', 'hundefrei'] },
      { name: 'Almwiesen', bis: 4600, wald: 0.18, hang: 0.95, haeuser: 0.08, zaun: 1, kuehe: 6, schafe: 5, blumen: 150, heuballen: 4, felsen: 3, baeume: { tanne: 0.6, laub: 0.4 }, ton: '#93b552', tiere: ['murmeltier', 'pferde', 'murmeltier', 'ziegen'] },
      { name: 'Birkenhain', bis: 5050, wald: 1.25, hang: 0.6, pilze: 10, blumen: 40, baeume: { birke: 0.85, laub: 0.15 }, ton: '#a99a4e', tiere: ['reh', 'eichhorn', 'hase'] },
      { name: 'Seewald', bis: 6000, wald: 1.1, hang: 0.7, pilze: 8, holzstapel: 1, schilf: 30, felsen: 3, baeume: { tanne: 0.6, laub: 0.25, birke: 0.15 }, tiere: ['fuchs', 'reh', 'hase', 'hirsch'] },
    ],
  },

  toskana: {
    name: 'Toskana',
    wasser: false,
    bruecken: [{ art: 'stein', bei: 4020, halb: 34, tief: 8.5, farbe: ['#a98a62', '#c9a878', '#e0c698'] }],
    tore: [3190],
    wertungen: [
      { id: 'sprint-weinberg', art: 'sprint', name: 'Sprint Weinberge', von: 2650, bis: 2950 },
      { id: 'berg-lavendel', art: 'berg', name: 'Berg Lavendel', von: 5200, bis: 5750 },
    ],
    verkehr: ['radler', 'vespa', 'kleinwagen', 'radler', 'traktor', 'vespa'],
    voegel: { farbe: '#2b2f3c', spitze: '#1c1f28', groesse: 0.7, anzahl: 11, tempo: 13 },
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
      { name: 'Zypressenallee', bis: 1500, wald: 0.12, hang: 0.5, allee: 'zypresse', mauer: 1, blumen: 50, heuballen: 3, baeume: { zypresse: 0.6, pinie: 0.4 }, tiere: ['pferde', 'hase', 'katze'] },
      { name: 'Weinberge', bis: 3150, wald: 0.04, hang: 0.8, feld: 'rebe', haeuser: 0.05, faesser: 1, baeume: { zypresse: 0.7, olive: 0.3 }, ton: '#a89a5c', tiere: ['hase', 'fuchs', 'tauben', 'hundefrei'] },
      { name: 'Bergdorf', bis: 3960, wald: 0.12, hang: 0.45, haeuser: 0.95, kirche: 3700, laternen: 1, wimpel: 1, zuschauer: 2, baenke: 3, faesser: 1, baeume: { zypresse: 0.6, pinie: 0.4 }, tiere: ['katze', 'tauben', 'katze'] },
      { name: 'Olivenhain', bis: 4900, wald: 0.62, hang: 0.6, mauer: 1, schafe: 7, blumen: 40, baeume: { olive: 0.95, zypresse: 0.05 }, ton: '#b0a660', tiere: ['ziegen', 'schildkroete', 'hase'] },
      { name: 'Lavendelfelder', bis: 5700, wald: 0.04, hang: 0.35, feld: 'lavendel', haeuser: 0.05, baeume: { zypresse: 0.5, olive: 0.5 }, ton: '#a79a72', tiere: ['falter', 'hase', 'falter'] },
      { name: 'Sonnenblumen', bis: 7000, wald: 0.04, hang: 0.4, feld: 'sonnenblume', haeuser: 0.04, baeume: { pinie: 0.5, zypresse: 0.5 }, ton: '#8f9a45', tiere: ['falter', 'tauben', 'fuchs'] },
      { name: 'Pinienwald', bis: 8000, wald: 0.8, hang: 0.7, felsen: 3, pilze: 4, baeume: { pinie: 0.8, zypresse: 0.2 }, tiere: ['wildschweine', 'reh', 'eichhorn', 'wildschweine'] },
    ],
  },

  kueste: {
    name: 'Küste',
    wasser: true,
    bruecken: [{ art: 'haenge', bei: 3350, halb: 95 }],
    tunnel: [{ bei: 2220, halb: 40 }],
    wertungen: [
      { id: 'sprint-palmen', art: 'sprint', name: 'Sprint Palmenstrand', von: 500, bis: 800 },
      { id: 'berg-pinien', art: 'berg', name: 'Berg Pinien', von: 4800, bis: 5350 },
    ],
    verkehr: ['radler', 'bulli', 'radler', 'vespa', 'radler', 'kleinwagen'],
    voegel: { farbe: '#ffffff', spitze: '#4a4f54', groesse: 1.5, anzahl: 9, tempo: 7 },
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
      { name: 'Palmenstrand', bis: 1700, wald: 0.35, hang: 0.25, allee: 'palme', schirme: 16, baenke: 2, baeume: { palme: 1 }, ton: '#d9cc94', tiere: ['moewen', 'schildkroete', 'hundefrei', 'delfine'] },
      { name: 'Klippen', bis: 3080, wald: 0.15, hang: 1.5, blumen: 60, leuchtturm: 2560, leitplanke: 1, felsen: 9, buesche: 34, baeume: { pinie: 1 }, tiere: ['ziegen', 'moewen', 'delfine', 'ziegen'] },
      { name: 'Buchtbrücke', bis: 3620, wald: 0.2, hang: 0.9, felsen: 5, leitplanke: 1, baeume: { pinie: 1 }, tiere: ['delfine', 'delfine', 'moewen'] },
      { name: 'Hafendorf', bis: 4350, wald: 0.1, hang: 0.35, haeuser: 0.95, laternen: 1, wimpel: 1, zuschauer: 2, baenke: 3, boote: 5, baeume: { palme: 0.7, pinie: 0.3 }, ton: '#cfc089', tiere: ['katze', 'moewen', 'hundefrei'] },
      { name: 'Pinienküste', bis: 5600, wald: 0.8, hang: 0.8, felsen: 4, blumen: 40, baeume: { pinie: 0.9, palme: 0.1 }, tiere: ['fuchs', 'delfine', 'schildkroete', 'eichhorn'] },
      { name: 'Dünen', bis: 7000, wald: 0.04, hang: 0.4, buesche: 40, schilf: 60, schirme: 6, boote: 1, baeume: { palme: 0.6, pinie: 0.4 }, ton: '#e2d09a', tiere: ['pferde', 'moewen', 'schildkroete', 'delfine'] },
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
  const wert = (x) => abschnittBei(id, x)[name] ?? LEER[name] ?? 0;
  return (wert(s - UEBERGANG) + wert(s - UEBERGANG / 3) + wert(s + UEBERGANG / 3) + wert(s + UEBERGANG)) / 4;
}
