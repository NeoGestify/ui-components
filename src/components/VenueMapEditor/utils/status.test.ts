import { describe, expect, it } from 'bun:test';
import { buildStatusMap, legendEntries } from './status';
import { VENUE_PALETTES, resolvePalette } from '../theme';

const colors = { occupied: '#f00', reserved: '#ff0', vip: '#a0f' };
const st = (elementId: string, status: string, tooltip?: string) => ({ elementId, status, tooltip });

describe('buildStatusMap', () => {
  it('toma el color de la paleta y deja sin color los estados que no tienen', () => {
    const m = buildStatusMap([st('a', 'occupied', 'Mesa de Ana'), st('b', 'free'), st('c', 'vip')], colors);
    expect(m.get('a')).toEqual({ fill: '#f00', tooltip: 'Mesa de Ana' });
    expect(m.get('b')!.fill).toBeUndefined();
    expect(m.get('c')!.fill).toBe('#a0f');
  });
});

describe('legendEntries', () => {
  const statuses = [st('a', 'vip'), st('b', 'occupied'), st('c', 'free'), st('d', 'occupied'), st('x', 'reserved')];

  it('solo los estados de la planta, incluidos primero y con recuento', () => {
    const e = legendEntries(statuses, new Set(['a', 'b', 'c', 'd']), colors);
    expect(e.map(x => [x.status, x.label, x.count])).toEqual([
      ['free', 'Libre', 1], ['occupied', 'Ocupado', 2], ['vip', 'vip', 1],
    ]);
    expect(e[0].color).toBeUndefined();
  });

  it('etiquetas propias', () => {
    const e = legendEntries(statuses, new Set(['a']), colors, { vip: 'Zona VIP' });
    expect(e).toEqual([{ status: 'vip', label: 'Zona VIP', color: '#a0f', count: 1 }]);
  });

  it('sin estados no hay leyenda', () => {
    expect(legendEntries(undefined, new Set(['a']), colors)).toEqual([]);
  });
});

describe('statusColors en la paleta', () => {
  it('se fusiona clave a clave: se puede cambiar uno o añadir uno propio', () => {
    const p = resolvePalette('light', { light: { statusColors: { occupied: '#000', vip: '#a0f' } } });
    expect(p.statusColors).toEqual({ ...VENUE_PALETTES.light.statusColors, occupied: '#000', vip: '#a0f' });
  });
});
