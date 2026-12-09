import { describe, expect, it } from 'bun:test';
import { normalizeVenueMap, readVenueMapJson, readLibraryJson } from './mapSchema';

const planta = (extra: Record<string, unknown> = {}) => ({
  id: 'f1',
  name: 'Planta 1',
  order: 0,
  area: { shape: 'rect', x: 0, y: 0, width: 600, height: 400 },
  wallNodes: [],
  walls: [],
  elements: [],
  ...extra,
});

describe('readVenueMapJson', () => {
  it('acepta un mapa exportado por el editor sin tocarlo', () => {
    const mapa = {
      id: 'm1',
      name: 'Salón',
      floors: [planta({
        wallNodes: [{ id: 'n1', x: 0, y: 0 }, { id: 'n2', x: 100, y: 0 }],
        walls: [{ id: 'w1', nodeAId: 'n1', nodeBId: 'n2', thickness: 8, material: 'brick' }],
        elements: [{ id: 'e1', type: 'MESA', x: 10, y: 10, width: 40, height: 40, rotation: 90, label: 'A1', clickable: true, locked: true }],
      })],
    };
    const r = readVenueMapJson(JSON.stringify(mapa));
    expect(r.error).toBeUndefined();
    expect(r.warnings).toEqual([]);
    expect(r.value).toEqual(mapa as never);
  });

  it('solo conserva `locked` cuando es true', () => {
    const mapa = { id: 'm', name: 'M', floors: [planta({
      elements: [
        { id: 'a', type: 'T', x: 0, y: 0, width: 10, height: 10, rotation: 0, locked: 'sí' },
        { id: 'b', type: 'T', x: 0, y: 0, width: 10, height: 10, rotation: 0, locked: false },
      ],
    })] };
    const els = readVenueMapJson(JSON.stringify(mapa)).value!.floors[0].elements;
    expect(els.map(e => 'locked' in e)).toEqual([false, false]);
  });

  it('explica el error cuando no es JSON', () => {
    expect(readVenueMapJson('{ no es json').error).toBe('El archivo no es un JSON válido.');
  });

  it('reconoce una librería importada como mapa', () => {
    const r = readVenueMapJson(JSON.stringify({ muebles: { name: 'Muebles', objects: [] } }));
    expect(r.value).toBeUndefined();
    expect(r.error).toContain('librería');
  });

  it('falla si ninguna planta tiene un área válida', () => {
    const r = normalizeVenueMap({ floors: [planta({ area: { shape: 'rect', width: 0, height: 10 } })] });
    expect(r.value).toBeUndefined();
    expect(r.error).toContain('ninguna planta');
  });

  it('rellena lo que falta y descarta lo que no tiene arreglo', () => {
    const r = normalizeVenueMap({
      floors: [
        {
          area: { width: 300, height: 200 },
          elements: [
            { id: 'ok', type: 'SILLA', x: 1, y: 2, width: 10, height: 10 },
            { id: 'sin-ancho', type: 'SILLA', x: 1, y: 2, height: 10 },
            'basura',
          ],
          wallNodes: [{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 'no', y: 0 }],
          walls: [{ id: 'w', nodeAId: 'a', nodeBId: 'b' }],
        },
        { name: 'Sin área' },
      ],
    });
    const mapa = r.value!;
    expect(mapa.name).toBe('Mapa importado');
    expect(mapa.floors).toHaveLength(1);
    const f = mapa.floors[0];
    expect(f.name).toBe('Planta 1');
    expect(f.area).toEqual({ shape: 'rect', x: 0, y: 0, width: 300, height: 200 });
    expect(f.elements).toHaveLength(1);
    expect(f.elements[0].rotation).toBe(0);
    expect(f.wallNodes).toHaveLength(1);
    expect(f.walls).toHaveLength(0);
    expect(r.warnings.join(' ')).toContain('1 planta sin área válida');
    expect(r.warnings.join(' ')).toContain('2 elementos incompletos');
    expect(r.warnings.join(' ')).toContain('1 pared sin extremos válidos');
  });

  it('da id nuevo a los elementos repetidos y conserva sus paredes', () => {
    const r = normalizeVenueMap({
      floors: [planta({
        wallNodes: [{ id: 'x', x: 0, y: 0 }, { id: 'y', x: 50, y: 0 }],
        walls: [{ id: 'w', nodeAId: 'x', nodeBId: 'y', thickness: 8, material: 'concrete' }],
        elements: [
          { id: 'x', type: 'A', x: 0, y: 0, width: 10, height: 10, rotation: 0 },
          { id: 'x', type: 'A', x: 0, y: 0, width: 10, height: 10, rotation: 0 },
        ],
      })],
    });
    const f = r.value!.floors[0];
    const ids = [...f.wallNodes.map(n => n.id), ...f.walls.map(w => w.id), ...f.elements.map(e => e.id), f.id];
    expect(new Set(ids).size).toBe(ids.length);
    expect(f.walls).toHaveLength(1);
    expect(f.walls[0].nodeAId).toBe('x');
  });

  it('acepta polígonos y descarta los de menos de 3 puntos', () => {
    const ok = normalizeVenueMap({ floors: [planta({ area: { shape: 'polygon', points: [[0, 0], [10, 0], [0, 10]] } })] });
    expect(ok.value?.floors[0].area.points).toHaveLength(3);
    const mal = normalizeVenueMap({ floors: [planta({ area: { shape: 'polygon', points: [[0, 0], [10, 0]] } })] });
    expect(mal.error).toBeDefined();
  });
});

describe('readLibraryJson', () => {
  it('completa las piezas y descarta las que no tienen id', () => {
    const r = readLibraryJson(JSON.stringify({
      g: { objects: [{ id: 'MESA', shape: 'circle' }, { label: 'sin id' }] },
    }));
    expect(r.value?.g.name).toBe('g');
    expect(r.value?.g.objects).toHaveLength(1);
    const mesa = r.value!.g.objects[0];
    expect(mesa.shape).toBe('circle');
    expect(mesa.label).toBe('MESA');
    expect(mesa.defaultWidth).toBeGreaterThan(0);
    expect(r.warnings[0]).toContain('1 pieza sin id');
  });

  it('rechaza un grupo sin lista de piezas', () => {
    expect(readLibraryJson(JSON.stringify({ g: { name: 'G' } })).error).toContain('objects');
  });
});
