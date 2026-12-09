import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { Floor, MinimapOptions } from '../types';
import type { VenuePalette } from '../theme';
import type { PanZoomState } from '../hooks/usePanZoom';
import { exportBounds } from '../utils/exportImage';
import { elementsPath, minimapLayout, panToCenter, viewportRect, wallsPath } from '../utils/minimap';
import { IconMinimap } from '../../icons';
import { bg, border, focusVisibleRing, text, textHover, bgHover } from '../../../theme/tokens';
import { motion } from '../../../theme/motion';
import { cn } from '../../../internal/cn';

const POSITION_CLS: Record<NonNullable<MinimapOptions['position']>, string> = {
  'top-left': 'top-2 left-2 items-start',
  'top-right': 'top-2 right-2 items-end',
  'bottom-left': 'bottom-2 left-2 items-start',
  'bottom-right': 'bottom-2 right-2 items-end',
};

/** Fracción de la vista que se desplaza con cada flecha. */
const KEY_STEP = 0.25;

interface SceneProps {
  floor: Floor;
  palette: VenuePalette;
}

/**
 * La planta en miniatura: suelo, paredes y todos los elementos en un único
 * `<path>`. Memoizado: no se repinta al mover la vista, solo al cambiar la
 * planta.
 */
const MinimapScene = memo(function MinimapScene({ floor, palette }: SceneProps) {
  const { area } = floor;
  const els = useMemo(() => elementsPath(floor.elements), [floor.elements]);
  const walls = useMemo(() => wallsPath(floor.wallNodes, floor.walls), [floor.wallNodes, floor.walls]);
  return (
    <>
      {area.shape === 'polygon'
        ? <polygon points={(area.points ?? []).map(p => p.join(',')).join(' ')} fill={palette.artboardFill} stroke={palette.artboardStroke} vectorEffect="non-scaling-stroke" />
        : <rect x={area.x ?? 0} y={area.y ?? 0} width={area.width ?? 0} height={area.height ?? 0} fill={palette.artboardFill} stroke={palette.artboardStroke} vectorEffect="non-scaling-stroke" />}
      {walls && <path d={walls} stroke={palette.wallFill} strokeWidth={2} vectorEffect="non-scaling-stroke" fill="none" />}
      {els && <path d={els} fill={palette.label} fillOpacity={0.5} />}
    </>
  );
});

interface MinimapProps {
  floor: Floor;
  palette: VenuePalette;
  panZoom: PanZoomState;
  /** El lienzo: su tamaño es el de la vista. */
  svgRef: RefObject<SVGSVGElement | null>;
  /** Mueve la vista (el zoom no cambia). */
  onPan: (panX: number, panY: number) => void;
  /** Empieza o termina un arrastre (el lienzo lo trata como un pan). */
  onDragChange?: (dragging: boolean) => void;
  options: MinimapOptions;
}

/**
 * Vista general de la planta con el rectángulo de lo que se ve. Clic o
 * arrastre para mover la vista; flechas con el foco en él. Se puede plegar.
 */
function MinimapImpl({ floor, palette, panZoom, svgRef, onPan, onDragChange, options }: MinimapProps) {
  const { position = 'bottom-right', width = 180, height = 130 } = options;
  const [open, setOpen] = useState(!options.collapsed);
  const [view, setView] = useState({ w: 0, h: 0 });

  // Tamaño del lienzo (la vista): cambia con el contenedor y los paneles.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const read = () => { const r = el.getBoundingClientRect(); setView({ w: r.width, h: r.height }); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [svgRef]);

  const bounds = useMemo(() => exportBounds(floor, 20), [floor]);
  const layout = minimapLayout(bounds, width, height);
  const vp = viewportRect(panZoom, view.w, view.h);

  const mapRef = useRef<SVGSVGElement>(null);
  const centerAt = useCallback((clientX: number, clientY: number) => {
    const r = mapRef.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    const x = bounds.x + ((clientX - r.left) / r.width) * bounds.width;
    const y = bounds.y + ((clientY - r.top) / r.height) * bounds.height;
    const p = panToCenter(x, y, panZoom.zoom, view.w, view.h);
    onPan(p.panX, p.panY);
  }, [bounds, panZoom.zoom, view.w, view.h, onPan]);

  // Arrastre: puntero que empezó en el minimapa. La captura es para seguir
  // recibiendo el movimiento fuera de él; si el navegador la rechaza (puntero
  // ya liberado), el arrastre sigue funcionando dentro.
  const dragPointer = useRef<number | null>(null);
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    dragPointer.current = e.pointerId;
    onDragChange?.(true);
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    centerAt(e.clientX, e.clientY);
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragPointer.current === e.pointerId) centerAt(e.clientX, e.clientY);
  };
  const endDrag = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragPointer.current !== e.pointerId) return;
    dragPointer.current = null;
    onDragChange?.(false);
  };
  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    };
    const k = d[e.key];
    if (!k) return;
    e.preventDefault();
    e.stopPropagation();
    onPan(panZoom.panX - k[0] * view.w * KEY_STEP, panZoom.panY - k[1] * view.h * KEY_STEP);
  };

  const toggleCls = cn(
    'cursor-pointer flex items-center justify-center w-7 h-7 rounded border shadow-sm',
    `${bg.surface} ${border.subtle} ${text.muted} ${bgHover.surface} ${textHover.base} ${motion.colors}`,
    focusVisibleRing,
  );

  return (
    <div
      data-vme-minimap=""
      className={cn('absolute z-10 flex flex-col gap-1 pointer-events-none', POSITION_CLS[position])}
    >
      {open && (
        <div className={cn('pointer-events-auto rounded-md border shadow-sm overflow-hidden', bg.surface, border.subtle)}>
          <svg
            ref={mapRef}
            data-vme-minimap-map=""
            role="application"
            aria-label="Minimapa: haz clic o usa las flechas para mover la vista"
            tabIndex={0}
            width={layout.width}
            height={layout.height}
            viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
            className={cn('block cursor-pointer outline-none', focusVisibleRing)}
            style={{ background: palette.canvasBg, touchAction: 'none' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={onKeyDown}
          >
            <MinimapScene floor={floor} palette={palette} />
            {view.w > 0 && (
              <rect
                data-vme-minimap-view=""
                x={vp.x} y={vp.y} width={vp.width} height={vp.height}
                fill={palette.accent} fillOpacity={0.12}
                stroke={palette.accent} strokeWidth={1.5} vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            )}
          </svg>
        </div>
      )}
      <button
        type="button"
        className={cn(toggleCls, 'pointer-events-auto')}
        aria-expanded={open}
        aria-label={open ? 'Ocultar minimapa' : 'Mostrar minimapa'}
        title={open ? 'Ocultar minimapa' : 'Mostrar minimapa'}
        onClick={() => setOpen(o => !o)}
      >
        <IconMinimap className="w-4 h-4" />
      </button>
    </div>
  );
}

export const Minimap = memo(MinimapImpl);
