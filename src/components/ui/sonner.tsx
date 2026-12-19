import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster({ isDark, ...props }: ToasterProps & { isDark?: boolean }) {
  return (
    <Sonner
      theme={isDark ? 'dark' : 'light'}
      toastOptions={{
        classNames: {
          toast:
            'liquid-glass !rounded-2xl !border !border-white/40 dark:!border-white/15 !text-foreground !shadow-xl',
          title: '!font-semibold !text-sm',
          description: '!text-xs !text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}
