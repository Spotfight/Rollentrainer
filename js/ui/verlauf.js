// Seiten "Verlauf" (alle Fahrten + Fortschritt) und "Fahrt im Detail" (mit Vergleich).

import * as speicher from '../speicher.js';
import * as einstellungen from '../settings.js';
import { kilometer, verdichte, vergleichsfahrt, wattBeiPuls } from '../auswertung.js';
import { balkenDiagramm, linienDiagramm } from './diagramm.js';
import { zeitText } from './ride-view.js';
import { WELTEN } from '../welt/welten.js';

const $ = (id) => document.getElementById(id);
const zahl = (v, s = 0) =>
  v === null || v === undefined ? '--' : v.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s });
const datum = (iso) => new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
const DEMO = '<span class="demo">DEMO</span>';

// Zeilen der Vergleichstabelle: [Name, Wert, Einheit, Nachkommastellen]
const ZEILEN = [
  ['Dauer', (f) => f.dauer, 'zeit'],
  ['Strecke', (f) => f.strecke / 1000, 'km', 2],
  ['Ø Leistung', (f) => f.leistung, 'W', 0],
  ['Ø Puls', (f) => f.puls, 'bpm', 0],
  ['Max Puls', (f) => f.pulsMax, 'bpm', 0],
  ['Ø Trittfrequenz', (f) => f.kadenz, 'U/min', 0],
  ['Puls-Drift', (f) => f.drift, '%', 1],
];

function unterschied(a, b, einheit, stellen) {
  if (a === null || b === null || a === undefined || b === undefined) return '--';
  // Mit den gerundeten Werten rechnen, damit die Tabelle in sich stimmt.
  const r = (v) => Number(v.toFixed(stellen ?? 0));
  const d = r(a) - r(b);
  const zeichen = d > 0 ? '+' : d < 0 ? '−' : '±';
  return zeichen + (einheit === 'zeit' ? zeitText(Math.abs(d)) : zahl(Math.abs(d), stellen));
}

/** Kurzer Satz für die Zusammenfassung nach der Fahrt. */
export function vergleichsSatz(f, v) {
  if (!v) return '';
  return `Zu ${v.name} am ${datum(v.datum)}: ${unterschied(f.leistung, v.leistung, 'W', 0)} W, `
    + `${unterschied(f.puls, v.puls, 'bpm', 0)} bpm im Schnitt.`;
}

// ---------- Verlauf ----------
export async function verlaufAnzeigen(demo) {
  const alle = await speicher.alleFahrten();
  $('fahrten-liste').innerHTML = alle.map((f) => `
    <button class="fahrt-zeile" data-aktion="detail" data-id="${f.id}">
      <span><b>${f.name}</b> ${f.demo ? DEMO : ''}<small>${datum(f.datum)} · ${zeitText(f.dauer)}</small></span>
      <span>${zahl(f.strecke / 1000, 1)} km<small>${zahl(f.leistung)} W · ${zahl(f.puls)} bpm</small></span>
    </button>`).join('') || '<p class="neben">Noch keine Fahrten. Ab einer Minute wird jede Fahrt gespeichert.</p>';

  kilometerAnzeigen(alle);

  const von = einstellungen.lies('grundlageVon');
  const bis = einstellungen.lies('grundlageBis');
  const punkte = alle
    .filter((f) => f.demo === demo)
    .map((f) => [new Date(f.datum).getTime(), wattBeiPuls(f, von, bis)])
    .filter((p) => p[1] !== null)
    .reverse();
  $('fortschritt-text').innerHTML =
    `${demo ? DEMO : ''} Deine Ø Leistung bei ${von}–${bis} bpm. Steigt die Linie, wirst du ausdauernder.`;
  $('fortschritt-leer').hidden = punkte.length > 0;
  linienDiagramm($('fortschritt-diagramm'), {
    reihen: [{ name: 'Leistung', klasse: 'diese', punkte }],
    einheit: 'W',
    xText: (t) => datum(t),
    xMarken: punkte.length > 1 ? [punkte[0][0], punkte.at(-1)[0]] : punkte.map((p) => p[0]),
    mitPunkten: true,
  });
}

function kilometerAnzeigen(alle) {
  const k = kilometer(alle);
  const jetzt = new Date();
  const stunden = k.dauer / 3600;
  const kacheln = [
    ['Gesamt', k.gesamt, `${zahl(k.fahrten)} ${k.fahrten === 1 ? 'Fahrt' : 'Fahrten'} · ${zahl(stunden, stunden < 10 ? 1 : 0)} Std`],
    ['Dieses Jahr', k.jahr, String(jetzt.getFullYear())],
    ['Dieser Monat', k.monat, jetzt.toLocaleDateString('de-DE', { month: 'long' })],
    ['Diese Woche', k.woche, 'seit Montag'],
  ];
  $('km-kacheln').innerHTML = kacheln.map(([name, km, text]) => `
    <div class="panel"><span class="klein">${name}</span><b>${zahl(km, km < 100 ? 1 : 0)}<i> km</i></b><small>${text}</small></div>`).join('');
  $('km-leer').hidden = k.fahrten > 0;
  balkenDiagramm($('km-diagramm'), {
    name: 'Kilometer pro Monat',
    einheit: 'km',
    balken: k.monate.map(({ von, km }) => ({
      kurz: von.toLocaleDateString('de-DE', { month: 'short' }).slice(0, 3),
      lang: von.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }),
      wert: km,
    })),
  });
}

// ---------- Detail ----------
let aktuell = null; // { fahrt, proben, alle }

export async function detailAnzeigen(id) {
  const alle = await speicher.alleFahrten();
  const fahrt = alle.find((f) => f.id === id);
  if (!fahrt) return false;
  aktuell = { fahrt, alle, proben: await speicher.ladeProben(id) };
  $('detail-titel').innerHTML = `${fahrt.name} <small>${datum(fahrt.datum)}</small>${fahrt.demo ? ` ${DEMO}` : ''}`;
  $('detail-loeschen').textContent = 'Löschen';
  const runden = fahrt.runden ?? [];
  $('detail-welt').textContent = WELTEN[fahrt.welt]
    ? WELTEN[fahrt.welt].name + (runden.length ? ` · Runden: ${runden.map(zeitText).join(', ')}` : '')
      + (fahrt.wertungen ?? []).map((w) => ` · ${WELTEN[fahrt.welt].wertungen.find((x) => x.id === w.id)?.name ?? w.id}: ${zahl(w.sek, 1)} s`).join('') : '';

  const andere = alle.filter((f) => f.id !== id && f.demo === fahrt.demo);
  const wahl = $('vergleich-wahl');
  wahl.innerHTML = '<option value="">kein Vergleich</option>'
    + andere.map((f) => `<option value="${f.id}">${datum(f.datum)} · ${f.name}</option>`).join('');
  wahl.value = vergleichsfahrt(fahrt, alle)?.id ?? '';
  wahl.onchange = vergleichAnzeigen;
  await vergleichAnzeigen();
  return true;
}

export async function vergleichAnzeigen() {
  if (!aktuell) return;
  const { fahrt, alle, proben } = aktuell;
  const wahl = $('vergleich-wahl').value;
  const v = alle.find((f) => f.id === Number(wahl)) ?? null;
  const vProben = v ? await speicher.ladeProben(v.id) : [];
  if (aktuell.fahrt !== fahrt || $('vergleich-wahl').value !== wahl) return; // inzwischen anders gewählt

  const text = (wert, einheit, stellen) => (einheit === 'zeit' ? zeitText(wert) : zahl(wert, stellen));
  const zeilen = ZEILEN.filter(([, w]) => w(fahrt) !== null || (v && w(v) !== null)).map(([name, w, einheit, stellen]) => `
    <tr><td>${name}${einheit === 'zeit' ? '' : ` <i>${einheit}</i>`}</td><td>${text(w(fahrt), einheit, stellen)}</td>
    ${v ? `<td>${text(w(v), einheit, stellen)}</td><td>${unterschied(w(fahrt), w(v), einheit, stellen)}</td>` : ''}</tr>`);
  const zonen = fahrt.zonen.map((sek, i) => `
    <tr><td>Puls Z${i + 1}</td><td>${zeitText(sek)}</td>
    ${v ? `<td>${zeitText(v.zonen[i])}</td><td>${unterschied(sek, v.zonen[i], 'zeit')}</td>` : ''}</tr>`);
  $('vergleich-tabelle').innerHTML =
    `<thead><tr><th></th><th>Diese</th>${v ? '<th>Andere</th><th>+/−</th>' : ''}</tr></thead>
     <tbody>${zeilen.join('')}${zonen.join('')}</tbody>`;

  $('detail-legende').hidden = !v;
  for (const [box, feld, einheit] of [['diagramm-leistung', 'leistung', 'W'], ['diagramm-puls', 'puls', 'bpm']]) {
    const reihen = [{ name: 'Diese', klasse: 'diese', punkte: verdichte(proben, feld) }];
    if (v) reihen.unshift({ name: 'Andere', klasse: 'andere', punkte: verdichte(vProben, feld) });
    linienDiagramm($(box), {
      reihen,
      einheit,
      xText: (m, genau) => (genau ? `bei ${zeitText(Math.round(m * 60))}` : `${m} min`),
    });
  }
}

/** Zweimal tippen zum Löschen. Liefert true, wenn gelöscht wurde. */
export async function detailLoeschen() {
  const knopf = $('detail-loeschen');
  if (knopf.textContent === 'Löschen') {
    knopf.textContent = 'Wirklich löschen?';
    return false;
  }
  await speicher.loescheFahrt(aktuell.fahrt.id);
  aktuell = null;
  return true;
}
