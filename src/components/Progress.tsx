import { UserProfile, APUSH_UNITS, CATEGORIES } from '../types';
import { Card } from '@/components/ui/card';
import { Target, TrendingUp, Award, ClipboardCheck, Sparkles, Rocket, Flame } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';
import Logo from './Logo';

function ProgressCircle({ 
  percentage, 
  size = 56, 
  strokeWidth = 6, 
  primaryClass = "text-primary", 
  secondaryClass = "text-zinc-100 dark:text-zinc-800" 
}: { 
  percentage: number; 
  size?: number; 
  strokeWidth?: number; 
  primaryClass?: string; 
  secondaryClass?: string; 
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90 select-none">
      {/* Background ring */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className={secondaryClass}
      />
      {/* Progress ring */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="transparent"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={strokeDashoffset}
        strokeLinecap="round"
        className={cn("transition-all duration-700 ease-out", primaryClass)}
      />
    </svg>
  );
}

export default function Progress({ userProfile }: { userProfile: UserProfile | null }) {
  const stats = userProfile?.stats;

  const unitData = useMemo(() => {
    return APUSH_UNITS.map(unit => {
      const data = stats?.unitsProgress?.[unit.id] || { correct: 0, total: 0 };
      const percentage = data.total > 0 ? (data.correct / data.total) * 100 : 0;
      return {
        id: unit.id,
        title: unit.title.split(': ')[1],
        percentage,
        chartData: [
          { name: 'Correct', value: percentage },
          { name: 'Remaining', value: 100 - percentage }
        ]
      };
    });
  }, [stats]);

  const categoryData = useMemo(() => {
    return CATEGORIES.map(cat => {
      const key = cat.replace(/ /g, '_');
      const data = stats?.categoriesProgress?.[key] || { correct: 0, total: 0 };
      const percentage = data.total > 0 ? (data.correct / data.total) * 100 : 0;
      return {
        name: cat,
        correct: data.correct,
        total: data.total,
        percentage,
        chartData: [
          { name: 'Correct', value: percentage },
          { name: 'Remaining', value: 100 - percentage }
        ]
      };
    });
  }, [stats]);

  const recommendations = useMemo(() => {
    const sortedUnits = [...unitData].filter(u => u.percentage > 0).sort((a, b) => a.percentage - b.percentage);
    const sortedCats = [...categoryData].filter(c => c.total > 0).sort((a, b) => a.percentage - b.percentage);
    
    return {
      weakestUnit: sortedUnits[0],
      weakestCategory: sortedCats[0],
      totalAccuracy: stats?.totalQuestions ? (stats.correctQuestions / stats.totalQuestions) * 100 : 0
    };
  }, [unitData, categoryData, stats]);

  return (
    <div className="space-y-12 py-8 px-2">
      <header className="space-y-2 px-2">
        <h1 className="text-5xl font-black text-foreground tracking-tighter leading-none italic">My Growth</h1>
        <p className="text-[11px] text-primary font-black uppercase tracking-widest bg-primary/10 px-4 py-1 rounded-full w-fit">Analyzing your academic progress</p>
      </header>

      {/* Global Data Cards */}
      <section className="grid grid-cols-2 gap-6">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-[2.5rem] p-8 sm:p-10 bg-gradient-to-br from-primary to-primary-soft text-white flex flex-col items-center justify-center text-center h-56 group overflow-hidden relative shadow-2xl shadow-primary/20"
        >
          <div className="relative z-10 w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-lg mb-4">
            <ClipboardCheck size={28} className="text-white" />
          </div>
          <div className="relative z-10 space-y-1 w-full text-center">
            <div className="text-4xl sm:text-5xl font-black italic tracking-tighter text-white leading-none">{stats?.totalQuestions || 0}</div>
            <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-white/90">Questions Done</div>
          </div>
          <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none group-hover:scale-110 group-hover:rotate-12 transition-transform">
             <Rocket size={100} />
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="rounded-[2.5rem] p-8 sm:p-10 bg-white dark:bg-card border-4 border-border dark:border-border/50 flex flex-col items-center justify-center text-center h-56 shadow-xl relative overflow-hidden"
        >
          <div className="absolute -right-6 -bottom-6 opacity-5 rotate-12">
            <Flame size={120} fill="currentColor" className="text-emerald-500" />
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 shadow-inner mb-4">
            <TrendingUp size={28} />
          </div>
          <div className="space-y-1 relative z-10 w-full text-center">
            <div className="text-4xl sm:text-5xl font-black italic tracking-tighter text-emerald-600 leading-none">{Math.round(recommendations.totalAccuracy)}%</div>
            <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-muted-foreground">Accuracy Score</div>
          </div>
        </motion.div>
      </section>

      {/* Focus Area Alert */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-[2.5rem] p-10 bg-gold/5 border-4 border-gold/10 flex flex-col gap-8 shadow-inner relative overflow-hidden"
      >
        <div className="absolute -top-10 -right-10 opacity-10">
          <Sparkles size={150} />
        </div>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gold text-white flex items-center justify-center shadow-lg shadow-gold/20">
            <Award size={24} />
          </div>
          <h3 className="text-xs font-black uppercase tracking-widest text-gold-foreground bg-gold px-4 py-1.5 rounded-full">Strategic Insight</h3>
        </div>
        <p className="text-lg text-foreground leading-relaxed font-bold italic relative z-10">
          "Doing great! To improve more efficiently, try focusing on <span className="text-primary underline decoration-primary/30 decoration-4 underline-offset-8">{recommendations.weakestCategory?.name || 'various categories'}</span>. 
          Refreshing your knowledge on <span className="text-foreground border-b-2 border-primary/30">Unit {recommendations.weakestUnit?.id || 'Curriculum'}</span> will help you maintain your daily momentum!"
        </p>
      </motion.div>

      {/* Period Proficiency */}
      <section className="space-y-8 px-2">
        <div className="flex items-center gap-3">
          <div className="w-2 h-8 bg-primary rounded-full" />
          <h3 className="text-lg font-black tracking-tight text-foreground">Mastery by Period</h3>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {unitData.map((unit, idx) => (
             <motion.div
               key={unit.id}
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.3 + (idx * 0.05) }}
             >
               <Card className="rounded-[1.25rem] border-2 border-border dark:border-border/50 p-3 sm:p-4 bg-white dark:bg-card hover:border-primary/20 transition-all group relative overflow-hidden shadow-xl active:scale-95">
                 <div className="flex flex-col items-center gap-3">
                   <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center">
                     <ProgressCircle 
                       percentage={unit.percentage} 
                       size={52} 
                       strokeWidth={5} 
                       primaryClass={unit.percentage > 0 ? "text-primary" : "text-primary/10"} 
                       secondaryClass="text-zinc-100 dark:text-zinc-800"
                     />
                     <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[10px] sm:text-xs font-black text-foreground italic leading-none">{Math.round(unit.percentage)}%</span>
                     </div>
                   </div>
                   <div className="text-center space-y-1 w-full flex flex-col items-center">
                      <p className="text-[7px] sm:text-[8px] font-black text-primary uppercase tracking-widest bg-primary/10 px-2.5 py-0.5 rounded-full block mx-auto whitespace-nowrap">Period {unit.id}</p>
                      <p className="text-[9px] font-bold text-foreground/70 dark:text-slate-400 truncate italic tracking-tight w-full px-1">{unit.title}</p>
                   </div>
                 </div>
               </Card>
             </motion.div>
          ))}
        </div>
      </section>

      {/* Categorical Breakdown */}
      <section className="space-y-8 px-2 pb-10">
        <div className="flex items-center gap-3">
          <div className="w-2 h-8 bg-emerald-500 rounded-full" />
          <h3 className="text-lg font-black tracking-tight text-foreground">Skill Breakdown</h3>
        </div>
        <Card className="rounded-[2.5rem] border-4 border-border dark:border-border/50 p-8 sm:p-10 bg-white dark:bg-card space-y-8 shadow-2xl">
          {categoryData.map((cat, i) => (
            <div key={i} className="space-y-4">
              <div className="flex justify-between items-end px-1">
                <div className="space-y-1">
                   <p className="text-base font-black text-foreground tracking-tight leading-none">
                     {cat.name}
                   </p>
                   <p className="text-[9px] font-bold text-muted-foreground uppercase leading-none">{cat.total} points tracked</p>
                </div>
                <div className="flex items-baseline gap-1">
                   <span className="text-xl font-black italic text-foreground leading-none">{Math.round(cat.percentage)}</span>
                   <span className="text-[10px] font-black text-primary/60 uppercase">%</span>
                </div>
              </div>
              <div className="h-4 w-full bg-muted dark:bg-muted/50 rounded-full overflow-hidden p-0.5 shadow-inner relative">
                <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: `${cat.percentage}%` }}
                   className={cn(
                     "h-full transition-all duration-1000 rounded-full relative",
                     cat.percentage > 75 ? "bg-emerald-500" : "bg-primary"
                   )}
                >
                  {cat.percentage > 0 && <div className="absolute top-0 right-0 w-2 h-full bg-white/20" />}
                </motion.div>
              </div>
            </div>
          ))}
        </Card>
      </section>

      {/* Footer */}
      <footer className="py-8 text-center space-y-6 border-t-2 border-border dark:border-border/50">
         <Logo size="sm" showText={false} className="mx-auto grayscale opacity-20" />
         <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-relaxed max-w-[280px] mx-auto italic opacity-40">
           APUSHify Analytics • Mastering history, one day at a time.
         </p>
      </footer>
    </div>
  );
}

