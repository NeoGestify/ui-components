#!/usr/bin/env node
// Valida un JSON de librería del VenueMap (ElementLibrary).
// Uso: node validar.mjs libreria.json [otra.json …]
// Sale con código 1 si hay errores. Los avisos no cortan, pero hay que leerlos.

import { readFileSync } from 'node:fs';

const FORMAS = new Set(['rect', 'circle', 'arrow', 'path', 'svg', 'image']);
const CAMPOS = new Set([
  'id', 'label', 'shape', 'defaultWidth', 'defaultHeight', 'color', 'strokeColor',
  'icon', 'clickable', 'svgPath', 'viewBox', 'fillRule', 'svgMarkup', 'imageSrc',
  'preserveAspectRatio',
]);
// Espejo de ALLOWED_TAGS en src/components/VenueMapEditor/utils/svgParser.ts
const ETIQUETAS_SVG = new Set([
  'svg', 'g', 'defs', 'symbol', 'use', 'title', 'desc',
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'textpath',
  'lineargradient', 'radialgradient', 'stop', 'pattern', 'clippath', 'mask',
  'filter', 'fegaussianblur', 'fedropshadow', 'feoffset', 'feblend',
  'femerge', 'femergenode', 'feflood', 'fecomposite', 'fecolormatrix',
  'marker', 'switch',
]);
const FORMAS_PINTABLES = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'text']);
const AVISO_IMAGEN = 200 * 1024;

function proporcion(viewBox) {
  const p = String(viewBox).trim().split(/[\s,]+/).map(Number);
  if (p.length !== 4 || p.some(n => !Number.isFinite(n)) || p[2] <= 0 || p[3] <= 0) return null;
  return p[2] / p[3];
}

function revisarProporcion(o, viewBox, avisar) {
  const r = proporcion(viewBox);
  if (r == null) return false;
  const pieza = o.defaultWidth / o.defaultHeight;
  if (Math.abs(r - pieza) / pieza > 0.05) {
    avisar(`viewBox "${viewBox}" (${r.toFixed(2)}) no tiene la proporción de la pieza ${o.defaultWidth}×${o.defaultHeight} (${pieza.toFixed(2)}): se verá estirada`);
  }
  return true;
}

function revisarSvg(o, err, avisar) {
  const m = o.svgMarkup;
  if (typeof m !== 'string' || !/^\s*<svg[\s>]/i.test(m)) return err('svgMarkup debe ser un <svg> completo');
  const vb = m.match(/<svg[^>]*\sviewBox\s*=\s*["']([^"']+)["']/i)?.[1];
  if (!vb) err('el <svg> no trae viewBox (se asumiría 0 0 100 100)');
  else if (!revisarProporcion(o, vb, avisar)) err(`viewBox inválido: "${vb}"`);

  const etiquetas = [...m.matchAll(/<\s*([a-zA-Z][\w:-]*)/g)].map(x => x[1].toLowerCase());
  const fuera = [...new Set(etiquetas.filter(t => !ETIQUETAS_SVG.has(t)))];
  if (fuera.length) avisar(`etiquetas que el saneado elimina en silencio: ${fuera.join(', ')}`);
  if (/\son\w+\s*=/i.test(m)) avisar('atributos on* (se eliminan)');
  for (const h of m.matchAll(/\s(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) {
    const v = h[1].trim().toLowerCase();
    if (!v.startsWith('#') && !v.startsWith('data:image/')) avisar(`href "${h[1]}" se elimina (solo #id o data:image/)`);
  }
  if (/\sclass\s*=/i.test(m) || /<style/i.test(m)) avisar('usa atributos de presentación, no clases ni <style>');

  // ¿Algún elemento pintable hereda el fill (y por tanto el color de estado)?
  const pintables = [...m.matchAll(/<\s*([a-zA-Z]+)([^>]*)>/g)]
    .filter(x => FORMAS_PINTABLES.has(x[1].toLowerCase()));
  const heredan = pintables.filter(x => !/\sfill\s*=/i.test(x[2]) && !/fill\s*:/i.test(x[2]));
  if (pintables.length && !heredan.length) {
    const msg = 'todos los elementos tienen fill explícito: la pieza no cambiará de color con el estado';
    o.clickable ? err(msg + ' (y es clickable)') : avisar(msg);
  }
}

function revisarImagen(o, err, avisar) {
  const s = o.imageSrc;
  if (typeof s !== 'string' || !s) return err('falta imageSrc');
  const n = s.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
  if (n.startsWith('data:image/svg')) return err('data:image/svg se rechaza; usa shape "svg"');
  if (n.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/.test(n)) avisar('data URI sin ;base64 o de un formato raro');
    const bytes = Math.floor((s.length - s.indexOf(',') - 1) * 3 / 4);
    if (bytes > AVISO_IMAGEN) avisar(`imagen de ${Math.round(bytes / 1024)} KB: se copia en cada mapa, redúcela (<200 KB)`);
  } else if (n.startsWith('http://') || n.startsWith('https://')) {
    avisar('URL remota: la pieza sale vacía si el servidor no responde; mejor data URI');
  } else {
    err('imageSrc debe ser data:image/… o http(s)://');
  }
}

function validar(ruta) {
  const errores = [];
  const avisos = [];
  let dato;
  try {
    dato = JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (e) {
    return { errores: [`no se puede leer como JSON: ${e.message}`], avisos, piezas: 0 };
  }
  if (!dato || typeof dato !== 'object' || Array.isArray(dato)) {
    return { errores: ['el archivo debe ser un objeto { idGrupo: { name, objects } }'], avisos, piezas: 0 };
  }
  const grupos = Object.entries(dato);
  if (!grupos.length) errores.push('no trae ningún grupo');

  const ids = new Map();
  let piezas = 0;
  for (const [gid, g] of grupos) {
    if (!g || typeof g !== 'object') { errores.push(`[${gid}] no es un objeto`); continue; }
    if (typeof g.name !== 'string' || !g.name) avisos.push(`[${gid}] sin "name": la paleta mostrará "${gid}"`);
    if (!Array.isArray(g.objects)) { errores.push(`[${gid}] falta el array "objects"`); continue; }
    if (!g.objects.length) avisos.push(`[${gid}] no tiene piezas`);

    g.objects.forEach((o, i) => {
      const donde = `[${gid}] #${i}${o && o.id ? ` (${o.id})` : ''}`;
      const err = m => errores.push(`${donde}: ${m}`);
      const avisar = m => avisos.push(`${donde}: ${m}`);
      if (!o || typeof o !== 'object') return err('no es un objeto');
      piezas++;

      if (typeof o.id !== 'string' || !o.id) err('falta id');
      else {
        if (!/^[A-Za-z0-9_]+$/.test(o.id)) avisar('id con caracteres fuera de [A-Za-z0-9_]');
        if (ids.has(o.id)) err(`id repetido (ya está en ${ids.get(o.id)})`);
        ids.set(o.id, gid);
      }
      if (typeof o.label !== 'string' || !o.label) err('falta label');
      if (!FORMAS.has(o.shape)) err(`shape "${o.shape}" no existe (${[...FORMAS].join(', ')})`);
      for (const k of ['defaultWidth', 'defaultHeight']) {
        if (typeof o[k] !== 'number' || !Number.isFinite(o[k]) || o[k] < 10 || o[k] > 2000) err(`${k} debe ser un número entre 10 y 2000`);
        else if (o[k] % 10 !== 0) avisar(`${k}=${o[k]} no es múltiplo de 10 (rejilla)`);
      }
      for (const k of ['color', 'strokeColor']) {
        if (typeof o[k] !== 'string' || !o[k]) err(`falta ${k}`);
        else if (/^var\(/i.test(o[k])) avisar(`${k} con var(): no es fiable en atributos SVG`);
        else if (!/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(o[k])
          && !/^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(.+\)$/i.test(o[k])
          && !/^[a-z]+$/i.test(o[k])) {
          avisar(`${k}="${o[k]}" no parece un color CSS válido: la pieza saldría negra / sin borde`);
        }
      }
      if (o.clickable !== undefined && typeof o.clickable !== 'boolean') err('clickable debe ser true/false');
      for (const k of Object.keys(o)) if (!CAMPOS.has(k)) avisar(`campo desconocido "${k}" (se ignora)`);

      if (o.shape === 'path') {
        if (typeof o.svgPath !== 'string' || !o.svgPath.trim()) err('falta svgPath');
        const vb = o.viewBox ?? '0 0 100 100';
        if (!revisarProporcion(o, vb, avisar)) err(`viewBox inválido: "${vb}"`);
        if (o.fillRule && !['nonzero', 'evenodd'].includes(o.fillRule)) err('fillRule debe ser nonzero o evenodd');
      }
      if (o.shape === 'svg') revisarSvg(o, err, avisar);
      if (o.shape === 'image') revisarImagen(o, err, avisar);

      const sobran = { svgPath: 'path', viewBox: 'path', fillRule: 'path', svgMarkup: 'svg', imageSrc: 'image', preserveAspectRatio: 'image' };
      for (const [k, forma] of Object.entries(sobran)) {
        if (o[k] !== undefined && o.shape !== forma) avisar(`"${k}" solo se usa con shape "${forma}"`);
      }
    });
  }
  return { errores, avisos, piezas, grupos: grupos.length };
}

const rutas = process.argv.slice(2);
if (!rutas.length) {
  console.error('Uso: node validar.mjs libreria.json [otra.json …]');
  process.exit(2);
}
let mal = false;
for (const ruta of rutas) {
  const { errores, avisos, piezas, grupos = 0 } = validar(ruta);
  console.log(`\n${ruta}: ${grupos} grupo(s), ${piezas} pieza(s)`);
  for (const e of errores) console.log(`  ✗ ${e}`);
  for (const a of avisos) console.log(`  ! ${a}`);
  if (!errores.length && !avisos.length) console.log('  ✓ todo bien');
  if (errores.length) mal = true;
}
process.exit(mal ? 1 : 0);
