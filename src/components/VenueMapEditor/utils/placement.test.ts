import { describe, expect, it } from 'bun:test';
import { PLACE_GAP_MAX, PLACE_GRID_MAX, blockSize, gridBlock, normalizePlaceGrid } from './placement';

describe('normalizePlaceGrid', () => {
  it('redondea y limita cada valor', () => {
    expect(normalizePlaceGrid({ rows: 2.6, cols: 0, gap: -5 })).toEqual({ rows: 3, cols: 1, gap: 0 });
    expect(normalizePlaceGrid({ rows: 999, cols: 999, gap: 9999 }))
      .toEqual({ rows: PLACE_GRID_MAX, cols: PLACE_GRID_MAX, gap: PLACE_GAP_MAX });
  });

  it('valores no numéricos caen al mínimo', () => {
    expect(normalizePlaceGrid({ rows: NaN, cols: Infinity, gap: NaN })).toEqual({ rows: 1, cols: 1, gap: 0 });
  });
});

describe('gridBlock', () => {
  it('1 × 1 es un único elemento centrado en el punto', () => {
    expect(gridBlock(40, 20, { rows: 1, cols: 1, gap: 10 }, 100, 50))
      .toEqual([{ row: 0, col: 0, x: 80, y: 40, width: 40, height: 20 }]);
  });

  it('coloca filas × columnas con la separación pedida, centradas', () => {
    const cells = gridBlock(40, 20, { rows: 2, cols: 3, gap: 10 }, 0, 0);
    expect(cells).toHaveLength(6);
    expect(blockSize(40, 20, { rows: 2, cols: 3, gap: 10 })).toEqual({ width: 140, height: 50 });
    // Esquina superior izquierda y paso entre celdas.
    expect(cells[0]).toMatchObject({ x: -70, y: -25 });
    expect(cells[1].x - cells[0].x).toBe(50);
    expect(cells[3].y - cells[0].y).toBe(30);
    // El bloque queda centrado: la última celda acaba simétrica a la primera.
    const last = cells[5];
    expect(last.x + last.width).toBe(70);
    expect(last.y + last.height).toBe(25);
  });

  it('ordena fila a fila, de izquierda a derecha', () => {
    const cells = gridBlock(10, 10, { rows: 2, cols: 2, gap: 0 }, 0, 0);
    expect(cells.map(c => `${c.row}${c.col}`)).toEqual(['00', '01', '10', '11']);
  });

  it('nunca se pasa del límite', () => {
    expect(gridBlock(1, 1, { rows: 1e6, cols: 1e6, gap: 0 }, 0, 0)).toHaveLength(PLACE_GRID_MAX ** 2);
  });
});
