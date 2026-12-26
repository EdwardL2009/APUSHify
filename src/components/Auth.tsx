import { useState } from 'react';
import { Sun, Moon, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { signInWithGoogle } from '../lib/firebase';
import { haptics } from '../lib/haptics';
import Logo from './Logo';
import Marlo from './Marlo';
import { GlassButton } from './ui/glass';

interface AuthProps {
  isDark: boolean;
  onThemeToggle: () => void;
  onGuest: () => void;
}

export default function Auth({ isDark, onThemeToggle, onGuest }: AuthProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    if (signingIn) return;
    haptics.medium();
    setSigningIn(true);
    try {
      await signInWithGoogle();
      toast.success('Signed in.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to sign in.';
      toast.error('Sign-in failed', { description: message });
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="relative z-10 min-h-dvh w-full flex flex-col p-5 sm:p-8 pt-safe">
      <header className="flex items-center justify-between max-w-5xl w-full mx-auto">
        <Logo size="sm" />
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onThemeToggle();
          }}
          aria-label="Toggle theme"
          className="w-10 h-10 rounded-lg border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-[var(--flat-fill)] transition-colors cursor-pointer"
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center py-10">
        <section>
          <p className="text-sm font-medium text-accent">Units 1–9 · 1491 to present</p>
          <h1 className="mt-2 font-serif text-4xl sm:text-5xl lg:text-6xl leading-[1.02] text-foreground">
            AP US History,
            <br />
            period by period.
          </h1>
          <p className="mt-4 max-w-md text-base text-muted-foreground leading-relaxed">
            Practice questions and flashcards. Sign in to keep your XP, streak, and
            place.
          </p>

          <div className="mt-7 flex items-center gap-3 max-w-md">
            <Marlo state="happy" size={104} className="shrink-0" />
            <div className="rounded-xl bg-card border border-border px-4 py-3.5 text-sm text-foreground/85 leading-relaxed">
              Hi, I&apos;m Marlo. Ready when you are.
            </div>
          </div>
        </section>

        <section className="bg-card border border-border rounded-2xl p-6 sm:p-8">
          <h2 className="font-serif text-3xl text-foreground">Sign in</h2>
          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
            Use your Google account. Your progress syncs across your devices.
          </p>

          <GlassButton
            size="lg"
            onClick={handleLogin}
            disabled={signingIn}
            className="mt-6 w-full"
          >
            {signingIn ? 'Signing in...' : 'Continue with Google'}
            <ArrowRight size={17} />
          </GlassButton>

          <GlassButton
            variant="glass"
            size="lg"
            onClick={() => {
              haptics.tap();
              onGuest();
            }}
            className="mt-3 w-full"
          >
            Try a sample first
          </GlassButton>
          <p className="mt-2 text-xs text-muted-foreground">
            No account needed. Try a few offline questions.
          </p>

          <p className="mt-4 text-xs text-muted-foreground leading-relaxed">
            Questions, cards, XP, and Marlo&apos;s wardrobe stay tied to your account.
          </p>
        </section>
      </main>

      <footer className="text-center text-xs text-muted-foreground">
        APUSHify · Web, iOS, and Android
      </footer>
    </div>
  );
}
