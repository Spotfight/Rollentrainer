// Schlichte Linien- und Balkendiagramme als SVG, mit Werten beim Antippen.

const NS = 'http://www.w3.org/2000/svg';
const RAND = { links: 36, rechts: 12, oben: 8, unten: 20 };

function el(name, attribute, eltern) {
  const e = document.createElementNS(NS, name);
  Object.entries(attribute).forEach(([k, v]) => e.setAttribute(k, v));
  eltern?.appendChild(e);
  return e;
}

/** Runde Schrittweite für ungefähr n Achsenmarken. */
function schrittweite(spanne, n) {
  const roh = spanne / n;
  const basis = 10 ** Math.floor(Math.log10(roh));
  return [1, 2, 5, 10].map((f) => f * basis).find((s) => s >= roh);
}

/**
 * reihen: [{ name, klasse, punkte: [[x, y|null]] }], die wichtigste zuletzt.
 * xText(x): Beschriftung; xMarken: feste x-Werte (sonst runde Schritte).
 */
export function linienDiagramm(box, { reihen, einheit, xText, xMarken, mitPunkten = false }) {
  box.replaceChildren();
  const B = box.clientWidth;
  const H = box.clientHeight;
  const alle = reihen.flatMap((r) => r.punkte).filter((p) => p[1] !== null);
  if (!B || !H || !alle.length) return;

  const xs = alle.map((p) => p[0]);
  const ys = alle.map((p) => p[1]);
  let x0 = mitPunkten ? Math.min(...xs) : 0;
  let x1 = Math.max(...xs);
  if (x1 === x0) { x0 -= 1; x1 += 1; }
  const spanne = Math.max(10, Math.max(...ys) - Math.min(...ys));
  const s = schrittweite(spanne, H < 110 ? 2 : 3);
  const y0 = Math.max(0, Math.floor(Math.min(...ys) / s) * s);
  const y1 = Math.max(y0 + s, Math.ceil(Math.max(...ys) / s) * s);
  const innen = mitPunkten ? 10 : 0; // Punkte nicht am Rand abschneiden
  const x = (v) => RAND.links + innen + ((v - x0) / (x1 - x0)) * (B - RAND.links - RAND.rechts - 2 * innen);
  const y = (v) => H - RAND.unten - ((v - y0) / (y1 - y0)) * (H - RAND.oben - RAND.unten);

  const svg = el('svg', { width: B, height: H, class: 'diagramm', role: 'img' }, box);
  svg.setAttribute('aria-label', `${reihen.map((r) => r.name).join(' und ')} in ${einheit}`);
  for (let v = y0; v <= y1 + s / 1000; v += s) {
    el('line', { x1: RAND.links, x2: B - RAND.rechts, y1: y(v), y2: y(v), class: 'gitter' }, svg);
    el('text', { x: RAND.links - 6, y: y(v) + 4, 'text-anchor': 'end' }, svg).textContent = Math.round(v);
  }
  let marken = xMarken;
  if (!marken) {
    const sx = Math.max(1, schrittweite(x1 - x0, 5));
    marken = [];
    for (let v = 0; v <= x1; v += sx) marken.push(v);
  }
  marken.forEach((v, i) => {
    const anker = i === 0 ? 'start' : i === marken.length - 1 && x(v) > B - 40 ? 'end' : 'middle';
    el('text', { x: x(v), y: H - 4, 'text-anchor': marken.length === 1 ? 'middle' : anker }, svg).textContent = xText(v);
  });

  reihen.forEach((r) => {
    let d = '';
    let offen = false;
    r.punkte.forEach(([px, py]) => {
      if (py === null) { offen = false; return; }
      d += `${offen ? 'L' : 'M'}${x(px).toFixed(1)} ${y(py).toFixed(1)}`;
      offen = true;
    });
    el('path', { d, class: `linie ${r.klasse}` }, svg);
    if (mitPunkten) r.punkte.forEach(([px, py]) => el('circle', { cx: x(px), cy: y(py), r: 4, class: `punkt ${r.klasse}` }, svg));
  });

  // Fadenkreuz: nächster Punkt zum Finger bzw. Mauszeiger
  const kreuz = el('line', { y1: RAND.oben, y2: H - RAND.unten, class: 'kreuz', visibility: 'hidden' }, svg);
  const info = document.createElement('div');
  info.className = 'diagramm-info';
  info.hidden = true;
  box.appendChild(info);
  const naechster = (punkte, ziel) =>
    punkte.reduce((a, b) => (Math.abs(b[0] - ziel) < Math.abs(a[0] - ziel) ? b : a));
  svg.addEventListener('pointermove', zeige);
  svg.addEventListener('pointerdown', zeige);
  svg.addEventListener('pointerleave', () => { info.hidden = true; kreuz.setAttribute('visibility', 'hidden'); });
  function zeige(e) {
    const mx = e.clientX - box.getBoundingClientRect().left;
    const ziel = x0 + ((mx - RAND.links - innen) / (B - RAND.links - RAND.rechts - 2 * innen)) * (x1 - x0);
    const treffer = naechster(alle, ziel)[0];
    kreuz.setAttribute('x1', x(treffer));
    kreuz.setAttribute('x2', x(treffer));
    kreuz.setAttribute('visibility', 'visible');
    const zeilen = [...reihen].reverse().map((r) => {
      const p = naechster(r.punkte, treffer);
      const passt = p[1] !== null && Math.abs(p[0] - treffer) <= (x1 - x0) / 50;
      return `${r.name}: ${passt ? `${Math.round(p[1])} ${einheit}` : '--'}`;
    });
    info.textContent = [xText(treffer, true), ...zeilen].join('\n');
    info.hidden = false;
    info.style.left = `${Math.min(B - info.offsetWidth - 4, Math.max(4, x(treffer) + (x(treffer) > B / 2 ? -info.offsetWidth - 10 : 10)))}px`;
  }
}

/** Balken: [{ kurz, lang, wert }]. Der letzte und der höchste Balken tragen ihren Wert. */
export function balkenDiagramm(box, { balken, einheit, name }) {
  box.replaceChildren();
  const B = box.clientWidth;
  const H = box.clientHeight;
  if (!B || !H) return;
  const zahl = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: v < 10 ? 1 : 0 });
  const oben = 20; // Platz für die Werte über den Balken
  const hoechster = Math.max(...balken.map((b) => b.wert));
  const spalte = B / balken.length;
  const breite = Math.min(34, spalte - 4);
  const boden = H - RAND.unten;

  const svg = el('svg', { width: B, height: H, class: 'diagramm', role: 'img' }, box);
  svg.setAttribute('aria-label', `${name}: ${balken.map((b) => `${b.lang} ${zahl(b.wert)} ${einheit}`).join(', ')}`);
  el('line', { x1: 0, x2: B, y1: boden, y2: boden, class: 'gitter' }, svg);
  const info = document.createElement('div');
  info.className = 'diagramm-info';
  info.hidden = true;
  box.appendChild(info);

  balken.forEach((b, i) => {
    const mitte = spalte * (i + 0.5);
    const h = hoechster ? (b.wert / hoechster) * (boden - oben) : 0;
    if (h > 0) {
      const r = Math.min(4, h, breite / 2);
      const [l, y, w] = [mitte - breite / 2, boden - Math.max(h, 2), breite];
      el('path', { d: `M${l} ${boden}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${boden}Z`, class: 'balken' }, svg);
      if (i === balken.length - 1 || b.wert === hoechster) {
        el('text', { x: mitte, y: y - 5, 'text-anchor': 'middle', class: 'wert' }, svg).textContent = zahl(b.wert);
      }
    }
    el('text', { x: mitte, y: H - 4, 'text-anchor': 'middle' }, svg).textContent = b.kurz;
    // Ganze Spalte antippbar, nicht nur der Balken
    const flaeche = el('rect', { x: spalte * i, y: 0, width: spalte, height: H, fill: 'transparent' }, svg);
    const zeige = () => {
      info.textContent = `${b.lang}: ${zahl(b.wert)} ${einheit}`;
      info.hidden = false;
      info.style.left = `${Math.min(B - info.offsetWidth - 2, Math.max(2, mitte - info.offsetWidth / 2))}px`;
    };
    flaeche.addEventListener('pointerenter', zeige);
    flaeche.addEventListener('pointerdown', zeige);
  });
  svg.addEventListener('pointerleave', () => { info.hidden = true; });
}
