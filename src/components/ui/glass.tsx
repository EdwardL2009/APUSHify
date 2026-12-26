import React from 'react';
import { cn } from '../../lib/utils';

/**
 * Legacy hook kept as a no-op so existing call sites do not need to change.
 */
interface LiquidGlassBackdropProps {
  targetRef?: React.RefObject<HTMLElement | null>;
  bezelWidth?: number;
  glassThickness?: number;
  ior?: number;
  refractionScale?: number;
  blurAmount?: number;
  specularOpacity?: number;
  specularSaturation?: number;
  chromaticAberration?: number;
}

export function LiquidGlassBackdrop(_props: LiquidGlassBackdropProps) {
  return null;
}

/** Flat paper card. */
export function GlassPanel({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div onClick={onClick} className={cn('glass-panel rounded-2xl', className)}>
      {children}
    </div>
  );
}

/** Interactive paper card for card-shaped buttons. */
export function GlassCardButton({
  children,
  className,
  bezelWidth: _bezelWidth = 20,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  bezelWidth?: number;
}) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        'glass-panel glass-hover rounded-2xl p-0 cursor-pointer text-left',
        className
      )}
    >
      {children}
    </button>
  );
}

export function GlassButton({
  children,
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'glass' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-9 px-3.5 text-xs rounded-lg',
    md: 'h-11 px-4 text-sm rounded-[10px]',
    lg: 'h-12 px-5 text-sm rounded-[10px]',
  };

  const variants = {
    primary: 'liquid-btn-primary font-semibold',
    glass: 'flat-btn font-semibold',
    ghost:
      'bg-transparent hover:bg-[var(--flat-fill)] text-foreground font-medium',
    danger:
      'bg-clay-tint hover:bg-clay/15 text-clay-ink border border-clay/30 font-semibold',
  };

  return (
    <button
      type={type}
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none select-none',
        sizes[size],
        variants[variant],
        className
      )}
    >
      {children}
    </button>
  );
}

export function ProgressRing({
  percentage,
  size = 84,
  strokeWidth = 7,
  colorClass = 'text-accent',
  label,
}: {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90 select-none">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-accent-track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cn('transition-all duration-700 ease-out', colorClass)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-heading text-foreground leading-none tabular-nums"
          style={{ fontSize: Math.round(size * 0.26) }}
        >
          {Math.round(clamped)}%
        </span>
        {label && (
          <span className="text-[10px] font-medium text-muted-foreground mt-0.5">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
