import type { MapElement } from '../types';

/**
 * Numeración automática de una selección: ordena los elementos por filas
 * (según su posición en el plano) y les asigna etiquetas.
 */

export type NumberingScheme = 'rows' | 'sequential';

export interface NumberingOptions {
  /** `rows`: A1, A2… B1, B2… · `sequential`: 1, 2, 3… */
  scheme: NumberingScheme;
  /** Primer número (en `rows`, de cada fila). */
  start: number;
  /** Texto delante del número (solo `sequential`), p. ej. «Mesa ». */
  prefix?: string;
}

type Geom = Pick<MapElement, 'id' | 'x' | 'y' | 'width' | 'height'>;

/** 0 → A, 25 → Z, 26 → AA, 27 → AB… (como las columnas de una hoja de cálculo). */
export function rowLetter(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let s = '';
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/**
 * Agrupa los elementos en filas por la altura de su centro y ordena cada
 * fila de izquierda a derecha. Dos elementos están en la misma fila si sus
 * centros difieren menos de la mitad de la altura típica: así tolera filas
 * algo desalineadas (colocadas a mano) sin mezclar filas vecinas.
 */
export function orderInRows<T extends Geom>(els: readonly T[]): T[][] {
  if (els.length === 0) return [];
  const withC = els.map(e => ({ e, cx: e.x + e.width / 2, cy: e.y + e.height / 2 }));
  const heights = els.map(e => Math.min(e.width, e.height)).sort((a, b) => a - b);
  const tol = Math.max(1, heights[Math.floor(heights.length / 2)] / 2);
  withC.sort((a, b) => a.cy - b.cy || a.cx - b.cx);

  const rows: (typeof withC)[] = [];
  let current: typeof withC = [];
  let rowCy = 0;
  for (const item of withC) {
    if (current.length > 0 && item.cy - rowCy > tol) {
      rows.push(current);
      current = [];
    }
    current.push(item);
    // Media de la fila: la tolerancia se mide contra el centro de la fila,
    // no contra su primer elemento.
    rowCy = current.reduce((s, c) => s + c.cy, 0) / current.length;
  }
  rows.push(current);
  return rows.map(r => r.sort((a, b) => a.cx - b.cx).map(c => c.e));
}

/** Etiqueta nueva de cada elemento, en el orden de lectura (filas). */
export function numberElements<T extends Geom>(els: readonly T[], opts: NumberingOptions): Map<string, string> {
  const start = Number.isFinite(opts.start) ? Math.round(opts.start) : 1;
  const out = new Map<string, string>();
  const rows = orderInRows(els);
  if (opts.scheme === 'rows') {
    rows.forEach((row, r) => row.forEach((e, c) => out.set(e.id, `${rowLetter(r)}${start + c}`)));
  } else {
    let i = start;
    for (const row of rows) for (const e of row) out.set(e.id, `${opts.prefix ?? ''}${i++}`);
  }
  return out;
}
