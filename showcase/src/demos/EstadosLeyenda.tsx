import { useMemo, useState } from 'react';
import { VenueMapViewer } from 'neogestify-ui-components';
import type { DomainConfig, ElementStatus, VenuePaletteOverride } from 'neogestify-ui-components';
import { mapaDePrueba } from './ContadorRenders';

const config: DomainConfig = {
  id: 'estados-demo',
  name: 'Estados',
  elementTypes: [
    { id: 'SILLA', label: 'Silla', shape: 'rect', defaultWidth: 40, defaultHeight: 40, color: '#e5e7eb', strokeColor: '#6b7280' },
  ],
};

// Un estado propio («vip») con su color en la paleta, por tema.
const palette: VenuePaletteOverride = {
  light: { statusColors: { vip: '#d8b4fe' } },
  dark: { statusColors: { vip: '#7e22ce' } },
};

const CICLO = ['free', 'occupied', 'occupied', 'reserved', 'free', 'disabled', 'free', 'free', 'vip', 'occupied'];

/** Visor con estados de ejemplo y su leyenda. */
export function EstadosLeyenda() {
  const mapa = useMemo(() => mapaDePrueba('SILLA', 8, 16), []);
  const estados = useMemo<ElementStatus[]>(
    () => mapa.floors[0].elements.map((el, i) => ({
      elementId: el.id,
      status: CICLO[(i * 7) % CICLO.length],
      tooltip: `${el.label}: ${CICLO[(i * 7) % CICLO.length]}`,
    })),
    [mapa],
  );
  const [foco, setFoco] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
    <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
      Ir a asiento (<code>focusElementId</code>):
      <select
        aria-label="Ir a asiento"
        className="border rounded px-2 py-1 text-sm dark:bg-gray-700 dark:border-gray-600"
        value={foco ?? ''}
        onChange={e => setFoco(e.target.value || null)}
      >
        <option value="">—</option>
        {['silla-0-0', 'silla-3-7', 'silla-7-15'].map(id => {
          const el = mapa.floors[0].elements.find(x => x.id === id)!;
          return <option key={id} value={id}>{el.label}</option>;
        })}
      </select>
      <span data-demo-hover="" className="ml-auto">
        {encima ? <>Encima de: <strong>{encima}</strong></> : 'Pasa el ratón por un asiento (onElementHover)'}
      </span>
    </label>
    <div className="rounded border dark:border-gray-700 overflow-hidden">
      <VenueMapViewer
        focusElementId={foco}
        onElementHover={el => setEncima(el ? `${el.label} · ${estados.find(s => s.elementId === el.id)?.status ?? '—'}` : null)}
        searchable
        height="360px"
        initialMap={mapa}
        domainConfigs={[config]}
        elementStatus={estados}
        palette={palette}
        statusLegend={{ labels: { vip: 'Zona VIP' } }}
      />
    </div>
    </div>
  );
}
