import { useCallback, useState, useEffect, useMemo } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import type { MapElement, ElementTypeDef, Wall, WallMaterial } from '../types';
import { parseSvgMarkup } from '../utils/svgParser';
import { sanitizeImageSrc } from '../utils/imageSrc';
import { isClickable } from '../utils/interaction';
import { numberElements } from '../utils/numbering';
import { alignElements, distributeElements } from '../utils/align';
import type { AlignMode, DistributeAxis, Positions } from '../utils/align';
import {
  IconAlignLeft, IconAlignCenterX, IconAlignRight, IconAlignTop, IconAlignMiddle, IconAlignBottom,
  IconDistributeX, IconDistributeY,
  IconBringFront, IconBringForward, IconSendBackward, IconSendBack, IconLock, IconUnlock,
} from '../../icons';
import type { ZOrderOp } from '../utils/zOrder';
import { formatLength } from '../utils/measure';
import type { MeasureUnit } from '../utils/measure';
import type { NumberingScheme } from '../utils/numbering';
import { bg, bgHover, border, focusVisibleRing, ringAccent, text, textHover } from '../../../theme/tokens';
import { motion } from '../../../theme/motion';

interface PropertiesPanelProps {
  elements: MapElement[];
  typeDefs: Map<string, ElementTypeDef>;
  /** Pared seleccionada (tiene prioridad cuando no hay elementos elegidos). */
  wall?: Wall | null;
  onChangeWall?: (id: string, patch: Partial<Pick<Wall, 'thickness' | 'material'>>) => void;
  onDeleteWall?: (id: string) => void;
  /** Longitud de la pared seleccionada (unidades del lienzo). */
  wallLength?: number;
  measureUnit?: MeasureUnit;
  onChangeLabel: (id: string, label: string) => void;
  onChangeGeometry: (id: string, x: number, y: number, w: number, h: number, r: number) => void;
  onChangeClickable: (id: string, clickable: boolean) => void;
  onDelete: (ids: string[]) => void;
  onDuplicate: (ids: string[]) => void;
  /** Cambia la etiqueta de varios elementos de una vez (un paso de deshacer). */
  onChangeLabels?: (labels: Map<string, string>) => void;
  /** Mueve varios elementos a la vez (alinear, distribuir): un paso de deshacer. */
  onMoveElements?: (positions: Positions) => void;
  /** Cambia el orden de capas de los elementos (el último se pinta encima). */
  onReorder?: (ids: string[], op: ZOrderOp) => void;
  /** Bloquea o desbloquea elementos. */
  onSetLocked?: (ids: string[], locked: boolean) => void;
  /** Contenedor estrecho: el panel pasa de columna lateral a hoja inferior. */
  compact?: boolean;
  /** Contenedor bajo: se limita más la altura de la hoja. */
  short?: boolean;
  /** Cierra el panel (solo se ofrece en compacto, donde tapa el lienzo). */
  onClose?: () => void;
}

// ─── Estilos compartidos ──────────────────────────────────────────────────────

const PANEL_BASE =
  `${border.subtle} ${bg.surface} flex flex-col shrink-0`;

/**
 * En pantallas anchas es una columna lateral fija; en estrechas se convierte en
 * una hoja inferior a todo el ancho, porque 224 px de columna se comen más de
 * la mitad de la pantalla de un móvil y dejan el lienzo inservible.
 */
function panelCls(compact: boolean, short: boolean): string {
  if (!compact) return `${PANEL_BASE} w-56 border-l overflow-y-auto`;
  return `${PANEL_BASE} w-full border-t ${short ? 'max-h-[55%]' : 'max-h-[45%]'} overflow-y-auto`;
}
const HEADER_CLS =
  `px-3 py-2 border-b ${border.subtle} text-xs font-semibold ${text.subtle} uppercase tracking-wide`;
const FIELD_LABEL_CLS =
  `text-[10px] font-medium ${text.faint} uppercase tracking-wide`;
const CONTROL_CLS =
  `w-full border ${border.subtle} rounded px-1.5 py-1 text-xs ` +
  `${text.muted} ${bg.surface} ` +
  '[color-scheme:light] dark:[color-scheme:dark] ' +
  `focus:outline-none focus:ring-1 focus:${ringAccent}`;
/**
 * Indicador de foco compartido. `focus-visible` (y no `focus`) para que el
 * anillo salga al navegar con teclado pero no al pulsar con el ratón.
 */
const FOCUS_CLS =
  focusVisibleRing;
const BTN_CLS =
  `w-full cursor-pointer text-xs px-3 py-1.5 rounded border ${border.subtle} ` +
  `${text.muted} ${bgHover.surface} ${motion.colors} ` +
  FOCUS_CLS;
const DANGER_BTN_CLS =
  'w-full cursor-pointer text-xs px-3 py-1.5 rounded ' +
  'bg-[color-mix(in_oklab,var(--nui-danger,oklch(57.7%_.245_27.325))_8%,white)] ' +
  'dark:bg-[color-mix(in_oklab,var(--nui-danger-dark,oklch(63.7%_.237_25.331))_18%,transparent)] ' +
  'border border-[color:color-mix(in_oklab,var(--nui-danger,oklch(57.7%_.245_27.325))_25%,transparent)] ' +
  `${text.danger} ${motion.colors} ` +
  FOCUS_CLS;

// ─── Small numeric field ──────────────────────────────────────────────────────

interface NumFieldProps {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
}

/**
 * Campo numérico con borrador local.
 *
 * Se edita como texto y solo se confirma al salir del campo o al pulsar Enter.
 * De este modo se puede escribir "-", vaciar el campo o teclear "150" sin que
 * cada pulsación genere una entrada en el historial ni produzca un `NaN` que
 * corrompa la geometría del elemento.
 */
function NumField({ label, value, onChange, step = 1, min }: NumFieldProps) {
  const rounded = Math.round(value);
  const [draft, setDraft] = useState(String(rounded));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(String(rounded));
  }, [rounded, editing]);

  const commit = () => {
    setEditing(false);
    const parsed = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(String(rounded));   // entrada inválida: se revierte
      return;
    }
    const next = min !== undefined ? Math.max(min, parsed) : parsed;
    setDraft(String(Math.round(next)));
    if (next !== value) onChange(next);
  };

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
    if (e.key === 'Escape') { e.preventDefault(); setDraft(String(rounded)); setEditing(false); e.currentTarget.blur(); }
  };

  return (
    <label className="flex flex-col gap-0.5">
      <span className={FIELD_LABEL_CLS}>{label}</span>
      <input
        type="number"
        value={draft}
        step={step}
        onFocus={() => setEditing(true)}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={handleKey}
        className={CONTROL_CLS}
      />
    </label>
  );
}

// ─── Cabecera ─────────────────────────────────────────────────────────────────

function PanelHeader({
  title,
  compact,
  onClose,
}: {
  title: string;
  compact: boolean;
  onClose?: () => void;
}) {
  return (
    <div className={`${HEADER_CLS} flex items-center justify-between gap-2`}>
      <span>{title}</span>
      {/* Como hoja inferior el panel tapa parte del lienzo, así que necesita
          una forma explícita de cerrarse. */}
      {compact && onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar panel"
          className={`cursor-pointer ${text.faint} ${textHover.muted} px-2 -my-1 text-base leading-none rounded ${FOCUS_CLS}`}
        >
          ×
        </button>
      )}
    </div>
  );
}

// ─── Alinear y distribuir ─────────────────────────────────────────────────────

const ALIGN_BUTTONS: { mode: AlignMode; title: string; Icon: typeof IconAlignLeft }[] = [
  { mode: 'left', title: 'Alinear a la izquierda', Icon: IconAlignLeft },
  { mode: 'centerX', title: 'Centrar en horizontal', Icon: IconAlignCenterX },
  { mode: 'right', title: 'Alinear a la derecha', Icon: IconAlignRight },
  { mode: 'top', title: 'Alinear arriba', Icon: IconAlignTop },
  { mode: 'middle', title: 'Centrar en vertical', Icon: IconAlignMiddle },
  { mode: 'bottom', title: 'Alinear abajo', Icon: IconAlignBottom },
];

const DISTRIBUTE_BUTTONS: { axis: DistributeAxis; title: string; Icon: typeof IconAlignLeft }[] = [
  { axis: 'x', title: 'Distribuir en horizontal', Icon: IconDistributeX },
  { axis: 'y', title: 'Distribuir en vertical', Icon: IconDistributeY },
];

const ICON_BTN_CLS =
  `flex items-center justify-center h-7 cursor-pointer rounded border ${border.subtle} ` +
  `${text.muted} ${bgHover.surface} ${textHover.base} ${motion.colors} ` +
  'disabled:opacity-30 disabled:cursor-not-allowed ' + FOCUS_CLS;

function AlignSection({ elements, onMove }: {
  elements: MapElement[];
  onMove: (positions: Positions) => void;
}) {
  const run = (pos: Positions) => { if (pos.size > 0) onMove(pos); };
  return (
    <section aria-label="Alinear" className={`flex flex-col gap-2 px-3 py-3 border-t ${border.subtle}`}>
      <span className={FIELD_LABEL_CLS}>Alinear</span>
      <div className="grid grid-cols-6 gap-1">
        {ALIGN_BUTTONS.map(({ mode, title, Icon }) => (
          <button key={mode} type="button" title={title} aria-label={title}
                  onClick={() => run(alignElements(elements, mode))} className={ICON_BTN_CLS}>
            <Icon className="w-4 h-4" />
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {DISTRIBUTE_BUTTONS.map(({ axis, title, Icon }) => (
          <button key={axis} type="button" disabled={elements.length < 3}
                  title={elements.length < 3 ? `${title} (hacen falta 3 o más)` : title} aria-label={title}
                  onClick={() => run(distributeElements(elements, axis))} className={`${ICON_BTN_CLS} gap-1 text-[11px]`}>
            <Icon className="w-4 h-4" />
            <span>{axis === 'x' ? 'Horiz.' : 'Vert.'}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ─── Bloqueo ──────────────────────────────────────────────────────────────────

/**
 * Botón de bloqueo: si todos están bloqueados, desbloquea; si no, bloquea.
 */
function LockButton({ elements, onSetLocked }: {
  elements: MapElement[];
  onSetLocked: (ids: string[], locked: boolean) => void;
}) {
  const allLocked = elements.every(e => e.locked);
  const some = !allLocked && elements.some(e => e.locked);
  const label = allLocked ? 'Desbloquear' : 'Bloquear';
  return (
    <button
      type="button"
      aria-pressed={allLocked}
      title={`${label} (Ctrl+Mayús+L)`}
      onClick={() => onSetLocked(elements.map(e => e.id), !allLocked)}
      className={`${BTN_CLS} flex items-center justify-center gap-1.5`}
    >
      {allLocked ? <IconUnlock className="w-3.5 h-3.5" /> : <IconLock className="w-3.5 h-3.5" />}
      {label}{some ? ' todos' : ''}
    </button>
  );
}

// ─── Orden de capas ───────────────────────────────────────────────────────────

const ORDER_BUTTONS: { op: ZOrderOp; title: string; Icon: typeof IconBringFront }[] = [
  { op: 'front', title: 'Traer al frente (Ctrl+Mayús+])', Icon: IconBringFront },
  { op: 'forward', title: 'Traer adelante (Ctrl+])', Icon: IconBringForward },
  { op: 'backward', title: 'Enviar atrás (Ctrl+[)', Icon: IconSendBackward },
  { op: 'back', title: 'Enviar al fondo (Ctrl+Mayús+[)', Icon: IconSendBack },
];

function OrderSection({ ids, onReorder }: { ids: string[]; onReorder: (ids: string[], op: ZOrderOp) => void }) {
  return (
    <section aria-label="Orden" className={`flex flex-col gap-2 px-3 py-3 border-t ${border.subtle}`}>
      <span className={FIELD_LABEL_CLS}>Orden</span>
      <div className="grid grid-cols-4 gap-1">
        {ORDER_BUTTONS.map(({ op, title, Icon }) => (
          <button key={op} type="button" title={title} aria-label={title.replace(/ \(.*\)$/, '')}
                  onClick={() => onReorder(ids, op)} className={ICON_BTN_CLS}>
            <Icon className="w-4 h-4" />
          </button>
        ))}
      </div>
    </section>
  );
}

// ─── Numeración automática ────────────────────────────────────────────────────

const SCHEME_LABELS: Record<NumberingScheme, string> = {
  rows: 'Por filas (A1, A2… B1…)',
  sequential: 'Correlativo (1, 2, 3…)',
};

/**
 * Numera la selección en orden de lectura: filas de arriba abajo y, en cada
 * fila, de izquierda a derecha. Muestra el resultado antes de aplicarlo.
 */
function NumberingSection({ elements, onApply }: {
  elements: MapElement[];
  onApply: (labels: Map<string, string>) => void;
}) {
  const [scheme, setScheme] = useState<NumberingScheme>('rows');
  const [start, setStart] = useState(1);
  const [prefix, setPrefix] = useState('');

  const labels = useMemo(
    () => numberElements(elements, { scheme, start, prefix }),
    [elements, scheme, start, prefix],
  );
  const ordered = [...labels.values()];
  const preview = ordered.length <= 3
    ? ordered.join(', ')
    : `${ordered[0]}, ${ordered[1]} … ${ordered[ordered.length - 1]}`;

  return (
    <section aria-label="Numerar" className={`flex flex-col gap-2 px-3 py-3 border-t ${border.subtle}`}>
      <span className={FIELD_LABEL_CLS}>Numerar</span>
      <select
        aria-label="Esquema de numeración"
        value={scheme}
        onChange={e => setScheme(e.target.value as NumberingScheme)}
        className={CONTROL_CLS}
      >
        {(Object.keys(SCHEME_LABELS) as NumberingScheme[]).map(s => (
          <option key={s} value={s}>{SCHEME_LABELS[s]}</option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <NumField label="Empezar en" value={start} onChange={setStart} />
        {scheme === 'sequential' && (
          <label className="flex flex-col gap-0.5">
            <span className={FIELD_LABEL_CLS}>Prefijo</span>
            <input
              type="text"
              value={prefix}
              placeholder="Mesa "
              onChange={e => setPrefix(e.target.value)}
              className={CONTROL_CLS}
            />
          </label>
        )}
      </div>
      <span data-vme-numbering-preview="" className={`text-[11px] ${text.faint} truncate`} title={preview}>
        {preview}
      </span>
      <button type="button" onClick={() => onApply(labels)} className={BTN_CLS}>
        Numerar {elements.length} elementos
      </button>
    </section>
  );
}

// ─── Panel de pared ───────────────────────────────────────────────────────────

const MATERIAL_LABELS: Record<WallMaterial, string> = {
  concrete: 'Hormigón',
  brick: 'Ladrillo',
  glass: 'Cristal',
  drywall: 'Tabique',
  wood: 'Madera',
};

function WallPanel({
  wall,
  length,
  measureUnit,
  onChangeWall,
  onDeleteWall,
  compact = false,
  short = false,
  onClose,
}: {
  wall: Wall;
  length?: number;
  measureUnit?: MeasureUnit;
  onChangeWall?: PropertiesPanelProps['onChangeWall'];
  onDeleteWall?: PropertiesPanelProps['onDeleteWall'];
  compact?: boolean;
  short?: boolean;
  onClose?: () => void;
}) {
  return (
    <div className={panelCls(compact, short)}>
      <PanelHeader title="Pared" compact={compact} onClose={onClose} />
      <div className="flex-1 flex flex-col gap-4 p-3">
        {length !== undefined && (
          <div className="flex flex-col gap-0.5">
            <span className={FIELD_LABEL_CLS}>Longitud</span>
            <span data-vme-wall-length="" className={`text-xs ${text.muted} tabular-nums`}>
              {formatLength(length, measureUnit)}
            </span>
          </div>
        )}
        <label className="flex flex-col gap-0.5">
          <span className={FIELD_LABEL_CLS}>Material</span>
          <select
            value={wall.material}
            onChange={e => onChangeWall?.(wall.id, { material: e.target.value as WallMaterial })}
            className={CONTROL_CLS}
          >
            {(Object.keys(MATERIAL_LABELS) as WallMaterial[]).map(m => (
              <option key={m} value={m}>{MATERIAL_LABELS[m]}</option>
            ))}
          </select>
        </label>

        <NumField
          label="Grosor"
          value={wall.thickness}
          min={1}
          onChange={v => onChangeWall?.(wall.id, { thickness: v })}
        />
      </div>

      {onDeleteWall && (
        <div className={`px-3 pb-3 pt-3 border-t ${border.subtle}`}>
          <button type="button" onClick={() => onDeleteWall(wall.id)} className={DANGER_BTN_CLS}>
            Eliminar pared
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export function PropertiesPanel({
  elements,
  typeDefs,
  wall,
  onChangeWall,
  onDeleteWall,
  wallLength,
  measureUnit,
  onChangeLabel,
  onChangeGeometry,
  onChangeClickable,
  onDelete,
  onDuplicate,
  onChangeLabels,
  onMoveElements,
  onReorder,
  onSetLocked,
  compact = false,
  short = false,
  onClose,
}: PropertiesPanelProps) {
  const count = elements.length;

  const handleLabelChange = useCallback(
    (id: string, e: ChangeEvent<HTMLInputElement>) => onChangeLabel(id, e.target.value),
    [onChangeLabel],
  );

  const el = count === 1 ? elements[0] : null;
  const typeDef = el ? typeDefs.get(el.type) : undefined;

  // El markup SVG se parsea una vez por tipo, no en cada render del panel.
  const preview = useMemo(() => {
    if (!typeDef || typeDef.shape !== 'svg' || !typeDef.svgMarkup) return null;
    try {
      return parseSvgMarkup(typeDef.svgMarkup);
    } catch {
      return null;
    }
  }, [typeDef]);

  const imageHref = useMemo(
    () => (typeDef?.shape === 'image' ? sanitizeImageSrc(typeDef.imageSrc) : null),
    [typeDef],
  );

  if (count === 0) {
    return wall
      ? <WallPanel wall={wall} length={wallLength} measureUnit={measureUnit}
                   onChangeWall={onChangeWall} onDeleteWall={onDeleteWall}
                   compact={compact} short={short} onClose={onClose} />
      : null;
  }

  // ── Multi-selection ───────────────────────────────────────────────────────
  if (count > 1) {
    const ids = elements.map(e => e.id);
    return (
      <div className={panelCls(compact, short)}>
        <PanelHeader title="Propiedades" compact={compact} onClose={onClose} />
        <div className="flex items-baseline justify-center gap-1.5 px-3 py-2.5">
          <span className={`text-lg font-bold ${text.muted}`}>{count}</span>
          <span className={`text-xs ${text.faint}`}>elementos seleccionados</span>
        </div>
        {onMoveElements && <AlignSection elements={elements} onMove={onMoveElements} />}
        {onReorder && <OrderSection ids={ids} onReorder={onReorder} />}
        {onChangeLabels && <NumberingSection elements={elements} onApply={onChangeLabels} />}
        <div className={`mt-auto px-3 py-3 flex flex-col gap-2 border-t ${border.subtle}`}>
          {onSetLocked && <LockButton elements={elements} onSetLocked={onSetLocked} />}
          <button type="button" onClick={() => onDuplicate(ids)} className={BTN_CLS}>
            Duplicar selección
          </button>
          <button type="button" onClick={() => onDelete(ids)} className={DANGER_BTN_CLS}>
            Eliminar selección
          </button>
        </div>
      </div>
    );
  }

  // ── Single selection ──────────────────────────────────────────────────────
  if (!el) return null;

  const setGeom = (patch: Partial<{ x: number; y: number; w: number; h: number; r: number }>) => {
    onChangeGeometry(
      el.id,
      patch.x ?? el.x,
      patch.y ?? el.y,
      patch.w ?? el.width,
      patch.h ?? el.height,
      patch.r ?? el.rotation,
    );
  };

  return (
    <div className={`${panelCls(compact, short)} ${compact ? '' : 'overflow-y-auto'}`}>
      {/* Header */}
      <PanelHeader title="Propiedades" compact={compact} onClose={onClose} />

      <div className="flex-1 flex flex-col gap-4 p-3">
        {/* Type badge */}
        {typeDef && (
          <div className="flex items-center gap-2">
            {imageHref ? (
              <img
                src={imageHref}
                alt=""
                className={`w-3.5 h-3.5 shrink-0 object-contain border ${border.base} rounded-sm`}
              />
            ) : preview ? (
              <svg
                viewBox={preview.viewBox}
                className={`w-3.5 h-3.5 shrink-0 border ${border.base} rounded-sm`}
                style={{ color: typeDef.strokeColor }}
                dangerouslySetInnerHTML={{ __html: preview.innerHtml }}
              />
            ) : (
              <span
                className="w-3.5 h-3.5 rounded-sm shrink-0 border"
                style={{ background: typeDef.color, borderColor: typeDef.strokeColor }}
              />
            )}
            <span className={`text-xs font-medium ${text.muted} truncate`}>
              {typeDef.label}
            </span>
            {(typeDef.shape === 'svg' || typeDef.shape === 'image') && (
              <span className={`text-[9px] uppercase tracking-wide ${text.faint} font-medium ml-auto`}>
                {typeDef.shape === 'svg' ? 'SVG' : 'IMG'}
              </span>
            )}
          </div>
        )}

        {/* Label */}
        <label className="flex flex-col gap-0.5">
          <span className={FIELD_LABEL_CLS}>Etiqueta</span>
          <input
            type="text"
            value={el.label ?? ''}
            placeholder={typeDef?.label ?? ''}
            onChange={e => handleLabelChange(el.id, e)}
            className={CONTROL_CLS}
          />
        </label>

        {/* Position */}
        <div className="grid grid-cols-2 gap-2">
          <NumField label="X" value={el.x} onChange={v => setGeom({ x: v })} />
          <NumField label="Y" value={el.y} onChange={v => setGeom({ y: v })} />
        </div>

        {/* Size */}
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Ancho" value={el.width}  min={1} onChange={v => setGeom({ w: v })} />
          <NumField label="Alto"  value={el.height} min={1} onChange={v => setGeom({ h: v })} />
        </div>

        {/* Rotation */}
        <div className="grid grid-cols-2 gap-2">
          <NumField label="Rotación °" value={el.rotation} onChange={v => setGeom({ r: v })} step={15} />
          {/* Un <div> y no un <label>: una etiqueta describe un campo de
              formulario, y aquí dentro solo hay un botón. */}
          <div className="flex flex-col gap-0.5">
            <span className={FIELD_LABEL_CLS} aria-hidden="true">&nbsp;</span>
            <button
              type="button"
              onClick={() => setGeom({ r: 0 })}
              className={`cursor-pointer border ${border.subtle} rounded px-1.5 py-1 text-xs ${text.subtle} ${bgHover.surface} ${motion.colors} ${FOCUS_CLS}`}
            >
              Resetear
            </button>
          </div>
        </div>

        {/* Clickable */}
        <label className="flex items-start gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={isClickable(el, typeDef)}
            onChange={e => onChangeClickable(el.id, e.target.checked)}
            className="mt-0.5 accent-[var(--nui-accent,oklch(51.1%_.262_276.966))] dark:accent-[var(--nui-accent-dark,oklch(58.5%_.233_277.117))] [color-scheme:light] dark:[color-scheme:dark]"
          />
          <span className="flex flex-col gap-0.5">
            <span className={`text-xs font-medium ${text.muted}`}>Clickable</span>
            <span className={`text-[10px] ${text.faint} leading-snug`}>
              Responde al clic en el visor. En el editor se edita como cualquier
              otro elemento.
            </span>
          </span>
        </label>

        {/* Metadata (read-only key/value list) */}
        {el.metadata && Object.keys(el.metadata).length > 0 && (
          <div className="flex flex-col gap-1">
            <span className={FIELD_LABEL_CLS}>Metadata</span>
            {Object.entries(el.metadata).map(([k, v]) => (
              <div key={k} className={`flex justify-between text-xs ${text.subtle}`}>
                <span className="truncate">{k}</span>
                <span className={`ml-2 ${text.faint} truncate`}>{String(v)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {onReorder && <OrderSection ids={[el.id]} onReorder={onReorder} />}

      {/* Actions */}
      <div className={`px-3 pb-3 flex flex-col gap-2 border-t ${border.subtle} pt-3`}>
        {onSetLocked && <LockButton elements={[el]} onSetLocked={onSetLocked} />}
        <button type="button" onClick={() => onDuplicate([el.id])} className={BTN_CLS}>
          Duplicar (Ctrl+D)
        </button>
        <button
          type="button"
          disabled={el.locked}
          title={el.locked ? 'Desbloquéalo para poder eliminarlo' : undefined}
          onClick={() => onDelete([el.id])}
          className={`${DANGER_BTN_CLS} disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          Eliminar
        </button>
      </div>
    </div>
  );
}
