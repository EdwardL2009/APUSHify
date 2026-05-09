import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, updateDoc, doc, increment, getDocs, where } from 'firebase/firestore';
import { Question, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Brain, CheckCircle2, XCircle, ChevronRight, Sparkles, AlertCircle, RotateCw, ArrowLeft, Target, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

export default function MCQ() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [detailedExplanation, setDetailedExplanation] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');

  const generateQuiz = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const path = 'notes';
      let noteContent = "General AP US History curriculum units 1-9";
      const q = selectedPeriod === 'all' 
        ? collection(db, path)
        : query(collection(db, path), where('unit', '==', selectedPeriod));
      
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        noteContent = snapshot.docs.map(d => d.data().content).join("\n\n");
      }
      
      const genQuestions = await aiService.generateQuestions(noteContent, 5);
      setQuestions(genQuestions);
      setCurrentIndex(0);
      setScore(0);
      setSelectedOption(null);
      setIsAnswered(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.GET, 'notes');
      toast.error("Failed to generate quiz");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async (index: number) => {
    if (isAnswered || !auth.currentUser) return;
    setSelectedOption(index);
    setIsAnswered(true);
    const isCorrect = index === questions[currentIndex].correctAnswer;
    if (isCorrect) setScore(s => s + 1);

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
      setQuestions([]);
      toast.success(`Session Complete! Accuracy: ${Math.round((score / questions.length) * 100)}%`, {
        description: "Your progress has been synced to your profile.",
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
      toast.error("Deep dive unavailable.");
    } finally {
      setExplaining(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-6">
        <motion.div 
          animate={{ scale: [1, 1.2, 1], rotate: [0, 90, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="w-16 h-16 rounded-[2rem] bg-primary/10 flex items-center justify-center text-primary"
        >
          <Zap size={32} />
        </motion.div>
        <div className="text-center space-y-2">
          <h3 className="text-xl font-black italic uppercase tracking-tighter text-slate-900 dark:text-white">Synthesizing Drill</h3>
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground animate-pulse">Personalizing questions for you...</p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <header className="space-y-1">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Quiz</h2>
          <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.4em]">Knowledge Assessment</p>
        </header>

        <Card className="modern-card p-8 bg-slate-900 dark:bg-zinc-800 text-white space-y-8 relative overflow-hidden group">
          <div className="relative z-10 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white text-[9px] font-black uppercase tracking-widest leading-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" /> Topic Selection
            </div>
            
            <div className="space-y-3">
              <button
                onClick={() => setSelectedPeriod('all')}
                className={cn(
                  "w-full px-4 py-5 rounded-[2rem] text-[11px] font-black uppercase tracking-widest transition-all duration-300 border-2 text-center",
                  selectedPeriod === 'all' 
                    ? "bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-[1.01]" 
                    : "bg-white/5 text-white/50 border-white/10 hover:border-white/30"
                )}
              >
                Comprehensive (Units 1-9)
              </button>
              <div className="grid grid-cols-3 gap-3">
                {APUSH_UNITS.map(unit => (
                  <button
                    key={unit.id}
                    onClick={() => setSelectedPeriod(unit.id)}
                    className={cn(
                      "px-4 py-4 rounded-3xl text-[10px] font-black uppercase tracking-widest transition-all duration-300 border-2 text-center",
                      selectedPeriod === unit.id 
                        ? "bg-primary border-primary text-white shadow-lg shadow-primary/20 scale-[1.02]" 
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
              onClick={generateQuiz} 
              className="w-full h-16 rounded-[2rem] text-lg font-black uppercase italic tracking-tight bg-white text-slate-900 hover:bg-slate-50 shadow-2xl transition-all"
            >
              Start Quiz <ChevronRight className="ml-2" />
            </Button>
          </div>
          
          <Brain className="absolute -bottom-12 -right-12 w-48 h-48 text-white/5 -rotate-12 group-hover:rotate-0 transition-transform duration-700" />
        </Card>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  return (
    <div className="space-y-8 pb-12">
      <header className="flex items-end justify-between px-1">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter leading-none">Question {currentIndex + 1}</h2>
          </div>
          <p className="text-[9px] text-muted-foreground font-black uppercase tracking-[0.4em]">Mastery Drill</p>
        </div>
        <div className="text-right">
           <p className="text-[10px] font-black text-primary italic uppercase tracking-widest">{score}/{currentIndex + (isAnswered ? 1 : 0)} Correct</p>
        </div>
      </header>

      <div className="px-1">
        <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
           <motion.div 
             initial={{ width: 0 }}
             animate={{ width: `${progress}%` }}
             className="h-full bg-primary"
           />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="space-y-8"
        >
          <div className="space-y-4 px-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest">
               <Target size={12} className="text-primary" /> Unit {currentQ.unit} • {currentQ.category}
            </div>
            <h3 className="text-xl font-bold leading-tight text-slate-900 dark:text-f8fafc tracking-tight">
              {currentQ.text}
            </h3>
          </div>

          <div className="space-y-3">
            {currentQ.options.map((option, idx) => {
              const isCorrect = idx === currentQ.correctAnswer;
              const isSelected = selectedOption === idx;
              
              return (
                <button
                  key={idx}
                  disabled={isAnswered}
                  onClick={() => handleAnswer(idx)}
                  className={cn(
                    "w-full p-6 h-auto min-h-[4rem] rounded-3xl text-left text-[15px] transition-all duration-300 border-2 flex items-center justify-between group",
                    !isAnswered && "bg-white dark:bg-zinc-900 border-slate-100 dark:border-zinc-800 hover:border-primary/50 hover:bg-slate-50 dark:hover:bg-zinc-800/50",
                    isAnswered && isCorrect && "border-green-500 bg-green-500/5 dark:bg-green-500/10 text-green-700 dark:text-green-400 font-bold",
                    isAnswered && isSelected && !isCorrect && "border-red-500 bg-red-500/5 dark:bg-red-500/10 text-red-700 dark:text-red-400",
                    isAnswered && !isCorrect && !isSelected && "border-slate-50 dark:border-zinc-800 opacity-40 text-muted-foreground"
                  )}
                >
                  <span className="italic leading-none pr-4">{option}</span>
                  {isAnswered && isCorrect && <CheckCircle2 size={24} className="text-green-500 shrink-0" />}
                  {isAnswered && isSelected && !isCorrect && <XCircle size={24} className="text-red-500 shrink-0" />}
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {isAnswered && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4 px-1"
              >
                <div className="modern-card p-6 bg-slate-50 dark:bg-zinc-800/50 relative overflow-hidden group">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                       <Brain size={16} />
                    </div>
                    <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Contextual Insight</span>
                  </div>
                  
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-medium mb-4 italic">
                    {currentQ.explanation}
                  </p>

                  <div className="pt-4 border-t border-slate-200 dark:border-zinc-700">
                    {!detailedExplanation ? (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={handleDeepDive}
                        disabled={explaining}
                        className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-primary hover:bg-primary/5 p-0 h-auto gap-2"
                      >
                        {explaining ? (
                          <>
                            <RotateCw size={14} className="animate-spin" /> Synthesizing Detailed Breakdown...
                          </>
                        ) : (
                          <>
                            <Sparkles size={14} fill="currentColor" /> Deep Dive with AI Analysis
                          </>
                        )}
                      </Button>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="bg-primary/5 p-4 rounded-2xl space-y-2 border border-primary/10"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Sparkles size={12} className="text-primary" />
                          <span className="text-[9px] font-black text-primary uppercase tracking-widest">Enhanced Strategic Feedback</span>
                        </div>
                        <p className="text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed italic">{detailedExplanation}</p>
                      </motion.div>
                    )}
                  </div>
                </div>

                <Button 
                  onClick={nextQuestion} 
                  className="btn-primary w-full h-16 rounded-[2rem] text-sm font-black uppercase italic tracking-widest group shadow-2xl"
                >
                  {currentIndex === questions.length - 1 ? "Archive Results" : "Next Objective"}
                  <ChevronRight size={20} className="ml-2 group-hover:translate-x-1 transition-transform" />
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
