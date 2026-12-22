// Trainingsplan: 3 Einheiten pro Woche, 4-Wochen-Zyklus, endlos fortlaufend.
// Wochen zählen ab 0; erledigt ist { "woche-platz": { datum, name, manuell } }.

const MIN = 60;
const block = (name, minuten, von, bis = von) => ({ name, sek: minuten * MIN, von, bis });

// Intervalle je Zykluswoche 1–3: [Anzahl, Minuten]
const SWEET_SPOT = [[2, 12], [2, 15], [2, 18]];
const VO2MAX = [[4, 3], [4, 4], [5, 4]];

export const TEST_ABSTAND_WOCHEN = 8;
const TEST_FRISCH_WOCHEN = 4; // ist der letzte Test jünger, gibt es Intervalle statt Test

function grundlage(minuten, locker = false) {
  // Bis zum pulsgesteuerten Modus (Etappe 4): feste Leistung, mit +/- anpassbar.
  return {
    art: 'grundlage',
    locker,
    name: `${locker ? 'Locker' : 'Grundlage'} ${minuten} Min`,
    text: (w) => `${minuten} Min bei ca. ${w(locker ? 60 : 65)} W`,
    bloecke: [block(locker ? 'Locker' : 'Grundlage', minuten, locker ? 60 : 65)],
  };
}

function intervalle(titel, [anzahl, minuten], prozent, pauseMin, pauseProzent) {
  const bloecke = [block('Einfahren', 10, 50, 65)];
  for (let i = 1; i <= anzahl; i++) {
    bloecke.push(block(`Intervall ${i}/${anzahl}`, minuten, prozent));
    if (i < anzahl) bloecke.push(block('Pause', pauseMin, pauseProzent));
  }
  bloecke.push(block('Ausrollen', 5, 50));
  return {
    art: 'intervalle',
    name: `${titel} ${anzahl}×${minuten}`,
    text: (w) => `${anzahl}× ${minuten} Min bei ${w(prozent)} W, dazwischen ${pauseMin} Min Pause`,
    bloecke,
  };
}

const RAMPENTEST = { art: 'test', name: 'Rampentest', text: () => 'Bestimmt FTP und Pulsschwelle neu', bloecke: null };

/** Alle Einheiten einer Woche. testWochen: Wochen seit dem letzten Test oder null. */
export function einheitenDerWoche(woche, testWochen) {
  const w = woche % 4;
  if (w === 3) return [grundlage(45, true), grundlage(45, true)];

  // Sweet Spot und VO2max wechseln wöchentlich; jeder zweite Zyklus beginnt mit VO2max.
  const zyklus = Math.floor(woche / 4);
  const sweetSpot = (w + zyklus) % 2 === 0;
  let mitte = sweetSpot
    ? intervalle('Sweet Spot', SWEET_SPOT[w], 90, 5, 55)
    : intervalle('VO2max', VO2MAX[w], 112, VO2MAX[w][1], 50);
  const testDran = woche % TEST_ABSTAND_WOCHEN === 0;
  if (testDran && (testWochen === null || testWochen >= TEST_FRISCH_WOCHEN)) mitte = RAMPENTEST;
  return [grundlage(45), mitte, grundlage(60)];
}

export const schluessel = (woche, platz) => `${woche}-${platz}`;

/** Erste noch offene Einheit: { woche, platz, einheit }. */
export function naechsteEinheit(erledigt, testWochen) {
  for (let woche = 0; ; woche++) {
    const liste = einheitenDerWoche(woche, testWochen);
    const platz = liste.findIndex((_, i) => !erledigt[schluessel(woche, i)]);
    if (platz !== -1) return { woche, platz, einheit: liste[platz] };
  }
}

/** Offener Rampentest in dieser Woche? (für Tests, die nicht über den Plan gestartet wurden) */
export function offenerTestPlatz(erledigt, testWochen) {
  const { woche } = naechsteEinheit(erledigt, testWochen);
  const platz = einheitenDerWoche(woche, testWochen).findIndex((e) => e.art === 'test');
  return platz !== -1 && !erledigt[schluessel(woche, platz)] ? { woche, platz } : null;
}

/** Tage (Kalendertage) seit dem letzten gefahrenen Training, oder null. */
export function tageSeitTraining(erledigt, jetzt = new Date()) {
  const zeiten = Object.values(erledigt).filter((e) => !e.manuell).map((e) => new Date(e.datum).getTime());
  if (!zeiten.length) return null;
  const tag = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((tag(jetzt) - tag(new Date(Math.max(...zeiten)))) / 86400000);
}
