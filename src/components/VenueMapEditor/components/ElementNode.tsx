import { useRef, useCallback, useMemo, memo } from 'react';
import type { RefObject, PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent, CSSProperties } from 'react';
import type { MapElement, ElementTypeDef, ToolMode } from '../types';
import type { PanZoomState } from '../hooks/usePanZoom';
import type { VenuePalette } from '../theme';
import { useDrag } from '../hooks/useDrag';
import { snapToGrid } from '../utils/snapUtils';
import { parseSvgMarkup } from '../utils/svgParser';
import { sanitizeImageSrc } from '../utils/imageSrc';
import { arrowPath } from '../utils/shapePath';

// ─── Resize-handle geometry ───────────────────────────────────────────────────

type HandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLE_CURSORS: Record<HandleType, string> = {
  nw: 'nwse-resize', ne: 'nesw-resize',
  se: 'nwse-resize', sw: 'nesw-resize',
  n: 'ns-resize',   s: 'ns-resize',
  e: 'ew-resize',   w: 'ew-resize',
};

const MIN_SIZE = 10;

/** Rotate a vector (dx, dy) by -θ (degrees) to map canvas delta → local delta. */
function rotateDelta(dx: number, dy: number, deg: number): [number, number] {
  const r = -deg * (Math.PI / 180);
  return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
}

/** Normaliza a [0, 360) para que la rotación no crezca sin límite al girar. */
function normalizeAngle(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Longitud de `px` píxeles de PANTALLA, sea cual sea el zoom. El lienzo fija
 * `--vme-zoom` en el grupo que escala: así el texto de los elementos no
 * seleccionados se ajusta al zoom sin re-renderizar React. (En SVG, `px` en
 * CSS son unidades de usuario del sistema local.)
 *
 * Cambiar la variable obliga a recalcular el estilo de todos los elementos,
 * así que el lienzo solo la actualiza cuando el zoom se detiene. Los bordes no
 * la usan: van con `vector-effect: non-scaling-stroke`, que el navegador
 * resuelve al pintar, sin recalcular nada.
 */
const screenPx = (px: number) => `calc(${px}px / var(--vme-zoom, 1))`;

// ─── Props ────────────────────────────────────────────────────────────────────

interface ElementNodeProps {
  element: MapElement;
  typeDef: ElementTypeDef;
  isSelected: boolean;
  tool: ToolMode;
  /**
   * Zoom del lienzo. Solo lo usan los controles de selección (tiradores, mango
   * de giro), que necesitan coordenadas numéricas. El lienzo pasa el zoom real
   * únicamente al elemento seleccionado y `1` al resto, de modo que hacer zoom
   * no re-renderiza los demás `ElementNode` (memoizados); sus trazos y texto se
   * escalan por CSS con `--vme-zoom`.
   */
  zoom: number;
  svgRef: RefObject<SVGSVGElement | null>;
  panZoomRef: { current: PanZoomState };
  snapEnabled: boolean;
  gridSize: number;
  palette: VenuePalette;
  /** Puntero grueso (dedo): agranda las zonas de agarre. */
  coarse?: boolean;
  statusFill?: string;
  statusTooltip?: string;
  /**
   * Si se pinta la etiqueta. El lienzo la oculta cuando el elemento es
   * demasiado pequeño en pantalla para que se lea (ver `ElementsLayer`).
   */
  showLabel?: boolean;
  /**
   * Si el elemento seleccionado muestra sus propios tiradores. Con varios
   * seleccionados se ocultan: los sustituye el recuadro del grupo.
   */
  showHandles?: boolean;
  /**
   * Valor efectivo de `clickable` del elemento. En modo visor solo estos
   * disparan `onViewerClick`; en edición quedan bloqueados (no se mueven ni
   * editan, pero sí se pueden seleccionar).
   */
  clickable?: boolean;
  /** Todos los callbacks reciben el id para que el padre pueda pasar
   *  referencias estables y `memo` evite re-renderizar el resto del mapa. */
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

// ─── Component ────────────────────────────────────────────────────────────────

function ElementNodeImpl({
  element,
  typeDef,
  isSelected,
  tool,
  zoom,
  svgRef,
  panZoomRef,
  snapEnabled,
  gridSize,
  palette,
  coarse = false,
  statusFill,
  statusTooltip,
  showLabel = true,
  showHandles = true,
  clickable = false,
  onSelect,
  onMove,
  onMoveCommit,
  onResize,
  onResizeCommit,
  onRotate,
  onRotateCommit,
  onDelete,
  onViewerClick,
}: ElementNodeProps) {
  const { id, x, y, width: w, height: h, rotation } = element;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Solo para los controles de selección (ver la prop `zoom`).
  const sw = 1.5 / zoom;
  // El handle se dibuja algo mayor con el dedo, pero sobre todo se le añade una
  // zona de impacto invisible: 14 px es cómodo con ratón e inservible al tacto.
  const hs = (coarse ? 10 : 7) / zoom;   // handle half-size (visual)
  const grab = (coarse ? 22 : 9) / zoom; // half-size de la zona de impacto
  const rotOffset = (coarse ? 34 : 22) / zoom;  // rotate handle distance above bbox
  // Entre 9 y 13 px de pantalla, y nunca más del 35 % del alto del elemento.
  const fontSize = `clamp(${screenPx(9)}, ${h * 0.35}px, ${screenPx(13)})`;
  // Trazo del contorno, en píxeles de pantalla (más grueso si está seleccionado).
  const outlinePx = isSelected ? 2.25 : 1.5;

  // El lienzo está en modo visor cuando recibe un manejador de clic de visor.
  // En edición, un elemento `clickable` se edita como cualquier otro; el flag
  // solo cambia el comportamiento en el visor.
  const viewerMode = !!onViewerClick;
  const locked = element.locked === true;
  const isInteractive = tool === 'SELECT' && !viewerMode;

  /** Marca un arrastre recién terminado para que el `click` posterior no
   *  reinterprete el gesto como una selección (y, con Ctrl, deseleccione). */
  const justDragged = useRef(false);
  /**
   * Marca el fin de un arrastre solo hasta el `click` que pueda seguirle, que
   * el navegador emite en la misma tarea que el `pointerup`. Si el puntero se
   * soltó fuera del elemento, ese `click` no llega aquí: antes la marca se
   * quedaba puesta y se tragaba el siguiente clic de verdad (por ejemplo, un
   * Ctrl+clic para añadirlo a la selección).
   */
  const markDragged = useCallback(() => {
    justDragged.current = true;
    setTimeout(() => { justDragged.current = false; }, 0);
  }, []);

  // ── Move drag ───────────────────────────────────────────────────────────────
  const startPos = useRef({ elX: 0, elY: 0, mouseX: 0, mouseY: 0 });
  const lastMovePos = useRef({ x: 0, y: 0 });

  const { handlePointerDown: handleBodyDown } = useDrag(svgRef, panZoomRef, {
    onDragStart: (mx, my) => {
      startPos.current = { elX: element.x, elY: element.y, mouseX: mx, mouseY: my };
      lastMovePos.current = { x: element.x, y: element.y };
    },
    onDragMove: (_dx, _dy, canvasX, canvasY) => {
      let nx = startPos.current.elX + (canvasX - startPos.current.mouseX);
      let ny = startPos.current.elY + (canvasY - startPos.current.mouseY);
      if (snapEnabled) { nx = snapToGrid(nx, gridSize); ny = snapToGrid(ny, gridSize); }
      lastMovePos.current = { x: nx, y: ny };
      onMove(id, nx, ny);
    },
    onDragEnd: (_x, _y, moved) => {
      // Un clic sin desplazamiento no debe ensuciar el historial con un
      // estado idéntico al anterior.
      if (!moved) return;
      markDragged();
      onMoveCommit(id, lastMovePos.current.x, lastMovePos.current.y);
    },
  });

  // ── Resize drag ─────────────────────────────────────────────────────────────
  const activeHandle = useRef<HandleType | null>(null);
  const startGeom = useRef({ x: 0, y: 0, w: 0, h: 0, mouseX: 0, mouseY: 0 });
  const lastResizeGeom = useRef({ x: 0, y: 0, w: 0, h: 0 });

  const { handlePointerDown: handleHandleDown } = useDrag(svgRef, panZoomRef, {
    onDragStart: (mx, my) => {
      startGeom.current = { x: element.x, y: element.y, w: element.width, h: element.height, mouseX: mx, mouseY: my };
      lastResizeGeom.current = { x: element.x, y: element.y, w: element.width, h: element.height };
    },
    onDragMove: (_dx, _dy, canvasX, canvasY) => {
      const type = activeHandle.current;
      if (!type) return;
      const totalDx = canvasX - startGeom.current.mouseX;
      const totalDy = canvasY - startGeom.current.mouseY;
      const [ldx, ldy] = rotateDelta(totalDx, totalDy, rotation);
      const { x: sx, y: sy, w: sw_, h: sh } = startGeom.current;
      const right = sx + sw_;
      const bottom = sy + sh;

      let nx = sx, ny = sy, nw = sw_, nh = sh;
      switch (type) {
        case 'nw': nw = Math.max(MIN_SIZE, sw_ - ldx); nh = Math.max(MIN_SIZE, sh - ldy); nx = right - nw; ny = bottom - nh; break;
        case 'n':  nh = Math.max(MIN_SIZE, sh - ldy); ny = bottom - nh; break;
        case 'ne': nw = Math.max(MIN_SIZE, sw_ + ldx); nh = Math.max(MIN_SIZE, sh - ldy); ny = bottom - nh; break;
        case 'e':  nw = Math.max(MIN_SIZE, sw_ + ldx); break;
        case 'se': nw = Math.max(MIN_SIZE, sw_ + ldx); nh = Math.max(MIN_SIZE, sh + ldy); break;
        case 's':  nh = Math.max(MIN_SIZE, sh + ldy); break;
        case 'sw': nw = Math.max(MIN_SIZE, sw_ - ldx); nh = Math.max(MIN_SIZE, sh + ldy); nx = right - nw; break;
        case 'w':  nw = Math.max(MIN_SIZE, sw_ - ldx); nx = right - nw; break;
      }
      if (snapEnabled) {
        nw = Math.max(MIN_SIZE, snapToGrid(nw, gridSize));
        nh = Math.max(MIN_SIZE, snapToGrid(nh, gridSize));
        // Al ajustar el tamaño hay que recolocar el borde anclado, o el lado
        // opuesto al handle se desplaza.
        if (type === 'nw' || type === 'sw' || type === 'w') nx = right - nw;
        if (type === 'nw' || type === 'ne' || type === 'n') ny = bottom - nh;
      }
      lastResizeGeom.current = { x: nx, y: ny, w: nw, h: nh };
      onResize(id, nx, ny, nw, nh);
    },
    onDragEnd: (_x, _y, moved) => {
      activeHandle.current = null;
      if (!moved) return;
      markDragged();
      const { x: rx, y: ry, w: rw, h: rh } = lastResizeGeom.current;
      onResizeCommit(id, rx, ry, rw, rh);
    },
  });

  const startHandleDrag = useCallback(
    (e: ReactPointerEvent, type: HandleType) => {
      activeHandle.current = type;
      handleHandleDown(e);
    },
    [handleHandleDown],
  );

  // ── Rotate drag ─────────────────────────────────────────────────────────────
  const rotStart = useRef({ angleOffset: 0 });

  const handleRotateDown = useCallback(
    (e: ReactPointerEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      const svgRect = svgRef.current?.getBoundingClientRect();
      if (!svgRect) return;
      const pointerId = e.pointerId;
      const { panX, panY, zoom: z } = panZoomRef.current;
      const mcx = (e.clientX - svgRect.left - panX) / z;
      const mcy = (e.clientY - svgRect.top - panY) / z;
      const initAngle = Math.atan2(mcy - cy, mcx - cx) * (180 / Math.PI);
      rotStart.current.angleOffset = element.rotation - initAngle;

      // Track the live rotation so onUp always commits the final value,
      // not the stale element.rotation captured in the useCallback closure.
      let currentRot = element.rotation;
      let moved = false;

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const rect = svgRef.current?.getBoundingClientRect();
        if (!rect) return;
        const { panX: px, panY: py, zoom: z2 } = panZoomRef.current;
        const mx2 = (ev.clientX - rect.left - px) / z2;
        const my2 = (ev.clientY - rect.top - py) / z2;
        let newRot = Math.atan2(my2 - cy, mx2 - cx) * (180 / Math.PI) + rotStart.current.angleOffset;
        // Shift → pasos de 15°, igual que en la mayoría de editores vectoriales.
        if (ev.shiftKey) newRot = Math.round(newRot / 15) * 15;
        newRot = normalizeAngle(newRot);
        if (Math.abs(newRot - currentRot) > 0.01) moved = true;
        currentRot = newRot;
        onRotate(id, newRot);
      };

      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (!moved) return;
        markDragged();
        onRotateCommit(id, currentRot);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    },
    [id, cx, cy, element.rotation, panZoomRef, svgRef, onRotate, onRotateCommit, markDragged],
  );

  // ── Body click (select / erase) ─────────────────────────────────────────────
  const handleBodyClick = useCallback(
    (e: ReactMouseEvent) => {
      // Cierre de un arrastre: el clic sintético que emite el navegador al
      // soltar no debe alterar la selección.
      if (justDragged.current) {
        justDragged.current = false;
        e.stopPropagation();
        return;
      }
      // Modo visor: solo los elementos `clickable` responden; el resto son
      // inertes y dejan pasar el gesto (para poder desplazar el mapa).
      if (viewerMode) {
        if (clickable) { e.stopPropagation(); onViewerClick?.(id); }
        return;
      }
      // Un elemento bloqueado no se borra con la goma.
      if (tool === 'ERASE') { e.stopPropagation(); if (!locked) onDelete(id); return; }
      if (tool === 'SELECT') {
        e.stopPropagation();
        onSelect(id, e.ctrlKey || e.metaKey || e.shiftKey);
      }
      // En PLACE / WALL / PAN el evento sigue su curso hasta el lienzo, para
      // poder colocar un elemento o trazar una pared encima de otro.
    },
    [id, tool, onDelete, onSelect, onViewerClick, viewerMode, clickable, locked],
  );

  // `pointerdown` de un elemento clickable en el visor que no debe llegar al
  // lienzo: allí el paneo arranca en `pointerdown` y llama a `preventDefault()`,
  // lo que anula el `click` y el elemento nunca dispararía `onViewerClick`.
  // Cortando la propagación aquí (sin `preventDefault`) el pan no arranca y el
  // `click` sí se emite.
  const blockPointer = useCallback((e: ReactPointerEvent) => { e.stopPropagation(); }, []);

  // ── Derived ─────────────────────────────────────────────────────────────────
  const fillColor = statusFill ?? typeDef.color;
  const bodyCursor = viewerMode
    ? (clickable ? 'pointer' : 'default')
    : tool === 'ERASE' ? (locked ? 'not-allowed' : 'crosshair')
    : tool === 'SELECT' ? (locked ? 'default' : 'move')
    : 'inherit';
  const selectionStroke = palette.accent;

  // Durante PLACE/WALL el cuerpo no debe capturar el puntero: el clic tiene que
  // llegar al lienzo para colocar o trazar sobre un elemento existente. En el
  // visor, los elementos NO `clickable` también dejan pasar el puntero para que
  // se pueda arrastrar el mapa por encima de ellos.
  const passThrough = tool === 'PLACE' || tool === 'WALL' || tool === 'PAN';
  const inertInViewer = viewerMode && !clickable;
  const bodyStyle: CSSProperties = {
    cursor: bodyCursor,
    pointerEvents: (passThrough && !viewerMode) || inertInViewer ? 'none' : 'auto',
    // Grosor en píxeles de pantalla a cualquier zoom y con cualquier escala de
    // la forma (svgPath con viewBox), sin depender de `--vme-zoom`.
    strokeWidth: outlinePx,
    vectorEffect: 'non-scaling-stroke',
  };

  const bodyHandlers = {
    // Bloqueado: el `pointerdown` no arrastra, pero tampoco debe llegar al
    // lienzo (empezaría un lazo); el `click` posterior lo selecciona.
    onPointerDown: isInteractive
      ? (locked ? blockPointer : handleBodyDown)
      : (viewerMode && clickable) ? blockPointer : undefined,
    onClick: handleBodyClick,
    style: bodyStyle,
  };

  // ── Custom SVG path geometry ─────────────────────────────────────────────────
  // Parse the viewBox to get the coordinate space the path was designed in.
  const customPath = useMemo(() => {
    if (typeDef.shape !== 'path' || !typeDef.svgPath) return null;
    const parts = (typeDef.viewBox ?? '0 0 100 100').split(/[\s,]+/).map(Number);
    const vw = parts[2] || 100;
    const vh = parts[3] || 100;
    return { vw, vh };
  }, [typeDef.shape, typeDef.svgPath, typeDef.viewBox]);

  const parsedSvg = useMemo(
    () => (typeDef.shape === 'svg' && typeDef.svgMarkup ? parseSvgMarkup(typeDef.svgMarkup) : null),
    [typeDef.shape, typeDef.svgMarkup],
  );

  const imageHref = useMemo(
    () => (typeDef.shape === 'image' ? sanitizeImageSrc(typeDef.imageSrc) : null),
    [typeDef.shape, typeDef.imageSrc],
  );

  const handles: Array<{ type: HandleType; hx: number; hy: number }> = [
    { type: 'nw', hx: x,      hy: y },
    { type: 'n',  hx: x+w/2,  hy: y },
    { type: 'ne', hx: x+w,    hy: y },
    { type: 'e',  hx: x+w,    hy: y+h/2 },
    { type: 'se', hx: x+w,    hy: y+h },
    { type: 's',  hx: x+w/2,  hy: y+h },
    { type: 'sw', hx: x,      hy: y+h },
    { type: 'w',  hx: x,      hy: y+h/2 },
  ];

  const label = element.label ?? typeDef.label;
  const tooltip = statusTooltip ?? label;

  return (
    <g transform={`rotate(${rotation}, ${cx}, ${cy})`}>
      {/* ── Shape ── */}
      {typeDef.shape === 'rect' && (
        <rect
          x={x} y={y} width={w} height={h}
          fill={fillColor}
          stroke={isSelected ? selectionStroke : typeDef.strokeColor}
          {...bodyHandlers}
        >
          {tooltip && <title>{tooltip}</title>}
        </rect>
      )}
      {typeDef.shape === 'circle' && (
        <ellipse
          cx={cx} cy={cy} rx={w / 2} ry={h / 2}
          fill={fillColor}
          stroke={isSelected ? selectionStroke : typeDef.strokeColor}
          {...bodyHandlers}
        >
          {tooltip && <title>{tooltip}</title>}
        </ellipse>
      )}
      {typeDef.shape === 'arrow' && (
        <path
          d={arrowPath(x, y, w, h)}
          fill={fillColor}
          stroke={isSelected ? selectionStroke : typeDef.strokeColor}
          {...bodyHandlers}
        >
          {tooltip && <title>{tooltip}</title>}
        </path>
      )}
      {typeDef.shape === 'path' && customPath && typeDef.svgPath && (() => {
        const scaleX = w / customPath.vw;
        const scaleY = h / customPath.vh;
        // El trazo no necesita compensar la escala: `non-scaling-stroke`.
        return (
          <g transform={`translate(${x}, ${y}) scale(${scaleX}, ${scaleY})`}>
            <path
              d={typeDef.svgPath}
              fill={fillColor}
              fillRule={typeDef.fillRule ?? 'nonzero'}
              stroke={isSelected ? selectionStroke : typeDef.strokeColor}
              {...bodyHandlers}
            >
              {tooltip && <title>{tooltip}</title>}
            </path>
          </g>
        );
      })()}
      {typeDef.shape === 'svg' && parsedSvg && (() => {
        const parts = parsedSvg.viewBox.split(/[\s,]+/).map(Number);
        const vw = parts[2] || 100;
        const vh = parts[3] || 100;
        const sx = w / vw;
        const sy = h / vh;
        const avgScale = Math.sqrt(Math.abs(sx * sy)) || 1;
        return (
          // A diferencia de las formas primitivas, el markup SVG es una
          // ilustración terminada: en reposo NO se le impone `stroke`. Al
          // heredarlo del grupo, cualquier trazo que la ilustración no definiera
          // explícitamente se pintaba con `strokeColor` — negro por defecto — y
          // aparecía un contorno que el diseño original no tenía.
          //
          // Al seleccionar sí se hereda, en color de acento, como resalte.
          // Se heredan siempre `fill` (permite teñir por estado) y `color`,
          // para que el markup pueda usar `currentColor`.
          <g
            transform={`translate(${x}, ${y}) scale(${sx}, ${sy})`}
            fill={fillColor}
            color={typeDef.strokeColor}
            stroke={isSelected ? selectionStroke : undefined}
            {...bodyHandlers}
            // En reposo no se impone grosor (ver arriba): solo al seleccionar.
            // El seleccionado recibe el zoom real, así que aquí basta un número
            // (`vector-effect` no se hereda y los hijos se escalarían).
            style={{ ...bodyStyle, strokeWidth: isSelected ? (sw * 1.5) / avgScale : undefined, vectorEffect: undefined }}
            dangerouslySetInnerHTML={{ __html: parsedSvg.innerHtml }}
          />
        );
      })()}

      {typeDef.shape === 'image' && (
        imageHref ? (
          <>
            <image
              href={imageHref}
              x={x} y={y} width={w} height={h}
              preserveAspectRatio={typeDef.preserveAspectRatio ?? 'xMidYMid meet'}
              {...bodyHandlers}
            >
              {tooltip && <title>{tooltip}</title>}
            </image>

            {/* El color de estado no puede teñir un bitmap: se superpone. */}
            {statusFill && (
              <rect
                x={x} y={y} width={w} height={h}
                fill={statusFill}
                fillOpacity={0.45}
                style={{ pointerEvents: 'none' }}
              />
            )}

            {/* `<image>` no admite trazo, así que el resalte de selección es un
                rectángulo sobre la caja del elemento. Se muestra también en los
                elementos bloqueados, como única señal de que están seleccionados. */}
            {isSelected && tool === 'SELECT' && !viewerMode && (
              <rect
                x={x} y={y} width={w} height={h}
                fill="none"
                stroke={selectionStroke}
                style={{ pointerEvents: 'none', strokeWidth: 2.25, vectorEffect: 'non-scaling-stroke' }}
              />
            )}
          </>
        ) : (
          // `imageSrc` ausente o con un esquema no permitido: marcador visible
          // en lugar de un hueco invisible imposible de diagnosticar.
          <rect
            x={x} y={y} width={w} height={h}
            fill="none"
            stroke={isSelected ? selectionStroke : typeDef.strokeColor}
            {...bodyHandlers}
            style={{ ...bodyStyle, strokeWidth: 1.5, strokeDasharray: '6 4' }}
          >
            <title>Imagen no disponible</title>
          </rect>
        )
      )}

      {/* ── Label ── */}
      {label && showLabel && (
        <text
          className="vme-label"
          x={cx} y={cy}
          textAnchor="middle"
          dominantBaseline="central"
          fill={typeDef.strokeColor}
          style={{ pointerEvents: 'none', userSelect: 'none', fontSize }}
        >
          {label}
        </text>
      )}

      {/* ── Candado de un elemento bloqueado (solo seleccionado) ── */}
      {isSelected && locked && !viewerMode && (
        <g
          data-vme-locked=""
          transform={`translate(${x + w}, ${y}) scale(${1 / zoom}) translate(-6, -16)`}
          style={{ pointerEvents: 'none' }}
        >
          <title>Bloqueado</title>
          <rect x={-3} y={-3} width={18} height={18} rx={4} fill={palette.handleFill} stroke={selectionStroke} strokeWidth={1} />
          <g transform="translate(1.5, 1.5) scale(0.5)" fill="none" stroke={selectionStroke} strokeWidth={2.5} strokeLinecap="round">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </g>
        </g>
      )}

      {/* ── Selection overlays (mango de giro + redimensión) ── */}
      {isSelected && showHandles && !locked && tool === 'SELECT' && !viewerMode && (
        <>
          {/* Rotate line + handle */}
          <line
            x1={cx} y1={y}
            x2={cx} y2={y - rotOffset}
            stroke={selectionStroke} strokeWidth={sw}
            style={{ pointerEvents: 'none' }}
          />
          <circle
            cx={cx} cy={y - rotOffset} r={grab}
            fill="transparent"
            style={{ cursor: 'grab' }}
            onPointerDown={handleRotateDown}
          >
            <title>Girar (Mayús: pasos de 15°)</title>
          </circle>
          <circle
            cx={cx} cy={y - rotOffset} r={hs * 0.8}
            fill={palette.handleFill} stroke={selectionStroke} strokeWidth={sw}
            style={{ pointerEvents: 'none' }}
          />

          {/* Resize handles — el rect transparente es el que recibe el gesto */}
          {handles.map(({ type, hx, hy }) => (
            <g key={type}>
              <rect
                x={hx - grab} y={hy - grab}
                width={grab * 2} height={grab * 2}
                fill="transparent"
                style={{ cursor: HANDLE_CURSORS[type] }}
                onPointerDown={e => startHandleDrag(e, type)}
              />
              <rect
                x={hx - hs} y={hy - hs}
                width={hs * 2} height={hs * 2}
                rx={1 / zoom}
                fill={palette.handleFill} stroke={selectionStroke} strokeWidth={sw}
                style={{ pointerEvents: 'none' }}
              />
            </g>
          ))}
        </>
      )}
    </g>
  );
}

export const ElementNode = memo(ElementNodeImpl);
