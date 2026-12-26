import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster({ isDark, ...props }: ToasterProps & { isDark?: boolean }) {
  return (
    <Sonner
      theme={isDark ? 'dark' : 'light'}
      toastOptions={{
        classNames: {
          toast:
            '!rounded-xl !border !border-border !bg-card !text-foreground !shadow-none',
          title: '!font-semibold !text-sm',
          description: '!text-xs !text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}
