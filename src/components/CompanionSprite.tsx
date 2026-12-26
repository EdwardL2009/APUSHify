import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/utils';
import { useCalmMode } from '../lib/preferences';

export type SpriteState = 'idle' | 'correct' | 'wrong';

type Era = 'apprentice' | 'suffragette' | 'soldier' | 'student';

interface CompanionSpriteProps {
  /** APUSH unit id (1-9). Picks the right accessory for the period. */
  unit?: string;
  state?: SpriteState;
  /** Short line shown after a wrong answer. Hidden in calm mode. */
  hint?: string;
  size?: number;
  className?: string;
}

function eraForUnit(unit?: string): Era {
  const n = Number(unit);
  if (!Number.isFinite(n)) return 'student';
  if (n <= 3) return 'apprentice';
  if (n === 4) return 'suffragette';
  if (n === 5) return 'soldier';
  return 'student';
}

const ERA_LABEL: Record<Era, string> = {
  apprentice: 'Friendly study buddy in a colonial cap',
  suffragette: 'Friendly study buddy in a reform-era hat',
  soldier: 'Friendly study buddy in a Civil War cap',
  student: 'Friendly study buddy with headphones',
};

/**
 * A small round creature ("Pip"). Soft body, big eyes, rosy cheeks, tiny feet.
 * No human shape. Each era adds one simple hat so the sprite still fits the unit.
 */
function Creature({ era }: { era: Era }) {
  const body = '#f7e3c6';
  const bodyShade = '#eed2ad';
  const ink = '#2b2420';
  const blush = '#f29b9b';

  return (
    <svg
      viewBox="0 0 66 80"
      width="100%"
      height="100%"
      role="img"
      aria-label={ERA_LABEL[era]}
    >
      {/* Tiny feet */}
      <ellipse cx="24" cy="72" rx="7" ry="4.5" fill={bodyShade} />
      <ellipse cx="42" cy="72" rx="7" ry="4.5" fill={bodyShade} />

      {/* Round body */}
      <ellipse cx="33" cy="49" rx="24" ry="22" fill={body} />
      {/* Soft belly light */}
      <ellipse cx="33" cy="57" rx="13" ry="10" fill="#fff6e6" opacity="0.9" />

      {/* Little ears on top */}
      <circle cx="19" cy="30" r="6" fill={body} />
      <circle cx="47" cy="30" r="6" fill={body} />

      {/* Little arms */}
      <ellipse cx="10" cy="52" rx="4.5" ry="6" fill={bodyShade} />
      <ellipse cx="56" cy="52" rx="4.5" ry="6" fill={bodyShade} />

      {/* Big friendly eyes */}
      <circle cx="25" cy="45" r="6.2" fill="#ffffff" />
      <circle cx="41" cy="45" r="6.2" fill="#ffffff" />
      <circle cx="26" cy="46" r="3.4" fill={ink} />
      <circle cx="40" cy="46" r="3.4" fill={ink} />
      <circle cx="27.2" cy="44.4" r="1.2" fill="#ffffff" />
      <circle cx="41.2" cy="44.4" r="1.2" fill="#ffffff" />

      {/* Rosy cheeks */}
      <ellipse cx="17" cy="53" rx="4" ry="2.6" fill={blush} opacity="0.75" />
      <ellipse cx="49" cy="53" rx="4" ry="2.6" fill={blush} opacity="0.75" />

      {/* Small smile */}
      <path
        d="M29 53.5 Q33 57.5 37 53.5"
        stroke={ink}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />

      {/* Period accessory */}
      {era === 'apprentice' && (
        <>
          <path
            d="M15 30 Q33 12 51 30 Q33 24 15 30 Z"
            fill="#4a3728"
          />
          <ellipse cx="33" cy="21" rx="13" ry="7" fill="#4a3728" />
          <circle cx="33" cy="17" r="2.5" fill="#e9c46a" />
        </>
      )}

      {era === 'suffragette' && (
        <>
          <ellipse cx="33" cy="23" rx="21" ry="6" fill="#fbf3e6" />
          <path d="M20 22 Q33 8 46 22 Z" fill="#fbf3e6" />
          <rect x="27" y="15" width="12" height="5" rx="2.5" fill="var(--color-accent)" />
        </>
      )}

      {era === 'soldier' && (
        <>
          <path d="M19 26 Q33 12 47 26 L47 23 Q33 10 19 23 Z" fill="#3a4a66" />
          <rect x="19" y="22" width="28" height="6" rx="2" fill="#3a4a66" />
          <rect x="20" y="27" width="26" height="3" rx="1.5" fill="#26324a" />
          <circle cx="33" cy="18" r="2.4" fill="#e9c46a" />
        </>
      )}

      {era === 'student' && (
        <>
          <path
            d="M13 40 Q33 8 53 40"
            stroke="#3f4a5e"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />
          <rect x="8" y="35" width="9" height="14" rx="4.5" fill="#3f4a5e" />
          <rect x="49" y="35" width="9" height="14" rx="4.5" fill="#3f4a5e" />
        </>
      )}
    </svg>
  );
}

export default function CompanionSprite({
  unit,
  state = 'idle',
  hint,
  size = 80,
  className,
}: CompanionSpriteProps) {
  const reduce = useReducedMotion();
  const [calm] = useCalmMode();

  // Calm mode turns sprites off for every screen.
  if (calm) return null;

  const era = eraForUnit(unit);

  const animate = reduce
    ? { scale: 1, rotate: 0, opacity: 1 }
    : state === 'correct'
      ? { scale: [1, 1.1, 1], rotate: 0, opacity: 1 }
      : state === 'wrong'
        ? { scale: 1, rotate: [0, -7, 0], opacity: 1 }
        : { scale: [1, 1.025, 1], rotate: 0, opacity: [0.97, 1, 0.97] };

  const transition = reduce
    ? { duration: 0 }
    : state === 'correct'
      ? { duration: 0.6, ease: 'easeOut' as const }
      : state === 'wrong'
        ? { duration: 0.5, ease: 'easeInOut' as const }
        : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div className={cn('flex flex-col items-end gap-2 select-none', className)}>
      {state === 'wrong' && hint && (
        <motion.p
          initial={reduce ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.2 }}
          className="glass-subtle rounded-2xl px-3 py-2 text-xs font-semibold text-foreground leading-snug max-w-[150px] text-right"
        >
          {hint}
        </motion.p>
      )}
      <motion.div
        animate={animate}
        transition={transition}
        style={{ width: size, height: size * 1.15 }}
        className="shrink-0 origin-bottom"
        aria-hidden="true"
      >
        <Creature era={era} />
      </motion.div>
    </div>
  );
}
