import type { MapElement, Wall, WallNode } from '../types';
import type { Rect } from './collision';

/**
 * Geometría del minimapa: escala, rectángulo de la vista y trazados baratos
 * (un único `<path>` para todos los elementos, otro para las paredes).
 */

export interface MinimapLayout {
  /** Píxeles del minimapa por unidad del lienzo. */
  scale: number;
  width: number;
  height: number;
}

/** Cabe `bounds` en `maxW × maxH` píxeles conservando la proporción. */
export function minimapLayout(bounds: Rect, maxW: number, maxH: number): MinimapLayout {
  if (bounds.width <= 0 || bounds.height <= 0) return { scale: 1, width: maxW, height: maxH };
  const scale = Math.min(maxW / bounds.width, maxH / bounds.height);
  return { scale, width: bounds.width * scale, height: bounds.height * scale };
}

/** Zona del lienzo visible con un pan/zoom y un viewport de `vw × vh` px. */
export function viewportRect(pz: { panX: number; panY: number; zoom: number }, vw: number, vh: number): Rect {
  return { x: -pz.panX / pz.zoom, y: -pz.panY / pz.zoom, width: vw / pz.zoom, height: vh / pz.zoom };
}

/** Pan que deja el punto `(x, y)` del lienzo en el centro del viewport. */
export function panToCenter(x: number, y: number, zoom: number, vw: number, vh: number) {
  return { panX: vw / 2 - x * zoom, panY: vh / 2 - y * zoom };
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Todos los elementos (con su giro) como un único trazado de polígonos. */
export function elementsPath(elements: readonly Pick<MapElement, 'x' | 'y' | 'width' | 'height' | 'rotation'>[]): string {
  const parts: string[] = [];
  for (const el of elements) {
    const { x, y, width: w, height: h } = el;
    if (!el.rotation) {
      parts.push(`M${r1(x)} ${r1(y)}h${r1(w)}v${r1(h)}h${r1(-w)}z`);
      continue;
    }
    const cx = x + w / 2, cy = y + h / 2;
    const rad = (el.rotation * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
    const pt = (dx: number, dy: number) => `${r1(cx + dx * c - dy * s)} ${r1(cy + dx * s + dy * c)}`;
    parts.push(`M${pt(-w / 2, -h / 2)}L${pt(w / 2, -h / 2)}L${pt(w / 2, h / 2)}L${pt(-w / 2, h / 2)}z`);
  }
  return parts.join('');
}

/** Las paredes como segmentos (el grosor se aplica con un trazo medio). */
export function wallsPath(nodes: readonly WallNode[], walls: readonly Wall[]): string {
  const byId = new Map(nodes.map(n => [n.id, n]));
  let d = '';
  for (const w of walls) {
    const a = byId.get(w.nodeAId), b = byId.get(w.nodeBId);
    if (a && b) d += `M${r1(a.x)} ${r1(a.y)}L${r1(b.x)} ${r1(b.y)}`;
  }
  return d;
}
