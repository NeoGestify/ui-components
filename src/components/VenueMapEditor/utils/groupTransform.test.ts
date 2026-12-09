import { describe, expect, it } from 'bun:test';
import type { FloorArea } from '../types';
import {
  GROUP_MIN_SIZE,
  containGroup,
  groupContainment,
  rotateGroup,
  scaleGroup,
  selectionBounds,
  translateGroup,
} from './groupTransform';
import type { ElementGeom } from './groupTransform';
import { elementFootprint } from './collision';

const el = (id: string, x: number, y: number, w = 20, h = 10, rotation = 0): ElementGeom =>
  ({ id, x, y, width: w, height: h, rotation });

const cerca = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);
const centro = (e: ElementGeom) => [e.x + e.width / 2, e.y + e.height / 2];
const suelo: FloorArea = { shape: 'rect', x: 0, y: 0, width: 200, height: 100 };

describe('selectionBounds', () => {
  it('engloba la huella de todos, con giro', () => {
    const b = selectionBounds([el('a', 0, 0), el('b', 50, 40)]);
    expect(b).toEqual({ x: 0, y: 0, width: 70, height: 50 });
    // Un 20×10 girado 90° ocupa 10×20 alrededor de su centro (10, 5).
    const r = selectionBounds([el('a', 0, 0, 20, 10, 90)]);
    cerca(r.x, 5); cerca(r.y, -5); cerca(r.width, 10); cerca(r.height, 20);
  });
});

describe('rotateGroup', () => {
  it('gira como pieza rígida: distancias entre centros intactas', () => {
    const g = [el('a', 0, 0), el('b', 60, 30)];
    const out = rotateGroup(g, 40, 20, 90);
    const [ax, ay] = centro(out[0]), [bx, by] = centro(out[1]);
    cerca(Math.hypot(bx - ax, by - ay), Math.hypot(60, 30));
    expect(out.map(e => e.rotation)).toEqual([90, 90]);
  });

  it('90° alrededor del pivote lleva (x, y) a (-y, x) relativo', () => {
    const [a] = rotateGroup([el('a', 10, -5)], 0, 0, 90); // centro (20, 0)
    const [cx, cy] = centro(a);
    cerca(cx, 0); cerca(cy, 20);
  });

  it('normaliza el giro a [0, 360)', () => {
    expect(rotateGroup([el('a', 0, 0, 20, 10, 350)], 0, 0, 20)[0].rotation).toBeCloseTo(10, 9);
    expect(rotateGroup([el('a', 0, 0, 20, 10, 10)], 0, 0, -20)[0].rotation).toBeCloseTo(350, 9);
  });

  it('girar 0° no mueve nada', () => {
    const g = [el('a', 3, 4), el('b', 30, 8, 10, 10, 45)];
    const out = rotateGroup(g, 17, 9, 0);
    out.forEach((e, i) => { cerca(e.x, g[i].x); cerca(e.y, g[i].y); });
  });
});

describe('scaleGroup', () => {
  it('escala uniforme desde el ancla: tamaños y distancias por el mismo factor', () => {
    const out = scaleGroup([el('a', 0, 0), el('b', 40, 20)], 0, 0, 2);
    expect(out[0]).toEqual(el('a', 0, 0, 40, 20));
    expect(out[1]).toEqual(el('b', 80, 40, 40, 20));
  });

  it('conserva el giro de cada elemento', () => {
    expect(scaleGroup([el('a', 0, 0, 20, 10, 45)], 0, 0, 1.5)[0].rotation).toBe(45);
  });

  it(`no deja ningún elemento por debajo de ${GROUP_MIN_SIZE}`, () => {
    const out = scaleGroup([el('a', 0, 0, 40, 20), el('b', 50, 0, 100, 100)], 0, 0, 0.01);
    expect(Math.min(...out.map(e => Math.min(e.width, e.height)))).toBeCloseTo(GROUP_MIN_SIZE, 9);
    // La proporción entre elementos se mantiene.
    expect(out[1].width / out[0].width).toBeCloseTo(2.5, 9);
  });
});

describe('contención del grupo', () => {
  it('desplaza todo el grupo lo mismo y no lo deforma', () => {
    const g = translateGroup([el('a', 150, 10), el('b', 175, 40)], 30, 0); // b se sale 25 por la derecha
    const out = containGroup(g, suelo, 'full');
    expect(out[1].x + out[1].width).toBeCloseTo(200, 9);
    // La separación entre ellos sigue siendo 25.
    expect(out[1].x - out[0].x).toBeCloseTo(25, 9);
  });

  it('dentro del suelo no corrige nada', () => {
    expect(groupContainment([el('a', 10, 10), el('b', 50, 50)], suelo, 'full')).toEqual({ dx: 0, dy: 0 });
  });

  it("'none' no corrige", () => {
    expect(groupContainment([el('a', -50, -50)], suelo, 'none')).toEqual({ dx: 0, dy: 0 });
  });

  it('tiene en cuenta el giro tras rotar el grupo', () => {
    const rot = rotateGroup([el('a', 0, 0, 60, 10), el('b', 0, 20, 60, 10)], 30, 15, 90);
    const out = containGroup(rot, suelo, 'full');
    for (const e of out) {
      const f = elementFootprint(e);
      expect(f.y).toBeGreaterThanOrEqual(-1e-6);
      expect(f.x).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('funciona en un suelo poligonal', () => {
    const poly: FloorArea = { shape: 'polygon', points: [[0, 0], [200, 0], [200, 100], [0, 100]] };
    const out = containGroup([el('a', 190, 50), el('b', 195, 80)], poly, 'full');
    for (const e of out) expect(e.x + e.width).toBeLessThanOrEqual(200 + 1e-6);
    expect(out[1].x - out[0].x).toBeCloseTo(5, 9);
  });
});
