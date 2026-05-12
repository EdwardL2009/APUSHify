import { useState, useEffect, useMemo } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, deleteDoc, doc, limit } from 'firebase/firestore';
import { Note, UserProfile, APUSH_UNITS } from '../types';
import { persistence } from '../lib/persistence';
import { motion, AnimatePresence } from 'motion/react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, ChevronRight, Target, ArrowRight, Sparkles, BookOpen, Rocket, ClipboardCheck } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { cn } from '../lib/utils';
import Logo from './Logo';

export default function Home({ 
  userProfile, 
  setActiveTab 
}: { 
  userProfile: UserProfile | null;
  setActiveTab: (tab: string) => void;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isAdmin] = useState(auth.currentUser?.email === 'youjialiu2009@gmail.com');

  useEffect(() => {
    // Load notes from local persistence first
    const loadLocal = async () => {
      const cached = await persistence.get<Note[]>('global_notes');
      if (cached) {
        setNotes(cached);
      }
    };
    loadLocal();

    const q = query(
      collection(db, 'notes'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    return onSnapshot(q, (snapshot) => {
      const notesData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note));
      setNotes(notesData);
      persistence.set('global_notes', notesData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    });
  }, []);

  const lastUnitData = useMemo(() => {
    if (!userProfile?.stats?.unitsProgress) return null;
    const units = Object.entries(userProfile.stats.unitsProgress)
      .filter(([, data]) => data.total > 0)
      .sort((a, b) => b[1].total - a[1].total);
    if (units.length === 0) return null;
    const [id, data] = units[0];
    const percentage = Math.round((data.correct / data.total) * 100);
    return {
      id,
      percentage,
      chartData: [
        { name: 'Correct', value: percentage },
        { name: 'Remaining', value: 100 - percentage }
      ]
    };
  }, [userProfile]);

  const firstName = userProfile?.name?.split(' ')[0] || 'Friend';

  return (
    <div className="space-y-12 pb-6 px-2 pt-4">
      {/* Playful Header */}
      <header className="flex items-center justify-between">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-black text-primary tracking-tight">
              Hey, {firstName}! 
            </h2>
            <motion.span 
              animate={{ rotate: [0, 20, 0] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="text-3xl"
            >
              👋
            </motion.span>
          </div>
          <p className="text-xs text-primary font-black uppercase tracking-widest bg-primary/5 dark:bg-muted px-4 py-1.5 rounded-full w-fit">
            Ready for a quick review?
          </p>
        </motion.div>
        <Logo size="sm" showText={false} className="hover:rotate-12 transition-transform" />
      </header>

      {/* Hero: Jump Back In */}
      {lastUnitData ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", damping: 15 }}
        >
          <Card className="modern-card overflow-hidden group border-none bg-card p-10 flex flex-col sm:flex-row items-center justify-between relative text-center sm:text-left gap-8">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <Rocket size={120} className="-rotate-45" />
            </div>
            
            <div className="space-y-8 flex-1 relative z-10 w-full flex flex-col items-center sm:items-start">
              <div className="space-y-3">
                <div className="flex items-center gap-2 justify-center sm:justify-start">
                  <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                    <Target size={16} strokeWidth={3} />
                  </div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-primary leading-none">Your Next Review</span>
                </div>
                <h3 className="text-4xl font-black text-primary tracking-tighter">Period {lastUnitData.id}</h3>
              </div>
              <Button 
                onClick={() => setActiveTab('mcq')}
                size="lg"
                className="bg-primary text-white hover:bg-primary/90 font-black uppercase tracking-widest px-10 h-16 rounded-2xl shadow-[0_6px_0_rgba(114,28,36,0.2)] active:translate-y-1 active:shadow-none transition-all w-full sm:w-auto"
              >
                Review Unit <ArrowRight className="ml-2 group-hover:translate-x-2 transition-transform" size={18} />
              </Button>
            </div>
            
            <div className="relative w-40 h-40 shrink-0 flex items-center justify-center scale-110">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={lastUnitData.chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={70}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    paddingAngle={0}
                    cornerRadius={10}
                  >
                    <Cell fill="var(--color-primary)" />
                    <Cell fill="var(--color-secondary)" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-foreground leading-none">{lastUnitData.percentage}%</span>
                <span className="text-[9px] font-black text-primary uppercase tracking-widest mt-1">Mastery</span>
              </div>
            </div>
          </Card>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileHover={{ scale: 1.01 }}
          animate={{ opacity: 1, scale: 1 }}
          onClick={() => setActiveTab('mcq')}
          className="modern-card p-12 bg-primary text-white cursor-pointer group relative overflow-hidden text-center flex flex-col items-center justify-center min-h-[300px] border-none shadow-[0_20px_50px_rgba(156,46,58,0.3)]"
        >
          <div className="absolute -left-10 -bottom-10 opacity-10">
             <BookOpen size={200} />
          </div>
          <div className="relative z-10 space-y-6 flex flex-col items-center">
            <h3 className="text-5xl font-black uppercase tracking-tighter leading-none italic">Let's Dive In!</h3>
            <p className="text-white/80 text-xs font-bold uppercase tracking-widest">Start your first review session today</p>
            <Button size="lg" className="bg-white text-primary hover:bg-slate-100 uppercase tracking-widest font-black h-20 px-12 rounded-[2rem] shadow-2xl flex items-center justify-center transition-transform active:scale-95">
              Start Session
            </Button>
          </div>
        </motion.div>
      )}

      {/* Fun Selection Grid */}
      <section className="grid grid-cols-2 gap-6 w-full">
        <motion.button 
          whileHover={{ scale: 1.02, y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('mcq')}
          className="relative group rounded-[2.5rem] p-10 text-center border-2 border-border dark:border-4 bg-card transition-all flex flex-col items-center justify-center h-72 shadow-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          <div className="w-24 h-32 rounded-[2rem] bg-rose-500/10 flex items-center justify-center text-rose-500 mb-6 transition-all group-hover:scale-105 shadow-inner">
             <ClipboardCheck size={48} strokeWidth={2.5} />
          </div>
          <div className="space-y-3">
            <h3 className="text-2xl font-black text-foreground tracking-tight">Practice</h3>
            <p className="text-[10px] text-foreground font-black uppercase tracking-widest bg-muted/80 dark:bg-white/10 px-4 py-1.5 rounded-full border border-border">Test Yourself</p>
          </div>
        </motion.button>
 
        <motion.button 
          whileHover={{ scale: 1.02, y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('flashcards')}
          className="relative group rounded-[2.5rem] p-10 text-center border-2 border-border dark:border-4 bg-card transition-all flex flex-col items-center justify-center h-72 shadow-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        >
          <div className="w-24 h-32 rounded-[2rem] bg-amber-500/10 flex items-center justify-center text-amber-500 mb-6 transition-all group-hover:scale-105 shadow-inner">
            <Sparkles size={48} strokeWidth={2.5} />
          </div>
          <div className="space-y-3">
            <h3 className="text-2xl font-black text-foreground tracking-tight">Cards</h3>
            <p className="text-[10px] text-foreground font-black uppercase tracking-widest bg-muted/80 dark:bg-white/10 px-4 py-1.5 rounded-full border border-border">Review Concepts</p>
          </div>
        </motion.button>
      </section>

      {/* Curriculum Roadmap */}
      <section className="space-y-8 px-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-8 bg-primary rounded-full" />
            <h3 className="text-lg font-black tracking-tight text-foreground">Historical Periods</h3>
          </div>
          <span className="text-[9px] font-black text-primary uppercase bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 tracking-widest whitespace-nowrap">9 Units to Master</span>
        </div>
        <div className="grid grid-cols-3 gap-4 justify-items-center">
          {APUSH_UNITS.map((unit, idx) => (
            <motion.button 
              key={unit.id}
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => setActiveTab('mcq')}
              className={cn(
                "aspect-square w-full rounded-[2rem] flex flex-col items-center justify-center transition-all duration-300 border-4 relative overflow-hidden group shadow-lg active:scale-95",
                userProfile?.stats?.unitsProgress?.[unit.id]?.total 
                  ? "bg-card border-primary text-primary" 
                  : "bg-muted border-border text-slate-400 grayscale opacity-60"
              )}
            >
              <div className="absolute inset-0 bg-primary opacity-0 group-hover:opacity-5 transition-opacity" />
              <span className="text-[28px] font-black">{unit.id}</span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Interactive Feed */}
      <section className="space-y-6 pb-12">
        <div className="flex items-center justify-between px-2">
           <div className="flex items-center gap-3">
              <div className="w-2 h-8 bg-primary rounded-full" />
              <h3 className="text-lg font-black tracking-tight text-foreground">New Discoveries</h3>
           </div>
        </div>
        
        <div className="space-y-4 px-2">
          <AnimatePresence mode="popLayout">
            {notes.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-20 text-center border-dashed border-4 border-border rounded-[2.5rem] bg-muted/30"
              >
                <Sparkles className="mx-auto text-primary/20 mb-4" size={48} />
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground italic">Fetching high-score content...</p>
              </motion.div>
            ) : (
              notes.slice(0, 5).map((note, idx) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <Card 
                    className="group cursor-pointer rounded-[2rem] bg-card border-none hover:shadow-2xl transition-all p-7 flex items-center justify-between shadow-xl ring-1 ring-border"
                    onClick={() => setActiveTab('flashcards')}
                  >
                    <div className="flex items-center gap-6">
                      <div className="w-14 h-14 rounded-2xl bg-primary/5 dark:bg-muted flex items-center justify-center text-primary/40 group-hover:text-primary transition-all shadow-inner">
                        <FileText size={24} />
                      </div>
                      <div className="space-y-2">
                        <h4 className="text-lg font-black text-foreground tracking-tight group-hover:text-primary transition-colors">
                          {note.title}
                        </h4>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-black text-rose-500 uppercase tracking-widest bg-rose-500/5 px-2 py-0.5 rounded-full">{note.category}</span>
                          <span className="text-[10px] font-black text-muted-foreground uppercase opacity-40">Unit {note.unit}</span>
                        </div>
                      </div>
                    </div>
              <div className="w-10 h-10 rounded-full bg-slate-50 dark:bg-card flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all shadow-sm">
                <ChevronRight size={20} />
              </div>
                  </Card>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
}
