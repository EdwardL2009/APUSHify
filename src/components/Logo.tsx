import { cn } from '../lib/utils';
import { BookOpen, Sparkles } from 'lucide-react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  theme?: 'dark' | 'light' | 'primary';
}

export default function Logo({ className, size = 'md', showText = true, theme = 'primary' }: LogoProps) {
  const sizes = {
    sm: { container: 'w-8 h-8', icon: 16, text: 'text-lg', subtext: 'text-[7px]' },
    md: { container: 'w-12 h-12', icon: 24, text: 'text-2xl', subtext: 'text-[9px]' },
    lg: { container: 'w-16 h-16', icon: 32, text: 'text-3xl', subtext: 'text-[11px]' },
    xl: { container: 'w-24 h-24', icon: 48, text: 'text-5xl', subtext: 'text-[14px]' }
  };

  const currentSize = sizes[size];

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <div className={cn(
        "relative shrink-0 flex items-center justify-center rounded-2xl shadow-[0_4px_0_rgba(0,0,0,0.1)] transition-transform hover:scale-110",
        currentSize.container,
        theme === 'primary' ? "bg-primary text-white" : theme === 'dark' ? "bg-slate-900 text-white" : "bg-white text-primary border-2 border-primary/20 shadow-none"
      )}>
        <BookOpen size={currentSize.icon} className="relative z-10" />
        <div className="absolute top-1 right-1">
          <Sparkles size={currentSize.icon * 0.4} className="text-gold" />
        </div>
      </div>

      {showText && (
        <div className="flex flex-col">
          <h1 className={cn(
            "font-black tracking-tight text-slate-900 dark:text-white leading-none",
            currentSize.text
          )}>
            APUSH<span className="text-primary">ify</span>
          </h1>
          <p className={cn(
            "uppercase tracking-widest font-bold text-muted-foreground mt-1 leading-none",
            currentSize.subtext
          )}>
            History Mastered
          </p>
        </div>
      )}
    </div>
  );
}
