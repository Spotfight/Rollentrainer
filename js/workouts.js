// Typische Workouts zum Auswählen, unabhängig vom Trainingsplan.
// Leistung immer in % der FTP: Sie wächst nach jedem Rampentest mit.

const block = (name, minuten, von, bis = von) => ({ name, sek: Math.round(minuten * 60), von, bis });
const rahmen = (kern, ein = 10, aus = 5) => [block('Einfahren', ein, 45, 70), ...kern, block('Ausrollen', aus, 55, 40)];

/** anzahl × Belastung mit Pausen dazwischen; belastung(i) liefert Blöcke. */
function saetze(anzahl, belastung, pauseMin, pauseProzent = 50) {
  return Array.from({ length: anzahl }, (_, i) => [
    ...belastung(i),
    ...(i < anzahl - 1 ? [block('Pause', pauseMin, pauseProzent)] : []),
  ]).flat();
}

const wechsel = (anzahl, hartSek, hart, leichtSek, leicht = 50) => () => Array.from({ length: anzahl }, (_, i) => [
  block(`Hart ${i + 1}/${anzahl}`, hartSek / 60, hart), block('Leicht', leichtSek / 60, leicht)]).flat();

export const GRUPPEN = [
  { name: 'Locker', art: 'locker', liste: [
    { id: 'cooldown', name: 'Cooldown', text: () => 'Beine ausschütteln nach dem Training', bloecke: [block('Ausrollen', 15, 60, 40)] },
    { id: 'erholung', name: 'Erholung', text: (w) => `Ganz ruhig bei ${w(52)} W`, bloecke: [block('Locker', 5, 40, 52), block('Locker', 22, 52), block('Ausrollen', 3, 52, 40)] },
    { id: 'wellen', name: 'Wellen', text: (w) => `Ruhig, im Wechsel ${w(62)} und ${w(74)} W`, bloecke: rahmen(Array.from({ length: 5 }, () => [block('Ruhig', 5, 62), block('Zügig', 4, 74)]).flat()) },
  ] },
  { name: 'Ausdauer', art: 'intervalle', liste: [
    { id: 'tempo', name: 'Tempo 3×10', text: (w) => `3× 10 Min zügig bei ${w(80)} W`, bloecke: rahmen(saetze(3, (i) => [block(`Tempo ${i + 1}/3`, 10, 80)], 4)) },
    { id: 'sweetspot', name: 'Sweet Spot 3×10', text: (w) => `3× 10 Min bei ${w(90)} W, viel Wirkung pro Minute`, bloecke: rahmen(saetze(3, (i) => [block(`Sweet Spot ${i + 1}/3`, 10, 90)], 5)) },
    { id: 'anstieg', name: 'Langer Anstieg', text: (w) => `3× 8 Min, steigend von ${w(80)} auf ${w(102)} W`, bloecke: rahmen(saetze(3, (i) => [block(`Anstieg ${i + 1}/3`, 8, 80, 102)], 4)) },
  ] },
  { name: 'Schwelle', art: 'intervalle', liste: [
    { id: 'schwelle', name: 'Schwelle 2×20', text: (w) => `Der Klassiker: 2× 20 Min bei ${w(95)} W`, bloecke: rahmen(saetze(2, (i) => [block(`Schwelle ${i + 1}/2`, 20, 95)], 5)) },
    { id: 'ueberunter', name: 'Über-Unter 3×9', text: (w) => `Wechsel knapp unter und über deiner FTP: ${w(92)} und ${w(105)} W`, bloecke: rahmen(saetze(3, () => Array.from({ length: 3 }, () => [block('Unter', 2, 92), block('Über', 1, 105)]).flat(), 5)) },
    { id: 'pyramide', name: 'Pyramide', text: (w) => `1-2-3-4-3-2-1 Min bei ${w(103)} W`, bloecke: rahmen(saetze(7, (i) => { const m = 4 - Math.abs(3 - i); return [block(`${m} Min hart`, m, 103)]; }, 2)) },
  ] },
  { name: 'Hart', art: 'intervalle', liste: [
    { id: 'vo2max', name: 'VO2max 5×3', text: (w) => `5× 3 Min bei ${w(115)} W`, bloecke: rahmen(saetze(5, (i) => [block(`Intervall ${i + 1}/5`, 3, 115)], 3)) },
    { id: '30-30', name: '30/30', text: (w) => `2× 10 Wechsel: 30 s bei ${w(120)} W, 30 s leicht`, bloecke: rahmen(saetze(2, wechsel(10, 30, 120, 30), 5)) },
    { id: '40-20', name: '40/20', text: (w) => `3× 8 Wechsel: 40 s bei ${w(115)} W, 20 s leicht`, bloecke: rahmen(saetze(3, wechsel(8, 40, 115, 20), 4)) },
  ] },
];

export const dauerVon = (w) => w.bloecke.reduce((s, b) => s + b.sek, 0);

/** Workout mit seiner Art, passend zu den Einheiten aus plan.js. */
export function workoutMit(id) {
  for (const g of GRUPPEN) {
    const w = g.liste.find((x) => x.id === id);
    if (w) return { ...w, art: g.art };
  }
  return null;
}

const farbe = (p) => (p <= 60 ? '#8fa6b8' : p <= 76 ? '#5fa8e0' : p <= 91 ? '#7fd8b0' : p <= 105 ? '#f2c94c' : '#f0785a');

/** Kleines Verlaufsbild: Höhe = Leistung, Breite = Zeit. */
export function profilBild(w) {
  const gesamt = dauerVon(w);
  const hoehe = (p) => (40 - (p / 125) * 40).toFixed(1);
  let x = 0;
  const teile = w.bloecke.map((b) => {
    const a = (x / gesamt) * 200;
    x += b.sek;
    const e = (x / gesamt) * 200;
    return `<path fill="${farbe(Math.max(b.von, b.bis))}" d="M${a.toFixed(1)} 40V${hoehe(b.von)}L${Math.max(a + 0.6, e - 0.6).toFixed(1)} ${hoehe(b.bis)}V40Z"/>`;
  });
  return `<svg viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">${teile.join('')}</svg>`;
}
