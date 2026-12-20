// Anzeige des Fahrbildschirms: verbindet eine Fahrt mit den Elementen auf der Seite.

import { geraete } from '../devices.js';
import * as einstellungen from '../settings.js';
import { pulsZonen, pulsZoneIndex } from '../zones.js';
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
    // Freie Fahrt: ERG (Zielleistung) oder Steigung
    const ftp = einstellungen.lies('ftp');
    this.modus = 'erg';
    this.zielWatt = Math.round((ftp * 0.65) / 5) * 5;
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

  /** Neue Fahrt anzeigen (noch nicht gestartet). */
  verbinde(fahrt) {
    this.fahrt = fahrt;
    this._zielGemeldet = false;
    $('fahrt-name').textContent = fahrt.name;
    $('w-zielzeit').textContent = `/ ${zeitText(fahrt.zielDauerSek)}`;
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
    if (this.modus === 'erg') geraete.setzeZielleistung(this.zielWatt);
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

  _zeigeModus() {
    document.querySelectorAll('[data-modus]').forEach((k) =>
      k.classList.toggle('aktiv', k.dataset.modus === this.modus)
    );
    if (this.modus === 'erg') {
      $('modus-wert').textContent = this.zielWatt;
      $('modus-einheit').textContent = 'W';
      $('modus-info').textContent = 'Zielleistung (ERG) · der Trainer hält die Watt';
    } else {
      $('modus-wert').textContent = this.steigung.toLocaleString('de-DE', { minimumFractionDigits: 1 });
      $('modus-einheit').textContent = '%';
      $('modus-info').textContent = 'Steigung · Widerstand wie auf der Straße';
    }
  }

  _markiereZielzonen() {
    const zonen = pulsZonen(einstellungen.lies('lthr'));
    const felder = $('zonen-leiste').children;
    zonen.forEach((z, i) => {
      // Zone gilt als Zielzone, wenn sie sich mit dem Zielbereich überschneidet.
      const ueberschneidet = z.von <= this.fahrt.pulsZielBis && z.bis >= this.fahrt.pulsZielVon;
      felder[i]?.classList.toggle('ziel', ueberschneidet);
    });
  }

  _puls(puls) {
    const f = this.fahrt;
    const el = $('puls-wert');
    el.textContent = puls ?? '--';
    const box = el.parentElement;
    box.classList.toggle('im-ziel', !!puls && puls >= f.pulsZielVon && puls <= f.pulsZielBis);
    box.classList.toggle('zu-hoch', !!puls && puls > f.pulsZielBis);

    const zi = pulsZoneIndex(puls, einstellungen.lies('lthr'));
    [...$('zonen-leiste').children].forEach((d, i) => d.classList.toggle('aktiv', i === zi));

    $('puls-warnung').hidden = !(f.laeuft && !puls);
    if (f.imZielSeit !== null && f.laeuft) {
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
    $('fortschritt-balken').style.width = `${Math.min(100, (sek / f.zielDauerSek) * 100)}%`;
    zeichnePulsVerlauf($('puls-verlauf'), f.proben, f.pulsZielVon, f.pulsZielBis);
    if (!this._zielGemeldet && sek >= f.zielDauerSek) {
      this._zielGemeldet = true;
      this.onZiel?.();
    }
  }
}
