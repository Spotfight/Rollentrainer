// Seite "Erfolge": Level, Abzeichen und deine Bestenliste je Welt.

import * as speicher from '../speicher.js';
import * as einstellungen from '../settings.js';
import { ABZEICHEN, berechne } from '../erfolge.js';
import { BELOHNUNGEN, istFrei } from '../look.js';
import { bestenliste } from '../rennen.js';
import { WELTEN } from '../welt/welten.js';
import { zeitText } from './ride-view.js';

const $ = (id) => document.getElementById(id);
const ganz = (v) => Math.floor(v).toLocaleString('de-DE');
const zehntel = (v) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;

export async function erfolgeAnzeigen() {
  const fahrten = await speicher.alleFahrten();
  const da = einstellungen.lies('abzeichen');
  const s = berechne(fahrten, da);
  $('level-zahl').textContent = `Level ${s.level}`;
  $('level-balken').style.width = `${((s.punkte - s.von) / (s.bis - s.von)) * 100}%`;
  $('level-text').textContent = `${ganz(s.punkte)} Punkte · noch ${ganz(s.bis - s.punkte)} bis Level ${s.level + 1}`;
  const stand = { levelMax: einstellungen.lies('levelMax'), abzeichen: da };
  const naechste = BELOHNUNGEN.find((b) => b.level && !istFrei(b, stand));
  $('level-naechstes').textContent = `${naechste ? `Ab Level ${naechste.level}: ${naechste.name}. ` : ''}Pro Kilometer gibt es 10 Punkte, pro Abzeichen 100.`;

  $('abzeichen').innerHTML = ABZEICHEN.map((a) => {
    const b = BELOHNUNGEN.find((x) => x.abzeichen === a.id);
    return `<div class="abzeichen${da[a.id] ? ' da' : ''}"><span aria-hidden="true">${da[a.id] ? '★' : '☆'}</span>
      <div><b>${a.name}</b><small>${a.text}${b ? ` · ${b.name}` : ''}</small></div></div>`;
  }).join('');

  $('bestenliste').innerHTML = Object.entries(WELTEN).map(([id, w]) => {
    const l = bestenliste(fahrten, id, false);
    const zeile = (name, liste, text) => `<tr><td>${name}</td>${[0, 1, 2].map((i) => `<td>${liste[i] ? text(liste[i].sek) : '–'}</td>`).join('')}</tr>`;
    return `<table><thead><tr><th>${w.name}</th><th>1.</th><th>2.</th><th>3.</th></tr></thead><tbody>
      ${zeile('Runde', l.runde, zeitText)}${w.wertungen.map((x) => zeile(x.name, l.wertungen[x.id], zehntel)).join('')}</tbody></table>`;
  }).join('');
}
