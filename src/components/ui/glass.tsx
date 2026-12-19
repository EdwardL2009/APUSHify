import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import {
  GeneratedFilterAssets,
  getLiquidGlassAssets,
  isChromiumEngine,
} from '../../lib/liquid-glass-engine';

interface LiquidGlassBackdropProps {
  targetRef: React.RefObject<HTMLElement | null>;
  bezelWidth?: number;
  glassThickness?: number;
  ior?: number;
  refractionScale?: number;
  blurAmount?: number;
  specularOpacity?: number;
  specularSaturation?: number;
  chromaticAberration?: number;
}

export function LiquidGlassBackdrop({
  targetRef,
  bezelWidth = 26,
  glassThickness = 96,
  ior = 1.65,
  refractionScale = 1.4,
  blurAmount = 0.5,
  specularOpacity = 0.72,
  specularSaturation = 2.0,
  chromaticAberration = 6,
}: LiquidGlassBackdropProps) {
  const rawId = useId();
  const filterId = useMemo(() => `lg-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);
  const [assets, setAssets] = useState<GeneratedFilterAssets | null>(null);
  const isChromium = useMemo(() => isChromiumEngine(), []);

  useEffect(() => {
    const el = targetRef.current;
    if (!el || !isChromium) return;

    let rafId = 0;
    const update = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (w < 24 || h < 24) return;
        const computed = window.getComputedStyle(el);
        const parsedRadius = Number.parseFloat(computed.borderTopLeftRadius) || 24;
        const nextAssets = getLiquidGlassAssets({
          width: w,
          height: h,
          radius: parsedRadius,
          bezelWidth,
          glassThickness,
          ior,
          refractionScale,
          blurAmount,
          specularOpacity,
          specularSaturation,
          chromaticAberration,
        });
        if (nextAssets) setAssets(nextAssets);
      });
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [
    targetRef,
    isChromium,
    bezelWidth,
    glassThickness,
    ior,
    refractionScale,
    blurAmount,
    specularOpacity,
    specularSaturation,
    chromaticAberration,
  ]);

  return (
    <>
      {isChromium && assets && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          colorInterpolationFilters="sRGB"
          style={{ position: 'absolute', overflow: 'hidden', pointerEvents: 'none' }}
        >
          <defs>
            <filter
              id={filterId}
              x="-15%"
              y="-15%"
              width="130%"
              height="130%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur
                in="SourceGraphic"
                stdDeviation={assets.blurAmount}
                result="blurred_source"
              />
              <feImage
                href={assets.dispUrl}
                x="0"
                y="0"
                width={assets.width}
                height={assets.height}
                preserveAspectRatio="none"
                result="disp_map"
              />

              {/* Red Channel Displacement */}
              <feDisplacementMap
                in="blurred_source"
                in2="disp_map"
                scale={assets.scaleR}
                xChannelSelector="R"
                yChannelSelector="G"
                result="disp_r_src"
              />
              <feColorMatrix
                in="disp_r_src"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="disp_r"
              />

              {/* Green Channel Displacement */}
              <feDisplacementMap
                in="blurred_source"
                in2="disp_map"
                scale={assets.scaleG}
                xChannelSelector="R"
                yChannelSelector="G"
                result="disp_g_src"
              />
              <feColorMatrix
                in="disp_g_src"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="disp_g"
              />

              {/* Blue Channel Displacement */}
              <feDisplacementMap
                in="blurred_source"
                in2="disp_map"
                scale={assets.scaleB}
                xChannelSelector="R"
                yChannelSelector="G"
                result="disp_b_src"
              />
              <feColorMatrix
                in="disp_b_src"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="disp_b"
              />

              {/* Merge RGB Chromatic Dispersion */}
              <feBlend in="disp_r" in2="disp_g" mode="screen" result="disp_rg" />
              <feBlend in="disp_rg" in2="disp_b" mode="screen" result="displaced" />

              {/* Specular Rim Highlight */}
              <feImage
                href={assets.specUrl}
                x="0"
                y="0"
                width={assets.width}
                height={assets.height}
                preserveAspectRatio="none"
                result="spec_layer"
              />
              <feComponentTransfer in="spec_layer" result="spec_faded">
                <feFuncA type="linear" slope={assets.specularOpacity} />
              </feComponentTransfer>
              <feBlend in="spec_faded" in2="displaced" mode="screen" />
            </filter>
          </defs>
        </svg>
      )}

      {/* Optical Refraction / Fallback Backdrop Layer */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[inherit]"
        style={
          isChromium && assets
            ? {
                backdropFilter: `blur(2px) url(#${filterId}) brightness(1.06) saturate(1.45)`,
                WebkitBackdropFilter: `blur(2px) url(#${filterId}) brightness(1.06) saturate(1.45)`,
              }
            : {
                backdropFilter: 'blur(14px) saturate(210%) brightness(1.06)',
                WebkitBackdropFilter: 'blur(14px) saturate(210%) brightness(1.06)',
              }
        }
      />
    </>
  );
}

export function GlassPanel({
  children,
  className,
  onClick,
  refract = true,
  bezelWidth = 26,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  refract?: boolean;
  bezelWidth?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      onClick={onClick}
      className={cn('liquid-glass rounded-3xl transition-all duration-300', className)}
    >
      {refract && <LiquidGlassBackdrop targetRef={ref} bezelWidth={bezelWidth} />}
      {children}
    </div>
  );
}

export function GlassCardButton({
  children,
  className,
  bezelWidth = 20,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  bezelWidth?: number;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  return (
    <button
      ref={ref}
      {...props}
      className={cn(
        'liquid-glass rounded-3xl transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:scale-[1.01] active:scale-[0.98]',
        className
      )}
    >
      <LiquidGlassBackdrop targetRef={ref} bezelWidth={bezelWidth} />
      {children}
    </button>
  );
}

export function GlassButton({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'glass' | 'emerald' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-9 px-3.5 text-xs rounded-xl',
    md: 'h-11 px-5 text-sm rounded-2xl',
    lg: 'h-13 px-6 text-sm rounded-2xl',
  };

  const variants = {
    primary: 'liquid-btn-primary font-semibold',
    emerald:
      'bg-gradient-to-br from-emerald-500 to-emerald-600 text-white font-semibold shadow-[0_12px_26px_-6px_rgba(16,185,129,0.42),inset_0_1.5px_0_rgba(255,255,255,0.45)] border border-white/25 hover:brightness-105 active:scale-[0.98]',
    glass:
      'liquid-glass-subtle text-foreground font-semibold hover:bg-white/55 dark:hover:bg-white/15 active:scale-[0.98]',
    ghost:
      'bg-transparent hover:bg-black/5 dark:hover:bg-white/10 text-foreground font-medium active:scale-[0.98]',
    danger:
      'bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-semibold backdrop-blur-md active:scale-[0.98]',
  };

  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:pointer-events-none select-none',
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
  colorClass = 'text-primary',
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
          className="text-slate-900/10 dark:text-white/10"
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
          className="font-heading font-extrabold text-foreground leading-none"
          style={{ fontSize: Math.round(size * 0.24) }}
        >
          {Math.round(clamped)}%
        </span>
        {label && (
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground mt-0.5">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
