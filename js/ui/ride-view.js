// Anzeige des Fahrbildschirms: verbindet eine Fahrt mit den Elementen auf der Seite.

import { geraete } from '../devices.js';
import * as einstellungen from '../settings.js';
import { pulsZonen, pulsZoneIndex } from '../zones.js';
import { ABLAUF } from '../ramptest.js';
import { zeichnePulsVerlauf } from './hr-chart.js';
import { abschnittBei } from '../welt/welten.js';
import { rundenzeiten } from '../welt/strecke.js';

const $ = (id) => document.getElementById(id);

/** Sekunden als m:ss oder h:mm:ss */
export function zeitText(sek) {
  const h = Math.floor(sek / 3600);
  const m = Math.floor((sek % 3600) / 60);
  const s = String(sek % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

const zahl = (v, stellen = 0) =>
  v === null || v === undefined ? '--' : v.toLocaleString('de-DE', { minimumFractionDigits: stellen, maximumFractionDigits: stellen });

export class FahrtAnsicht {
  constructor() {
    this.fahrt = null;
    this.programm = null;
    // Freie Fahrt: ERG (Zielleistung) oder Steigung
    const ftp = einstellungen.lies('ftp');
    this.modus = 'erg';
    this._ftpStand = ftp;
    this.zielWatt = this._startWatt(ftp);
    this.staerke = 50; // % der Steigung, die am Kickr ankommen

    document.querySelectorAll('[data-modus]').forEach((k) =>
      k.addEventListener('click', () => this._setzeModus(k.dataset.modus))
    );
    $('plus').addEventListener('click', () => this._aendere(+1));
    $('minus').addEventListener('click', () => this._aendere(-1));

    // Werte auch vor dem Start und zwischen den Sekunden auffrischen.
    setInterval(() => this._kacheln(), 500);
    this._zeigeModus();
  }

  _startWatt(ftp) {
    return Math.round((ftp * 0.65) / 5) * 5;
  }

  /** Neue Fahrt anzeigen (noch nicht gestartet). programm: Rampentest, Workout oder null. */
  verbinde(fahrt, programm = null) {
    this.fahrt = fahrt;
    this.programm = programm;
    // Hat sich die FTP geändert, passt die alte Zielleistung nicht mehr.
    const ftp = einstellungen.lies('ftp');
    if (ftp !== this._ftpStand) {
      this._ftpStand = ftp;
      this.zielWatt = this._startWatt(ftp);
    }
    this._knoepfe();
    if (programm) {
      programm.on('ziel', () => { if (fahrt.laeuft) this.sendeAnTrainer(); });
      programm.on('phase', () => this._zeigeModus());
    }
    this._zeigeModus();
    this._zielGemeldet = !!programm; // ein Programm meldet sein Ende selbst
    this.zeigeZiel();
    $('w-zeit').textContent = zeitText(fahrt.proben.length); // > 0 bei fortgesetzter Fahrt
    $('w-strecke').textContent = zahl(fahrt.strecke / 1000, 2);
    this.zeigeKarte();
    if (!programm) $('fortschritt-balken').style.width = '0%';
    this._markiereZielzonen();
    fahrt.on('sekunde', () => this._sekunde());
    this._puls(geraete.aktuell().puls);
    zeichnePulsVerlauf($('puls-verlauf'), fahrt.proben, fahrt.pulsZielVon, fahrt.pulsZielBis);
  }

  /** Name und Zieldauer (auch wenn die Länge vor dem Start geändert wird). */
  zeigeZiel() {
    const f = this.fahrt;
    $('fahrt-name').textContent = f.name;
    $('w-zielzeit').textContent = f.zielDauerSek ? `/ ${zeitText(f.zielDauerSek)}` : '';
    if (this.programm) this._zeigeModus();
  }

  /** Kleine Karte der Runde mit Start/Ziel; Norden (Startrichtung) ist oben. */
  zeigeKarte() {
    const { kurs } = this.fahrt;
    const punkte = [];
    for (let s = 0; s < kurs.laenge; s += 50) punkte.push(kurs.lage(s));
    const grenzen = (achse) => { const w = punkte.map((p) => p[achse]); return [Math.min(...w), Math.max(...w)]; };
    const [x0, x1] = grenzen('x');
    const [z0, z1] = grenzen('z');
    const gross = Math.max(x1 - x0, z1 - z0) * 1.16;
    this._karte = (s) => {
      const p = kurs.lage(s);
      return [50 + ((p.x - (x0 + x1) / 2) / gross) * 100, 50 + ((p.z - (z0 + z1) / 2) / gross) * 100];
    };
    $('karte-weg').setAttribute('d', `M${punkte.map((_, i) => this._karte(i * 50).map((v) => v.toFixed(1)).join(' ')).join('L')}Z`);
    this._setzePunkt('karte-start', 0);
    this._runde = kurs.runde(this.fahrt.strecke);
    this._zeigeRunde();
  }

  _setzePunkt(id, s) {
    const [x, y] = this._karte(s);
    $(id).setAttribute('cx', x);
    $(id).setAttribute('cy', y);
  }

  _zeigeRunde() {
    const { kurs, strecke, welt, proben } = this.fahrt;
    this._setzePunkt('karte-ich', strecke);
    const runde = kurs.runde(strecke);
    // Während Sprint oder Berg zeigt dieselbe Stelle die laufende Zeit.
    const w = this.fahrt.rennen?.jetzt;
    $('karte-ort').parentElement.classList.toggle('wertung', !!w);
    $('karte-ort').textContent = w ? w.wertung.name : abschnittBei(welt, strecke).name;
    $('karte-runde').textContent = w ? `${Math.floor(w.sek)} s${w.beste === null ? '' : ` · Best ${zahl(w.beste, 1)}`}` : `Runde ${runde}`;
    $('karte-rest').textContent = w ? `noch ${Math.ceil(w.rest / 10) * 10} m` : `noch ${zahl((runde * kurs.laenge - strecke) / 1000, 1)} km`;
    this._zeigeGeist();
    if (runde > this._runde) this.onRunde?.(runde - 1, rundenzeiten(proben, kurs.laenge).at(-1));
    this._runde = runde;
  }

  /** Abstand zum Geist als Text und sein Punkt auf der Karte. */
  _zeigeGeist() {
    const { rennen, kurs, laeuft } = this.fahrt;
    const el = $('karte-geist');
    const g = rennen?.geistJetzt;
    $('karte-er').style.display = g ? '' : 'none';
    el.hidden = !g;
    if (!g) return;
    this._setzePunkt('karte-er', g.meter % kurs.laenge);
    const sek = laeuft ? Math.round(rennen.abstandSek) : 0;
    el.className = sek < 0 ? 'vorn' : sek > 0 ? 'hinten' : '';
    el.textContent = sek ? `${zeitText(Math.abs(sek))} ${sek < 0 ? 'vor' : 'hinter'} Geist`
      : laeuft ? 'gleichauf mit Geist' : `Geist: ${zeitText(rennen.besteRunde)}`;
  }

  /** Welche Knöpfe im rechten Panel zu sehen sind. */
  _knoepfe() {
    const art = this.programm?.art;
    $('modus-umschalter').hidden = !!art;
    $('plus-minus').hidden = art === 'test';
    $('test-knopf').hidden = art !== 'test';
    $('block-weiter').hidden = art !== 'workout';
  }

  /** Workout geschafft: mit der letzten Leistung frei weiterfahren. */
  freiWeiter() {
    this.zielWatt = Math.max(40, Math.round(this.programm.zielWatt / 5) * 5);
    this._ftpStand = null; // nächste freie Fahrt beginnt wieder mit der normalen Startleistung
    this.modus = 'erg';
    this.programm = null;
    this._knoepfe();
    this._zeigeModus();
    this.sendeAnTrainer();
  }

  /** Freie Fahrt mit den Steigungen der Straße? */
  _aufStrecke() { return !this.programm && this.modus === 'sim'; }

  /** Steuerbefehl an den Trainer schicken (beim Start und bei Änderungen). */
  sendeAnTrainer() {
    if (this.programm) geraete.setzeZielleistung(this.programm.zielWatt);
    else if (this.modus === 'erg') geraete.setzeZielleistung(this.zielWatt);
    else {
      const spuerbar = Math.round((this.fahrt?.steigung ?? 0) * this.staerke / 10) / 10;
      geraete.setzeSimulation({ steigung: spuerbar });
    }
  }

  _setzeModus(modus) {
    this.modus = modus;
    this._zeigeModus();
    if (this.fahrt?.laeuft) this.sendeAnTrainer();
  }

  _aendere(richtung) {
    if (this.programm) {
      this.programm.aendere?.(richtung);
      const r = this.programm.regler;
      if (r && r.von !== this.fahrt.pulsZielVon) {
        this.fahrt.setzePulsZiel(r.von, r.bis);
        this._markiereZielzonen();
        this._puls(geraete.aktuell().puls);
      }
      return this._zeigeModus();
    }
    if (this.modus === 'erg') {
      this.zielWatt = Math.min(600, Math.max(40, this.zielWatt + richtung * 10));
    } else {
      this.staerke = Math.min(100, Math.max(0, this.staerke + richtung * 10));
    }
    this._zeigeModus();
    if (this.fahrt?.laeuft) this.sendeAnTrainer();
  }

  /** Panel rechts während des Rampentests. */
  _zeigeTest() {
    const t = this.programm;
    const rest = zeitText(t.restSek);
    const texte = {
      einfahren: ['Rampentest · Einfahren', `Locker treten, Rampe in ${rest}`, 'Rampe starten'],
      rampe: [`Rampentest · Stufe ${t.stufe}`, `In ${rest}: ${t.zielWatt + ABLAUF.stufeWatt} W`, 'Ich kann nicht mehr'],
      ausrollen: ['Rampentest · Ausrollen', `${t.ergebnis ? `Neue FTP ${t.ergebnis.ftp} W · ` : ''}noch ${rest}`, 'Beenden'],
      fertig: ['Rampentest', 'Fertig', 'Beenden'],
    }[t.phase];
    $('modus-titel').textContent = texte[0];
    $('modus-wert').textContent = t.zielWatt;
    $('modus-einheit').textContent = 'W';
    $('modus-info').textContent = t.wartet ? 'Test angehalten: keine Daten vom Kickr' : texte[1];
    $('test-knopf').textContent = texte[2];
    $('fortschritt-balken').style.width = `${t.anteil * 100}%`;
  }

  /** Panel rechts während eines Workouts. */
  _zeigeWorkout() {
    const p = this.programm;
    if (p.regler) return this._zeigePulsgesteuert();
    const n = p.naechster;
    $('modus-titel').textContent = p.block.name;
    $('modus-wert').textContent = p.zielWatt;
    $('modus-einheit').textContent = p.anpassung === 100 ? 'W' : `W · ${p.anpassung} %`;
    $('modus-info').textContent = p.wartet
      ? 'Angehalten: keine Daten vom Kickr'
      : `Noch ${zeitText(p.restSek)}${n ? ` · dann ${n.name} ${n.watt} W` : ''}`;
    $('fortschritt-balken').style.width = `${p.anteil * 100}%`;
  }

  _zeigePulsgesteuert() {
    const p = this.programm;
    const { von, bis, ohnePuls } = p.regler;
    $('modus-titel').textContent = 'Pulsgesteuert';
    $('modus-wert').textContent = ohnePuls ? p.zielWatt : `${von}–${bis}`;
    $('modus-einheit').textContent = ohnePuls ? 'W' : 'bpm';
    const rest = `noch ${zeitText(p.restSek)}`;
    $('modus-info').textContent = p.wartet ? 'Angehalten: keine Daten vom Kickr'
      : ohnePuls ? `Kein Puls: Watt gehalten · ${rest}` : `${p.zielWatt} W · ${rest}`;
    $('fortschritt-balken').style.width = `${p.anteil * 100}%`;
  }

  _zeigeModus() {
    if (this.programm?.art === 'test') return this._zeigeTest();
    if (this.programm) return this._zeigeWorkout();
    $('modus-titel').textContent = 'Freie Fahrt';
    document.querySelectorAll('[data-modus]').forEach((k) =>
      k.classList.toggle('aktiv', k.dataset.modus === this.modus)
    );
    if (this.modus === 'erg') {
      $('modus-wert').textContent = this.zielWatt;
      $('modus-einheit').textContent = 'W';
      $('modus-info').textContent = 'Zielleistung (ERG)';
    } else {
      const s = Math.round((this.fahrt?.steigung ?? 0) * 10) / 10;
      $('modus-wert').textContent = `${s > 0 ? '+' : s < 0 ? '−' : ''}${zahl(Math.abs(s), 1)}`;
      $('modus-einheit').textContent = '%';
      $('modus-info').textContent = `Steigung · ${this.staerke} % spürbar`;
    }
  }

  _markiereZielzonen() {
    const zonen = pulsZonen(einstellungen.lies('lthr'));
    const felder = $('zonen-leiste').children;
    zonen.forEach((z, i) => {
      // Zone gilt als Zielzone, wenn sie sich mit dem Zielbereich überschneidet.
      const ueberschneidet = this.fahrt.pulsZielVon !== null && z.von <= this.fahrt.pulsZielBis && z.bis >= this.fahrt.pulsZielVon;
      felder[i]?.classList.toggle('ziel', ueberschneidet);
    });
  }

  _puls(puls) {
    const f = this.fahrt;
    const el = $('puls-wert');
    el.textContent = puls ?? '--';
    const box = el.parentElement;
    const mitZiel = f.pulsZielVon !== null;
    box.classList.toggle('im-ziel', mitZiel && !!puls && puls >= f.pulsZielVon && puls <= f.pulsZielBis);
    box.classList.toggle('zu-hoch', mitZiel && !!puls && puls > f.pulsZielBis);

    const zi = pulsZoneIndex(puls, einstellungen.lies('lthr'));
    [...$('zonen-leiste').children].forEach((d, i) => d.classList.toggle('aktiv', i === zi));

    $('puls-warnung').hidden = !(f.laeuft && !puls);
    if (!mitZiel) {
      $('zielbereich-text').textContent = '\u00a0';
    } else if (f.imZielSeit !== null && f.laeuft) {
      $('zielbereich-text').textContent = `Im Zielbereich seit ${zeitText(f.sekunden - f.imZielSeit + 1)}`;
    } else {
      $('zielbereich-text').textContent = `Zielbereich ${f.pulsZielVon}–${f.pulsZielBis} bpm`;
    }
  }

  _kacheln() {
    if (!this.fahrt) return;
    const w = geraete.aktuell();
    $('w-leistung').textContent = zahl(w.leistung);
    $('w-kadenz').textContent = zahl(w.kadenz);
    this._puls(w.puls);
  }

  _sekunde() {
    const f = this.fahrt;
    const sek = f.sekunden;
    $('w-zeit').textContent = zeitText(sek);
    $('w-strecke').textContent = zahl(f.strecke / 1000, 2);
    $('w-tempo').textContent = `km · ${Math.round(f.tempo * 3.6)} km/h`;
    this._zeigeRunde();
    if (this._aufStrecke()) {
      this.sendeAnTrainer(); // Steigung ändert sich beim Fahren
      this._zeigeModus();
    }
    if (this.programm) this._zeigeModus();
    else $('fortschritt-balken').style.width = `${Math.min(100, (sek / f.zielDauerSek) * 100)}%`;
    zeichnePulsVerlauf($('puls-verlauf'), f.proben, f.pulsZielVon, f.pulsZielBis);
    if (f.zielDauerSek && !this._zielGemeldet && sek >= f.zielDauerSek) {
      this._zielGemeldet = true;
      this.onZiel?.();
    }
  }
}
