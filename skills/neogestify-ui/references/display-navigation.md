# Presentación y navegación

Léela antes de maquetar tarjetas, avisos en línea, estados de carga o vacíos,
cifras de panel, pestañas, plegables, pasos, historiales, árboles, migas o
paginación.

**Presentación:** [Card](#card) · [Avatar / AvatarGroup](#avatar--avatargroup) ·
[Badge](#badge) · [Alert](#alert) · [Skeleton](#skeleton) · [Progress](#progress)
**Navegación y estructura:** [Tabs](#tabs) · [Accordion](#accordion) ·
[Collapsible](#collapsible) · [Stepper](#stepper) · [Timeline](#timeline) ·
[Tree](#tree) · [ScrollArea](#scrollarea) · [Breadcrumb](#breadcrumb) ·
[Pagination](#pagination) · [Layouts estrechos](#layouts-estrechos)
**Composición:** [Divider](#divider) · [EmptyState](#emptystate) · [Stat](#stat) · [Kbd](#kbd)

Todo se importa de `'neogestify-ui-components'`. Los que extienden
`HTMLAttributes` (Card, Avatar, Badge, Alert, Skeleton, Progress, Breadcrumb,
Pagination, ScrollArea, Divider, EmptyState, Stat, Kbd) aceptan además
`className`, `style`, `id`, `on*`… del elemento raíz.

---

## Card

```tsx
import { Card, Badge } from 'neogestify-ui-components';

<Card
  title="Ventas del mes"
  description="Comparado con el mes anterior"
  action={<Badge variant="success" dot>+12 %</Badge>}
  footer={<span className="text-xs">Actualizado hace 5 min</span>}
>
  <p className="text-3xl font-bold">48.320 €</p>
</Card>

<Card href="/pedidos/42" title="Pedido 42" />          {/* enlace entero */}
<Card interactive onClick={abrir} title="Abrir" />      {/* botón: role + Intro/Espacio */}
```

| Prop | Tipo | Default |
|---|---|---|
| `variant` | `'default' \| 'outlined' \| 'elevated' \| 'ghost' \| 'custom'` | `'default'` |
| `padding` | `'none' \| 'sm' \| 'md' \| 'lg'` (todas las secciones) | `'md'` |
| `title` / `description` / `action` | `ReactNode` (texto en `title` → `<h3>`) | — |
| `footer` | `ReactNode` (separador + fondo tenue) | — |
| `media` | `ReactNode` — imagen a sangre sobre la cabecera | — |
| `interactive` | `boolean` | `false` |
| `href` | `string` — renderiza `<a>` e implica `interactive` | — |
| `fullHeight` | `boolean` — llena el alto de la fila de una rejilla | `false` |

Para estructuras que las props no cubren: `CardHeader` (`title`,
`description`, `action`, `padding`), `CardBody` y `CardFooter` (`padding`).
Úsalos como hijos de `<Card padding="none">` para no duplicar el relleno.

**Trampas:** `interactive` sin `onClick` deja una tarjeta que parece pulsable y
no hace nada. Con `href` no pongas botones dentro (enlace dentro de enlace). En
rejillas de tarjetas de distinto alto, `fullHeight` iguala la altura.

---

## Avatar / AvatarGroup

Cae en cascada: imagen → iniciales → icono. Iniciales y color salen de `name`
(estable: misma persona, mismo color).

```tsx
<Avatar name="Ada Lovelace" src={url} status="online" />
<AvatarGroup max={3} size="sm" avatars={equipo.map(p => ({ name: p.nombre, src: p.foto }))} />
```

`Avatar`: `src`, `name`, `alt` (por defecto `name`), `size`
(`'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'`, default `'md'`), `shape`
(`'circle' | 'square'`, `'circle'`), `status`
(`'online' | 'offline' | 'busy' | 'away'`), `icon` (sustituye iniciales),
`ring` (`false`).

`AvatarGroup`: `avatars: AvatarProps[]`, `max` (`4`; el resto sale como `+N`),
`size`, `shape`. `size` y `shape` del grupo pisan los de cada avatar.
`initialsOf(name)` está exportado («Ada Lovelace» → «AL», «Ada» → «AD»).

**Trampa:** pasa siempre `name`; es el texto alternativo y el nombre accesible
cuando solo se ven iniciales. Si `src` falla al cargar, pasa solo a iniciales.

---

## Badge

```tsx
<Badge variant="success" dot>Activo</Badge>
<Badge variant="accent" pill onRemove={() => quitar(tag)}>{tag}</Badge>
```

| Prop | Tipo | Default |
|---|---|---|
| `variant` | `'neutral' \| 'accent' \| 'success' \| 'warning' \| 'danger' \| 'info' \| 'outline' \| 'solid'` | `'neutral'` |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` |
| `dot` | `boolean` — punto de color a la izquierda | `false` |
| `pill` | `boolean` — totalmente redondeado | `false` |
| `icon` | `ReactNode` | — |
| `onRemove` | `() => void` — añade un botón × | — |
| `removeLabel` | `string` — se anuncia como «{removeLabel}: {texto}» | `'Quitar'` |

---

## Alert

Aviso **en línea**, dentro del flujo de la página. No es lo mismo que las
funciones `Alerta*` (diálogos SweetAlert2 que interrumpen).

```tsx
<Alert
  variant="warning"
  title="Cuota casi llena"
  onClose={ocultar}
  actions={<Button size="sm" variant="outline">Ampliar</Button>}
>
  Has usado el 92 % del espacio.
</Alert>
```

| Prop | Tipo | Default |
|---|---|---|
| `variant` | `'info' \| 'success' \| 'warning' \| 'danger' \| 'neutral'` | `'info'` |
| `title` | `ReactNode` | — |
| `icon` | `ReactNode \| false` (`false` lo quita) | icono de la variante |
| `onClose` | `() => void` — muestra el botón de cerrar | — |
| `closeLabel` | `string` | `'Cerrar'` |
| `actions` | `ReactNode` — botones bajo el mensaje | — |

`danger` lleva `role="alert"` (interrumpe al lector de pantalla); las demás,
`role="status"`. **Trampa:** no uses `danger` para avisos que no son errores:
interrumpe lo que el lector de pantalla esté leyendo. `onClose` solo avisa; el
`Alert` lo desmontas tú.

---

## Skeleton

```tsx
import { Skeleton, SkeletonText } from 'neogestify-ui-components';

<div aria-busy="true" className="flex gap-3">
  <Skeleton variant="circle" width={40} />
  <div className="flex-1"><SkeletonText lines={3} /></div>
</div>
```

`Skeleton`: `variant` (`'text' | 'circle' | 'rect' | 'rounded'`, default
`'text'`), `width`, `height` (`number` = px, o cualquier medida CSS), `lines`
(`1`; solo en `text`, la última sale al 65 %), `animated` (`true`; respeta
`prefers-reduced-motion`). En `circle`/`rect`/`rounded`, sin `height` se usa
`width` (cuadrado).

`SkeletonText`: igual que `Skeleton variant="text"` con `lines` por defecto `3`.

**Trampas:** son `aria-hidden`; anuncia la carga en el contenedor con
`aria-busy`. Con `lines > 1`, `height` y `style` no se aplican. Para tablas usa
`loading` de `Table`/`DataTable`. El color sale del token `--nui-skeleton`
(`--nui-skeleton-dark` en oscuro): súbelo si tu fondo no es blanco.

---

## Progress

```tsx
<Progress value={72} label="Subiendo" showValue />
<Progress indeterminate label="Procesando…" variant="info" />
<Progress value={76} segments={32} label="Semanal" showValue />   {/* en cuadros */}

{/* Como escala, con marcas */}
<Progress
  value={stock}
  max={Math.max(maximo, stock)}
  variant={stock > maximo ? 'over' : 'accent'}
  marks={[
    { value: minimo, label: `Mín. ${minimo}`, fill: 'var(--nui-danger)' },
    { value: maximo, label: `Máx. ${maximo}`, fill: 'var(--nui-success)' },
  ]}
/>
```

| Prop | Tipo | Default |
|---|---|---|
| `value` / `max` | `number` (se recorta a `[0, max]`) | `0` / `100` |
| `variant` | `'accent' \| 'success' \| 'warning' \| 'danger' \| 'info' \| 'over'` | `'accent'` |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg'` | `'md'` |
| `label` | `ReactNode` | — |
| `showValue` | `boolean` — «NN %» a la derecha (no en `indeterminate`) | `false` |
| `indeterminate` | `boolean` | `false` |
| `valueText` | `string` — lo que lee el lector de pantalla | `'NN %'` |
| `marks` | `ProgressMark[]` | — |
| `segments` | `number` — número de cuadros | — |

`ProgressMark`: `value` (en unidades de `value`), `label?`, `description?`
(para el lector cuando no hay `label`), `fill?: string | [desde, hasta]` (color
CSS crudo con el que llega el relleno a esa marca; el tramo va del color de la
marca anterior a este; `[a, b]` corta con el anterior).

**Trampas:** una marca fuera de `[0, max]` no se dibuja (sube `max`). En
`indeterminate` no hay marcas ni cuadros. Con `segments`, los `fill` de las
marcas no tiñen los cuadros. La barra (`role="progressbar"`) se nombra con
`label`; `aria-label`, `aria-labelledby` y `aria-describedby` van también a la
barra y ganan sobre `label`. Sin ninguno de ellos la barra queda sin nombre.
Para que el lector diga algo más que «72 %», usa `valueText`
(«3 de 5 archivos»).

---

## Tabs

Patrón `tablist` completo: tabulador itinerante, flechas, Inicio y Fin.

```tsx
<Tabs
  aria-label="Ajustes"
  items={[
    { id: 'general', label: 'General', content: <General /> },
    { id: 'seguridad', label: 'Seguridad', badge: <Badge size="sm" variant="danger">2</Badge>, content: <Seguridad /> },
    { id: 'archivo', label: 'Archivo', disabled: true },
  ]}
/>

{/* Solo la barra: el panel lo pintas tú */}
<Tabs items={[{ id: 'a', label: 'Abiertos' }, { id: 'c', label: 'Cerrados' }]} value={tab} onChange={setTab} />
```

| Prop | Tipo | Default |
|---|---|---|
| `items` | `TabItem[]`: `{ id, label, content?, icon?, badge?, disabled? }` | — |
| `value` / `defaultValue` / `onChange` | `string` / `string` / `(id) => void` | primera no deshabilitada |
| `variant` | `'line' \| 'pill' \| 'enclosed'` | `'line'` |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` |
| `fullWidth` | `boolean` | `false` |
| `activation` | `'automatic' \| 'manual'` (`manual`: flechas solo mueven el foco; Intro/Espacio confirma) | `'automatic'` |
| `className`, `panelClassName`, `id`, `aria-label`, `animate` | | |

**Trampa:** solo se monta el panel de la pestaña activa; al cambiar, el
contenido anterior **se desmonta y pierde su estado** (un formulario a medias).
Si necesitas conservarlo, sube el estado o usa la barra sola y oculta tú los
paneles.

---

## Accordion

```tsx
<Accordion
  type="multiple"
  defaultValue={['envio']}
  items={[
    { id: 'envio', title: 'Envío', meta: '3 días', content: <p>…</p> },
    { id: 'pago', title: 'Pago', content: <p>…</p> },
  ]}
/>
```

| Prop | Tipo | Default |
|---|---|---|
| `items` | `AccordionItem[]`: `{ id?, title, content, meta?, icon?, disabled? }` | — |
| `type` | `'single' \| 'multiple'` | `'single'` |
| `value` / `defaultValue` / `onValueChange` | `string[]` (también en `single`) | `[]` |
| `collapsible` | `boolean` — en `single`, permite cerrar el abierto | `true` |
| `variant` | `'separated' \| 'bordered' \| 'plain'` | `'separated'` |
| `className`, `id`, `animate` | | |

**Trampas:** da `id` a cada item. Sin él la clave es interna (derivada de un
`useId`), así que `value`/`defaultValue` no pueden apuntar a ese panel, y al
reordenar o filtrar la lista el abierto pasa a ser otro. Los paneles cerrados no
se desmontan (conservan estado) y quedan `inert`.

---

## Collapsible

Un `Accordion` de uno. Anima la altura real con `grid-template-rows` y deja el
contenido montado pero `inert` cuando está cerrado.

```tsx
<Collapsible variant="bordered" title="Opciones avanzadas" meta="3 campos">
  <TextArea label="Notas" />
</Collapsible>
```

`title` (obligatorio), `children`, `open` / `defaultOpen` (`false`) /
`onOpenChange`, `icon`, `meta`, `disabled`, `variant` (`'plain' | 'bordered'`,
default `'plain'`), `hideChevron`, `className`, `contentClassName`, `id`,
`animate`.

`CollapsibleRegion` es solo la parte que se pliega, para cabeceras propias
(fila de detalle de una tabla, cuerpo de una tarjeta):

```tsx
<button aria-expanded={abierto} aria-controls="detalle-42" id="cab-42" onClick={() => setAbierto(v => !v)}>…</button>
<CollapsibleRegion id="detalle-42" labelledBy="cab-42" open={abierto}>…</CollapsibleRegion>
```

Props: `id` (obligatorio), `open` (obligatorio), `labelledBy`, `role`
(`'region' | 'group'`, default `'region'`), `className`, `children`. El
`aria-expanded`/`aria-controls` del disparador lo pones tú.

---

## Stepper

Un `<ol>` de verdad; el paso actual lleva `aria-current="step"`.

```tsx
<Stepper
  current={paso}
  onStepClick={setPaso}
  errorSteps={errores}
  steps={[
    { label: 'Datos' },
    { label: 'Pago', description: 'Tarjeta o transferencia' },
    { label: 'Listo', optional: true },
  ]}
/>
```

| Prop | Tipo | Default |
|---|---|---|
| `steps` | `StepItem[]`: `{ id?, label, description?, icon?, optional? }` | — |
| `current` | `number` — desde 0; `steps.length` = terminado | — |
| `onStepClick` | `(index) => void` — sin él nada es pulsable | — |
| `clickable` | `'completed' \| 'all'` | `'completed'` |
| `errorSteps` | `number[]` | — |
| `orientation` | `'horizontal' \| 'vertical'` | `'horizontal'` |
| `size` | `'sm' \| 'md'` | `'md'` |
| `className`, `aria-label`, `animate` | | |

Con `clickable="completed"` se puede volver a los pasos hechos y al actual, no
saltar hacia delante: no lo cambies a `'all'` si los pasos validan datos. El
texto «(opcional)» está fijo en español.

---

## Timeline

```tsx
<Timeline
  aria-label="Historial del pedido"
  items={[
    { id: 'c', title: 'Pedido creado', meta: '10:04', variant: 'accent' },
    { id: 'p', title: 'Pago confirmado', meta: '10:06', variant: 'success', description: 'Visa ···· 4242' },
  ]}
/>
```

`items: TimelineItem[]` = `{ id?, title, description?, meta?, icon?, variant? }`
con `variant` en `'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'`
(default `'neutral'`); `icon` sustituye al punto. Además `size` (`'sm' | 'md'`,
default `'md'`; `sm` compacta), `className`, `aria-label`, `animate`. Pinta en el
orden del array: ordénalo tú.

---

## Tree

Patrón ARIA `tree`: una sola parada de tabulación; dentro, flechas (↑↓ entre lo
visible, → abre o baja al hijo, ← cierra o sube al padre), Inicio/Fin,
Intro/Espacio activa.

```tsx
<Tree
  aria-label="Carpetas"
  nodes={[{ id: 'raiz', label: 'Proyecto', children: [{ id: 'src', label: 'src', meta: 12 }] }]}
  defaultExpanded={['raiz']}
  selectable="single"
  onSelectedChange={ids => setCarpeta(ids[0])}
  onNodeClick={nodo => abrir(nodo.id)}
/>
```

| Prop | Tipo | Default |
|---|---|---|
| `nodes` | `TreeNode[]`: `{ id, label, icon?, children?, disabled?, meta? }` | — |
| `expanded` / `defaultExpanded` / `onExpandedChange` | `string[]` | `[]` |
| `selected` / `defaultSelected` / `onSelectedChange` | `string[]` (en `single`, un elemento) | `[]` |
| `selectable` | `'none' \| 'single' \| 'multiple'` | `'none'` |
| `onNodeClick` | `(node: TreeNode) => void` | — |
| `showGuides` | `boolean` — línea de sangría | `true` |
| `size` | `'sm' \| 'md'` | `'md'` |
| `className`, `aria-label`, `animate` | | |

**Trampas:** los `id` tienen que ser únicos en **todo** el árbol, no solo entre
hermanos. Con `selectable="none"` pulsar una rama la abre/cierra; con
`single`/`multiple` pulsar **selecciona** y solo la flecha (o ←/→) despliega.
`multiple` pinta casillas; no marca hijos al marcar el padre.

---

## ScrollArea

Zona desplazable con barra fina del tema. Usa la barra nativa (rueda, táctil,
arrastre y scroll al tabular siguen funcionando); solo cambia el aspecto.

```tsx
<ScrollArea maxHeight="16rem" stableGutter>{filas}</ScrollArea>
<ScrollArea orientation="horizontal" hideScrollbar>{chips}</ScrollArea>
```

`children`, `maxHeight`, `maxWidth` (`string | number`), `orientation`
(`'vertical' | 'horizontal' | 'both'`, default `'vertical'`), `hideScrollbar`
(`false`), `stableGutter` (`false`; reserva el hueco de la barra para que el
contenido no salte al filtrar). Reenvía `ref` al `div`.

**Trampas:** sin `maxHeight` (o una altura que le ponga el padre) no hay nada
que desplazar. Si dentro no hay nada enfocable, dale `tabIndex={0}` y
`aria-label` o no se podrá recorrer con teclado.

---

## Breadcrumb

```tsx
<Breadcrumb items={[
  { label: 'Inicio', href: '/' },
  { label: 'Pedidos', onClick: () => navigate('/pedidos') },
  { label: 'Pedido 42' },
]} />
```

`items: BreadcrumbItem[]` = `{ label, href?, icon?, onClick?: () => void }`.
`separator` (`ReactNode`, default barra inclinada), `maxItems` (default `4`;
`0` desactiva el colapso), `aria-label` (default `'Ruta'`).

- El **último** item es la página actual: `aria-current="page"`, nunca enlace
  (se ignoran su `href`/`onClick`).
- Con `href` sale un `<a>` normal (recarga completa); sin `href`, un
  `<button>` con `onClick`. Con un router de SPA, usa `onClick` + `navigate`
  **sin** `href` (`onClick` está tipado sin evento, no sirve para cancelar el
  enlace).
- Pasado `maxItems` se colapsa el centro en «…»: primero + «…» + últimos
  `maxItems - 2`. La página actual se ve siempre (`maxItems={1}` → solo ella;
  `2` → «…» + ella).

---

## Pagination

```tsx
<Pagination page={pagina} totalPages={12} onChange={setPagina} />
<Pagination page={pagina} totalPages={12} onChange={setPagina} compact size="sm" />
```

| Prop | Tipo | Default |
|---|---|---|
| `page` | `number` (empieza en 1) | — |
| `totalPages` | `number` | — |
| `onChange` | `(page) => void` | — |
| `siblings` | páginas a cada lado de la actual | `1` |
| `boundaries` | páginas fijas en cada extremo | `1` |
| `compact` | `boolean` — solo Anterior/Siguiente + «Página X de Y» (móvil) | `false` |
| `size` | `'sm' \| 'md'` | `'md'` |
| `labels` | `{ previous?, next?, page?, of? }` | español |
| `aria-label` | `string` | `'Paginación'` |

Con `totalPages <= 1` devuelve `null`. `pageRange(page, total, siblings,
boundaries)` está exportado (números y `null` para «…»). `DataTable` ya trae su
propia paginación: no le añadas otra.

---

## Layouts estrechos

`Tabs` y `Table` se desplazan en horizontal en vez de envolver, así que en móvil
mantienen la forma y no ensanchan su rejilla. Pero si montas tu propia rejilla
o flex alrededor de componentes, da `min-w-0` a las columnas: los items de grid
y flex tienen `min-width: auto` y un hijo que no envuelve agranda la pista en
vez de hacer scroll.

```tsx
<div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">…</div>
```

`Calendar`, `VenueMapEditor` y `ElementLibraryBuilder` miden su propio
contenedor, no la ventana: funcionan dentro de un panel lateral o un modal.

---

## Divider

```tsx
<Divider />
<Divider label="o" />
<Divider label="Avanzado" labelPosition="start" />
<div className="flex h-6 items-center gap-3">A <Divider orientation="vertical" /> B</div>
```

`orientation` (`'horizontal' | 'vertical'`, default `'horizontal'`), `label`,
`labelPosition` (`'start' | 'center' | 'end'`, default `'center'`). Sin
etiqueta es un `<hr>`; con ella, `role="separator"` con texto. El vertical es
`self-stretch`: necesita un padre flex con altura.

---

## EmptyState

```tsx
import { EmptyState, Button, BoxIcon } from 'neogestify-ui-components';

<EmptyState
  icon={<BoxIcon className="h-10 w-10" />}
  title="Aún no hay pedidos"
  description="Cuando entre el primero, aparecerá aquí."
  action={<Button onClick={crear}>Crear pedido</Button>}
/>
```

`title` (obligatorio), `icon`, `description`, `action`, `size`
(`'sm' | 'md' | 'lg'`, default `'md'`). Pon casi siempre `action` (crear el
primero, limpiar el filtro): sin salida es un callejón. Vale como `emptyState`
de `Table`/`DataTable` (usa `size="sm"`).

---

## Stat

```tsx
<Stat label="Coste por pedido" value="3,41 €" delta={-8} invertDelta hint="vs. mes anterior" />
```

`label` y `value` (obligatorios, `ReactNode`), `hint`, `icon`, `delta`
(`number`), `invertDelta` (`false`), `tabular` (`true`).

**Trampas:** `delta` se pinta como `{delta}%` con `+` si es positivo: pásalo ya
en porcentaje (`-8`, no `-0.08`) y redondeado. Verde si sube, rojo si baja;
con `invertDelta` al revés (costes, tiempos). `0` sale neutro. `value` no se
formatea: dale el texto final.

---

## Kbd

```tsx
<Kbd>Ctrl</Kbd> + <Kbd>K</Kbd>
```

Un `<kbd>` con estilo de tecla. Solo `children` (+ atributos HTML).
