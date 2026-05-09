import { useState, useEffect } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, onSnapshot, addDoc, serverTimestamp, updateDoc, doc, increment, getDoc, getDocs, where } from 'firebase/firestore';
import { Question, Note, CATEGORIES, APUSH_UNITS } from '../types';
import { aiService } from '../lib/ai-services';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Brain, CheckCircle2, XCircle, ChevronRight, Sparkles, AlertCircle, RotateCw } from 'lucide-react';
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
  const [notesCount, setNotesCount] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');

  useEffect(() => {
    const notesRef = collection(db, 'notes');
    return onSnapshot(notesRef, (snapshot) => {
      setNotesCount(snapshot.size);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notes');
    });
  }, []);

  const generateQuiz = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const path = 'notes';
      let noteContent = "General AP US History curriculum units 1-9";
      try {
        const q = selectedPeriod === 'all' 
          ? collection(db, path)
          : query(collection(db, path), where('unit', '==', selectedPeriod));
        
        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          noteContent = snapshot.docs.map(d => d.data().content).join("\n\n");
        } else if (selectedPeriod !== 'all') {
          toast.error(`No community notes found for Unit ${selectedPeriod}. Using general curriculum.`);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, path);
      }
      
      const genQuestions = await aiService.generateQuestions(noteContent, 5);
      setQuestions(genQuestions);
      setCurrentIndex(0);
      setScore(0);
      setSelectedOption(null);
      setIsAnswered(false);
    } catch (e) {
      if (e instanceof Error && e.message.includes('OperationType')) return;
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
      
      // Log the attempt
      try {
        await addDoc(collection(db, logsPath), {
          userId: auth.currentUser.uid,
          isCorrect,
          unit: question.unit,
          category: question.category,
          timestamp: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, logsPath);
      }

      // Update global stats
      try {
        await updateDoc(userRef, {
          'stats.totalQuestions': increment(1),
          'stats.correctQuestions': increment(isCorrect ? 1 : 0),
          [`stats.unitsProgress.${question.unit}.total`]: increment(1),
          [`stats.unitsProgress.${question.unit}.correct`]: increment(isCorrect ? 1 : 0),
          [`stats.categoriesProgress.${question.category.replace(/ /g, '_')}.total`]: increment(1),
          [`stats.categoriesProgress.${question.category.replace(/ /g, '_')}.correct`]: increment(isCorrect ? 1 : 0),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes('OperationType')) return;
      console.error(e);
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
      toast.success(`Quiz Finished! Score: ${score}/${questions.length}`);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[70vh] space-y-4">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary"></div>
          <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-primary opacity-50 animate-pulse" size={24} />
        </div>
        <div className="text-center">
          <h3 className="text-lg font-bold text-slate-800">Generating Questions</h3>
          <p className="text-sm text-slate-500">Synthesizing your notes into a custom quiz...</p>
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="space-y-6">
        <header className="pb-2 border-b border-slate-100 dark:border-zinc-800">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Practice Quiz</h2>
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Challenge your knowledge</p>
        </header>

        <Card className="rounded-[2.5rem] border-none shadow-xl bg-slate-900 text-white p-8 space-y-6 overflow-hidden relative group">
          <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:scale-110 transition-transform duration-500">
             <Brain size={120} />
          </div>
          <div className="relative z-10 text-center space-y-4">
            <div className="flex justify-center">
              <div className="p-4 bg-white/10 rounded-full animate-pulse">
                <Brain size={32} className="text-primary" />
              </div>
            </div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black italic tracking-tight uppercase">Ready to Drill?</h3>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                Pick a unit to generate questions
              </p>
            </div>
            
            <div className="grid grid-cols-3 gap-2 pt-2">
              <button
                onClick={() => setSelectedPeriod('all')}
                className={cn(
                  "py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2",
                  selectedPeriod === 'all' ? "bg-primary text-white border-primary" : "bg-white/5 text-slate-400 border-white/10 hover:bg-white/10"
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
                    selectedPeriod === unit.id ? "bg-primary text-white border-primary" : "bg-white/5 text-slate-400 border-white/10 hover:bg-white/10"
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
              onClick={generateQuiz} 
              className="w-full h-16 rounded-2xl text-xl font-black uppercase italic shadow-2xl bg-primary hover:bg-primary/90 text-white border-none transition-all"
            >
              Start Practice
            </Button>
          </motion.div>
        </Card>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;

  const handleDeepDive = async () => {
    if (!currentQ || selectedOption === null) return;
    setExplaining(true);
    try {
      const detail = await aiService.getDetailedExplanation(
        currentQ.text,
        currentQ.options[currentQ.correctAnswer],
        currentQ.options[selectedOption],
        currentQ.explanation
      );
      setDetailedExplanation(detail);
    } catch (e) {
      toast.error("AI was unable to synthesize a deeper explanation.");
    } finally {
      setExplaining(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between border-b border-slate-100 dark:border-zinc-800 pb-4">
        <div>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Drill Session</h2>
          <p className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Question {currentIndex + 1} of {questions.length} • {currentQ.difficulty}</p>
        </div>
      </header>

      <div className="space-y-2">
        <Progress value={progress} className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800" />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
          className="space-y-6"
        >
          <div className="space-y-2">
            <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/10 border-none px-3 py-1 rounded-full text-xs font-bold uppercase mb-2">
              Unit {currentQ.unit} • {currentQ.category}
            </Badge>
            <h3 className="text-lg font-bold leading-snug text-slate-900">{currentQ.text}</h3>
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
                    "w-full p-4 rounded-2xl text-left text-sm font-medium transition-all duration-300 border-2",
                    !isAnswered && "border-slate-100 hover:border-primary/50 hover:bg-primary/5 active:scale-[0.98]",
                    isAnswered && isCorrect && "border-green-500 bg-green-50 text-green-700",
                    isAnswered && isSelected && !isCorrect && "border-red-500 bg-red-50 text-red-700",
                    isAnswered && !isCorrect && !isSelected && "border-slate-100 opacity-50 text-slate-400"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex-1 italic">{option}</span>
                    {isAnswered && isCorrect && <CheckCircle2 size={18} className="text-green-500 ml-2 shrink-0" />}
                    {isAnswered && isSelected && !isCorrect && <XCircle size={18} className="text-red-500 ml-2 shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>

          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <Card className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-hidden relative group">
                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Brain size={40} className="text-primary" />
                </div>
                
                <div className="space-y-3 relative z-10">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 bg-primary rounded-full" />
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Contextual Analysis</p>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-medium">{currentQ.explanation}</p>
                  
                  {!detailedExplanation ? (
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={handleDeepDive}
                      disabled={explaining}
                      className="text-[10px] font-black uppercase tracking-widest text-primary hover:text-primary hover:bg-primary/5 p-0 h-auto"
                    >
                      {explaining ? (
                        <>
                          <RotateCw size={10} className="mr-1.5 animate-spin" /> Synthesizing...
                        </>
                      ) : (
                        <>
                          <Sparkles size={10} className="mr-1.5" /> Deep Dive with AI
                        </>
                      )}
                    </Button>
                  ) : (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="pt-3 mt-3 border-t border-slate-100"
                    >
                      <div className="bg-indigo-50/50 p-3 rounded-xl border border-indigo-100">
                        <div className="flex items-center gap-2 mb-2">
                          <Brain size={12} className="text-indigo-600" />
                          <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">Enhanced Insight</span>
                        </div>
                        <p className="text-[11px] text-indigo-900 leading-relaxed italic">{detailedExplanation}</p>
                      </div>
                    </motion.div>
                  )}
                </div>
              </Card>

              <Button 
                onClick={nextQuestion} 
                className="w-full h-14 rounded-2xl text-xs font-black uppercase tracking-[0.2em] group shadow-xl shadow-slate-200 bg-slate-900 hover:bg-slate-800 text-white"
              >
                {currentIndex === questions.length - 1 ? "Complete Analysis" : "Strategic Progression"}
                <ChevronRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
