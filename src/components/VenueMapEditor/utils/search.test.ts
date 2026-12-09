import { describe, expect, it } from 'bun:test';
import type { VenueMap } from '../types';
import { floorOfElement, normalizeText, searchElements } from './search';

const el = (id: string, label?: string, type = 'SILLA') =>
  ({ id, type, x: 0, y: 0, width: 10, height: 10, rotation: 0, label });

const map = {
  id: 'm', name: 'M',
  floors: [
    { id: 'p2', name: 'Terraza', order: 1, area: { shape: 'rect' }, wallNodes: [], walls: [], elements: [el('t1', 'A1'), el('t2', 'Barra', 'BARRA')] },
    { id: 'p1', name: 'Salón', order: 0, area: { shape: 'rect' }, wallNodes: [], walls: [], elements: [el('s10', 'A10'), el('s2', 'A2'), el('s1', 'A1'), el('m', 'Mesa Álvaro', 'MESA'), el('n', undefined, 'MESA')] },
  ],
} as unknown as VenueMap;

const types: Record<string, string> = { SILLA: 'Silla', BARRA: 'Barra', MESA: 'Mesa redonda' };
const tl = (t: string) => types[t] ?? t;
const ids = (q: string) => searchElements(map, tl, q).map(r => r.id);

describe('searchElements', () => {
  it('exacta primero, luego por planta, con orden natural', () => {
    expect(ids('a1')).toEqual(['s1', 't1', 's10']);
    // «Barra» coincide en su etiqueta; «n» solo por el nombre de su tipo, así que va al final.
    expect(ids('a')).toEqual(['s1', 's2', 's10', 't1', 'm', 't2', 'n']);
  });

  it('sin distinguir tildes ni mayúsculas', () => {
    expect(ids('ALVARO')).toEqual(['m']);
  });

  it('por tipo cuando la etiqueta no coincide; sin etiqueta usa la del tipo', () => {
    const r = searchElements(map, tl, 'redonda');
    expect(r.map(x => [x.id, x.label])).toEqual([['m', 'Mesa Álvaro'], ['n', 'Mesa redonda']]);
  });

  it('devuelve la planta de cada resultado y respeta el límite', () => {
    expect(searchElements(map, tl, 'barra')[0]).toMatchObject({ floorId: 'p2', floorName: 'Terraza' });
    expect(searchElements(map, tl, 'a', 2)).toHaveLength(2);
  });

  it('consulta vacía → nada', () => {
    expect(ids('   ')).toEqual([]);
  });
});

describe('utilidades', () => {
  it('normalizeText', () => {
    expect(normalizeText('  Salón Ñu ')).toBe('salon nu');
  });

  it('floorOfElement', () => {
    expect(floorOfElement(map, 't2')).toBe('p2');
    expect(floorOfElement(map, 'nada')).toBeUndefined();
  });
});
