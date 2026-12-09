# Capas flotantes y primitivas

Léelo cuando vayas a poner un menú, un panel anclado, avisos, un buscador ⌘K o
un cajón lateral, cuando algo flotante no se vea por encima de un modal, o
cuando vayas a construir un componente propio con las primitivas de la librería.

- [Reglas comunes](#reglas-comunes)
- [Dropdown](#dropdown)
- [Popover](#popover)
- [Toast](#toast)
- [CommandPalette](#commandpalette)
- [Drawer](#drawer)
- [Apilado: top layer, `zIndex` y `NUI_LAYERS`](#apilado-top-layer-zindex-y-nui_layers)
- [Primitivas para componentes propios](#primitivas-para-componentes-propios)

## Reglas comunes

- `Dropdown`, `Popover`, `Tooltip` y la lista de `Combobox` comparten el mismo
  colocador: **voltean** al lado contrario si no caben y se **desplazan** en el
  eje transversal para quedarse en pantalla. Viven en un portal, así que ningún
  `overflow: hidden` de un ancestro los recorta.
- `placement`: `'top' | 'bottom' | 'left' | 'right'`, con alineación opcional
  `-start` / `-end` (`'bottom-start'`, `'right-end'`…). No existe `-center`: el
  centro es el lado a secas.
- `trigger` es un **elemento** (`<Button>…</Button>`), no un componente ni una
  función. Se clona para inyectarle `ref`, `onClick` y los `aria-*`, así que
  tiene que aceptar `ref` y props del DOM: un `<Button>` de la librería o un
  elemento nativo sirven; un componente tuyo sin `forwardRef` (React 18) deja el
  panel sin anclaje. Tu `onClick` y tu `ref` en el trigger se conservan.
- Abierto controlado o no: `open` + `onOpenChange`, o `defaultOpen`. Si pasas
  `open`, pásalo **desde el montaje** (aunque sea `false`): el modo se decide una
  vez y pasar de `undefined` a un valor después no lo convierte en controlado.
- `animate` (todas las capas): `false` = instantáneo, un número = ms, sin poner =
  config global.

## Dropdown

Menú de acciones (`role="menu"`).

```tsx
import { Dropdown, Button, MenuIcon, EditIcon, DeleteIcon } from 'neogestify-ui-components';

<Dropdown
  trigger={<Button variant="icon" aria-label="Acciones"><MenuIcon className="h-5 w-5" /></Button>}
  items={[
    { id: 'edit', label: 'Editar', icon: <EditIcon className="h-4 w-4" />, shortcut: '⌘E' },
    { id: 'del', label: 'Eliminar', icon: <DeleteIcon className="h-4 w-4" />, danger: true, separatorBefore: true },
  ]}
  onSelect={id => (id === 'edit' ? editar() : eliminar())}
/>
```

Props: `trigger`, `items`, `placement` (`'bottom-start'`), `open` /
`defaultOpen` / `onOpenChange`, `onSelect(id)`, `gap` (4 px), `minWidth`
(`'trigger'` por defecto = ancho del disparador, o un número), `className`,
`aria-label`, `animate`.

`DropdownItem`: `id` (obligatorio, es lo que llega a `onSelect`), `label`
(ReactNode), `icon`, `shortcut`, `disabled`, `danger`, `separatorBefore`,
`onSelect` (se llama además del `onSelect` del Dropdown).

Trampas:
- `shortcut` es **decorativo**: no registra el atajo. Si quieres que funcione,
  escucha el teclado tú.
- Teclado: flechas, Inicio/Fin, Intro/Espacio, Escape, y Tab **cierra** (no
  recorre los elementos: un menú es una sola parada de tabulación). Flecha abajo
  sobre el disparador lo abre. Escribir letras salta al elemento que empieza
  así, pero **solo si `label` es un string**: con un `label` JSX la búsqueda
  rápida no lo encuentra.
- Elegir un elemento siempre cierra el menú. Para contenido que no sea una
  lista de acciones (campos, casillas) usa `Popover`.

## Popover

Panel anclado que **admite foco dentro** (`role="dialog"`): formularios,
filtros, listas. A diferencia de `Tooltip`, se abre al pulsar.

```tsx
import { Popover, Button, Input } from 'neogestify-ui-components';

<Popover trigger={<Button variant="secondary">Filtros</Button>} placement="bottom-start">
  <Input label="Cliente" value={q} onChange={e => setQ(e.target.value)} />
</Popover>
```

Props: `trigger`, `children`, `placement` (`'bottom'`), `open` / `defaultOpen`
/ `onOpenChange`, `gap` (8 px), `closeOnOutside` (`true`), `closeOnEsc`
(`true`), `className` (del panel), `unstyled` (quita relleno, borde y fondo para
pintarlo entero tú), `animate`.

- Cierra al pulsar fuera (en `pointerdown`) o con Escape, y devuelve el foco al
  disparador.
- No mueve el foco dentro al abrir: si quieres que el primer campo quede
  enfocado, ponle `autoFocus`.
- Para cerrarlo desde dentro (un botón «Aplicar») contrólalo: `open` +
  `onOpenChange` y pon `setOpen(false)` en el botón.

## Toast

Avisos efímeros propios (sin SweetAlert2). Necesitan un `ToastProvider` arriba:
`useToast()` **lanza un error** si no lo encuentra.

```tsx
import { ToastProvider, useToast } from 'neogestify-ui-components';

// Una vez, en la raíz
<ToastProvider position="bottom-right">
  <App />
</ToastProvider>

// En cualquier componente por debajo
const { toast, dismiss, dismissAll } = useToast();

toast({ title: 'Guardado', variant: 'success' });
const id = toast({
  title: 'Pedido eliminado',
  description: 'Se puede recuperar durante 8 segundos.',
  action: { label: 'Deshacer', onClick: restaurar },
  duration: 8000,
});
dismiss(id);
```

`ToastProvider`: `position` (`'top-left' | 'top-center' | 'top-right' |
'bottom-left' | 'bottom-center' | 'bottom-right'`, por defecto
`'bottom-right'`), `duration` (5000 ms; `0` = fijos), `limit` (4; al pasarse se
retira el **más antiguo**), `aria-label` (`'Notificaciones'`).

`toast(options)` devuelve el `id`. `ToastOptions`: `title` (obligatorio,
ReactNode), `description`, `variant` (`'info' | 'success' | 'warning' |
'danger'`, por defecto `'info'`), `duration` (`0` = hasta que se cierre a mano),
`action: { label, onClick }` (pulsarla también cierra el aviso), `dismissible`
(`false` oculta la X: hazlo solo si hay una acción que cierra), `onDismiss`.

- El temporizador **se pausa** con el ratón encima o con el foco dentro: un
  «Deshacer» no desaparece justo cuando vas a pulsarlo.
- `variant: 'danger'` usa `role="alert"` (interrumpe al lector de pantalla); el
  resto `role="status"`. No uses `danger` para cosas que no sean errores.
- `onDismiss` se llama siempre que el aviso desaparece: por tiempo, con la X,
  con su acción, con `dismiss(id)` o con `dismissAll()`.
- Los avisos cuelgan de `<body>` y se suben a la top layer con la API
  *popover*: se ven por encima de un `Modal` abierto y **sobreviven a que se
  cierre**. Lanzar «Guardado» desde el formulario de un modal y cerrarlo a
  continuación es correcto.
- ¿Toast o `AlertaToast`? Usa `useToast` en componentes React (tema, pausa,
  acción, sin dependencia extra). `AlertaToast` (SweetAlert2) es para código que
  no está dentro del árbol del provider. Ver `alerts-icons-calendar.md`.

## CommandPalette

Buscador de acciones ⌘K. Va montado sobre `Modal` (velo, scroll bloqueado, foco
atrapado, top layer).

```tsx
import { useEffect, useState } from 'react';
import { CommandPalette } from 'neogestify-ui-components';

const [open, setOpen] = useState(false);

// El atajo lo pones tú: el componente no escucha el teclado global.
useEffect(() => {
  const onKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      setOpen(o => !o);
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, []);

<CommandPalette
  open={open}
  onClose={() => setOpen(false)}
  items={[
    { id: 'new', label: 'Crear pedido', group: 'Acciones', shortcut: ['⌘', 'N'] },
    { id: 'bill', label: 'Facturar pedido', group: 'Acciones', keywords: ['cobro'] },
    { id: 'go-clients', label: 'Clientes', group: 'Ir a' },
  ]}
  onSelect={item => ejecutar(item.id)}
/>
```

Props: `open`, `onClose`, `items`, `onSelect(item)`, `placeholder`, `filter`,
`query` + `onQueryChange`, `emptyState`, `footer`, `maxHeight` (`'22rem'`),
`className`, `aria-label`.

`CommandItem`: `id`, `label` (**string**), `description`, `icon`, `group`,
`shortcut` (**`string[]`**, p. ej. `['⌘', 'K']` — en `Dropdown` es un
ReactNode), `keywords`, `disabled`, `onSelect`.

- A diferencia de `Modal`/`Drawer`, se controla con `open` (no montándolo y
  desmontándolo). Elegir un elemento llama a `item.onSelect`, a `onSelect` y a
  `onClose`.
- Búsqueda por defecto: sin acentos, por palabras, sobre `label` + `keywords`
  («cr ped» encuentra «Crear pedido»). `filter(item, query)` la reemplaza; las
  funciones por defecto se exportan como `matchesQuery` y `normalize` por si
  quieres envolverlas.
- Búsqueda en servidor: pasa `query` + `onQueryChange` y cambia `items` con el
  resultado. Con `query` controlado el texto no se vacía solo al reabrir.
- Los grupos salen en el orden en que aparecen en `items`, no alfabético.
- `id` se usa como `key` y como `id` de cada opción en el DOM: tienen que ser
  únicos en toda la lista, también entre grupos distintos.

## Drawer

Panel que entra por un borde. Es un `<dialog>` con `showModal()`, igual que
`Modal`: top layer, foco atrapado, resto de la página inerte, foco devuelto al
cerrar.

```tsx
import { useRef, useState } from 'react';
import { Drawer, Button, type DrawerRef } from 'neogestify-ui-components';

const [open, setOpen] = useState(false);
const drawerRef = useRef<DrawerRef>(null);

{open && (
  <Drawer
    ref={drawerRef}
    title="Filtros"
    side="right"
    size="md"
    onClose={() => setOpen(false)}
    footer={<Button onClick={() => drawerRef.current?.handleClose()}>Aplicar</Button>}
  >
    …
  </Drawer>
)}
```

Props: `onClose` y `title` (obligatorios), `children`, `footer`, `side`
(`'left' | 'right' | 'top' | 'bottom'`, por defecto `'right'`), `size` (`'sm' |
'md' | 'lg' | 'xl' | 'full'`, por defecto `'md'`; ancho en los laterales, alto
arriba/abajo), `showCloseButton` / `closeOnBackdrop` / `closeOnEsc` (todos
`true`), `blur` (px o `false`), `zIndex`, `topLayer`, `className` (del panel),
`animate`.

Trampas:
- **Se controla montándolo y desmontándolo**: no tiene prop `open`. Renderízalo
  con `{open && <Drawer …/>}`.
- `onClose` se llama **cuando termina la animación de salida** (X, velo,
  Escape). Ahí es donde desmontas. Si quieres cerrarlo desde tu propio botón
  con animación, llama a `ref.current.handleClose()`; si haces `setOpen(false)`
  directamente, desaparece de golpe.
- El cuerpo ya tiene scroll propio (`overflow-y-auto`) y la cabecera/pie son
  fijos: no envuelvas el contenido en otro contenedor con altura.

## Apilado: top layer, `zIndex` y `NUI_LAYERS`

`Modal` y `Drawer` abren en la **top layer** del navegador: por encima de todo
el documento, ignorando cualquier `z-index`. Lo normal es que **no tengas que
hacer nada**:

- `Dropdown`, `Combobox`, `Popover` y `Tooltip` abiertos dentro de un modal se
  portalizan **dentro** del diálogo activo y se ven.
- `Toast` se sube solo con la API *popover*.
- Un segundo `Modal`/`Drawer` abierto después queda encima (orden de apertura).

Solo si necesitas poner **un elemento tuyo** por encima de un modal (un widget
de chat con `z-50`, otra librería con su propio portal), sácalo de la top layer:

```tsx
<Modal zIndex={40} …>…</Modal>   {/* tu elemento a z-50 queda encima */}
<Drawer topLayer={false} …>…</Drawer>  {/* se apila en NUI_LAYERS.modal = 50 */}
```

- Pasar `zIndex` implica `topLayer={false}`. Sigue siendo modal: la librería
  marca `inert` el resto de `<body>` a mano.
- El modo se decide al montar; cambiar `topLayer`/`zIndex` con el diálogo
  abierto no hace nada.
- Escala de la librería fuera de la top layer, exportada como `NUI_LAYERS`:
  `modal: 50`, `popover: 60` (Popover, Dropdown, Combobox), `tooltip: 70`,
  `toast: 80`. Úsala para colocar tus capas en relación con las suyas
  (`style={{ zIndex: NUI_LAYERS.popover }}`) en vez de inventar números.
- Contenido de terceros que se portaliza a `<body>` (mapas, editores ricos,
  selectores de otra librería) **no** se verá dentro de un modal en top layer,
  y además estará inerte. O lo portalizas dentro del diálogo activo
  (`currentTopLayer()`, ver abajo) o abres el modal con `topLayer={false}`.

## Primitivas para componentes propios

Se importan desde la raíz (`'neogestify-ui-components'`) o desde
`'neogestify-ui-components/hooks'`. Son de bajo nivel: **si lo que necesitas ya
existe como componente (`Popover`, `Dropdown`, `Modal`, `Drawer`, `Combobox`),
usa el componente**. Recurre a ellas para un selector de color, un panel anclado
a medida o un diálogo propio, y no reescribas lo que ya resuelven.

### `useControllableState`

Estado que funciona igual controlado o no. Siempre avisa por `onChange`.

```tsx
const [open, setOpen] = useControllableState<boolean>({
  value: props.open,          // si viene, manda el consumidor
  defaultValue: props.defaultOpen ?? false,
  onChange: props.onOpenChange,
});
setOpen(o => !o);             // acepta valor o función
```

Controlado o no se decide **al montar** (`value !== undefined`). No emite
`onChange` si el valor no cambia (`Object.is`).

### `useDismiss`

```tsx
useDismiss(open, [anchorRef, panelRef], () => setOpen(false), { outside: true, escape: true });
```

Cierra al hacer `pointerdown` fuera de **todas** las refs o al pulsar Escape.
Incluye el ancla en las refs, o pulsar el disparador cerrará y reabrirá en el
mismo gesto. El Escape se detiene (`stopPropagation`) para no cerrar también el
modal que lo contiene.

### `useAnchoredPosition` / `computePosition`

```tsx
const anchorRef = useRef<HTMLButtonElement>(null);
const [panel, setPanel] = useState<HTMLDivElement | null>(null);  // estado, NO ref
const pos = useAnchoredPosition(open, anchorRef, panel, { placement: 'bottom-start', gap: 8 });

<div
  ref={setPanel}
  style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999, zIndex: NUI_LAYERS.popover }}
/>
```

- El tercer argumento es el **elemento**, no una ref: guárdalo con `useState`.
  Con una ref, el panel (que monta dentro de un `Portal` un render después) no
  se mide nunca y se queda en `-9999`.
- Devuelve `null` mientras está cerrado o sin medir; `{ top, left, side, align }`
  en coordenadas de ventana: úsalo con `position: fixed`. `side` es el lado
  final (puede haber volteado).
- Se recoloca con scroll de cualquier contenedor, resize y cambios de tamaño.
- Opciones (`PositionOptions`): `placement`, `gap`, `padding` (margen con el
  borde, 8), `flip`, `shift` (ambos `true`).
- `computePosition(anchorRect, { width, height }, options)` es la función pura,
  para cuando ya tienes las medidas. Su `placement` por defecto es `'top'`.
  Tipos exportados: `Placement`, `Side`, `Align`, `AnchorRect`,
  `PositionOptions`, `PositionResult`.

### `Portal`

```tsx
<Portal>{panel}</Portal>                      // diálogo activo o <body>
<Portal container={miNodo}>{panel}</Portal>   // donde tú digas
```

Sin `container`, cuelga del diálogo abierto en top layer (si lo hay) o de
`<body>`. No pinta nada en el primer render (seguro para SSR): por eso el nodo
de dentro aparece un render más tarde.

### `mergeRefs` / `useMergedRefs`

Une varias refs (la que te pasa el consumidor + la tuya). **Dentro de un
componente usa `useMergedRefs`**: `mergeRefs` devuelve una función nueva en
cada render, React reconecta la ref en cada render y, si una de ellas es un
`setState`, entra en bucle. `mergeRefs` solo fuera del render.

```tsx
const MiCampo = forwardRef<HTMLInputElement, Props>((props, ref) => {
  const local = useRef<HTMLInputElement>(null);
  const setRef = useMergedRefs(local, ref);
  return <input ref={setRef} {...props} />;
});
```

### `useScrollLock` / `lockScroll`

`useScrollLock(enabled = true)` bloquea el scroll de la página mientras esté
montado/activo; `lockScroll()` hace lo mismo y devuelve la función de liberar.
Compensa el ancho de la barra y lleva **contador**: varias capas a la vez no se
desbloquean antes de tiempo. No toques `document.body.style.overflow` a mano
mientras haya un modal de la librería abierto: rompes el contador.

### `inertOutside`

`const restaurar = inertOutside(el)` marca `inert` todos los hijos de `<body>`
salvo el que contiene `el`; llama a `restaurar()` al cerrar. Solo sirve si `el`
cuelga directamente de `<body>` (pásalo por `<Portal container={document.body}>`).
Es lo que da modalidad real a un diálogo propio que no usa `showModal()`.

### `pushTopLayer` / `currentTopLayer`

Pila de diálogos abiertos en la top layer. Si haces un diálogo propio con
`showModal()`, apúntalo para que las capas de la librería abiertas dentro se
portalicen en él:

```tsx
useEffect(() => {
  const dlg = dialogRef.current!;
  dlg.showModal();
  const quitar = pushTopLayer(dlg);
  return () => { quitar(); dlg.close(); };
}, []);
```

`currentTopLayer()` devuelve el diálogo activo o `null`: úsalo como `container`
para portalizar contenido de terceros dentro de un modal abierto.

Si lo que quieres es un diálogo, usa `Modal`: ya hace todo esto más el cierre
animado, el Escape y el foco.
