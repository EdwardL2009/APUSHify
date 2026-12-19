import { BookOpen, Sparkles } from 'lucide-react';
import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export default function Logo({ className, size = 'md', showText = true }: LogoProps) {
  const sizes = {
    sm: { box: 'w-9 h-9 rounded-xl', icon: 17, title: 'text-lg', sub: 'text-[9px]' },
    md: { box: 'w-11 h-11 rounded-2xl', icon: 21, title: 'text-xl', sub: 'text-[10px]' },
    lg: { box: 'w-14 h-14 rounded-2xl', icon: 27, title: 'text-2xl', sub: 'text-[11px]' },
  }[size];

  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <div
        className={cn(
          'relative shrink-0 flex items-center justify-center liquid-btn-primary',
          sizes.box
        )}
      >
        <BookOpen size={sizes.icon} strokeWidth={2.3} />
        <Sparkles
          size={Math.round(sizes.icon * 0.5)}
          className="absolute -top-1 -right-1 text-amber-300 drop-shadow"
        />
      </div>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className={cn('font-heading font-black tracking-tight text-foreground', sizes.title)}>
            APUSH<span className="text-primary">ify</span>
          </span>
          <span className={cn('font-semibold uppercase tracking-[0.2em] text-muted-foreground mt-0.5', sizes.sub)}>
            1491 – Present
          </span>
        </div>
      )}
    </div>
  );
}
