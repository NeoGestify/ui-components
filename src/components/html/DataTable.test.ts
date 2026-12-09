import { describe, expect, test } from 'bun:test';
import { compareValues, compareDirected } from './DataTable';

describe('compareValues', () => {
  test('ordena números por valor y no como texto', () => {
    expect(compareValues(9, 10)).toBeLessThan(0);
  });

  test('ordena texto con números embebidos en orden humano', () => {
    // Con una comparación de cadenas normal, «Artículo 10» iría antes que
    // «Artículo 2», que es justo lo que nadie espera de una tabla.
    expect(compareValues('Artículo 2', 'Artículo 10')).toBeLessThan(0);
  });

  test('ignora acentos y mayúsculas', () => {
    expect(compareValues('ánimo', 'Animo')).toBe(0);
  });

  test('ordena fechas por instante', () => {
    expect(compareValues(new Date('2024-01-01'), new Date('2024-06-01'))).toBeLessThan(0);
  });

  test('los booleanos van falso primero', () => {
    expect(compareValues(false, true)).toBeLessThan(0);
  });

  // Una celda vacía no es «lo más pequeño»: es que no hay dato. Va al final
  // suba o baje el orden, y por eso se compara antes que nada.
  test('los vacíos van al final', () => {
    expect(compareValues(null, 5)).toBeGreaterThan(0);
    expect(compareValues('', 'a')).toBeGreaterThan(0);
    expect(compareValues(5, undefined)).toBeLessThan(0);
    expect(compareValues(null, undefined)).toBe(0);
  });
});

describe('compareDirected', () => {
  const orden = (vals: unknown[], dir: 'asc' | 'desc') => [...vals].sort((a, b) => compareDirected(a, b, dir));

  test('los vacíos van al final también en descendente', () => {
    expect(orden([2, null, 10, '', 1, undefined], 'desc').slice(0, 3)).toEqual([10, 2, 1]);
    expect(orden([2, null, 10, 1], 'asc')).toEqual([1, 2, 10, null]);
  });

  test('descendente invierte texto y fechas', () => {
    expect(orden(['Artículo 2', 'Artículo 10'], 'desc')).toEqual(['Artículo 10', 'Artículo 2']);
    const a = new Date(2020, 0, 1), b = new Date(2021, 0, 1);
    expect(orden([a, b], 'desc')).toEqual([b, a]);
  });
});
