import type { FloorArea, MapElement } from '../types';
import { boundsOf, containToFloor, elementCorners } from './collision';
import type { ContainmentMode, Rect } from './collision';

/**
 * Transformaciones de una selección de varios elementos como un todo: mover,
 * girar alrededor del centro del grupo y escalar desde una esquina.
 *
 * Todas son puras y parten de la geometría AL EMPEZAR el gesto (`starts`):
 * así un gesto de 60 fotogramas no acumula errores de redondeo.
 */

export type ElementGeom = Pick<MapElement, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation'>;

/** Tamaño mínimo de un elemento al escalar el grupo (igual que al redimensionar uno). */
export const GROUP_MIN_SIZE = 10;

/** Caja que engloba la huella real (con giro) de todos los elementos. */
export function selectionBounds(els: readonly ElementGeom[]): Rect {
  return boundsOf(els.flatMap(e => elementCorners(e.x, e.y, e.width, e.height, e.rotation)));
}

const normalizeAngle = (deg: number) => ((deg % 360) + 360) % 360;

/**
 * Gira cada elemento `delta` grados alrededor de `(cx, cy)`: su centro orbita
 * alrededor del pivote y su propio giro aumenta lo mismo, de modo que el
 * grupo gira como una pieza rígida.
 */
export function rotateGroup(
  starts: readonly ElementGeom[], cx: number, cy: number, delta: number,
): ElementGeom[] {
  const rad = (delta * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return starts.map(e => {
    const ex = e.x + e.width / 2 - cx;
    const ey = e.y + e.height / 2 - cy;
    const nx = cx + ex * cos - ey * sin;
    const ny = cy + ex * sin + ey * cos;
    return {
      ...e,
      x: nx - e.width / 2,
      y: ny - e.height / 2,
      rotation: normalizeAngle(e.rotation + delta),
    };
  });
}

/**
 * Escala el grupo de forma UNIFORME por `s` desde el ancla `(ax, ay)`.
 *
 * Uniforme a propósito: con un factor distinto por eje, un elemento girado
 * (45°, por ejemplo) no puede deformarse sin dejar de ser un rectángulo.
 * Así cada elemento conserva su forma y su giro, y el grupo su disposición.
 * `s` se limita para que ningún elemento baje de `GROUP_MIN_SIZE`.
 */
export function scaleGroup(
  starts: readonly ElementGeom[], ax: number, ay: number, s: number,
): ElementGeom[] {
  const smallest = Math.min(...starts.map(e => Math.min(e.width, e.height)));
  const k = Math.max(s, GROUP_MIN_SIZE / smallest);
  return starts.map(e => {
    const w = e.width * k, h = e.height * k;
    const cx = ax + (e.x + e.width / 2 - ax) * k;
    const cy = ay + (e.y + e.height / 2 - ay) * k;
    return { ...e, x: cx - w / 2, y: cy - h / 2, width: w, height: h };
  });
}

/** Desplaza todos los elementos `(dx, dy)`. */
export function translateGroup(starts: readonly ElementGeom[], dx: number, dy: number): ElementGeom[] {
  return starts.map(e => ({ ...e, x: e.x + dx, y: e.y + dy }));
}

/**
 * Corrección `(dx, dy)` que mete el grupo en el suelo SIN deformarlo: todos
 * los elementos se desplazan lo mismo. Contener cada uno por separado los
 * apilaba contra el borde y rompía la disposición.
 *
 * En cada pasada se toma, por eje, la corrección más grande que pide algún
 * elemento; unas pocas pasadas bastan incluso en suelos poligonales.
 */
export function groupContainment(
  els: readonly ElementGeom[], area: FloorArea, mode: ContainmentMode,
): { dx: number; dy: number } {
  if (mode === 'none' || els.length === 0) return { dx: 0, dy: 0 };
  let tx = 0, ty = 0;
  for (let iter = 0; iter < 6; iter++) {
    let cx = 0, cy = 0;
    for (const e of els) {
      const c = containToFloor(e.x + tx, e.y + ty, e.width, e.height, e.rotation, area, mode);
      const ddx = c.x - (e.x + tx), ddy = c.y - (e.y + ty);
      if (Math.abs(ddx) > Math.abs(cx)) cx = ddx;
      if (Math.abs(ddy) > Math.abs(cy)) cy = ddy;
    }
    if (Math.abs(cx) < 0.01 && Math.abs(cy) < 0.01) break;
    tx += cx;
    ty += cy;
  }
  return { dx: tx, dy: ty };
}

/** Aplica `groupContainment` y devuelve la geometría ya contenida. */
export function containGroup(
  els: readonly ElementGeom[], area: FloorArea, mode: ContainmentMode,
): ElementGeom[] {
  const { dx, dy } = groupContainment(els, area, mode);
  return dx === 0 && dy === 0 ? [...els] : translateGroup(els, dx, dy);
}
