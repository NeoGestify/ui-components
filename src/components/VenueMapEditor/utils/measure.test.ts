import { describe, expect, it } from 'bun:test';
import { constrainAngle, formatLength, segmentAngle } from './measure';

describe('constrainAngle', () => {
  it('casi horizontal → horizontal, con la longitud proyectada', () => {
    expect(constrainAngle(0, 0, 100, 8)).toEqual({ x: 100, y: 0 });
  });

  it('casi vertical → vertical', () => {
    expect(constrainAngle(10, 10, 14, -90)).toEqual({ x: 10, y: -90 });
  });

  it('cerca de la diagonal → diagonal exacta', () => {
    const p = constrainAngle(0, 0, 100, 90);
    expect(p.x).toBeCloseTo(p.y, 9);
    // Proyección de (100, 90) sobre la diagonal: longitud 190/√2 → x = y = 95.
    expect(p.x).toBeCloseTo(95, 9);
  });

  it('paso configurable (15°)', () => {
    const p = constrainAngle(0, 0, 100, 29, 15); // ~16° → 15°
    expect(segmentAngle(0, 0, p.x, p.y)).toBe(15);
  });

  it('sin desplazamiento devuelve el mismo punto', () => {
    expect(constrainAngle(5, 5, 5, 5)).toEqual({ x: 5, y: 5 });
  });
});

describe('segmentAngle', () => {
  it('0° a la derecha, 90° hacia abajo (eje y del lienzo)', () => {
    expect(segmentAngle(0, 0, 10, 0)).toBe(0);
    expect(segmentAngle(0, 0, 0, 10)).toBe(90);
    expect(segmentAngle(0, 0, -10, 0)).toBe(180);
    expect(segmentAngle(0, 0, 0, -10)).toBe(270);
  });
});

describe('formatLength', () => {
  it('sin unidad: entero en unidades del lienzo', () => {
    expect(formatLength(123.6)).toBe('124');
  });

  it('con unidad: convierte y usa coma decimal', () => {
    expect(formatLength(160, { unitsPer: 50, suffix: 'm' })).toBe('3,20 m');
    expect(formatLength(160, { unitsPer: 50, suffix: 'm', decimals: 1 })).toBe('3,2 m');
  });

  it('una escala no válida cae a 1', () => {
    expect(formatLength(12, { unitsPer: 0 })).toBe('12');
  });
});
