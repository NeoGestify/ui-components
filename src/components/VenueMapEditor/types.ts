// El ciclo types <-> theme es solo de tipos: TypeScript lo resuelve y no
// queda nada de él en el bundle.
import type { VenuePaletteOverride } from './theme';
import type { MeasureUnit } from './utils/measure';
import type { ExportImageOptions } from './utils/exportImage';

// ─── Domain primitives ───────────────────────────────────────────────────────

export type WallMaterial = 'concrete' | 'brick' | 'glass' | 'drywall' | 'wood';
export type AreaShape = 'rect' | 'polygon';
export type ElementShape = 'rect' | 'circle' | 'arrow' | 'path' | 'svg' | 'image';
export type ToolMode = 'SELECT' | 'WALL' | 'PLACE' | 'PAN' | 'ERASE';

// ─── Wall graph ───────────────────────────────────────────────────────────────

export interface WallNode {
  id: string;
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  nodeAId: string;
  nodeBId: string;
  /** Thickness in canvas px */
  thickness: number;
  material: WallMaterial;
}

// ─── Map elements ─────────────────────────────────────────────────────────────

export interface MapElement {
  id: string;
  /** e.g. 'TABLE_ROUND', 'PARKING_SPOT', 'DOOR' */
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rotation in degrees */
  rotation: number;
  label?: string;
  /**
   * Si el elemento responde al clic **en el visor**.
   *
   * - En **modo visualización** (`fixed`/`readOnly`) solo los elementos con
   *   `clickable` disparan `onElementClick` / `onElementTypeClick`.
   * - En **modo edición** no tiene efecto: el elemento se selecciona, mueve y
   *   edita como cualquier otro.
   *
   * Cuando es `undefined` se hereda el valor por defecto del tipo
   * (`ElementTypeDef.clickable`); si tampoco está definido, se considera
   * `false`.
   */
  clickable?: boolean;
  /**
   * Bloqueado en el editor: se puede seleccionar con un clic (para
   * desbloquearlo o editar sus campos en el panel), pero no se arrastra, gira
   * ni redimensiona en el lienzo, no se borra y no entra en el lazo ni en
   * «Seleccionar todo». No afecta al visor.
   */
  locked?: boolean;
  metadata?: Record<string, unknown>;
}

// ─── Floor / Venue ────────────────────────────────────────────────────────────

export interface FloorArea {
  shape: AreaShape;
  // rect
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  // polygon
  points?: [number, number][];
}

export interface Floor {
  id: string;
  name: string;
  order: number;
  area: FloorArea;
  wallNodes: WallNode[];
  walls: Wall[];
  elements: MapElement[];
}

export interface VenueMap {
  id: string;
  name: string;
  floors: Floor[];
  /** Custom element libraries imported by the user; persisted with the map. */
  libraries?: ElementLibrary;
}

// ─── Domain config ────────────────────────────────────────────────────────────

export interface ElementTypeDef {
  id: string;
  label: string;
  shape: ElementShape;
  defaultWidth: number;
  defaultHeight: number;
  /** SVG fill color */
  color: string;
  strokeColor: string;
  /** Emoji or icon name */
  icon?: string;
  /**
   * Valor `clickable` por defecto de los elementos creados a partir de este
   * tipo. Cada elemento del mapa puede sobrescribirlo (`MapElement.clickable`).
   *
   * Cuando se omite equivale a `false`: el objeto no responde al clic en el
   * visor y se puede editar libremente en el editor. Ponlo a `true` para
   * definir en la librería objetos interactivos (asientos, puertas, mesas…).
   */
  clickable?: boolean;
  /**
   * Raw SVG path `d` attribute for `shape === 'path'`.
   * Define the path in the coordinate space of `viewBox` (default `"0 0 100 100"`).
   * It will be automatically scaled to fit the element's `width × height` bounding box.
   *
   * @example
   * // A 5-pointed star in a 100×100 viewBox
   * svgPath: "M50 5 L61 35 L95 35 L68 57 L79 91 L50 70 L21 91 L32 57 L5 35 L39 35 Z"
   */
  svgPath?: string;
  /**
   * ViewBox for `svgPath`. Format: `"minX minY width height"`.
   * Defaults to `"0 0 100 100"` when omitted.
   */
  viewBox?: string;
  /**
   * SVG fill rule for `shape === 'path'`.
   * Use `'evenodd'` when the path contains sub-paths that should appear as holes
   * (e.g. a gear with a circular cutout, a donut, a letter with counter-forms).
   * Defaults to `'nonzero'`.
   */
  fillRule?: 'nonzero' | 'evenodd';
  /**
   * Complete SVG markup for `shape === 'svg'`.
   * Must be a valid `<svg>` element with a `viewBox` attribute.
   * The inner content is extracted and rendered inside the element's bounding box,
   * automatically scaled from the viewBox to `width × height`.
   *
   * @example
   * svgMarkup: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="none" stroke="currentColor" stroke-width="5"/><path d="M50 10 L90 90 L10 90 Z"/></svg>'
   */
  svgMarkup?: string;
  /**
   * Imagen del elemento para `shape === 'image'`.
   *
   * Se recomienda un **data URI en base64** (`data:image/png;base64,…`): así la
   * imagen viaja dentro del JSON del mapa o de la librería y el mapa sigue
   * viéndose igual sin depender de ningún servidor.
   *
   * También se aceptan URLs `http(s)`. Cualquier otro esquema se descarta —
   * igual que los `data:image/svg+xml`, que pueden contener scripts.
   *
   * @example
   * imageSrc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...'
   */
  imageSrc?: string;
  /**
   * Cómo encaja la imagen en la caja del elemento (atributo SVG homónimo).
   * Por defecto `'xMidYMid meet'`: conserva la proporción y deja margen.
   * Usa `'none'` para estirarla hasta llenar la caja.
   */
  preserveAspectRatio?: string;
}

export interface DomainConfig {
  id: string;
  name: string;
  elementTypes: ElementTypeDef[];
}

// ─── Custom element libraries ─────────────────────────────────────────────────

export interface ElementGroup {
  name: string;
  objects: ElementTypeDef[];
}

/** A library JSON file: top-level keys are group IDs. */
export type ElementLibrary = Record<string, ElementGroup>;

// ─── Viewer status ────────────────────────────────────────────────────────────

/** Estados incluidos, con color y etiqueta por defecto. */
export type BuiltInStatus = 'free' | 'occupied' | 'reserved' | 'disabled';

export interface ElementStatus {
  elementId: string;
  /**
   * Uno de los estados incluidos o uno propio (p. ej. `'vip'`). El color sale
   * de `palette.<tema>.statusColors[status]`; uno propio sin color en la
   * paleta conserva el color del tipo.
   */
  status: BuiltInStatus | (string & Record<never, never>);
  tooltip?: string;
}

/** Leyenda de estados sobre el lienzo. */
export interface StatusLegendOptions {
  /** Etiqueta de cada estado (por defecto: Libre, Ocupado, Reservado, No disponible). */
  labels?: Record<string, string>;
  /** Esquina del lienzo (por defecto abajo a la izquierda). */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Mostrar cuántos elementos de la planta hay en cada estado (por defecto sí). */
  counts?: boolean;
}

/** Minimapa sobre el lienzo. */
export interface MinimapOptions {
  /** Esquina del lienzo (por defecto abajo a la derecha). */
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Tamaño máximo en píxeles (por defecto 180 × 130; se conserva la proporción). */
  width?: number;
  height?: number;
  /** Empieza plegado (solo el botón para abrirlo). */
  collapsed?: boolean;
}

// ─── API por ref ──────────────────────────────────────────────────────────────

/**
 * Métodos del editor y del visor accesibles con `ref`:
 *
 * ```tsx
 * const mapa = useRef<VenueMapHandle>(null);
 * <VenueMapViewer ref={mapa} … />
 * mapa.current?.zoomTo('mesa-12');
 * ```
 */
export interface VenueMapHandle {
  /** Encuadra la planta activa. */
  fitView(): void;
  /** Va a la planta del elemento, lo centra y lo resalta. `false` si no existe. */
  zoomTo(elementId: string): boolean;
  /** Acerca (`> 1`) o aleja (`< 1`) la vista, centrada. */
  zoomBy(factor: number): void;
  /** El mapa tal como está ahora (incluye un gesto en curso). */
  getMap(): VenueMap;
  getActiveFloorId(): string;
  /** Cambia de planta. `false` si no existe. */
  setActiveFloor(floorId: string): boolean;
  undo(): void;
  redo(): void;
  /** La planta (activa o `floorId`) como SVG independiente, sin nada de la edición. */
  exportSvg(options?: ExportImageOptions): string;
  /** La planta como PNG (por defecto a 2 px por unidad, como máximo 8192 px de lado). */
  exportPng(options?: ExportImageOptions): Promise<Blob>;
}

// ─── Editor props ─────────────────────────────────────────────────────────────

export interface VenueMapEditorProps {
  /**
   * One or more built-in element type catalogs shown as separate palette groups.
   * Each `DomainConfig` becomes its own named section in the element palette.
   * Takes precedence over the legacy `domainConfig` singular prop.
   *
   * @example
   * ```tsx
   * <VenueMapEditor
   *   domainConfigs={[furnitureConfig, lightingConfig, audioConfig]}
   * />
   * ```
   */
  domainConfigs?: DomainConfig[];
  /**
   * @deprecated Use `domainConfigs` (array) instead.
   * Single built-in element type catalog. Ignored when `domainConfigs` is provided.
   */
  domainConfig?: DomainConfig;
  /**
   * localStorage key used to persist user-imported libraries across sessions.
   * Libraries are loaded **synchronously** on mount so all type definitions are
   * available before the map renders — preventing "unknown element type" errors.
   *
   * Set to `''` to disable persistence (libraries are lost on page reload).
   * Defaults to `'venueMapEditor:libraries'`.
   *
   * Multiple editor instances on the same page should use different keys if
   * they manage independent library sets.
   */
  libraryStorageKey?: string;
  /**
   * Map to render. When this prop changes (by reference) from outside the
   * component, the editor resets its history to the new map — allowing the
   * parent to hydrate the editor from an API or local storage without causing
   * a render loop (changes made inside the editor that are echoed back via
   * `onChange` are detected and ignored).
   */
  initialMap?: VenueMap;
  /**
   * Se llama cada vez que cambia el mapa interno, **incluido cada fotograma de
   * un arrastre** (mover, girar o redimensionar un elemento, mover la planta).
   * Sirve para reflejar el mapa en vivo; para guardarlo usa `onCommit`.
   */
  onChange?: (map: VenueMap) => void;
  /**
   * Se llama solo con cambios **confirmados**: al soltar un arrastre, al
   * colocar, borrar o editar algo, al deshacer o rehacer. Nunca a mitad de un
   * gesto, ni al montar, ni cuando el mapa llega por `initialMap`.
   *
   * Es el sitio para guardar el mapa (API, `localStorage`): `onChange` se
   * dispara unas 60 veces por segundo mientras se arrastra.
   *
   * ```tsx
   * <VenueMapEditor initialMap={map} onCommit={m => api.saveMap(m)} />
   * ```
   */
  onCommit?: (map: VenueMap) => void;
  width?: string | number;
  height?: string | number;
  gridSize?: number;
  showGrid?: boolean;
  snapToGrid?: boolean;
  readOnly?: boolean;
  /** Viewer-only mode: pan and zoom are allowed but nothing can be edited. */
  fixed?: boolean;
  elementStatus?: ElementStatus[];
  /**
   * Muestra una leyenda con los estados presentes en la planta activa, su
   * color y cuántos elementos hay en cada uno. `true` para la leyenda por
   * defecto, o un objeto para cambiar etiquetas, posición o recuentos.
   */
  statusLegend?: boolean | StatusLegendOptions;
  /**
   * Minimapa: la planta entera con el recuadro de lo que se ve; clic o
   * arrastre para mover la vista. `true` con las opciones por defecto.
   */
  minimap?: boolean | MinimapOptions;
  /**
   * Enfoca un elemento: cambia a su planta, lo centra con algo de contexto y
   * lo resalta unos segundos. En el editor, además, lo selecciona. Se aplica
   * cada vez que cambia (p. ej. el asiento elegido en una lista externa).
   */
  focusElementId?: string | null;
  /**
   * Buscador de elementos (por etiqueta o tipo, en todas las plantas) junto a
   * las pestañas; se abre también con Ctrl+F. Por defecto activo en el
   * editor y desactivado en el visor.
   */
  searchable?: boolean;
  onElementClick?: (element: MapElement) => void;
  /**
   * El ratón entra en un elemento (o sale de todos: `null`). Funciona en el
   * editor y en el visor, con cualquier elemento (también los no
   * `clickable`); no se dispara con el dedo ni mientras se arrastra.
   */
  onElementHover?: (element: MapElement | null) => void;
  /**
   * Per-type click handlers active in viewer/fixed mode.
   * Keys are element type IDs (e.g. `'TABLE_ROUND'`).
   * When an element is clicked, its type-specific handler fires first;
   * if none is registered, `onElementClick` is used as fallback.
   *
   * @example
   * ```tsx
   * <VenueMapViewer
   *   onElementTypeClick={{
   *     TABLE_ROUND: (el) => openReservation(el.id),
   *     CHAIR:       (el) => showInfo(el),
   *   }}
   * />
   * ```
   */
  onElementTypeClick?: Record<string, (element: MapElement) => void>;
  /**
   * Tema del editor.
   *
   * - `'auto'` (por defecto): sigue al documento — clase `.dark`,
   *   `data-theme="dark"` o `prefers-color-scheme` — y reacciona en vivo.
   * - `'light'` / `'dark'`: fuerza el tema con independencia de la página.
   */
  theme?: 'light' | 'dark' | 'auto';
  /**
   * Colores del lienzo (rejilla, suelo, paredes, selección…).
   *
   * El SVG no puede usar clases de Tailwind en `fill`/`stroke`, así que sus
   * colores se pasan por aquí. Lo que no se indique conserva el valor por
   * defecto del tema activo.
   *
   * ```tsx
   * <VenueMapEditor palette={{ light: { accent: '#059669' }, dark: { accent: '#34d399' } }} />
   * ```
   */
  palette?: VenuePaletteOverride;
  /** Clases extra para el contenedor raíz. */
  className?: string;
  /**
   * Cómo se contienen los elementos dentro del suelo (colisión con el mapa).
   *
   * - `'full'` (por defecto): la huella completa del elemento —teniendo en
   *   cuenta su rotación— permanece dentro del suelo. No se puede sacar ni una
   *   esquina.
   * - `'center'`: solo el centro del elemento debe quedar dentro; se permite
   *   que sobresalga por los bordes (útil para iconos que representan un punto).
   * - `'none'`: sin contención; los elementos se pueden colocar libremente.
   *
   * La contención es siempre contra el **área del suelo**, no entre elementos:
   * los elementos pueden solaparse entre sí.
   */
  containment?: 'full' | 'center' | 'none';
  /**
   * Guías inteligentes al arrastrar (por defecto `true`): los bordes y el
   * centro de lo que se mueve se enganchan a los de los demás elementos y del
   * suelo cuando están a menos de 6 px de pantalla, y se dibuja la guía.
   * Mantener `Alt` pulsado durante el arrastre las desactiva en el momento.
   */
  smartGuides?: boolean;
  /**
   * Unidad para mostrar longitudes (al trazar paredes y en el panel de pared).
   * Por ejemplo `{ unitsPer: 50, suffix: 'm' }`: 50 unidades del lienzo = 1 m.
   * Sin ella, las longitudes se muestran en unidades del lienzo.
   */
  measureUnit?: MeasureUnit;
}

export type VenueMapViewerProps = VenueMapEditorProps;
