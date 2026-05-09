import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, getDocs, where } from 'firebase/firestore';
import { Flashcard as FlashcardType, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Brain, RotateCw, Sparkles, Plus, Trash2, ChevronLeft, ChevronRight, Zap, Target } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';

export default function Flashcards() {
  const [cards, setCards] = useState<FlashcardType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(collection(db, 'users', auth.currentUser.uid, 'flashcards'));
    return onSnapshot(q, (snapshot) => {
      setCards(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FlashcardType)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, `users/${auth.currentUser?.uid}/flashcards`);
    });
  }, []);

  const generateCards = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const notesRef = collection(db, 'notes');
      const q = selectedPeriod === 'all'
        ? notesRef
        : query(notesRef, where('unit', '==', selectedPeriod));
      const snapshot = await getDocs(q);
      const noteContent = snapshot.docs.map(d => d.data().content).join("\n\n");
      
      const newCards = await aiService.generateFlashcards(noteContent || "APUSH Key Concepts Regions and Eras");
      
      const flashcardsPath = `users/${auth.currentUser.uid}/flashcards`;
      for (const card of newCards) {
        await addDoc(collection(db, flashcardsPath), {
          ...card,
          userId: auth.currentUser.uid,
          createdAt: serverTimestamp()
        });
      }
      toast.success(`Generated ${newCards.length} cards!`);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, 'flashcards');
      toast.error("Failed to generate cards");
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
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
        <motion.div 
          animate={{ y: [0, -10, 0], scale: [1, 1.1, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="w-16 h-16 rounded-[2rem] bg-primary/10 flex items-center justify-center text-primary"
        >
          <Brain size={32} />
        </motion.div>
        <div className="text-center space-y-2">
           <h3 className="text-xl font-black italic uppercase tracking-tighter text-slate-900 dark:text-white">Filing Concepts</h3>
           <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">Building your custom deck...</p>
        </div>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <header className="space-y-1">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Cards</h2>
          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.4em]">Concept Memorization</p>
        </header>

        <Card className="modern-card p-8 bg-slate-900 dark:bg-zinc-800 text-white space-y-8 relative overflow-hidden group">
          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white text-[9px] font-black uppercase tracking-widest leading-none">
              <Sparkles size={10} fill="currentColor" className="text-primary" /> Deck Configuration
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => setSelectedPeriod('all')}
                className={cn(
                  "w-full px-4 py-5 rounded-[2rem] text-[11px] font-black uppercase tracking-widest transition-all duration-300 border-2 text-center",
                  selectedPeriod === 'all' 
                    ? "bg-white text-slate-900 border-white shadow-lg scale-[1.01] italic" 
                    : "bg-white/5 text-white/50 border-white/10 hover:border-white/30"
                )}
              >
                Full Set
              </button>
              <div className="grid grid-cols-3 gap-3">
                {APUSH_UNITS.slice(0, 8).map(unit => (
                  <button
                    key={unit.id}
                    onClick={() => setSelectedPeriod(unit.id)}
                    className={cn(
                      "px-4 py-4 rounded-3xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-2 text-center",
                      selectedPeriod === unit.id 
                        ? "bg-white text-slate-900 border-white shadow-lg scale-[1.02] italic" 
                        : "bg-white/5 text-white/50 border-white/10 hover:border-white/30"
                    )}
                  >
                    U{unit.id}
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          <div className="relative z-10 pt-4">
            <Button 
              onClick={generateCards} 
              className="w-full h-16 rounded-[2rem] text-lg font-black uppercase italic tracking-tight bg-primary text-white hover:bg-primary/90 shadow-2xl transition-all"
            >
              Build Deck <Plus className="ml-2" />
            </Button>
          </div>
          <Brain className="absolute -bottom-12 -right-12 w-48 h-48 text-white/5 -rotate-12 group-hover:rotate-0 transition-transform duration-700" />
        </Card>
      </div>
    );
  }

  const currentCard = cards[currentIndex];

  return (
    <div className="space-y-8 pb-12">
      <header className="flex items-center justify-between border-b border-border/50 pb-6 px-1">
        <div>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter leading-none">{currentIndex + 1} of {cards.length}</h2>
          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.4em] mt-2">Personal Mastery Deck</p>
        </div>
        <button 
           onClick={generateCards}
           className="w-12 h-12 rounded-2xl bg-primary/5 hover:bg-primary/10 flex items-center justify-center text-primary transition-all group"
        >
           <Sparkles size={24} className="group-hover:rotate-12 transition-transform" />
        </button>
      </header>

      <div className="perspective-1000 h-[420px] relative px-1">
        <motion.div
          className="w-full h-full relative"
          initial={false}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.6, type: 'spring', stiffness: 200, damping: 25 }}
          style={{ transformStyle: 'preserve-3d' }}
          onClick={() => setIsFlipped(!isFlipped)}
        >
          {/* Front */}
          <Card className="absolute inset-0 rounded-[3rem] border-none shadow-soft-xl bg-white dark:bg-card backface-hidden cursor-pointer overflow-hidden">
            <div className="h-full flex flex-col items-center justify-center p-10 text-center space-y-8">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-primary/5 text-primary text-[10px] font-black uppercase tracking-widest italic">
                <Target size={12} /> Unit {currentCard.unit} • {currentCard.category}
              </div>
              <h3 className="text-3xl font-black text-slate-900 dark:text-f8fafc leading-tight italic tracking-tight">
                {currentCard.front}
              </h3>
              <div className="flex items-center text-slate-300 dark:text-zinc-700 text-[10px] font-black uppercase tracking-[0.3em] absolute bottom-10">
                <RotateCw size={14} className="mr-2" />
                Tap to Flip
              </div>
            </div>
            <div className="absolute top-0 right-0 p-10 opacity-5">
               <Zap size={100} className="text-primary" />
            </div>
          </Card>

          {/* Back */}
          <Card 
            className="absolute inset-0 rounded-[3rem] border-none shadow-soft-xl bg-slate-900 backface-hidden cursor-pointer overflow-hidden p-1"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <div className="h-full flex flex-col items-center justify-center p-10 text-center space-y-6 bg-slate-900 rounded-[2.8rem]">
              <div className="text-[10px] font-black text-primary uppercase tracking-[0.5em] italic">The Insight</div>
              <p className="text-xl font-medium text-white leading-relaxed italic">
                {currentCard.back}
              </p>
              <div className="flex items-center gap-4 pt-4">
                 <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
                 <div className="w-1.5 h-1.5 rounded-full bg-white/40" />
                 <div className="w-1.5 h-1.5 rounded-full bg-white/20" />
              </div>
            </div>
             <Brain size={120} className="absolute -bottom-10 -left-10 text-white/5 rotate-12" />
          </Card>
        </motion.div>
      </div>

      <div className="flex items-center justify-between px-2 pt-4">
        <Button 
          variant="outline" 
          onClick={prevCard}
          className="rounded-2xl h-14 w-14 p-0 border-border/50 text-muted-foreground hover:text-primary hover:border-primary hover:bg-primary/5 transition-all"
        >
          <ChevronLeft size={24} />
        </Button>
        
        <div className="flex-1 px-8">
           <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
              />
           </div>
        </div>

        <Button 
          variant="outline" 
          onClick={nextCard}
          className="rounded-2xl h-14 w-14 p-0 border-border/50 text-muted-foreground hover:text-primary hover:border-primary hover:bg-primary/5 transition-all"
        >
          <ChevronRight size={24} />
        </Button>
      </div>
    </div>
  );
}
