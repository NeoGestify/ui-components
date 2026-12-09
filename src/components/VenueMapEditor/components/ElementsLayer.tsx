import { memo } from 'react';
import type { RefObject } from 'react';
import type { MapElement, ElementTypeDef, ToolMode } from '../types';
import type { PanZoomState } from '../hooks/usePanZoom';
import type { VenuePalette } from '../theme';
import { ElementNode } from './ElementNode';
import { isClickable } from '../utils/interaction';

/** Elementos por bloque. Ver `ElementChunk`. */
const CHUNK_SIZE = 128;

/**
 * Alto mínimo EN PANTALLA (px) para pintar la etiqueta de un elemento. Por
 * debajo, la etiqueta (9 px como mínimo) no cabe en el elemento y solo ensucia;
 * además el texto SVG es lo más caro de un mapa grande: Chrome lo vuelve a
 * maquetar entero con cada cambio de escala.
 */
export const LABEL_MIN_SCREEN_PX = 12;

interface SharedProps {
  elementTypeDefs: Map<string, ElementTypeDef>;
  selectedIds: ReadonlySet<string>;
  tool: ToolMode;
  svgRef: RefObject<SVGSVGElement | null>;
  panZoomRef: { current: PanZoomState };
  snapEnabled: boolean;
  gridSize: number;
  palette: VenuePalette;
  coarse: boolean;
  statusMap?: Map<string, { fill?: string; tooltip?: string }>;
  onSelect: (id: string, multi: boolean) => void;
  onMove: (id: string, x: number, y: number) => void;
  onMoveCommit: (id: string, x: number, y: number) => void;
  onResize: (id: string, x: number, y: number, w: number, h: number) => void;
  onResizeCommit: (id: string, x: number, y: number, w: number, h: number) => void;
  onRotate: (id: string, rotation: number) => void;
  onRotateCommit: (id: string, rotation: number) => void;
  onDelete: (id: string) => void;
  onViewerClick?: (id: string) => void;
}

interface ElementsLayerProps extends SharedProps {
  elements: MapElement[];
  /** Zoom real, para los tiradores del elemento seleccionado. */
  zoom: number;
  /**
   * Zoom «asentado» (se actualiza cuando el zoom se detiene): decide qué
   * etiquetas se pintan. No cambia en cada fotograma de un gesto.
   */
  labelZoom: number;
}

interface ElementChunkProps extends SharedProps {
  elements: MapElement[];
  zoom: number;
  labelZoom: number;
}

function ElementChunkImpl({ elements, zoom, labelZoom, ...p }: ElementChunkProps) {
  return (
    <>
      {elements.map(el => {
        const typeDef = p.elementTypeDefs.get(el.type);
        if (!typeDef) return null;
        const status = p.statusMap?.get(el.id);
        const isSelected = p.selectedIds.has(el.id);
        return (
          <ElementNode
            key={el.id}
            element={el}
            typeDef={typeDef}
            isSelected={isSelected}
            tool={p.tool}
            // Solo el seleccionado necesita el zoom (para sus tiradores): al
            // resto se le pasa un valor fijo y `memo` los salta al hacer zoom.
            zoom={isSelected ? zoom : 1}
            showLabel={isSelected || el.height * labelZoom >= LABEL_MIN_SCREEN_PX}
            showHandles={isSelected && p.selectedIds.size === 1}
            svgRef={p.svgRef}
            panZoomRef={p.panZoomRef}
            snapEnabled={p.snapEnabled}
            gridSize={p.gridSize}
            palette={p.palette}
            coarse={p.coarse}
            clickable={isClickable(el, typeDef)}
            statusFill={status?.fill}
            statusTooltip={status?.tooltip}
            onSelect={p.onSelect}
            onMove={p.onMove}
            onMoveCommit={p.onMoveCommit}
            onResize={p.onResize}
            onResizeCommit={p.onResizeCommit}
            onRotate={p.onRotate}
            onRotateCommit={p.onRotateCommit}
            onDelete={p.onDelete}
            onViewerClick={p.onViewerClick}
          />
        );
      })}
    </>
  );
}

/**
 * Un bloque de elementos. Al mover uno, la lista `elements` es nueva entera
 * (estado inmutable) pero solo ese elemento cambia: el bloque compara sus
 * elementos uno a uno y únicamente se re-renderiza el que lo contiene. Sin
 * bloques, cada fotograma de un arrastre recorría los 2.000 `ElementNode`.
 */
const ElementChunk = memo(ElementChunkImpl, (prev, next) => {
  for (const key of Object.keys(next) as (keyof ElementChunkProps)[]) {
    if (key === 'elements') continue;
    if (prev[key] !== next[key]) return false;
  }
  const a = prev.elements, b = next.elements;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
});

/**
 * Los elementos del mapa, en una capa aparte y memoizada.
 *
 * El lienzo se vuelve a renderizar en cada fotograma de pan, zoom, lazo o
 * trazado de pared. Con los elementos dentro, cada uno de esos renders
 * recorría la lista entera —crear el JSX y comparar las props de cada
 * `ElementNode`—: con 2.000 elementos eran ~14 ms por fotograma solo en eso.
 * Como capa memoizada, esos gestos ni la tocan.
 *
 * Los elementos van en bloques de `CHUNK_SIZE` (por índice, para conservar el
 * orden de pintado). Al borrar uno, los que vienen detrás cambian de bloque y
 * se vuelven a montar; es una acción puntual y cuesta lo mismo que cargar.
 */
function ElementsLayerImpl({ elements, zoom, labelZoom, ...shared }: ElementsLayerProps) {
  const chunks: JSX.Element[] = [];
  for (let i = 0; i < elements.length; i += CHUNK_SIZE) {
    const slice = elements.slice(i, i + CHUNK_SIZE);
    // El zoom real solo llega al bloque que tiene algo seleccionado: así, con
    // una selección, hacer zoom no re-renderiza los demás bloques.
    const hasSelected = shared.selectedIds.size > 0 && slice.some(el => shared.selectedIds.has(el.id));
    chunks.push(
      <ElementChunk
        key={i}
        elements={slice}
        zoom={hasSelected ? zoom : 1}
        labelZoom={labelZoom}
        {...shared}
      />,
    );
  }
  return <g className="vme-elements">{chunks}</g>;
}

export const ElementsLayer = memo(ElementsLayerImpl);
