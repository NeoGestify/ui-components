import { describe, expect, it } from 'bun:test';
import { reorderElements } from './zOrder';

const els = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
const order = (ids: string[], op: Parameters<typeof reorderElements>[2]) =>
  reorderElements(els, new Set(ids), op).map(e => e.id).join('');

describe('reorderElements', () => {
  it('al frente / al fondo conservan el orden relativo', () => {
    expect(order(['b', 'd'], 'front')).toBe('acebd');
    expect(order(['b', 'd'], 'back')).toBe('bdace');
  });

  it('adelante / atrás mueven una posición', () => {
    expect(order(['b'], 'forward')).toBe('acbde');
    expect(order(['d'], 'backward')).toBe('abdce');
    expect(order(['b', 'd'], 'forward')).toBe('acbed');
  });

  it('un bloque contiguo se mueve entero', () => {
    expect(order(['b', 'c'], 'forward')).toBe('adbce');
    expect(order(['c', 'd'], 'backward')).toBe('acdbe');
  });

  it('sin cambios devuelve el mismo array', () => {
    expect(reorderElements(els, new Set(['e']), 'front')).toBe(els);
    expect(reorderElements(els, new Set(['e']), 'forward')).toBe(els);
    expect(reorderElements(els, new Set(['a']), 'back')).toBe(els);
    expect(reorderElements(els, new Set(['a', 'b']), 'backward')).toBe(els);
    expect(reorderElements(els, new Set(), 'front')).toBe(els);
  });
});
