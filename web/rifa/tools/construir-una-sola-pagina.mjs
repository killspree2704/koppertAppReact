#!/usr/bin/env node
/**
 * Empaqueta la página en un solo archivo HTML con todo incrustado
 * (CSS, configuración, lógica y la librería de QR). Útil para mandarla
 * por correo, abrirla sin servidor o subirla a un hosting de un archivo.
 *
 *   node web/rifa/tools/construir-una-sola-pagina.mjs
 *   node web/rifa/tools/construir-una-sola-pagina.mjs --cuerpo salida.html
 *
 * Con --cuerpo escribe solo el contenido de <body> (sin doctype ni <head>),
 * que es lo que piden algunos publicadores de páginas.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => readFileSync(resolve(base, rel), 'utf8');

let html = leer('index.html');

// CSS -> <style>
html = html.replace(
  /[ \t]*<link rel="stylesheet" href="estilos\.css" \/>\n/,
  `  <style>\n${leer('estilos.css')}\n  </style>\n`
);

// Scripts -> <script> incrustados
for (const ruta of ['vendor/qrcode.js', 'vendor/qrcode_UTF8.js', 'config.js', 'app.js']) {
  const etiqueta = new RegExp(`[ \\t]*<script src="${ruta.replace('/', '\\/')}"><\\/script>\\n`);
  if (!etiqueta.test(html)) { throw new Error(`No encontré el <script> de ${ruta} en index.html`); }
  // Evita que un "</script>" dentro del código corte la etiqueta.
  const codigo = leer(ruta).replace(/<\/script>/gi, '<\\/script>');
  html = html.replace(etiqueta, `  <script>\n${codigo}\n  </script>\n`);
}

const soloCuerpo = process.argv.includes('--cuerpo');
if (soloCuerpo) {
  const cabeza = html.match(/<head>([\s\S]*?)<\/head>/)[1];
  const cuerpo = html.match(/<body>([\s\S]*?)<\/body>/)[1];
  // Lo que el <head> aporta y hay que conservar: título, fuentes y estilos.
  const conservar = cabeza
    .split('\n')
    .filter((l) => /<title>|fonts\.googleapis|fonts\.gstatic|rel="icon"/.test(l))
    .join('\n');
  const estilos = cabeza.match(/<style>[\s\S]*?<\/style>/)[0];
  html = `${conservar}\n  ${estilos}\n${cuerpo}`;
}

const salida = resolve(
  process.cwd(),
  process.argv.find((a, i) => i > 1 && !a.startsWith('--')) ||
    resolve(base, 'rifa-una-sola-pagina.html')
);
writeFileSync(salida, html);
console.log(`Escrito: ${salida} (${(html.length / 1024).toFixed(0)} KB)`);
