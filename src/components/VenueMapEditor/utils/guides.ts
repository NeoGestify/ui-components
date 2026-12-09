import type { Rect } from './collision';

/**
 * Guías inteligentes: al arrastrar, los bordes y el centro de lo que se mueve
 * se «pegan» a los bordes y centros de los demás elementos (y del suelo)
 * cuando están cerca, y se dibuja la línea que los une.
 */

export interface Guide {
  /** `x`: línea vertical en `pos`; `y`: línea horizontal. */
  axis: 'x' | 'y';
  pos: number;
  /** Extensión de la línea en el otro eje. */
  from: number;
  to: number;
}

export interface GuideSnap {
  dx: number;
  dy: number;
  guides: Guide[];
}

/** Distancia de enganche, en píxeles de PANTALLA (se divide por el zoom). */
export const GUIDE_SNAP_PX = 6;

const xs = (r: Rect) => [r.x, r.x + r.width / 2, r.x + r.width];
const ys = (r: Rect) => [r.y, r.y + r.height / 2, r.y + r.height];
const EPS = 0.01;

/** Mejor corrección en un eje: la más pequeña por debajo del umbral. */
function bestDelta(moving: number[], targets: readonly number[][], threshold: number): number | null {
  let best: number | null = null;
  for (const tv of targets) {
    for (const t of tv) {
      for (const m of moving) {
        const d = t - m;
        if (Math.abs(d) <= threshold && (best === null || Math.abs(d) < Math.abs(best))) best = d;
      }
    }
  }
  return best;
}

/**
 * Corrección `(dx, dy)` que alinea `moving` con el objetivo más cercano en
 * cada eje (independientes), y las guías a dibujar tras aplicarla: una por
 * cada posición alineada, que abarca lo que se mueve y todos los objetivos
 * alineados en ella.
 */
export function snapToGuides(moving: Rect, targets: readonly Rect[], threshold: number): GuideSnap {
  if (targets.length === 0 || threshold <= 0) return { dx: 0, dy: 0, guides: [] };
  const tX = targets.map(xs), tY = targets.map(ys);
  const dx = bestDelta(xs(moving), tX, threshold) ?? 0;
  const dy = bestDelta(ys(moving), tY, threshold) ?? 0;
  const snapped: Rect = { x: moving.x + dx, y: moving.y + dy, width: moving.width, height: moving.height };

  const guides: Guide[] = [];
  const collect = (axis: 'x' | 'y') => {
    const mv = axis === 'x' ? xs(snapped) : ys(snapped);
    const lines = new Map<number, { from: number; to: number }>();
    targets.forEach((t, i) => {
      const tv = axis === 'x' ? tX[i] : tY[i];
      for (const m of mv) {
        if (!tv.some(v => Math.abs(v - m) < EPS)) continue;
        // Extensión en el otro eje: de lo que se mueve hasta el objetivo.
        const lo = axis === 'x' ? Math.min(snapped.y, t.y) : Math.min(snapped.x, t.x);
        const hi = axis === 'x'
          ? Math.max(snapped.y + snapped.height, t.y + t.height)
          : Math.max(snapped.x + snapped.width, t.x + t.width);
        const key = Math.round(m * 100) / 100;
        const prev = lines.get(key);
        lines.set(key, prev ? { from: Math.min(prev.from, lo), to: Math.max(prev.to, hi) } : { from: lo, to: hi });
      }
    });
    for (const [pos, { from, to }] of lines) guides.push({ axis, pos, from, to });
  };
  // Solo se dibujan guías en los ejes que han enganchado (o ya coincidían).
  if (dx !== 0 || bestDelta(xs(snapped), tX, EPS) !== null) collect('x');
  if (dy !== 0 || bestDelta(ys(snapped), tY, EPS) !== null) collect('y');
  return { dx, dy, guides };
}
