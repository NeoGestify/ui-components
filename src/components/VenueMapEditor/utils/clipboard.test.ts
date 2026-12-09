import { describe, expect, it } from 'bun:test';
import type { Floor, MapElement } from '../types';
import { PASTE_OFFSET, copyToClipboard, pasteFromClipboard } from './clipboard';

const el = (id: string, x: number, y: number, extra: Partial<MapElement> = {}): MapElement =>
  ({ id, type: 'silla', x, y, width: 20, height: 20, rotation: 0, ...extra });

const floor = (id: string, w = 400, h = 300): Floor => ({
  id, name: id, area: { shape: 'rect', x: 0, y: 0, width: w, height: h },
  elements: [], walls: [], wallNodes: [],
} as unknown as Floor);

const ids = () => { let n = 0; return () => `n${++n}`; };

describe('portapapeles', () => {
  it('la copia no comparte objetos con el original', () => {
    const src = el('a', 0, 0, { metadata: { precio: 10 } });
    const clip = copyToClipboard('p1', [src]);
    clip.elements[0].metadata!.precio = 99;
    expect(src.metadata!.precio).toBe(10);
  });

  it('en la misma planta, cada pegado se desplaza un paso más', () => {
    const clip = copyToClipboard('p1', [el('a', 50, 50), el('b', 80, 50)]);
    const first = pasteFromClipboard(clip, floor('p1'), 0, ids(), 'full');
    const second = pasteFromClipboard(clip, floor('p1'), 1, ids(), 'full');
    expect(first.map(e => [e.x, e.y])).toEqual([[50 + PASTE_OFFSET, 50 + PASTE_OFFSET], [80 + PASTE_OFFSET, 50 + PASTE_OFFSET]]);
    expect(second[0].x).toBe(50 + 2 * PASTE_OFFSET);
  });

  it('en otra planta, el primer pegado cae en la misma posición', () => {
    const clip = copyToClipboard('p1', [el('a', 50, 50)]);
    const out = pasteFromClipboard(clip, floor('p2'), 0, ids(), 'full');
    expect([out[0].x, out[0].y]).toEqual([50, 50]);
  });

  it('tras cortar, el primer pegado en la misma planta vuelve a su sitio', () => {
    const clip = copyToClipboard('p1', [el('a', 50, 50)], true);
    expect(pasteFromClipboard(clip, floor('p1'), 0, ids(), 'full')[0].x).toBe(50);
    expect(pasteFromClipboard(clip, floor('p1'), 1, ids(), 'full')[0].x).toBe(50 + PASTE_OFFSET);
  });

  it('ids nuevos y conserva tipo, etiqueta y giro', () => {
    const clip = copyToClipboard('p1', [el('a', 0, 0, { label: 'A1', rotation: 45 })]);
    const [p] = pasteFromClipboard(clip, floor('p2'), 0, ids(), 'none');
    expect(p).toMatchObject({ id: 'n1', type: 'silla', label: 'A1', rotation: 45 });
  });

  it('en una planta más pequeña, se contiene como una pieza', () => {
    const clip = copyToClipboard('p1', [el('a', 300, 200), el('b', 350, 200)]);
    const out = pasteFromClipboard(clip, floor('p2', 200, 150), 0, ids(), 'full');
    expect(out[1].x + out[1].width).toBeLessThanOrEqual(200);
    expect(out[1].x - out[0].x).toBe(50);
  });

  it('portapapeles vacío no pega nada', () => {
    expect(pasteFromClipboard(copyToClipboard('p1', []), floor('p1'), 0, ids(), 'full')).toEqual([]);
  });
});
