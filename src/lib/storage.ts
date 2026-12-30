import {
  AppSettings,
  ChatMessage,
  DailyLog,
  WorkoutTemplate,
} from "@/types/fitness";
import {
  BodyPhoto,
  BodyProfile,
  FinanceConfig,
  HabitItem,
  NoteItem,
  PomodoroStats,
  QrCard,
  ShoppingItem,
  Student,
  TodoItem,
  Transaction,
  WorkConfig,
  WorkDayRecord,
} from "@/types/hub";
import {
  createEmptyDailyLog,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
} from "@/lib/seedData";
import { getTodayKey, makeId } from "@/lib/date";

const DB_NAME = "selfwev_db";
const DB_VERSION = 3;

const STORE_LOGS = "dailyLogs";
const STORE_TEMPLATES = "templates";
const STORE_META = "meta";
const STORE_TRANSACTIONS = "transactions";
const STORE_HABITS = "habits";
const STORE_TODOS = "todos";
const STORE_NOTES = "notes";
const STORE_BODY_PHOTOS = "bodyPhotos";
const STORE_STUDENTS = "students";
const STORE_WORK_DAYS = "workDays";

const DEFAULT_FINANCE_CONFIG: FinanceConfig = {
  monthlyBudget: 8000000,
};

const DEFAULT_BODY_PROFILE: BodyProfile = {
  gender: "male",
  age: 24,
  heightCm: 172,
  weightKg: 70,
  activity: "moderate",
  goal: "maintain",
};

const DEFAULT_HABITS: HabitItem[] = [
  {
    id: "habit_creatine",
    title: "Uống Creatine 5g",
    emoji: "💊",
    color: "#10b981",
    completedDates: [],
    createdAt: Date.now() - 4000,
  },
  {
    id: "habit_sleep",
    title: "Ngủ trước 23h",
    emoji: "😴",
    color: "#8b5cf6",
    completedDates: [],
    createdAt: Date.now() - 3000,
  },
  {
    id: "habit_read",
    title: "Đọc sách 15 phút",
    emoji: "📚",
    color: "#06b6d4",
    completedDates: [],
    createdAt: Date.now() - 2000,
  },
  {
    id: "habit_nosugar",
    title: "Không nước ngọt / trà sữa",
    emoji: "🚫",
    color: "#f59e0b",
    completedDates: [],
    createdAt: Date.now() - 1000,
  },
];

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof indexedDB !== "undefined";
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isBrowser()) {
      reject(new Error("IndexedDB không khả dụng trên server."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        db.createObjectStore(STORE_LOGS, { keyPath: "date" });
      }
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
        db.createObjectStore(STORE_TRANSACTIONS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_HABITS)) {
        db.createObjectStore(STORE_HABITS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_TODOS)) {
        db.createObjectStore(STORE_TODOS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_BODY_PHOTOS)) {
        db.createObjectStore(STORE_BODY_PHOTOS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_STUDENTS)) {
        db.createObjectStore(STORE_STUDENTS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_WORK_DAYS)) {
        db.createObjectStore(STORE_WORK_DAYS, { keyPath: "date" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Lỗi mở IndexedDB."));
  });
}

async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await idbGet<{ key: string; value: T }>(STORE_META, key);
  return row?.value ?? fallback;
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  await idbPut(STORE_META, { key, value });
}

// Daily Logs
export async function getDailyLog(date: string): Promise<DailyLog> {
  const existing = await idbGet<DailyLog>(STORE_LOGS, date);
  return existing ?? createEmptyDailyLog(date);
}

export async function saveDailyLog(log: DailyLog): Promise<void> {
  await idbPut<DailyLog>(STORE_LOGS, log);
}

export async function getAllDailyLogs(): Promise<DailyLog[]> {
  const logs = await idbGetAll<DailyLog>(STORE_LOGS);
  return logs.sort((a, b) => a.date.localeCompare(b.date));
}

export async function clearAllLogs(): Promise<void> {
  await idbClear(STORE_LOGS);
}

// Templates
export async function getTemplates(): Promise<WorkoutTemplate[]> {
  const stored = await idbGetAll<WorkoutTemplate>(STORE_TEMPLATES);
  if (stored.length === 0) {
    for (const tpl of DEFAULT_TEMPLATES) {
      await idbPut(STORE_TEMPLATES, tpl);
    }
    return DEFAULT_TEMPLATES;
  }
  return stored;
}

export async function saveTemplate(tpl: WorkoutTemplate): Promise<void> {
  await idbPut<WorkoutTemplate>(STORE_TEMPLATES, tpl);
}

export async function deleteTemplate(id: string): Promise<void> {
  await idbDelete(STORE_TEMPLATES, id);
}

// Settings
export async function getSettings(): Promise<AppSettings> {
  const stored = await getMeta<Partial<AppSettings>>("settings", {});
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await setMeta("settings", settings);
}

// Chat history
export async function getChatHistory(): Promise<ChatMessage[]> {
  return getMeta<ChatMessage[]>("chatHistory", []);
}

export async function saveChatHistory(messages: ChatMessage[]): Promise<void> {
  await setMeta("chatHistory", messages.slice(-60));
}

// Finance
export async function getTransactions(): Promise<Transaction[]> {
  const items = await idbGetAll<Transaction>(STORE_TRANSACTIONS);
  return items.sort((a, b) =>
    a.date === b.date ? b.timestamp - a.timestamp : b.date.localeCompare(a.date)
  );
}

export async function saveTransaction(tx: Transaction): Promise<void> {
  await idbPut<Transaction>(STORE_TRANSACTIONS, tx);
}

export async function deleteTransaction(id: string): Promise<void> {
  await idbDelete(STORE_TRANSACTIONS, id);
}

export async function getFinanceConfig(): Promise<FinanceConfig> {
  return getMeta<FinanceConfig>("financeConfig", DEFAULT_FINANCE_CONFIG);
}

export async function saveFinanceConfig(config: FinanceConfig): Promise<void> {
  await setMeta("financeConfig", config);
}

// Habits & Pomodoro
export async function getHabits(): Promise<HabitItem[]> {
  const stored = await idbGetAll<HabitItem>(STORE_HABITS);
  const seededFlag = await getMeta<boolean>("habitsSeeded", false);
  if (stored.length === 0 && !seededFlag) {
    for (const h of DEFAULT_HABITS) {
      await idbPut(STORE_HABITS, h);
    }
    await setMeta("habitsSeeded", true);
    return DEFAULT_HABITS;
  }
  return stored.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveHabit(habit: HabitItem): Promise<void> {
  await setMeta("habitsSeeded", true);
  await idbPut<HabitItem>(STORE_HABITS, habit);
}

export async function deleteHabit(id: string): Promise<void> {
  await setMeta("habitsSeeded", true);
  await idbDelete(STORE_HABITS, id);
}

export async function getPomodoroStats(date: string = getTodayKey()): Promise<PomodoroStats> {
  const all = await getMeta<Record<string, PomodoroStats>>("pomodoroStats", {});
  return all[date] ?? { date, completedSessions: 0, totalFocusMinutes: 0 };
}

export async function savePomodoroStats(stats: PomodoroStats): Promise<void> {
  const all = await getMeta<Record<string, PomodoroStats>>("pomodoroStats", {});
  all[stats.date] = stats;
  await setMeta("pomodoroStats", all);
}

// Todos
export async function getTodos(): Promise<TodoItem[]> {
  const items = await idbGetAll<TodoItem>(STORE_TODOS);
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveTodo(todo: TodoItem): Promise<void> {
  await idbPut<TodoItem>(STORE_TODOS, todo);
}

export async function deleteTodo(id: string): Promise<void> {
  await idbDelete(STORE_TODOS, id);
}

// Notes
export async function getNotes(): Promise<NoteItem[]> {
  const items = await idbGetAll<NoteItem>(STORE_NOTES);
  return items.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveNote(note: NoteItem): Promise<void> {
  await idbPut<NoteItem>(STORE_NOTES, note);
}

export async function deleteNote(id: string): Promise<void> {
  await idbDelete(STORE_NOTES, id);
}

// Body Profile & Photos
export async function getBodyProfile(): Promise<BodyProfile> {
  const stored = await getMeta<Partial<BodyProfile>>("bodyProfile", {});
  return { ...DEFAULT_BODY_PROFILE, ...stored };
}

export async function saveBodyProfile(profile: BodyProfile): Promise<void> {
  await setMeta("bodyProfile", profile);
}

export async function getBodyPhotos(): Promise<BodyPhoto[]> {
  const items = await idbGetAll<BodyPhoto>(STORE_BODY_PHOTOS);
  return items.sort((a, b) =>
    a.date === b.date ? b.createdAt - a.createdAt : b.date.localeCompare(a.date)
  );
}

export async function saveBodyPhoto(photo: BodyPhoto): Promise<void> {
  await idbPut<BodyPhoto>(STORE_BODY_PHOTOS, photo);
}

export async function deleteBodyPhoto(id: string): Promise<void> {
  await idbDelete(STORE_BODY_PHOTOS, id);
}

// Quick Tools
export async function getQrCards(): Promise<QrCard[]> {
  return getMeta<QrCard[]>("qrCards", []);
}

export async function saveQrCards(cards: QrCard[]): Promise<void> {
  await setMeta("qrCards", cards);
}

export async function getShoppingItems(): Promise<ShoppingItem[]> {
  const stored = await getMeta<ShoppingItem[] | null>("shoppingItems", null);
  if (stored === null) {
    const starter: ShoppingItem[] = [
      { id: makeId("shop"), name: "Ức gà 1kg", category: "protein", checked: false },
      { id: makeId("shop"), name: "Trứng gà (1 vỉ)", category: "protein", checked: false },
      { id: makeId("shop"), name: "Bông cải xanh", category: "veggie", checked: false },
      { id: makeId("shop"), name: "Chuối chín", category: "veggie", checked: false },
      { id: makeId("shop"), name: "Yến mạch cán dẹt", category: "carb", checked: false },
    ];
    await setMeta("shoppingItems", starter);
    return starter;
  }
  return stored;
}

export async function saveShoppingItems(items: ShoppingItem[]): Promise<void> {
  await setMeta("shoppingItems", items);
}

// Work & Teaching
export async function getStudents(): Promise<Student[]> {
  const items = await idbGetAll<Student>(STORE_STUDENTS);
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveStudent(student: Student): Promise<void> {
  await idbPut<Student>(STORE_STUDENTS, student);
}

export async function deleteStudent(id: string): Promise<void> {
  await idbDelete(STORE_STUDENTS, id);
}

export async function getWorkDays(): Promise<WorkDayRecord[]> {
  const items = await idbGetAll<WorkDayRecord>(STORE_WORK_DAYS);
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveWorkDay(record: WorkDayRecord): Promise<void> {
  await idbPut<WorkDayRecord>(STORE_WORK_DAYS, record);
}

export async function getWorkConfig(): Promise<WorkConfig> {
  const stored = await getMeta<Partial<WorkConfig>>("workConfig", {});
  return {
    dailyWage: 0,
    cycleMode: "calendar_month",
    cutoffDay: 25,
    ...stored,
  };
}

export async function saveWorkConfig(config: WorkConfig): Promise<void> {
  await setMeta("workConfig", config);
}

// Backup / Restore (v3, backward-compatible with v1/v2)
export interface BackupPayload {
  version: number;
  exportedAt: string;
  settings: AppSettings;
  templates: WorkoutTemplate[];
  dailyLogs: DailyLog[];
  chatHistory: ChatMessage[];
  transactions?: Transaction[];
  financeConfig?: FinanceConfig;
  habits?: HabitItem[];
  pomodoroStats?: Record<string, PomodoroStats>;
  todos?: TodoItem[];
  notes?: NoteItem[];
  bodyProfile?: BodyProfile;
  bodyPhotos?: BodyPhoto[];
  qrCards?: QrCard[];
  shoppingItems?: ShoppingItem[];
  students?: Student[];
  workDays?: WorkDayRecord[];
  workConfig?: WorkConfig;
}

export async function exportAllData(): Promise<BackupPayload> {
  const [
    settings,
    templates,
    dailyLogs,
    chatHistory,
    transactions,
    financeConfig,
    habits,
    pomodoroStats,
    todos,
    notes,
    bodyProfile,
    bodyPhotos,
    qrCards,
    shoppingItems,
    students,
    workDays,
    workConfig,
  ] = await Promise.all([
    getSettings(),
    getTemplates(),
    getAllDailyLogs(),
    getChatHistory(),
    getTransactions(),
    getFinanceConfig(),
    getHabits(),
    getMeta<Record<string, PomodoroStats>>("pomodoroStats", {}),
    getTodos(),
    getNotes(),
    getBodyProfile(),
    getBodyPhotos(),
    getQrCards(),
    getShoppingItems(),
    getStudents(),
    getWorkDays(),
    getWorkConfig(),
  ]);
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    settings,
    templates,
    dailyLogs,
    chatHistory,
    transactions,
    financeConfig,
    habits,
    pomodoroStats,
    todos,
    notes,
    bodyProfile,
    bodyPhotos,
    qrCards,
    shoppingItems,
    students,
    workDays,
    workConfig,
  };
}

export async function importAllData(payload: Partial<BackupPayload>): Promise<void> {
  if (payload.settings) {
    await saveSettings({ ...DEFAULT_SETTINGS, ...payload.settings });
  }
  if (Array.isArray(payload.templates)) {
    await idbClear(STORE_TEMPLATES);
    for (const tpl of payload.templates) {
      if (tpl?.id && tpl?.name) await saveTemplate(tpl);
    }
  }
  if (Array.isArray(payload.dailyLogs)) {
    for (const log of payload.dailyLogs) {
      if (log?.date) await saveDailyLog(log);
    }
  }
  if (Array.isArray(payload.chatHistory)) {
    await saveChatHistory(payload.chatHistory);
  }
  if (Array.isArray(payload.transactions)) {
    await idbClear(STORE_TRANSACTIONS);
    for (const tx of payload.transactions) {
      if (tx?.id) await saveTransaction(tx);
    }
  }
  if (payload.financeConfig) {
    await saveFinanceConfig(payload.financeConfig);
  }
  if (Array.isArray(payload.habits)) {
    await idbClear(STORE_HABITS);
    await setMeta("habitsSeeded", true);
    for (const h of payload.habits) {
      if (h?.id) await saveHabit(h);
    }
  }
  if (payload.pomodoroStats) {
    await setMeta("pomodoroStats", payload.pomodoroStats);
  }
  if (Array.isArray(payload.todos)) {
    await idbClear(STORE_TODOS);
    for (const t of payload.todos) {
      if (t?.id) await saveTodo(t);
    }
  }
  if (Array.isArray(payload.notes)) {
    await idbClear(STORE_NOTES);
    for (const n of payload.notes) {
      if (n?.id) await saveNote(n);
    }
  }
  if (payload.bodyProfile) {
    await saveBodyProfile({ ...DEFAULT_BODY_PROFILE, ...payload.bodyProfile });
  }
  if (Array.isArray(payload.bodyPhotos)) {
    await idbClear(STORE_BODY_PHOTOS);
    for (const p of payload.bodyPhotos) {
      if (p?.id) await saveBodyPhoto(p);
    }
  }
  if (Array.isArray(payload.qrCards)) {
    await saveQrCards(payload.qrCards);
  }
  if (Array.isArray(payload.shoppingItems)) {
    await saveShoppingItems(payload.shoppingItems);
  }
  if (Array.isArray(payload.students)) {
    await idbClear(STORE_STUDENTS);
    for (const s of payload.students) {
      if (s?.id && s?.name) await saveStudent(s);
    }
  }
  if (Array.isArray(payload.workDays)) {
    await idbClear(STORE_WORK_DAYS);
    for (const w of payload.workDays) {
      if (w?.date) await saveWorkDay(w);
    }
  }
  if (payload.workConfig) {
    await saveWorkConfig(payload.workConfig);
  }
}
