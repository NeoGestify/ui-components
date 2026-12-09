/**
 * Colocación en bloque: una cuadrícula de `rows × cols` elementos iguales,
 * separados `gap` unidades, centrada en un punto del lienzo.
 */

export interface PlaceGrid {
  rows: number;
  cols: number;
  /** Separación entre elementos (unidades del lienzo). */
  gap: number;
}

export interface BlockCell {
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Límite por eje: 50 × 50 = 2.500 elementos de un clic. */
export const PLACE_GRID_MAX = 50;
export const PLACE_GAP_MAX = 500;
export const DEFAULT_PLACE_GRID: PlaceGrid = { rows: 1, cols: 1, gap: 10 };

const clampInt = (v: number, lo: number, hi: number) =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo;

/** Normaliza un `PlaceGrid` tecleado: enteros dentro de los límites. */
export function normalizePlaceGrid(g: Partial<PlaceGrid>): PlaceGrid {
  return {
    rows: clampInt(g.rows ?? 1, 1, PLACE_GRID_MAX),
    cols: clampInt(g.cols ?? 1, 1, PLACE_GRID_MAX),
    gap: clampInt(g.gap ?? DEFAULT_PLACE_GRID.gap, 0, PLACE_GAP_MAX),
  };
}

/** Tamaño total del bloque. */
export function blockSize(width: number, height: number, grid: PlaceGrid) {
  const { rows, cols, gap } = normalizePlaceGrid(grid);
  return {
    width: cols * width + (cols - 1) * gap,
    height: rows * height + (rows - 1) * gap,
  };
}

/**
 * Celdas del bloque centrado en `(cx, cy)`, fila a fila (de arriba abajo) y,
 * dentro de cada fila, de izquierda a derecha: el orden de numeración natural.
 */
export function gridBlock(
  width: number, height: number, grid: PlaceGrid, cx: number, cy: number,
): BlockCell[] {
  const g = normalizePlaceGrid(grid);
  const size = blockSize(width, height, g);
  const x0 = cx - size.width / 2;
  const y0 = cy - size.height / 2;
  const cells: BlockCell[] = [];
  for (let row = 0; row < g.rows; row++) {
    for (let col = 0; col < g.cols; col++) {
      cells.push({
        row, col,
        x: x0 + col * (width + g.gap),
        y: y0 + row * (height + g.gap),
        width, height,
      });
    }
  }
  return cells;
}
