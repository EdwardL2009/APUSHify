import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, addDoc, serverTimestamp, updateDoc, doc, increment, getDocs, where, limit } from 'firebase/firestore';
import { Question, APUSH_UNITS, UserProfile } from '../types';
import { aiService } from '../lib/ai-services';
import { DEFAULT_NOTES } from '../lib/default-notes';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ClipboardCheck, CheckCircle2, XCircle, ChevronRight, RotateCw, Target, Sparkles, Brain, Rocket, FileText, X, Plus, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import Logo from './Logo';

export default function MCQ({ userProfile }: { userProfile?: UserProfile | null }) {
  const isAdminUser = auth.currentUser?.email === 'youjialiu2009@gmail.com' || userProfile?.email === 'youjialiu2009@gmail.com';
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

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [detailedExplanation, setDetailedExplanation] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);

  // Advanced Caching & Dynamic Progress states
  const [cachedQuestions, setCachedQuestions] = useState<Question[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingPhase, setLoadingPhase] = useState("Initializing neural connection...");

  // Control loading progress emulation for premium UX feel
  useEffect(() => {
    let timer: any;
    if (loading) {
      setLoadingProgress(0);
      setLoadingPhase("Analyzing AP US History curriculums...");
      
      const phases = [
        { max: 25, msg: "Establishing secure Gemini neural link...", speed: 60 },
        { max: 50, msg: "Retrieving high-density historical summaries...", speed: 100 },
        { max: 75, msg: "Synthesizing master-level concept nodes...", speed: 120 },
        { max: 92, msg: "Structuring multiple-choice distractor variables...", speed: 150 },
        { max: 98, msg: "Polishing correct answers & context analysis...", speed: 300 }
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

  const prefetchNextQuestions = async (current: Question[], periods: string[]) => {
    if (isPrefetching || !auth.currentUser) return;
    setIsPrefetching(true);
    try {
      console.log("[Background Prefetch] Priming the next 5 unique practice questions...");
      let noteContent = "";
      const activeUnitsStr = periods.map(String);
      const filteredDefaultNotes = activeUnitsStr.length === 0 
        ? DEFAULT_NOTES 
        : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
      
      noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
      const excludeTexts = current.map(q => q.text);

      const moreQuestions = await aiService.generateQuestions(noteContent, 5, excludeTexts, isAdminUser ? modelSelection : undefined);
      if (moreQuestions && moreQuestions.length > 0) {
        setCachedQuestions(moreQuestions);
        console.log(`[Background Prefetch] Successfully primed and cached ${moreQuestions.length} unique questions.`);
      }
    } catch (err) {
      console.warn("[Background Prefetch] Preloading failed silently:", err);
    } finally {
      setIsPrefetching(false);
    }
  };

  const addMoreQuestions = async () => {
    if (appending) return;
    setAppending(true);

    // If still in the middle of prefetching in background, give it up to 5 seconds to finish
    if (isPrefetching && cachedQuestions.length === 0) {
      let checkCount = 0;
      while (cachedQuestions.length === 0 && checkCount < 10) {
        await new Promise(resolve => setTimeout(resolve, 500));
        checkCount++;
      }
    }

    if (cachedQuestions.length > 0) {
      const addedCount = cachedQuestions.length;
      const combined = [...questions, ...cachedQuestions];
      setQuestions(combined);
      setCachedQuestions([]);
      setAppending(false);
      toast.success(`Loaded ${addedCount} additional practice drills instantly from high-speed cache!`, {
        description: `Questions ${combined.length - addedCount + 1} to ${combined.length} are ready.`
      });
      
      // Prefetch another custom batch of 5 in the background
      prefetchNextQuestions(combined, selectedPeriods);
    } else {
      // Direct live loading as fallback
      try {
        toast.info("Cache is warming up... Generating 5 new unique questions live.");
        let noteContent = "";
        const activeUnitsStr = selectedPeriods.map(String);
        const filteredDefaultNotes = activeUnitsStr.length === 0 
          ? DEFAULT_NOTES 
          : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
        
        noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
        const excludeTexts = questions.map(q => q.text);

        const moreQuestions = await aiService.generateQuestions(noteContent, 5, excludeTexts, isAdminUser ? modelSelection : undefined);
        if (moreQuestions && moreQuestions.length > 0) {
          const combined = [...questions, ...moreQuestions];
          setQuestions(combined);
          toast.success(`Synthesized ${moreQuestions.length} new unique questions.`);
          prefetchNextQuestions(combined, selectedPeriods);
        } else {
          throw new Error("No additional questions were generated.");
        }
      } catch (err: any) {
        console.error("Additional generation failed:", err);
        toast.error("Failed to generate additional questions. Please retry.");
      } finally {
        setAppending(false);
      }
    }
  };

  const generateQuiz = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setCachedQuestions([]); // Clear stale cache
    try {
      let noteContent = "";

      // Attempt to retreive user-contributed notes from Cloud Firestore database
      try {
        const queryUnits = Array.from(new Set(selectedPeriods.flatMap(p => [p, parseInt(p, 10)]))).filter(Boolean);
        const q = selectedPeriods.length === 0 
          ? query(collection(db, 'notes'), limit(20))
          : query(collection(db, 'notes'), where('unit', 'in', queryUnits), limit(20));
        
        const snapshot = await getDocs(q);
        if (snapshot && !snapshot.empty) {
          noteContent = snapshot.docs.map(d => d.data().content).join("\n\n---\n\n");
        }
      } catch (dbErr) {
        console.warn("Could not query Firestore notes, defaulting to premium premium built-in APUSH summaries...", dbErr);
      }

      // If Firestore database is empty or queries failed (e.g. sandbox permissions/offline), fallback to high-density built-in sets safely
      if (!noteContent) {
        console.log("Using master study guide fallback set to compile questions...");
        const activeUnitsStr = selectedPeriods.map(String);
        const filteredDefaultNotes = activeUnitsStr.length === 0 
          ? DEFAULT_NOTES 
          : DEFAULT_NOTES.filter(n => activeUnitsStr.includes(String(n.unit)));
        
        noteContent = filteredDefaultNotes.map(n => n.content).join("\n\n---\n\n");
        toast.info("Using built-in APUSH master-study summaries to dynamically construct practice drills.", { duration: 4000 });
      }

      const genQuestions = await aiService.generateQuestions(noteContent, 5, [], isAdminUser ? modelSelection : undefined);
      if (!genQuestions || genQuestions.length === 0) {
        throw new Error("No questions were generated by the AI model.");
      }
      setQuestions(genQuestions);
      setCurrentIndex(0);
      setScore(0);
      setSelectedOption(null);
      setIsAnswered(false);
      toast.success(`Synthesized ${genQuestions.length} practice drills from collective intelligence.`);

      // Trigger high-speed background prefetching of next questions immediately
      prefetchNextQuestions(genQuestions, selectedPeriods);
    } catch (e: any) {
      console.error("AI Generation/Firestore Error:", e);
      let userMsg = "Oops! We couldn't get the quiz ready due to an error.";
      if (e.message) {
        try {
          // If handleFirestoreError raised it as stringified JSON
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

  const handleAnswer = async (index: number) => {
    if (isAnswered || !auth.currentUser) return;
    setSelectedOption(index);
    setIsAnswered(true);
    const isCorrect = index === questions[currentIndex].correctAnswer;
    if (isCorrect) {
       setScore(s => s + 1);
       toast.success("Correct! Excellent understanding.", { icon: <Sparkles className="text-emerald-500" /> });
    } else {
       toast.error("Not quite! But you're learning!");
    }

    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      const question = questions[currentIndex];
      const logsPath = `users/${auth.currentUser.uid}/logs`;
      
      await addDoc(collection(db, logsPath), {
        userId: auth.currentUser.uid,
        isCorrect,
        unit: question.unit,
        category: question.category,
        timestamp: serverTimestamp()
      });

      // Calculate unit progress ONLY over the last 30 questions to allow score recovery back to 100%
      let newUnitCorrect = isCorrect ? 1 : 0;
      let newUnitTotal = 1;
      let updatedHistory = [isCorrect];

      if (userProfile?.stats?.unitsProgress) {
        const unitIdStr = String(question.unit);
        const existingProgress = userProfile.stats.unitsProgress[unitIdStr] || { correct: 0, total: 0, history: [] };
        const currentHistory = [...(existingProgress.history || [])];
        currentHistory.push(isCorrect);
        updatedHistory = currentHistory.slice(-30); // over the last 30 questions only
        newUnitCorrect = updatedHistory.filter(Boolean).length;
        newUnitTotal = updatedHistory.length;
      }

      await updateDoc(userRef, {
        'stats.totalQuestions': increment(1),
        'stats.correctQuestions': increment(isCorrect ? 1 : 0),
        [`stats.unitsProgress.${question.unit}`]: {
          correct: newUnitCorrect,
          total: newUnitTotal,
          history: updatedHistory
        },
        [`stats.categoriesProgress.${question.category.replace(/ /g, '_')}.total`]: increment(1),
        [`stats.categoriesProgress.${question.category.replace(/ /g, '_')}.correct`]: increment(isCorrect ? 1 : 0),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      setDetailedExplanation(null);
    } else {
      const finalScore = Math.round((score / questions.length) * 100);
      setQuestions([]);
      toast.success("Review Complete!", {
        description: `You finished with ${finalScore}% accuracy. Excellent progress.`,
      });
    }
  };

  const handleDeepDive = async () => {
    if (!questions[currentIndex] || selectedOption === null) return;
    setExplaining(true);
    try {
      const detail = await aiService.getDetailedExplanation(
        questions[currentIndex].text,
        questions[currentIndex].options[questions[currentIndex].correctAnswer],
        questions[currentIndex].options[selectedOption],
        questions[currentIndex].explanation,
        isAdminUser ? modelSelection : undefined
      );
      setDetailedExplanation(detail);
    } catch (e) {
      toast.error("Detailed analysis offline");
    } finally {
      setExplaining(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-10 px-6 max-w-md mx-auto text-center">
        <motion.div 
          animate={{ scale: [1, 1.05, 1], rotate: [0, -5, 5, 0] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="relative"
        >
          <div className="w-24 h-24 rounded-[2.5rem] bg-emerald-500/10 flex items-center justify-center text-emerald-600 shadow-inner">
            <ClipboardCheck size={40} className="text-emerald-500" />
          </div>
          <motion.div 
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="absolute -top-3 -right-3 text-emerald-600"
          >
            <Rocket size={24} />
          </motion.div>
        </motion.div>
        
        <div className="space-y-6 w-full">
          <div className="space-y-2">
            <h3 className="text-base font-bold tracking-tight text-foreground">{loadingPhase}</h3>
            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-500/10 border-2 border-emerald-500/10 px-4 py-1 rounded-full w-fit mx-auto">
              Analyzing historical concept sets
            </p>
          </div>

          <div className="space-y-2 w-full">
            <div className="h-4 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden p-0.5 shadow-inner border border-border">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${loadingProgress}%` }}
                transition={{ duration: 0.3 }}
                className="h-full bg-emerald-500 rounded-full relative shadow-[0_0_12px_rgba(16,185,129,0.3)]"
              >
                <div className="absolute inset-0 bg-[linear-gradient(45deg,rgba(255,255,255,0.15)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.15)_50%,rgba(255,255,255,0.15)_75%,transparent_75%,transparent)] bg-[length:1rem_1rem] animate-pulse" />
              </motion.div>
            </div>
            <div className="flex justify-between text-[10px] font-black text-muted-foreground uppercase tracking-wider px-1">
              <span>Synthesizing...</span>
              <span>{loadingProgress}%</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="space-y-12 py-8 animate-in fade-in slide-in-from-bottom-2 duration-700 px-2">
        <header className="space-y-2 px-2">
          <h2 className="text-5xl font-black text-primary tracking-tighter">Practice Drills</h2>
          <p className="text-[11px] text-muted-foreground font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 px-4 py-1 rounded-full w-fit">Evaluate your understanding</p>
        </header>

        <Card className="rounded-[2.5rem] border-4 border-border dark:border-border/50 p-12 bg-white dark:bg-card space-y-12 relative overflow-hidden shadow-2xl">
          <div className="relative z-10 space-y-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 shadow-inner">
                <Target size={24} />
              </div>
              <h4 className="text-sm font-black uppercase tracking-widest text-foreground">Select Difficulty Area</h4>
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => setSelectedPeriods([])}
                className={cn(
                  "w-full h-12 rounded-[1rem] text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-4",
                  selectedPeriods.length === 0 
                    ? "bg-emerald-500 border-emerald-500 text-white shadow-[0_3px_0_#059669] active:translate-y-1 active:shadow-none" 
                    : "bg-slate-50 dark:bg-zinc-800/50 text-slate-400 border-slate-100 dark:border-zinc-800 hover:border-emerald-500/20 active:scale-95"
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
                        ? "bg-emerald-500 border-emerald-500 text-white shadow-[0_3px_0_#059669] active:translate-y-1 active:shadow-none" 
                        : "bg-muted dark:bg-card text-muted-foreground border-border dark:border-border/50 hover:border-emerald-500/20 active:scale-95"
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
              <div className="space-y-4 p-5 rounded-2xl border-4 border-dashed border-emerald-500/20 bg-emerald-500/5 animate-in fade-in zoom-in-95 duration-500 mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-wider text-foreground">Admin AI Model Routing Settings</span>
                </div>
                <div className="relative">
                  <select
                    value={modelSelection}
                    onChange={(e) => handleModelChange(e.target.value)}
                    className="w-full bg-muted dark:bg-slate-800 text-foreground text-xs font-bold uppercase py-2.5 px-3 pr-10 rounded-xl border-2 border-border focus:border-emerald-500/50 outline-none appearance-none cursor-pointer transition-all"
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
              onClick={generateQuiz} 
              className="w-full h-14 sm:h-16 rounded-2xl text-[10px] sm:text-xs font-black uppercase tracking-normal bg-emerald-500 text-white hover:bg-emerald-600 transition-all flex items-center justify-center gap-2 px-4 shadow-[0_5px_0_#059669] active:translate-y-1 active:shadow-none overflow-hidden"
            >
              Start Review <ChevronRight size={18} />
            </Button>
          </div>
          
          <div className="absolute -bottom-10 -right-10 opacity-5 grayscale pointer-events-none">
            <Logo size="xl" showText={false} />
          </div>
        </Card>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  return (
    <div className="space-y-10 pb-12 py-8 px-2 animate-in fade-in duration-700">
      <header className="flex items-start justify-between px-2 gap-4">
        <div className="space-y-2">
          <h2 className="text-4xl font-black text-primary tracking-tighter leading-none italic whitespace-nowrap">Question {currentIndex + 1} <span className="text-slate-300 dark:text-zinc-700">/</span> {questions.length}</h2>
          <div>
            <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 whitespace-nowrap">
              {score} Correct
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={() => {
              setQuestions([]);
              toast.info("Practice drill exited.");
            }}
            className="h-10 px-4 rounded-xl text-xs font-bold border-2 border-primary/20 text-primary hover:bg-primary/5 gap-2 transition-all active:scale-95 flex items-center"
          >
            <X size={14} /> Exit
          </Button>
          <button 
            onClick={addMoreQuestions}
            disabled={appending}
            title="Add 5 unique questions to this session"
            className="w-10 h-10 rounded-xl bg-emerald-500/5 hover:bg-emerald-500/10 border-2 border-emerald-500/10 flex items-center justify-center text-emerald-600 transition-all active:scale-90 disabled:opacity-50 shrink-0"
          >
            {appending ? <RotateCw className="animate-spin" size={16} /> : <Plus size={16} />}
          </button>
        </div>
      </header>

      <div className="px-2">
        <div className="h-4 w-full bg-muted dark:bg-card rounded-full overflow-hidden p-1 shadow-inner ring-1 ring-border">
           <motion.div 
             initial={{ width: 0 }}
             animate={{ width: `${progress}%` }}
             className="h-full bg-emerald-500 rounded-full shadow-[0_0_15px_rgba(16,185,129,0.5)]"
           />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          className="space-y-12"
        >
          <div className="space-y-8 px-2">
            <div className="flex items-center gap-4">
              <span className="text-[10px] font-black uppercase tracking-widest text-primary border-2 border-primary/20 px-4 py-1.5 rounded-full bg-primary/5 shadow-inner">
                Unit {currentQ.unit}
              </span>
              <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60 italic">
                {currentQ.category}
              </span>
            </div>
            <h3 className="text-xl font-bold leading-[1.2] text-foreground tracking-tight">
              {currentQ.text}
            </h3>
          </div>

          <div className="space-y-6 px-1">
            {currentQ.options.map((option, idx) => {
              const isCorrect = idx === currentQ.correctAnswer;
              const isSelected = selectedOption === idx;
              
              return (
                <button
                  key={idx}
                  disabled={isAnswered}
                  onClick={() => handleAnswer(idx)}
                  className={cn(
                    "w-full p-10 rounded-[2.5rem] text-left text-sm transition-all duration-300 border-4 flex items-center justify-between group relative overflow-hidden",
                    !isAnswered && "bg-white dark:bg-card border-border dark:border-border/50 hover:border-emerald-500/20 active:scale-95 shadow-xl",
                    isAnswered && isCorrect && "border-emerald-500 bg-emerald-500/5 text-emerald-700 font-bold shadow-[0_0_20px_rgba(16,185,129,0.2)]",
                    isAnswered && isSelected && !isCorrect && "border-primary bg-primary/5 text-primary font-bold",
                    isAnswered && !isCorrect && !isSelected && "border-transparent opacity-40 grayscale scale-95"
                  )}
                >
                  <span className="font-normal pr-8 tracking-tight text-foreground">{option}</span>
                  <div className="flex items-center gap-3 shrink-0">
                    <AnimatePresence>
                      {isAnswered && isCorrect && (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-emerald-500">
                          <CheckCircle2 size={32} />
                        </motion.div>
                      )}
                      {isAnswered && isSelected && !isCorrect && (
                        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-primary">
                          <XCircle size={32} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {isAnswered && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8 px-2"
              >
                <div className="rounded-3xl p-6 sm:p-8 bg-white dark:bg-card border-4 border-border dark:border-border/50 shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-6 opacity-5">
                    <Brain size={100} />
                  </div>
                  <div className="flex items-center gap-4 mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                      <FileText size={24} />
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest text-primary/60">Historical Explanation</span>
                  </div>
                  
                   <p className="text-base text-black dark:text-[#e4e4e7] leading-relaxed font-normal mb-8 relative z-10">
                    {currentQ.explanation ? currentQ.explanation.replace(/^["'“‘”’`]+|["'“‘”’`]+$/g, '').trim() : ''}
                  </p>

                  <div className="pt-6 border-t-4 border-dashed border-border dark:border-border/50">
                    {!detailedExplanation ? (
                      <div className="flex justify-center items-center w-full">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={handleDeepDive}
                          disabled={explaining}
                          className="mx-auto flex items-center justify-center text-xs font-black uppercase tracking-widest text-primary hover:bg-primary/5 px-6 py-4 h-auto gap-3 rounded-2xl border-2 border-primary/10 transition-all active:scale-95"
                        >
                          {explaining ? (
                            <>
                              <RotateCw size={20} className="animate-spin" /> Deep Diving...
                            </>
                          ) : (
                            <>
                              <Sparkles size={20} className="text-gold" /> Need a Deep Dive?
                            </>
                          )}
                        </Button>
                      </div>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-primary/5 p-5 rounded-2xl border-2 border-primary/10 space-y-3 relative"
                      >
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center p-1.5 shadow-lg">
                              <Logo size="sm" showText={false} theme="dark" />
                           </div>
                           <span className="text-[11px] font-black text-primary uppercase tracking-widest">Assistant Assessment...</span>
                        </div>
                        <p className="text-base text-black dark:text-slate-300 leading-relaxed font-normal">
                          {detailedExplanation ? detailedExplanation.replace(/^["'“‘”’`]+|["'“‘”’`]+$/g, '').trim() : ''}
                        </p>
                      </motion.div>
                    )}
                  </div>
                </div>

                <Button 
                  onClick={nextQuestion} 
                  className="w-full h-20 rounded-[2rem] text-lg font-black uppercase tracking-widest bg-emerald-500 text-white hover:bg-emerald-600 shadow-[0_8px_0_#059669] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-4"
                >
                  {currentIndex === questions.length - 1 ? "End Session" : "Next Question"}
                  <ChevronRight size={24} />
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
