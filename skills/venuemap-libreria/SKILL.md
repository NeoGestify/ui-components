---
name: venuemap-libreria
description: Cómo crear librerías de elementos (piezas) para VenueMapEditor / VenueMapViewer de neogestify-ui-components — el JSON `ElementLibrary` que se importa en el editor o se abre en ElementLibraryBuilder, y los `DomainConfig` de paleta base en TS. Úsala cuando pidan hacer, ampliar o arreglar una librería, paleta o catálogo de objetos para un plano (mesas, sillas, puestos de parqueadero, decoración, iconos SVG, imágenes), o al tocar `ElementTypeDef`, `ElementGroup`, `ElementLibrary` o `DomainConfig`.
---

# Librerías de piezas del VenueMap

Una librería es un JSON que se importa desde el editor (botón de cargar librería)
o se abre en `ElementLibraryBuilder`. Cada pieza es un `ElementTypeDef`
(`src/components/VenueMapEditor/types.ts` del paquete, también en
`node_modules/neogestify-ui-components/src/…`). Lo que escribas lo pinta
`components/ElementNode.tsx`; si dudas de cómo se verá algo, léelo allí.

> Esta skill es pública: viaja en el paquete npm
> (`node_modules/neogestify-ui-components/skills/venuemap-libreria`) y como
> `.zip` en cada release de GitHub. Para usarla, copia la carpeta a
> `~/.claude/skills/` (todos tus proyectos) o a `.claude/skills/` del proyecto.

## Flujo

1. Pregunta solo lo que no puedas deducir: qué objetos, para qué negocio, y si
   algunos tienen que responder al clic en el visor (mesas, puestos…).
2. Elige la forma de cada pieza (tabla de abajo).
3. Escribe el JSON en un archivo `.json` (nombre en minúsculas, p. ej.
   `libreria-terraza.json`). Si no te dicen dónde, déjalo en la raíz del
   proyecto actual y di la ruta.
4. **Valida siempre** antes de entregar, con el script que va en la carpeta de
   esta skill (`scripts/validar.mjs`; usa la ruta donde esté instalada):
   ```bash
   node <carpeta-de-la-skill>/scripts/validar.mjs ruta/libreria.json
   ```
   Corrige todos los errores y lee los avisos: casi siempre son una pieza que se
   verá deformada o que no cambiará de color con el estado.
5. Di al usuario cómo cargarla: editor → *Cargar librería*, o abrirla en
   `ElementLibraryBuilder` para retocarla a mano.

¿Paleta **base** de una app (lo que sale siempre, sin importar nada)? Entonces no
es un JSON sino un `DomainConfig` en TS — mismas piezas, otro envoltorio:

```ts
import type { DomainConfig } from 'neogestify-ui-components';

export const salonConfig: DomainConfig = {
  id: 'salon',
  name: 'Salón',
  elementTypes: [ /* las mismas piezas que en el JSON */ ],
};

<VenueMapEditor domainConfigs={[salonConfig]} />
```

Busca en el proyecto un `DomainConfig` existente (`grep -rn "DomainConfig"`) y
sigue su estilo si lo hay.

## Formato

```json
{
  "terraza": {
    "name": "Terraza",
    "objects": [
      {
        "id": "MESA_TERRAZA_2",
        "label": "Mesa 2p",
        "shape": "circle",
        "defaultWidth": 60,
        "defaultHeight": 60,
        "color": "#fde68a",
        "strokeColor": "#a16207",
        "clickable": true
      }
    ]
  }
}
```

- Clave de primer nivel = id del grupo; `name` = lo que se lee en la paleta.
  Varios grupos en un archivo = varias secciones.
- Obligatorios en cada pieza: `id`, `label`, `shape`, `defaultWidth`,
  `defaultHeight`, `color` (relleno), `strokeColor` (borde y texto).
- Opcionales: `clickable`, `icon` (emoji, solo se ve en la paleta), y los de cada
  forma (`svgPath`, `viewBox`, `fillRule`, `svgMarkup`, `imageSrc`,
  `preserveAspectRatio`). No inventes otros campos: se ignoran.

## Identificadores — lo que más duele equivocar

- **El `id` se guarda en cada elemento colocado de cada mapa.** Cambiarlo
  después deja esos elementos huérfanos. Elígelo bien una vez.
- Único en **todo** lo que verá el editor: la paleta base de la app y todas las
  librerías. Si choca, gana el primero (la paleta base) y tu pieza nunca se usa,
  sin error. Con un prefijo del grupo (`TERRAZA_SOMBRILLA`) no choca.
- Estilo: `MAYUSCULAS_CON_GUION_BAJO`, sin tildes ni espacios. (El constructor
  genera `minusculas_con_guion` desde el nombre; ambos valen, no mezcles en un
  mismo archivo.)
- Reimportar **no actualiza**: si el grupo ya existe, solo se añaden los ids
  nuevos; las piezas existentes no se sobrescriben. Para cambiar el dibujo de una
  pieza ya importada hay que quitar el grupo en el editor e importarlo de nuevo.
  Dilo al usuario cuando entregues una versión corregida.

## Tamaños y colores

- Unidades de lienzo. La rejilla va de 20 en 20: usa múltiplos de 10.
- Referencias reales: silla 30×30, mesa 60×60, mesa rectangular 110×60, barra
  160×40, puerta 48×16, puesto de carro 60×110, puesto de moto 40×70.
  Mantén la escala coherente con esas para que los objetos convivan en el plano.
- **Los colores los decide el usuario.** Si dice «sombrillas verdes» o da los
  hex de su marca, usa esos tal cual. El mapa pinta `color` y `strokeColor`
  exactamente como vienen, en claro y en oscuro: no los adapta al tema.
- Vale cualquier color CSS: van directos a `fill`/`stroke` sin validar (`#hex`
  con o sin alfa, `rgb()`, `hsl()`, `oklch()`, nombres, `transparent`). Un
  valor mal escrito no da error: la pieza sale negra y sin borde. Prefiere
  `#rrggbb` salvo que pidan otra cosa: es lo único que entiende el selector
  de color del `ElementLibraryBuilder` si luego la retocan allí. No uses
  `var(--…)`: en atributos SVG no es fiable.
- Solo si no dice nada, propón tú: relleno claro + borde oscuro del mismo tono (`#bfdbfe`/`#1d4ed8`, `#bbf7d0`/`#15803d`,
  `#fde68a`/`#a16207`, `#fbcfe8`/`#be185d`, `#e9d5ff`/`#7e22ce`,
  `#fed7aa`/`#c2410c`).
- Lo que sí cambia con el tema es el **suelo** del plano: `#fafaf9` en claro,
  `#18202f` en oscuro (`theme.ts`). Y la app puede cambiarlo con la prop
  `palette` (`artboardFill`). Una pieza tiene que distinguirse sobre los dos
  suelos: evita rellenos casi blancos (se pierden en claro) y casi negros (se
  pierden en oscuro). Si la app define su propia `palette`, compara con ese
  `artboardFill`.
- Si el color que pide el usuario se va a perder sobre uno de los suelos,
  úsalo igual y díselo, con una alternativa. No lo cambies sin avisar.
- Los colores de estado (ocupado/reservado/deshabilitado) los pone el visor y sí
  cambian con el tema. No los repitas como `color` de una pieza: se confundiría
  con un estado. Salen de `palette.statusColors` (claro: `#fca5a5`, `#fde68a`,
  `#d1d5db`; oscuro: `#b91c1c`, `#a16207`, `#475569`) y la app puede cambiarlos
  o añadir estados propios (`vip`, `limpieza`…); si los define, evítalos
  también.
- `strokeColor` también es el color del **nombre**, que se pinta siempre
  centrado encima de la pieza: tiene que contrastar con `color`.

## Elegir la forma

| `shape` | Cuándo | Campos |
|---|---|---|
| `rect` | Mesas, barras, puestos, columnas, zonas | — |
| `circle` | Mesas redondas, sillas, plantas (elipse si w≠h) | — |
| `arrow` | Sentido de circulación | — |
| `path` | Silueta de **un solo color** (estrella, mesa en L, escenario curvo) | `svgPath`, `viewBox`, `fillRule?` |
| `svg` | Ilustración con detalle o varios colores (coche, piano, sofá visto desde arriba) | `svgMarkup` |
| `image` | Foto, logo o dibujo raster que ya existe | `imageSrc`, `preserveAspectRatio?` |

Prefiere la forma más simple que se entienda en el plano. Un plano se mira desde
arriba: dibuja vista **cenital**, no de frente.

### `path`

- `svgPath` es el atributo `d`, en el espacio de `viewBox` (por defecto
  `"0 0 100 100"`). Se escala a `defaultWidth × defaultHeight`.
- **La escala no es uniforme.** El `viewBox` debe tener la misma proporción que
  `defaultWidth:defaultHeight` o la forma sale estirada. Pieza 120×60 →
  `viewBox="0 0 200 100"`, no `0 0 100 100`.
- Todo el trazo es de un color (`color`) con borde `strokeColor`; el grosor del
  borde se compensa solo.
- Huecos (donut, engranaje, letra con contraforma) → `"fillRule": "evenodd"`.

### `svg`

El markup es una ilustración terminada; el lienzo hereda algunas cosas:

- `<svg>` raíz **con `viewBox`**, misma proporción que la pieza (igual que
  `path`). `width`/`height` del `<svg>` se ignoran.
- **El cuerpo principal sin atributo `fill`.** Hereda `color` de la pieza y, en
  el visor, el color de estado (libre/ocupado/reservado…). Lo que tenga `fill`
  explícito no cambia nunca de color. Si todo lleva `fill` explícito, la pieza no
  mostrará estado — mal para una pieza `clickable`.
- Para detalles del color del borde usa `currentColor` (= `strokeColor`).
- En reposo **no hereda trazo**: si quieres contorno, ponle `stroke` y
  `stroke-width` explícitos (en unidades del `viewBox`).
- Deja el centro despejado o poco cargado: el nombre se escribe encima.
- Se sanea con lista blanca (`utils/svgParser.ts`). Permitido: `g defs symbol
  use title desc path rect circle ellipse line polyline polygon text tspan
  textPath linearGradient radialGradient stop pattern clipPath mask marker
  switch` y filtros `fe*` básicos. Todo lo demás (`script`, `foreignObject`,
  `image`, `style`, animaciones) **desaparece en silencio**, igual que los
  atributos `on*` y los `href` que no sean `#id` o `data:image/`. No uses CSS ni
  clases: todo con atributos de presentación.
- Escapa las comillas dentro del JSON (`\"`) o usa comillas simples en los
  atributos del SVG.

Ejemplo (mesa 2p con sillas, 80×60, el tablero cambia con el estado):

```json
{
  "id": "MESA_2P_SILLAS", "label": "Mesa 2p", "shape": "svg",
  "defaultWidth": 80, "defaultHeight": 60,
  "color": "#fde68a", "strokeColor": "#a16207", "clickable": true,
  "svgMarkup": "<svg viewBox='0 0 80 60'><rect x='2' y='20' width='14' height='20' rx='3' fill='currentColor' opacity='0.5'/><rect x='64' y='20' width='14' height='20' rx='3' fill='currentColor' opacity='0.5'/><rect x='18' y='8' width='44' height='44' rx='6' stroke='currentColor' stroke-width='2'/></svg>"
}
```

### `image`

- `imageSrc` como **data URI base64** (`data:image/png;base64,…`): viaja dentro
  del JSON y de cada mapa. Genera el base64 desde el archivo, nunca lo escribas
  a mano: `base64 -w0 archivo.png`.
- Formatos: png, jpeg, webp, gif, avif. **`data:image/svg+xml` se rechaza**
  (puede llevar scripts) — un SVG va como `shape: "svg"`.
- URL `http(s)` funciona, pero la pieza sale vacía si el servidor cae. Evítala.
- Que pese poco (<200 KB): se copia entero en cada mapa que la use. Redimensiona
  antes (≈ 4× el tamaño de la pieza basta). PNG con fondo transparente.
- `preserveAspectRatio`: por defecto `"xMidYMid meet"` (con margen);
  `"none"` estira para llenar la caja.
- El color de estado se superpone semitransparente; `color` no tiñe la imagen.

## `clickable`

- `true` en lo que el usuario opera desde el visor: mesas, puestos, asientos,
  habitaciones. Solo esos disparan `onElementClick` / `onElementTypeClick`.
- Omitido (= `false`) en lo decorativo: plantas, columnas, paredes, flechas.
- En el editor no cambia nada: todo se mueve y edita igual.
- Algunas apps tratan cada pieza `clickable` como algo asignable (una mesa,
  un puesto): no la marques si no lo es.
- `onElementHover` sí responde con cualquier pieza, `clickable` o no: no
  marques algo como `clickable` solo para que muestre información al pasar el
  ratón.

## Cómo se usan las piezas en el editor (3.11)

No cambian el formato de la librería, pero conviene tenerlo en cuenta:

- **`label` es lo que se busca.** El buscador del editor (Ctrl+F) encuentra
  elementos por su etiqueta y por el `label` de su pieza. Que sea claro y en el
  idioma del usuario («Mesa redonda 4p», no `MESA_R4`).
- **Numeración automática.** El editor numera la selección («A1, A2…» por
  filas o «1, 2, 3…») sobre la etiqueta del elemento colocado, no de la pieza:
  piezas pensadas para repetirse en filas (sillas, puestos) quedan mejor con
  tamaños múltiplos de 10 para que la colocación en bloque (filas × columnas)
  cuadre con la rejilla.
- **Estados con leyenda.** Con `statusLegend` el visor muestra qué significa
  cada color; las piezas `svg` cuyo cuerpo hereda `fill` son las que se tiñen
  de verdad con el estado.
- **Exportar a PNG/SVG** reutiliza el mismo dibujo. Las piezas `image` solo
  salen en el PNG si su `imageSrc` es `data:`: los navegadores no cargan
  recursos externos dentro de un SVG pintado en un lienzo. Otra razón para el
  base64.

## Antes de entregar

- [ ] `validar.mjs` sin errores, avisos revisados.
- [ ] Ids únicos, con prefijo, que no chocan con la paleta base de la app.
- [ ] `viewBox` con la proporción de la pieza (path/svg).
- [ ] Piezas `clickable` cuyo cuerpo hereda `fill` (svg) para mostrar estado.
- [ ] Tamaños coherentes con las referencias.
- [ ] Colores del usuario respetados; las piezas se ven sobre el suelo claro
      y sobre el oscuro (o sobre el `artboardFill` de la app).
- [ ] Explicado cómo cargarla y, si es una corrección, que hay que quitar el
      grupo antiguo antes de reimportar.
