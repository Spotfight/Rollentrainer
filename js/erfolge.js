// Punkte, Level und Abzeichen. Gerechnet wird nur aus echten, gespeicherten Fahrten.

const TAG_MS = 24 * 3600 * 1000;

/** Wurde ein Wert unterboten, den es vorher schon gab? werte: Fahrt → [[Schlüssel, Sekunden]] */
function verbessert(fahrten, werte) {
  const beste = {};
  return [...fahrten]
    .sort((a, b) => new Date(a.datum) - new Date(b.datum))
    .some((f) => werte(f).some(([k, sek]) => {
      const vorher = beste[k];
      beste[k] = Math.min(vorher ?? Infinity, sek);
      return vorher !== undefined && sek < vorher;
    }));
}

/** Gab es eine Runde, die schneller war als alle davor in dieser Welt? */
export const hatBestzeit = (fahrten) => verbessert(
  fahrten.filter((f) => !f.demo),
  (f) => (f.runden ?? []).map((sek) => [`${f.welt}/${!!f.mitBergen}`, sek]),
);

const hatWertung = (fahrten, art) => verbessert(
  fahrten, (f) => (f.wertungen ?? []).filter((w) => w.id.startsWith(art)).map((w) => [w.id, w.sek]),
);

const km = (fahrten) => fahrten.reduce((a, f) => a + f.strecke / 1000, 0);
const erlebt = (fahrten, teil) => fahrten.some((f) => f.stimmungen?.some((s) => s.split('/').includes(teil)));
const dreiInEinerWoche = (fahrten) => {
  const t = fahrten.map((f) => new Date(f.datum).getTime()).sort((a, b) => a - b);
  return t.some((x, i) => t[i + 2] - x <= 7 * TAG_MS);
};

export const ABZEICHEN = [
  { id: 'erste', name: 'Los geht’s', text: 'Erste Fahrt gespeichert', da: (f) => f.length > 0 },
  { id: 'woche', name: 'Dranbleiber', text: '3 Fahrten in 7 Tagen', da: dreiInEinerWoche },
  { id: 'lang', name: 'Ausdauer', text: '90 Minuten am Stück', da: (f) => f.some((x) => x.dauer >= 5400) },
  { id: 'km100', name: '100 Kilometer', text: 'Insgesamt gefahren', da: (f) => km(f) >= 100 },
  { id: 'km500', name: '500 Kilometer', text: 'Insgesamt gefahren', da: (f) => km(f) >= 500 },
  { id: 'km1000', name: '1000 Kilometer', text: 'Insgesamt gefahren', da: (f) => km(f) >= 1000 },
  { id: 'welten', name: 'Weltenbummler', text: 'In jeder Welt eine volle Runde', da: (f) => new Set(f.filter((x) => x.runden?.length).map((x) => x.welt)).size >= 3 },
  { id: 'nacht', name: 'Nachtfahrt', text: 'Unter Sternen gefahren', da: (f) => erlebt(f, 'nacht') },
  { id: 'schnee', name: 'Schneefahrt', text: 'Durch den Schnee gefahren', da: (f) => erlebt(f, 'schnee') },
  { id: 'bestzeit', name: 'Rundenrekord', text: 'Eigene Bestzeit unterboten', da: hatBestzeit },
  { id: 'sprint', name: 'Sprinter', text: 'Eigene Sprintzeit unterboten', da: (f) => hatWertung(f, 'sprint') },
  { id: 'berg', name: 'Bergziege', text: 'Eigene Bergzeit unterboten', da: (f) => hatWertung(f, 'berg') },
];

const PUNKTE_PRO_KM = 10;
const PUNKTE_PRO_ABZEICHEN = 100;

/** Punkte, ab denen ein Level beginnt: 0, 150, 450, 900, 1500 … */
export const levelAb = (n) => 75 * (n - 1) * n;

/** Stand aus allen Fahrten. schonDa: früher verdiente Abzeichen { id: Datum }, die bleiben. */
export function berechne(alleFahrten, schonDa = {}) {
  const echte = alleFahrten.filter((f) => !f.demo);
  const abzeichen = ABZEICHEN.filter((a) => schonDa[a.id] || a.da(echte)).map((a) => a.id);
  const punkte = Math.round(km(echte) * PUNKTE_PRO_KM) + abzeichen.length * PUNKTE_PRO_ABZEICHEN;
  let level = 1;
  while (punkte >= levelAb(level + 1)) level++;
  return { km: km(echte), fahrten: echte.length, punkte, level, abzeichen, von: levelAb(level), bis: levelAb(level + 1) };
}
