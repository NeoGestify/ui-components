import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { SearchIcon } from '../../icons';
import type { VenueMap } from '../types';
import { searchElements } from '../utils/search';
import { bg, bgHover, border, focusVisibleRing, text, textHover } from '../../../theme/tokens';
import { motion } from '../../../theme/motion';
import { cn } from '../../../internal/cn';

const MAX_RESULTS = 8;

interface ElementSearchProps {
  map: VenueMap;
  typeLabel: (typeId: string) => string;
  onPick: (id: string) => void;
  /** Cambia para abrir el buscador desde fuera (atajo Ctrl+F). */
  openSignal?: number;
  coarse?: boolean;
}

/**
 * Buscador de elementos (etiqueta o tipo, en todas las plantas). Se abre con
 * la lupa o con Ctrl+F; flechas para moverse entre resultados, Intro para ir
 * al elegido, Esc para cerrar.
 */
export function ElementSearch({ map, typeLabel, onPick, openSignal = 0, coarse = false }: ElementSearchProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (openSignal > 0) { setOpen(true); setTimeout(() => inputRef.current?.select(), 0); }
  }, [openSignal]);

  const all = useMemo(() => searchElements(map, typeLabel, query), [map, typeLabel, query]);
  const results = all.slice(0, MAX_RESULTS);
  const multiFloor = map.floors.length > 1;

  const close = () => { setOpen(false); setActive(0); };
  const pick = (i: number) => {
    const r = results[i];
    if (!r) return;
    onPick(r.id);
    setActive(i);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
  };

  if (!open) {
    return (
      <button
        type="button"
        title="Buscar elemento (Ctrl+F)"
        aria-label="Buscar elemento"
        onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 0); }}
        className={cn(
          `flex items-center justify-center shrink-0 rounded ${text.subtle} ${textHover.base} ${bgHover.surface} ${motion.colors} cursor-pointer`,
          coarse ? 'w-9 h-9' : 'w-7 h-7',
          focusVisibleRing,
        )}
      >
        <SearchIcon className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <div
      className="relative shrink-0"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close(); }}
    >
      <input
        ref={inputRef}
        autoFocus
        type="search"
        role="combobox"
        aria-label="Buscar elemento"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
        placeholder="Buscar elemento…"
        value={query}
        onChange={e => { setQuery(e.target.value); setActive(0); }}
        onKeyDown={onKeyDown}
        className={cn(
          `w-48 my-1 px-2 py-1 rounded border ${border.base} ${bg.surface} text-xs ${text.base}`,
          '[color-scheme:light] dark:[color-scheme:dark]',
          focusVisibleRing,
        )}
      />
      {query.trim() !== '' && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Resultados"
          className={`absolute right-0 top-full z-30 mt-1 w-64 max-h-72 overflow-y-auto rounded-md border ${border.subtle} ${bg.surface} shadow-lg py-1 text-xs`}
        >
          {results.length === 0 && (
            <li className={`px-3 py-2 ${text.faint}`}>Sin resultados</li>
          )}
          {results.map((r, i) => (
            // El teclado lo lleva el campo (combobox con aria-activedescendant):
            // el clic en la opción es solo para el ratón.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <li
              key={r.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // `mousedown` + preventDefault: el foco no sale del campo, así
              // el buscador no se cierra antes de recibir el clic.
              onMouseDown={e => e.preventDefault()}
              onClick={() => pick(i)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                'flex items-baseline gap-2 px-3 py-1.5 cursor-pointer',
                i === active ? `${bg.surfaceMuted} ${text.base}` : text.muted,
              )}
            >
              <span className="font-medium truncate">{r.label}</span>
              <span className={`ml-auto shrink-0 ${text.faint}`}>
                {r.label !== r.typeLabel ? r.typeLabel : ''}{multiFloor ? `${r.label !== r.typeLabel ? ' · ' : ''}${r.floorName}` : ''}
              </span>
            </li>
          ))}
          {all.length > MAX_RESULTS && (
            <li className={`px-3 py-1.5 ${text.faint}`}>y {all.length - MAX_RESULTS} más: afina la búsqueda</li>
          )}
        </ul>
      )}
    </div>
  );
}
