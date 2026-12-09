# Formularios y controles

Léelo antes de escribir un formulario, un filtro o cualquier control de entrada
con `neogestify-ui-components`: botones, campos de texto, selectores, casillas,
interruptores, números, archivos, etiquetas y tooltips.

Todo se importa del paquete raíz:

```tsx
import { Button, Input, Select, Checkbox /* … */ } from 'neogestify-ui-components';
```

## Índice

- [Reglas comunes](#reglas-comunes) — controlado/no controlado, errores, etiquetas accesibles
- [Opciones: `NuiOption`, `OptionsInput`, `toOptions`](#opciones)
- [Button](#button)
- [Form](#form)
- [Input](#input) · [TextArea](#textarea) · [Select](#select)
- [NumberInput](#numberinput) · [Slider](#slider)
- [Checkbox](#checkbox) · [Radio](#radio) · [Switch](#switch)
- [RadioGroup](#radiogroup) · [CheckboxGroup](#checkboxgroup)
- [SegmentedControl](#segmentedcontrol) · [ToggleGroup](#togglegroup)
- [Combobox](#combobox) · [TagInput](#taginput)
- [Rating](#rating) · [FileDropzone](#filedropzone)
- [Tooltip](#tooltip)
- [Field (montar un campo propio)](#field)
- [Elegir el control](#elegir-el-control)

---

## Reglas comunes

### Controlado y no controlado

Hay **dos familias** y se manejan distinto:

1. **Envoltorios de elementos nativos** — `Input`, `TextArea`, `Select`. Pasan el
   resto de props al `<input>`/`<textarea>`/`<select>`. `onChange` recibe el
   **evento** de React: `onChange={e => setX(e.target.value)}`. Controlado con
   `value`, no controlado con `defaultValue`, como en HTML.
2. **Controles propios** — todos los demás (`Checkbox`, `Switch`, `NumberInput`,
   `RadioGroup`, `Combobox`, `TagInput`, `FileDropzone`…). `onChange` recibe el
   **valor ya resuelto**, nunca un evento: `onChange={setX}`. Usan internamente
   `useControllableState`:
   - Si pasas `value` (o `checked`), manda tu estado; el componente solo avisa
     por `onChange`. Si no actualizas tu estado, el control no se mueve.
   - Sin `value`, el componente guarda el estado y parte de `defaultValue`
     (`defaultChecked` en Checkbox/Switch). `onChange` se sigue llamando.
   - **El modo se decide al montar.** Pasar de `value={undefined}` a un valor (o
     al revés) no cambia de modo: el control se queda desincronizado sin aviso.
     Si vas a controlarlo, inicializa con `''`, `[]`, `null` o `false`, nunca
     con `undefined`.
   - `onChange` no se dispara si el valor no cambia (`Object.is`).

```tsx
const [envio, setEnvio] = useState('');          // '' y no undefined: controlado desde el inicio
<RadioGroup options={['std', 'exp']} value={envio} onChange={setEnvio} />
```

### Errores y ayuda

- `error?: string` pinta el mensaje bajo el control con `role="alert"`, pone
  `aria-invalid` y borde rojo, y ata el mensaje con `aria-describedby`.
- `helperText` va **debajo** del control; `description` (en grupos y casillas)
  va **encima** o bajo la etiqueta. **Con error, la ayuda/descripción del campo
  no se pinta**: el error la sustituye, y `aria-describedby` apunta al error.
- `Select` además acepta `error={true}`: solo estilo rojo, sin mensaje.
- `required` añade un `*` visual (con `aria-hidden`) y `required`/`aria-required`.
  **No valida nada**: la validación es tuya; enséñala con `error`.

### Etiquetas accesibles

- Con `label` de **texto**, la librería genera los ids y la asocia sola
  (`<label htmlFor>` en campos, `aria-labelledby` en grupos). No hace falta `id`;
  pásalo solo si lo necesitas fuera (se respeta).
- Si `label` es **JSX**, se pinta tal cual y no se asocia a nada: tendrás que
  poner tú el `<label htmlFor={id}>` con el mismo `id` que le pases al control.
  En grupos (`RadioGroup`, `CheckboxGroup`, `ToggleGroup`, `Rating`) eso deja
  el `aria-labelledby` roto. Usa texto.
- **Sin `label`, pasa `aria-label`** (todos los controles propios lo aceptan). Es
  obligatorio en `SegmentedControl`, que no tiene `label`.
- Todos aceptan `animate` (`false` = instantáneo, número = ms) salvo
  `Input`, `TextArea`, `Select`, `Form` y `Field`.

### Envío en `<form>` nativo

Los controles propios no son `<input>`: si les pasas `name` emiten un
`<input type="hidden">` (uno por valor en los múltiples: `CheckboxGroup`,
`ToggleGroup type="multiple"`, `Combobox multiple`, `TagInput`). Sin `name` no
viajan en un `FormData`.

---

## Opciones

`RadioGroup`, `CheckboxGroup`, `SegmentedControl`, `ToggleGroup` y las `marks`
de `Slider` aceptan `OptionsInput`: la lista completa **o solo los valores**.

```tsx
interface NuiOption<V extends string | number = string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;  // texto bajo la etiqueta (RadioGroup, CheckboxGroup)
  disabled?: boolean;
  icon?: ReactNode;         // SegmentedControl, ToggleGroup
  group?: string;           // cabecera de grupo (Combobox)
}
type OptionsInput<V = string> = readonly (V | NuiOption<V>)[];

<RadioGroup options={['S', 'M', 'L']} />                 // label = el propio valor
<RadioGroup options={['S', { value: 'XL', label: 'Extra grande' }]} />  // mezclar vale
```

- `toOptions(input)` normaliza a `NuiOption[]` (útil si tú también pintas la lista).
- `optionText(o)` da el texto plano de una opción (si la etiqueta es JSX,
  devuelve `String(value)`).
- Los alias `RadioOption`, `CheckboxOption`, `SegmentedOption`, `ToggleOption`
  son `NuiOption`: un mismo arreglo sirve para todos.
- **Excepciones**: `Select` y `Combobox` **no** aceptan la forma corta y exigen
  `label: string` (`SelectOption`, `ComboboxOption`). `Select` admite
  `value: string | number` y `selected?: boolean`; `Combobox` exige
  `description?: string` (busca sobre ella) y no pinta `icon`.

---

## Button

```tsx
<Button onClick={guardar} isLoading={guardando}>Guardar</Button>
<Button type="submit" variant="primary" fullWidth>Registrar</Button>
<Button variant="icon" aria-label="Cerrar"><CloseIcon className="w-4 h-4" /></Button>
```

| Prop | Tipo / default |
|---|---|
| `variant` | `primary` (def.) `secondary` `outline` `ghost` `danger` `success` `warning` `link` `icon` `nav` `toggle` `custom` |
| `size` | `sm` `md` (def.) `lg` |
| `shape` | `rounded` (def.) `pill` (def. en `icon`) `square`; ignorado en `link`/`custom` |
| `isLoading` / `loadingText` | spinner + texto; deshabilita y pone `aria-busy`. Texto por defecto: el de `NuiConfigProvider` |
| `leftIcon` / `rightIcon` | `ReactNode` |
| `fullWidth` | `boolean` |
| `isActive` | estado pulsado de `toggle` y `nav` |
| resto | atributos de `<button>`; reenvía `ref` |

Trampas:
- **`type` vale `'button'` por defecto**, no `'submit'`. Un botón de enviar dentro
  de `<Form>` necesita `type="submit"` explícito; a cambio, un «Cancelar» ya no
  envía el formulario.
- `isLoading` **sustituye** el contenido por spinner + `loadingText`; los iconos
  no se ven mientras carga.
- `variant="icon"` sin texto necesita `aria-label`; un `Tooltip` no lo sustituye.
- `variant="custom"` no trae estilos ni padding: todo va en `className`.

## Form

```tsx
<Form variant="card" columns={2} onSubmit={() => enviar(datos)}>
  <Input label="Nombre" value={nombre} onChange={e => setNombre(e.target.value)} />
  <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} />
  <Button type="submit">Guardar</Button>
</Form>
```

- `variant`: `default` (def.) `card` (fondo, borde, sombra) `modal` (cuerpo con
  scroll para dentro de un modal) `inline` (fila con wrap) `compact`.
- `columns`: número ≥ 2 activa una rejilla CSS con `gap` de 1rem; `1` o nada = columna.
- `onSubmit(e)`: **siempre se llama tras `e.preventDefault()`**. Por eso
  `action`/`method` nativos no navegan: el envío es tuyo. Lee los valores de tu
  estado o con `new FormData(e.currentTarget)`.

## Input

```tsx
<Input label="Email" type="email" required value={email}
       onChange={e => setEmail(e.target.value)} error={errores.email} />
<Input label="Precio" prefix="$" suffix="USD" />
<Input label="Buscar" icon={<SearchIcon className="w-4 h-4" />} clearable onClear={() => setQ('')}
       value={q} onChange={e => setQ(e.target.value)} />
```

| Prop | Tipo / default |
|---|---|
| `label` | `string \| ReactNode` |
| `error` | `string` |
| `helperText` | `string` |
| `variant` | `default` (def.) `outline` `filled` `minimal` |
| `size` | `sm` `md` (def.) `lg` (sustituye al `size` nativo) |
| `icon` / `iconSide` | `ReactNode` / `left` (def.) `right` |
| `prefix` / `suffix` | `ReactNode` pegado al borde (sustituye al `prefix` nativo) |
| `clearable` / `onClear` / `clearLabel` | X para vaciar; funciona controlado y sin controlar |
| resto | atributos de `<input>` (`type`, `value`, `onChange`, `placeholder`…); reenvía `ref` |

Trampas:
- **Controlado + `clearable`: tienes que vaciar tu estado en `onClear`.** La X
  solo vacía el DOM por sí sola en modo no controlado (ahí dispara además un
  `onChange` real).
- Con `iconSide="right"` y `clearable`, la X ocupa el sitio del icono cuando hay
  texto.
- `type="checkbox"`/`"radio"` siguen funcionando (etiqueta al lado), pero para
  casillas usa `Checkbox`/`RadioGroup`: dan grupo, teclado y `onChange` con valor.
- `type="number"` es el nativo (la rueda cambia el valor, acepta `1e5`): usa
  `NumberInput`.

## TextArea

```tsx
<TextArea label="Bio" value={bio} onChange={e => setBio(e.target.value)}
          maxLength={200} showCount autoResize />
```

- Mismas `label`, `error`, `helperText`, `variant` que `Input`.
- `size`: `sm` `md` (def.) `lg`. También acepta los nombres antiguos
  `small`/`medium`/`large` (equivalentes); escribe los cortos.
- `autoResize` (crece con el texto; fuerza `resize-none`), `resize`:
  `vertical` (def.) `horizontal` `both` `none`.
- `showCount`: contador junto a la etiqueta (`12 / 200` con `maxLength`);
  funciona controlado y sin controlar.

## Select

`<select>` nativo con estilo. Para listas largas o con búsqueda, `Combobox`.

```tsx
<Select label="Categoría" placeholder="Elige…" required
  options={[{ value: '1', label: 'Bebidas' }, { value: '2', label: 'Postres', disabled: true }]}
  value={cat} onChange={e => setCat(e.target.value)} error={errores.cat} />
```

- `options: SelectOption[]` — `{ value: string | number; label: string; disabled?; selected? }`.
  Obligatoria. No acepta la forma corta.
- `placeholder`: primera `<option value="" disabled>`. Sin `value` ni
  `defaultValue`, arranca en el placeholder (o en la opción con `selected`).
- `error: string | boolean`, `helperText`, `icon` (izquierda), `size` `sm|md|lg`,
  `variant` `default|outline|filled|minimal|custom` (`small` = legado de `size="sm"`).
- `onChange` recibe el evento; `e.target.value` es **siempre string**, aunque
  las opciones tengan `value` numérico.

## NumberInput

Campo de texto con rol `spinbutton`, no `type="number"`: la rueda no cambia el
valor, acepta coma decimal y espacios de miles al pegar.

```tsx
const [n, setN] = useState<number | null>(1);
<NumberInput label="Cantidad" min={1} max={99} value={n} onChange={setN} />
<NumberInput label="Precio" step={0.01} prefix="€" value={p} onChange={setP} />
```

| Prop | Tipo / default |
|---|---|
| `value` / `defaultValue` | `number \| null` / `null` |
| `onChange` | `(value: number \| null) => void` — `null` = vacío |
| `min` / `max` | `number` |
| `step` / `largeStep` | `1` / `step * 10` (RePág/AvPág) |
| `controls` | `true`: botones − / + |
| `prefix` / `suffix` | `ReactNode` |
| `format` | `(n) => string`, cómo se escribe al salir del campo |
| `size` | `sm` `md` (def.) `lg` |
| también | `label` `error` `helperText` `placeholder` `disabled` `readOnly` `required` `name` `id` `aria-label`; reenvía `ref` |

Trampas:
- `onChange` llega **en cada tecla** con el número sin ajustar (teclear «5»
  camino de «50» con `min={10}` emite 5). **Se ajusta a `min`/`max` y a la
  rejilla de `step` al perder el foco** (y con flechas/botones). Valida el valor
  final, no el intermedio.
- El estado es `number | null`: tu `useState` tiene que admitir `null`.
- Exporta también `parseNumber`, `clampToStep`, `decimalsOf`.

## Slider

`<input type="range">` real con pintura propia.

```tsx
<Slider label="Aforo" min={0} max={500} step={10} showValue
        formatValue={v => `${v} personas`} marks={[0, 250, 500]}
        value={n} onChange={setN} onChangeEnd={guardar} />
```

- `value`/`defaultValue`: `number`; `onChange(value: number)` en cada paso;
  `onChangeEnd(value)` al soltar (puntero o tecla): úsalo para guardar.
- `min` `0`, `max` `100`, `step` `1` por defecto.
- `showValue` + `formatValue(v) => ReactNode` escriben el valor junto a la etiqueta.
- `marks: OptionsInput<number>` — números o `{ value, label }`.
- `size` `sm|md|lg`, `label`, `error`, `helperText`, `disabled`, `required`,
  `name`, `aria-label`; reenvía `ref`.
- Funciona controlado y sin controlar: en ambos casos el relleno y `showValue`
  siguen al arrastre.

## Checkbox

```tsx
<Checkbox label="Acepto los términos" required checked={ok} onChange={setOk} />
<Checkbox variant="card" label="Avisos por email" description="Un resumen al día"
          checked={avisos} onChange={setAvisos} />
```

- `checked` / `defaultChecked` (`false`) / `onChange(checked: boolean)`.
- `indeterminate`: tercer estado, se anuncia `aria-checked="mixed"`. Manda sobre
  `checked` en lo que se ve; el clic sigue alternando `checked`, así que tú
  decides cuándo quitar `indeterminate`.
- `label`, `description`, `error`, `size` `sm|md|lg`, `variant` `plain|card`,
  `disabled`, `required`, `name`, `value` (`'on'`: lo que se envía marcada; sin
  marcar se envía `''`), `id`, `aria-label`, `aria-describedby`.
- `CheckboxBox` (`checked`, `indeterminate?`, `size?`, `invalid?`) es solo el
  cuadro, sin estado ni etiqueta, para pintarlo en una celda o fila.

## Radio

Una opción suelta, **siempre controlada** (no tiene estado): `checked` y
`onChange(value: string)`. Casi siempre quieres `RadioGroup`; usa `Radio` solo
cuando las opciones van repartidas (tarjetas de precio, celdas de tabla), y
entonces el `role="radiogroup"` y las flechas los pones tú.

```tsx
{planes.map(p => (
  <Radio key={p.value} value={p.value} variant="card" label={p.label}
         description={p.description} checked={plan === p.value} onChange={setPlan} />
))}
```

Props: `value` (obligatoria), `checked`, `onChange`, `label`, `description`,
`size`, `variant` `plain|card`, `disabled`, `tabIndex`, `id`, `aria-label`.
`RadioDot` es solo el círculo.

## Switch

Encendido/apagado que se aplica al momento (no espera al envío). `role="switch"`.

```tsx
<Switch label="Notificaciones" description="Te avisamos en cada pedido" checked={on} onChange={setOn} />
```

`checked` / `defaultChecked` (`false`) / `onChange(checked: boolean)`, `label`,
`description`, `labelPosition` `right` (def.) `left`, `size` `sm|md|lg`,
`disabled`, `required`, `name`, `value` (`'on'`), `id`, `aria-label`. No tiene
`error`: si hay que validar, es una `Checkbox`.

## RadioGroup

Grupo excluyente: una parada de tabulación, flechas dentro, y **mover el foco
selecciona** (como el nativo).

```tsx
<RadioGroup label="Método de envío" variant="card"
  options={[
    { value: 'std', label: 'Estándar', description: '3-5 días' },
    { value: 'exp', label: 'Exprés', description: '24 h' },
  ]}
  value={envio} onChange={setEnvio} error={errores.envio} />
```

- `options: OptionsInput`, `value`/`defaultValue` (`string`, `''` = ninguna),
  `onChange(value: string)`.
- `label`, `description` (encima), `error`, `name`, `required`, `disabled`,
  `orientation` `vertical` (def.) `horizontal`, `variant` `plain|card`,
  `size` `sm|md|lg`, `id`, `aria-label`.

## CheckboxGroup

```tsx
<CheckboxGroup label="Permisos" selectAllLabel="Seleccionar todo"
  options={permisos} value={activos} onChange={setActivos} />
```

- `value`/`defaultValue`: `string[]`; `onChange(value: string[])`.
- `selectAllLabel`: añade la casilla «todas» con estado intermedio real. No
  toca las opciones deshabilitadas (las marcadas siguen marcadas).
- Resto igual que `RadioGroup`: `label`, `description`, `error`, `name`,
  `required`, `disabled`, `orientation`, `variant`, `size`, `id`, `aria-label`.

## SegmentedControl

Pocas opciones excluyentes, todas visibles, con pastilla deslizante. Cambia un
**valor**; si lo que cambia es la vista, usa `Tabs`.

```tsx
<SegmentedControl aria-label="Periodo" options={['Día', 'Semana', 'Mes']}
                  value={rango} onChange={setRango} />
```

- `options` (usa `value`, `label`, `icon`, `disabled`), `value`/`defaultValue`/
  `onChange(value: string)`, `size` `sm|md|lg`, `fullWidth`, `disabled`,
  `className`, `aria-label`.
- **No tiene `label`, `error`, `name` ni `required`.** Dale `aria-label`, y si
  necesitas etiqueta visible o error, envuélvelo en `Field` (ver abajo).
- Sin `value` ni `defaultValue` arranca en la **primera opción habilitada**,
  nunca vacío.

## ToggleGroup

Barra de botones que se quedan pulsados. Varias activas a la vez y solo-icono:
negrita/cursiva es esto; «mensual / anual» es un `SegmentedControl`.

```tsx
<ToggleGroup options={vistas} value={vista} onChange={setVista} />            // single
<ToggleGroup type="multiple" attached iconOnly aria-label="Formato"
  options={[{ value: 'b', label: 'Negrita', icon: <BoldIcon /> }, /* … */]}
  value={formato} onChange={setFormato} />                                     // string[]
```

- `type`: `'single'` (def.) → `value: string`, `onChange(string)`;
  `'multiple'` → `value: string[]`, `onChange(string[])`. TypeScript lo infiere.
- `deselectable` (`true`): en `single`, pulsar la activa la suelta y `onChange`
  recibe `''`. Pon `false` si siempre debe haber una.
- `attached` (pegados en una pieza), `iconOnly` (la `label` pasa a `aria-label`
  y `title`; cada opción necesita `icon`), `size`, `label`, `description`,
  `error`, `disabled`, `required`, `name`, `id`, `aria-label`.

## Combobox

Selector con búsqueda (sin acentos ni mayúsculas, también en `description`),
simple o múltiple, con grupos. Para más de una docena de opciones; para tres o
cuatro, `Select`.

```tsx
<Combobox label="País" options={paises} value={pais} onChange={setPais} />
<Combobox multiple label="Etiquetas" options={etiquetas} value={activas}
          onChange={setActivas} maxTags={3} />
```

- `options: ComboboxOption[]` — `{ value: string; label: string; description?: string; disabled?; group? }`.
  Sin forma corta. Las opciones con `group` se agrupan bajo su cabecera.
- Simple: `value`/`defaultValue: string`, `onChange(value: string)` — **`''`
  al vaciar** con la X.
- `multiple`: `value: string[]`, `onChange(string[])`, `maxTags` (`3`) fichas
  visibles antes de «+N».
- `clearable` (`true`), `filter(option, query) => boolean`, `emptyState`,
  `maxListHeight` (`280` px), `placeholder`, `label`, `helperText`, `error`,
  `disabled`, `required`, `name`, `id`, `aria-label`.
- La lista va en un portal; el foco se queda en el campo (`aria-activedescendant`).

## TagInput

Valores libres que inventa quien escribe (etiquetas, correos, palabras clave).
Si salen de una lista, es `Combobox multiple`.

```tsx
<TagInput label="Etiquetas" value={tags} onChange={setTags} max={10}
          transform={t => t.toLowerCase() || null} />
```

- `value`/`defaultValue: string[]`, `onChange(string[])`.
- `delimiters` (`['Enter', ',']`): teclas que cierran la etiqueta. Pegar texto
  con saltos de línea, tabs, comas o `;` crea varias. Retroceso en vacío borra
  la última.
- `max` (al llegar se bloquea), `allowDuplicates` (`false`),
  `transform(raw) => string | null` (`null` descarta: así se valida sin error).
- `placeholder`, `size`, `label`, `error`, `helperText`, `disabled`, `required`,
  `name`, `id`, `aria-label`; reenvía `ref` al `<input>`.

## Rating

```tsx
<Rating label="Valoración" value={n} onChange={setN} showValue />
<Rating value={4} readOnly size="sm" />            // media publicada: imagen con texto
```

- `value`/`defaultValue` (`0`), `onChange(value: number)`, `max` (`5`).
- `clearable` (`true`): pulsar la puntuación actual vuelve a 0.
- Solo enteros: `4.5` pinta 4 estrellas (no hay medias). Redondea tú.
- `readOnly` (deja de ser control), `disabled`, `required`, `size` `sm|md|lg`,
  `showValue`, `icon(filled) => ReactNode`, `getLabel(value, max) => string`
  (por defecto «N de M»), `label`, `error`, `helperText`, `name`, `id`, `aria-label`.

## FileDropzone

Zona de soltar con el `<input type="file">` real dentro (teclado, selector
nativo, envío en `<form>` con `name`).

```tsx
const [archivos, setArchivos] = useState<File[]>([]);
<FileDropzone label="Adjuntos" accept="image/*,.pdf" multiple maxFiles={4}
  maxSize={5 * 1024 * 1024} value={archivos} onChange={setArchivos}
  onReject={r => toast.error(`${r.length} archivo(s) rechazado(s)`)} />
```

- `value`/`defaultValue: File[]`, `onChange(files: File[])`.
- `onReject(rejected: RejectedFile[])` con `{ file, reason: 'type' | 'size' | 'count' }`.
  Sin él, los rechazados se descartan en silencio.
- `accept` (reglas del navegador: `.pdf`, `image/png`, `image/*`), `multiple`
  (`false`: un archivo nuevo **sustituye** al anterior), `maxSize` (bytes, por
  archivo), `maxFiles`, `hideList`, `prompt` (texto grande), `label`, `error`,
  `helperText`, `disabled`, `required`, `name`, `id`, `aria-label`.
- Los duplicados (mismo nombre, tamaño y fecha) se ignoran.
- Utilidades exportadas: `acceptsFile(file, accept)`, `formatBytes(bytes)`.

## Tooltip

```tsx
<Tooltip content="Exportar a JSON" placement="bottom">
  <Button variant="icon" aria-label="Exportar"><SaveIcon /></Button>
</Tooltip>
```

- `content` (vacío = no aparece), `children: ReactElement` (**un solo elemento
  que acepte `ref` y props del DOM**; se clona para añadir eventos y
  `aria-describedby`), `placement` (`top` def.; `top|bottom|left|right` y sus
  `-start`/`-end`, se voltea si no cabe), `delay` (`150` ms), `disabled`,
  `maxWidth` (`240` px), `className`.
- Aparece al pasar el ratón, al enfocar con teclado y al mantener pulsado en
  táctil; `Escape` lo cierra. Va en portal.
- Trampas: no envuelvas texto suelto ni un componente que no reenvíe `ref`
  (no se posiciona). **No es una etiqueta accesible**: el botón de solo icono
  sigue necesitando `aria-label`.

## Field

El envoltorio que usan todos los campos (etiqueta, control, error, ayuda).
Úsalo para que un control propio o de terceros tenga el mismo aspecto y la
misma accesibilidad.

```tsx
import { Field, useFieldIds, describedBy } from 'neogestify-ui-components';

function ColorField({ value, onChange, error }: Props) {
  const ids = useFieldIds(undefined, 'color');   // { id, labelId, errorId, helperId }
  return (
    <Field label="Color" htmlFor={ids.id} required
           error={error} errorId={ids.errorId}
           helperText="Color de la marca" helperId={ids.helperId}>
      <input id={ids.id} type="color" value={value} onChange={e => onChange(e.target.value)}
             aria-invalid={error ? true : undefined}
             aria-describedby={describedBy(ids, error, 'Color de la marca')} />
    </Field>
  );
}
```

| Prop | Uso |
|---|---|
| `label` + `htmlFor` | texto → `<label htmlFor>`. Sin `htmlFor` → `<p id={labelId}>` (para grupos: pon `aria-labelledby={ids.labelId}` en el contenedor) |
| `labelId` | id de ese `<p>` |
| `description` / `descriptionId` | texto **encima** del control; oculto si hay error |
| `helperText` / `helperId` | texto **debajo**; sustituido por el error |
| `error` / `errorId` | mensaje con `role="alert"` |
| `required` | asterisco en la etiqueta |
| `labelAside` | contenido a la derecha de la etiqueta (contadores, acciones) |
| `className` / `style` | del contenedor |

Trampas:
- `Field` **no conecta nada por sí solo**: los ids que le pasas tienen que ser
  los mismos que pones en el control (`id`, `aria-describedby`, `aria-invalid`).
  Sácalos siempre de `useFieldIds` y usa `describedBy(ids, error, helperText)`,
  que apunta al error cuando lo hay (la ayuda no se pinta y la referencia
  quedaría rota).
- Un `label` JSX se pinta tal cual, sin `<label>` ni id.

## Elegir el control

| Necesito… | Usa |
|---|---|
| Texto corto / largo | `Input` / `TextArea` |
| Número, cantidad, precio | `NumberInput` (no `Input type="number"`) |
| Rango continuo | `Slider` |
| 1 de pocas, visibles | `RadioGroup`; compacto en línea: `SegmentedControl` |
| 1 de una lista corta, móvil-friendly | `Select` |
| 1 o varias de una lista larga, con búsqueda | `Combobox` (`multiple`) |
| Varias de pocas | `CheckboxGroup` |
| Valores libres | `TagInput` |
| Sí/no que se envía con el formulario | `Checkbox` |
| Sí/no que se aplica al instante | `Switch` |
| Barra de herramientas / formato | `ToggleGroup` |
| Puntuación | `Rating` |
| Archivos | `FileDropzone` (o `Input type="file"` mínimo) |
