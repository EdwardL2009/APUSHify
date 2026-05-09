import { signInWithGoogle } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Sparkles } from 'lucide-react';
import Logo from './Logo';

export default function Auth() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-50 p-6">
      <div className="w-full max-w-sm space-y-8 bg-white p-10 rounded-[2.5rem] shadow-2xl border border-slate-200 relative overflow-hidden group">
        <div className="absolute -top-12 -right-12 w-40 h-40 bg-indigo-50 rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700"></div>
        
        <div className="text-center space-y-4 relative z-10">
          <Logo size="lg" className="mb-2" showText={false} />
          <div className="space-y-1">
            <h1 className="text-3xl font-black tracking-tighter text-slate-900 dark:text-white uppercase italic leading-none">APUSHify</h1>
            <p className="text-primary font-bold text-[10px] uppercase tracking-[0.2em] flex items-center justify-center">
              The Study Hub • Class of 2026
            </p>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm font-medium leading-relaxed italic">
            Unlock the timeline. Master the exam. <br /> Get the credit you deserve.
          </p>
        </div>

        <div className="space-y-4 pt-4 relative z-10">
          <Button 
            className="w-full h-14 text-sm font-black uppercase tracking-tight rounded-[1.5rem] bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-slate-900 transition-all shadow-2xl flex items-center justify-center italic"
            onClick={signInWithGoogle}
          >
            Jump In
            <Sparkles className="ml-2 w-5 h-5 group-hover:rotate-12 transition-transform" />
          </Button>
          
          <div className="pt-2 text-center">
            <p className="text-[9px] text-slate-400 font-bold uppercase leading-relaxed max-w-[200px] mx-auto opacity-70 italic tracking-widest">
              AI-Powered History Grind
            </p>
          </div>
        </div>
      </div>
      
      <div className="mt-8 text-[10px] font-black text-slate-300 uppercase tracking-widest">
        Ridgewood NJ • Academic Mastery
      </div>
    </div>
  );
}
