// Auswertung einer Fahrt aus den Messwerten pro Sekunde.

import { pulsZoneIndex } from './zones.js';

const ANLAUF_SEK = 300;      // erste 5 Min zählen nicht: Der Puls steigt da noch
const DRIFT_MIN_SEK = 1200;  // Puls-Drift erst ab 20 Min (nach dem Anlauf)
const GRUNDLAGE_MIN_SEK = 300;

const werte = (proben, feld) => proben.map((p) => p[feld]).filter((v) => v !== null && v !== undefined);
const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);

/**
 * art: 'frei' | 'grundlage' | 'intervalle' | 'test'
 * programmEndeSek: ab hier wurde nach dem Workout frei weitergefahren (oder null)
 */
export function werteAus({ proben, art, lthr, programmEndeSek = null }) {
  const pulse = werte(proben, 'puls');
  const ergebnis = {
    dauer: proben.length,
    strecke: proben.at(-1)?.strecke ?? 0,
    leistung: mittel(werte(proben, 'leistung')),
    puls: mittel(pulse),
    pulsMax: pulse.length ? pulse.reduce((a, b) => Math.max(a, b)) : null,
    kadenz: mittel(werte(proben, 'kadenz').filter((k) => k > 0)),
    zonen: [0, 0, 0, 0, 0],   // Sekunden in Z1–Z5
    drift: null,
    wattProPuls: null,
  };
  pulse.forEach((p) => { ergebnis.zonen[pulsZoneIndex(p, lthr)]++; });
  if (art !== 'grundlage') return ergebnis;

  const kern = proben
    .slice(ANLAUF_SEK, programmEndeSek ?? undefined)
    .filter((p) => p.puls && p.leistung !== null);

  // Puls-Drift: Wie viel weniger Watt pro Herzschlag in der zweiten Hälfte?
  if (kern.length >= DRIFT_MIN_SEK) {
    const mitte = Math.floor(kern.length / 2);
    const proSchlag = (l) => mittel(werte(l, 'leistung')) / mittel(werte(l, 'puls'));
    const erste = proSchlag(kern.slice(0, mitte));
    if (erste > 0) ergebnis.drift = ((erste - proSchlag(kern.slice(mitte))) / erste) * 100;
  }

  // Leistung je Pulsschlag merken. So lässt sich "Watt bei Grundlagenpuls" auch
  // dann vergleichen, wenn sich der Grundlagenbereich nach einem Test ändert.
  const proPuls = {};
  kern.forEach((p) => {
    const e = (proPuls[p.puls] ??= [0, 0]);
    e[0] += p.leistung;
    e[1]++;
  });
  ergebnis.wattProPuls = proPuls;
  return ergebnis;
}

/** Ø Watt, während der Puls im Bereich lag; null bei weniger als 5 Min. */
export function wattBeiPuls(fahrt, von, bis) {
  let watt = 0;
  let sek = 0;
  for (const [puls, [w, s]] of Object.entries(fahrt.wattProPuls ?? {})) {
    if (Number(puls) >= von && Number(puls) <= bis) { watt += w; sek += s; }
  }
  return sek >= GRUNDLAGE_MIN_SEK ? watt / sek : null;
}

/**
 * Gefahrene Kilometer: gesamt, Jahr, Monat, Woche (ab Montag) und die letzten 12 Monate.
 * Nur echte Fahrten; gerechnet wird mit der Ortszeit.
 */
export function kilometer(fahrten, jetzt = new Date()) {
  const echte = fahrten.filter((f) => !f.demo).map((f) => ({ zeit: new Date(f.datum), km: f.strecke / 1000, dauer: f.dauer }));
  const [j, m, t] = [jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate()];
  const seit = (von, bis = new Date(j + 1, 0, 1)) =>
    echte.filter((f) => f.zeit >= von && f.zeit < bis).reduce((s, f) => s + f.km, 0);
  return {
    fahrten: echte.length,
    dauer: echte.reduce((s, f) => s + f.dauer, 0),
    gesamt: echte.reduce((s, f) => s + f.km, 0),
    jahr: seit(new Date(j, 0, 1)),
    monat: seit(new Date(j, m, 1)),
    woche: seit(new Date(j, m, t - ((jetzt.getDay() + 6) % 7))),
    monate: Array.from({ length: 12 }, (_, i) => {
      const von = new Date(j, m - 11 + i, 1);
      return { von, km: seit(von, new Date(j, m - 10 + i, 1)) };
    }),
  };
}

/** Passende frühere Fahrt: gleiche Einheit, sonst gleiche Art. Demo und echt nie gemischt. */
export function vergleichsfahrt(fahrt, alle) {
  const frueher = alle
    .filter((f) => f.id !== fahrt.id && f.demo === fahrt.demo && f.datum < fahrt.datum)
    .sort((a, b) => b.datum.localeCompare(a.datum));
  return frueher.find((f) => f.name === fahrt.name) ?? frueher.find((f) => f.art === fahrt.art) ?? null;
}

/** Fasst Sekundenwerte zu höchstens n Punkten [Minute, Mittelwert|null] zusammen. */
export function verdichte(proben, feld, n = 160) {
  const breite = Math.max(1, Math.ceil(proben.length / n));
  const punkte = [];
  for (let i = 0; i < proben.length; i += breite) {
    punkte.push([(i + breite / 2) / 60, mittel(werte(proben.slice(i, i + breite), feld))]);
  }
  return punkte;
}
