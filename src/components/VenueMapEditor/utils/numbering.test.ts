import { describe, expect, it } from 'bun:test';
import { numberElements, orderInRows, rowLetter } from './numbering';

const el = (id: string, x: number, y: number, w = 40, h = 40) => ({ id, x, y, width: w, height: h });

describe('rowLetter', () => {
  it('sigue el estilo de columnas de hoja de cálculo', () => {
    expect([0, 1, 25, 26, 27, 51, 52, 701, 702].map(rowLetter))
      .toEqual(['A', 'B', 'Z', 'AA', 'AB', 'AZ', 'BA', 'ZZ', 'AAA']);
  });
});

describe('orderInRows', () => {
  it('agrupa por filas y ordena de izquierda a derecha, sea cual sea el orden de entrada', () => {
    const els = [el('b2', 50, 50), el('a1', 0, 0), el('b1', 0, 50), el('a2', 50, 0)];
    expect(orderInRows(els).map(r => r.map(e => e.id))).toEqual([['a1', 'a2'], ['b1', 'b2']]);
  });

  it('tolera filas algo desalineadas sin mezclarlas', () => {
    const els = [el('a1', 0, 0), el('a2', 50, 12), el('a3', 100, -8), el('b1', 0, 60), el('b2', 50, 68)];
    expect(orderInRows(els).map(r => r.map(e => e.id))).toEqual([['a1', 'a2', 'a3'], ['b1', 'b2']]);
  });

  it('vacío → sin filas', () => {
    expect(orderInRows([])).toEqual([]);
  });
});

describe('numberElements', () => {
  const grid = [el('x', 50, 50), el('y', 0, 0), el('z', 0, 50), el('w', 50, 0)];

  it('por filas: A1, A2, B1, B2', () => {
    const m = numberElements(grid, { scheme: 'rows', start: 1 });
    expect(Object.fromEntries(m)).toEqual({ y: 'A1', w: 'A2', z: 'B1', x: 'B2' });
  });

  it('correlativo con prefijo y número inicial', () => {
    const m = numberElements(grid, { scheme: 'sequential', start: 10, prefix: 'Mesa ' });
    expect(Object.fromEntries(m)).toEqual({ y: 'Mesa 10', w: 'Mesa 11', z: 'Mesa 12', x: 'Mesa 13' });
  });

  it('un inicio no numérico empieza en 1', () => {
    expect(numberElements([el('a', 0, 0)], { scheme: 'rows', start: NaN }).get('a')).toBe('A1');
  });
});
