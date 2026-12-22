// Anzeige des Fahrbildschirms: verbindet eine Fahrt mit den Elementen auf der Seite.

import { geraete } from '../devices.js';
import * as einstellungen from '../settings.js';
import { pulsZonen, pulsZoneIndex } from '../zones.js';
import { ABLAUF } from '../ramptest.js';
import { zeichnePulsVerlauf } from './hr-chart.js';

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
    this.test = null;
    // Freie Fahrt: ERG (Zielleistung) oder Steigung
    const ftp = einstellungen.lies('ftp');
    this.modus = 'erg';
    this._ftpStand = ftp;
    this.zielWatt = this._startWatt(ftp);
    this.steigung = 0;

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

  /** Neue Fahrt anzeigen (noch nicht gestartet). test: Rampentest oder null. */
  verbinde(fahrt, test = null) {
    this.fahrt = fahrt;
    this.test = test;
    // Hat sich die FTP geändert, passt die alte Zielleistung nicht mehr.
    const ftp = einstellungen.lies('ftp');
    if (ftp !== this._ftpStand) {
      this._ftpStand = ftp;
      this.zielWatt = this._startWatt(ftp);
    }
    $('modus-umschalter').hidden = !!test;
    $('plus-minus').hidden = !!test;
    $('test-knopf').hidden = !test;
    if (test) {
      test.on('ziel', () => { if (fahrt.laeuft) this.sendeAnTrainer(); });
      test.on('phase', () => this._zeigeTest());
    }
    this._zeigeModus();
    this._zielGemeldet = false;
    $('fahrt-name').textContent = fahrt.name;
    $('w-zielzeit').textContent = fahrt.zielDauerSek ? `/ ${zeitText(fahrt.zielDauerSek)}` : '';
    $('w-zeit').textContent = '0:00';
    $('w-strecke').textContent = '0,00';
    $('fortschritt-balken').style.width = '0%';
    this._markiereZielzonen();
    fahrt.on('sekunde', () => this._sekunde());
    this._puls(geraete.aktuell().puls);
    zeichnePulsVerlauf($('puls-verlauf'), [], fahrt.pulsZielVon, fahrt.pulsZielBis);
  }

  /** Steuerbefehl an den Trainer schicken (beim Start und bei Änderungen). */
  sendeAnTrainer() {
    if (this.test) geraete.setzeZielleistung(this.test.zielWatt);
    else if (this.modus === 'erg') geraete.setzeZielleistung(this.zielWatt);
    else geraete.setzeSimulation({ steigung: this.steigung });
  }

  _setzeModus(modus) {
    this.modus = modus;
    this._zeigeModus();
    if (this.fahrt?.laeuft) this.sendeAnTrainer();
  }

  _aendere(richtung) {
    if (this.modus === 'erg') {
      this.zielWatt = Math.min(600, Math.max(40, this.zielWatt + richtung * 10));
    } else {
      this.steigung = Math.min(15, Math.max(-10, Math.round((this.steigung + richtung * 0.5) * 10) / 10));
    }
    this._zeigeModus();
    if (this.fahrt?.laeuft) this.sendeAnTrainer();
  }

  /** Panel rechts während des Rampentests. */
  _zeigeTest() {
    const t = this.test;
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

  _zeigeModus() {
    if (this.test) return this._zeigeTest();
    $('modus-titel').textContent = 'Freie Fahrt';
    document.querySelectorAll('[data-modus]').forEach((k) =>
      k.classList.toggle('aktiv', k.dataset.modus === this.modus)
    );
    if (this.modus === 'erg') {
      $('modus-wert').textContent = this.zielWatt;
      $('modus-einheit').textContent = 'W';
      $('modus-info').textContent = 'Zielleistung (ERG)';
    } else {
      $('modus-wert').textContent = this.steigung.toLocaleString('de-DE', { minimumFractionDigits: 1 });
      $('modus-einheit').textContent = '%';
      $('modus-info').textContent = 'Steigung wie auf der Straße';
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
    if (this.test) this._zeigeTest();
    else $('fortschritt-balken').style.width = `${Math.min(100, (sek / f.zielDauerSek) * 100)}%`;
    zeichnePulsVerlauf($('puls-verlauf'), f.proben, f.pulsZielVon, f.pulsZielBis);
    if (f.zielDauerSek && !this._zielGemeldet && sek >= f.zielDauerSek) {
      this._zielGemeldet = true;
      this.onZiel?.();
    }
  }
}
