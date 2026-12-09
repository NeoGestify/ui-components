import { elementFootprint } from './collision';
import type { ElementGeom } from './groupTransform';
import { selectionBounds } from './groupTransform';

/**
 * Alinear y distribuir una selección. Trabaja con la HUELLA de cada elemento
 * (su caja con el giro aplicado), que es lo que se ve: alinear a la izquierda
 * dos elementos, uno de ellos girado 45°, deja sus bordes visibles a ras.
 *
 * Solo desplaza (no gira ni redimensiona) y devuelve la posición nueva de los
 * que cambian. Todo queda dentro de la caja de la selección.
 */

export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'middle' | 'bottom';
export type DistributeAxis = 'x' | 'y';

export type Positions = Map<string, { x: number; y: number }>;

export function alignElements(els: readonly ElementGeom[], mode: AlignMode): Positions {
  const out: Positions = new Map();
  if (els.length < 2) return out;
  const b = selectionBounds(els);
  for (const e of els) {
    const f = elementFootprint(e);
    let dx = 0, dy = 0;
    switch (mode) {
      case 'left':    dx = b.x - f.x; break;
      case 'centerX': dx = b.x + b.width / 2 - (f.x + f.width / 2); break;
      case 'right':   dx = b.x + b.width - (f.x + f.width); break;
      case 'top':     dy = b.y - f.y; break;
      case 'middle':  dy = b.y + b.height / 2 - (f.y + f.height / 2); break;
      case 'bottom':  dy = b.y + b.height - (f.y + f.height); break;
    }
    if (Math.abs(dx) > 1e-9 || Math.abs(dy) > 1e-9) out.set(e.id, { x: e.x + dx, y: e.y + dy });
  }
  return out;
}

/**
 * Reparte los elementos a lo largo de un eje con el MISMO hueco entre
 * huellas consecutivas. Los dos extremos no se mueven; el orden es el de su
 * posición en ese eje. Con menos de tres no hay nada que repartir.
 */
export function distributeElements(els: readonly ElementGeom[], axis: DistributeAxis): Positions {
  const out: Positions = new Map();
  if (els.length < 3) return out;
  const items = els.map(e => ({ e, f: elementFootprint(e) }));
  const start = (f: ReturnType<typeof elementFootprint>) => (axis === 'x' ? f.x : f.y);
  const size = (f: ReturnType<typeof elementFootprint>) => (axis === 'x' ? f.width : f.height);
  items.sort((a, b) => start(a.f) + size(a.f) / 2 - (start(b.f) + size(b.f) / 2));

  const first = items[0].f, last = items[items.length - 1].f;
  const span = start(last) + size(last) - start(first);
  const occupied = items.reduce((s, it) => s + size(it.f), 0);
  const gap = (span - occupied) / (items.length - 1);

  let cursor = start(first);
  for (const { e, f } of items) {
    const d = cursor - start(f);
    if (Math.abs(d) > 1e-9) {
      out.set(e.id, axis === 'x' ? { x: e.x + d, y: e.y } : { x: e.x, y: e.y + d });
    }
    cursor += size(f) + gap;
  }
  return out;
}
