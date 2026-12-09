# UI Components

Reusable UI component library built with React, Tailwind CSS and SweetAlert2.

## Features

- Pre-styled HTML components (Button, Input, TextArea, Form, Select, Table, Modal, Loading)
- **`DataTable`**: sorting, search, pagination and selection over your records
- Presentation components (Card, Avatar, Badge, Alert, Skeleton, Progress, Timeline)
- Navigation and structure (Tabs, Accordion, Collapsible, Breadcrumb, Pagination, Stepper, Tree, ScrollArea) with full keyboard support
- Form controls (Switch, Checkbox, Radio, NumberInput, Slider, TagInput, Rating, FileDropzone, ToggleGroup, and their group versions) sharing one option type and one `Field` wrapper
- Floating layers (Dropdown, Popover, Tooltip, Toast, Drawer, CommandPalette) that survive inside a modal
- The primitives the library is built on, exported at `/hooks`
- **Animations** on everything that moves, switchable globally and per component
- SVG icon collection (80+ icons)
- Preconfigured SweetAlert2 alerts + InfoAlert component
- Theme system (light/dark) with a Context Provider
- **Configurable colors**: every color is a CSS variable you can override — no CSS import, no config file
- Interactive venue map editor (VenueMapEditor/VenueMapViewer) with full touch support (pinch-zoom, two-finger pan)
- Element library builder (ElementLibraryBuilder)
- Mobile-friendly calendar and date picker (Calendar/DatePicker) with single, multiple and range selection
- Light/dark mode support
- TypeScript included
- Compatible with Tailwind CSS 4.x

## Installation

### NPM
```bash
npm i neogestify-ui-components
```

### BUN
```bash
bun add neogestify-ui-components
```

## Setup

### 1. Make sure Tailwind CSS is set up in your project

```bash
bun add -D tailwindcss
```

Your project must have Tailwind configured, since the components only use Tailwind classes (no compiled CSS is shipped).

### 2. Configure Tailwind to scan the library's source

**⚠️ IMPORTANT:** This library requires Tailwind to scan its source files.

In your main CSS file (e.g. `src/index.css`):

```css
@import "tailwindcss";

@source "../node_modules/neogestify-ui-components/src";

@theme {
    /* Tailwind v4 dark mode configuration */
}

@variant dark (&:where(.dark, .dark *)) {
    /* dark mode variant */
}
```

**Add this script to your index.html**

It mirrors what `ThemeProvider` does with its defaults (`storageKey="theme"`,
`enableSystem`): the stored theme if there is one, the system preference
otherwise.

```html
<script>
  // Prevent the flash of the wrong theme before React mounts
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

### 3. Install the peer dependencies

```bash
bun add react react-dom
```

`sweetalert2` is marked as an **optional** peer, but only the `Alerta*`
functions and `InfoAlert` use it at runtime. **The root entry point
(`neogestify-ui-components`) re-exports the alerts, which import `sweetalert2`
statically**, so if you import from the root your bundler has to resolve it —
esbuild (and so Vite's dev pre-bundling) fails with
`Could not resolve "sweetalert2"` even if you never call an alert.

```bash
bun add sweetalert2
```

To skip it, import only from the [subpaths](#subpath-imports): every one of them
except `/alerts` works without `sweetalert2`.

---
---

## Theming (custom colors)

Every color in the library is a CSS variable with the current color as its
fallback, so **an existing project keeps working with zero changes** and a new
one can retint the whole library by declaring a handful of variables.

### The quick version

```css
/* your stylesheet — nothing to import from the library */
:root {
  --nui-accent:            #059669;   /* light theme */
  --nui-accent-hover:      #047857;
  --nui-accent-text:       #059669;
  --nui-accent-soft:       #ecfdf5;

  --nui-accent-dark:       #10b981;   /* dark theme  */
  --nui-accent-hover-dark: #059669;
  --nui-accent-text-dark:  #34d399;
  --nui-accent-soft-dark:  rgb(16 185 129 / .18);
}
```

Buttons, inputs, calendar, tabs, focus rings and the map editor chrome all
follow. Anything you don't declare keeps its default.

The naming rule is always the same: `--nui-<token>` for the light theme,
`--nui-<token>-dark` for the dark one. Values can be any CSS color — hex,
`rgb()`, `oklch()`, `color-mix()`.

### From JavaScript

Useful when the colors come from an API or from user settings:

```tsx
import { ThemeProvider } from 'neogestify-ui-components';

<ThemeProvider colors={{
  light: { accent: '#059669', 'accent-hover': '#047857' },
  dark:  { accent: '#34d399' },
}}>
  <App />
</ThemeProvider>
```

Or imperatively, outside React:

```ts
import { applyNuiColors, nuiColorsToCss, resolveColor } from 'neogestify-ui-components';

const undo = applyNuiColors({ light: { accent: '#059669' } });  // returns an undo fn
nuiColorsToCss({ light: { accent: '#059669' } });               // ":root{--nui-accent:#059669}" — for SSR
resolveColor('accent');                                          // the color actually in effect right now
```

For SSR, put `nuiColorsToCss(...)` in a `<style>` in your `<head>` so the colors
are right on the first paint instead of after hydration. From a React Server
Component, import it from **`neogestify-ui-components/tokens`**: that is the
only entry point without `"use client"`, so it is the only one whose functions
can actually run on the server.

```tsx
import { nuiColorsToCss } from 'neogestify-ui-components/tokens';

<style dangerouslySetInnerHTML={{ __html: nuiColorsToCss({ light: { accent: '#059669' } }) }} />
```

### Tokens

| Token | Role | Default (light / dark) |
|-------|------|------------------------|
| `surface` | Cards, panels, inputs | white / gray-800 |
| `surface-muted` | Headers, footers, prefixes | gray-50 / gray-700 |
| `surface-hover` | Row and button hover | gray-100 / gray-700 |
| `surface-sunken` | Page background | gray-100 / gray-900 |
| `surface-band` | Header and footer **inside** a panel (modal, drawer, card footer); unset, it follows `surface` | white / gray-800 |
| `surface-inverted` | Inverted table header | gray-800 / gray-900 |
| `skeleton` | Loading placeholders (`Skeleton`, `Table` while loading) | gray-200 / gray-700 |
| `border` | Field borders | gray-300 / gray-600 |
| `border-subtle` | Separators, dividers | gray-200 / gray-700 |
| `text` | Main text | gray-900 / white |
| `text-muted` | Labels, cells | gray-700 / gray-300 |
| `text-subtle` | Helper text, placeholders | gray-500 / gray-400 |
| `text-faint` | Decorative icons | gray-400 / gray-500 |
| `accent` | Primary buttons, selection | indigo-600 / indigo-500 |
| `accent-hover` | Accent hover | indigo-700 / indigo-600 |
| `accent-fg` | Text on accent | white / white |
| `accent-text` | Accent-coloured text | indigo-600 / indigo-400 |
| `accent-text-hover` | Accent text hover | indigo-700 / indigo-300 |
| `accent-soft` | Tints (range band, chips) | indigo-50 / indigo-500 15 % |
| `accent-subtle` | Accent borders | indigo-100 / indigo-800 |
| `ring` / `ring-offset` | Focus ring and its gap | indigo-500 / indigo-400 |
| `danger`, `danger-hover`, `danger-text`, `danger-text-hover`, `danger-subtle` | Errors, destructive actions | red |
| `success`, `success-hover`, `success-text` | Confirmation | green |
| `warning`, `warning-hover`, `warning-text` | Warnings | yellow |
| `info`, `info-text` | Information | blue |
| `over` | A value past its scale (distinct from `warning`, which means "below the minimum") | orange-600 / orange-500 |
| `text-on-inverted` | Text on `surface-inverted` | gray-100 / gray-100 |
| `scrim` | Modal/overlay backdrop | gray-900 |

Import `NUI_DEFAULTS` if you need the exact default values.

> **Hover tokens go the other way in dark mode.** In light, `*-hover` darkens the
> resting colour; in dark it lightens it, because darkening against a dark
> background reads as "disabled" rather than "hovered". If you override a
> `*-hover` variable, override its `-dark` counterpart too.

### The map canvas

The editor's SVG can't use Tailwind classes in `fill`/`stroke`, so its colors
travel through a prop instead. It merges with the active theme's palette, so you
only pass what you want to change:

```tsx
<VenueMapEditor
  palette={{
    light: { accent: '#059669', gridMinor: '#e7f5ee' },
    dark:  { accent: '#34d399' },
  }}
/>
```

Available keys: `canvasBg`, `gridMinor`, `gridMajor`, `artboardFill`,
`artboardStroke`, `artboardShadowOpacity`, `wallFill`, `wallStroke`,
`wallMaterials` (per material, merged one by one), `accent`, `handleFill`,
`label`, `previewFill`, `guide` (smart guides while dragging) and
`statusColors` (element fill per `elementStatus`, merged one by one; custom
states allowed, e.g. `{ vip: '#c084fc' }`). `VENUE_PALETTES` and
`resolvePalette` are exported if you'd rather start from the defaults.

### Alerts

The SweetAlert2 alerts paint their own DOM outside Tailwind, so they read the
variables at call time: background from `surface-muted`, text from `text`,
buttons from `accent` / `danger`. Nothing to configure — set the variables and
the alerts follow.

### Contrast

The library can't validate the colors you pick. Keep at least 4.5:1 on these
pairs: `text` over `surface`, `accent-fg` over `accent`, `accent-text` over
`surface`, and `text-subtle` over `surface`.


## Framework guides

The library ships **prebuilt** ESM + CJS + types, so no framework needs to
transpile it. Two things are always true, whatever the stack:

1. **Tailwind must scan the library's source.** The `@source` path is resolved
   **relative to the CSS file** where you write it — that is what changes from
   one framework to the next.
2. **The components are client-side.** They use `useState`, `useEffect`,
   `ResizeObserver`, pointer events and (for the alerts) SweetAlert2, so they
   need to run in the browser.

### Vite (React)

`src/index.css`:

```css
@import "tailwindcss";
@source "../node_modules/neogestify-ui-components/src";
@variant dark (&:where(.dark, .dark *));
```

Nothing else: `vite.config.ts` only needs `@tailwindcss/vite` and
`@vitejs/plugin-react`.

### Next.js (App Router)

`app/globals.css` — note the path only goes up **one** level:

```css
@import "tailwindcss";
@source "../node_modules/neogestify-ui-components/src";
@variant dark (&:where(.dark, .dark *));
```

Every file in `dist` starts with a `"use client"` directive (since 3.1.0), except
the `/tokens` entry point. So you can render the components straight from a
Server Component — `<ThemeProvider>`, `<Button>`, `<Calendar mode="range" />` —
as long as you only pass serializable props. Anything that takes a function
(`onClick`, `onChange`, render props) has to be used from a file marked
`'use client'`:

```tsx
'use client';
import { Button, Calendar } from 'neogestify-ui-components';

export function BookingForm() {
  return <Calendar mode="range" onChange={value => console.log(value)} />;
}
```

What has to **run** on the server — `nuiColorsToCss()`, `motionToCss()`, `cn()` —
must be imported from `neogestify-ui-components/tokens`. From the root entry it
arrives as a client reference, and calling it from a Server Component fails.

`VenueMapEditor` and `ElementLibraryBuilder` measure the DOM on mount, so if
you hit a hydration mismatch, load them without SSR:

```tsx
'use client';
import dynamic from 'next/dynamic';

const VenueMapEditor = dynamic(
  () => import('neogestify-ui-components').then(m => m.VenueMapEditor),
  { ssr: false },
);
```

Avoid the flash of the wrong theme by setting the class before React hydrates —
in `app/layout.tsx`. The script mirrors `ThemeProvider`'s defaults: the stored
theme, or the system preference when nothing is stored:

```tsx
import { ThemeProvider } from 'neogestify-ui-components';

const antiFlash = `try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.dataset.theme=t;r.style.colorScheme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: antiFlash }} />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

Install with `@tailwindcss/postcss` (Next.js compiles CSS through PostCSS):

```bash
npm i neogestify-ui-components react react-dom
npm i -D tailwindcss @tailwindcss/postcss
```

```js
// postcss.config.mjs
export default { plugins: { '@tailwindcss/postcss': {} } };
```

### Next.js (Pages Router)

Same CSS, imported from `pages/_app.tsx`. There are no Server Components here,
so no `'use client'` is needed — but `next/dynamic` with `ssr: false` still
applies to the map editor. The anti-flash script goes in `pages/_document.tsx`,
inside `<Head>`.

### Astro

```bash
npm create astro@latest
npx astro add react
npm i neogestify-ui-components
npm i -D tailwindcss @tailwindcss/vite
```

`astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
});
```

`src/styles/global.css` — from `src/styles/` you go up **two** levels:

```css
@import "tailwindcss";
@source "../../node_modules/neogestify-ui-components/src";
@source "../../src";
@variant dark (&:where(.dark, .dark *));
```

Astro renders islands as static HTML by default, so every component needs a
**client directive** or it will not be interactive:

```astro
---
import '../styles/global.css';
import { Calendar } from 'neogestify-ui-components';
import { VenueMapEditor } from 'neogestify-ui-components';
---
<Calendar client:load mode="range" />
<VenueMapEditor client:only="react" height="520px" />
```

Use `client:only="react"` for `VenueMapEditor` / `ElementLibraryBuilder`: they
measure their container, so there is nothing useful to prerender.

### Remix / React Router v7

Vite-based, so the CSS setup is the Vite one. Import the stylesheet from
`app/root.tsx` and, since these components are browser-only, either render them
inside a `<ClientOnly>` boundary or guard with a mounted flag:

```tsx
import styles from './tailwind.css?url';
export const links = () => [{ rel: 'stylesheet', href: styles }];
```

### TanStack Start

Vite-based, so the CSS setup is the Vite one. Import the stylesheet from the
root route (`src/routes/__root.tsx`).

It does SSR, and these components are browser-only: wrap them in `clientOnly`
or mount them after the first render.

```tsx
import { clientOnly } from '@tanstack/react-router';

const VenueMapEditor = clientOnly(() =>
  import('neogestify-ui-components').then(m => ({ default: m.VenueMapEditor })),
);
```

### Storybook

With the Vite builder, add the Tailwind plugin and import the CSS from
`preview`:

```ts
// .storybook/main.ts
import tailwindcss from '@tailwindcss/vite';

export default {
  framework: '@storybook/react-vite',
  viteFinal: async config => {
    config.plugins?.push(tailwindcss());
    return config;
  },
};
```

```ts
// .storybook/preview.ts
import '../src/index.css';
```

For dark mode, put the class on a global decorator:

```tsx
export const decorators = [
  (Story, ctx) => (
    <div className={ctx.globals.theme === 'dark' ? 'dark' : ''}>
      <Story />
    </div>
  ),
];
```

### Other setups

| Stack | What to do |
|-------|------------|
| **Create React App / Craco** | Tailwind v4 needs PostCSS: add `@tailwindcss/postcss` to `postcss.config.js`. The `@source` path from `src/index.css` is `../node_modules/neogestify-ui-components/src` |
| **Gatsby** | Same as CRA, plus `gatsby-plugin-postcss` |
| **Monorepo (pnpm / workspaces)** | `node_modules` may be hoisted. Point `@source` at the real folder, e.g. `@source "../../../node_modules/neogestify-ui-components/src"`, or use the package root: `@source "../node_modules/.pnpm/**/neogestify-ui-components/src"` |
| **Tailwind CSS 3.x** | There is no `@source`; add the path to `content` in `tailwind.config.js`: `content: ['./src/**/*.{ts,tsx}', './node_modules/neogestify-ui-components/src/**/*.{ts,tsx}']` and set `darkMode: 'class'` |
| **No bundler / CDN** | Not supported: the package is distributed as ESM/CJS modules and expects a bundler |

### Checklist when classes don't show up

1. Is the `@source` path right **relative to the CSS file**? A wrong path fails
   silently — the components render unstyled.
2. Did you restart the dev server after touching the CSS? `@source` is read once
   at startup.
3. Is the `dark` variant declared? Without `@variant dark (&:where(.dark, .dark *))`
   Tailwind v4 falls back to its default `dark:` variant, which follows the
   operating system's `prefers-color-scheme`: the library goes dark with the
   OS and ignores the `.dark` class, so `ThemeProvider` and `ThemeToggle` seem
   to do nothing.
4. `Could not resolve "sweetalert2"`? The root entry point imports it (through
   the alerts) even if you never call an alert. Install it, or import only from
   subpaths other than `/alerts`.


## Usage

Import everything from a single entry point:

```tsx
import {
  Button,
  Input,
  TextArea,
  Form,
  Select,
  Table,
  Modal,
  Loading,
  // Icons
  HomeIcon,
  SaveIcon,
  DeleteIcon,
  // Alerts
  AlertaExito,
  AlertaError,
  AlertaAdvertencia,
  AlertaConfirmacion,
  AlertaToast,
  AlertaInfo,
  InfoAlert,
  // Theme
  ThemeProvider,
  useTheme,
  ThemeToggle,
  // VenueMapEditor
  VenueMapEditor,
  VenueMapViewer,
  // ElementLibraryBuilder
  ElementLibraryBuilder,
  // Presentation
  Card, CardHeader, CardBody, CardFooter,
  Avatar, AvatarGroup,
  Badge,
  Alert,
  Skeleton, SkeletonText,
  Progress,
  // Navigation
  Tabs,
  Accordion,
  Breadcrumb,
  Pagination,
  // Controls
  Switch,
  Tooltip,
  // Calendar
  Calendar,
  DatePicker,
  rangePresets,
  // Theming
  applyNuiColors,
  applyMotion,
  nuiColorsToCss,
  resolveColor,
  NUI_DEFAULTS,
} from 'neogestify-ui-components';
```

> **Note:** the alert functions keep their original Spanish names (`AlertaExito`,
> `AlertaError`, …) as part of the public API.

### Subpath imports

Everything is available from the root entry point, which is what most projects
want. If you prefer to import only one area, each one also has its own subpath:

| Subpath | Contains |
|---------|----------|
| `neogestify-ui-components` | Everything below |
| `neogestify-ui-components/html` | `Button`, `Input`, `Table`, `Modal`, `Card`, `Tabs`, `Tooltip`… |
| `neogestify-ui-components/icons` | The ~98 SVG icons |
| `neogestify-ui-components/alerts` | `Alerta*` (SweetAlert2) and `InfoAlert` |
| `neogestify-ui-components/theme` | `ThemeProvider`, `useTheme`, `ThemeToggle` |
| `neogestify-ui-components/tokens` | Colour tokens and motion helpers (`bg`, `text`, `applyNuiColors`, `motion`…) |
| `neogestify-ui-components/config` | `NuiConfigProvider`, `useMessage` and the message dictionaries |
| `neogestify-ui-components/hooks` | The primitives the library is built on (see [Building your own](#building-your-own)) |
| `neogestify-ui-components/calendar` | `Calendar`, `DatePicker`, date utilities |
| `neogestify-ui-components/venue-map` | `VenueMapEditor`, `VenueMapViewer`, its hooks and utilities |
| `neogestify-ui-components/element-library-builder` | `ElementLibraryBuilder` |

```tsx
import { Button } from 'neogestify-ui-components/html';
import { SaveIcon } from 'neogestify-ui-components/icons';
```

Both styles produce the same bundle: the entry points share their code, so mixing
root and subpath imports does **not** ship anything twice. Pick whichever reads
better in your project.

---

## HTML Components

### Button

Variants: `primary`, `secondary`, `danger`, `success`, `warning`, `outline`, `ghost`, `icon`, `nav`, `link`, `toggle`, `custom`

```tsx
<Button variant="primary" size="lg" isLoading loadingText="Saving...">
  Save
</Button>

<Button variant="ghost" leftIcon={<SaveIcon className="w-4 h-4" />}>
  Export
</Button>

<Button variant="primary" fullWidth shape="pill">
  Continue
</Button>

<Button variant="toggle" isActive={active} onClick={toggle}>
  Toggle
</Button>
```

Props:
- `variant`: Button variant (`primary` | `secondary` | `icon` | `danger` | `success` | `outline` | `ghost` | `nav` | `custom` | `link` | `warning` | `toggle`)
- `size`: Size (`'sm'` | `'md'` | `'lg'`). Default: `'md'`
- `shape`: Border shape (`'rounded'` | `'pill'` | `'square'`). Default: `'rounded'` (`'pill'` for `icon`)
- `leftIcon`: Icon before the text (ReactNode)
- `rightIcon`: Icon after the text (ReactNode)
- `fullWidth`: Takes 100% width (boolean)
- `isLoading`: Shows a loading state (boolean)
- `loadingText`: Text shown while loading
- `isActive`: Active state for the `toggle` or `nav` variant (boolean)
- `disabled`: Disables the button
- `type`: HTML type (`button`, `submit`, `reset`)
- `animate`: `false` makes hover and active changes instant (boolean)
- `className`: Extra classes
- `children`: Button content

---

### Input

Supports types: `text`, `email`, `password`, `number`, `checkbox`, `radio`, `date`, `tel`, `url`, `file`

```tsx
<Input
  label="Email"
  type="email"
  required
  error="Invalid email"
  helperText="Enter your email address"
/>

{/* Visual variants */}
<Input label="Name" variant="filled" size="lg" />
<Input label="Search" variant="minimal" />

{/* With icon */}
<Input
  label="Search"
  icon={<SearchIcon className="w-4 h-4" />}
  iconSide="left"
/>

{/* Text addons (prefix / suffix) */}
<Input label="Price" prefix="$" suffix="USD" />
<Input label="Website" prefix="https://" suffix=".com" />

{/* Clearable */}
<Input
  label="Filter"
  value={filter}
  onChange={e => setFilter(e.target.value)}
  clearable
  onClear={() => setFilter('')}
/>

{/* Checkbox */}
<Input type="checkbox" label="I accept the terms" />
```

Props:
- `label`: Field label (string | ReactNode)
- `type`: HTML input type (`text`, `email`, `password`, `number`, `checkbox`, `radio`, `date`, `tel`, `url`, `file`)
- `variant`: Visual variant (`'default'` | `'outline'` | `'filled'` | `'minimal'`). Default: `'default'`
- `size`: Size (`'sm'` | `'md'` | `'lg'`). Default: `'md'`
- `prefix`: Addon attached to the left edge (ReactNode)
- `suffix`: Addon attached to the right edge (ReactNode)
- `clearable`: Shows a `×` button to clear when there is a value (boolean)
- `onClear`: Callback when the clear button is clicked. When controlled, clear your own state here; the field only empties itself when uncontrolled
- `clearLabel`: Accessible text of the clear button. Default: the `clear` message from `NuiConfigProvider`
- `placeholder`: Placeholder
- `value`: Controlled value
- `onChange`: Change handler
- `error`: Error message (string)
- `helperText`: Helper text
- `icon`: Icon to display (ReactNode)
- `iconSide`: Icon side (`'left'` | `'right'`)
- `required`: Shows a `*` on the label (boolean)
- `disabled`: Disabled
- `className`: Extra classes
- `id`: Input ID (auto-generated if omitted)

> Native widgets (the date picker calendar, number spinners) follow the active
> theme via `color-scheme`, so they no longer render light-on-light in dark mode.

---

### TextArea

```tsx
<TextArea
  label="Description"
  placeholder="Write a description..."
  variant="outline"
  size="lg"
  autoResize
/>

{/* With character counter */}
<TextArea
  label="Bio"
  value={bio}
  onChange={e => setBio(e.target.value)}
  maxLength={200}
  showCount
  variant="filled"
/>

{/* No resize */}
<TextArea label="Notes" resize="none" rows={4} />
```

Props:
- `label`: Label (string | ReactNode)
- `placeholder`: Placeholder
- `value`: Controlled value
- `onChange`: Change handler
- `rows`: Number of rows (inherited from HTML)
- `variant`: Visual variant (`'default'` | `'outline'` | `'filled'` | `'minimal'`)
- `size`: Size (`'sm'` | `'md'` | `'lg'`). Default: `'md'`. The old names `'small'` | `'medium'` | `'large'` still work as aliases
- `autoResize`: Grows automatically as you type (boolean)
- `showCount`: Shows a character counter. With `maxLength` shows `12 / 200` (boolean)
- `resize`: Resize control (`'vertical'` | `'horizontal'` | `'both'` | `'none'`). Default: `'vertical'`
- `required`: Shows a `*` on the label (boolean)
- `error`: Error message
- `helperText`: Helper text
- `disabled`: Disabled
- `className`: Extra classes
- `id`: Textarea ID (auto-generated if omitted)

---

### Form

```tsx
{/* Card variant with real border and shadow */}
<Form onSubmit={handleSubmit} variant="card">
  <Input label="Name" placeholder="Your name" />
  <Input label="Email" type="email" />
  <Button variant="primary" type="submit">Submit</Button>
</Form>

{/* 2-column grid */}
<Form variant="card" columns={2}>
  <Input label="First name" />
  <Input label="Last name" />
  <Input label="Email" type="email" />
  <Input label="Phone" type="tel" />
  <Button variant="primary" type="submit" fullWidth>Register</Button>
</Form>

{/* 3-column grid */}
<Form columns={3}>
  <Input label="Street" />
  <Input label="City" />
  <Input label="Country" />
</Form>

<Form variant="inline">
  <Input label="Search" placeholder="..." />
  <Button variant="secondary">Search</Button>
</Form>
```

Props:
- `onSubmit`: Submit handler. The form always calls `e.preventDefault()` before invoking it, so submission is yours to handle (read your state or `new FormData(e.currentTarget)`)
- `variant`: Layout variant (`'default'` | `'modal'` | `'card'` | `'inline'` | `'compact'`)
  - `card`: includes a white/dark background, real border and shadow
- `columns`: Number of CSS grid columns (any integer ≥ 2 enables the grid layout with a `1rem` gap; `1` behaves like `default`)
- `className`: Extra classes
- Inherits `<form>` props. `action` and `method` are passed through but never trigger a native submit, because of the `preventDefault` above

---

### Select

```tsx
<Select
  label="Category"
  placeholder="Select..."
  required
  options={[
    { value: '1', label: 'Option 1' },
    { value: '2', label: 'Option 2', disabled: true },
    { value: '3', label: 'Option 3', selected: true },
  ]}
  error="You must select a category"
/>

{/* Visual variants */}
<Select label="Country" variant="outline" size="lg" />
<Select label="Status" variant="filled" />
<Select label="Type" variant="minimal" />

{/* With left icon */}
<Select
  label="Category"
  icon={<CategorieIcon className="w-4 h-4" />}
  options={options}
/>
```

Props:
- `label`: Label (string | ReactNode)
- `placeholder`: Placeholder
- `options`: Array of options:
  - `value`: Option value (string | number)
  - `label`: Display text
  - `disabled`: Disables the option (boolean)
  - `selected`: Pre-selects the option in uncontrolled mode (boolean)
- `variant`: Visual variant (`'default'` | `'outline'` | `'filled'` | `'minimal'` | `'custom'`). `'small'` is still accepted for backward compatibility (equivalent to `size='sm'`)
- `size`: Size (`'sm'` | `'md'` | `'lg'`). Default: `'md'`
- `icon`: Icon on the left side (ReactNode)
- `value`: Selected value (controlled)
- `onChange`: Change handler
- `error`: Error state. A `string` shows the message; `true` only applies error styles
- `helperText`: Helper text (shown when there is no `error` string)
- `required`: Shows a `*` on the label (boolean)
- `disabled`: Disables the select
- `className`: Extra classes
- `id`: Select ID (auto-generated if omitted)

> The native dropdown list follows the active theme via `color-scheme`, so it no
> longer opens with the system's light colors (or white-on-white on Chrome for
> Windows/Linux) when the app is in dark mode.

---

### Table

```tsx
<Table
  columns={[
    { header: 'ID', align: 'center', width: 60 },
    { header: 'Name', className: 'font-bold', sticky: true },
    { header: 'Email' },
    { header: 'Sales', key: 'sales', sortable: true, align: 'right' },
  ]}
  rows={[
    ['1', 'John', 'john@example.com', '$1,200'],
    ['2', 'Mary', 'mary@example.com', '$3,400'],
  ]}
  variant="striped"
  size="sm"
  rounded
  shadow
  onRowClick={(index) => console.log('Row click', index)}
  sortState={{ key: 'sales', direction: 'desc' }}
  onSort={(key) => console.log('Sort by', key)}
/>
```

#### Variants

| Variant | Description |
|----------|-------------|
| `default` | White background with horizontal dividers and gray hover |
| `striped` | Alternating gray/white rows with blue hover |
| `bordered` | Borders on every cell |
| `minimal` | No backgrounds, just a bottom line on header and cells |
| `ghost` | No backgrounds, double bottom border on header, subtle dividers |
| `card` | Header with a soft background, thin dividers between rows |
| `accent` | Header in the accent colour (`bg.accent` token, follows the theme) with contrasting text |
| `dark` | Inverted header (`bg.inverted` token) with light text |
| `custom` | No predefined styles, full control via classes |

#### ColumnDef

```tsx
interface ColumnDef {
  header: ReactNode;           // Header content
  className?: string;          // Class for this column's th and td
  align?: 'left' | 'center' | 'right';
  width?: string | number;     // Fixed width (px, %, rem…)
  minWidth?: string | number;  // Minimum width
  sticky?: boolean;            // Pins the column to the left (left: 0) on horizontal scroll — use it on one column only
  thStyle?: CSSProperties;     // Inline styles for <th> only
  tdStyle?: CSSProperties;     // Inline styles for <td> only
  sortable?: boolean;          // Shows a sort indicator (requires key)
  key?: string;                // Key used in sortState and onSort
}
```

#### Props

- `columns`: Array of `ColumnDef` or plain strings/ReactNode
- `rows`: Body data (`ReactNode[][]`)
- `variant`: Visual variant (see table above). Default: `'default'`
- `size`: Padding size (`'sm'` | `'md'` | `'lg'`). Default: `'md'`
- `className`: Extra classes for the wrapper `<div>`
- `tableClassName`: Extra classes for the `<table>`
- `thClassName`: Extra classes for each `<th>`
- `tdClassName`: Extra classes for each `<td>`
- `trClassName`: Classes per row (`string` | `(rowIndex: number) => string`)
- `emptyState`: Content shown when there is no data (ReactNode)
- `onRowClick`: Callback when a row is clicked (`(rowIndex) => void`)
- `hideHeader`: Hides the `<thead>` (boolean)
- `style`: Inline styles for the `<table>`
- `stickyHeader`: Pins the `<thead>` on vertical scroll (boolean). **Needs a
  height** — see the note below
- `maxHeight`: Maximum wrapper height before the table scrolls (`'24rem'`, `400`, `'60vh'`)
- `caption`: Accessible caption rendered in `<caption>`
- `footerRows`: `<tfoot>` rows (`ReactNode[][]`)
- `loading`: Shows an animated skeleton instead of rows (boolean)
- `loadingRows`: Number of skeleton rows when `loading=true`. Default: `4`
- `getRowStyle`: Inline style per row (`(rowIndex: number) => CSSProperties`)
- `rounded`: Adds `rounded-lg` to the wrapper (boolean)
- `shadow`: Adds a shadow to the wrapper (boolean)
- `hoverable`: Disables the hover effect when `false`. Default: `true`
- `sortState`: Active sort state (`{ key: string, direction: 'asc' | 'desc' }`)
- `onSort`: Callback when a sortable header is activated (`(key: string) => void`)
- `getRowKey`: Stable identity per row (`(rowIndex: number) => string | number`).
  Without it the key is the index, and the index does **not** identify a row: on
  sort, filter or delete React reuses row N's `<tr>` for a different record, and
  any state living inside a cell — a half-typed input, an open menu, the focus —
  stays on the wrong row

#### `stickyHeader` needs a height

`overflow-x-auto` turns the wrapper into a scroll container on **both** axes, so
without a height there is no vertical scrolling for the header to stick to and
it never moves. Give it one:

```tsx
<Table stickyHeader maxHeight="24rem" columns={cols} rows={rows} />
```

#### Sorting is keyboard-accessible

A sortable header renders a real `<button>`, so it takes focus and responds to
<kbd>Enter</kbd>, and the `<th>` carries `aria-sort` — which is what tells a
screen-reader user which column the table is sorted by. A clickable row
(`onRowClick`) is focusable and responds to <kbd>Enter</kbd> and
<kbd>Space</kbd> too. Clicks and keys that start on an interactive control
inside a cell (a button, link, checkbox, input…) are left to that control and
do not trigger `onRowClick`, so an actions column needs no `stopPropagation()`.

#### Additional examples

```tsx
{/* With loading skeleton */}
<Table columns={['Name', 'Email', 'Role']} rows={[]} loading loadingRows={5} />

{/* With totals footer */}
<Table
  columns={['Product', 'Quantity', 'Total']}
  rows={[['Keyboard', '2', '$60'], ['Mouse', '3', '$45']]}
  footerRows={[['', 'Total', '$105']]}
  variant="card"
  rounded
  shadow
/>

{/* Sticky header + sticky column + sort.
    Only one sticky column: every sticky column is pinned at left: 0,
    so a second one would sit on top of the first. */}
<Table
  columns={[
    { header: 'Name', sticky: true, minWidth: 160 },
    { header: 'Date', key: 'date', sortable: true },
    { header: 'Amount', key: 'amount', sortable: true, align: 'right' },
  ]}
  rows={data}
  stickyHeader
  maxHeight="24rem"
  sortState={sort}
  onSort={(key) => setSort(prev => ({ key, direction: prev?.key === key && prev.direction === 'asc' ? 'desc' : 'asc' }))}
/>

{/* Dynamically colored rows */}
<Table
  columns={['Level', 'Message']}
  rows={logs.map(l => [l.level, l.message])}
  getRowStyle={(i) => logs[i].level === 'error' ? { background: '#fef2f2' } : {}}
  variant="minimal"
/>
```

---

### DataTable

`Table` receives `ReactNode[][]` and has no idea what is inside, so it cannot
sort, filter or tell which row is selected. `DataTable` works on the **records**
— `data` plus `columns` with their `accessor` — and sorting, search, pagination
and selection come out of that. It still draws with `Table`, searches with
`Input`, pages with `Pagination` and ticks with `Checkbox`.

```tsx
<DataTable
  data={orders}
  getRowId={(o) => o.id}
  searchable
  selectable
  pageSize={20}
  onSelectedChange={(ids, rows) => setSelection(rows)}
  columns={[
    { key: 'id', header: 'Order', sortable: true },
    { key: 'customer', header: 'Customer', sortable: true },
    {
      key: 'total', header: 'Total', sortable: true, align: 'right',
      cell: (o) => `${o.total.toFixed(2)} €`,
    },
    {
      key: 'date', header: 'Date', sortable: true,
      accessor: (o) => o.date,                       // sorts by the Date
      cell: (o) => o.date.toLocaleDateString(),      // renders the text
    },
  ]}
/>
```

#### `DataColumn<T>`

```tsx
interface DataColumn<T> {
  key: string;                        // Unique; also what travels in SortState
  header: ReactNode;
  accessor?: (row: T) => unknown;     // Where the value comes from. Defaults to row[key]
  cell?: (row: T, i: number) => ReactNode;  // How it is drawn. Defaults to the value
  sortable?: boolean;
  sortFn?: (a: T, b: T) => number;    // When the default comparator does not fit
  searchable?: boolean;               // Columns are searched by default; `false` excludes this one
  align?: 'left' | 'center' | 'right';
  width?: string | number;
  minWidth?: string | number;
  sticky?: boolean;
  className?: string;
}
```

#### Sorting

Clicking a header cycles through three states: ascending, descending and **back
to the original order**. Without that third step there is no way back short of
reloading.

The default comparator sorts numbers, `Date`s and booleans by value, and text
with `localeCompare` + `numeric` — so `Artículo 2` comes before `Artículo 10`,
and case and accents do not change the order. Empty values always go last,
whichever way the sort runs: a cell with no data is not "the smallest", it is
*no data*. A custom `sortFn` is simply reversed for descending order, so with
one of those the empty values are yours to place.

#### `getRowId` is required

On purpose. With the position as identity, sorting or paging reuses row N's
`<tr>` for a different record, and the selection stops meaning anything as soon
as the order changes.

#### Server-side data

Pass `manual` and the in-memory work is switched off: `data` is drawn as it
comes and the controls only report. Use `totalRows` so pagination knows how many
there really are.

```tsx
<DataTable
  manual
  data={page.rows}
  totalRows={page.total}
  getRowId={(r) => r.id}
  page={page.number}
  onPageChange={fetchPage}
  sortState={sort}
  onSortChange={setSort}
  query={q}
  onQueryChange={setQ}
  searchable
  pageSize={20}
  columns={columns}
/>
```

#### Props

- `data`, `columns`, `getRowId` — the three required ones
- Sorting: `sortState`, `defaultSort`, `onSortChange`
- Search: `searchable`, `searchPlaceholder`, `query`, `onQueryChange`
- Pagination: `pageSize` (`0` shows everything), `page`, `onPageChange`, `totalRows`
- Selection: `selectable`, `selected`, `defaultSelected`, `onSelectedChange`
- `manual`, `onRowClick`, `toolbar`, `emptyState`, `loading`, `loadingRows`
- `className` (outer container, around search, table and pagination), `animate`
- Passed straight through to `Table`: `variant`, `size`, `stickyHeader`,
  `maxHeight`, `rounded`, `shadow`, `hoverable`, `caption`, `getRowStyle`,
  `trClassName`, `tableClassName`

---

### Modal

```tsx
const modalRef = useRef<ModalRef>(null);

<Modal
  ref={modalRef}
  title="Confirm action"
  size="md"
  variant="danger"
  closeOnBackdrop
  closeOnEsc
  onClose={() => setShowModal(false)}
  footer={
    <>
      <Button variant="secondary" onClick={() => modalRef.current?.handleClose()}>
        Cancel
      </Button>
      <Button variant="danger" onClick={handleConfirm}>
        Delete
      </Button>
    </>
  }
>
  <p>Are you sure you want to continue?</p>
</Modal>

{/* With title as ReactNode */}
<Modal
  title={<span className="flex items-center gap-2"><InfoIcon className="w-5 h-5" /> Information</span>}
  size="lg"
  onClose={onClose}
>
  {children}
</Modal>
```

#### Header variants

| Variant | Description |
|----------|-------------|
| `default` | Neutral gray header |
| `danger` | Red header for destructive actions |
| `success` | Green header for positive confirmations |
| `warning` | Yellow header for warnings |

#### Sizes

| Size | Max width |
|------|-------------|
| `sm` | `max-w-sm` |
| `md` | `max-w-md` |
| `lg` | `max-w-2xl` |
| `xl` | `max-w-4xl` |
| `full` | `95vw` |

The modal is open while it is mounted — there is no `open` prop. Render it
conditionally and unmount it in `onClose`, which fires once the exit animation
has finished.

Props:
- `title`: Modal title (string | ReactNode)
- `children`: Content
- `footer`: Footer content
- `onClose`: Close handler, called after the exit animation
- `header`: Replaces the whole header — band, title and close button. Pass
  `aria-label` with it, since there is no title left to label the dialog
- `aria-label`: Dialog label when there is no `title` (required with `header`)
- `size`: Predefined size (`'sm'` | `'md'` | `'lg'` | `'xl'` | `'full'`).
  Without it the panel is `max-w-2xl`
- `maxWidth`: Custom width class (deprecated, use `size`)
- `variant`: Header style (`'default'` | `'danger'` | `'success'` | `'warning'`)
- `align`: `'center'` (default) or `'top'` — pins the panel near the top, so a
  panel that grows and shrinks (a filtered list) does not jump around
- `bodyClassName`: Classes for the body (it carries `p-6` by default; remove it here)
- `closeOnBackdrop`: Close when clicking outside the modal (boolean, default: `false`)
- `closeOnEsc`: Close when pressing Escape (boolean, default: `false`). Without
  it Escape does nothing
- `showCloseButton`: Shows a close button (boolean, default: `true`)
- `blur`: Backdrop blur in pixels; `false` removes it. Default: the global
  `--nui-blur` (8 px)
- `topLayer`: Opens the dialog in the browser's *top layer* (boolean, default:
  `true` unless `zIndex` is given)
- `zIndex`: Takes the dialog **out of the top layer** (implies
  `topLayer={false}`) so that a `z-index` means something again — inside the
  top layer it is inert. Rarely needed: the library's own floating layers
  (`Dropdown`, `Combobox`, `Popover`, `Tooltip`, `Toast`) already render inside
  the modal, and a later `Modal` or `Drawer` stacks on top. Use it only to put
  something of your own above the modal. Outside the top layer the library
  still marks the rest of the page `inert`
- `animate`: `false` opens and closes instantly; a number sets the duration in
  ms; an object `{ duration, durationFast, blur }` tunes it further
- `className`: Extra classes for the panel

The modal is a native `<dialog>` opened with `showModal()`, so the browser
handles the focus trap, returns focus to whatever opened it, and marks the rest
of the page `inert` — which also hides it from screen readers, not just from the
tab order. Page scroll is locked while it is open.

Ref methods (`ModalRef`):
- `handleClose()`: Closes the modal with an animation

---

### Loading

```tsx
<Loading variant="spinner" size="lg" color="primary" label="Loading..." />

<Loading variant="dots" size="md" color="white" />
<Loading variant="pulse" size="sm" color="success" />
<Loading variant="bars" size="xl" color="danger" />
<Loading variant="ring" color="warning" />
<Loading variant="cube" size="lg" />

{/* Overlay over the container (the parent must be position: relative) */}
<div className="relative h-48">
  <MyContent />
  {loading && <Loading overlay variant="ring" color="primary" />}
</div>

{/* Full-page overlay */}
{loading && <Loading fullPage label="Processing..." />}
```

Props:
- `variant`: Loader variant (`'spinner'` | `'dots'` | `'pulse'` | `'bars'` | `'ring'` | `'cube'`)
- `size`: Size (`'sm'` | `'md'` | `'lg'` | `'xl'`). Default: `'md'`. The old
  names `'small'`, `'medium'` and `'large'` still work as aliases of `sm`, `md`
  and `lg`
- `color`: Color (`'primary'` | `'white'` | `'gray'` | `'success'` | `'danger'` | `'warning'`)
- `label`: Text below the icon
- `overlay`: Covers the nearest `position: relative` container with a semi-transparent background (boolean)
- `fullPage`: `fixed` overlay covering the whole screen (`z-50`) (boolean)
- `className`: Extra classes

---
---

## Presentation Components

### Card

```tsx
<Card
  title="Monthly sales"
  description="Compared with last month"
  action={<Badge variant="success" dot>+12 %</Badge>}
  footer={<span className="text-xs">Updated 5 min ago</span>}
>
  <p className="text-3xl font-bold">48,320 EUR</p>
</Card>
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `variant` | `'default' \| 'outlined' \| 'elevated' \| 'ghost' \| 'custom'` | `'default'` | Border and shadow |
| `padding` | `'none' \| 'sm' \| 'md' \| 'lg'` | `'md'` | Applies to every section |
| `title` / `description` / `action` | `ReactNode` | — | Header. A string `title` is wrapped in an `<h3>` |
| `footer` | `ReactNode` | — | Footer with a separator and a muted background |
| `media` | `ReactNode` | — | Full-bleed image above the header |
| `interactive` | `boolean` | `false` | Hover highlight, pointer cursor and keyboard focus |
| `href` | `string` | — | Renders as `<a>` and implies `interactive` |
| `fullHeight` | `boolean` | `false` | Fills the row height — for grids of uneven cards |

`CardHeader`, `CardBody` and `CardFooter` are exported for layouts the props
can't express.

### Avatar / AvatarGroup

Falls back in stages: image → initials → icon. Initials and the tint come from
`name`, and the tint is stable — the same person is always the same colour.

```tsx
<Avatar name="Ada Lovelace" src="/ada.jpg" status="online" />
<AvatarGroup max={4} avatars={[{ name: 'Ada' }, { name: 'Alan' }, …]} />
```

| Prop | Type | Default |
|------|------|---------|
| `src` / `name` / `alt` | `string` | — |
| `size` | `'xs' \| 'sm' \| 'md' \| 'lg' \| 'xl' \| '2xl'` | `'md'` |
| `shape` | `'circle' \| 'square'` | `'circle'` |
| `status` | `'online' \| 'offline' \| 'busy' \| 'away'` | — |
| `icon` / `ring` | `ReactNode` / `boolean` | — |

`AvatarGroup` takes `avatars`, `max` (default 4), `size` and `shape`. The
overflow becomes a `+N` chip. `initialsOf(name)` is exported too.

### Badge

```tsx
<Badge variant="success" dot>Active</Badge>
<Badge variant="accent" pill onRemove={() => remove(tag)}>{tag}</Badge>
```

`variant`: `neutral` (default), `accent`, `success`, `warning`, `danger`,
`info`, `outline`, `solid` · `size`: `sm | md | lg` · `dot` prefixes a coloured
dot · `pill` rounds it fully · `icon` goes before the text · `onRemove` adds a
labelled close button, announced as `removeLabel` (default `'Quitar'`) plus the
text.

### Alert

An **inline** notice, in the page flow — unlike the `Alerta*` functions, which
are SweetAlert2 dialogs that interrupt the user.

```tsx
<Alert variant="warning" title="Quota almost full" onClose={hide}
       actions={<Button size="sm" variant="outline">Upgrade</Button>}>
  You have used 92 % of your space.
</Alert>
```

`variant`: `info` (default), `success`, `warning`, `danger`, `neutral` ·
`title`, `icon` (`false` removes it), `onClose`, `closeLabel` (default
`'Cerrar'`), `actions`. The `danger`
variant uses `role="alert"` so it interrupts a screen reader; the rest use
`role="status"` and wait their turn.

### Skeleton

```tsx
<Skeleton variant="circle" width={40} />
<Skeleton lines={3} />
```

`variant`: `text` (default), `circle`, `rect`, `rounded` · `width`, `height`,
`lines` (the last one comes out shorter), `animated`. Without `height`, the
non-text variants are square. `SkeletonText` is the shortcut for several lines
(`lines` defaults to 3). Marked `aria-hidden`: announce loading on the container
with `aria-busy`, not on every grey block.

Its colour comes from the `skeleton` token (gray-200 / gray-700). If your page
background is not the default white, tune it to taste:

```css
:root      { --nui-skeleton: oklch(87.2% .01 258.338); }  /* stronger, gray-300 */
:root.dark { --nui-skeleton-dark: oklch(44.6% .03 256.802); }
```

### Progress

```tsx
<Progress value={72} label="Uploading" showValue />
<Progress indeterminate label="Processing…" variant="info" />
<Progress value={76} segments={32} label="Weekly" showValue />
```

`value` / `max`, `variant` (`accent | success | warning | danger | info | over`),
`size` (`xs | sm | md | lg`), `label`, `showValue`, `indeterminate`,
`valueText`, `marks`, `segments`. The bar (`role="progressbar"`) is named by
`label`; `aria-label`, `aria-labelledby` and `aria-describedby` go to the bar
too and take precedence.

`segments` draws the track as that many blocks, like a meter, instead of a
continuous line. `marks` turns the bar into a scale: fixed references in the
units of `value`, each `{ value, label?, description?, fill? }`. A mark outside
`[0, max]` is not drawn — raise `max` instead. `fill` (a raw CSS colour, or a
`[from, to]` pair) is the colour the fill reaches at that mark, so a scale is
written with one colour per mark and the transitions come out on their own:

```tsx
<Progress
  value={stock}
  max={Math.max(maximum, stock)}
  variant={stock > maximum ? 'over' : 'accent'}
  marks={[
    { value: minimum, label: `Min. ${minimum}`, fill: 'var(--nui-danger)' },
    { value: maximum, label: `Max. ${maximum}`, fill: 'var(--nui-success)' },
  ]}
/>
```

Marks are not drawn with `indeterminate`, and with `segments` their `fill`
does not tint the blocks.

---

## Navigation Components

### Tabs

Full `tablist` pattern: roving tabindex, arrow keys, Home and End.

```tsx
<Tabs items={[
  { id: 'general', label: 'General', content: <Form /> },
  { id: 'security', label: 'Security', badge: <Badge size="sm" variant="danger">2</Badge>, content: <Security /> },
  { id: 'archived', label: 'Archived', disabled: true },
]} />
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `items` | `TabItem[]` | — | `{ id, label, content?, icon?, badge?, disabled? }` |
| `value` / `defaultValue` / `onChange` | — | — | Controlled or uncontrolled |
| `variant` | `'line' \| 'pill' \| 'enclosed'` | `'line'` | |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | |
| `fullWidth` | `boolean` | `false` | Splits the width evenly |
| `activation` | `'automatic' \| 'manual'` | `'automatic'` | `manual` only moves focus; Enter confirms |
| `panelClassName` | `string` | — | Classes for the panel container |
| `id` / `aria-label` | `string` | — | Base id for tabs and panel / label of the `tablist` |

Omit `content` and only the bar renders — you own the panel. Only the active
panel is mounted: switching tabs unmounts the previous one and its internal
state (a half-filled form) is lost, so lift that state up if it must survive.

### Accordion

```tsx
<Accordion type="multiple" items={[
  { title: 'Shipping', content: <p>…</p>, meta: '3 days' },
]} />
```

`items`: `{ id?, title, content, meta?, icon?, disabled? }` · `type`:
`single` (default) or `multiple` · `value` / `defaultValue` / `onValueChange` ·
`collapsible` (default `true`) · `variant`: `separated` (default), `bordered`,
`plain`. Arrow keys, Home and End move between headers. Collapsed panels are
hidden, not unmounted, so their internal state survives.

### Collapsible

The accordion of one. The animation runs on `grid-template-rows: 0fr → 1fr`,
which is the only way to animate to the content's **real** height without
measuring it in JavaScript or inventing a `max-height` that falls short. The
content is not unmounted when closed — so it keeps its state and can be animated
— which means it has to be taken out of reach of the keyboard and screen
readers: that is exactly what `inert` does.

```tsx
<Collapsible variant="bordered" title="Advanced options" meta="3 fields">
  <TextArea label="Notes" />
</Collapsible>
```

`title` (required), `open` / `defaultOpen` (default `false`) / `onOpenChange`,
`icon`, `meta`, `disabled`, `variant` (`plain` (default) or `bordered`),
`hideChevron`, `className`, `contentClassName`, `id`.

`CollapsibleRegion` is exported on its own for collapsibles that do not fit the
component: a table's detail row, a side panel, a card body. `Accordion` uses it.
It takes `id` and `open` (both required), `labelledBy`, `role` (`region` by
default, or `group`) and `className`; the trigger's `aria-expanded` /
`aria-controls` are yours to set.

### Stepper

Progress through steps. A real `<ol>`, not a row of circles: a screen reader
announces "3 of 4" without anyone writing it, and the current step carries
`aria-current="step"`.

```tsx
<Stepper
  current={step}
  onStepClick={setStep}
  steps={[
    { label: 'Details' },
    { label: 'Payment', description: 'Card or transfer' },
    { label: 'Done', optional: true },
  ]}
/>
```

`clickable` defaults to `'completed'`: you can go back but not jump forward,
which is what stops steps being marked done before they are filled in. Pass
`errorSteps={[1]}` to mark failures, `orientation="vertical"` for the vertical
layout. `current` starts at 0 (`steps.length` means finished); without
`onStepClick` no step is clickable. Also `size` (`sm | md`, default `md`) and
`aria-label`.

### Timeline

An ordered list of events. The line and the dots are marked decorative so a
screen reader reads the list, not the geometry.

```tsx
<Timeline items={[
  { title: 'Order created', meta: '10:04', variant: 'accent' },
  { title: 'Payment confirmed', meta: '10:06', variant: 'success' },
]} />
```

`items`: `{ id?, title, description?, meta?, icon?, variant? }` — `variant` is
`neutral` (default), `accent`, `success`, `warning`, `danger` or `info`, and
`icon` replaces the dot. Also `size` (`sm | md`, default `md`; `sm` tightens the
spacing for long histories) and `aria-label`.

### Tree

Follows the ARIA `tree` pattern: **one** tab stop for the whole tree, and inside
you move with the arrows — up and down through what is visible, right to open or
step into the first child, left to close or go up to the parent. It is what a
screen-reader user expects, and it is far quicker than tabbing through hundreds
of nodes.

```tsx
<Tree
  nodes={folders}
  selectable="multiple"
  defaultExpanded={['root']}
  onNodeClick={open}
/>
```

- `nodes`: `{ id, label, icon?, children?, disabled?, meta? }[]`
- `expanded` / `defaultExpanded` / `onExpandedChange`
- `selected` / `defaultSelected` / `onSelectedChange`, `selectable`
  (`'none' | 'single' | 'multiple'`)
- `onNodeClick`, `showGuides`, `size`

### ScrollArea

A scrollable area with a themed scrollbar. It does **not** replace the native
bar with one drawn in JavaScript: the native one keeps the wheel, the touch
gesture, the drag and — the thing that usually breaks when you reimplement it —
scrolling automatically when the tab key lands on something out of view. Only
the looks change.

```tsx
<ScrollArea maxHeight="16rem" stableGutter>{rows}</ScrollArea>
```

`stableGutter` reserves the scrollbar's space so content does not jump by two
pixels the moment a filtered list stops fitting. `hideScrollbar` hides the bar
without removing the scrolling.

Watch out for focus: a scrollable container with **nothing focusable inside**
cannot be reached with the keyboard. If the content is just text, give it
`tabIndex={0}` and an `aria-label`.

### Breadcrumb

```tsx
<Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Order 42' }]} />
```

The last item is the current page: it gets `aria-current="page"` and is not a
link. Past `maxItems` (default 4; `0` disables it) the **middle** collapses
into `…` — the start and the end are what orient the user. The current page is
always kept: `maxItems={2}` shows `…` plus the current page, `maxItems={1}` only
the current page.

### Pagination

```tsx
<Pagination page={p} totalPages={12} onChange={setP} />
<Pagination page={p} totalPages={12} onChange={setP} compact />
```

`siblings` (pages either side, default 1), `boundaries` (fixed pages at each
end, default 1), `compact` (just Previous/Next with «Page X of Y» — the
sensible option on mobile), `size`, `labels` for translation. Returns `null`
when there is a single page. The `pageRange()` helper is exported.

### A note on narrow layouts

`Tabs` and `Table` scroll horizontally rather than wrapping, so their bar keeps
its shape on a phone. Both carry `min-w-0` / `overflow-x-auto` internally, which
means they will not stretch a grid or flex track wider than the viewport.

If you build your own grid around library components, give the columns
`min-w-0`. Grid and flex items default to `min-width: auto`, so a child that
doesn't wrap forces its track to grow instead of scrolling:

```tsx
<div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
```

`Calendar`, `VenueMapEditor` and `ElementLibraryBuilder` measure **their own
container** rather than the viewport, so they reflow correctly inside a sidebar
or a modal, not just at page level.

---

## Controls

### One option type for all of them

`SelectOption`, `ComboboxOption`, `RadioOption`, `CheckboxOption`,
`SegmentedOption` and `ToggleOption` used to be near-identical and **mutually
incompatible in TypeScript**: an array prepared for a `RadioGroup` could not be
passed to a `SegmentedControl` without mapping it. They are all aliases of
`NuiOption` now:

```tsx
interface NuiOption<V extends string | number = string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;   // Supporting text under the label
  disabled?: boolean;
  icon?: ReactNode;
  group?: string;            // Groups options under a heading
}
```

Extra fields are used by whichever component knows what to do with them and
ignored by the rest — there is spare information, never missing information.

`Select` and `Combobox` narrow `label` to `string`: one of them renders into a
native `<option>`, which only paints text, and the other searches on it.

Option components also take the short form, where the label *is* the value:

```tsx
<RadioGroup options={['S', 'M', 'L']} />
<SegmentedControl options={['Day', 'Week', 'Month']} />
```

### Checkbox

A single checkbox. Until 3.9.0 only the group version existed, so an "I accept
the terms" meant declaring a `CheckboxGroup` of one.

```tsx
<Checkbox label="I accept the terms" required checked={ok} onChange={setOk} />

<Checkbox
  variant="card"
  label="Email notifications"
  description="One summary per day, never more"
  checked={notify}
  onChange={setNotify}
/>
```

- `checked`, `defaultChecked`, `onChange(checked: boolean)`
- `indeterminate` — the third state. Announced as `mixed`, not as unchecked
- `label`, `description`, `error`, `size` (`sm`/`md`/`lg`), `variant` (`plain`/`card`)
- `disabled`, `required`, `name`, `value` — `name` emits a hidden input so it
  travels in a normal form submit

`CheckboxBox` is exported separately when you only need the square: inside a
table cell, a list row, anywhere the state lives elsewhere.

### Radio

A single exclusive option. You almost always want `RadioGroup`, which also gives
you the `radiogroup` role, the shared label and arrow-key movement. This one is
for building a group by hand when the options do not fit in a list — spread
across a table, inside pricing cards.

```tsx
{plans.map(p => (
  <Radio
    key={p.value}
    value={p.value}
    variant="card"
    label={p.label}
    description={p.description}
    checked={plan === p.value}
    onChange={setPlan}
  />
))}
```

`RadioDot` is exported for the same reason as `CheckboxBox`.

### NumberInput

Not an `<input type="number">`. That one drags two problems that show up fast in
a business form: the mouse wheel changes the value as you scroll past it — so
quantities get corrected by accident just by moving down the page — and it
accepts `e`, `+` and `-` anywhere, so `1e5` is "valid" until someone reads it.
Here the field is text, the number is validated by the component, and the
`spinbutton` role announces the value, the minimum and the maximum.

```tsx
<NumberInput label="Quantity" min={1} max={99} value={n} onChange={setN} />
<NumberInput label="Price" step={0.01} prefix="€" value={p} onChange={setP} />
<NumberInput label="Discount" suffix="%" controls={false} max={100} step={5} />
```

- `value`, `defaultValue`, `onChange(value: number | null)` — `null` is "empty"
- `min`, `max`, `step`, `largeStep` (defaults to `step * 10`)
- `prefix`, `suffix`, `controls`, `size`, `format`
- `label`, `error`, `helperText`, `placeholder`, `disabled`, `readOnly`,
  `required`, `name`

Keyboard: <kbd>↑</kbd> <kbd>↓</kbd> by `step`, <kbd>PageUp</kbd>
<kbd>PageDown</kbd> by `largeStep`, <kbd>Home</kbd> and <kbd>End</kbd> to the
limits. The comma works as a decimal separator — on a Spanish keyboard it is the
key under your finger, and `Number(',5')` is `NaN`. Values are clamped to the
step grid on blur, rounded to the step's decimals so a price does not end up
with twelve digits after the point.

### Slider

Underneath it is a real `<input type="range">`, so dragging, touch, arrow keys,
<kbd>PageUp</kbd>/<kbd>PageDown</kbd>, <kbd>Home</kbd> and <kbd>End</kbd> come
for free, along with the `slider` role and its announced value. Only the paint
is ours.

```tsx
<Slider
  label="Capacity"
  min={0} max={500} step={10}
  showValue
  formatValue={(v) => `${v} people`}
  marks={[0, 250, 500]}
  value={n}
  onChange={setN}
  onChangeEnd={save}
/>
```

`onChangeEnd` fires when you let go, not on every pixel — it is the one you want
for saving or hitting the server, since `onChange` arrives dozens of times per
gesture. `marks` takes the same `NuiOption` shape (or plain numbers).

### TagInput

Values that do **not** come from a list: whoever types invents them. That is
what you want for free tags, invite emails or keywords. For values that do come
from a list, use `Combobox` with `multiple`.

```tsx
<TagInput
  label="Tags"
  value={tags}
  onChange={setTags}
  max={10}
  transform={(t) => t.toLowerCase()}
/>
```

<kbd>Enter</kbd> or a comma closes a tag, <kbd>Backspace</kbd> on the empty field
removes the last one, and pasting a spreadsheet column creates one tag per line.
`transform` normalises each tag and returning `null` drops it, which is how you
validate without painting an error on every attempt.

### Rating

A group of exclusive options, not an ornament: arrow keys move through it, each
star says "3 of 5", and the whole thing is **one** tab stop. With `readOnly` it
stops being a control and becomes an image with a label, which is the right
thing for an already-published average.

```tsx
<Rating label="Rating" value={n} onChange={setN} showValue />
<Rating value={4} readOnly size="sm" />
```

`icon={(filled) => …}` swaps the symbol; `getLabel` changes the announced text.

### FileDropzone

The `<input type="file">` is still there, hidden but focusable: that is what
makes the control work with the keyboard, opens the browser's native picker and
lets the field travel in a form. The big area is its `<label>`, so clicking it
*is* clicking the field.

```tsx
<FileDropzone
  label="Attachments"
  accept="image/*,.pdf"
  multiple
  maxFiles={4}
  maxSize={5 * 1024 * 1024}
  value={files}
  onChange={setFiles}
  onReject={(rejected) => toast.error(`${rejected.length} file(s) rejected`)}
/>
```

`accept` follows the browser's own rules — extension (`.pdf`), exact type
(`image/png`) or wildcard (`image/*`). Rejections arrive in `onReject` with a
reason (`'type' | 'size' | 'count'`) instead of failing silently.

The visible list is kept in sync with the real input through a `DataTransfer`,
so `name` submits what you actually see, not the last thing picked in the
dialog.

`prompt` replaces the large text inside the zone (defaults to the
`dropFiles` message from `NuiConfigProvider`), and `hideList` hides the list of
chosen files when you render your own.

`acceptsFile(file, accept)` and `formatBytes(bytes)` are exported for reuse.

### ToggleGroup

Buttons that stay pressed. It looks like `SegmentedControl`, and the difference
matters when choosing: the segmented control is **a field** — a row of exclusive
options with its sliding indicator, meant for a form — and this is **a toolbar**:
several active at once, icon-only buttons, and it attaches to other controls.
Bold/italic/underline is this; "Monthly / Yearly" is a segmented control.

```tsx
<ToggleGroup options={views} value={view} onChange={setView} />

<ToggleGroup
  type="multiple"
  attached
  iconOnly
  options={formatOptions}
  value={format}
  onChange={setFormat}
  aria-label="Format"
/>
```

`type` decides the value's type: `single` gives `onChange(value: string)`,
`multiple` gives `onChange(value: string[])`, and TypeScript knows which without
any casting on your side.

### Switch

```tsx
<Switch label="Email notifications" description="We ping you on every order."
        checked={on} onChange={setOn} />
```

`role="switch"` with `aria-checked`. Props: `checked` / `defaultChecked` /
`onChange`, `label`, `description`, `labelPosition`, `size` (`sm | md | lg`),
`disabled`, `required`, `name` (hidden input for forms), `value`.

### RadioGroup

```tsx
<RadioGroup
  label="Shipping method"
  variant="card"
  options={[
    { value: 'std', label: 'Standard', description: '3-5 business days' },
    { value: 'exp', label: 'Express', description: 'Tomorrow before 2pm' },
  ]}
  value={shipping}
  onChange={setShipping}
/>
```

A loose `Input type="radio"` doesn't make a group: no shared label, no
`role="radiogroup"`, and Tab stops on **every** circle. Here the group is a
single tab stop and arrows move within it — and moving focus selects, like the
native control.

Props: `options`, `value` / `defaultValue` / `onChange`, `label`, `description`,
`error`, `name` (hidden input), `required`, `disabled`, `orientation`
(`vertical | horizontal`), `variant` (`plain | card`), `size` (`sm | md | lg`).

### CheckboxGroup

```tsx
<CheckboxGroup
  label="Permissions"
  selectAllLabel="Select all"
  options={permissions}
  value={granted}
  onChange={setGranted}
/>
```

Same idea for checkboxes, plus `selectAllLabel`: a header checkbox with a **real
indeterminate state** (`aria-checked="mixed"`), not a yes/no that lies when half
the list is ticked. "Select all" leaves disabled options alone — they aren't the
user's to change.

### SegmentedControl

```tsx
<SegmentedControl
  options={[{ value: 'day', label: 'Day' }, { value: 'month', label: 'Month' }]}
  value={range}
  onChange={setRange}
/>
```

For picking a **value**, not a view — it's a `radiogroup`, not tabs. If what
changes is the page content, use `Tabs`. The pill is measured from the active
button so it slides instead of jumping.

Props: `options` (`value`, `label`, `icon`, `disabled`), `size`, `fullWidth`,
`disabled`, `aria-label`.

### Combobox

```tsx
<Combobox label="Country" options={countries} value={country} onChange={setCountry} />

<Combobox multiple label="Tags" options={tags} value={active} onChange={setActive} />
```

`Select` wraps the native `<select>`, which can't search and has no usable
multiple mode. Reach for `Combobox` once the list passes a dozen entries — below
that the native one is still better, since on mobile it opens the system picker.

- **Accent-insensitive filtering**: typing `peru` finds `Perú`. It searches
  `description` too, not just the label.
- Options grouped via `group`, keeping the order they arrive in.
- Multiple mode shows chips with `maxTags` and a `+N` summary;
  <kbd>Backspace</kbd> on an empty field removes the last one.

Follows the `combobox` ARIA pattern: **focus never moves to the list**, the
highlighted option is announced through `aria-activedescendant`. If focus
jumped, you couldn't keep typing — which is the whole point.

Props: `options` (`value`, `label`, `description`, `disabled`, `group`),
`multiple`, `value` / `defaultValue` / `onChange`, `label`, `placeholder`,
`helperText`, `error`, `clearable`, `filter`, `emptyState`, `maxListHeight`,
`maxTags`, `name`, `disabled`, `required`.

### Tooltip

```tsx
<Tooltip content="Export as JSON">
  <Button variant="icon" aria-label="Export"><SaveIcon /></Button>
</Tooltip>
```

Shows on hover and on keyboard focus; on touch screens it appears on
press-and-hold. It renders in a portal with fixed positioning, so no ancestor's
`overflow: hidden` can clip it, and it repositions on scroll. `Escape` hides it.

Props: `content`, `placement` (`top | bottom | left | right`, plus the aligned
`-start` / `-end` forms such as `bottom-start`; default `top`), `delay` (ms),
`disabled`, `maxWidth`.

**The tooltip is not an accessible name.** An icon-only button still needs its
own `aria-label`.

---


## Floating layers

All three share one positioner: they **flip** to the opposite side when they
don't fit and **shift** along the cross axis to stay on screen, and they live in
a portal so no ancestor's `overflow: hidden` can clip them.

`placement` accepts a side (`top`, `bottom`, `left`, `right`) optionally with an
alignment (`bottom-start`, `right-end`…). Defaults: `Dropdown` opens at
`bottom-start` with a 4 px `gap`, `Popover` at `bottom` with 8 px.

### Dropdown

```tsx
<Dropdown
  trigger={<Button variant="icon"><MenuIcon /></Button>}
  items={[
    { id: 'edit', label: 'Edit', icon: <EditIcon />, shortcut: '⌘E' },
    { id: 'del',  label: 'Delete', danger: true, separatorBefore: true },
  ]}
  onSelect={id => …}
/>
```

Full keyboard: arrows, Home, End, Escape, Tab to close, and **typeahead** —
typing `de` jumps to "Delete", with the one-second reset a native `<select>`
uses.

Focus does **not** travel between items with Tab: a menu is a single tab stop
and you move inside it with arrows, which is what a screen reader expects from
a `role="menu"`.

Item props: `id`, `label`, `icon`, `shortcut` (decorative — it doesn't register
the binding), `disabled`, `danger`, `separatorBefore`, `onSelect`.

### Popover

```tsx
<Popover trigger={<Button>Filters</Button>} placement="bottom-start">
  <Form>…</Form>
</Popover>
```

Unlike `Tooltip` it opens on click and **accepts focus inside**, so it can hold
fields and buttons. Closes on outside click or Escape and returns focus to the
trigger. `unstyled` drops the default padding and surface when you want to paint
the whole panel yourself.

### Toast

```tsx
<ToastProvider position="bottom-right">
  <App />
</ToastProvider>

const { toast, dismiss, dismissAll } = useToast();

toast({ title: 'Saved', variant: 'success' });
toast({
  title: 'Record deleted',
  action: { label: 'Undo', onClick: restore },
  duration: 8000,
});
```

**The timer pauses** while the pointer is over the stack or anything inside has
focus — otherwise a toast with an "Undo" button vanishes exactly as you reach
for it. `limit` (4 by default) drops the oldest on overflow; an uncapped stack
ends up covering the app.

`role="alert"` only on the `danger` variant, which interrupts the screen reader;
`role="status"` for the rest.

`useToast()` **throws** when there is no `<ToastProvider>` above it. `toast()`
returns the toast's id for `dismiss(id)`, and `onDismiss` fires however the
toast goes — timeout, close button, its action, `dismiss` or `dismissAll`.

Options: `title`, `description`, `variant` (`info | success | warning | danger`),
`duration` (`0` = stays until dismissed), `action`, `dismissible`, `onDismiss`.
Provider: `position` (6 corners), `duration`, `limit`, `aria-label`.

### CommandPalette

The ⌘K action finder. Built on `Modal`, so it inherits the scrim, the scroll
lock, the trapped focus and the top layer. What is its own is the `combobox`
pattern: focus **never leaves** the text field, and what moves up and down with
the arrows is `aria-activedescendant`. That is what lets you keep typing while
you walk the list.

```tsx
<CommandPalette
  open={open}
  onClose={() => setOpen(false)}
  items={[
    { id: 'new', label: 'Create order', group: 'Actions', shortcut: ['⌘', 'N'] },
    { id: 'bill', label: 'Bill order', group: 'Actions', keywords: ['charge'] },
    { id: 'go-customers', label: 'Customers', group: 'Go to' },
  ]}
  onSelect={(item) => run(item.id)}
/>
```

The shortcut that opens it is yours to wire up: the component does not listen to
the global keyboard so it cannot stomp on anyone else's shortcuts.

Search ignores accents and matches per word, so `cl cr` finds "Create client"
and `charge` finds "Bill order" through its `keywords`. `filter` replaces it
outright, and `query` + `onQueryChange` hand the text to you for searching on
the server.

### Drawer

```tsx
{open && (
  <Drawer title="Filters" side="right" onClose={() => setOpen(false)}>
    <Form>…</Form>
  </Drawer>
)}
```

A `<dialog>` opened with `showModal()`, same as `Modal`, so it inherits the same
things from the browser: top layer above any `z-index`, a real focus trap, the
rest of the page `inert` — for screen readers too — and focus restored on close.

Props: `side` (`left | right | top | bottom`), `size` (`sm | md | lg | xl |
full`), `title`, `footer`, `showCloseButton`, `closeOnBackdrop`, `closeOnEsc`.
Controlled by mounting/unmounting, like `Modal`; `onClose` fires when the exit
animation finishes.

To close it from a button of your own **with** the exit animation, go through
the ref — unmounting it directly (`setOpen(false)`) makes it vanish at once:

```tsx
const drawerRef = useRef<DrawerRef>(null);

<Drawer ref={drawerRef} title="Filters" onClose={() => setOpen(false)}
  footer={<Button onClick={() => drawerRef.current?.handleClose()}>Apply</Button>}>
  …
</Drawer>
```

`Modal` exposes the same `handleClose()` through `ModalRef`.

### Stacking: `zIndex` and the top layer

`Modal` and `Drawer` open with `showModal()`, which puts them in the browser's
**top layer** — above the entire document, ignoring every `z-index` on the page.
That is what buys you a real focus trap, `inert` on everything behind, and
immunity to any `overflow` or `transform` in the tree.

It also means a plain `z-index` cannot put anything on top of them. If you need
that, pass `zIndex`:

```tsx
<Modal zIndex={40} … />   /* your own element at z-50 now sits above it */
```

Passing `zIndex` implies `topLayer={false}`: the dialog becomes a normal element
of the document and obeys stacking again. Modality is preserved — the library
marks everything else in `<body>` as `inert` by hand, which covers focus,
pointer and the accessibility tree.

With `topLayer={false}` and no value, it stacks at `NUI_LAYERS.modal` (50),
below the library's own menus and toasts, which is where a dialog belongs.

| | `topLayer` (default) | `topLayer={false}` |
| --- | --- | --- |
| Above everything | always | up to your `z-index` |
| Focus trap | browser | `inert`, by the library |
| Obeys `z-index` | no | yes |

**You usually don't need this.** The library's own floating layers already work
on top of an open modal: `Dropdown`, `Combobox`, `Popover` and `Tooltip` are
portalled *into* the active dialog, `Toast` raises itself with the popover API,
and another `Modal` or `Drawer` opened afterwards stacks above by open order.
`zIndex` is for putting something of **your own** above.

The scale the library uses for everything outside the top layer is exported as
`NUI_LAYERS`: modal 50, popover 60, tooltip 70, toast 80.


## Composition pieces

### Divider

```tsx
<Divider />
<Divider label="or" />
<Divider orientation="vertical" />
```

Without a label it's a semantic `<hr>`. With one it becomes a
`role="separator"` carrying text — the `──── or ────` between two blocks.
`labelPosition` (`start | center | end`, default `center`) aligns the label.
The vertical one stretches to its parent's height, so put it in a flex row
that has one.

### EmptyState

```tsx
<EmptyState
  icon={<BoxIcon className="h-10 w-10" />}
  title="No orders yet"
  description="The first one will show up here."
  action={<Button>Create order</Button>}
/>
```

An empty list without this is indistinguishable from one that failed to load.
Pass `action`: there's almost always something the user can do — create the
first record, clear a filter — and without it the screen is a dead end.
`size` (`sm | md | lg`, default `md`) sets the vertical padding.

### Stat

```tsx
<Stat label="Cost per order" value="€3.41" delta={-8} invertDelta hint="vs. last month" />
```

`delta` is colored by its sign, except with `invertDelta` for metrics where down
is good: −8% on costs is green, not red. It is printed as `{delta}%`, so pass
the percentage (`-8`, not `-0.08`). `tabular` (on by default) keeps digits
the same width so the figure doesn't jitter as it updates. Also `icon`.

### Kbd

```tsx
<Kbd>⌘</Kbd> <Kbd>K</Kbd>
```


## Building your own

### Field

Label, control, error and helper text: the wrapper the library's fields use
(all but `DatePicker`, which still draws its own label and messages around a
trigger button). It used to be copied in six places — `Input`, `TextArea`, `Select`,
`Combobox`, `DatePicker` and the element builder — each with its own take on the
ids and the `aria-describedby`. A spacing change or an accessibility bug had to
be fixed six times.

It also wraps a control that is not ours and gives it the same shape:

```tsx
const ids = useFieldIds(undefined, 'colour');

<Field label="Colour" htmlFor={ids.id} error={error} errorId={ids.errorId}>
  <input id={ids.id} type="color" />
</Field>
```

- `useFieldIds(id, prefix)` returns `{ id, labelId, errorId, helperId }`, built
  from the caller's `id` or from a stable React one
- `describedBy(ids, error, helperText)` picks which message
  `aria-describedby` points at — the error wins, because when there is one the
  helper is not rendered and pointing at it would leave a dangling reference
- `description` renders **above** the control (what a group of options wants),
  `helperText` **below** (what a text field wants)

### The primitives

`neogestify-ui-components/hooks` exposes what the library is built on. Until
3.9.0 these lived in `internal/` and never came out, so anyone building their
own component on top — a colour picker, an anchored panel, a bespoke dialog —
had to rewrite controlled state, dismiss-on-outside-click or the scroll lock.
And rewrite them worse, because each of these holds the fix to a specific bug
that was already paid for once.

| Export | What it does |
|---|---|
| `useControllableState` | State that works the same controlled or not. Controlled-ness is decided **once**, at mount |
| `useDismiss` | Closes a floating layer on outside `pointerdown` or Escape |
| `useScrollLock` / `lockScroll` | Locks the page scroll, compensating the scrollbar width. Counted, so nested dialogs do not unlock early |
| `useAnchoredPosition` / `computePosition` | Places a floating element against an anchor, flipping and shifting so it stays on screen. Pass the floating **element** (kept in state), not a ref. Defaults: `placement` `top`, `gap` 8, `padding` 8 |
| `Portal` | Renders into the active top-layer dialog, or into a container you pass |
| `mergeRefs` / `useMergedRefs` | Combines refs. Use the hook — the plain function returns a new identity every render, which makes React re-attach and can loop |
| `inertOutside` | Marks every `<body>` child that is not the element as `inert` |
| `pushTopLayer` / `currentTopLayer` | The open-dialog stack |
| `NUI_LAYERS` | The `z-index` scale: modal 50, popover 60, tooltip 70, toast 80 |
| `toOptions` / `optionText` / `NuiOption` | The shared option type and its normaliser |

They are stable and documented, but they are low level: if what you need already
exists as a component, use the component.

---

## Animations

Everything that changes size or position animates: accordion panels, modals,
the date picker's panel and sheet, tooltips, the tab underline, the switch
thumb, progress bars and interactive cards.

All of it reads its duration from a single CSS variable, so the switch is one
variable — not a prop threaded through the tree.

### Turning it off globally

```tsx
<ThemeProvider animations={false}>
```

```ts
import { applyMotion } from 'neogestify-ui-components';
const undo = applyMotion(false);   // returns an undo function
```

```css
:root { --nui-duration: 0ms; --nui-duration-fast: 0ms; }
```

For SSR, `motionToCss(false)` gives you the same CSS as a string to drop into a
`<style>` and avoid the first frame animating before your setting applies.
Import it from `neogestify-ui-components/tokens` when calling it from a React
Server Component (the root entry point is `"use client"`).

### Turning it off for one component

Every animated component takes `animate`:

```tsx
<Accordion animate={false} items={faq} />
<Modal animate={false} …>
```

Because it writes the same CSS variable inline, it **cascades**: putting it on a
container silences everything inside it.

```tsx
<Card animate={false}>
  <Tabs …/>        {/* also instant */}
</Card>
```

### Duration and blur

Everything that moves reads three CSS variables, so you configure motion the
same way you configure colors — by declaring variables, no `tailwind.config`
and no CSS import.

| Variable | Default | Controls |
| --- | --- | --- |
| `--nui-duration` | `200ms` | Normal transitions |
| `--nui-duration-fast` | `120ms` | Short gestures (tooltip, menu) |
| `--nui-blur` | `8px` | Backdrop blur on modals and drawers |

Three ways to set them, widest to narrowest:

```css
/* In your CSS */
:root { --nui-duration: 320ms; --nui-blur: 0px }
```

```tsx
/* From JavaScript — returns an undo function */
applyMotion({ duration: 320, blur: 12 });
applyMotion(false);        // everything instant
applyMotion(true);         // back to defaults

/* Or for the whole app */
<ThemeProvider motion={{ duration: 320, blur: 12 }}>
```

```tsx
/* Per component — writes the same variables inline */
<Modal animate={false} />            // instant
<Modal animate={400} />              // 400ms, just this one
<Drawer blur={false} />              // no backdrop blur
<Drawer blur={20} animate={{ duration: 500 }} />
```

A bare number on `animate` sets both durations, keeping the 120/200 ratio
between them — otherwise a high value would leave tooltips as slow as a modal.

`blur={false}` resolves to `blur(0px)`, not `none`, on purpose: `none` isn't an
interpolable value, so the veil would stop animating instead of animating to
nothing.

Since these are CSS variables they cascade — set them on a container and
everything inside follows.

`motionDuration()` and `motionBlur()` read back the effective values if you need
to synchronise something in JS, and `motionToCss()` returns the equivalent CSS
for server-side injection (import it from `neogestify-ui-components/tokens` in
a Server Component).


### Reduced motion

Independently of all this, every transition carries
`motion-reduce:transition-none`, so a user with «reduce motion» in their OS gets
no animation without anyone configuring anything. `animations={false}` is for
the *product's* decision; `prefers-reduced-motion` is the *user's*, and it always
wins.

### Duration

| Variable | Default | Used by |
|----------|---------|---------|
| `--nui-duration` | `200ms` | Panels, modals, sheets, indicators |
| `--nui-duration-fast` | `120ms` | Tooltips, colour changes |

Any CSS time value works, so you can slow things down instead of switching them
off:

```css
:root { --nui-duration: 400ms; }
```

Setting `0ms` doesn't remove the transition, it makes it instant — the end state
is identical either way, so nothing in the library depends on an animation
actually running. `motionDuration()` reads the effective value in milliseconds
if you need to sync something in JavaScript.

### What animates, and how

| Component | Transition |
|-----------|-----------|
| `Accordion` | Real height, via `grid-template-rows: 0fr → 1fr` — no `max-height` guess, no measuring in JS |
| `Modal` | Backdrop fades, panel scales from 95 % |
| `DatePicker` | Desktop panel scales from its anchored edge; mobile sheet slides up from the bottom |
| `Tooltip` | Fades in with a 4 px nudge from the side it points at |
| `Tabs` | The underline slides and resizes between tabs instead of jumping |
| `Switch` | Thumb travel |
| `Progress` | Bar width |
| `Card` | `interactive` cards lift 2 px on hover |

The collapsed accordion panel stays in the DOM so it can animate — it gets the
`inert` attribute while closed, which takes it out of the tab order and hides it
from screen readers.


## SVG Icons

The library ships 129 SVG icons. **Every inline SVG in the library
lives here** — components never define their own, they import from this
collection, so an icon swapped here changes everywhere at once.

Added in 3.0: `ChevronLeftIcon`, `ChevronRightIcon`, `ChevronUpIcon`,
`UserIcon`, `WarningIcon`, `ErrorIcon`, `SlashIcon`, `RingSpinnerIcon`,
`QuarterSpinnerIcon`.

```tsx
import {
  HomeIcon,
  SaveIcon,
  DeleteIcon,
  EditIcon,
  SearchIcon,
  AddIcon,
  CloseIcon,
  MenuIcon,
  CheckIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  // ... and many more
} from 'neogestify-ui-components';

function MyComponent() {
  return (
    <div>
      <HomeIcon className="w-6 h-6 text-blue-500" />
      <SaveIcon className="w-5 h-5 text-green-600" />
    </div>
  );
}
```

The only prop is `className`: size and colour go through classes and the
strokes use `currentColor`. Give every icon a size (`h-5 w-5`) — almost none
carries its own. `SpinnerIcon` brings its own size, margin and accent colour
(your classes merge over them) and `AnimateSpin` spins by itself;
`RingSpinnerIcon` and `QuarterSpinnerIcon` need `animate-spin`. `GoogleIcon`
and `GeminiIcon` keep their brand colours.

**Full icon list:**

- **Loading:** SpinnerIcon, AnimateSpin, RingSpinnerIcon, QuarterSpinnerIcon
- **Actions:** AddIcon, MinusIcon, EditIcon, IconPencil, SaveIcon, DeleteIcon,
  TrashIcon, CancelIcon, CloseIcon, CheckIcon, CopyIcon, PasteIcon, IconCopy,
  IconPaste, IconDuplicate, ShareIcon, PrinterIcon, IconDownload, IconUpload,
  ArchiveIcon, SearchIcon, FilterIcon, IconReset, IconUndo, IconRedo, LogoutIcon
- **Navigation:** MenuIcon, HomeIcon, BackIcon, ArrowIcon, ArrowLeftIcon,
  ArrowRightIcon, ChevronDownIcon, ChevronUpIcon, ChevronLeftIcon,
  ChevronRightIcon, ChevronRightSmallIcon, SortAscIcon, SortDescIcon,
  SortBothIcon, SlashIcon
- **Status:** InfoIcon, QuestionIcon, WarningIcon, ErrorIcon, CheckCircleIcon,
  NotFoundIcon, StarIcon, StarFilledIcon
- **Users and security:** UserIcon, UsersIcon, FingerPrintIcon, PasswordIcon,
  ShieldIcon, IconLock, IconUnlock, QRIcon
- **Business:** CashIcon, MoneyIcon, PercentIcon, FacturacionIcon, CajasIcon,
  BoxIcon, StackIcon, TruckIcon, BuildingIcon, RestaurantMenuIcon, ChartIcon,
  BarsChartsIcon, DocumentIcon, FolderIcon, CategorieIcon, TestIcon
- **Date and place:** CalendarIcon, ClockIcon, LocationIcon
- **System:** GearIcon, MonitorIcon, NetworkIcon, CloudIcon, CamaraIcon,
  LightingIcon, LifeGuardIcon, MoonIcon, SunIcon, IconImage
- **Editor:** IconCursor, IconHand, IconGrid, IconGridBlock, IconZoomIn,
  IconZoomOut, IconPlace, IconErase, IconWall, IconPolygon, IconVector,
  IconLayers, IconMinimap, IconAlignLeft, IconAlignCenterX, IconAlignRight,
  IconAlignTop, IconAlignMiddle, IconAlignBottom, IconDistributeX,
  IconDistributeY, IconBringFront, IconBringForward, IconSendBackward,
  IconSendBack
- **Brands:** WhatsAppIcon, GoogleIcon, ClaudeIcon, AnthropicIcon, OpenAIIcon,
  GeminiIcon, AndroidIcon, AppleIcon, LinuxIcon, LinuxAltIcon, WindowsIcon,
  FedoraIcon, DebianIcon, BashIcon

`bashIcon` is still exported as a **deprecated** alias of `BashIcon`: being
lowercase, JSX reads `<bashIcon />` as an HTML tag and renders nothing.

---

## Alerts (SweetAlert2)

```tsx
import {
  AlertaExito,
  AlertaError,
  AlertaAdvertencia,
  AlertaConfirmacion,
  AlertaToast,
  AlertaInfo,
  Alerta, // generic function
} from 'neogestify-ui-components';

function MyComponent() {
  const handleSave = async () => {
    await saveData();
    AlertaExito('Saved!', 'The data was saved successfully');
  };

  const handleError = () => {
    AlertaError('Error', 'The data could not be saved');
  };

  const handleWarning = () => {
    AlertaAdvertencia(
      'Are you sure?',
      'This action cannot be undone',
      async () => { await deleteData(); }
    );
  };

  const handleConfirm = () => {
    AlertaConfirmacion(
      'Continue?',
      'Do you want to proceed with the action?',
      () => { console.log('Confirmed'); },
      () => { console.log('Cancelled'); }
    );
  };

  const handleToast = () => {
    AlertaToast('Success', 'Operation completed', 'success', 3000, 'top-end');
  };

  return (
    <Button variant="danger" onClick={handleWarning}>
      Delete
    </Button>
  );
}
```

### Available functions

| Function | Description |
|---------|-------------|
| `Alerta(options)` | Generic function with all options |
| `AlertaExito(title, text, onConfirm?, options?)` | Success alert |
| `AlertaError(title, text, onConfirm?, options?)` | Error alert |
| `AlertaInfo(title, text, onConfirm?, options?)` | Info alert |
| `AlertaAdvertencia(title, text, onConfirm?, onCancel?, options?)` | Warning alert |
| `AlertaConfirmacion(title, text, onConfirm?, onCancel?, options?)` | Confirmation alert |
| `AlertaToast(title, text, icon?, timer?, position?)` | Toast notification |

The `options` of the shortcuts are `{ allowOutsideClick?, allowEscapeKey? }`.

Every one of them returns SweetAlert2's result promise, so you can branch on it
instead of passing callbacks:

```tsx
const r = await AlertaConfirmacion('Continue?', 'The invoice will be sent');
if (r.isConfirmed) send();
```

`title` is rendered as **text**, never as HTML — it often carries other people's
data (a team name, a version name).

### Button texts

Alerts are plain functions, so they cannot read `NuiConfigProvider`. Set their
button texts once at start-up:

```ts
import { configureAlertas } from 'neogestify-ui-components';

configureAlertas({ confirm: 'OK', cancel: 'Cancel', deny: 'No' });
```

That covers `Alerta`. The shortcuts **hard-code their own Spanish texts**
(`AlertaExito`/`AlertaError`: "Aceptar", `AlertaInfo`: "Entendido",
`AlertaAdvertencia`: "Sí, continuar"/"Cancelar", `AlertaConfirmacion`:
"Sí"/"No") and ignore `configureAlertas`; for another language call `Alerta`
with `confirmButtonText` / `cancelButtonText`.

### Generic Alerta options

```tsx
Alerta({
  title: 'Title',
  text: 'Description',
  icon: 'success' | 'error' | 'warning' | 'info' | 'question',
  confirmButtonText: 'OK',
  showCancelButton: true,
  cancelButtonText: 'Cancel',
  showDenyButton: true,
  denyButtonText: 'No',
  showConfirmButton: true,   // defaults to false for toasts and timed alerts
  onConfirm: () => {},
  onCancel: () => {},
  onDeny: () => {},
  toast: true,
  timer: 3000,
  position: 'top-end',
  allowOutsideClick: true,
  allowEscapeKey: true,
  input: 'text' | 'email' | 'password' | 'number' | 'tel' | 'range' | 'textarea'
       | 'select' | 'radio' | 'checkbox' | 'file' | 'url',
  inputLabel: 'Label',
  inputPlaceholder: 'Placeholder',
  inputValue: 'Initial value',
  inputValidator: (value) => null | 'Error message',   // may be async
  inputAttributes: { maxlength: '40' },                // passed to the <input>
});
```

`title`, `text` and `icon` are required. `onCancel` fires on any dismissal that
is neither confirm nor deny (Cancel, Escape, outside click, timer). With an
`input`, the entered value is in `result.value`.

---

## InfoAlert (Component)

A button with a question-mark icon that opens an informational SweetAlert2 popup when clicked:

```tsx
import { InfoAlert } from 'neogestify-ui-components';

<InfoAlert title="Info" text="This is an informational message" />
```

Props:
- `title`: Popup title (string, required)
- `text`: Popup message (string, required)

---

## Theme System

### 1. Set up the ThemeProvider

Wrap your app with `ThemeProvider`:

```tsx
// main.tsx or App.tsx
import { ThemeProvider } from 'neogestify-ui-components';

function Main() {
  return (
    <ThemeProvider>
      <App />
    </ThemeProvider>
  );
}
```

The provider applies three things to `<html>`: the `.dark` class, the
`data-theme` attribute and the CSS **`color-scheme`** property. The last one is
what makes *native* controls (a `<select>`'s dropdown list, an `<input
type="date">`'s calendar, scrollbars) render in dark; without it the dropdown
opened with the system's light colors — and on Chrome for Windows/Linux, as
white text on a white background.

It is SSR-safe: it doesn't touch `localStorage` during render, so it won't break
hydration in Next.js. It also syncs the theme across open tabs.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `defaultTheme` | `'light' \| 'dark'` | `'light'` | Theme for the first render (and SSR) |
| `enableSystem` | `boolean` | `true` | With no stored theme, use `prefers-color-scheme` |
| `storageKey` | `string` | `'theme'` | `localStorage` key |
| `colors` | `NuiColors` | — | Library colors per theme (`{ light?, dark? }`), written as `--nui-*` variables on `<html>`. See [Theming](#theming-custom-colors) |
| `animations` | `boolean` | `true` | `false` makes every transition instant. See [Animations](#animations) |
| `motion` | `MotionOptions` | — | App-wide `{ duration, durationFast, blur }`, applied after `animations` |

`enableSystem` only matters on the first visit: the provider stores the theme
as soon as it mounts, and from then on the stored value wins.

### 2. Use the ThemeToggle

```tsx
import { ThemeToggle } from 'neogestify-ui-components';

function Header() {
  return (
    <nav>
      <ThemeToggle />
    </nav>
  );
}
```

### 3. Use the useTheme hook

```tsx
import { useTheme } from 'neogestify-ui-components';

function MyComponent() {
  const { theme, toggleTheme, setTheme } = useTheme();

  return (
    <div>
      <p>Current theme: {theme}</p>
      <button onClick={toggleTheme}>Toggle theme</button>
      <button onClick={() => setTheme('dark')}>Dark mode</button>
      <button onClick={() => setTheme('light')}>Light mode</button>
    </div>
  );
}
```

The theme is saved to `localStorage` automatically and applied on page load.

---

## VenueMapEditor

Interactive venue map editor built on pure SVG. It lets you design the floor
plan of any space (restaurants, parking lots, stadiums, offices, events, etc.)
with wall-drawing tools, object placement, multiple floors and a custom element
library system.

### Import

```tsx
import {
  VenueMapEditor,
  VenueMapViewer,
} from 'neogestify-ui-components';

import type {
  VenueMap, Floor, MapElement,
  ElementTypeDef, ElementGroup, ElementLibrary,
  ElementStatus, VenueMapEditorProps,
} from 'neogestify-ui-components';
```

### Basic usage

The component works with no props — it creates an empty map with a default floor:

```tsx
<VenueMapEditor />
```

With minimal configuration:

```tsx
<VenueMapEditor
  width="100%"
  height="700px"
  onChange={(map) => console.log('Map updated:', map)}
/>
```

### Loading and saving a map from code

The `initialMap` prop accepts a `VenueMap`. When the value changes by reference,
the editor resets its history to the new map.

Save in **`onCommit`**, not in `onChange`. `onChange` fires on every change,
including every frame of a drag (~60 times per second); `onCommit` only fires
for confirmed changes (releasing a drag, placing, deleting, editing, undo,
redo) — never mid-gesture, on mount, or when the map arrives via `initialMap`.

```tsx
import { useState, useEffect } from 'react';
import { VenueMapEditor, normalizeVenueMap } from 'neogestify-ui-components';
import type { VenueMap } from 'neogestify-ui-components';

function App() {
  const [map, setMap] = useState<VenueMap | undefined>();

  useEffect(() => {
    fetch('/api/maps/1')
      .then(r => r.json())
      .then(data => {
        const res = normalizeVenueMap(data); // validate what comes from outside
        if (res.value) setMap(res.value);
      });
  }, []);

  const save = (updated: VenueMap) => {
    fetch('/api/maps/1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
  };

  // Show a placeholder until the map arrives, so nobody edits (and saves)
  // the empty default map.
  if (!map) return <p>Loading…</p>;

  return (
    <VenueMapEditor
      initialMap={map}
      onCommit={save}
      height="600px"
    />
  );
}
```

There's no need to feed `onCommit`'s output back into `initialMap`: keep the
state you pass there for loading a different map.

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `initialMap` | `VenueMap` | empty map | Initial map |
| `onChange` | `(map: VenueMap) => void` | — | Callback on every change, including every frame of a drag (live updates) |
| `onCommit` | `(map: VenueMap) => void` | — | Callback on confirmed changes only (end of a drag, place, delete, edit, undo, redo); not on mount nor when the map arrives via `initialMap`. **Use this one to save** |
| `domainConfigs` | `DomainConfig[]` | `[]` | Built-in type catalogs |
| `domainConfig` | `DomainConfig` | — | **Deprecated** — use `domainConfigs` |
| `libraryStorageKey` | `string` | `'venueMapEditor:libraries'` | localStorage key |
| `width` | `string \| number` | `'100%'` | Width |
| `height` | `string \| number` | `'600px'` | Height |
| `gridSize` | `number` | `20` | Grid size |
| `showGrid` | `boolean` | `true` | Show the grid |
| `snapToGrid` | `boolean` | `false` | Snap to grid |
| `readOnly` | `boolean` | `false` | Read-only mode: hides the toolbar and the properties panel; only pan/zoom (same as `fixed`) |
| `fixed` | `boolean` | `false` | Viewer mode; currently behaves exactly like `readOnly` (`VenueMapViewer` sets it) |
| `containment` | `'full' \| 'center' \| 'none'` | `'full'` | Map collision — how elements are kept inside the floor (see below) |
| `elementStatus` | `ElementStatus[]` | — | Visual statuses per element (built-in or custom; colors from `palette.statusColors`) |
| `statusLegend` | `boolean \| StatusLegendOptions` | — | Legend of the statuses on the active floor, with counts (`labels`, `position`, `counts`) |
| `minimap` | `boolean \| MinimapOptions` | — | Overview of the floor with the visible area; click, drag or arrow keys to move the view. Options: `position` (default `bottom-right`), `width`/`height` (max size, default 180 × 130), `collapsed` (start folded) |
| `smartGuides` | `boolean` | `true` | Snap and guide lines while dragging |
| `focusElementId` | `string \| null` | — | Goes to the element's floor, centers it and highlights it (in the editor it's also selected). Applied every time it changes |
| `searchable` | `boolean` | editor: `true`, viewer: `false` | Element search (label or type, all floors) next to the floor tabs; also `Ctrl+F` |
| `measureUnit` | `MeasureUnit` | — | Unit for wall lengths, e.g. `{ unitsPer: 50, suffix: 'm' }` |
| `onElementClick` | `(el: MapElement) => void` | — | Generic click |
| `onElementHover` | `(el: MapElement \| null) => void` | — | Mouse enters an element (`null` when it leaves all of them). Works in editor and viewer, with any element; not fired by touch or while dragging |
| `onElementTypeClick` | `Record<string, (el: MapElement) => void>` | — | Click per type |
| `theme` | `'auto' \| 'light' \| 'dark'` | `'auto'` | Editor theme (see below) |
| `palette` | `VenuePaletteOverride` | — | Canvas colors per theme (`{ light?, dark? }`): grid, floor, walls, accent, `statusColors`… Anything omitted keeps the theme default |
| `className` | `string` | — | Extra classes for the root container |

### Ref API (`VenueMapHandle`)

Both `VenueMapEditor` and `VenueMapViewer` accept a `ref`:

```tsx
import { useRef } from 'react';
import type { VenueMapHandle } from 'neogestify-ui-components';

const map = useRef<VenueMapHandle>(null);

<VenueMapViewer ref={map} initialMap={myMap} />

map.current?.zoomTo('table-12');            // go to its floor, center and highlight it
const svg = map.current?.exportSvg();       // standalone SVG of the active floor
const png = await map.current?.exportPng({ scale: 2, background: false });
```

| Method | Description |
|--------|-------------|
| `fitView()` | Fit the active floor in the view |
| `zoomTo(id)` | Go to the element's floor, center and highlight it (`false` if it doesn't exist) |
| `zoomBy(factor)` | Zoom in (`> 1`) or out (`< 1`), centered |
| `getMap()` | Current map (including a gesture in progress) |
| `getActiveFloorId()` / `setActiveFloor(id)` | Read / change the active floor |
| `undo()` / `redo()` | History |
| `exportSvg(options?)` | The floor as a standalone SVG string, without any editing UI |
| `exportPng(options?)` | The floor as a PNG `Blob` (default 2 px per unit, at most 8192 px per side) |

The editor toolbar also has **Export as PNG** and **Export as SVG** buttons
(next to the JSON import/export) that download the active floor as
`<map name> - <floor name>.png|svg` (the floor name only when the map has
more than one floor).

Export options (`ExportImageOptions`): `floorId` (default: active floor),
`scale` (PNG pixels per unit, default `2`), `background` (default `true`;
`false` = transparent) and `padding` (default `20`). Images of `image` elements
only appear in the PNG when their `imageSrc` is a `data:` URI: browsers don't
load external resources inside an SVG drawn to a canvas.

### Collision with the map (`containment`)

Elements are kept inside the **floor area** — the collision is against the map,
not between elements (elements may overlap each other freely). The check is
**rotation-aware**: it uses the element's real footprint, not its unrotated box,
so a rotated element can't poke a corner outside the floor.

| Mode | Behavior |
|------|----------|
| `'full'` (default) | The element's whole footprint stays inside the floor. Not even a corner can leave. |
| `'center'` | Only the element's center must stay inside; it may overhang the edges (useful for point-like icons). |
| `'none'` | No containment; elements can be placed anywhere. |

```tsx
// Keep the whole element inside the floor (default)
<VenueMapEditor containment="full" />

// Allow elements to overhang the edge
<VenueMapEditor containment="center" />
```

Containment applies to every position change: dragging, arrow-key nudging,
placing, duplicating, rotating and typing coordinates into the properties panel.
On a rectangular floor the fit is exact; on a polygon floor the element is pushed
back onto the perimeter (exact for convex shapes, best-effort for concave ones).

The geometry helpers are exported for advanced use:

```tsx
import {
  containToFloor,     // clamp an element to a floor area
  elementFootprint,   // rotation-aware AABB of an element
  elementCorners,     // the four rotated corners
  pointInPolygon,
} from 'neogestify-ui-components';
```

### Light / dark theme

The whole editor — toolbar, tabs, properties panel and the **SVG canvas** —
follows the active theme.

With `theme="auto"` (default) it detects the document's theme and reacts to live
changes, in this order:

1. `.dark` class on `<html>` (what this library's `ThemeProvider` applies).
2. `data-theme="dark"` attribute.
3. `.light` class or `data-theme="light"` → light.
4. The CSS `color-scheme` of `<html>` (when it's only `dark`).
5. The system's `prefers-color-scheme`.

The first render is always light (so SSR and hydration match); the detected
theme is applied right after mounting.

```tsx
// Follows the page theme
<VenueMapEditor initialMap={map} />

// Force dark even if the page is light
<VenueMapEditor initialMap={map} theme="dark" />
```

The canvas colors (background, grid, floor, walls, selection) are exposed in case
you need to paint your own matching controls:

```tsx
import { useVenueTheme, VENUE_PALETTES } from 'neogestify-ui-components';

const theme = useVenueTheme('auto');      // 'light' | 'dark'
const palette = VENUE_PALETTES[theme];    // { canvasBg, gridMinor, accent, ... }
```

### Viewer mode

`VenueMapViewer` is an alias of `VenueMapEditor` with `fixed={true}`. Both
`fixed` and `readOnly` hide the toolbar and the properties panel and leave only
navigation (pan, zoom, floor tabs); they currently behave the same.

```tsx
import { VenueMapViewer } from 'neogestify-ui-components';
import type { ElementStatus } from 'neogestify-ui-components';

const statuses: ElementStatus[] = [
  { elementId: 'table-1', status: 'occupied' },
  { elementId: 'table-2', status: 'free' },
  { elementId: 'table-3', status: 'reserved' },
];

<VenueMapViewer
  initialMap={myMap}
  elementStatus={statuses}
  // Colors per status come from the palette; add your own statuses there.
  palette={{ light: { statusColors: { vip: '#d8b4fe' } }, dark: { statusColors: { vip: '#7e22ce' } } }}
  statusLegend={{ labels: { vip: 'VIP area' } }}
  onElementTypeClick={{
    TABLE_ROUND: (el) => openReservation(el.id),
    TABLE_RECT: (el) => openReservation(el.id),
  }}
/>
```

### Clickable elements

Clicks are **only active in viewer mode** (`fixed`/`readOnly`) and only for
elements that are marked *clickable*. In the editor, clicks always select — they
never fire `onElementClick`, so interactive elements can be laid out without
triggering their handlers.

Clickability is resolved per element: `MapElement.clickable`, falling back to
the type default `ElementTypeDef.clickable`, falling back to `false`.

- **Per type (library default):** set `clickable: true` on an `ElementTypeDef`,
  or tick *"Clickable by default"* in the `ElementLibraryBuilder`.
- **Per element:** toggle the *Clickable* checkbox in the editor's Properties
  panel; this overrides the type default for that one element.

Clickability only affects the **viewer**: in the editor a clickable element is
moved, resized and edited like any other — the flag has no effect there.

### Multiple catalogs (domainConfigs)

```tsx
const furniture: DomainConfig = {
  id: 'furniture',
  name: 'Furniture',
  elementTypes: [
    { id: 'CHAIR', label: 'Chair', shape: 'circle', defaultWidth: 30, defaultHeight: 30, color: '#fef3c7', strokeColor: '#d97706' },
    { id: 'TABLE_RECT', label: 'Rect. table', shape: 'rect', defaultWidth: 100, defaultHeight: 60, color: '#fef3c7', strokeColor: '#d97706' },
  ],
};

const lighting: DomainConfig = {
  id: 'lighting',
  name: 'Lighting',
  elementTypes: [
    { id: 'SPOT_LIGHT', label: 'Spotlight', shape: 'circle', defaultWidth: 40, defaultHeight: 40, color: '#fef9c3', strokeColor: '#ca8a04' },
  ],
};

<VenueMapEditor domainConfigs={[furniture, lighting]} />
```

### Library JSON format

```json
{
  "tableGroup": {
    "name": "Restaurant tables",
    "objects": [
      {
        "id": "TABLE_ROUND_2",
        "label": "Table for 2",
        "shape": "circle",
        "defaultWidth": 60,
        "defaultHeight": 60,
        "color": "#fef3c7",
        "strokeColor": "#d97706"
      },
      {
        "id": "TABLE_RECT_4",
        "label": "Table for 4",
        "shape": "rect",
        "defaultWidth": 110,
        "defaultHeight": 70,
        "color": "#fef3c7",
        "strokeColor": "#d97706"
      }
    ]
  }
}
```

### Custom shapes

| `shape` | Description |
|---------|-------------|
| `rect` | Rectangle |
| `circle` | Ellipse/circle |
| `arrow` | Arrow |
| `path` | Custom SVG path |
| `svg` | Full inline SVG |
| `image` | Raster image (base64 or URL) |

**`path` shape:**
```json
{
  "id": "STAR",
  "label": "Star",
  "shape": "path",
  "svgPath": "M50 5 L61 35 ...",
  "viewBox": "0 0 100 100",
  "defaultWidth": 60,
  "defaultHeight": 60,
  "color": "#facc15",
  "strokeColor": "#ca8a04"
}
```

**`svg` shape:**
```json
{
  "id": "CAR",
  "label": "Car",
  "shape": "svg",
  "svgMarkup": "<svg viewBox=\"0 0 100 100\"><rect .../></svg>",
  "defaultWidth": 80,
  "defaultHeight": 80,
  "color": "#3b82f6",
  "strokeColor": "#1e40af"
}
```

### Status colors

Status colors come from `palette.<theme>.statusColors` and change with the theme:

| `status` | Light | Dark |
|----------|-------|------|
| `free` | — (keeps the element type's own color) | — |
| `occupied` | `#fca5a5` | `#b91c1c` |
| `reserved` | `#fde68a` | `#a16207` |
| `disabled` | `#d1d5db` | `#475569` |

`free` has no color of its own: a free element looks exactly like its type.
You can override any of these or add **custom statuses** (any string, e.g.
`vip`) through `palette.statusColors`; it's merged key by key, so passing only
`{ vip }` keeps the others. Give a custom status a color in **both** themes — a
status without a color in the active palette keeps the type's color — and a
label in `statusLegend.labels` (otherwise the legend shows its raw key).

```tsx
<VenueMapViewer
  initialMap={map}
  elementStatus={[{ elementId: 'table-7', status: 'vip' }]}
  palette={{ light: { statusColors: { vip: '#d8b4fe' } }, dark: { statusColors: { vip: '#7e22ce' } } }}
  statusLegend={{ labels: { vip: 'VIP area' } }}
/>
```

### Unknown element types

An element whose `type` isn't defined in `domainConfigs`, in the map's embedded
`libraries` or in the libraries saved in `localStorage` is **not drawn**, and no
error is raised. A viewer must therefore receive the same `domainConfigs` as the
editor that built the map.

### Library persistence

Imported libraries are saved to `localStorage` under the `libraryStorageKey` key
(default `'venueMapEditor:libraries'`). They are restored automatically on
reload.

> `localStorage` only exists in **that browser**. A viewer on another device
> (or another user) won't have those libraries; it only sees the ones embedded
> in the map (`VenueMap.libraries`, added when a library is imported in the
> editor) and the `domainConfigs` you pass. For types that every map needs,
> prefer `domainConfigs`.

**Smart merge on import:** if a group with the same `id` already exists, only the
elements whose `id` is not already present are added. Existing elements are never
overwritten.

```tsx
// Change the storage key (useful with multiple editors)
<VenueMapEditor libraryStorageKey="my-project:libs" />

// Disable persistence
<VenueMapEditor libraryStorageKey="" />
```

### Per-object properties

| Field | Type | Required | Description |
|-------|------|-----------|-------------|
| `id` | `string` | ✓ | Unique type identifier |
| `label` | `string` | ✓ | Name shown in the palette |
| `shape` | `"rect" \| "circle" \| "arrow" \| "path" \| "svg" \| "image"` | ✓ | Object shape |
| `defaultWidth` | `number` | ✓ | Initial width (canvas units) |
| `defaultHeight` | `number` | ✓ | Initial height |
| `color` | `string` | ✓ | Fill color (#hex, rgb(), hsl()) |
| `strokeColor` | `string` | ✓ | Border color |
| `svgPath` | `string` | `shape:"path"` only | The SVG path's `d` attribute |
| `svgMarkup` | `string` | `shape:"svg"` only | Full SVG markup |
| `imageSrc` | `string` | `shape:"image"` only | Image as a base64 data URI (or http(s) URL) |
| `preserveAspectRatio` | `string` | — | How the image fits its box (`"xMidYMid meet"` by default) |
| `viewBox` | `string` | — | Coordinate space of the path |
| `fillRule` | `"nonzero" \| "evenodd"` | — | SVG fill rule |

### `path` shape in detail

The `svgPath` field accepts the `d` attribute of any standard SVG `<path>`. The
system scales the figure so it fills the `width × height` bounding box exactly.

```json
{
  "special": {
    "name": "Special",
    "objects": [
      {
        "id": "STAR",
        "label": "Star",
        "shape": "path",
        "viewBox": "0 0 100 100",
        "svgPath": "M50 5 L61 35 L95 35 L68 57 L79 91 L50 70 L21 91 L32 57 L5 35 L39 35 Z",
        "defaultWidth": 60,
        "defaultHeight": 60,
        "color": "#facc15",
        "strokeColor": "#ca8a04"
      },
      {
        "id": "GEAR",
        "label": "Gear",
        "shape": "path",
        "viewBox": "0 0 100 100",
        "fillRule": "evenodd",
        "svgPath": "M36.61,17.66 ...",
        "defaultWidth": 70,
        "defaultHeight": 70,
        "color": "#94a3b8",
        "strokeColor": "#334155"
      }
    ]
  }
}
```

### `image` shape in detail (base64 images)

To use a real image (PNG, JPG, WEBP, GIF, AVIF) as a map element:

```json
{
  "furniture": {
    "name": "Photos",
    "objects": [
      {
        "id": "SOFA_PHOTO",
        "label": "Sofa",
        "shape": "image",
        "imageSrc": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...",
        "preserveAspectRatio": "xMidYMid meet",
        "defaultWidth": 120,
        "defaultHeight": 80,
        "color": "#ffffff",
        "strokeColor": "#334155"
      }
    ]
  }
}
```

| Field | Description |
|-------|-------------|
| `imageSrc` | **base64 data URI** (recommended) or `http(s)` URL |
| `preserveAspectRatio` | `'xMidYMid meet'` contain (default) · `'xMidYMid slice'` cover (crops) · `'none'` stretch |

**Why base64:** the data URI travels inside the library JSON and the exported
map, so the map looks the same on any machine without relying on an image server.
The cost is size: base64 is ~33% larger than the original file and is duplicated
in every map that uses the library. For simple icons `shape: 'svg'` is far
cheaper.

> **Security:** only `data:image/*` (except SVG, which can contain scripts — use
> `shape: 'svg'` for vectors, which is sanitized) and `http(s)` URLs are
> accepted. Any other scheme is discarded.

Editor behavior:

- The image is drawn inside the element's box and can be moved, resized and rotated like any other element.
- When **selected** it is highlighted with an accent rectangle (an `<image>` doesn't accept a stroke of its own).
- Viewer **status colors** are applied as a translucent layer on top, since a bitmap can't be tinted.
- If `imageSrc` is missing or fails validation, a dashed box with an "Image unavailable" note is drawn instead of an invisible gap.

In the **ElementLibraryBuilder** pick the `Image (base64)` shape: selecting a
file converts it automatically, shows the preview, the embedded KB, and warns if
the image is too heavy.

### `svg` shape in detail

The `svgMarkup` field accepts a **complete SVG** as a string. The system extracts
the `viewBox` from the `<svg>` tag and renders the inner elements scaled.

The markup is respected as-is: at rest the editor **imposes no stroke**, so the
illustration looks exactly as designed, with no added outlines. When the element
is **selected**, an accent-colored stroke is inherited as a highlight. It always
inherits from the type:

- **`fill`** → the type's `color` (or the status color in viewer mode), applied
  only to shapes that don't declare their own `fill`.
- **`color`** → the type's `strokeColor`, so the markup can use `currentColor`
  wherever it wants that color.

If you want an outline, declare it in the markup itself (`stroke="currentColor"`,
`stroke-width="4"`…). On primitive shapes (`rect`, `circle`, `arrow`, `path`)
`strokeColor` is applied as a border.

> **Security:** the markup is sanitized by rebuilding the DOM tree against an SVG
> tag allowlist; `<script>`, `<foreignObject>`, `on*` handlers, `javascript:`
> URLs and external references are dropped.

```json
{
  "icons": {
    "name": "SVG icons",
    "objects": [
      {
        "id": "CAR",
        "label": "Car",
        "shape": "svg",
        "svgMarkup": "<svg viewBox=\"0 0 100 100\"><rect x=\"10\" y=\"40\" width=\"80\" height=\"35\" rx=\"5\" fill=\"currentColor\"/><circle cx=\"28\" cy=\"75\" r=\"9\" fill=\"currentColor\"/></svg>",
        "defaultWidth": 80,
        "defaultHeight": 80,
        "color": "#3b82f6",
        "strokeColor": "#1e40af"
      }
    ]
  }
}
```

### Multiple groups in one JSON file

A single file can hold as many groups as you need. Each group appears as a
**separate tab** in the palette.

```json
{
  "chairs":  { "name": "Chairs & seats", "objects": [ ... ] },
  "service": { "name": "Service area",   "objects": [ ... ] },
  "decor":   { "name": "Decoration",     "objects": [ ... ] }
}
```

### Example library — Parking lot

```json
{
  "spots": {
    "name": "Spots",
    "objects": [
      { "id": "SPOT",        "label": "Standard",  "shape": "rect",   "defaultWidth": 60,  "defaultHeight": 120, "color": "#dbeafe", "strokeColor": "#3b82f6" },
      { "id": "SPOT_DISCAP", "label": "Accessible","shape": "rect",   "defaultWidth": 80,  "defaultHeight": 120, "color": "#dcfce7", "strokeColor": "#22c55e" },
      { "id": "SPOT_EV",     "label": "EV charge", "shape": "rect",   "defaultWidth": 65,  "defaultHeight": 120, "color": "#d1fae5", "strokeColor": "#059669" },
      { "id": "SPOT_MOTO",   "label": "Motorcycle","shape": "rect",   "defaultWidth": 35,  "defaultHeight": 75,  "color": "#fef9c3", "strokeColor": "#eab308" }
    ]
  },
  "circulation": {
    "name": "Circulation",
    "objects": [
      { "id": "ENTRANCE", "label": "Entrance", "shape": "arrow", "defaultWidth": 85, "defaultHeight": 35, "color": "#dcfce7", "strokeColor": "#16a34a" },
      { "id": "EXIT",     "label": "Exit",     "shape": "arrow", "defaultWidth": 85, "defaultHeight": 35, "color": "#fee2e2", "strokeColor": "#dc2626" },
      { "id": "LANE",     "label": "Lane",     "shape": "rect",  "defaultWidth": 300,"defaultHeight": 60,  "color": "#f3f4f6", "strokeColor": "#9ca3af" }
    ]
  }
}
```

### Full data model

```
VenueMap
├── id: string
├── name: string
├── libraries?: ElementLibrary          ← imported libraries (embedded in the map)
└── floors: Floor[]
    ├── id: string
    ├── name: string
    ├── order: number
    ├── area: FloorArea                 ← floor shape (rect | polygon)
    │   ├── shape: 'rect' | 'polygon'
    │   ├── x?, y?, width?, height?    ← for shape: 'rect'
    │   └── points?: [number,number][] ← for shape: 'polygon'
    ├── wallNodes: WallNode[]           ← wall graph vertices
    ├── walls: Wall[]                   ← wall segments with thickness and material
    └── elements: MapElement[]
        ├── id: string
        ├── type: string               ← id of the library's ElementTypeDef
        ├── x, y, width, height: number
        ├── rotation: number           ← degrees
        ├── label?: string
        ├── clickable?: boolean        ← viewer click; falls back to the type's `clickable`, then false
        ├── locked?: boolean           ← can't be moved/deleted in the editor; no effect in the viewer
        └── metadata?: Record<string, unknown>  ← your app's own data
```

The `metadata` field is available for each app to store its own per-element data
(e.g. reservation ID, capacity, owner).

```tsx
const handleClick = (el: MapElement) => {
  const reservationId = el.metadata?.reservationId as string;
  openModal(reservationId);
};
```

### Editor tools

| Key | Tool | Function |
|-------|-------------|---------|
| `V` | Select | Move, resize and rotate elements. Drag the floor's **border** to move it. |
| `H` | Pan | Pan the canvas with the left button (or one finger). |
| `W` | Wall | A click sets the start; the next click ends the segment and chains the next one from that same node. Hold `Shift` to lock the angle to 0°/45°/90°. A label shows the length and angle while drawing (in `measureUnit` if set). Right-click or `Esc` cancels. |
| `P` | Place | A click on the floor places the element selected in the palette. Set **rows × columns** and spacing in the palette bar to place a whole block in one click. |
| `E` | Erase | Clicking an element or wall deletes it. |
| `Esc` | — | Back to Select and clears the selection. |
| `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y` | — | Undo / Redo. |
| `Ctrl+D` | — | Duplicate the selection. |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | — | Copy / cut / paste the selection, on the same floor or another one. |
| `Ctrl+A` | — | Select all elements on the floor. |
| `Ctrl+Shift+L` | — | Lock / unlock the selection. |
| `Ctrl+]` / `Ctrl+[` | — | Bring the selection forward / send it backward one layer (with `Shift`: to the front / back). Also in the panel's *Orden* section. |
| `Del / Backspace` | — | Delete the selection (elements or wall). |
| `↑ ↓ ← →` | — | Nudge the selection by 1 px (with `Shift`, one grid step). |
| `+ / -` | — | Zoom in / out, centered on the view. |
| `Ctrl+0` | — | Fit the view to the plan. |
| `Ctrl+F` | — | Search an element by label or type (all floors); `Enter` goes to it. |
| Mouse wheel | — | Zoom centered on the cursor (respects trackpad sensitivity). |
| Middle click + drag | — | Pan the canvas in any mode. |

> The shortcuts only fire when focus is **inside** the editor, so several editors
> (or a form next to it) can coexist on the same page without stealing keys.

### Responsive layout

The editor adapts to the space it is actually given. The breakpoints are based on
the **editor's own container**, measured with a `ResizeObserver` — not on the
viewport. This is deliberate: as an embeddable component it may live in a 300 px
sidebar on a 1920 px screen, where Tailwind's viewport-based `sm:`/`md:`
variants would wrongly apply the desktop layout.

| Container width | Layout |
|-----------------|--------|
| ≥ 640 px | Toolbar in one row · properties panel as a **side column** (224 px) |
| < 640 px | Properties panel becomes a **bottom sheet** (full width, max 45% height, with a close button) · palette scrolls in a single row |
| < 420 px | The zoom percentage and separators are hidden; the toolbar scrolls horizontally |

The toolbar never squashes or overflows: it scrolls horizontally when it doesn't
fit. Floor tabs already scroll.

**The view re-fits itself.** Whenever the layout changes — rotating a device,
opening the panel, switching to compact — the map is re-framed so it stays fully
visible. Without this, resizing left the plan cropped off-screen, since the fit
only happened on mount. If you have already panned or zoomed by hand, your
framing is kept and never overridden; press **Fit view** (or `Ctrl+0`) to hand
control back to the automatic fit.

### Touch screens

The editor is built on Pointer Events, so every gesture works the same with a
mouse, a finger or a stylus. On top of that, touch-specific behavior:

| Gesture | Action |
|---------|--------|
| One finger drag | Same as the active tool: move an element, draw the lasso, pan in PAN mode. |
| **Two fingers pinch** | Zoom, anchored at the midpoint between the fingers. |
| **Two fingers drag** | Pan the canvas — works in **any** tool, no need to switch to PAN. |
| Double tap on a vertex | Deletes it (polygon floor). |
| Double tap on a floor tab | Renames it. |

Touch adjustments applied automatically when a coarse pointer (a finger) is
detected via `(any-pointer: coarse)`:

- **Grab areas grow** from ~14 px to ~44 px. The handles keep their small visual
  size, but each one gets a larger invisible hit area, which is what makes
  resizing and rotating usable with a fingertip.
- **Floor tabs and their buttons get taller**, so switching or closing a floor
  doesn't need pixel precision.
- While drawing a wall, a **"Cancel" chip** appears on the canvas: touch has no
  right-click and no `Esc` key, so without it the wall tool would be impossible
  to back out of.

The canvas sets `touch-action: none`, so the browser never steals the gesture for
page scroll or its own pinch-zoom. Starting a two-finger gesture also cancels any
lasso or wall in progress, so a pinch can't be mistaken for a selection.

> Keyboard shortcuts obviously aren't available on a tablet without a keyboard.
> Every destructive action also has a button: delete and duplicate live in the
> properties panel, and undo/redo/zoom are in the toolbar.

### Selection

- **Click** an element to select it; with `Ctrl`/`Cmd`/`Shift` it is added or removed.
- **Lasso**: drag over the floor to select by area (with `Ctrl` it adds to the
  selection). The floor's interior is free for the lasso; to **move the floor**
  drag its **border**.
- **Click** a wall to select it and open its panel (material and thickness).
- **Several selected**: dragging any of them moves the whole group (it stops as
  one piece at the floor's edge). A dashed box replaces the per-element
  handles: its top handle rotates the group around its center (`Shift`: 15°
  steps) and its corners scale it uniformly from the opposite corner. Each
  gesture is one undo step.
- **Align / distribute**: with several selected, the panel's *Alinear*
  section aligns their visible edges or centers (left, center, right, top,
  middle, bottom, using each element's rotated footprint) and, with three or
  more, spreads them with equal gaps horizontally or vertically (the two ends
  stay put).
- **Numbering**: with several selected, the panel's *Numerar* section labels
  them in reading order (rows top to bottom, each left to right): by rows
  (`A1, A2… B1…`) or sequential (`1, 2, 3…`, with an optional prefix such as
  `Mesa `), from any starting number, with a preview.
- **Smart guides**: while dragging one element or a group, its edges and
  center snap to those of other elements and of the floor when they're within
  6 screen pixels, and pink guide lines show the alignment. Hold `Alt` while
  dragging to move freely; turn them off entirely with `smartGuides={false}`.
- **Lock**: the panel's *Bloquear* button (or `Ctrl+Shift+L`) locks elements.
  A locked element can still be selected with a click (to unlock it or edit its
  fields in the panel), but it can't be dragged, rotated, resized, erased or
  deleted, and it's left out of the lasso and `Ctrl+A`. In a group it stays
  put, and when aligning it acts as an anchor. Stored as `locked: true` on the
  element; it has no effect in the viewer.
- **Copy / paste**: pasting on the same floor offsets the copy 20 px each time;
  on another floor the first paste lands in the same position (handy to repeat
  a layout across floors). After a cut, the first paste returns the elements to
  where they were. Copy and paste also have toolbar buttons for touch screens.

### Floor management

The tab bar (visible even in viewer mode) lets you:

- **Map name** (edit mode only, left of the tabs) → click to rename the map;
  `Enter` saves, `Esc` discards, and it's one undo step

- **Click** → switch the active floor
- **Double-click** the name → rename inline
- **◀ ▶** → reorder the active floor
- **×** → delete the floor (minimum 1)
- **+** → add a new floor

### Floor shape (Rect vs Polygon)

The **Rect / Poly** button on the toolbar toggles between:

- **Rect**: a rectangle with 8 resize handles on the edges and corners.
- **Poly**: a free polygon. Drag the vertices (blue squares). Clicking the center
  diamond of an edge adds a vertex. Double-clicking a vertex removes it (minimum 3).

Elements and walls are always kept inside the floor when moved or placed (see
[Collision with the map](#collision-with-the-map-containment)).

### Export / Import the map

| Button | Function |
|-------|---------|
| ⬇ Export map | Downloads the current state as `.json` (includes the embedded libraries for portability). |
| ⬆ Import map | Loads a previously exported `.json`, replacing the current map. |
| ⊞ Load library | Loads an elements `.json`. Groups are added to the palette as new tabs. If the group already exists, only objects with a new `id` are added. The library is persisted automatically to `localStorage`. |

---

### Claude Code skill (`venuemap-libreria`)

A [Claude Code](https://claude.com/claude-code) skill ships with the package to
build element libraries for the map. See
[Claude Code skills](#claude-code-skills).

## ElementLibraryBuilder

A visual interface to create JSON element libraries for the VenueMapEditor:

```tsx
import { ElementLibraryBuilder } from 'neogestify-ui-components';
// or, from its own subpath:
import { ElementLibraryBuilder } from 'neogestify-ui-components/element-library-builder';

function App() {
  return (
    <div style={{ height: '800px' }}>
      <ElementLibraryBuilder />
    </div>
  );
}
```

Features:
- Create/rename/delete element groups
- Add/edit/delete elements
- Configure shape, size, colors
- Supports shapes: rect, circle, arrow, path, svg, image (with base64 upload)
- Preview of the generated JSON
- Download as a .json file
- Copy to clipboard

### Responsive layout

Like the map editor, the builder measures **its own container** (not the
viewport) and reflows its three columns:

| Container width | Layout |
|-----------------|--------|
| ≥ 900 px | Three columns: groups/elements · element editor · output JSON |
| 640–900 px | Groups/elements and the editor side by side; **output JSON moves below** |
| < 640 px | Single column: everything stacked, form fields become one per row, and the element list is height-capped so it doesn't push the rest off-screen |

---

## Calendar / DatePicker

A dependency-free calendar (no `date-fns`, no `moment`) designed for touch:
large hit targets, swipe to change month, quick month/year pickers, and an
automatic collapse to a single month on narrow containers.

```tsx
import { Calendar, DatePicker, rangePresets } from 'neogestify-ui-components';
import type { DateRange } from 'neogestify-ui-components';

// Single date
const [date, setDate] = useState<Date | null>(null);
<Calendar value={date} onChange={setDate} />

// Several dates
const [days, setDays] = useState<Date[]>([]);
<Calendar mode="multiple" maxSelections={5} value={days} onChange={setDays} />

// Range — two months on desktop, one on mobile
const [range, setRange] = useState<DateRange>({ start: null, end: null });
<Calendar mode="range" value={range} onChange={setRange} presets={rangePresets()} maxRangeDays={30} />

// As a form field (popover on desktop, bottom sheet on mobile)
<DatePicker mode="range" label="Stay" name="stay" value={range} onChange={setRange} />
```

### Mobile behaviour

| Feature | Behaviour |
|---------|-----------|
| Hit targets | Day cells are 40 px tall by default (`size="lg"` → 48 px), the minimum recommended for touch |
| Swipe | Dragging horizontally over the grid moves to the previous/next month. Vertical page scroll is never blocked |
| Responsive months | The calendar measures **its own container**: under 640 px it always renders a single month, whatever `numberOfMonths` says |
| DatePicker | Under 640 px of viewport it opens as a full-width bottom sheet (portal + backdrop + shared scroll lock) instead of a floating panel. The sheet mounts in the active top layer, so inside an open `Modal` or `Drawer` it shows above it. The desktop panel is `absolute` under the field, **without** a portal: an ancestor with `overflow: hidden/auto` clips it |
| Quick navigation | Tapping the title opens a month grid, and from there a year grid — no need to tap `>` twelve times |

### `Calendar` props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `mode` | `'single' \| 'range' \| 'multiple'` | `'single'` | Selection mode. The type of `value`/`onChange` follows it |
| `value` / `defaultValue` | `Date \| null`, `DateRange`, `Date[]` | — | Controlled / uncontrolled value |
| `onChange` | `(value) => void` | — | Fires on every change (including a half-open range) |
| `onComplete` | `(value) => void` | — | Fires only when the selection is complete (closed range, chosen date) |
| `month` / `defaultMonth` / `onMonthChange` | `Date` / `(m: Date) => void` | — | Visible month, controllable |
| `minDate` / `maxDate` | `Date \| string \| number` | — | Selectable bounds |
| `disabledDates` | `DateInput[] \| (d: Date) => boolean` | — | Blocked days (`Date`, `'YYYY-MM-DD'` or timestamp) |
| `disabledDaysOfWeek` | `WeekDay[]` | — | E.g. `[0, 6]` to block weekends |
| `minRangeDays` / `maxRangeDays` | `number` | — | Range length limits (while closing it, invalid days are disabled) |
| `maxSelections` | `number` | — | Cap in `multiple` mode |
| `numberOfMonths` | `number` | `2` in `range`, else `1` | Months rendered side by side |
| `responsive` | `boolean` | `true` | Collapse to one month under 640 px of container width |
| `locale` | `string` | `'es-ES'` | Any BCP-47 tag; month/day names come from `Intl` |
| `weekStartsOn` | `0..6` | locale's | `0` = Sunday |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | Cell height: 32 / 40 / 48 px |
| `presets` | `CalendarPreset[]` | — | Range shortcuts. Use `rangePresets()` for the usual ones |
| `showOutsideDays` | `boolean` | `true` | Show the previous/next month filler days |
| `showFooter` | `boolean` | `true` | "Today" / "Clear" bar |
| `showValueSummary` | `boolean` | `false` | Text summary of the current selection |
| `swipeNavigation` | `boolean` | `true` | Change month by swiping |
| `readOnly` / `disabled` | `boolean` | `false` | `readOnly` still allows navigation |
| `labels` | `Partial<CalendarLabels>` | Spanish | UI strings (translate here) |
| `renderDay` | `(state: DayState) => ReactNode` | — | Custom cell content (dots, prices, availability…). It **replaces** the whole content, day number included: render `state.date.getDate()` yourself |
| `onDayClick` | `(d: Date) => void` | — | Fires even on disabled days |

### `DatePicker` props

Takes the `Calendar` props except `showFooter` and `autoFocus`, plus: `label`,
`placeholder`, `error`, `helperText`, `displayFormat` (an
`Intl.DateTimeFormatOptions`), `clearable`, `closeOnSelect`, `name` (renders a
hidden input: `YYYY-MM-DD`, `start/end` for ranges, comma-separated for
multiple), `required`, `onOpenChange`, and the `className` / `inputClassName` /
`calendarClassName` slots.

Inside the picker the calendar always has its footer, `responsive` is forced off
and `showValueSummary` is on in `range` mode, whatever you pass. The number of
months is decided by the viewport instead: one in the mobile sheet,
`numberOfMonths` (2 in `range`) on desktop.

It does not use `Field`: it draws its own label, helper and error around a
trigger button, and `required` only paints the asterisk — validate yourself and
pass `error`.

### Keyboard

`←` `→` `↑` `↓` move day by day / week by week · `Home` / `End` jump to the
start/end of the week · `PageUp` / `PageDown` change month (with `Shift`, year)
· `Enter` / `Space` select · `Esc` cancels a half-open range, and closes the
`DatePicker`.

### Date helpers

The module also exports the utilities it uses internally, all local-time and
dependency-free: `startOfDay`, `addDays`, `addMonths`, `startOfMonth`,
`endOfMonth`, `isSameDay`, `isSameMonth`, `isBeforeDay`, `isAfterDay`,
`compareDay`, `diffDays`, `isWithin`, `normalizeRange`, `toDate`, `toISODate`,
`formatDate`, `formatMonthYear` and `getMonthMatrix` (the 6×7 grid of a month).
`DEFAULT_LABELS` holds the default (Spanish) UI strings.

Values that come out of the calendar are `Date`s at local midnight. Send them
with `toISODate(d)`, not `toISOString()`, which converts to UTC and can shift
the day; parse API dates with `toDate('YYYY-MM-DD')`, which builds them in local
time.

`rangePresets(keys?, labels?)` takes any of `today`, `yesterday`, `last7`,
`last30`, `thisMonth`, `lastMonth`, `next7`, `next30` (the first five by
default) and an optional map of labels to translate them:

```tsx
rangePresets(['last7', 'next30'], { last7: 'Last 7 days', next30: 'Next 30 days' });
```

---

## Showcase / Demo

```bash
cd showcase
bun install
bun dev
```

Open http://localhost:5173 in your browser.

The showcase resolves the library from **its source** (`../src`), through an
alias in `vite.config.ts` and a matching `paths` entry in `tsconfig.json`. Two
consequences worth knowing:

- You don't need to run `bun run build` in the library to see your changes —
  edits show up on the next hot reload.
- It exercises the source, not the published package. The `exports` map, the
  `"use client"` directives and the compiled `dist` are verified by CI instead.

It used to be a path dependency (`"neogestify-ui-components": "../.."`), which
**hangs `bun install`**: bun treats a bare path as a folder and copies the whole
directory — including `.git`, `node_modules` and `showcase/` itself, which
points straight back here. The install recursed into itself and never reached
`dist`.

## Development

### Build

```bash
bun install
bun run build
```

### Project structure

```
ui-components/
├── src/
│   ├── components/
│   │   ├── html/          # HTML components
│   │   ├── icons/        # SVG icons
│   │   ├── alerts/       # SweetAlert2 alerts
│   │   ├── VenueMapEditor/  # Map editor
│   │   └── ElementLibraryBuilder/ # Library builder
│   ├── context/
│   │   └── theme/        # Theme system
│   └── types/            # TypeScript types
├── skills/               # Public Claude Code skills (shipped in the package)
├── showcase/             # Demo/Showcase
└── dist/                 # Build output
```

### Releases

`.github/workflows/release.yml` publishes a GitHub release when a new version
reaches `main`: bump `version` in `package.json`, add its `## <version>`
section to `CHANGELOG.md`, and merge. The workflow runs `bun run check` and the
build, tags `v<version>`, uses that CHANGELOG section as the release notes, and
attaches the npm tarball and one zip per skill. Pushes that don't change the
version do nothing (the tag already exists); it can also be run by hand from
the Actions tab. It does not publish to npm.

## Claude Code skills

The package ships two [Claude Code](https://claude.com/claude-code) skills (in
Spanish) under `skills/`, so coding agents use the library correctly:

| Skill | What it teaches |
|-------|-----------------|
| `neogestify-ui` | Using the library in an app: Tailwind v4 setup per framework, theming and dark mode, and the exact API of every component (forms, controls, tables, overlays, navigation, alerts, icons, calendar, VenueMap). One short `SKILL.md` plus a reference file per area, read on demand |
| `venuemap-libreria` | Building element libraries (`ElementLibrary` JSON) and base palettes (`DomainConfig`) for the map, with a validator script |

Install them by copying the folders:

```bash
# for all your projects
cp -r node_modules/neogestify-ui-components/skills/* ~/.claude/skills/
# or only for this project
mkdir -p .claude/skills && cp -r node_modules/neogestify-ui-components/skills/* .claude/skills/
```

Each one is also attached as `<skill>-skill.zip` to every
[GitHub release](https://github.com/NeoGestify/ui-components/releases).

## Dark Mode

The components support dark mode automatically using Tailwind's `dark:` classes.
If you use Tailwind v4, make sure the variant is configured in your main CSS (see
[Setup](#setup)):

```css
@variant dark (&:where(.dark, .dark *)) {
  /* dark mode variant */
}
```

Without it, Tailwind v4's default `dark:` variant follows the OS
(`prefers-color-scheme`) instead of the `.dark` class, so the library ignores
`ThemeProvider` and the toggle.

To enable dark mode:

```tsx
document.documentElement.classList.add('dark');
```

Or use the library's theme system (ThemeProvider + ThemeToggle). Don't mix
both: when `ThemeProvider` is mounted it owns the class on `<html>` and
overwrites a manual one on mount and on every theme change — use `useTheme().setTheme('dark')` instead.

## License

MIT
