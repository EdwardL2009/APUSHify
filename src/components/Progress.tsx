import { UserProfile, APUSH_UNITS, CATEGORIES } from '../types';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Brain, Target } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';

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
    <div className="space-y-6 pb-24">
       <header className="bg-white dark:bg-zinc-900 -mx-4 px-6 py-4 border-b border-slate-200 dark:border-zinc-800 -mt-8 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-slate-800 dark:text-white leading-none tracking-tight uppercase italic">My Progress</h1>
        </div>
      </header>

      {/* Mastery Grid with Pie Charts */}
      <section className="space-y-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest text-[10px]">Units to Conquer</h2>
          <Badge variant="secondary" className="bg-slate-100 dark:bg-zinc-800 text-[9px] font-black text-slate-500 rounded uppercase border-none px-2 py-0.5">AP 1-9</Badge>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          {unitData.map((unit) => (
            <Card key={unit.id} className="rounded-2xl border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-hidden p-4">
              <div className="flex flex-col items-center text-center">
                <div className="h-24 w-full relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={unit.chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={28}
                        outerRadius={36}
                        paddingAngle={0}
                        dataKey="value"
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                        isAnimationActive={true}
                        animationDuration={1500}
                        animationBegin={200}
                      >
                        <Cell fill={unit.percentage > 0 ? "var(--color-primary)" : "var(--color-muted)"} />
                        <Cell fill="var(--color-muted)" opacity={0.3} />
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center flex-col">
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {unit.percentage > 0 ? `${Math.round(unit.percentage)}%` : '0%'}
                    </span>
                  </div>
                </div>
                <div className="mt-2 space-y-1">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Unit {unit.id}</p>
                  <p className="text-[10px] font-bold text-slate-700 dark:text-slate-300 line-clamp-1 leading-none">{unit.title}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Accuracy Analytics */}
      <section className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 shadow-sm space-y-4">
        <h2 className="font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest text-[10px]">Stats</h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-100 dark:border-zinc-800">
            <div className="text-2xl font-black text-primary italic leading-none">{stats?.totalQuestions || 0}</div>
            <div className="text-[8px] text-slate-400 uppercase font-black tracking-[0.2em] mt-1">Questions Answered</div>
          </div>
          <div className="flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-100 dark:border-zinc-800">
            <div className="text-2xl font-black text-emerald-600 italic leading-none">{Math.round(recommendations.totalAccuracy)}%</div>
            <div className="text-[8px] text-slate-400 uppercase font-black tracking-[0.2em] mt-1">Total Accuracy</div>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          {categoryData.map((cat, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="w-12 h-12 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={cat.chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={16}
                      outerRadius={22}
                      dataKey="value"
                      stroke="none"
                      isAnimationActive={true}
                      animationDuration={1500}
                    >
                      <Cell fill={cn(cat.percentage > 80 ? "#10b981" : cat.percentage > 60 ? "var(--color-primary)" : "#ef4444")} />
                      <Cell fill="var(--color-muted)" opacity={0.2} />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-tight mb-1">
                  <span className="text-slate-800 dark:text-slate-200">{cat.name}</span>
                  <span className="text-slate-400">{Math.round(cat.percentage)}%</span>
                </div>
                <div className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{cat.total} questions processed</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Logic Leaks / Weakness */}
      <section className="bg-primary rounded-2xl p-6 text-white shadow-xl relative overflow-hidden group">
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-white/10 rounded-full blur-2xl group-hover:scale-150 transition-transform duration-700"></div>
        <div className="relative z-10">
          <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/60 mb-3 flex items-center gap-1.5">
            <Target size={12} className="text-white/80" /> Knowledge Gaps
          </h3>
          <div className="flex flex-wrap gap-2">
             {recommendations.weakestCategory && (
               <Badge className="bg-white/20 text-white border border-white/30 text-[9px] font-black uppercase px-2 py-1 rounded-md">
                 {recommendations.weakestCategory.name}
               </Badge>
             )}
             {recommendations.weakestUnit && (
               <Badge className="bg-white/20 text-white border border-white/30 text-[9px] font-black uppercase px-2 py-1 rounded-md">
                 Unit {recommendations.weakestUnit.id} Struggle
               </Badge>
             )}
             <Badge className="bg-red-500/40 text-white border border-red-400/30 text-[9px] font-black uppercase px-2 py-1 rounded-md animate-pulse">
               Civil Rights Gap
             </Badge>
          </div>
          <p className="text-[10px] text-white/70 mt-4 leading-relaxed font-medium italic">
            Pro tip: Focus your next cardio sesh on {recommendations.weakestUnit?.title || 'early units'} to patch mastery leaks.
          </p>
        </div>
      </section>
    </div>
  );
}

