import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { AI_MODEL_OPTIONS, APUSH_UNITS } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassButton } from './ui/glass';

interface UnitPickerProps {
  title: string;
  subtitle: string;
  selectedUnits: string[];
  onToggleUnit: (unitId: string) => void;
  /** Clears the selection, which means "all units". */
  onSelectAll: () => void;
  startLabel: string;
  onStart: () => void;
  /** Optional banner above the grid, such as a focus drill summary. */
  banner?: ReactNode;
  /** Optional secondary action beside the main button, such as Back to Progress. */
  secondaryAction?: ReactNode;
  /** Admin-only model selector. */
  model?: {
    value: string;
    onChange: (value: string) => void;
  };
}

function selectionSummary(selectedUnits: string[]): string {
  if (selectedUnits.length === 0) return 'All units';
  if (selectedUnits.length === 1) return `Unit ${selectedUnits[0]}`;
  const sorted = [...selectedUnits].sort((a, b) => Number(a) - Number(b));
  return `Units ${sorted.join(', ')}`;
}

export default function UnitPicker({
  title,
  subtitle,
  selectedUnits,
  onToggleUnit,
  onSelectAll,
  startLabel,
  onStart,
  banner,
  secondaryAction,
  model,
}: UnitPickerProps) {
  const selectedCount = selectedUnits.length;
  const summary = selectionSummary(selectedUnits);

  return (
    <div className="space-y-4 sm:space-y-6">
      <header>
        <h1 className="font-serif text-3xl leading-none text-foreground sm:text-4xl">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground sm:mt-2">{subtitle}</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-3 sm:space-y-5 sm:p-6">
        {banner}

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="font-serif text-[22px] leading-none text-foreground sm:text-2xl">
              Units
            </h2>
            {selectedCount > 0 && (
              <span className="text-xs font-medium text-accent tabular-nums sm:hidden">
                {selectedCount} selected
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              haptics.tap();
              onSelectAll();
            }}
            aria-pressed={selectedCount === 0}
            className={cn(
              'tap-44 inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full border px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              selectedCount === 0
                ? 'border-transparent bg-accent-fill text-white'
                : 'border-border bg-card text-foreground hover:bg-[var(--flat-fill)]'
            )}
          >
            All units
          </button>
        </div>

        <div className="grid auto-rows-fr grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
          {APUSH_UNITS.map((unit) => {
            const isSelected = selectedUnits.includes(unit.id);
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => onToggleUnit(unit.id)}
                aria-pressed={isSelected}
                aria-label={`Unit ${unit.id}, ${unit.era}: ${unit.theme}`}
                className={cn(
                  'flex w-full cursor-pointer flex-col gap-0.5 rounded-xl border px-3 py-1.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:gap-2 sm:px-3.5 sm:py-3',
                  isSelected
                    ? 'border-accent bg-accent-tint'
                    : 'border-border bg-card hover:border-muted-foreground/50 hover:bg-[var(--flat-fill)]'
                )}
              >
                <span className="flex w-full items-baseline justify-between gap-2">
                  <span
                    className={cn(
                      'font-serif text-xl leading-none tabular-nums transition-colors sm:text-2xl',
                      isSelected ? 'text-accent' : 'text-muted-foreground'
                    )}
                  >
                    {unit.id}
                  </span>
                  <span className="text-[11px] leading-none text-muted-foreground tabular-nums">
                    {unit.era}
                  </span>
                </span>
                <span className="font-serif text-base leading-[1.2] text-balance text-foreground sm:text-lg">
                  {unit.theme}
                </span>
              </button>
            );
          })}
        </div>

        {model && (
          <div className="flex flex-col gap-2.5 rounded-xl bg-[var(--flat-fill)] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
            <label
              htmlFor="picker-admin-model"
              className="text-xs font-medium text-muted-foreground"
            >
              Admin: AI model
            </label>
            <div className="relative sm:min-w-[220px]">
              <select
                id="picker-admin-model"
                value={model.value}
                onChange={(event) => model.onChange(event.target.value)}
                className="h-9 w-full cursor-pointer appearance-none rounded-lg border border-border bg-card pl-3 pr-9 text-xs font-medium text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                {AI_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-background text-foreground">
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 border-t border-border pt-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pt-5">
          <p className="hidden text-xs text-muted-foreground tabular-nums sm:block">{summary}</p>
          <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row sm:items-center">
            {secondaryAction}
            <GlassButton
              size="md"
              onClick={onStart}
              className="w-full sm:h-12 sm:w-auto sm:min-w-[200px]"
            >
              {startLabel}
              <ChevronRight size={18} aria-hidden="true" />
            </GlassButton>
          </div>
        </div>
      </section>
    </div>
  );
}
