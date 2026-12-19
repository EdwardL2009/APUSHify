import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Camera,
  Database,
  Flame,
  GraduationCap,
  LogOut,
  Mail,
  Moon,
  Sun,
  Terminal,
  UploadCloud,
  Pencil,
} from 'lucide-react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { toast } from 'sonner';
import { UserProfile, isUserAdmin } from '../types';
import { auth, db } from '../lib/firebase';
import { compressAvatarFile, normalizeCategory, normalizeUnit } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassButton, GlassCardButton, GlassPanel } from './ui/glass';

interface ProfileProps {
  userProfile: UserProfile | null;
  isDark: boolean;
  toggleTheme: () => void;
}

export default function Profile({ userProfile, isDark, toggleTheme }: ProfileProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [schoolModalOpen, setSchoolModalOpen] = useState(false);
  const [tempSchool, setTempSchool] = useState(userProfile?.school || '');
  const [savingSchool, setSavingSchool] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Admin bulk notes importer state
  const [pastedJson, setPastedJson] = useState('');
  const [importing, setImporting] = useState(false);
  const [importLogs, setImportLogs] = useState<string[]>([]);
  const [importStats, setImportStats] = useState({ current: 0, total: 0 });

  const isAdmin = isUserAdmin(userProfile?.email, userProfile?.uid);

  const streak = userProfile?.streak ?? 0;
  const streakPerLevel = 5;
  const level = Math.floor(streak / streakPerLevel) + 1;
  const daysIntoLevel = streak % streakPerLevel;
  const levelProgressPct = (daysIntoLevel / streakPerLevel) * 100;
  const daysToNextLevel = streakPerLevel - daysIntoLevel;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile) return;

    setUploadingAvatar(true);
    try {
      const compressedDataUrl = await compressAvatarFile(file, 256);
      await updateDoc(doc(db, 'users', userProfile.uid), { photoURL: compressedDataUrl });
      haptics.success();
      toast.success('Profile picture updated!');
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
      toast.success('School updated!');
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
      toast.success(`Imported ${successCount} study notes!`);
      if (successCount > 0) setPastedJson('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      setImportLogs([`JSON Error: ${msg}`]);
      toast.error('Invalid JSON format.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-4xl font-heading font-black text-foreground">
          Profile & Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your account, study streak, and appearance preferences.
        </p>
      </header>

      {/* Top Grid: Identity + Streak & Level */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <GlassPanel className="lg:col-span-5 p-6 flex flex-col items-center text-center gap-4">
          <div className="relative">
            <div className="w-28 h-28 rounded-[2rem] overflow-hidden liquid-glass-subtle border-2 border-white/60 dark:border-white/15 flex items-center justify-center shadow-lg">
              {userProfile?.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.name || 'User avatar'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl font-heading font-black text-primary">
                  {userProfile?.name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
              )}
            </div>

            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingAvatar}
              aria-label="Change profile picture"
              className="absolute -bottom-2 -right-2 w-10 h-10 rounded-2xl liquid-btn-primary flex items-center justify-center shadow-lg cursor-pointer"
            >
              <Camera size={17} />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarUpload}
            />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-heading font-black text-foreground">
              {userProfile?.name || 'Student'}
            </h2>
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-subtle text-xs font-semibold text-muted-foreground">
              <GraduationCap size={14} className="text-primary" />
              {userProfile?.school || 'No school set'}
            </p>
          </div>
        </GlassPanel>

        <GlassPanel className="lg:col-span-7 p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <Flame size={24} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Study Streak
                </p>
                <p className="text-2xl sm:text-3xl font-heading font-black text-foreground">
                  {streak} {streak === 1 ? 'Day' : 'Days'}
                </p>
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-primary/12 text-primary font-heading font-black text-base">
              Level {level}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-muted-foreground">Progress to Level {level + 1}</span>
              <span className="text-foreground">
                {daysIntoLevel} / {streakPerLevel} days
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${levelProgressPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-primary to-amber-500"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {daysToNextLevel} more streak {daysToNextLevel === 1 ? 'day' : 'days'} until Level{' '}
              {level + 1}
            </p>
          </div>
        </GlassPanel>
      </div>

      {/* Settings Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCardButton
          bezelWidth={16}
          onClick={() => {
            haptics.tap();
            setTempSchool(userProfile?.school || '');
            setSchoolModalOpen(true);
          }}
          className="rounded-2xl p-5 flex items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <GraduationCap size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-foreground">School Name</p>
              <p className="text-xs text-muted-foreground truncate">
                {userProfile?.school || 'Set your school'}
              </p>
            </div>
          </div>
          <Pencil size={16} className="text-muted-foreground shrink-0" />
        </GlassCardButton>

        <GlassCardButton
          bezelWidth={16}
          onClick={() => {
            haptics.tap();
            toggleTheme();
          }}
          className="rounded-2xl p-5 flex items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
              {isDark ? <Moon size={20} /> : <Sun size={20} />}
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">Theme</p>
              <p className="text-xs text-muted-foreground">
                {isDark ? 'Dark Liquid Glass' : 'Light Liquid Glass'}
              </p>
            </div>
          </div>
          <span className="liquid-glass-subtle px-3 py-1 rounded-full text-xs font-bold text-primary">
            Switch
          </span>
        </GlassCardButton>

        <GlassPanel className="rounded-2xl p-5 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-primary/12 text-primary flex items-center justify-center shrink-0">
            <Mail size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground">Account Email</p>
            <p className="text-xs text-muted-foreground truncate">
              {userProfile?.email || 'No email linked'}
            </p>
          </div>
        </GlassPanel>

        <GlassButton
          variant="danger"
          onClick={handleLogout}
          className="h-auto rounded-2xl p-5 justify-between text-left"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 flex items-center justify-center shrink-0">
              <LogOut size={20} />
            </div>
            <div>
              <p className="text-sm font-bold">Log Out</p>
              <p className="text-xs opacity-80 font-normal">End your current session</p>
            </div>
          </div>
        </GlassButton>
      </div>

      {/* Admin-only Bulk Notes Importer */}
      {isAdmin && (
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <Database size={14} /> Admin Bulk Note Importer
          </div>

          <GlassPanel className="p-5 sm:p-6 space-y-4 border border-amber-500/25">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                <UploadCloud size={20} />
              </div>
              <div>
                <h3 className="text-base font-heading font-bold text-foreground">
                  Import JSON Notes to Shared Library
                </h3>
                <p className="text-xs text-muted-foreground">
                  Paste a JSON array of notes with title, content, unit (1–9), and category.
                </p>
              </div>
            </div>

            <textarea
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              disabled={importing}
              placeholder='[{"title":"Reconstruction Era","content":"...","unit":"5","category":"Domestic Policy"}]'
              className="w-full h-36 rounded-2xl liquid-glass-subtle p-4 font-mono text-xs text-foreground outline-none focus:ring-2 focus:ring-amber-500/40 resize-y"
            />

            {importing && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                  <span>Importing notes…</span>
                  <span>
                    {importStats.current} / {importStats.total}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{
                      width: `${(importStats.current / Math.max(1, importStats.total)) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {importLogs.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground inline-flex items-center gap-1.5">
                  <Terminal size={12} /> Import Log
                </p>
                <div className="rounded-2xl bg-slate-950 text-slate-200 p-3.5 font-mono text-[11px] max-h-40 overflow-y-auto space-y-1">
                  {importLogs.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            <GlassButton
              onClick={handleBulkImport}
              disabled={importing || !pastedJson.trim()}
              className="w-full sm:w-auto bg-gradient-to-r from-amber-500 to-amber-600 shadow-amber-500/25"
            >
              {importing ? 'Importing Notes...' : 'Import Notes JSON'}
            </GlassButton>
          </GlassPanel>
        </section>
      )}

      {/* School Edit Modal */}
      <AnimatePresence>
        {schoolModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSchoolModalOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="relative z-10 w-full max-w-sm"
            >
              <GlassPanel className="p-6 sm:p-7 space-y-5">
                <div className="space-y-1 text-center">
                  <h3 className="text-xl font-heading font-extrabold text-foreground">
                    Update School
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Enter your high school or institution name
                  </p>
                </div>

                <input
                  type="text"
                  value={tempSchool}
                  onChange={(e) => setTempSchool(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveSchool()}
                  placeholder="e.g., Ridgewood High School"
                  autoFocus
                  className="w-full h-12 px-4 rounded-2xl liquid-glass-subtle text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/40"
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
                    variant="emerald"
                    onClick={handleSaveSchool}
                    disabled={savingSchool || !tempSchool.trim()}
                    className="flex-1"
                  >
                    {savingSchool ? 'Saving...' : 'Save'}
                  </GlassButton>
                </div>
              </GlassPanel>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
