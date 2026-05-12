import { signInWithGoogle } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Sparkles, ArrowRight, BookOpen, Sun, Moon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { useState, useEffect } from 'react';
import Logo from './Logo';

export default function Auth({ onThemeToggle, isDarkMode }: { onThemeToggle: () => void, isDarkMode: boolean }) {
  const handleLogin = async () => {
    try {
      console.log('Initiating Google Login...');
      await signInWithGoogle();
      console.log('signInWithGoogle completed successfully');
      toast.success("Identity verified! Entering the archives...");
    } catch (error: any) {
      console.error('handleLogin caught error:', error);
      const errorMessage = error.message || error.toString();
      toast.error("Login failed", { 
        description: errorMessage.length > 100 ? errorMessage.substring(0, 100) + '...' : errorMessage
      });
    }
  };

  return (
    <div className="fixed inset-0 h-screen w-screen flex flex-col items-center p-6 bg-background overflow-hidden transition-colors duration-500">
      {/* Structural Background Pattern */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05]" 
           style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, var(--color-primary) 1px, transparent 0)', backgroundSize: '40px 40px' }} />
      
      {/* Decorative Blur Orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>

      <div className="relative z-10 w-full max-w-sm h-full flex flex-col items-center justify-between pt-16 pb-12">
        {/* Header Section */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-4"
        >
          <motion.div
            initial={{ scale: 0.8, rotate: -5 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", damping: 12 }}
          >
            <Logo size="md" />
          </motion.div>
          
          <div className="text-center">
            <h2 className="text-2xl font-black tracking-tight text-foreground italic flex flex-col items-center">
              <span>Ready to</span>
              <span className="relative">
                Review?
                <div className="absolute -bottom-1 left-0 w-full h-2 bg-primary/20 rounded-full -rotate-1" />
              </span>
            </h2>
          </div>
        </motion.div>

        {/* Center Card Section */}
        <motion.div
           initial={{ opacity: 0, scale: 0.95 }}
           animate={{ opacity: 1, scale: 1 }}
           transition={{ delay: 0.1 }}
           className="w-full"
        >
          <CardWrapper>
            <div className="space-y-4">
              <div className="flex items-center gap-4 bg-muted p-4 rounded-[1.25rem] border border-border">
                <div className="shrink-0 w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-white shadow-md ring-2 ring-primary/10">
                  <Sparkles size={20} />
                </div>
                <div className="text-[10px] font-black uppercase tracking-[0.15em] text-foreground font-heading leading-tight text-left">
                  Your Ultimate AI<br/>Study Tool
                </div>
              </div>

              <Button 
                className="w-full h-14 text-xs font-black uppercase tracking-[0.2em] rounded-xl bg-primary text-white hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-3 shadow-[0_4px_0_var(--color-primary-dark)] active:translate-y-1 active:shadow-none"
                onClick={handleLogin}
              >
                 Enter Archives {"->"}
              </Button>
            </div>
          </CardWrapper>
        </motion.div>

        {/* Footer Section with Integrated Theme Toggle */}
        <div className="flex flex-col items-center gap-6 w-full">
          {/* Theme Toggle Switch */}
          <div className="flex items-center gap-4 bg-muted/50 p-1.5 rounded-2xl border border-border shadow-sm">
            <button 
              onClick={() => isDarkMode && onThemeToggle()}
              className={`p-2 rounded-xl transition-all ${!isDarkMode ? 'bg-card text-primary shadow-md' : 'text-muted-foreground'}`}
            >
              <Sun size={18} />
            </button>
            <button 
              onClick={() => !isDarkMode && onThemeToggle()}
              className={`p-2 rounded-xl transition-all ${isDarkMode ? 'bg-card text-primary shadow-md' : 'text-muted-foreground'}`}
            >
              <Moon size={18} />
            </button>
          </div>

          <div className="flex flex-col items-center gap-3">
             <div className="flex items-center gap-3 text-border">
               <BookOpen size={14} className="text-muted-foreground/30" />
               <div className="h-px w-16 bg-current" />
               <Sparkles size={14} className="text-primary/40" />
             </div>
             <p className="text-[9px] font-black text-center text-muted-foreground/60 uppercase tracking-[0.3em] font-heading">
               Your Ultimate APUSH Sidekick
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function CardWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-card p-6 rounded-[1.5rem] shadow-2xl border-4 border-muted relative group overflow-hidden ring-1 ring-border">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}
