// Start der App: Navigation zwischen den Seiten und Verknüpfung aller Teile.

import * as einstellungen from './settings.js';
import { geraete } from './devices.js';
import { bluetoothVorhanden } from './ble/common.js';
import { Fahrt } from './ride.js';
import { FahrtAnsicht, zeitText } from './ui/ride-view.js';
import { zeichneHintergrund } from './ui/background.js';
import { wachHalten, freigeben, vollbildUmschalten } from './screen.js';

const $ = (id) => document.getElementById(id);

// Versionsnummer: bei jeder Änderung erhöhen. Steht klein neben dem Titel,
// so sieht man am Handy, ob die neueste Version geladen ist.
const VERSION = '1.3';
$('version').textContent = `v${VERSION}`;

// ---------- Hintergrund ----------
const leinwand = $('hintergrund');
const hintergrundNeu = () => zeichneHintergrund(leinwand);
let groesseTimer;
window.addEventListener('resize', () => {
  clearTimeout(groesseTimer);
  groesseTimer = setTimeout(hintergrundNeu, 150);
});
hintergrundNeu();

// ---------- Meldungen ----------
export function melde(text, art = 'info', dauer = 5000) {
  const el = document.createElement('div');
  el.className = `meldung ${art}`;
  el.textContent = text;
  $('meldungen').appendChild(el);
  setTimeout(() => el.remove(), dauer);
}
geraete.on('meldung', (m) => melde(m.text, m.art, m.art === 'fehler' ? 8000 : 4000));

// ---------- Navigation ----------
// Die Seite steht in der Adresse (#start, #profil, #fahrt), damit die
// Zurück-Taste von Android funktioniert.
let fahrt = null;

function zeige(seite) {
  document.querySelectorAll('.seite').forEach((s) => {
    s.hidden = s.id !== `seite-${seite}`;
  });
  if (seite === 'profil') profilAnzeigen();
}

function geheZu(seite) {
  if (location.hash !== `#${seite}`) location.hash = seite;
  else zeige(seite);
}

window.addEventListener('hashchange', () => {
  const ziel = location.hash.slice(1) || 'start';
  // Während einer laufenden Fahrt nicht einfach wegspringen.
  if (fahrt?.laeuft && ziel !== 'fahrt') {
    history.pushState(null, '', '#fahrt');
    $('stopp-overlay').hidden = false;
    return;
  }
  // Ohne vorbereitete Fahrt gibt es keinen Fahrbildschirm.
  if (ziel === 'fahrt' && !fahrt) return geheZu('start');
  zeige(ziel);
});

// ---------- Status-Pillen ----------
const NAMEN = { trainer: 'Kickr Core', puls: 'Polar H10' };
const zustand = {
  trainer: { status: 'getrennt', zusatz: '', istDemo: false },
  puls: { status: 'getrennt', zusatz: '', istDemo: false },
};

function statusText(art) {
  const z = zustand[art];
  const name = NAMEN[art];
  switch (z.status) {
    case 'verbunden': return `${name} verbunden`;
    case 'verbinde': return `${name} verbindet …`;
    case 'neuverbinden': return `${name}: neu verbinden ${z.zusatz}`;
    default: return `${name} verbinden`;
  }
}

function pillenZeichnen() {
  document.querySelectorAll('[data-status-pillen]').forEach((box) => {
    box.innerHTML = '';
    ['trainer', 'puls'].forEach((art) => {
      const z = zustand[art];
      const knopf = document.createElement('button');
      knopf.className = `pille ${z.status}`;
      knopf.innerHTML = `<span class="punkt"></span><span></span>`;
      knopf.lastChild.textContent = statusText(art);
      if (z.istDemo) {
        const demo = document.createElement('span');
        demo.className = 'demo';
        demo.textContent = 'DEMO';
        knopf.appendChild(demo);
      }
      knopf.addEventListener('click', () => geraete.verbinde(art));
      box.appendChild(knopf);
    });
  });
  document.querySelectorAll('[data-geraet-text]').forEach((el) => {
    const art = el.dataset.geraetText;
    el.textContent = statusText(art) + (zustand[art].istDemo ? ' (Demo)' : '');
  });
}

geraete.on('status', (s) => {
  zustand[s.art] = { status: s.status, zusatz: s.zusatz || '', istDemo: s.istDemo };
  pillenZeichnen();
});

// ---------- Demo-Modus (ein Schalter für Trainer und Puls) ----------
function demoAn() {
  return einstellungen.lies('demoTrainer') && einstellungen.lies('demoPuls');
}

function setzeDemo(an) {
  einstellungen.setze({ demoTrainer: an, demoPuls: an });
  geraete.aktualisiereDemo();
  demoAnzeigen();
  melde(an ? 'Demo-Modus an: simulierter Kickr und Puls' : 'Demo-Modus aus: echte Geräte', 'info', 3000);
}

function demoAnzeigen() {
  const an = demoAn();
  document.querySelectorAll('[data-demo-schalter]').forEach((k) => {
    k.classList.toggle('an', an);
    k.lastElementChild.textContent = an ? 'Demo-Modus an' : 'Demo-Modus aus';
  });
  $('knopf-demo-an').hidden = einstellungen.lies('demoTrainer');
  $('bereit-text').textContent = einstellungen.lies('demoTrainer')
    ? 'Demo-Modus ist an: Kickr und Puls werden simuliert.'
    : 'Tippe oben links auf die Geräte zum Verbinden – oder fahre ohne Trainer mit dem Demo-Modus.';
}

// ---------- Profil & Geräte ----------
function profilAnzeigen() {
  $('demo-trainer').checked = einstellungen.lies('demoTrainer');
  $('demo-puls').checked = einstellungen.lies('demoPuls');
  document.querySelector('[data-wert="ftp"]').textContent = einstellungen.lies('ftp');
  document.querySelector('[data-wert="grundlage"]').textContent =
    `${einstellungen.lies('grundlageVon')}–${einstellungen.lies('grundlageBis')}`;
  $('bt-hinweis').hidden = bluetoothVorhanden();
}

$('demo-trainer').addEventListener('change', (e) => {
  einstellungen.setze({ demoTrainer: e.target.checked });
  geraete.aktualisiereDemo();
  demoAnzeigen();
});
$('demo-puls').addEventListener('change', (e) => {
  einstellungen.setze({ demoPuls: e.target.checked });
  geraete.aktualisiereDemo();
  demoAnzeigen();
});
document.querySelectorAll('[data-verbinde]').forEach((k) =>
  k.addEventListener('click', () => geraete.verbinde(k.dataset.verbinde))
);
document.querySelectorAll('[data-trenne]').forEach((k) =>
  k.addEventListener('click', () => geraete.trenne(k.dataset.trenne))
);

// ---------- Fahrt ----------
const ansicht = new FahrtAnsicht();
ansicht.onZiel = () => melde('Ziel erreicht! Die Fahrt geht weiter, bis du stoppst.', 'info', 7000);

function freieFahrtVorbereiten() {
  fahrt = new Fahrt({
    name: 'Freie Fahrt',
    zielDauerSek: 45 * 60,
    pulsZielVon: einstellungen.lies('grundlageVon'),
    pulsZielBis: einstellungen.lies('grundlageBis'),
  });
  ansicht.verbinde(fahrt);
  $('start-overlay').hidden = false;
  $('stopp-overlay').hidden = true;
  $('ende-overlay').hidden = true;
  geheZu('fahrt');
}

$('knopf-start').addEventListener('click', () => {
  $('start-overlay').hidden = true;
  // Adressleiste weg: beim Start automatisch Vollbild (nicht nötig in der installierten App).
  if (!document.fullscreenElement && !istInstalliert()) vollbildUmschalten();
  fahrt.start();
  ansicht.sendeAnTrainer();
  wachHalten();
});

$('knopf-stopp').addEventListener('click', () => {
  if (!fahrt?.laeuft) return geheZu('start');
  $('stopp-overlay').hidden = false;
});
$('knopf-weiter').addEventListener('click', () => { $('stopp-overlay').hidden = true; });

$('knopf-beenden').addEventListener('click', () => {
  $('stopp-overlay').hidden = true;
  fahrt.stopp();
  freigeben();
  // Trainer freigeben: kein ERG mehr, flache Straße.
  geraete.setzeSimulation({ steigung: 0 });
  const z = fahrt.zusammenfassung();
  const f = (v, s = 0) => (v === null ? '--' : v.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s }));
  $('ende-werte').innerHTML = `
    <div><span class="klein">Dauer</span><br>${zeitText(z.dauer)}</div>
    <div><span class="klein">Strecke</span><br>${f(z.strecke / 1000, 2)} km</div>
    <div><span class="klein">Ø Leistung</span><br>${f(z.leistung)} W</div>
    <div><span class="klein">Ø Puls</span><br>${f(z.puls)} bpm</div>
    <div><span class="klein">Max Puls</span><br>${f(z.pulsMax)} bpm</div>
    <div><span class="klein">Ø Trittfrequenz</span><br>${f(z.kadenz)}</div>`;
  $('ende-overlay').hidden = false;
});

window.addEventListener('beforeunload', (e) => {
  if (fahrt?.laeuft) e.preventDefault();
});

// ---------- Knöpfe mit data-aktion ----------
document.addEventListener('click', (e) => {
  const knopf = e.target.closest('[data-aktion]');
  if (!knopf) return;
  switch (knopf.dataset.aktion) {
    case 'freie-fahrt': return freieFahrtVorbereiten();
    case 'profil': return geheZu('profil');
    case 'vollbild':
      if (installAnfrage) return installieren();
      return vollbildUmschalten();
    case 'demo': return setzeDemo(!demoAn());
    case 'demo-an': return setzeDemo(true);
    case 'zurueck':
      if (fahrt && !fahrt.laeuft) fahrt = null;
      return geheZu('start');
  }
});

// ---------- App installieren ----------
// Chrome meldet, wenn die Seite als App installiert werden kann.
// Dann wird aus der Kachel "Vollbild" die Kachel "App installieren".
let installAnfrage = null;

function istInstalliert() {
  return matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installAnfrage = e;
  $('kachel-vollbild').textContent = 'App installieren';
});

async function installieren() {
  const anfrage = installAnfrage;
  installAnfrage = null;
  $('kachel-vollbild').textContent = 'Vollbild';
  anfrage.prompt();
  const { outcome } = await anfrage.userChoice;
  if (outcome === 'accepted') melde('App wird installiert – danach über das Icon starten.', 'info', 6000);
}

// ---------- Start ----------
pillenZeichnen();
demoAnzeigen();
geraete.start();
if (location.hash === '#fahrt') history.replaceState(null, '', '#start');
zeige((location.hash.slice(1) || 'start') === 'profil' ? 'profil' : 'start');

// Service Worker: App startet auch offline.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('Service Worker nicht registriert', e));
}
