import { useState, useEffect, useMemo } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, orderBy, onSnapshot, addDoc, serverTimestamp, deleteDoc, doc, limit } from 'firebase/firestore';
import { Note, UserProfile, APUSH_UNITS } from '../types';
import { motion } from 'motion/react';
import { aiService } from '../lib/ai-services';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Plus, Trash2, Cpu, FileText, Upload, Sparkles, ChevronRight, Brain, Zap, Target, BarChart3 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from './ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip, Cell, PieChart, Pie } from 'recharts';
import { cn } from '../lib/utils';

export default function Home({ 
  userProfile, 
  setActiveTab 
}: { 
  userProfile: UserProfile | null;
  setActiveTab: (tab: string) => void;
}) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const isAdmin = auth.currentUser?.email === 'youjialiu2009@gmail.com';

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

  const handleSynthesize = async () => {
    if (!newNote.trim()) return;
    setLoading(true);
    try {
      const synthesized = await aiService.synthesizeNotes(newNote);
      if (auth.currentUser) {
        const path = `notes`;
        try {
          await addDoc(collection(db, path), {
            userId: auth.currentUser.uid,
            title: synthesized.title,
            content: synthesized.summary,
            unit: synthesized.unit,
            category: synthesized.category,
            createdAt: serverTimestamp(),
          });
          toast.success("New community recap added!");
          setNewNote('');
          setIsDialogOpen(false);
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('OperationType')) return;
      toast.error("Failed to process notes.");
    } finally {
      setLoading(false);
    }
  };

  const deleteNote = async (id: string) => {
    if (!auth.currentUser || !isAdmin) return;
    try {
      const path = `notes/${id}`;
      await deleteDoc(doc(db, path));
      toast.success("Note removed");
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `notes/${id}`);
    }
  };

  const chartData = useMemo(() => {
    if (!userProfile?.stats?.unitsProgress) return [];
    return Object.entries(userProfile.stats.unitsProgress)
      .map(([unit, data]) => ({
        unit: `U${unit}`,
        accuracy: data.total > 0 ? (data.correct / data.total) * 100 : 0
      }))
      .slice(-5);
  }, [userProfile]);

  const lastUnitData = useMemo(() => {
    if (!userProfile?.stats?.unitsProgress) return null;
    const units = Object.entries(userProfile.stats.unitsProgress)
      .filter(([, data]) => data.total > 0)
      .sort((a, b) => b[1].total - a[1].total); // Use unit with most activity as "last worked on" for now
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
    <div className="space-y-6 pb-8">
      {/* Friendly Greeting */}
      <header className="mt-2 text-center space-y-1">
        <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight uppercase italic leading-none">
          Good to see you, {firstName}!
        </h2>
        <p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.2em] opacity-80">
          Your APUSH journey continues.
        </p>
      </header>

      {/* Jump Back In / Quick Stats */}
      {lastUnitData && (
        <Card className="rounded-[2.5rem] border-none shadow-xl shadow-primary/5 bg-slate-50 dark:bg-zinc-800/40 p-6 flex items-center justify-between group">
          <div className="space-y-3 flex-1">
            <div className="space-y-1">
              <p className="text-[10px] font-black uppercase text-primary tracking-widest leading-none">Jump Back In</p>
              <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase italic">Unit {lastUnitData.id}</h3>
            </div>
            <Button 
              onClick={() => setActiveTab('mcq')}
              size="sm" 
              className="rounded-full px-5 h-9 text-[10px] font-black uppercase tracking-widest bg-slate-900 dark:bg-white text-white dark:text-slate-900"
            >
              Keep Grinding
            </Button>
          </div>
          
          <div className="relative w-24 h-24 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={lastUnitData.chartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={30}
                  outerRadius={40}
                  dataKey="value"
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                >
                  <Cell fill="var(--color-primary)" />
                  <Cell fill="var(--color-muted)" opacity={0.2} />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-xs font-black text-slate-900 dark:text-white italic">{lastUnitData.percentage}%</span>
            </div>
          </div>
        </Card>
      )}

      {/* Main Action Hub - Resized */}
      <section className="grid grid-cols-2 gap-3 px-1">
        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('mcq')}
          className="relative overflow-hidden group rounded-3xl p-5 text-left transition-all bg-primary shadow-lg shadow-primary/20 flex flex-col justify-between h-32"
        >
          <div className="relative z-10 w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white backdrop-blur-md">
            <Zap size={18} className="fill-current" />
          </div>
          <div className="relative z-10">
            <h3 className="text-base font-black text-white uppercase italic tracking-tight leading-none">Sprint Quiz</h3>
          </div>
          <Brain className="absolute -bottom-2 -right-2 w-20 h-20 text-white/10 -rotate-12 group-hover:scale-110 transition-transform" />
        </motion.button>

        <motion.button 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('flashcards')}
          className="relative overflow-hidden group rounded-3xl p-5 text-left transition-all bg-slate-900 dark:bg-zinc-800 shadow-lg flex flex-col justify-between h-32"
        >
          <div className="relative z-10 w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center text-white backdrop-blur-md">
            <FileText size={18} />
          </div>
          <div className="relative z-10">
            <h3 className="text-base font-black text-white uppercase italic tracking-tight leading-none">Quick Cards</h3>
          </div>
          <Sparkles className="absolute -bottom-2 -right-2 w-20 h-20 text-white/5 rotate-12 group-hover:scale-110 transition-transform" />
        </motion.button>
      </section>

      {/* Simplified Unit Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Timeline</h3>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {APUSH_UNITS.map((unit) => (
            <button 
              key={unit.id}
              onClick={() => setActiveTab('mcq')}
              className="py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800 flex flex-col items-center justify-center hover:border-primary/50 transition-all group"
            >
              <span className="text-[11px] font-black text-slate-800 dark:text-slate-200 italic">UNIT {unit.id}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Study Materials Hub */}
      <section className="space-y-3 pb-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">Recaps</h3>
          <span className="text-[8px] font-black bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-slate-500 uppercase tracking-widest">{notes.length} AVAILABLE</span>
        </div>
        
        <div className="space-y-4">
          {notes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400 bg-slate-50 dark:bg-zinc-800/50 rounded-[2rem] border-2 border-dashed border-slate-200 dark:border-zinc-800">
              <p className="text-[10px] font-black uppercase tracking-widest italic">Awaiting community notes...</p>
            </div>
          ) : (
            notes.slice(0, 5).map((note) => (
              <Card key={note.id} className="rounded-3xl border-slate-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-md transition-all group overflow-hidden cursor-pointer" onClick={() => setActiveTab('flashcards')}>
                <div className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-primary/5 dark:bg-primary/10 flex items-center justify-center text-primary border border-primary/10">
                      <FileText size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight leading-none mb-1 group-hover:text-primary transition-colors italic">
                        {note.title}
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{note.category}</span>
                        <span className="w-1 h-1 rounded-full bg-slate-200 dark:bg-zinc-700" />
                        <span className="text-[9px] font-black text-primary uppercase">Unit {note.unit}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}
                        className="text-slate-300 hover:text-red-500 h-8 w-8"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                    <ChevronRight size={18} className="text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
        
        {notes.length > 5 && (
          <Button variant="outline" className="w-full rounded-2xl border-slate-100 dark:border-zinc-800 text-[10px] font-black uppercase tracking-[0.2em] h-12">
            View All Materials
          </Button>
        )}
      </section>
    </div>
  );
}
