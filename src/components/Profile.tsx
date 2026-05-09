import { UserProfile } from '../types';
import { auth } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { LogOut, Settings, Award, Shield, Mail, Moon, Sun } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { useState, useEffect } from 'react';

export default function Profile({ userProfile }: { userProfile: UserProfile | null }) {
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    setDarkMode(isDark);
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  };

  const handleLogout = () => auth.signOut();

  return (
    <div className="space-y-8">
      <header className="text-center space-y-4">
        <div className="relative inline-block">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary to-slate-900 rounded-full blur opacity-25"></div>
          <Avatar className="w-24 h-24 border-4 border-white dark:border-zinc-800 shadow-xl relative">
            <AvatarImage src={userProfile?.photoURL || ''} />
            <AvatarFallback className="bg-slate-100 dark:bg-zinc-800 text-slate-400 text-2xl font-bold">
              {userProfile?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="absolute bottom-0 right-0 p-1.5 bg-primary text-white rounded-full shadow-lg border-2 border-white dark:border-zinc-800">
            <Award size={14} />
          </div>
        </div>
        
        <div className="space-y-1">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white uppercase italic tracking-tight">{userProfile?.name}</h2>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-4">
        <Card className="rounded-3xl border-none shadow-sm p-4 bg-primary/10 dark:bg-primary/5">
          <div className="space-y-1">
             <p className="text-[10px] font-black uppercase text-primary tracking-widest">Level</p>
             <p className="text-xl font-black text-slate-800 dark:text-slate-200 italic">AP Expert</p>
          </div>
        </Card>
        <Card className="rounded-3xl border-none shadow-sm p-4 bg-slate-900 dark:bg-zinc-800">
          <div className="space-y-1">
             <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Streak</p>
             <p className="text-xl font-black text-white italic">5 Days</p>
          </div>
        </Card>
      </section>

      <div className="space-y-1 bg-white dark:bg-zinc-900 rounded-[2rem] border border-slate-100 dark:border-zinc-800 shadow-sm overflow-hidden">
        <button 
          onClick={toggleTheme}
          className="w-full flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors group"
        >
          <div className="flex items-center space-x-4">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-500 rounded-xl group-hover:bg-indigo-500 group-hover:text-white transition-colors">
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </div>
            <div className="text-left">
              <p className="text-sm font-bold text-slate-800 dark:text-white">Interface Theme</p>
              <p className="text-xs text-slate-400 font-medium italic">Switch to {darkMode ? 'Light' : 'Dark'} mode</p>
            </div>
          </div>
        </button>

        <Separator className="mx-5 bg-slate-100 dark:bg-zinc-800" />

        <button className="w-full flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors group">
          <div className="flex items-center space-x-4">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/30 text-blue-500 rounded-xl group-hover:bg-blue-500 group-hover:text-white transition-colors">
              <Mail size={18} />
            </div>
            <div className="text-left">
              <p className="text-sm font-bold text-slate-800 dark:text-white">Email Address</p>
              <p className="text-xs text-slate-400 font-medium italic leading-none mt-1">{userProfile?.email}</p>
            </div>
          </div>
        </button>
        
        <Separator className="mx-5 bg-slate-100 dark:bg-zinc-800" />
        
        <button className="w-full flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors group">
          <div className="flex items-center space-x-4">
            <div className="p-2.5 bg-orange-50 dark:bg-orange-900/30 text-orange-500 rounded-xl group-hover:bg-orange-500 group-hover:text-white transition-colors">
              <Shield size={18} />
            </div>
            <div className="text-left">
              <p className="text-sm font-bold text-slate-800 dark:text-white">Privacy & Security</p>
              <p className="text-xs text-slate-400 font-medium italic">Manage data permissions</p>
            </div>
          </div>
        </button>

        <Separator className="mx-5 bg-slate-100 dark:bg-zinc-800" />

        <button className="w-full flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors group">
          <div className="flex items-center space-x-4">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-500 rounded-xl group-hover:bg-emerald-500 group-hover:text-white transition-colors">
              <Settings size={18} />
            </div>
            <div className="text-left">
              <p className="text-sm font-bold text-slate-800 dark:text-white">Preferences</p>
              <p className="text-xs text-slate-400 font-medium italic">Custom quiz settings</p>
            </div>
          </div>
        </button>
      </div>

      <Button 
        variant="ghost" 
        onClick={handleLogout}
        className="w-full h-14 rounded-2xl text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold border border-red-100 dark:border-red-900/30 italic"
      >
        <LogOut size={18} className="mr-2" />
        Logout from APUSHify
      </Button>

      <div className="text-center pt-4">
        <p className="text-[10px] font-bold uppercase text-slate-300 dark:text-zinc-600 tracking-[0.2em]">Deployment V1.0.5 • Tactical Update</p>
      </div>
    </div>
  );
}
