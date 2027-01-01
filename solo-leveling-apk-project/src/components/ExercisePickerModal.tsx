import React, { useMemo, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { EquipmentType, Exercise, MovementPattern, MuscleGroup } from '../types';

const MUSCLES: MuscleGroup[] = [
  'Chest', 'Back', 'Quads', 'Hamstrings', 'Glutes', 'Shoulders', 'Biceps', 'Triceps', 'Calves', 'Core', 'Forearms',
];
const EQUIPMENT: EquipmentType[] = [
  'Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Band', 'Cardio',
];
const PATTERNS: MovementPattern[] = ['Push', 'Pull', 'Squat', 'Hinge', 'Isolation', 'Carry', 'Core', 'Cardio'];

interface Props {
  title?: string;
  gymEquipmentFilter?: EquipmentType[];
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

export const ExercisePickerModal: React.FC<Props> = ({
  title = 'Select Exercise',
  gymEquipmentFilter,
  onSelect,
  onClose,
}) => {
  const { allExercises, addCustomExercise } = useGame();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState<string>('All');
  const [equipment, setEquipment] = useState<string>('All');
  const [creating, setCreating] = useState(false);

  // Custom exercise form
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Chest');
  const [customEq, setCustomEq] = useState<EquipmentType>('Dumbbell');
  const [customPattern, setCustomPattern] = useState<MovementPattern>('Push');
  const [customRepMin, setCustomRepMin] = useState('8');
  const [customRepMax, setCustomRepMax] = useState('12');
  const [customCues, setCustomCues] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (gymEquipmentFilter && gymEquipmentFilter.length > 0 && !gymEquipmentFilter.includes(ex.equipment)) {
        return false;
      }
      if (muscle !== 'All' && ex.primaryMuscle !== muscle) return false;
      if (equipment !== 'All' && ex.equipment !== equipment) return false;
      if (q && !ex.name.toLowerCase().includes(q) && !ex.primaryMuscle.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allExercises, equipment, gymEquipmentFilter, muscle, query]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const created = addCustomExercise({
      name: customName.trim(),
      primaryMuscle: customMuscle,
      secondaryMuscles: [],
      equipment: customEq,
      pattern: customPattern,
      defaultRepMin: Math.max(1, Number(customRepMin) || 8),
      defaultRepMax: Math.max(1, Number(customRepMax) || 12),
      defaultTargetRir: 1,
      defaultRestSec: 90,
      incrementKg: customEq === 'Dumbbell' ? 2 : 2.5,
      cues: customCues.trim() || 'Control the eccentric and maintain clean technique.',
    });
    onSelect(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-2xl system-panel overflow-hidden animate-sheet-up">
        <div className="w-10 h-1 rounded-full bg-[#6e98e6]/30 mx-auto mt-2.5 sm:hidden" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#6e98e6]/14">
          <h3 className="font-[var(--font-heading)] text-lg font-bold text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#8ea0c4] hover:text-white cursor-pointer"
            aria-label="Close exercise picker"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!creating ? (
          <>
            <div className="p-4 space-y-3 border-b border-[#6e98e6]/12">
              <div className="relative">
                <Search className="w-4 h-4 text-[#7e93bd] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search exercises or muscle..."
                  className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] pl-10 pr-3 text-sm text-white placeholder-[#5d6f94] focus:border-[#2b9cff] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {['All', ...MUSCLES].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMuscle(m)}
                    className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      muscle === m
                        ? 'bg-[#2b9cff] text-[#040a16] font-semibold'
                        : 'bg-[#0e1931] text-[#9cb0d8] hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-[#6e98e6]/20 bg-[#0a1326] px-2.5 text-xs text-[#cbd8f6] focus:border-[#2b9cff] focus:outline-none"
                  aria-label="Filter by equipment"
                >
                  <option value="All">All Equipment</option>
                  {EQUIPMENT.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setCreating(true)}
                  className="min-h-[38px] px-3 rounded-lg border border-[#8b5cf6]/45 bg-[#8b5cf6]/15 text-xs font-semibold text-[#e2d8ff] flex items-center gap-1.5 hover:bg-[#8b5cf6]/25 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Exercise</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#6e98e6]/10 px-2 pb-4">
              {filtered.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#8ea0c4]">
                  No matching exercises found. Try creating a custom exercise.
                </div>
              ) : (
                filtered.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      onSelect(ex);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-3 rounded-xl hover:bg-white/5 active:bg-white/10 transition flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{ex.name}</div>
                      <div className="mt-0.5 text-xs text-[#8ea0c4]">
                        {ex.primaryMuscle} · {ex.equipment} · {ex.defaultRepMin}–{ex.defaultRepMax} reps
                      </div>
                    </div>
                    <Plus className="w-4 h-4 text-[#5bb7ff] shrink-0" />
                  </button>
                ))
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleCreate} className="p-5 space-y-3.5 overflow-y-auto">
            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Exercise Name</label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Cable Bayesian Fly, Belt Squat"
                className="w-full min-h-[44px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Primary Muscle</label>
                <select
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
                >
                  {MUSCLES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Equipment</label>
                <select
                  value={customEq}
                  onChange={(e) => setCustomEq(e.target.value as EquipmentType)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white"
                >
                  {EQUIPMENT.map((eq) => (
                    <option key={eq} value={eq}>{eq}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Pattern</label>
                <select
                  value={customPattern}
                  onChange={(e) => setCustomPattern(e.target.value as MovementPattern)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-2 text-xs text-white"
                >
                  {PATTERNS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Rep Min</label>
                <input
                  type="number"
                  min={1}
                  value={customRepMin}
                  onChange={(e) => setCustomRepMin(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
                />
              </div>
              <div>
                <label className="block text-xs text-[#8ea0c4] mb-1">Rep Max</label>
                <input
                  type="number"
                  min={1}
                  value={customRepMax}
                  onChange={(e) => setCustomRepMax(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#6e98e6]/25 bg-[#091224] px-3 text-sm text-white num-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#8ea0c4] mb-1">Technique Cues (optional)</label>
              <textarea
                rows={2}
                value={customCues}
                onChange={(e) => setCustomCues(e.target.value)}
                placeholder="Setup reminders or range-of-motion notes"
                className="w-full rounded-xl border border-[#6e98e6]/25 bg-[#091224] p-3 text-sm text-white focus:border-[#2b9cff] focus:outline-none"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#6e98e6]/25 text-sm font-medium text-[#cbd8f6] hover:bg-white/5 cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#2b9cff] text-sm font-bold text-[#040a16] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Create & Add</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
