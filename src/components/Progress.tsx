import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Award, ClipboardCheck, TrendingUp, Target } from 'lucide-react';
import { APUSH_UNITS, CATEGORIES, UserProfile } from '../types';
import { cn } from '../lib/utils';
import { GlassPanel, ProgressRing } from './ui/glass';

export default function Progress({ userProfile }: { userProfile: UserProfile | null }) {
  const stats = userProfile?.stats;

  const totalQuestions = stats?.totalQuestions ?? 0;
  const correctQuestions = stats?.correctQuestions ?? 0;
  const overallAccuracy =
    totalQuestions > 0 ? Math.round((correctQuestions / totalQuestions) * 100) : 0;

  const unitMetrics = useMemo(() => {
    return APUSH_UNITS.map((unit) => {
      const data = stats?.unitsProgress?.[unit.id] || { correct: 0, total: 0 };
      const percentage = data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
      return {
        id: unit.id,
        theme: unit.theme,
        era: unit.era,
        correct: data.correct,
        total: data.total,
        percentage,
      };
    });
  }, [stats]);

  const categoryMetrics = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const underscoreKey = cat.replace(/ /g, '_');
      const data =
        stats?.categoriesProgress?.[underscoreKey] ||
        stats?.categoriesProgress?.[cat] || { correct: 0, total: 0 };
      const percentage = data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0;
      return {
        name: cat,
        correct: data.correct,
        total: data.total,
        percentage,
      };
    });
  }, [stats]);

  const recommendation = useMemo(() => {
    const practicedUnits = unitMetrics
      .filter((u) => u.total > 0)
      .sort((a, b) => a.percentage - b.percentage);
    const practicedCategories = categoryMetrics
      .filter((c) => c.total > 0)
      .sort((a, b) => a.percentage - b.percentage);

    return {
      weakestUnit: practicedUnits[0] ?? null,
      weakestCategory: practicedCategories[0] ?? null,
    };
  }, [unitMetrics, categoryMetrics]);

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-4xl font-heading font-black text-foreground">
          Growth & Analytics
        </h1>
        <p className="text-sm text-muted-foreground">
          Track accuracy across all 9 APUSH periods and 5 historical categories.
        </p>
      </header>

      {/* Top Metrics + Focus Recommendation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          <GlassPanel
            refract={false}
            className="p-5 sm:p-6 bg-gradient-to-br from-primary/95 to-primary-dark text-white border-white/25 flex flex-col justify-between min-h-[148px]"
          >
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-heading font-black leading-none">
                {totalQuestions}
              </p>
              <p className="text-xs font-bold uppercase tracking-wider text-white/80 mt-1.5">
                Questions Done
              </p>
            </div>
          </GlassPanel>

          <GlassPanel className="p-5 sm:p-6 flex flex-col justify-between min-h-[148px]">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp size={20} />
            </div>
            <div>
              <p className="text-3xl sm:text-4xl font-heading font-black text-emerald-600 dark:text-emerald-400 leading-none">
                {overallAccuracy}%
              </p>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mt-1.5">
                Overall Accuracy
              </p>
            </div>
          </GlassPanel>
        </div>

        {/* Focus Recommendation */}
        <GlassPanel className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-bold uppercase tracking-wider w-fit">
            <Award size={14} /> Focus Recommendation
          </div>

          {recommendation.weakestUnit || recommendation.weakestCategory ? (
            <p className="text-sm sm:text-base text-foreground leading-relaxed font-medium">
              {recommendation.weakestUnit && (
                <>
                  Your lowest-accuracy period is{' '}
                  <span className="font-bold text-primary">
                    Unit {recommendation.weakestUnit.id} ({recommendation.weakestUnit.percentage}%)
                  </span>
                  .{' '}
                </>
              )}
              {recommendation.weakestCategory && (
                <>
                  Prioritizing{' '}
                  <span className="font-bold text-primary">
                    {recommendation.weakestCategory.name} ({recommendation.weakestCategory.percentage}%)
                  </span>{' '}
                  will give you the fastest score boost.
                </>
              )}
            </p>
          ) : (
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Answer a few Practice questions to unlock personalized unit and category focus recommendations.
            </p>
          )}
        </GlassPanel>
      </div>

      {/* Accuracy across all 9 Units & 5 Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2">
            <Target size={18} className="text-primary" />
            <h2 className="text-lg font-heading font-extrabold text-foreground">
              Accuracy by Unit (1–9)
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {unitMetrics.map((unit, idx) => (
              <motion.div
                key={unit.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
              >
                <GlassPanel className="p-4 flex flex-col items-center text-center gap-2.5">
                  <ProgressRing
                    percentage={unit.percentage}
                    size={64}
                    strokeWidth={6}
                    colorClass={
                      unit.total === 0
                        ? 'text-muted-foreground/30'
                        : unit.percentage >= 75
                          ? 'text-emerald-500'
                          : 'text-primary'
                    }
                  />
                  <div className="w-full">
                    <p className="text-xs font-extrabold text-primary uppercase tracking-wider">
                      Unit {unit.id}
                    </p>
                    <p className="text-[11px] font-medium text-muted-foreground truncate">
                      {unit.theme}
                    </p>
                  </div>
                </GlassPanel>
              </motion.div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp size={18} className="text-emerald-500" />
            <h2 className="text-lg font-heading font-extrabold text-foreground">
              Categories (5 Themes)
            </h2>
          </div>

          <GlassPanel className="p-5 space-y-5">
            {categoryMetrics.map((cat) => (
              <div key={cat.name} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{cat.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {cat.total} {cat.total === 1 ? 'question' : 'questions'} answered
                    </p>
                  </div>
                  <span className="text-base font-heading font-black text-foreground">
                    {cat.percentage}%
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${cat.percentage}%` }}
                    transition={{ duration: 0.6 }}
                    className={cn(
                      'h-full rounded-full',
                      cat.percentage >= 75
                        ? 'bg-emerald-500'
                        : 'bg-gradient-to-r from-primary to-amber-500'
                    )}
                  />
                </div>
              </div>
            ))}
          </GlassPanel>
        </section>
      </div>
    </div>
  );
}
