// Dein Look: Farben für Trikot, Helm und Rad.

export const GOLD = '#e0ab1f';

export const LOOK_WAHL = {
  trikot: ['#2fb98a', '#e2493f', '#f08a3c', '#f2d13a', '#3f7fd0', '#7a4fb0', '#ec7fa8', '#f4f6f5', '#2a3138', GOLD],
  helm: ['#f4f6f5', '#22282e', '#2fb98a', '#e2493f', '#3f7fd0', '#f2d13a', '#ec7fa8'],
  rahmen: ['#e9edf0', '#22282e', '#e2493f', '#3f7fd0', '#2fb98a', '#f08a3c', '#ec7fa8'],
};
export const LOOK_NAMEN = { trikot: 'Trikot', muster: 'Muster', helm: 'Helm', rahmen: 'Rad' };
export const MUSTER = { uni: 'Einfarbig', streifen: 'Streifen', punkte: 'Punkte' };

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

/** Gab es schon eine Bestzeit? Also eine Runde, die schneller war als alle davor in dieser Welt. */
export function hatBestzeit(fahrten) {
  const beste = {};
  return [...fahrten]
    .filter((f) => !f.demo && f.runden?.length)
    .sort((a, b) => new Date(a.datum) - new Date(b.datum))
    .some((f) => f.runden.some((sek) => {
      const vorher = beste[f.welt];
      beste[f.welt] = Math.min(vorher ?? Infinity, sek);
      return vorher !== undefined && sek < vorher;
    }));
}
