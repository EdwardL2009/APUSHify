import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, getDocs, where, limit } from 'firebase/firestore';
import { Flashcard as FlashcardType, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { persistence } from '../lib/persistence';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, RotateCw, Plus, ChevronLeft, ChevronRight, Target, Brain } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import Logo from './Logo';

export default function Flashcards() {
  const [cards, setCards] = useState<FlashcardType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);

  useEffect(() => {
    if (!auth.currentUser) return;
    const uid = auth.currentUser.uid;

    // Load flashcards from local persistence first
    const loadLocal = async () => {
      const cached = await persistence.get<FlashcardType[]>(`flashcards_${uid}`);
      if (cached) {
        setCards(cached);
      }
    };
    loadLocal();

    const q = query(collection(db, 'users', uid, 'flashcards'));
    return onSnapshot(q, (snapshot) => {
      const cardsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FlashcardType));
      setCards(cardsData);
      persistence.set(`flashcards_${uid}`, cardsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${auth.currentUser?.uid}/flashcards`);
    });
  }, []);

  const generateCards = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const notesRef = collection(db, 'notes');
      const q = selectedPeriods.length === 0
        ? query(notesRef, limit(20))
        : query(notesRef, where('unit', 'in', selectedPeriods), limit(20));
      
      const snapshot = await getDocs(q);
      
      if (snapshot.empty) {
        toast.error(`No collective intelligence found for selected units. Provide some data first!`);
        setLoading(false);
        return;
      }

      const noteContent = snapshot.docs.map(d => d.data().content).join("\n\n---\n\n");
      
      const newCards = await aiService.generateFlashcards(noteContent);
      
      const flashcardsPath = `users/${auth.currentUser.uid}/flashcards`;
      for (const card of newCards) {
        await addDoc(collection(db, flashcardsPath), {
          ...card,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp()
        });
      }
      toast.success(`Synthesized ${newCards.length} practice cards from collective intelligence.`);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, 'flashcards');
      toast.error("Synthesis failed. Check connectivity.");
    } finally {
      setLoading(false);
    }
  };

  const nextCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((currentIndex + 1) % cards.length);
    }, 150);
  };

  const prevCard = () => {
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((currentIndex - 1 + cards.length) % cards.length);
    }, 150);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-10">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], rotate: [0, 10, -10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="relative"
        >
          <div className="w-24 h-24 rounded-[2rem] bg-primary/10 flex items-center justify-center text-primary shadow-inner">
            <Brain size={40} />
          </div>
          <motion.div 
            animate={{ opacity: [0, 1, 0], scale: [0.5, 1.5, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute -top-4 -right-4 text-gold"
          >
            <Sparkles size={32} />
          </motion.div>
        </motion.div>
        <div className="text-center space-y-4">
           <h3 className="text-3xl font-black tracking-tight text-foreground">Analyzing...</h3>
           <p className="text-xs font-black uppercase tracking-widest text-primary bg-primary/5 px-4 py-1.5 rounded-full">Synthesizing key historical concepts...</p>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="space-y-12 py-8 animate-in fade-in slide-in-from-bottom-2 duration-700 px-2">
        <header className="space-y-2 px-2">
          <h2 className="text-5xl font-black text-primary tracking-tighter">Study Cards</h2>
          <p className="text-[11px] text-primary font-black uppercase tracking-widest bg-primary/10 px-4 py-1 rounded-full w-fit">Let's learn something new!</p>
        </header>

        <Card className="rounded-[2.5rem] border-4 border-border dark:border-border/50 p-12 bg-white dark:bg-card space-y-12 relative overflow-hidden shadow-2xl">
          <div className="relative z-10 space-y-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                <Target size={24} />
              </div>
              <h4 className="text-sm font-black uppercase tracking-widest text-foreground">Select a Period</h4>
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => setSelectedPeriods([])}
                className={cn(
                  "w-full h-12 rounded-[1rem] text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-4",
                  selectedPeriods.length === 0 
                    ? "bg-primary border-primary text-white shadow-[0_3px_0_#7a222c] active:translate-y-1 active:shadow-none" 
                    : "bg-slate-50 dark:bg-zinc-800/50 text-slate-400 border-slate-100 dark:border-zinc-800 hover:border-primary/20 active:scale-95"
                )}
              >
                All Units (1-9)
              </button>
              <div className="grid grid-cols-3 gap-2">
                {APUSH_UNITS.map(unit => (
                  <button
                    key={unit.id}
                    onClick={() => {
                      if (selectedPeriods.includes(unit.id)) {
                        setSelectedPeriods(selectedPeriods.filter(p => p !== unit.id));
                      } else {
                        if (selectedPeriods.length >= 10) {
                          toast.error("Max 10 units allowed for synthesis");
                          return;
                        }
                        setSelectedPeriods([...selectedPeriods, unit.id]);
                      }
                    }}
                    className={cn(
                      "h-12 rounded-[1rem] text-sm font-black uppercase transition-all duration-300 border-4 flex items-center justify-center",
                      selectedPeriods.includes(unit.id)
                        ? "bg-primary border-primary text-white shadow-[0_3px_0_#7a222c] active:translate-y-1 active:shadow-none" 
                        : "bg-muted dark:bg-card text-muted-foreground border-border dark:border-border/50 hover:border-primary/20 active:scale-95"
                    )}
                  >
                    {unit.id}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="relative z-10 pt-1 border-t-2 border-border dark:border-border/50 flex flex-col gap-4">
            <Button 
              onClick={generateCards} 
              className="w-full h-14 sm:h-16 rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-normal bg-primary text-white hover:bg-primary-soft transition-all flex items-center justify-center gap-2 px-4 shadow-[0_5px_0_#7a222c] active:translate-y-1 active:shadow-none overflow-hidden"
            >
              Generate Cards <Plus size={18} />
            </Button>
          </div>

           <div className="absolute -bottom-10 -right-10 opacity-5 grayscale pointer-events-none text-slate-900">
            <Logo size="xl" showText={false} />
          </div>
        </Card>
      </div>
    );
  }

  const currentCard = cards[currentIndex];

  return (
    <div className="space-y-12 pb-12 py-8 px-2 animate-in fade-in duration-700">
      <header className="flex items-center justify-between border-b-2 border-border dark:border-border/50 pb-8 px-2">
        <div className="space-y-1">
          <h2 className="text-4xl font-black text-primary tracking-tighter leading-none italic">{currentIndex + 1} <span className="text-slate-300 dark:text-zinc-700">/</span> {cards.length}</h2>
          <p className="text-[10px] text-primary font-black uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded-full inline-block">Review Session Active</p>
        </div>
        <button 
           onClick={generateCards}
           className="w-14 h-14 rounded-2xl bg-primary/5 hover:bg-primary/10 border-2 border-primary/10 flex items-center justify-center text-primary transition-all active:scale-90"
        >
           <Plus size={24} />
        </button>
      </header>

      <div className="perspective-2000 h-[500px] relative px-2">
        <motion.div
          className="w-full h-full relative"
          initial={false}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.8, type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformStyle: 'preserve-3d' }}
          onClick={() => setIsFlipped(!isFlipped)}
        >
          {/* Front */}
          <Card className="absolute inset-0 rounded-[2.5rem] border-4 border-border dark:border-border/50 shadow-2xl bg-white dark:bg-card backface-hidden cursor-pointer overflow-hidden p-2 group">
            <div className="h-full rounded-[2rem] border-2 border-dashed border-border dark:border-border/50 flex flex-col items-center justify-center p-12 text-center space-y-12">
              <div className="flex items-center gap-4">
                <span className="text-[10px] font-black uppercase tracking-widest text-primary border-2 border-primary/20 px-4 py-1.5 rounded-full bg-primary/5 shadow-inner">
                  Unit {currentCard.unit}
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">
                  {currentCard.category}
                </span>
              </div>
                  <h3 className="text-4xl font-black text-foreground leading-[1.1] tracking-tight italic">
                    {currentCard.front}
                  </h3>
              <div className="flex items-center text-primary text-[10px] font-black uppercase tracking-widest bg-primary/5 px-6 py-3 rounded-full absolute bottom-12 group-hover:scale-110 transition-transform shadow-inner">
                <RotateCw size={14} className="mr-3 animate-spin-slow" />
                Flip for Answer
              </div>
            </div>
          </Card>

          {/* Back */}
          <Card 
            className="absolute inset-0 rounded-[2.5rem] border-4 border-primary/20 shadow-2xl bg-gradient-to-br from-primary to-primary-soft backface-hidden cursor-pointer overflow-hidden p-2"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div className="h-full rounded-[2rem] bg-slate-50/10 backdrop-blur-md border border-white/20 flex flex-col items-center justify-center p-12 text-center space-y-10 relative overflow-hidden">
              <div className="absolute inset-0 pointer-events-none">
                 <Logo size="xl" showText={false} className="opacity-5 absolute -top-10 -left-10 rotate-12" />
                 <Sparkles size={100} className="opacity-10 absolute -bottom-10 -right-10 -rotate-12 text-black" />
              </div>
              <div className="text-[11px] font-black text-black uppercase tracking-[0.3em] bg-white/20 px-4 py-1.5 rounded-full inline-block">The Big Idea</div>
              <p className="text-[22px] font-black text-black leading-relaxed italic tracking-tight">
                "{currentCard.back}"
              </p>
              <div className="pt-6 relative z-10">
                 <Logo size="sm" showText={false} theme="dark" className="opacity-40" />
              </div>
            </div>
          </Card>
        </motion.div>
      </div>

      <div className="flex items-center justify-between px-4 pt-6">
        <Button 
          variant="outline" 
          onClick={prevCard}
          className="rounded-2xl h-16 w-16 p-0 border-4 border-border dark:border-border/50 bg-white dark:bg-card text-muted-foreground hover:text-primary hover:border-primary/20 transition-all shadow-lg active:scale-90"
        >
          <ChevronLeft size={28} />
        </Button>
        
        <div className="flex-1 px-10">
           <div className="h-4 w-full bg-muted dark:bg-card rounded-full overflow-hidden p-1 shadow-inner ring-1 ring-border">
              <motion.div 
                className="h-full bg-primary rounded-full shadow-[0_0_15px_rgba(var(--color-primary),0.5)]"
                initial={{ width: 0 }}
                animate={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
              />
           </div>
        </div>

        <Button 
          variant="outline" 
          onClick={nextCard}
          className="rounded-2xl h-16 w-16 p-0 border-4 border-border dark:border-border/50 bg-white dark:bg-card text-muted-foreground hover:text-primary hover:border-primary/20 transition-all shadow-lg active:scale-90"
        >
          <ChevronRight size={28} />
        </Button>
      </div>
    </div>
  );
}
