import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Check,
  Clock,
  Link2,
  Play,
  Plus,
  SkipForward,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { PlateCalculatorModal } from '../components/PlateCalculatorModal';
import { useGame } from '../context/GameContext';
import { LoggedSet, SetType } from '../types';
import { playRestCompleteChime, playSetCheckSound, playSystemClickSound } from '../utils/audio';
import {
  formatWeight,
  getProgressionRecommendation,
  toDisplayWeight,
  toKg,
} from '../utils/progression';

const SET_TYPES: { id: SetType; label: string; hint: string }[] = [
  { id: 'W', label: 'W', hint: 'Working' },
  { id: 'WU', label: 'WU', hint: 'Warm-up' },
  { id: 'D', label: 'D', hint: 'Drop Set' },
  { id: 'F', label: 'F', hint: 'Failure' },
  { id: 'P', label: 'P', hint: 'Partials' },
  { id: 'M', label: 'M', hint: 'Myoreps' },
];

export const TrainView: React.FC = () => {
  const {
    state,
    exerciseMap,
    activeProgram,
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
    switchTab,
  } = useGame();

  const unit = state.profile.unit;
  const draft = state.activeDraft;

  const [elapsedSec, setElapsedSec] = useState(0);
  const [restEndMs, setRestEndMs] = useState<number | null>(null);
  const [restTotalSec, setRestTotalSec] = useState(90);
  const [restRemaining, setRestRemaining] = useState(0);

  const [pickerMode, setPickerMode] = useState<{ open: boolean; swapId?: string }>({ open: false });
  const [plateWeightKg, setPlateWeightKg] = useState<number | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Live session stopwatch
  useEffect(() => {
    if (!draft) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(Math.max(0, Math.round((Date.now() - new Date(draft.startedAt).getTime()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [draft]);

  // Background-accurate rest countdown
  useEffect(() => {
    if (!restEndMs) {
      setRestRemaining(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((restEndMs - Date.now()) / 1000));
      setRestRemaining(rem);
      if (rem <= 0) {
        setRestEndMs(null);
        playRestCompleteChime(state.profile.restTimerSound && state.profile.soundEnabled);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [restEndMs, state.profile.restTimerSound, state.profile.soundEnabled]);

  const startRestTimer = (seconds: number) => {
    const dur = Math.max(15, seconds);
    setRestTotalSec(dur);
    setRestEndMs(Date.now() + dur * 1000);
  };

  const formatClock = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const draftStats = useMemo(() => {
    if (!draft) return { completedSets: 0, totalSets: 0, volumeKg: 0 };
    let completedSets = 0;
    let totalSets = 0;
    let volumeKg = 0;
    draft.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        totalSets += 1;
        if (s.completed) {
          completedSets += 1;
          if (s.type !== 'WU') volumeKg += Math.max(0, s.weightKg) * Math.max(0, s.reps);
        }
      });
    });
    return { completedSets, totalSets, volumeKg };
  }, [draft]);

  const cycleSetType = (seId: string, set: LoggedSet) => {
    const idx = SET_TYPES.findIndex((t) => t.id === set.type);
    const next = SET_TYPES[(idx + 1) % SET_TYPES.length].id;
    updateDraftSet(seId, set.id, { type: next });
  };

  const applyRecommendation = (seId: string, suggestedWeightKg: number, suggestedReps: string) => {
    const ex = draft?.exercises.find((e) => e.id === seId);
    if (!ex) return;
    const repNum = parseInt(suggestedReps, 10);
    ex.sets.forEach((s) => {
      if (!s.completed && s.type !== 'WU') {
        updateDraftSet(seId, s.id, {
          weightKg: suggestedWeightKg > 0 ? suggestedWeightKg : s.weightKg,
          reps: !Number.isNaN(repNum) && repNum > 0 ? repNum : s.reps,
        });
      }
    });
  };

  // --- NO ACTIVE SESSION STATE ---
  if (!draft) {
    return (
      <div className="space-y-6 animate-system-in">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white leading-none">
              Start Training
            </h1>
            <p className="mt-1.5 text-sm text-[#8ea0c4]">
              Pick a day from your active program or start a custom empty session.
            </p>
          </div>
          <button
            type="button"
            onClick={() => startEmptyWorkout('Custom Gym Session')}
            className="min-h-[46px] px-5 rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#5bb7ff] transition cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Empty Workout</span>
          </button>
        </div>

        {activeProgram ? (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs text-[#9cb0d8]">
                Active Plan: <strong className="text-white">{activeProgram.name}</strong> · {activeProgram.goal}
              </div>
              <button
                type="button"
                onClick={() => switchTab('workouts')}
                className="text-xs font-medium text-[#5bb7ff] hover:text-white cursor-pointer"
              >
                Edit Plans
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {activeProgram.days.map((day, idx) => {
                const isUpNext = idx === state.profile.nextDayIndex % activeProgram.days.length;
                return (
                  <article
                    key={day.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between ${
                      isUpNext ? 'system-panel-active' : 'system-panel'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className={isUpNext ? 'text-[#5bb7ff] font-semibold' : 'text-[#8ea0c4]'}>
                          {isUpNext ? 'Up Next' : `Day ${idx + 1}`}
                        </span>
                        <span className="num-tabular text-[#8ea0c4]">~{day.estimatedMinutes} min</span>
                      </div>
                      <h2 className="mt-1.5 font-[var(--font-heading)] text-lg font-bold text-white">
                        {day.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#8ea0c4]">{day.focus}</p>
                      <ul className="mt-3 space-y-1 text-xs text-[#b9c8e8]">
                        {day.exercises.slice(0, 5).map((pe) => (
                          <li key={pe.id} className="truncate">
                            {pe.sets}× {exerciseMap.get(pe.exerciseId)?.name || 'Exercise'}
                          </li>
                        ))}
                        {day.exercises.length > 5 && (
                          <li className="text-[#7e93bd]">+{day.exercises.length - 5} more exercises</li>
                        )}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => startWorkoutFromTemplate(activeProgram.id, day)}
                      className={`mt-5 w-full min-h-[44px] rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                        isUpNext
                          ? 'bg-[#2b9cff] text-[#040a16] hover:bg-[#5bb7ff]'
                          : 'border border-[#6e98e6]/25 bg-white/5 text-white hover:bg-white/10'
                      }`}
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Day</span>
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="rounded-2xl system-panel p-8 text-center">
            <p className="text-sm text-[#9cb0d8]">No active workout program selected.</p>
            <button
              type="button"
              onClick={() => switchTab('workouts')}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold cursor-pointer"
            >
              Open Workout Builder
            </button>
          </div>
        )}
      </div>
    );
  }

  // --- ACTIVE LIVE WORKOUT LOGGER ---
  return (
    <div className="space-y-4 pb-28 animate-system-in">
      {/* Sticky session telemetry header */}
      <div className="rounded-2xl system-panel-active p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="text"
            value={draft.name}
            onChange={(e) => updateDraftMeta({ name: e.target.value })}
            className="min-w-0 flex-1 bg-transparent font-[var(--font-display)] text-2xl sm:text-3xl font-extrabold text-white focus:outline-none border-b border-transparent focus:border-[#2b9cff]/60"
            aria-label="Workout session name"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlateWeightKg(60)}
              className="min-h-[40px] px-3 rounded-xl border border-[#6e98e6]/25 bg-[#0d1730] text-xs font-medium text-[#cbd8f6] flex items-center gap-1.5 hover:text-white cursor-pointer"
              title="Open Plate Calculator"
            >
              <Calculator className="w-4 h-4 text-[#5bb7ff]" />
              <span className="hidden sm:inline">Plates</span>
            </button>
            <button
              type="button"
              onClick={() => finishActiveWorkout()}
              className="min-h-[40px] px-4 rounded-xl bg-[#2b9cff] text-[#040a16] text-xs font-bold hover:bg-[#5bb7ff] transition cursor-pointer whitespace-nowrap"
            >
              Finish Workout
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#9cb0d8] num-tabular">
          <span className="flex items-center gap-1.5 text-white font-semibold">
            <Clock className="w-3.5 h-3.5 text-[#5bb7ff]" />
            {formatClock(elapsedSec)}
          </span>
          <span>
            Sets: <strong className="text-white">{draftStats.completedSets}/{draftStats.totalSets}</strong>
          </span>
          <span>
            Volume: <strong className="text-white">{formatWeight(draftStats.volumeKg, unit)}</strong>
          </span>
        </div>
      </div>

      {/* Exercise Logging Cards */}
      <div className="space-y-4">
        {draft.exercises.map((se) => {
          const meta = exerciseMap.get(se.exerciseId);
          if (!meta) return null;

          const rec = getProgressionRecommendation(
            meta,
            se.repMin,
            se.repMax,
            se.targetRir,
            state.sessions,
            unit
          );

          const recAccent =
            rec.action === 'increase_weight'
              ? 'border-[#2b9cff]/40 bg-[#2b9cff]/10 text-[#d8ecff]'
              : rec.action === 'deload'
              ? 'border-amber-400/40 bg-amber-400/10 text-amber-100'
              : 'border-[#8b5cf6]/30 bg-[#8b5cf6]/10 text-[#e4dcff]';

          return (
            <article key={se.id} className="rounded-2xl system-panel p-4 sm:p-5 space-y-3.5">
              {/* Exercise header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#8ea0c4]">
                    <span>{meta.primaryMuscle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{meta.equipment}</span>
                    <span aria-hidden="true">·</span>
                    <span className="num-tabular">
                      Target {se.repMin}–{se.repMax} @ {se.targetRir} RIR
                    </span>
                    {se.supersetGroup && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#a78bfa] font-semibold">Superset {se.supersetGroup}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-0.5 font-[var(--font-heading)] text-lg font-bold text-white leading-snug">
                    {meta.name}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateDraftExerciseMeta(se.id, {
                        supersetGroup: se.supersetGroup === 'A' ? 'B' : se.supersetGroup === 'B' ? null : 'A',
                      })
                    }
                    className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg transition cursor-pointer ${
                      se.supersetGroup ? 'text-[#a78bfa] bg-[#8b5cf6]/15' : 'text-[#7e93bd] hover:text-white'
                    }`}
                    title="Toggle superset group"
                    aria-label="Toggle superset"
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerMode({ open: true, swapId: se.id })}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7e93bd] hover:text-white cursor-pointer"
                    title="Swap exercise"
                    aria-label="Swap exercise"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExerciseFromDraft(se.id)}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#7e93bd] hover:text-rose-400 cursor-pointer"
                    title="Remove exercise"
                    aria-label="Remove exercise"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Smart Double Progression Banner */}
              <div className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${recAccent}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                    <span>{rec.headline}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-85 leading-snug">
                    {rec.lastSummary ? `${rec.lastSummary} — ` : ''}
                    {rec.detail}
                  </p>
                </div>
                {rec.suggestedWeightKg > 0 && (
                  <button
                    type="button"
                    onClick={() => applyRecommendation(se.id, rec.suggestedWeightKg, rec.suggestedReps)}
                    className="min-h-[36px] px-3 rounded-lg bg-white/12 hover:bg-white/20 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Apply Target
                  </button>
                )}
              </div>

              {/* Set logging grid */}
              <div className="overflow-x-auto">
                <div className="min-w-[320px] space-y-2">
                  <div className="grid grid-cols-[44px_1fr_1fr_64px_44px] gap-2 px-1 text-[10px] font-semibold text-[#7e93bd] uppercase tracking-wider">
                    <span>Type</span>
                    <span>Weight ({unit})</span>
                    <span>Reps</span>
                    <span>RIR</span>
                    <span className="text-center">Done</span>
                  </div>

                  {se.sets.map((s) => {
                    const displayW = toDisplayWeight(s.weightKg, unit);
                    return (
                      <div
                        key={s.id}
                        className={`grid grid-cols-[44px_1fr_1fr_64px_44px] gap-2 items-center rounded-xl p-1 transition ${
                          s.completed ? 'bg-emerald-500/8' : 'bg-[#091224]/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => cycleSetType(se.id, s)}
                          title={`Set type: ${SET_TYPES.find((t) => t.id === s.type)?.hint} (tap to cycle)`}
                          className={`min-h-[42px] rounded-lg text-xs font-bold num-tabular border cursor-pointer ${
                            s.type === 'WU'
                              ? 'border-amber-400/35 bg-amber-400/12 text-amber-200'
                              : s.type === 'D' || s.type === 'F' || s.type === 'M' || s.type === 'P'
                              ? 'border-[#8b5cf6]/45 bg-[#8b5cf6]/18 text-[#d8c9ff]'
                              : 'border-[#6e98e6]/20 bg-[#101c38] text-[#cbd8f6]'
                          }`}
                        >
                          {s.type}
                        </button>

                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.5"
                          min="0"
                          placeholder="0"
                          value={displayW === 0 ? '' : displayW}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            updateDraftSet(se.id, s.id, { weightKg: toKg(Math.max(0, val), unit) });
                          }}
                          className="w-full min-h-[42px] rounded-lg border border-[#6e98e6]/20 bg-[#0d1832] px-2.5 text-sm font-bold text-white num-tabular text-center focus:border-[#2b9cff] focus:outline-none"
                          aria-label={`Weight in ${unit}`}
                        />

                        <input
                          type="number"
                          inputMode="numeric"
                          min="0"
                          placeholder="0"
                          value={s.reps === 0 ? '' : s.reps}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                            updateDraftSet(se.id, s.id, { reps: val });
                          }}
                          className="w-full min-h-[42px] rounded-lg border border-[#6e98e6]/20 bg-[#0d1832] px-2.5 text-sm font-bold text-white num-tabular text-center focus:border-[#2b9cff] focus:outline-none"
                          aria-label="Reps"
                        />

                        <select
                          value={s.rir === null ? '' : String(s.rir)}
                          onChange={(e) =>
                            updateDraftSet(se.id, s.id, {
                              rir: e.target.value === '' ? null : Number(e.target.value),
                            })
                          }
                          className="w-full min-h-[42px] rounded-lg border border-[#6e98e6]/20 bg-[#0d1832] px-1.5 text-xs font-semibold text-[#e6eeff] num-tabular text-center focus:border-[#2b9cff] focus:outline-none"
                          aria-label="Reps in reserve"
                        >
                          <option value="">-</option>
                          <option value="0">0</option>
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                          <option value="4">4</option>
                          <option value="5">5+</option>
                        </select>

                        <button
                          type="button"
                          data-major-sound="true"
                          onClick={() => {
                            const nextDone = !s.completed;
                            updateDraftSet(se.id, s.id, { completed: nextDone });
                            if (nextDone) {
                              playSetCheckSound(state.profile.soundEnabled);
                              if (state.profile.autoStartRestTimer) {
                                startRestTimer(se.restSec);
                              }
                            } else {
                              playSystemClickSound(state.profile.soundEnabled);
                            }
                          }}
                          className={`min-h-[42px] rounded-lg flex items-center justify-center border transition active:scale-95 cursor-pointer ${
                            s.completed
                              ? 'animate-set-surge border-emerald-400 bg-emerald-400 text-[#04120c] shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                              : 'border-[#6e98e6]/25 bg-[#111e3b] text-[#7e93bd] hover:text-white hover:border-[#2b9cff]'
                          }`}
                          aria-label={s.completed ? 'Uncheck set' : 'Complete set'}
                        >
                          <Check className="w-4 h-4 stroke-[2.8]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Exercise footer controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => addDraftSet(se.id)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#6e98e6]/22 bg-[#0d1832] text-xs font-semibold text-white flex items-center gap-1 hover:bg-[#142347] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Set</span>
                  </button>
                  {se.sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDraftSet(se.id, se.sets[se.sets.length - 1].id)}
                      className="min-h-[38px] px-2.5 rounded-lg text-xs text-[#8ea0c4] hover:text-rose-400 cursor-pointer"
                    >
                      Remove Last
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startRestTimer(se.restSec)}
                    className="min-h-[38px] px-2.5 rounded-lg text-xs text-[#5bb7ff] hover:text-white flex items-center gap-1 num-tabular cursor-pointer"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Rest {se.restSec}s</span>
                  </button>
                </div>

                {meta.equipment === 'Barbell' && (
                  <button
                    type="button"
                    onClick={() => {
                      const firstW = se.sets.find((st) => st.weightKg > 0)?.weightKg || 60;
                      setPlateWeightKg(firstW);
                    }}
                    className="text-xs text-[#a78bfa] hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Plate math</span>
                  </button>
                )}
              </div>

              <input
                type="text"
                value={se.notes || ''}
                onChange={(e) => updateDraftExerciseMeta(se.id, { notes: e.target.value })}
                placeholder={`Note (${meta.cues.slice(0, 48)}...)`}
                className="w-full bg-transparent border-t border-[#6e98e6]/10 pt-2.5 text-xs text-[#b8c8ea] placeholder-[#5d6f94] focus:outline-none"
              />
            </article>
          );
        })}
      </div>

      {/* Add Exercise & Discard row */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setPickerMode({ open: true })}
          className="flex-1 min-h-[48px] rounded-xl border border-dashed border-[#2b9cff]/45 bg-[#2b9cff]/8 text-sm font-semibold text-[#d8ecff] flex items-center justify-center gap-2 hover:bg-[#2b9cff]/14 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Exercise</span>
        </button>

        {!confirmDiscard ? (
          <button
            type="button"
            onClick={() => setConfirmDiscard(true)}
            className="min-h-[48px] px-4 rounded-xl border border-rose-400/25 text-xs font-medium text-rose-300 hover:bg-rose-400/10 cursor-pointer"
          >
            Discard
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConfirmDiscard(false);
              discardActiveWorkout();
            }}
            className="min-h-[48px] px-4 rounded-xl bg-rose-500 text-xs font-bold text-white cursor-pointer"
          >
            Confirm Discard
          </button>
        )}
      </div>

      {/* Floating Rest Timer Bar */}
      {restEndMs && restRemaining > 0 && (
        <div className="fixed bottom-20 left-4 right-4 lg:bottom-5 lg:left-72 lg:right-8 z-40 rounded-2xl border border-[#2b9cff]/55 bg-[#071128]/95 p-3.5 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] text-[#5bb7ff] font-medium">Rest Timer</div>
              <div className="font-[var(--font-mono)] text-2xl font-bold text-white leading-none num-tabular">
                {formatClock(restRemaining)}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRestEndMs((prev) => (prev ? Math.max(Date.now() + 1000, prev - 15000) : null))}
                className="min-h-[40px] px-2.5 rounded-lg bg-white/8 text-xs font-semibold text-white hover:bg-white/15 num-tabular cursor-pointer"
              >
                -15s
              </button>
              <button
                type="button"
                onClick={() => setRestEndMs((prev) => (prev ? prev + 15000 : null))}
                className="min-h-[40px] px-2.5 rounded-lg bg-white/8 text-xs font-semibold text-white hover:bg-white/15 num-tabular cursor-pointer"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestEndMs(null)}
                className="min-h-[40px] px-3 rounded-lg bg-[#2b9cff] text-xs font-bold text-[#040a16] flex items-center gap-1 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip</span>
              </button>
            </div>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#0e1a36] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#2b9cff] to-[#8b5cf6] transition-all duration-200"
              style={{ width: `${Math.min(100, (restRemaining / Math.max(1, restTotalSec)) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {pickerMode.open && (
        <ExercisePickerModal
          title={pickerMode.swapId ? 'Swap Exercise' : 'Add Exercise to Session'}
          onSelect={(ex) => {
            if (pickerMode.swapId) swapExerciseInDraft(pickerMode.swapId, ex.id);
            else addExerciseToDraft(ex.id);
          }}
          onClose={() => setPickerMode({ open: false })}
        />
      )}

      {plateWeightKg !== null && (
        <PlateCalculatorModal initialWeightKg={plateWeightKg} onClose={() => setPlateWeightKg(null)} />
      )}
    </div>
  );
};
