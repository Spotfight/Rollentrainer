// Puls- und Leistungszonen.
// Pulszonen nach Friel (% der Pulsschwelle LTHR), Leistungszonen nach Coggan (% FTP).

// Obergrenzen in Prozent; die letzte Zone ist nach oben offen.
const PULS_GRENZEN = [81, 90, 94, 100]; // Z1 <81, Z2 81–89, Z3 90–93, Z4 94–99, Z5 ≥100
const LEISTUNG_GRENZEN = [56, 76, 91, 106, 121]; // Z1 <56 … Z6 >120

/** Pulszonen als Liste [{name, von, bis}] in bpm. */
export function pulsZonen(lthr) {
  const grenzen = PULS_GRENZEN.map((p) => Math.round((lthr * p) / 100));
  const zonen = [];
  let von = 0;
  grenzen.forEach((g, i) => {
    zonen.push({ name: `Z${i + 1}`, von, bis: g - 1 });
    von = g;
  });
  zonen.push({ name: `Z${grenzen.length + 1}`, von, bis: Infinity });
  return zonen;
}

/** Index (0-basiert) der Pulszone für einen Puls, oder -1 ohne Puls. */
export function pulsZoneIndex(puls, lthr) {
  if (!puls) return -1;
  const zonen = pulsZonen(lthr);
  return zonen.findIndex((z) => puls >= z.von && puls <= z.bis);
}

/** Leistungszonen als Liste [{name, von, bis}] in Watt. */
export function leistungsZonen(ftp) {
  const zonen = [];
  let von = 0;
  LEISTUNG_GRENZEN.forEach((p, i) => {
    const g = Math.ceil((ftp * p) / 100); // erstes ganzes Watt der nächsten Zone
    zonen.push({ name: `Z${i + 1}`, von, bis: g - 1 });
    von = g;
  });
  zonen.push({ name: `Z${LEISTUNG_GRENZEN.length + 1}`, von, bis: Infinity });
  return zonen;
}

/** Ziel-Pulsbereich für Grundlage = Z2. */
export function grundlageAus(lthr) {
  const z2 = pulsZonen(lthr)[1];
  return { grundlageVon: z2.von, grundlageBis: z2.bis };
}

/** Index der Leistungszone (0 = Z1 … 5 = Z6). */
export function leistungZoneIndex(watt, ftp) {
  const prozent = (watt / ftp) * 100;
  const i = LEISTUNG_GRENZEN.findIndex((g) => prozent < g);
  return i === -1 ? LEISTUNG_GRENZEN.length : i;
}
