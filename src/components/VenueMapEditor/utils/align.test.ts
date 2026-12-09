import { describe, expect, it } from 'bun:test';
import { alignElements, distributeElements } from './align';
import type { ElementGeom } from './groupTransform';
import { elementFootprint } from './collision';

const el = (id: string, x: number, y: number, w = 20, h = 10, rotation = 0): ElementGeom =>
  ({ id, x, y, width: w, height: h, rotation });

/** Aplica las posiciones devueltas y da la huella de cada elemento. */
const apply = (els: ElementGeom[], pos: Map<string, { x: number; y: number }>) =>
  els.map(e => elementFootprint({ ...e, ...(pos.get(e.id) ?? {}) }));

describe('alignElements', () => {
  const g = [el('a', 0, 0), el('b', 50, 30, 40, 20), el('c', 20, 60, 10, 10)];

  it('izquierda / derecha alinean los bordes con la caja de la selección', () => {
    expect(apply(g, alignElements(g, 'left')).map(f => f.x)).toEqual([0, 0, 0]);
    expect(apply(g, alignElements(g, 'right')).map(f => f.x + f.width)).toEqual([90, 90, 90]);
  });

  it('centros horizontales y verticales', () => {
    expect(apply(g, alignElements(g, 'centerX')).map(f => f.x + f.width / 2)).toEqual([45, 45, 45]);
    expect(apply(g, alignElements(g, 'middle')).map(f => f.y + f.height / 2)).toEqual([35, 35, 35]);
  });

  it('arriba / abajo', () => {
    expect(apply(g, alignElements(g, 'top')).map(f => f.y)).toEqual([0, 0, 0]);
    expect(apply(g, alignElements(g, 'bottom')).map(f => f.y + f.height)).toEqual([70, 70, 70]);
  });

  it('usa la huella girada, no la caja sin girar', () => {
    // 40×10 girado 90° ocupa 10×40: su borde visible izquierdo está en x+15.
    const r = [el('a', 0, 0, 10, 10), el('b', 100, 0, 40, 10, 90)];
    const f = apply(r, alignElements(r, 'left'));
    expect(f[1].x).toBeCloseTo(0, 9);
  });

  it('solo devuelve los que se mueven, y no toca el eje contrario', () => {
    const pos = alignElements(g, 'left');
    expect(pos.has('a')).toBe(false);
    expect(pos.get('b')!.y).toBe(30);
  });

  it('con un solo elemento no hace nada', () => {
    expect(alignElements([el('a', 5, 5)], 'left').size).toBe(0);
  });
});

describe('distributeElements', () => {
  it('deja huecos iguales entre huellas y no mueve los extremos', () => {
    const g = [el('a', 0, 0, 10), el('c', 100, 0, 30), el('b', 20, 0, 20)];
    const f = apply(g, distributeElements(g, 'x'));
    const byX = [...f].sort((p, q) => p.x - q.x);
    const gaps = byX.slice(1).map((p, i) => p.x - (byX[i].x + byX[i].width));
    expect(gaps[0]).toBeCloseTo(gaps[1], 9);
    expect(byX[0].x).toBe(0);
    expect(byX[2].x + byX[2].width).toBe(130);
  });

  it('en vertical', () => {
    const g = [el('a', 0, 0), el('b', 0, 15), el('c', 0, 90)];
    const f = apply(g, distributeElements(g, 'y'));
    expect(f[1].y - (f[0].y + f[0].height)).toBeCloseTo(f[2].y - (f[1].y + f[1].height), 9);
  });

  it('con menos de tres no hace nada', () => {
    expect(distributeElements([el('a', 0, 0), el('b', 50, 0)], 'x').size).toBe(0);
  });
});
