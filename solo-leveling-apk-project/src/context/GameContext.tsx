import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACHIEVEMENTS_CATALOG,
  DEFAULT_DAILY_QUESTS,
  DEFAULT_GYM_PROFILES,
  DEFAULT_PROGRAMS,
  WEEKLY_DUNGEON_GATES,
} from '../data/catalog';
import { BUILT_IN_EXERCISES } from '../data/exercises';
import {
  ActiveDraftSession,
  AppState,
  AppTab,
  AttributeKey,
  BodyMetricEntry,
  DailyQuest,
  DailyQuestLog,
  Exercise,
  GymProfile,
  HunterProfile,
  LevelUpEvent,
  LoggedSet,
  SessionExercise,
  WorkoutDayTemplate,
  WorkoutProgram,
  WorkoutSession,
} from '../types';
import { playTransitionSound, unlockSystemAudio } from '../utils/audio';
import {
  calculateE1RM,
  calculateLevelFromXP,
  calculateSessionXP,
  findLastExercisePerformance,
  getDateKeyOffset,
  getRankForLevel,
  getStartOfWeek,
  getTodayDateKey,
  getWeekKey,
} from '../utils/progression';

import { useAuth } from './AuthContext';
import {
  ActivityEventType,
  deleteSessionFromCloud,
  getRemoteSummaryMeta,
  loadHunterFromCloud,
  RemoteSnapshotMeta,
  syncHunterToCloud,
} from '../services/cloudSync';

const STORAGE_KEY = 'solo_leveling_state_v1';
const DAILY_SYNC_KEY = 'solo_leveling_last_daily_sync_v1';

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  tone: 'blue' | 'violet' | 'emerald' | 'amber';
}

interface GameContextValue {
  state: AppState;
  allExercises: Exercise[];
  exerciseMap: Map<string, Exercise>;
  currentTab: AppTab;
  switchTab: (tab: AppTab, silent?: boolean) => void;
  levelInfo: { level: number; xpIntoLevel: number; xpForNextLevel: number; progressPct: number };
  currentRank: ReturnType<typeof getRankForLevel>;
  todayKey: string;
  todayQuestLog: DailyQuestLog;
  activeProgram: WorkoutProgram | null;
  levelUpEvent: LevelUpEvent | null;
  dismissLevelUp: () => void;
  lastSessionSummary: WorkoutSession | null;
  dismissSessionSummary: () => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  transitionSeq: number;
  clearBurst: { seq: number; tone: 'blue' | 'violet' } | null;

  // Quests & Gates
  getScaledQuestTarget: (quest: DailyQuest) => number;
  updateQuestProgress: (questId: string, newValue: number) => void;
  incrementQuest: (questId: string) => void;
  completeQuest: (questId: string) => void;
  addCustomQuest: (quest: Omit<DailyQuest, 'id' | 'isCustom'>) => void;
  deleteCustomQuest: (questId: string) => void;
  getWeeklyGateProgress: (gateId: string) => number;
  claimDungeonGate: (gateId: string) => void;

  // Workouts & Live Logger
  startWorkoutFromTemplate: (programId: string | undefined, template: WorkoutDayTemplate) => void;
  startEmptyWorkout: (name?: string) => void;
  addExerciseToDraft: (exerciseId: string, opts?: { repMin?: number; repMax?: number; targetRir?: number; restSec?: number; sets?: number }) => void;
  removeExerciseFromDraft: (sessionExerciseId: string) => void;
  swapExerciseInDraft: (sessionExerciseId: string, newExerciseId: string) => void;
  updateDraftExerciseMeta: (sessionExerciseId: string, patch: Partial<Pick<SessionExercise, 'repMin' | 'repMax' | 'targetRir' | 'restSec' | 'notes' | 'supersetGroup'>>) => void;
  addDraftSet: (sessionExerciseId: string) => void;
  removeDraftSet: (sessionExerciseId: string, setId: string) => void;
  updateDraftSet: (sessionExerciseId: string, setId: string, patch: Partial<LoggedSet>) => void;
  updateDraftMeta: (patch: Partial<Pick<ActiveDraftSession, 'name' | 'notes'>>) => void;
  finishActiveWorkout: () => WorkoutSession | null;
  discardActiveWorkout: () => void;
  deleteSession: (sessionId: string) => void;

  // Programs, Custom Exercises & Gym Profiles
  saveProgram: (program: WorkoutProgram) => void;
  deleteProgram: (programId: string) => void;
  duplicateProgram: (programId: string) => void;
  setActiveProgram: (programId: string) => void;
  importProgramJSON: (jsonText: string) => { ok: boolean; error?: string; name?: string };
  addCustomExercise: (exercise: Omit<Exercise, 'id' | 'isCustom'>) => Exercise;
  deleteCustomExercise: (exerciseId: string) => void;
  saveGymProfile: (profile: GymProfile) => void;
  deleteGymProfile: (profileId: string) => void;

  // Body metrics & settings
  addBodyMetric: (entry: Omit<BodyMetricEntry, 'id'>) => void;
  deleteBodyMetric: (id: string) => void;
  updateProfile: (patch: Partial<HunterProfile>) => void;
  equipTitle: (title: string) => void;
  exportBackupJSON: () => string;
  importBackupJSON: (jsonText: string) => { ok: boolean; error?: string };
  loadSampleWeek: () => void;
  resetAllData: () => void;

  // Gmail Cloud Sync
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  syncError: string | null;
  cloudConflict: RemoteSnapshotMeta | null;
  syncNow: (reason?: string) => Promise<void>;
  restoreFromCloud: (silent?: boolean) => Promise<void>;
  overwriteCloudWithLocal: () => Promise<void>;
  dismissCloudConflict: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

function createInitialState(): AppState {
  return {
    version: 1,
    profile: {
      name: 'Hunter',
      equippedTitle: 'Awakened Trainee',
      unlockedTitles: ['Awakened Trainee'],
      level: 1,
      totalXP: 0,
      bonusXPFromQuests: 0,
      streakDays: 0,
      longestStreak: 0,
      lastActiveDate: null,
      attributes: {
        STR: 10,
        VIT: 10,
        AGI: 10,
        INT: 10,
        PER: 10,
      },
      unit: 'kg',
      soundEnabled: true,
      restTimerSound: true,
      questScaleOverride: 0, // 0 = auto scale by rank
      activeProgramId: DEFAULT_PROGRAMS[0].id,
      nextDayIndex: 0,
      dailyWaterGoalL: 3,
      dailyStepGoal: 4,
      barWeightKg: 20,
      autoStartRestTimer: true,
      createdAt: new Date().toISOString(),
    },
    customExercises: [],
    gymProfiles: DEFAULT_GYM_PROFILES,
    programs: DEFAULT_PROGRAMS,
    sessions: [],
    activeDraft: null,
    dailyQuests: DEFAULT_DAILY_QUESTS,
    questLogs: {},
    claimedGateIds: [],
    unlockedAchievements: {},
    bodyMetrics: [],
    totalQuestsCompleted: 0,
    totalRirLoggedSets: 0,
    exerciseRecords: {},
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      profile: { ...base.profile, ...(parsed.profile || {}) },
      gymProfiles: parsed.gymProfiles?.length ? parsed.gymProfiles : base.gymProfiles,
      programs: parsed.programs?.length ? parsed.programs : base.programs,
      dailyQuests: parsed.dailyQuests?.length ? parsed.dailyQuests : base.dailyQuests,
      customExercises: parsed.customExercises || [],
      sessions: parsed.sessions || [],
      questLogs: parsed.questLogs || {},
      claimedGateIds: parsed.claimedGateIds || [],
      unlockedAchievements: parsed.unlockedAchievements || {},
      bodyMetrics: parsed.bodyMetrics || [],
      exerciseRecords: parsed.exerciseRecords || {},
    };
  } catch {
    return createInitialState();
  }
}

function getEmptyQuestLog(date: string): DailyQuestLog {
  return {
    date,
    progress: {},
    completedIds: [],
    allClearedBonusClaimed: false,
  };
}

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady, isAdmin } = useAuth();
  const [state, setState] = useState<AppState>(loadState);
  const [currentTab, setCurrentTab] = useState<AppTab>('status');
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);
  const [lastSessionSummary, setLastSessionSummary] = useState<WorkoutSession | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [transitionSeq, setTransitionSeq] = useState(0);
  const [clearBurst, setClearBurst] = useState<{ seq: number; tone: 'blue' | 'violet' } | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [cloudConflict, setCloudConflict] = useState<RemoteSnapshotMeta | null>(null);

  const pendingLevelRef = useRef<LevelUpEvent | null>(null);
  const stateRef = useRef<AppState>(state);
  const linkedUidRef = useRef<string | null>(null);
  const lastSyncedFingerprintRef = useRef<string>('');
  const suppressNextAutoSyncRef = useRef(false);
  const hunterDocExistsRef = useRef<boolean | undefined>(undefined);
  const pendingSessionSyncRef = useRef<{
    session: WorkoutSession;
    event: { type: ActivityEventType; summary: string; value?: number };
  } | null>(null);

  stateRef.current = state;
  const todayKey = getTodayDateKey();

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota full fallback
    }
  }, [state]);

  // Unlock browser audio on first pointer interaction
  useEffect(() => {
    const onInteract = () => unlockSystemAudio();
    window.addEventListener('pointerdown', onInteract, { once: true });
    return () => window.removeEventListener('pointerdown', onInteract);
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const allExercises = useMemo(
    () => [...state.customExercises, ...BUILT_IN_EXERCISES],
    [state.customExercises]
  );

  const exerciseMap = useMemo(() => {
    const map = new Map<string, Exercise>();
    for (const ex of allExercises) {
      map.set(ex.id, ex);
    }
    return map;
  }, [allExercises]);

  const levelInfo = useMemo(() => calculateLevelFromXP(state.profile.totalXP), [state.profile.totalXP]);
  const currentRank = useMemo(() => getRankForLevel(levelInfo.level), [levelInfo.level]);

  const todayQuestLog = useMemo(
    () => state.questLogs[todayKey] || getEmptyQuestLog(todayKey),
    [state.questLogs, todayKey]
  );

  const activeProgram = useMemo(() => {
    if (state.profile.activeProgramId) {
      const found = state.programs.find((p) => p.id === state.profile.activeProgramId);
      if (found) return found;
    }
    return state.programs[0] || null;
  }, [state.profile.activeProgramId, state.programs]);

  const switchTab = useCallback(
    (tab: AppTab, silent = false) => {
      if (tab === 'admin' && !isAdmin) {
        setCurrentTab('status');
        return;
      }
      setCurrentTab(tab);
      setTransitionSeq((n) => n + 1);
      if (!silent && tab === 'quests') {
        playTransitionSound(state.profile.soundEnabled);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [isAdmin, state.profile.soundEnabled]
  );

  // If user signs out or loses admin role while on admin tab, bounce safely to status
  useEffect(() => {
    if (currentTab === 'admin' && authReady && !isAdmin) {
      setCurrentTab('status');
    }
  }, [authReady, currentTab, isAdmin]);

  const computeSyncFingerprint = useCallback((s: AppState) => {
    const { activeDraft: _ignoreDraft, ...rest } = s;
    return JSON.stringify(rest);
  }, []);

  const restoreFromCloud = useCallback(
    async (silent = false) => {
      if (!user || !user.emailVerified) return;
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const { cloudState, sessions } = await loadHunterFromCloud(user.uid);
        if (!cloudState && sessions.length === 0) {
          setSyncStatus('synced');
          if (!silent) {
            pushToast({ title: 'No cloud save found yet', subtitle: 'Tap Sync Now to upload this device.', tone: 'amber' });
          }
          return;
        }
        const base = createInitialState();
        const merged: AppState = {
          ...base,
          ...(cloudState || {}),
          profile: { ...base.profile, ...(cloudState?.profile || {}) },
          gymProfiles: cloudState?.gymProfiles?.length ? cloudState.gymProfiles : base.gymProfiles,
          programs: cloudState?.programs?.length ? cloudState.programs : base.programs,
          dailyQuests: cloudState?.dailyQuests?.length ? cloudState.dailyQuests : base.dailyQuests,
          customExercises: cloudState?.customExercises || [],
          sessions: sessions.length ? sessions : [],
          activeDraft: stateRef.current.activeDraft,
          questLogs: cloudState?.questLogs || {},
          claimedGateIds: cloudState?.claimedGateIds || [],
          unlockedAchievements: cloudState?.unlockedAchievements || {},
          bodyMetrics: cloudState?.bodyMetrics || [],
          exerciseRecords: cloudState?.exerciseRecords || {},
        };
        suppressNextAutoSyncRef.current = true;
        lastSyncedFingerprintRef.current = computeSyncFingerprint(merged);
        hunterDocExistsRef.current = true;
        setState(merged);
        setCloudConflict(null);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
        if (!silent) {
          playTransitionSound(merged.profile.soundEnabled, { force: true });
          pushToast({
            title: 'Cloud progress restored',
            subtitle: `Loaded from ${user.email}`,
            tone: 'emerald',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud restore failed';
        setSyncError(msg);
        setSyncStatus('error');
        if (!silent) pushToast({ title: 'Cloud restore failed', subtitle: 'Check connection and try again.', tone: 'amber' });
      }
    },
    [computeSyncFingerprint, pushToast, user]
  );

  const syncNow = useCallback(
    async (reason?: string) => {
      if (!user || !user.emailVerified) return;
      const snapshot = stateRef.current;
      const fp = computeSyncFingerprint(snapshot);
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        await syncHunterToCloud(user, snapshot, {
          syncAllSessions: true,
          hunterDocExists: hunterDocExistsRef.current,
          event: reason
            ? {
                type: 'cloud_sync',
                summary: reason,
                value: snapshot.profile.totalXP,
              }
            : undefined,
        });
        hunterDocExistsRef.current = true;
        lastSyncedFingerprintRef.current = fp;
        setCloudConflict(null);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
        try {
          localStorage.setItem(DAILY_SYNC_KEY, getTodayDateKey());
        } catch {
          // ignore
        }
        if (reason) {
          playTransitionSound(snapshot.profile.soundEnabled, { force: true });
          pushToast({ title: 'Synced to Gmail cloud', subtitle: user.email || '', tone: 'blue' });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Cloud sync failed';
        setSyncError(msg);
        setSyncStatus('error');
        if (reason) pushToast({ title: 'Cloud sync failed', subtitle: 'Your local save is still safe.', tone: 'amber' });
      }
    },
    [computeSyncFingerprint, pushToast, user]
  );

  const overwriteCloudWithLocal = useCallback(async () => {
    setCloudConflict(null);
    await syncNow('Uploaded local progress to cloud');
  }, [syncNow]);

  // Initial sync check when Gmail user signs in / out
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      linkedUidRef.current = null;
      hunterDocExistsRef.current = undefined;
      lastSyncedFingerprintRef.current = '';
      setCloudConflict(null);
      setSyncStatus('local');
      setSyncError(null);
      setLastSyncedAt(null);
      return;
    }
    if (!user.emailVerified) {
      setSyncStatus('error');
      setSyncError('Please verify your Gmail address before cloud sync.');
      return;
    }
    if (linkedUidRef.current === user.uid) return;
    linkedUidRef.current = user.uid;

    let cancelled = false;
    (async () => {
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const meta = await getRemoteSummaryMeta(user);
        if (cancelled) return;
        const local = stateRef.current;
        const localHasProgress = local.profile.totalXP > 0 || local.sessions.length > 0;
        if (!meta) {
          hunterDocExistsRef.current = false;
          await syncHunterToCloud(user, local, {
            syncAllSessions: true,
            hunterDocExists: false,
            event: {
              type: 'account_linked',
              summary: `${local.profile.name} linked Gmail account`,
              value: local.profile.totalXP,
            },
          });
          if (cancelled) return;
          hunterDocExistsRef.current = true;
          lastSyncedFingerprintRef.current = computeSyncFingerprint(local);
          setLastSyncedAt(new Date().toISOString());
          setSyncStatus('synced');
          try {
            localStorage.setItem(DAILY_SYNC_KEY, getTodayDateKey());
          } catch {
            // ignore
          }
          pushToast({
            title: 'Gmail linked & backed up',
            subtitle: user.email || '',
            tone: 'emerald',
          });
        } else {
          hunterDocExistsRef.current = true;
          const remoteHasProgress = meta.totalXP > 0 || meta.totalWorkouts > 0;
          if (!localHasProgress && remoteHasProgress) {
            await restoreFromCloud(false);
          } else if (
            localHasProgress &&
            remoteHasProgress &&
            (local.profile.totalXP !== meta.totalXP || local.sessions.length !== meta.totalWorkouts)
          ) {
            setCloudConflict(meta);
            setLastSyncedAt(meta.updatedAtIso);
            setSyncStatus('synced');
            pushToast({
              title: 'Cloud save found',
              subtitle: 'Open Settings to restore or overwrite cloud.',
              tone: 'violet',
            });
          } else {
            lastSyncedFingerprintRef.current = computeSyncFingerprint(local);
            setLastSyncedAt(meta.updatedAtIso);
            setSyncStatus('synced');
          }
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Cloud link failed';
        setSyncError(msg);
        setSyncStatus('error');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, computeSyncFingerprint, pushToast, restoreFromCloud, user]);

  // Automatic daily cloud upload after 12:00 AM local midnight (runs locally the rest of the time)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    if (linkedUidRef.current !== user.uid) return;
    if (cloudConflict) return;

    let cancelled = false;
    let midnightTimer: number | undefined;

    const runDailyAutoUpload = async (label: string) => {
      if (cancelled) return;
      const today = getTodayDateKey();
      let lastDaily: string | null = null;
      try {
        lastDaily = localStorage.getItem(DAILY_SYNC_KEY);
      } catch {
        lastDaily = null;
      }
      if (lastDaily === today) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      pendingSessionSyncRef.current = null;
      setSyncStatus('syncing');
      try {
        await syncHunterToCloud(user, stateRef.current, {
          syncAllSessions: true,
          hunterDocExists: hunterDocExistsRef.current,
          event: {
            type: 'cloud_sync',
            summary: label,
            value: stateRef.current.profile.totalXP,
          },
        });
        if (cancelled) return;
        hunterDocExistsRef.current = true;
        lastSyncedFingerprintRef.current = computeSyncFingerprint(stateRef.current);
        setLastSyncedAt(new Date().toISOString());
        setSyncStatus('synced');
        setSyncError(null);
        try {
          localStorage.setItem(DAILY_SYNC_KEY, today);
        } catch {
          // ignore
        }
        pushToast({
          title: 'Daily 12 AM backup complete',
          subtitle: user.email || 'Cloud synced',
          tone: 'emerald',
        });
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Daily auto-upload failed';
        setSyncError(msg);
        setSyncStatus('error');
      }
    };

    const scheduleNextMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        5
      );
      const msUntilMidnight = Math.max(5000, nextMidnight.getTime() - now.getTime());
      midnightTimer = window.setTimeout(async () => {
        await runDailyAutoUpload('Automatic daily 12 AM backup');
        if (!cancelled) scheduleNextMidnight();
      }, msUntilMidnight);
    };

    // Catch-up upload if the app was closed across 12:00 AM midnight
    void runDailyAutoUpload('Automatic daily backup (after 12 AM)');
    scheduleNextMidnight();

    const onWake = () => {
      if (document.visibilityState === 'visible') {
        void runDailyAutoUpload('Automatic daily backup (after 12 AM)');
      }
    };
    const onOnline = () => {
      void runDailyAutoUpload('Automatic daily backup (back online)');
    };

    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      if (midnightTimer) window.clearTimeout(midnightTimer);
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onOnline);
    };
  }, [authReady, cloudConflict, computeSyncFingerprint, pushToast, user]);

  /**
   * Computes current achievement metric values & grants any newly unlocked achievements.
   */
  const evaluateAchievements = useCallback((draft: AppState): { nextState: AppState; extraXP: number; unlockedTitles: string[]; unlockedNames: string[] } => {
    const totalVolumeKg = draft.sessions.reduce((acc, s) => acc + s.totalVolumeKg, 0);
    const totalPRs = draft.sessions.reduce((acc, s) => acc + s.prCount, 0);
    const curLevel = calculateLevelFromXP(draft.profile.totalXP).level;
    const customProgramsCount = draft.programs.length;

    let extraXP = 0;
    const unlockedNames: string[] = [];
    const newTitles: string[] = [];
    const unlockedMap = { ...draft.unlockedAchievements };

    for (const ach of ACHIEVEMENTS_CATALOG) {
      if (unlockedMap[ach.id]) continue;
      let val = 0;
      switch (ach.metric) {
        case 'total_workouts':
          val = draft.sessions.length;
          break;
        case 'streak_days':
          val = Math.max(draft.profile.streakDays, draft.profile.longestStreak);
          break;
        case 'total_volume_kg':
          val = totalVolumeKg;
          break;
        case 'total_prs':
          val = totalPRs;
          break;
        case 'quests_completed':
          val = draft.totalQuestsCompleted;
          break;
        case 'hunter_level':
          val = curLevel;
          break;
        case 'custom_programs':
          val = customProgramsCount;
          break;
        case 'rir_logged_sets':
          val = draft.totalRirLoggedSets;
          break;
      }
      if (val >= ach.target) {
        unlockedMap[ach.id] = new Date().toISOString();
        extraXP += ach.xpReward;
        unlockedNames.push(ach.title);
        if (ach.unlockTitle && !draft.profile.unlockedTitles.includes(ach.unlockTitle)) {
          newTitles.push(ach.unlockTitle);
        }
      }
    }

    if (unlockedNames.length === 0) {
      return { nextState: draft, extraXP: 0, unlockedTitles: [], unlockedNames: [] };
    }

    const updatedXP = draft.profile.totalXP + extraXP;
    const newLvl = calculateLevelFromXP(updatedXP).level;

    return {
      nextState: {
        ...draft,
        unlockedAchievements: unlockedMap,
        profile: {
          ...draft.profile,
          totalXP: updatedXP,
          level: newLvl,
          unlockedTitles: [...draft.profile.unlockedTitles, ...newTitles],
        },
      },
      extraXP,
      unlockedTitles: newTitles,
      unlockedNames,
    };
  }, []);

  /**
   * Shared helper to grant XP, update streak, check level-up & rank-up, and trigger audio.
   */
  const awardXPAndEvaluate = useCallback(
    (
      updater: (prev: AppState) => { next: AppState; xpGain: number; source: string; forceAudio?: boolean; statGains?: Partial<Record<AttributeKey, number>> }
    ) => {
      let toastQueue: Omit<ToastMessage, 'id'>[] = [];
      let shouldPlayAudio = false;

      setState((prev) => {
        const prevLevel = calculateLevelFromXP(prev.profile.totalXP).level;
        const prevRank = getRankForLevel(prevLevel);
        const { next, xpGain, source, forceAudio, statGains } = updater(prev);

        // Update streak when active today
        const lastDate = next.profile.lastActiveDate;
        const yesterdayKey = getDateKeyOffset(-1);
        let streakDays = next.profile.streakDays;
        if (xpGain > 0) {
          if (lastDate === todayKey) {
            streakDays = Math.max(1, streakDays);
          } else if (lastDate === yesterdayKey) {
            streakDays = streakDays + 1;
          } else {
            streakDays = 1;
          }
        }
        const longestStreak = Math.max(next.profile.longestStreak, streakDays);

        const nextAttrs = { ...next.profile.attributes };
        if (statGains) {
          (Object.keys(statGains) as AttributeKey[]).forEach((k) => {
            nextAttrs[k] = (nextAttrs[k] || 10) + (statGains[k] || 0);
          });
        }

        const totalXPWithGain = next.profile.totalXP + xpGain;
        const tempLevel = calculateLevelFromXP(totalXPWithGain).level;

        let working: AppState = {
          ...next,
          profile: {
            ...next.profile,
            totalXP: totalXPWithGain,
            level: tempLevel,
            streakDays,
            longestStreak,
            lastActiveDate: xpGain > 0 ? todayKey : lastDate,
            attributes: nextAttrs,
          },
        };

        const achResult = evaluateAchievements(working);
        working = achResult.nextState;

        const finalLevel = calculateLevelFromXP(working.profile.totalXP).level;
        const finalRank = getRankForLevel(finalLevel);
        working.profile.level = finalLevel;

        if (achResult.unlockedNames.length > 0) {
          toastQueue.push({
            title: `Achievement Unlocked: ${achResult.unlockedNames[0]}`,
            subtitle:
              achResult.unlockedNames.length > 1
                ? `+${achResult.unlockedNames.length - 1} more · +${achResult.extraXP} XP`
                : `+${achResult.extraXP} XP bonus`,
            tone: 'violet',
          });
          shouldPlayAudio = true;
        }

        if (forceAudio) {
          shouldPlayAudio = true;
        }

        if (finalLevel > prevLevel) {
          shouldPlayAudio = true;
          pendingLevelRef.current = {
            previousLevel: prevLevel,
            newLevel: finalLevel,
            previousRank: prevRank,
            newRank: finalRank,
            rankedUp: finalRank.id !== prevRank.id,
            xpGained: xpGain + achResult.extraXP,
            source,
          };
        }

        return working;
      });

      window.setTimeout(() => {
        if (shouldPlayAudio) {
          playTransitionSound(state.profile.soundEnabled, { force: true });
          const isViolet = Boolean(pendingLevelRef.current) || toastQueue.some((t) => t.tone === 'violet');
          setClearBurst({ seq: Date.now(), tone: isViolet ? 'violet' : 'blue' });
          window.setTimeout(() => setClearBurst(null), 700);
        }
        toastQueue.forEach((t) => pushToast(t));
        if (pendingLevelRef.current) {
          setLevelUpEvent(pendingLevelRef.current);
          pendingLevelRef.current = null;
        }
      }, 20);
    },
    [evaluateAchievements, pushToast, state.profile.soundEnabled, todayKey]
  );

  const getScaledQuestTarget = useCallback(
    (quest: DailyQuest) => {
      if (quest.kind === 'workout' || quest.kind === 'habit') return quest.baseTarget;
      const scale = state.profile.questScaleOverride > 0 ? state.profile.questScaleOverride : currentRank.questScale;
      if (quest.kind === 'water') {
        return state.profile.dailyWaterGoalL || quest.baseTarget;
      }
      if (quest.kind === 'steps') {
        return Math.max(1, Math.round((state.profile.dailyStepGoal || quest.baseTarget) * (state.profile.questScaleOverride > 0 ? state.profile.questScaleOverride : Math.min(1.5, Math.max(0.75, scale))) * 2) / 2);
      }
      return Math.max(10, Math.round((quest.baseTarget * scale) / 5) * 5);
    },
    [currentRank.questScale, state.profile.dailyStepGoal, state.profile.dailyWaterGoalL, state.profile.questScaleOverride]
  );

  const updateQuestProgress = useCallback(
    (questId: string, newValue: number) => {
      const quest = state.dailyQuests.find((q) => q.id === questId);
      if (!quest) return;
      const target = getScaledQuestTarget(quest);
      const clamped = Math.max(0, Math.round(newValue * 100) / 100);
      const existingLog = state.questLogs[todayKey] || getEmptyQuestLog(todayKey);
      const alreadyDone = existingLog.completedIds.includes(questId);
      const willComplete = !alreadyDone && clamped >= target;

      awardXPAndEvaluate((prev) => {
        const log = prev.questLogs[todayKey] || getEmptyQuestLog(todayKey);
        const completedIds = willComplete ? [...log.completedIds, questId] : log.completedIds;
        const allNowDone =
          !log.allClearedBonusClaimed &&
          prev.dailyQuests.length > 0 &&
          prev.dailyQuests.every((q) => completedIds.includes(q.id));

        const updatedLog: DailyQuestLog = {
          ...log,
          progress: { ...log.progress, [questId]: clamped },
          completedIds,
          allClearedBonusClaimed: log.allClearedBonusClaimed || allNowDone,
        };

        const xpGain = (willComplete ? quest.xpReward : 0) + (allNowDone ? 250 : 0);
        const statGains: Partial<Record<AttributeKey, number>> = willComplete
          ? { [quest.attribute]: allNowDone ? 2 : 1 }
          : {};

        return {
          next: {
            ...prev,
            questLogs: { ...prev.questLogs, [todayKey]: updatedLog },
            totalQuestsCompleted: prev.totalQuestsCompleted + (willComplete ? 1 : 0),
            profile: {
              ...prev.profile,
              bonusXPFromQuests: prev.profile.bonusXPFromQuests + xpGain,
            },
          },
          xpGain,
          source: allNowDone ? 'All Daily Quests Cleared' : `Quest Cleared: ${quest.title}`,
          forceAudio: willComplete || allNowDone,
          statGains,
        };
      });

      if (willComplete) {
        pushToast({
          title: `Quest Cleared: ${quest.title}`,
          subtitle: `+${quest.xpReward} XP · +1 ${quest.attribute}`,
          tone: 'blue',
        });
      }
    },
    [awardXPAndEvaluate, getScaledQuestTarget, pushToast, state.dailyQuests, state.questLogs, todayKey]
  );

  const incrementQuest = useCallback(
    (questId: string) => {
      const quest = state.dailyQuests.find((q) => q.id === questId);
      if (!quest) return;
      const current = (state.questLogs[todayKey]?.progress[questId]) || 0;
      const target = getScaledQuestTarget(quest);
      updateQuestProgress(questId, Math.min(target, current + quest.stepAmount));
    },
    [getScaledQuestTarget, state.dailyQuests, state.questLogs, todayKey, updateQuestProgress]
  );

  const completeQuest = useCallback(
    (questId: string) => {
      const quest = state.dailyQuests.find((q) => q.id === questId);
      if (!quest) return;
      updateQuestProgress(questId, getScaledQuestTarget(quest));
    },
    [getScaledQuestTarget, state.dailyQuests, updateQuestProgress]
  );

  const addCustomQuest = useCallback(
    (quest: Omit<DailyQuest, 'id' | 'isCustom'>) => {
      const created: DailyQuest = {
        ...quest,
        id: `quest-custom-${Date.now()}`,
        isCustom: true,
      };
      setState((prev) => ({
        ...prev,
        dailyQuests: [...prev.dailyQuests, created],
      }));
      playTransitionSound(state.profile.soundEnabled, { force: true });
      setTransitionSeq((n) => n + 1);
      pushToast({ title: `Saved Daily Quest: ${created.title}`, tone: 'blue' });
    },
    [pushToast, state.profile.soundEnabled]
  );

  const deleteCustomQuest = useCallback((questId: string) => {
    setState((prev) => ({
      ...prev,
      dailyQuests: prev.dailyQuests.filter((q) => q.id !== questId || !q.isCustom),
    }));
  }, []);

  const getWeeklyGateProgress = useCallback(
    (gateId: string) => {
      const gate = WEEKLY_DUNGEON_GATES.find((g) => g.id === gateId);
      if (!gate) return 0;
      const weekStart = getStartOfWeek();
      const weekSessions = state.sessions.filter((s) => new Date(s.completedAt) >= weekStart);

      switch (gate.metric) {
        case 'weekly_workouts':
          return weekSessions.length;
        case 'weekly_sets':
          return weekSessions.reduce((acc, s) => acc + s.completedSets, 0);
        case 'weekly_volume_kg':
          return weekSessions.reduce((acc, s) => acc + s.totalVolumeKg, 0);
        case 'pr_count':
          return weekSessions.reduce((acc, s) => acc + s.prCount, 0);
        case 'weekly_quests': {
          let total = 0;
          for (let i = 0; i < 7; i++) {
            const d = new Date(weekStart);
            d.setDate(d.getDate() + i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            total += state.questLogs[key]?.completedIds.length || 0;
          }
          return total;
        }
      }
    },
    [state.questLogs, state.sessions]
  );

  const claimDungeonGate = useCallback(
    (gateId: string) => {
      const gate = WEEKLY_DUNGEON_GATES.find((g) => g.id === gateId);
      if (!gate) return;
      const claimKey = `${getWeekKey()}:${gateId}`;
      if (state.claimedGateIds.includes(claimKey)) return;
      if (getWeeklyGateProgress(gateId) < gate.target) return;

      awardXPAndEvaluate((prev) => ({
        next: {
          ...prev,
          claimedGateIds: [...prev.claimedGateIds, claimKey],
          profile: {
            ...prev.profile,
            unlockedTitles:
              gate.titleReward && !prev.profile.unlockedTitles.includes(gate.titleReward)
                ? [...prev.profile.unlockedTitles, gate.titleReward]
                : prev.profile.unlockedTitles,
          },
        },
        xpGain: gate.xpReward,
        source: `Gate Cleared: ${gate.title}`,
        forceAudio: true,
        statGains: gate.statBonus,
      }));

      pushToast({
        title: `Gate Cleared: ${gate.title}`,
        subtitle: `+${gate.xpReward} XP${gate.titleReward ? ` · Title: ${gate.titleReward}` : ''}`,
        tone: 'violet',
      });
    },
    [awardXPAndEvaluate, getWeeklyGateProgress, pushToast, state.claimedGateIds]
  );

  // --- WORKOUT LOGGER ---
  const createDefaultSets = useCallback(
    (exerciseId: string, count: number): LoggedSet[] => {
      const last = findLastExercisePerformance(exerciseId, state.sessions);
      const lastWorking = last?.sets.filter((s) => s.completed && s.type !== 'WU') || [];
      return Array.from({ length: count }, (_, idx) => {
        const ref = lastWorking[Math.min(idx, lastWorking.length - 1)];
        return {
          id: `set-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          type: 'W',
          weightKg: ref?.weightKg ?? 0,
          reps: ref?.reps ?? 0,
          rir: ref?.rir ?? null,
          completed: false,
          e1rmKg: 0,
        };
      });
    },
    [state.sessions]
  );

  const startWorkoutFromTemplate = useCallback(
    (programId: string | undefined, template: WorkoutDayTemplate) => {
      const exercises: SessionExercise[] = template.exercises.map((pe, idx) => ({
        id: `se-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        exerciseId: pe.exerciseId,
        repMin: pe.repMin,
        repMax: pe.repMax,
        targetRir: pe.targetRir,
        restSec: pe.restSec,
        supersetGroup: pe.supersetGroup || null,
        notes: pe.notes,
        sets: createDefaultSets(pe.exerciseId, pe.sets),
      }));

      const draft: ActiveDraftSession = {
        id: `draft-${Date.now()}`,
        programId,
        templateId: template.id,
        name: template.name,
        startedAt: new Date().toISOString(),
        exercises,
      };
      setState((prev) => ({ ...prev, activeDraft: draft }));
      setCurrentTab('train');
      setTransitionSeq((n) => n + 1);
      playTransitionSound(state.profile.soundEnabled, { force: true });
    },
    [createDefaultSets, state.profile.soundEnabled]
  );

  const startEmptyWorkout = useCallback(
    (name = 'Custom Gym Session') => {
      const draft: ActiveDraftSession = {
        id: `draft-${Date.now()}`,
        name,
        startedAt: new Date().toISOString(),
        exercises: [],
      };
      setState((prev) => ({ ...prev, activeDraft: draft }));
      setCurrentTab('train');
      setTransitionSeq((n) => n + 1);
      playTransitionSound(state.profile.soundEnabled, { force: true });
    },
    [state.profile.soundEnabled]
  );

  const addExerciseToDraft = useCallback(
    (
      exerciseId: string,
      opts?: { repMin?: number; repMax?: number; targetRir?: number; restSec?: number; sets?: number }
    ) => {
      const meta = exerciseMap.get(exerciseId);
      if (!meta) return;
      const newEx: SessionExercise = {
        id: `se-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        exerciseId,
        repMin: opts?.repMin ?? meta.defaultRepMin,
        repMax: opts?.repMax ?? meta.defaultRepMax,
        targetRir: opts?.targetRir ?? meta.defaultTargetRir,
        restSec: opts?.restSec ?? meta.defaultRestSec,
        sets: createDefaultSets(exerciseId, opts?.sets ?? 3),
      };
      setState((prev) =>
        prev.activeDraft
          ? {
              ...prev,
              activeDraft: {
                ...prev.activeDraft,
                exercises: [...prev.activeDraft.exercises, newEx],
              },
            }
          : prev
      );
    },
    [createDefaultSets, exerciseMap]
  );

  const removeExerciseFromDraft = useCallback((sessionExerciseId: string) => {
    setState((prev) =>
      prev.activeDraft
        ? {
            ...prev,
            activeDraft: {
              ...prev.activeDraft,
              exercises: prev.activeDraft.exercises.filter((e) => e.id !== sessionExerciseId),
            },
          }
        : prev
    );
  }, []);

  const swapExerciseInDraft = useCallback(
    (sessionExerciseId: string, newExerciseId: string) => {
      const meta = exerciseMap.get(newExerciseId);
      if (!meta) return;
      setState((prev) =>
        prev.activeDraft
          ? {
              ...prev,
              activeDraft: {
                ...prev.activeDraft,
                exercises: prev.activeDraft.exercises.map((e) =>
                  e.id === sessionExerciseId
                    ? {
                        ...e,
                        exerciseId: newExerciseId,
                        repMin: meta.defaultRepMin,
                        repMax: meta.defaultRepMax,
                        targetRir: meta.defaultTargetRir,
                        restSec: meta.defaultRestSec,
                        sets: createDefaultSets(newExerciseId, Math.max(1, e.sets.length)),
                      }
                    : e
                ),
              },
            }
          : prev
      );
    },
    [createDefaultSets, exerciseMap]
  );

  const updateDraftExerciseMeta = useCallback(
    (
      sessionExerciseId: string,
      patch: Partial<Pick<SessionExercise, 'repMin' | 'repMax' | 'targetRir' | 'restSec' | 'notes' | 'supersetGroup'>>
    ) => {
      setState((prev) =>
        prev.activeDraft
          ? {
              ...prev,
              activeDraft: {
                ...prev.activeDraft,
                exercises: prev.activeDraft.exercises.map((e) =>
                  e.id === sessionExerciseId ? { ...e, ...patch } : e
                ),
              },
            }
          : prev
      );
    },
    []
  );

  const addDraftSet = useCallback((sessionExerciseId: string) => {
    setState((prev) => {
      if (!prev.activeDraft) return prev;
      return {
        ...prev,
        activeDraft: {
          ...prev.activeDraft,
          exercises: prev.activeDraft.exercises.map((e) => {
            if (e.id !== sessionExerciseId) return e;
            const prevSet = e.sets[e.sets.length - 1];
            const newSet: LoggedSet = {
              id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'W',
              weightKg: prevSet?.weightKg ?? 0,
              reps: prevSet?.reps ?? 0,
              rir: prevSet?.rir ?? null,
              completed: false,
              e1rmKg: 0,
            };
            return { ...e, sets: [...e.sets, newSet] };
          }),
        },
      };
    });
  }, []);

  const removeDraftSet = useCallback((sessionExerciseId: string, setId: string) => {
    setState((prev) =>
      prev.activeDraft
        ? {
            ...prev,
            activeDraft: {
              ...prev.activeDraft,
              exercises: prev.activeDraft.exercises.map((e) =>
                e.id === sessionExerciseId
                  ? { ...e, sets: e.sets.filter((s) => s.id !== setId) }
                  : e
              ),
            },
          }
        : prev
    );
  }, []);

  const updateDraftSet = useCallback((sessionExerciseId: string, setId: string, patch: Partial<LoggedSet>) => {
    setState((prev) => {
      if (!prev.activeDraft) return prev;
      return {
        ...prev,
        activeDraft: {
          ...prev.activeDraft,
          exercises: prev.activeDraft.exercises.map((e) => {
            if (e.id !== sessionExerciseId) return e;
            return {
              ...e,
              sets: e.sets.map((s) => {
                if (s.id !== setId) return s;
                const merged = { ...s, ...patch };
                merged.e1rmKg = merged.type === 'WU' ? 0 : calculateE1RM(merged.weightKg, merged.reps);
                return merged;
              }),
            };
          }),
        },
      };
    });
  }, []);

  const updateDraftMeta = useCallback((patch: Partial<Pick<ActiveDraftSession, 'name' | 'notes'>>) => {
    setState((prev) =>
      prev.activeDraft
        ? { ...prev, activeDraft: { ...prev.activeDraft, ...patch } }
        : prev
    );
  }, []);

  const finishActiveWorkout = useCallback((): WorkoutSession | null => {
    const draft = state.activeDraft;
    if (!draft) return null;

    const existingRecords = { ...state.exerciseRecords };
    let prCount = 0;
    let rirSetsInSession = 0;

    const finalizedExercises: SessionExercise[] = draft.exercises.map((ex) => {
      let bestExerciseE1rm = existingRecords[ex.exerciseId]?.bestE1rmKg || 0;
      const sets = ex.sets.map((s) => {
        if (!s.completed) return { ...s, isPR: false };
        if (s.rir !== null) rirSetsInSession += 1;
        if (s.type === 'WU') return { ...s, e1rmKg: 0, isPR: false };
        const e1rm = calculateE1RM(s.weightKg, s.reps);
        const isPR = e1rm > 0 && e1rm > bestExerciseE1rm;
        if (isPR) {
          prCount += 1;
          bestExerciseE1rm = e1rm;
          existingRecords[ex.exerciseId] = {
            bestE1rmKg: e1rm,
            bestWeightKg: Math.max(existingRecords[ex.exerciseId]?.bestWeightKg || 0, s.weightKg),
            bestReps: Math.max(existingRecords[ex.exerciseId]?.bestReps || 0, s.reps),
            achievedAt: new Date().toISOString(),
          };
        }
        return { ...s, e1rmKg: e1rm, isPR };
      });
      return { ...ex, sets };
    });

    const { xp, statGains, totalVolumeKg, completedSets } = calculateSessionXP(
      finalizedExercises,
      exerciseMap,
      prCount,
      state.profile.streakDays
    );

    if (completedSets === 0) {
      pushToast({
        title: 'No completed sets logged',
        subtitle: 'Check off at least one set before finishing.',
        tone: 'amber',
      });
      return null;
    }

    const durationSec = Math.max(60, Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 1000));

    const completedSession: WorkoutSession = {
      id: `sess-${Date.now()}`,
      programId: draft.programId,
      templateId: draft.templateId,
      name: draft.name.trim() || 'Gym Session',
      startedAt: draft.startedAt,
      completedAt: new Date().toISOString(),
      durationSec,
      totalVolumeKg,
      completedSets,
      prCount,
      exercises: finalizedExercises,
      xpEarned: xp,
      statGains,
      notes: draft.notes,
    };

    awardXPAndEvaluate((prev) => {
      // Auto-complete the Daily Gym Session quest if present
      const gymQuest = prev.dailyQuests.find((q) => q.kind === 'workout');
      const log = prev.questLogs[todayKey] || getEmptyQuestLog(todayKey);
      let questExtraXP = 0;
      let questClearedInc = 0;
      let nextLog = log;
      if (gymQuest && !log.completedIds.includes(gymQuest.id)) {
        questExtraXP = gymQuest.xpReward;
        questClearedInc = 1;
        const completedIds = [...log.completedIds, gymQuest.id];
        const allCleared =
          !log.allClearedBonusClaimed && prev.dailyQuests.every((q) => completedIds.includes(q.id));
        if (allCleared) questExtraXP += 250;
        nextLog = {
          ...log,
          progress: { ...log.progress, [gymQuest.id]: 1 },
          completedIds,
          allClearedBonusClaimed: log.allClearedBonusClaimed || allCleared,
        };
      }

      const programForAdvance = prev.programs.find((p) => p.id === (draft.programId || prev.profile.activeProgramId));
      const nextDayIndex =
        programForAdvance && programForAdvance.days.length > 0
          ? (prev.profile.nextDayIndex + 1) % programForAdvance.days.length
          : 0;

      return {
        next: {
          ...prev,
          activeDraft: null,
          sessions: [completedSession, ...prev.sessions],
          exerciseRecords: existingRecords,
          totalRirLoggedSets: prev.totalRirLoggedSets + rirSetsInSession,
          totalQuestsCompleted: prev.totalQuestsCompleted + questClearedInc,
          questLogs: { ...prev.questLogs, [todayKey]: nextLog },
          profile: {
            ...prev.profile,
            nextDayIndex,
            bonusXPFromQuests: prev.profile.bonusXPFromQuests + questExtraXP,
          },
        },
        xpGain: xp.total + questExtraXP,
        source: `Session Cleared: ${completedSession.name}`,
        forceAudio: true,
        statGains,
      };
    });

    pendingSessionSyncRef.current = {
      session: completedSession,
      event: {
        type: 'workout_completed',
        summary: `Completed "${completedSession.name}" (${completedSets} sets · ${Math.round(totalVolumeKg)} kg)`,
        value: Math.round(totalVolumeKg),
      },
    };
    setLastSessionSummary(completedSession);
    return completedSession;
  }, [awardXPAndEvaluate, exerciseMap, pushToast, state.activeDraft, state.exerciseRecords, state.profile.streakDays, todayKey]);

  const discardActiveWorkout = useCallback(() => {
    setState((prev) => ({ ...prev, activeDraft: null }));
    pushToast({ title: 'Draft discarded', tone: 'amber' });
  }, [pushToast]);

  const deleteSession = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
      }));
      if (user && user.emailVerified) {
        void deleteSessionFromCloud(user, sessionId).catch(() => {});
      }
    },
    [user]
  );

  // --- PROGRAMS, EXERCISES & GYM PROFILES ---
  const saveProgram = useCallback(
    (program: WorkoutProgram) => {
      awardXPAndEvaluate((prev) => {
        const exists = prev.programs.some((p) => p.id === program.id);
        const programs = exists
          ? prev.programs.map((p) => (p.id === program.id ? program : p))
          : [program, ...prev.programs];
        return {
          next: {
            ...prev,
            programs,
            profile: {
              ...prev.profile,
              activeProgramId: prev.profile.activeProgramId || program.id,
            },
          },
          xpGain: 0,
          source: 'Program Saved',
        };
      });
      playTransitionSound(state.profile.soundEnabled, { force: true });
      setTransitionSeq((n) => n + 1);
      pushToast({ title: `Saved program: ${program.name}`, tone: 'blue' });
    },
    [awardXPAndEvaluate, pushToast, state.profile.soundEnabled]
  );

  const deleteProgram = useCallback((programId: string) => {
    setState((prev) => {
      const remaining = prev.programs.filter((p) => p.id !== programId);
      return {
        ...prev,
        programs: remaining,
        profile: {
          ...prev.profile,
          activeProgramId:
            prev.profile.activeProgramId === programId ? remaining[0]?.id || null : prev.profile.activeProgramId,
        },
      };
    });
  }, []);

  const duplicateProgram = useCallback(
    (programId: string) => {
      const orig = state.programs.find((p) => p.id === programId);
      if (!orig) return;
      const clone: WorkoutProgram = {
        ...orig,
        id: `prog-${Date.now()}`,
        name: `${orig.name} (Copy)`,
        createdAt: new Date().toISOString(),
        days: orig.days.map((d, di) => ({
          ...d,
          id: `day-${Date.now()}-${di}`,
          exercises: d.exercises.map((e, ei) => ({ ...e, id: `pe-${Date.now()}-${di}-${ei}` })),
        })),
      };
      saveProgram(clone);
    },
    [saveProgram, state.programs]
  );

  const setActiveProgram = useCallback(
    (programId: string) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, activeProgramId: programId, nextDayIndex: 0 },
      }));
      pushToast({ title: 'Active program updated', tone: 'blue' });
    },
    [pushToast]
  );

  const importProgramJSON = useCallback(
    (jsonText: string): { ok: boolean; error?: string; name?: string } => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<WorkoutProgram>;
        if (!parsed.name || !Array.isArray(parsed.days) || parsed.days.length === 0) {
          return { ok: false, error: 'Invalid program format. Needs a name and at least one day.' };
        }
        const imported: WorkoutProgram = {
          id: `prog-${Date.now()}`,
          name: String(parsed.name).slice(0, 80),
          splitType: parsed.splitType || 'Custom',
          goal: parsed.goal || 'Hypertrophy',
          experience: parsed.experience || 'Intermediate',
          cycleWeeks: Number(parsed.cycleWeeks) || 6,
          deloadWeek: Number(parsed.deloadWeek) || 6,
          gymProfileId: parsed.gymProfileId || state.gymProfiles[0]?.id || 'gym-commercial',
          description: parsed.description || 'Imported custom workout program.',
          days: parsed.days.map((d, di) => ({
            id: `day-${Date.now()}-${di}`,
            name: String(d.name || `Day ${di + 1}`),
            focus: String(d.focus || 'Custom Focus'),
            estimatedMinutes: Number(d.estimatedMinutes) || 50,
            exercises: (d.exercises || []).map((e, ei) => ({
              id: `pe-${Date.now()}-${di}-${ei}`,
              exerciseId: e.exerciseId,
              sets: Math.max(1, Number(e.sets) || 3),
              repMin: Math.max(1, Number(e.repMin) || 8),
              repMax: Math.max(1, Number(e.repMax) || 12),
              targetRir: Math.min(5, Math.max(0, Number(e.targetRir) ?? 1)),
              restSec: Math.max(30, Number(e.restSec) || 90),
              supersetGroup: e.supersetGroup || null,
              notes: e.notes,
            })),
          })),
          createdAt: new Date().toISOString(),
        };
        saveProgram(imported);
        return { ok: true, name: imported.name };
      } catch {
        return { ok: false, error: 'Could not parse JSON. Check the share text and try again.' };
      }
    },
    [saveProgram, state.gymProfiles]
  );

  const addCustomExercise = useCallback(
    (exercise: Omit<Exercise, 'id' | 'isCustom'>): Exercise => {
      const created: Exercise = {
        ...exercise,
        id: `ex-custom-${Date.now()}`,
        isCustom: true,
      };
      setState((prev) => ({
        ...prev,
        customExercises: [created, ...prev.customExercises],
      }));
      playTransitionSound(state.profile.soundEnabled, { force: true });
      setTransitionSeq((n) => n + 1);
      pushToast({ title: `Saved exercise: ${created.name}`, tone: 'blue' });
      return created;
    },
    [pushToast, state.profile.soundEnabled]
  );

  const deleteCustomExercise = useCallback((exerciseId: string) => {
    setState((prev) => ({
      ...prev,
      customExercises: prev.customExercises.filter((e) => e.id !== exerciseId),
    }));
  }, []);

  const saveGymProfile = useCallback(
    (profile: GymProfile) => {
      setState((prev) => {
        const exists = prev.gymProfiles.some((g) => g.id === profile.id);
        return {
          ...prev,
          gymProfiles: exists
            ? prev.gymProfiles.map((g) => (g.id === profile.id ? profile : g))
            : [...prev.gymProfiles, profile],
        };
      });
      playTransitionSound(state.profile.soundEnabled, { force: true });
      setTransitionSeq((n) => n + 1);
      pushToast({ title: `Saved gym profile: ${profile.name}`, tone: 'blue' });
    },
    [pushToast, state.profile.soundEnabled]
  );

  const deleteGymProfile = useCallback((profileId: string) => {
    setState((prev) => ({
      ...prev,
      gymProfiles: prev.gymProfiles.length > 1 ? prev.gymProfiles.filter((g) => g.id !== profileId) : prev.gymProfiles,
    }));
  }, []);

  // --- BODY METRICS & SETTINGS ---
  const addBodyMetric = useCallback(
    (entry: Omit<BodyMetricEntry, 'id'>) => {
      setState((prev) => {
        const filtered = prev.bodyMetrics.filter((m) => m.date !== entry.date);
        const updated = [{ ...entry, id: `bm-${Date.now()}` }, ...filtered].sort((a, b) =>
          b.date.localeCompare(a.date)
        );
        return { ...prev, bodyMetrics: updated };
      });
      playTransitionSound(state.profile.soundEnabled, { force: true });
      setTransitionSeq((n) => n + 1);
      pushToast({ title: 'Body metrics saved', tone: 'blue' });
    },
    [pushToast, state.profile.soundEnabled]
  );

  const deleteBodyMetric = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.filter((m) => m.id !== id),
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<HunterProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const equipTitle = useCallback(
    (title: string) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, equippedTitle: title },
      }));
      pushToast({ title: `Equipped title: ${title}`, tone: 'violet' });
    },
    [pushToast]
  );

  const exportBackupJSON = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importBackupJSON = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppState>;
        if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
          return { ok: false, error: 'Invalid backup file. Missing profile data.' };
        }
        const base = createInitialState();
        setState({
          ...base,
          ...parsed,
          profile: { ...base.profile, ...parsed.profile },
          gymProfiles: parsed.gymProfiles?.length ? parsed.gymProfiles : base.gymProfiles,
          programs: parsed.programs?.length ? parsed.programs : base.programs,
          dailyQuests: parsed.dailyQuests?.length ? parsed.dailyQuests : base.dailyQuests,
        });
        playTransitionSound(state.profile.soundEnabled, { force: true });
        pushToast({ title: 'Backup restored successfully', tone: 'emerald' });
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not read JSON backup file.' };
      }
    },
    [pushToast, state.profile.soundEnabled]
  );

  const loadSampleWeek = useCallback(() => {
    const sampleSessions: WorkoutSession[] = [
      {
        id: 'sample-1',
        programId: DEFAULT_PROGRAMS[0].id,
        templateId: 'day-ppl-push',
        name: 'Push — Chest, Delts & Triceps',
        startedAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        completedAt: new Date(Date.now() - 5 * 86400000 + 3600000).toISOString(),
        durationSec: 3420,
        totalVolumeKg: 4860,
        completedSets: 16,
        prCount: 2,
        exercises: [
          {
            id: 'sp1',
            exerciseId: 'ex-bench-barbell',
            repMin: 5,
            repMax: 8,
            targetRir: 2,
            restSec: 150,
            sets: [
              { id: 'ss1', type: 'W', weightKg: 75, reps: 7, rir: 2, completed: true, e1rmKg: 92.5, isPR: true },
              { id: 'ss2', type: 'W', weightKg: 75, reps: 6, rir: 2, completed: true, e1rmKg: 90 },
              { id: 'ss3', type: 'W', weightKg: 75, reps: 6, rir: 1, completed: true, e1rmKg: 90 },
            ],
          },
          {
            id: 'sp2',
            exerciseId: 'ex-incline-db-press',
            repMin: 8,
            repMax: 12,
            targetRir: 1,
            restSec: 120,
            sets: [
              { id: 'ss4', type: 'W', weightKg: 28, reps: 10, rir: 1, completed: true, e1rmKg: 37.3 },
              { id: 'ss5', type: 'W', weightKg: 28, reps: 9, rir: 1, completed: true, e1rmKg: 36.4 },
            ],
          },
        ],
        xpEarned: { baseWorkout: 120, volumeXP: 108, setsXP: 192, prBonus: 150, rirBonus: 96, streakBonus: 60, total: 726 },
        statGains: { STR: 2, VIT: 1, INT: 1, PER: 1 },
      },
      {
        id: 'sample-2',
        programId: DEFAULT_PROGRAMS[0].id,
        templateId: 'day-ppl-pull',
        name: 'Pull — Back, Rear Delts & Biceps',
        startedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
        completedAt: new Date(Date.now() - 3 * 86400000 + 3500000).toISOString(),
        durationSec: 3300,
        totalVolumeKg: 5420,
        completedSets: 17,
        prCount: 1,
        exercises: [
          {
            id: 'sp3',
            exerciseId: 'ex-chest-supported-row',
            repMin: 8,
            repMax: 12,
            targetRir: 1,
            restSec: 105,
            sets: [
              { id: 'ss6', type: 'W', weightKg: 65, reps: 12, rir: 1, completed: true, e1rmKg: 91, isPR: true },
              { id: 'ss7', type: 'W', weightKg: 65, reps: 12, rir: 1, completed: true, e1rmKg: 91 },
            ],
          },
          {
            id: 'sp4',
            exerciseId: 'ex-lat-pulldown',
            repMin: 10,
            repMax: 12,
            targetRir: 1,
            restSec: 90,
            sets: [
              { id: 'ss8', type: 'W', weightKg: 60, reps: 11, rir: 1, completed: true, e1rmKg: 82 },
              { id: 'ss9', type: 'W', weightKg: 60, reps: 10, rir: 1, completed: true, e1rmKg: 80 },
            ],
          },
        ],
        xpEarned: { baseWorkout: 120, volumeXP: 120, setsXP: 204, prBonus: 75, rirBonus: 100, streakBonus: 74, total: 693 },
        statGains: { STR: 2, VIT: 1, INT: 1 },
      },
      {
        id: 'sample-3',
        programId: DEFAULT_PROGRAMS[0].id,
        templateId: 'day-ppl-legs',
        name: 'Legs — Quads, Hamstrings & Calves',
        startedAt: new Date(Date.now() - 1 * 86400000).toISOString(),
        completedAt: new Date(Date.now() - 1 * 86400000 + 4000000).toISOString(),
        durationSec: 3900,
        totalVolumeKg: 7180,
        completedSets: 18,
        prCount: 2,
        exercises: [
          {
            id: 'sp5',
            exerciseId: 'ex-back-squat',
            repMin: 5,
            repMax: 8,
            targetRir: 2,
            restSec: 180,
            sets: [
              { id: 'ss10', type: 'W', weightKg: 110, reps: 6, rir: 2, completed: true, e1rmKg: 132, isPR: true },
              { id: 'ss11', type: 'W', weightKg: 110, reps: 6, rir: 2, completed: true, e1rmKg: 132 },
            ],
          },
          {
            id: 'sp6',
            exerciseId: 'ex-rdl-barbell',
            repMin: 6,
            repMax: 10,
            targetRir: 2,
            restSec: 135,
            sets: [
              { id: 'ss12', type: 'W', weightKg: 95, reps: 8, rir: 2, completed: true, e1rmKg: 120.3, isPR: true },
              { id: 'ss13', type: 'W', weightKg: 95, reps: 8, rir: 1, completed: true, e1rmKg: 120.3 },
            ],
          },
        ],
        xpEarned: { baseWorkout: 120, volumeXP: 160, setsXP: 216, prBonus: 150, rirBonus: 100, streakBonus: 89, total: 835 },
        statGains: { STR: 2, VIT: 1, AGI: 1, PER: 1 },
      },
    ];

    setState((prev) => {
      const mergedSessions = [...sampleSessions.reverse(), ...prev.sessions];
      const totalXP = Math.max(prev.profile.totalXP, 2480);
      const level = calculateLevelFromXP(totalXP).level;
      return {
        ...prev,
        sessions: mergedSessions,
        totalQuestsCompleted: Math.max(prev.totalQuestsCompleted, 12),
        totalRirLoggedSets: Math.max(prev.totalRirLoggedSets, 36),
        bodyMetrics: [
          { id: 'bm-s1', date: getDateKeyOffset(-1), weightKg: 74.2, waistCm: 79.5, chestCm: 102, armsCm: 36.5 },
          { id: 'bm-s2', date: getDateKeyOffset(-7), weightKg: 74.6, waistCm: 80.0, chestCm: 101.5, armsCm: 36.2 },
          { id: 'bm-s3', date: getDateKeyOffset(-14), weightKg: 75.1, waistCm: 80.5, chestCm: 101, armsCm: 36.0 },
        ],
        exerciseRecords: {
          'ex-bench-barbell': { bestE1rmKg: 92.5, bestWeightKg: 75, bestReps: 7, achievedAt: new Date(Date.now() - 5 * 86400000).toISOString() },
          'ex-chest-supported-row': { bestE1rmKg: 91, bestWeightKg: 65, bestReps: 12, achievedAt: new Date(Date.now() - 3 * 86400000).toISOString() },
          'ex-back-squat': { bestE1rmKg: 132, bestWeightKg: 110, bestReps: 6, achievedAt: new Date(Date.now() - 1 * 86400000).toISOString() },
          'ex-rdl-barbell': { bestE1rmKg: 120.3, bestWeightKg: 95, bestReps: 8, achievedAt: new Date(Date.now() - 1 * 86400000).toISOString() },
        },
        profile: {
          ...prev.profile,
          totalXP,
          level,
          streakDays: Math.max(prev.profile.streakDays, 5),
          longestStreak: Math.max(prev.profile.longestStreak, 5),
          lastActiveDate: getDateKeyOffset(-1),
          attributes: { STR: 18, VIT: 15, AGI: 13, INT: 15, PER: 14 },
        },
      };
    });
    playTransitionSound(state.profile.soundEnabled, { force: true });
    pushToast({ title: 'Loaded sample training week', subtitle: 'Charts and smart progression targets are now active', tone: 'violet' });
  }, [pushToast, state.profile.soundEnabled]);

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setLevelUpEvent(null);
    setLastSessionSummary(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    pushToast({ title: 'All local data cleared', tone: 'amber' });
  }, [pushToast]);

  const value: GameContextValue = {
    state,
    allExercises,
    exerciseMap,
    currentTab,
    switchTab,
    levelInfo,
    currentRank,
    todayKey,
    todayQuestLog,
    activeProgram,
    levelUpEvent,
    dismissLevelUp: () => setLevelUpEvent(null),
    lastSessionSummary,
    dismissSessionSummary: () => setLastSessionSummary(null),
    toasts,
    pushToast,
    dismissToast,
    transitionSeq,
    clearBurst,
    getScaledQuestTarget,
    updateQuestProgress,
    incrementQuest,
    completeQuest,
    addCustomQuest,
    deleteCustomQuest,
    getWeeklyGateProgress,
    claimDungeonGate,
    startWorkoutFromTemplate,
    startEmptyWorkout,
    addExerciseToDraft,
    removeExerciseFromDraft,
    swapExerciseInDraft,
    updateDraftExerciseMeta,
    addDraftSet,
    removeDraftSet,
    updateDraftSet,
    updateDraftMeta,
    finishActiveWorkout,
    discardActiveWorkout,
    deleteSession,
    saveProgram,
    deleteProgram,
    duplicateProgram,
    setActiveProgram,
    importProgramJSON,
    addCustomExercise,
    deleteCustomExercise,
    saveGymProfile,
    deleteGymProfile,
    addBodyMetric,
    deleteBodyMetric,
    updateProfile,
    equipTitle,
    exportBackupJSON,
    importBackupJSON,
    loadSampleWeek,
    resetAllData,
    syncStatus,
    lastSyncedAt,
    syncError,
    cloudConflict,
    syncNow,
    restoreFromCloud,
    overwriteCloudWithLocal,
    dismissCloudConflict: () => setCloudConflict(null),
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
};

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
