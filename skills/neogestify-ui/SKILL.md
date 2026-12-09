---
name: neogestify-ui
description: Cómo usar neogestify-ui-components (React + Tailwind v4) en una app — instalación y configuración de Tailwind para que escanee el paquete, tema claro/oscuro y colores `--nui-*`, y la API exacta de sus componentes (Button, Input, Select, Form, Table, DataTable, Modal, Card, Tabs, Dropdown, Popover, Toast, Drawer, CommandPalette, Combobox, controles, iconos, alertas SweetAlert2, Calendar/DatePicker, VenueMapEditor/VenueMapViewer…). Úsala cuando el proyecto dependa de `neogestify-ui-components`, al escribir o arreglar pantallas con sus componentes, cuando sus clases no se vean, o al elegir qué componente usar para algo.
---

# neogestify-ui-components

Librería de componentes React 18/19 que **no envía CSS**: emite clases de
Tailwind v4 que compila el proyecto que la usa. Casi todos los fallos de
integración salen de ahí.

## Antes de escribir código

1. Comprueba que el proyecto la tiene (`package.json`) y mira la versión: esta
   skill describe la 3.11. Si dudas de una prop, la verdad está en los tipos
   del paquete: `node_modules/neogestify-ui-components/src/…` (se publica el
   código fuente, con comentarios).
2. Abre la referencia del área que vas a tocar (tabla de abajo) **antes** de
   escribir: las props tienen nombres concretos y no siempre los que esperarías.
3. Si existe un componente para lo que necesitas, úsalo en vez de rehacerlo con
   `div`s: ya resuelve foco, teclado, accesibilidad, modo oscuro y móvil.

## Las reglas que más se rompen

- **Tailwind tiene que escanear el paquete.** En el CSS principal, con la ruta
  relativa desde ese archivo hasta `node_modules`:
  ```css
  @import "tailwindcss";
  @source "../node_modules/neogestify-ui-components/src";
  @custom-variant dark (&:where(.dark, .dark *));
  ```
  (`@variant dark (…);`, como aparece en el README del paquete, genera lo
  mismo en Tailwind 4.3.)
  Sin `@source` los componentes salen sin estilos o a medias (solo con las
  clases que tu app ya usa por casualidad). Es lo primero que hay que mirar
  cuando «no se ve bien». Detalles por framework en `references/setup.md`.
- **Modo oscuro por clase** `.dark` en `<html>`, gestionada por
  `ThemeProvider` (`useTheme`, `ThemeToggle`). No uses la variante `media`.
- **Peer dependencies:** `react`, `react-dom`, `tailwindcss` v4 y, en la
  práctica, `sweetalert2`. Figura como opcional, pero la entrada raíz
  (`'neogestify-ui-components'`) reexporta las alertas, que lo importan de forma
  estática: sin instalarlo, el bundler falla con `Could not resolve
  "sweetalert2"` aunque no uses ninguna alerta. Solo se puede prescindir de él
  importando únicamente de subrutas distintas de `/alerts`.
- **Colores:** no metas grises de Tailwind para «parecerte» a la librería.
  Usa sus tokens (`bg.surface`, `text.muted`, `border.subtle`…) o sus variables
  `--nui-*`, y retematiza con `ThemeProvider colors={…}` o `applyNuiColors`.
  Así tu pantalla sigue al tema y al modo oscuro (`references/theming.md`).
- **`className` gana.** Los componentes combinan clases con `cn`
  (tailwind-merge), así que tu `className` sustituye a la clase equivalente de
  la librería en vez de pelearse con ella. Usa `cn` (exportado) en tus propios
  envoltorios.
- **Next.js / RSC:** todo el paquete lleva `"use client"` salvo la subruta
  `/tokens`. Puedes renderizar sus componentes desde un Server Component, pero
  las props función (`onClick`, `onChange`…) solo se pasan desde un componente
  cliente. Lo que se ejecuta en el servidor (`nuiColorsToCss`, `motionToCss`,
  tokens) se importa de `'neogestify-ui-components/tokens'`, no de la raíz.
- **Las alertas se llaman en español** (`AlertaExito`, `AlertaError`,
  `AlertaConfirmacion`…): es su nombre público, no lo «traduzcas».
- **Imports:** todo sale de `'neogestify-ui-components'`. Existen subrutas
  (`/html`, `/icons`, `/alerts`, `/theme`, `/tokens`, `/config`, `/hooks`,
  `/calendar`, `/venue-map`, `/element-library-builder`) y no duplican código;
  sigue el estilo que ya use el proyecto.

## Referencias

| Archivo | Ábrelo para |
|---|---|
| `references/setup.md` | Instalar, configurar Tailwind por framework (Vite, Next, Astro, Remix, TanStack, Storybook), imports y «las clases no aparecen» |
| `references/theming.md` | Tema claro/oscuro, colores `--nui-*`, tokens, `NuiConfigProvider` (idioma y textos), animaciones y movimiento reducido |
| `references/forms.md` | Button, Input, TextArea, Form, Select, Combobox, Checkbox/Radio y sus grupos, Switch, Slider, NumberInput, TagInput, Rating, FileDropzone, ToggleGroup, SegmentedControl, Tooltip, `Field` y el formato de opciones común |
| `references/data.md` | Table, DataTable, Modal, Loading |
| `references/display-navigation.md` | Card, Avatar, Badge, Alert, Skeleton, Progress, Tabs, Accordion, Collapsible, Stepper, Timeline, Tree, ScrollArea, Breadcrumb, Pagination, Divider, EmptyState, Stat, Kbd |
| `references/overlays.md` | Dropdown, Popover, Toast, CommandPalette, Drawer, capas (`zIndex`) y las primitivas para construir componentes propios (`Portal`, `useDismiss`, `useAnchoredPosition`…) |
| `references/alerts-icons-calendar.md` | Alertas SweetAlert2 e `InfoAlert`, la lista de iconos SVG, Calendar y DatePicker |
| `references/venuemap.md` | Planos de recintos: `VenueMapEditor`, `VenueMapViewer` (reservas, estados, leyenda), API por ref, exportar a PNG/SVG, `ElementLibraryBuilder` |

Para **crear librerías de piezas** del plano (mesas, sillas, puestos, iconos
SVG) usa la skill hermana `venuemap-libreria`, que viaja junto a esta.

## Antes de dar por terminado

- [ ] El CSS tiene `@source` hacia el paquete y la variante `dark` por clase.
- [ ] Cada prop que usaste existe con ese nombre (referencia o tipos del paquete).
- [ ] Nada de colores crudos de Tailwind donde había un token o un componente.
- [ ] Se ve en claro y en oscuro, y en un ancho de móvil.
- [ ] Los campos tienen etiqueta (`label`) y los botones de solo icono, `aria-label`.
