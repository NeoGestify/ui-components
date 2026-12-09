import { describe, expect, it } from 'bun:test';
import { elementAt, pointInElement } from './hitTest';

const el = (id: string, x: number, y: number, w = 40, h = 20, rotation = 0, type = 'T') =>
  ({ id, type, x, y, width: w, height: h, rotation });

describe('pointInElement', () => {
  it('caja sin girar', () => {
    const e = el('a', 0, 0);
    expect(pointInElement(e, 39, 19)).toBe(true);
    expect(pointInElement(e, 41, 10)).toBe(false);
  });

  it('respeta el giro: un 40×20 girado 90° ocupa 20×40', () => {
    const e = el('a', 0, 0, 40, 20, 90); // centro (20, 10)
    expect(pointInElement(e, 20, -8)).toBe(true);   // arriba, fuera de la caja sin girar
    expect(pointInElement(e, 2, 10)).toBe(false);   // a la izquierda, dentro de la caja sin girar
  });

  it('redondo: las esquinas de la caja no cuentan', () => {
    const e = el('a', 0, 0, 40, 40);
    expect(pointInElement(e, 2, 2, true)).toBe(false);
    expect(pointInElement(e, 2, 2, false)).toBe(true);
    expect(pointInElement(e, 20, 1, true)).toBe(true);
  });
});

describe('elementAt', () => {
  it('devuelve el de más arriba (último del array)', () => {
    const els = [el('abajo', 0, 0), el('arriba', 10, 5)];
    expect(elementAt(els, 20, 10)?.id).toBe('arriba');
    expect(elementAt(els, 2, 2)?.id).toBe('abajo');
    expect(elementAt(els, 200, 200)).toBeUndefined();
  });

  it('usa la forma de cada tipo', () => {
    const els = [el('cuadrado', 0, 0, 40, 40, 0, 'Q'), el('redondo', 0, 0, 40, 40, 0, 'R')];
    // En la esquina, el redondo (encima) no está: se ve el cuadrado.
    expect(elementAt(els, 2, 2, t => t === 'R')?.id).toBe('cuadrado');
    expect(elementAt(els, 20, 20, t => t === 'R')?.id).toBe('redondo');
  });
});
