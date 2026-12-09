import { useMemo } from 'react';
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
  return (
    <div className="rounded border dark:border-gray-700 overflow-hidden">
      <VenueMapViewer
        height="360px"
        initialMap={mapa}
        domainConfigs={[config]}
        elementStatus={estados}
        palette={palette}
        statusLegend={{ labels: { vip: 'Zona VIP' } }}
      />
    </div>
  );
}
