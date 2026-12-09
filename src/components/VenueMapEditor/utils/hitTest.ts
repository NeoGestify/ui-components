import type { MapElement } from '../types';

type Geom = Pick<MapElement, 'id' | 'type' | 'x' | 'y' | 'width' | 'height' | 'rotation'>;

/**
 * ¿Está `(px, py)` dentro del elemento? Se lleva el punto al marco del
 * elemento (deshaciendo su giro) y se compara con su caja, o con la elipse
 * inscrita si es redondo.
 */
export function pointInElement(el: Geom, px: number, py: number, round = false): boolean {
  const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
  const rad = (-el.rotation * Math.PI) / 180;
  const dx = px - cx, dy = py - cy;
  const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
  const hw = el.width / 2, hh = el.height / 2;
  if (hw <= 0 || hh <= 0) return false;
  if (round) return (lx * lx) / (hw * hw) + (ly * ly) / (hh * hh) <= 1;
  return Math.abs(lx) <= hw && Math.abs(ly) <= hh;
}

/**
 * Elemento visible más arriba bajo el punto (el último del array, que es el
 * que se pinta encima). `isRound` indica qué tipos se dibujan como elipse.
 */
export function elementAt<T extends Geom>(
  elements: readonly T[], px: number, py: number, isRound: (type: string) => boolean = () => false,
): T | undefined {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (pointInElement(el, px, py, isRound(el.type))) return el;
  }
  return undefined;
}
