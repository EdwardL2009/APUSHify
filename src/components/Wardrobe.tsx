import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Coins } from 'lucide-react';
import { toast } from 'sonner';
import { UserProfile } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import {
  DAILY_GOAL,
  TOKEN_REWARDS,
  buyItem,
  equipItem,
  getAnsweredToday,
  useMarloWallet,
} from '../lib/tokens';
import {
  MARLO_SLOTS,
  SLOT_LABELS,
  getLookName,
  getMarloItem,
  isItemOwned,
  itemsForSlot,
  lookWithItem,
  normalizeLook,
  singleItemLook,
  type MarloItem,
  type MarloSlot,
} from '../lib/wardrobe';
import Marlo from './Marlo';
import { GlassButton } from './ui/glass';

/** Simple clothes hanger mark for the Wardrobe button. */
export function HangerIcon({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 8.6V6.4a2.1 2.1 0 1 1 2.1-2.1" />
      <path d="M12 8.6 3.4 15.2A1.5 1.5 0 0 0 4.3 18h15.4a1.5 1.5 0 0 0 .9-2.8L12 8.6Z" />
    </svg>
  );
}

interface WardrobeProps {
  userProfile: UserProfile | null;
  onBack: () => void;
}

export default function Wardrobe({ userProfile, onBack }: WardrobeProps) {
  const wallet = useMarloWallet(userProfile?.uid);
  const [slot, setSlot] = useState<MarloSlot>('hat');
  const [previewId, setPreviewId] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const equippedLook = useMemo(() => normalizeLook(wallet.equipped), [wallet.equipped]);
  const items = useMemo(() => itemsForSlot(slot), [slot]);
  const previewItem = previewId ? getMarloItem(previewId) : null;
  const previewLook = previewItem
    ? lookWithItem(equippedLook, previewItem)
    : equippedLook;

  const answeredToday = getAnsweredToday(wallet);
  const owns = (item: MarloItem) => isItemOwned(item, wallet.ownedItems);

  const ownedCount = (nextSlot: MarloSlot) =>
    itemsForSlot(nextSlot).filter(owns).length;

  const selectSlot = (nextSlot: MarloSlot) => {
    if (nextSlot === slot) return;
    haptics.tap();
    setSlot(nextSlot);
    setPreviewId(null);
  };

  const handleItemTap = (item: MarloItem) => {
    haptics.tap();
    if (owns(item)) {
      setPreviewId(null);
      if (equippedLook[item.slot] !== item.id) {
        equipItem(userProfile?.uid, item);
      }
      return;
    }
    setPreviewId((current) => (current === item.id ? null : item.id));
  };

  const handleBuy = (item: MarloItem) => {
    const result = buyItem(userProfile?.uid, item);
    if (result.ok) {
      haptics.success();
      setPreviewId(null);
      toast.success(`${item.name} unlocked.`, {
        description: 'Marlo is wearing it now.',
      });
    } else {
      haptics.error();
      toast.error(`${result.shortfall} more tokens needed.`, {
        description: 'Earn tokens by studying. They cannot be bought.',
      });
    }
  };

  const previewShortfall = previewItem
    ? Math.max(0, previewItem.price - wallet.balance)
    : 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-3">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            onBack();
          }}
          className="tap-44 inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-[var(--flat-fill)] cursor-pointer"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Me
        </button>

        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl leading-none text-foreground">
              Wardrobe
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose a new look for Marlo: a hat, a shirt, and a bottom. Each piece costs tokens.
            </p>
          </div>
          <span
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground tabular-nums"
            aria-label={`${wallet.balance} tokens`}
          >
            <Coins size={15} className="text-accent" aria-hidden="true" />
            {wallet.balance} tokens
          </span>
        </div>
      </header>

      {/* Marlo preview */}
      <section
        aria-label="Marlo preview"
        className="bg-card border border-border rounded-2xl overflow-hidden"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 relative min-h-[230px] sm:min-h-[300px] bg-[var(--flat-fill)] flex items-center justify-center px-5 pt-8 pb-5">
            <Marlo
              look={previewLook}
              state="idle"
              size={190}
              widthClassName="w-[150px] sm:w-[190px]"
              className="items-center"
            />
          </div>

          <div className="md:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-4">
            {previewItem ? (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Trying on · {SLOT_LABELS[previewItem.slot]}
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl leading-tight text-balance text-foreground">
                  {previewItem.name}
                </h2>
                <p className="text-xs font-medium text-muted-foreground">
                  {previewItem.periodTag}
                </p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {previewItem.note}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Wearing now</p>
                <h2 className="font-serif text-2xl sm:text-3xl leading-tight text-balance text-foreground">
                  {getLookName(equippedLook)}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Tap an owned piece to wear it. Tap a locked piece to try it on.
                </p>
              </div>
            )}

            {previewItem && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {previewShortfall > 0 ? (
                    <div className="h-11 px-4 rounded-[10px] bg-[var(--flat-fill)] inline-flex items-center gap-2 text-sm font-medium text-foreground whitespace-nowrap">
                      <Coins size={16} className="text-accent" aria-hidden="true" />
                      Need <span className="tabular-nums">{previewShortfall}</span> more tokens
                    </div>
                  ) : (
                    <GlassButton size="md" onClick={() => handleBuy(previewItem)}>
                      <Coins size={16} aria-hidden="true" />
                      Unlock for <span className="tabular-nums">{previewItem.price}</span> tokens
                    </GlassButton>
                  )}
                  <GlassButton
                    variant="ghost"
                    size="md"
                    onClick={() => {
                      haptics.tap();
                      setPreviewId(null);
                    }}
                  >
                    Cancel
                  </GlassButton>
                </div>

                {previewShortfall === 0 && (
                  <p className="text-xs text-muted-foreground">
                    You have enough tokens for this piece. Tokens come from studying only.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Wardrobe items */}
      <section aria-label="Wardrobe items" className="space-y-3">
        <div
          role="group"
          aria-label="Clothing type"
          className="grid grid-cols-3 gap-1 rounded-full bg-[var(--flat-fill)] p-1.5"
        >
          {MARLO_SLOTS.map((nextSlot) => {
            const active = nextSlot === slot;
            return (
              <button
                key={nextSlot}
                type="button"
                aria-pressed={active}
                onClick={() => selectSlot(nextSlot)}
                className={cn(
                  'h-11 rounded-full px-1.5 sm:px-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap',
                  active
                    ? 'bg-accent-fill text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {SLOT_LABELS[nextSlot]}
                <span
                  className={cn(
                    'text-[11px] font-medium tabular-nums',
                    active ? 'text-accent-foreground/80' : 'text-muted-foreground'
                  )}
                >
                  {ownedCount(nextSlot)}/{itemsForSlot(nextSlot).length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {items.map((item) => {
            const owned = isItemOwned(item, wallet.ownedItems);
            const equipped = equippedLook[item.slot] === item.id;
            const previewing = previewId === item.id;
            const actionLabel = equipped
              ? `${item.name}, equipped`
              : owned
                ? `Wear ${item.name}`
                : `Try on ${item.name}, ${item.price} tokens`;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleItemTap(item)}
                aria-pressed={owned ? undefined : previewing}
                aria-label={actionLabel}
                className={cn(
                  'rounded-xl border p-3 flex flex-col gap-2.5 text-left transition-colors cursor-pointer',
                  previewing
                    ? 'bg-accent-tint border-accent'
                    : 'bg-[var(--flat-fill)] border-transparent hover:border-border'
                )}
              >
                <span className="w-full rounded-lg py-1.5 flex items-center justify-center">
                  <Marlo look={singleItemLook(item.id)} state="idle" size={84} animated={false} />
                </span>

                <span className="space-y-0.5">
                  <span className="block font-serif text-xl leading-tight text-balance text-foreground">
                    {item.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">{item.periodTag}</span>
                </span>

                <span className="mt-auto flex items-center justify-between gap-2 pt-1">
                  {equipped ? (
                    <span className="text-xs font-semibold text-sage-ink inline-flex items-center gap-1 whitespace-nowrap">
                      <Check size={12} aria-hidden="true" />
                      Equipped
                    </span>
                  ) : owned ? (
                    <span className="text-xs font-medium text-accent whitespace-nowrap">Owned</span>
                  ) : (
                    <span className="text-xs font-medium text-foreground tabular-nums inline-flex items-center gap-1 whitespace-nowrap">
                      <Coins size={12} className="text-accent" aria-hidden="true" />
                      {item.price}
                    </span>
                  )}

                  <span
                    className={cn(
                      'text-xs font-semibold whitespace-nowrap',
                      previewing ? 'text-accent' : 'text-muted-foreground'
                    )}
                  >
                    {previewing ? 'Trying on' : equipped ? 'Wearing' : owned ? 'Wear' : 'Try on'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 text-sm text-muted-foreground space-y-1">
          <p>
            Earn tokens by studying: finish a practice set (+{TOKEN_REWARDS.practiceSession}),
            reach the daily goal (+{TOKEN_REWARDS.dailyGoal}), review 5 cards (+
            {TOKEN_REWARDS.reviewClear}), or clear a mastery milestone (+
            {TOKEN_REWARDS.masteryMilestone}). Tokens cannot be bought.
          </p>
          <p className="text-xs tabular-nums">
            Daily goal: {answeredToday}/{DAILY_GOAL} questions today.
          </p>
        </div>
      </section>
    </div>
  );
}
