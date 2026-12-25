// Start der App: Navigation zwischen den Seiten und Verknüpfung aller Teile.

import * as einstellungen from './settings.js';
import { kursVon, WELTEN } from './welt/welten.js';
import { rundenzeiten } from './welt/strecke.js';
import { stimmungBei } from './welt/stimmung.js';
import { BELOHNUNGEN, farbenAus, istFrei } from './look.js';
import { ABZEICHEN, berechne } from './erfolge.js';
import { dauerVon, GRUPPEN, profilBild, workoutMit } from './workouts.js';
import { bestenliste, Rennen, wertungszeiten } from './rennen.js';
import { erfolgeAnzeigen } from './ui/erfolge.js';
import { lookAnzeigen, lookSchliessen } from './ui/look.js';
import { geraete } from './devices.js';
import { bluetoothVorhanden } from './ble/common.js';
import { Fahrt } from './ride.js';
import { Workout } from './workout.js';
import * as plan from './plan.js';
import * as speicher from './speicher.js';
import { kilometer, werteAus, vergleichsfahrt } from './auswertung.js';
import { verlaufAnzeigen, detailAnzeigen, vergleichAnzeigen, detailLoeschen, vergleichsSatz } from './ui/verlauf.js';
import { Rampentest } from './ramptest.js';
import { pulsZonen, leistungsZonen, grundlageAus } from './zones.js';
import { FahrtAnsicht, zeitText } from './ui/ride-view.js';
import { zeichneHintergrund } from './ui/background.js';
import { wachHalten, freigeben, vollbildUmschalten } from './screen.js';

const $ = (id) => document.getElementById(id);

// Versionsnummer: bei jeder Änderung erhöhen. Steht klein neben dem Titel,
// so sieht man am Handy, ob die neueste Version geladen ist.
const VERSION = '6.4';
$('version').textContent = `v${VERSION}`;

// ---------- Hintergrund ----------
const leinwand = $('hintergrund');
const hintergrundNeu = () => zeichneHintergrund(leinwand);
let groesseTimer;
window.addEventListener('resize', () => {
  clearTimeout(groesseTimer);
  groesseTimer = setTimeout(() => {
    hintergrundNeu();
    if (!$('seite-verlauf').hidden) verlaufAnzeigen(demoAn());
    if (!$('seite-detail').hidden) vergleichAnzeigen();
  }, 150);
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
let detailId = null; // angezeigte Fahrt auf der Detailseite
let planPlatz = null; // { woche, platz } der laufenden Einheit

function zeige(seite) {
  weltSchalten(seite === 'fahrt');
  document.querySelectorAll('.seite').forEach((s) => {
    s.hidden = s.id !== `seite-${seite}`;
  });
  if (seite === 'profil') profilAnzeigen();
  if (seite === 'profil') lookAnzeigen();
  else lookSchliessen();
  if (seite === 'start') startAnzeigen();
  if (seite === 'plan') planAnzeigen();
  if (seite === 'workouts') workoutsAnzeigen();
  if (seite === 'verlauf') verlaufAnzeigen(demoAn()).catch(speicherFehler);
  if (seite === 'erfolge') erfolgeAnzeigen().catch(speicherFehler);
  if (seite === 'detail') {
    detailAnzeigen(detailId).then((da) => { if (!da) geheZu('verlauf'); }).catch(speicherFehler);
  }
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

// ---------- 3D-Landschaft ----------
let welt = null;       // wird erst bei der ersten Fahrt geladen
let weltLaden = null;
let weltGewuenscht = false;

function weltAufgeben(text) {
  einstellungen.setze({ welt3d: false });
  weltSchalten(false);
  weltVerwerfen();
  melde(text, 'fehler');
}

/** Welt vergessen; ein neuer Versuch braucht eine frische Zeichenfläche. */
function weltVerwerfen() {
  welt = null;
  weltLaden = null;
  $('welt').replaceWith($('welt').cloneNode());
}

// Gleiche Farben = gleiches Objekt, damit die Figur nur bei Änderungen neu entsteht
let lookFarben = { look: null, farben: null };
function meineFarben() {
  const look = einstellungen.lies('look');
  if (lookFarben.look !== look) lookFarben = { look, farben: farbenAus(look) };
  return lookFarben.farben;
}

/** Was die Welt für das nächste Bild wissen muss. */
function weltStand() {
  const welt = fahrt?.welt ?? einstellungen.lies('welt');
  return {
    strecke: fahrt?.streckeJetzt ?? 0,
    tempo: fahrt?.laeuft ? fahrt.tempo : 0,
    kadenz: fahrt?.laeuft ? geraete.aktuell().kadenz ?? 0 : 0,
    welt,
    stimmung: fahrt?.stimmung ?? stimmungBei(welt, einstellungen.lies('stimmungNr'), einstellungen.lies('stimmungSaat')),
    farben: meineFarben(),
    geist: fahrt?.rennen?.geistJetzt ?? null,
  };
}

/** Lädt und baut die 3D-Welt, nur beim ersten Mal. */
function weltHolen() {
  weltLaden ??= import('./welt/welt.js').then(({ Welt }) => new Welt(
    $('welt'),
    weltStand,
    () => (weltGewuenscht ? weltAufgeben : weltVerwerfen)('Die 3D-Landschaft läuft auf diesem Gerät nicht flüssig und ist jetzt aus. Deine Fahrt geht normal weiter.'),
  ));
  return weltLaden;
}

// Schon auf der Startseite in Ruhe vorbereiten, dann geht der Fahrtstart schneller.
// Klappt es nicht, kommt die Meldung erst beim Fahren.
setTimeout(() => {
  if (!einstellungen.lies('welt3d') || weltLaden) return;
  (window.requestIdleCallback ?? setTimeout)(() => { if (!weltLaden) weltHolen().catch(() => { if (!weltGewuenscht) weltLaden = null; }); });
}, 1800);

/** Welt zeigen und fahren lassen – oder anhalten, damit sie keinen Akku kostet. */
async function weltSchalten(an) {
  weltGewuenscht = an && einstellungen.lies('welt3d');
  // Mit Landschaft liegen alle Werte am Rand, die Mitte bleibt frei.
  $('seite-fahrt').classList.toggle('mit-welt', einstellungen.lies('welt3d'));
  if (!weltGewuenscht) {
    welt?.stopp();
    $('welt').hidden = true;
    return;
  }
  try {
    welt = await weltHolen();
    if (!weltGewuenscht) return; // inzwischen wieder weg
    $('welt').hidden = false;
    welt.start();
  } catch (e) {
    console.warn('3D nicht möglich', e);
    weltAufgeben('Die 3D-Landschaft lässt sich hier nicht starten. Du fährst mit dem gezeichneten Hintergrund.');
  }
}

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
      // Beim Fahren kurz: Der grüne Punkt sagt schon "verbunden".
      const kurz = z.status === 'verbunden' && box.closest('#seite-fahrt');
      knopf.lastChild.textContent = kurz ? NAMEN[art] : statusText(art);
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
  bereitAnzeigen();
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

/** Plan-Einheiten und Rampentest brauchen den Kickr (echt oder Demo). */
const kickrFehlt = () => !!(test || workout) && zustand.trainer.status !== 'verbunden';

/** "Bereit?"-Fenster: Fehlt der Kickr, wird aus "Start" der Knopf zum Verbinden. */
function bereitAnzeigen() {
  const fehlt = kickrFehlt();
  $('knopf-start').textContent = !fehlt ? 'Start'
    : zustand.trainer.status === 'getrennt' ? 'Kickr verbinden' : 'Kickr verbindet …';
  $('bereit-text').textContent = einstellungen.lies('demoTrainer')
    ? 'Demo-Modus ist an: Kickr und Puls werden simuliert.'
    : fehlt ? 'Diese Einheit steuert den Kickr. Verbinde ihn zuerst oder fahr mit Demo.'
      : 'Geräte verbindest du oben links.';
}

function demoAnzeigen() {
  const an = demoAn();
  document.querySelectorAll('[data-demo-schalter]').forEach((k) => {
    k.classList.toggle('an', an);
    k.lastElementChild.textContent = an ? 'Demo-Modus an' : 'Demo-Modus aus';
  });
  $('knopf-demo-an').hidden = einstellungen.lies('demoTrainer');
  bereitAnzeigen();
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
  $('schalter-welt').checked = einstellungen.lies('welt3d');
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

$('schalter-welt').addEventListener('change', (e) => einstellungen.setze({ welt3d: e.target.checked }));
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
/** Gesamtkilometer auf dem Knopf "Verlauf". */
async function kilometerStand() {
  const { gesamt } = kilometer(await speicher.alleFahrten().catch(() => []));
  $('km-stand').textContent = `${gesamt.toLocaleString('de-DE', { maximumFractionDigits: gesamt < 100 ? 1 : 0 })} km`;
}

function startAnzeigen() {
  unterbrocheneSuchen();
  kilometerStand();
  $('erfolge-stand').textContent = `Level ${einstellungen.lies('levelMax')}`;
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

function rampentestVorbereiten(p = null) {
  planPlatz = p && { woche: p.woche, platz: p.platz };
  workout = null;
  test = new Rampentest();
  testVergleich = null;
  const neueFahrt = new Fahrt({ name: 'Rampentest', art: 'test', zielDauerSek: null, pulsZielVon: null, pulsZielBis: null });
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
  planPlatz = { woche: p.woche, platz: p.platz }; // nur Daten: wird mit zwischengespeichert
  test = null;
  // Pulsziel nur bei Grundlage; in der Erholungswoche die untere Hälfte.
  const von = einstellungen.lies('grundlageVon');
  const bis = einstellungen.lies('grundlageBis');
  const pulsZiel = e.art === 'grundlage' ? { von, bis: e.locker ? Math.round((von + bis) / 2) : bis } : null;
  workout = new Workout({ name: e.name, bloecke: e.bloecke, ftp: einstellungen.lies('ftp'), pulsZiel });
  workoutFahrt(new Fahrt({
    name: e.name,
    art: e.art,
    zielDauerSek: workout.gesamtSek,
    pulsZielVon: pulsZiel?.von ?? null,
    pulsZielBis: pulsZiel?.bis ?? null,
  }));
}

/** Seite "Workouts": typische Trainings mit deinen Wattzahlen. */
function workoutsAnzeigen() {
  $('workout-raster').innerHTML = GRUPPEN.map((g) => `<div class="panel"><h2>${g.name}</h2>${g.liste.map((w) => `
    <button class="workout" data-aktion="workout-start" data-id="${w.id}">
      <span>${w.name}<i>${Math.round(dauerVon(w) / 60)} Min</i></span>${profilBild(w)}<small>${w.text(wattAus)}</small>
    </button>`).join('')}</div>`).join('');
  $('workout-hinweis').textContent = `Antippen zum Starten. Berechnet mit deiner FTP von ${einstellungen.lies('ftp')} W${einstellungen.letzterTest() ? '' : ' (geschätzt, genauer nach dem Rampentest)'}.`;
}

function workoutVorbereiten(id) {
  const w = workoutMit(id);
  planPlatz = null; // gehört nicht zum Plan
  test = null;
  workout = new Workout({ name: w.name, bloecke: w.bloecke, ftp: einstellungen.lies('ftp') });
  workoutFahrt(new Fahrt({ name: w.name, art: w.art, zielDauerSek: workout.gesamtSek, pulsZielVon: null, pulsZielBis: null }));
}

/** Fahrt mit dem aktuellen Workout verbinden und anzeigen. */
function workoutFahrt(neueFahrt) {
  neueFahrt.on('sekunde', (probe) => { if (neueFahrt.laeuft) workout?.sekunde(probe); });
  workout.on('phase', (phase) => { if (phase === 'fertig') workoutFertig(neueFahrt.name); });
  fahrtVorbereiten(neueFahrt);
}

function workoutFertig(name) {
  fahrt.programmEndeSek = fahrt.proben.length;
  if (planPlatz && workout.geschafft && !geraete.trainer.istDemo) abhaken(planPlatz, name);
  ansicht.freiWeiter();
  const anfang = workout.geschafft ? 'Training geschafft!' : 'Workout zu Ende.';
  melde(`${anfang} Du kannst frei weiterfahren, bis du stoppst.`, 'info', 8000);
}

/** Satz für die Zusammenfassung: Wurde die Einheit abgehakt? */
function workoutText() {
  if (!workout || !planPlatz) return '';
  if (geraete.trainer.istDemo) return 'Demo-Fahrten werden im Plan nicht abgehakt.';
  if (workout.geschafft) return 'Die Einheit ist im Plan abgehakt.';
  return 'Nicht ganz gefahren, deshalb nicht abgehakt. Das kannst du im Plan von Hand tun.';
}

$('block-weiter').addEventListener('click', () => { if (fahrt?.laeuft) workout?.weiter(); });

// ---------- Fahrt ----------
const ansicht = new FahrtAnsicht();
ansicht.onZiel = () => melde('Ziel erreicht! Die Fahrt geht weiter, bis du stoppst.', 'info', 7000);

ansicht.onRunde = (nr, sek) => {
  const alt = fahrt.rennen?.vorherRunde ?? null;
  const zusatz = alt === null ? '' : sek < alt ? `. Neue Bestzeit, ${zeitText(alt - sek)} schneller!` : sek === alt ? '. Genau deine Bestzeit!' : ` (Bestzeit ${zeitText(alt)})`;
  melde(`Runde ${nr} geschafft: ${zeitText(sek)}${zusatz}`, 'info', 6000);
  einstellungen.setze({ stimmungNr: fahrt.stimmungJetzt + 1 });
};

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

// ---------- Geist, Sprint und Berg ----------
const zehntel = (v) => v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Bestzeiten dieser Welt laden. Beim Rampentest gibt es kein Rennen. */
async function rennenVorbereiten() {
  const f = fahrt;
  f.rennen = null;
  if (f.art === 'test') return;
  const r = new Rennen(f);
  f.rennen = r;
  r.demo = istDemoFahrt();
  if (f.proben.length) r.holeNach(rundenzeiten(f.proben, f.kurs.laenge));
  let sprintTipp = false;
  r.onBald = (w) => {
    if (workout) return; // im Training nicht zum Rasen verleiten
    const erg = ansicht.modus === 'erg';
    const tipp = !erg ? ' Gib Gas!' : sprintTipp ? '' : ' Im Modus „Strecke“ kannst du frei beschleunigen.';
    sprintTipp ||= erg;
    melde(`${w.name} in 200 m.${tipp}`, 'info', 5000);
  };
  r.onWertung = (w, sek, alt) => {
    const zusatz = alt === null ? 'Deine erste Zeit!' : sek < alt ? `Neue Bestzeit, ${zehntel(alt - sek)} s schneller!` : `Bestzeit: ${zehntel(alt)} s`;
    melde(`${w.name}: ${zehntel(sek)} s. ${zusatz}`, 'info', 6000);
  };
  try {
    const liste = bestenliste(await speicher.alleFahrten(), f.welt, r.demo);
    const proben = liste.runde[0] && await speicher.ladeProben(liste.runde[0].id);
    if (f.rennen === r) r.setzeRekorde(liste, proben); // sonst inzwischen andere Welt gewählt
  } catch (e) {
    console.warn('Bestzeiten nicht geladen', e);
  }
  if (fahrt === f) ansicht.zeigeKarte();
}

function fahrtVorbereiten(neueFahrt) {
  fahrt = neueFahrt;
  fahrt.on('sekunde', () => fahrt?.rennen?.sekunde()); // vor der Anzeige
  rennenVorbereiten();
  ansicht.verbinde(fahrt, test ?? workout);
  fahrt.on('sekunde', (probe) => { if (probe.t % 10 === 0) zwischenspeichern(); });
  $('test-overlay').hidden = true;
  dauerAnzeigen();
  weltWahlAnzeigen();
  bereitAnzeigen();
  $('start-overlay').hidden = false;
  $('stopp-overlay').hidden = true;
  $('ende-overlay').hidden = true;
  geheZu('fahrt');
}

// Länge vor dem Start einstellen: freie Fahrt und Grundlage.
// Intervalle und Rampentest haben einen festen Ablauf.
const DAUER_MIN = 15;
const DAUER_MAX = 180;

function dauerAnzeigen() {
  const einstellbar = ['frei', 'grundlage'].includes(fahrt.art) && fahrt.proben.length === 0;
  $('dauer-zeile').hidden = !einstellbar;
  $('dauer-wert').textContent = `${Math.round((fahrt.zielDauerSek ?? 0) / 60)} Min`;
}

document.querySelectorAll('[data-dauer]').forEach((k) => k.addEventListener('click', () => {
  const minuten = Math.min(DAUER_MAX, Math.max(DAUER_MIN, fahrt.zielDauerSek / 60 + Number(k.dataset.dauer)));
  fahrt.zielDauerSek = minuten * 60;
  if (workout) {
    workout.setzeDauer(minuten * 60);
    fahrt.name = fahrt.name.replace(/\d+ Min$/, `${minuten} Min`);
  }
  ansicht.zeigeZiel();
  dauerAnzeigen();
}));

// Welt vor dem Start wählen; hinter dem Fenster ist sie gleich zu sehen.
$('welt-wahl').innerHTML = Object.entries(WELTEN).map(([id, w]) =>
  `<button class="knopf welt-knopf" data-welt="${id}"><b>${w.name}</b><small>${w.kurs.laenge / 1000} km</small></button>`).join('');

function weltWahlAnzeigen() {
  $('welt-wahl').hidden = fahrt.proben.length > 0; // fortgesetzte Fahrt bleibt in ihrer Welt
  document.querySelectorAll('[data-welt]').forEach((k) => {
    k.classList.toggle('aktiv', k.dataset.welt === fahrt.welt);
    k.setAttribute('aria-pressed', k.dataset.welt === fahrt.welt);
  });
}

$('welt-wahl').addEventListener('click', (e) => {
  const knopf = e.target.closest('[data-welt]');
  if (!knopf) return;
  fahrt.welt = knopf.dataset.welt;
  einstellungen.setze({ welt: fahrt.welt });
  weltWahlAnzeigen();
  rennenVorbereiten();
  ansicht.zeigeKarte();
});

$('knopf-start').addEventListener('click', () => {
  if (kickrFehlt()) return geraete.verbinde('trainer');
  $('start-overlay').hidden = true;
  // Adressleiste weg: beim Start automatisch Vollbild (nicht nötig in der installierten App).
  if (!document.fullscreenElement && !istInstalliert()) vollbildUmschalten();
  if (fahrt.rennen && fahrt.rennen.demo !== istDemoFahrt()) rennenVorbereiten(); // Geräte kamen erst jetzt dazu
  fahrt.start();
  einstellungen.setze({ stimmungNr: fahrt.stimmungJetzt + 1 }); // nächste Fahrt: andere Stimmung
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

// ---------- Speichern ----------
const MIN_DAUER_SEK = 60;       // kürzere Fahrten werden nicht gespeichert
const FORTSETZEN_BIS_STD = 6;   // danach nur noch speichern
let unterbrochen = null;
let zwischenspeicherGewarnt = false;

function speicherFehler(e) {
  console.error(e);
  melde('Der Speicher des Browsers lässt sich nicht nutzen.', 'fehler');
}

const istDemoFahrt = () => geraete.trainer.istDemo || geraete.puls.istDemo;

/** Alle 10 s: Schließt Android die App, geht höchstens wenig verloren. */
function zwischenspeichern() {
  if (!fahrt?.laeuft) return;
  speicher.merkeLaufende({
    gespeichert: Date.now(),
    fahrt: fahrt.zustand(),
    workout: workout?.phase === 'block' ? workout.zustand() : null,
    planPlatz,
    demo: istDemoFahrt(),
  }).catch((e) => {
    console.error('Zwischenspeichern fehlgeschlagen', e);
    if (!zwischenspeicherGewarnt) melde('Zwischenspeichern klappt nicht: Bitte die App bis zum Ende offen lassen.', 'fehler');
    zwischenspeicherGewarnt = true;
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') zwischenspeichern();
});

/** Neue Abzeichen oder ein neues Level? Merken und melden. Liefert den Stand. */
async function erfolgePruefen() {
  const vorher = { levelMax: einstellungen.lies('levelMax'), abzeichen: einstellungen.lies('abzeichen') };
  const stand = berechne(await speicher.alleFahrten(), vorher.abzeichen);
  const neu = stand.abzeichen.filter((id) => !vorher.abzeichen[id]);
  const nachher = {
    levelMax: Math.max(vorher.levelMax, stand.level),
    abzeichen: { ...vorher.abzeichen, ...Object.fromEntries(neu.map((id) => [id, new Date().toISOString()])) },
  };
  if (!neu.length && nachher.levelMax === vorher.levelMax) return stand;
  einstellungen.setze(nachher);
  $('erfolge-stand').textContent = `Level ${nachher.levelMax}`;
  const frei = BELOHNUNGEN.filter((b) => istFrei(b, nachher) && !istFrei(b, vorher)).map((b) => b.name);
  const saetze = [];
  if (nachher.levelMax > vorher.levelMax) saetze.push(`Level ${nachher.levelMax} erreicht!`);
  if (neu.length) saetze.push(`Neue Abzeichen: ${neu.map((id) => ABZEICHEN.find((a) => a.id === id).name).join(', ')}.`);
  if (frei.length) saetze.push(`Neu im Profil: ${frei.join(', ')}.`);
  melde(saetze.join(' '), 'info', 8000);
  return stand;
}

/** Tageszeiten und Wetter dieser Fahrt; eine Runde zählt erst ab 500 m. */
function stimmungenVon(f) {
  if (!einstellungen.lies('welt3d') || f.stimmungNr === undefined) return [];
  const saat = einstellungen.lies('stimmungSaat');
  const { laenge } = kursVon(f.welt);
  const liste = [];
  for (let i = 0; i * laenge + 500 <= f.strecke; i++) liste.push(stimmungBei(f.welt, f.stimmungNr + i, saat));
  return liste;
}

/** Punkte dieser Fahrt für die Zusammenfassung. */
function punkteSatz({ eintrag, erfolge }) {
  if (eintrag.demo) return 'Demo-Fahrten bringen keine Punkte.';
  if (!erfolge) return '';
  return `+${Math.round(eintrag.strecke / 100)} Punkte · Level ${erfolge.level}, noch ${erfolge.bis - erfolge.punkte} Punkte bis Level ${erfolge.level + 1}`;
}

/** Speichert eine Fahrt. Liefert { eintrag, vergleich } oder null, wenn sie zu kurz war. */
async function speichern(f, demo) {
  if (f.proben.length < MIN_DAUER_SEK) {
    await speicher.loescheLaufende();
    return null;
  }
  const eintrag = {
    datum: f.startDatum,
    name: f.name,
    art: f.art,
    welt: f.welt,
    runden: rundenzeiten(f.proben, kursVon(f.welt).laenge),
    demo,
    mitBergen: true, // Tempo mit den Steigungen der Straße gerechnet, siehe rennen.js
    wertungen: wertungszeiten(f.proben, f.welt),
    stimmungen: stimmungenVon(f),
    ...werteAus({ proben: f.proben, art: f.art, lthr: einstellungen.lies('lthr'), programmEndeSek: f.programmEndeSek }),
  };
  eintrag.id = await speicher.speichereFahrt(eintrag, f.proben);
  const erfolge = await erfolgePruefen().catch((e) => console.warn('Erfolge nicht geprüft', e)); // die Fahrt ist schon gespeichert
  navigator.storage?.persist?.(); // bittet Chrome, die Daten nicht von selbst zu löschen
  return { eintrag, erfolge, vergleich: vergleichsfahrt(eintrag, await speicher.alleFahrten()) };
}

/** Auf der Startseite: Gibt es eine Fahrt, die nicht beendet wurde? */
async function unterbrocheneSuchen() {
  try {
    unterbrochen = (await speicher.ladeLaufende()) ?? null;
  } catch (e) {
    return speicherFehler(e);
  }
  if (unterbrochen && unterbrochen.fahrt.proben.length < MIN_DAUER_SEK) {
    unterbrochen = null; // zu kurz, lohnt keine Nachfrage
  }
  $('unterbrochen-overlay').hidden = !unterbrochen;
  if (!unterbrochen) return;
  const f = unterbrochen.fahrt;
  const zuAlt = Date.now() - unterbrochen.gespeichert > FORTSETZEN_BIS_STD * 3600 * 1000;
  const istTest = f.art === 'test'; // Pause im Rampentest würde das Ergebnis verfälschen
  $('unterbrochen-weiter').hidden = zuAlt || istTest;
  $('unterbrochen-text').textContent =
    `${f.name} vom ${datumText(f.startDatum)}, bisher ${zeitText(f.proben.length)}.`
    + (istTest ? ' Ein Rampentest lässt sich nicht fortsetzen.' : '');
}

function unterbrocheneFortsetzen() {
  $('unterbrochen-overlay').hidden = true;
  const stand = unterbrochen;
  test = null;
  planPlatz = stand.planPlatz;
  workout = stand.workout ? Workout.aus(stand.workout) : null;
  const f = Fahrt.aus(stand.fahrt);
  if (workout) workoutFahrt(f);
  else fahrtVorbereiten(f);
}

async function unterbrocheneSpeichern() {
  $('unterbrochen-overlay').hidden = true;
  try {
    await speichern(unterbrochen.fahrt, unterbrochen.demo);
    melde('Fahrt gespeichert. Du findest sie im Verlauf.');
  } catch (e) {
    speicherFehler(e);
  }
}

function fahrtBeenden() {
  $('stopp-overlay').hidden = true;
  fahrt.stopp();
  freigeben();
  // Trainer freigeben: kein ERG mehr, flache Straße.
  geraete.setzeSimulation({ steigung: 0 });
  const beendet = fahrt;
  const gespeichert = speichern(beendet, istDemoFahrt());
  $('ende-detail').hidden = true;
  $('ende-vergleich').textContent = '';
  gespeichert.then((g) => {
    if (fahrt !== beendet) return;
    if (!g) { $('ende-vergleich').textContent = 'Unter einer Minute: nicht gespeichert.'; return; }
    $('ende-vergleich').textContent = [punkteSatz(g), vergleichsSatz(g.eintrag, g.vergleich)].filter(Boolean).join('\n');
    $('ende-detail').dataset.id = g.eintrag.id;
    $('ende-detail').hidden = false;
  }).catch(speicherFehler);
  if (test?.ergebnis) return testErgebnisAnzeigen();
  $('ende-titel').textContent = test ? 'Rampentest ohne Ergebnis beendet'
    : workout?.geschafft ? 'Training geschafft!' : 'Fahrt beendet';
  $('ende-text').textContent = workoutText();
  const z = werteAus({ proben: fahrt.proben, art: fahrt.art, lthr: einstellungen.lies('lthr') });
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
    case 'verlauf': return geheZu('verlauf');
    case 'erfolge': return geheZu('erfolge');
    case 'workouts': return geheZu('workouts');
    case 'workout-start': return workoutVorbereiten(knopf.dataset.id);
    case 'detail':
      fahrt = null;
      detailId = Number(knopf.dataset.id);
      return geheZu('detail');
    case 'detail-loeschen':
      return detailLoeschen().then((weg) => { if (weg) geheZu('verlauf'); }).catch(speicherFehler);
    case 'unterbrochen-weiter': return unterbrocheneFortsetzen();
    case 'unterbrochen-speichern': return unterbrocheneSpeichern();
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
erfolgePruefen().catch((e) => console.warn('Erfolge nicht geprüft', e)); // Fahrten von früher zählen mit
zeige(['profil', 'plan', 'verlauf', 'erfolge', 'workouts'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'start');

// Service Worker: App startet auch offline.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch((e) => console.warn('Service Worker nicht registriert', e));
}
