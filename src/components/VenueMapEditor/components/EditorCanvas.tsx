import { useRef, useEffect, useState, useCallback, useMemo, useId, memo } from 'react';
import type { PointerEvent as ReactPointerEvent, MouseEvent as ReactMouseEvent, CSSProperties } from 'react';
import type { Floor, WallNode, ElementTypeDef, ToolMode } from '../types';
import type { PanZoomState, Bounds } from '../hooks/usePanZoom';
import type { VenuePalette } from '../theme';
import { usePanZoom } from '../hooks/usePanZoom';
import { useCoarsePointer } from '../hooks/usePointerCapabilities';
import { findNearestNode, snapPoint } from '../utils/snapUtils';
import { wallSegmentPath } from '../utils/wallGeometry';
import { elementFootprint } from '../utils/collision';
import { GridOverlay } from './GridOverlay';
import { Artboard } from './Artboard';
import { WallLayer } from './WallLayer';
import { ElementsLayer } from './ElementsLayer';
import { SelectionOverlay } from './SelectionOverlay';
import type { ElementGeom } from '../utils/groupTransform';
import type { BlockCell } from '../utils/placement';
import type { Guide } from '../utils/guides';
import { constrainAngle, formatLength, segmentAngle } from '../utils/measure';
import type { MeasureUnit } from '../utils/measure';
import { elementAt } from '../utils/hitTest';
import { Minimap } from './Minimap';
import type { MinimapOptions } from '../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const SNAP_PX           = 10;   // screen pixels for wall-node snap
const DEFAULT_THICKNESS = 8;    // canvas units
const PLANE             = 50000;
/** Pausa tras el último cambio de zoom antes de reajustar las etiquetas. */
const LABEL_ZOOM_SETTLE_MS = 120;

// ─── Floor bounds ─────────────────────────────────────────────────────────────

function insideFloor(x: number, y: number, floor: Floor): boolean {
  const { area } = floor;
  if (area.shape === 'rect') {
    const ax = area.x ?? 0, ay = area.y ?? 0, aw = area.width ?? 0, ah = area.height ?? 0;
    return x >= ax && x <= ax + aw && y >= ay && y <= ay + ah;
  }
  if (area.shape === 'polygon') {
    const pts = area.points ?? [];
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  return true;
}

/** Caja englobante del área de la planta, para encuadrar la vista. */
function floorBounds(floor: Floor): Bounds {
  const { area } = floor;
  if (area.shape === 'polygon') {
    const pts = area.points ?? [];
    if (pts.length === 0) return { x: 0, y: 0, width: 400, height: 300 };
    const xs = pts.map(p => p[0]);
    const ys = pts.map(p => p[1]);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    return { x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
  }
  return {
    x: area.x ?? 0,
    y: area.y ?? 0,
    width: area.width ?? 400,
    height: area.height ?? 300,
  };
}

// ─── Lasso ────────────────────────────────────────────────────────────────────

interface LassoRect { x: number; y: number; w: number; h: number }

function rectsIntersect(a: LassoRect, b: LassoRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ─── Wall-draw state ──────────────────────────────────────────────────────────

interface WallDraw {
  /** Fixed start point (snapped or free). */
  startX: number;
  startY: number;
  /** Non-null when startX/Y snapped to an existing node. */
  snapStartNode: WallNode | null;
  /** Current cursor position in canvas coords. */
  previewX: number;
  previewY: number;
  /** Non-null when cursor is snapping to an existing end node. */
  snapEndNode: WallNode | null;
}

// ─── Props ────────────────────────────────────────────────────────────────────

interface EditorCanvasProps {
  floor: Floor;
  tool: ToolMode;
  gridSize: number;
  showGrid: boolean;
  readOnly: boolean;
  snapEnabled: boolean;
  elementTypeDefs: Map<string, ElementTypeDef>;
  selectedIds: ReadonlySet<string>;
  palette: VenuePalette;
  statusMap?: Map<string, { fill?: string; tooltip?: string }>;
  selectedWallId?: string | null;
  onSelectWall?: (id: string | null) => void;
  onAreaResize: (floor: Floor) => void;
  onAreaMove: (dx: number, dy: number) => void;
  onAreaMoveCommit?: () => void;
  onAreaResizeCommit?: (floor: Floor) => void;
  onSelectElement: (id: string, multi: boolean) => void;
  onSelectSet: (ids: string[], additive: boolean) => void;
  onClearSelection: () => void;
  onMoveElement: (id: string, x: number, y: number) => void;
  onMoveCommit: (id: string, x: number, y: number) => void;
  onResizeElement: (id: string, x: number, y: number, w: number, h: number) => void;
  onResizeCommit: (id: string, x: number, y: number, w: number, h: number) => void;
  onRotateElement: (id: string, rotation: number) => void;
  onRotateCommit: (id: string, rotation: number) => void;
  onDeleteElement: (id: string) => void;
  /** Fotograma de un giro o escala del grupo seleccionado. */
  onGroupTransform?: (next: ElementGeom[]) => void;
  /** Fin del giro o escala del grupo. */
  onGroupTransformCommit?: (next: ElementGeom[]) => void;
  onPlaceElement: (canvasX: number, canvasY: number) => void;
  /**
   * Celdas del bloque que se colocará, relativas a su centro. Con la
   * herramienta Colocar se dibujan bajo el cursor como silueta.
   */
  placePreview?: BlockCell[] | null;
  /** Guías inteligentes del arrastre en curso. */
  guides?: readonly Guide[];
  /** Unidad de las longitudes mostradas al trazar paredes. */
  measureUnit?: MeasureUnit;
  /** Devuelve el id del nodo final, para poder encadenar la siguiente pared. */
  onAddWall?: (x1: number, y1: number, x2: number, y2: number,
               snapStartId: string | null, snapEndId: string | null) => string | undefined;
  onDeleteWall?: (wallId: string) => void;
  onViewerElementClick?: (id: string) => void;
  onZoomChange?: (zoom: number) => void;
  onRegisterZoomBy?: (fn: (factor: number) => void) => void;
  onRegisterResetView?: (fn: () => void) => void;
  onRegisterFitView?: (fn: () => void) => void;
  /**
   * Petición de enfoque: centra y acerca el elemento `id` y lo resalta unos
   * segundos. `seq` distingue dos peticiones seguidas al mismo elemento.
   */
  focusRequest?: { id: string; seq: number } | null;
  /**
   * El ratón entra en un elemento (su id) o sale de todos (`null`). Se detecta
   * por posición, no con eventos de cada elemento: así funciona también con
   * los elementos inertes del visor y sin tocar los nodos.
   */
  onElementHover?: (id: string | null) => void;
  /** Minimapa (opciones ya resueltas) o nada. */
  minimap?: MinimapOptions;
  /**
   * Cambia cuando cambia la disposición del editor (tamaño del contenedor,
   * modo compacto, panel abierto). Dispara el re-encuadre automático.
   */
  layoutSignal?: string;
}

// ─── Component ────────────────────────────────────────────────────────────────

function EditorCanvasImpl({
  floor,
  tool,
  gridSize,
  showGrid,
  readOnly,
  snapEnabled,
  elementTypeDefs,
  selectedIds,
  palette,
  statusMap,
  selectedWallId,
  onSelectWall,
  onAreaResize,
  onAreaMove,
  onAreaMoveCommit,
  onAreaResizeCommit,
  onSelectElement,
  onSelectSet,
  onClearSelection,
  onMoveElement,
  onMoveCommit,
  onResizeElement,
  onResizeCommit,
  onRotateElement,
  onRotateCommit,
  onDeleteElement,
  onGroupTransform,
  onGroupTransformCommit,
  onPlaceElement,
  placePreview,
  guides,
  measureUnit,
  onAddWall,
  onDeleteWall,
  onViewerElementClick,
  onZoomChange,
  onRegisterZoomBy,
  onRegisterResetView,
  onRegisterFitView,
  focusRequest,
  onElementHover,
  minimap,
  layoutSignal,
}: EditorCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  // `useId` genera un prefijo único por instancia: sin él, dos editores en la
  // misma página comparten los ids de <pattern>/<filter> y el segundo pisa al
  // primero (rejilla y sombras del tema equivocado).
  const rawId = useId();
  const domUid = useMemo(() => `vme${rawId.replace(/[^a-zA-Z0-9]/g, '')}`, [rawId]);

  // Con el dedo las zonas de agarre deben ser mucho mayores que con el ratón.
  const coarse = useCoarsePointer();

  const {
    state: panZoom, isPanning,
    handleWheel, handlePointerDown: handlePanPointerDown,
    handlePointerMove: handlePanPointerMove,
    handlePointerUp: handlePanPointerUp,
    zoomBy, gesture, fitTo, resetView, setState: setPanZoom,
  } = usePanZoom(1, tool === 'PAN');

  const panZoomRef = useRef<PanZoomState>(panZoom);
  panZoomRef.current = panZoom;

  // ── Lasso state ─────────────────────────────────────────────────────────────
  const [lasso, setLasso] = useState<LassoRect | null>(null);
  // Punto del lienzo bajo el cursor con la herramienta Colocar (silueta).
  const [placeHover, setPlaceHover] = useState<{ x: number; y: number } | null>(null);
  const lassoStart = useRef<{ cx: number; cy: number; additive: boolean } | null>(null);

  // ── Gesto de dos dedos (pinch-zoom + pan) ───────────────────────────────────
  // Sin esto no hay forma de hacer zoom en una pantalla táctil: la rueda del
  // ratón no existe y los botones de la barra son el único recurso.
  const touchPoints = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const [isPinching, setIsPinching] = useState(false);

  /** Distancia y punto medio entre los dos primeros dedos activos. */
  const readPinch = useCallback(() => {
    const pts = [...touchPoints.current.values()];
    if (pts.length < 2) return null;
    const [a, b] = pts;
    const rect = svgRef.current?.getBoundingClientRect();
    return {
      dist: Math.hypot(b.x - a.x, b.y - a.y),
      midX: (a.x + b.x) / 2 - (rect?.left ?? 0),
      midY: (a.y + b.y) / 2 - (rect?.top ?? 0),
    };
  }, []);

  /** Al entrar en gesto se abortan lazo y trazado de pared en curso. */
  const beginPinch = useCallback(() => {
    const p = readPinch();
    if (!p) return;
    userAdjustedView.current = true;
    pinchRef.current = p;
    setIsPinching(true);
    lassoStart.current = null;
    setLasso(null);
    setWallDraw(null);
  }, [readPinch]);

  const endPinch = useCallback(() => {
    pinchRef.current = null;
    setIsPinching(false);
  }, []);

  // ── Wall draw state ──────────────────────────────────────────────────────────
  const [wallDraw, setWallDraw] = useState<WallDraw | null>(null);

  // Cancel wall draw when switching away from WALL tool
  useEffect(() => {
    if (tool !== 'WALL') setWallDraw(null);
  }, [tool]);

  // Escape cancela el trazado de pared en curso
  useEffect(() => {
    if (!wallDraw) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setWallDraw(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [wallDraw]);

  // ── Viewport helpers ────────────────────────────────────────────────────────
  const viewportSize = useCallback(() => {
    const rect = svgRef.current?.getBoundingClientRect();
    return { w: rect?.width ?? 0, h: rect?.height ?? 0 };
  }, []);

  /** Zoom centrado en el viewport (no en el origen del lienzo). */
  const zoomAtCenter = useCallback((factor: number) => {
    const { w, h } = viewportSize();
    zoomBy(factor, w / 2, h / 2);
  }, [zoomBy, viewportSize]);

  const floorRef = useRef(floor);
  floorRef.current = floor;

  // Enfoque pedido ya al montar (al ir a un elemento de otra planta): se va
  // directo a él, sin pintar antes la planta entera encuadrada.
  const pendingFocus = useRef(focusRequest ?? null);

  // ¿El usuario ya movió la vista a mano? Mientras no lo haga, el encuadre se
  // mantiene automático al cambiar de tamaño el contenedor.
  const userAdjustedView = useRef(false);

  /** Tamaño del viewport con el que se hizo el último encuadre automático. */
  const lastFitSize = useRef({ w: 0, h: 0 });

  // Zoom que ven las etiquetas por CSS (`--vme-zoom`). Cambiarlo recalcula el
  // estilo y la maquetación del texto de TODOS los elementos —con 2.000 eran
  // ~45 ms por fotograma de rueda—, así que solo se actualiza cuando el zoom
  // se detiene. Mientras dura el gesto, las etiquetas escalan con el dibujo.
  const [labelZoom, setLabelZoom] = useState(panZoom.zoom);
  // Los elementos no se montan hasta el primer encuadre: si se montasen con el
  // zoom provisional (1) y luego se encuadrase, el mapa entero se pintaría dos
  // veces al cargar —la segunda solo para quitar las etiquetas que no caben—.
  const [viewReady, setViewReady] = useState(false);
  useEffect(() => {
    if (panZoom.zoom === labelZoom) return;
    const t = setTimeout(() => setLabelZoom(panZoom.zoom), LABEL_ZOOM_SETTLE_MS);
    return () => clearTimeout(t);
  }, [panZoom.zoom, labelZoom]);

  const fitView = useCallback(() => {
    const { w, h } = viewportSize();
    // Un encuadre no es un gesto: las etiquetas se ajustan ya, sin esperar.
    if (w === 0 || h === 0) {
      resetView();
      setLabelZoom(1);
    } else {
      const z = fitTo(floorBounds(floorRef.current), w, h);
      if (z !== undefined) setLabelZoom(z);
      lastFitSize.current = { w, h };
      userAdjustedView.current = false;
    }
    setViewReady(true);
  }, [fitTo, resetView, viewportSize]);

  /** Marca la vista como ajustada manualmente (pan, zoom o gesto del usuario). */
  const markUserAdjusted = useCallback(() => { userAdjustedView.current = true; }, []);

  const [minimapDragging, setMinimapDragging] = useState(false);
  const handleMinimapPan = useCallback((panX: number, panY: number) => {
    userAdjustedView.current = true;
    setPanZoom(prev => ({ ...prev, panX, panY }));
  }, [setPanZoom]);

  const zoomAtCenterManual = useCallback((factor: number) => {
    markUserAdjusted();
    zoomAtCenter(factor);
  }, [markUserAdjusted, zoomAtCenter]);

  const handleWheelTracked = useCallback((e: Parameters<typeof handleWheel>[0]) => {
    markUserAdjusted();
    handleWheel(e);
  }, [markUserAdjusted, handleWheel]);

  // Re-encuadra cuando cambia la disposición (girar el dispositivo, abrir el
  // panel, pasar a compacto). Sin esto el mapa quedaba fuera de pantalla tras
  // un cambio de tamaño, porque el encuadre solo ocurría al montar.
  //
  // La señal la manda el padre, que ya mide su contenedor, en lugar de observar
  // aquí el tamaño del `<svg>`: así se capta también el caso en que el lienzo
  // cambia de ancho sin que lo haga el editor (al abrirse el panel lateral).
  //
  // Se respeta el encuadre manual: si el usuario ya movió la vista, no se toca.
  useEffect(() => {
    if (userAdjustedView.current || pendingFocus.current) return;
    const { w, h } = viewportSize();
    if (w === 0 || h === 0) return;
    const { w: lw, h: lh } = lastFitSize.current;
    if (Math.abs(lw - w) < 1 && Math.abs(lh - h) < 1) return;
    fitView();
  }, [layoutSignal, fitView, viewportSize]);

  // ── Expose callbacks ────────────────────────────────────────────────────────
  useEffect(() => {
    onRegisterZoomBy?.(zoomAtCenterManual);
    onRegisterResetView?.(fitView);
    onRegisterFitView?.(fitView);
  }, [onRegisterZoomBy, onRegisterResetView, onRegisterFitView, zoomAtCenterManual, fitView]);

  useEffect(() => { onZoomChange?.(panZoom.zoom); }, [panZoom.zoom, onZoomChange]);


  // Encuadre inicial: la planta puede estar en cualquier coordenada, así que
  // un pan fijo de 80,80 dejaba mapas importados fuera de la pantalla.
  const didFit = useRef(false);
  useEffect(() => {
    if (didFit.current) return;
    didFit.current = true;
    // Tras el primer layout, cuando el SVG ya tiene tamaño.
    const raf = requestAnimationFrame(() => { if (!pendingFocus.current) fitView(); });
    return () => cancelAnimationFrame(raf);
  }, [fitView]);

  // ── Hover ───────────────────────────────────────────────────────────────────
  const hoverIdRef = useRef<string | null>(null);
  const isRoundType = useCallback(
    (type: string) => elementTypeDefs.get(type)?.shape === 'circle',
    [elementTypeDefs],
  );
  // Al desmontarse (cambio de planta) con un elemento bajo el ratón, se avisa
  // de que ya no lo está.
  const onHoverRef = useRef(onElementHover);
  onHoverRef.current = onElementHover;
  useEffect(() => () => {
    if (hoverIdRef.current !== null) onHoverRef.current?.(null);
  }, []);

  // ── Enfoque de un elemento ──────────────────────────────────────────────────
  // Elemento resaltado tras un enfoque (anillo que late ~2 s).
  const [highlight, setHighlight] = useState<{ id: string; seq: number } | null>(null);

  /**
   * Centra el elemento con algo de contexto alrededor (unas seis veces su
   * tamaño, como mínimo 240 unidades): encuadrar solo el elemento acercaba
   * tanto que no se sabía dónde estaba.
   */
  const focusElement = useCallback((id: string, seq: number) => {
    const el = floorRef.current.elements.find(e => e.id === id);
    const { w, h } = viewportSize();
    if (!el || w === 0 || h === 0) return false;
    const f = elementFootprint(el);
    const ctx = Math.max(Math.max(f.width, f.height) * 6, 240);
    const z = fitTo(
      { x: f.x + f.width / 2 - ctx / 2, y: f.y + f.height / 2 - ctx / 2, width: ctx, height: ctx },
      w, h, 24,
    );
    if (z !== undefined) setLabelZoom(z);
    userAdjustedView.current = true;
    setViewReady(true);
    setHighlight({ id, seq });
    return true;
  }, [fitTo, viewportSize]);

  // Después del encuadre inicial (que también va en un fotograma): al cambiar
  // de planta el lienzo se monta de nuevo y primero se encuadra la planta.
  useEffect(() => {
    if (!focusRequest) return;
    const raf = requestAnimationFrame(() => {
      const ok = focusElement(focusRequest.id, focusRequest.seq);
      // Si no se pudo (elemento inexistente o lienzo sin tamaño), el
      // encuadre inicial que se saltó se hace ahora.
      if (!ok && pendingFocus.current) fitView();
      pendingFocus.current = null;
    });
    return () => cancelAnimationFrame(raf);
  }, [focusRequest, focusElement, fitView]);

  useEffect(() => {
    if (!highlight) return;
    const t = setTimeout(() => setHighlight(null), 2400);
    return () => clearTimeout(t);
  }, [highlight]);

  // ── Prevent passive wheel ───────────────────────────────────────────────────
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const prevent = (e: WheelEvent) => e.preventDefault();
    el.addEventListener('wheel', prevent, { passive: false });
    return () => el.removeEventListener('wheel', prevent);
  }, []);

  // ── Coordinate helper ───────────────────────────────────────────────────────
  const toCanvas = useCallback((clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const { panX, panY, zoom } = panZoomRef.current;
    return { x: (clientX - rect.left - panX) / zoom, y: (clientY - rect.top - panY) / zoom };
  }, []);

  // ── Wall snap helper ─────────────────────────────────────────────────────────
  const findSnapNode = useCallback((
    cx: number, cy: number,
    excludeId?: string | null,
  ): WallNode | null => {
    const threshold = SNAP_PX / panZoomRef.current.zoom;
    const candidates = excludeId
      ? floor.wallNodes.filter(n => n.id !== excludeId)
      : floor.wallNodes;
    return findNearestNode(cx, cy, candidates, threshold) as WallNode | null;
  }, [floor.wallNodes]);

  /** Recorta un punto libre al interior del área de la planta. */
  const clampToArea = useCallback((cx: number, cy: number): { x: number; y: number } => {
    const { area } = floor;
    if (area.shape === 'rect') {
      const ax = area.x ?? 0, ay = area.y ?? 0;
      const aw = area.width ?? 0, ah = area.height ?? 0;
      return {
        x: Math.max(ax, Math.min(ax + aw, cx)),
        y: Math.max(ay, Math.min(ay + ah, cy)),
      };
    }
    if (area.shape === 'polygon') {
      const pts = area.points ?? [];
      if (pts.length < 3 || insideFloor(cx, cy, floor)) return { x: cx, y: cy };
      let bestDist = Infinity, bx = cx, by = cy;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax2, ay2] = pts[j], [bx2, by2] = pts[i];
        const dx = bx2 - ax2, dy = by2 - ay2;
        const len2 = dx * dx + dy * dy;
        const t = len2 > 0 ? Math.max(0, Math.min(1, ((cx - ax2) * dx + (cy - ay2) * dy) / len2)) : 0;
        const nx = ax2 + t * dx, ny = ay2 + t * dy;
        const dist = (cx - nx) ** 2 + (cy - ny) ** 2;
        if (dist < bestDist) { bestDist = dist; bx = nx; by = ny; }
      }
      return { x: bx, y: by };
    }
    return { x: cx, y: cy };
  }, [floor]);

  // ── SVG pointer events ───────────────────────────────────────────────────────
  const handleSvgPointerDown = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') {
      touchPoints.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // Segundo dedo: pasa a gesto de dos dedos y descarta la acción en curso.
      if (touchPoints.current.size === 2) {
        beginPinch();
        return;
      }
      if (touchPoints.current.size > 2) return;
    }

    if (e.button === 1 || (e.button === 0 && tool === 'PAN')) {
      markUserAdjusted();
      handlePanPointerDown(e);
      return;
    }
    if (e.button !== 0) return;

    const raw = toCanvas(e.clientX, e.clientY);
    const { x: cx, y: cy } = snapPoint(raw.x, raw.y, gridSize, snapEnabled);

    // ── WALL mode ──
    if (tool === 'WALL') {
      if (!wallDraw) {
        // First click: reject if outside floor
        if (!insideFloor(cx, cy, floor)) return;
        const snapNode = findSnapNode(cx, cy, null);
        const sx = snapNode ? snapNode.x : cx;
        const sy = snapNode ? snapNode.y : cy;
        setWallDraw({
          startX: sx, startY: sy,
          snapStartNode: snapNode,
          previewX: cx, previewY: cy,
          snapEndNode: null,
        });
      } else {
        // Second click: complete the wall
        // Snapped node is always a valid existing point; free point is clamped to floor
        // Mayús: ángulo fijo a múltiplos de 45° (sin enganchar a nodos, que
        // romperían el ángulo).
        const snapNode = e.shiftKey ? null : findSnapNode(cx, cy, wallDraw.snapStartNode?.id ?? null);
        const target = e.shiftKey ? constrainAngle(wallDraw.startX, wallDraw.startY, cx, cy) : { x: cx, y: cy };
        const end = snapNode
          ? { x: snapNode.x, y: snapNode.y }
          : clampToArea(target.x, target.y);

        // Ignore zero-length walls
        const dist = Math.hypot(end.x - wallDraw.startX, end.y - wallDraw.startY);
        let createdEndId: string | undefined;
        if (dist > 2) {
          createdEndId = onAddWall?.(
            wallDraw.startX, wallDraw.startY,
            end.x, end.y,
            wallDraw.snapStartNode?.id ?? null,
            snapNode?.id ?? null,
          );
        }

        // Encadena la siguiente pared desde el nodo REAL recién creado. Antes
        // se perdía el id cuando el extremo era un punto libre, y la pared
        // siguiente generaba un nodo duplicado en la misma posición (sin
        // mitre en la unión y sin limpieza al borrar).
        const chainNodeId = snapNode?.id ?? createdEndId ?? null;
        setWallDraw({
          startX: end.x, startY: end.y,
          snapStartNode: chainNodeId ? { id: chainNodeId, x: end.x, y: end.y } : null,
          previewX: cx, previewY: cy,
          snapEndNode: null,
        });
      }
      return;
    }

    if (tool === 'PLACE') {
      onPlaceElement(cx, cy);
      return;
    }

    if (tool === 'SELECT') {
      const additive = e.ctrlKey || e.metaKey || e.shiftKey;
      lassoStart.current = { cx, cy, additive };
      setLasso({ x: cx, y: cy, w: 0, h: 0 });
    }
  }, [handlePanPointerDown, tool, toCanvas, gridSize, snapEnabled,
      wallDraw, floor, findSnapNode, clampToArea, onAddWall, onPlaceElement, beginPinch, markUserAdjusted]);

  const handleSvgPointerMove = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch' && touchPoints.current.has(e.pointerId)) {
      touchPoints.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Gesto de dos dedos: escala por la variación de distancia y desplaza por
    // la del punto medio, todo en una sola actualización de estado.
    if (pinchRef.current) {
      const p = readPinch();
      if (!p) return;
      const prev = pinchRef.current;
      const scale = prev.dist > 0 ? p.dist / prev.dist : 1;
      gesture(scale, p.midX, p.midY, p.midX - prev.midX, p.midY - prev.midY);
      pinchRef.current = p;
      return;
    }

    handlePanPointerMove(e);

    const raw = toCanvas(e.clientX, e.clientY);

    // Hover: solo con ratón/lápiz y sin botones pulsados (no durante un
    // arrastre, un lazo o un pan).
    if (onElementHover && e.pointerType !== 'touch') {
      const hit = e.buttons === 0
        ? elementAt(floorRef.current.elements, raw.x, raw.y, isRoundType)?.id ?? null
        : hoverIdRef.current;
      if (hit !== hoverIdRef.current) {
        hoverIdRef.current = hit;
        onElementHover(hit);
      }
    }
    const { x: cx, y: cy } = snapPoint(raw.x, raw.y, gridSize, snapEnabled);

    if (tool === 'PLACE') {
      if (e.pointerType !== 'touch') setPlaceHover(prev => (prev && prev.x === cx && prev.y === cy ? prev : { x: cx, y: cy }));
      return;
    }

    if (tool === 'WALL' && wallDraw) {
      const snapNode = e.shiftKey ? null : findSnapNode(cx, cy, wallDraw.snapStartNode?.id ?? null);
      const p = e.shiftKey ? constrainAngle(wallDraw.startX, wallDraw.startY, cx, cy) : { x: cx, y: cy };
      setWallDraw(prev => prev
        ? { ...prev, previewX: p.x, previewY: p.y, snapEndNode: snapNode }
        : null,
      );
      return;
    }

    if (tool === 'SELECT' && lassoStart.current) {
      const lx = Math.min(cx, lassoStart.current.cx);
      const ly = Math.min(cy, lassoStart.current.cy);
      setLasso({ x: lx, y: ly, w: Math.abs(cx - lassoStart.current.cx), h: Math.abs(cy - lassoStart.current.cy) });
    }
  }, [handlePanPointerMove, tool, toCanvas, gridSize, snapEnabled, wallDraw, findSnapNode,
      readPinch, gesture, onElementHover, isRoundType]);

  const handleSvgPointerUp = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') touchPoints.current.delete(e.pointerId);
    // Al levantar un dedo el gesto termina; el que queda NO reanuda el lazo,
    // o al soltar un pinch se seleccionaría sin querer.
    if (pinchRef.current) {
      endPinch();
      handlePanPointerUp(e);
      return;
    }

    handlePanPointerUp(e);

    const start = lassoStart.current;
    if (start && lasso) {
      const minSize = 4 / panZoomRef.current.zoom;
      if (lasso.w > minSize || lasso.h > minSize) {
        const ids = floor.elements
          .filter(el => {
            // Los bloqueados no entran en el lazo (sí con un clic).
            if (el.locked) return false;
            // Se usa la huella real (con rotación) del elemento, no su caja sin
            // girar, para que el lazo atrape también los elementos rotados.
            const f = elementFootprint(el);
            return rectsIntersect(lasso, { x: f.x, y: f.y, w: f.width, h: f.height });
          })
          .map(el => el.id);
        if (ids.length > 0) onSelectSet(ids, start.additive);
        else if (!start.additive) onClearSelection();
      } else if (!start.additive) {
        // Clic en vacío: deselecciona (elementos y pared).
        onClearSelection();
        onSelectWall?.(null);
      }
      lassoStart.current = null;
      setLasso(null);
    }
  }, [handlePanPointerUp, lasso, floor.elements, onSelectSet, onClearSelection, onSelectWall, endPinch]);

  const handleSvgPointerCancel = useCallback((e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'touch') touchPoints.current.delete(e.pointerId);
    if (pinchRef.current) endPinch();
    handlePanPointerUp(e);
    lassoStart.current = null;
    setLasso(null);
  }, [handlePanPointerUp, endPinch]);

  const handleContextMenu = useCallback((e: ReactMouseEvent<SVGSVGElement>) => {
    e.preventDefault();
    // Right-click cancels in-progress wall drawing
    if (tool === 'WALL') setWallDraw(null);
  }, [tool]);

  // ── Derived ──────────────────────────────────────────────────────────────────
  const cursor = isPanning || isPinching ? 'grabbing'
    : tool === 'PAN'    ? 'grab'
    : tool === 'WALL'   ? 'crosshair'
    : tool === 'PLACE'  ? 'crosshair'
    : tool === 'ERASE'  ? 'crosshair'
    : 'default';

  const { panX, panY, zoom } = panZoom;

  // Recuadro de grupo: solo con dos o más seleccionados que EXISTAN en la
  // planta (la selección puede ir un render por detrás de un deshacer) y en
  // modo edición.
  const groupMode = tool === 'SELECT' && !readOnly && !onViewerElementClick && selectedIds.size > 1;
  const selectedElements = useMemo(
    () => (groupMode ? floor.elements.filter(el => selectedIds.has(el.id) && !el.locked) : []),
    [groupMode, floor.elements, selectedIds],
  );
  const showGroupBox = selectedElements.length > 1;
  const highlightEl = highlight ? floor.elements.find(e => e.id === highlight.id) : undefined;

  // Preview wall path (while drawing)
  const previewPath = wallDraw && (() => {
    const ex = wallDraw.snapEndNode?.x ?? wallDraw.previewX;
    const ey = wallDraw.snapEndNode?.y ?? wallDraw.previewY;
    const dist = Math.hypot(ex - wallDraw.startX, ey - wallDraw.startY);
    return dist > 2
      ? wallSegmentPath(wallDraw.startX, wallDraw.startY, ex, ey, DEFAULT_THICKNESS, null, null)
      : null;
  })();

  // Cota de la pared en trazado: longitud y ángulo, junto a su punto medio.
  const previewMeasure = wallDraw && previewPath ? (() => {
    const ex = wallDraw.snapEndNode?.x ?? wallDraw.previewX;
    const ey = wallDraw.snapEndNode?.y ?? wallDraw.previewY;
    const len = Math.hypot(ex - wallDraw.startX, ey - wallDraw.startY);
    const text = `${formatLength(len, measureUnit)} · ${segmentAngle(wallDraw.startX, wallDraw.startY, ex, ey)}°`;
    // Desplazada en perpendicular para no tapar la pared.
    const nx = -(ey - wallDraw.startY) / len, ny = (ex - wallDraw.startX) / len;
    const off = 18 / zoom;
    return { x: (wallDraw.startX + ex) / 2 + nx * off, y: (wallDraw.startY + ey) / 2 + ny * off, text };
  })() : null;

  return (
    <>
    <svg
      ref={svgRef}
      className="w-full h-full select-none outline-none"
      // `touchAction: none` es imprescindible para que el navegador no se
      // quede con los gestos táctiles (scroll/pinch) antes que el editor.
      style={{ cursor, display: 'block', touchAction: 'none' }}
      onWheel={handleWheelTracked}
      onPointerDown={handleSvgPointerDown}
      onPointerMove={handleSvgPointerMove}
      onPointerUp={handleSvgPointerUp}
      onPointerCancel={handleSvgPointerCancel}
      onPointerLeave={() => {
        setPlaceHover(null);
        if (hoverIdRef.current !== null) { hoverIdRef.current = null; onElementHover?.(null); }
      }}
      onContextMenu={handleContextMenu}
    >
      {/* `--vme-zoom` permite a los elementos ajustar el texto al zoom por CSS,
          sin re-renderizarse (ver `ElementNode` y `labelZoom`). */}
      {/* Mientras dura un zoom, las etiquetas se retiran del árbol de
          maquetación (display: none): Chrome rehace el texto SVG entero con
          cada cambio de escala. Vuelven al detenerse el zoom. */}
      <style>{`.${domUid}-zooming .vme-label{display:none}`
        + `@keyframes ${domUid}-pulse{0%{opacity:1;stroke-width:3px}100%{opacity:0;stroke-width:12px}}`
        + `.${domUid}-pulse{animation:${domUid}-pulse .8s ease-out 3}`
        + `@media (prefers-reduced-motion:reduce){.${domUid}-pulse{animation:none}}`}</style>
      <g
        className={zoom !== labelZoom ? `${domUid}-zooming` : undefined}
        transform={`translate(${panX}, ${panY}) scale(${zoom})`}
        style={{
          '--vme-zoom': labelZoom,
          // Durante un pan el grupo va en su propia capa compuesta: el
          // navegador desplaza la textura ya pintada en vez de volver a
          // rasterizar el mapa en cada fotograma (con 2.000 elementos y
          // etiquetas, de ~18 ms a ~1 ms de raster por fotograma). Solo
          // durante el pan: con la capa activa, cada cambio de ESCALA la
          // re-rasteriza entera y el zoom sale más caro.
          willChange: isPanning || minimapDragging ? 'transform' : undefined,
        } as CSSProperties}
      >
        {/* Canvas background */}
        <rect
          x={-PLANE} y={-PLANE} width={PLANE * 2} height={PLANE * 2}
          fill={palette.canvasBg}
          style={{ pointerEvents: 'none' }}
        />

        {/* Grid */}
        {showGrid && (
          <GridOverlay gridSize={gridSize} zoom={zoom} palette={palette} uid={domUid} />
        )}

        {/* Artboard */}
        <Artboard
          area={floor.area}
          onResize={area => onAreaResize({ ...floor, area })}
          onMove={onAreaMove}
          onMoveCommit={onAreaMoveCommit}
          onResizeCommit={area => onAreaResizeCommit?.({ ...floor, area })}
          svgRef={svgRef}
          panZoomRef={panZoomRef}
          zoom={zoom}
          palette={palette}
          uid={domUid}
          coarse={coarse}
          readOnly={readOnly || tool !== 'SELECT'}
        />

        {/* Walls */}
        <WallLayer
          nodes={floor.wallNodes}
          walls={floor.walls}
          zoom={zoom}
          tool={tool}
          palette={palette}
          selectedWallId={selectedWallId}
          onSelectWall={readOnly ? undefined : onSelectWall}
          onDeleteWall={onDeleteWall}
        />

        {/* Elements: capa memoizada, ajena a pan/zoom/lazo (ver ElementsLayer) */}
        {viewReady && <ElementsLayer
          elements={floor.elements}
          elementTypeDefs={elementTypeDefs}
          selectedIds={selectedIds}
          tool={tool}
          zoom={zoom}
          labelZoom={labelZoom}
          svgRef={svgRef}
          panZoomRef={panZoomRef}
          snapEnabled={snapEnabled}
          gridSize={gridSize}
          palette={palette}
          coarse={coarse}
          statusMap={statusMap}
          onSelect={onSelectElement}
          onMove={onMoveElement}
          onMoveCommit={onMoveCommit}
          onResize={onResizeElement}
          onResizeCommit={onResizeCommit}
          onRotate={onRotateElement}
          onRotateCommit={onRotateCommit}
          onDelete={onDeleteElement}
          onViewerClick={onViewerElementClick}
        />}

        {/* Resaltado del elemento enfocado */}
        {highlightEl && (
          <g transform={`rotate(${highlightEl.rotation}, ${highlightEl.x + highlightEl.width / 2}, ${highlightEl.y + highlightEl.height / 2})`}
             style={{ pointerEvents: 'none' }}>
            <rect
              data-vme-highlight={highlightEl.id}
              key={highlight?.seq}
              className={`${domUid}-pulse`}
              x={highlightEl.x - 6 / zoom} y={highlightEl.y - 6 / zoom}
              width={highlightEl.width + 12 / zoom} height={highlightEl.height + 12 / zoom}
              rx={6 / zoom}
              fill="none" stroke={palette.accent} strokeWidth={3}
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )}

        {/* Guías inteligentes del arrastre */}
        {guides && guides.length > 0 && (
          <g data-vme-guides="" stroke={palette.guide} strokeWidth={1 / zoom} style={{ pointerEvents: 'none' }}>
            {guides.map(g => {
              const ext = 8 / zoom;
              return g.axis === 'x'
                ? <line key={`x${g.pos}`} x1={g.pos} x2={g.pos} y1={g.from - ext} y2={g.to + ext} />
                : <line key={`y${g.pos}`} y1={g.pos} y2={g.pos} x1={g.from - ext} x2={g.to + ext} />;
            })}
          </g>
        )}

        {/* Silueta del bloque a colocar */}
        {tool === 'PLACE' && placeHover && placePreview && placePreview.length > 0 && (
          <g
            data-vme-place-preview=""
            transform={`translate(${placeHover.x}, ${placeHover.y})`}
            fill={palette.accent} fillOpacity={0.12}
            stroke={palette.accent} strokeWidth={1 / zoom}
            strokeDasharray={`${4 / zoom},${3 / zoom}`}
            style={{ pointerEvents: 'none' }}
          >
            {placePreview.map(c => (
              <rect key={`${c.row}-${c.col}`} x={c.x} y={c.y} width={c.width} height={c.height} rx={2} />
            ))}
          </g>
        )}

        {/* Recuadro de la selección múltiple (girar / escalar el grupo) */}
        {showGroupBox && onGroupTransform && onGroupTransformCommit && (
          <SelectionOverlay
            elements={selectedElements}
            zoom={zoom}
            svgRef={svgRef}
            panZoomRef={panZoomRef}
            palette={palette}
            coarse={coarse}
            onTransform={onGroupTransform}
            onTransformCommit={onGroupTransformCommit}
          />
        )}

        {/* Lasso rectangle */}
        {lasso && lasso.w > 0 && lasso.h > 0 && (
          <rect
            x={lasso.x} y={lasso.y} width={lasso.w} height={lasso.h}
            fill={palette.accent}
            fillOpacity={0.08}
            stroke={palette.accent}
            strokeWidth={1 / zoom}
            strokeDasharray={`${4 / zoom},${2 / zoom}`}
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* ── Wall draw preview ── */}
        {wallDraw && (
          <>
            {/* Preview wall body */}
            {previewPath && (
              <path
                d={previewPath}
                fill={palette.previewFill}
                fillOpacity={0.45}
                stroke={palette.accent}
                strokeWidth={1 / zoom}
                strokeDasharray={`${5 / zoom},${3 / zoom}`}
                style={{ pointerEvents: 'none' }}
              />
            )}
            {previewMeasure && (
              <g data-vme-wall-measure="" style={{ pointerEvents: 'none' }}
                 transform={`translate(${previewMeasure.x}, ${previewMeasure.y}) scale(${1 / zoom})`}>
                <rect
                  x={-(previewMeasure.text.length * 3.4 + 6)} y={-9}
                  width={previewMeasure.text.length * 6.8 + 12} height={18} rx={4}
                  fill={palette.handleFill} stroke={palette.accent} strokeWidth={1}
                />
                <text
                  textAnchor="middle" dominantBaseline="central"
                  fill={palette.accent} style={{ fontSize: 11, fontWeight: 600, userSelect: 'none' }}
                >
                  {previewMeasure.text}
                </text>
              </g>
            )}
            {/* Start node anchor */}
            <circle
              cx={wallDraw.startX} cy={wallDraw.startY}
              r={5 / zoom}
              fill={palette.accent} stroke={palette.handleFill} strokeWidth={1.5 / zoom}
              style={{ pointerEvents: 'none' }}
            />
            {/* Snap ring around the nearest end node */}
            {wallDraw.snapEndNode && (
              <circle
                cx={wallDraw.snapEndNode.x} cy={wallDraw.snapEndNode.y}
                r={9 / zoom}
                fill="none" stroke={palette.accent} strokeWidth={2 / zoom}
                style={{ pointerEvents: 'none' }}
              />
            )}
          </>
        )}
      </g>
    </svg>

    {minimap && (
      <Minimap
        floor={floor}
        palette={palette}
        panZoom={panZoom}
        svgRef={svgRef}
        onPan={handleMinimapPan}
        onDragChange={setMinimapDragging}
        options={minimap}
      />
    )}

    {/* En táctil no hay clic derecho ni tecla Escape, así que el trazado de
        pared quedaría atrapado sin forma de cancelarlo. */}
    {wallDraw && coarse && (
      <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none">
        <div className="flex items-center gap-3 rounded-full bg-[color-mix(in_oklab,var(--nui-scrim,oklch(21%_.034_264.665))_90%,transparent)] px-4 py-2 text-xs text-white shadow-lg pointer-events-auto">
          <span>Toca para fijar el siguiente punto</span>
          <button
            type="button"
            onClick={() => setWallDraw(null)}
            className="cursor-pointer rounded-full bg-white/20 px-3 py-1 font-medium"
          >
            Cancelar
          </button>
        </div>
      </div>
    )}
    </>
  );
}

/**
 * Memoizado: el editor se re-renderiza con cada paso de zoom (para el
 * porcentaje de la barra) y eso no debe repintar el lienzo, que ya está al día.
 */
export const EditorCanvas = memo(EditorCanvasImpl);
