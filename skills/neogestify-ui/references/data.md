# Datos: Table, DataTable, Modal, Loading

Léela antes de pintar una tabla (con o sin ordenación, búsqueda, paginación o
selección), abrir un diálogo modal o mostrar un indicador de carga.

- [Table](#table) — pinta celdas que ya tienes (`ReactNode[][]`)
- [DataTable](#datatable) — trabaja sobre registros: ordena, busca, pagina, selecciona
- [Modal](#modal) — diálogo nativo `<dialog>` con `showModal()`
- [Loading](#loading) — spinner, superposición sobre un bloque o a pantalla completa

**¿Cuál de las dos tablas?** Si tienes un array de objetos y quieres ordenar,
buscar, paginar o marcar filas, usa `DataTable`. `Table` recibe celdas ya
pintadas y no sabe qué hay dentro: no puede ordenar ni filtrar por ti; solo
dibuja la flecha y te avisa con `onSort`.

---

## Table

```tsx
import { Table, type SortState } from 'neogestify-ui-components';

const [sort, setSort] = useState<SortState | null>(null);

<Table
  columns={[
    { header: 'Nombre', sticky: true },
    { header: 'Email' },
    { header: 'Ventas', key: 'ventas', sortable: true, align: 'right' },
  ]}
  rows={usuarios.map(u => [u.nombre, u.email, u.ventas.toFixed(2)])}
  getRowKey={i => usuarios[i].id}
  sortState={sort}
  onSort={key => setSort(prev => ({
    key,
    direction: prev?.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
  }))}
  variant="striped"
  size="sm"
  rounded
/>
```

`columns` acepta `ColumnDef` o un `ReactNode` suelto (`['Nombre', 'Email']`).

**`ColumnDef`**: `header` (obligatorio), `key`, `sortable`, `align`
(`'left' | 'center' | 'right'`), `width`, `minWidth`, `sticky`, `className`
(va al `th` y a los `td`), `thStyle`, `tdStyle`.

| Prop | Tipo | Default |
|---|---|---|
| `columns` | `(ColumnDef \| ReactNode)[]` | — |
| `rows` | `ReactNode[][]` | — |
| `variant` | `'default' \| 'striped' \| 'bordered' \| 'minimal' \| 'ghost' \| 'card' \| 'accent' \| 'dark' \| 'custom'` | `'default'` |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` |
| `getRowKey` | `(rowIndex) => string \| number` | índice |
| `sortState` / `onSort` | `SortState \| null` / `(key: string) => void` | — |
| `onRowClick` | `(rowIndex) => void` | — |
| `stickyHeader` / `maxHeight` | `boolean` / `string \| number` | `false` / — |
| `loading` / `loadingRows` | `boolean` / `number` | `false` / `4` |
| `emptyState` | `ReactNode` | `'Sin datos'` |
| `footerRows` | `ReactNode[][]` (`<tfoot>`) | — |
| `caption` | `ReactNode` | — |
| `hideHeader`, `rounded`, `shadow` | `boolean` | `false` |
| `hoverable` | `boolean` | `true` |
| `getRowStyle` | `(rowIndex) => CSSProperties` | — |
| `trClassName` | `string \| (rowIndex) => string` | — |
| `className` (envoltorio), `tableClassName`, `thClassName`, `tdClassName`, `style` (al `<table>`) | | |

`SortState` = `{ key: string; direction: 'asc' | 'desc' }`.

### Trampas

- **Pasa `getRowKey` siempre que las filas puedan cambiar de orden** (ordenar,
  filtrar, borrar). Sin él la `key` es el índice y el estado que viva en una
  celda (un input a medio escribir, un menú abierto, el foco) se queda en la
  fila equivocada.
- **`stickyHeader` no hace nada sin `maxHeight`.** El envoltorio ya es
  contenedor de scroll (`overflow-x-auto`); sin altura no hay scroll vertical
  del que pegarse. `<Table stickyHeader maxHeight="24rem" … />`.
- **`sortable` sin `key` no ordena ni pinta la flecha.** Y `Table` no reordena
  `rows`: ordenas tú en `onSort`. Si no quieres hacerlo a mano, `DataTable`.
- **Solo una columna `sticky`.** Todas se fijan a `left: 0`, así que dos columnas
  `sticky` se montan una encima de otra.
- `onRowClick` hace la fila enfocable (`role="button"`, Intro/Espacio). Los
  clics y teclas que nacen en un control de la celda (botón, enlace, casilla,
  input, `role="button"`…) no cuentan como clic en la fila: no hace falta
  `stopPropagation()` en la columna de acciones. Un `div` con `onClick` sin rol
  sí dispara la fila; usa un `<button>`.
- `footerRows` no hereda `width`/`minWidth` de la columna, solo `align`,
  `className` y `tdStyle`.

---

## DataTable

```tsx
import { DataTable, Badge, Button } from 'neogestify-ui-components';

<DataTable
  data={pedidos}
  getRowId={p => p.id}
  searchable
  selectable
  pageSize={20}
  defaultSort={{ key: 'fecha', direction: 'desc' }}
  onSelectedChange={(ids, filas) => setSeleccion(filas)}
  toolbar={<Button size="sm" variant="outline" onClick={exportar}>Exportar</Button>}
  columns={[
    { key: 'id', header: 'Pedido', sortable: true },
    { key: 'cliente', header: 'Cliente', sortable: true },
    {
      key: 'total', header: 'Total', sortable: true, align: 'right',
      cell: p => `${p.total.toFixed(2)} €`,
    },
    {
      key: 'fecha', header: 'Fecha', sortable: true,
      accessor: p => p.fecha,                     // ordena por el Date
      cell: p => p.fecha.toLocaleDateString(),    // pinta el texto
    },
    {
      key: 'estado', header: 'Estado', searchable: false,
      cell: p => <Badge variant={p.pagado ? 'success' : 'warning'} dot>{p.pagado ? 'Pagado' : 'Pendiente'}</Badge>,
    },
  ]}
/>
```

**`DataColumn<T>`**: `key` (único, obligatorio; viaja en `SortState`),
`header`, `accessor?: (row) => unknown` (por defecto `row[key]`),
`cell?: (row, index) => ReactNode` (por defecto el valor como texto),
`sortable`, `sortFn?: (a: T, b: T) => number`, `searchable` (por defecto entra
en la búsqueda; `false` la excluye), `align`, `width`, `minWidth`, `sticky`,
`className`.

| Grupo | Props |
|---|---|
| Obligatorias | `data: T[]`, `columns: DataColumn<T>[]`, `getRowId: (row, index) => string` |
| Orden | `defaultSort`, `sortState`, `onSortChange: (sort \| null) => void` |
| Búsqueda | `searchable` (`false`), `searchPlaceholder`, `query`, `onQueryChange` |
| Paginación | `pageSize` (`0` = todas, default), `page` (empieza en 1), `onPageChange`, `totalRows` |
| Selección | `selectable` (`false`), `selected`, `defaultSelected`, `onSelectedChange: (ids, rows) => void` |
| Servidor | `manual` (`false`) |
| Otras | `onRowClick: (row, index) => void`, `toolbar`, `emptyState`, `loading`, `loadingRows`, `animate` |
| Pasan a `Table` | `variant`, `size` (`'md'`), `stickyHeader`, `maxHeight`, `rounded`, `shadow`, `hoverable`, `caption`, `getRowStyle: (row, i) => …`, `trClassName: string \| (row, i) => string`, `className` (contenedor exterior), `tableClassName` |

Todo lo que tiene par `x` / `defaultX` / `onXChange` funciona controlado o no.
No existen filtros por columna: para filtrar, filtra `data` tú y pon los
controles en `toolbar` (va a la derecha de la búsqueda).

### Cómo se comporta

- **Ordenar**: clic en la cabecera → ascendente → descendente → **sin orden**
  (vuelve al orden de `data`). Con `sortState` controlado, `onSortChange` recibe
  también `null`.
- **Comparador por defecto** (`compareValues`, exportado): números, `Date` y
  booleanos por valor; texto con `localeCompare` numérico, sin distinguir
  mayúsculas ni acentos («Artículo 2» antes que «Artículo 10»). Si el dato no es
  ninguno de esos, usa `accessor` para devolver algo comparable o `sortFn`.
  Los vacíos (`null`, `undefined`, `''`) van **al final en los dos sentidos**.
  Un `sortFn` propio se invierte entero en descendente: ahí los vacíos los
  gestionas tú.
- **Buscar**: sobre el valor de `accessor`/`row[key]` (no sobre lo que pinta
  `cell`), sin distinguir mayúsculas, en todas las columnas salvo
  `searchable: false`. Las fechas se buscan como ISO. Buscar vuelve a la página 1.
- **Paginar**: el pie (contador + `Pagination`) solo aparece si hay más de una
  página. Si un filtro deja la página actual fuera de rango, se muestra la última.
- **Seleccionar**: la casilla de la cabecera marca/desmarca **solo la página
  visible**; lo marcado en otras páginas se conserva.

### Datos del servidor (`manual`)

```tsx
<DataTable
  manual
  data={pagina.filas}
  totalRows={pagina.total}
  getRowId={r => r.id}
  pageSize={20}
  page={num}
  onPageChange={setNum}
  sortState={sort}
  onSortChange={setSort}
  searchable
  query={q}
  onQueryChange={setQ}
  loading={cargando}
  columns={columnas}
/>
```

Con `manual` no se filtra, ordena ni corta nada: `data` se pinta tal cual y los
controles solo avisan. Pasa `totalRows` o la paginación creerá que solo hay
`data.length` filas. `onQueryChange` salta en cada tecla: haz tú el *debounce*
antes de pedir al servidor. Cambiar el orden **no** vuelve a la página 1;
hazlo en tu `onSortChange` si lo quieres.

### Trampas

- **`getRowId` debe devolver un id del registro**, como `string`
  (`r => String(r.id)` si es numérico). El índice que recibe es la posición en
  `data`, pero usarlo como id hace que la selección siga a la posición y no al
  registro cuando `data` cambia.
- `onRowClick`, `cell` y `getRowStyle` reciben como índice la posición en la
  página visible, no en `data`. Usa el `row`.
- `selectable` y `onRowClick` conviven: marcar la casilla (clic o Espacio) no
  dispara `onRowClick`.
- Sin `cell`, el valor se convierte con `String()`: un objeto sale como
  `[object Object]` y una fecha como ISO. Pon `cell` para cualquier cosa que no
  sea texto o número.
- Hasta unos pocos miles de filas, en memoria va bien; más allá, `manual`.
- Los textos «Buscar», «Sin datos» y «Sin resultados» salen de
  `NuiConfigProvider`; el contador del pie («N filas», «N de M seleccionadas»)
  está fijo en español.

---

## Modal

**Montado = abierto.** No hay prop `open`: lo abres renderizándolo y lo cierras
desmontándolo en `onClose`.

```tsx
import { useRef, useState } from 'react';
import { Modal, Button, type ModalRef } from 'neogestify-ui-components';

const [abierto, setAbierto] = useState(false);
const modalRef = useRef<ModalRef>(null);

{abierto && (
  <Modal
    ref={modalRef}
    title="¿Borrar el pedido?"
    variant="danger"
    size="sm"
    closeOnEsc
    closeOnBackdrop
    onClose={() => setAbierto(false)}
    footer={
      <>
        <Button variant="secondary" onClick={() => modalRef.current?.handleClose()}>Cancelar</Button>
        <Button variant="danger" onClick={async () => { await borrar(); modalRef.current?.handleClose(); }}>
          Borrar
        </Button>
      </>
    }
  >
    <p>Esta acción no se puede deshacer.</p>
  </Modal>
)}
```

| Prop | Tipo | Default |
|---|---|---|
| `onClose` | `() => void` — se llama **al terminar** la animación de salida | — (obligatoria) |
| `children` | `ReactNode` | — (obligatoria) |
| `title` | `ReactNode` | — |
| `footer` | `ReactNode` (alineado a la derecha) | — |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'full'` | sin `size`: `max-w-2xl` (= `lg`) |
| `variant` | `'default' \| 'danger' \| 'success' \| 'warning'` (color de la cabecera) | `'default'` |
| `closeOnEsc` | `boolean` | `false` |
| `closeOnBackdrop` | `boolean` | `false` |
| `showCloseButton` | `boolean` | `true` |
| `header` | `ReactNode` — sustituye cabecera, título y botón de cerrar | — |
| `aria-label` | `string` — obligatoria si usas `header` | — |
| `align` | `'center' \| 'top'` | `'center'` |
| `bodyClassName` | clases del cuerpo (lleva `p-6`; aquí puedes quitarlo) | — |
| `className` | clases del panel | — |
| `blur` | `number \| false` (px del desenfoque del fondo) | global (8 px) |
| `animate` | `false` \| ms \| `{ duration, durationFast, blur }` | global |
| `topLayer` | `boolean` | `true` (salvo que pases `zIndex`) |
| `zIndex` | `number` — implica `topLayer={false}` | — |
| `maxWidth` | *deprecated*, usa `size` | — |

`ModalRef` expone solo `handleClose()`: cierra con animación y luego llama a
`onClose`.

### Trampas

- **Para cerrar desde tus botones usa `ref.current.handleClose()`**, no
  `setAbierto(false)`: desmontar directamente corta la animación de salida.
  El botón × de la cabecera ya hace lo correcto.
- **Escape y clic fuera no hacen nada por defecto** (ambos `false`). En un
  diálogo informativo o de confirmación normalmente quieres `closeOnEsc`.
- Sin `title` y sin `header` el diálogo queda sin nombre accesible. Con
  `header`, pasa `aria-label`.
- No te hace falta `zIndex`: con `showModal()` el diálogo está en la *top layer*
  del navegador, por encima de todo, y los `Dropdown`, `Combobox`, `Popover`,
  `Tooltip` y `Toast` de la librería ya se pintan dentro. Solo pásalo si tienes
  que poner algo tuyo por encima del modal; entonces sale de la top layer
  (la librería mantiene el resto de la página `inert` igualmente).
- Bloquea el scroll de la página mientras está montado, atrapa el foco y lo
  devuelve al cerrar; no lo reimplementes.
- Para un panel que crece o mengua (lista filtrada) usa `align="top"`: centrado
  da saltos con cada cambio de alto.
- Un `<Loading fullPage />` no tapa un modal abierto (el modal está en la top
  layer). Para bloquear el modal mientras guarda, pon `<Loading overlay />`
  dentro de `children`: cubre el panel entero.

---

## Loading

```tsx
import { Loading } from 'neogestify-ui-components';

<Loading />                                          {/* spinner md, color primary */}
<Loading variant="dots" size="sm" label="Cargando…" />

{/* Sobre un bloque: el padre tiene que ser position: relative */}
<div className="relative min-h-48">
  <Contenido />
  {cargando && <Loading overlay variant="ring" />}
</div>

{/* Pantalla completa (fixed, z-50) */}
{guardando && <Loading fullPage label="Guardando…" />}
```

| Prop | Tipo | Default |
|---|---|---|
| `variant` | `'spinner' \| 'dots' \| 'pulse' \| 'bars' \| 'ring' \| 'cube'` | `'spinner'` |
| `size` | `'sm' \| 'md' \| 'lg' \| 'xl'` (acepta también los antiguos `'small' \| 'medium' \| 'large'`) | `'md'` |
| `color` | `'primary' \| 'white' \| 'gray' \| 'success' \| 'danger' \| 'warning'` | `'primary'` |
| `label` | `string` — texto bajo el icono | — |
| `overlay` | `boolean` — cubre el ancestro posicionado más cercano | `false` |
| `fullPage` | `boolean` — capa `fixed` a toda la pantalla | `false` |
| `className` | | — |

### Trampas

- `overlay` sin un padre `relative` se escapa y cubre lo que no debe.
- Sin `overlay` ni `fullPage` ocupa `w-full h-full` de su contenedor y se centra
  ahí: dentro de un botón o de una línea de texto usa `size="sm"` y limita el
  contenedor.
- Tiene `role="status"`, pero sin `label` no hay texto que anunciar: pon
  `label` (o un texto `sr-only` al lado) si el usuario no tiene otra pista.
- Para tablas no lo necesitas: `Table`/`DataTable` tienen `loading`, que pinta
  filas esqueleto con `aria-busy`.
