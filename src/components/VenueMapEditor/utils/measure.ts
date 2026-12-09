/**
 * Medidas del plano: restricción de ángulo al trazar paredes y formato de
 * longitudes.
 */

/** Conversión de unidades del lienzo a una unidad legible (p. ej. metros). */
export interface MeasureUnit {
  /** Unidades del lienzo que equivalen a 1 unidad mostrada (p. ej. 50 → 50 px = 1 m). */
  unitsPer: number;
  /** Sufijo mostrado, p. ej. «m». Vacío por defecto. */
  suffix?: string;
  /** Decimales mostrados (por defecto 0 sin sufijo y 2 con sufijo). */
  decimals?: number;
}

/**
 * Proyecta `(px, py)` sobre la dirección más cercana a la de `start→p` entre
 * las múltiplos de `stepDeg` (45° → horizontal, vertical y diagonales). La
 * distancia es la de la proyección, así el extremo sigue al cursor.
 */
export function constrainAngle(
  sx: number, sy: number, px: number, py: number, stepDeg = 45,
): { x: number; y: number } {
  const dx = px - sx, dy = py - sy;
  if (dx === 0 && dy === 0) return { x: px, y: py };
  const step = (stepDeg * Math.PI) / 180;
  const a = Math.round(Math.atan2(dy, dx) / step) * step;
  const ux = Math.cos(a), uy = Math.sin(a);
  const len = Math.max(0, dx * ux + dy * uy);
  // Redondeo para que 0° y 90° den coordenadas exactas (cos(π/2) ≈ 6e-17).
  const clean = (v: number) => Math.round(v * 1e9) / 1e9;
  return { x: clean(sx + ux * len), y: clean(sy + uy * len) };
}

/** Ángulo de `start→end` en grados, de 0 a 359, con 0° a la derecha y en sentido horario (y hacia abajo). */
export function segmentAngle(sx: number, sy: number, ex: number, ey: number): number {
  const deg = (Math.atan2(ey - sy, ex - sx) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360) % 360;
}

/** Longitud en la unidad indicada, con formato local (coma decimal en español). */
export function formatLength(length: number, unit?: MeasureUnit): string {
  const per = unit && unit.unitsPer > 0 ? unit.unitsPer : 1;
  const suffix = unit?.suffix ?? '';
  const decimals = unit?.decimals ?? (suffix ? 2 : 0);
  const value = (length / per).toLocaleString('es', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return suffix ? `${value} ${suffix}` : value;
}
