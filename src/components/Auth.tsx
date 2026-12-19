import { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, BookOpen, BarChart3, Layers, Sun, Moon, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { signInWithGoogle } from '../lib/firebase';
import { haptics } from '../lib/haptics';
import Logo from './Logo';
import { GlassButton, GlassPanel } from './ui/glass';

interface AuthProps {
  isDark: boolean;
  onThemeToggle: () => void;
}

export default function Auth({ isDark, onThemeToggle }: AuthProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    if (signingIn) return;
    haptics.medium();
    setSigningIn(true);
    try {
      await signInWithGoogle();
      toast.success('Signed in! Welcome to APUSHify.');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to sign in.';
      toast.error('Sign-in failed', { description: message });
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-dvh w-full relative overflow-hidden flex flex-col justify-between p-5 sm:p-8 pt-safe">
      {/* Top Bar */}
      <div className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
        <Logo size="sm" />
        <button
          onClick={() => {
            haptics.tap();
            onThemeToggle();
          }}
          aria-label="Toggle theme"
          className="liquid-glass-subtle w-10 h-10 rounded-2xl flex items-center justify-center text-foreground hover:scale-105 transition cursor-pointer"
        >
          {isDark ? <Sun size={18} className="text-amber-400" /> : <Moon size={18} className="text-primary" />}
        </button>
      </div>

      {/* Main Centered Hero + Card */}
      <div className="relative z-10 max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-auto py-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="lg:col-span-7 space-y-6 text-center lg:text-left"
        >
          <div className="inline-flex items-center gap-2 liquid-glass-subtle px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest text-primary">
            <Sparkles size={14} /> AP US History • Units 1–9
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heading font-black tracking-tight text-foreground leading-[1.05]">
            Master APUSH from{' '}
            <span className="bg-gradient-to-r from-primary to-amber-500 bg-clip-text text-transparent">
              1491 to Present.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto lg:mx-0 leading-relaxed">
            AI-powered multiple-choice drills, conceptual flashcards, and unit-by-unit mastery analytics designed to scale effortlessly across phone, tablet, and desktop.
          </p>

          <div className="grid grid-cols-3 gap-3 max-w-md mx-auto lg:mx-0 pt-2">
            {[
              { icon: BookOpen, label: '9 Periods' },
              { icon: Layers, label: 'Smart Cards' },
              { icon: BarChart3, label: 'Live Mastery' },
            ].map((item) => (
              <div
                key={item.label}
                className="liquid-glass-subtle rounded-2xl p-3 flex flex-col items-center lg:items-start gap-1.5"
              >
                <item.icon size={18} className="text-primary" />
                <span className="text-xs font-bold text-foreground">{item.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="lg:col-span-5"
        >
          <GlassPanel className="p-6 sm:p-8 space-y-6 rounded-[2rem]">
            <div className="space-y-2 text-center sm:text-left">
              <h2 className="text-2xl font-heading font-extrabold text-foreground">
                Sign in to study
              </h2>
              <p className="text-sm text-muted-foreground">
                Sync your accuracy, study streak, and shared class notes across all your devices.
              </p>
            </div>

            <div className="space-y-3">
              <div className="liquid-glass-subtle rounded-2xl p-4 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl liquid-btn-primary flex items-center justify-center shrink-0">
                  <Sparkles size={18} />
                </div>
                <div className="text-left">
                  <p className="text-xs font-bold text-foreground">5 Historical Categories</p>
                  <p className="text-[11px] text-muted-foreground">
                    Domestic & Foreign Policy, Acts, Supreme Court Cases & Other
                  </p>
                </div>
              </div>
            </div>

            <GlassButton
              size="lg"
              onClick={handleLogin}
              disabled={signingIn}
              className="w-full h-13 text-sm tracking-wide"
            >
              {signingIn ? 'Connecting Account...' : 'Continue with Google'}
              <ArrowRight size={17} />
            </GlassButton>
          </GlassPanel>
        </motion.div>
      </div>

      <footer className="relative z-10 text-center pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-muted-foreground/70">
          APUSHify • Built for Web, iOS & Android
        </p>
      </footer>
    </div>
  );
}
