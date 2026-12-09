import { memo, useRef, useCallback } from 'react';
import type { RefObject, PointerEvent as ReactPointerEvent } from 'react';
import type { PanZoomState } from '../hooks/usePanZoom';
import type { VenuePalette } from '../theme';
import type { ElementGeom } from '../utils/groupTransform';
import { rotateGroup, scaleGroup, selectionBounds } from '../utils/groupTransform';

type Corner = 'nw' | 'ne' | 'se' | 'sw';

const CORNER_CURSOR: Record<Corner, string> = {
  nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize',
};

interface SelectionOverlayProps {
  /** Elementos seleccionados (dos o más), con su geometría actual. */
  elements: readonly ElementGeom[];
  zoom: number;
  svgRef: RefObject<SVGSVGElement | null>;
  panZoomRef: { current: PanZoomState };
  palette: VenuePalette;
  coarse?: boolean;
  /** Fotograma de un gesto: geometría nueva de cada elemento. */
  onTransform: (next: ElementGeom[]) => void;
  /** Fin del gesto: confirma (una entrada de deshacer). */
  onTransformCommit: (next: ElementGeom[]) => void;
}

/**
 * Recuadro de una selección múltiple: engloba todos los elementos y permite
 * girarlos y escalarlos como una sola pieza. Moverlos no necesita recuadro:
 * basta con arrastrar cualquiera de los seleccionados.
 *
 * Con varios seleccionados, cada elemento deja de mostrar sus propios
 * tiradores (que solo lo transformarían a él) y se muestran estos.
 */
function SelectionOverlayImpl({
  elements, zoom, svgRef, panZoomRef, palette, coarse = false, onTransform, onTransformCommit,
}: SelectionOverlayProps) {
  const b = selectionBounds(elements);
  const cbRef = useRef({ onTransform, onTransformCommit });
  cbRef.current = { onTransform, onTransformCommit };

  const sw = 1.5 / zoom;
  const hs = (coarse ? 10 : 7) / zoom;
  const grab = (coarse ? 22 : 9) / zoom;
  const rotOffset = (coarse ? 34 : 24) / zoom;
  const pad = 6 / zoom;

  const toCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const { panX, panY, zoom: z } = panZoomRef.current;
    return { x: (clientX - rect.left - panX) / z, y: (clientY - rect.top - panY) / z };
  }, [svgRef, panZoomRef]);

  /**
   * Gesto con captura en `window`, una actualización por fotograma. `compute`
   * recibe el punto del lienzo y la tecla Mayús, y devuelve la geometría nueva
   * calculada desde la del inicio del gesto.
   */
  const startGesture = useCallback((
    e: ReactPointerEvent,
    compute: (px: number, py: number, shift: boolean) => ElementGeom[],
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const pointerId = e.pointerId;
    let last: ElementGeom[] | null = null;
    let frame: number | null = null;
    let pending: { x: number; y: number; shift: boolean } | null = null;

    const flush = () => {
      frame = null;
      if (!pending) return;
      const { x, y, shift } = pending;
      pending = null;
      last = compute(x, y, shift);
      cbRef.current.onTransform(last);
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const p = toCanvas(ev.clientX, ev.clientY);
      pending = { x: p.x, y: p.y, shift: ev.shiftKey };
      if (frame === null) frame = requestAnimationFrame(flush);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (frame !== null) { cancelAnimationFrame(frame); flush(); }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (last) cbRef.current.onTransformCommit(last);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [toCanvas]);

  const handleRotateDown = (e: ReactPointerEvent) => {
    const starts = elements.map(el => ({ ...el }));
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const p0 = toCanvas(e.clientX, e.clientY);
    const a0 = Math.atan2(p0.y - cy, p0.x - cx);
    startGesture(e, (px, py, shift) => {
      let delta = ((Math.atan2(py - cy, px - cx) - a0) * 180) / Math.PI;
      // Mayús → pasos de 15°, como al girar un solo elemento.
      if (shift) delta = Math.round(delta / 15) * 15;
      return rotateGroup(starts, cx, cy, delta);
    });
  };

  const handleCornerDown = (e: ReactPointerEvent, corner: Corner) => {
    const starts = elements.map(el => ({ ...el }));
    // El ancla es la esquina opuesta; la escala, la proyección del puntero
    // sobre la diagonal ancla→esquina (así el gesto sigue al cursor aunque
    // la escala sea uniforme).
    const hx = corner === 'ne' || corner === 'se' ? b.x + b.width : b.x;
    const hy = corner === 'sw' || corner === 'se' ? b.y + b.height : b.y;
    const ax = corner === 'ne' || corner === 'se' ? b.x : b.x + b.width;
    const ay = corner === 'sw' || corner === 'se' ? b.y : b.y + b.height;
    const dx = hx - ax, dy = hy - ay;
    const len2 = dx * dx + dy * dy || 1;
    startGesture(e, (px, py) => {
      const s = Math.max(0.01, ((px - ax) * dx + (py - ay) * dy) / len2);
      return scaleGroup(starts, ax, ay, s);
    });
  };

  const corners: { c: Corner; x: number; y: number }[] = [
    { c: 'nw', x: b.x - pad, y: b.y - pad },
    { c: 'ne', x: b.x + b.width + pad, y: b.y - pad },
    { c: 'se', x: b.x + b.width + pad, y: b.y + b.height + pad },
    { c: 'sw', x: b.x - pad, y: b.y + b.height + pad },
  ];
  const topY = b.y - pad;
  const midX = b.x + b.width / 2;

  return (
    <g data-vme-selection="">
      <rect
        x={b.x - pad} y={b.y - pad} width={b.width + pad * 2} height={b.height + pad * 2}
        fill="none" stroke={palette.accent} strokeWidth={sw}
        strokeDasharray={`${5 / zoom},${3 / zoom}`}
        style={{ pointerEvents: 'none' }}
      />
      <line
        x1={midX} y1={topY} x2={midX} y2={topY - rotOffset}
        stroke={palette.accent} strokeWidth={sw}
        style={{ pointerEvents: 'none' }}
      />
      <circle
        data-vme-handle="rotate"
        cx={midX} cy={topY - rotOffset} r={grab}
        fill="transparent" style={{ cursor: 'grab' }}
        onPointerDown={handleRotateDown}
      >
        <title>Girar la selección (Mayús: pasos de 15°)</title>
      </circle>
      <circle
        cx={midX} cy={topY - rotOffset} r={hs * 0.8}
        fill={palette.handleFill} stroke={palette.accent} strokeWidth={sw}
        style={{ pointerEvents: 'none' }}
      />
      {corners.map(({ c, x, y }) => (
        <g key={c}>
          <rect
            data-vme-handle={c}
            x={x - grab} y={y - grab} width={grab * 2} height={grab * 2}
            fill="transparent" style={{ cursor: CORNER_CURSOR[c] }}
            onPointerDown={e => handleCornerDown(e, c)}
          >
            <title>Escalar la selección</title>
          </rect>
          <rect
            x={x - hs} y={y - hs} width={hs * 2} height={hs * 2} rx={1 / zoom}
            fill={palette.handleFill} stroke={palette.accent} strokeWidth={sw}
            style={{ pointerEvents: 'none' }}
          />
        </g>
      ))}
    </g>
  );
}

export const SelectionOverlay = memo(SelectionOverlayImpl);
