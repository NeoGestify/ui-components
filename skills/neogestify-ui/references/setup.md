# Instalación y configuración

Léelo al añadir `neogestify-ui-components` a un proyecto, al montarlo en un
framework concreto (Vite, Next.js, Astro, Remix/React Router, TanStack Start,
Storybook) o cuando los componentes salen sin estilos.

La librería **no envía CSS**. Publica JS precompilado (ESM + CJS + tipos) y su
código fuente en `src/`; tu Tailwind lee ese fuente y genera las clases. Todo lo
de este archivo sale de ahí.

## Instalar

```bash
npm i neogestify-ui-components react react-dom
npm i -D tailwindcss            # + @tailwindcss/vite o @tailwindcss/postcss
npm i sweetalert2               # ver la trampa de abajo
```

Peer dependencies (`package.json`):

| Paquete | Rango | Notas |
|---|---|---|
| `react`, `react-dom` | `^18 \|\| ^19` | |
| `tailwindcss` | `^4.3.3` | v4. Con v3, ver «Tailwind 3» abajo |
| `sweetalert2` | `^11` | Marcado **opcional** |

Dependencia propia: `tailwind-merge` (se instala sola).

**Trampa de `sweetalert2`:** es opcional solo si **no importas del paquete
raíz**. `'neogestify-ui-components'` reexporta las alertas, que importan
`sweetalert2` de forma estática, y esbuild (el pre-empaquetado de Vite) falla con
`Could not resolve "sweetalert2"` aunque no uses ninguna alerta. Dos salidas:

- Instálalo siempre (lo más simple; es lo que da por hecho el resto de la skill).
- O no lo instales e importa **solo de subrutas** que no lo arrastran: todas
  menos `/alerts` (`/html`, `/icons`, `/theme`, `/tokens`, `/config`, `/hooks`,
  `/calendar`, `/venue-map`, `/element-library-builder`).

## Tailwind v4: el CSS principal

```css
@import "tailwindcss";
@source "../node_modules/neogestify-ui-components/src";
@custom-variant dark (&:where(.dark, .dark *));
```

- `@source` es obligatorio: Tailwind v4 ignora `node_modules` al autodetectar.
  La ruta es **relativa al archivo CSS donde la escribes**, no a la raíz del
  proyecto. Es lo único que cambia entre frameworks.
- La variante `dark` por clase hace falta porque el tema se controla con la
  clase `.dark` en `<html>` (lo hace `ThemeProvider`). Sin ella, los `dark:` de
  la librería siguen a `prefers-color-scheme` del sistema e ignoran tu toggle.
  El README escribe `@variant dark (…);` sin cuerpo: Tailwind lo trata como
  `@custom-variant` y genera lo mismo.
- No hay `tailwind.config` ni CSS que importar de la librería. Los colores se
  cambian con variables `--nui-*` (ver `theming.md`).

## Imports

Todo sale del paquete raíz:

```tsx
import { Button, Modal, ThemeProvider, SaveIcon, cn } from 'neogestify-ui-components';
```

Subrutas (`exports` de `package.json`), por si prefieres importar por área.
Comparten chunks: mezclar raíz y subrutas no duplica código.

| Subruta | Contiene |
|---|---|
| `/html` | `Button`, `Input`, `Select`, `Table`, `DataTable`, `Modal`, `Drawer`, `Card`, `Tabs`, `Tooltip`, controles… |
| `/icons` | Iconos SVG (`SaveIcon`, `HomeIcon`…) |
| `/alerts` | `Alerta*`, `configureAlertas`, `InfoAlert` (requiere `sweetalert2`) |
| `/theme` | `ThemeProvider`, `useTheme`, `ThemeToggle`, `ThemeContext`, tipo `Theme` |
| `/tokens` | `cn`, `NUI_LAYERS`, tokens de clase (`bg`, `text`, `border`…), `NUI_DEFAULTS`, `applyNuiColors`, `nuiColorsToCss`, `resolveColor`, `motion`, `applyMotion`, `motionToCss`… |
| `/config` | `NuiConfigProvider`, `useNuiConfig`, `useMessage`, `DEFAULT_MESSAGES`, `EN_MESSAGES` |
| `/hooks` | Primitivas (`useControllableState`, `useDismiss`, `Portal`, `useAnchoredPosition`…) |
| `/calendar` | `Calendar`, `DatePicker`, `rangePresets`, utilidades de fecha |
| `/venue-map` | `VenueMapEditor`, `VenueMapViewer`, sus hooks y utilidades |
| `/element-library-builder` | `ElementLibraryBuilder` |

Ojo con la diferencia de nombres: `/theme` es el **contexto** (proveedor, hook,
toggle); `/tokens` son los **colores y utilidades** (código de `src/theme/`).

### `"use client"` y RSC

El `build` pone `"use client"` como primera línea de **todos** los archivos de
`dist` **excepto** los de `/tokens`. Consecuencias en Next.js App Router:

- Puedes renderizar `<Button>`, `<ThemeProvider>`… directamente desde un Server
  Component; pero las props función (`onClick`, `onChange`, `render`…) solo se
  pueden pasar desde un componente con `'use client'`.
- Lo que tenga que **ejecutarse en el servidor** (`nuiColorsToCss`,
  `motionToCss`, `cn`) impórtalo de **`neogestify-ui-components/tokens`**. Del
  paquete raíz llega como referencia de cliente y llamarlo desde un Server
  Component falla.
- En Vite verás avisos `Module level directives cause errors when bundled,
  "use client" was ignored`: son inofensivos fuera de RSC.

## Guías por framework

### Vite (React)

`vite.config.ts` con `@tailwindcss/vite` y `@vitejs/plugin-react`. `src/index.css`:

```css
@import "tailwindcss";
@source "../node_modules/neogestify-ui-components/src";
@custom-variant dark (&:where(.dark, .dark *));
```

Anti-parpadeo del tema en `index.html` (antes del bundle). Replica lo que hace
`ThemeProvider` con sus valores por defecto (`storageKey="theme"`,
`enableSystem`):

```html
<script>
  try {
    var t = localStorage.getItem('theme');
    if (t !== 'light' && t !== 'dark')
      t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var r = document.documentElement;
    r.classList.toggle('dark', t === 'dark');
    r.dataset.theme = t;
    r.style.colorScheme = t;
  } catch (e) {}
</script>
```

(El del README solo mira `localStorage` y cae en `light`: con el sistema en
oscuro y nada guardado, parpadea.)

### Next.js (App Router)

```bash
npm i -D tailwindcss @tailwindcss/postcss
```

```js
// postcss.config.mjs
export default { plugins: { '@tailwindcss/postcss': {} } };
```

`app/globals.css` (sube **un** nivel):

```css
@import "tailwindcss";
@source "../node_modules/neogestify-ui-components/src";
@custom-variant dark (&:where(.dark, .dark *));
```

`app/layout.tsx` (Server Component):

```tsx
import { ThemeProvider } from 'neogestify-ui-components';
import { nuiColorsToCss } from 'neogestify-ui-components/tokens'; // ¡/tokens!
import './globals.css';

const colors = { light: { accent: '#059669' }, dark: { accent: '#34d399' } };
const antiFlash = `try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.dataset.theme=t;r.style.colorScheme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: antiFlash }} />
        <style dangerouslySetInnerHTML={{ __html: nuiColorsToCss(colors) }} />
      </head>
      <body>
        <ThemeProvider colors={colors}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

`suppressHydrationWarning` en `<html>` porque el script y el proveedor cambian
su clase, `data-theme` y `style`. Los componentes que usan eventos van en
archivos `'use client'`.

`VenueMapEditor` y `ElementLibraryBuilder` miden el DOM al montar: cárgalos sin
SSR (desde un archivo `'use client'`, que es donde `ssr: false` está permitido):

```tsx
'use client';
import dynamic from 'next/dynamic';

export const VenueMapEditor = dynamic(
  () => import('neogestify-ui-components').then(m => m.VenueMapEditor),
  { ssr: false },
);
```

### Next.js (Pages Router)

Mismo CSS y PostCSS; importa el CSS en `pages/_app.tsx`. No hay Server
Components, así que nada de `'use client'`. `next/dynamic` con `ssr: false`
sigue valiendo para el editor de mapas. El script anti-parpadeo va en
`pages/_document.tsx`, dentro de `<Head>`.

### Astro

```bash
npx astro add react
npm i neogestify-ui-components
npm i -D tailwindcss @tailwindcss/vite
```

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({ integrations: [react()], vite: { plugins: [tailwindcss()] } });
```

`src/styles/global.css` (sube **dos** niveles):

```css
@import "tailwindcss";
@source "../../node_modules/neogestify-ui-components/src";
@custom-variant dark (&:where(.dark, .dark *));
```

Cada isla necesita directiva de cliente o no será interactiva:

```astro
---
import '../styles/global.css';
import { Calendar, VenueMapEditor } from 'neogestify-ui-components';
---
<Calendar client:load mode="range" />
<VenueMapEditor client:only="react" height="520px" />
```

`client:only="react"` para `VenueMapEditor` / `ElementLibraryBuilder`. Ojo: los
contextos (`ThemeProvider`, `NuiConfigProvider`) **no cruzan islas**; si un
componente usa `useTheme`, el proveedor tiene que estar dentro de la misma isla.

### Remix / React Router 7 y TanStack Start

Son Vite: el CSS es el de Vite (ruta relativa al archivo CSS). Impórtalo desde
`app/root.tsx` (Remix/RR7) o la ruta raíz `src/routes/__root.tsx` (TanStack):

```tsx
// Remix / React Router 7
import styles from './tailwind.css?url';
export const links = () => [{ rel: 'stylesheet', href: styles }];
```

Hacen SSR. Para `VenueMapEditor` / `ElementLibraryBuilder` (y cualquier
componente que falle en servidor con `window`/`document is not defined`),
móntalos solo en cliente. Sin depender de APIs del framework:

```tsx
import { lazy, Suspense, useEffect, useState } from 'react';

const VenueMapEditor = lazy(() =>
  import('neogestify-ui-components').then(m => ({ default: m.VenueMapEditor })),
);

export function MapaCliente(props: React.ComponentProps<typeof VenueMapEditor>) {
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  if (!montado) return null;
  return <Suspense fallback={null}><VenueMapEditor {...props} /></Suspense>;
}
```

### Storybook (builder de Vite)

```ts
// .storybook/main.ts
import tailwindcss from '@tailwindcss/vite';
export default {
  framework: '@storybook/react-vite',
  viteFinal: async config => { config.plugins?.push(tailwindcss()); return config; },
};
```

```ts
// .storybook/preview.ts
import '../src/index.css';   // el mismo CSS con @source
```

Para el modo oscuro, pon la clase `dark` en `document.documentElement` desde un
decorador (o envuelve las historias en `ThemeProvider`). Un `<div
className="dark">` alrededor de la historia no basta: lo que va en portal
(`Modal`, `Toast`, `Tooltip`, menús) se pinta fuera de ese `div`.

### Otros

| Stack | Qué hacer |
|---|---|
| CRA / Craco / Gatsby | PostCSS con `@tailwindcss/postcss` (Gatsby: + `gatsby-plugin-postcss`). Desde `src/index.css`: `@source "../node_modules/neogestify-ui-components/src"` |
| Monorepo | Apunta `@source` a la carpeta real del paquete (puede estar elevada: `../../../node_modules/…`). Compruébalo con `ls` desde la carpeta del CSS |
| Tailwind 3 | No hay `@source`: añade `'./node_modules/neogestify-ui-components/src/**/*.{ts,tsx}'` a `content` y `darkMode: 'class'`. Fuera del rango del peer (`^4.3.3`): npm avisará |
| Sin bundler / CDN | No soportado |

## Checklist: «las clases no aparecen»

1. **Ruta de `@source`** relativa al archivo CSS. Compruébala:
   `ls <carpeta-del-css>/<ruta-del-@source>` debe listar `components/`,
   `theme/`… Una ruta mala falla **en silencio**: los componentes salen a medias
   (solo con las clases que tu app usa por casualidad).
2. **¿Se importa ese CSS?** En el entry (Vite), `layout.tsx` (Next App),
   `_app.tsx` (Pages), `root.tsx` (Remix), `preview.ts` (Storybook).
3. **Reinicia el servidor de desarrollo** tras tocar `@source`.
4. **Modo oscuro no responde al toggle** → falta
   `@custom-variant dark (&:where(.dark, .dark *));` (sin ella, `dark:` sigue
   al sistema operativo), o falta `ThemeProvider`.
5. **Colores propios no se aplican** → las variables `--nui-*` deben estar en
   `:root` (o un ancestro) y con el nombre exacto (`theming.md`).
6. **`Could not resolve "sweetalert2"`** → instálalo o deja de importar del
   paquete raíz (ver arriba).
7. **Next App Router: «useState only works in a Client Component»** al
   importar la librería → versión anterior a 3.1.0 (sin `"use client"` en
   `dist`): actualiza o reexporta desde un archivo `'use client'`. Si el error
   es por pasar una función como prop o por un hook tuyo, el archivo que lo hace
   necesita `'use client'`.
8. Tu `className` no gana → los componentes usan `cn` (tailwind-merge), así que
   sí debería; si no, la clase no existe en el CSS (vuelve al punto 1: tus
   archivos también tienen que estar escaneados).
