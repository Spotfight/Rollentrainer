// Wiederholbarer Zufall: gleiche Eingabe = gleiches Ergebnis.

/** Zufallsgenerator 0–1 aus einer Startzahl. */
export function wuerfel(saat) {
  let a = (saat * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gitter(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const weich = (t) => t * t * (3 - 2 * t);

/** Weiches Rauschen 0–1. */
export function rauschen(x, y = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = weich(x - xi);
  const v = weich(y - yi);
  const oben = gitter(xi, yi) * (1 - u) + gitter(xi + 1, yi) * u;
  const unten = gitter(xi, yi + 1) * (1 - u) + gitter(xi + 1, yi + 1) * u;
  return oben * (1 - v) + unten * v;
}

/** Mehrere Lagen Rauschen übereinander, 0–1. */
export function wolkig(x, y, lagen = 4) {
  let summe = 0;
  let staerke = 0.5;
  for (let i = 0; i < lagen; i++) {
    summe += staerke * rauschen(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
    staerke /= 2;
  }
  return summe / (1 - 0.5 ** lagen);
}

/** 0 unterhalb a, 1 oberhalb b, dazwischen weich. */
export const stufe = (a, b, x) => weich(Math.min(1, Math.max(0, (x - a) / (b - a))));
