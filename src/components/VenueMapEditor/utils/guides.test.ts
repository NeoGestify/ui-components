import { describe, expect, it } from 'bun:test';
import { snapToGuides } from './guides';

const r = (x: number, y: number, width = 20, height = 20) => ({ x, y, width, height });

describe('snapToGuides', () => {
  it('engancha el borde izquierdo al de otro elemento cercano', () => {
    const s = snapToGuides(r(103, 200), [r(100, 0, 80)], 6);
    expect(s.dx).toBe(-3);
    expect(s.dy).toBe(0);
    expect(s.guides).toEqual([{ axis: 'x', pos: 100, from: 0, to: 220 }]);
  });

  it('con el mismo ancho coinciden bordes y centro: tres guías', () => {
    const s = snapToGuides(r(103, 200), [r(100, 0)], 6);
    expect(s.guides.map(g => g.pos)).toEqual([100, 110, 120]);
  });

  it('engancha centros y elige la corrección más pequeña', () => {
    // centro movido 115; centro objetivo 110 (d=-5); borde derecho objetivo 120 vs derecho movido 125 (d=-5);
    // borde izquierdo objetivo 100 vs izquierdo movido 105 (d=-5)… con otro objetivo a d=+2 gana ese.
    const s = snapToGuides(r(105, 300), [r(100, 0), r(87, 100, 40, 10)], 6);
    expect(s.dx).toBe(2);
  });

  it('ejes independientes: puede enganchar en x y en y a objetivos distintos', () => {
    const s = snapToGuides(r(52, 98), [r(50, 0, 60), r(300, 100, 20, 60)], 6);
    expect([s.dx, s.dy]).toEqual([-2, 2]);
    expect(s.guides.map(g => g.axis).sort()).toEqual(['x', 'y']);
  });

  it('fuera del umbral no hace nada', () => {
    expect(snapToGuides(r(110, 200), [r(100, 0, 0.5, 0.5)], 6)).toEqual({ dx: 0, dy: 0, guides: [] });
  });

  it('une en una sola guía todos los objetivos alineados en la misma posición', () => {
    const s = snapToGuides(r(101, 100), [r(100, 0, 50), r(100, 400, 80)], 6);
    expect(s.guides).toEqual([{ axis: 'x', pos: 100, from: 0, to: 420 }]);
  });

  it('sin objetivos no hace nada', () => {
    expect(snapToGuides(r(0, 0), [], 6)).toEqual({ dx: 0, dy: 0, guides: [] });
  });
});
