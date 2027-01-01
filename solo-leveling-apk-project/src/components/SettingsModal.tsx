import React, { useRef, useState } from 'react';
import {
  Archive,
  Cloud,
  CloudOff,
  Crown,
  Download,
  LogOut,
  RefreshCcw,
  Share2,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { playSystemClickSound, playTransitionSound, playWindowOpenSound } from '../utils/audio';

interface Props {
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ onClose }) => {
  const { user, isAdmin, signingIn, authError, authErrorCode, signInWithGoogle, signOutUser } = useAuth();
  const {
    state,
    updateProfile,
    exportBackupJSON,
    importBackupJSON,
    loadSampleWeek,
    resetAllData,
    pushToast,
    switchTab,
    syncStatus,
    lastSyncedAt,
    syncError,
    cloudConflict,
    syncNow,
    restoreFromCloud,
    overwriteCloudWithLocal,
  } = useGame();

  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadBackup = () => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solo-leveling-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Local backup exported', tone: 'blue' });
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackupJSON(String(reader.result || ''));
      if (!res.ok) {
        pushToast({ title: res.error || 'Import failed', tone: 'amber' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleShareLink = async () => {
    const shareUrl = window.location.origin;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'SOLO LEVELING',
          text: 'Free offline anime RPG workout & gym tracker — zero subscription.',
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        pushToast({ title: 'App link copied', subtitle: 'Send it to friends to install', tone: 'blue' });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl system-panel overflow-hidden animate-sheet-up">
        <div className="w-10 h-1 rounded-full bg-[#6e98e6]/30 mx-auto mt-2.5 sm:hidden" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-[#6e98e6]/16">
          <div>
            <h2 className="font-[var(--font-heading)] text-xl font-bold text-white">Settings & Export</h2>
            <p className="text-xs text-[#8ea0c4]">100% free · Local & Gmail cloud sync · Offline PWA</p>
          </div>
          <button
            type="button"
            data-major-sound="true"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Gmail Account & Cloud Save */}
          <section className="rounded-xl border border-[#2b9cff]/40 bg-gradient-to-br from-[#0b1836] to-[#11122e] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  {user ? (
                    <Cloud className="w-4 h-4 text-emerald-300 shrink-0" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-[#7e93bd] shrink-0" />
                  )}
                  <span>Gmail Cloud Save</span>
                </h3>
                <p className="mt-0.5 text-xs text-[#9cb0d8] leading-relaxed">
                  {user
                    ? 'Runs locally first. Auto-uploads daily after 12:00 AM, or tap the top-right Sync button anytime.'
                    : 'Runs locally on your device. Optionally link your Gmail ID to auto-upload daily after 12:00 AM.'}
                </p>
              </div>
              {isAdmin && (
                <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-amber-400/45 bg-amber-500/15 text-[10px] font-bold text-amber-200">
                  <Crown className="w-3 h-3" />
                  <span>Admin</span>
                </span>
              )}
            </div>

            {!user ? (
              <div className="space-y-2">
                <button
                  type="button"
                  data-major-sound="true"
                  disabled={signingIn}
                  onClick={async () => {
                    const signed = await signInWithGoogle();
                    if (signed) {
                      playTransitionSound(state.profile.soundEnabled, { force: true });
                    }
                  }}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#2b9cff] hover:bg-[#52b0ff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#040a16"
                      d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  <span>{signingIn ? 'Connecting Gmail…' : 'Link Gmail Account'}</span>
                </button>
                {authError && (
                  <div className="rounded-lg border border-rose-400/35 bg-rose-500/12 p-2.5 space-y-2">
                    <p className="text-[11px] text-rose-200 leading-snug break-words">{authError}</p>
                    {authErrorCode === 'auth/unauthorized-domain' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const host = window.location.hostname || 'localhost';
                          try {
                            await navigator.clipboard.writeText(host);
                            pushToast({ title: 'Domain copied', subtitle: host, tone: 'blue' });
                          } catch {
                            pushToast({ title: host, subtitle: 'Copy this domain into Firebase Auth', tone: 'blue' });
                          }
                        }}
                        className="w-full min-h-[34px] rounded-lg border border-rose-300/35 bg-rose-500/20 hover:bg-rose-500/30 text-[11px] font-bold text-white cursor-pointer"
                      >
                        Copy Domain ({typeof window !== 'undefined' ? window.location.hostname : ''})
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3 rounded-xl border border-[#6e98e6]/18 bg-[#070f22] p-2.5">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Hunter'}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-lg border border-[#2b9cff]/45 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg border border-[#2b9cff]/45 bg-[#0d1c3d] flex items-center justify-center font-bold text-[#5bb7ff] shrink-0">
                      {(user.email || 'H').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                      <span className="truncate">{user.displayName || state.profile.name}</span>
                      {user.emailVerified && <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-[11px] text-[#8ea0c4] truncate">{user.email}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-[10px] font-bold uppercase ${
                        syncStatus === 'error'
                          ? 'text-rose-300'
                          : syncStatus === 'syncing'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {syncStatus === 'syncing'
                        ? 'Syncing…'
                        : syncStatus === 'error'
                        ? 'Sync Error'
                        : 'Synced'}
                    </div>
                    {lastSyncedAt && (
                      <div className="text-[10px] text-[#7e93bd]">
                        {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    )}
                  </div>
                </div>

                {syncError && (
                  <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200 break-words">
                    {syncError}
                  </div>
                )}

                {cloudConflict && (
                  <div className="rounded-xl border border-[#8b5cf6]/45 bg-[#1b143b]/70 p-3 space-y-2.5">
                    <div className="text-xs font-bold text-white">
                      Cloud backup differs from this device
                    </div>
                    <div className="text-[11px] text-[#d8c9ff]">
                      Cloud: Lv {cloudConflict.level} · {Math.round(cloudConflict.totalXP).toLocaleString()} XP · {cloudConflict.totalWorkouts} workouts
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => void restoreFromCloud(false)}
                        className="min-h-[38px] rounded-lg bg-[#8b5cf6] hover:bg-[#a78bfa] text-xs font-bold text-white cursor-pointer"
                      >
                        Restore Cloud Save
                      </button>
                      <button
                        type="button"
                        onClick={() => void overwriteCloudWithLocal()}
                        className="min-h-[38px] rounded-lg border border-[#2b9cff]/40 bg-[#2b9cff]/15 hover:bg-[#2b9cff]/25 text-xs font-bold text-white cursor-pointer"
                      >
                        Upload This Device
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => void syncNow('Manual cloud sync')}
                    className="min-h-[40px] rounded-xl bg-[#2b9cff]/18 hover:bg-[#2b9cff]/28 border border-[#2b9cff]/40 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>Sync Now</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncStatus === 'syncing'}
                    onClick={() => void restoreFromCloud(false)}
                    className="min-h-[40px] rounded-xl border border-[#6e98e6]/25 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Restore Cloud</span>
                  </button>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    data-major-sound="true"
                    onClick={() => {
                      switchTab('admin');
                      onClose();
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-amber-400/45 bg-amber-500/16 hover:bg-amber-500/24 text-xs font-bold text-amber-100 flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span>Open Admin Monitoring Portal</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    await signOutUser();
                    pushToast({ title: 'Gmail unlinked', subtitle: 'Your local save stays on this device.', tone: 'blue' });
                  }}
                  className="w-full min-h-[38px] rounded-xl border border-[#6e98e6]/20 bg-white/[0.03] hover:bg-white/[0.08] text-xs font-medium text-[#9cb0d8] hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </section>

          {/* Mobile Install & APK ZIP Package */}
          <section className="rounded-xl border border-[#2b9cff]/35 bg-[#0b1730] p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-white">Install & APK Build Package</h3>
              <p className="mt-0.5 text-xs text-[#9cb0d8] leading-relaxed">
                Install immediately on your phone as an offline app, or download the complete source & Capacitor Android project ZIP to compile an <strong className="text-white">.apk</strong> file for you and your friends.
              </p>
            </div>
            <div className="space-y-2">
              <PWAInstallButton />
              <a
                href="/solo-leveling-apk-project.zip"
                download="solo-leveling-apk-project.zip"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#8b5cf6] hover:bg-[#a78bfa] text-white text-sm font-bold flex items-center justify-center gap-2 transition"
              >
                <Archive className="w-4 h-4 shrink-0" />
                <span>Download APK Project (.zip)</span>
              </a>
              <button
                type="button"
                onClick={handleShareLink}
                className="w-full min-h-[42px] px-4 rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-white flex items-center justify-center gap-2 hover:bg-white/10 transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share App Link</span>
              </button>
            </div>
          </section>

          {/* Hunter Profile */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[#8ea0c4]">Hunter Profile</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Hunter Name</label>
                <input
                  type="text"
                  value={state.profile.name}
                  onChange={(e) => updateProfile({ name: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Weight Unit</label>
                <div className="grid grid-cols-2 gap-1.5 bg-[#091224] p-1 rounded-xl border border-[#6e98e6]/20">
                  {(['kg', 'lb'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => updateProfile({ unit: u })}
                      className={`min-h-[34px] rounded-lg text-xs font-bold uppercase cursor-pointer ${
                        state.profile.unit === u ? 'bg-[#2b9cff] text-[#040a16]' : 'text-[#8ea0c4]'
                      }`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Daily Water Goal (L)</label>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={10}
                  value={state.profile.dailyWaterGoalL}
                  onChange={(e) => updateProfile({ dailyWaterGoalL: Math.max(1, Number(e.target.value) || 3) })}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Daily Run/Walk (km)</label>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  max={42}
                  value={state.profile.dailyStepGoal}
                  onChange={(e) => updateProfile({ dailyStepGoal: Math.max(1, Number(e.target.value) || 4) })}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
                />
              </div>
            </div>
          </section>

          {/* Audio Controls */}
          <section className="space-y-2.5 border-t border-[#6e98e6]/14 pt-4">
            <h3 className="text-xs font-semibold text-[#8ea0c4]">Transition Audio & Timers</h3>
            <div className="flex items-center justify-between py-1">
              <div>
                <div className="text-sm font-semibold text-white">System Audio</div>
                <div className="text-xs text-[#8ea0c4]">Uploaded sound on workouts, quests, clears & saves · custom click elsewhere</div>
              </div>
              <button
                type="button"
                onClick={() => updateProfile({ soundEnabled: !state.profile.soundEnabled })}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  state.profile.soundEnabled
                    ? 'border-[#2b9cff]/50 bg-[#2b9cff]/18 text-white'
                    : 'border-[#6e98e6]/20 bg-[#0b1327] text-[#8ea0c4]'
                }`}
              >
                {state.profile.soundEnabled ? <Volume2 className="w-4 h-4 text-[#5bb7ff]" /> : <VolumeX className="w-4 h-4" />}
                <span>{state.profile.soundEnabled ? 'On' : 'Muted'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="text-sm font-medium text-[#cbd8f6]">Auto-start rest timer on check-off</div>
              <button
                type="button"
                onClick={() => updateProfile({ autoStartRestTimer: !state.profile.autoStartRestTimer })}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                  state.profile.autoStartRestTimer
                    ? 'border-[#2b9cff]/45 bg-[#2b9cff]/18 text-white'
                    : 'border-[#6e98e6]/20 text-[#8ea0c4]'
                }`}
              >
                {state.profile.autoStartRestTimer ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-major-sound="true"
                onClick={() => playTransitionSound(true, { force: true })}
                className="min-h-[40px] px-4 rounded-xl border border-[#2b9cff]/35 bg-[#2b9cff]/12 text-xs font-semibold text-[#d8ecff] hover:bg-[#2b9cff]/22 cursor-pointer"
              >
                Test System Sound
              </button>
              <button
                type="button"
                data-major-sound="true"
                onClick={() => playSystemClickSound(true, { force: true })}
                className="min-h-[40px] px-4 rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-[#d8ecff] hover:bg-white/10 cursor-pointer"
              >
                Test Click Sound
              </button>
              <button
                type="button"
                data-major-sound="true"
                onClick={() => playWindowOpenSound(true)}
                className="min-h-[40px] px-4 rounded-xl border border-[#8b5cf6]/35 bg-[#8b5cf6]/12 text-xs font-semibold text-[#e2d8ff] hover:bg-[#8b5cf6]/22 cursor-pointer"
              >
                Test Window Sound
              </button>
            </div>
          </section>

          {/* Local Storage Backup */}
          <section className="space-y-2.5 border-t border-[#6e98e6]/14 pt-4">
            <h3 className="text-xs font-semibold text-[#8ea0c4]">Local Data Backup</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-white flex items-center justify-center gap-1.5 hover:bg-white/10 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Backup</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-white flex items-center justify-center gap-1.5 hover:bg-white/10 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Import Backup</span>
              </button>
              <input ref={fileRef} type="file" accept="application/json" onChange={handleFileImport} className="hidden" />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  loadSampleWeek();
                  onClose();
                }}
                className="min-h-[38px] px-3 rounded-lg border border-[#8b5cf6]/35 text-xs font-medium text-[#d8c9ff] hover:bg-[#8b5cf6]/15 cursor-pointer"
              >
                Load Sample Week
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="min-h-[38px] px-3 rounded-lg border border-rose-400/25 text-xs font-medium text-rose-300 hover:bg-rose-400/10 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  <span>Reset All Data</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    resetAllData();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-rose-500 text-xs font-bold text-white cursor-pointer"
                >
                  Confirm Full Reset
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
