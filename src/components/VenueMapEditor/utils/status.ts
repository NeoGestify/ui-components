import type { ElementStatus } from '../types';

/**
 * Estados de los elementos en el visor: color de relleno y leyenda.
 */

export const DEFAULT_STATUS_LABELS: Record<string, string> = {
  free: 'Libre',
  occupied: 'Ocupado',
  reserved: 'Reservado',
  disabled: 'No disponible',
};

const BUILT_IN_ORDER = ['free', 'occupied', 'reserved', 'disabled'];

export interface StatusStyle {
  fill?: string;
  tooltip?: string;
}

/** Estilo de cada elemento con estado: color de la paleta y tooltip. */
export function buildStatusMap(
  statuses: readonly ElementStatus[] | undefined,
  colors: Record<string, string>,
): Map<string, StatusStyle> {
  const m = new Map<string, StatusStyle>();
  for (const st of statuses ?? []) m.set(st.elementId, { fill: colors[st.status], tooltip: st.tooltip });
  return m;
}

export interface LegendEntry {
  status: string;
  label: string;
  /** Sin color: el elemento conserva el de su tipo. */
  color?: string;
  count: number;
}

/**
 * Entradas de la leyenda: los estados presentes entre los elementos de
 * `elementIds` (la planta activa), primero los incluidos en su orden y luego
 * los propios por orden de aparición. Un estado propio sin etiqueta muestra
 * su nombre tal cual.
 */
export function legendEntries(
  statuses: readonly ElementStatus[] | undefined,
  elementIds: ReadonlySet<string>,
  colors: Record<string, string>,
  labels: Record<string, string> = {},
): LegendEntry[] {
  const counts = new Map<string, number>();
  for (const st of statuses ?? []) {
    if (!elementIds.has(st.elementId)) continue;
    counts.set(st.status, (counts.get(st.status) ?? 0) + 1);
  }
  const custom = [...counts.keys()].filter(s => !BUILT_IN_ORDER.includes(s));
  return [...BUILT_IN_ORDER.filter(s => counts.has(s)), ...custom].map(status => ({
    status,
    label: labels[status] ?? DEFAULT_STATUS_LABELS[status] ?? status,
    color: colors[status],
    count: counts.get(status)!,
  }));
}
