import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, getDocs, where, limit } from 'firebase/firestore';
import { Flashcard as FlashcardType, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { DEFAULT_NOTES } from '../lib/default-notes';
import { persistence } from '../lib/persistence';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, RotateCw, Plus, ChevronLeft, ChevronRight, Target, Brain, X, Rocket, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import Logo from './Logo';

export default function Flashcards() {
  const isAdminUser = auth.currentUser?.email === 'youjialiu2009@gmail.com';
  const [modelSelection, setModelSelection] = useState<string>(() => {
    try {
      return localStorage.getItem('admin_model_selection') || 'standard';
    } catch (_) {
      return 'standard';
    }
  });

  const handleModelChange = (val: string) => {
    setModelSelection(val);
    try {
      localStorage.setItem('admin_model_selection', val);
    } catch (_) {}
    let name = val;
    if (val === 'standard') name = 'Gemini';
    else if (val.startsWith('backup_')) name = 'Backup ' + val.split('_')[1];
    else if (val === 'gemma-4-31b') name = 'Gemma-4-31b';
    else if (val === 'nemotron') name = 'Nemotron';
    else if (val === 'nemotron-2') name = 'Nemotron 2';
    else if (val === 'gpt-oss') name = 'GPT-OSS';
    toast.success(`Active model routed to: ${name}`);
  };

  const [cards, setCards] = useState<FlashcardType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);

  const getReviewingLabel = () => {
    if (selectedPeriods.length === 0) {
      return "Reviewing All Periods";
    }
    const sorted = [...selectedPeriods].sort((a, b) => parseInt(a) - parseInt(b));
    if (sorted.length === 1) {
      return `Reviewing Period ${sorted[0]}`;
    }
    if (sorted.length === 2) {
      return `Reviewing Period ${sorted[0]} + ${sorted[1]}`;
    }
    return `Reviewing Period ${sorted.slice(0, -1).join(', ')} + ${sorted[sorted.length - 1]}`;
  };

  // Advanced Caching & Dynamic Progress states
  const [cachedCards, setCachedCards] = useState<FlashcardType[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingPhase, setLoadingPhase] = useState("Initializing deck construction...");

  useEffect(() => {
    // Starting fresh - flashcards are completely session-based and reliant on AI generation
    setCards([]);
  }, []);

  // Emulate loading progress bar for flashcard generation
  useEffect(() => {
    let timer: any;
    if (loading) {
      setLoadingProgress(0);
      setLoadingPhase("Analyzing AP US History curriculums...");
      
      const phases = [
        { max: 20, msg: "Establishing secure Gemini neural link...", speed: 50 },
        { max: 45, msg: "Retrieving high-density historical summaries...", speed: 90 },
        { max: 70, msg: "Condensing thesis arguments into questions...", speed: 110 },
        { max: 90, msg: "Formulating core conceptual card reviews...", speed: 140 },
        { max: 98, msg: "Assembling custom flashcard deck matrix...", speed: 300 }
      ];

      let currentIdx = 0;
      const intervalF = () => {
        setLoadingProgress(p => {
          if (p >= 98) return 98;
          const currentPhase = phases[currentIdx];
          if (currentPhase && p >= currentPhase.max && currentIdx < phases.length - 1) {
            currentIdx++;
            setLoadingPhase(phases[currentIdx].msg);
          }
          return p + 1;
        });
        const currentSpeed = phases[currentIdx]?.speed || 100;
        timer = setTimeout(intervalF, currentSpeed);
      };
      timer = setTimeout(intervalF, 40);
    } else {
      setLoadingProgress(100);
    }
    return () => clearTimeout(timer);
  }, [loading]);

  const prefetchNextCards = async (current: FlashcardType[], periods: string[]) => {
    if (isPrefetching || !auth.currentUser) return;
    setIsPrefetching(true);
    try {
      console.log("[Background Prefetch] Preloading the next batch of 5 unique flashcards...");
      let noteContent = "";
      const activeUnitsStr = periods.map(String);
      const filteredDefaultNotes = activeUnitsStr.length === 0 
        ? DEFAULT_NOTES 
        : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
      
      noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
      const excludeFronts = current.map(c => c.front);

      const newCardsRaw = await aiService.generateFlashcards(noteContent, 5, excludeFronts, isAdminUser ? modelSelection : undefined);
      if (newCardsRaw && newCardsRaw.length > 0) {
        const addedSessionCards: FlashcardType[] = newCardsRaw.map((card, idx) => ({
          id: `card-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
          front: card.front || '',
          back: card.back || '',
          unit: card.unit || '1',
          category: card.category || 'Other',
          userId: auth.currentUser!.uid,
          createdAt: new Date()
        }));
        setCachedCards(addedSessionCards);
        console.log(`[Background Prefetch] Successfully preloaded ${addedSessionCards.length} unique flashcards.`);
      }
    } catch (err) {
      console.warn("[Background Prefetch] Flashcard preloading failed silently:", err);
    } finally {
      setIsPrefetching(false);
    }
  };

  const addMoreCards = async () => {
    if (appending) return;
    setAppending(true);

    // If still prefetching, allow up to 5 seconds to solve
    if (isPrefetching && cachedCards.length === 0) {
      let checkCount = 0;
      while (cachedCards.length === 0 && checkCount < 10) {
        await new Promise(resolve => setTimeout(resolve, 500));
        checkCount++;
      }
    }

    if (cachedCards.length > 0) {
      const addedCount = cachedCards.length;
      const combined = [...cards, ...cachedCards];
      setCards(combined);
      setCachedCards([]);
      setAppending(false);
      toast.success(`Loaded ${addedCount} additional flashcards instantly from high-speed cache!`, {
        description: `Cards ${combined.length - addedCount + 1} to ${combined.length} are ready.`
      });

      // Prefetch another custom batch of 5 in the background
      prefetchNextCards(combined, selectedPeriods);
    } else {
      // Offline or live generation fallback
      try {
        toast.info("Cache is warming up... Generating 5 new unique flashcards live.");
        let noteContent = "";
        const activeUnitsStr = selectedPeriods.map(String);
        const filteredDefaultNotes = activeUnitsStr.length === 0 
          ? DEFAULT_NOTES 
          : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
        
        noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
        const excludeFronts = cards.map(c => c.front);

        const newCardsRaw = await aiService.generateFlashcards(noteContent, 5, excludeFronts, isAdminUser ? modelSelection : undefined);
        if (newCardsRaw && newCardsRaw.length > 0) {
          const addedSessionCards: FlashcardType[] = newCardsRaw.map((card, idx) => ({
            id: `card-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
            front: card.front || '',
            back: card.back || '',
            unit: card.unit || '1',
            category: card.category || 'Other',
            userId: auth.currentUser!.uid,
            createdAt: new Date()
          }));
          const combined = [...cards, ...addedSessionCards];
          setCards(combined);
          toast.success(`Synthesized ${addedSessionCards.length} new unique flashcards.`);
          prefetchNextCards(combined, selectedPeriods);
        } else {
          throw new Error("No additional flashcards were generated.");
        }
      } catch (err: any) {
        console.error("Additional flashcard generation failed:", err);
        toast.error("Failed to generate additional flashcards. Please retry.");
      } finally {
        setAppending(false);
      }
    }
  };

  const generateCards = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setCachedCards([]); // Clear stale cache
    try {
      let noteContent = "";

      // Try reading user added notes from firestore database
      try {
        const notesRef = collection(db, 'notes');
        const queryUnits = Array.from(new Set(selectedPeriods.flatMap(p => [p, parseInt(p, 10)]))).filter(Boolean);
        const q = selectedPeriods.length === 0
          ? query(notesRef, limit(20))
          : query(notesRef, where('unit', 'in', queryUnits), limit(20));
        
        const snapshot = await getDocs(q);
        if (snapshot && !snapshot.empty) {
          noteContent = snapshot.docs.map(d => d.data().content).join("\n\n---\n\n");
        }
      } catch (dbErr) {
        console.warn("Could not query Firestore notes for flashcards, falling back to built-in APUSH master set:", dbErr);
      }

      // If db returned no data, fallback to beautiful built-in summaries of targeted periods
      if (!noteContent) {
        console.log("Using built-in master notes set to generate flashcards...");
        const activeUnitsStr = selectedPeriods.map(String);
        const filteredDefaultNotes = activeUnitsStr.length === 0 
          ? DEFAULT_NOTES 
          : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
        
        noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
        toast.info("Using built-in APUSH master-study summaries to dynamically construct flashcards.", { duration: 4000 });
      }

      // Query AI to build 5 flashcards initially
      const newRawCards = await aiService.generateFlashcards(noteContent, 5, [], isAdminUser ? modelSelection : undefined);
      if (!newRawCards || newRawCards.length === 0) {
        throw new Error("No flashcards were generated by the AI model.");
      }
      
      const sessionCards: FlashcardType[] = newRawCards.map((card, idx) => ({
        id: `card-${Date.now()}-${idx}`,
        front: card.front || '',
        back: card.back || '',
        unit: card.unit || '1',
        category: card.category || 'Other',
        userId: auth.currentUser!.uid,
        createdAt: new Date()
      }));

      setCards(sessionCards);
      setCurrentIndex(0);
      setIsFlipped(false);
      toast.success(`Synthesized ${sessionCards.length} practice cards from collective intelligence.`);

      // Trigger prefetching of next batch in background immediately
      prefetchNextCards(sessionCards, selectedPeriods);
    } catch (e: any) {
      console.error("AI Generation/Firestore Error:", e);
      let userMsg = "Oops! We couldn't generate flashcards due to an error.";
      if (e.message) {
        try {
          const parsed = JSON.parse(e.message);
          if (parsed && parsed.error) {
            userMsg = `Database Error: ${parsed.error}`;
          }
        } catch (_) {
          userMsg = e.message;
        }
      }
      toast.error(userMsg);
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
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-10 px-6 max-w-md mx-auto text-center">
        <motion.div 
          animate={{ scale: [1, 1.05, 1], rotate: [0, -5, 5, 0] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="relative"
        >
          <div className="w-24 h-24 rounded-[2.5rem] bg-rose-500/10 flex items-center justify-center text-rose-600 shadow-inner">
            <Brain size={40} className="text-rose-500" />
          </div>
          <motion.div 
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute -top-3 -right-3 text-rose-500"
          >
            <Rocket size={24} />
          </motion.div>
        </motion.div>
        
        <div className="space-y-6 w-full">
          <div className="space-y-2">
            <h3 className="text-base font-bold tracking-tight text-foreground">{loadingPhase}</h3>
            <p className="text-[10px] font-black uppercase tracking-widest text-rose-600 bg-rose-500/10 border-2 border-rose-500/10 px-4 py-1 rounded-full w-fit mx-auto">
              Synthesizing historical deck points
            </p>
          </div>

          <div className="space-y-2 w-full">
            <div className="h-4 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden p-0.5 shadow-inner border border-border">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${loadingProgress}%` }}
                transition={{ duration: 0.3 }}
                className="h-full bg-rose-500 rounded-full relative shadow-[0_0_12px_rgba(244,63,94,0.3)]"
              >
                <div className="absolute inset-0 bg-[linear-gradient(45deg,rgba(255,255,255,0.15)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.15)_50%,rgba(255,255,255,0.15)_75%,transparent_75%,transparent)] bg-[length:1rem_1rem] animate-pulse" />
              </motion.div>
            </div>
            <div className="flex justify-between text-[10px] font-black text-muted-foreground uppercase tracking-wider px-1">
              <span>Generating...</span>
              <span>{loadingProgress}%</span>
            </div>
          </div>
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
            {isAdminUser && (
              <div className="space-y-4 p-5 rounded-2xl border-4 border-dashed border-primary/20 bg-primary/5 animate-in fade-in zoom-in-95 duration-500 mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-primary animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-foreground">Admin AI Model Routing Settings</span>
                </div>
                <div className="relative">
                  <select
                    value={modelSelection}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full bg-muted dark:bg-slate-800 text-foreground text-xs font-bold uppercase py-2.5 px-3 pr-10 rounded-xl border-2 border-border focus:border-primary/50 outline-none appearance-none cursor-pointer transition-all"
                  >
                    {[
                      { id: 'standard', label: 'Gemini (Primary)' },
                      { id: 'backup_1', label: 'Backup 1' },
                      { id: 'backup_2', label: 'Backup 2' },
                      { id: 'backup_3', label: 'Backup 3' },
                      { id: 'backup_4', label: 'Backup 4' },
                      { id: 'gemma-4-31b', label: 'Gemma-4-31b' },
                      { id: 'gpt-oss', label: 'GPT-OSS' }
                    ].map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-card text-foreground">
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground">
                    <ChevronDown size={14} />
                  </div>
                </div>
              </div>
            )}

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
      <header className="flex items-start justify-between border-b-2 border-border dark:border-border/50 pb-8 px-2 gap-4 relative overflow-hidden">
        {/* Decorative ambient glow background */}
        <div className="absolute top-0 left-12 w-32 h-32 bg-primary/5 rounded-full blur-2xl pointer-events-none" />
        
        {/* Subtle decorative dot pattern graphic inside the empty space */}
        <div className="absolute right-28 top-1/2 -translate-y-1/2 w-28 h-10 opacity-35 pointer-events-none hidden md:block">
          <svg className="w-full h-full text-primary/25" fill="currentColor">
            <pattern id="dot-pattern-flash" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.5" />
            </pattern>
            <rect width="100%" height="100%" fill="url(#dot-pattern-flash)" />
          </svg>
        </div>

        <div className="space-y-3 relative z-10">
          {/* Selected Period indicator */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground/80 font-mono bg-muted px-2.5 py-1 rounded-md border border-border">
              {getReviewingLabel()}
            </span>
            <div className="flex gap-1 ml-1 self-center justify-center">
              <span className="w-1.5 h-1.5 rounded-full bg-primary/20" />
              <span className="w-1.5 h-1.5 rounded-full bg-primary/45 animate-pulse" />
            </div>
          </div>
          
          <h2 className="text-4xl font-black text-primary tracking-tighter leading-none italic whitespace-nowrap">
            Flashcards {currentIndex + 1} <span className="text-slate-300 dark:text-zinc-700">/</span> {cards.length}
          </h2>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0 relative z-10">
          <Button
            variant="outline"
            onClick={() => {
              setCards([]);
              toast.info("Flashcards session exited.");
            }}
            className="h-10 px-4 rounded-xl text-xs font-bold border-2 border-primary/20 text-primary hover:bg-primary/5 gap-2 transition-all active:scale-95 flex items-center"
          >
            <X size={14} /> Exit
          </Button>
          <button 
             onClick={addMoreCards}
             disabled={appending}
             title="Add 5 unique cards"
             className="w-10 h-10 rounded-xl bg-primary/5 hover:bg-primary/10 border-2 border-primary/10 flex items-center justify-center text-primary transition-all active:scale-90 disabled:opacity-50 shrink-0"
          >
             {appending ? <RotateCw className="animate-spin" size={16} /> : <Plus size={16} />}
          </button>
        </div>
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
              <h3 className="text-2xl font-bold text-foreground leading-[1.1] tracking-tight">
                {currentCard.front ? currentCard.front.replace(/^["'“‘”’`]+|["'“‘”’`]+$/g, '').trim() : ''}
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
              <p className="text-lg font-bold text-black leading-relaxed tracking-normal">
                {currentCard.back ? currentCard.back.replace(/^["'“‘”’`]+|["'“‘”’`]+$/g, '').trim() : ''}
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
