// Bildschirm wach halten (Screen Wake Lock) und Vollbild.

let sperre = null;
let gewuenscht = false;

/** Bildschirm soll anbleiben. */
export async function wachHalten() {
  gewuenscht = true;
  await sperreHolen();
}

/** Bildschirm darf wieder ausgehen. */
export async function freigeben() {
  gewuenscht = false;
  try { await sperre?.release(); } catch { /* egal */ }
  sperre = null;
}

async function sperreHolen() {
  if (!('wakeLock' in navigator) || sperre) return;
  try {
    sperre = await navigator.wakeLock.request('screen');
    sperre.addEventListener('release', () => { sperre = null; });
  } catch (e) {
    console.warn('Wake Lock nicht möglich', e);
  }
}

// Chrome gibt die Sperre frei, wenn die App kurz im Hintergrund war.
// Beim Zurückkommen holen wir sie neu.
document.addEventListener('visibilitychange', () => {
  if (gewuenscht && document.visibilityState === 'visible') sperreHolen();
});

/** Vollbild an/aus. Im Vollbild zusätzlich Querformat festhalten (falls möglich). */
export async function vollbildUmschalten() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      try { await screen.orientation.lock('landscape'); } catch { /* am PC nicht möglich */ }
    }
  } catch (e) {
    console.warn('Vollbild nicht möglich', e);
  }
}
