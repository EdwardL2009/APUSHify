import { useState } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, addDoc, serverTimestamp, updateDoc, doc, increment, getDocs, where, limit } from 'firebase/firestore';
import { Question, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ClipboardCheck, CheckCircle2, XCircle, ChevronRight, RotateCw, Target, Sparkles, Brain, Rocket, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import Logo from './Logo';

export default function MCQ() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [detailedExplanation, setDetailedExplanation] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);

  const generateQuiz = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const q = selectedPeriods.length === 0 
        ? query(collection(db, 'notes'), limit(20))
        : query(collection(db, 'notes'), where('unit', 'in', selectedPeriods), limit(20));
      
      const snapshot = await getDocs(q);
      if (snapshot.empty) {
        toast.error(`No collective intelligence found for selected units. Feed the database first!`);
        setLoading(false);
        return;
      }

      const noteContent = snapshot.docs.map(d => d.data().content).join("\n\n---\n\n");
      
      const genQuestions = await aiService.generateQuestions(noteContent, 5);
      setQuestions(genQuestions);
      setCurrentIndex(0);
      setScore(0);
      setSelectedOption(null);
      setIsAnswered(false);
      toast.success(`Synthesized ${genQuestions.length} practice drills from collective intelligence.`);
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, 'notes');
      toast.error("Oops! We couldn't get the quiz ready.");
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
       toast.success("YOOO! Correct!", { icon: <Sparkles className="text-gold" /> });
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

      await updateDoc(userRef, {
        'stats.totalQuestions': increment(1),
        'stats.correctQuestions': increment(isCorrect ? 1 : 0),
        [`stats.unitsProgress.${question.unit}.total`]: increment(1),
        [`stats.unitsProgress.${question.unit}.correct`]: increment(isCorrect ? 1 : 0),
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
        questions[currentIndex].explanation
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
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-10">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], rotate: [0, -10, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="relative"
        >
          <div className="w-24 h-24 rounded-[2.5rem] bg-emerald-500/10 flex items-center justify-center text-emerald-600 shadow-inner">
            <ClipboardCheck size={40} />
          </div>
          <motion.div 
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="absolute -top-6 -right-6 text-emerald-600"
          >
            <Rocket size={32} />
          </motion.div>
        </motion.div>
        <div className="text-center space-y-4">
          <h3 className="text-3xl font-black tracking-tight text-foreground">Setting up Review...</h3>
          <p className="text-xs font-black uppercase tracking-widest text-muted-foreground bg-emerald-50!0 border-2 border-emerald-500/10 px-4 py-1.5 rounded-full">Analyzing historical concepts...</p>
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
      <header className="flex items-end justify-between px-2">
        <div className="space-y-1">
          <h2 className="text-4xl font-black text-primary tracking-tighter leading-none italic">Question {currentIndex + 1}</h2>
          <p className="text-[10px] text-primary font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-600 px-3 py-1 rounded-full inline-block">Practice Session Progress</p>
        </div>
        <div className="flex items-center gap-2">
           <div className="text-right pb-1">
              <p className="text-sm font-black text-emerald-600 tracking-tight italic bg-emerald-50 rounded-full px-4 py-1 border border-emerald-100 shadow-inner">{score} Correct</p>
           </div>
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
            <h3 className="text-3xl font-black leading-[1.2] text-foreground tracking-tight italic">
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
                    "w-full p-10 rounded-[2.5rem] text-left text-lg transition-all duration-300 border-4 flex items-center justify-between group relative overflow-hidden",
                    !isAnswered && "bg-white dark:bg-card border-border dark:border-border/50 hover:border-emerald-500/20 active:scale-95 shadow-xl",
                    isAnswered && isCorrect && "border-emerald-500 bg-emerald-500/5 text-emerald-700 font-black shadow-[0_0_20px_rgba(16,185,129,0.2)]",
                    isAnswered && isSelected && !isCorrect && "border-primary bg-primary/5 text-primary font-black",
                    isAnswered && !isCorrect && !isSelected && "border-transparent opacity-40 grayscale scale-95"
                  )}
                >
                  <span className="font-black italic pr-8 tracking-tight">{option}</span>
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
                <div className="rounded-[2.5rem] p-12 bg-white dark:bg-card border-4 border-border dark:border-border/50 shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Brain size={120} />
                  </div>
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                      <FileText size={24} />
                    </div>
                    <span className="text-xs font-black uppercase tracking-widest text-primary/60">Historical Explanation</span>
                  </div>
                  
                  <p className="text-lg text-black dark:text-slate-300 leading-relaxed font-bold italic mb-10 relative z-10">
                    "{currentQ.explanation}"
                  </p>

                  <div className="pt-8 border-t-4 border-dashed border-border dark:border-border/50">
                    {!detailedExplanation ? (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={handleDeepDive}
                        disabled={explaining}
                        className="text-xs font-black uppercase tracking-widest text-primary hover:bg-primary/5 px-6 py-8 h-auto gap-3 rounded-2xl border-2 border-primary/10 transition-all active:scale-95"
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
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-primary/5 p-8 rounded-[2rem] border-4 border-primary/10 space-y-4 relative"
                      >
                        <div className="flex items-center gap-3">
                           <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center p-1.5 shadow-lg">
                              <Logo size="sm" showText={false} theme="dark" />
                           </div>
                           <span className="text-[11px] font-black text-primary uppercase tracking-widest">Assistant Assessment...</span>
                        </div>
                        <p className="text-base text-slate-800 dark:text-slate-200 leading-relaxed font-black italic">{detailedExplanation}</p>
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
