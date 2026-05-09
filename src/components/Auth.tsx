import { signInWithGoogle } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Sparkles, Brain, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';

export default function Auth() {
  return (
    <div className="relative min-h-screen flex flex-col items-center justify-center p-6 bg-[#020617] overflow-hidden">
      {/* Dynamic Background Blurs */}
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-[10%] left-[10%] w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-[10%] right-[10%] w-[400px] h-[400px] bg-primary/10 rounded-full blur-[100px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm space-y-12 relative z-10 text-center"
      >
        <div className="space-y-6">
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="w-24 h-24 mx-auto rounded-[2.5rem] bg-gradient-to-br from-primary to-primary-soft shadow-2xl shadow-primary/40 flex items-center justify-center text-white relative group"
          >
            <Brain size={40} className="group-hover:scale-110 transition-transform duration-500" />
            <div className="absolute -top-1 -right-1 w-6 h-6 bg-white rounded-full flex items-center justify-center text-primary shadow-lg ring-4 ring-[#020617]">
               <Sparkles size={12} fill="currentColor" />
            </div>
          </motion.div>

          <div className="space-y-2">
            <h1 className="text-5xl font-black tracking-tighter text-white uppercase italic leading-none">
              APUSH<span className="text-primary">ify</span>
            </h1>
            <p className="text-[10px] text-primary font-black uppercase tracking-[0.5em]">
              The Ridgewood Standard
            </p>
          </div>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="space-y-6"
        >
          <p className="text-slate-400 text-sm font-medium leading-relaxed italic max-w-xs mx-auto">
            "History is a set of lies agreed upon—but we're going to master every single one."
          </p>

          <Button 
            className="w-full h-16 text-sm font-black uppercase tracking-widest rounded-[2rem] bg-white hover:bg-slate-50 text-slate-900 transition-all shadow-[0_0_40px_rgba(255,255,255,0.15)] flex items-center justify-center group overflow-hidden relative"
            onClick={signInWithGoogle}
          >
            <span className="relative z-10 flex items-center gap-2 italic">
               Jump Back In <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Button>
          
          <div className="flex items-center justify-center gap-4 py-2">
             <div className="h-px w-8 bg-white/10" />
             <p className="text-[9px] text-white/30 font-black uppercase tracking-[0.3em]">AI-Powered Curriculum Hub</p>
             <div className="h-px w-8 bg-white/10" />
          </div>
        </motion.div>
      </motion.div>
      
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.3 }}
        transition={{ delay: 1 }}
        className="absolute bottom-8 text-[9px] font-black text-white uppercase tracking-[0.5em] text-center"
      >
        Class of 2026 • Academic Mastery
      </motion.div>
    </div>
  );
}
