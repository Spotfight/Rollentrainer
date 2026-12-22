// Endlose Straße, allein aus der gefahrenen Strecke s (in Metern) berechnet.
// Gleiche Strecke = gleiche Straße, auch nach dem Fortsetzen einer Fahrt.
// Ohne 3D nutzbar: Die Steigung geht auch bei gezeichnetem Hintergrund an den Kickr.

// Steigung = Summe aus Wellen: [größte Steigung in %, Wellenlänge in m]. Zusammen höchstens 3 %.
const WELLEN = [[1.0, 2300], [1.4, 900], [0.6, 410]].map(([g, l]) => ({ g, k: (2 * Math.PI) / l }));

/** Steigung in % an der Stelle s. */
export const steigungBei = (s) => WELLEN.reduce((a, w) => a + w.g * Math.sin(w.k * s), 0);

/** Höhe in Metern an der Stelle s (Start = 0, immer zwischen 0 und ca. 13 m). */
export const hoeheBei = (s) => WELLEN.reduce((a, w) => a + (w.g / 100 / w.k) * (1 - Math.cos(w.k * s)), 0);

/** Fahrtrichtung in rad. Begrenzt, damit sich die Straße nie selbst kreuzt. */
export const richtungBei = (s) =>
  0.34 * Math.sin(s / 260) + 0.16 * Math.sin(s / 97 + 1) - 0.16 * Math.sin(1);

const SCHRITT = 5;
const knoten = [[0, 0]]; // Lage alle 5 m, wächst mit der Fahrt

/** Lage { x, z } in Metern; geradeaus ist −z. */
export function lageBei(s) {
  const i = Math.max(0, Math.floor(s / SCHRITT));
  for (let n = knoten.length; n <= i; n++) {
    const [x, z] = knoten[n - 1];
    const r = richtungBei((n - 0.5) * SCHRITT);
    knoten.push([x + Math.sin(r) * SCHRITT, z - Math.cos(r) * SCHRITT]);
  }
  const rest = s - i * SCHRITT;
  const r = richtungBei(i * SCHRITT + SCHRITT / 2);
  return { x: knoten[i][0] + Math.sin(r) * rest, z: knoten[i][1] - Math.cos(r) * rest };
}
