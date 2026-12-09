# VenueMapEditor, VenueMapViewer y ElementLibraryBuilder

Léela antes de meter un plano en una app: un editor que guarda en una API, un
visor de reservas/ocupación con estados y clic, o el taller de piezas.

- [Import y requisitos](#import-y-requisitos)
- [Modelo de datos](#modelo-de-datos)
- [Cargar y guardar: `initialMap`, `onChange`, `onCommit`](#cargar-y-guardar)
- [Validar JSON que llega de fuera](#validar-json-que-llega-de-fuera)
- [Editor: ejemplo y props](#editor)
- [Visor: estados, leyenda, clic](#visor)
- [Piezas: `domainConfigs` y librerías](#piezas-domainconfigs-y-librerías)
- [API por ref (`VenueMapHandle`)](#api-por-ref-venuemaphandle)
- [Tema y `palette`](#tema-y-palette)
- [Atajos de teclado](#atajos-de-teclado)
- [Móvil y táctil](#móvil-y-táctil)
- [ElementLibraryBuilder](#elementlibrarybuilder)
- [Trampas](#trampas)

La verdad está en `node_modules/neogestify-ui-components/src/components/VenueMapEditor/types.ts`.
Si algo de aquí o del README no cuadra, manda ese archivo.

## Import y requisitos

```tsx
import {
  VenueMapEditor, VenueMapViewer, ElementLibraryBuilder,
  normalizeVenueMap, readVenueMapJson,
} from 'neogestify-ui-components';
import type {
  VenueMap, Floor, MapElement, DomainConfig, ElementLibrary,
  ElementStatus, StatusLegendOptions, VenueMapHandle, VenuePaletteOverride,
} from 'neogestify-ui-components';
```

También hay subrutas (`neogestify-ui-components/venue-map`,
`neogestify-ui-components/element-library-builder`) si quieres separar el
bundle. Necesita el Tailwind de la librería configurado (`@source` al `src` del
paquete); sin eso el editor sale sin estilos.

`VenueMapViewer` es `VenueMapEditor` con `fixed={true}`: mismas props, mismo
`ref`. No hay un componente de visor distinto.

## Modelo de datos

```ts
VenueMap  { id, name, floors: Floor[], libraries?: ElementLibrary }
Floor     { id, name, order, area: FloorArea, wallNodes: WallNode[], walls: Wall[], elements: MapElement[] }
FloorArea { shape: 'rect', x, y, width, height } | { shape: 'polygon', points: [number, number][] }
WallNode  { id, x, y }
Wall      { id, nodeAId, nodeBId, thickness /* px, 8 por defecto */, material: 'concrete'|'brick'|'glass'|'drywall'|'wood' }
MapElement {
  id, type,              // type = id de un ElementTypeDef (pieza)
  x, y, width, height,   // x,y = esquina sup. izq. de la caja SIN girar
  rotation,              // grados, alrededor del centro
  label?, clickable?, locked?,
  metadata?: Record<string, unknown>,  // datos de tu app
}
```

- Coordenadas en **unidades de lienzo** (la rejilla va de 20 en 20). Para mostrar
  metros usa `measureUnit`, no cambies las coordenadas.
- Las paredes son un grafo: los muros apuntan a nodos por id. No muevas un muro;
  mueve sus nodos.
- `metadata` es tuya (id de reserva, capacidad, dueño). El editor la conserva,
  la copia al duplicar y la enseña en el panel **solo lectura**: escríbela desde
  código.
- `clickable` vacío hereda el de la pieza; si tampoco lo tiene, `false`.
- `libraries` lleva dentro del mapa las librerías importadas en el editor, para
  que el mapa se vea igual en otra máquina.

## Cargar y guardar

| Prop | Cuándo se llama | Úsala para |
|---|---|---|
| `onChange(map)` | En **cada** cambio, incluido cada fotograma de un arrastre (~60/s) | Reflejar en vivo (contador, vista previa) |
| `onCommit(map)` | Solo cambios confirmados: soltar un arrastre, colocar, borrar, editar, deshacer, rehacer. Nunca a mitad de gesto, ni al montar, ni cuando el mapa entra por `initialMap` | **Guardar** (API, `localStorage`) |

`initialMap` se lee al montar. Si después cambia **de referencia**, el editor
lo carga con un **historial nuevo** (no se puede deshacer hasta el mapa
anterior, no dispara `onCommit`) y vuelve a la primera planta. Consecuencias:

- Pasa una referencia estable. `initialMap={normalizeVenueMap(data).value}` en
  línea crea un objeto nuevo en cada render: recarga el mapa y borra el
  historial cada vez.
- No hace falta realimentar `initialMap` con lo que devuelve `onChange`/`onCommit`.
  El editor ignora su propio eco de `onChange`, pero lo seguro es que el estado
  que pasas a `initialMap` solo cambie cuando cargas otro mapa.
- Mientras llega el mapa de la API, enseña un «Cargando»: si montas el editor
  vacío, el usuario puede editar el mapa provisional y `onCommit` lo guardaría
  encima del real.
- Para cambiar de mapa (otro local, otro id), `key={id}` remonta el editor
  limpio (selección, vista, buscador), no solo el mapa.

Sin `initialMap` el editor crea «Nuevo mapa» con una planta rectangular de
600×400 en (60, 60).

Para un botón «Guardar» explícito en vez de autoguardado, lee el mapa por ref:
`ref.current?.getMap()`.

## Validar JSON que llega de fuera

No metas en `initialMap` un JSON de una API o de un archivo sin validar: una
planta sin `elements` o un elemento sin `width` rompían el render.

```ts
const res = normalizeVenueMap(data);       // data: unknown (ya parseado)
// const res = readVenueMapJson(texto);    // texto de un .json (hace el JSON.parse)
if (res.error) mostrarError(res.error);    // sin planta utilizable, o no era JSON
else {
  setMap(res.value!);
  if (res.warnings.length) avisar(res.warnings); // «Se descartaron 2 elementos incompletos»
}
```

`SchemaResult<T> = { value?: T; error?: string; warnings: string[] }`. Corrige
lo que tiene arreglo (ids repetidos o ausentes → nuevos, `rotation` → 0, muro sin
grosor → 8, material raro → `concrete`, planta sin nombre → «Planta N») y
descarta lo irrecuperable (elemento sin `type`/`x`/`y`/`width`/`height`, muro
cuyos nodos no existen). Los mensajes vienen en español, listos para mostrar.
Para librerías: `normalizeLibrary(data)` / `readLibraryJson(texto)`.

Ojo: si reasigna un id repetido, el elemento cambia de id. Si tu backend guarda
reservas por `elementId`, que los ids sean únicos al guardar.

## Editor

```tsx
import { useEffect, useState } from 'react';
import { VenueMapEditor, normalizeVenueMap } from 'neogestify-ui-components';
import type { DomainConfig, VenueMap } from 'neogestify-ui-components';
import { salonConfig } from './salonConfig';

const CONFIGS: DomainConfig[] = [salonConfig]; // fuera del componente: referencia estable

export function EditorPlano({ id }: { id: string }) {
  const [map, setMap] = useState<VenueMap | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    fetch(`/api/planos/${id}`)
      .then(r => r.json())
      .then(data => {
        if (!vigente) return;
        const res = normalizeVenueMap(data);
        if (res.error) setError(res.error);
        else setMap(res.value!);
      });
    return () => { vigente = false; };
  }, [id]);

  const guardar = (m: VenueMap) =>
    fetch(`/api/planos/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(m),
    });

  if (error) return <p>{error}</p>;
  if (!map) return <p>Cargando plano…</p>; // que nadie edite un mapa provisional

  return (
    <VenueMapEditor
      key={id}
      initialMap={map}
      domainConfigs={CONFIGS}
      onCommit={guardar}
      height="70vh"
      measureUnit={{ unitsPer: 50, suffix: 'm' }}
      minimap
    />
  );
}
```

Si los commits llegan rápidos (varios deshacer seguidos) y te preocupa el orden
de los PUT, serialízalos o guarda con un debounce corto sobre `onCommit`.

### Props (defaults reales del código)

| Prop | Tipo | Default | Nota |
|---|---|---|---|
| `initialMap` | `VenueMap` | mapa vacío | Ver [Cargar y guardar](#cargar-y-guardar) |
| `onChange` / `onCommit` | `(map) => void` | — | Guardar en `onCommit` |
| `domainConfigs` | `DomainConfig[]` | `[]` | Paletas base. `domainConfig` (singular) está deprecado |
| `libraryStorageKey` | `string` | `'venueMapEditor:libraries'` | `localStorage` de librerías importadas; `''` desactiva. Clave distinta por editor si hay varios |
| `width` / `height` | `string \| number` | `'100%'` / `'600px'` | Con `height="100%"` el padre necesita altura |
| `gridSize` | `number` | `20` | |
| `showGrid` | `boolean` | `true` | |
| `snapToGrid` | `boolean` | `false` | |
| `readOnly` / `fixed` | `boolean` | `false` | En el código hacen **lo mismo**: sin barra, sin panel, herramienta PAN |
| `containment` | `'full' \| 'center' \| 'none'` | `'full'` | Contra el área del suelo (con giro), no entre elementos |
| `smartGuides` | `boolean` | `true` | Enganche a 6 px de pantalla; `Alt` las suspende al arrastrar |
| `measureUnit` | `{ unitsPer, suffix?, decimals? }` | — | Solo cambia cómo se muestran longitudes |
| `searchable` | `boolean` | editor `true`, visor `false` | Buscador junto a las pestañas + `Ctrl+F` |
| `minimap` | `boolean \| MinimapOptions` | — | `{ position, width, height, collapsed }`; 180×130 abajo a la derecha |
| `focusElementId` | `string \| null` | — | Ver [Visor](#visor) |
| `elementStatus` | `ElementStatus[]` | — | También pinta en el editor, pero es cosa del visor |
| `statusLegend` | `boolean \| StatusLegendOptions` | — | |
| `onElementClick` | `(el) => void` | — | Solo en visor y solo `clickable` |
| `onElementTypeClick` | `Record<typeId, (el) => void>` | — | Ídem; gana al genérico |
| `onElementHover` | `(el \| null) => void` | — | Editor y visor, cualquier elemento |
| `theme` | `'auto' \| 'light' \| 'dark'` | `'auto'` | |
| `palette` | `VenuePaletteOverride` | — | Ver [Tema](#tema-y-palette) |
| `className` | `string` | — | Contenedor raíz |

La barra del editor ya trae exportar/importar mapa (JSON), cargar librería y
exportar la planta a PNG/SVG; no los reimplementes salvo que quieras otro flujo.

## Visor

```tsx
import { useMemo, useRef } from 'react';
import { VenueMapViewer } from 'neogestify-ui-components';
import type {
  ElementStatus, MapElement, StatusLegendOptions, VenueMap, VenueMapHandle, VenuePaletteOverride,
} from 'neogestify-ui-components';
import { CONFIGS } from './piezas'; // las MISMAS paletas base que el editor

// Constantes fuera del componente: referencias estables.
const PALETA: VenuePaletteOverride = {
  light: { statusColors: { vip: '#d8b4fe' } },
  dark:  { statusColors: { vip: '#7e22ce' } },
};
const LEYENDA: StatusLegendOptions = {
  labels: { vip: 'Zona VIP', occupied: 'Reservada' },
  position: 'top-right',
};

type Reserva = { mesaId: string; estado: 'occupied' | 'reserved' | 'vip'; cliente: string };

export function PlanoReservas({ map, reservas, onElegir }: {
  map: VenueMap; reservas: Reserva[]; onElegir: (mesa: MapElement) => void;
}) {
  const plano = useRef<VenueMapHandle>(null);

  const estados = useMemo<ElementStatus[]>(
    () => reservas.map(r => ({ elementId: r.mesaId, status: r.estado, tooltip: r.cliente })),
    [reservas],
  );

  return (
    <div>
      <select onChange={e => e.target.value && plano.current?.zoomTo(e.target.value)}>
        <option value="">Ir a mesa…</option>
        {reservas.map(r => <option key={r.mesaId} value={r.mesaId}>{r.cliente}</option>)}
      </select>

      <VenueMapViewer
        ref={plano}
        initialMap={map}
        domainConfigs={CONFIGS}
        elementStatus={estados}
        statusLegend={LEYENDA}
        palette={PALETA}
        onElementClick={onElegir}
        onElementTypeClick={{ BARRA: () => alert('La barra no se reserva') }}
        searchable
        height={500}
      />
    </div>
  );
}
```

### Estados

- `ElementStatus = { elementId, status, tooltip? }`. `status` es uno de
  `'free' | 'occupied' | 'reserved' | 'disabled'` **o cualquier string propio**
  (`'vip'`, `'limpieza'`).
- El color sale de `palette.<tema>.statusColors[status]`. Por defecto: claro
  `occupied #fca5a5`, `reserved #fde68a`, `disabled #d1d5db`; oscuro `#b91c1c`,
  `#a16207`, `#475569`. **`free` no tiene color**: el elemento conserva el de su
  pieza. Un estado propio sin color en la paleta, también: dale color en
  **los dos** temas. `statusColors` se fusiona clave a clave (`{ vip }` no borra
  los demás).
- `tooltip` sustituye a la etiqueta en el `<title>` nativo (hover de escritorio).
- Actualizar `elementStatus` no toca el mapa ni el historial: cámbialo cuanto
  quieras (polling, websocket).
- Si una pieza `svg` no se tiñe con el estado, es cosa de la pieza (ver
  `venuemap-libreria`).

### Leyenda (`statusLegend`)

`true` o `{ labels?, position?, counts? }`. Muestra solo los estados presentes
en la **planta activa**, con su color y recuento (`counts`, por defecto sí).
Etiquetas por defecto: Libre, Ocupado, Reservado, No disponible; un estado
propio sin `labels` se muestra con su clave cruda (`vip`), así que pon etiqueta
a los tuyos. Posición por defecto: abajo a la izquierda.

### Clic y hover

- `onElementClick` / `onElementTypeClick` solo se disparan **en el visor**
  (`fixed`/`readOnly`) y **solo en elementos `clickable`** (del elemento o, si no
  lo dice, de su pieza). En el editor un clic siempre selecciona.
- Si hay manejador en `onElementTypeClick[el.type]` se llama ese y no el
  genérico.
- ¿No llega el clic? Casi siempre la pieza no es `clickable`. Arréglalo en la
  pieza (o en el elemento desde el panel del editor), no en el visor.
- `onElementHover(el | null)`: editor y visor, cualquier elemento (también no
  clickable), el de más arriba. No con el dedo ni durante un arrastre. Úsalo para
  un panel de info; no marques piezas como `clickable` solo para tener hover.

### Enfocar y buscar

- `focusElementId`: al **cambiar**, va a la planta del elemento, lo centra y lo
  resalta unos segundos (en el editor además lo selecciona). Pasar el mismo id
  otra vez no hace nada: para «volver a ir» usa `ref.zoomTo(id)`.
- `searchable`: buscador por etiqueta o tipo en todas las plantas (lupa o
  `Ctrl+F`, `Enter` va al resultado). En el visor está apagado por defecto.

## Piezas: `domainConfigs` y librerías

Un elemento cuyo `type` no está en ninguna pieza conocida **no se pinta**, sin
error. El visor tiene que recibir las mismas piezas que usó el editor:

1. `domainConfigs` (paleta base de la app, en TS). Ganan siempre ante un id
   repetido. Pásalas igual al editor y al visor.
2. `map.libraries`: librerías importadas en el editor, viajan dentro del mapa.
3. `localStorage[libraryStorageKey]`: las importadas en **ese navegador**. El
   visor en otro equipo no las tiene; cuenta solo con 1 y 2.

Define `domainConfigs` fuera del componente o con `useMemo`: un array nuevo en
cada render recalcula todas las piezas.

Para **crear** piezas o librerías (`ElementTypeDef`, `ElementLibrary`, formas
`path`/`svg`/`image`, ids, colores) usa la skill hermana `venuemap-libreria`
(`skills/venuemap-libreria/SKILL.md`); aquí no se explica.

## API por ref (`VenueMapHandle`)

`VenueMapEditor` y `VenueMapViewer` aceptan `ref`:

```tsx
const plano = useRef<VenueMapHandle>(null);
<VenueMapViewer ref={plano} initialMap={map} domainConfigs={CONFIGS} />
```

| Método | Qué hace |
|---|---|
| `fitView()` | Encuadra la planta activa |
| `zoomTo(id)` | Va a la planta del elemento, lo centra y resalta. `false` si no existe |
| `zoomBy(factor)` | `> 1` acerca, `< 1` aleja, centrado |
| `getMap()` | El mapa actual (incluye un gesto en curso) |
| `getActiveFloorId()` / `setActiveFloor(id)` | Planta activa; `setActiveFloor` da `false` si no existe |
| `undo()` / `redo()` | Historial |
| `exportSvg(opts?)` | `string` SVG de la planta, sin nada de edición |
| `exportPng(opts?)` | `Promise<Blob>` PNG |

`ExportImageOptions = { floorId?, scale?, background?, padding? }`: planta activa,
2 px por unidad (máx. 8192 px de lado, se reduce solo), fondo `true`
(`false` = transparente), margen 20. Los estados (`elementStatus`) salen en la
imagen. `exportSvg` lanza un `Error` si `floorId` no existe.

```ts
const blob = await plano.current!.exportPng({ scale: 3, background: false });
const url = URL.createObjectURL(blob); // descargar o subir
```

Piezas `image` con URL `http(s)` no salen en el PNG (el navegador no carga
recursos externos de un SVG pintado en canvas); con `data:` sí.

## Tema y `palette`

- `theme="auto"` (por defecto) sigue al `<html>` en vivo: clase `.dark`,
  `data-theme="dark"`; `.light`/`data-theme="light"` fuerzan claro; si no, el
  `color-scheme` y `prefers-color-scheme`. Encaja con el `ThemeProvider` de la
  librería sin hacer nada. `'light'`/`'dark'` lo fuerzan.
- El primer render es siempre claro (SSR) y cambia tras montar.
- Los colores del lienzo SVG no se pueden cambiar con clases de Tailwind: van
  por `palette`, por tema, y lo que no pongas conserva el valor por defecto:

```tsx
const PALETA: VenuePaletteOverride = {
  light: { accent: '#059669', artboardFill: '#ffffff', statusColors: { vip: '#d8b4fe' } },
  dark:  { accent: '#34d399', statusColors: { vip: '#7e22ce' } },
};
```

Claves de `VenuePalette`: `canvasBg`, `gridMinor`, `gridMajor`, `artboardFill`
(suelo), `artboardStroke`, `artboardShadowOpacity`, `wallFill`, `wallStroke`,
`wallMaterials` (`{ fill, stroke, opacity? }` por material, se fusiona clave a
clave), `accent`, `handleFill`, `label`, `previewFill`, `guide`, `statusColors`.
Controles propios a juego: `VENUE_PALETTES[theme]`, `resolvePalette(theme, override)`,
`useVenueTheme()`. Los colores de las piezas no cambian con el tema.

## Atajos de teclado

Solo con el foco **dentro** del editor (se enfoca al pulsar en él); no roban
teclas a un formulario al lado. Nunca actúan mientras se escribe en un input.

| Tecla | Editor | Visor |
|---|---|---|
| `V` `H` `W` `P` `E` | Seleccionar, Mano, Pared, Colocar, Borrar | — |
| `Esc` | Volver a Seleccionar y soltar selección | — |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | Deshacer / rehacer | — |
| `Ctrl+C` `Ctrl+X` `Ctrl+V` `Ctrl+D` | Copiar, cortar, pegar (también en otra planta), duplicar | — |
| `Ctrl+A` | Todo lo no bloqueado de la planta | — |
| `Ctrl+Shift+L` | Bloquear / desbloquear | — |
| `Ctrl+]` / `Ctrl+[` (+`Shift`) | Subir / bajar capa (al extremo) | — |
| `Supr` / `Retroceso` | Borrar selección o muro | — |
| Flechas (+`Shift`) | Mover 1 unidad (un paso de rejilla) | — |
| `+` / `-` | Zoom | Zoom |
| `Ctrl+0` | Encuadrar | Encuadrar |
| `Ctrl+F` | Buscar (si `searchable`) | Buscar (si `searchable`) |

Con la herramienta Pared, `Shift` fija el ángulo a múltiplos de 45°; clic
derecho o `Esc` cancela. Rueda = zoom al cursor; botón central = mover la vista.

## Móvil y táctil

- Todo va con Pointer Events: un dedo hace lo de la herramienta activa,
  **dos dedos** pellizcan para zoom y arrastran para mover la vista en cualquier
  herramienta. El lienzo pone `touch-action: none`: dentro del plano la página
  no hace scroll con el dedo. Deja margen fuera del plano para poder desplazar
  la página, o dale una altura que quepa en pantalla (`height="70vh"`).
- Con puntero grueso los tiradores y las pestañas crecen solos, y al trazar una
  pared aparece un botón «Cancelar» (no hay `Esc` ni clic derecho).
- La disposición depende del ancho **del contenedor del editor**, no de la
  ventana: por debajo de 640 px el panel de propiedades pasa a hoja inferior;
  por debajo de 420 px la barra se compacta y hace scroll horizontal. Al cambiar
  el tamaño se reencuadra solo (salvo que el usuario ya haya movido la vista).
- Sin hover: `onElementHover` no se dispara con el dedo y el `tooltip` de
  estado no se ve. En móvil, la información de un elemento muéstrala en
  `onElementClick` (en el visor) o en un panel propio.
- Sin teclado: deshacer, rehacer, zoom, copiar y pegar tienen botón en la barra;
  borrar y duplicar, en el panel.

## ElementLibraryBuilder

Taller visual de piezas. Devuelve el mismo JSON `ElementLibrary` que el editor
importa con «Cargar librería».

```tsx
<div style={{ height: 800 }}>
  <ElementLibraryBuilder
    librerias={libreriasGuardadas}       // se lee al montar; para abrir otra, cambia la `key`
    onGuardar={libs => api.guardarLibrerias(libs)} // muestra «Usar en el plano»
    onCerrar={() => setAbierto(false)}   // muestra «Cerrar»
    titulo="Piezas del salón"
    nombreArchivo="piezas-salon"         // .json descargado, sin extensión
  />
</div>
```

Todas las props son opcionales (más `className`). Sin `onGuardar` solo quedan
«Descargar» y «Copiar». Para usar lo que devuelve `onGuardar` en el editor/visor, lo más robusto es
guardarlo en tu backend y pasarlo como paleta base a los dos:

```ts
const aConfigs = (libs: ElementLibrary): DomainConfig[] =>
  Object.entries(libs).map(([id, g]) => ({ id, name: g.name, elementTypes: g.objects }));
```

Como sus tres columnas se reordenan según el ancho de su contenedor (≥900,
640–900, <640 px), cabe en un modal; dale altura.

## Trampas

- Guardar en `onChange` → decenas de peticiones por arrastre. Usa `onCommit`.
- `initialMap` con referencia nueva en cada render → recarga continua y el historial se borra cada vez.
- Elementos invisibles en el visor → su pieza no está en `domainConfigs` ni en `map.libraries`.
- Clic que no llega → solo en el visor y solo piezas `clickable`.
- Estado propio → color en `light` **y** `dark`, y etiqueta en `statusLegend.labels`.
- `readOnly` y `fixed` son lo mismo: usa `VenueMapViewer`.
- `domainConfigs`, `elementStatus`, `palette` en línea → recálculos; constantes o `useMemo`.
- JSON externo → `normalizeVenueMap` antes de `initialMap`.
- Varios editores en una página → `libraryStorageKey` distinto en cada uno.
