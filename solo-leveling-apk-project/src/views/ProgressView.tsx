import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp, Scale, Trash2, TrendingUp, Trophy } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { VOLUME_LANDMARKS } from '../data/exercises';
import { formatWeight, getStartOfWeek, getTodayDateKey, toDisplayWeight, toKg } from '../utils/progression';

type SubTab = 'analytics' | 'history' | 'body';

export const ProgressView: React.FC = () => {
  const { state, exerciseMap, deleteSession, addBodyMetric, deleteBodyMetric, loadSampleWeek } = useGame();
  const unit = state.profile.unit;

  const [subTab, setSubTab] = useState<SubTab>('analytics');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  // Exercises that actually appear in logged sessions
  const loggedExerciseIds = useMemo(() => {
    const ids = new Set<string>();
    state.sessions.forEach((s) =>
      s.exercises.forEach((e) => {
        if (e.sets.some((st) => st.completed && st.type !== 'WU' && st.e1rmKg > 0)) {
          ids.add(e.exerciseId);
        }
      })
    );
    return Array.from(ids);
  }, [state.sessions]);

  const [selectedExId, setSelectedExId] = useState<string>('');
  const activeExId = loggedExerciseIds.includes(selectedExId)
    ? selectedExId
    : loggedExerciseIds[0] || '';

  // Body metric form
  const [bmDate, setBmDate] = useState(getTodayDateKey());
  const [bmWeight, setBmWeight] = useState('');
  const [bmWaist, setBmWaist] = useState('');
  const [bmChest, setBmChest] = useState('');
  const [bmArms, setBmArms] = useState('');

  // Weekly sets per muscle group (current week)
  const weeklyMuscleSets = useMemo(() => {
    const weekStart = getStartOfWeek();
    const counts: Record<string, number> = {};
    state.sessions
      .filter((s) => new Date(s.completedAt) >= weekStart)
      .forEach((s) => {
        s.exercises.forEach((se) => {
          const ex = exerciseMap.get(se.exerciseId);
          if (!ex) return;
          const working = se.sets.filter((st) => st.completed && st.type !== 'WU').length;
          counts[ex.primaryMuscle] = (counts[ex.primaryMuscle] || 0) + working;
          ex.secondaryMuscles.forEach((sec) => {
            counts[sec] = (counts[sec] || 0) + Math.round(working * 0.5 * 10) / 10;
          });
        });
      });
    return counts;
  }, [exerciseMap, state.sessions]);

  // Strength curve points for active exercise
  const e1rmSeries = useMemo(() => {
    if (!activeExId) return [];
    const pts: { date: string; e1rmKg: number; label: string }[] = [];
    [...state.sessions].reverse().forEach((s) => {
      const se = s.exercises.find((e) => e.exerciseId === activeExId);
      if (!se) return;
      const best = se.sets
        .filter((st) => st.completed && st.type !== 'WU' && st.e1rmKg > 0)
        .reduce((max, st) => Math.max(max, st.e1rmKg), 0);
      if (best > 0) {
        pts.push({
          date: s.completedAt.slice(5, 10),
          e1rmKg: best,
          label: formatWeight(best, unit),
        });
      }
    });
    return pts;
  }, [activeExId, state.sessions, unit]);

  const handleAddMetric = (e: React.FormEvent) => {
    e.preventDefault();
    const wDisplay = Number(bmWeight);
    if (!wDisplay || wDisplay <= 0) return;
    addBodyMetric({
      date: bmDate,
      weightKg: toKg(wDisplay, unit),
      waistCm: bmWaist ? Number(bmWaist) : undefined,
      chestCm: bmChest ? Number(bmChest) : undefined,
      armsCm: bmArms ? Number(bmArms) : undefined,
    });
    setBmWeight('');
    setBmWaist('');
    setBmChest('');
    setBmArms('');
  };

  const renderLineChart = (
    points: { date: string; value: number }[],
    stroke: string,
    gradId: string,
    suffix: string
  ) => {
    if (points.length === 0) return null;
    const width = 460;
    const height = 165;
    const padX = 36;
    const padY = 20;
    const minV = Math.min(...points.map((p) => p.value)) * 0.96;
    const maxV = Math.max(...points.map((p) => p.value)) * 1.04;
    const spanV = Math.max(1, maxV - minV);

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? width / 2
          : padX + (idx / (points.length - 1)) * (width - padX * 2);
      const y = height - padY - ((p.value - minV) / spanV) * (height - padY * 2);
      return { x, y, ...p };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`;

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity="0.34" />
            <stop offset="100%" stopColor={stroke} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={padX} y1={padY} x2={width - padX} y2={padY} stroke="rgba(110,152,230,0.14)" strokeDasharray="3 4" />
        <line x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} stroke="rgba(110,152,230,0.18)" />
        {coords.length > 1 && <path d={areaPath} fill={`url(#${gradId})`} />}
        {coords.length > 1 && <path d={linePath} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />}
        {coords.map((c, idx) => (
          <g key={idx}>
            <circle cx={c.x} cy={c.y} r="4" fill="#e6eeff" stroke={stroke} strokeWidth="2" />
            <text x={c.x} y={c.y - 10} textAnchor="middle" fill="#cbd8f6" fontSize="10" fontFamily="JetBrains Mono, monospace">
              {c.value.toFixed(1)}
            </text>
            <text x={c.x} y={height - 4} textAnchor="middle" fill="#7e93bd" fontSize="10" fontFamily="JetBrains Mono, monospace">
              {c.date}
            </text>
          </g>
        ))}
        <text x={padX - 4} y={padY + 4} textAnchor="end" fill="#7e93bd" fontSize="9" fontFamily="JetBrains Mono, monospace">
          {suffix}
        </text>
      </svg>
    );
  };

  return (
    <div className="space-y-5 animate-system-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white leading-none">
            Progress
          </h1>
          <p className="mt-1.5 text-sm text-[#8ea0c4]">
            Weekly volume landmarks, e1RM curves, personal records & body metrics.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#0a1225] border border-[#6e98e6]/16 p-1 self-start sm:self-auto">
          {([
            ['analytics', 'Analytics'],
            ['history', 'History'],
            ['body', 'Body Metrics'],
          ] as [SubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                subTab === id ? 'bg-[#2b9cff] text-[#040a16]' : 'text-[#8ea0c4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ANALYTICS TAB */}
      {subTab === 'analytics' && (
        <div className="space-y-5 animate-system-in">
          {state.sessions.length === 0 && (
            <div className="rounded-2xl system-panel p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-[var(--font-heading)] text-base font-bold text-white">No workouts logged yet</h2>
                <p className="mt-0.5 text-xs text-[#8ea0c4]">
                  Finish a gym session to populate charts, or preview with a sample week.
                </p>
              </div>
              <button
                type="button"
                onClick={loadSampleWeek}
                className="min-h-[42px] px-4 rounded-xl border border-[#8b5cf6]/45 bg-[#8b5cf6]/18 text-xs font-semibold text-[#e2d8ff] hover:bg-[#8b5cf6]/28 cursor-pointer whitespace-nowrap"
              >
                Load Sample Week
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Muscle Group Volume Landmarks */}
            <section className="lg:col-span-6 rounded-2xl system-panel p-5 space-y-4">
              <div>
                <h2 className="font-[var(--font-heading)] text-lg font-bold text-white">
                  Weekly Muscle Volume
                </h2>
                <p className="text-xs text-[#8ea0c4]">
                  Effective sets this week vs. MEV / MAV / MRV hypertrophy targets
                </p>
              </div>

              <div className="space-y-3">
                {VOLUME_LANDMARKS.map((lm) => {
                  const sets = Math.round((weeklyMuscleSets[lm.muscle] || 0) * 10) / 10;
                  const pct = Math.min(100, Math.round((sets / lm.mrv) * 100));
                  const statusLabel =
                    sets === 0
                      ? 'Unstarted'
                      : sets < lm.mev
                      ? 'Below MEV'
                      : sets <= lm.mav
                      ? 'Productive'
                      : sets <= lm.mrv
                      ? 'High Volume'
                      : 'Over MRV';
                  const barColor =
                    sets > lm.mrv
                      ? 'bg-rose-400'
                      : sets >= lm.mev
                      ? 'bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6]'
                      : 'bg-[#4f6e9e]';

                  return (
                    <div key={lm.muscle}>
                      <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="font-semibold text-white">{lm.muscle}</span>
                        <span className="num-tabular text-[#9cb0d8]">
                          {sets} / {lm.mav} sets · <span className="text-[#7e93bd]">{statusLabel}</span>
                        </span>
                      </div>
                      <div className="relative h-2 w-full rounded-full bg-[#0d1730] overflow-hidden">
                        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* e1RM Curve & PR Ledger */}
            <div className="lg:col-span-6 space-y-5">
              <section className="rounded-2xl system-panel p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-[var(--font-heading)] text-lg font-bold text-white flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#5bb7ff]" />
                      <span>Estimated 1RM Trend</span>
                    </h2>
                    <p className="text-xs text-[#8ea0c4]">Epley formula from working sets</p>
                  </div>
                  {loggedExerciseIds.length > 0 && (
                    <select
                      value={activeExId}
                      onChange={(e) => setSelectedExId(e.target.value)}
                      className="min-h-[38px] rounded-lg border border-[#6e98e6]/25 bg-[#0a1326] px-2.5 text-xs text-white focus:border-[#2b9cff] focus:outline-none max-w-[200px]"
                      aria-label="Select exercise trend"
                    >
                      {loggedExerciseIds.map((id) => (
                        <option key={id} value={id}>
                          {exerciseMap.get(id)?.name || id}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {e1rmSeries.length > 0 ? (
                  renderLineChart(
                    e1rmSeries.map((p) => ({ date: p.date, value: toDisplayWeight(p.e1rmKg, unit) })),
                    '#2b9cff',
                    'e1rmGrad',
                    unit
                  )
                ) : (
                  <div className="py-12 text-center text-xs text-[#7e93bd]">
                    Complete a working set on any lift to chart its strength curve.
                  </div>
                )}
              </section>

              {/* Personal Records */}
              <section className="rounded-2xl system-panel p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#a78bfa]" />
                  <h2 className="font-[var(--font-heading)] text-lg font-bold text-white">Personal Records</h2>
                </div>
                {Object.keys(state.exerciseRecords).length === 0 ? (
                  <p className="text-xs text-[#8ea0c4]">Your best lifts will appear here automatically.</p>
                ) : (
                  <div className="divide-y divide-[#6e98e6]/12">
                    {Object.entries(state.exerciseRecords)
                      .sort((a, b) => b[1].bestE1rmKg - a[1].bestE1rmKg)
                      .slice(0, 8)
                      .map(([exId, rec]) => (
                        <div key={exId} className="flex items-center justify-between py-2.5 text-xs">
                          <span className="font-semibold text-white truncate pr-2">
                            {exerciseMap.get(exId)?.name || exId}
                          </span>
                          <span className="num-tabular text-[#c4b5fd] font-bold shrink-0">
                            e1RM {formatWeight(rec.bestE1rmKg, unit)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {subTab === 'history' && (
        <div className="space-y-3 animate-system-in">
          {state.sessions.length === 0 ? (
            <div className="rounded-2xl system-panel p-10 text-center text-sm text-[#8ea0c4]">
              No completed workouts recorded yet.
            </div>
          ) : (
            state.sessions.map((s) => {
              const expanded = expandedSessionId === s.id;
              const dateLabel = new Date(s.completedAt).toLocaleDateString(undefined, {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
              });
              const mins = Math.max(1, Math.round(s.durationSec / 60));

              return (
                <article key={s.id} className="rounded-2xl system-panel overflow-hidden">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpandedSessionId(expanded ? null : s.id)}
                    onKeyDown={(e) => e.key === 'Enter' && setExpandedSessionId(expanded ? null : s.id)}
                    className="p-4 sm:p-5 flex items-center justify-between gap-3 cursor-pointer hover:bg-white/[0.02] transition"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-[#8ea0c4] num-tabular">
                        <Calendar className="w-3.5 h-3.5 text-[#5bb7ff]" />
                        <span>{dateLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{mins} min</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#5bb7ff]">+{s.xpEarned.total} XP</span>
                      </div>
                      <h3 className="mt-1 font-[var(--font-heading)] text-base sm:text-lg font-bold text-white truncate">
                        {s.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#9cb0d8] num-tabular">
                        {s.completedSets} sets · {formatWeight(s.totalVolumeKg, unit)}
                        {s.prCount > 0 ? ` · ${s.prCount} PR` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSession(s.id);
                        }}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7e93bd] hover:text-rose-400 cursor-pointer"
                        aria-label="Delete session"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      {expanded ? (
                        <ChevronUp className="w-5 h-5 text-[#8ea0c4]" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-[#8ea0c4]" />
                      )}
                    </div>
                  </div>

                  {expanded && (
                    <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-[#6e98e6]/12 space-y-3">
                      {s.exercises.map((se) => {
                        const meta = exerciseMap.get(se.exerciseId);
                        const doneSets = se.sets.filter((st) => st.completed);
                        if (doneSets.length === 0) return null;
                        return (
                          <div key={se.id}>
                            <div className="text-xs font-semibold text-white">{meta?.name || se.exerciseId}</div>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9cb0d8] num-tabular">
                              {doneSets.map((st, idx) => (
                                <span key={st.id} className={st.isPR ? 'text-[#c4b5fd] font-semibold' : ''}>
                                  {idx + 1}: {formatWeight(st.weightKg, unit)} × {st.reps}
                                  {st.rir !== null ? ` @${st.rir}` : ''}
                                  {st.isPR ? ' PR' : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* BODY METRICS TAB */}
      {subTab === 'body' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-system-in">
          <form onSubmit={handleAddMetric} className="lg:col-span-5 rounded-2xl system-panel p-5 space-y-3.5 self-start">
            <h2 className="font-[var(--font-heading)] text-lg font-bold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#5bb7ff]" />
              <span>Log Body Metrics</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Date</label>
                <input
                  type="date"
                  value={bmDate}
                  onChange={(e) => setBmDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Weight ({unit}) *</label>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={bmWeight}
                  onChange={(e) => setBmWeight(e.target.value)}
                  placeholder={unit === 'lb' ? '165' : '75'}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Waist (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={bmWaist}
                  onChange={(e) => setBmWaist(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-2.5 text-xs text-white num-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Chest (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={bmChest}
                  onChange={(e) => setBmChest(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-2.5 text-xs text-white num-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Arms (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={bmArms}
                  onChange={(e) => setBmArms(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-2.5 text-xs text-white num-tabular"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold cursor-pointer"
            >
              Save Measurement
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <section className="rounded-2xl system-panel p-5">
              <h3 className="font-[var(--font-heading)] text-base font-bold text-white mb-2">
                Bodyweight Trend ({unit})
              </h3>
              {state.bodyMetrics.length > 0 ? (
                renderLineChart(
                  [...state.bodyMetrics]
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((m) => ({ date: m.date.slice(5), value: toDisplayWeight(m.weightKg, unit) })),
                  '#8b5cf6',
                  'bwGrad',
                  unit
                )
              ) : (
                <p className="py-8 text-center text-xs text-[#8ea0c4]">Log your first weigh-in to see trend data.</p>
              )}
            </section>

            {state.bodyMetrics.length > 0 && (
              <section className="rounded-2xl system-panel overflow-hidden divide-y divide-[#6e98e6]/12">
                {state.bodyMetrics.map((m) => (
                  <div key={m.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="num-tabular text-[#9cb0d8]">
                      <span className="text-white font-semibold">{m.date}</span>
                      {' · '}
                      <span className="text-[#c4b5fd] font-bold">{formatWeight(m.weightKg, unit)}</span>
                      {m.waistCm ? ` · Waist ${m.waistCm}cm` : ''}
                      {m.chestCm ? ` · Chest ${m.chestCm}cm` : ''}
                      {m.armsCm ? ` · Arms ${m.armsCm}cm` : ''}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteBodyMetric(m.id)}
                      className="text-[#7e93bd] hover:text-rose-400 p-1 cursor-pointer"
                      aria-label="Delete measurement"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
