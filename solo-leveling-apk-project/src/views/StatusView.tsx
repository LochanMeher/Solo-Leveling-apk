import React from 'react';
import { ArrowRight, Check, Flame, Play, Plus, ScrollText, ShieldCheck, Trophy } from 'lucide-react';
import { StatRadar } from '../components/StatRadar';
import { useGame } from '../context/GameContext';
import { formatWeight, getDateKeyOffset, getNextRank } from '../utils/progression';

const LOGO_SRC = '/assets/aistudio/db7037de7e594360eff498c1da97fcda_907c47d0.jpg';
const WORDMARK_SRC = '/assets/aistudio/95bdb2bceeac585309a2b52beff9b5b6daca55d1c9a857155f803c926422b896_52892d0f.jpg';

export const StatusView: React.FC = () => {
  const {
    state,
    levelInfo,
    currentRank,
    todayQuestLog,
    getScaledQuestTarget,
    incrementQuest,
    activeProgram,
    startWorkoutFromTemplate,
    startEmptyWorkout,
    switchTab,
    loadSampleWeek,
  } = useGame();

  const nextRank = getNextRank(currentRank);
  const completedCount = state.dailyQuests.filter((q) => todayQuestLog.completedIds.includes(q.id)).length;
  const totalQuests = state.dailyQuests.length;
  const questPct = totalQuests > 0 ? Math.round((completedCount / totalQuests) * 100) : 0;

  const nextDay =
    activeProgram && activeProgram.days.length > 0
      ? activeProgram.days[state.profile.nextDayIndex % activeProgram.days.length]
      : null;

  const totalVolumeKg = state.sessions.reduce((acc, s) => acc + s.totalVolumeKg, 0);
  const totalPRs = state.sessions.reduce((acc, s) => acc + s.prCount, 0);
  const unlockedAchCount = Object.keys(state.unlockedAchievements).length;

  // Build 7-day calendar strip ending today
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const key = getDateKeyOffset(i - 6);
    const dt = new Date(key + 'T12:00:00');
    const trained = state.sessions.some((s) => s.completedAt.slice(0, 10) === key);
    const questActive = (state.questLogs[key]?.completedIds.length || 0) > 0;
    return {
      key,
      label: dt.toLocaleDateString(undefined, { weekday: 'narrow' }),
      dayNum: dt.getDate(),
      trained,
      questActive,
      isToday: i === 6,
    };
  });

  return (
    <div className="space-y-6 animate-system-in">
      {/* Hero Banner blending the user's exact uploaded Wordmark + Logo */}
      <section className="relative overflow-hidden rounded-2xl system-panel">
        <div className="relative h-36 sm:h-44 lg:h-48 w-full overflow-hidden bg-[#060b18]">
          <img
            src={WORDMARK_SRC}
            alt="SOLO LEVELING"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-95 wordmark-blend"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070d1d] via-[#070d1d]/30 to-[#050811]/25" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#050811]/70 via-transparent to-[#050811]/60" />
        </div>

        <div className="relative -mt-12 px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
              <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-[#2b9cff]/60 bg-[#050811] shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
                <img
                  src={LOGO_SRC}
                  alt="SOLO LEVELING Hunter emblem"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="min-w-0 pb-0.5">
                <div className="flex items-center gap-2 text-xs text-[#9cb0d8]">
                  <span style={{ color: currentRank.accentColor }} className="font-semibold">
                    {currentRank.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{state.profile.equippedTitle}</span>
                </div>
                <h1 className="mt-0.5 font-[var(--font-display)] text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-none truncate">
                  {state.profile.name}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="text-left sm:text-right">
                <div className="text-[11px] text-[#8ea0c4]">Hunter Level</div>
                <div className="font-[var(--font-display)] text-3xl font-extrabold text-white leading-none num-tabular">
                  Lv {levelInfo.level}
                </div>
              </div>
              {state.activeDraft ? (
                <button
                  type="button"
                  onClick={() => switchTab('train')}
                  className="min-h-[46px] px-4 rounded-xl bg-[#8b5cf6] text-white font-semibold text-sm flex items-center gap-2 hover:bg-[#a78bfa] transition active:scale-[0.98] whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume Workout</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    nextDay && activeProgram
                      ? startWorkoutFromTemplate(activeProgram.id, nextDay)
                      : startEmptyWorkout()
                  }
                  className="min-h-[46px] px-4 rounded-xl bg-[#2b9cff] text-[#040a16] font-bold text-sm flex items-center gap-2 hover:bg-[#5bb7ff] transition active:scale-[0.98] whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Workout</span>
                </button>
              )}
            </div>
          </div>

          {/* XP Progress Bar */}
          <div className="mt-5">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#9cb0d8] num-tabular">
                {levelInfo.xpIntoLevel.toLocaleString()} / {levelInfo.xpForNextLevel.toLocaleString()} XP
              </span>
              <span className="text-[#7e93bd] num-tabular">
                {nextRank
                  ? `${nextRank.minLevel - levelInfo.level} lv to ${nextRank.label}`
                  : 'Peak Rank Reached'}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0c162e]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6] transition-transform duration-300 origin-left"
                style={{ width: `${Math.max(2, levelInfo.progressPct)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Primary KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl system-panel p-4">
          <div className="flex items-center justify-between text-xs text-[#8ea0c4]">
            <span>Streak</span>
            <Flame className="w-4 h-4 text-[#5bb7ff]" />
          </div>
          <div className="mt-2 font-[var(--font-display)] text-3xl font-bold text-white num-tabular leading-none">
            {state.profile.streakDays} <span className="text-base font-sans text-[#8ea0c4]">days</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#7e93bd] num-tabular">
            Best: {state.profile.longestStreak} days
          </div>
        </div>

        <div className="rounded-2xl system-panel p-4">
          <div className="flex items-center justify-between text-xs text-[#8ea0c4]">
            <span>Daily Quests</span>
            <ScrollText className="w-4 h-4 text-[#a78bfa]" />
          </div>
          <div className="mt-2 font-[var(--font-display)] text-3xl font-bold text-white num-tabular leading-none">
            {completedCount}/{totalQuests}
          </div>
          <div className="mt-1.5 text-[11px] text-[#7e93bd] num-tabular">
            {questPct}% complete today
          </div>
        </div>

        <div className="rounded-2xl system-panel p-4">
          <div className="flex items-center justify-between text-xs text-[#8ea0c4]">
            <span>Total Volume</span>
            <ShieldCheck className="w-4 h-4 text-[#5bb7ff]" />
          </div>
          <div className="mt-2 font-[var(--font-display)] text-3xl font-bold text-white num-tabular leading-none truncate">
            {formatWeight(totalVolumeKg, state.profile.unit, false)}
            <span className="ml-1 text-base font-sans text-[#8ea0c4]">{state.profile.unit}</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#7e93bd] num-tabular">
            {state.sessions.length} sessions logged
          </div>
        </div>

        <div className="rounded-2xl system-panel p-4">
          <div className="flex items-center justify-between text-xs text-[#8ea0c4]">
            <span>PRs & Honors</span>
            <Trophy className="w-4 h-4 text-[#a78bfa]" />
          </div>
          <div className="mt-2 font-[var(--font-display)] text-3xl font-bold text-white num-tabular leading-none">
            {totalPRs} <span className="text-base font-sans text-[#8ea0c4]">PRs</span>
          </div>
          <div className="mt-1.5 text-[11px] text-[#7e93bd] num-tabular">
            {unlockedAchCount} achievements unlocked
          </div>
        </div>
      </section>

      {/* Main 2-Column Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left column: Next Scheduled Workout + Daily Quest Quick Log */}
        <div className="lg:col-span-7 space-y-5">
          {/* Next Workout Card */}
          <section className="rounded-2xl system-panel p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-[#8ea0c4]">
                  {activeProgram ? `${activeProgram.name} · ${activeProgram.goal}` : 'Training Queue'}
                </p>
                <h2 className="mt-0.5 font-[var(--font-heading)] text-xl font-bold text-white">
                  {nextDay ? nextDay.name : 'Ready to Train'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => switchTab('workouts')}
                className="text-xs font-medium text-[#5bb7ff] hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer min-h-[36px]"
              >
                <span>All Plans</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {nextDay ? (
              <div className="mt-3">
                <p className="text-xs text-[#9cb0d8] num-tabular">
                  {nextDay.focus} · {nextDay.exercises.length} exercises · ~{nextDay.estimatedMinutes} min
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => activeProgram && startWorkoutFromTemplate(activeProgram.id, nextDay)}
                    className="min-h-[44px] px-5 rounded-xl bg-[#2b9cff] text-[#040a16] font-bold text-sm flex items-center gap-2 hover:bg-[#5bb7ff] transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Launch Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEmptyWorkout('Freestyle Session')}
                    className="min-h-[44px] px-4 rounded-xl border border-[#6e98e6]/25 bg-white/5 text-sm font-medium text-[#e6eeff] hover:bg-white/10 transition cursor-pointer"
                  >
                    Empty Workout
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => switchTab('workouts')}
                className="mt-4 min-h-[44px] px-4 rounded-xl bg-[#2b9cff] text-[#040a16] font-bold text-sm cursor-pointer"
              >
                Build a Workout Program
              </button>
            )}

            {/* 7-day consistency strip */}
            <div className="mt-5 pt-4 border-t border-[#6e98e6]/12">
              <div className="flex items-center justify-between text-xs text-[#8ea0c4] mb-3">
                <span>Past 7 days</span>
                <span>Workout / Quest activity</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {weekDays.map((d) => (
                  <div
                    key={d.key}
                    className={`flex flex-col items-center justify-center rounded-xl py-2.5 border transition ${
                      d.trained
                        ? 'border-[#2b9cff]/55 bg-[#2b9cff]/18 text-white'
                        : d.questActive
                        ? 'border-[#8b5cf6]/45 bg-[#8b5cf6]/14 text-white'
                        : d.isToday
                        ? 'border-[#6e98e6]/35 bg-[#121c36] text-white'
                        : 'border-transparent bg-[#0a1225] text-[#7e93bd]'
                    }`}
                  >
                    <span className="text-[10px] font-medium opacity-80">{d.label}</span>
                    <span className="mt-0.5 text-sm font-bold num-tabular">{d.dayNum}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Daily Quests Quick Check-in */}
          <section className="rounded-2xl system-panel p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="font-[var(--font-heading)] text-lg font-bold text-white">Today's Quests</h2>
                <p className="text-xs text-[#8ea0c4]">Clear all directives for +250 bonus XP</p>
              </div>
              <button
                type="button"
                onClick={() => switchTab('quests')}
                className="text-xs font-medium text-[#5bb7ff] hover:text-white flex items-center gap-1 whitespace-nowrap cursor-pointer min-h-[36px]"
              >
                <span>Open Board</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#6e98e6]/12">
              {state.dailyQuests.slice(0, 5).map((q) => {
                const target = getScaledQuestTarget(q);
                const val = todayQuestLog.progress[q.id] || 0;
                const done = todayQuestLog.completedIds.includes(q.id);
                const pct = Math.min(100, Math.round((val / target) * 100));

                return (
                  <div key={q.id} className="flex items-center gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => incrementQuest(q.id)}
                      disabled={done}
                      className={`h-11 w-11 shrink-0 flex items-center justify-center rounded-xl border transition cursor-pointer ${
                        done
                          ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-300 cursor-default'
                          : 'border-[#6e98e6]/25 bg-[#111c36] text-[#5bb7ff] hover:border-[#2b9cff]/60 active:scale-95'
                      }`}
                      aria-label={done ? `${q.title} completed` : `Add progress to ${q.title}`}
                    >
                      {done ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`text-sm font-semibold truncate ${done ? 'text-[#8ea0c4] line-through' : 'text-white'}`}>
                          {q.title}
                        </span>
                        <span className="text-xs text-[#9cb0d8] num-tabular shrink-0">
                          {val}/{target} {q.unit}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0d1730]">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            done ? 'bg-emerald-400' : 'bg-[#2b9cff]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right column: Attribute Radar + Rank Progression preview */}
        <div className="lg:col-span-5 space-y-5">
          <section className="rounded-2xl system-panel p-5">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h2 className="font-[var(--font-heading)] text-lg font-bold text-white">Attributes</h2>
                <p className="text-xs text-[#8ea0c4]">Computed from real lifts, RIR & quests</p>
              </div>
              <span className="text-xs text-[#a78bfa] num-tabular font-medium">
                {state.profile.totalXP.toLocaleString()} XP
              </span>
            </div>
            <StatRadar attributes={state.profile.attributes} />
          </section>

          {/* First-run gentle sample preview trigger (only when zero sessions logged) */}
          {state.sessions.length === 0 && (
            <section className="rounded-2xl border border-[#8b5cf6]/30 bg-[#11122a]/80 p-5">
              <h3 className="font-[var(--font-heading)] text-base font-bold text-white">
                Preview Smart Progression
              </h3>
              <p className="mt-1 text-xs text-[#a8b8dc] leading-relaxed">
                Start fresh with your own gym session above, or load a sample training week to inspect e1RM curves, volume landmarks, and double-progression targets right away.
              </p>
              <button
                type="button"
                onClick={loadSampleWeek}
                className="mt-3.5 min-h-[42px] px-4 rounded-xl border border-[#8b5cf6]/45 bg-[#8b5cf6]/18 text-xs font-semibold text-[#e2d8ff] hover:bg-[#8b5cf6]/28 transition cursor-pointer"
              >
                Load Sample Week
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
