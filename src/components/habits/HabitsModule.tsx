"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Flame,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { HabitItem, PomodoroStats } from "@/types/hub";
import {
  deleteHabit,
  getHabits,
  getPomodoroStats,
  saveHabit,
  savePomodoroStats,
} from "@/lib/storage";
import {
  getRecentDateKeys,
  getTodayKey,
  getWeekdayShort,
  makeId,
  shiftDateKey,
} from "@/lib/date";
import { playNotificationBeep } from "@/lib/sound";

interface HabitsModuleProps {
  selectedDate: string;
}

const EMOJI_CHOICES = ["💊", "😴", "📚", "🚫", "🏃", "🧘", "💧", "🥗", "🇬🇧", "💻"];
const COLOR_CHOICES = ["#10b981", "#06b6d4", "#8b5cf6", "#f59e0b", "#f43f5e", "#3b82f6"];

type PomoMode = "focus" | "short" | "long";
const POMO_DURATIONS: Record<PomoMode, { label: string; minutes: number }> = {
  focus: { label: "Tập trung", minutes: 25 },
  short: { label: "Nghỉ ngắn", minutes: 5 },
  long: { label: "Nghỉ dài", minutes: 15 },
};

function computeCurrentStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  const today = getTodayKey();
  let cursor = set.has(today) ? today : shiftDateKey(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

function computeBestStreak(completedDates: string[]): number {
  const unique = Array.from(new Set(completedDates)).sort();
  let best = 0;
  let current = 0;
  let prev = "";
  for (const d of unique) {
    if (prev && shiftDateKey(prev, 1) === d) {
      current += 1;
    } else {
      current = 1;
    }
    if (current > best) best = current;
    prev = d;
  }
  return best;
}

export function HabitsModule({ selectedDate }: HabitsModuleProps) {
  const [subTab, setSubTab] = useState<"habits" | "pomodoro">("habits");
  const [habits, setHabits] = useState<HabitItem[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newEmoji, setNewEmoji] = useState("🏃");
  const [newColor, setNewColor] = useState("#10b981");

  // Pomodoro state
  const [pomoMode, setPomoMode] = useState<PomoMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusTask, setFocusTask] = useState("");
  const [pomoStats, setPomoStats] = useState<PomodoroStats>({
    date: getTodayKey(),
    completedSessions: 0,
    totalFocusMinutes: 0,
  });

  useEffect(() => {
    void (async () => {
      const [h, ps] = await Promise.all([getHabits(), getPomodoroStats(getTodayKey())]);
      setHabits(h);
      setPomoStats(ps);
    })();
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playNotificationBeep();
          if (pomoMode === "focus") {
            setPomoStats((st) => {
              const next: PomodoroStats = {
                date: getTodayKey(),
                completedSessions: st.completedSessions + 1,
                totalFocusMinutes: st.totalFocusMinutes + POMO_DURATIONS.focus.minutes,
              };
              void savePomodoroStats(next);
              return next;
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, pomoMode]);

  function switchPomoMode(mode: PomoMode) {
    setRunning(false);
    setPomoMode(mode);
    setSecondsLeft(POMO_DURATIONS[mode].minutes * 60);
  }

  async function toggleHabit(habit: HabitItem) {
    const exists = habit.completedDates.includes(selectedDate);
    const updated: HabitItem = {
      ...habit,
      completedDates: exists
        ? habit.completedDates.filter((d) => d !== selectedDate)
        : [...habit.completedDates, selectedDate],
    };
    await saveHabit(updated);
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated : h)));
  }

  async function handleAddHabit(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: HabitItem = {
      id: makeId("habit"),
      title: newTitle.trim(),
      emoji: newEmoji,
      color: newColor,
      completedDates: [],
      createdAt: Date.now(),
    };
    await saveHabit(item);
    setHabits((prev) => [...prev, item]);
    setNewTitle("");
    setShowAdd(false);
  }

  async function handleDeleteHabit(id: string) {
    if (!window.confirm("Xóa thói quen này?")) return;
    await deleteHabit(id);
    setHabits((prev) => prev.filter((h) => h.id !== id));
  }

  const last7Days = getRecentDateKeys(7, selectedDate);
  const doneTodayCount = habits.filter((h) => h.completedDates.includes(selectedDate)).length;

  const totalDuration = POMO_DURATIONS[pomoMode].minutes * 60;
  const ringR = 82;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC * (1 - secondsLeft / Math.max(1, totalDuration));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("habits")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "habits" ? "bg-violet-500 text-white" : "text-slate-400"
          }`}
        >
          🔥 Thói quen ({doneTodayCount}/{habits.length})
        </button>
        <button
          onClick={() => setSubTab("pomodoro")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "pomodoro" ? "bg-cyan-400 text-slate-950" : "text-slate-400"
          }`}
        >
          ⏱️ Pomodoro Focus
        </button>
      </div>

      {subTab === "habits" ? (
        <>
          <div className="space-y-3">
            {habits.map((h) => {
              const done = h.completedDates.includes(selectedDate);
              const streak = computeCurrentStreak(h.completedDates);
              const best = computeBestStreak(h.completedDates);
              return (
                <section
                  key={h.id}
                  className="glass-card rounded-3xl p-4"
                >
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => void toggleHabit(h)}
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-xl transition active:scale-90 ${
                        done
                          ? "border-emerald-400 bg-emerald-500/25 shadow-lg shadow-emerald-500/15"
                          : "border-white/10 bg-white/5"
                      }`}
                      style={done ? { borderColor: h.color } : undefined}
                      aria-label="Check thói quen"
                    >
                      {done ? <Check className="h-6 w-6 stroke-[3] text-white" /> : h.emoji}
                    </button>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-bold ${
                          done ? "text-emerald-200" : "text-white"
                        }`}
                      >
                        {h.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                          <Flame className="h-3 w-3" /> {streak} ngày
                        </span>
                        <span>Kỷ lục: {best}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => void handleDeleteHabit(h.id)}
                      className="p-1.5 text-slate-600 hover:text-rose-400"
                      aria-label="Xóa thói quen"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* 7-day mini strip */}
                  <div className="mt-3 grid grid-cols-7 gap-1.5">
                    {last7Days.map((d) => {
                      const ok = h.completedDates.includes(d);
                      return (
                        <div key={d} className="flex flex-col items-center gap-1">
                          <div
                            className={`h-5 w-full rounded-md border transition ${
                              ok
                                ? "border-transparent"
                                : "border-white/8 bg-white/[0.03]"
                            }`}
                            style={ok ? { backgroundColor: h.color } : undefined}
                          />
                          <span className="text-[9px] text-slate-500">
                            {getWeekdayShort(d)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          <button
            onClick={() => setShowAdd(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 py-3.5 text-sm font-bold text-white shadow-lg active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" />
            Thêm thói quen mới
          </button>
        </>
      ) : (
        <section className="glass-card flex flex-col items-center space-y-5 rounded-3xl p-5">
          <div className="grid w-full grid-cols-3 gap-1.5">
            {(Object.keys(POMO_DURATIONS) as PomoMode[]).map((m) => (
              <button
                key={m}
                onClick={() => switchPomoMode(m)}
                className={`rounded-xl py-2 text-[11px] font-bold transition ${
                  pomoMode === m
                    ? "bg-cyan-400 text-slate-950"
                    : "bg-white/5 text-slate-400"
                }`}
              >
                {POMO_DURATIONS[m].label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={focusTask}
            onChange={(e) => setFocusTask(e.target.value)}
            placeholder="Bạn đang tập trung làm việc gì?"
            className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-center text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
          />

          <div className="relative h-52 w-52">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
              <defs>
                <linearGradient id="pomoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={pomoMode === "focus" ? "#8b5cf6" : "#10b981"} />
                  <stop offset="100%" stopColor="#06b6d4" />
                </linearGradient>
              </defs>
              <circle
                cx="100"
                cy="100"
                r={ringR}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="12"
              />
              <circle
                cx="100"
                cy="100"
                r={ringR}
                fill="none"
                stroke="url(#pomoGrad)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-4xl font-extrabold tabular-nums text-white">
                {mm}:{ss}
              </span>
              <span className="mt-1 text-xs text-cyan-300">
                {POMO_DURATIONS[pomoMode].label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (secondsLeft === 0) setSecondsLeft(totalDuration);
                setRunning((v) => !v);
              }}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-violet-500 px-8 py-3 text-sm font-extrabold text-slate-950 shadow-lg active:scale-95"
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? "Tạm dừng" : "Bắt đầu"}
            </button>
            <button
              onClick={() => {
                setRunning(false);
                setSecondsLeft(totalDuration);
              }}
              className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-300 active:scale-95"
              aria-label="Reset"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5 border-t border-white/8 pt-4 text-center">
            <div className="rounded-2xl bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">Phiên hoàn thành hôm nay</p>
              <p className="mt-0.5 text-lg font-extrabold text-violet-300">
                {pomoStats.completedSessions}
              </p>
            </div>
            <div className="rounded-2xl bg-white/[0.03] p-3">
              <p className="text-[10px] text-slate-400">Tổng phút tập trung</p>
              <p className="mt-0.5 text-lg font-extrabold text-cyan-300">
                {pomoStats.totalFocusMinutes}p
              </p>
            </div>
          </div>
        </section>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowAdd(false)} />
          <form
            onSubmit={handleAddHabit}
            className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Tạo thói quen mới</h2>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tên thói quen (VD: Chạy bộ 2km, Học tiếng Anh...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />

            <div>
              <p className="mb-1.5 text-xs text-slate-400">Chọn biểu tượng</p>
              <div className="flex flex-wrap gap-2">
                {EMOJI_CHOICES.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewEmoji(em)}
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg ${
                      newEmoji === em
                        ? "border-violet-400 bg-violet-500/20"
                        : "border-white/10 bg-white/5"
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs text-slate-400">Chọn màu sắc</p>
              <div className="flex gap-2.5">
                {COLOR_CHOICES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewColor(c)}
                    className={`h-8 w-8 rounded-full border-2 ${
                      newColor === c ? "scale-110 border-white" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 py-3.5 text-sm font-bold text-white active:scale-[0.98]"
            >
              Thêm thói quen
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
