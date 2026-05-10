import { useEffect } from 'react';
import { signInWithGoogle, auth } from '../lib/firebase';
import { getRedirectResult } from 'firebase/auth';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowRight, BookOpen } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import Logo from './Logo';

export default function Auth() {
  useEffect(() => {
    // Handle redirect results (crucial for mobile/Capacitor)
    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          console.log('Redirect result found:', result.user.email);
          toast.success(`Welcome back, ${result.user.displayName || 'Historian'}!`);
        }
      })
      .catch((error) => {
        console.error('Redirect Error:', error);
        if (error.code === 'auth/invalid-action-code' || error.code === 'auth/invalid-credential') {
          toast.error("Login session expired or invalid. Please try again.");
        } else if (error.code === 'auth/operation-not-allowed') {
          toast.error("Google login is not enabled in Firebase Console.");
        } else if (error.code === 'auth/auth-domain-config-required') {
          toast.error("Configuration error. Check your Firebase Auth Domain settings.");
        } else if (error.code !== 'auth/no-auth-event') {
          toast.error(`Authentication failed: ${error.message}`);
        }
      });
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithGoogle();
    } catch (error: any) {
      if (error.code !== 'auth/popup-closed-by-user') {
        toast.error("Login failed. Please try again.");
      }
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-8 bg-off-white dark:bg-zinc-950 overflow-hidden">
      {/* Playful Accents */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-10 left-10 w-20 h-20 bg-primary/10 rounded-full blur-2xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-32 h-32 bg-gold/10 rounded-full blur-3xl animate-bounce duration-3000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-[0.03]" 
             style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, var(--color-primary) 1px, transparent 0)', backgroundSize: '40px 40px' }} />
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm space-y-20 relative z-10"
      >
        <div className="flex flex-col items-center gap-6">
          <motion.div
            animate={{ rotate: [0, 5, -5, 0] }}
            transition={{ duration: 4, repeat: Infinity }}
          >
            <Logo size="xl" />
          </motion.div>
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">Ready to Review?</h2>
            <p className="text-sm font-bold text-muted-foreground italic px-8 opacity-60 leading-relaxed">
              "Mastering history should be efficient and engaging."
            </p>
          </div>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="space-y-12"
        >
          <CardWrapper>
            <div className="space-y-6">
              <div className="flex items-center gap-4 bg-primary/5 p-4 rounded-2xl border-2 border-primary/10">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white shadow-lg">
                  <Sparkles size={20} />
                </div>
                <div className="text-[10px] font-black uppercase tracking-widest text-primary leading-tight">
                  Join 10,000+ Students<br/><span className="opacity-50">Crushing their AP exams!</span>
                </div>
              </div>

              <Button 
                className="w-full h-16 text-xs font-black uppercase tracking-widest rounded-2xl bg-primary text-white hover:bg-primary-soft transition-all flex items-center justify-center gap-3 shadow-[0_6px_0_var(--color-primary-dark)] active:translate-y-1 active:shadow-none"
                onClick={handleLogin}
              >
                 Start My Learning Journey <ArrowRight size={18} />
              </Button>
            </div>
          </CardWrapper>
          
          <div className="flex flex-col items-center gap-4">
             <div className="flex items-center gap-2 text-slate-300 dark:text-zinc-700">
               <BookOpen size={16} />
               <div className="h-px w-8 bg-current" />
               <Sparkles size={16} />
             </div>
             <p className="text-[10px] font-black text-center text-muted-foreground/40 uppercase tracking-widest">
               Your Ultimate APUSH Sidekick
             </p>
          </div>
        </motion.div>
      </motion.div>
      
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.6 }}
        transition={{ delay: 1 }}
        className="absolute bottom-10 flex items-center gap-2 text-[10px] font-black text-slate-400 uppercase tracking-widest"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        System Ready for Launch
      </motion.div>
    </div>
  );
}

function CardWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-zinc-900 p-8 rounded-[2rem] shadow-2xl border-4 border-slate-50 dark:border-zinc-800 relative group overflow-hidden">
      <div className="absolute top-0 right-0 p-4 opacity-[0.03] group-hover:opacity-[0.05] transition-opacity">
        <Logo size="lg" showText={false} />
      </div>
      {children}
    </div>
  );
}
