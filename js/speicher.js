// Gespeicherte Fahrten in der IndexedDB des Browsers. Alles bleibt auf dem Gerät.
//  fahrten: Zusammenfassungen (für Liste und Grafik schnell ladbar)
//  proben:  Messwerte pro Sekunde, gleiche id wie die Fahrt
//  laufend: Zwischenstand der aktuellen Fahrt (höchstens einer)

const FELDER = ['t', 'puls', 'leistung', 'kadenz', 'geschwindigkeit', 'strecke'];
let db = null;

function oeffne() {
  db ??= new Promise((ok, fehler) => {
    // Alter Name der App: nicht ändern, sonst sind die Fahrten weg.
    const a = indexedDB.open('rollentrainer', 1);
    a.onupgradeneeded = () => {
      a.result.createObjectStore('fahrten', { keyPath: 'id', autoIncrement: true });
      a.result.createObjectStore('proben');
      a.result.createObjectStore('laufend');
    };
    a.onsuccess = () => ok(a.result);
    a.onerror = () => { db = null; fehler(a.error); };
  });
  return db;
}

/** Führt fn(transaktion) aus; fertig, wenn alles wirklich gespeichert ist. */
async function mit(speicher, modus, fn) {
  const tx = (await oeffne()).transaction(speicher, modus);
  return new Promise((ok, fehler) => {
    let anfrage;
    tx.oncomplete = () => ok(anfrage?.result);
    tx.onerror = tx.onabort = () => fehler(tx.error);
    anfrage = fn(tx);
  });
}

/** Fahrt endgültig speichern und den Zwischenstand löschen. Liefert die id. */
export function speichereFahrt(fahrt, proben) {
  // Spaltenweise ablegen: spart viel Platz gegenüber einem Objekt pro Sekunde.
  const spalten = Object.fromEntries(FELDER.map((f) => [f, proben.map((p) => p[f] ?? null)]));
  return mit(['fahrten', 'proben', 'laufend'], 'readwrite', (tx) => {
    const a = tx.objectStore('fahrten').add(fahrt);
    a.onsuccess = () => tx.objectStore('proben').put(spalten, a.result);
    tx.objectStore('laufend').clear();
    return a;
  });
}

/** Alle Fahrten, neueste zuerst. */
export async function alleFahrten() {
  const liste = await mit(['fahrten'], 'readonly', (tx) => tx.objectStore('fahrten').getAll());
  return liste.sort((a, b) => b.datum.localeCompare(a.datum));
}

export async function ladeProben(id) {
  const s = await mit(['proben'], 'readonly', (tx) => tx.objectStore('proben').get(id));
  return s ? s.t.map((_, i) => Object.fromEntries(FELDER.map((f) => [f, s[f][i]]))) : [];
}

export function loescheFahrt(id) {
  return mit(['fahrten', 'proben'], 'readwrite', (tx) => {
    tx.objectStore('fahrten').delete(id);
    tx.objectStore('proben').delete(id);
  });
}

export const merkeLaufende = (stand) =>
  mit(['laufend'], 'readwrite', (tx) => tx.objectStore('laufend').put(stand, 'jetzt'));
export const ladeLaufende = () =>
  mit(['laufend'], 'readonly', (tx) => tx.objectStore('laufend').get('jetzt'));
export const loescheLaufende = () =>
  mit(['laufend'], 'readwrite', (tx) => { tx.objectStore('laufend').clear(); });
