import { describe, expect, it } from 'bun:test';
import { elementsPath, minimapLayout, panToCenter, viewportRect, wallsPath } from './minimap';
import type { Wall } from '../types';

describe('minimapLayout', () => {
  it('conserva la proporción dentro del máximo', () => {
    expect(minimapLayout({ x: 0, y: 0, width: 1000, height: 500 }, 200, 150)).toEqual({ scale: 0.2, width: 200, height: 100 });
    const alto = minimapLayout({ x: 0, y: 0, width: 300, height: 600 }, 200, 150);
    expect(alto.height).toBe(150);
    expect(alto.width).toBe(75);
  });
});

describe('viewportRect / panToCenter', () => {
  it('la vista en coordenadas del lienzo', () => {
    expect(viewportRect({ panX: -100, panY: 50, zoom: 2 }, 800, 600)).toEqual({ x: 50, y: -25, width: 400, height: 300 });
  });

  it('centrar un punto y volver a leerlo', () => {
    const pan = panToCenter(300, 200, 1.5, 800, 600);
    const v = viewportRect({ ...pan, zoom: 1.5 }, 800, 600);
    expect(v.x + v.width / 2).toBeCloseTo(300, 9);
    expect(v.y + v.height / 2).toBeCloseTo(200, 9);
  });
});

describe('trazados', () => {
  it('un rectángulo sin girar es una caja relativa', () => {
    expect(elementsPath([{ x: 10, y: 20, width: 30, height: 40, rotation: 0 }])).toBe('M10 20h30v40h-30z');
  });

  it('girado 90°: las esquinas rotan alrededor del centro', () => {
    // 40×20 en (0,0), centro (20,10): girado ocupa x 10..30, y -10..30.
    const d = elementsPath([{ x: 0, y: 0, width: 40, height: 20, rotation: 90 }]);
    expect(d).toBe('M30 -10L30 30L10 30L10 -10z');
  });

  it('paredes: un segmento por pared con ambos nodos', () => {
    const nodes = [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 100, y: 0 }];
    const walls: Wall[] = [
      { id: 'w', nodeAId: 'a', nodeBId: 'b', thickness: 10, material: 'brick' },
      { id: 'roto', nodeAId: 'a', nodeBId: 'z', thickness: 10, material: 'brick' },
    ];
    expect(wallsPath(nodes, walls)).toBe('M0 0L100 0');
  });
});
