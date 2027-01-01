/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  Cloud,
  Crown,
  Dumbbell,
  Play,
  RefreshCw,
  ScrollText,
  Settings,
  Shield,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LevelUpModal, SessionSummaryModal, ToastStack } from './components/Overlays';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsModal } from './components/SettingsModal';
import { SystemTransitionFX } from './components/SystemTransitionFX';
import { AuthProvider, useAuth } from './context/AuthContext';
import { GameProvider, useGame } from './context/GameContext';
import { AppTab } from './types';
import { playWindowCloseSound, playWindowOpenSound } from './utils/audio';
import { AdminView } from './views/AdminView';
import { ProgressView } from './views/ProgressView';
import { QuestsView } from './views/QuestsView';
import { StatusView } from './views/StatusView';
import { TrainView } from './views/TrainView';
import { WorkoutsView } from './views/WorkoutsView';

const LOGO_SRC = '/assets/aistudio/db7037de7e594360eff498c1da97fcda_907c47d0.jpg';
const WORDMARK_SRC = '/assets/aistudio/95bdb2bceeac585309a2b52beff9b5b6daca55d1c9a857155f803c926422b896_52892d0f.jpg';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ElementType }[] = [
  { id: 'status', label: 'Status', icon: Shield },
  { id: 'quests', label: 'Quests', icon: ScrollText },
  { id: 'train', label: 'Train', icon: Play },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
];

const AppShell: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { state, currentTab, switchTab, levelInfo, currentRank, updateProfile, syncStatus, syncNow, pushToast } = useGame();
  const [showSettings, setShowSettings] = useState(false);
  const [bootVisible, setBootVisible] = useState(true);

  const handleManualSync = async () => {
    if (!user) {
      playWindowOpenSound(state.profile.soundEnabled);
      setShowSettings(true);
      pushToast({
        title: 'Link Gmail to sync',
        subtitle: 'Running locally — auto-uploads daily after 12 AM once linked.',
        tone: 'blue',
      });
      return;
    }
    if (syncStatus === 'syncing') return;
    await syncNow('Manual sync from header');
  };

  useEffect(() => {
    const t = window.setTimeout(() => setBootVisible(false), 900);
    return () => window.clearTimeout(t);
  }, []);

  const renderView = () => {
    switch (currentTab) {
      case 'status':
        return <StatusView />;
      case 'quests':
        return <QuestsView />;
      case 'train':
        return <TrainView />;
      case 'workouts':
        return <WorkoutsView />;
      case 'progress':
        return <ProgressView />;
      case 'admin':
        return isAdmin ? <AdminView /> : <StatusView />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#050811] text-[#e6eeff]">
      {/* Brief Brand Splash Overlay */}
      {bootVisible && (
        <button
          type="button"
          onClick={() => setBootVisible(false)}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#050811] px-6 cursor-pointer"
          aria-label="Skip intro"
        >
          <div className="animate-boot flex flex-col items-center gap-5 max-w-md w-full">
            <div className="h-28 w-28 overflow-hidden rounded-3xl border-2 border-[#2b9cff]/70 shadow-[0_0_60px_rgba(43,156,255,0.36)]">
              <img src={LOGO_SRC} alt="SOLO LEVELING" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" />
            </div>
            <div
              className="animate-edge-flash h-[1.5px] w-48 rounded-full"
              style={{
                background: 'linear-gradient(90deg, transparent, #2b9cff, #e6f4ff, #8b5cf6, transparent)',
                boxShadow: '0 0 18px rgba(43,156,255,0.85)',
              }}
            />
            <img
              src={WORDMARK_SRC}
              alt="SOLO LEVELING wordmark"
              referrerPolicy="no-referrer"
              className="w-full max-w-xs rounded-xl wordmark-blend"
            />
          </div>
        </button>
      )}

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 border-r border-[#6e98e6]/14 bg-[#070d1d]/95 backdrop-blur-md z-30">
        <div className="p-5 flex items-center gap-3 border-b border-[#6e98e6]/12">
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#2b9cff]/55">
            <img src={LOGO_SRC} alt="SOLO LEVELING" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" />
          </div>
          <div className="min-w-0">
            <div className="font-[var(--font-display)] text-xl font-extrabold tracking-wide text-white leading-none truncate">
              SOLO LEVELING
            </div>
            <div className="mt-1 text-[11px] text-[#8ea0c4] num-tabular">
              Lv {levelInfo.level} · {currentRank.label}
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = currentTab === id;
            const hasDraftBadge = id === 'train' && Boolean(state.activeDraft);
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`relative w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition cursor-pointer overflow-hidden ${
                  active
                    ? 'bg-[#2b9cff]/16 text-white border border-[#2b9cff]/35'
                    : 'text-[#8ea0c4] hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="animate-nav-slash absolute bottom-0 left-3 right-3 h-[2px] origin-left rounded-full bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6]"
                  />
                )}
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-[#5bb7ff]' : ''}`} />
                  <span>{label}</span>
                </span>
                {hasDraftBadge && (
                  <span className="text-[10px] font-bold text-[#c4b5fd]">Live</span>
                )}
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={() => switchTab('admin')}
              className={`relative w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-3 text-sm font-semibold transition cursor-pointer overflow-hidden ${
                currentTab === 'admin'
                  ? 'bg-amber-500/18 text-amber-100 border border-amber-400/45'
                  : 'text-amber-300/90 hover:text-amber-100 hover:bg-amber-500/10 border border-amber-400/20'
              }`}
            >
              <span className="flex items-center gap-3">
                <Crown className="w-4 h-4 text-amber-300" />
                <span>Admin Portal</span>
              </span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-[#6e98e6]/12 space-y-2.5">
          <div>
            <div className="flex justify-between text-[11px] text-[#8ea0c4] mb-1 num-tabular">
              <span>XP Progress</span>
              <span>{levelInfo.progressPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-[#0e1a36] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6]"
                style={{ width: `${Math.max(3, levelInfo.progressPct)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            data-major-sound="true"
            onClick={() => {
              playWindowOpenSound(state.profile.soundEnabled);
              setShowSettings(true);
            }}
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#2b9cff]/28 bg-[#0b162e] text-[11px] font-semibold text-[#d6e6ff] flex items-center gap-2 hover:bg-[#102042] transition cursor-pointer"
          >
            <Cloud
              className={`w-3.5 h-3.5 shrink-0 ${
                user
                  ? syncStatus === 'error'
                    ? 'text-rose-300'
                    : syncStatus === 'syncing'
                    ? 'text-amber-300 animate-pulse'
                    : 'text-emerald-300'
                  : 'text-[#7e93bd]'
              }`}
            />
            <span className="truncate">
              {user ? user.email : 'Link Gmail Cloud Save'}
            </span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            data-major-sound="true"
            onClick={() => {
              playWindowOpenSound(state.profile.soundEnabled);
              setShowSettings(true);
            }}
            className="w-full min-h-[42px] px-3.5 rounded-xl border border-[#6e98e6]/20 bg-white/[0.03] text-xs font-semibold text-[#cbd8f6] flex items-center justify-center gap-2 hover:bg-white/[0.08] hover:text-white transition cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings & APK ZIP</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Top Header */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 pt-safe flex items-center justify-between gap-3 bg-[#060c1b]/90 backdrop-blur-md border-b border-[#6e98e6]/14">
        <button
          type="button"
          onClick={() => switchTab('status')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
        >
          <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-[#2b9cff]/55">
            <img src={LOGO_SRC} alt="SOLO LEVELING" referrerPolicy="no-referrer" className="h-full w-full object-cover object-top" />
          </div>
          <span className="font-[var(--font-display)] text-xl font-extrabold tracking-wide text-white whitespace-nowrap truncate">
            SOLO LEVELING
          </span>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => switchTab('admin')}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer ${
                currentTab === 'admin' ? 'bg-amber-500/20 text-amber-300' : 'text-amber-300/85 hover:text-amber-200'
              }`}
              aria-label="Open Admin Portal"
            >
              <Crown className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={syncStatus === 'syncing'}
            className="relative min-h-[40px] px-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-[#2b9cff]/30 bg-[#0b1730]/80 text-[11px] font-bold text-[#d8ecff] hover:bg-[#112347] transition cursor-pointer disabled:opacity-70"
            aria-label="Sync data to cloud"
            title={user ? 'Sync now (auto-uploads daily after 12:00 AM)' : 'Link Gmail to enable cloud sync'}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${
                syncStatus === 'syncing'
                  ? 'animate-spin text-[#5bb7ff]'
                  : syncStatus === 'error'
                  ? 'text-rose-300'
                  : user
                  ? 'text-emerald-300'
                  : 'text-[#8ea0c4]'
              }`}
            />
            <span>{syncStatus === 'syncing' ? '…' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => updateProfile({ soundEnabled: !state.profile.soundEnabled })}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9cb0d8] hover:text-white cursor-pointer"
            aria-label={state.profile.soundEnabled ? 'Mute transition sound' : 'Enable transition sound'}
          >
            {state.profile.soundEnabled ? <Volume2 className="w-4 h-4 text-[#5bb7ff]" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            data-major-sound="true"
            onClick={() => {
              playWindowOpenSound(state.profile.soundEnabled);
              setShowSettings(true);
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#9cb0d8] hover:text-white cursor-pointer"
            aria-label="Open settings and APK export"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        {/* Desktop Top-Right Manual Sync Bar */}
        <div className="hidden lg:flex items-center justify-end max-w-6xl mx-auto px-8 pt-5 pb-1">
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={syncStatus === 'syncing'}
            className="min-h-[38px] px-3.5 rounded-xl border border-[#2b9cff]/32 bg-[#0b162e]/90 hover:bg-[#112245] text-xs font-bold text-[#dcebff] flex items-center gap-2 transition cursor-pointer disabled:opacity-70"
            title={
              user
                ? 'Manual sync · Auto-uploads daily after 12:00 AM'
                : 'Runs locally · Link Gmail to enable daily 12 AM auto-backup'
            }
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${
                syncStatus === 'syncing'
                  ? 'animate-spin text-[#5bb7ff]'
                  : syncStatus === 'error'
                  ? 'text-rose-300'
                  : user
                  ? 'text-emerald-300'
                  : 'text-[#8ea0c4]'
              }`}
            />
            <span>
              {syncStatus === 'syncing'
                ? 'Syncing…'
                : syncStatus === 'error'
                ? 'Retry Sync'
                : user
                ? 'Sync Now'
                : 'Sync (Local)'}
            </span>
          </button>
        </div>

        <div key={currentTab} className="max-w-6xl mx-auto px-4 py-5 sm:px-6 lg:px-8 lg:py-4 animate-system-view">
          {renderView()}
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation */}
      <nav
        aria-label="Primary"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#060c1b]/95 backdrop-blur-md border-t border-[#6e98e6]/16 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = currentTab === id;
            const liveDot = id === 'train' && Boolean(state.activeDraft);
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`relative min-h-[52px] flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  active ? 'text-[#5bb7ff]' : 'text-[#7e93bd] hover:text-[#cbd8f6]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="animate-nav-slash absolute top-0 left-3 right-3 h-[2px] rounded-full bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6]"
                  />
                )}
                <span className="relative">
                  <Icon className="w-5 h-5" />
                  {liveDot && (
                    <span className="absolute -top-1 -right-1.5 text-[9px] font-bold text-[#c4b5fd]">
                      •
                    </span>
                  )}
                </span>
                <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Overlays & Utilities */}
      <SystemTransitionFX />
      <ToastStack />
      <LevelUpModal />
      <SessionSummaryModal />
      {showSettings && (
        <SettingsModal
          onClose={() => {
            playWindowCloseSound(state.profile.soundEnabled);
            setShowSettings(false);
          }}
        />
      )}
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <GameProvider>
          <AppShell />
        </GameProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
