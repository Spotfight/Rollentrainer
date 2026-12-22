// Start der App: Navigation zwischen den Seiten und Verknüpfung aller Teile.

import * as einstellungen from './settings.js';
import { geraete } from './devices.js';
import { bluetoothVorhanden } from './ble/common.js';
import { Fahrt } from './ride.js';
import { Workout } from './workout.js';
import * as plan from './plan.js';
import { Rampentest } from './ramptest.js';
import { pulsZonen, leistungsZonen, grundlageAus } from './zones.js';
import { FahrtAnsicht, zeitText } from './ui/ride-view.js';
import { zeichneHintergrund } from './ui/background.js';
import { wachHalten, freigeben, vollbildUmschalten } from './screen.js';

const $ = (id) => document.getElementById(id);

// Versionsnummer: bei jeder Änderung erhöhen. Steht klein neben dem Titel,
// so sieht man am Handy, ob die neueste Version geladen ist.
const VERSION = '3.0';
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
let test = null;    // laufender Rampentest, sonst null
let workout = null; // laufendes Workout, sonst null
let planPlatz = null; // { woche, platz } der laufenden Einheit

function zeige(seite) {
  document.querySelectorAll('.seite').forEach((s) => {
    s.hidden = s.id !== `seite-${seite}`;
  });
  if (seite === 'profil') profilAnzeigen();
  if (seite === 'start') startAnzeigen();
  if (seite === 'plan') planAnzeigen();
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
const formular = $('profil-formular');
const felder = [...formular.querySelectorAll('input')];
const datumText = (iso) => new Date(iso).toLocaleDateString('de-DE');

function feldGueltig(feld) {
  const v = Number(feld.value);
  return feld.value !== '' && Number.isInteger(v) && v >= Number(feld.min) && v <= Number(feld.max);
}

/** Zonentabellen aus den Werten im Formular (auch vor dem Speichern). */
function zonenAnzeigen() {
  const zeilen = (zonen) => zonen.map((z) => {
    const bereich = z.von === 0 ? `bis ${z.bis}` : z.bis === Infinity ? `ab ${z.von}` : `${z.von}–${z.bis}`;
    return `<tr><td>${z.name}</td><td>${bereich}</td></tr>`;
  }).join('');
  const { ftp, lthr } = formular.elements;
  if (feldGueltig(lthr)) $('zonen-puls').innerHTML = zeilen(pulsZonen(Number(lthr.value)));
  if (feldGueltig(ftp)) $('zonen-leistung').innerHTML = zeilen(leistungsZonen(Number(ftp.value)));
}

formular.addEventListener('input', (e) => {
  e.target.classList.remove('ungueltig');
  if (e.target.name === 'lthr' && feldGueltig(e.target)) {
    const g = grundlageAus(Number(e.target.value));
    formular.elements.grundlageVon.value = g.grundlageVon;
    formular.elements.grundlageBis.value = g.grundlageBis;
  }
  zonenAnzeigen();
});

formular.addEventListener('submit', (e) => {
  e.preventDefault();
  felder.forEach((f) => f.classList.toggle('ungueltig', !feldGueltig(f)));
  const falsch = felder.find((f) => !feldGueltig(f));
  if (falsch) {
    const name = falsch.parentElement.firstElementChild.textContent;
    return melde(`${name}: bitte eine ganze Zahl von ${falsch.min} bis ${falsch.max} eingeben.`, 'fehler');
  }
  const neu = Object.fromEntries(felder.map((f) => [f.name, Number(f.value)]));
  if (neu.grundlageVon >= neu.grundlageBis) {
    formular.elements.grundlageBis.classList.add('ungueltig');
    return melde('Grundlage: „bis“ muss größer sein als „von“.', 'fehler');
  }
  einstellungen.setze(neu);
  document.activeElement?.blur(); // Tastatur schließen
  melde('Profil gespeichert', 'info', 2500);
});

function profilAnzeigen() {
  $('demo-trainer').checked = einstellungen.lies('demoTrainer');
  $('demo-puls').checked = einstellungen.lies('demoPuls');
  for (const feld of felder) {
    feld.value = einstellungen.lies(feld.name);
    feld.classList.remove('ungueltig');
  }
  zonenAnzeigen();
  const t = einstellungen.letzterTest();
  $('letzter-test').textContent = t
    ? `Letzter Rampentest ${datumText(t.datum)}: FTP ${t.ftp} W${t.lthr ? `, Pulsschwelle ${t.lthr} bpm` : ''}`
    : 'Noch kein echter Rampentest gefahren.';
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

// ---------- Rampentest ----------
/** Startseite: nächste Einheit und höchstens ein Hinweis (Ruhetag oder Rampentest). */
function startAnzeigen() {
  const n = plan.naechsteEinheit(einstellungen.lies('planErledigt'), einstellungen.wochenSeitTest());
  $('naechste-woche').textContent = `Nächste Einheit · Woche ${n.woche + 1}`;
  $('naechste-name').textContent = n.einheit.name;
  $('naechste-text').textContent = n.einheit.text(wattAus);
  testHinweisAnzeigen(n.einheit.art === 'test');
  const tage = plan.tageSeitTraining(einstellungen.lies('planErledigt'));
  if (tage === 0 || tage === 1) {
    $('test-hinweis').hidden = false;
    $('test-hinweis').textContent = `${tage ? 'Gestern' : 'Heute schon'} trainiert: Ein Ruhetag dazwischen tut gut.`;
  }
}

/** An den Test erinnern (noch keiner oder älter als 8 Wochen). */
function testHinweisAnzeigen(testIstNaechstes) {
  const letzter = einstellungen.letzterTest();
  const wochen = einstellungen.wochenSeitTest();
  $('test-stand').textContent = letzter ? `zuletzt ${datumText(letzter.datum)}` : 'noch keiner';
  const faellig = wochen === null || wochen >= einstellungen.TEST_ALLE_WOCHEN;
  $('test-hinweis').hidden = !faellig || testIstNaechstes;
  $('test-hinweis').textContent = wochen === null
    ? 'Tipp: Fahr zuerst einen Rampentest, damit deine Zonen stimmen.'
    : `Neuer Rampentest fällig: Der letzte ist ${wochen} Wochen her.`;
}

let testVergleich = null; // letzter Test derselben Art (echt oder Demo), vor diesem

function rampentestVorbereiten(platz = null) {
  planPlatz = platz;
  workout = null;
  test = new Rampentest();
  testVergleich = null;
  const neueFahrt = new Fahrt({ name: 'Rampentest', zielDauerSek: null, pulsZielVon: null, pulsZielBis: null });
  // Zuerst rechnet der Test, danach zeichnet die Ansicht (angemeldet in fahrtVorbereiten).
  neueFahrt.on('sekunde', (probe) => { if (neueFahrt.laeuft) test?.sekunde(probe); });
  test.on('rampenende', ({ grund, ergebnis }) => {
    if (!ergebnis) return melde('Die Rampe war zu kurz für ein Ergebnis (mindestens 1 Minute).', 'fehler');
    // Sofort speichern: So geht nichts verloren, falls die App beim Ausrollen zugeht.
    const demo = geraete.trainer.istDemo || geraete.puls.istDemo;
    testVergleich = einstellungen.letzterTest(demo);
    // Vor dem Speichern: Danach gilt der Test als frisch und der Platz im Plan wird anders belegt.
    if (!demo) {
      const p = planPlatz ?? plan.offenerTestPlatz(einstellungen.lies('planErledigt'), einstellungen.wochenSeitTest());
      if (p) abhaken(p, 'Rampentest');
    }
    einstellungen.setze({
      tests: [...einstellungen.lies('tests'), { datum: new Date().toISOString(), ...ergebnis, demo }],
    });
    melde(grund === 'kadenz' ? 'Trittfrequenz unter 60: Rampe beendet. Jetzt locker ausrollen.' : 'Stark! Jetzt locker ausrollen.');
  });
  test.on('phase', (phase) => { if (phase === 'fertig') fahrtBeenden(); });
  fahrtVorbereiten(neueFahrt);
}

function testErgebnisAnzeigen() {
  const e = test.ergebnis;
  const v = testVergleich;
  const plus = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
  const wert = (name, zahl, einheit) =>
    `<div><span class="klein">${name}</span><br>${zahl ?? '--'}<small>${einheit}</small></div>`;
  $('test-werte').innerHTML =
    wert('Neue FTP', e.ftp, 'W') + wert('Pulsschwelle', e.lthr, 'bpm') + wert('Beste Minute', e.besteMinute, 'W');
  const saetze = [v
    ? `Letzter Test (${datumText(v.datum)}): FTP ${v.ftp} W (${plus(e.ftp - v.ftp)} W)`
      + (v.lthr && e.lthr ? `, Pulsschwelle ${v.lthr} bpm (${plus(e.lthr - v.lthr)}).` : '.')
    : 'Das ist dein erster Test.'];
  saetze.push(`Aktuell im Profil: FTP ${einstellungen.lies('ftp')} W, Pulsschwelle ${einstellungen.lies('lthr')} bpm.`);
  if (!e.lthr) saetze.push('Ohne Pulssignal bleibt die Pulsschwelle unverändert.');
  $('test-text').textContent = saetze.join(' ');
  $('test-demo').hidden = !einstellungen.lies('tests').at(-1).demo;
  $('test-overlay').hidden = false;
}

$('knopf-uebernehmen').addEventListener('click', () => {
  const { ftp, lthr } = test.ergebnis;
  einstellungen.setze({ ftp, ...(lthr ? { lthr, ...grundlageAus(lthr) } : {}) });
  melde('Neue Werte sind im Profil gespeichert.');
  fahrt = null;
  geheZu('start');
});

$('test-knopf').addEventListener('click', () => { if (fahrt?.laeuft) test?.weiter(); });

// ---------- Trainingsplan ----------
const wattAus = (prozent) => Math.round((einstellungen.lies('ftp') * prozent) / 100);

function abhaken({ woche, platz }, name, manuell = false) {
  einstellungen.setze({
    planErledigt: {
      ...einstellungen.lies('planErledigt'),
      [plan.schluessel(woche, platz)]: { datum: new Date().toISOString(), name, manuell },
    },
  });
}

/** Zeigt den 4-Wochen-Zyklus, in dem die nächste Einheit liegt. */
function planAnzeigen() {
  const erledigt = einstellungen.lies('planErledigt');
  const testWochen = einstellungen.wochenSeitTest();
  const aktuell = plan.naechsteEinheit(erledigt, testWochen).woche;
  const erste = aktuell - (aktuell % 4);
  $('plan-raster').innerHTML = [0, 1, 2, 3].map((i) => {
    const woche = erste + i;
    const zeilen = plan.einheitenDerWoche(woche, testWochen).map((e, platz) => {
      const fertig = erledigt[plan.schluessel(woche, platz)];
      const name = fertig?.name ?? e.name;
      const info = fertig ? datumText(fertig.datum) : e.text(wattAus);
      const daten = `data-woche="${woche}" data-platz="${platz}"`;
      return `<div class="plan-einheit ${fertig ? 'erledigt' : ''}">
        <button class="plan-start" data-aktion="plan-start" ${daten}>${name}<small>${info}</small></button>
        <button class="plan-haken" data-aktion="plan-haken" ${daten} aria-pressed="${!!fertig}" aria-label="${name} abhaken"><span>✓</span></button>
      </div>`;
    }).join('');
    return `<div class="panel plan-woche ${woche === aktuell ? 'aktuell' : ''}">
      <h2>Woche ${woche + 1}${i === 3 ? '<small>Erholung</small>' : ''}</h2>${zeilen}</div>`;
  }).join('');
}

const einheitAn = ({ woche, platz }) => plan.einheitenDerWoche(woche, einstellungen.wochenSeitTest())[platz];

function hakenUmschalten(p) {
  const erledigt = { ...einstellungen.lies('planErledigt') };
  const k = plan.schluessel(p.woche, p.platz);
  if (erledigt[k]) {
    delete erledigt[k];
    einstellungen.setze({ planErledigt: erledigt });
  } else {
    abhaken(p, einheitAn(p).name, true);
  }
  planAnzeigen();
}

function einheitVorbereiten(p) {
  const e = einheitAn(p);
  if (e.art === 'test') return rampentestVorbereiten(p);
  planPlatz = p;
  test = null;
  workout = new Workout({ name: e.name, bloecke: e.bloecke, ftp: einstellungen.lies('ftp') });

  // Pulsziel nur bei Grundlage; in der Erholungswoche die untere Hälfte.
  const von = einstellungen.lies('grundlageVon');
  const bis = einstellungen.lies('grundlageBis');
  const mitPuls = e.art === 'grundlage';
  const neueFahrt = new Fahrt({
    name: e.name,
    zielDauerSek: workout.gesamtSek,
    pulsZielVon: mitPuls ? von : null,
    pulsZielBis: mitPuls ? (e.locker ? Math.round((von + bis) / 2) : bis) : null,
  });
  neueFahrt.on('sekunde', (probe) => { if (neueFahrt.laeuft) workout?.sekunde(probe); });
  workout.on('phase', (phase) => { if (phase === 'fertig') workoutFertig(e.name); });
  fahrtVorbereiten(neueFahrt);
}

function workoutFertig(name) {
  if (workout.geschafft && !geraete.trainer.istDemo) abhaken(planPlatz, name);
  ansicht.freiWeiter();
  const anfang = workout.geschafft ? 'Training geschafft!' : 'Workout zu Ende.';
  melde(`${anfang} Du kannst frei weiterfahren, bis du stoppst.`, 'info', 8000);
}

/** Satz für die Zusammenfassung: Wurde die Einheit abgehakt? */
function workoutText() {
  if (!workout) return '';
  if (geraete.trainer.istDemo) return 'Demo-Fahrten werden im Plan nicht abgehakt.';
  if (workout.geschafft) return 'Die Einheit ist im Plan abgehakt.';
  return 'Nicht ganz gefahren, deshalb nicht abgehakt. Das kannst du im Plan von Hand tun.';
}

$('block-weiter').addEventListener('click', () => { if (fahrt?.laeuft) workout?.weiter(); });

// ---------- Fahrt ----------
const ansicht = new FahrtAnsicht();
ansicht.onZiel = () => melde('Ziel erreicht! Die Fahrt geht weiter, bis du stoppst.', 'info', 7000);

function freieFahrtVorbereiten() {
  test = null;
  workout = null;
  planPlatz = null;
  fahrtVorbereiten(new Fahrt({
    name: 'Freie Fahrt',
    zielDauerSek: 45 * 60,
    pulsZielVon: einstellungen.lies('grundlageVon'),
    pulsZielBis: einstellungen.lies('grundlageBis'),
  }));
}

function fahrtVorbereiten(neueFahrt) {
  fahrt = neueFahrt;
  ansicht.verbinde(fahrt, test ?? workout);
  $('test-overlay').hidden = true;
  $('start-overlay').hidden = false;
  $('stopp-overlay').hidden = true;
  $('ende-overlay').hidden = true;
  geheZu('fahrt');
}

$('knopf-start').addEventListener('click', () => {
  if ((test || workout) && zustand.trainer.status !== 'verbunden') {
    return melde('Für diese Einheit muss der Kickr verbunden sein.', 'fehler');
  }
  $('start-overlay').hidden = true;
  // Adressleiste weg: beim Start automatisch Vollbild (nicht nötig in der installierten App).
  if (!document.fullscreenElement && !istInstalliert()) vollbildUmschalten();
  fahrt.start();
  ansicht.sendeAnTrainer();
  wachHalten();
});

$('knopf-stopp').addEventListener('click', () => {
  if (!fahrt?.laeuft) return geheZu('start');
  // In der Rampe beendet Stopp sofort die Rampe – ohne Nachfrage, wenn die Beine leer sind.
  if (test?.phase === 'rampe') return test.weiter();
  $('stopp-overlay').hidden = false;
});
$('knopf-weiter').addEventListener('click', () => { $('stopp-overlay').hidden = true; });

$('knopf-beenden').addEventListener('click', fahrtBeenden);

function fahrtBeenden() {
  $('stopp-overlay').hidden = true;
  fahrt.stopp();
  freigeben();
  // Trainer freigeben: kein ERG mehr, flache Straße.
  geraete.setzeSimulation({ steigung: 0 });
  if (test?.ergebnis) return testErgebnisAnzeigen();
  $('ende-titel').textContent = test ? 'Rampentest ohne Ergebnis beendet'
    : workout?.geschafft ? 'Training geschafft!' : 'Fahrt beendet';
  $('ende-text').textContent = workoutText();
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
}

window.addEventListener('beforeunload', (e) => {
  if (fahrt?.laeuft) e.preventDefault();
});

// ---------- Knöpfe mit data-aktion ----------
document.addEventListener('click', (e) => {
  const knopf = e.target.closest('[data-aktion]');
  if (!knopf) return;
  switch (knopf.dataset.aktion) {
    case 'freie-fahrt': return freieFahrtVorbereiten();
    case 'naechste':
      return einheitVorbereiten(plan.naechsteEinheit(einstellungen.lies('planErledigt'), einstellungen.wochenSeitTest()));
    case 'plan': return geheZu('plan');
    case 'plan-start':
    case 'plan-haken': {
      const p = { woche: Number(knopf.dataset.woche), platz: Number(knopf.dataset.platz) };
      return knopf.dataset.aktion === 'plan-start' ? einheitVorbereiten(p) : hakenUmschalten(p);
    }
    case 'rampentest': return rampentestVorbereiten();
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
zeige(['profil', 'plan'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'start');

// Service Worker: App startet auch offline.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('Service Worker nicht registriert', e));
}
