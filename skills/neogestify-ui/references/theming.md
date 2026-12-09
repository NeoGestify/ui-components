# Tema, colores, textos y animaciones

Léelo antes de cambiar colores de la librería, montar el modo oscuro, traducir
sus textos, pintar tus propios componentes con sus colores o tocar las
animaciones.

Todo se importa del paquete raíz. En servidor (RSC, SSR) importa las funciones
puras de `neogestify-ui-components/tokens`, que es la única entrada sin
`"use client"` (ver `setup.md`).

## Colores: variables `--nui-*`

Cada color de la librería es una clase que lee una variable CSS con el color por
defecto como reserva: `bg-[var(--nui-surface,#fff)] dark:bg-[var(--nui-surface-dark,…)]`.
Sin declarar nada se ve igual que siempre; declarando variables se retematiza
todo (botones, campos, calendario, pestañas, anillos de foco, alertas, chrome
del editor de mapas).

Regla de nombres: `--nui-<token>` para claro, `--nui-<token>-dark` para oscuro.
Cualquier color CSS (hex, `rgb()`, `oklch()`, `color-mix()`).

```css
:root {
  --nui-accent: #059669;        --nui-accent-dark: #10b981;
  --nui-accent-hover: #047857;  --nui-accent-hover-dark: #34d399;
  --nui-accent-text: #059669;   --nui-accent-text-dark: #34d399;
  --nui-accent-soft: #ecfdf5;   --nui-accent-soft-dark: rgb(16 185 129 / .18);
  --nui-ring: #10b981;          --nui-ring-dark: #34d399;
}
```

Las variables `-dark` se aplican cuando hay `.dark` en un ancestro; las dos
pueden vivir en `:root`. No hace falta un bloque `.dark { … }`.

### Tokens (`NuiToken`, `src/theme/tokens.ts`)

| Grupo | Tokens |
|---|---|
| Superficies | `surface` (tarjetas, paneles, campos), `surface-muted` (cabeceras, prefijos), `surface-hover`, `surface-sunken` (fondo de página), `surface-band` (cabecera/pie dentro de modal/drawer/card; sin definir sigue a `surface`), `surface-inverted` + `text-on-inverted` (cabecera de tabla invertida), `skeleton` |
| Bordes | `border` (campos), `border-subtle` (separadores) |
| Texto | `text`, `text-muted` (etiquetas), `text-subtle` (ayuda, placeholder), `text-faint` (iconos decorativos) |
| Acento | `accent`, `accent-hover`, `accent-fg` (texto sobre acento), `accent-text`, `accent-text-hover`, `accent-soft` (tintes, banda de rango), `accent-subtle` (bordes), `ring`, `ring-offset` |
| Semánticos | `danger`, `danger-hover`, `danger-text`, `danger-text-hover`, `danger-subtle`; `success`, `success-hover`, `success-text`; `warning`, `warning-hover`, `warning-text`; `info`, `info-text`; `over` (naranja: valor pasado de su escala) |
| Velo | `scrim` (fondo de modales/drawers) |

Por defecto: grises e índigo de Tailwind v4. Valores exactos en `NUI_DEFAULTS`
(`[claro, oscuro]` por token) o `defaultColor(token, 'light' | 'dark')`.

**Trampa de los hover:** en claro `*-hover` oscurece; en oscuro **aclara**. Si
redefines un `*-hover`, redefine también su `-dark` con un tono más claro, o el
hover en oscuro parecerá deshabilitado.

### Desde JavaScript

Colores que vienen de una API o de ajustes de usuario:

```tsx
import { ThemeProvider } from 'neogestify-ui-components';

<ThemeProvider colors={{
  light: { accent: '#059669', 'accent-hover': '#047857' },
  dark:  { accent: '#34d399' },
}}>
  <App />
</ThemeProvider>
```

Fuera de React (tipo `NuiColors = { light?: Partial<Record<NuiToken,string>>; dark?: … }`):

```ts
import { applyNuiColors, nuiColorsToCss, resolveColor } from 'neogestify-ui-components';

const deshacer = applyNuiColors({ light: { accent: '#059669' } });  // escribe en <html>; 2º arg opcional: elemento
nuiColorsToCss({ light: { accent: '#059669' } });  // ":root{--nui-accent:#059669}"; 2º arg: selector
resolveColor('accent');           // color efectivo ahora (variable o defecto), para SVG/canvas/libs externas
```

- Los tokens desconocidos se **ignoran en silencio**: un typo
  (`accentHover` en vez de `'accent-hover'`) no da error, simplemente no pinta.
- `ThemeProvider colors` aplica en un efecto: en SSR hay un frame con los
  colores por defecto. Para evitarlo, inyecta también
  `nuiColorsToCss(colors)` en un `<style>` del `<head>` (importado de
  `/tokens` si es un Server Component; ejemplo completo en `setup.md`).
- Otras utilidades: `cssVarName(token, scheme)`, `toCssVars(colors)`,
  `activeScheme()` (lee `.dark`/`data-theme`/localStorage).

### Lo que no son clases

- **Alertas SweetAlert2:** leen las variables al llamarse (`surface-muted`,
  `text`, `accent`, `danger`). Nada que configurar.
- **Lienzo de `VenueMapEditor`:** el SVG no usa las variables; tiene su prop
  `palette={{ light: {…}, dark: {…} }}` (se mezcla con la paleta activa). Claves
  en `VenuePalette`: `canvasBg`, `gridMinor`, `gridMajor`, `artboardFill`,
  `artboardStroke`, `artboardShadowOpacity`, `wallFill`, `wallStroke`,
  `wallMaterials`, `accent`, `handleFill`, `label`, `previewFill`, `guide`,
  `statusColors`. Base en `VENUE_PALETTES` / `resolvePalette`.

### Contraste

La librería no valida tus colores. Mantén ≥ 4.5:1 en: `text` sobre `surface`,
`accent-fg` sobre `accent`, `accent-text` sobre `surface`, `text-subtle` sobre
`surface`, en claro **y** en oscuro. Si cambias `accent` a un tono claro
(amarillo, verde lima), cambia también `accent-fg` a oscuro.

## Modo oscuro: `ThemeProvider`, `useTheme`, `ThemeToggle`

```tsx
import { ThemeProvider, ThemeToggle, useTheme } from 'neogestify-ui-components';

<ThemeProvider>            {/* una vez, en la raíz */}
  <App />
</ThemeProvider>

function Header() {
  const { theme, toggleTheme, setTheme } = useTheme();  // theme: 'light' | 'dark'
  return <nav><ThemeToggle /></nav>;
}
```

Props de `ThemeProvider`:

| Prop | Tipo | Defecto | |
|---|---|---|---|
| `defaultTheme` | `'light' \| 'dark'` | `'light'` | Primer render y SSR |
| `enableSystem` | `boolean` | `true` | Sin tema guardado, usa `prefers-color-scheme` |
| `storageKey` | `string` | `'theme'` | Clave de `localStorage` |
| `colors` | `NuiColors` | — | Ver arriba |
| `animations` | `boolean` | `true` | `false` = todo instantáneo |
| `motion` | `MotionOptions` | — | `{ duration, durationFast, blur }` globales |

Qué hace: pone en `<html>` la clase `.dark`, `data-theme` y `style.colorScheme`
(esto último hace que `<select>`, scrollbars y controles nativos salgan oscuros),
guarda en `localStorage`, y sincroniza entre pestañas. No lee `localStorage`
durante el render (seguro con SSR).

Trampas:

- **`useTheme` fuera del proveedor lanza** `useTheme must be used within a
  ThemeProvider`. `ThemeToggle` usa `useTheme`, así que también.
- **El primer render usa `defaultTheme`** y su efecto lo escribe en `<html>`
  antes de leer `localStorage`; puede verse un frame del tema equivocado. Añade
  el script anti-parpadeo (`setup.md`) y, en apps solo cliente, puedes pasar
  `defaultTheme={document.documentElement.classList.contains('dark') ? 'dark' : 'light'}`.
- **`enableSystem` solo actúa en la primera visita:** el proveedor guarda el
  tema en cuanto monta, y a partir de ahí manda lo guardado. No sigue cambios
  posteriores del sistema.
- `ThemeToggle` no acepta props y sus `aria-label`/`title` están fijos en
  español («Cambiar a modo oscuro/claro»). Para otro idioma o aspecto, haz tu
  botón con `useTheme().toggleTheme`.
- No pongas `.dark` a mano en otro sitio si usas el proveedor: lo sobrescribe.

## Textos e idioma: `NuiConfigProvider`

Los textos que la librería escribe sola vienen en español. Cámbialos con:

```tsx
import { NuiConfigProvider, EN_MESSAGES } from 'neogestify-ui-components';

<NuiConfigProvider messages={EN_MESSAGES}>          {/* todo en inglés */}
<NuiConfigProvider messages={{ loading: 'Guardando…' }}>  {/* solo uno */}
```

- `messages` es `Partial<NuiMessages>` y se **mezcla** con el proveedor de
  arriba (o con `DEFAULT_MESSAGES`): se pueden anidar para cambiar un texto en
  una zona. Es opcional: sin proveedor se usan los valores por defecto.
- Claves de `NuiMessages`: `loading`, `close`, `clear`, `confirm`, `cancel`,
  `deny`, `previous`, `next`, `empty`, `noResults`, `select`, `required`,
  `increment`, `decrement`, `remove`, `search`, `dropFiles`, `expand`,
  `collapse`.
- La prop suelta del componente gana sobre el diccionario (`Button
  loadingText`, `Input clearLabel`).
- En tus componentes: `useMessage('close')` o `useMessage('close', propLabel)`;
  `useNuiConfig().messages` para el objeto entero.

**Lo que `NuiConfigProvider` NO traduce** (comprobado en el código):

- **Alertas:** son funciones, no leen contexto. Configúralas una vez al
  arrancar con `configureAlertas({ confirm: 'OK', cancel: 'Cancel', deny: 'No' })`.
  Y eso solo afecta a `Alerta(...)` genérica: los atajos llevan sus botones
  fijos en español (`AlertaExito`/`AlertaError` «Aceptar», `AlertaInfo`
  «Entendido», `AlertaAdvertencia` «Sí, continuar»/«Cancelar»,
  `AlertaConfirmacion` «Sí»/«No»). Para otro idioma usa `Alerta({ …,
  confirmButtonText, cancelButtonText })`.
- **`Pagination`:** usa su prop `labels={{ previous, next, page, of }}`; las
  claves `previous`/`next` del diccionario no las lee.
- **`Calendar` / `DatePicker`:** `labels` (base en `DEFAULT_LABELS`) y `locale`.
- **`ThemeToggle`:** fijo en español (ver arriba).
- Las claves `required`, `confirm`, `cancel`, `deny`, `previous`, `next` no las
  consume ningún componente vía contexto en esta versión.

## Utilidades para tus componentes

Si Tailwind escanea el paquete (`setup.md`), las clases de los tokens ya están
en tu CSS y puedes usarlas para que tus pantallas sigan al tema y al modo
oscuro, en vez de copiar grises de Tailwind:

```tsx
import { cn, bg, text, border, focusRing } from 'neogestify-ui-components';

<div className={cn('rounded-lg border p-4', bg.surface, border.subtle, text.base, isActive && bg.accentSoft)} />
```

| Export | Claves |
|---|---|
| `bg` | `surface`, `surfaceMuted`, `surfaceSunken`, `surfaceBand`, `surfaceHover`, `accent`, `accentSoft`, `danger`, `success`, `warning`, `info`, `over`, `inverted`, `skeleton` |
| `bgHover` | `surface`, `accent`, `accentSoft`, `danger` · `bgHoverOf`: `success`, `warning` |
| `text` | `base`, `muted`, `subtle`, `faint`, `accent`, `onAccent`, `danger`, `success`, `warning`, `info`, `onInverted` |
| `textHover` | `base`, `muted`, `accent`, `danger` |
| `border` | `base`, `subtle`, `accent`, `danger`, `accentSubtle`, `dangerSubtle` · `borderHover`: `base`, `accent` · `borderSoft`: `accent`, `danger`, `success`, `warning` |
| Sueltos (string) | `placeholder`, `focusRing`, `focusVisibleRing`, `focusVisibleOutline` (para `<tr>`/`<td>`), `ringAccent`, `ringOffset` |
| Otros | `divide.base`, `focusBorder.accent`/`.danger`, `focusRingOf.danger`/`.success`/`.warning`, `t` (todo junto) |

- `cn(...)` une clases (strings, arrays, objetos `{ clase: bool }`, falsy) y
  resuelve conflictos con tailwind-merge: la última gana. Úsalo al envolver
  componentes para que el `className` del consumidor pise al tuyo.
- **No construyas clases con plantillas** (`` `bg-[var(--nui-${x})]` ``):
  Tailwind solo genera clases que ve literales en el código. Usa los objetos
  de arriba o escribe la clase completa.
- `NUI_LAYERS` = `{ modal: 50, popover: 60, tooltip: 70, toast: 80 }`: los
  `z-index` de la librería fuera de la top layer. Algo tuyo que deba quedar
  encima de un modal pero debajo de un toast: entre 50 y 80.

## Animaciones

Todo lo que se mueve lee tres variables:

| Variable | Defecto | Controla |
|---|---|---|
| `--nui-duration` | `200ms` | Transiciones normales (modales, acordeones, pestañas…) |
| `--nui-duration-fast` | `120ms` | Gestos cortos (tooltip, menú, colores) |
| `--nui-blur` | `8px` | Desenfoque del velo de modales y drawers |

Global, de más amplio a más concreto:

```css
:root { --nui-duration: 320ms; --nui-blur: 0px; }
```

```tsx
<ThemeProvider animations={false}>                      {/* todo instantáneo */}
<ThemeProvider motion={{ duration: 320, blur: 12 }}>    {/* número = ms / px */}
```

```ts
import { applyMotion, motionToCss } from 'neogestify-ui-components';
const deshacer = applyMotion(false);         // instantáneo; devuelve deshacer
applyMotion({ duration: 320, blur: false }); // blur:false → 0px
applyMotion(true);                           // borra lo aplicado → defectos
motionToCss(false);                          // CSS para <style> en SSR (de /tokens en RSC)
```

Por componente, prop `animate` (`AnimateProp`):

```tsx
<Modal animate={false} />                 // instantáneo
<Modal animate={400} />                   // 400 ms (y durationFast = 240: mantiene la proporción)
<Drawer animate={{ duration: 500 }} blur={20} />
<Modal blur={false} />                    // sin desenfoque (Modal y Drawer: blur?: number | false)
```

- `animate` escribe las variables en línea, así que **cascadea**: puesto en un
  `Card` o contenedor animable afecta a lo de dentro.
- La aceptan: `Accordion`, `Button`, `Card`, `Checkbox(Group)`, `Collapsible`,
  `Combobox`, `DataTable`, `DatePicker`, `Drawer`, `Dropdown`, `FileDropzone`,
  `Modal`, `NumberInput`, `Popover`, `Progress`, `Radio(Group)`, `Rating`,
  `SegmentedControl`, `Slider`, `Stepper`, `Switch`, `Tabs`, `TagInput`,
  `Timeline`, `ToggleGroup`, `Tooltip`, `Tree`.
- `0ms` no quita la transición, la hace instantánea: el estado final es el
  mismo. Nada depende de que la animación corra.
- **Reduced motion:** todas las transiciones llevan
  `motion-reduce:transition-none`. Quien tenga «reducir movimiento» en el
  sistema no ve animaciones sin configurar nada; `animations={false}` es la
  decisión del producto y no hace falta para accesibilidad.
- Para sincronizar algo en JS: `motionDuration()` / `motionDuration(true)` (ms
  efectivos) y `motionBlur()` (px).
- En tus componentes: fragmentos `motion.enter`, `enterFast`, `fade`,
  `transform`, `collapse`, `size`, `colors`, `control`, `scrim` (ya llevan la
  duración y `motion-reduce`), y `withMotionStyle(animate, style)` /
  `AnimatableProps` para dar a tu componente la misma prop `animate`.
