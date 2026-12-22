`three.js`: Auszug aus Three.js 0.188.0 (MIT, siehe `three-LICENSE.txt`), nur mit den
Klassen, die `js/welt/` braucht. Erzeugt mit esbuild (`--bundle --minify --format=esm`) aus einer
Datei mit `export { … } from 'three'`. Fehlt eine Klasse, dort ergänzen und neu bauen.
Liegt im Projekt statt auf einem CDN, damit die App offline läuft.
