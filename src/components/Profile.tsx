import { UserProfile } from '../types';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { LogOut, Settings, Shield, Mail, Moon, Sun, ChevronRight, Flame, GraduationCap, Sparkles, Camera, Brain, Database, UploadCloud, Terminal, ShieldAlert, Activity, CheckCircle2, Trash2, Copy, ChevronDown, RefreshCw } from 'lucide-react';
import { doc, updateDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { logger, DiagnosticLog } from '../lib/logger';
import { testConnection } from '../lib/firebase';
import { useEffect, useState, useRef } from 'react';
import Logo from './Logo';

export default function Profile({ userProfile, isDark, toggleTheme }: { userProfile: UserProfile | null, isDark: boolean, toggleTheme: () => void }) {
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [tempSchool, setTempSchool] = useState(userProfile?.school || '');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streak = userProfile?.streak || 0;

  // Bulk Seed States
  const [pastedJson, setPastedJson] = useState('');
  const [isImportingData, setIsImportingData] = useState(false);
  const [importLogs, setImportLogs] = useState<string[]>([]);
  const [importStats, setImportStats] = useState({ current: 0, total: 0 });

  // Diagnostics & Troubleshooter States
  const [diagnosticLogs, setDiagnosticLogs] = useState<DiagnosticLog[]>(logger.getLogs());
  const [isTestingDb, setIsTestingDb] = useState(false);
  const [expandedLogIndex, setExpandedLogIndex] = useState<number | null>(null);

  useEffect(() => {
    setDiagnosticLogs(logger.getLogs());
    const unsubscribe = logger.subscribe(() => {
      setDiagnosticLogs(logger.getLogs());
    });
    return unsubscribe;
  }, []);

  // Security authorization checks
  const isAdmin = userProfile?.email === 'youjialiu2009@gmail.com' || userProfile?.uid === 'Le4tIt0AR6ZkzCRI3y4lylSKkeQ2';
  
  // Calculate level based on streak (e.g., level up every 5 days)
  const streakPerLevel = 5;
  const level = Math.floor(streak / streakPerLevel) + 1;
  const progressToNextLevel = (streak % streakPerLevel) / streakPerLevel * 100;

  const handleLogout = () => {
    toast.promise(auth.signOut(), {
      loading: 'Ending session...',
      success: 'See you next time!',
      error: 'Logout failed'
    });
  };

  const handleSchoolChange = async () => {
    if (tempSchool.trim() !== "" && userProfile) {
      try {
        const userRef = doc(db, 'users', userProfile.uid);
        await updateDoc(userRef, { school: tempSchool.trim() });
        toast.success("School updated successfully!");
        setIsSchoolModalOpen(false);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      }
    }
  };

  const handleProfilePicChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && userProfile) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        try {
          const userRef = doc(db, 'users', userProfile.uid);
          await updateDoc(userRef, { photoURL: dataUrl });
          toast.success("Profile picture updated!");
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const showActionNotImplemented = (label: string) => {
    toast.info(`${label} is coming soon!`, {
      description: "We're currently refining this feature for the best experience."
    });
  };

  const handleBulkImport = async () => {
    if (!pastedJson.trim()) {
      toast.error("Please paste some valid JSON notes array first!");
      return;
    }
    setIsImportingData(true);
    setImportLogs([]);
    setImportStats({ current: 0, total: 0 });

    try {
      let parsed: any;
      try {
        parsed = JSON.parse(pastedJson);
      } catch (err: any) {
        throw new Error(`JSON parsing failed: ${err.message}`);
      }

      const notesArray = Array.isArray(parsed) ? parsed : [parsed];
      setImportStats({ current: 0, total: notesArray.length });
      setImportLogs(prev => [...prev, `🔍 Parsed ${notesArray.length} items successfully. Initiating bulk write to collective database...`]);

      let successCount = 0;
      for (let i = 0; i < notesArray.length; i++) {
        const rawNote = notesArray[i];
        
        // Setup high-fidelity clean note schema compliant with App type definition
        const noteData = {
          userId: rawNote.userId || userProfile?.uid || 'admin_student_01',
          title: rawNote.title || 'Untitled Lecture note',
          content: rawNote.content || '',
          unit: String(rawNote.unit || '1'),
          category: rawNote.category || 'Other',
          createdAt: serverTimestamp(),
        };

        if (!noteData.content.trim()) {
          setImportLogs(prev => [...prev, `⚠️ [Item ${i+1}] skipped: Content body cannot be empty.`]);
          continue;
        }

        try {
          await addDoc(collection(db, 'notes'), noteData);
          successCount++;
          setImportLogs(prev => [...prev, `⚡ [Item ${i+1}/${notesArray.length}] "${noteData.title}" written successfully.`]);
          setImportStats(prev => ({ ...prev, current: i + 1 }));
        } catch (error: any) {
          setImportLogs(prev => [...prev, `❌ [Item ${i+1}] failed to write: ${error.message}`]);
        }
      }

      setImportLogs(prev => [...prev, `🎉 Seeding process complete! Added ${successCount} notes directly to the Firestore "notes" collection.`]);
      toast.success(`Collective intelligence populated with ${successCount} notes!`);
      setPastedJson('');
    } catch (e: any) {
      setImportLogs(prev => [...prev, `🔴 System Error: ${e.message}`]);
      toast.error('Synthesis initialization failed. Check format.');
    } finally {
      setIsImportingData(false);
    }
  };

  const settingsGroups = [
    {
      title: "App Settings",
      items: [
        { icon: GraduationCap, label: "My School", sub: userProfile?.school || "Not set", action: () => { setTempSchool(userProfile?.school || ''); setIsSchoolModalOpen(true); }, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20" },
        { icon: isDark ? Sun : Moon, label: "Appearance", sub: isDark ? "Light Theme" : "Dark Theme", action: toggleTheme, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/20" },
        { icon: Settings, label: "My Preferences", sub: "Adjust your experience", action: () => showActionNotImplemented("Preferences"), color: "text-indigo-500", bg: "bg-indigo-50 dark:bg-indigo-950/20" },
      ]
    },
    {
      title: "My Account",
      items: [
        { icon: Mail, label: "My Email", sub: userProfile?.email || "No email", action: () => showActionNotImplemented("Email Settings"), color: "text-rose-500", bg: "bg-rose-50 dark:bg-rose-950/20" },
        { icon: Shield, label: "Privacy", sub: "Privacy & Rules", action: () => showActionNotImplemented("Privacy Controls"), color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20" },
      ]
    }
  ];

  return (
    <div className="space-y-12 py-8 animate-in fade-in zoom-in duration-700 relative overflow-hidden">
      {/* AI Design Background */}
      <div className="absolute top-40 right-[-10%] opacity-[0.03] pointer-events-none rotate-12">
        <Brain size={300} />
      </div>
      <div className="absolute top-20 left-[-5%] opacity-[0.02] pointer-events-none -rotate-12">
        <Logo size="xl" showText={false} />
      </div>

      <header className="flex flex-col items-center space-y-10 pt-4 relative z-10">
        <div className="relative group">
          <motion.div 
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="absolute -inset-1 bg-gradient-to-tr from-primary via-gold to-primary rounded-[3rem] blur-xl opacity-20"
          />
          <Avatar className="w-40 h-40 border-8 border-white dark:border-border/50 shadow-2xl relative z-10 rounded-[3rem]">
            <AvatarImage src={userProfile?.photoURL || ''} />
            <AvatarFallback className="bg-muted dark:bg-muted/50 text-muted-foreground text-5xl font-black rounded-none">
              {userProfile?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-4 -right-4 p-4 bg-primary text-white shadow-xl border-4 border-white dark:border-background z-20 rounded-3xl hover:rotate-12 transition-transform active:scale-95"
          >
            <Camera size={24} />
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*"
            onChange={handleProfilePicChange}
          />
        </div>
        
        <div className="text-center space-y-3">
          <h2 className="text-4xl font-black text-primary tracking-tight">{userProfile?.name}</h2>
          <div className="flex items-center justify-center gap-2 px-4 py-2 bg-muted dark:bg-primary/10 rounded-full border border-border transition-colors">
            <GraduationCap size={16} className="text-primary" />
            <p className="text-xs font-bold text-foreground tracking-tight">Student at {userProfile?.school || 'The Academy'}</p>
          </div>
        </div>
      </header>

      {/* Streak & Progression Card */}
      <section className="space-y-6 px-2">
        <Card className="modern-card p-6 sm:p-10 bg-white dark:bg-card overflow-hidden relative border-none shadow-2xl shadow-primary/5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
            <div className="space-y-4 flex-1 w-full text-center sm:text-left">
          <div className="flex flex-col items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
              <Flame size={24} className={cn(streak > 0 && "animate-pulse")} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest leading-none">Study Streak</p>
              <p className="text-2xl sm:text-3xl font-black text-foreground mt-1 italic">{streak} Days</p>
            </div>
          </div>

               <div className="space-y-2 w-full">
                  <div className="flex justify-between items-end px-1">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Level Up</p>
                    <p className="text-[10px] font-black text-primary uppercase leading-none">Lv. {level}</p>
                  </div>
                  <div className="h-3 w-full bg-muted dark:bg-muted/50 rounded-full overflow-hidden p-0.5 shadow-inner">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${progressToNextLevel}%` }}
                      className="h-full bg-gradient-to-r from-primary to-primary-soft rounded-full relative"
                    >
                      <div className="absolute top-0 right-0 w-1.5 h-full bg-white/30" />
                    </motion.div>
                  </div>
                  <p className="text-[8px] font-bold text-center text-muted-foreground mt-1 uppercase tracking-widest">
                    {streakPerLevel - (streak % streakPerLevel)} days until next tier
                  </p>
               </div>
            </div>

            <motion.div 
              animate={{ 
                scale: 1 + (Math.min(streak, 30) * 0.01),
                y: [0, -5, 0]
              }}
              transition={{
                y: { duration: 2, repeat: Infinity, ease: "easeInOut" }
              }}
              className="w-16 h-16 sm:w-24 sm:h-24 flex items-center justify-center text-rose-500 shrink-0"
            >
               <Flame size={60} fill="currentColor" className="drop-shadow-[0_0_15px_rgba(244,63,94,0.3)] sm:w-20 sm:h-20" />
            </motion.div>
          </div>
        </Card>
      </section>

      {/* Settings Grid */}
      <div className="space-y-10 px-2 pb-10">
        {settingsGroups.map((group, idx) => (
          <section key={idx} className="space-y-6">
             <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-4">{group.title}</h3>
             <div className="space-y-4">
               {group.items.map((item, i) => (
                 <button 
                   key={i} 
                   onClick={item.action}
                   className="w-full flex items-center justify-between p-6 transition-all hover:bg-muted dark:hover:bg-muted/20 group text-left modern-card"
                 >
                   <div className="flex items-center gap-6">
                      <div className={cn("w-14 h-14 rounded-3xl flex items-center justify-center transition-all group-hover:scale-110", item.bg, item.color)}>
                        <item.icon size={28} />
                      </div>
                      <div>
                        <p className="text-lg font-black text-foreground tracking-tight">{item.label}</p>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase opacity-60 tracking-widest mt-1">{item.sub}</p>
                      </div>
                   </div>
                   <div className="w-10 h-10 rounded-2xl bg-muted dark:bg-muted/50 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                    <ChevronRight size={20} />
                   </div>
                 </button>
               ))}
             </div>
          </section>
        ))}
        
        {isAdmin && (
          <section className="space-y-6">
            <h3 className="text-xs font-black uppercase tracking-widest text-amber-600 dark:text-amber-500 ml-4 flex items-center gap-2">
              <Database size={14} /> Developer Database Seeding
            </h3>
            <Card className="modern-card p-6 bg-white dark:bg-card border-4 border-amber-500/20 shadow-xl space-y-6 overflow-hidden relative">
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full pointer-events-none -translate-y-12 translate-x-12 blur-xl" />
              
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                    <UploadCloud size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-black tracking-tight text-foreground">Paste Synced APUSH JSON</h4>
                    <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground opacity-70">Adds elements directly to `/notes` collection</p>
                  </div>
                </div>
              </div>

              <textarea
                value={pastedJson}
                onChange={(e) => setPastedJson(e.target.value)}
                placeholder='[{"userId":"admin_student_01","title":"Reconstruction Era Thesis","content":"...","unit":"5","category":"Other"}]'
                className="w-full h-40 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border-2 border-border p-4 font-mono text-xs focus:outline-none focus:border-amber-500 transition-all resize-none text-foreground"
                disabled={isImportingData}
              />

              {importLogs.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 leading-none">
                    <Terminal size={12} className="text-amber-500" /> Seeding Console Log:
                  </p>
                  <div className="w-full h-32 rounded-xl bg-slate-900 border border-slate-800 p-4 font-mono text-[10px] text-zinc-300 overflow-y-auto space-y-1 shadow-inner">
                    {importLogs.map((log, lIdx) => (
                      <div key={lIdx} className="leading-relaxed border-b border-white/5 pb-1">{log}</div>
                    ))}
                  </div>
                </div>
              )}

              {isImportingData && (
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                    <span>Importing Items</span>
                    <span>{importStats.current} / {importStats.total}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 rounded-full transition-all duration-300" 
                      style={{ width: `${(importStats.current / (importStats.total || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              <Button
                onClick={handleBulkImport}
                disabled={isImportingData || !pastedJson.trim()}
                className="w-full h-14 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-black uppercase tracking-widest shadow-[0_5px_0_#9a3412] active:translate-y-1 active:shadow-none transition-all duration-300"
              >
                {isImportingData ? 'Executing Secure Seed...' : 'Execute Secure Seed'}
              </Button>
            </Card>
          </section>
        )}
        
        <section className="space-y-6">
          <h3 className="text-xs font-black uppercase tracking-widest text-primary flex items-center gap-2 ml-4">
            <Activity size={14} className="text-primary animate-pulse" /> Sandbox Troubleshooter & Live Issue Log
          </h3>
          <Card className="modern-card p-6 bg-white dark:bg-card border-2 border-border shadow-2xl space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full pointer-events-none -translate-y-12 translate-x-12 blur-xl" />
            
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-border space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground font-sans">User Account State</span>
                  <div className="text-xs font-bold space-y-1 text-slate-700 dark:text-zinc-300">
                    <p className="flex justify-between gap-2"><span>User ID:</span> <span className="font-mono text-[10px] bg-muted px-1.5 py-0.5 rounded text-foreground truncate max-w-[150px]">{auth.currentUser?.uid || 'Not signed in'}</span></p>
                    <p className="flex justify-between"><span>Email Address:</span> <span className="text-foreground">{auth.currentUser?.email || 'N/A'}</span></p>
                    <p className="flex justify-between"><span>Email Status:</span> <span className={auth.currentUser?.emailVerified ? "text-emerald-500" : "text-amber-500"}>{auth.currentUser?.emailVerified ? 'Verified' : 'Unverified / Third-party'}</span></p>
                    <p className="flex justify-between"><span>Session Provider:</span> <span className="text-foreground">{auth.currentUser?.providerData?.[0]?.providerId || 'Custom JWT'}</span></p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-zinc-800/40 border border-border space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground font-sans">App Environment Info</span>
                  <div className="text-xs font-bold space-y-1 text-slate-700 dark:text-zinc-300">
                    <p className="flex justify-between"><span>Iframe Sandbox:</span> <span className="text-foreground">{typeof window !== 'undefined' && window.self !== window.top ? 'Yes (Restricted Frame)' : 'No (Standard Tab)'}</span></p>
                    <p className="flex justify-between"><span>IndexedDB Fallback:</span> <span className="text-foreground">Enabled (In-Memory Safe fallback)</span></p>
                    <p className="flex justify-between"><span>Client Cache Engine:</span> <span className="text-foreground">HTML5 Local Storage Map</span></p>
                    <p className="flex justify-between"><span>Database Region:</span> <span className="text-foreground font-mono">us-west2 (Cloud Run Container)</span></p>
                  </div>
                </div>
              </div>

              {/* Troubleshooting action buttons */}
              <div className="flex flex-wrap gap-3">
                <Button
                  disabled={isTestingDb}
                  onClick={async () => {
                    setIsTestingDb(true);
                    toast.loading("Querying remote Firebase Firestore instances...");
                    const res = await testConnection();
                    setIsTestingDb(false);
                    toast.dismiss();
                    if (res.success) {
                      toast.success("Database Connection Test Succeeded!");
                    } else {
                      toast.error("Database connection failed. Check issue log console below for stack trace.");
                    }
                  }}
                  className="h-10 text-[11px] rounded-xl bg-primary text-white hover:bg-primary/95 flex items-center gap-2 font-black uppercase tracking-wider"
                >
                  <RefreshCw size={14} className={cn(isTestingDb && "animate-spin")} />
                  {isTestingDb ? 'Pinging Cloud Database...' : 'Run Firestore Ping Test'}
                </Button>
                
                <Button
                  variant="outline"
                  onClick={() => {
                    logger.clear();
                    toast.success("Client-side diagnostic event log cleared.");
                  }}
                  className="h-10 text-[11px] rounded-xl hover:bg-muted text-foreground border border-border flex items-center gap-2 font-black uppercase tracking-wider"
                >
                  <Trash2 size={14} />
                  Clear Current Log
                </Button>
              </div>

              {/* Diagnostic Terminal Logs */}
              <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground flex items-center gap-1.5 leading-none">
                    <Terminal size={12} className="text-primary" /> Firestore & Sandbox Live Event Console
                  </span>
                  <span className="text-[9px] font-bold text-slate-400 dark:text-muted-foreground bg-muted px-2 py-1 rounded-full uppercase tracking-wider">
                    {diagnosticLogs.length} Active Events
                  </span>
                </div>

                <div className="w-full h-80 rounded-2xl bg-slate-900 border border-slate-800 p-4 font-mono text-[11px] text-zinc-300 overflow-y-auto space-y-2 shadow-inner select-text">
                  {diagnosticLogs.length === 0 ? (
                    <div className="text-zinc-500 text-center py-12 italic">
                      <Terminal size={24} className="mx-auto mb-2 opacity-25" />
                      Client activity log is clean. Run connection test or perform database actions to populate log.
                    </div>
                  ) : (
                    diagnosticLogs.map((log, idx) => {
                      const isError = log.type === 'error';
                      const isWarn = log.type === 'warn';
                      const isSuccess = log.type === 'success';
                      const isExpanded = expandedLogIndex === idx;

                      return (
                        <div 
                          key={idx} 
                          className={cn(
                            "border-b border-white/5 pb-2 last:border-none",
                            isError && "bg-rose-950/10 border-rose-900/20",
                            isWarn && "bg-amber-950/10 border-amber-900/20",
                            isSuccess && "bg-emerald-950/10 border-emerald-900/20"
                          )}
                        >
                          <div 
                            onClick={() => setExpandedLogIndex(isExpanded ? null : idx)}
                            className="flex items-start justify-between cursor-pointer group hover:bg-white/5 p-1 rounded"
                          >
                            <div className="space-x-2 flex items-start flex-1 min-w-0 pr-4">
                              <span className="text-zinc-500 text-[9px] shrink-0">{log.timestamp}</span>
                              <span className={cn(
                                "text-[10px] font-black uppercase tracking-widest shrink-0",
                                isError ? "text-rose-500" : isWarn ? "text-amber-500" : isSuccess ? "text-emerald-500" : "text-blue-400"
                              )}>
                                [{log.type}]
                              </span>
                              <span className="text-zinc-200 break-words flex-1 font-semibold">{log.message}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {log.details && (
                                <ChevronDown 
                                  size={14} 
                                  className={cn("text-zinc-400 transition-transform", isExpanded && "rotate-180")} 
                                />
                              )}
                            </div>
                          </div>

                          {isExpanded && log.details && (
                            <div className="mt-2 text-[10px] text-zinc-400 bg-black/40 p-3 rounded-lg overflow-x-auto space-y-2">
                              <div className="flex justify-between items-center border-b border-white/10 pb-1 mb-1">
                                <span className="font-bold text-[9px] text-zinc-500 uppercase tracking-widest animate-pulse">Captured Stack Trace Payload</span>
                                <Button
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(log.details || '');
                                    toast.success("Copied diagnostic stack trace to clipboard!");
                                  }}
                                  className="h-6 px-2 text-[8px] bg-white/5 hover:bg-white/10 text-zinc-300 font-bold uppercase tracking-wider"
                                >
                                  <Copy size={10} className="mr-1" /> Copy Payload
                                </Button>
                              </div>
                              <pre className="whitespace-pre-wrap">{log.details}</pre>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </Card>
        </section>

        <Button 
          variant="outline" 
          onClick={handleLogout}
          className="w-full h-20 rounded-[2rem] text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-black uppercase tracking-[0.2em] border-2 border-rose-100 dark:border-rose-900/40 shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95"
        >
          <LogOut size={24} />
          Log Out
        </Button>
      </div>

      <footer className="text-center pt-8 space-y-4 pb-4 relative z-10 border-t-2 border-border dark:border-border/50">
          <Logo size="sm" showText={false} className="mx-auto grayscale opacity-20 invert dark:invert-0" />
          <p className="text-[10px] font-bold uppercase text-slate-400 dark:text-muted-foreground/30 tracking-[0.5em]">APUSHify • Version 0.5.0</p>
      </footer>

      <AnimatePresence>
        {isSchoolModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSchoolModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-sm bg-white dark:bg-card rounded-[2.5rem] p-10 shadow-2xl relative z-10 space-y-8 border-4 border-border dark:border-border/50"
            >
              <div className="space-y-2 text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 mx-auto mb-4">
                  <GraduationCap size={32} />
                </div>
                <h3 className="text-2xl font-black text-foreground tracking-tight">Confirm School</h3>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest bg-emerald-500/5 px-4 py-1.5 rounded-full inline-block">Update your institution</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="text" 
                  value={tempSchool}
                  onChange={(e) => setTempSchool(e.target.value)}
                  placeholder="Enter school name..."
                  className="w-full h-16 px-6 rounded-2xl bg-muted dark:bg-muted/50 border-none ring-2 ring-border dark:ring-border/50 focus:ring-4 focus:ring-primary/20 transition-all font-bold text-slate-700 dark:text-slate-200"
                  autoFocus
                />
                
                <div className="flex gap-3 pt-4">
                  <Button 
                    variant="ghost" 
                    onClick={() => setIsSchoolModalOpen(false)}
                    className="flex-1 h-16 rounded-2xl font-black uppercase tracking-widest text-slate-400"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSchoolChange}
                    className="flex-1 h-16 rounded-2xl font-black uppercase tracking-widest bg-emerald-500 text-white hover:bg-emerald-600 shadow-[0_6px_0_#059669] active:translate-y-1 active:shadow-none transition-all"
                  >
                    Confirm
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
