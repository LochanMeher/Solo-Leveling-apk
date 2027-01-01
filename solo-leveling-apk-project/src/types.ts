export type AppTab = 'status' | 'quests' | 'train' | 'workouts' | 'progress' | 'admin';

export type WeightUnit = 'kg' | 'lb';

export type HunterRankId = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'NATIONAL' | 'MONARCH';

export type AttributeKey = 'STR' | 'VIT' | 'AGI' | 'INT' | 'PER';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Calves'
  | 'Core'
  | 'Forearms';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'Kettlebell'
  | 'Band'
  | 'Cardio';

export type SetType = 'W' | 'WU' | 'D' | 'F' | 'P' | 'M';

export type MovementPattern = 'Push' | 'Pull' | 'Squat' | 'Hinge' | 'Carry' | 'Isolation' | 'Core' | 'Cardio';

export interface RankTier {
  id: HunterRankId;
  label: string;
  title: string;
  minLevel: number;
  minXP: number;
  accentColor: string;
  secondaryColor: string;
  questScale: number;
}

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  pattern: MovementPattern;
  defaultRepMin: number;
  defaultRepMax: number;
  defaultTargetRir: number;
  defaultRestSec: number;
  incrementKg: number;
  cues: string;
  isCustom?: boolean;
}

export interface GymProfile {
  id: string;
  name: string;
  description: string;
  equipment: EquipmentType[];
}

export interface ProgramExercise {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  targetRir: number;
  restSec: number;
  supersetGroup?: string | null;
  notes?: string;
}

export interface WorkoutDayTemplate {
  id: string;
  name: string;
  focus: string;
  estimatedMinutes: number;
  exercises: ProgramExercise[];
}

export interface WorkoutProgram {
  id: string;
  name: string;
  splitType: 'PPL' | 'Upper/Lower' | 'Full Body' | 'Bro Split' | 'Custom';
  goal: 'Hypertrophy' | 'Strength' | 'Powerbuilding' | 'Conditioning';
  experience: 'Beginner' | 'Intermediate' | 'Advanced';
  cycleWeeks: number;
  deloadWeek: number;
  gymProfileId: string;
  description: string;
  days: WorkoutDayTemplate[];
  createdAt: string;
  isActive?: boolean;
}

export interface LoggedSet {
  id: string;
  type: SetType;
  weightKg: number;
  reps: number;
  rir: number | null;
  completed: boolean;
  e1rmKg: number;
  isPR?: boolean;
}

export interface SessionExercise {
  id: string;
  exerciseId: string;
  repMin: number;
  repMax: number;
  targetRir: number;
  restSec: number;
  supersetGroup?: string | null;
  notes?: string;
  sets: LoggedSet[];
}

export interface XPBreakdown {
  baseWorkout: number;
  volumeXP: number;
  setsXP: number;
  prBonus: number;
  rirBonus: number;
  streakBonus: number;
  total: number;
}

export interface WorkoutSession {
  id: string;
  programId?: string;
  templateId?: string;
  name: string;
  startedAt: string;
  completedAt: string;
  durationSec: number;
  totalVolumeKg: number;
  completedSets: number;
  prCount: number;
  exercises: SessionExercise[];
  xpEarned: XPBreakdown;
  statGains: Partial<Record<AttributeKey, number>>;
  notes?: string;
}

export interface ActiveDraftSession {
  id: string;
  programId?: string;
  templateId?: string;
  name: string;
  startedAt: string;
  exercises: SessionExercise[];
  notes?: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  unit: string;
  baseTarget: number;
  stepAmount: number;
  attribute: AttributeKey;
  xpReward: number;
  kind: 'reps' | 'steps' | 'water' | 'workout' | 'habit';
  isCustom?: boolean;
}

export interface DailyQuestLog {
  date: string; // YYYY-MM-DD
  progress: Record<string, number>;
  completedIds: string[];
  allClearedBonusClaimed: boolean;
}

export interface DungeonGate {
  id: string;
  title: string;
  rankLabel: HunterRankId;
  description: string;
  metric: 'weekly_workouts' | 'weekly_sets' | 'weekly_volume_kg' | 'weekly_quests' | 'pr_count';
  target: number;
  xpReward: number;
  statBonus: Partial<Record<AttributeKey, number>>;
  titleReward?: string;
}

export interface Achievement {
  id: string;
  title: string;
  category: 'Strength' | 'Consistency' | 'Volume' | 'Quests' | 'Ranks';
  description: string;
  target: number;
  metric:
    | 'total_workouts'
    | 'streak_days'
    | 'total_volume_kg'
    | 'total_prs'
    | 'quests_completed'
    | 'hunter_level'
    | 'custom_programs'
    | 'rir_logged_sets';
  xpReward: number;
  unlockTitle?: string;
}

export interface BodyMetricEntry {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
}

export interface HunterProfile {
  name: string;
  equippedTitle: string;
  unlockedTitles: string[];
  level: number;
  totalXP: number;
  bonusXPFromQuests: number;
  streakDays: number;
  longestStreak: number;
  lastActiveDate: string | null;
  attributes: Record<AttributeKey, number>;
  unit: WeightUnit;
  soundEnabled: boolean;
  restTimerSound: boolean;
  questScaleOverride: number; // 1 = auto by rank
  activeProgramId: string | null;
  nextDayIndex: number;
  dailyWaterGoalL: number;
  dailyStepGoal: number;
  barWeightKg: number;
  autoStartRestTimer: boolean;
  createdAt: string;
}

export interface AppState {
  version: number;
  profile: HunterProfile;
  customExercises: Exercise[];
  gymProfiles: GymProfile[];
  programs: WorkoutProgram[];
  sessions: WorkoutSession[];
  activeDraft: ActiveDraftSession | null;
  dailyQuests: DailyQuest[];
  questLogs: Record<string, DailyQuestLog>; // keyed by YYYY-MM-DD
  claimedGateIds: string[]; // keyed as `${weekKey}:${gateId}`
  unlockedAchievements: Record<string, string>; // achievementId -> ISO timestamp
  bodyMetrics: BodyMetricEntry[];
  totalQuestsCompleted: number;
  totalRirLoggedSets: number;
  exerciseRecords: Record<string, { bestE1rmKg: number; bestWeightKg: number; bestReps: number; achievedAt: string }>;
}

export interface ProgressionRecommendation {
  action: 'increase_weight' | 'add_reps' | 'hold' | 'deload' | 'calibrate';
  headline: string;
  detail: string;
  suggestedWeightKg: number;
  suggestedReps: string;
  lastSummary: string | null;
}

export interface LevelUpEvent {
  previousLevel: number;
  newLevel: number;
  previousRank: RankTier;
  newRank: RankTier;
  rankedUp: boolean;
  xpGained: number;
  source: string;
}
