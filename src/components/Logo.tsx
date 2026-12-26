import { BookOpen } from 'lucide-react';
import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export default function Logo({ className, size = 'md', showText = true }: LogoProps) {
  const sizes = {
    sm: { box: 'w-8 h-8 rounded-lg', icon: 16, title: 'text-xl', sub: 'text-[10px]' },
    md: { box: 'w-9 h-9 rounded-lg', icon: 18, title: 'text-2xl', sub: 'text-[11px]' },
    lg: { box: 'w-12 h-12 rounded-xl', icon: 24, title: 'text-3xl', sub: 'text-xs' },
  }[size];

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <div
        className={cn(
          'relative shrink-0 flex items-center justify-center liquid-btn-primary',
          sizes.box
        )}
      >
        <BookOpen size={sizes.icon} strokeWidth={2} />
      </div>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className={cn('font-heading text-foreground', sizes.title)}>
            APUSHify
          </span>
          <span className={cn('font-medium text-muted-foreground mt-1', sizes.sub)}>
            1491 – Present
          </span>
        </div>
      )}
    </div>
  );
}
