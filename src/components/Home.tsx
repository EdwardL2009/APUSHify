import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ClipboardCheck,
  Layers,
  Sparkles,
  Target,
  CheckCircle2,
  Flame,
} from 'lucide-react';
import { APUSH_UNITS, AppTab, UserProfile } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassButton, GlassCardButton, GlassPanel, ProgressRing } from './ui/glass';
import Logo from './Logo';

interface HomeProps {
  userProfile: UserProfile | null;
  setActiveTab: (tab: AppTab) => void;
  onJumpToUnitPractice: (unitId: string) => void;
}

export default function Home({
  userProfile,
  setActiveTab,
  onJumpToUnitPractice,
}: HomeProps) {
  const firstName = userProfile?.name?.split(' ')[0] || 'Scholar';
  const streak = userProfile?.streak ?? 0;

  // Unit the user has practiced most (highest total attempts)
  const nextReviewUnit = useMemo(() => {
    const progress = userProfile?.stats?.unitsProgress;
    if (!progress) return null;

    const practiced = Object.entries(progress)
      .filter(([, data]) => data && data.total > 0)
      .sort((a, b) => b[1].total - a[1].total);

    if (practiced.length === 0) return null;

    const [unitId, data] = practiced[0];
    const meta = APUSH_UNITS.find((u) => u.id === unitId);
    const percentage = Math.round((data.correct / data.total) * 100);

    return {
      id: unitId,
      meta,
      percentage,
      total: data.total,
    };
  }, [userProfile]);

  const practicedCount = useMemo(() => {
    const progress = userProfile?.stats?.unitsProgress;
    if (!progress) return 0;
    return APUSH_UNITS.filter((u) => (progress[u.id]?.total ?? 0) > 0).length;
  }, [userProfile]);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Greeting Header */}
      <header className="flex items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-4xl font-heading font-black text-foreground tracking-tight">
              Hey, {firstName}!
            </h1>
            <span className="text-2xl sm:text-3xl" aria-hidden="true">
              👋
            </span>
          </div>
          <p className="text-xs sm:text-sm font-medium text-muted-foreground">
            {userProfile?.school
              ? `${userProfile.school} • ${practicedCount}/9 units practiced`
              : `${practicedCount}/9 APUSH units practiced`}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="lg:hidden liquid-glass-subtle px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Flame size={14} className="text-amber-500" />
            <span>{streak}d</span>
          </div>
          <div className="lg:hidden">
            <Logo size="sm" showText={false} />
          </div>
        </div>
      </header>

      {/* Hero + Quick Links Adaptive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Next Review Summary or Welcome Prompt */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-7"
        >
          {nextReviewUnit ? (
            <GlassPanel className="p-6 sm:p-8 h-full flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
              <div className="space-y-4 text-center sm:text-left flex-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/12 dark:bg-white/14 text-primary dark:text-rose-200 text-[11px] font-bold uppercase tracking-wider">
                  <Target size={13} /> Next Review
                </div>
                <div className="space-y-1">
                  <h2 className="text-2xl sm:text-3xl font-heading font-black text-foreground">
                    {nextReviewUnit.meta?.title || `Unit ${nextReviewUnit.id}`}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Your most-practiced unit ({nextReviewUnit.total} recent{' '}
                    {nextReviewUnit.total === 1 ? 'question' : 'questions'})
                  </p>
                </div>
                <div className="pt-1">
                  <GlassButton
                    size="lg"
                    onClick={() => {
                      haptics.medium();
                      onJumpToUnitPractice(nextReviewUnit.id);
                    }}
                    className="w-full sm:w-auto"
                  >
                    Practice Unit {nextReviewUnit.id}
                    <ArrowRight size={17} />
                  </GlassButton>
                </div>
              </div>

              <div className="shrink-0">
                <ProgressRing
                  percentage={nextReviewUnit.percentage}
                  size={112}
                  strokeWidth={10}
                  colorClass="text-primary"
                  label="Accuracy"
                />
              </div>
            </GlassPanel>
          ) : (
            <GlassPanel
              refract={false}
              className="p-6 sm:p-8 h-full flex flex-col justify-between gap-6 bg-gradient-to-br from-primary/95 to-primary-dark text-white border-white/25"
            >
              <div className="space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-white text-[11px] font-bold uppercase tracking-wider">
                  <Sparkles size={13} /> Welcome to APUSHify
                </div>
                <h2 className="text-2xl sm:text-3xl font-heading font-black">
                  Start your first review session
                </h2>
                <p className="text-sm text-white/85 max-w-md leading-relaxed">
                  You have no practice history yet. Jump into a 5-question APUSH drill or review key concepts with flashcards to unlock your mastery insights.
                </p>
              </div>
              <div>
                <button
                  onClick={() => {
                    haptics.medium();
                    setActiveTab('mcq');
                  }}
                  className="inline-flex items-center gap-2 px-6 h-12 rounded-2xl bg-white text-primary font-bold text-sm shadow-lg hover:bg-white/95 active:scale-[0.98] transition cursor-pointer"
                >
                  Start Practicing
                  <ArrowRight size={17} />
                </button>
              </div>
            </GlassPanel>
          )}
        </motion.div>

        {/* Quick Links: Practice & Cards */}
        <div className="lg:col-span-5 grid grid-cols-2 lg:grid-cols-1 gap-4">
          <GlassCardButton
            onClick={() => {
              haptics.tap();
              setActiveTab('mcq');
            }}
            className="rounded-3xl p-5 sm:p-6 text-left flex flex-col sm:flex-row lg:flex-row items-start sm:items-center gap-4 group"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <ClipboardCheck size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base sm:text-lg font-heading font-extrabold text-foreground">
                  Practice
                </h3>
                <ArrowRight
                  size={16}
                  className="text-muted-foreground group-hover:translate-x-1 transition-transform hidden sm:block"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                5-question APUSH MCQs with Deep Dives
              </p>
            </div>
          </GlassCardButton>

          <GlassCardButton
            onClick={() => {
              haptics.tap();
              setActiveTab('flashcards');
            }}
            className="rounded-3xl p-5 sm:p-6 text-left flex flex-col sm:flex-row lg:flex-row items-start sm:items-center gap-4 group"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Layers size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base sm:text-lg font-heading font-extrabold text-foreground">
                  Cards
                </h3>
                <ArrowRight
                  size={16}
                  className="text-muted-foreground group-hover:translate-x-1 transition-transform hidden sm:block"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Interactive flip-cards for key concepts
              </p>
            </div>
          </GlassCardButton>
        </div>
      </div>

      {/* 9-Unit Overview */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-heading font-extrabold text-foreground">
              Units 1–9 Curriculum
            </h2>
            <p className="text-xs text-muted-foreground">
              Tap any historical period to jump straight into practice
            </p>
          </div>
          <span className="liquid-glass-subtle px-3 py-1 rounded-full text-[11px] font-bold text-primary">
            {practicedCount} / 9 Active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {APUSH_UNITS.map((unit) => {
            const prog = userProfile?.stats?.unitsProgress?.[unit.id];
            const hasPracticed = Boolean(prog && prog.total > 0);
            const acc = hasPracticed && prog ? Math.round((prog.correct / prog.total) * 100) : null;

            return (
              <GlassCardButton
                key={unit.id}
                bezelWidth={14}
                onClick={() => {
                  haptics.tap();
                  onJumpToUnitPractice(unit.id);
                }}
                className={cn(
                  'rounded-2xl p-4 text-left flex items-center justify-between gap-3 group',
                  hasPracticed
                    ? 'ring-1 ring-primary/30'
                    : 'opacity-90 hover:opacity-100'
                )}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={cn(
                      'w-11 h-11 rounded-xl flex items-center justify-center font-heading font-black text-lg shrink-0 transition-colors',
                      hasPracticed
                        ? 'liquid-btn-primary'
                        : 'liquid-glass-subtle text-muted-foreground group-hover:text-primary'
                    )}
                  >
                    {unit.id}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground leading-snug">{unit.theme}</p>
                    <p className="text-[11px] font-medium text-muted-foreground">{unit.era}</p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                  {hasPracticed && acc !== null ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                      <CheckCircle2 size={12} />
                      {acc}%
                    </span>
                  ) : (
                    <ArrowRight
                      size={16}
                      className="text-muted-foreground/60 group-hover:text-primary group-hover:translate-x-0.5 transition-all"
                    />
                  )}
                </div>
              </GlassCardButton>
            );
          })}
        </div>
      </section>
    </div>
  );
}
