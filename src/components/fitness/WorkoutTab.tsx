"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Check,
  Trash2,
  Search,
  X,
  Dumbbell,
  BookmarkPlus,
  Copy,
  StickyNote,
  TrendingUp,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Calculator,
} from "lucide-react";
import {
  DailyLog,
  MUSCLE_GROUP_META,
  MuscleGroup,
  WorkoutExercise,
  WorkoutTemplate,
} from "@/types/fitness";
import { EXERCISE_LIBRARY } from "@/lib/seedData";
import { makeId } from "@/lib/date";
import { playNotificationBeep } from "@/lib/sound";
import { GymCalculatorsSheet } from "@/components/fitness/GymCalculatorsSheet";

interface WorkoutTabProps {
  log: DailyLog;
  allLogs: DailyLog[];
  templates: WorkoutTemplate[];
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onSaveTemplate: (tpl: WorkoutTemplate) => Promise<void>;
}

const MUSCLE_FILTERS: Array<"all" | MuscleGroup> = [
  "all",
  "chest",
  "back",
  "legs",
  "shoulders",
  "arms",
  "core",
  "cardio",
];

const REST_PRESETS = [45, 60, 90, 120];

export function WorkoutTab({
  log,
  allLogs,
  templates,
  onUpdateLog,
  onSaveTemplate,
}: WorkoutTabProps) {
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [showCalcSheet, setShowCalcSheet] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<"all" | MuscleGroup>("all");
  const [customName, setCustomName] = useState("");
  const [customGroup, setCustomGroup] = useState<MuscleGroup>("chest");
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [savingTpl, setSavingTpl] = useState(false);

  // Rest Timer state
  const [restDuration, setRestDuration] = useState(90);
  const [restRemaining, setRestRemaining] = useState(90);
  const [restRunning, setRestRunning] = useState(false);
  const [autoRest, setAutoRest] = useState(true);
  const [restDoneBanner, setRestDoneBanner] = useState(false);

  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          setRestDoneBanner(true);
          playNotificationBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning]);

  function startRestTimer(duration: number = restDuration) {
    setRestDuration(duration);
    setRestRemaining(duration);
    setRestDoneBanner(false);
    setRestRunning(true);
  }

  function formatSec(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  const restPct =
    restDuration > 0 ? Math.min(100, Math.round((restRemaining / restDuration) * 100)) : 0;

  const completedSets = log.workouts.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalVolume = log.workouts.reduce(
    (sum, ex) =>
      sum +
      ex.sets
        .filter((s) => s.completed)
        .reduce((vs, s) => vs + s.weight * s.reps, 0),
    0
  );

  const previousBestMap = useMemo(() => {
    const map: Record<string, { weight: number; reps: number; date: string }> = {};
    for (const past of allLogs) {
      if (past.date >= log.date) continue;
      for (const ex of past.workouts) {
        const key = ex.name.toLowerCase();
        for (const s of ex.sets) {
          if (!s.completed) continue;
          const cur = map[key];
          if (!cur || s.weight > cur.weight || (s.weight === cur.weight && s.reps > cur.reps)) {
            map[key] = { weight: s.weight, reps: s.reps, date: past.date };
          }
        }
      }
    }
    return map;
  }, [allLogs, log.date]);

  const filteredLibrary = useMemo(() => {
    return EXERCISE_LIBRARY.filter((item) => {
      const matchGroup = selectedGroup === "all" || item.muscleGroup === selectedGroup;
      const matchQuery = item.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
      return matchGroup && matchQuery;
    });
  }, [selectedGroup, searchQuery]);

  function applyTemplate(tpl: WorkoutTemplate) {
    if (
      log.workouts.length > 0 &&
      !window.confirm(`Thêm ${tpl.exercises.length} bài từ mẫu "${tpl.name}" vào buổi tập hôm nay?`)
    ) {
      return;
    }
    const newExercises: WorkoutExercise[] = tpl.exercises.map((te) => {
      const prevBest = previousBestMap[te.name.toLowerCase()];
      const weight = prevBest?.weight ?? te.defaultWeight ?? 20;
      const reps = te.defaultReps;
      return {
        id: makeId("ex"),
        name: te.name,
        muscleGroup: te.muscleGroup,
        createdAt: Date.now(),
        sets: Array.from({ length: te.defaultSets }, () => ({
          id: makeId("set"),
          weight,
          reps,
          completed: false,
        })),
      };
    });
    onUpdateLog((prev) => ({
      ...prev,
      workouts: [...prev.workouts, ...newExercises],
    }));
  }

  async function handleSaveCurrentAsTemplate() {
    if (log.workouts.length === 0) return;
    const name = window.prompt("Đặt tên mẫu buổi tập (VD: Ngực & Tay sau):");
    if (!name?.trim()) return;
    setSavingTpl(true);
    try {
      await onSaveTemplate({
        id: makeId("tpl"),
        name: name.trim(),
        description: `${log.workouts.length} bài tập đã lưu`,
        tag: "Tự tạo",
        exercises: log.workouts.map((ex) => ({
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          defaultSets: Math.max(1, ex.sets.length),
          defaultReps: ex.sets[0]?.reps ?? 10,
          defaultWeight: ex.sets[0]?.weight ?? 0,
        })),
      });
    } finally {
      setSavingTpl(false);
    }
  }

  function addExercise(name: string, muscleGroup: MuscleGroup) {
    const prevBest = previousBestMap[name.toLowerCase()];
    const ex: WorkoutExercise = {
      id: makeId("ex"),
      name,
      muscleGroup,
      createdAt: Date.now(),
      sets: [
        { id: makeId("set"), weight: prevBest?.weight ?? 20, reps: prevBest?.reps ?? 10, completed: false },
        { id: makeId("set"), weight: prevBest?.weight ?? 20, reps: prevBest?.reps ?? 10, completed: false },
        { id: makeId("set"), weight: prevBest?.weight ?? 20, reps: prevBest?.reps ?? 10, completed: false },
      ],
    };
    onUpdateLog((prev) => ({
      ...prev,
      workouts: [...prev.workouts, ex],
    }));
    setShowAddSheet(false);
    setCustomName("");
    setSearchQuery("");
  }

  function removeExercise(exId: string) {
    onUpdateLog((prev) => ({
      ...prev,
      workouts: prev.workouts.filter((e) => e.id !== exId),
    }));
  }

  function updateSet(
    exId: string,
    setId: string,
    patch: Partial<{ weight: number; reps: number; completed: boolean }>
  ) {
    if (patch.completed === true && autoRest) {
      startRestTimer(restDuration);
    }
    onUpdateLog((prev) => ({
      ...prev,
      workouts: prev.workouts.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
            }
      ),
    }));
  }

  function addSet(exId: string) {
    onUpdateLog((prev) => ({
      ...prev,
      workouts: prev.workouts.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: makeId("set"),
              weight: last?.weight ?? 20,
              reps: last?.reps ?? 10,
              completed: false,
            },
          ],
        };
      }),
    }));
  }

  function removeSet(exId: string, setId: string) {
    onUpdateLog((prev) => ({
      ...prev,
      workouts: prev.workouts.map((ex) =>
        ex.id !== exId ? ex : { ...ex, sets: ex.sets.filter((s) => s.id !== setId) }
      ),
    }));
  }

  function updateNote(exId: string, notes: string) {
    onUpdateLog((prev) => ({
      ...prev,
      workouts: prev.workouts.map((ex) => (ex.id === exId ? { ...ex, notes } : ex)),
    }));
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Session Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="glass-card rounded-2xl p-3 text-center">
          <p className="text-[10px] font-medium text-slate-400">Bài tập</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-white">
            {log.workouts.length}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3 text-center">
          <p className="text-[10px] font-medium text-slate-400">Set hoàn thành</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-400">
            {completedSets}
          </p>
        </div>
        <div className="glass-card rounded-2xl p-3 text-center">
          <p className="text-[10px] font-medium text-slate-400">Tổng Volume</p>
          <p className="mt-0.5 text-lg font-extrabold tabular-nums text-cyan-300">
            {Math.round(totalVolume).toLocaleString("vi-VN")}
            <span className="ml-0.5 text-[10px] font-medium text-slate-400">kg</span>
          </p>
        </div>
      </div>

      {/* Rest Timer Bar */}
      <section
        className={`rounded-3xl border p-3.5 transition ${
          restDoneBanner
            ? "border-emerald-400/60 bg-emerald-500/15"
            : restRunning
              ? "border-cyan-500/40 bg-[#0d1926]"
              : "glass-card"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer
              className={`h-4 w-4 ${
                restDoneBanner
                  ? "text-emerald-300"
                  : restRunning
                    ? "text-cyan-300"
                    : "text-slate-400"
              }`}
            />
            <div>
              <p className="text-xs font-bold text-white">
                {restDoneBanner ? "Hết giờ nghỉ! Vào set mới 💪" : "Nghỉ giữa set"}
              </p>
              <button
                onClick={() => setAutoRest((v) => !v)}
                className="text-[10px] text-slate-400"
              >
                Tự đếm khi tick set:{" "}
                <strong className={autoRest ? "text-emerald-300" : "text-slate-500"}>
                  {autoRest ? "BẬT" : "TẮT"}
                </strong>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 font-mono text-xl font-extrabold tabular-nums text-white">
              {formatSec(restRemaining)}
            </span>
            <button
              onClick={() => {
                setRestDoneBanner(false);
                if (restRemaining === 0) setRestRemaining(restDuration);
                setRestRunning((v) => !v);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500 text-slate-950 active:scale-90"
              aria-label="Chạy hoặc tạm dừng"
            >
              {restRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              onClick={() => {
                setRestRunning(false);
                setRestDoneBanner(false);
                setRestRemaining(restDuration);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/8 text-slate-300 active:scale-90"
              aria-label="Đặt lại đồng hồ"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${restPct}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-1.5">
          <div className="flex gap-1.5">
            {REST_PRESETS.map((sec) => (
              <button
                key={sec}
                onClick={() => startRestTimer(sec)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  restDuration === sec
                    ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/40"
                    : "bg-white/5 text-slate-400"
                }`}
              >
                {sec}s
              </button>
            ))}
            <button
              onClick={() => {
                setRestDuration((d) => d + 15);
                setRestRemaining((r) => r + 15);
                setRestDoneBanner(false);
              }}
              className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold text-emerald-300"
            >
              +15s
            </button>
          </div>

          <button
            onClick={() => setShowCalcSheet(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold text-slate-200 active:scale-95"
          >
            <Calculator className="h-3 w-3 text-cyan-300" />
            Bánh tạ / 1RM
          </button>
        </div>
      </section>

      {/* Template Quick Picks */}
      <div>
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-semibold text-slate-300">Mẫu buổi tập nhanh</span>
          {log.workouts.length > 0 && (
            <button
              onClick={handleSaveCurrentAsTemplate}
              disabled={savingTpl}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Lưu buổi này
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {templates.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => applyTemplate(tpl)}
              className="shrink-0 rounded-2xl border border-white/10 bg-[#141923] px-3.5 py-2.5 text-left transition active:scale-95 hover:border-cyan-500/40"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">{tpl.name}</span>
                <span className="rounded-md bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-bold text-cyan-300">
                  {tpl.tag}
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-slate-400">
                {tpl.exercises.length} bài tập
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Exercise Cards */}
      <div className="space-y-3">
        {log.workouts.map((ex) => {
          const meta = MUSCLE_GROUP_META[ex.muscleGroup] ?? MUSCLE_GROUP_META.chest;
          const prevBest = previousBestMap[ex.name.toLowerCase()];
          const showNote = Boolean(expandedNotes[ex.id] || ex.notes);

          return (
            <section key={ex.id} className="glass-card rounded-3xl p-4">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span
                    className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <h3 className="mt-1.5 text-sm font-bold leading-snug text-white">
                    {ex.name}
                  </h3>
                  {prevBest && (
                    <p className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300/90">
                      <TrendingUp className="h-3 w-3" />
                      Kỷ lục cũ: {prevBest.weight} kg × {prevBest.reps} rep
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      setExpandedNotes((p) => ({ ...p, [ex.id]: !p[ex.id] }))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:text-cyan-300"
                    aria-label="Ghi chú bài tập"
                  >
                    <StickyNote className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => removeExercise(ex.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-slate-400 hover:text-rose-400"
                    aria-label="Xóa bài tập"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {showNote && (
                <input
                  type="text"
                  value={ex.notes ?? ""}
                  onChange={(e) => updateNote(ex.id, e.target.value)}
                  placeholder="Ghi chú cảm giác cơ, tempo, mức ghế..."
                  className="mb-3 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              )}

              <div className="mb-1.5 grid grid-cols-[34px_1fr_1fr_42px_28px] items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <span className="text-center">Set</span>
                <span className="text-center">Tạ (kg)</span>
                <span className="text-center">Rep</span>
                <span className="text-center">Xong</span>
                <span />
              </div>

              <div className="space-y-1.5">
                {ex.sets.map((set, idx) => (
                  <div
                    key={set.id}
                    className={`grid grid-cols-[34px_1fr_1fr_42px_28px] items-center gap-2 rounded-2xl border px-1.5 py-1.5 transition ${
                      set.completed
                        ? "border-emerald-500/30 bg-emerald-500/10"
                        : "border-white/6 bg-[#0a0e16]"
                    }`}
                  >
                    <span className="text-center text-xs font-bold tabular-nums text-slate-400">
                      {idx + 1}
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.5"
                      min="0"
                      value={set.weight}
                      onChange={(e) =>
                        updateSet(ex.id, set.id, {
                          weight: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-1.5 text-center text-sm font-bold tabular-nums text-white focus:border-cyan-400/60 focus:outline-none"
                    />
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={set.reps}
                      onChange={(e) =>
                        updateSet(ex.id, set.id, {
                          reps: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-1.5 text-center text-sm font-bold tabular-nums text-white focus:border-cyan-400/60 focus:outline-none"
                    />
                    <button
                      onClick={() =>
                        updateSet(ex.id, set.id, { completed: !set.completed })
                      }
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-90 ${
                        set.completed
                          ? "border-emerald-400 bg-emerald-500 text-slate-950"
                          : "border-white/15 bg-white/5 text-slate-500"
                      }`}
                      aria-label="Hoàn thành set"
                    >
                      <Check className="h-4 w-4 stroke-[3]" />
                    </button>
                    <button
                      onClick={() => removeSet(ex.id, set.id)}
                      className="flex h-7 w-7 items-center justify-center text-slate-600 hover:text-rose-400"
                      aria-label="Xóa set"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                onClick={() => addSet(ex.id)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/15 py-2 text-xs font-semibold text-slate-300 transition active:scale-[0.98] hover:border-cyan-400/40 hover:text-cyan-300"
              >
                <Copy className="h-3.5 w-3.5" />
                Thêm set (tự copy mức tạ & rep cuối)
              </button>
            </section>
          );
        })}

        {log.workouts.length === 0 && (
          <div className="glass-card rounded-3xl px-5 py-10 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cyan-400">
              <Dumbbell className="h-7 w-7" />
            </div>
            <h3 className="text-sm font-bold text-white">Chưa có bài tập nào hôm nay</h3>
            <p className="mt-1 text-xs text-slate-400">
              Chọn nhanh một mẫu <strong className="text-slate-200">Push / Pull / Legs</strong> phía trên hoặc bấm nút thêm bài tập lẻ bên dưới.
            </p>
          </div>
        )}
      </div>

      {/* Add Exercise Button */}
      <button
        onClick={() => setShowAddSheet(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition active:scale-[0.98]"
      >
        <Plus className="h-5 w-5 stroke-[2.5]" />
        Thêm bài tập
      </button>

      {/* Bottom Sheet: Add Exercise */}
      {showAddSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowAddSheet(false)} />
          <div className="relative z-10 flex max-h-[85dvh] w-full max-w-[430px] flex-col rounded-t-3xl border-t border-white/10 bg-[#0d111a] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <h2 className="text-base font-bold text-white">Chọn hoặc tạo bài tập</h2>
              <button
                onClick={() => setShowAddSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 px-4 pt-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <p className="mb-2 text-[11px] font-semibold text-slate-300">
                  Tạo bài tập riêng
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Tên bài tập..."
                    className="flex-1 rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
                  />
                  <select
                    value={customGroup}
                    onChange={(e) => setCustomGroup(e.target.value as MuscleGroup)}
                    className="rounded-xl border border-white/10 bg-[#080b12] px-2 py-2 text-xs text-white focus:outline-none"
                  >
                    {(Object.keys(MUSCLE_GROUP_META) as MuscleGroup[]).map((g) => (
                      <option key={g} value={g} className="bg-[#0d111a]">
                        {MUSCLE_GROUP_META[g].label}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => {
                      if (customName.trim()) addExercise(customName.trim(), customGroup);
                    }}
                    className="rounded-xl bg-emerald-500 px-3 text-xs font-bold text-slate-950 active:scale-95"
                  >
                    Thêm
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm trong thư viện bài tập..."
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {MUSCLE_FILTERS.map((f) => (
                  <button
                    key={f}
                    onClick={() => setSelectedGroup(f)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      selectedGroup === f
                        ? "bg-cyan-500 text-slate-950"
                        : "bg-white/5 text-slate-400 hover:text-white"
                    }`}
                  >
                    {f === "all" ? "Tất cả" : MUSCLE_GROUP_META[f].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto px-4 pb-6 safe-bottom no-scrollbar">
              {filteredLibrary.map((item) => {
                const meta = MUSCLE_GROUP_META[item.muscleGroup];
                return (
                  <button
                    key={item.name}
                    onClick={() => addExercise(item.name, item.muscleGroup)}
                    className="flex w-full items-center justify-between rounded-2xl border border-white/6 bg-white/[0.025] px-3.5 py-3 text-left transition active:scale-[0.99] hover:border-cyan-400/40"
                  >
                    <span className="pr-2 text-sm font-medium text-slate-100">
                      {item.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </button>
                );
              })}
              {filteredLibrary.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  Không tìm thấy bài tập phù hợp. Bạn có thể tạo bài tập riêng ở ô trên.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <GymCalculatorsSheet open={showCalcSheet} onClose={() => setShowCalcSheet(false)} />
    </div>
  );
}
