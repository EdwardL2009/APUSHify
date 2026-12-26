import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/utils';
import { MAX_MASTERY } from '../../lib/mastery';

interface MasteryOrbProps {
  /** 0-5 */
  level: number;
  size?: number;
  className?: string;
  /** Show the "3/5" text next to the orb. */
  showLabel?: boolean;
}

/**
 * Small mastery orb that fills as mastery rises from 0 to 5.
 * It sits on a near-opaque content well (no blur on small parts).
 * The fill is a scaleY layer (transform only) so Motion can tween it cheaply.
 */
export default function MasteryOrb({
  level,
  size = 40,
  className,
  showLabel = true,
}: MasteryOrbProps) {
  const reduce = useReducedMotion();
  const clamped = Math.min(MAX_MASTERY, Math.max(0, level));
  const ratio = clamped / MAX_MASTERY;
  // Accent fill while growing; semantic sage at full mastery.
  const fill = clamped >= MAX_MASTERY ? '#5E7A5E' : 'var(--color-accent-fill)';

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <div
        className="content-well relative overflow-hidden rounded-full shrink-0"
        style={{
          width: size,
          height: size,
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 1px 2px rgba(46,24,28,0.12)',
        }}
        role="img"
        aria-label={`Mastery ${clamped} of ${MAX_MASTERY}`}
      >
        <motion.div
          className="absolute inset-x-0 bottom-0 origin-bottom rounded-b-full"
          style={{ height: '100%', backgroundColor: fill, opacity: 0.92 }}
          initial={false}
          animate={{ scaleY: ratio }}
          transition={
            reduce
              ? { duration: 0 }
              : { type: 'spring', stiffness: 180, damping: 24, mass: 0.7 }
          }
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.4) 0%, rgba(255,255,255,0) 55%)',
          }}
        />
      </div>
      {showLabel && (
        <span className="text-[11px] font-bold text-muted-foreground tabular-nums">
          {clamped}/{MAX_MASTERY}
        </span>
      )}
    </div>
  );
}
