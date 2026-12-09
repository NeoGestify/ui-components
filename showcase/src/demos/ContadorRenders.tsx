import { useEffect, useState } from 'react';
import type { ProfilerOnRenderCallback } from 'react';
import type { VenueMap } from 'neogestify-ui-components';

/**
 * Contador de renders del VenueMapEditor, solo para el showcase.
 *
 * - `window.__vmeRenders` lo incrementa cada render de `ElementNode`. No está
 *   en la librería: lo inyecta el plugin `contador-renders` de `vite.config.ts`
 *   al servir el código fuente.
 * - `registrarCommit` va en un `<Profiler>` alrededor del editor: cuenta los
 *   commits de React y cuánto tardan.
 *
 * El panel lee los números cada 250 ms en vez de suscribirse: así mostrarlos
 * no provoca renders del editor que falseen la cuenta.
 */

declare global {
  interface Window { __vmeRenders?: number; __vmeVersion?: string }
}

const stats = { commits: 0, ms: 0, ultimoMs: 0, maxMs: 0 };

export const registrarCommit: ProfilerOnRenderCallback = (_id, _fase, actualDuration) => {
  stats.commits++;
  stats.ms += actualDuration;
  stats.ultimoMs = actualDuration;
  stats.maxMs = Math.max(stats.maxMs, actualDuration);
};

function reiniciar() {
  window.__vmeRenders = 0;
  stats.commits = 0;
  stats.ms = 0;
  stats.ultimoMs = 0;
  stats.maxMs = 0;
}

/** Mapa de prueba: `filas × columnas` sillas en una sola planta. */
export function mapaDePrueba(tipo: string, filas = 15, columnas = 20): VenueMap {
  const paso = 50, tam = 40, margen = 30;
  const elements = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      elements.push({
        id: `silla-${f}-${c}`,
        type: tipo,
        x: margen + c * paso,
        y: margen + f * paso,
        width: tam,
        height: tam,
        rotation: 0,
        label: `${String.fromCharCode(65 + f)}${c + 1}`,
      });
    }
  }
  return {
    id: `prueba-${Date.now()}`,
    name: `Prueba ${filas * columnas} elementos`,
    floors: [{
      id: `prueba-${filas * columnas}`,
      name: 'Planta',
      order: 0,
      area: { shape: 'rect', x: 0, y: 0, width: margen * 2 + columnas * paso - (paso - tam), height: margen * 2 + filas * paso - (paso - tam) },
      wallNodes: [],
      walls: [],
      elements,
    }],
  };
}

export function ContadorRenders() {
  const [, refrescar] = useState(0);
  useEffect(() => {
    const t = setInterval(() => refrescar(n => n + 1), 250);
    return () => clearInterval(t);
  }, []);

  const renders = window.__vmeRenders;
  const activo = renders !== undefined;
  const dato = (etiqueta: string, valor: string) => (
    <div className="flex flex-col">
      <span className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">{etiqueta}</span>
      <span className="font-mono text-lg tabular-nums text-gray-900 dark:text-white">{valor}</span>
    </div>
  );

  return (
    <div className="mb-3 flex flex-wrap items-end gap-x-6 gap-y-2 rounded-lg border border-dashed border-gray-300 dark:border-gray-600 px-4 py-3">
      <p className="basis-full text-sm text-gray-700 dark:text-gray-200">
        Librería servida: <strong className="font-mono">{window.__vmeVersion ?? '—'}</strong>
      </p>
      {dato('Renders de elementos', activo ? String(renders) : '—')}
      {dato('Commits de React', String(stats.commits))}
      {dato('Último commit', `${stats.ultimoMs.toFixed(1)} ms`)}
      {dato('Commit más lento', `${stats.maxMs.toFixed(1)} ms`)}
      {dato('Tiempo total', `${stats.ms.toFixed(0)} ms`)}
      <button
        type="button"
        onClick={reiniciar}
        className="cursor-pointer rounded-md border border-gray-300 dark:border-gray-600 px-3 py-1 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
      >
        Reiniciar contadores
      </button>
      <p className="basis-full text-xs text-gray-500 dark:text-gray-400">
        {activo
          ? 'Reinicia y luego arrastra un elemento o haz zoom. En desarrollo React.StrictMode pinta cada componente dos veces: cuenta la mitad.'
          : 'El contador de elementos se activa al pintar el primer elemento (lo inyecta el plugin de vite.config.ts, solo en `vite dev`).'}
      </p>
    </div>
  );
}
