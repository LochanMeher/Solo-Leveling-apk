import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Dumbbell,
  Flame,
  Lock,
  RefreshCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { StatRadar } from '../components/StatRadar';
import { useAuth } from '../context/AuthContext';
import { useGame } from '../context/GameContext';
import { ADMIN_EMAIL } from '../firebase';
import {
  ActivityEventDoc,
  fetchAdminDashboardData,
  fetchHunterDetailsForAdmin,
  HunterSummaryDoc,
} from '../services/cloudSync';
import { AppState, WorkoutSession } from '../types';
import { playWindowCloseSound, playWindowOpenSound } from '../utils/audio';

type SortKey = 'updatedAt' | 'level' | 'totalXP' | 'totalWorkouts' | 'totalVolumeKg' | 'streakDays';
type AdminSubTab = 'hunters' | 'activity';

function formatTimestamp(val: Timestamp | string | undefined): string {
  if (!val) return '—';
  const d =
    val instanceof Timestamp
      ? val.toDate()
      : new Date(val);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMin = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return d.toLocaleDateString();
}

function tsMillis(val: Timestamp | string | undefined): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  const ms = new Date(val).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

const RANK_BADGE_CLASS: Record<string, string> = {
  E: 'text-slate-300 border-slate-400/30 bg-slate-500/10',
  D: 'text-sky-300 border-sky-400/35 bg-sky-500/10',
  C: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/10',
  B: 'text-blue-300 border-blue-400/40 bg-blue-500/15',
  A: 'text-indigo-300 border-indigo-400/40 bg-indigo-500/15',
  S: 'text-violet-300 border-violet-400/45 bg-violet-500/15',
  NATIONAL: 'text-amber-300 border-amber-400/45 bg-amber-500/15',
  MONARCH: 'text-fuchsia-200 border-fuchsia-400/50 bg-fuchsia-500/20',
};

const EVENT_LABEL: Record<string, { label: string; color: string }> = {
  account_linked: { label: 'Linked Gmail', color: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10' },
  workout_completed: { label: 'Workout', color: 'text-sky-300 border-sky-400/30 bg-sky-500/10' },
  level_up: { label: 'Level Up', color: 'text-violet-300 border-violet-400/35 bg-violet-500/12' },
  rank_up: { label: 'Rank Up', color: 'text-amber-300 border-amber-400/35 bg-amber-500/12' },
  cloud_sync: { label: 'Cloud Sync', color: 'text-blue-300 border-blue-400/30 bg-blue-500/10' },
};

export const AdminView: React.FC = () => {
  const { user, isAdmin } = useAuth();
  const { state, pushToast } = useGame();

  const [hunters, setHunters] = useState<HunterSummaryDoc[]>([]);
  const [activities, setActivities] = useState<ActivityEventDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<AdminSubTab>('hunters');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('updatedAt');

  const [selectedHunter, setSelectedHunter] = useState<HunterSummaryDoc | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailState, setDetailState] = useState<Partial<AppState> | null>(null);
  const [detailSessions, setDetailSessions] = useState<WorkoutSession[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminDashboardData();
      setHunters(data.hunters);
      setActivities(data.activities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin telemetry.');
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadDashboard();
    }
  }, [isAdmin, loadDashboard]);

  const openHunterInspector = async (hunter: HunterSummaryDoc) => {
    playWindowOpenSound(state.profile.soundEnabled);
    setSelectedHunter(hunter);
    setDetailState(null);
    setDetailSessions([]);
    setDetailLoading(true);
    try {
      const res = await fetchHunterDetailsForAdmin(hunter.uid);
      setDetailState(res.cloudState);
      setDetailSessions(res.sessions);
    } catch (err) {
      pushToast({
        title: 'Could not load full hunter profile',
        subtitle: err instanceof Error ? err.message.slice(0, 80) : undefined,
        tone: 'amber',
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const closeHunterInspector = () => {
    playWindowCloseSound(state.profile.soundEnabled);
    setSelectedHunter(null);
  };

  const exportAllJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      adminEmail: ADMIN_EMAIL,
      huntersCount: hunters.length,
      hunters,
      recentActivities: activities,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solo-leveling-admin-report-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Admin report exported', tone: 'blue' });
  };

  const exportSingleHunterJSON = () => {
    if (!selectedHunter) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      summary: selectedHunter,
      cloudState: detailState,
      sessions: detailSessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hunter-${selectedHunter.uid.slice(0, 10)}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Exported ${selectedHunter.hunterName}`, tone: 'blue' });
  };

  const kpis = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const totalWorkouts = hunters.reduce((acc, h) => acc + (h.totalWorkouts || 0), 0);
    const totalVolumeKg = hunters.reduce((acc, h) => acc + (h.totalVolumeKg || 0), 0);
    const totalQuests = hunters.reduce((acc, h) => acc + (h.totalQuestsCompleted || 0), 0);
    const activeToday = hunters.filter((h) => h.lastActiveDate === todayStr).length;
    const topLevel = hunters.reduce((max, h) => Math.max(max, h.level || 1), 0);
    const totalPRs = hunters.reduce((acc, h) => acc + (h.totalPRs || 0), 0);
    return {
      linkedHunters: hunters.length,
      totalWorkouts,
      totalVolumeKg: Math.round(totalVolumeKg),
      totalQuests,
      activeToday,
      topLevel,
      totalPRs,
    };
  }, [hunters]);

  const filteredHunters = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = hunters.filter((h) => {
      if (!q) return true;
      return (
        h.hunterName.toLowerCase().includes(q) ||
        h.email.toLowerCase().includes(q) ||
        h.displayName.toLowerCase().includes(q) ||
        h.rankId.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'updatedAt') return tsMillis(b.updatedAt) - tsMillis(a.updatedAt);
      return (b[sortBy] || 0) - (a[sortBy] || 0);
    });
  }, [hunters, search, sortBy]);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activities;
    return activities.filter(
      (a) =>
        a.hunterName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.type.toLowerCase().includes(q)
    );
  }, [activities, search]);

  if (!user || !isAdmin) {
    return (
      <div className="min-h-[65vh] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl system-panel p-8 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl border border-rose-400/40 bg-rose-500/15 flex items-center justify-center">
            <Lock className="w-7 h-7 text-rose-300" />
          </div>
          <h1 className="font-[var(--font-display)] text-3xl font-extrabold tracking-wide text-white">
            ACCESS RESTRICTED
          </h1>
          <p className="text-sm text-[#9cb0d8] leading-relaxed">
            The Admin Monitoring Portal is strictly restricted to the verified administrator account ({ADMIN_EMAIL}).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#c4b5fd] mb-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            <span>System Administrator Portal</span>
          </div>
          <h1 className="font-[var(--font-display)] text-3xl sm:text-4xl font-extrabold tracking-wide text-white leading-none">
            MONARCH OVERSIGHT
          </h1>
          <p className="mt-1.5 text-xs text-[#8ea0c4] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">Verified Admin: {user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={loading}
            className="min-h-[42px] px-4 rounded-xl border border-[#2b9cff]/35 bg-[#2b9cff]/14 hover:bg-[#2b9cff]/24 text-xs font-bold text-white flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportAllJSON}
            className="min-h-[42px] px-4 rounded-xl border border-[#8b5cf6]/40 bg-[#8b5cf6]/18 hover:bg-[#8b5cf6]/28 text-xs font-bold text-white flex items-center gap-2 transition cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Linked Hunters', value: kpis.linkedHunters, icon: Users, accent: 'text-[#5bb7ff]' },
          { label: 'Active Today', value: kpis.activeToday, icon: Flame, accent: 'text-amber-300' },
          { label: 'Total Workouts', value: kpis.totalWorkouts, icon: Dumbbell, accent: 'text-emerald-300' },
          { label: 'Total Volume', value: `${kpis.totalVolumeKg.toLocaleString()} kg`, icon: TrendingUp, accent: 'text-[#c4b5fd]' },
          { label: 'Quests Cleared', value: kpis.totalQuests, icon: CheckCircle2, accent: 'text-cyan-300' },
          { label: 'Top Level / PRs', value: `Lv ${kpis.topLevel || 1} · ${kpis.totalPRs}`, icon: Trophy, accent: 'text-amber-300' },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl system-panel p-4">
            <div className="flex items-center justify-between gap-2 text-[#8ea0c4]">
              <span className="text-[11px] font-medium truncate">{card.label}</span>
              <card.icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
            </div>
            <div className="mt-2 font-[var(--font-display)] text-2xl font-extrabold text-white num-tabular truncate">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Sub-navigation & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl border border-[#6e98e6]/20 bg-[#081022]">
          <button
            type="button"
            onClick={() => setSubTab('hunters')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'hunters' ? 'bg-[#2b9cff] text-[#040a16]' : 'text-[#8ea0c4] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Hunters ({hunters.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('activity')}
            className={`min-h-[38px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              subTab === 'activity' ? 'bg-[#8b5cf6] text-white' : 'text-[#8ea0c4] hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Activity ({activities.length})</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7e93bd] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, Gmail, rank…"
              className="w-full sm:w-64 min-h-[40px] pl-9 pr-3 rounded-xl border border-[#6e98e6]/25 bg-[#091224] text-xs text-white placeholder:text-[#6f83ab] focus:border-[#2b9cff] focus:outline-none"
            />
          </div>

          {subTab === 'hunters' && (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort hunters"
              className="min-h-[40px] px-3 rounded-xl border border-[#6e98e6]/25 bg-[#091224] text-xs text-white focus:border-[#2b9cff] focus:outline-none"
            >
              <option value="updatedAt">Sort: Last Synced</option>
              <option value="level">Sort: Level</option>
              <option value="totalXP">Sort: Total XP</option>
              <option value="totalWorkouts">Sort: Workouts</option>
              <option value="totalVolumeKg">Sort: Volume</option>
              <option value="streakDays">Sort: Streak</option>
            </select>
          )}
        </div>
      </div>

      {/* Error Notice */}
      {error && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/12 px-4 py-3 text-xs text-rose-200 break-words">
          {error}
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="rounded-2xl system-panel p-10 text-center text-sm text-[#8ea0c4]">
          Scanning linked hunter records…
        </div>
      ) : subTab === 'hunters' ? (
        filteredHunters.length === 0 ? (
          <div className="rounded-2xl system-panel p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-[#5bb7ff]/60 mx-auto" />
            <div className="text-sm font-semibold text-white">No linked hunters found</div>
            <p className="text-xs text-[#8ea0c4]">
              Accounts appear here automatically once users link their Gmail ID inside Settings.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl system-panel overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#6e98e6]/16 text-[11px] font-semibold uppercase tracking-wider text-[#7e93bd]">
                    <th className="py-3.5 px-4">Hunter / Gmail</th>
                    <th className="py-3.5 px-3">Rank & Lv</th>
                    <th className="py-3.5 px-3 text-right">XP</th>
                    <th className="py-3.5 px-3 text-right">Workouts</th>
                    <th className="py-3.5 px-3 text-right">Volume</th>
                    <th className="py-3.5 px-3 text-right">Quests</th>
                    <th className="py-3.5 px-3 text-right">Streak</th>
                    <th className="py-3.5 px-4 text-right">Last Synced</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#6e98e6]/10 text-xs">
                  {filteredHunters.map((h) => (
                    <tr
                      key={h.uid}
                      onClick={() => void openHunterInspector(h)}
                      className="hover:bg-[#2b9cff]/8 transition cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {h.photoURL ? (
                            <img
                              src={h.photoURL}
                              alt={h.hunterName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-xl border border-[#2b9cff]/40 object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl border border-[#2b9cff]/40 bg-[#0d1c3d] flex items-center justify-center font-bold text-[#5bb7ff] shrink-0">
                              {(h.hunterName || 'H').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-bold text-white flex items-center gap-1.5 truncate">
                              <span>{h.hunterName}</span>
                              {h.email.toLowerCase() === ADMIN_EMAIL && (
                                <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                              )}
                            </div>
                            <div className="text-[11px] text-[#8ea0c4] truncate">{h.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold num-tabular ${
                            RANK_BADGE_CLASS[h.rankId] || RANK_BADGE_CLASS.E
                          }`}
                        >
                          {h.rankId} · Lv {h.level}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-white num-tabular">
                        {Math.round(h.totalXP).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right text-[#cbd8f6] num-tabular">
                        {h.totalWorkouts}
                      </td>
                      <td className="py-3 px-3 text-right text-[#cbd8f6] num-tabular">
                        {Math.round(h.totalVolumeKg).toLocaleString()} kg
                      </td>
                      <td className="py-3 px-3 text-right text-[#cbd8f6] num-tabular">
                        {h.totalQuestsCompleted}
                      </td>
                      <td className="py-3 px-3 text-right text-amber-300 font-semibold num-tabular">
                        {h.streakDays}d
                      </td>
                      <td className="py-3 px-4 text-right text-[#8ea0c4] whitespace-nowrap">
                        {formatTimestamp(h.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden divide-y divide-[#6e98e6]/12">
              {filteredHunters.map((h) => (
                <button
                  key={h.uid}
                  type="button"
                  onClick={() => void openHunterInspector(h)}
                  className="w-full p-4 text-left hover:bg-[#2b9cff]/8 transition cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {h.photoURL ? (
                        <img
                          src={h.photoURL}
                          alt={h.hunterName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-xl border border-[#2b9cff]/40 object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-xl border border-[#2b9cff]/40 bg-[#0d1c3d] flex items-center justify-center font-bold text-[#5bb7ff] shrink-0">
                          {(h.hunterName || 'H').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                          <span>{h.hunterName}</span>
                          {h.email.toLowerCase() === ADMIN_EMAIL && (
                            <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-[#8ea0c4] truncate">{h.email}</div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full border text-[10px] font-bold num-tabular ${
                        RANK_BADGE_CLASS[h.rankId] || RANK_BADGE_CLASS.E
                      }`}
                    >
                      {h.rankId} · Lv {h.level}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center bg-[#070e1f]/70 rounded-xl p-2 num-tabular">
                    <div>
                      <div className="text-[10px] text-[#7e93bd]">XP</div>
                      <div className="text-xs font-bold text-white">{Math.round(h.totalXP).toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7e93bd]">Workouts</div>
                      <div className="text-xs font-bold text-white">{h.totalWorkouts}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7e93bd]">Quests</div>
                      <div className="text-xs font-bold text-white">{h.totalQuestsCompleted}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#7e93bd]">Streak</div>
                      <div className="text-xs font-bold text-amber-300">{h.streakDays}d</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#7e93bd]">
                    <span className="truncate">{h.lastWorkoutName || 'No workouts yet'}</span>
                    <span className="shrink-0">{formatTimestamp(h.updatedAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )
      ) : (
        /* Global Activity Feed */
        <div className="rounded-2xl system-panel divide-y divide-[#6e98e6]/12">
          {filteredActivities.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Activity className="w-8 h-8 text-[#8b5cf6]/60 mx-auto" />
              <div className="text-sm font-semibold text-white">No activity events yet</div>
              <p className="text-xs text-[#8ea0c4]">
                Account links, completed workouts, and manual cloud syncs appear here.
              </p>
            </div>
          ) : (
            filteredActivities.map((ev) => {
              const badge = EVENT_LABEL[ev.type] || {
                label: ev.type,
                color: 'text-slate-300 border-slate-400/30 bg-slate-500/10',
              };
              return (
                <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${badge.color}`}>
                        {badge.label}
                      </span>
                      <span className="text-xs font-bold text-white truncate">{ev.hunterName}</span>
                      <span className="text-[11px] text-[#7e93bd] truncate">{ev.email}</span>
                    </div>
                    <p className="text-xs text-[#cbd8f6]">{ev.summary}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#7e93bd] shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{formatTimestamp(ev.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Hunter Inspector Modal */}
      {selectedHunter && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl system-panel overflow-hidden animate-sheet-up">
            <div className="w-10 h-1 rounded-full bg-[#6e98e6]/30 mx-auto mt-2.5 sm:hidden" />

            <div className="flex items-center justify-between px-5 py-4 border-b border-[#6e98e6]/16">
              <div className="flex items-center gap-3 min-w-0">
                {selectedHunter.photoURL ? (
                  <img
                    src={selectedHunter.photoURL}
                    alt={selectedHunter.hunterName}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl border border-[#2b9cff]/45 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl border border-[#2b9cff]/45 bg-[#0d1c3d] flex items-center justify-center font-bold text-[#5bb7ff] shrink-0">
                    {(selectedHunter.hunterName || 'H').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="font-[var(--font-heading)] text-xl font-bold text-white truncate">
                    {selectedHunter.hunterName}
                  </h2>
                  <p className="text-xs text-[#8ea0c4] truncate">
                    {selectedHunter.email} · {selectedHunter.rankId} Rank · Lv {selectedHunter.level}
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-major-sound="true"
                onClick={closeHunterInspector}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
                aria-label="Close inspector"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Quick Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 num-tabular">
                {[
                  { label: 'Total XP', val: Math.round(selectedHunter.totalXP).toLocaleString() },
                  { label: 'Workouts', val: selectedHunter.totalWorkouts },
                  { label: 'Total PRs', val: selectedHunter.totalPRs },
                  { label: 'Achievements', val: selectedHunter.achievementsCount },
                  { label: 'Volume', val: `${Math.round(selectedHunter.totalVolumeKg).toLocaleString()} kg` },
                  { label: 'Quests', val: selectedHunter.totalQuestsCompleted },
                  { label: 'Streak', val: `${selectedHunter.streakDays}d (max ${selectedHunter.longestStreak}d)` },
                  { label: 'Programs', val: selectedHunter.programsCount },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl border border-[#6e98e6]/16 bg-[#081126] p-3">
                    <div className="text-[10px] text-[#7e93bd]">{s.label}</div>
                    <div className="mt-1 text-sm font-bold text-white truncate">{s.val}</div>
                  </div>
                ))}
              </div>

              {/* Attribute Radar */}
              <div className="rounded-2xl border border-[#6e98e6]/16 bg-[#081126] p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#5bb7ff]" />
                    <span>Hunter Attributes</span>
                  </span>
                  <span className="text-[11px] text-[#8ea0c4]">{selectedHunter.equippedTitle}</span>
                </div>
                <StatRadar attributes={selectedHunter.attributes} />
              </div>

              {/* Synced Details */}
              {detailLoading ? (
                <div className="text-center text-xs text-[#8ea0c4] py-4">
                  Loading synced workout history and programs…
                </div>
              ) : (
                <>
                  {/* Programs */}
                  {detailState?.programs && detailState.programs.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#8ea0c4]">Saved Programs ({detailState.programs.length})</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {detailState.programs.slice(0, 6).map((p) => (
                          <div key={p.id} className="rounded-xl border border-[#6e98e6]/16 bg-[#081126] p-3">
                            <div className="text-xs font-bold text-white truncate">{p.name}</div>
                            <div className="text-[11px] text-[#8ea0c4]">
                              {p.splitType} · {p.goal} · {p.days?.length || 0} days
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Recent Sessions */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[#8ea0c4]">
                      Recent Synced Workouts ({detailSessions.length})
                    </h3>
                    {detailSessions.length === 0 ? (
                      <div className="rounded-xl border border-[#6e98e6]/14 bg-[#081126] p-4 text-xs text-[#7e93bd]">
                        No workout sessions synced yet.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {detailSessions.slice(0, 12).map((sess) => (
                          <div
                            key={sess.id}
                            className="rounded-xl border border-[#6e98e6]/16 bg-[#081126] px-3.5 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">{sess.name}</div>
                              <div className="text-[11px] text-[#8ea0c4] num-tabular">
                                {sess.completedSets} sets · {Math.round(sess.totalVolumeKg).toLocaleString()} kg
                                {sess.prCount > 0 ? ` · ${sess.prCount} PR` : ''}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs font-bold text-[#5bb7ff] num-tabular">
                                +{sess.xpEarned?.total || 0} XP
                              </div>
                              <div className="text-[10px] text-[#7e93bd]">
                                {formatTimestamp(sess.completedAt)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={exportSingleHunterJSON}
                className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] hover:bg-[#52b0ff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Hunter Data (.json)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
