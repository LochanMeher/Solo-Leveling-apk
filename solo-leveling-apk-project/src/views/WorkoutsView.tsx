import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Dumbbell,
  Edit3,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ExercisePickerModal } from '../components/ExercisePickerModal';
import { useGame } from '../context/GameContext';
import { EquipmentType, GymProfile, ProgramExercise, WorkoutDayTemplate, WorkoutProgram } from '../types';
import { generateSmartProgram } from '../utils/progression';

type SubTab = 'programs' | 'generator' | 'exercises' | 'gyms';

const ALL_EQUIPMENT: EquipmentType[] = [
  'Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Band', 'Cardio',
];

export const WorkoutsView: React.FC = () => {
  const {
    state,
    allExercises,
    exerciseMap,
    saveProgram,
    deleteProgram,
    duplicateProgram,
    setActiveProgram,
    importProgramJSON,
    startWorkoutFromTemplate,
    addCustomExercise,
    deleteCustomExercise,
    saveGymProfile,
    deleteGymProfile,
    pushToast,
  } = useGame();

  const [subTab, setSubTab] = useState<SubTab>('programs');
  const [editingProgram, setEditingProgram] = useState<WorkoutProgram | null>(null);
  const [pickerDayId, setPickerDayId] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [exSearch, setExSearch] = useState('');

  // Smart Program Generator state
  const [genName, setGenName] = useState('Custom Hypertrophy Block');
  const [genSplit, setGenSplit] = useState<'PPL' | 'Upper/Lower' | 'Full Body' | 'Bro Split'>('PPL');
  const [genGoal, setGenGoal] = useState<'Hypertrophy' | 'Strength' | 'Powerbuilding' | 'Conditioning'>('Hypertrophy');
  const [genExp, setGenExp] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [genDays, setGenDays] = useState(3);
  const [genWeeks, setGenWeeks] = useState(6);
  const [genGymId, setGenGymId] = useState(state.gymProfiles[0]?.id || 'gym-commercial');

  // New Gym Profile form
  const [newGymName, setNewGymName] = useState('');
  const [newGymEq, setNewGymEq] = useState<EquipmentType[]>(['Dumbbell', 'Bodyweight']);

  // Quick Custom Exercise state in library tab
  const [showLibCreate, setShowLibCreate] = useState(false);

  const openBlankProgram = () => {
    const newProg: WorkoutProgram = {
      id: `prog-${Date.now()}`,
      name: 'My Custom Split',
      splitType: 'Custom',
      goal: 'Hypertrophy',
      experience: 'Intermediate',
      cycleWeeks: 6,
      deloadWeek: 6,
      gymProfileId: state.gymProfiles[0]?.id || 'gym-commercial',
      description: 'Personalized gym program built inside SOLO LEVELING.',
      createdAt: new Date().toISOString(),
      days: [
        {
          id: `day-${Date.now()}`,
          name: 'Day 1 — Push',
          focus: 'Chest · Shoulders · Triceps',
          estimatedMinutes: 50,
          exercises: [],
        },
      ],
    };
    setEditingProgram(newProg);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const gymProfile = state.gymProfiles.find((g) => g.id === genGymId) || state.gymProfiles[0];
    const prog = generateSmartProgram(
      {
        name: genName,
        splitType: genSplit,
        goal: genGoal,
        experience: genExp,
        daysPerWeek: genDays,
        cycleWeeks: genWeeks,
        gymProfile,
      },
      allExercises
    );
    saveProgram(prog);
    setActiveProgram(prog.id);
    setEditingProgram(prog);
    setSubTab('programs');
  };

  const handleExportProgram = async (prog: WorkoutProgram) => {
    const payload = JSON.stringify(prog, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      pushToast({ title: 'Program JSON copied to clipboard', subtitle: 'Share it with friends to import', tone: 'blue' });
    } catch {
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${prog.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({ title: 'Downloaded program JSON file', tone: 'blue' });
    }
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = importProgramJSON(importText);
    if (!res.ok) {
      setImportError(res.error || 'Import failed');
      return;
    }
    setImportError(null);
    setImportText('');
    setShowImport(false);
  };

  const updateDay = (dayId: string, updater: (d: WorkoutDayTemplate) => WorkoutDayTemplate) => {
    setEditingProgram((prev) =>
      prev ? { ...prev, days: prev.days.map((d) => (d.id === dayId ? updater(d) : d)) } : prev
    );
  };

  const moveExercise = (dayId: string, index: number, dir: -1 | 1) => {
    updateDay(dayId, (d) => {
      const list = [...d.exercises];
      const nextIdx = index + dir;
      if (nextIdx < 0 || nextIdx >= list.length) return d;
      const [item] = list.splice(index, 1);
      list.splice(nextIdx, 0, item);
      return { ...d, exercises: list };
    });
  };

  const updateProgExercise = (dayId: string, peId: string, patch: Partial<ProgramExercise>) => {
    updateDay(dayId, (d) => ({
      ...d,
      exercises: d.exercises.map((e) => (e.id === peId ? { ...e, ...patch } : e)),
    }));
  };

  const filteredLib = allExercises.filter(
    (e) =>
      e.name.toLowerCase().includes(exSearch.toLowerCase()) ||
      e.primaryMuscle.toLowerCase().includes(exSearch.toLowerCase()) ||
      e.equipment.toLowerCase().includes(exSearch.toLowerCase())
  );

  return (
    <div className="space-y-5 animate-system-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white leading-none">
            Workouts
          </h1>
          <p className="mt-1.5 text-sm text-[#8ea0c4]">
            Design custom splits, generate periodized plans, manage exercises & gym profiles.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-[#0a1225] border border-[#6e98e6]/16 p-1 overflow-x-auto no-scrollbar self-start sm:self-auto">
          {([
            ['programs', 'Programs'],
            ['generator', 'Generator'],
            ['exercises', 'Exercises'],
            ['gyms', 'Gyms'],
          ] as [SubTab, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === id ? 'bg-[#2b9cff] text-[#040a16]' : 'text-[#8ea0c4] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* PROGRAMS TAB */}
      {subTab === 'programs' && (
        <div className="space-y-4 animate-system-in">
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={openBlankProgram}
              className="min-h-[42px] px-4 rounded-xl bg-[#2b9cff] text-[#040a16] text-xs font-bold flex items-center gap-1.5 hover:bg-[#5bb7ff] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Build New Program</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('generator')}
              className="min-h-[42px] px-4 rounded-xl border border-[#8b5cf6]/45 bg-[#8b5cf6]/16 text-xs font-semibold text-[#e4dcff] flex items-center gap-1.5 hover:bg-[#8b5cf6]/26 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Smart Generator</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImport(true)}
              className="min-h-[42px] px-4 rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-medium text-white flex items-center gap-1.5 hover:bg-white/10 transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Import Share JSON</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {state.programs.map((prog) => {
              const isActive = state.profile.activeProgramId === prog.id;
              return (
                <article
                  key={prog.id}
                  className={`rounded-2xl p-5 flex flex-col justify-between ${
                    isActive ? 'system-panel-active' : 'system-panel'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-[#8ea0c4]">
                          {isActive ? <span className="text-[#5bb7ff] font-semibold">Active · </span> : null}
                          {prog.splitType} · {prog.goal} · {prog.cycleWeeks} wk cycle
                        </div>
                        <h2 className="mt-1 font-[var(--font-heading)] text-xl font-bold text-white">
                          {prog.name}
                        </h2>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setEditingProgram(prog)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#9cb0d8] hover:text-white hover:bg-white/5 cursor-pointer"
                          title="Edit program"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateProgram(prog.id)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#9cb0d8] hover:text-white hover:bg-white/5 cursor-pointer"
                          title="Duplicate program"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportProgram(prog)}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#9cb0d8] hover:text-[#5bb7ff] hover:bg-white/5 cursor-pointer"
                          title="Export/Share JSON"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {state.programs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteProgram(prog.id)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#7e93bd] hover:text-rose-400 hover:bg-rose-400/10 cursor-pointer"
                            title="Delete program"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-1.5 text-xs text-[#8ea0c4]">{prog.description}</p>

                    <div className="mt-4 divide-y divide-[#6e98e6]/10 border-t border-[#6e98e6]/10">
                      {prog.days.map((day) => (
                        <div key={day.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">{day.name}</div>
                            <div className="text-[11px] text-[#8ea0c4] num-tabular">
                              {day.exercises.length} exercises · ~{day.estimatedMinutes} min
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => startWorkoutFromTemplate(prog.id, day)}
                            className="min-h-[36px] px-3 rounded-lg bg-[#2b9cff]/15 border border-[#2b9cff]/35 text-xs font-semibold text-[#d8ecff] flex items-center gap-1 hover:bg-[#2b9cff] hover:text-[#040a16] transition shrink-0 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Start</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => setActiveProgram(prog.id)}
                      className="mt-4 w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-white hover:bg-white/10 transition cursor-pointer"
                    >
                      Set as Active Program
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* SMART PROGRAM GENERATOR TAB */}
      {subTab === 'generator' && (
        <form onSubmit={handleGenerate} className="rounded-2xl system-panel p-5 sm:p-6 max-w-2xl space-y-5 animate-system-in">
          <div>
            <h2 className="font-[var(--font-heading)] text-xl font-bold text-white">
              Rule-Based Smart Program Generator
            </h2>
            <p className="mt-1 text-xs text-[#8ea0c4]">
              Automatically builds a balanced, periodized workout split tailored to your goal, experience, and available gym equipment—no AI or internet required.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#8ea0c4] mb-1">Program Name</label>
              <input
                type="text"
                value={genName}
                onChange={(e) => setGenName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Split Structure</label>
              <select
                value={genSplit}
                onChange={(e) => {
                  const val = e.target.value as typeof genSplit;
                  setGenSplit(val);
                  setGenDays(val === 'Upper/Lower' ? 4 : val === 'Bro Split' ? 5 : 3);
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
              >
                <option value="PPL">Push / Pull / Legs (PPL)</option>
                <option value="Upper/Lower">Upper / Lower</option>
                <option value="Full Body">Full Body</option>
                <option value="Bro Split">Body-Part Split (5-Day)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Training Goal</label>
              <select
                value={genGoal}
                onChange={(e) => setGenGoal(e.target.value as typeof genGoal)}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
              >
                <option value="Hypertrophy">Hypertrophy (Muscle Growth)</option>
                <option value="Powerbuilding">Powerbuilding (Size + Strength)</option>
                <option value="Strength">Strength (Heavy Compounds)</option>
                <option value="Conditioning">Conditioning (High-Rep Endurance)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Experience Level</label>
              <select
                value={genExp}
                onChange={(e) => setGenExp(e.target.value as typeof genExp)}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Gym Profile</label>
              <select
                value={genGymId}
                onChange={(e) => setGenGymId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
              >
                {state.gymProfiles.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Cycle Length (Weeks)</label>
              <input
                type="number"
                min={4}
                max={16}
                value={genWeeks}
                onChange={(e) => setGenWeeks(Math.max(4, Math.min(16, Number(e.target.value) || 6)))}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Training Days</label>
              <input
                type="number"
                min={2}
                max={6}
                value={genDays}
                onChange={(e) => setGenDays(Math.max(2, Math.min(6, Number(e.target.value) || 3)))}
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#5bb7ff] transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate & Open Program</span>
          </button>
        </form>
      )}

      {/* EXERCISE LIBRARY TAB */}
      {subTab === 'exercises' && (
        <div className="space-y-4 animate-system-in">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={exSearch}
              onChange={(e) => setExSearch(e.target.value)}
              placeholder={`Search ${allExercises.length} exercises...`}
              className="flex-1 min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3.5 text-sm text-white placeholder-[#5d6f94] focus:border-[#2b9cff] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowLibCreate(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#2b9cff] text-[#040a16] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Exercise</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLib.map((ex) => (
              <article key={ex.id} className="rounded-xl system-panel p-4 flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#8ea0c4]">
                    <span>{ex.primaryMuscle} · {ex.equipment}</span>
                    {ex.isCustom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomExercise(ex.id)}
                        className="text-rose-400 hover:text-rose-300 cursor-pointer"
                        aria-label={`Delete ${ex.name}`}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-white">{ex.name}</h3>
                  <p className="mt-1 text-xs text-[#8ea0c4] line-clamp-2">{ex.cues}</p>
                </div>
                <div className="text-[11px] text-[#5bb7ff] num-tabular pt-1 border-t border-[#6e98e6]/10">
                  {ex.defaultRepMin}–{ex.defaultRepMax} reps · {ex.defaultTargetRir} RIR · +{ex.incrementKg} kg step
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* GYM PROFILES TAB */}
      {subTab === 'gyms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-system-in">
          <div className="lg:col-span-7 space-y-3">
            {state.gymProfiles.map((g) => (
              <article key={g.id} className="rounded-2xl system-panel p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-[var(--font-heading)] text-lg font-bold text-white flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-[#5bb7ff]" />
                      <span>{g.name}</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-[#8ea0c4]">{g.description}</p>
                  </div>
                  {state.gymProfiles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteGymProfile(g.id)}
                      className="text-[#7e93bd] hover:text-rose-400 p-1.5 cursor-pointer"
                      aria-label={`Delete ${g.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="mt-3 text-xs text-[#cbd8f6] leading-relaxed">
                  {g.equipment.join(' · ')}
                </p>
              </article>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newGymName.trim() || newGymEq.length === 0) return;
              const profile: GymProfile = {
                id: `gym-${Date.now()}`,
                name: newGymName.trim(),
                description: 'Custom equipment profile.',
                equipment: newGymEq,
              };
              saveGymProfile(profile);
              setNewGymName('');
            }}
            className="lg:col-span-5 rounded-2xl system-panel p-5 space-y-4 self-start"
          >
            <h3 className="font-[var(--font-heading)] text-lg font-bold text-white">Add Gym Profile</h3>
            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Profile Name</label>
              <input
                type="text"
                required
                value={newGymName}
                onChange={(e) => setNewGymName(e.target.value)}
                placeholder="e.g. Travel Hotel Gym"
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-2">Available Equipment</label>
              <div className="grid grid-cols-2 gap-2">
                {ALL_EQUIPMENT.map((eq) => {
                  const selected = newGymEq.includes(eq);
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() =>
                        setNewGymEq((prev) =>
                          prev.includes(eq) ? prev.filter((item) => item !== eq) : [...prev, eq]
                        )
                      }
                      className={`min-h-[40px] rounded-lg border text-xs font-semibold transition cursor-pointer ${
                        selected
                          ? 'border-[#2b9cff] bg-[#2b9cff]/18 text-white'
                          : 'border-[#6e98e6]/20 bg-[#0b1327] text-[#8ea0c4]'
                      }`}
                    >
                      {eq}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold cursor-pointer"
            >
              Save Gym Profile
            </button>
          </form>
        </div>
      )}

      {/* FULL PROGRAM EDITOR MODAL */}
      {editingProgram && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl system-panel overflow-hidden animate-sheet-up">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#6e98e6]/16">
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={editingProgram.name}
                  onChange={(e) => setEditingProgram({ ...editingProgram, name: e.target.value })}
                  className="w-full bg-transparent font-[var(--font-heading)] text-xl font-bold text-white focus:outline-none border-b border-transparent focus:border-[#2b9cff]"
                  aria-label="Program name"
                />
                <p className="text-xs text-[#8ea0c4] mt-0.5">
                  Edit days, sets, rep ranges, RIR targets, rest timers & supersets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProgram(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {editingProgram.days.map((day, di) => (
                <section key={day.id} className="rounded-xl border border-[#6e98e6]/20 bg-[#081022] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={day.name}
                      onChange={(e) => updateDay(day.id, (d) => ({ ...d, name: e.target.value }))}
                      className="flex-1 bg-transparent text-base font-bold text-white focus:outline-none border-b border-transparent focus:border-[#2b9cff]"
                    />
                    {editingProgram.days.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProgram((prev) =>
                            prev ? { ...prev, days: prev.days.filter((d) => d.id !== day.id) } : prev
                          )
                        }
                        className="text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                      >
                        Remove Day
                      </button>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {day.exercises.map((pe, idx) => {
                      const ex = exerciseMap.get(pe.exerciseId);
                      return (
                        <div key={pe.id} className="rounded-lg bg-[#0d1730] p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-white truncate">
                              {ex?.name || 'Exercise'}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => moveExercise(day.id, idx, -1)}
                                className="p-1 text-[#8ea0c4] hover:text-white cursor-pointer"
                                aria-label="Move up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => moveExercise(day.id, idx, 1)}
                                className="p-1 text-[#8ea0c4] hover:text-white cursor-pointer"
                                aria-label="Move down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDay(day.id, (d) => ({
                                    ...d,
                                    exercises: d.exercises.filter((x) => x.id !== pe.id),
                                  }))
                                }
                                className="p-1 text-[#7e93bd] hover:text-rose-400 cursor-pointer"
                                aria-label="Remove exercise"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 text-xs">
                            <label className="flex flex-col text-[#8ea0c4]">
                              <span>Sets</span>
                              <input
                                type="number"
                                min={1}
                                value={pe.sets}
                                onChange={(e) => updateProgExercise(day.id, pe.id, { sets: Math.max(1, Number(e.target.value) || 1) })}
                                className="mt-0.5 min-h-[36px] rounded bg-[#070f21] border border-[#6e98e6]/20 px-2 text-white num-tabular"
                              />
                            </label>
                            <label className="flex flex-col text-[#8ea0c4]">
                              <span>Min Rep</span>
                              <input
                                type="number"
                                min={1}
                                value={pe.repMin}
                                onChange={(e) => updateProgExercise(day.id, pe.id, { repMin: Math.max(1, Number(e.target.value) || 1) })}
                                className="mt-0.5 min-h-[36px] rounded bg-[#070f21] border border-[#6e98e6]/20 px-2 text-white num-tabular"
                              />
                            </label>
                            <label className="flex flex-col text-[#8ea0c4]">
                              <span>Max Rep</span>
                              <input
                                type="number"
                                min={1}
                                value={pe.repMax}
                                onChange={(e) => updateProgExercise(day.id, pe.id, { repMax: Math.max(1, Number(e.target.value) || 1) })}
                                className="mt-0.5 min-h-[36px] rounded bg-[#070f21] border border-[#6e98e6]/20 px-2 text-white num-tabular"
                              />
                            </label>
                            <label className="flex flex-col text-[#8ea0c4]">
                              <span>RIR</span>
                              <input
                                type="number"
                                min={0}
                                max={5}
                                value={pe.targetRir}
                                onChange={(e) => updateProgExercise(day.id, pe.id, { targetRir: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                                className="mt-0.5 min-h-[36px] rounded bg-[#070f21] border border-[#6e98e6]/20 px-2 text-white num-tabular"
                              />
                            </label>
                            <label className="hidden sm:flex flex-col text-[#8ea0c4]">
                              <span>Rest (s)</span>
                              <input
                                type="number"
                                min={30}
                                step={15}
                                value={pe.restSec}
                                onChange={(e) => updateProgExercise(day.id, pe.id, { restSec: Math.max(30, Number(e.target.value) || 60) })}
                                className="mt-0.5 min-h-[36px] rounded bg-[#070f21] border border-[#6e98e6]/20 px-2 text-white num-tabular"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPickerDayId(day.id)}
                    className="w-full min-h-[40px] rounded-lg border border-dashed border-[#2b9cff]/40 text-xs font-semibold text-[#d8ecff] flex items-center justify-center gap-1.5 hover:bg-[#2b9cff]/10 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Exercise to Day {di + 1}</span>
                  </button>
                </section>
              ))}

              <button
                type="button"
                onClick={() =>
                  setEditingProgram((prev) =>
                    prev
                      ? {
                          ...prev,
                          days: [
                            ...prev.days,
                            {
                              id: `day-${Date.now()}`,
                              name: `Day ${prev.days.length + 1}`,
                              focus: 'Custom Focus',
                              estimatedMinutes: 50,
                              exercises: [],
                            },
                          ],
                        }
                      : prev
                  )
                }
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-white/5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                + Add Training Day
              </button>
            </div>

            <div className="px-5 py-4 border-t border-[#6e98e6]/16 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingProgram(null)}
                className="min-h-[44px] px-4 rounded-xl text-sm text-[#9cb0d8] hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  saveProgram(editingProgram);
                  setEditingProgram(null);
                }}
                className="min-h-[44px] px-5 rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold flex items-center gap-1.5 hover:bg-[#5bb7ff] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Save Program</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IMPORT PROGRAM JSON MODAL */}
      {showImport && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form onSubmit={handleImportSubmit} className="w-full max-w-md rounded-2xl system-panel p-5 space-y-4 animate-modal-in">
            <div className="flex items-center justify-between">
              <h3 className="font-[var(--font-heading)] text-lg font-bold text-white">Import Program JSON</h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="text-[#8ea0c4] hover:text-white p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <textarea
              rows={7}
              required
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Paste a shared SOLO LEVELING program JSON here..."
              className="w-full rounded-xl border border-[#6e98e6]/25 bg-[#091224] p-3 text-xs font-mono text-white focus:border-[#2b9cff] focus:outline-none"
            />
            {importError && <p className="text-xs text-rose-400">{importError}</p>}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#2b9cff] text-[#040a16] text-sm font-bold cursor-pointer"
            >
              Import Program
            </button>
          </form>
        </div>
      )}

      {/* Picker for Program Editor */}
      {pickerDayId && (
        <ExercisePickerModal
          title="Add Exercise to Day"
          onSelect={(ex) => {
            updateDay(pickerDayId, (d) => ({
              ...d,
              exercises: [
                ...d.exercises,
                {
                  id: `pe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  exerciseId: ex.id,
                  sets: 3,
                  repMin: ex.defaultRepMin,
                  repMax: ex.defaultRepMax,
                  targetRir: ex.defaultTargetRir,
                  restSec: ex.defaultRestSec,
                },
              ],
            }));
          }}
          onClose={() => setPickerDayId(null)}
        />
      )}

      {/* Picker reused purely to trigger custom exercise creation from Library */}
      {showLibCreate && (
        <ExercisePickerModal
          title="Library & Custom Exercise"
          onSelect={(ex) => {
            if (!ex.isCustom) {
              addCustomExercise({
                name: `${ex.name} (Variation)`,
                primaryMuscle: ex.primaryMuscle,
                secondaryMuscles: ex.secondaryMuscles,
                equipment: ex.equipment,
                pattern: ex.pattern,
                defaultRepMin: ex.defaultRepMin,
                defaultRepMax: ex.defaultRepMax,
                defaultTargetRir: ex.defaultTargetRir,
                defaultRestSec: ex.defaultRestSec,
                incrementKg: ex.incrementKg,
                cues: ex.cues,
              });
            }
          }}
          onClose={() => setShowLibCreate(false)}
        />
      )}
    </div>
  );
};
