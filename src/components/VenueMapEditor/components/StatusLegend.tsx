import { memo } from 'react';
import type { LegendEntry } from '../utils/status';
import type { StatusLegendOptions } from '../types';
import { bg, border, text } from '../../../theme/tokens';
import { cn } from '../../../internal/cn';

const POSITION_CLS: Record<NonNullable<StatusLegendOptions['position']>, string> = {
  'top-left': 'top-2 left-2',
  'top-right': 'top-2 right-2',
  'bottom-left': 'bottom-2 left-2',
  'bottom-right': 'bottom-2 right-2',
};

interface StatusLegendProps {
  entries: LegendEntry[];
  position?: StatusLegendOptions['position'];
  counts?: boolean;
  /** Color de los estados sin color propio (conservan el de su tipo). */
  neutralStroke: string;
}

/**
 * Leyenda de estados sobre el lienzo. No intercepta el puntero: el mapa se
 * sigue pudiendo arrastrar por debajo.
 */
function StatusLegendImpl({ entries, position = 'bottom-left', counts = true, neutralStroke }: StatusLegendProps) {
  if (entries.length === 0) return null;
  return (
    <div
      role="list"
      aria-label="Leyenda de estados"
      className={cn(
        'absolute z-10 pointer-events-none flex flex-col gap-1 px-2.5 py-2 rounded-md border shadow-sm text-xs',
        `${bg.surface} ${border.subtle} ${text.muted}`,
        POSITION_CLS[position],
      )}
    >
      {entries.map(e => (
        <div key={e.status} role="listitem" data-vme-status={e.status} className="flex items-center gap-2">
          <span
            aria-hidden
            className="inline-block w-3 h-3 rounded-sm shrink-0 border"
            style={e.color
              ? { background: e.color, borderColor: 'rgb(0 0 0 / 0.15)' }
              : { background: 'transparent', borderColor: neutralStroke }}
          />
          <span className="flex-1">{e.label}</span>
          {counts && <span className={`tabular-nums ${text.faint}`}>{e.count}</span>}
        </div>
      ))}
    </div>
  );
}

export const StatusLegend = memo(StatusLegendImpl);
