// Profil-Bereich "Dein Look" mit drehender 3D-Vorschau.

import * as einstellungen from '../settings.js';
import { belohnungFuer, farbenAus, istFrei, LOOK_NAMEN, LOOK_WAHL, MUSTER, wieFrei } from '../look.js';

const $ = (id) => document.getElementById(id);
let vorschau = null; // { stopp, zeige }
let offen = false;

export function lookAnzeigen() {
  offen = true;
  zeichneWahl();
  if (!vorschau) starteVorschau().catch((e) => { console.warn('Vorschau nicht möglich', e); $('look-bild').hidden = true; });
}

/** Vorschau beenden, damit sie keinen Akku und keinen Grafikspeicher kostet. */
export function lookSchliessen() {
  offen = false;
  vorschau?.stopp();
  vorschau = null;
}

function zeichneWahl() {
  const look = einstellungen.lies('look');
  const stand = { levelMax: einstellungen.lies('levelMax'), abzeichen: einstellungen.lies('abzeichen') };
  const zuIst = (teil, wert) => !istFrei(belohnungFuer(teil, wert), stand);
  const farbe = (teil, f) => {
    const zu = zuIst(teil, f);
    return `<button type="button" class="farbe${look[teil] === f ? ' aktiv' : ''}${zu ? ' zu' : ''}" data-look="${teil}" data-wert="${f}"
      style="--f:${f}" aria-pressed="${look[teil] === f}" aria-label="${LOOK_NAMEN[teil]} ${belohnungFuer(teil, f)?.name ?? f}${zu ? ' (gesperrt)' : ''}">${zu ? '🔒' : ''}</button>`;
  };
  $('look-wahl').innerHTML = ['trikot', 'muster', 'helm', 'rahmen'].map((teil) => `
    <div class="look-zeile"><span>${LOOK_NAMEN[teil]}</span><div>${teil === 'muster'
      ? Object.entries(MUSTER).map(([id, name]) => `<button type="button" class="knopf knopf-klein${look.muster === id ? ' aktiv' : ''}${zuIst('muster', id) ? ' zu' : ''}" data-look="muster" data-wert="${id}" aria-pressed="${look.muster === id}">${zuIst('muster', id) ? '🔒 ' : ''}${name}</button>`).join('')
      : LOOK_WAHL[teil].map((f) => farbe(teil, f)).join('')}</div></div>`).join('');
  $('look-text').textContent = 'Mit 🔒 markierte Teile fährst du dir frei. Tippe darauf, um zu sehen, wie.';
}

$('look-wahl').addEventListener('click', (e) => {
  const k = e.target.closest('[data-look]');
  if (!k) return;
  if (k.classList.contains('zu')) {
    const b = belohnungFuer(k.dataset.look, k.dataset.wert);
    $('look-text').textContent = `${b.name}: ${wieFrei(b)}.`;
    $('look-text').classList.remove('wackelt');
    void $('look-text').offsetWidth; // Animation neu starten
    return $('look-text').classList.add('wackelt');
  }
  einstellungen.setze({ look: { ...einstellungen.lies('look'), [k.dataset.look]: k.dataset.wert } });
  zeichneWahl();
  vorschau?.zeige();
});

async function starteVorschau() {
  const [T, { Fahrer }] = await Promise.all([import('../lib/three.js'), import('../welt/fahrer.js')]);
  if (!offen || vorschau) return;
  const canvas = $('look-bild').cloneNode(); // nach dem Freigeben braucht es eine frische Fläche
  $('look-bild').replaceWith(canvas);
  canvas.hidden = false;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const szene = new T.Scene();
  szene.add(new T.HemisphereLight('#e6f0f6', '#5a6068', 2));
  const sonne = new T.DirectionalLight('#fff1dc', 2.4);
  sonne.position.set(-1, 1.4, 1.2);
  szene.add(sonne);
  const kamera = new T.PerspectiveCamera(30, 1, 0.1, 50);
  kamera.position.set(0, 1.5, 4.2);
  kamera.lookAt(0, 0.88, 0);
  let fahrer = null;
  let winkel = 0.7;
  let laeuft = true;
  let letztes = 0;
  const zeige = () => {
    if (fahrer) { szene.remove(fahrer.gruppe); fahrer.entsorge(); }
    fahrer = new Fahrer(farbenAus(einstellungen.lies('look')));
    fahrer.gruppe.remove(...fahrer.scheinwerfer);
    szene.add(fahrer.gruppe);
  };
  const bild = (jetzt) => {
    if (!laeuft) return;
    requestAnimationFrame(bild);
    const dt = jetzt - letztes;
    if (dt < 30) return;
    letztes = jetzt;
    const B = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (!B) return;
    const dichte = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.floor(B * dichte) || canvas.height !== Math.floor(H * dichte)) {
      renderer.setPixelRatio(dichte);
      renderer.setSize(B, H, false);
      kamera.aspect = B / H;
      kamera.updateProjectionMatrix();
    }
    const s = Math.min(dt, 100) / 1000;
    winkel += s * 0.5;
    fahrer.gruppe.rotation.y = winkel;
    fahrer.bewege(s, 5, 70);
    renderer.render(szene, kamera);
  };
  zeige();
  requestAnimationFrame(bild);
  vorschau = {
    zeige,
    stopp() {
      laeuft = false;
      fahrer.entsorge();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
