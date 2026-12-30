export type MuscleGroup =
  | "chest"
  | "back"
  | "legs"
  | "shoulders"
  | "arms"
  | "core"
  | "cardio";

export interface WorkoutSet {
  id: string;
  reps: number;
  weight: number;
  completed: boolean;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  sets: WorkoutSet[];
  notes?: string;
  createdAt: number;
}

export interface WorkoutTemplateExercise {
  name: string;
  muscleGroup: MuscleGroup;
  defaultSets: number;
  defaultReps: number;
  defaultWeight?: number;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  tag: string;
  exercises: WorkoutTemplateExercise[];
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export interface FoodItemBreakdown {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodAiAnalysis {
  healthScore: number;
  assessment: string;
  suggestion: string;
  items: FoodItemBreakdown[];
}

export interface MealEntry {
  id: string;
  mealType: MealType;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  imageDataUrl?: string;
  aiAnalysis?: FoodAiAnalysis;
  timestamp: number;
}

export interface DailyGoalItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD (local timezone)
  workouts: WorkoutExercise[];
  meals: MealEntry[];
  goals: DailyGoalItem[];
  waterMl: number;
  bodyWeightKg?: number;
  notes?: string;
}

export interface AppSettings {
  userName: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTargetMl: number;
  geminiApiKey: string;
  geminiModel: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  imageDataUrl?: string;
  timestamp: number;
}

export interface ExerciseLibraryItem {
  name: string;
  muscleGroup: MuscleGroup;
}

export type TabKey = "today" | "workout" | "food" | "progress" | "coach";

export const MUSCLE_GROUP_META: Record<
  MuscleGroup,
  { label: string; badgeClass: string; dotColor: string }
> = {
  chest: {
    label: "Ngực",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    dotColor: "#fb7185",
  },
  back: {
    label: "Lưng",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    dotColor: "#38bdf8",
  },
  legs: {
    label: "Chân",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    dotColor: "#fbbf24",
  },
  shoulders: {
    label: "Vai",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    dotColor: "#a78bfa",
  },
  arms: {
    label: "Tay",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    dotColor: "#34d399",
  },
  core: {
    label: "Bụng/Core",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    dotColor: "#22d3ee",
  },
  cardio: {
    label: "Cardio",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/30",
    dotColor: "#fb923c",
  },
};

export const MEAL_TYPE_META: Record<
  MealType,
  { label: string; emoji: string; accent: string }
> = {
  breakfast: { label: "Bữa sáng", emoji: "🌅", accent: "text-amber-300" },
  lunch: { label: "Bữa trưa", emoji: "☀️", accent: "text-emerald-300" },
  dinner: { label: "Bữa tối", emoji: "🌙", accent: "text-sky-300" },
  snack: { label: "Ăn phụ / Whey", emoji: "⚡", accent: "text-violet-300" },
};
