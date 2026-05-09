import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, getDocs, where } from 'firebase/firestore';
import { Flashcard as FlashcardType, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Brain, RotateCw, Sparkles, Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Badge } from '@/components/ui/badge';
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
      let snapshot;
      try {
        const q = selectedPeriod === 'all'
          ? notesRef
          : query(notesRef, where('unit', '==', selectedPeriod));
        snapshot = await getDocs(q);
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'notes');
        return;
      }
      const noteContent = snapshot.docs.map(d => d.data().content).join("\n\n");
      
      const newCards = await aiService.generateFlashcards(noteContent || "APUSH Key Concepts Regions and Eras");
      
      const flashcardsPath = `users/${auth.currentUser.uid}/flashcards`;
      for (const card of newCards) {
        try {
          await addDoc(collection(db, flashcardsPath), {
            ...card,
            userId: auth.currentUser.uid,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, flashcardsPath);
        }
      }
      toast.success(`Generated ${newCards.length} flashcards!`);
    } catch (e) {
      if (e instanceof Error && e.message.includes('OperationType')) return;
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
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-4">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div>
        <p className="text-slate-500 font-medium">Creating flashcards from your notes...</p>
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="space-y-6">
        <header className="pb-2 border-b border-slate-100 dark:border-zinc-800">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Study Cards</h2>
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Master the timeline</p>
        </header>

        <Card className="rounded-[2.5rem] border-none shadow-xl bg-primary text-white p-8 space-y-6 overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-500">
             <Brain size={120} />
          </div>
          <div className="relative z-10 text-center space-y-4">
            <div className="flex justify-center">
              <div className="p-4 bg-white/20 rounded-full animate-bounce">
                <Sparkles size={32} className="text-white" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black italic tracking-tight uppercase">Build a Deck</h3>
              <p className="text-primary-foreground/80 text-[10px] font-bold uppercase tracking-widest">
                Pick a unit to generate cards
              </p>
            </div>
            
            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                onClick={() => setSelectedPeriod('all')}
                className={cn(
                  "py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                  selectedPeriod === 'all' ? "bg-white text-primary border-white" : "bg-white/10 text-white/60 border-white/10 hover:bg-white/20"
                )}
               >
                All Eras
              </button>
              {APUSH_UNITS.slice(0, 8).map(unit => (
                <button
                  key={unit.id}
                  onClick={() => setSelectedPeriod(unit.id)}
                  className={cn(
                    "py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                    selectedPeriod === unit.id ? "bg-white text-primary border-white" : "bg-white/10 text-white/60 border-white/10 hover:bg-white/20"
                  )}
                >
                  Unit {unit.id}
                </button>
              ))}
            </div>
          </div>
          <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Button 
              onClick={generateCards} 
              variant="secondary"
              className="w-full h-16 rounded-2xl text-xl font-black uppercase italic shadow-2xl bg-white text-primary hover:bg-slate-50 border-none transition-all"
            >
              Generate Deck
            </Button>
          </motion.div>
        </Card>
      </div>
    );
  }

  const currentCard = cards[currentIndex];

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Your Cards</h2>
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">{currentIndex + 1} / {cards.length} Mastery Progress</p>
        </div>
        <Button size="icon" variant="ghost" onClick={generateCards} className="text-primary hover:bg-primary/10 rounded-full h-12 w-12 transition-all">
           <Sparkles size={24} />
        </Button>
      </header>

      <div className="perspective-1000 h-[400px] relative">
        <motion.div
          className="w-full h-full relative"
          initial={false}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ duration: 0.5, type: 'spring', stiffness: 260, damping: 20 }}
          style={{ transformStyle: 'preserve-3d' }}
          onClick={() => setIsFlipped(!isFlipped)}
        >
          {/* Front */}
          <Card className="absolute inset-0 rounded-[2.5rem] border-none shadow-2xl bg-white backface-hidden cursor-pointer">
            <CardContent className="h-full flex flex-col items-center justify-center p-10 text-center space-y-6">
              <Badge variant="secondary" className="bg-primary/10 text-primary border-none rounded-full px-3 py-1 font-bold italic">
                Unit {currentCard.unit} • {currentCard.category}
              </Badge>
              <h3 className="text-2xl font-bold text-slate-800 leading-tight italic">
                {currentCard.front}
              </h3>
              <div className="flex items-center text-slate-300 text-xs font-bold uppercase tracking-widest pt-4">
                <RotateCw size={14} className="mr-2" />
                Tap to flip
              </div>
            </CardContent>
          </Card>

          {/* Back */}
          <Card 
            className="absolute inset-0 rounded-[2.5rem] border-none shadow-2xl bg-slate-900 backface-hidden cursor-pointer"
            style={{ transform: 'rotateY(180deg)' }}
          >
            <CardContent className="h-full flex flex-col items-center justify-center p-10 text-center space-y-4">
              <p className="text-xl font-medium text-white leading-relaxed italic">
                {currentCard.back}
              </p>
              <div className="text-slate-500 text-xs font-bold uppercase tracking-widest pt-4">
                Keep practicing!
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="flex items-center justify-between pt-4">
        <Button 
          variant="outline" 
          onClick={prevCard}
          className="rounded-2xl h-12 w-12 p-0 border-slate-200 text-slate-400 hover:text-primary hover:border-primary hover:bg-primary/5 transition-all"
        >
          <ChevronLeft size={24} />
        </Button>
        <div className="flex items-center space-x-2">
            {cards.slice(0, 5).map((_, i) => (
                <div key={i} className={cn(
                    "h-1.5 rounded-full transition-all duration-300",
                    currentIndex % 5 === i ? "bg-primary w-6" : "bg-slate-200 w-1.5"
                )} />
            ))}
        </div>
        <Button 
          variant="outline" 
          onClick={nextCard}
          className="rounded-2xl h-12 w-12 p-0 border-slate-200 text-slate-400 hover:text-primary hover:border-primary hover:bg-primary/5 transition-all"
        >
          <ChevronRight size={24} />
        </Button>
      </div>
    </div>
  );
}
