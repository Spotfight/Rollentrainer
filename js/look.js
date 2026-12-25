// Dein Look: Farben für Trikot, Helm und Rad. Manches wird erst freigefahren.

import { ABZEICHEN } from './erfolge.js';

export const GOLD = '#e0ab1f';

export const LOOK_WAHL = {
  trikot: ['#2fb98a', '#e2493f', '#f08a3c', '#f2d13a', '#3f7fd0', '#7a4fb0', '#ec7fa8', '#f4f6f5', '#2a3138', '#c6f02e', '#7d1f3c', '#27408f', GOLD],
  helm: ['#f4f6f5', '#22282e', '#2fb98a', '#e2493f', '#3f7fd0', '#f2d13a', '#ec7fa8', '#19c3cf', '#a9dcf5', GOLD],
  rahmen: ['#e9edf0', '#22282e', '#e2493f', '#3f7fd0', '#2fb98a', '#f08a3c', '#ec7fa8', '#19c3cf', '#c6f02e', GOLD],
};
export const LOOK_NAMEN = { trikot: 'Trikot', muster: 'Muster', helm: 'Helm', rahmen: 'Rad' };
// "regenbogen" ist der alte Name des Champion-Trikots und bleibt wegen gespeicherter Einstellungen.
export const MUSTER = { uni: 'Einfarbig', streifen: 'Streifen', punkte: 'Punkte', halb: 'Zweifarbig', regenbogen: 'Champion' };

// Was es erst ab einem Level oder mit einem Abzeichen gibt
export const BELOHNUNGEN = [
  { teil: 'trikot', wert: '#c6f02e', name: 'Neontrikot', level: 2 },
  { teil: 'helm', wert: '#19c3cf', name: 'Helm in Türkis', level: 3 },
  { teil: 'muster', wert: 'halb', name: 'Zweifarbiges Trikot', level: 4 },
  { teil: 'rahmen', wert: '#c6f02e', name: 'Neonrad', level: 5 },
  { teil: 'trikot', wert: '#7d1f3c', name: 'Trikot in Weinrot', level: 6 },
  { teil: 'muster', wert: 'regenbogen', name: 'Champion-Trikot', level: 8 },
  { teil: 'rahmen', wert: GOLD, name: 'Goldrad', level: 10 },
  { teil: 'trikot', wert: GOLD, name: 'Goldtrikot', abzeichen: 'bestzeit' },
  { teil: 'trikot', wert: '#27408f', name: 'Trikot in Nachtblau', abzeichen: 'nacht' },
  { teil: 'helm', wert: '#a9dcf5', name: 'Helm in Eisblau', abzeichen: 'schnee' },
  { teil: 'rahmen', wert: '#19c3cf', name: 'Rad in Türkis', abzeichen: 'km100' },
  { teil: 'helm', wert: GOLD, name: 'Goldhelm', abzeichen: 'km500' },
];

export const belohnungFuer = (teil, wert) => BELOHNUNGEN.find((b) => b.teil === teil && b.wert === wert);

/** stand: { levelMax, abzeichen } aus den Einstellungen. */
export const istFrei = (b, stand) => !b || (b.level ? stand.levelMax >= b.level : !!stand.abzeichen[b.abzeichen]);

export const wieFrei = (b) => (b.level
  ? `ab Level ${b.level}`
  : `mit dem Abzeichen „${ABZEICHEN.find((a) => a.id === b.abzeichen).name}“`);

const dunkler = (h, f) => `#${[1, 3, 5].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('')}`;

/** Farben für die Figur (siehe welt/fahrer.js). */
export function farbenAus(look) {
  const hell = look.trikot === '#f4f6f5';
  return {
    trikot: look.trikot,
    trikotDunkel: dunkler(look.trikot, 0.66),
    musterFarbe: hell ? '#e2493f' : '#f7f8f6',
    muster: look.muster,
    helm: look.helm,
    helmStreifen: look.helm === look.trikot ? '#22282e' : look.trikot,
    rahmen: look.rahmen,
  };
}
