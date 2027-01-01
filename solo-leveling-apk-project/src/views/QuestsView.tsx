import React, { useState } from 'react';
import { Award, Check, Flame, Lock, Plus, Shield, Trash2, Trophy, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { ACHIEVEMENTS_CATALOG, WEEKLY_DUNGEON_GATES } from '../data/catalog';
import { AttributeKey } from '../types';
import { formatWeight, getWeekKey } from '../utils/progression';

type SubTab = 'daily' | 'gates' | 'achievements';

export const QuestsView: React.FC = () => {
  const {
    state,
    todayQuestLog,
    getScaledQuestTarget,
    updateQuestProgress,
    incrementQuest,
    completeQuest,
    addCustomQuest,
    deleteCustomQuest,
    getWeeklyGateProgress,
    claimDungeonGate,
    equipTitle,
    levelInfo,
  } = useGame();

  const [subTab, setSubTab] = useState<SubTab>('daily');
  const [showAddQuest, setShowAddQuest] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newTarget, setNewTarget] = useState('30');
  const [newUnit, setNewUnit] = useState('min');
  const [newStep, setNewStep] = useState('10');
  const [newAttr, setNewAttr] = useState<AttributeKey>('VIT');
  const [achFilter, setAchFilter] = useState<string>('All');

  const weekKey = getWeekKey();
  const completedToday = state.dailyQuests.filter((q) => todayQuestLog.completedIds.includes(q.id)).length;
  const allCleared = completedToday === state.dailyQuests.length && state.dailyQuests.length > 0;

  const totalVolumeKg = state.sessions.reduce((acc, s) => acc + s.totalVolumeKg, 0);
  const totalPRs = state.sessions.reduce((acc, s) => acc + s.prCount, 0);

  const getAchCurrentValue = (metric: string) => {
    switch (metric) {
      case 'total_workouts':
        return state.sessions.length;
      case 'streak_days':
        return Math.max(state.profile.streakDays, state.profile.longestStreak);
      case 'total_volume_kg':
        return totalVolumeKg;
      case 'total_prs':
        return totalPRs;
      case 'quests_completed':
        return state.totalQuestsCompleted;
      case 'hunter_level':
        return levelInfo.level;
      case 'custom_programs':
        return state.programs.length;
      case 'rir_logged_sets':
        return state.totalRirLoggedSets;
      default:
        return 0;
    }
  };

  const handleCreateQuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const baseTarget = Math.max(1, Number(newTarget) || 1);
    addCustomQuest({
      title: newTitle.trim(),
      description: 'Custom daily habit directive',
      unit: newUnit.trim() || 'reps',
      baseTarget,
      stepAmount: Math.max(1, Math.min(baseTarget, Number(newStep) || 1)),
      attribute: newAttr,
      xpReward: 75,
      kind: 'habit',
    });
    setNewTitle('');
    setShowAddQuest(false);
  };

  const unlockedCount = Object.keys(state.unlockedAchievements).length;
  const categories = ['All', 'Consistency', 'Strength', 'Volume', 'Quests', 'Ranks'];
  const filteredAch =
    achFilter === 'All'
      ? ACHIEVEMENTS_CATALOG
      : ACHIEVEMENTS_CATALOG.filter((a) => a.category === achFilter);

  return (
    <div className="space-y-5 animate-system-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white leading-none">
            Quests & Honors
          </h1>
          <p className="mt-1.5 text-sm text-[#8ea0c4]">
            {completedToday}/{state.dailyQuests.length} daily quests cleared · {unlockedCount}/{ACHIEVEMENTS_CATALOG.length} achievements unlocked
          </p>
        </div>

        {/* Segmented tab selector */}
        <div className="flex items-center gap-1 rounded-xl bg-[#0a1225] border border-[#6e98e6]/16 p-1 self-start sm:self-auto">
          {([
            ['daily', 'Daily Quests'],
            ['gates', 'Dungeon Gates'],
            ['achievements', 'Achievements'],
          ] as [SubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                subTab === id
                  ? 'bg-[#2b9cff] text-[#040a16]'
                  : 'text-[#8ea0c4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* DAILY QUESTS TAB */}
      {subTab === 'daily' && (
        <div className="space-y-4 animate-system-in">
          <div className="rounded-2xl system-panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#5bb7ff] font-medium">
                {allCleared ? 'All Directives Complete' : 'Daily Preparation'}
              </div>
              <h2 className="mt-0.5 font-[var(--font-heading)] text-lg font-bold text-white">
                {allCleared ? 'Bonus +250 XP Claimed Today' : 'Complete every quest before midnight'}
              </h2>
              <p className="mt-0.5 text-xs text-[#8ea0c4]">
                Missing daily quests resets your streak multiplier. Difficulty scales automatically with your rank.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddQuest(true)}
              className="min-h-[42px] px-4 rounded-xl border border-[#2b9cff]/40 bg-[#2b9cff]/12 text-xs font-semibold text-[#e6eeff] flex items-center justify-center gap-1.5 hover:bg-[#2b9cff]/22 transition whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Habit</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {state.dailyQuests.map((q) => {
              const target = getScaledQuestTarget(q);
              const val = todayQuestLog.progress[q.id] || 0;
              const done = todayQuestLog.completedIds.includes(q.id);
              const pct = Math.min(100, Math.round((val / target) * 100));

              return (
                <article
                  key={q.id}
                  className={`rounded-2xl p-4 sm:p-5 transition ${
                    done ? 'system-panel border-emerald-400/35' : 'system-panel'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#8ea0c4]">
                        <span>{q.attribute} +{done ? 1 : 1}</span>
                        <span aria-hidden="true">·</span>
                        <span className="num-tabular text-[#5bb7ff]">+{q.xpReward} XP</span>
                      </div>
                      <h3 className={`mt-1 text-base font-bold ${done ? 'text-[#a6b8db] line-through' : 'text-white'}`}>
                        {q.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#8ea0c4]">{q.description}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {q.isCustom && (
                        <button
                          type="button"
                          onClick={() => deleteCustomQuest(q.id)}
                          className="h-9 w-9 flex items-center justify-center rounded-lg text-[#7e93bd] hover:text-rose-400 hover:bg-rose-400/10 cursor-pointer"
                          aria-label={`Delete ${q.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      {done && (
                        <span className="h-8 w-8 flex items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
                          <Check className="w-4 h-4" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="num-tabular text-white font-semibold">
                        {val} / {target} {q.unit}
                      </span>
                      <span className="num-tabular text-[#8ea0c4]">{pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#0c162e]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          done ? 'bg-emerald-400' : 'bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {q.kind !== 'workout' && !done && (
                    <input
                      type="range"
                      min={0}
                      max={target}
                      step={q.kind === 'water' || q.kind === 'steps' ? 0.5 : 1}
                      value={Math.min(target, val)}
                      onChange={(e) => updateQuestProgress(q.id, Number(e.target.value))}
                      className="mt-3 w-full accent-[#2b9cff] cursor-pointer"
                      aria-label={`${q.title} progress slider`}
                    />
                  )}

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => incrementQuest(q.id)}
                      className="flex-1 min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#101a33] text-xs font-semibold text-white hover:bg-[#162445] disabled:opacity-40 transition cursor-pointer"
                    >
                      +{q.stepAmount} {q.unit}
                    </button>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => completeQuest(q.id)}
                      className="min-h-[42px] px-4 rounded-xl bg-[#2b9cff] text-xs font-bold text-[#040a16] hover:bg-[#5bb7ff] disabled:bg-emerald-400/20 disabled:text-emerald-300 transition cursor-pointer whitespace-nowrap"
                    >
                      {done ? 'Cleared' : 'Complete'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEKLY DUNGEON GATES */}
      {subTab === 'gates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-system-in">
          {WEEKLY_DUNGEON_GATES.map((gate) => {
            const currentRaw = getWeeklyGateProgress(gate.id);
            const pct = Math.min(100, Math.round((currentRaw / gate.target) * 100));
            const claimKey = `${weekKey}:${gate.id}`;
            const claimed = state.claimedGateIds.includes(claimKey);
            const ready = currentRaw >= gate.target && !claimed;

            const currentLabel =
              gate.metric === 'weekly_volume_kg'
                ? formatWeight(currentRaw, state.profile.unit)
                : String(currentRaw);
            const targetLabel =
              gate.metric === 'weekly_volume_kg'
                ? formatWeight(gate.target, state.profile.unit)
                : String(gate.target);

            return (
              <article
                key={gate.id}
                className={`rounded-2xl p-5 flex flex-col justify-between ${
                  ready ? 'system-panel-active border-[#8b5cf6]/60' : 'system-panel'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#a78bfa] font-semibold">{gate.rankLabel}-Rank Gate</span>
                    <span className="num-tabular text-[#5bb7ff]">+{gate.xpReward} XP</span>
                  </div>
                  <h3 className="mt-1.5 font-[var(--font-heading)] text-xl font-bold text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#8b5cf6] shrink-0" />
                    <span>{gate.title}</span>
                  </h3>
                  <p className="mt-1 text-xs text-[#8ea0c4]">{gate.description}</p>
                  {gate.titleReward && (
                    <p className="mt-2 text-xs text-[#c4b5fd]">
                      Reward Title: <strong className="text-white">{gate.titleReward}</strong>
                    </p>
                  )}
                </div>

                <div className="mt-5">
                  <div className="flex justify-between text-xs mb-1.5 num-tabular">
                    <span className="text-white font-semibold">
                      {currentLabel} / {targetLabel}
                    </span>
                    <span className="text-[#8ea0c4]">{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#0c162e] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8b5cf6] to-[#2b9cff] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => claimDungeonGate(gate.id)}
                    className={`mt-4 w-full min-h-[44px] rounded-xl text-sm font-bold transition cursor-pointer ${
                      claimed
                        ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/30 cursor-default'
                        : ready
                        ? 'bg-[#8b5cf6] text-white hover:bg-[#a78bfa]'
                        : 'bg-[#101a33] text-[#7e93bd] cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Gate Cleared' : ready ? 'Claim Gate Reward' : 'In Progress'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ACHIEVEMENTS & TITLES */}
      {subTab === 'achievements' && (
        <div className="space-y-5 animate-system-in">
          {/* Equippable Titles */}
          <section className="rounded-2xl system-panel p-5">
            <div className="flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-[#a78bfa]" />
              <h2 className="font-[var(--font-heading)] text-base font-bold text-white">Unlocked Titles</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {state.profile.unlockedTitles.map((title) => {
                const equipped = state.profile.equippedTitle === title;
                return (
                  <button
                    key={title}
                    type="button"
                    onClick={() => equipTitle(title)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition border cursor-pointer ${
                      equipped
                        ? 'border-[#8b5cf6] bg-[#8b5cf6]/25 text-white'
                        : 'border-[#6e98e6]/20 bg-[#0d1730] text-[#9cb0d8] hover:text-white'
                    }`}
                  >
                    {title}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Category filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setAchFilter(cat)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  achFilter === cat
                    ? 'bg-[#2b9cff] text-[#040a16]'
                    : 'bg-[#0b1327] text-[#8ea0c4] hover:text-white border border-[#6e98e6]/15'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredAch.map((ach) => {
              const unlockedAt = state.unlockedAchievements[ach.id];
              const unlocked = Boolean(unlockedAt);
              const curVal = getAchCurrentValue(ach.metric);
              const pct = Math.min(100, Math.round((curVal / ach.target) * 100));

              return (
                <article
                  key={ach.id}
                  className={`rounded-2xl p-4 flex gap-3.5 ${
                    unlocked ? 'system-panel border-[#8b5cf6]/45' : 'system-panel opacity-85'
                  }`}
                >
                  <div
                    className={`h-11 w-11 shrink-0 flex items-center justify-center rounded-xl ${
                      unlocked
                        ? 'bg-[#8b5cf6]/20 text-[#c4b5fd]'
                        : 'bg-[#0f1930] text-[#5d6f94]'
                    }`}
                  >
                    {unlocked ? <Trophy className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#8ea0c4]">
                      <span>{ach.category}</span>
                      <span className="num-tabular text-[#5bb7ff]">+{ach.xpReward} XP</span>
                    </div>
                    <h3 className="mt-0.5 text-sm font-bold text-white">{ach.title}</h3>
                    <p className="mt-0.5 text-xs text-[#8ea0c4]">{ach.description}</p>
                    <div className="mt-2.5 flex items-center gap-2.5">
                      <div className="h-1.5 flex-1 rounded-full bg-[#0c162e] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${unlocked ? 'bg-[#8b5cf6]' : 'bg-[#2b9cff]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] num-tabular text-[#9cb0d8] shrink-0">
                        {ach.metric === 'total_volume_kg'
                          ? `${formatWeight(curVal, state.profile.unit, false)}/${formatWeight(ach.target, state.profile.unit)}`
                          : `${Math.min(curVal, ach.target)}/${ach.target}`}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Add Custom Habit Bottom Sheet */}
      {showAddQuest && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateQuest}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl system-panel p-5 animate-sheet-up space-y-4"
          >
            <div className="w-10 h-1 rounded-full bg-[#6e98e6]/30 mx-auto sm:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="font-[var(--font-heading)] text-lg font-bold text-white">New Daily Quest</h3>
              <button
                type="button"
                onClick={() => setShowAddQuest(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Quest Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Mobility Stretch, Cold Shower, Reading"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white placeholder-[#5d6f94] focus:border-[#2b9cff] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Target</label>
                <input
                  type="number"
                  min={1}
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular focus:border-[#2b9cff] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Unit</label>
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Step</label>
                <input
                  type="number"
                  min={1}
                  value={newStep}
                  onChange={(e) => setNewStep(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular focus:border-[#2b9cff] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Attribute Reward</label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['STR', 'VIT', 'AGI', 'INT', 'PER'] as AttributeKey[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setNewAttr(a)}
                    className={`min-h-[40px] rounded-lg text-xs font-semibold border cursor-pointer ${
                      newAttr === a
                        ? 'border-[#2b9cff] bg-[#2b9cff]/20 text-white'
                        : 'border-[#6e98e6]/20 bg-[#0b1327] text-[#8ea0c4]'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#5bb7ff] transition cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              <span>Save Daily Quest</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
