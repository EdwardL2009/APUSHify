import { UserProfile, APUSH_UNITS, CATEGORIES } from '../types';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Target, Zap, TrendingUp, Award, Brain, Sparkles } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { motion } from 'motion/react';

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
    <div className="space-y-8 animate-in fade-in duration-700">
      <header className="space-y-1 px-1">
        <h1 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">Performance Hub</h1>
        <p className="text-[10px] text-muted-foreground font-black uppercase tracking-[0.4em]">Analytics & Mastery Tracking</p>
      </header>

      {/* Global Stats Grid */}
      <section className="grid grid-cols-2 gap-4">
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="modern-card p-6 bg-slate-900 dark:bg-zinc-800 text-white flex flex-col justify-between h-40"
        >
          <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center backdrop-blur-md">
            <Zap size={20} className="fill-current text-primary" />
          </div>
          <div className="space-y-1">
            <div className="text-3xl font-black italic text-primary leading-none">{stats?.totalQuestions || 0}</div>
            <div className="text-[8px] font-black uppercase tracking-widest text-white/50">Questions Conquered</div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="modern-card p-6 bg-white dark:bg-card flex flex-col justify-between h-40"
        >
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 flex items-center justify-center">
            <TrendingUp size={20} className="text-emerald-600" />
          </div>
          <div className="space-y-1">
            <div className="text-3xl font-black italic text-emerald-600 leading-none">{Math.round(recommendations.totalAccuracy)}%</div>
            <div className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Total Accuracy</div>
          </div>
        </motion.div>
      </section>

      {/* Focus Area Alert */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-6 border-l-4 border-l-primary flex items-start gap-4"
      >
        <div className="w-10 h-10 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-primary">
          <Award size={20} />
        </div>
        <div className="space-y-2">
          <h3 className="text-xs font-black uppercase tracking-widest text-slate-800 dark:text-white">Active Recommendation</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium italic">
            Your accuracy in <span className="text-primary font-black uppercase">{recommendations.weakestCategory?.name || 'various categories'}</span> is below average. 
            Focus on Unit {recommendations.weakestUnit?.id || 'Curriculum'} today to improve your accuracy.
          </p>
        </div>
      </motion.div>

      {/* Timeline Mastery */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Curriculum Mastery</h3>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {unitData.map((unit, idx) => (
             <motion.div
               key={unit.id}
               initial={{ opacity: 0, y: 10 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.3 + (idx * 0.05) }}
             >
               <Card className="modern-card p-5 bg-white dark:bg-card border-none hover:shadow-lg transition-all group overflow-hidden">
                 <div className="flex flex-col items-center gap-4">
                   <div className="relative w-24 h-24 flex items-center justify-center">
                     <ResponsiveContainer width="100%" height="100%">
                       <PieChart>
                         <Pie
                           data={unit.chartData}
                           cx="50%"
                           cy="50%"
                           innerRadius={30}
                           outerRadius={40}
                           paddingAngle={2}
                           dataKey="value"
                           startAngle={90}
                           endAngle={-270}
                           stroke="none"
                         >
                           <Cell fill={unit.percentage > 0 ? "var(--color-primary)" : "var(--color-muted)"} opacity={unit.percentage > 0 ? 1 : 0.2} />
                           <Cell fill="var(--color-muted)" opacity={0.15} />
                         </Pie>
                       </PieChart>
                     </ResponsiveContainer>
                     <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-[13px] font-black text-slate-900 dark:text-white italic leading-none">{Math.round(unit.percentage)}%</span>
                     </div>
                   </div>
                   <div className="text-center space-y-1">
                      <p className="text-[8px] font-black text-primary uppercase tracking-[0.2em]">Unit {unit.id}</p>
                      <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 line-clamp-1 italic">{unit.title}</p>
                   </div>
                 </div>
               </Card>
             </motion.div>
          ))}
        </div>
      </section>

      {/* Categorical Breakdown */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground">Categorical Insight</h3>
        </div>
        <Card className="modern-card p-6 bg-white dark:bg-card border-none space-y-6">
          {categoryData.map((cat, i) => (
            <div key={i} className="space-y-2 group">
              <div className="flex justify-between items-end">
                <div className="space-y-1">
                   <p className="text-[10px] items-center gap-1.5 flex h-4 font-black uppercase tracking-widest text-slate-900 dark:text-white leading-none">
                     {cat.name}
                   </p>
                   <p className="text-[8px] font-black text-muted-foreground uppercase opacity-60 leading-none">{cat.total} Questions</p>
                </div>
                <span className="text-[12px] font-black italic text-primary leading-none">{Math.round(cat.percentage)}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${cat.percentage}%` }}
                  className={cn(
                    "h-full transition-all duration-1000",
                    cat.percentage > 75 ? "bg-emerald-500" : cat.percentage > 50 ? "bg-primary" : "bg-red-500"
                  )}
                />
              </div>
            </div>
          ))}
        </Card>
      </section>

      {/* Footer */}
      <footer className="py-8 text-center space-y-4">
         <Sparkles className="mx-auto text-primary/20 w-8 h-8" />
         <p className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.4em] leading-relaxed max-w-[200px] mx-auto italic">
           Syncing mastery with Ridgewood Curriculum Standards
         </p>
      </footer>
    </div>
  );
}

