// Kleines Ereignis-System: Teile der App können sich gegenseitig Bescheid geben,
// ohne direkt voneinander abzuhängen.
// Beispiel: trainer.on('daten', d => ...) und intern: this.emit('daten', {...})

export class Emitter {
  constructor() {
    this._handler = new Map();
  }

  /** Funktion für ein Ereignis anmelden. Gibt eine Abmelde-Funktion zurück. */
  on(name, fn) {
    if (!this._handler.has(name)) this._handler.set(name, new Set());
    this._handler.get(name).add(fn);
    return () => this._handler.get(name)?.delete(fn);
  }

  /** Ereignis auslösen. Fehler in einem Empfänger stoppen die anderen nicht. */
  emit(name, daten) {
    const liste = this._handler.get(name);
    if (!liste) return;
    for (const fn of liste) {
      try {
        fn(daten);
      } catch (e) {
        console.error(`Fehler im Empfänger für "${name}":`, e);
      }
    }
  }
}
