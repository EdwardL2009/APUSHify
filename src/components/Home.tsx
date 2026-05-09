import { useState, useEffect, useMemo } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc, limit } from 'firebase/firestore';
import { Note, UserProfile, APUSH_UNITS } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import { aiService } from '../lib/ai-services';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Cpu, FileText, Sparkles, ChevronRight, Brain, Zap, Target, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { cn } from '../lib/utils';

export default function Home({ 
  userProfile, 
  setActiveTab 
}: { 
  userProfile: UserProfile | null;
  setActiveTab: (tab: string) => void;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [isAdmin] = useState(auth.currentUser?.email === 'youjialiu2009@gmail.com');
  const [hoveredUnit, setHoveredUnit] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'notes'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    return onSnapshot(q, (snapshot) => {
      setNotes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    });
  }, []);

  const deleteNote = async (id: string) => {
    if (!auth.currentUser || !isAdmin) return;
    try {
      await deleteDoc(doc(db, `notes/${id}`));
      toast.success("Note removed");
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `notes/${id}`);
    }
  };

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
    <div className="space-y-8 pb-12 px-1">
      {/* Dynamic Header */}
      <header className="relative py-4">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-1.5"
        >
          <div className="flex items-baseline gap-2">
            <h2 className="text-3xl font-black text-slate-900 dark:text-f8fafc tracking-tighter uppercase italic leading-none">
              Welcome, {firstName}
            </h2>
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          </div>
          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.3em]">
            Curriculum Mastery in Progress
          </p>
        </motion.div>
      </header>

      {/* Hero: Jump Back In */}
      {lastUnitData ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="modern-card overflow-hidden group border-none bg-gradient-to-br from-primary/5 via-card to-card p-6 flex items-center justify-between">
            <div className="space-y-4 flex-1">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[9px] font-black uppercase tracking-widest leading-none">
                  <Target size={10} strokeWidth={3} /> Current Focus
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase italic tracking-tight">Unit {lastUnitData.id}</h3>
              </div>
              <Button 
                onClick={() => setActiveTab('mcq')}
                className="btn-primary rounded-xl h-11 group/btn"
              >
                Keep Grinding <ArrowRight className="ml-2 group-hover:translate-x-1 transition-transform" size={16} />
              </Button>
            </div>
            
            <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={lastUnitData.chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={36}
                    outerRadius={46}
                    dataKey="value"
                    startAngle={90}
                    endAngle={-270}
                    stroke="none"
                    paddingAngle={2}
                  >
                    <Cell fill="var(--color-primary)" className="drop-shadow-[0_0_8px_rgba(114,28,36,0.3)]" />
                    <Cell fill="var(--color-muted)" opacity={0.3} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-lg font-black text-slate-900 dark:text-white italic leading-none">{lastUnitData.percentage}%</span>
                <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mt-0.5">Accuracy</span>
              </div>
            </div>
          </Card>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setActiveTab('mcq')}
          className="modern-card p-8 bg-primary cursor-pointer group relative overflow-hidden"
        >
          <div className="relative z-10 flex items-center justify-between">
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-white uppercase italic tracking-tighter leading-none">Start Your First Session</h3>
              <p className="text-white/70 text-[10px] font-black uppercase tracking-[0.2em]">Unlock your APUSH potential</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
              <ArrowRight size={24} />
            </div>
          </div>
          <Brain className="absolute -bottom-8 -right-8 w-40 h-40 text-white/10 -rotate-12 group-hover:rotate-0 transition-transform duration-500" />
        </motion.div>
      )}

      {/* Core Interaction Grid */}
      <section className="grid grid-cols-2 gap-4">
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('mcq')}
          className="relative group rounded-[2rem] p-6 text-center border border-border/50 bg-white dark:bg-card shadow-soft-xl flex flex-col items-center justify-center h-40 overflow-hidden"
        >
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary transition-colors group-hover:bg-primary group-hover:text-white mb-3">
            <Zap size={22} className="fill-current" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white uppercase italic tracking-tight leading-none">Drills</h3>
            <p className="text-[9px] text-muted-foreground font-black uppercase tracking-widest">Rapid Recall</p>
          </div>
        </motion.button>

        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('flashcards')}
          className="relative group rounded-[2rem] p-6 text-center border border-border/50 bg-slate-900 dark:bg-zinc-800 shadow-soft-xl flex flex-col items-center justify-center h-40 overflow-hidden"
        >
          <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white backdrop-blur-md group-hover:bg-white group-hover:text-slate-900 transition-colors mb-3">
            <FileText size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-black text-white uppercase italic tracking-tight leading-none">Cards</h3>
            <p className="text-[9px] text-white/50 font-black uppercase tracking-widest">Memorization</p>
          </div>
          <Sparkles className="absolute -bottom-4 -right-4 w-24 h-24 text-white/5 rotate-12 group-hover:rotate-0 transition-transform duration-700" />
        </motion.button>
      </section>

      {/* Curriculum Roadmap */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">The Timeline</h3>
          <span className="text-[8px] font-black text-primary uppercase bg-primary/5 px-2 py-0.5 rounded">9 Units Total</span>
        </div>
        <div className="flex overflow-x-auto pb-4 gap-3 no-scrollbar -mx-2 px-2 snap-x">
          {APUSH_UNITS.map((unit, idx) => (
            <motion.button 
              key={unit.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              onClick={() => setActiveTab('mcq')}
              onHoverStart={() => setHoveredUnit(unit.id)}
              onHoverEnd={() => setHoveredUnit(null)}
              className={cn(
                "flex-none w-28 aspect-square rounded-[2rem] flex flex-col items-center justify-center transition-all duration-300 border-2 snap-center",
                hoveredUnit === unit.id 
                  ? "bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-105" 
                  : "bg-white dark:bg-zinc-900 border-slate-100 dark:border-zinc-800 text-slate-800 dark:text-slate-200"
              )}
            >
              <span className="text-[9px] font-black uppercase tracking-widest opacity-60 mb-1 leading-none">Unit</span>
              <span className="text-3xl font-black italic leading-none">{unit.id}</span>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Recent Updates Hub */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-muted-foreground">Public Feed</h3>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 font-black text-[8px] text-slate-500 uppercase">
             <div className="w-1 h-1 rounded-full bg-green-500" /> Live Updates
          </div>
        </div>
        
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {notes.length === 0 ? (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-16 text-center modern-card bg-slate-50/50 dark:bg-zinc-900/50 border-dashed border-2"
              >
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground italic">Syncing curriculum updates...</p>
              </motion.div>
            ) : (
              notes.slice(0, 5).map((note, idx) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <Card 
                    className="modern-card border-none bg-white dark:bg-card hover:bg-slate-50/50 dark:hover:bg-zinc-800/50 transition-colors group cursor-pointer"
                    onClick={() => setActiveTab('flashcards')}
                  >
                    <div className="p-5 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-primary/5 flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-300">
                          <FileText size={20} />
                        </div>
                        <div className="space-y-1">
                          <h4 className="text-[15px] font-black text-slate-900 dark:text-white uppercase tracking-tight italic leading-none group-hover:text-primary transition-colors">
                            {note.title}
                          </h4>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[8px] h-4 rounded px-1.5 font-bold uppercase tracking-widest border-slate-200 text-muted-foreground whitespace-nowrap">
                              {note.category}
                            </Badge>
                            <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 shrink-0" />
                            <span className="text-[8px] font-black text-primary uppercase tracking-widest whitespace-nowrap">Unit {note.unit}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {isAdmin && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}
                            className="text-slate-300 hover:text-red-500 h-8 w-8 transition-colors"
                          >
                            <Trash2 size={16} />
                          </Button>
                        )}
                        <div className="w-8 h-8 rounded-full flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all duration-300">
                          <ChevronRight size={18} className="text-slate-300 group-hover:text-white" />
                        </div>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
        
        {notes.length > 5 && (
          <Button variant="ghost" className="w-full text-muted-foreground hover:text-primary transition-colors h-10 text-[9px] font-black uppercase tracking-[0.3em]">
            See Curriculum Library
          </Button>
        )}
      </section>
    </div>
  );
}
