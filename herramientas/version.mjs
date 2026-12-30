// Ejecutar después de cualquier cambio: node herramientas/version.mjs
// Recalcula la lista de archivos y la versión para que el móvil se actualice.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const recorrer = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? recorrer(p) : [p]; });
const archivos = ['index.html', 'manifest.webmanifest', ...['css', 'js', 'fuentes', 'iconos'].flatMap((d) => recorrer(join(raiz, d)).map((p) => relative(raiz, p)))]
  .filter((p) => !p.endsWith('.txt') && !p.includes('.DS_Store')).sort();
const h = createHash('sha256');
for (const a of archivos) h.update(a).update(readFileSync(join(raiz, a)));
const version = h.digest('hex').slice(0, 10);
const sw = join(raiz, 'sw.js');
writeFileSync(sw, readFileSync(sw, 'utf8')
  .replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`)
  .replace(/^const ARCHIVOS = .*$/m, `const ARCHIVOS = ${JSON.stringify(['./', ...archivos])};`));
console.log(`Versión ${version}, ${archivos.length} archivos`);
