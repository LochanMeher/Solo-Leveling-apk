import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AppState, AttributeKey, HunterRankId, WorkoutSession } from '../types';
import { calculateLevelFromXP, getRankForLevel } from '../utils/progression';

export interface HunterSummaryDoc {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  hunterName: string;
  equippedTitle: string;
  rankId: HunterRankId;
  level: number;
  totalXP: number;
  streakDays: number;
  longestStreak: number;
  totalWorkouts: number;
  totalVolumeKg: number;
  totalPRs: number;
  totalQuestsCompleted: number;
  achievementsCount: number;
  programsCount: number;
  unit: 'kg' | 'lb';
  lastActiveDate: string;
  lastWorkoutName: string;
  lastWorkoutAt: string;
  attributes: Record<AttributeKey, number>;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export type ActivityEventType =
  | 'account_linked'
  | 'workout_completed'
  | 'level_up'
  | 'rank_up'
  | 'cloud_sync';

export interface ActivityEventDoc {
  id: string;
  ownerId: string;
  email: string;
  hunterName: string;
  type: ActivityEventType;
  summary: string;
  value: number;
  createdAt?: Timestamp | string;
}

export interface RemoteSnapshotMeta {
  level: number;
  totalXP: number;
  totalWorkouts: number;
  hunterName: string;
  updatedAtIso: string;
}

const VALID_RANKS: HunterRankId[] = ['E', 'D', 'C', 'B', 'A', 'S', 'NATIONAL', 'MONARCH'];

function clampStr(val: unknown, max: number, fallback = ''): string {
  const s = typeof val === 'string' ? val : val == null ? fallback : String(val);
  return s.slice(0, max);
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeForFirestore<T>(input: T): T {
  if (input === undefined) return null as T;
  if (input === null || typeof input !== 'object') return input;
  if (input instanceof Date) return input.toISOString() as T;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeForFirestore(item)) as T;
  }
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input as Record<string, unknown>)) {
    if (val !== undefined) {
      out[key] = sanitizeForFirestore(val);
    }
  }
  return out as T;
}

function safeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `${fallbackPrefix}-${Date.now()}`;
}

export function buildHunterSummaryPayload(user: User, state: AppState) {
  const levelInfo = calculateLevelFromXP(state.profile.totalXP);
  const rank = getRankForLevel(levelInfo.level);
  const rankId: HunterRankId = VALID_RANKS.includes(rank.id) ? rank.id : 'E';
  const totalVolumeKg = state.sessions.reduce((acc, s) => acc + (s.totalVolumeKg || 0), 0);
  const totalPRs = state.sessions.reduce((acc, s) => acc + (s.prCount || 0), 0);
  const latest = state.sessions[0];

  const attrs = state.profile.attributes || { STR: 10, VIT: 10, AGI: 10, INT: 10, PER: 10 };

  return {
    uid: safeId(user.uid, 'user'),
    email: clampStr(user.email, 254, ''),
    displayName: clampStr(user.displayName, 120, state.profile.name || 'Hunter'),
    photoURL: clampStr(user.photoURL, 500, ''),
    hunterName: clampStr(state.profile.name, 80, 'Hunter'),
    equippedTitle: clampStr(state.profile.equippedTitle, 80, 'Awakened Trainee'),
    rankId,
    level: clampNum(levelInfo.level, 1, 999, 1),
    totalXP: clampNum(Math.round(state.profile.totalXP), 0, 100000000, 0),
    streakDays: clampNum(Math.round(state.profile.streakDays), 0, 36500, 0),
    longestStreak: clampNum(Math.round(state.profile.longestStreak), 0, 36500, 0),
    totalWorkouts: clampNum(state.sessions.length, 0, 100000, 0),
    totalVolumeKg: clampNum(Math.round(totalVolumeKg * 100) / 100, 0, 1000000000, 0),
    totalPRs: clampNum(totalPRs, 0, 1000000, 0),
    totalQuestsCompleted: clampNum(state.totalQuestsCompleted, 0, 1000000, 0),
    achievementsCount: clampNum(Object.keys(state.unlockedAchievements || {}).length, 0, 500, 0),
    programsCount: clampNum(state.programs.length, 0, 100, 0),
    unit: state.profile.unit === 'lb' ? ('lb' as const) : ('kg' as const),
    lastActiveDate: clampStr(state.profile.lastActiveDate, 20, ''),
    lastWorkoutName: clampStr(latest?.name, 120, ''),
    lastWorkoutAt: clampStr(latest?.completedAt, 40, ''),
    attributes: {
      STR: clampNum(attrs.STR, 0, 10000, 10),
      VIT: clampNum(attrs.VIT, 0, 10000, 10),
      AGI: clampNum(attrs.AGI, 0, 10000, 10),
      INT: clampNum(attrs.INT, 0, 10000, 10),
      PER: clampNum(attrs.PER, 0, 10000, 10),
    },
  };
}

function buildCloudStatePayload(userId: string, state: AppState) {
  return sanitizeForFirestore({
    ownerId: safeId(userId, 'user'),
    version: clampNum(state.version || 1, 1, 100, 1),
    profile: state.profile,
    customExercises: (state.customExercises || []).slice(0, 200),
    gymProfiles: (state.gymProfiles || []).slice(0, 50),
    programs: (state.programs || []).slice(0, 50),
    dailyQuests: (state.dailyQuests || []).slice(0, 100),
    questLogs: state.questLogs || {},
    claimedGateIds: (state.claimedGateIds || []).slice(-500),
    unlockedAchievements: state.unlockedAchievements || {},
    bodyMetrics: (state.bodyMetrics || []).slice(0, 365),
    totalQuestsCompleted: clampNum(state.totalQuestsCompleted, 0, 1000000, 0),
    totalRirLoggedSets: clampNum(state.totalRirLoggedSets, 0, 10000000, 0),
    exerciseRecords: state.exerciseRecords || {},
  });
}

function buildSessionPayload(userId: string, session: WorkoutSession) {
  const sid = safeId(session.id, 'sess');
  return {
    sid,
    payload: sanitizeForFirestore({
      ownerId: safeId(userId, 'user'),
      sessionId: sid,
      programId: clampStr(session.programId, 128, ''),
      templateId: clampStr(session.templateId, 128, ''),
      name: clampStr(session.name, 120, 'Gym Session'),
      startedAt: clampStr(session.startedAt, 40, new Date().toISOString()),
      completedAt: clampStr(session.completedAt, 40, new Date().toISOString()),
      durationSec: clampNum(Math.round(session.durationSec), 0, 86400, 60),
      totalVolumeKg: clampNum(Math.round(session.totalVolumeKg * 100) / 100, 0, 1000000, 0),
      completedSets: clampNum(Math.round(session.completedSets), 0, 500, 0),
      prCount: clampNum(Math.round(session.prCount), 0, 200, 0),
      xpTotal: clampNum(Math.round(session.xpEarned?.total || 0), 0, 1000000, 0),
      exercises: (session.exercises || []).slice(0, 30),
      xpEarned: session.xpEarned || {},
      statGains: session.statGains || {},
      notes: clampStr(session.notes, 1000, ''),
    }),
  };
}

export async function logActivityEvent(
  user: User,
  hunterName: string,
  type: ActivityEventType,
  summary: string,
  value = 0
): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  const eventId = safeId(`evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, 'evt');
  const path = `activity/${eventId}`;
  try {
    await setDoc(doc(db, 'activity', eventId), {
      ownerId: safeId(user.uid, 'user'),
      email: clampStr(user.email, 254, ''),
      hunterName: clampStr(hunterName, 80, 'Hunter'),
      type,
      summary: clampStr(summary, 240, type),
      value: clampNum(Math.round(value), 0, 1000000000, 0),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function getRemoteSummaryMeta(user: User): Promise<RemoteSnapshotMeta | null> {
  const uid = safeId(user.uid, 'user');
  const path = `hunters/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'hunters', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as HunterSummaryDoc;
    const updatedAtIso =
      data.updatedAt instanceof Timestamp
        ? data.updatedAt.toDate().toISOString()
        : typeof data.updatedAt === 'string'
        ? data.updatedAt
        : new Date().toISOString();
    return {
      level: data.level || 1,
      totalXP: data.totalXP || 0,
      totalWorkouts: data.totalWorkouts || 0,
      hunterName: data.hunterName || 'Hunter',
      updatedAtIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncHunterToCloud(
  user: User,
  state: AppState,
  options?: {
    sessionToSync?: WorkoutSession;
    syncAllSessions?: boolean;
    event?: { type: ActivityEventType; summary: string; value?: number };
    hunterDocExists?: boolean;
  }
): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  const uid = safeId(user.uid, 'user');

  // 1. Write /hunters/{uid} summary FIRST (required by Master Gate for subcollections)
  const summaryPath = `hunters/${uid}`;
  const summaryPayload = buildHunterSummaryPayload(user, state);
  try {
    let exists = options?.hunterDocExists;
    if (exists === undefined) {
      const existingSnap = await getDoc(doc(db, 'hunters', uid));
      exists = existingSnap.exists();
    }

    if (exists) {
      const { uid: _uid, ...updateFields } = summaryPayload;
      await updateDoc(doc(db, 'hunters', uid), {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'hunters', uid), {
        ...summaryPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, summaryPath);
  }

  // 2. Write /hunters/{uid}/cloudState/main
  const statePath = `hunters/${uid}/cloudState/main`;
  const statePayload = buildCloudStatePayload(uid, state);
  try {
    const existingState = await getDoc(doc(db, 'hunters', uid, 'cloudState', 'main'));
    if (existingState.exists()) {
      const { ownerId: _ownerId, ...updateFields } = statePayload;
      await updateDoc(doc(db, 'hunters', uid, 'cloudState', 'main'), {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'hunters', uid, 'cloudState', 'main'), {
        ...statePayload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, statePath);
  }

  // 3. Optionally sync individual session(s)
  const sessionsToUpload = options?.syncAllSessions
    ? state.sessions.slice(0, 30)
    : options?.sessionToSync
    ? [options.sessionToSync]
    : [];

  for (const session of sessionsToUpload) {
    const { sid, payload } = buildSessionPayload(uid, session);
    const sPath = `hunters/${uid}/sessions/${sid}`;
    try {
      const existingSess = await getDoc(doc(db, 'hunters', uid, 'sessions', sid));
      if (!existingSess.exists()) {
        await setDoc(doc(db, 'hunters', uid, 'sessions', sid), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, sPath);
    }
  }

  // 4. Optional monitoring activity log
  if (options?.event) {
    await logActivityEvent(
      user,
      summaryPayload.hunterName,
      options.event.type,
      options.event.summary,
      options.event.value ?? summaryPayload.totalXP
    );
  }
}

export async function loadHunterFromCloud(userId: string): Promise<{
  cloudState: Partial<AppState> | null;
  sessions: WorkoutSession[];
}> {
  const uid = safeId(userId, 'user');
  const statePath = `hunters/${uid}/cloudState/main`;
  const sessionsPath = `hunters/${uid}/sessions`;

  let cloudState: Partial<AppState> | null = null;
  try {
    const snap = await getDoc(doc(db, 'hunters', uid, 'cloudState', 'main'));
    if (snap.exists()) {
      const data = snap.data();
      cloudState = {
        version: typeof data.version === 'number' ? data.version : 1,
        profile: data.profile,
        customExercises: Array.isArray(data.customExercises) ? data.customExercises : [],
        gymProfiles: Array.isArray(data.gymProfiles) ? data.gymProfiles : [],
        programs: Array.isArray(data.programs) ? data.programs : [],
        dailyQuests: Array.isArray(data.dailyQuests) ? data.dailyQuests : [],
        questLogs: data.questLogs && typeof data.questLogs === 'object' ? data.questLogs : {},
        claimedGateIds: Array.isArray(data.claimedGateIds) ? data.claimedGateIds : [],
        unlockedAchievements:
          data.unlockedAchievements && typeof data.unlockedAchievements === 'object'
            ? data.unlockedAchievements
            : {},
        bodyMetrics: Array.isArray(data.bodyMetrics) ? data.bodyMetrics : [],
        totalQuestsCompleted: typeof data.totalQuestsCompleted === 'number' ? data.totalQuestsCompleted : 0,
        totalRirLoggedSets: typeof data.totalRirLoggedSets === 'number' ? data.totalRirLoggedSets : 0,
        exerciseRecords:
          data.exerciseRecords && typeof data.exerciseRecords === 'object' ? data.exerciseRecords : {},
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, statePath);
  }

  const sessions: WorkoutSession[] = [];
  try {
    const q = query(collection(db, 'hunters', uid, 'sessions'), orderBy('completedAt', 'desc'), limit(100));
    const snaps = await getDocs(q);
    for (const d of snaps.docs) {
      const s = d.data();
      sessions.push({
        id: String(s.sessionId || d.id),
        programId: s.programId || undefined,
        templateId: s.templateId || undefined,
        name: String(s.name || 'Gym Session'),
        startedAt: String(s.startedAt || ''),
        completedAt: String(s.completedAt || ''),
        durationSec: Number(s.durationSec) || 0,
        totalVolumeKg: Number(s.totalVolumeKg) || 0,
        completedSets: Number(s.completedSets) || 0,
        prCount: Number(s.prCount) || 0,
        exercises: Array.isArray(s.exercises) ? s.exercises : [],
        xpEarned: s.xpEarned || {
          baseWorkout: 0,
          volumeXP: 0,
          setsXP: 0,
          prBonus: 0,
          rirBonus: 0,
          streakBonus: 0,
          total: Number(s.xpTotal) || 0,
        },
        statGains: s.statGains || {},
        notes: s.notes || undefined,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }

  return { cloudState, sessions };
}

export async function deleteSessionFromCloud(user: User, sessionId: string): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  const uid = safeId(user.uid, 'user');
  const sid = safeId(sessionId, 'sess');
  const path = `hunters/${uid}/sessions/${sid}`;
  try {
    await deleteDoc(doc(db, 'hunters', uid, 'sessions', sid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminDashboardData(): Promise<{
  hunters: HunterSummaryDoc[];
  activities: ActivityEventDoc[];
}> {
  const huntersPath = 'hunters';
  const activityPath = 'activity';

  let hunters: HunterSummaryDoc[] = [];
  try {
    const hQuery = query(collection(db, huntersPath), orderBy('updatedAt', 'desc'), limit(200));
    const hSnap = await getDocs(hQuery);
    hunters = hSnap.docs.map((d) => d.data() as HunterSummaryDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, huntersPath);
  }

  let activities: ActivityEventDoc[] = [];
  try {
    const aQuery = query(collection(db, activityPath), orderBy('createdAt', 'desc'), limit(100));
    const aSnap = await getDocs(aQuery);
    activities = aSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ActivityEventDoc, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, activityPath);
  }

  return { hunters, activities };
}

export async function fetchHunterDetailsForAdmin(userId: string) {
  return loadHunterFromCloud(userId);
}
