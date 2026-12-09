import { useState, useCallback, useEffect, useRef, useMemo, forwardRef, useImperativeHandle } from 'react';
import type { ForwardedRef } from 'react';
import type { CSSProperties } from 'react';
import type {
  VenueMapEditorProps,
  VenueMap,
  Floor,
  MapElement,
  WallNode,
  Wall,
  ToolMode,
  FloorArea,
  AreaShape,
  ElementLibrary,
  DomainConfig,
  VenueMapHandle,
  MinimapOptions,
} from './types';
import type { ElementTypeDef } from './types';
import { useLibraryStorage } from './hooks/useLibraryStorage';
import { useVenueTheme, resolvePalette } from './theme';
import { useContainerSize } from './hooks/useContainerSize';
import { useCoarsePointer } from './hooks/usePointerCapabilities';
import { Toolbar } from './components/Toolbar';
import type { PaletteGroup } from './components/Toolbar';
import { EditorCanvas } from './components/EditorCanvas';
import { PropertiesPanel } from './components/PropertiesPanel';
import { FloorTabs } from './components/FloorTabs';
import { MapNameField } from './components/MapNameField';
import { StatusLegend } from './components/StatusLegend';
import { ElementSearch } from './components/ElementSearch';
import { floorOfElement } from './utils/search';
import { downloadBlob, exportBounds, exportFileName, pngScale, svgToPng } from './utils/exportImage';
import type { ExportImageOptions, ImageFormat } from './utils/exportImage';
import { renderFloorSvg } from './components/ExportFloor';
import { buildStatusMap, legendEntries } from './utils/status';
import { bg, border } from '../../theme/tokens';
import { useHistory } from './hooks/useHistory';
import { useSelection } from './hooks/useSelection';
import { genId } from './utils/idGen';
import { boundsOf, containToFloor, elementFootprint, pointInPolygon } from './utils/collision';
import type { Rect } from './utils/collision';
import { isClickable } from './utils/interaction';
import { readVenueMapJson, readLibraryJson } from './utils/mapSchema';
import { containGroup, selectionBounds, translateGroup } from './utils/groupTransform';
import type { ElementGeom } from './utils/groupTransform';
import { DEFAULT_PLACE_GRID, gridBlock, normalizePlaceGrid } from './utils/placement';
import type { PlaceGrid } from './utils/placement';
import { copyToClipboard, pasteFromClipboard } from './utils/clipboard';
import type { ElementClipboard } from './utils/clipboard';
import { reorderElements } from './utils/zOrder';
import type { ZOrderOp } from './utils/zOrder';
import { GUIDE_SNAP_PX, snapToGuides } from './utils/guides';
import type { Guide } from './utils/guides';
import { cn } from '../../internal/cn';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createDefaultMap(): VenueMap {
  return {
    id: genId(),
    name: 'Nuevo mapa',
    floors: [
      {
        id: genId(),
        name: 'Planta 1',
        order: 0,
        area: { shape: 'rect', x: 60, y: 60, width: 600, height: 400 },
        wallNodes: [],
        walls: [],
        elements: [],
      },
    ],
  };
}

const DEFAULT_LIBRARY_KEY = 'venueMapEditor:libraries';

/**
 * Deep-merges `incoming` into `existing`:
 * - New groups are added as-is.
 * - Existing groups get their `objects` extended with only the elements
 *   whose `id` is not already present (existing elements are never overwritten).
 */
function mergeLibraries(existing: ElementLibrary, incoming: ElementLibrary): ElementLibrary {
  const result: ElementLibrary = { ...existing };
  for (const [groupId, incomingGroup] of Object.entries(incoming)) {
    if (result[groupId]) {
      const existingIds = new Set(result[groupId].objects.map(o => o.id));
      const newObjects = incomingGroup.objects.filter(o => !existingIds.has(o.id));
      result[groupId] = {
        ...result[groupId],
        objects: [...result[groupId].objects, ...newObjects],
      };
    } else {
      result[groupId] = incomingGroup;
    }
  }
  return result;
}

function updateFloor(map: VenueMap, updatedFloor: Floor): VenueMap {
  return {
    ...map,
    floors: map.floors.map(f => (f.id === updatedFloor.id ? updatedFloor : f)),
  };
}

function rectToPolygon(area: FloorArea): FloorArea {
  const ax = area.x ?? 0;
  const ay = area.y ?? 0;
  const aw = area.width ?? 400;
  const ah = area.height ?? 300;
  return {
    shape: 'polygon',
    points: [
      [ax, ay],
      [ax + aw, ay],
      [ax + aw, ay + ah],
      [ax, ay + ah],
    ],
  };
}

function polygonToRect(area: FloorArea): FloorArea {
  const pts = area.points ?? [];
  if (pts.length === 0) return { shape: 'rect', x: 60, y: 60, width: 400, height: 300 };
  const xs = pts.map(p => p[0]);
  const ys = pts.map(p => p[1]);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return {
    shape: 'rect',
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

const DEFAULT_WALL_THICKNESS = 8;
/** Distancia (unidades de lienzo) por debajo de la cual dos nodos son el mismo. */
const NODE_MERGE_DIST = 0.5;
/** Tiempo que queda a la vista un aviso del editor (importación, librerías). */
const NOTICE_MS = 6000;

const NO_GUIDES: readonly Guide[] = [];

/**
 * Huella de cada elemento, en caché por objeto: durante un arrastre solo
 * cambian los que se mueven, y el resto conserva su identidad (los cambios
 * son inmutables), así que las guías no recalculan miles de giros por
 * fotograma.
 */
const footprintCache = new WeakMap<MapElement, Rect>();
function cachedFootprint(el: MapElement): Rect {
  let f = footprintCache.get(el);
  if (!f) { f = elementFootprint(el); footprintCache.set(el, f); }
  return f;
}

/** Caja del suelo (rectángulo o polígono), objetivo de las guías. */
function areaBounds(area: FloorArea): Rect | null {
  if (area.shape === 'polygon') {
    const pts = area.points ?? [];
    return pts.length >= 3 ? boundsOf(pts) : null;
  }
  const { x = 0, y = 0, width = 0, height = 0 } = area;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

function findFloor(map: VenueMap, floorId: string): Floor | undefined {
  return map.floors.find(f => f.id === floorId) ?? map.floors[0];
}

/**
 * Aplica `fn` a la planta `floorId` del mapa. Si `fn` devuelve la misma
 * planta, devuelve el mismo mapa: el historial lo trata como «sin cambios».
 */
function mapFloor(map: VenueMap, floorId: string, fn: (floor: Floor) => Floor): VenueMap {
  const floor = findFloor(map, floorId);
  if (!floor) return map;
  const next = fn(floor);
  return next === floor ? map : updateFloor(map, next);
}

/** Aplica `fn` a los elementos de `ids` de la planta (o a uno solo). */
function mapElements(
  floor: Floor,
  ids: string | ReadonlySet<string>,
  fn: (el: MapElement) => MapElement,
): Floor {
  const match = typeof ids === 'string' ? (id: string) => id === ids : (id: string) => ids.has(id);
  let changed = false;
  const elements = floor.elements.map(el => {
    if (!match(el.id)) return el;
    const next = fn(el);
    if (next !== el) changed = true;
    return next;
  });
  return changed ? { ...floor, elements } : floor;
}

interface WallIds { nodeA: string; nodeB: string; wall: string }

/**
 * Añade una pared a la planta. Es pura —los ids nuevos llegan en `ids`— para
 * poder calcular el nodo final fuera de la actualización y aplicarla dentro
 * de ella con el mismo resultado.
 *
 * Reutiliza un nodo existente en la misma posición. Sin esto, encadenar
 * paredes o volver sobre un punto ya usado generaba nodos duplicados: las
 * uniones no se ingletaban y al borrar una pared quedaban nodos huérfanos.
 */
function addWallToFloor(
  floor: Floor,
  x1: number, y1: number, x2: number, y2: number,
  snapStartId: string | null, snapEndId: string | null,
  ids: WallIds,
): { floor: Floor; endId: string } {
  const nodes: WallNode[] = [...floor.wallNodes];
  const nodeAt = (x: number, y: number, snapId: string | null, newId: string): string => {
    if (snapId) return snapId;
    const existing = nodes.find(n => Math.hypot(n.x - x, n.y - y) < NODE_MERGE_DIST);
    if (existing) return existing.id;
    nodes.push({ id: newId, x, y });
    return newId;
  };

  const nodeAId = nodeAt(x1, y1, snapStartId, ids.nodeA);
  const nodeBId = nodeAt(x2, y2, snapEndId, ids.nodeB);

  // Una pared que empieza y acaba en el mismo nodo no tiene geometría.
  if (nodeAId === nodeBId) return { floor, endId: nodeBId };

  // Evita duplicar una pared ya existente entre los mismos dos nodos.
  const alreadyExists = floor.walls.some(w =>
    (w.nodeAId === nodeAId && w.nodeBId === nodeBId) ||
    (w.nodeAId === nodeBId && w.nodeBId === nodeAId),
  );
  if (alreadyExists) return { floor, endId: nodeBId };

  const wall: Wall = {
    id: ids.wall,
    nodeAId,
    nodeBId,
    thickness: DEFAULT_WALL_THICKNESS,
    material: 'concrete',
  };
  return { floor: { ...floor, wallNodes: nodes, walls: [...floor.walls, wall] }, endId: nodeBId };
}

// ─── Component ────────────────────────────────────────────────────────────────

function VenueMapEditorImpl({
  domainConfigs,
  domainConfig,
  libraryStorageKey = DEFAULT_LIBRARY_KEY,
  initialMap,
  onChange,
  onCommit,
  width = '100%',
  height = '600px',
  gridSize = 20,
  showGrid: showGridProp = true,
  snapToGrid: snapEnabled = false,
  readOnly = false,
  fixed = false,
  elementStatus,
  statusLegend,
  focusElementId,
  searchable: searchableProp,
  onElementHover,
  minimap: minimapProp,
  onElementClick,
  onElementTypeClick,
  theme: themeSetting = 'auto',
  palette: paletteOverride,
  className,
  containment = 'full',
  smartGuides = true,
  measureUnit,
}: VenueMapEditorProps, ref: ForwardedRef<VenueMapHandle>) {
  const theme = useVenueTheme(themeSetting);
  const palette = useMemo(() => resolvePalette(theme, paletteOverride), [theme, paletteOverride]);
  const containerRef = useRef<HTMLDivElement>(null);
  // La disposición responde al ancho del PROPIO editor, no al del viewport:
  // el componente puede estar embebido en un hueco estrecho de una pantalla
  // grande, donde los breakpoints de viewport darían el layout equivocado.
  const { width: containerW, height: containerH, compact, tight, short } = useContainerSize(containerRef);
  const coarse = useCoarsePointer();
  // Normalise: domainConfigs takes precedence; fall back to legacy domainConfig
  const effectiveConfigs = useMemo<DomainConfig[]>(() => {
    if (domainConfigs && domainConfigs.length > 0) return domainConfigs;
    if (domainConfig) return [domainConfig];
    return [];
  }, [domainConfigs, domainConfig]);
  const initialMapRef = useRef<VenueMap>(initialMap ?? createDefaultMap());

  // ── Persisted libraries — loaded synchronously from localStorage BEFORE the
  //    map renders so all element type definitions are available immediately.
  const [persistedLibs, setPersistedLibs] = useLibraryStorage(libraryStorageKey);

  const { map, isLive, canUndo, canRedo, push, replace, commit, undo, redo, reset: resetHistory } = useHistory(
    initialMapRef.current,
  );
  const { selectedIds, select, selectSet, clear: clearSelection } = useSelection();
  // La selección se lee desde un ref en los manejadores de arrastre: si fuese
  // una dependencia, cambiar la selección renovaría esos manejadores y con
  // ellos se re-renderizarían todos los `ElementNode`.
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;

  // Último mapa renderizado, para los manejadores que necesitan LEER el estado
  // (validar, calcular ids) sin depender de él: si dependiesen de `map`, su
  // identidad cambiaría en cada fotograma de un arrastre y todos los
  // `ElementNode` memoizados se re-renderizarían.
  const mapRef = useRef(map);
  mapRef.current = map;

  const [activeFloorId, setActiveFloorId] = useState<string>(
    () => initialMapRef.current.floors[0]?.id ?? '',
  );
  const [tool, setTool] = useState<ToolMode>('SELECT');
  const [showGrid, setShowGrid] = useState(showGridProp);
  const [zoom, setZoom] = useState(1);
  // Visor (solo lectura): los manejadores estables lo leen de aquí.
  const isViewerRef = useRef(readOnly || fixed);
  isViewerRef.current = readOnly || fixed;
  const searchable = searchableProp ?? !(readOnly || fixed);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  // Guías inteligentes visibles durante un arrastre.
  const [guides, setGuides] = useState<readonly Guide[]>(NO_GUIDES);
  // Alt pulsado: desactiva las guías mientras se mantiene (se escucha en
  // `window` porque durante el arrastre el foco puede estar en cualquier sitio).
  const altHeldRef = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { altHeldRef.current = e.altKey; };
    const onBlur = () => { altHeldRef.current = false; };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
  const [activePlaceTypeId, setActivePlaceTypeId] = useState<string | null>(null);
  // Bloque de colocación: un clic coloca `rows × cols` elementos.
  const [placeGrid, setPlaceGrid] = useState<PlaceGrid>(DEFAULT_PLACE_GRID);
  const handlePlaceGridChange = useCallback((g: PlaceGrid) => setPlaceGrid(normalizePlaceGrid(g)), []);
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);

  // ── Avisos (importación de mapas y librerías) ────────────────────────────
  const [notice, setNotice] = useState<{ kind: 'error' | 'warning'; text: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const zoomByRef = useRef<(factor: number) => void>(() => undefined);
  const resetViewRef = useRef<() => void>(() => undefined);
  // Registradores estables: si fuesen funciones en línea, el efecto de registro
  // del lienzo se re-ejecutaría en cada render.
  const registerZoomBy = useCallback((fn: (factor: number) => void) => { zoomByRef.current = fn; }, []);
  const registerResetView = useCallback((fn: () => void) => { resetViewRef.current = fn; }, []);
  const importInputRef = useRef<HTMLInputElement>(null);
  const libraryInputRef = useRef<HTMLInputElement>(null);

  // ── Effective library: persistedLibs (localStorage) merged with map.libraries
  //    Persisted libs take priority so users can override map-embedded types.
  const effectiveLibs = useMemo<ElementLibrary>(() => ({
    ...(map.libraries ?? {}),
    ...persistedLibs,
  }), [map.libraries, persistedLibs]);

  // ── elementTypeDefs: all domain configs + all libraries ───────────────────
  //    Priority: domainConfigs first (base wins), then library types.
  //    Antes era un ref actualizado en un efecto: el lienzo se renderizaba con
  //    el mapa de tipos anterior cuando cambiaba `domainConfigs` sin que
  //    cambiase el mapa. Como valor derivado, siempre va sincronizado.
  const elementTypeDefs = useMemo(() => {
    const m = new Map<string, ElementTypeDef>();
    for (const cfg of effectiveConfigs) {
      for (const t of cfg.elementTypes) {
        if (!m.has(t.id)) m.set(t.id, t);
      }
    }
    for (const group of Object.values(effectiveLibs)) {
      for (const t of group.objects) {
        if (!m.has(t.id)) m.set(t.id, t);
      }
    }
    return m;
  }, [effectiveConfigs, effectiveLibs]);

  // ── Palette groups: all domain configs + all library groups ───────────────
  const paletteGroups = useMemo<PaletteGroup[]>(() => {
    const groups: PaletteGroup[] = [];
    // One group per DomainConfig that has at least one type
    for (const cfg of effectiveConfigs) {
      if (cfg.elementTypes.length > 0) {
        groups.push({ id: cfg.id, name: cfg.name, types: cfg.elementTypes, isBase: true });
      }
    }
    // One group per library group (persistedLibs take precedence, already merged)
    for (const [gid, group] of Object.entries(effectiveLibs)) {
      groups.push({ id: gid, name: group.name, types: group.objects, isBase: false });
    }
    return groups;
  }, [effectiveConfigs, effectiveLibs]);

  // Auto-select first available element type when nothing is selected
  useEffect(() => {
    if (activePlaceTypeId) return;
    const firstType = paletteGroups[0]?.types[0];
    if (firstType) setActivePlaceTypeId(firstType.id);
  }, [paletteGroups, activePlaceTypeId]);

  // ── Controlled map sync (feedback-loop-safe) ─────────────────────────────
  // Track the last map we emitted so we can distinguish "external" prop changes
  // from echoes of our own onChange calls. Without this, storing onChange output
  // in parent state and passing it back as initialMap would cause an infinite loop.
  const lastEmittedMap = useRef<VenueMap | undefined>(undefined);
  const prevInitial = useRef(initialMap);
  /** Último mapa que entró por `initialMap`: cargarlo no es un cambio del usuario. */
  const externalMap = useRef<VenueMap>(initialMapRef.current);

  // `onChange` se guarda en un ref: si el consumidor pasa una función en línea
  // (`onChange={m => setMap(m)}`), su identidad cambia en cada render y el
  // efecto se dispararía en bucle infinito al re-renderizar el padre.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  useEffect(() => {
    lastEmittedMap.current = map;
    onChangeRef.current?.(map);
  }, [map]);

  // `onCommit` solo avisa de estados confirmados: no durante un gesto en vivo,
  // ni al montar, ni cuando el mapa llega por `initialMap`.
  const lastCommitted = useRef(map);
  useEffect(() => {
    if (isLive || map === lastCommitted.current) return;
    lastCommitted.current = map;
    if (map === externalMap.current) return;
    onCommitRef.current?.(map);
  }, [map, isLive]);

  useEffect(() => {
    if (!initialMap) return;
    if (initialMap === prevInitial.current) return;  // same reference, nothing to do
    prevInitial.current = initialMap;
    if (initialMap === lastEmittedMap.current) return; // echo of our own onChange, skip
    externalMap.current = initialMap;
    // Un mapa que llega de fuera empieza un historial nuevo: deshacer no debe
    // volver al mapa anterior (p. ej. el vacío de antes de cargar el de la
    // API), porque ese deshacer dispararía `onCommit` y la app lo guardaría.
    lastCommitted.current = initialMap;
    resetHistory(initialMap);
    setActiveFloorId(initialMap.floors[0]?.id ?? '');
  }, [initialMap, resetHistory]);

  const activeFloor = findFloor(map, activeFloorId);

  // Al cambiar de planta, la selección anterior apunta a elementos que ya no
  // están en pantalla: se descarta.
  useEffect(() => {
    clearSelection();
    setSelectedWallId(null);
  }, [activeFloorId, clearSelection]);

  // La selección no puede apuntar a elementos que ya no están: deshacer una
  // colocación, importar otro mapa o borrar los dejaría seleccionados «en el
  // aire» (y el recuadro de grupo intentaría englobar elementos inexistentes).
  useEffect(() => {
    if (selectedIds.size === 0 || !activeFloor) return;
    const present = new Set(activeFloor.elements.map(el => el.id));
    const kept = [...selectedIds].filter(id => present.has(id));
    if (kept.length !== selectedIds.size) selectSet(kept);
  }, [activeFloor, selectedIds, selectSet]);

  // ── Actualizaciones de la planta activa ──────────────────────────────────
  // Todas son funcionales (`planta => planta`) y solo dependen del id de la
  // planta: conservan su identidad mientras se edita, y con ellas todos los
  // manejadores de elementos que se pasan a `ElementNode`.
  //
  // - `replaceFloor`: fotograma de un gesto en vivo (sin historial).
  // - `commitFloor` : cierra el gesto con UNA entrada de deshacer, la del
  //   mapa previo al gesto (no la del último fotograma).
  // - `pushFloor`   : cambio atómico (no proviene de un arrastre).
  const replaceFloor = useCallback(
    (fn: (floor: Floor) => Floor) => replace(m => mapFloor(m, activeFloorId, fn)),
    [activeFloorId, replace],
  );
  const commitFloor = useCallback(
    (fn: (floor: Floor) => Floor) => commit(m => mapFloor(m, activeFloorId, fn)),
    [activeFloorId, commit],
  );
  const pushFloor = useCallback(
    (fn: (floor: Floor) => Floor) => push(m => mapFloor(m, activeFloorId, fn)),
    [activeFloorId, push],
  );

  // ── Area resize (handle drag) ────────────────────────────────────────────
  const handleAreaResize = useCallback(
    (updatedFloor: Floor) => replaceFloor(f => ({ ...f, area: updatedFloor.area })),
    [replaceFloor],
  );

  // ── Area resize commit (push to history) ─────────────────────────────────
  const handleAreaResizeCommit = useCallback(
    (updatedFloor: Floor) => commitFloor(f => ({ ...f, area: updatedFloor.area })),
    [commitFloor],
  );

  // ── Area move (body drag) ────────────────────────────────────────────────
  const handleAreaMove = useCallback(
    (dx: number, dy: number) => {
      replaceFloor(floor => {
        const area = floor.area;
        const newArea: FloorArea = area.shape === 'polygon'
          ? { ...area, points: (area.points ?? []).map(([x, y]) => [x + dx, y + dy] as [number, number]) }
          : { ...area, x: (area.x ?? 0) + dx, y: (area.y ?? 0) + dy };
        return {
          ...floor,
          area: newArea,
          wallNodes: floor.wallNodes.map(n => ({ ...n, x: n.x + dx, y: n.y + dy })),
          elements: floor.elements.map(el => ({ ...el, x: el.x + dx, y: el.y + dy })),
        };
      });
    },
    [replaceFloor],
  );

  // ── Area move commit ─────────────────────────────────────────────────────
  // El arrastre de la planta usa `replace` (sin historial) para no generar una
  // entrada por frame; al soltar se confirma el estado final.
  const handleAreaMoveCommit = useCallback(() => commit(m => m), [commit]);

  // ── Area shape toggle ────────────────────────────────────────────────────
  const handleToggleAreaShape = useCallback(() => {
    pushFloor(floor => ({
      ...floor,
      area: floor.area.shape === 'polygon' ? polygonToRect(floor.area) : rectToPolygon(floor.area),
    }));
  }, [pushFloor]);

  // ── Floor operations ─────────────────────────────────────────────────────

  const handleAddFloor = useCallback(() => {
    const id = genId();
    push(m => {
      const maxOrder = m.floors.reduce((acc, f) => Math.max(acc, f.order), -1);
      const newFloor: Floor = {
        id,
        name: `Planta ${m.floors.length + 1}`,
        order: maxOrder + 1,
        area: { shape: 'rect', x: 60, y: 60, width: 600, height: 400 },
        wallNodes: [],
        walls: [],
        elements: [],
      };
      return { ...m, floors: [...m.floors, newFloor] };
    });
    setActiveFloorId(id);
  }, [push]);

  // El manejador del consumidor va en un ref (suele ser una función en línea).
  const onElementHoverRef = useRef(onElementHover);
  onElementHoverRef.current = onElementHover;
  const handleHover = useCallback((id: string | null) => {
    const floor = findFloor(mapRef.current, activeFloorId);
    onElementHoverRef.current?.(id ? floor?.elements.find(e => e.id === id) ?? null : null);
  }, [activeFloorId]);

  const typeLabel = useCallback((t: string) => elementTypeDefs.get(t)?.label ?? t, [elementTypeDefs]);

  // ── Enfoque de un elemento (buscador, `focusElementId`) ─────────────────
  const [focusRequest, setFocusRequest] = useState<{ id: string; seq: number } | null>(null);
  const focusSeq = useRef(0);
  const [searchSignal, setSearchSignal] = useState(0);

  /** Va a la planta del elemento, lo centra y lo resalta; en el editor lo selecciona. */
  const focusElement = useCallback((id: string) => {
    const floorId = floorOfElement(mapRef.current, id);
    if (!floorId) return false;
    setActiveFloorId(floorId);
    setFocusRequest({ id, seq: ++focusSeq.current });
    if (!isViewerRef.current) { setSelectedWallId(null); select(id, false); }
    return true;
  }, [select]);

  useEffect(() => {
    if (focusElementId) focusElement(focusElementId);
  }, [focusElementId, focusElement]);

  const handleRenameMap = useCallback(
    (name: string) => push(m => (m.name === name ? m : { ...m, name })),
    [push],
  );

  const handleRenameFloor = useCallback(
    (id: string, name: string) => {
      push(m => {
        const floor = m.floors.find(f => f.id === id);
        if (!floor || floor.name === name) return m;
        return updateFloor(m, { ...floor, name });
      });
    },
    [push],
  );

  const handleDeleteFloor = useCallback(
    (id: string) => {
      const current = mapRef.current;
      if (current.floors.length <= 1) return;
      push(m => (m.floors.length <= 1 ? m : { ...m, floors: m.floors.filter(f => f.id !== id) }));
      if (activeFloorId === id) {
        setActiveFloorId(current.floors.find(f => f.id !== id)?.id ?? '');
      }
    },
    [push, activeFloorId],
  );

  const handleReorderFloor = useCallback(
    (id: string, direction: 'left' | 'right') => {
      push(m => {
        const sorted = m.floors.slice().sort((a, b) => a.order - b.order);
        const idx = sorted.findIndex(f => f.id === id);
        if (idx < 0) return m;
        const swapIdx = direction === 'left' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= sorted.length) return m;
        const a = sorted[idx];
        const b = sorted[swapIdx];
        const floors = m.floors.map(f => {
          if (f.id === a.id) return { ...f, order: b.order };
          if (f.id === b.id) return { ...f, order: a.order };
          return f;
        });
        return { ...m, floors };
      });
    },
    [push],
  );

  // ── Export / Import ──────────────────────────────────────────────────────

  const handleExportMap = useCallback(() => {
    const current = mapRef.current;
    const blob = new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' });
    downloadBlob(blob, exportFileName(current.name, undefined, 'json'));
  }, []);

  const handleImportMap = useCallback(
    (file: File) => {
      file.text().then(
        text => {
          const { value, error, warnings } = readVenueMapJson(text);
          if (!value) {
            setNotice({ kind: 'error', text: `No se pudo importar «${file.name}»: ${error}` });
            return;
          }
          push(value);
          setActiveFloorId(value.floors[0]?.id ?? '');
          setNotice(warnings.length > 0 ? { kind: 'warning', text: warnings.join(' ') } : null);
        },
        () => setNotice({ kind: 'error', text: `No se pudo leer «${file.name}».` }),
      );
    },
    [push],
  );

  const handleLoadLibrary = useCallback(
    (file: File) => {
      file.text().then(
        text => {
          const { value: parsed, error, warnings } = readLibraryJson(text);
          if (!parsed) {
            setNotice({ kind: 'error', text: `No se pudo cargar «${file.name}»: ${error}` });
            return;
          }
          // 1. Persist to localStorage — new groups added, existing groups get
          //    only the new element IDs appended (no overwrites).
          setPersistedLibs(mergeLibraries(persistedLibs, parsed));
          // 2. Same deep-merge into map.libraries for portability.
          push(m => ({ ...m, libraries: mergeLibraries(m.libraries ?? {}, parsed) }));
          setNotice(warnings.length > 0 ? { kind: 'warning', text: warnings.join(' ') } : null);
        },
        () => setNotice({ kind: 'error', text: `No se pudo leer «${file.name}».` }),
      );
    },
    [push, persistedLibs, setPersistedLibs],
  );

  const handleRemoveLibraryGroup = useCallback(
    (groupId: string) => {
      // Remove from localStorage
      const newPersistedLibs = { ...persistedLibs };
      delete newPersistedLibs[groupId];
      setPersistedLibs(newPersistedLibs);
      // Remove from map.libraries too
      push(m => {
        if (!m.libraries?.[groupId]) return m;
        const libs = { ...m.libraries };
        delete libs[groupId];
        return { ...m, libraries: Object.keys(libs).length > 0 ? libs : undefined };
      });
    },
    [push, persistedLibs, setPersistedLibs],
  );

  // ── Wall operations ──────────────────────────────────────────────────────

  const handleAddWall = useCallback(
    (x1: number, y1: number, x2: number, y2: number,
     snapStartId: string | null, snapEndId: string | null): string | undefined => {
      const floor = findFloor(mapRef.current, activeFloorId);
      if (!floor) return undefined;
      const ids: WallIds = { nodeA: genId(), nodeB: genId(), wall: genId() };
      // El id del nodo final se necesita YA (para encadenar la siguiente
      // pared); la actualización repite el mismo cálculo puro sobre el estado
      // más reciente.
      const { endId } = addWallToFloor(floor, x1, y1, x2, y2, snapStartId, snapEndId, ids);
      pushFloor(f => addWallToFloor(f, x1, y1, x2, y2, snapStartId, snapEndId, ids).floor);
      return endId;
    },
    [activeFloorId, pushFloor],
  );

  const handleDeleteWall = useCallback(
    (wallId: string) => {
      setSelectedWallId(prev => (prev === wallId ? null : prev));
      pushFloor(floor => {
        const walls = floor.walls.filter(w => w.id !== wallId);
        if (walls.length === floor.walls.length) return floor;
        const usedNodeIds = new Set(walls.flatMap(w => [w.nodeAId, w.nodeBId]));
        return { ...floor, walls, wallNodes: floor.wallNodes.filter(n => usedNodeIds.has(n.id)) };
      });
    },
    [pushFloor],
  );

  const handleChangeWall = useCallback(
    (wallId: string, patch: Partial<Pick<Wall, 'thickness' | 'material'>>) => {
      pushFloor(floor => ({
        ...floor,
        walls: floor.walls.map(w => (w.id === wallId ? { ...w, ...patch } : w)),
      }));
    },
    [pushFloor],
  );

  // ── Element operations ───────────────────────────────────────────────────
  // Todos estos manejadores llegan a cada `ElementNode`: deben ser estables.

  /**
   * Lleva el elemento `id` a `(x, y)`. Si forma parte de una selección de
   * varios, todo el grupo se desplaza lo mismo, y se contiene en el suelo
   * como una pieza (sin deformar la disposición contra el borde).
   */
  const moveInFloor = useCallback(
    (floor: Floor, id: string, x: number, y: number): Floor => {
      const sel = selectedIdsRef.current;
      if (sel.size > 1 && sel.has(id)) {
        const el = floor.elements.find(e => e.id === id);
        if (!el || el.locked) return floor;
        // Los bloqueados de la selección se quedan donde están.
        const group = floor.elements.filter(e => sel.has(e.id) && !e.locked);
        const moved = containGroup(translateGroup(group, x - el.x, y - el.y), floor.area, containment);
        const byId = new Map(moved.map(g => [g.id, g]));
        return mapElements(floor, new Set(byId.keys()), e => {
          const g = byId.get(e.id);
          return !g || (g.x === e.x && g.y === e.y) ? e : { ...e, x: g.x, y: g.y };
        });
      }
      return mapElements(floor, id, el => {
        if (el.locked) return el;
        const c = containToFloor(x, y, el.width, el.height, el.rotation, floor.area, containment);
        return c.x === el.x && c.y === el.y ? el : { ...el, x: c.x, y: c.y };
      });
    },
    [containment],
  );

  /**
   * Ajuste por guías inteligentes del destino `(x, y)` del elemento `id` (o de
   * su grupo): engancha la caja de lo que se mueve a los bordes y centros de
   * los demás elementos y del suelo.
   */
  const snapMove = useCallback(
    (id: string, x: number, y: number): { x: number; y: number; guides: readonly Guide[] } => {
      const floor = findFloor(mapRef.current, activeFloorId);
      const el = floor?.elements.find(e => e.id === id);
      if (!smartGuides || altHeldRef.current || !floor || !el || el.locked) return { x, y, guides: NO_GUIDES };
      const sel = selectedIdsRef.current;
      const group = sel.size > 1 && sel.has(id) ? floor.elements.filter(e => sel.has(e.id) && !e.locked) : [el];
      const inGroup = new Set(group.map(g => g.id));
      const moving = selectionBounds(translateGroup(group, x - el.x, y - el.y));
      const targets = floor.elements.filter(e => !inGroup.has(e.id)).map(cachedFootprint);
      const area = areaBounds(floor.area);
      if (area) targets.push(area);
      const s = snapToGuides(moving, targets, GUIDE_SNAP_PX / zoomRef.current);
      return { x: x + s.dx, y: y + s.dy, guides: s.guides.length ? s.guides : NO_GUIDES };
    },
    [activeFloorId, smartGuides],
  );

  const handleMoveElement = useCallback(
    (id: string, x: number, y: number) => {
      const s = snapMove(id, x, y);
      setGuides(s.guides);
      replaceFloor(floor => moveInFloor(floor, id, s.x, s.y));
    },
    [replaceFloor, moveInFloor, snapMove],
  );

  const handleMoveCommit = useCallback(
    (id: string, x: number, y: number) => {
      const s = snapMove(id, x, y);
      setGuides(NO_GUIDES);
      commitFloor(floor => moveInFloor(floor, id, s.x, s.y));
    },
    [commitFloor, moveInFloor, snapMove],
  );

  /** Aplica la geometría de un giro o escala del grupo, contenida como pieza. */
  const applyGroupGeom = useCallback(
    (floor: Floor, next: ElementGeom[]): Floor => {
      const contained = containGroup(next, floor.area, containment);
      const byId = new Map(contained.map(g => [g.id, g]));
      return mapElements(floor, new Set(byId.keys()), e => {
        const g = byId.get(e.id)!;
        return { ...e, x: g.x, y: g.y, width: g.width, height: g.height, rotation: g.rotation };
      });
    },
    [containment],
  );

  const handleGroupTransform = useCallback(
    (next: ElementGeom[]) => replaceFloor(floor => applyGroupGeom(floor, next)),
    [replaceFloor, applyGroupGeom],
  );

  const handleGroupTransformCommit = useCallback(
    (next: ElementGeom[]) => commitFloor(floor => applyGroupGeom(floor, next)),
    [commitFloor, applyGroupGeom],
  );

  const handleResizeElement = useCallback(
    (id: string, x: number, y: number, w: number, h: number) => {
      replaceFloor(floor => mapElements(floor, id, el => ({ ...el, x, y, width: w, height: h })));
    },
    [replaceFloor],
  );

  const handleResizeCommit = useCallback(
    (id: string, x: number, y: number, w: number, h: number) => {
      commitFloor(floor => mapElements(floor, id, el => ({ ...el, x, y, width: w, height: h })));
    },
    [commitFloor],
  );

  const handleRotateElement = useCallback(
    (id: string, rotation: number) => {
      replaceFloor(floor => mapElements(floor, id, el => ({ ...el, rotation })));
    },
    [replaceFloor],
  );

  const handleRotateCommit = useCallback(
    (id: string, rotation: number) => {
      commitFloor(floor => mapElements(floor, id, el => {
        // Al girar, las esquinas pueden salir del suelo: se recontiene con el
        // nuevo ángulo.
        const { x, y } = containToFloor(el.x, el.y, el.width, el.height, rotation, floor.area, containment);
        return { ...el, x, y, rotation };
      }));
    },
    [commitFloor, containment],
  );

  const handleDeleteElements = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      clearSelection();
      pushFloor(floor => {
        // Los bloqueados no se borran: hay que desbloquearlos antes.
        const elements = floor.elements.filter(el => !idSet.has(el.id) || el.locked);
        return elements.length === floor.elements.length ? floor : { ...floor, elements };
      });
    },
    [pushFloor, clearSelection],
  );

  const handleDeleteElement = useCallback(
    (id: string) => handleDeleteElements([id]),
    [handleDeleteElements],
  );

  const handleDuplicateElements = useCallback(
    (ids: string[]) => {
      const floor = findFloor(mapRef.current, activeFloorId);
      if (!floor) return;
      const idSet = new Set(ids);
      // Las copias (y sus ids) se calculan una sola vez, fuera de la
      // actualización: así la selección apunta exactamente a lo que se añade.
      const copies: MapElement[] = floor.elements
        .filter(el => idSet.has(el.id))
        .map(el => {
          // La copia se desplaza 20 px, pero recortada al área: si no, duplicar
          // un elemento pegado al borde lo dejaba fuera de la planta.
          const { x, y } = containToFloor(el.x + 20, el.y + 20, el.width, el.height, el.rotation, floor.area, containment);
          return { ...el, id: genId(), x, y };
        });
      if (copies.length === 0) return;
      pushFloor(f => ({ ...f, elements: [...f.elements, ...copies] }));
      selectSet(copies.map(c => c.id));
    },
    [activeFloorId, pushFloor, selectSet, containment],
  );

  // ── Portapapeles ──────────────────────────────────────────────────────────
  // En un ref (no se pinta) más un booleano de estado para habilitar «Pegar».
  // `pasteCounts` cuenta los pegados por planta para escalonarlos.
  const clipboardRef = useRef<{ clip: ElementClipboard; pasteCounts: Map<string, number> } | null>(null);
  const [hasClipboard, setHasClipboard] = useState(false);

  const handleCopy = useCallback((ids: Iterable<string>, cut = false) => {
    const floor = findFloor(mapRef.current, activeFloorId);
    if (!floor) return false;
    const idSet = new Set(ids);
    const els = floor.elements.filter(el => idSet.has(el.id));
    if (els.length === 0) return false;
    clipboardRef.current = { clip: copyToClipboard(floor.id, els, cut), pasteCounts: new Map() };
    setHasClipboard(true);
    return true;
  }, [activeFloorId]);

  const handlePaste = useCallback(() => {
    const cb = clipboardRef.current;
    const floor = findFloor(mapRef.current, activeFloorId);
    if (!cb || !floor) return;
    const nth = cb.pasteCounts.get(floor.id) ?? 0;
    const pasted = pasteFromClipboard(cb.clip, floor, nth, genId, containment);
    if (pasted.length === 0) return;
    cb.pasteCounts.set(floor.id, nth + 1);
    pushFloor(f => ({ ...f, elements: [...f.elements, ...pasted] }));
    selectSet(pasted.map(e => e.id));
  }, [activeFloorId, containment, pushFloor, selectSet]);

  const handlePlaceElement = useCallback(
    (canvasX: number, canvasY: number) => {
      const floor = findFloor(mapRef.current, activeFloorId);
      if (!floor || !activePlaceTypeId) return;
      const typeDef = elementTypeDefs.get(activePlaceTypeId);
      if (!typeDef) return;

      const { area } = floor;
      if (area.shape === 'rect') {
        const ax = area.x ?? 0, ay = area.y ?? 0;
        const aw = area.width ?? 0, ah = area.height ?? 0;
        if (canvasX < ax || canvasX > ax + aw || canvasY < ay || canvasY > ay + ah) return;
      } else if (area.shape === 'polygon') {
        const pts = area.points ?? [];
        if (pts.length >= 3 && !pointInPolygon(canvasX, canvasY, pts)) return;
      }

      // Bloque `rows × cols` centrado en el clic (1 × 1 = un elemento), metido
      // en el suelo como una pieza para no descolocar sus filas.
      const cells = gridBlock(typeDef.defaultWidth, typeDef.defaultHeight, placeGrid, canvasX, canvasY);
      const placed = containGroup(
        cells.map(c => ({ id: genId(), x: c.x, y: c.y, width: c.width, height: c.height, rotation: 0 })),
        area,
        containment,
      );
      const newEls: MapElement[] = placed.map(g => ({ ...g, type: activePlaceTypeId }));
      pushFloor(f => ({ ...f, elements: [...f.elements, ...newEls] }));
      if (newEls.length === 1) select(newEls[0].id, false);
      else selectSet(newEls.map(e => e.id));
    },
    [activeFloorId, activePlaceTypeId, elementTypeDefs, pushFloor, select, selectSet, containment, placeGrid],
  );

  const handleChangeLabel = useCallback(
    (id: string, label: string) => {
      pushFloor(floor => mapElements(floor, id, el => (el.label === label ? el : { ...el, label })));
    },
    [pushFloor],
  );

  /** Varias posiciones a la vez (alinear / distribuir), un paso de deshacer. */
  const handleMoveElements = useCallback(
    (positions: Map<string, { x: number; y: number }>) => {
      if (positions.size === 0) return;
      pushFloor(floor => mapElements(floor, new Set(positions.keys()), el => {
        const p = positions.get(el.id)!;
        // Un bloqueado sirve de referencia al alinear, pero no se mueve.
        return el.locked || (p.x === el.x && p.y === el.y) ? el : { ...el, x: p.x, y: p.y };
      }));
    },
    [pushFloor],
  );

  const handleReorder = useCallback(
    (ids: Iterable<string>, op: ZOrderOp) => {
      const idSet = new Set(ids);
      pushFloor(floor => {
        const elements = reorderElements(floor.elements, idSet, op);
        return elements === floor.elements ? floor : { ...floor, elements: [...elements] };
      });
    },
    [pushFloor],
  );

  /** Bloquea o desbloquea elementos (un paso de deshacer). */
  const handleSetLocked = useCallback(
    (ids: Iterable<string>, locked: boolean) => {
      pushFloor(floor => mapElements(floor, new Set(ids), el => {
        if ((el.locked === true) === locked) return el;
        if (locked) return { ...el, locked: true };
        const { locked: _drop, ...rest } = el;
        return rest;
      }));
    },
    [pushFloor],
  );

  const handleChangeLabels = useCallback(
    (labels: Map<string, string>) => {
      if (labels.size === 0) return;
      pushFloor(floor => mapElements(floor, new Set(labels.keys()), el => {
        const label = labels.get(el.id);
        return label === undefined || el.label === label ? el : { ...el, label };
      }));
    },
    [pushFloor],
  );

  const handleChangeGeometry = useCallback(
    (id: string, x: number, y: number, w: number, h: number, r: number) => {
      pushFloor(floor => mapElements(floor, id, el => {
        // Los valores tecleados en el panel también se contienen al suelo.
        const c = containToFloor(x, y, w, h, r, floor.area, containment);
        return { ...el, x: c.x, y: c.y, width: w, height: h, rotation: r };
      }));
    },
    [pushFloor, containment],
  );

  const handleChangeClickable = useCallback(
    (id: string, clickable: boolean) => {
      pushFloor(floor => mapElements(floor, id, el => (el.clickable === clickable ? el : { ...el, clickable })));
    },
    [pushFloor],
  );

  const handleSelectWall = useCallback((id: string | null) => {
    setSelectedWallId(id);
    if (id) clearSelection();
  }, [clearSelection]);

  const handleSelectElement = useCallback((id: string, multi: boolean) => {
    setSelectedWallId(null);
    select(id, multi);
  }, [select]);

  const handleSelectSet = useCallback((ids: string[], additive: boolean) => {
    setSelectedWallId(null);
    selectSet(ids, additive);
  }, [selectSet]);

  // ── Viewer element click (type-specific handler → generic fallback) ─────
  // Los manejadores del consumidor van en refs: suelen ser funciones en línea
  // y, como este callback llega a cada `ElementNode`, su identidad cambiante
  // re-renderizaría el mapa entero con cada render del padre.
  const onElementClickRef = useRef(onElementClick);
  onElementClickRef.current = onElementClick;
  const onElementTypeClickRef = useRef(onElementTypeClick);
  onElementTypeClickRef.current = onElementTypeClick;
  const elementTypeDefsRef = useRef(elementTypeDefs);
  elementTypeDefsRef.current = elementTypeDefs;

  const handleViewerElementClick = useCallback(
    (id: string) => {
      const el = findFloor(mapRef.current, activeFloorId)?.elements.find(e => e.id === id);
      if (!el) return;
      // El clic solo cuenta si el elemento es clickable (el nodo ya lo filtra;
      // esto es una segunda barrera por si se invoca desde otro sitio).
      if (!isClickable(el, elementTypeDefsRef.current.get(el.type))) return;
      const typeHandler = onElementTypeClickRef.current?.[el.type];
      if (typeHandler) {
        typeHandler(el);
      } else {
        onElementClickRef.current?.(el);
      }
    },
    [activeFloorId],
  );

  const hasViewerHandlers = !!(onElementClick || onElementTypeClick);

  // ── Status map ───────────────────────────────────────────────────────────
  // Los colores salen de la paleta (`palette.<tema>.statusColors`).
  const statusMap = useMemo(
    () => buildStatusMap(elementStatus, palette.statusColors),
    [elementStatus, palette.statusColors],
  );

  // Leyenda: estados presentes en la planta activa.
  // Minimapa: se resuelve por campos para no romper la memo del lienzo
  // cuando el consumidor pasa un objeto en línea.
  const mm = typeof minimapProp === 'object' ? minimapProp : null;
  const minimapOpts = useMemo<MinimapOptions | undefined>(
    () => (minimapProp ? { position: mm?.position, width: mm?.width, height: mm?.height, collapsed: mm?.collapsed } : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [!!minimapProp, mm?.position, mm?.width, mm?.height, mm?.collapsed],
  );
  const legendOpts = typeof statusLegend === 'object' ? statusLegend : null;
  const legend = useMemo(() => {
    if (!statusLegend || !activeFloor) return [];
    return legendEntries(
      elementStatus,
      new Set(activeFloor.elements.map(e => e.id)),
      palette.statusColors,
      typeof statusLegend === 'object' ? statusLegend.labels : undefined,
    );
  }, [statusLegend, activeFloor, elementStatus, palette.statusColors]);

  // ── API por ref ──────────────────────────────────────────────────────────
  const exportFloorSvg = useCallback((o: ExportImageOptions = {}, forPng = false) => {
    const floor = findFloor(mapRef.current, o.floorId ?? activeFloorId);
    if (!floor) throw new Error(`No existe la planta «${o.floorId ?? activeFloorId}».`);
    const bounds = exportBounds(floor, o.padding ?? 20);
    const scale = pngScale(bounds, o.scale);
    const svg = renderFloorSvg({
      floor,
      typeDefs: elementTypeDefs,
      palette,
      statusMap,
      bounds,
      background: o.background ?? true,
      labelScale: scale,
      // En el PNG, el `<svg>` ya mide lo que medirá la imagen: así el
      // navegador lo rasteriza a esa resolución y no amplía uno pequeño.
      pixelWidth: forPng ? bounds.width * scale : undefined,
      pixelHeight: forPng ? bounds.height * scale : undefined,
    });
    return { svg, width: bounds.width * scale, height: bounds.height * scale };
  }, [activeFloorId, elementTypeDefs, palette, statusMap]);

  const exportFloorPng = useCallback((o?: ExportImageOptions) => {
    const { svg, width, height } = exportFloorSvg(o, true);
    return svgToPng(svg, width, height);
  }, [exportFloorSvg]);

  useImperativeHandle(ref, () => ({
    fitView: () => resetViewRef.current(),
    zoomTo: id => focusElement(id),
    zoomBy: factor => zoomByRef.current(factor),
    getMap: () => mapRef.current,
    getActiveFloorId: () => activeFloorId,
    setActiveFloor: id => {
      if (!mapRef.current.floors.some(f => f.id === id)) return false;
      setActiveFloorId(id);
      return true;
    },
    undo,
    redo,
    exportSvg: o => exportFloorSvg(o).svg,
    exportPng: o => exportFloorPng(o),
  }), [activeFloorId, focusElement, undo, redo, exportFloorSvg, exportFloorPng]);

  // Botones de la barra: descarga la planta activa.
  const handleExportImage = useCallback(async (format: ImageFormat) => {
    const map = mapRef.current;
    const floor = findFloor(map, activeFloorId);
    const name = exportFileName(map.name, map.floors.length > 1 ? floor?.name : undefined, format);
    try {
      const blob = format === 'svg'
        ? new Blob([exportFloorSvg().svg], { type: 'image/svg+xml' })
        : await exportFloorPng();
      downloadBlob(blob, name);
    } catch (err) {
      setNotice({ kind: 'error', text: `No se pudo exportar la imagen: ${err instanceof Error ? err.message : String(err)}` });
    }
  }, [activeFloorId, exportFloorSvg, exportFloorPng]);

  // ── Selected elements ────────────────────────────────────────────────────
  const selectedElements = activeFloor
    ? activeFloor.elements.filter(el => selectedIds.has(el.id))
    : [];

  // ── Fixed / read-only derived state ─────────────────────────────────────
  const effectiveReadOnly = readOnly || fixed;
  // En cualquier modo de solo lectura (readOnly o fixed) la herramienta pasa a
  // PAN: la barra de herramientas está oculta y, con SELECT, los elementos
  // seguirían siendo arrastrables pese a que no debe poder modificarse nada.
  const effectiveTool: ToolMode = effectiveReadOnly ? 'PAN' : tool;

  // ── Nudge con flechas ────────────────────────────────────────────────────
  const nudgeSelection = useCallback((dx: number, dy: number) => {
    if (selectedIds.size === 0) return;
    pushFloor(floor => mapElements(floor, selectedIds, el => {
      if (el.locked) return el;
      const { x, y } = containToFloor(el.x + dx, el.y + dy, el.width, el.height, el.rotation, floor.area, containment);
      return { ...el, x, y };
    }));
  }, [selectedIds, pushFloor, containment]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────
  // Los atajos se escuchan en el contenedor, no en `window`: antes cualquier
  // editor montado en la página capturaba V/H/W/P/E, Supr y Ctrl+Z aunque el
  // foco estuviese en otro sitio (por ejemplo en un formulario al lado).
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;

    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Nunca interceptar mientras se escribe.
      if (target) {
        const tag = target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
      }

      const ctrl = e.ctrlKey || e.metaKey;

      // Ctrl+F: buscador de elementos (también en el visor si está activo).
      if (ctrl && (e.key === 'f' || e.key === 'F') && searchable) {
        e.preventDefault();
        setSearchSignal(s => s + 1);
        return;
      }

      // En modo lectura/visor solo se permite navegar la vista.
      if (effectiveReadOnly) {
        if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomByRef.current(1.2); }
        else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomByRef.current(1 / 1.2); }
        else if (e.key === '0' && ctrl) { e.preventDefault(); resetViewRef.current(); }
        return;
      }

      if (ctrl && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      if (ctrl && (e.key === 'y' || e.key === 'Y')) { e.preventDefault(); redo(); return; }
      if (ctrl && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        if (selectedIds.size > 0) handleDuplicateElements([...selectedIds]);
        return;
      }
      if (ctrl && (e.key === 'c' || e.key === 'C')) {
        if (selectedIds.size > 0) { e.preventDefault(); handleCopy(selectedIds); }
        return;
      }
      if (ctrl && (e.key === 'x' || e.key === 'X')) {
        // Cortar solo se lleva los no bloqueados (los bloqueados no se borran).
        const floor = findFloor(mapRef.current, activeFloorId);
        const ids = floor ? floor.elements.filter(el => selectedIds.has(el.id) && !el.locked).map(el => el.id) : [];
        if (ids.length > 0) {
          e.preventDefault();
          if (handleCopy(ids, true)) handleDeleteElements(ids);
        }
        return;
      }
      // Ctrl+Mayús+L: bloquear / desbloquear la selección.
      if (ctrl && e.shiftKey && e.code === 'KeyL') {
        e.preventDefault();
        const floor = findFloor(mapRef.current, activeFloorId);
        if (!floor || selectedIds.size === 0) return;
        const allLocked = floor.elements.filter(el => selectedIds.has(el.id)).every(el => el.locked);
        handleSetLocked(selectedIds, !allLocked);
        return;
      }
      if (ctrl && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        handlePaste();
        return;
      }
      // Orden de capas: Ctrl+] / Ctrl+[ una posición; con Mayús, al extremo.
      // Con Mayús algunas distribuciones dan «}» / «{», por eso se mira `code`.
      if (ctrl && (e.code === 'BracketRight' || e.code === 'BracketLeft')) {
        e.preventDefault();
        if (selectedIds.size === 0) return;
        const up = e.code === 'BracketRight';
        handleReorder(selectedIds, up ? (e.shiftKey ? 'front' : 'forward') : (e.shiftKey ? 'back' : 'backward'));
        return;
      }
      if (ctrl && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        const floor = findFloor(mapRef.current, activeFloorId);
        if (floor) handleSelectSet(floor.elements.filter(el => !el.locked).map(el => el.id), false);
        return;
      }
      if (ctrl && e.key === '0') { e.preventDefault(); resetViewRef.current(); return; }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (selectedIds.size > 0) handleDeleteElements([...selectedIds]);
        else if (selectedWallId) handleDeleteWall(selectedWallId);
        return;
      }

      // Flechas: desplazan la selección (Mayús = paso grande).
      if (e.key.startsWith('Arrow') && selectedIds.size > 0) {
        e.preventDefault();
        const step = e.shiftKey ? gridSize : 1;
        if (e.key === 'ArrowUp')    nudgeSelection(0, -step);
        if (e.key === 'ArrowDown')  nudgeSelection(0,  step);
        if (e.key === 'ArrowLeft')  nudgeSelection(-step, 0);
        if (e.key === 'ArrowRight') nudgeSelection( step, 0);
        return;
      }

      switch (e.key) {
        case 'v': case 'V': setTool('SELECT'); break;
        case 'h': case 'H': setTool('PAN'); break;
        case 'w': case 'W': setTool('WALL'); break;
        case 'p': case 'P': setTool('PLACE'); break;
        case 'e': case 'E': setTool('ERASE'); break;
        case 'Escape': setTool('SELECT'); clearSelection(); setSelectedWallId(null); break;
        case '+': case '=': zoomByRef.current(1.2); break;
        case '-': case '_': zoomByRef.current(1 / 1.2); break;
      }
    };

    node.addEventListener('keydown', onKey);
    return () => node.removeEventListener('keydown', onKey);
  }, [undo, redo, selectedIds, selectedWallId, activeFloorId, gridSize, effectiveReadOnly, searchable,
      handleDuplicateElements, handleDeleteElements, handleCopy, handlePaste, handleReorder, handleSetLocked, handleDeleteWall, handleSelectSet,
      nudgeSelection, clearSelection]);

  // ── Container style ──────────────────────────────────────────────────────
  // El borde y el fondo se resuelven desde la paleta en vez de estar fijados a
  // colores claros: el editor completo (no solo el lienzo) sigue al tema.
  const containerStyle: CSSProperties = {
    width,
    height,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    border: `1px solid ${theme === 'dark' ? '#334155' : '#e2e8f0'}`,
    borderRadius: '0.5rem',
    background: theme === 'dark' ? '#0f172a' : '#fff',
    color: theme === 'dark' ? '#e2e8f0' : '#0f172a',
    colorScheme: theme,
    outline: 'none',
    fontFamily: 'system-ui, sans-serif',
  };

  const activeAreaShape: AreaShape | undefined = activeFloor?.area.shape;

  // Silueta del bloque a colocar (el lienzo la dibuja bajo el cursor).
  const placeTypeDef = activePlaceTypeId ? elementTypeDefs.get(activePlaceTypeId) : undefined;
  const placePreview = useMemo(
    () => (tool === 'PLACE' && placeTypeDef
      ? gridBlock(placeTypeDef.defaultWidth, placeTypeDef.defaultHeight, placeGrid, 0, 0)
      : null),
    [tool, placeTypeDef, placeGrid],
  );
  const selectedWall = activeFloor?.walls.find(w => w.id === selectedWallId) ?? null;
  const selectedWallLength = (() => {
    if (!selectedWall || !activeFloor) return undefined;
    const a = activeFloor.wallNodes.find(n => n.id === selectedWall.nodeAId);
    const b = activeFloor.wallNodes.find(n => n.id === selectedWall.nodeBId);
    return a && b ? Math.hypot(b.x - a.x, b.y - a.y) : undefined;
  })();

  // Todo lo que altera el tamaño del lienzo. Al cambiar, el lienzo se
  // re-encuadra (salvo que el usuario ya haya movido la vista a mano).
  const panelOpen = !effectiveReadOnly && (selectedElements.length > 0 || !!selectedWall);
  const layoutSignal = `${Math.round(containerW)}x${Math.round(containerH)}:${compact}:${panelOpen}`;

  return (
    <div
      ref={containerRef}
      // La clase `dark` se aplica al propio contenedor para que las variantes
      // `dark:` de Tailwind también funcionen cuando el tema se fuerza por
      // prop y el `<html>` de la página está en claro.
      className={cn(theme === 'dark' ? 'dark' : '', className ?? '')}
      style={containerStyle}
      // `tabIndex` permite que el contenedor reciba el foco y con él los
      // atajos de teclado, sin robárselos al resto de la página.
      tabIndex={-1}
      role="application"
      aria-label="Editor de mapa"
      // En fase de captura: los arrastres del lienzo llaman a
      // `preventDefault()`, que anula el enfoque automático del navegador y
      // dejaría los atajos de teclado sin escuchar a nadie.
      onPointerDownCapture={() => containerRef.current?.focus({ preventScroll: true })}
    >
      {/* Hidden file inputs */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) handleImportMap(f);
          e.target.value = '';
        }}
      />
      <input
        ref={libraryInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) handleLoadLibrary(f);
          e.target.value = '';
        }}
      />

      {/* Toolbar */}
      {!effectiveReadOnly && (
        <Toolbar
          tool={tool}
          // Volver a Seleccionar conserva la selección (como la tecla V): así
          // un bloque recién colocado se puede numerar o mover sin re-elegirlo.
          onToolChange={t => { setTool(t); if (t !== 'PLACE' && t !== 'SELECT') clearSelection(); }}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid(g => !g)}
          zoom={zoom}
          onZoomIn={() => zoomByRef.current(1.2)}
          onZoomOut={() => zoomByRef.current(1 / 1.2)}
          onResetView={() => resetViewRef.current()}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onCopy={() => { handleCopy(selectedIds); }}
          canCopy={selectedIds.size > 0}
          onPaste={handlePaste}
          canPaste={hasClipboard}
          paletteGroups={paletteGroups}
          activePlaceTypeId={activePlaceTypeId}
          onActivePlaceTypeChange={setActivePlaceTypeId}
          placeGrid={placeGrid}
          onPlaceGridChange={handlePlaceGridChange}
          areaShape={activeAreaShape}
          onToggleAreaShape={handleToggleAreaShape}
          onExportMap={handleExportMap}
          onExportImage={handleExportImage}
          onImportMap={() => importInputRef.current?.click()}
          onLoadLibrary={() => libraryInputRef.current?.click()}
          onRemoveLibraryGroup={handleRemoveLibraryGroup}
          compact={compact}
          tight={tight}
          coarse={coarse}
        />
      )}

      {/* Floor tabs */}
      {/* Nombre del mapa (solo al editar) + pestañas de plantas */}
      <div className={`flex items-center border-b ${border.subtle} ${bg.surfaceMuted} shrink-0 min-w-0`}>
        {!effectiveReadOnly && (
          <>
            <MapNameField name={map.name} onRename={handleRenameMap} coarse={coarse} />
            <span aria-hidden className={`h-4 border-l ${border.base} mx-1 shrink-0`} />
          </>
        )}
        <FloorTabs
          className="flex-1 min-w-0 border-b-0"
          floors={map.floors}
          activeFloorId={activeFloorId}
          readOnly={effectiveReadOnly}
          onSelect={setActiveFloorId}
          onAdd={handleAddFloor}
          onRename={handleRenameFloor}
          onDelete={handleDeleteFloor}
          onReorder={handleReorderFloor}
        />
        {searchable && (
          <div className="pr-2 shrink-0">
            <ElementSearch
              map={map}
              typeLabel={typeLabel}
              onPick={focusElement}
              openSignal={searchSignal}
              coarse={coarse}
            />
          </div>
        )}
      </div>

      {/* Canvas + Properties panel */}
      {/* En compacto el panel baja: fila → columna. */}
      <div className={`flex flex-1 min-h-0 ${compact ? 'flex-col' : 'flex-row'}`}>
        <div className="flex-1 min-w-0 min-h-0 relative">
          {activeFloor && (
            <EditorCanvas
              key={activeFloor.id}
              floor={activeFloor}
              tool={effectiveTool}
              gridSize={gridSize}
              showGrid={showGrid}
              readOnly={effectiveReadOnly}
              snapEnabled={snapEnabled}
              elementTypeDefs={elementTypeDefs}
              selectedIds={selectedIds}
              palette={palette}
              statusMap={statusMap}
              selectedWallId={selectedWallId}
              onSelectWall={handleSelectWall}
              onAreaResize={handleAreaResize}
              onAreaMove={handleAreaMove}
              onAreaMoveCommit={handleAreaMoveCommit}
              onAreaResizeCommit={handleAreaResizeCommit}
              onSelectElement={handleSelectElement}
              onSelectSet={handleSelectSet}
              onClearSelection={clearSelection}
              onMoveElement={handleMoveElement}
              onMoveCommit={handleMoveCommit}
              onResizeElement={handleResizeElement}
              onResizeCommit={handleResizeCommit}
              onRotateElement={handleRotateElement}
              onRotateCommit={handleRotateCommit}
              onDeleteElement={handleDeleteElement}
              onGroupTransform={handleGroupTransform}
              onGroupTransformCommit={handleGroupTransformCommit}
              onPlaceElement={handlePlaceElement}
              placePreview={placePreview}
              guides={guides}
              measureUnit={measureUnit}
              onAddWall={handleAddWall}
              onDeleteWall={handleDeleteWall}
              onViewerElementClick={effectiveReadOnly && hasViewerHandlers ? handleViewerElementClick : undefined}
              onZoomChange={setZoom}
              onRegisterZoomBy={registerZoomBy}
              onRegisterResetView={registerResetView}
              layoutSignal={layoutSignal}
              onElementHover={onElementHover ? handleHover : undefined}
              minimap={minimapOpts}
              focusRequest={focusRequest?.id && activeFloor.elements.some(e => e.id === focusRequest.id) ? focusRequest : null}
            />
          )}

          {statusLegend && (
            <StatusLegend
              entries={legend}
              position={legendOpts?.position}
              counts={legendOpts?.counts}
              neutralStroke={palette.artboardStroke}
            />
          )}

          {/* Aviso de importación: antes un archivo inválido fallaba en silencio. */}
          {notice && (
            <div
              role={notice.kind === 'error' ? 'alert' : 'status'}
              className="absolute inset-x-0 top-3 flex justify-center px-3 pointer-events-none"
            >
              <div
                className="flex max-w-xl items-start gap-3 rounded-lg px-4 py-2 text-xs shadow-lg pointer-events-auto"
                style={{
                  background: notice.kind === 'error'
                    ? (theme === 'dark' ? '#450a0a' : '#fef2f2')
                    : (theme === 'dark' ? '#422006' : '#fffbeb'),
                  color: notice.kind === 'error'
                    ? (theme === 'dark' ? '#fecaca' : '#991b1b')
                    : (theme === 'dark' ? '#fde68a' : '#92400e'),
                  border: `1px solid ${notice.kind === 'error'
                    ? (theme === 'dark' ? '#7f1d1d' : '#fecaca')
                    : (theme === 'dark' ? '#713f12' : '#fde68a')}`,
                }}
              >
                <span className="flex-1">{notice.text}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="Cerrar aviso"
                  className="cursor-pointer font-semibold opacity-70 hover:opacity-100"
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Properties panel */}
        {!effectiveReadOnly && (selectedElements.length > 0 || selectedWall) && (
          <PropertiesPanel
            elements={selectedElements}
            typeDefs={elementTypeDefs}
            wall={selectedWall}
            wallLength={selectedWallLength}
            measureUnit={measureUnit}
            onChangeWall={handleChangeWall}
            onDeleteWall={handleDeleteWall}
            onChangeLabel={handleChangeLabel}
            onChangeGeometry={handleChangeGeometry}
            onChangeClickable={handleChangeClickable}
            onDelete={handleDeleteElements}
            onDuplicate={handleDuplicateElements}
            onChangeLabels={handleChangeLabels}
            onMoveElements={handleMoveElements}
            onReorder={handleReorder}
            onSetLocked={handleSetLocked}
            compact={compact}
            short={short}
            onClose={() => { clearSelection(); setSelectedWallId(null); }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Editor de planos de recintos. Con `ref` expone `VenueMapHandle` (encuadrar,
 * ir a un elemento, exportar a SVG/PNG…).
 */
export const VenueMapEditor = forwardRef<VenueMapHandle, VenueMapEditorProps>(VenueMapEditorImpl);
VenueMapEditor.displayName = 'VenueMapEditor';
