// Einstellungen und Profil, gespeichert im localStorage des Browsers.
// Alles bleibt auf diesem Gerät.

const SCHLUESSEL = 'rollentrainer.einstellungen.v1';

// Startwerte vor dem ersten Rampentest.
// Die Pulsschwelle (LTHR) 147 ist so gewählt, dass Z2 (81–89 % LTHR)
// ungefähr dem vorläufigen Grundlagenbereich 120–130 bpm entspricht.
export const STANDARD = {
  gewicht: 75,          // kg (Fahrer)
  alter: 40,
  ftp: 180,             // Watt, Schätzung
  lthr: 147,            // Pulsschwelle, Schätzung
  grundlageVon: 120,    // Ziel-Pulsbereich Grundlage
  grundlageBis: 130,
  demoTrainer: false,   // simulierter Kickr statt echtem
  demoPuls: false,      // simulierter Pulsgurt, wenn kein echter verbunden ist
  trainerId: null,      // gemerkte Bluetooth-Geräte
  pulsId: null,
};

let werte = laden();

function laden() {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return { ...STANDARD, ...(roh ? JSON.parse(roh) : {}) };
  } catch {
    return { ...STANDARD };
  }
}

/** Einen Wert lesen. */
export function lies(name) {
  return werte[name];
}

/** Alle Werte (Kopie). */
export function alle() {
  return { ...werte };
}

/** Einen oder mehrere Werte setzen und sofort speichern. */
export function setze(neu) {
  werte = { ...werte, ...neu };
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(werte));
  } catch (e) {
    console.warn('Einstellungen konnten nicht gespeichert werden', e);
  }
}
