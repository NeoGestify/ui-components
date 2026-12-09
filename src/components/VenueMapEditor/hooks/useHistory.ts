import { useState, useCallback } from 'react';
import type { VenueMap } from '../types';

export const MAX_HISTORY = 50;

export interface HistoryState {
  past: VenueMap[];
  present: VenueMap;
  future: VenueMap[];
  /**
   * Mapa previo al gesto en vivo en curso (arrastre, giro, redimensión), o
   * `null` si no hay ninguno. Vive dentro del estado, no en un ref del
   * componente: así las actualizaciones pueden ser funciones puras y los
   * manejadores no necesitan cerrar sobre el mapa actual.
   */
  liveBase: VenueMap | null;
}

/** Un mapa nuevo o una función que lo calcula a partir del presente. */
export type MapUpdate = VenueMap | ((prev: VenueMap) => VenueMap);

function resolve(update: MapUpdate, prev: VenueMap): VenueMap {
  return typeof update === 'function' ? update(prev) : update;
}

function pushPast(past: VenueMap[], entry: VenueMap): VenueMap[] {
  return [...past.slice(-(MAX_HISTORY - 1)), entry];
}

// ─── Transiciones puras (exportadas para las pruebas) ─────────────────────────

export function initHistory(initial: VenueMap): HistoryState {
  return { past: [], present: initial, future: [], liveBase: null };
}

/**
 * Cambio atómico: apila el presente y vacía el futuro. Si la actualización no
 * cambia nada (devuelve el mismo objeto), el historial queda intacto: un
 * cambio vacío no debe dejar un paso de deshacer que no hace nada.
 */
export function pushState(h: HistoryState, update: MapUpdate): HistoryState {
  const next = resolve(update, h.present);
  if (next === h.present && !h.liveBase) return h;
  return {
    past: pushPast(h.past, h.liveBase ?? h.present),
    present: next,
    future: [],
    liveBase: null,
  };
}

/**
 * Fotograma de un gesto en vivo: cambia el presente sin tocar el historial y
 * recuerda (solo la primera vez) el mapa de antes del gesto.
 */
export function replaceState(h: HistoryState, update: MapUpdate): HistoryState {
  const next = resolve(update, h.present);
  if (next === h.present) return h;
  return { ...h, present: next, liveBase: h.liveBase ?? h.present };
}

/**
 * Cierra un gesto en vivo: apila el mapa de ANTES del gesto —no el último
 * fotograma, que solo distaría unos píxeles— y deja `update` como presente.
 */
export function commitState(h: HistoryState, update: MapUpdate): HistoryState {
  const next = resolve(update, h.present);
  const before = h.liveBase ?? h.present;
  if (next === before) return { ...h, present: next, liveBase: null };
  return {
    past: pushPast(h.past, before),
    present: next,
    future: [],
    liveBase: null,
  };
}

export function undoState(h: HistoryState): HistoryState {
  // Deshacer a mitad de un gesto vuelve al mapa de antes del gesto.
  if (h.liveBase) {
    return { ...h, present: h.liveBase, liveBase: null };
  }
  if (h.past.length === 0) return h;
  return {
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
    liveBase: null,
  };
}

export function redoState(h: HistoryState): HistoryState {
  if (h.future.length === 0) return h;
  return {
    past: pushPast(h.past, h.liveBase ?? h.present),
    present: h.future[0],
    future: h.future.slice(1),
    liveBase: null,
  };
}

// ─── Hook ────────────────────────────────────────────────────────────────────

/**
 * Pila de deshacer/rehacer de instantáneas de `VenueMap`.
 *
 * - `push(update)`   : cambio atómico (vacía la pila de rehacer)
 * - `replace(update)`: fotograma de un gesto en vivo, sin entrada de historial
 * - `commit(update)` : cierra el gesto en vivo con UNA entrada de historial
 * - `undo()` / `redo()`
 *
 * Todas aceptan un mapa o una función `prev => next`. Con la forma de función
 * los manejadores del editor no dependen del mapa actual y conservan su
 * identidad entre renders, que es lo que permite a `ElementNode` (memoizado)
 * no re-renderizarse cuando cambia otro elemento.
 *
 * Todas las funciones devueltas son estables.
 */
export function useHistory(initial: VenueMap) {
  const [history, setHistory] = useState<HistoryState>(() => initHistory(initial));

  const push = useCallback((update: MapUpdate) => setHistory(h => pushState(h, update)), []);
  const replace = useCallback((update: MapUpdate) => setHistory(h => replaceState(h, update)), []);
  const commit = useCallback((update: MapUpdate) => setHistory(h => commitState(h, update)), []);
  const undo = useCallback(() => setHistory(undoState), []);
  const redo = useCallback(() => setHistory(redoState), []);
  /** Empieza un historial nuevo con `map` (un mapa que llega de fuera). */
  const reset = useCallback((map: VenueMap) => setHistory(initHistory(map)), []);

  return {
    map: history.present,
    /** `true` mientras hay un gesto en vivo sin confirmar. */
    isLive: history.liveBase !== null,
    canUndo: history.past.length > 0 || history.liveBase !== null,
    canRedo: history.future.length > 0,
    push,
    replace,
    commit,
    undo,
    redo,
    reset,
  };
}
