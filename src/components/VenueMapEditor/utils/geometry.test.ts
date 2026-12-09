import { describe, expect, it } from 'bun:test';
import type { FloorArea } from '../types';
import {
  containToFloor,
  elementCorners,
  elementFootprint,
  pointInPolygon,
  nearestPointOnPolygon,
  rectsOverlap,
} from './collision';
import { wallSegmentPath } from './wallGeometry';

const suelo: FloorArea = { shape: 'rect', x: 0, y: 0, width: 100, height: 100 };
const cuadrado: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100]];

const cerca = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('huella de un elemento', () => {
  it('sin giro es su propia caja', () => {
    expect(elementFootprint({ x: 10, y: 20, width: 30, height: 40, rotation: 0 }))
      .toEqual({ x: 10, y: 20, width: 30, height: 40 });
  });

  it('girado 90° intercambia ancho y alto alrededor del centro', () => {
    const f = elementFootprint({ x: 0, y: 0, width: 40, height: 20, rotation: 90 });
    cerca(f.width, 20);
    cerca(f.height, 40);
    cerca(f.x + f.width / 2, 20);
    cerca(f.y + f.height / 2, 10);
  });

  it('girado 45° crece', () => {
    const f = elementFootprint({ x: 0, y: 0, width: 10, height: 10, rotation: 45 });
    cerca(f.width, Math.SQRT2 * 10);
  });

  it('las esquinas conservan el centro', () => {
    const pts = elementCorners(0, 0, 10, 10, 33);
    cerca(pts.reduce((s, p) => s + p[0], 0) / 4, 5);
    cerca(pts.reduce((s, p) => s + p[1], 0) / 4, 5);
  });
});

describe('polígonos', () => {
  it('pointInPolygon', () => {
    expect(pointInPolygon(50, 50, cuadrado)).toBe(true);
    expect(pointInPolygon(150, 50, cuadrado)).toBe(false);
  });

  it('nearestPointOnPolygon proyecta sobre el lado más cercano', () => {
    expect(nearestPointOnPolygon(150, 50, cuadrado)).toEqual([100, 50]);
    expect(nearestPointOnPolygon(-10, -10, cuadrado)).toEqual([0, 0]);
  });

  it('rectsOverlap no cuenta el contacto en el borde', () => {
    expect(rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 5, y: 5, width: 10, height: 10 })).toBe(true);
    expect(rectsOverlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 0, width: 10, height: 10 })).toBe(false);
  });
});

describe('containToFloor', () => {
  it("'none' no toca nada", () => {
    expect(containToFloor(500, 500, 10, 10, 0, suelo, 'none')).toEqual({ x: 500, y: 500 });
  });

  it("'full' mete la caja entera", () => {
    expect(containToFloor(95, -5, 10, 10, 0, suelo, 'full')).toEqual({ x: 90, y: 0 });
  });

  it("'full' tiene en cuenta el giro", () => {
    // 40×10 girado 90° ocupa 10×40: pegado arriba debe bajar hasta que quepa.
    const { x, y } = containToFloor(30, 0, 40, 10, 90, suelo, 'full');
    const f = elementFootprint({ x, y, width: 40, height: 10, rotation: 90 });
    expect(f.y).toBeGreaterThanOrEqual(-1e-9);
  });

  it("'full' centra lo que no cabe", () => {
    const { x } = containToFloor(0, 0, 200, 10, 0, suelo, 'full');
    expect(x).toBe(-50);
  });

  it("'center' deja sobresalir pero no sacar el centro", () => {
    expect(containToFloor(95, 45, 10, 10, 0, suelo, 'center')).toEqual({ x: 95, y: 45 });
    expect(containToFloor(150, 45, 10, 10, 0, suelo, 'center')).toEqual({ x: 95, y: 45 });
  });

  it("'full' en un polígono deja todas las esquinas dentro", () => {
    const poly: FloorArea = { shape: 'polygon', points: cuadrado };
    const { x, y } = containToFloor(95, 95, 10, 10, 0, poly, 'full');
    for (const [px, py] of elementCorners(x, y, 10, 10, 0)) {
      expect(px).toBeLessThanOrEqual(100 + 1e-6);
      expect(py).toBeLessThanOrEqual(100 + 1e-6);
    }
  });
});

describe('wallSegmentPath', () => {
  it('sin vecinas es un rectángulo del grosor de la pared', () => {
    expect(wallSegmentPath(0, 0, 100, 0, 10, null, null))
      .toBe('M 0 5 L 100 5 L 100 -5 L 0 -5 Z');
  });

  it('inglete a 90°: la esquina exterior se prolonga medio grosor', () => {
    // Pared hacia la derecha que en B gira hacia abajo (+y).
    const d = wallSegmentPath(0, 0, 100, 0, 10, null, { x: 0, y: 1 });
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    // lB y rB: (105, 5)/(95, -5) o al revés según el lado; los x se separan 10.
    const [, , lBx, , rBx] = nums;
    expect(Math.abs(lBx - rBx)).toBeCloseTo(10, 6);
  });
});
