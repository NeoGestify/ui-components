import { describe, expect, it } from 'bun:test';
import type { VenueMap } from '../types';
import {
  MAX_HISTORY,
  initHistory,
  pushState,
  replaceState,
  commitState,
  undoState,
  redoState,
} from './useHistory';

const mapa = (name: string): VenueMap => ({ id: 'm', name, floors: [] });
const renombrar = (name: string) => (m: VenueMap): VenueMap => ({ ...m, name });

describe('historial del mapa', () => {
  it('push apila el presente y vacía el futuro', () => {
    let h = initHistory(mapa('a'));
    h = pushState(h, mapa('b'));
    h = undoState(h);
    expect(h.future).toHaveLength(1);
    h = pushState(h, renombrar('c'));
    expect(h.present.name).toBe('c');
    expect(h.past.map(m => m.name)).toEqual(['a']);
    expect(h.future).toHaveLength(0);
  });

  it('un push que no cambia nada no deja un paso de deshacer vacío', () => {
    const h = initHistory(mapa('a'));
    expect(pushState(h, m => m)).toBe(h);
  });

  it('un arrastre deja UNA entrada: la del mapa previo al gesto', () => {
    let h = initHistory(mapa('a'));
    h = replaceState(h, renombrar('frame1'));
    h = replaceState(h, renombrar('frame2'));
    h = replaceState(h, renombrar('frame3'));
    expect(h.past).toHaveLength(0);
    expect(h.liveBase?.name).toBe('a');
    h = commitState(h, renombrar('final'));
    expect(h.present.name).toBe('final');
    expect(h.past.map(m => m.name)).toEqual(['a']);
    expect(h.liveBase).toBeNull();
    // Deshacer vuelve al principio del gesto, no a un fotograma intermedio.
    expect(undoState(h).present.name).toBe('a');
  });

  it('las actualizaciones funcionales encadenan sobre el último fotograma', () => {
    let h = initHistory({ ...mapa('a'), floors: [] });
    const sufijo = (m: VenueMap): VenueMap => ({ ...m, name: m.name + '+' });
    h = replaceState(h, sufijo);
    h = replaceState(h, sufijo);
    expect(h.present.name).toBe('a++');
  });

  it('un gesto que vuelve al punto de partida no deja entrada', () => {
    const inicial = mapa('a');
    let h = initHistory(inicial);
    h = replaceState(h, renombrar('b'));
    h = commitState(h, () => inicial);
    expect(h.past).toHaveLength(0);
    expect(h.present).toBe(inicial);
  });

  it('deshacer a mitad de un gesto vuelve al mapa previo al gesto', () => {
    let h = initHistory(mapa('a'));
    h = pushState(h, mapa('b'));
    h = replaceState(h, renombrar('b-arrastrando'));
    h = undoState(h);
    expect(h.present.name).toBe('b');
    expect(h.liveBase).toBeNull();
    expect(h.past.map(m => m.name)).toEqual(['a']);
  });

  it('rehacer recupera lo deshecho', () => {
    let h = initHistory(mapa('a'));
    h = pushState(h, mapa('b'));
    h = undoState(h);
    h = redoState(h);
    expect(h.present.name).toBe('b');
    expect(redoState(h)).toBe(h);
  });

  it(`no guarda más de ${MAX_HISTORY} pasos`, () => {
    let h = initHistory(mapa('0'));
    for (let i = 1; i <= MAX_HISTORY + 10; i++) h = pushState(h, mapa(String(i)));
    expect(h.past).toHaveLength(MAX_HISTORY);
    expect(h.past[0].name).toBe('10');
  });
});
