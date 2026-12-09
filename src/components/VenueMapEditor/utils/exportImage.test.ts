import { describe, expect, it } from 'bun:test';
import type { Floor } from '../types';
import { MAX_PNG_SIDE, exportBounds, exportFileName, pngScale } from './exportImage';

const floor = (extra: Partial<Floor> = {}): Floor => ({
  id: 'f', name: 'F', order: 0,
  area: { shape: 'rect', x: 0, y: 0, width: 400, height: 300 },
  wallNodes: [], walls: [], elements: [],
  ...extra,
});

describe('exportBounds', () => {
  it('el suelo más el margen', () => {
    expect(exportBounds(floor(), 20)).toEqual({ x: -20, y: -20, width: 440, height: 340 });
  });

  it('incluye elementos que sobresalen (con su giro) y paredes con su grosor', () => {
    const b = exportBounds(floor({
      elements: [{ id: 'e', type: 'T', x: 380, y: 0, width: 60, height: 20, rotation: 90 }],
      wallNodes: [{ id: 'a', x: 0, y: -50 }, { id: 'b', x: 100, y: -50 }],
      walls: [{ id: 'w', nodeAId: 'a', nodeBId: 'b', thickness: 10, material: 'brick' }],
    }), 0);
    // Elemento girado: huella 20×60 centrada en (410, 10) → x hasta 420.
    // Pared de grosor 10 entre (0,-50) y (100,-50): x desde -5, y desde -55.
    expect(b.x).toBe(-5);
    expect(b.y).toBe(-55);
    expect(b.x + b.width).toBeCloseTo(420, 9);
    expect(b.y + b.height).toBe(300);
  });

  it('suelo poligonal', () => {
    const b = exportBounds(floor({ area: { shape: 'polygon', points: [[10, 10], [110, 10], [60, 90]] } }), 0);
    expect(b).toEqual({ x: 10, y: 10, width: 100, height: 80 });
  });
});

describe('pngScale', () => {
  it('respeta la escala pedida si cabe', () => {
    expect(pngScale({ x: 0, y: 0, width: 1000, height: 800 }, 2)).toBe(2);
  });

  it('la reduce para no pasar del lado máximo', () => {
    const s = pngScale({ x: 0, y: 0, width: 10000, height: 500 }, 2);
    expect(10000 * s).toBeCloseTo(MAX_PNG_SIDE, 6);
  });

  it('una escala no válida cae a 2', () => {
    expect(pngScale({ x: 0, y: 0, width: 100, height: 100 }, -1)).toBe(2);
  });
});

describe('exportFileName', () => {
  it('mapa y planta', () => {
    expect(exportFileName('Salón', 'Planta 1', 'png')).toBe('Salón - Planta 1.png');
  });

  it('sin planta (mapa de una sola planta)', () => {
    expect(exportFileName('Salón', undefined, 'svg')).toBe('Salón.svg');
  });

  it('quita caracteres no válidos y usa «mapa» si no hay nombre', () => {
    expect(exportFileName('  A/B: "c"  ', 'x|y', 'png')).toBe('A B c - x y.png');
    expect(exportFileName('', undefined, 'json')).toBe('mapa.json');
  });
});
