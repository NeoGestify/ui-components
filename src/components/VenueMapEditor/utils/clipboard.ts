import type { Floor, MapElement } from '../types';
import type { ContainmentMode } from './collision';
import { containGroup } from './groupTransform';

/**
 * Portapapeles interno del editor (Ctrl+C / Ctrl+X / Ctrl+V). Guarda copias
 * de los elementos y la planta de origen, para pegar en la misma planta o en
 * otra.
 */
export interface ElementClipboard {
  sourceFloorId: string;
  elements: MapElement[];
  /** Viene de cortar: los originales ya no están, el primer pegado no se desplaza. */
  cut?: boolean;
}

/** Desplazamiento entre pegados sucesivos, para que no caigan uno encima de otro. */
export const PASTE_OFFSET = 20;

const cloneElement = (el: MapElement): MapElement => ({
  ...el,
  metadata: el.metadata ? { ...el.metadata } : undefined,
});

export function copyToClipboard(
  sourceFloorId: string, elements: readonly MapElement[], cut = false,
): ElementClipboard {
  return { sourceFloorId, elements: elements.map(cloneElement), cut };
}

/**
 * Elementos que produce el pegado número `nth` (desde 0) en `floor`.
 *
 * En la planta de origen el primer pegado ya se desplaza (encima del original
 * no se vería), salvo si se cortó: entonces vuelve a su sitio. En otra planta
 * el primero cae en la misma posición, que es lo útil para replicar una
 * disposición entre plantas. Cada pegado siguiente se
 * desplaza `PASTE_OFFSET` más. El conjunto se contiene en el suelo como una
 * pieza, sin deformarse.
 */
export function pasteFromClipboard(
  clip: ElementClipboard,
  floor: Floor,
  nth: number,
  makeId: () => string,
  containment: ContainmentMode,
): MapElement[] {
  if (clip.elements.length === 0) return [];
  const steps = nth + (floor.id === clip.sourceFloorId && !clip.cut ? 1 : 0);
  const d = steps * PASTE_OFFSET;
  const moved = clip.elements.map(el => ({ ...cloneElement(el), id: makeId(), x: el.x + d, y: el.y + d }));
  const contained = containGroup(moved, floor.area, containment);
  return moved.map((el, i) => ({ ...el, x: contained[i].x, y: contained[i].y }));
}
