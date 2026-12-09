import type { VenueMap } from '../types';

/** Búsqueda de elementos por etiqueta o por tipo, en todas las plantas. */

export interface SearchResult {
  id: string;
  floorId: string;
  floorName: string;
  /** Etiqueta del elemento (o la de su tipo si no tiene). */
  label: string;
  typeLabel: string;
}

/** Minúsculas y sin tildes: «Salón» encuentra «salon». */
export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Elementos cuya etiqueta (o, en su defecto, el nombre de su tipo) contiene
 * `query`. Orden: coincidencia exacta, luego los que empiezan por el texto,
 * luego el resto; dentro de cada grupo, por planta y etiqueta (con orden
 * natural: A2 antes que A10).
 */
export function searchElements(
  map: VenueMap,
  typeLabel: (typeId: string) => string,
  query: string,
  limit = 50,
): SearchResult[] {
  const q = normalizeText(query);
  if (!q) return [];
  const floors = [...map.floors].sort((a, b) => a.order - b.order);
  const scored: { r: SearchResult; score: number; floorIdx: number }[] = [];
  floors.forEach((floor, floorIdx) => {
    for (const el of floor.elements) {
      const tl = typeLabel(el.type);
      const own = el.label ? normalizeText(el.label) : '';
      const type = normalizeText(tl);
      let score: number;
      if (own === q) score = 0;
      else if (own.startsWith(q)) score = 1;
      else if (own.includes(q)) score = 2;
      else if (type.includes(q)) score = 3;
      else continue;
      scored.push({
        r: { id: el.id, floorId: floor.id, floorName: floor.name, label: el.label || tl, typeLabel: tl },
        score,
        floorIdx,
      });
    }
  });
  const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  scored.sort((a, b) => a.score - b.score || a.floorIdx - b.floorIdx || collator.compare(a.r.label, b.r.label));
  return scored.slice(0, limit).map(s => s.r);
}

/** Planta que contiene el elemento `id`, si existe. */
export function floorOfElement(map: VenueMap, id: string): string | undefined {
  return map.floors.find(f => f.elements.some(e => e.id === id))?.id;
}
