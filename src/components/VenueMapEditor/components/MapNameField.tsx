import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { IconPencil } from '../../icons';
import { bg, border, bgHover, focusVisibleRing, text, textHover } from '../../../theme/tokens';
import { motion } from '../../../theme/motion';
import { cn } from '../../../internal/cn';

/** Longitud máxima del nombre del mapa. */
export const MAP_NAME_MAX = 80;

interface MapNameFieldProps {
  name: string;
  onRename: (name: string) => void;
  /** Botón más alto (puntero grueso). */
  coarse?: boolean;
}

/**
 * Nombre del mapa, editable en línea: clic (o Intro con el foco) para
 * editarlo, Intro o salir del campo para guardarlo, Esc para descartarlo.
 * Un nombre vacío no se guarda.
 */
export function MapNameField({ name, onRename, coarse = false }: MapNameFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    const next = draft.trim().slice(0, MAP_NAME_MAX);
    setDraft(null);
    if (next && next !== name) onRename(next);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setDraft(null); }
  };

  if (draft !== null) {
    return (
      <input
        autoFocus
        aria-label="Nombre del mapa"
        value={draft}
        maxLength={MAP_NAME_MAX}
        onChange={e => setDraft(e.target.value)}
        onFocus={e => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className={cn(
          `w-44 shrink-0 my-1 ml-2 px-1.5 rounded border ${border.base} ${bg.surface} text-xs font-semibold ${text.base}`,
          '[color-scheme:light] dark:[color-scheme:dark]',
          focusVisibleRing,
        )}
      />
    );
  }

  return (
    <button
      type="button"
      title="Cambiar el nombre del mapa"
      aria-label={`Nombre del mapa: ${name || 'sin nombre'}. Pulsa para cambiarlo`}
      onClick={() => setDraft(name)}
      className={cn(
        `group flex items-center gap-1 shrink-0 max-w-[14rem] ml-1 px-1.5 rounded text-xs font-semibold`,
        `${text.base} ${bgHover.surface} ${motion.colors} cursor-pointer`,
        coarse ? 'py-2' : 'py-1',
        focusVisibleRing,
      )}
    >
      <span className="truncate">{name || 'Sin nombre'}</span>
      <IconPencil className={`w-3 h-3 shrink-0 ${text.faint} ${textHover.muted} opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100`} />
    </button>
  );
}
