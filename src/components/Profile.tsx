import { useRef, useState } from 'react';
import {
  Camera,
  Coins,
  Database,
  EyeOff,
  Flame,
  GraduationCap,
  LogOut,
  Mail,
  Moon,
  Pencil,
  Sun,
  Terminal,
} from 'lucide-react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { UserProfile, isUserAdmin } from '../types';
import { auth, db } from '../lib/firebase';
import {
  compressAvatarFile,
  getStreakFreezeStatus,
  normalizeCategory,
  normalizeUnit,
} from '../lib/utils';
import { haptics } from '../lib/haptics';
import { useCalmMode } from '../lib/preferences';
import { useMarloWallet } from '../lib/tokens';
import Marlo from './Marlo';
import Wardrobe, { HangerIcon } from './Wardrobe';
import { GlassButton } from './ui/glass';

export type ProfileView = 'me' | 'wardrobe';

interface ProfileProps {
  userProfile: UserProfile | null;
  isDark: boolean;
  toggleTheme: () => void;
  view: ProfileView;
  onViewChange: (view: ProfileView) => void;
}

export default function Profile({
  userProfile,
  isDark,
  toggleTheme,
  view,
  onViewChange,
}: ProfileProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [tempSchool, setTempSchool] = useState(userProfile?.school || '');
  const [savingSchool, setSavingSchool] = useState(false);
  const [calm, setCalm] = useCalmMode();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const wallet = useMarloWallet(userProfile?.uid);

  // Admin bulk notes importer state
  const [pastedJson, setPastedJson] = useState('');
  const [importing, setImporting] = useState(false);
  const [importLogs, setImportLogs] = useState<string[]>([]);
  const [importStats, setImportStats] = useState({ current: 0, total: 0 });

  const isAdmin = isUserAdmin(userProfile?.email, userProfile?.uid);

  const streak = userProfile?.streak ?? 0;
  const streakPerBadge = 5;
  const badge = Math.floor(streak / streakPerBadge) + 1;
  const daysIntoBadge = streak % streakPerBadge;
  const badgeProgressPct = (daysIntoBadge / streakPerBadge) * 100;
  const daysToNextBadge = streakPerBadge - daysIntoBadge;
  const freeze = getStreakFreezeStatus(userProfile?.streakFreezeDate);

  const openWardrobe = () => {
    haptics.tap();
    onViewChange('wardrobe');
    window.scrollTo({ top: 0 });
  };

  const closeWardrobe = () => {
    onViewChange('me');
    window.scrollTo({ top: 0 });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile) return;

    setUploadingAvatar(true);
    try {
      const compressedDataUrl = await compressAvatarFile(file, 256);
      await updateDoc(doc(db, 'users', userProfile.uid), { photoURL: compressedDataUrl });
      haptics.success();
      toast.success('Profile picture updated.');
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to update avatar.');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleSaveSchool = async () => {
    const trimmed = tempSchool.trim();
    if (!trimmed || !userProfile || savingSchool) return;
    setSavingSchool(true);
    try {
      await updateDoc(doc(db, 'users', userProfile.uid), { school: trimmed });
      haptics.success();
      toast.success('School saved.');
      setSchoolModalOpen(false);
    } catch {
      toast.error('Could not save school.');
    } finally {
      setSavingSchool(false);
    }
  };

  const handleLogout = async () => {
    haptics.medium();
    try {
      await auth.signOut();
      toast.success('Signed out.');
    } catch {
      toast.error('Failed to sign out.');
    }
  };

  const handleBulkImport = async () => {
    if (!pastedJson.trim() || importing) {
      toast.error('Paste a JSON array of notes first.');
      return;
    }

    setImporting(true);
    setImportLogs([]);
    setImportStats({ current: 0, total: 0 });

    try {
      const parsed = JSON.parse(pastedJson);
      const notesArray = Array.isArray(parsed) ? parsed : [parsed];
      setImportStats({ current: 0, total: notesArray.length });
      setImportLogs([`Parsed ${notesArray.length} note item(s). Starting import to /notes...`]);

      let successCount = 0;
      for (let i = 0; i < notesArray.length; i++) {
        const raw = notesArray[i];
        const content = String(raw?.content || '').trim();
        const title = String(raw?.title || `Untitled Note ${i + 1}`).trim();
        const unit = normalizeUnit(raw?.unit);
        const category = normalizeCategory(raw?.category);

        if (!content) {
          setImportLogs((prev) => [...prev, `Skipped item ${i + 1}: empty content.`]);
          setImportStats({ current: i + 1, total: notesArray.length });
          continue;
        }

        try {
          await addDoc(collection(db, 'notes'), {
            userId: String(raw?.userId || userProfile?.uid || 'admin'),
            title,
            content,
            unit,
            category,
            createdAt: serverTimestamp(),
          });
          successCount++;
          setImportLogs((prev) => [
            ...prev,
            `[${i + 1}/${notesArray.length}] Imported "${title}" (Unit ${unit}, ${category})`,
          ]);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          setImportLogs((prev) => [...prev, `[${i + 1}] Error: ${msg}`]);
        }
        setImportStats({ current: i + 1, total: notesArray.length });
      }

      setImportLogs((prev) => [
        ...prev,
        `Finished: ${successCount} of ${notesArray.length} notes added.`,
      ]);
      toast.success(`Imported ${successCount} notes.`);
      if (successCount > 0) setPastedJson('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      setImportLogs([`JSON Error: ${msg}`]);
      toast.error('Invalid JSON format.');
    } finally {
      setImporting(false);
    }
  };

  if (view === 'wardrobe') {
    return <Wardrobe userProfile={userProfile} onBack={closeWardrobe} />;
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <header>
        <h1 className="text-3xl sm:text-4xl font-heading text-foreground">Me</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Your Marlo, profile, and settings.
        </p>
      </header>

      {/* Marlo at the top, with the study streak under him */}
      <section
        aria-label="Marlo and study streak"
        className="bg-card border border-border rounded-2xl overflow-hidden"
      >
        <div className="relative bg-[var(--flat-fill)] px-5 pt-8 pb-4 sm:pt-10 sm:pb-6 min-h-[230px] sm:min-h-[300px] flex items-center justify-center">
          <span
            className="absolute top-4 right-4 text-xs font-medium text-muted-foreground tabular-nums inline-flex items-center gap-1.5"
            aria-label={`${wallet.balance} tokens`}
          >
            <Coins size={14} className="text-accent" aria-hidden="true" />
            {wallet.balance} tokens
          </span>

          <div className="flex items-center justify-center gap-2 sm:gap-5">
            <Marlo
              look={wallet.equipped}
              state="idle"
              size={190}
              widthClassName="w-[150px] sm:w-[190px]"
              className="items-center"
            />
            <button
              type="button"
              onClick={openWardrobe}
              className="flex flex-col items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] rounded-2xl bg-card border border-border px-3.5 py-3 text-foreground cursor-pointer transition-colors hover:border-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <HangerIcon size={26} />
              <span className="text-xs font-semibold leading-none">Wardrobe</span>
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-3 border-t border-border">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Flame size={22} className="text-accent shrink-0" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-muted-foreground">Study streak</p>
                <p className="font-heading text-3xl leading-none text-foreground tabular-nums mt-1">
                  {streak} {streak === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-accent tabular-nums">
              Streak badge {badge}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>Progress to badge {badge + 1}</span>
              <span className="tabular-nums">
                {daysIntoBadge} / {streakPerBadge} days
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-accent-track overflow-hidden">
              <div
                className="h-full rounded-full bg-accent-fill"
                style={{ width: `${badgeProgressPct}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {daysToNextBadge} more streak {daysToNextBadge === 1 ? 'day' : 'days'} to badge{' '}
              {badge + 1}.
            </p>
            <p className="text-xs text-muted-foreground">
              {freeze.available
                ? 'Streak freeze ready: it saves your streak if you miss one day.'
                : `Streak freeze recharges in ${freeze.daysUntil} ${freeze.daysUntil === 1 ? 'day' : 'days'}.`}
            </p>
          </div>
        </div>
      </section>

      {/* Profile */}
      <section
        aria-label="Profile"
        className="bg-card border border-border rounded-2xl p-5 flex items-center gap-4"
      >
        <div className="relative shrink-0">
          <div className="w-[72px] h-[72px] rounded-xl overflow-hidden bg-[var(--flat-fill)] border border-border flex items-center justify-center">
            {userProfile?.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.name || 'User avatar'}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-heading text-4xl text-accent">
                {userProfile?.name?.charAt(0)?.toUpperCase() || 'U'}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingAvatar}
            aria-label="Change profile picture"
            className="absolute -bottom-2 -right-2 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full liquid-btn-primary flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <Camera size={16} aria-hidden="true" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarUpload}
          />
        </div>

        <div className="min-w-0">
          <h2 className="font-heading text-2xl text-foreground truncate">
            {userProfile?.name || 'Student'}
          </h2>
          <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1.5 max-w-full">
            <GraduationCap size={15} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{userProfile?.school || 'No school set'}</span>
          </p>
          <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 max-w-full">
            <Mail size={13} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{userProfile?.email || 'No email linked'}</span>
          </p>
        </div>
      </section>

      {/* Settings that can be changed */}
      <section aria-label="Settings" className="space-y-3">
        <h2 className="font-heading text-2xl sm:text-3xl text-foreground">Settings</h2>

        <div className="bg-card border border-border rounded-2xl overflow-hidden">
          <div className="divide-y divide-border">
            <button
              type="button"
              onClick={() => {
                haptics.tap();
                setTempSchool(userProfile?.school || '');
                setSchoolModalOpen(true);
              }}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[var(--flat-fill)] transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <GraduationCap
                  size={18}
                  className="text-muted-foreground shrink-0"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">School</span>
                  <span className="block text-xs text-muted-foreground truncate">
                    {userProfile?.school || 'Set your school'}
                  </span>
                </span>
              </span>
              <Pencil size={15} className="text-muted-foreground shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                haptics.tap();
                toggleTheme();
              }}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[var(--flat-fill)] transition-colors"
            >
              <span className="flex items-center gap-3">
                {isDark ? (
                  <Moon size={18} className="text-muted-foreground shrink-0" aria-hidden="true" />
                ) : (
                  <Sun size={18} className="text-muted-foreground shrink-0" aria-hidden="true" />
                )}
                <span>
                  <span className="block text-sm font-semibold text-foreground">Theme</span>
                  <span className="block text-xs text-muted-foreground">
                    {isDark ? 'Dark appearance' : 'Light appearance'}
                  </span>
                </span>
              </span>
              <span className="text-xs font-semibold text-accent shrink-0">Switch</span>
            </button>

            <button
              type="button"
              aria-pressed={calm}
              onClick={() => {
                haptics.tap();
                setCalm(!calm);
              }}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[var(--flat-fill)] transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <EyeOff size={18} className="text-muted-foreground shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">Quiet mode</span>
                  <span className="block text-xs text-muted-foreground">
                    {calm
                      ? 'Marlo is hidden in study screens; less motion'
                      : 'Marlo is shown; gentle motion'}
                  </span>
                </span>
              </span>
              <span className="text-xs font-semibold text-accent shrink-0">
                {calm ? 'On' : 'Off'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full px-4 sm:px-5 py-3.5 flex items-center gap-3 text-left cursor-pointer hover:bg-clay-tint transition-colors"
            >
              <LogOut size={18} className="text-clay-ink shrink-0" aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-clay-ink">Log out</span>
                <span className="block text-xs text-muted-foreground">
                  End this session on this device
                </span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Admin-only bulk notes importer */}
      {isAdmin && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-accent">
            <Database size={16} aria-hidden="true" />
            Bulk note import
          </div>

          <div className="bg-card border border-border rounded-2xl p-4 sm:p-5 space-y-4">
            <div>
              <h3 className="font-heading text-2xl text-foreground">
                Import notes from JSON
              </h3>
              <p className="text-sm text-muted-foreground mt-0.5">
                Paste an array of notes with title, content, unit (1–9), and category.
              </p>
            </div>

            <textarea
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              disabled={importing}
              placeholder='[{"title":"Reconstruction Era","content":"...","unit":"5","category":"Domestic Policy"}]'
              className="w-full h-36 rounded-xl bg-[var(--flat-fill)] border border-border p-3.5 font-mono text-xs text-foreground outline-none focus:ring-2 focus:ring-accent/30 resize-y placeholder:text-muted-foreground/70"
            />

            {importing && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-muted-foreground tabular-nums">
                  <span>Importing notes…</span>
                  <span>
                    {importStats.current} / {importStats.total}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-accent-track overflow-hidden">
                  <div
                    className="h-full bg-accent-fill transition-all"
                    style={{
                      width: `${(importStats.current / Math.max(1, importStats.total)) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {importLogs.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5">
                  <Terminal size={13} aria-hidden="true" />
                  Import log
                </p>
                <div className="rounded-xl bg-[#1c1917] text-[#f2ede5] p-3.5 font-mono text-[11px] max-h-40 overflow-y-auto space-y-1">
                  {importLogs.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            <GlassButton
              onClick={handleBulkImport}
              disabled={importing || !pastedJson.trim()}
            >
              {importing ? 'Importing notes...' : 'Import notes'}
            </GlassButton>
          </div>
        </section>
      )}

      {/* School edit modal */}
      {schoolModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Update school"
        >
          <div
            onClick={() => setSchoolModalOpen(false)}
            className="absolute inset-0 bg-black/50"
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-sm bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-lg">
            <div className="space-y-1">
              <h3 className="font-heading text-2xl text-foreground">Update school</h3>
              <p className="text-sm text-muted-foreground">
                Enter your high school or institution name.
              </p>
            </div>

            <input
              type="text"
              value={tempSchool}
              onChange={(e) => setTempSchool(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveSchool()}
              placeholder="e.g., Ridgewood High School"
              autoFocus
              className="w-full h-12 px-4 rounded-[10px] bg-[var(--flat-fill)] border border-border text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-accent/30"
            />

            <div className="flex gap-3">
              <GlassButton
                variant="ghost"
                onClick={() => setSchoolModalOpen(false)}
                className="flex-1"
              >
                Cancel
              </GlassButton>
              <GlassButton
                onClick={handleSaveSchool}
                disabled={savingSchool || !tempSchool.trim()}
                className="flex-1"
              >
                {savingSchool ? 'Saving...' : 'Save'}
              </GlassButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
