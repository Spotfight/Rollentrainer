// Ruhige Alpensee-Landschaft, mit Canvas gezeichnet (statisch).
// Wird in Etappe 5 durch die 3D-Welt ersetzt.

// Einfacher Zufallsgenerator mit festem Startwert: Bild sieht jedes Mal gleich aus.
function zufall(start) {
  let s = start;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Bergkette als Liste von Punkten (x, y) über die ganze Breite. */
function bergLinie(breite, grundY, hoehe, zacken, rnd) {
  const punkte = [];
  const schritte = zacken * 4;
  for (let i = 0; i <= schritte; i++) {
    const x = (i / schritte) * breite;
    // Mehrere Wellen übereinander ergeben natürliche Gipfel.
    const t = i / schritte;
    const welle =
      Math.sin(t * Math.PI * zacken * 0.5 + rnd() * 0.3) * 0.45 +
      Math.sin(t * Math.PI * zacken * 1.3 + 1.7) * 0.25 +
      (rnd() - 0.5) * 0.35;
    punkte.push([x, grundY - hoehe * (0.55 + welle * 0.6)]);
  }
  return punkte;
}

function zeichneBerge(ctx, punkte, grundY, farbeOben, farbeUnten, schnee) {
  const minY = Math.min(...punkte.map((p) => p[1]));
  const verlauf = ctx.createLinearGradient(0, minY, 0, grundY);
  verlauf.addColorStop(0, farbeOben);
  verlauf.addColorStop(1, farbeUnten);
  ctx.beginPath();
  ctx.moveTo(0, grundY);
  punkte.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(punkte[punkte.length - 1][0], grundY);
  ctx.closePath();
  ctx.fillStyle = verlauf;
  ctx.fill();

  if (!schnee) return;
  // Schneekappen: nur der obere Teil der Berge, mit gezackter Schneegrenze.
  const schneeGrenze = minY + (grundY - minY) * schnee;
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(0, minY - 10);
  punkte.forEach(([x], i) => {
    const zack = Math.sin(i * 2.3) * 6 + Math.sin(i * 0.7) * 8;
    ctx.lineTo(x, schneeGrenze + zack);
  });
  ctx.lineTo(punkte[punkte.length - 1][0], minY - 10);
  ctx.closePath();
  const sv = ctx.createLinearGradient(0, minY, 0, schneeGrenze);
  sv.addColorStop(0, 'rgba(250,252,255,0.95)');
  sv.addColorStop(1, 'rgba(215,228,240,0.75)');
  ctx.fillStyle = sv;
  ctx.fill();
  ctx.restore();
}

function tanne(ctx, x, y, h, farbe) {
  const b = h * 0.38;
  ctx.fillStyle = farbe;
  ctx.beginPath();
  // Drei Stufen übereinander
  for (let s = 0; s < 3; s++) {
    const oy = y - h * (s * 0.28);
    const sb = b * (1 - s * 0.25);
    ctx.moveTo(x - sb, oy);
    ctx.lineTo(x, oy - h * 0.5);
    ctx.lineTo(x + sb, oy);
  }
  ctx.fill();
}

export function zeichneHintergrund(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const B = canvas.clientWidth;
  const H = canvas.clientHeight;
  canvas.width = Math.round(B * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rnd = zufall(7);

  const horizont = H * 0.56; // Ufer / Wasserlinie

  // Himmel: Morgenlicht, oben blau, am Horizont warm.
  const himmel = ctx.createLinearGradient(0, 0, 0, horizont);
  himmel.addColorStop(0, '#5f86a8');
  himmel.addColorStop(0.55, '#a9c3d6');
  himmel.addColorStop(1, '#f1d9bb');
  ctx.fillStyle = himmel;
  ctx.fillRect(0, 0, B, horizont);

  // Sonnenschein hinter den Bergen
  const sonne = ctx.createRadialGradient(B * 0.7, horizont * 0.62, 0, B * 0.7, horizont * 0.62, B * 0.35);
  sonne.addColorStop(0, 'rgba(255,236,200,0.75)');
  sonne.addColorStop(1, 'rgba(255,236,200,0)');
  ctx.fillStyle = sonne;
  ctx.fillRect(0, 0, B, horizont);

  // Bergketten von hinten nach vorne
  const fern = bergLinie(B, horizont, H * 0.36, 5, rnd);
  zeichneBerge(ctx, fern, horizont, '#8ea6bd', '#b7c7d4', 0.42);
  const mittel = bergLinie(B, horizont, H * 0.24, 7, rnd);
  zeichneBerge(ctx, mittel, horizont, '#5d7488', '#7f95a6', 0.28);

  // Dunst am Horizont
  const dunst = ctx.createLinearGradient(0, horizont - H * 0.12, 0, horizont);
  dunst.addColorStop(0, 'rgba(235,225,210,0)');
  dunst.addColorStop(1, 'rgba(235,225,210,0.55)');
  ctx.fillStyle = dunst;
  ctx.fillRect(0, horizont - H * 0.12, B, H * 0.12);

  // See mit Spiegelung: Himmel und Berge gespiegelt, bläulich abgedunkelt.
  const seeUnten = H * 0.74;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizont, B, seeUnten - horizont);
  ctx.clip();
  ctx.translate(0, horizont * 2);
  ctx.scale(1, -1);
  ctx.globalAlpha = 0.55;
  ctx.drawImage(canvas, 0, 0, canvas.width, horizont * dpr, 0, 0, B, horizont);
  ctx.restore();
  const wasser = ctx.createLinearGradient(0, horizont, 0, seeUnten);
  wasser.addColorStop(0, 'rgba(60,100,125,0.35)');
  wasser.addColorStop(1, 'rgba(30,62,82,0.85)');
  ctx.fillStyle = wasser;
  ctx.fillRect(0, horizont, B, seeUnten - horizont);
  // Feine Lichtstreifen auf dem Wasser
  ctx.strokeStyle = 'rgba(255,240,220,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    const y = horizont + 4 + rnd() * (seeUnten - horizont - 8);
    const x = rnd() * B;
    const l = 20 + rnd() * 80;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + l, y);
    ctx.stroke();
  }

  // Waldstreifen am gegenüberliegenden Ufer
  for (let x = -10; x < B + 10; x += 5 + rnd() * 5) {
    tanne(ctx, x, horizont + 2, 10 + rnd() * 14, rnd() < 0.5 ? '#2c4636' : '#26402f');
  }

  // Wiese im Vordergrund
  const wiese = ctx.createLinearGradient(0, seeUnten, 0, H);
  wiese.addColorStop(0, '#6f8f4e');
  wiese.addColorStop(1, '#3e5a2c');
  ctx.fillStyle = wiese;
  ctx.beginPath();
  ctx.moveTo(0, seeUnten + 8);
  ctx.quadraticCurveTo(B * 0.3, seeUnten - 6, B * 0.55, seeUnten + 2);
  ctx.quadraticCurveTo(B * 0.8, seeUnten + 10, B, seeUnten - 2);
  ctx.lineTo(B, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Nadelbäume links und rechts im Vordergrund
  for (let i = 0; i < 14; i++) {
    const links = i % 2 === 0;
    const x = links ? rnd() * B * 0.22 : B - rnd() * B * 0.22;
    const y = seeUnten + 20 + rnd() * (H - seeUnten) * 0.5;
    tanne(ctx, x, y, 40 + rnd() * 70, rnd() < 0.5 ? '#1f3526' : '#274331');
  }

  // Straße in die Ferne
  const fluchtX = B * 0.5;
  const fluchtY = seeUnten + 4;
  ctx.fillStyle = '#4a4f54';
  ctx.beginPath();
  ctx.moveTo(fluchtX - 4, fluchtY);
  ctx.lineTo(fluchtX + 4, fluchtY);
  ctx.lineTo(B * 0.78, H);
  ctx.lineTo(B * 0.22, H);
  ctx.closePath();
  ctx.fill();
  // Mittellinie
  ctx.strokeStyle = 'rgba(240,240,230,0.7)';
  for (let i = 0; i < 8; i++) {
    const t1 = Math.pow(i / 8, 2);
    const t2 = Math.pow((i + 0.45) / 8, 2);
    ctx.lineWidth = 1 + t1 * 5;
    ctx.beginPath();
    ctx.moveTo(fluchtX, fluchtY + (H - fluchtY) * t1);
    ctx.lineTo(fluchtX, fluchtY + (H - fluchtY) * t2);
    ctx.stroke();
  }

  // Leichte Abdunklung, damit die Panels gut lesbar sind
  ctx.fillStyle = 'rgba(8,14,20,0.18)';
  ctx.fillRect(0, 0, B, H);
}
