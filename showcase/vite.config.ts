import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { execSync } from 'child_process'

/** Qué versión de la librería se está sirviendo: `VME_ETIQUETA` o la rama de git. */
function versionLibreria(): string {
  if (process.env.VME_ETIQUETA) return process.env.VME_ETIQUETA
  try {
    const cwd = path.resolve(__dirname, '..')
    const rama = execSync('git rev-parse --abbrev-ref HEAD', { cwd }).toString().trim()
    const sha = execSync('git rev-parse --short HEAD', { cwd }).toString().trim()
    return `${rama} (${sha})`
  } catch {
    return 'desconocida'
  }
}

/**
 * Cuenta los renders de `ElementNode` del VenueMapEditor en `window.__vmeRenders`
 * y anota en `window.__vmeVersion` qué versión de la librería se sirve (lo
 * muestra `demos/ContadorRenders.tsx`). Solo en `vite dev` y solo aquí: la
 * librería no lleva ningún código de medición.
 */
function contadorRenders(): Plugin {
  const ancla = '}: ElementNodeProps) {'
  return {
    name: 'contador-renders',
    apply: 'serve',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('VenueMapEditor/components/ElementNode.tsx')) return
      if (!code.includes(ancla)) {
        this.warn('contador-renders: no encuentro el inicio de ElementNodeImpl; el contador queda apagado')
        return
      }
      const version = JSON.stringify(versionLibreria())
      return `window.__vmeVersion = ${version};\n` +
        code.replace(ancla, `${ancla}\n  window.__vmeRenders = (window.__vmeRenders ?? 0) + 1;`)
    },
  }
}

export default defineConfig({
  plugins: [contadorRenders(), react(), tailwindcss()],
  optimizeDeps: {
    include: ['sweetalert2', 'sweetalert2-react-content'],
    force: true
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      // La librería se resuelve contra su CÓDIGO FUENTE, no contra el paquete
      // instalado. Antes era una dependencia de ruta (`"../../ui-components"`),
      // y bun trata eso como una carpeta: copiaba el directorio entero —`.git`,
      // `node_modules` y el propio `showcase/`, que apunta de vuelta aquí— así
      // que `bun install` se quedaba copiándose a sí mismo sin llegar nunca a
      // `dist`.
      //
      // Con el alias no hay nada que instalar ni que enlazar, y además cada
      // cambio en la librería se ve al instante: no hace falta `bun run build`
      // entre medias.
      //
      // Para probar el PAQUETE de verdad (mapa de `exports`, `"use client"`,
      // el `dist` compilado) hay que instalarlo en un proyecto aparte; de eso
      // se encarga la CI.
      'neogestify-ui-components': path.resolve(__dirname, '../src/index.ts'),
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, '../src/components'),
      '@context': path.resolve(__dirname, '../src/context'),
    }
  },
  server: {
    fs: {
      allow: ['..']
    }
  }
})
