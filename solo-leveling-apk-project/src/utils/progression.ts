import { RANK_TIERS } from '../data/catalog';
import {
  AttributeKey,
  Exercise,
  GymProfile,
  ProgressionRecommendation,
  RankTier,
  SessionExercise,
  WeightUnit,
  WorkoutDayTemplate,
  WorkoutProgram,
  WorkoutSession,
  XPBreakdown,
} from '../types';

export const KG_TO_LB = 2.20462262;

export function toDisplayWeight(weightKg: number, unit: WeightUnit): number {
  if (!weightKg) return 0;
  const val = unit === 'lb' ? weightKg * KG_TO_LB : weightKg;
  return Math.round(val * 2) / 2;
}

export function toKg(displayWeight: number, unit: WeightUnit): number {
  if (!displayWeight) return 0;
  return unit === 'lb' ? Math.round((displayWeight / KG_TO_LB) * 100) / 100 : displayWeight;
}

export function formatWeight(weightKg: number, unit: WeightUnit, withUnit = true): string {
  const num = toDisplayWeight(weightKg, unit);
  const formatted = Number.isInteger(num) ? num.toString() : num.toFixed(1);
  return withUnit ? `${formatted} ${unit}` : formatted;
}

export function calculateE1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  // Epley formula
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/**
 * Computes hunter level from cumulative XP using smooth RPG scaling.
 */
export function calculateLevelFromXP(totalXP: number): {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXP));
  while (level < 120) {
    const req = Math.round(250 + (level - 1) * 95 + Math.pow(level - 1, 1.32) * 18);
    if (remaining >= req) {
      remaining -= req;
      level += 1;
    } else {
      return {
        level,
        xpIntoLevel: remaining,
        xpForNextLevel: req,
        progressPct: Math.min(100, Math.max(0, Math.round((remaining / req) * 100))),
      };
    }
  }
  return { level: 120, xpIntoLevel: remaining, xpForNextLevel: 1, progressPct: 100 };
}

export function getRankForLevel(level: number): RankTier {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (level >= tier.minLevel) {
      current = tier;
    }
  }
  return current;
}

export function getNextRank(currentRank: RankTier): RankTier | null {
  const idx = RANK_TIERS.findIndex((r) => r.id === currentRank.id);
  if (idx === -1 || idx === RANK_TIERS.length - 1) return null;
  return RANK_TIERS[idx + 1];
}

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekKey(date: Date = new Date()): string {
  const temp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getStartOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getDateKeyOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Calculates deterministic XP rewards & stat points from a finished gym session.
 */
export function calculateSessionXP(
  exercises: SessionExercise[],
  exerciseLookup: Map<string, Exercise>,
  prCount: number,
  streakDays: number
): { xp: XPBreakdown; statGains: Partial<Record<AttributeKey, number>>; totalVolumeKg: number; completedSets: number } {
  let totalVolumeKg = 0;
  let completedSets = 0;
  let rirSets = 0;
  const muscleTally: Record<string, number> = {};

  for (const ex of exercises) {
    const meta = exerciseLookup.get(ex.exerciseId);
    for (const set of ex.sets) {
      if (!set.completed) continue;
      completedSets += 1;
      if (set.type !== 'WU') {
        totalVolumeKg += Math.max(0, set.weightKg) * Math.max(0, set.reps);
      }
      if (set.rir !== null) rirSets += 1;
      if (meta) {
        muscleTally[meta.primaryMuscle] = (muscleTally[meta.primaryMuscle] || 0) + 1;
      }
    }
  }

  const baseWorkout = completedSets > 0 ? 120 : 0;
  const volumeXP = Math.min(350, Math.round(totalVolumeKg / 45));
  const setsXP = completedSets * 12;
  const prBonus = prCount * 75;
  const rirBonus = Math.min(100, rirSets * 6);
  const streakMultiplier = Math.min(0.45, streakDays * 0.03);
  const subTotal = baseWorkout + volumeXP + setsXP + prBonus + rirBonus;
  const streakBonus = Math.round(subTotal * streakMultiplier);

  const xp: XPBreakdown = {
    baseWorkout,
    volumeXP,
    setsXP,
    prBonus,
    rirBonus,
    streakBonus,
    total: subTotal + streakBonus,
  };

  // RPG stat allocation derived transparently from real training inputs
  const statGains: Partial<Record<AttributeKey, number>> = {};
  if (totalVolumeKg > 0 || completedSets >= 4) statGains.STR = prCount > 0 ? 2 : 1;
  if (completedSets >= 10) statGains.VIT = 1;
  if (exercises.some((e) => exerciseLookup.get(e.exerciseId)?.pattern === 'Cardio' || e.sets.some((s) => s.reps >= 15))) {
    statGains.AGI = 1;
  }
  if (rirSets >= 4) statGains.INT = 1;
  if (prCount > 0) statGains.PER = 1;

  return { xp, statGains, totalVolumeKg: Math.round(totalVolumeKg), completedSets };
}

/**
 * Finds the most recent completed session containing a given exercise.
 */
export function findLastExercisePerformance(
  exerciseId: string,
  sessions: WorkoutSession[]
): SessionExercise | null {
  for (const session of sessions) {
    const found = session.exercises.find(
      (ex) => ex.exerciseId === exerciseId && ex.sets.some((s) => s.completed && s.type !== 'WU')
    );
    if (found) return found;
  }
  return null;
}

/**
 * Rule-based MacroFactor-style Smart Double Progression engine.
 * Transparently analyzes working sets, rep range target, and RIR effort.
 */
export function getProgressionRecommendation(
  exercise: Exercise,
  repMin: number,
  repMax: number,
  targetRir: number,
  sessions: WorkoutSession[],
  unit: WeightUnit
): ProgressionRecommendation {
  const last = findLastExercisePerformance(exercise.id, sessions);
  if (!last) {
    return {
      action: 'calibrate',
      headline: 'Calibrate starting load',
      detail: `Log working sets of ${repMin}–${repMax} reps leaving ~${targetRir} RIR to unlock progression targets.`,
      suggestedWeightKg: 0,
      suggestedReps: `${repMin}–${repMax}`,
      lastSummary: null,
    };
  }

  const workingSets = last.sets.filter((s) => s.completed && s.type !== 'WU');
  if (workingSets.length === 0) {
    return {
      action: 'calibrate',
      headline: 'Calibrate starting load',
      detail: `No working sets recorded yet. Target ${repMin}–${repMax} reps at ${targetRir} RIR.`,
      suggestedWeightKg: 0,
      suggestedReps: `${repMin}–${repMax}`,
      lastSummary: null,
    };
  }

  const avgWeight = workingSets.reduce((acc, s) => acc + s.weightKg, 0) / workingSets.length;
  const maxWeight = Math.max(...workingSets.map((s) => s.weightKg));
  const minReps = Math.min(...workingSets.map((s) => s.reps));
  const avgReps = workingSets.reduce((acc, s) => acc + s.reps, 0) / workingSets.length;
  const rirValues = workingSets.map((s) => s.rir).filter((r): r is number => r !== null);
  const avgRir = rirValues.length > 0 ? rirValues.reduce((a, b) => a + b, 0) / rirValues.length : targetRir;

  const bestSet = workingSets.reduce((best, cur) =>
    calculateE1RM(cur.weightKg, cur.reps) >= calculateE1RM(best.weightKg, best.reps) ? cur : best
  );
  const lastSummary = `Last: ${formatWeight(bestSet.weightKg, unit)} × ${bestSet.reps}${
    bestSet.rir !== null ? ` @ ${bestSet.rir} RIR` : ''
  }`;

  const hitTopRange = workingSets.every((s) => s.reps >= repMax);
  const strongReserve = avgRir >= targetRir - 0.5;
  const overshotFatigue = minReps < Math.max(1, repMin - 2) && avgRir <= 0.5;

  if (hitTopRange && strongReserve) {
    const bumped = Math.round((maxWeight + exercise.incrementKg) * 2) / 2;
    return {
      action: 'increase_weight',
      headline: `Increase load to ${formatWeight(bumped, unit)}`,
      detail: `All working sets hit ${repMax}+ reps at ~${avgRir.toFixed(1)} RIR. Reset to ${repMin}–${repMax} reps.`,
      suggestedWeightKg: bumped,
      suggestedReps: `${repMin}`,
      lastSummary,
    };
  }

  if (overshotFatigue && maxWeight > exercise.incrementKg) {
    const reduced = Math.max(0, Math.round((maxWeight * 0.925) * 2) / 2);
    return {
      action: 'deload',
      headline: `Ease back to ${formatWeight(reduced, unit)}`,
      detail: `Last session dipped below ${repMin} reps at high fatigue. Rebuild crisply at ${targetRir} RIR.`,
      suggestedWeightKg: reduced,
      suggestedReps: `${repMin}–${repMax}`,
      lastSummary,
    };
  }

  if (avgReps < repMax) {
    const nextRep = Math.min(repMax, Math.round(avgReps + 1));
    return {
      action: 'add_reps',
      headline: `Hold ${formatWeight(maxWeight || avgWeight, unit)} · Aim for ${nextRep} reps`,
      detail: `Add 1 rep per set while keeping effort around ${targetRir} RIR before increasing weight.`,
      suggestedWeightKg: Math.round((maxWeight || avgWeight) * 2) / 2,
      suggestedReps: `${nextRep}`,
      lastSummary,
    };
  }

  return {
    action: 'hold',
    headline: `Repeat ${formatWeight(maxWeight || avgWeight, unit)} · Own the RIR`,
    detail: `You reached ${repMax} reps—repeat with cleaner tempo until you finish with ${targetRir}+ RIR.`,
    suggestedWeightKg: Math.round((maxWeight || avgWeight) * 2) / 2,
    suggestedReps: `${repMax}`,
    lastSummary,
  };
}

/**
 * Barbell Plate Loader Calculator (symmetric per-side breakdown).
 */
export function calculateBarbellPlates(
  targetWeight: number,
  barWeight: number,
  unit: WeightUnit
): { platesPerSide: { weight: number; count: number }[]; remainder: number; achievedTotal: number } {
  const plateSizes =
    unit === 'kg'
      ? [25, 20, 15, 10, 5, 2.5, 1.25]
      : [45, 35, 25, 10, 5, 2.5];

  if (targetWeight <= barWeight) {
    return { platesPerSide: [], remainder: 0, achievedTotal: barWeight };
  }

  let perSide = (targetWeight - barWeight) / 2;
  const result: { weight: number; count: number }[] = [];

  for (const plate of plateSizes) {
    const count = Math.floor((perSide + 0.001) / plate);
    if (count > 0) {
      result.push({ weight: plate, count });
      perSide = Math.round((perSide - count * plate) * 100) / 100;
    }
  }

  const achievedTotal = Math.round((targetWeight - perSide * 2) * 100) / 100;
  return { platesPerSide: result, remainder: Math.round(perSide * 2 * 100) / 100, achievedTotal };
}

/**
 * MacroFactor-style rule-based Program Generator.
 */
export interface GeneratorConfig {
  name: string;
  splitType: 'PPL' | 'Upper/Lower' | 'Full Body' | 'Bro Split';
  goal: 'Hypertrophy' | 'Strength' | 'Powerbuilding' | 'Conditioning';
  experience: 'Beginner' | 'Intermediate' | 'Advanced';
  daysPerWeek: number;
  cycleWeeks: number;
  gymProfile: GymProfile;
}

export function generateSmartProgram(
  config: GeneratorConfig,
  allExercises: Exercise[]
): WorkoutProgram {
  const allowedEquipment = new Set(config.gymProfile.equipment);
  const available = allExercises.filter((ex) => allowedEquipment.has(ex.equipment));
  const pool = available.length >= 8 ? available : allExercises;

  const repScheme =
    config.goal === 'Strength'
      ? { compoundMin: 4, compoundMax: 6, isoMin: 8, isoMax: 12, sets: config.experience === 'Advanced' ? 4 : 3, rir: 2, rest: 165 }
      : config.goal === 'Hypertrophy'
      ? { compoundMin: 8, compoundMax: 12, isoMin: 12, isoMax: 16, sets: config.experience === 'Beginner' ? 2 : 3, rir: 1, rest: 95 }
      : config.goal === 'Conditioning'
      ? { compoundMin: 12, compoundMax: 18, isoMin: 15, isoMax: 22, sets: 3, rir: 1, rest: 60 }
      : { compoundMin: 5, compoundMax: 8, isoMin: 10, isoMax: 15, sets: 3, rir: 1, rest: 120 };

  const pick = (muscles: string[], count: number, preferCompound: boolean, used: Set<string>): Exercise[] => {
    const candidates = pool
      .filter((e) => muscles.includes(e.primaryMuscle) && !used.has(e.id))
      .sort((a, b) => {
        const aIsComp = ['Push', 'Pull', 'Squat', 'Hinge'].includes(a.pattern) ? 1 : 0;
        const bIsComp = ['Push', 'Pull', 'Squat', 'Hinge'].includes(b.pattern) ? 1 : 0;
        return preferCompound ? bIsComp - aIsComp : aIsComp - bIsComp;
      });
    const picked = candidates.slice(0, count);
    picked.forEach((p) => used.add(p.id));
    return picked;
  };

  const toSlot = (ex: Exercise, idx: number, isCompound: boolean) => ({
    id: `gen-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    exerciseId: ex.id,
    sets: isCompound ? repScheme.sets : Math.max(2, repScheme.sets - (config.experience === 'Beginner' ? 0 : 0)),
    repMin: isCompound ? repScheme.compoundMin : repScheme.isoMin,
    repMax: isCompound ? repScheme.compoundMax : repScheme.isoMax,
    targetRir: isCompound ? repScheme.rir : Math.max(0, repScheme.rir - 1),
    restSec: isCompound ? repScheme.rest : Math.min(75, repScheme.rest),
  });

  const makeDay = (name: string, focus: string, plan: Array<{ muscles: string[]; count: number; compound: boolean }>): WorkoutDayTemplate => {
    const used = new Set<string>();
    const exercises = [];
    let idx = 0;
    for (const block of plan) {
      const picked = pick(block.muscles, block.count, block.compound, used);
      for (const ex of picked) {
        exercises.push(toSlot(ex, idx++, block.compound));
      }
    }
    return {
      id: `day-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      focus,
      estimatedMinutes: Math.max(35, exercises.length * 9 + 10),
      exercises,
    };
  };

  let days: WorkoutDayTemplate[] = [];
  if (config.splitType === 'PPL') {
    days = [
      makeDay('Push Day', 'Chest · Shoulders · Triceps', [
        { muscles: ['Chest'], count: 2, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: false },
        { muscles: ['Triceps'], count: 2, compound: false },
      ]),
      makeDay('Pull Day', 'Back · Rear Delts · Biceps', [
        { muscles: ['Back'], count: 3, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: false },
        { muscles: ['Biceps'], count: 2, compound: false },
      ]),
      makeDay('Leg Day', 'Quads · Hamstrings · Glutes · Calves', [
        { muscles: ['Quads'], count: 2, compound: true },
        { muscles: ['Hamstrings'], count: 2, compound: true },
        { muscles: ['Calves'], count: 1, compound: false },
        { muscles: ['Core'], count: 1, compound: false },
      ]),
    ];
  } else if (config.splitType === 'Upper/Lower') {
    days = [
      makeDay('Upper A — Strength Bias', 'Chest · Back · Shoulders', [
        { muscles: ['Chest'], count: 2, compound: true },
        { muscles: ['Back'], count: 2, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: false },
        { muscles: ['Triceps'], count: 1, compound: false },
      ]),
      makeDay('Lower A — Quad Bias', 'Quads · Hamstrings · Calves', [
        { muscles: ['Quads'], count: 2, compound: true },
        { muscles: ['Hamstrings'], count: 1, compound: true },
        { muscles: ['Glutes'], count: 1, compound: true },
        { muscles: ['Calves'], count: 1, compound: false },
        { muscles: ['Core'], count: 1, compound: false },
      ]),
      makeDay('Upper B — Volume Bias', 'Back · Shoulders · Arms', [
        { muscles: ['Shoulders'], count: 1, compound: true },
        { muscles: ['Back'], count: 2, compound: true },
        { muscles: ['Chest'], count: 1, compound: false },
        { muscles: ['Biceps'], count: 1, compound: false },
        { muscles: ['Triceps'], count: 1, compound: false },
      ]),
      makeDay('Lower B — Hinge Bias', 'Hamstrings · Glutes · Quads', [
        { muscles: ['Hamstrings'], count: 2, compound: true },
        { muscles: ['Quads'], count: 1, compound: true },
        { muscles: ['Calves'], count: 1, compound: false },
        { muscles: ['Core'], count: 1, compound: false },
      ]),
    ];
  } else if (config.splitType === 'Bro Split') {
    days = [
      makeDay('Chest & Core', 'Chest · Abs', [
        { muscles: ['Chest'], count: 4, compound: true },
        { muscles: ['Core'], count: 2, compound: false },
      ]),
      makeDay('Back & Forearms', 'Lats · Upper Back · Grip', [
        { muscles: ['Back'], count: 4, compound: true },
        { muscles: ['Forearms'], count: 1, compound: false },
      ]),
      makeDay('Shoulders', 'Delts · Traps', [
        { muscles: ['Shoulders'], count: 4, compound: true },
        { muscles: ['Core'], count: 1, compound: false },
      ]),
      makeDay('Legs', 'Quads · Hamstrings · Glutes · Calves', [
        { muscles: ['Quads'], count: 2, compound: true },
        { muscles: ['Hamstrings'], count: 2, compound: true },
        { muscles: ['Calves'], count: 2, compound: false },
      ]),
      makeDay('Arms', 'Biceps · Triceps', [
        { muscles: ['Biceps'], count: 3, compound: false },
        { muscles: ['Triceps'], count: 3, compound: false },
      ]),
    ];
  } else {
    days = [
      makeDay('Full Body A', 'Squat · Press · Pull', [
        { muscles: ['Quads'], count: 1, compound: true },
        { muscles: ['Chest'], count: 1, compound: true },
        { muscles: ['Back'], count: 1, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: false },
        { muscles: ['Biceps'], count: 1, compound: false },
        { muscles: ['Core'], count: 1, compound: false },
      ]),
      makeDay('Full Body B', 'Hinge · Overhead · Row', [
        { muscles: ['Hamstrings'], count: 1, compound: true },
        { muscles: ['Shoulders'], count: 1, compound: true },
        { muscles: ['Back'], count: 1, compound: true },
        { muscles: ['Glutes'], count: 1, compound: true },
        { muscles: ['Triceps'], count: 1, compound: false },
        { muscles: ['Calves'], count: 1, compound: false },
      ]),
      makeDay('Full Body C', 'Hypertrophy Balance', [
        { muscles: ['Quads'], count: 1, compound: true },
        { muscles: ['Chest'], count: 1, compound: true },
        { muscles: ['Back'], count: 1, compound: true },
        { muscles: ['Hamstrings'], count: 1, compound: false },
        { muscles: ['Biceps'], count: 1, compound: false },
        { muscles: ['Triceps'], count: 1, compound: false },
      ]),
    ];
  }

  return {
    id: `prog-${Date.now()}`,
    name: config.name.trim() || `${config.splitType} ${config.goal}`,
    splitType: config.splitType,
    goal: config.goal,
    experience: config.experience,
    cycleWeeks: config.cycleWeeks,
    deloadWeek: config.cycleWeeks,
    gymProfileId: config.gymProfile.id,
    description: `Generated ${config.goal.toLowerCase()} ${config.splitType} block (${config.cycleWeeks} weeks) tailored to ${config.gymProfile.name}.`,
    days: days.slice(0, Math.max(2, Math.min(config.daysPerWeek, days.length))),
    createdAt: new Date().toISOString(),
  };
}
