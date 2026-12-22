// Mini-Pulsverlauf der letzten 10 Minuten (Canvas).

const FENSTER = 600; // Sekunden

export function zeichnePulsVerlauf(canvas, proben, zielVon, zielBis) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const B = canvas.clientWidth;
  const H = canvas.clientHeight;
  if (!B || !H) return;
  if (canvas.width !== Math.round(B * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(B * dpr);
    canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, B, H);

  const letzte = proben.length ? proben[proben.length - 1].t : 0;
  const von = Math.max(0, letzte - FENSTER);
  const sichtbar = proben.filter((p) => p.t >= von && p.puls);

  // Wertebereich: mindestens 60–160, erweitert falls nötig.
  let min = 60;
  let max = 160;
  sichtbar.forEach((p) => { min = Math.min(min, p.puls - 5); max = Math.max(max, p.puls + 5); });
  const y = (puls) => H - ((puls - min) / (max - min)) * H;
  const x = (t) => ((t - von) / FENSTER) * B;

  // Zielbereich als Band (beim Rampentest gibt es keinen)
  if (zielVon !== null) {
    ctx.fillStyle = 'rgba(127,216,176,0.15)';
    ctx.fillRect(0, y(zielBis), B, y(zielVon) - y(zielBis));
    ctx.strokeStyle = 'rgba(127,216,176,0.4)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    [zielVon, zielBis].forEach((g) => {
      ctx.beginPath(); ctx.moveTo(0, y(g)); ctx.lineTo(B, y(g)); ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  if (sichtbar.length < 2) return;
  ctx.strokeStyle = '#f2f5f7';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  sichtbar.forEach((p, i) => {
    if (i === 0) ctx.moveTo(x(p.t), y(p.puls));
    else ctx.lineTo(x(p.t), y(p.puls));
  });
  ctx.stroke();
}
