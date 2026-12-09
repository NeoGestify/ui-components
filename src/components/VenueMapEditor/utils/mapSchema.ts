import type {
  VenueMap,
  Floor,
  FloorArea,
  WallNode,
  Wall,
  WallMaterial,
  MapElement,
  ElementLibrary,
  ElementTypeDef,
  ElementShape,
} from '../types';
import { genId } from './idGen';

/**
 * Lectura tolerante de mapas y librerías que llegan de fuera (un archivo
 * importado, una API). Lo que se puede arreglar se arregla con un valor por
 * defecto; lo que no tiene arreglo se descarta y se cuenta en `warnings`;
 * solo un archivo sin ninguna planta utilizable es un error.
 *
 * Antes el JSON se metía en el editor tal cual: una planta sin `elements` o un
 * elemento sin `width` rompía el render, y un archivo que ni siquiera era JSON
 * fallaba sin decir nada.
 */
export interface SchemaResult<T> {
  value?: T;
  /** Por qué no se pudo leer, dicho de forma que se pueda arreglar. */
  error?: string;
  /** Cosas que se descartaron o corrigieron por el camino. */
  warnings: string[];
}

const WALL_MATERIALS: readonly WallMaterial[] = ['concrete', 'brick', 'glass', 'drywall', 'wood'];
const ELEMENT_SHAPES: readonly ElementShape[] = ['rect', 'circle', 'arrow', 'path', 'svg', 'image'];
const DEFAULT_WALL_THICKNESS = 8;

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPos = (v: unknown): v is number => isNum(v) && v > 0;
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

/** «Se descartó 1 pieza» / «Se descartaron 3 piezas». */
function descartados(n: number, uno: string, varios: string): string {
  return n === 1 ? `Se descartó 1 ${uno}.` : `Se descartaron ${n} ${varios}.`;
}

// ─── Área ─────────────────────────────────────────────────────────────────────

function normalizeArea(raw: unknown): FloorArea | null {
  if (!isObj(raw)) return null;
  if (raw.shape === 'polygon') {
    if (!Array.isArray(raw.points)) return null;
    const points = raw.points.filter(
      (p): p is [number, number] => Array.isArray(p) && p.length >= 2 && isNum(p[0]) && isNum(p[1]),
    ).map(([x, y]) => [x, y] as [number, number]);
    return points.length >= 3 ? { shape: 'polygon', points } : null;
  }
  // Sin `shape` se asume rectángulo, que es lo que crea el editor por defecto.
  if (raw.shape !== undefined && raw.shape !== 'rect') return null;
  if (!isPos(raw.width) || !isPos(raw.height)) return null;
  return {
    shape: 'rect',
    x: isNum(raw.x) ? raw.x : 0,
    y: isNum(raw.y) ? raw.y : 0,
    width: raw.width,
    height: raw.height,
  };
}

// ─── Planta ───────────────────────────────────────────────────────────────────

interface FloorCounts { elements: number; walls: number; nodes: number }

function normalizeFloor(
  raw: Obj,
  index: number,
  usedIds: Set<string>,
  dropped: FloorCounts,
): Floor | null {
  const area = normalizeArea(raw.area);
  if (!area) return null;

  /** Id único en todo el mapa: un id repetido rompe la selección y las claves de React. */
  const uniqueId = (v: unknown): string => {
    let id = isStr(v) ? v : genId();
    while (usedIds.has(id)) id = genId();
    usedIds.add(id);
    return id;
  };

  // Nodos de pared
  const rawNodes = Array.isArray(raw.wallNodes) ? raw.wallNodes : [];
  const nodeIdMap = new Map<string, string>();
  const wallNodes: WallNode[] = [];
  for (const n of rawNodes) {
    if (!isObj(n) || !isNum(n.x) || !isNum(n.y)) { dropped.nodes++; continue; }
    const id = uniqueId(n.id);
    if (isStr(n.id)) nodeIdMap.set(n.id, id);
    wallNodes.push({ id, x: n.x, y: n.y });
  }

  // Paredes: solo las que unen dos nodos existentes y distintos.
  const rawWalls = Array.isArray(raw.walls) ? raw.walls : [];
  const walls: Wall[] = [];
  for (const w of rawWalls) {
    const a = isObj(w) && isStr(w.nodeAId) ? nodeIdMap.get(w.nodeAId) : undefined;
    const b = isObj(w) && isStr(w.nodeBId) ? nodeIdMap.get(w.nodeBId) : undefined;
    if (!isObj(w) || !a || !b || a === b) { dropped.walls++; continue; }
    walls.push({
      id: uniqueId(w.id),
      nodeAId: a,
      nodeBId: b,
      thickness: isPos(w.thickness) ? w.thickness : DEFAULT_WALL_THICKNESS,
      material: WALL_MATERIALS.includes(w.material as WallMaterial) ? (w.material as WallMaterial) : 'concrete',
    });
  }

  // Elementos
  const rawElements = Array.isArray(raw.elements) ? raw.elements : [];
  const elements: MapElement[] = [];
  for (const e of rawElements) {
    if (!isObj(e) || !isStr(e.type) || !isNum(e.x) || !isNum(e.y) || !isPos(e.width) || !isPos(e.height)) {
      dropped.elements++;
      continue;
    }
    const el: MapElement = {
      id: uniqueId(e.id),
      type: e.type,
      x: e.x,
      y: e.y,
      width: e.width,
      height: e.height,
      rotation: isNum(e.rotation) ? e.rotation : 0,
    };
    if (typeof e.label === 'string') el.label = e.label;
    if (typeof e.clickable === 'boolean') el.clickable = e.clickable;
    if (e.locked === true) el.locked = true;
    if (isObj(e.metadata)) el.metadata = e.metadata;
    elements.push(el);
  }

  return {
    id: uniqueId(raw.id),
    name: isStr(raw.name) ? raw.name : `Planta ${index + 1}`,
    order: isNum(raw.order) ? raw.order : index,
    area,
    wallNodes,
    walls,
    elements,
  };
}

// ─── Librerías ────────────────────────────────────────────────────────────────

function normalizeTypeDef(raw: unknown): ElementTypeDef | null {
  if (!isObj(raw) || !isStr(raw.id)) return null;
  const shape = ELEMENT_SHAPES.includes(raw.shape as ElementShape) ? (raw.shape as ElementShape) : 'rect';
  // Se conservan el resto de campos (svgPath, imageSrc…): se validan donde se
  // pintan (`sanitizeImageSrc`, `parseSvgMarkup`).
  return {
    ...(raw as unknown as ElementTypeDef),
    id: raw.id,
    label: isStr(raw.label) ? raw.label : raw.id,
    shape,
    defaultWidth: isPos(raw.defaultWidth) ? raw.defaultWidth : 40,
    defaultHeight: isPos(raw.defaultHeight) ? raw.defaultHeight : 40,
    color: isStr(raw.color) ? raw.color : '#e2e8f0',
    strokeColor: isStr(raw.strokeColor) ? raw.strokeColor : '#334155',
  };
}

/** Valida una `ElementLibrary` (objeto con una librería por clave). */
export function normalizeLibrary(data: unknown): SchemaResult<ElementLibrary> {
  const warnings: string[] = [];
  if (!isObj(data)) {
    return { error: 'La librería tiene que ser un objeto con una librería por clave.', warnings };
  }
  const entries = Object.entries(data);
  if (entries.length === 0) return { error: 'El archivo no trae ninguna librería.', warnings };

  const value: ElementLibrary = {};
  let droppedPieces = 0;
  for (const [key, group] of entries) {
    if (!isObj(group) || !Array.isArray(group.objects)) {
      return { error: `La librería «${key}» no trae la lista de piezas («objects»).`, warnings };
    }
    const objects: ElementTypeDef[] = [];
    for (const o of group.objects) {
      const def = normalizeTypeDef(o);
      if (def) objects.push(def);
      else droppedPieces++;
    }
    value[key] = { name: isStr(group.name) ? group.name : key, objects };
  }
  if (droppedPieces > 0) {
    warnings.push(descartados(droppedPieces, 'pieza sin id', 'piezas sin id'));
  }
  return { value, warnings };
}

// ─── Mapa ─────────────────────────────────────────────────────────────────────

/**
 * Valida y normaliza un `VenueMap` que llega de fuera. Útil también para
 * hidratar el editor desde una API antes de pasarlo como `initialMap`.
 */
export function normalizeVenueMap(data: unknown): SchemaResult<VenueMap> {
  const warnings: string[] = [];
  if (!isObj(data)) return { error: 'El archivo no tiene la forma de un mapa.', warnings };
  if (!Array.isArray(data.floors)) {
    return { error: 'El archivo no trae plantas («floors»): ¿es una librería en vez de un mapa?', warnings };
  }

  const usedIds = new Set<string>();
  const dropped: FloorCounts = { elements: 0, walls: 0, nodes: 0 };
  const floors: Floor[] = [];
  let droppedFloors = 0;
  data.floors.forEach((f, i) => {
    const floor = isObj(f) ? normalizeFloor(f, i, usedIds, dropped) : null;
    if (floor) floors.push(floor);
    else droppedFloors++;
  });

  if (floors.length === 0) {
    return { error: 'El mapa no trae ninguna planta con un área válida.', warnings };
  }

  if (droppedFloors) warnings.push(descartados(droppedFloors, 'planta sin área válida', 'plantas sin área válida'));
  if (dropped.elements) warnings.push(descartados(dropped.elements, 'elemento incompleto', 'elementos incompletos'));
  if (dropped.walls) warnings.push(descartados(dropped.walls, 'pared sin extremos válidos', 'paredes sin extremos válidos'));
  if (dropped.nodes) warnings.push(descartados(dropped.nodes, 'nodo de pared sin posición', 'nodos de pared sin posición'));

  const map: VenueMap = {
    id: isStr(data.id) ? data.id : genId(),
    name: isStr(data.name) ? data.name : 'Mapa importado',
    floors,
  };

  if (data.libraries !== undefined) {
    const libs = normalizeLibrary(data.libraries);
    if (libs.value) map.libraries = libs.value;
    else warnings.push('Las librerías incluidas en el mapa no se pudieron leer y se ignoraron.');
    warnings.push(...libs.warnings);
  }

  return { value: map, warnings };
}

/** Lee el texto de un archivo `.json` de mapa. */
export function readVenueMapJson(text: string): SchemaResult<VenueMap> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'El archivo no es un JSON válido.', warnings: [] };
  }
  return normalizeVenueMap(data);
}

/** Lee el texto de un archivo `.json` de librería. */
export function readLibraryJson(text: string): SchemaResult<ElementLibrary> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: 'El archivo no es un JSON válido.', warnings: [] };
  }
  return normalizeLibrary(data);
}
