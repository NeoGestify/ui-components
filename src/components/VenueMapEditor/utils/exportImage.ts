import type { Floor } from '../types';
import { boundsOf, elementFootprint } from './collision';
import type { Point, Rect } from './collision';

/**
 * Exportar una planta como imagen: límites del dibujo y paso de SVG a PNG.
 */

export interface ExportImageOptions {
  /** Planta a exportar (por defecto, la activa). */
  floorId?: string;
  /** Píxeles por unidad del lienzo en el PNG (por defecto 2). No afecta al SVG. */
  scale?: number;
  /** Pintar el fondo del lienzo (por defecto `true`; `false` = transparente). */
  background?: boolean;
  /** Margen alrededor del dibujo, en unidades del lienzo (por defecto 20). */
  padding?: number;
}

/** Lado máximo del PNG: por encima, los navegadores no crean el `<canvas>`. */
export const MAX_PNG_SIDE = 8192;

/**
 * Caja de todo lo dibujado en la planta: el suelo, la huella de cada elemento
 * (puede sobresalir si la contención no es `full`) y las paredes con su
 * grosor, más un margen.
 */
export function exportBounds(floor: Floor, padding = 20): Rect {
  const pts: Point[] = [];
  const { area } = floor;
  if (area.shape === 'polygon') pts.push(...(area.points ?? []));
  else {
    const x = area.x ?? 0, y = area.y ?? 0;
    pts.push([x, y], [x + (area.width ?? 0), y + (area.height ?? 0)]);
  }
  for (const el of floor.elements) {
    const f = elementFootprint(el);
    pts.push([f.x, f.y], [f.x + f.width, f.y + f.height]);
  }
  const nodes = new Map(floor.wallNodes.map(n => [n.id, n]));
  for (const w of floor.walls) {
    const half = w.thickness / 2;
    for (const id of [w.nodeAId, w.nodeBId]) {
      const n = nodes.get(id);
      if (n) pts.push([n.x - half, n.y - half], [n.x + half, n.y + half]);
    }
  }
  if (pts.length === 0) pts.push([0, 0], [400, 300]);
  const b = boundsOf(pts);
  return { x: b.x - padding, y: b.y - padding, width: b.width + padding * 2, height: b.height + padding * 2 };
}

/**
 * Escala efectiva del PNG: la pedida, reducida si algún lado pasaría de
 * `MAX_PNG_SIDE` píxeles.
 */
export function pngScale(bounds: Rect, scale = 2): number {
  const s = Number.isFinite(scale) && scale > 0 ? scale : 2;
  return Math.min(s, MAX_PNG_SIDE / bounds.width, MAX_PNG_SIDE / bounds.height);
}

/** Rasteriza un SVG (texto) a PNG del tamaño indicado. Solo en el navegador. */
export async function svgToPng(svg: string, width: number, height: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo crear el lienzo para el PNG.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No se pudo generar el PNG.'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Formatos de imagen que se pueden exportar desde la barra. */
export type ImageFormat = 'png' | 'svg';

/**
 * Nombre de archivo para una exportación: «Mapa - Planta.ext», sin caracteres
 * que los sistemas de archivos no admiten. Sin nombre de mapa: «mapa».
 */
export function exportFileName(mapName: string | undefined, floorName: string | undefined, ext: string): string {
  // eslint-disable-next-line no-control-regex
  const clean = (s: string | undefined) => (s ?? '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  const base = [clean(mapName) || 'mapa', clean(floorName)].filter(Boolean).join(' - ');
  return `${base.slice(0, 120)}.${ext}`;
}

/** Descarga un Blob como archivo. Solo en el navegador. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  // Revocar en el acto cancela la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
