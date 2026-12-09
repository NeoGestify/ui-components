/**
 * Orden de capas. Los elementos se pintan en el orden del array de la planta:
 * el último queda encima. Todas las operaciones conservan el orden relativo
 * de los elementos movidos y devuelven el MISMO array si nada cambia (así el
 * historial no registra pasos vacíos).
 */

export type ZOrderOp = 'front' | 'forward' | 'backward' | 'back';

export function reorderElements<T extends { id: string }>(
  elements: readonly T[], ids: ReadonlySet<string>, op: ZOrderOp,
): readonly T[] {
  if (ids.size === 0) return elements;
  const sel = (e: T) => ids.has(e.id);
  let next: T[];

  switch (op) {
    case 'front':
      next = [...elements.filter(e => !sel(e)), ...elements.filter(sel)];
      break;
    case 'back':
      next = [...elements.filter(sel), ...elements.filter(e => !sel(e))];
      break;
    case 'forward':
      // De arriba abajo: cada seleccionado salta al no seleccionado que tiene
      // encima. Un bloque seleccionado contiguo sube entero una posición.
      next = [...elements];
      for (let i = next.length - 2; i >= 0; i--) {
        if (sel(next[i]) && !sel(next[i + 1])) [next[i], next[i + 1]] = [next[i + 1], next[i]];
      }
      break;
    case 'backward':
      next = [...elements];
      for (let i = 1; i < next.length; i++) {
        if (sel(next[i]) && !sel(next[i - 1])) [next[i], next[i - 1]] = [next[i - 1], next[i]];
      }
      break;
  }
  return next.every((e, i) => e === elements[i]) ? elements : next;
}
