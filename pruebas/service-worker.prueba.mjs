/**
 * Verifica que la lista ARCHIVOS del service worker coincida con los
 * archivos reales de la app. Si falta uno, la app fallaría sin internet.
 *
 * Ejecutar desde la carpeta del proyecto:   node pruebas/service-worker.prueba.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(path.join(raiz, 'service-worker.js'), 'utf8');

const bloque = sw.match(/const ARCHIVOS = \[([\s\S]*?)\];/)?.[1] ?? '';
const enLista = new Set([...bloque.matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]));

function listar(carpeta) {
  return readdirSync(path.join(raiz, carpeta)).flatMap((nombre) => {
    const relativo = `${carpeta}/${nombre}`;
    return statSync(path.join(raiz, relativo)).isDirectory() ? listar(relativo) : [relativo];
  });
}

// Archivos que la app necesita (los .ps1 son herramientas, no parte de la app).
const necesarios = [
  'manifest.json',
  ...listar('css'),
  ...listar('js'),
  ...listar('icons').filter((a) => !a.endsWith('.ps1')),
];

const faltan = necesarios.filter((a) => !enLista.has(a));
const sobran = [...enLista].filter((a) => a !== '' && !necesarios.includes(a));
const version = sw.match(/const VERSION = '([^']+)'/)?.[1];

console.log(`Service worker versión ${version}: ${enLista.size} archivos en la lista.`);
if (faltan.length) console.log(`  ✘ Faltan en ARCHIVOS: ${faltan.join(', ')}`);
if (sobran.length) console.log(`  ✘ Están en ARCHIVOS pero no existen: ${sobran.join(', ')}`);
if (!enLista.has('')) console.log("  ✘ Falta './' (la página principal)");

const correcto = !faltan.length && !sobran.length && enLista.has('');
console.log(correcto ? '  ✔ La lista está completa.' : '\nCorrige la lista ARCHIVOS en service-worker.js');
process.exitCode = correcto ? 0 : 1;
