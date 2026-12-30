export type ModuleId = "fitness" | "finance" | "habits" | "notes" | "tools";

// ---------------- FINANCE ----------------
export type ExpenseCategory =
  | "food"
  | "gym"
  | "transport"
  | "shopping"
  | "bills"
  | "entertainment"
  | "health"
  | "income"
  | "other";

export interface Transaction {
  id: string;
  type: "expense" | "income";
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  note?: string;
  timestamp: number;
}

export interface FinanceConfig {
  monthlyBudget: number;
}

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; emoji: string; barClass: string; badgeClass: string; hex: string }
> = {
  food: {
    label: "Ăn uống",
    emoji: "🍜",
    barClass: "from-emerald-500 to-teal-300",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    hex: "#10b981",
  },
  gym: {
    label: "Tập luyện / Whey",
    emoji: "💪",
    barClass: "from-cyan-500 to-sky-300",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
    hex: "#06b6d4",
  },
  transport: {
    label: "Đi lại",
    emoji: "🛵",
    barClass: "from-sky-500 to-blue-300",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    hex: "#38bdf8",
  },
  shopping: {
    label: "Mua sắm",
    emoji: "🛍️",
    barClass: "from-violet-500 to-purple-300",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    hex: "#a78bfa",
  },
  bills: {
    label: "Hóa đơn / Nhà cửa",
    emoji: "🧾",
    barClass: "from-amber-500 to-yellow-300",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    hex: "#fbbf24",
  },
  entertainment: {
    label: "Giải trí / Cà phê",
    emoji: "☕",
    barClass: "from-pink-500 to-rose-300",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/30",
    hex: "#f472b6",
  },
  health: {
    label: "Sức khỏe",
    emoji: "💊",
    barClass: "from-rose-500 to-orange-300",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/30",
    hex: "#fb7185",
  },
  income: {
    label: "Thu nhập",
    emoji: "💰",
    barClass: "from-lime-500 to-emerald-300",
    badgeClass: "bg-lime-500/15 text-lime-300 border-lime-500/30",
    hex: "#84cc16",
  },
  other: {
    label: "Khác",
    emoji: "📦",
    barClass: "from-slate-500 to-slate-300",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    hex: "#94a3b8",
  },
};

// ---------------- HABITS & POMODORO ----------------
export interface HabitItem {
  id: string;
  title: string;
  emoji: string;
  color: string;
  completedDates: string[]; // YYYY-MM-DD[]
  createdAt: number;
}

export interface PomodoroStats {
  date: string;
  completedSessions: number;
  totalFocusMinutes: number;
}

// ---------------- NOTES & TODO ----------------
export type TodoPriority = "high" | "medium" | "low";

export interface TodoItem {
  id: string;
  title: string;
  priority: TodoPriority;
  completed: boolean;
  dueDate?: string;
  createdAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tag: string;
  imageDataUrl?: string;
  updatedAt: number;
}

// ---------------- BODY TRACKER ----------------
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";

export type FitnessGoalType = "cut" | "maintain" | "bulk";

export interface BodyProfile {
  gender: "male" | "female";
  age: number;
  heightCm: number;
  weightKg: number;
  activity: ActivityLevel;
  goal: FitnessGoalType;
}

export interface BodyPhoto {
  id: string;
  date: string;
  weightKg?: number;
  note?: string;
  imageDataUrl: string;
  createdAt: number;
}

// ---------------- QUICK TOOLS ----------------
export interface QrCard {
  id: string;
  label: string;
  mode: "vietqr" | "image";
  bankId?: string;
  accountNo?: string;
  accountName?: string;
  imageDataUrl?: string;
}

export type ShoppingCategory = "protein" | "veggie" | "carb" | "other";

export interface ShoppingItem {
  id: string;
  name: string;
  category: ShoppingCategory;
  checked: boolean;
}

export const VIETQR_BANKS = [
  { id: "VCB", name: "Vietcombank" },
  { id: "TCB", name: "Techcombank" },
  { id: "MB", name: "MB Bank" },
  { id: "ACB", name: "ACB" },
  { id: "BIDV", name: "BIDV" },
  { id: "ICB", name: "VietinBank" },
  { id: "TPB", name: "TPBank" },
  { id: "VPB", name: "VPBank" },
  { id: "VIB", name: "VIB" },
  { id: "MSB", name: "MSB" },
  { id: "OCB", name: "OCB" },
  { id: "SHB", name: "SHB" },
];

export const SHOPPING_CATEGORY_META: Record<
  ShoppingCategory,
  { label: string; emoji: string; badgeClass: string }
> = {
  protein: {
    label: "Đạm / Protein",
    emoji: "🍗",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  veggie: {
    label: "Rau củ & Trái cây",
    emoji: "🥦",
    badgeClass: "bg-lime-500/15 text-lime-300 border-lime-500/30",
  },
  carb: {
    label: "Tinh bột",
    emoji: "🍚",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  other: {
    label: "Gia vị / Khác",
    emoji: "🛒",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
};

// ---------------- WORK & TEACHING ----------------
export interface Student {
  id: string;
  name: string;
  subject?: string;
  feePerSession: number;
  color: string;
  note?: string;
  paidMonths: Record<string, boolean>; // key: YYYY-MM
  createdAt: number;
}

export interface TeachingSession {
  studentId: string;
  sessions: number;
  feeOverride?: number;
  note?: string;
}

export interface WorkDayRecord {
  date: string; // YYYY-MM-DD
  worked: boolean;
  workValue: number; // 0 | 0.5 | 1
  workNote?: string;
  teaching: TeachingSession[];
}

export type WorkCycleMode = "calendar_month" | "cutoff_day" | "custom_range";

export interface WorkConfig {
  dailyWage: number; // VND per 1 full workday
  cycleMode?: WorkCycleMode;
  cutoffDay?: number; // 1..31, e.g. 25 => (prev month 26) .. (this month 25)
  customStartDate?: string; // YYYY-MM-DD
  customEndDate?: string; // YYYY-MM-DD
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString("vi-VN")}đ`;
}
