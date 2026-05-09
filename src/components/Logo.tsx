import { Shield, BookOpen, Cpu } from 'lucide-react';
import { cn } from '../lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export default function Logo({ className, size = 'md', showText = true }: LogoProps) {
  const sizes = {
    sm: { container: 'w-8 h-8', icon: 16, text: 'text-lg' },
    md: { container: 'w-12 h-12', icon: 24, text: 'text-2xl' },
    lg: { container: 'w-24 h-24', icon: 48, text: 'text-4xl' }
  };

  const currentSize = sizes[size];

  return (
    <div className={cn("flex flex-col items-center justify-center gap-2", className)}>
      <div className={cn(
        "relative flex items-center justify-center bg-primary rounded-2xl rotate-45 shadow-lg shadow-primary/20",
        currentSize.container
      )}>
        <div className="-rotate-45 relative flex items-center justify-center">
          <Shield 
            size={currentSize.icon + 4} 
            className="text-white fill-white/10" 
            strokeWidth={2.5}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="relative group">
              <BookOpen 
                size={currentSize.icon / 1.5} 
                className="text-white absolute transition-opacity duration-300 group-hover:opacity-0" 
              />
              <Cpu 
                size={currentSize.icon / 1.5} 
                className="text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100" 
              />
            </div>
          </div>
        </div>
      </div>
      {showText && (
        <div className="mt-1">
          <h1 className={cn(
            "font-black tracking-tighter text-slate-900 dark:text-white uppercase italic leading-none",
            currentSize.text
          )}>
            APUSH<span className="text-primary italic">ify</span>
          </h1>
        </div>
      )}
    </div>
  );
}
