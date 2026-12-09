# Alertas, iconos y calendario

Léelo cuando vayas a mostrar un diálogo de confirmación o una alerta
SweetAlert2, poner un icono de la librería (y necesites su nombre exacto), o
usar `Calendar` / `DatePicker` y las utilidades de fechas.

- [Alertas SweetAlert2](#alertas-sweetalert2)
- [InfoAlert](#infoalert)
- [Iconos](#iconos)
- [Lista de iconos por tema](#lista-de-iconos-por-tema)
- [Calendar](#calendar)
- [DatePicker](#datepicker)
- [Utilidades de fechas](#utilidades-de-fechas)

## Alertas SweetAlert2

Funciones sueltas (no componentes) sobre SweetAlert2. `sweetalert2` (`^11`) es
**peer dependency opcional**: si la app usa cualquier `Alerta*` o `InfoAlert`,
instálala (`npm i sweetalert2`). Si no la quieres, usa `useToast` para avisos
y `Modal` para confirmaciones (ver `overlays.md`).

```tsx
import {
  Alerta, AlertaExito, AlertaError, AlertaInfo,
  AlertaAdvertencia, AlertaConfirmacion, AlertaToast,
} from 'neogestify-ui-components';

AlertaExito('Guardado', 'El pedido se guardó correctamente');

AlertaAdvertencia('¿Eliminar?', 'Esta acción no se puede deshacer', async () => {
  await eliminar();
});

// Todas devuelven la promesa con el resultado de SweetAlert2
const r = await AlertaConfirmacion('¿Continuar?', 'Se enviará la factura');
if (r.isConfirmed) enviar();

AlertaToast('Listo', 'Operación completada', 'success', 3000, 'top-end');
```

| Función | Firma |
|---|---|
| `AlertaExito` | `(title, text, onConfirm?, options?)` |
| `AlertaError` | `(title, text, onConfirm?, options?)` |
| `AlertaInfo` | `(title, text, onConfirm?, options?)` |
| `AlertaAdvertencia` | `(title, text, onConfirm?, onCancel?, options?)` — muestra Cancelar |
| `AlertaConfirmacion` | `(title, text, onConfirm?, onCancel?, options?)` — icono `question`, muestra Cancelar |
| `AlertaToast` | `(title, text, icon = 'info', timer = 3000, position = 'top-end')` |
| `Alerta` | `(options: AlertaOptions)` — la genérica |

`options` de las de conveniencia: solo `{ allowOutsideClick?, allowEscapeKey? }`.
`icon` de `AlertaToast`: `'success' | 'error' | 'warning' | 'info'`.

### `Alerta(options)`

```tsx
const r = await Alerta({
  title: 'Nombre de la mesa',
  text: 'Escribe el nuevo nombre',
  icon: 'question',
  input: 'text',
  inputValue: mesa.nombre,
  inputValidator: v => (String(v ?? '').trim() ? null : 'Obligatorio'),
  showCancelButton: true,
});
if (r.isConfirmed) renombrar(r.value);
```

`AlertaOptions`:
- Obligatorios: `title`, `text`, `icon` (`'success' | 'error' | 'warning' |
  'info' | 'question'`).
- Botones: `confirmButtonText`, `showCancelButton`, `cancelButtonText`,
  `showDenyButton`, `denyButtonText`, `showConfirmButton`.
- Callbacks: `onConfirm`, `onCancel` (cualquier cierre que no sea confirmar ni
  denegar: Cancelar, Escape, clic fuera, temporizador), `onDeny`.
- Comportamiento: `toast`, `timer` (ms), `position` (`'top' | 'top-start' |
  'top-end' | 'center' | 'center-start' | 'center-end' | 'bottom' |
  'bottom-start' | 'bottom-end'`; por defecto `'center'`), `allowOutsideClick`,
  `allowEscapeKey` (ambos `true` por defecto).
- Entrada: `input` (`'text' | 'email' | 'password' | 'number' | 'tel' | 'range'
  | 'textarea' | 'select' | 'radio' | 'checkbox' | 'file' | 'url'`),
  `inputLabel`, `inputPlaceholder`, `inputValue` (string), `inputValidator(value)`
  → `string` con el error o `null` (puede ser async), `inputAttributes`.

Trampas:
- `title` se pinta como **texto**, no HTML (evita inyección con datos de
  usuarios). No le pases marcado.
- `showConfirmButton` se oculta solo en toasts y alertas con `timer`; ponlo
  explícito para forzarlo.
- Colores: se leen del tema activo (`--nui-*`) en el momento de abrir; no hace
  falta configurarlos.
- Textos de los botones: la genérica `Alerta` usa los configurados con
  `configureAlertas({ confirm, cancel, deny })` (por defecto «Aceptar»,
  «Cancelar», «No»). `NuiConfigProvider` **no** llega a las alertas: llama a
  `configureAlertas` una vez al arrancar si la app no está en español. Pero las
  de conveniencia **fijan sus propios textos en español** («Aceptar»,
  «Entendido», «Sí, continuar», «Sí», «No», «Cancelar») e ignoran
  `configureAlertas`: para otro idioma usa `Alerta` con `confirmButtonText` /
  `cancelButtonText`.
- Para lógica condicional usa el valor devuelto (`isConfirmed`, `isDenied`,
  `isDismissed`, `value`) o los callbacks, no ambos para lo mismo.

## InfoAlert

Botón pequeño con `QuestionIcon` que abre `AlertaInfo(title, text)`. Para
ayudas contextuales junto a una etiqueta. Necesita `sweetalert2`.

```tsx
import { InfoAlert } from 'neogestify-ui-components';

<span className="inline-flex items-center gap-1">
  Margen <InfoAlert title="Margen" text="Precio de venta menos coste, sobre el precio." />
</span>
```

Props: `title` y `text` (ambos `string`, obligatorios). Nada más: no admite
`className` ni `aria-label`.

## Iconos

Componentes SVG sin dependencias. Se importan desde la raíz (o desde
`'neogestify-ui-components/icons'`).

```tsx
import { SaveIcon, DeleteIcon, ChevronDownIcon } from 'neogestify-ui-components';

<SaveIcon className="h-5 w-5" />
<Button variant="icon" aria-label="Eliminar"><DeleteIcon className="h-5 w-5 text-red-600" /></Button>
```

- **Única prop: `className`.** No hay `size`, `color`, `title` ni
  `aria-label`, y no reenvían otras props al `<svg>`. El tamaño y el color van
  por clases (`h-5 w-5`, `text-…`): pintan con `currentColor`.
- **Pon siempre tamaño.** Casi ninguno trae medidas propias; sin `h-* w-*` el
  SVG se estira al contenedor.
- Accesibilidad: son decorativos. Si el icono va solo en un botón, pon el
  `aria-label` en el botón. Solo algunos llevan `aria-hidden` de serie.
- `SpinnerIcon` trae clases propias (`animate-spin h-8 w-8 mx-auto mb-4` y
  color de acento); las tuyas se fusionan y ganan. `AnimateSpin` gira solo.
  `RingSpinnerIcon` y `QuarterSpinnerIcon` **no giran solos**: añade
  `animate-spin`.
- `GoogleIcon` y `GeminiIcon` traen sus colores de marca (no obedecen a
  `text-…`).
- Usa `BashIcon`. `bashIcon` (en minúscula) es un alias **deprecado** que solo
  existe por compatibilidad: en JSX `<bashIcon />` se toma por una etiqueta HTML
  y no pinta nada.
- Si dudas de cómo se ve uno, su SVG está en
  `node_modules/neogestify-ui-components/src/components/icons/icons.tsx`.
- Ojo con los casi duplicados: `CopyIcon`/`IconCopy`, `PasteIcon`/`IconPaste`,
  `DeleteIcon`/`TrashIcon`, `EditIcon`/`IconPencil` son dibujos distintos.
  Elige uno y úsalo en toda la app.

## Lista de iconos por tema

Nombres exactos (130, contando el alias deprecado `bashIcon`). Los `Icon*` vienen del editor de planos, pero se pueden
usar en cualquier sitio.

- **Carga:** `SpinnerIcon`, `AnimateSpin`, `RingSpinnerIcon`, `QuarterSpinnerIcon`
- **Acciones:** `AddIcon`, `MinusIcon`, `EditIcon`, `IconPencil`, `SaveIcon`,
  `DeleteIcon`, `TrashIcon`, `CancelIcon`, `CloseIcon`, `CheckIcon`, `CopyIcon`,
  `PasteIcon`, `IconCopy`, `IconPaste`, `IconDuplicate`, `ShareIcon`,
  `PrinterIcon`, `IconDownload`, `IconUpload`, `ArchiveIcon`, `SearchIcon`,
  `FilterIcon`, `IconReset`, `IconUndo`, `IconRedo`, `LogoutIcon`
- **Navegación y flechas:** `MenuIcon`, `HomeIcon`, `BackIcon`, `ArrowIcon`,
  `ArrowLeftIcon`, `ArrowRightIcon`, `ChevronDownIcon`, `ChevronUpIcon`,
  `ChevronLeftIcon`, `ChevronRightIcon`, `ChevronRightSmallIcon`, `SortAscIcon`,
  `SortDescIcon`, `SortBothIcon`, `SlashIcon`
- **Estado y avisos:** `InfoIcon`, `QuestionIcon`, `WarningIcon`, `ErrorIcon`,
  `CheckCircleIcon`, `NotFoundIcon`, `StarIcon`, `StarFilledIcon`
- **Usuarios y seguridad:** `UserIcon`, `UsersIcon`, `FingerPrintIcon`,
  `PasswordIcon`, `ShieldIcon`, `IconLock`, `IconUnlock`, `QRIcon`
- **Negocio y documentos:** `CashIcon`, `MoneyIcon`, `PercentIcon`,
  `FacturacionIcon`, `CajasIcon`, `BoxIcon`, `StackIcon`, `TruckIcon`,
  `BuildingIcon`, `RestaurantMenuIcon`, `ChartIcon`, `BarsChartsIcon`,
  `DocumentIcon`, `FolderIcon`, `CategorieIcon`, `TestIcon`
- **Fecha y lugar:** `CalendarIcon`, `ClockIcon`, `LocationIcon`
- **Sistema y dispositivos:** `GearIcon`, `MonitorIcon`, `NetworkIcon`,
  `CloudIcon`, `CamaraIcon`, `LightingIcon`, `LifeGuardIcon`, `MoonIcon`,
  `SunIcon`, `IconImage`
- **Editor (herramientas, alinear, orden):** `IconCursor`, `IconHand`,
  `IconGrid`, `IconGridBlock`, `IconZoomIn`, `IconZoomOut`, `IconPlace`,
  `IconErase`, `IconWall`, `IconPolygon`, `IconVector`, `IconLayers`,
  `IconMinimap`, `IconAlignLeft`, `IconAlignCenterX`, `IconAlignRight`,
  `IconAlignTop`, `IconAlignMiddle`, `IconAlignBottom`, `IconDistributeX`,
  `IconDistributeY`, `IconBringFront`, `IconBringForward`, `IconSendBackward`,
  `IconSendBack`
- **Marcas:** `WhatsAppIcon`, `GoogleIcon`, `ClaudeIcon`, `AnthropicIcon`,
  `OpenAIIcon`, `GeminiIcon`, `AndroidIcon`, `AppleIcon`, `LinuxIcon`,
  `LinuxAltIcon`, `WindowsIcon`, `FedoraIcon`, `DebianIcon`, `BashIcon`
  (`bashIcon`: alias deprecado, no lo uses)

Ortografía que suele fallar: `CamaraIcon` (no Camera), `CategorieIcon`,
`BarsChartsIcon`, `LightingIcon` (no Lightning), `QRIcon`, `FingerPrintIcon`.
No existen `PlusIcon`, `EyeIcon`, `MailIcon`, `PhoneIcon`, `BellIcon`,
`DownloadIcon`/`UploadIcon` (son `IconDownload`/`IconUpload`), `ChevronLeft`
sin `Icon`… Si necesitas uno que no está, pon tu propio SVG con la misma forma
(`className`, `currentColor`) en vez de inventar el nombre.

## Calendar

Calendario sin dependencias, pensado para el dedo. El tipo de `value` y
`onChange` sigue a `mode`.

```tsx
import { useState } from 'react';
import { Calendar, rangePresets, type DateRange } from 'neogestify-ui-components';

// Una fecha
const [date, setDate] = useState<Date | null>(null);
<Calendar value={date} onChange={setDate} />

// Varias
const [days, setDays] = useState<Date[]>([]);
<Calendar mode="multiple" maxSelections={5} value={days} onChange={setDays} />

// Rango
const [range, setRange] = useState<DateRange>({ start: null, end: null });
<Calendar
  mode="range"
  value={range}
  onChange={setRange}
  presets={rangePresets(['last7', 'last30', 'thisMonth'])}
  maxRangeDays={30}
  minDate={new Date()}
/>
```

`DateRange` = `{ start: Date | null; end: Date | null }`; `end` es `null`
mientras el usuario está eligiendo el segundo extremo.

Props (`CalendarProps`):

| Prop | Por defecto | Notas |
|---|---|---|
| `mode` | `'single'` | `'single' \| 'range' \| 'multiple'` |
| `value` / `defaultValue` | — | `Date \| null`, `DateRange` o `Date[]` según `mode` |
| `onChange` | — | En cada cambio, incluido un rango a medias |
| `onComplete` | — | Solo al completar: fecha elegida, rango cerrado, preset, o cada clic en `multiple` |
| `month` / `defaultMonth` / `onMonthChange` | mes del valor u hoy | Mes visible |
| `minDate` / `maxDate` | — | `Date`, `'YYYY-MM-DD'` o timestamp |
| `disabledDates` | — | Lista de fechas (`DateInput[]`) o `(d: Date) => boolean` |
| `disabledDaysOfWeek` | — | `WeekDay[]`, `0` = domingo: `[0, 6]` bloquea fines de semana |
| `minRangeDays` / `maxRangeDays` | — | Días, extremos incluidos |
| `maxSelections` | — | Tope en `multiple` |
| `numberOfMonths` | 2 en `range`, 1 si no | Meses lado a lado |
| `responsive` | `true` | Un solo mes si **el contenedor** mide < 640 px |
| `locale` | `'es-ES'` | Nombres de meses y días vía `Intl` |
| `weekStartsOn` | el del `locale` | `0`–`6` |
| `size` | `'md'` | Alto de celda: `sm` 32, `md` 40, `lg` 48 px |
| `presets` | — | `CalendarPreset[]`; solo se muestran en `range` |
| `showOutsideDays` / `showFooter` | `true` | Pie = «Hoy» y «Limpiar» |
| `showValueSummary` | `false` | Resumen de la selección encima |
| `swipeNavigation` | `true` | Cambiar de mes deslizando (táctil; el ratón no) |
| `disabled` / `readOnly` | `false` | `readOnly` deja navegar |
| `autoFocus`, `id`, `className`, `aria-label` | — | |
| `labels` | español | `Partial<CalendarLabels>` para traducir (ver abajo) |
| `renderDay` | — | `(state: DayState) => ReactNode` |
| `onDayClick` | — | Se llama también en días deshabilitados |

Teclado (cuadrícula con *roving tabindex*): flechas día a día / semana a
semana, Inicio/Fin al principio/fin de la semana, RePág/AvPág cambian de mes
(con Mayús, de año), Intro/Espacio seleccionan, Escape cancela un rango a
medias. Pulsar el título abre la vista de meses y desde ahí la de años.

Trampas:
- **Los valores que emite son `Date` a medianoche local.** No los envíes con
  `toISOString()` (pasa a UTC y puede cambiar de día): usa `toISODate(d)` →
  `'YYYY-MM-DD'`.
- Controlado = `value !== undefined`. En modo `single`, `value={null}` ya es
  controlado: si no actualizas el estado en `onChange`, no se selecciona nada.
- `value` admite strings `'YYYY-MM-DD'` y timestamps (se normalizan), pero lo
  que vuelve por `onChange` siempre son `Date`.
- En `range`, si el segundo clic cae antes del inicio, se invierte (no
  reinicia). Un clic con el rango ya cerrado empieza uno nuevo.
- `minRangeDays`/`maxRangeDays` solo deshabilitan días **mientras** se cierra un
  rango; los `presets` y `value` no se validan contra ellos ni contra
  `disabledDates`. Tampoco se comprueba que un rango no **contenga** días
  bloqueados (solo los extremos): si importa (reservas), valídalo en
  `onComplete`.
- `renderDay` **reemplaza** el contenido de la celda, número incluido: pinta
  `state.date.getDate()` tú. `DayState`: `date`, `today`, `selected`,
  `inRange`, `rangeStart`, `rangeEnd`, `disabled`, `outside`.
- `responsive` mide el contenedor del calendario, no la ventana: en una columna
  estrecha de escritorio también colapsa a un mes. Con `responsive={false}`
  manda `numberOfMonths` siempre.

### `rangePresets` y `labels`

```tsx
rangePresets();  // today, last7, last30, thisMonth, lastMonth
rangePresets(['yesterday', 'next7', 'next30'], { next7: 'Next 7 days' });
// claves: today | yesterday | last7 | last30 | thisMonth | lastMonth | next7 | next30

// Preset propio: `range` se evalúa al pulsar
const presets = [{ label: 'Esta semana', range: () => ({ start: lunes(), end: domingo() }) }];
```

Las etiquetas de los presets están en español: pásalas en el segundo argumento
si la app usa otro idioma.

`CalendarLabels` (claves de `labels`, valores por defecto en `DEFAULT_LABELS`):
`today`, `clear`, `apply`, `cancel`, `previousMonth`, `nextMonth`,
`previousYear`, `nextYear`, `selectMonth`, `selectYear`, `startDate`,
`endDate`, `selectDate`, `selectRange`. Para otro idioma cambia `locale` **y**
`labels`: `locale` solo traduce meses y días.

## DatePicker

Campo con calendario desplegable. Acepta las props de `Calendar` (salvo
`showFooter` y `autoFocus`) más las de campo.

```tsx
import { DatePicker, type DateRange } from 'neogestify-ui-components';

<DatePicker
  label="Fecha de entrega"
  value={fecha}
  onChange={setFecha}
  minDate={new Date()}
  name="entrega"           // input oculto: 2026-12-09
  required
  error={errores.entrega}
/>

<DatePicker mode="range" label="Estancia" name="estancia" value={range} onChange={setRange} />
```

Props propias: `label` (ReactNode), `placeholder`, `error` (string),
`helperText`, `displayFormat` (`Intl.DateTimeFormatOptions`, por defecto
`{ dateStyle: 'medium' }`), `clearable` (`true`), `closeOnSelect` (`true`),
`name`, `required`, `onOpenChange`, `className` (contenedor),
`inputClassName` (campo), `calendarClassName` (panel), `animate`.

- `name` añade un `<input type="hidden">`: `YYYY-MM-DD`; en `range`
  `YYYY-MM-DD/YYYY-MM-DD` (con `/`); en `multiple`, separadas por comas.
- `required` solo pinta el asterisco: no valida. Valida tú y pasa `error`.
- `closeOnSelect` cierra al completar (fecha o rango cerrado); en `multiple`
  nunca cierra solo.
- Dentro, el calendario se fuerza con `showFooter`, `responsive={false}` y, en
  `range`, `showValueSummary`. El número de meses lo decide la ventana: 1 en la
  hoja móvil, `numberOfMonths` (o 2 en `range`) en escritorio.
- Escape cierra y devuelve el foco al campo; clic fuera también cierra.

Comportamiento móvil vs escritorio (corte en **640 px de ventana**):
- Ventana < 640 px: **hoja inferior** a todo el ancho, con velo, scroll
  bloqueado (contador compartido, no rompe el de un `Modal`) y botón «Aplicar»
  (`labels.apply`). Se monta en la capa superior activa: dentro de un
  `Modal`/`Drawer` abierto aparece encima de él sin hacer nada.
- Ventana ≥ 640 px: panel `absolute` bajo el campo (o encima si no cabe), **sin
  portal**. Lo recorta cualquier ancestro con `overflow: hidden/auto`: un
  `Card` con `overflow-hidden` o el cuerpo con scroll de un `Modal`/`Drawer`.
  Dale sitio o pon el campo fuera del contenedor que recorta.

## Utilidades de fechas

Exportadas desde la raíz, en hora local, sin dependencias:

| Función | Qué hace |
|---|---|
| `startOfDay(d)` | Misma fecha a las 00:00 |
| `startOfMonth(d)` / `endOfMonth(d)` | Primer / último día del mes |
| `addDays(d, n)` / `addMonths(d, n)` | Suma (negativos restan); `addMonths` conserva el día si existe (31 ene + 1 → 28/29 feb) |
| `isSameDay(a, b)` / `isSameMonth(a, b)` | Comparan ignorando la hora (`isSameDay` acepta `null`) |
| `isBeforeDay(a, b)` / `isAfterDay(a, b)` / `compareDay(a, b)` | Comparación a nivel de día |
| `diffDays(a, b)` | Días completos de `a` a `b` (inmune al horario de verano) |
| `isWithin(d, start, end)` | `d` en `[start, end]`; `false` si falta un extremo |
| `normalizeRange(range)` | Ordena para que `start <= end` |
| `toDate(v)` | `Date`, `'YYYY-MM-DD'` o timestamp → `Date` a medianoche, o `null` si no es válida |
| `toISODate(d)` | `'YYYY-MM-DD'` en hora local |
| `formatDate(d, locale, opts?)` | `Intl.DateTimeFormat` cacheado; por defecto `{ dateStyle: 'medium' }` |
| `formatMonthYear(d, locale)` | «Enero 2026» |
| `getMonthMatrix(d, weekStartsOn = 1)` | Matriz 6×7 de `Date` que cubre el mes |

Tipos: `DateRange`, `DateInput` (`Date | string | number | null | undefined`),
`WeekDay` (`0`–`6`), `CalendarMode`, `CalendarValue<M>`, `CalendarProps<M>`,
`CalendarSize`, `CalendarPreset`, `CalendarLabels`, `DayState`,
`DatePickerProps<M>`.

`toDate('2026-03-05')` crea la fecha en hora **local**; `new Date('2026-03-05')`
la crea en UTC y en América cae el día anterior. Usa siempre `toDate` para
parsear lo que venga de la API.
