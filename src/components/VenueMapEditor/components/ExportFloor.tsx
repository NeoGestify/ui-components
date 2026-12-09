import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { CSSProperties } from 'react';
import type { ElementTypeDef, Floor } from '../types';
import type { VenuePalette } from '../theme';
import type { PanZoomState } from '../hooks/usePanZoom';
import type { Rect } from '../utils/collision';
import type { StatusStyle } from '../utils/status';
import { Artboard } from './Artboard';
import { WallLayer } from './WallLayer';
import { ElementsLayer } from './ElementsLayer';

interface ExportFloorProps {
  floor: Floor;
  typeDefs: Map<string, ElementTypeDef>;
  palette: VenuePalette;
  statusMap?: Map<string, StatusStyle>;
  bounds: Rect;
  background: boolean;
  /** Escala de salida: decide qué etiquetas caben (como el zoom en pantalla). */
  labelScale: number;
  /** Tamaño en píxeles del `<svg>` (por defecto, el de `bounds`). */
  pixelWidth?: number;
  pixelHeight?: number;
}

const noop = () => undefined;
const NO_SELECTION: ReadonlySet<string> = new Set();
const fakeSvgRef = { current: null };
const fakePanZoom: { current: PanZoomState } = { current: { panX: 0, panY: 0, zoom: 1 } };

/**
 * La planta tal como se ve, pero sin nada de la edición (selección,
 * tiradores, cuadrícula, guías): se reutilizan las mismas capas que el lienzo
 * para que la imagen sea idéntica.
 */
function ExportFloor({
  floor, typeDefs, palette, statusMap, bounds, background, labelScale, pixelWidth, pixelHeight,
}: ExportFloorProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
      width={pixelWidth ?? bounds.width}
      height={pixelHeight ?? bounds.height}
      fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    >
      {background && (
        <rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill={palette.canvasBg} />
      )}
      <g style={{ '--vme-zoom': 1 } as CSSProperties}>
        <Artboard
          area={floor.area}
          onResize={noop}
          svgRef={fakeSvgRef}
          panZoomRef={fakePanZoom}
          zoom={1}
          palette={palette}
          uid="vmeexport"
          readOnly
        />
        <WallLayer nodes={floor.wallNodes} walls={floor.walls} zoom={1} tool="PAN" palette={palette} />
        <ElementsLayer
          elements={floor.elements}
          elementTypeDefs={typeDefs}
          selectedIds={NO_SELECTION}
          tool="PAN"
          svgRef={fakeSvgRef}
          panZoomRef={fakePanZoom}
          snapEnabled={false}
          gridSize={20}
          palette={palette}
          coarse={false}
          statusMap={statusMap}
          onSelect={noop}
          onMove={noop}
          onMoveCommit={noop}
          onResize={noop}
          onResizeCommit={noop}
          onRotate={noop}
          onRotateCommit={noop}
          onDelete={noop}
          zoom={1}
          labelZoom={labelScale}
        />
      </g>
    </svg>
  );
}

/**
 * SVG independiente (texto) de una planta. Se dibuja con React en un nodo
 * suelto, de forma síncrona, y se serializa. Solo en el navegador.
 */
export function renderFloorSvg(props: ExportFloorProps): string {
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<ExportFloor {...props} />));
    const svg = host.querySelector('svg');
    if (!svg) throw new Error('No se pudo dibujar la planta.');
    return new XMLSerializer().serializeToString(svg);
  } finally {
    root.unmount();
  }
}
