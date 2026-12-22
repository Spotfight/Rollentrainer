// Fahrphysik: Wie schnell fährt man mit einer bestimmten Leistung?
// Formel: Leistung = v × (Rollwiderstand + Hangabtrieb + Luftwiderstand)

export const KONSTANTEN = {
  radGewicht: 9,     // kg
  cda: 0.32,         // Luftwiderstandsfläche (m²)
  crr: 0.005,        // Rollwiderstand
  luftdichte: 1.225, // kg/m³
  g: 9.81,
};

/**
 * Benötigte Leistung (W) für Geschwindigkeit v (m/s) bei Steigung (in %).
 * gesamtGewicht in kg (Fahrer + Rad).
 */
export function leistungFuer(v, steigungProzent, gesamtGewicht) {
  const k = KONSTANTEN;
  const winkel = Math.atan(steigungProzent / 100);
  const boden = gesamtGewicht * k.g * (k.crr * Math.cos(winkel) + Math.sin(winkel));
  const luft = 0.5 * k.luftdichte * k.cda * v * v;
  return v * (boden + luft);
}

/**
 * Geschwindigkeit (m/s) eine Sekunde später: mit Schwung, also langsamem
 * Beschleunigen und Ausrollen.
 */
export function rolleWeiter(v, leistung, steigungProzent, gesamtGewicht) {
  const SCHRITTE = 10;
  for (let i = 0; i < SCHRITTE; i++) {
    const tempo = Math.max(v, 1); // beim Anfahren nicht durch 0 teilen
    const widerstand = leistungFuer(tempo, steigungProzent, gesamtGewicht) / tempo;
    const kraft = Math.min(leistung / tempo, 250) - widerstand;
    v = Math.max(0, v + (kraft / gesamtGewicht) / SCHRITTE);
  }
  return Math.min(v, 25);
}

/**
 * Geschwindigkeit (m/s) bei gegebener Leistung (W) und Steigung (%).
 * Gelöst durch Intervallhalbierung: zuverlässig, auch bergab.
 */
export function geschwindigkeitFuer(leistung, steigungProzent, gesamtGewicht) {
  let lo = 0;
  let hi = 30; // 108 km/h reicht als Obergrenze
  // Bergab rollt man auch ohne Leistung: dann ist leistungFuer bei kleinem v negativ.
  for (let i = 0; i < 50; i++) {
    const mitte = (lo + hi) / 2;
    if (leistungFuer(mitte, steigungProzent, gesamtGewicht) < leistung) lo = mitte;
    else hi = mitte;
  }
  return (lo + hi) / 2;
}
