// Wettkampf mit dir selbst: Geist der besten Runde, Sprint- und Bergwertungen.
// Alles wird aus den Messwerten pro Sekunde berechnet, deshalb stimmt es auch
// nach einer Unterbrechung. Kein Zugriff auf die Seite, dadurch leicht zu testen.

import { WELTEN } from './welt/welten.js';

/** Sekunde (mit Nachkommastellen), in der die Stelle meter erreicht wurde, sonst null. */
export function zeitBei(proben, meter) {
  if (meter <= 0) return 0;
  if (!proben.length || proben.at(-1).strecke < meter) return null;
  let von = 0;
  let bis = proben.length - 1;
  while (von < bis) {
    const m = (von + bis) >> 1;
    if (proben[m].strecke >= meter) bis = m;
    else von = m + 1;
  }
  const s1 = proben[von].strecke;
  const s0 = von ? proben[von - 1].strecke : 0;
  return von + (s1 > s0 ? (meter - s0) / (s1 - s0) : 1);
}

/** Strecke in Metern zur Zeit sek (mit Nachkommastellen). */
export function streckeBei(proben, sek) {
  if (sek <= 0 || !proben.length) return 0;
  if (sek >= proben.length) return proben.at(-1).strecke;
  const i = Math.floor(sek);
  const s0 = i ? proben[i - 1].strecke : 0;
  return s0 + (proben[i].strecke - s0) * (sek - i);
}

/** Alle gefahrenen Wertungen einer Fahrt: [{ id, sek }]. */
export function wertungszeiten(proben, welt) {
  const { wertungen, kurs } = WELTEN[welt];
  const ende = proben.at(-1)?.strecke ?? 0;
  const liste = [];
  for (let start = 0; start < ende; start += kurs.laenge) {
    for (const w of wertungen) {
      if (start + w.bis > ende) continue;
      liste.push({ id: w.id, sek: zeit1(zeitBei(proben, start + w.bis) - zeitBei(proben, start + w.von)) });
    }
  }
  return liste;
}

const zeit1 = (sek) => Math.round(sek * 10) / 10;

/**
 * Bestzeiten einer Welt: { runde: [beste zuerst], wertungen: { id: [...] } }.
 * Demo und echt bleiben getrennt. Ältere Fahrten ohne mitBergen wurden im
 * ERG-Modus flach gerechnet und sind deshalb nicht vergleichbar.
 */
export function bestenliste(fahrten, welt, demo) {
  const runde = [];
  const wertungen = Object.fromEntries(WELTEN[welt].wertungen.map((w) => [w.id, []]));
  for (const f of fahrten) {
    if (f.welt !== welt || !f.mitBergen || !!f.demo !== demo) continue;
    (f.runden ?? []).forEach((sek, nr) => runde.push({ sek, nr, id: f.id, datum: f.datum }));
    (f.wertungen ?? []).forEach((w) => wertungen[w.id]?.push({ sek: w.sek, id: f.id, datum: f.datum }));
  }
  for (const l of [runde, ...Object.values(wertungen)]) l.sort((a, b) => a.sek - b.sek);
  return { runde, wertungen };
}

/** Eine gefahrene Runde, gegen die man antreten kann. */
class Geist {
  constructor(proben, von, laenge) {
    Object.assign(this, { proben, von, laenge });
    this.start = zeitBei(proben, von);
    this.dauer = zeitBei(proben, von + laenge) - this.start;
  }

  /** Meter in der Runde nach t Sekunden; hinter dem Ziel rollt er gleichmäßig weiter. */
  meter(t) {
    if (t >= this.dauer) return this.laenge + (t - this.dauer) * (this.laenge / this.dauer);
    return streckeBei(this.proben, this.start + t) - this.von;
  }

  zeit(meter) { return zeitBei(this.proben, this.von + meter) - this.start; }
}

const ANSAGE_M = 200; // so früh wird eine Wertung angekündigt

export class Rennen {
  constructor(fahrt) {
    this.fahrt = fahrt;
    this.geist = null;
    this.besteRunde = null;  // Sekunden
    this.beste = {};         // Wertung → Sekunden
    this.vorherRunde = null; // Bestzeit vor der gerade beendeten Runde
    this.onWertung = null;   // (wertung, sek, bisherigeBestzeit)
    this.onBald = null;      // (wertung)
  }

  get _wertungen() { return WELTEN[this.fahrt.welt].wertungen; }

  /** Bestzeiten früherer Fahrten. geistProben: Messwerte der Fahrt mit der besten Runde. */
  setzeRekorde(liste, geistProben) {
    const [r] = liste.runde;
    const { laenge } = this.fahrt.kurs;
    // Ist inzwischen selbst schon eine Runde gefahren (fortgesetzte Fahrt), zählt die bessere.
    if (r && geistProben?.length && !(this.besteRunde <= r.sek && this.besteRunde !== null)) {
      this.besteRunde = r.sek;
      this.geist = new Geist(geistProben, r.nr * laenge, laenge);
    }
    for (const [id, [b]] of Object.entries(liste.wertungen)) {
      if (b && !(this.beste[id] <= b.sek)) this.beste[id] = b.sek;
    }
  }

  /** Beim Fortsetzen: schon Gefahrenes dieser Fahrt mitzählen. */
  holeNach(runden) {
    const { proben, welt } = this.fahrt;
    runden.forEach((sek, nr) => this._runde(sek, nr));
    for (const w of wertungszeiten(proben, welt)) this.beste[w.id] = Math.min(this.beste[w.id] ?? Infinity, w.sek);
  }

  _runde(sek, nr) {
    this.vorherRunde = this.besteRunde;
    if (this.besteRunde !== null && sek >= this.besteRunde) return;
    const { laenge } = this.fahrt.kurs;
    this.besteRunde = sek;
    this.geist = new Geist(this.fahrt.proben, nr * laenge, laenge);
  }

  /** Nach jeder Sekunde aufrufen. */
  sekunde() {
    const { proben, strecke, kurs } = this.fahrt;
    const vorher = proben.at(-2)?.strecke ?? 0;
    const start = Math.floor(vorher / kurs.laenge) * kurs.laenge;
    const ueber = (m) => vorher < start + m && strecke >= start + m;
    for (const w of this._wertungen) {
      if (ueber(w.von - ANSAGE_M)) this.onBald?.(w);
      if (!ueber(w.bis)) continue;
      const sek = zeit1(zeitBei(proben, start + w.bis) - zeitBei(proben, start + w.von));
      const alt = this.beste[w.id] ?? null;
      if (alt === null || sek < alt) this.beste[w.id] = sek;
      this.onWertung?.(w, sek, alt);
    }
    if (ueber(kurs.laenge)) {
      const nr = start / kurs.laenge;
      const zeit = (m) => proben.findIndex((p) => p.strecke >= m) + 1; // ganze Sekunden wie rundenzeiten()
      this._runde(zeit(start + kurs.laenge) - (nr ? zeit(start) : 0), nr);
    }
  }

  /** Läuft gerade eine Wertung? { wertung, sek, beste, rest } oder null. */
  get jetzt() {
    const { proben, strecke, kurs } = this.fahrt;
    const start = Math.floor(strecke / kurs.laenge) * kurs.laenge;
    const w = this._wertungen.find((x) => strecke - start >= x.von && strecke - start < x.bis);
    if (!w) return null;
    return { wertung: w, sek: proben.length - (zeitBei(proben, start + w.von) ?? proben.length), beste: this.beste[w.id] ?? null, rest: start + w.bis - strecke };
  }

  /** Sekunden zum Geist an dieser Stelle; negativ = du bist vorn. */
  get abstandSek() {
    if (!this.geist) return null;
    const { proben, strecke, kurs } = this.fahrt;
    const start = Math.floor(strecke / kurs.laenge) * kurs.laenge;
    return proben.length - zeitBei(proben, start) - this.geist.zeit(strecke - start);
  }

  /** Für die 3D-Welt: { abstand in m (positiv = vor dir), tempo in m/s } oder null. */
  get geistJetzt() {
    if (!this.geist) return null;
    const { proben, strecke, streckeJetzt, zeitJetzt, kurs } = this.fahrt;
    const start = Math.floor(strecke / kurs.laenge) * kurs.laenge;
    const t = zeitJetzt - (zeitBei(proben, start) ?? 0);
    const m = this.geist.meter(t);
    return { abstand: m - (streckeJetzt - start), tempo: this.fahrt.laeuft ? Math.max(0, this.geist.meter(t + 0.5) - this.geist.meter(Math.max(0, t - 0.5))) : 0, meter: m };
  }
}
