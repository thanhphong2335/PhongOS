"use client";

import { useState } from "react";
import {
  Camera,
  Dumbbell,
  Plus,
  UtensilsCrossed,
  Droplets,
  Check,
  Trash2,
  ChevronRight,
  Flame,
  Target,
} from "lucide-react";
import { AppSettings, DailyLog, TabKey } from "@/types/fitness";
import { makeId } from "@/lib/date";

interface TodayTabProps {
  log: DailyLog;
  settings: AppSettings;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onNavigateTab: (tab: TabKey) => void;
}

export function TodayTab({
  log,
  settings,
  onUpdateLog,
  onNavigateTab,
}: TodayTabProps) {
  const [newGoal, setNewGoal] = useState("");

  const consumedCalories = log.meals.reduce((s, m) => s + m.calories, 0);
  const consumedProtein = log.meals.reduce((s, m) => s + m.protein, 0);
  const consumedCarbs = log.meals.reduce((s, m) => s + m.carbs, 0);
  const consumedFat = log.meals.reduce((s, m) => s + m.fat, 0);

  const remainingCalories = Math.max(0, settings.calorieTarget - consumedCalories);
  const overCalories = Math.max(0, consumedCalories - settings.calorieTarget);
  const calRatio = Math.min(1, consumedCalories / Math.max(1, settings.calorieTarget));

  const ringRadius = 60;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - calRatio);

  const completedSets = log.workouts.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSets = log.workouts.reduce((sum, ex) => sum + ex.sets.length, 0);
  const totalVolume = log.workouts.reduce(
    (sum, ex) =>
      sum +
      ex.sets
        .filter((s) => s.completed)
        .reduce((vs, s) => vs + s.weight * s.reps, 0),
    0
  );

  const completedGoals = log.goals.filter((g) => g.completed).length;
  const goalPct =
    log.goals.length > 0 ? Math.round((completedGoals / log.goals.length) * 100) : 0;

  const waterPct = Math.min(100, Math.round((log.waterMl / Math.max(1, settings.waterTargetMl)) * 100));

  function handleAddGoal(e: React.FormEvent) {
    e.preventDefault();
    const title = newGoal.trim();
    if (!title) return;
    onUpdateLog((prev) => ({
      ...prev,
      goals: [...prev.goals, { id: makeId("goal"), title, completed: false }],
    }));
    setNewGoal("");
  }

  function toggleGoal(id: string) {
    onUpdateLog((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === id ? { ...g, completed: !g.completed } : g
      ),
    }));
  }

  function deleteGoal(id: string) {
    onUpdateLog((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }

  function adjustWater(delta: number) {
    onUpdateLog((prev) => ({
      ...prev,
      waterMl: Math.max(0, prev.waterMl + delta),
    }));
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Greeting */}
      <div className="flex items-center justify-between px-1">
        <div>
          <p className="text-xs font-medium text-slate-400">Xin chào, {settings.userName}</p>
          <h1 className="text-xl font-extrabold tracking-tight text-white">
            Tổng quan hôm nay
          </h1>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          <Flame className="h-3.5 w-3.5" />
          {Math.round(calRatio * 100)}% mục tiêu
        </div>
      </div>

      {/* Quick Action Row */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          onClick={() => onNavigateTab("food")}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-emerald-500/20 to-emerald-500/5 py-3 text-emerald-300 transition active:scale-95"
        >
          <Camera className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Quét món AI</span>
        </button>
        <button
          onClick={() => onNavigateTab("workout")}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-cyan-500/15 to-cyan-500/5 py-3 text-cyan-300 transition active:scale-95"
        >
          <Dumbbell className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Ghi bài tập</span>
        </button>
        <button
          onClick={() => onNavigateTab("coach")}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-violet-500/25 bg-gradient-to-b from-violet-500/15 to-violet-500/5 py-3 text-violet-300 transition active:scale-95"
        >
          <UtensilsCrossed className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Hỏi AI Coach</span>
        </button>
      </div>

      {/* Calories & Macro Card */}
      <section className="glass-card rounded-3xl p-4">
        <div className="flex items-center gap-4">
          {/* SVG Ring */}
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
              <defs>
                <linearGradient id="calRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={overCalories > 0 ? "#f43f5e" : "#10b981"} />
                  <stop offset="100%" stopColor={overCalories > 0 ? "#fb923c" : "#06b6d4"} />
                </linearGradient>
              </defs>
              <circle
                cx="72"
                cy="72"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="12"
              />
              <circle
                cx="72"
                cy="72"
                r={ringRadius}
                fill="none"
                stroke="url(#calRingGrad)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-2xl font-extrabold tabular-nums text-white">
                {consumedCalories}
              </span>
              <span className="text-[10px] font-medium text-slate-400">
                / {settings.calorieTarget} kcal
              </span>
              <span
                className={`mt-0.5 text-[10px] font-semibold ${
                  overCalories > 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {overCalories > 0
                  ? `Vượt ${overCalories}`
                  : `Còn ${remainingCalories}`}
              </span>
            </div>
          </div>

          {/* Macro bars */}
          <div className="flex-1 space-y-3">
            <MacroBar
              label="Protein"
              value={consumedProtein}
              target={settings.proteinTarget}
              colorClass="from-emerald-500 to-emerald-300"
              textClass="text-emerald-300"
            />
            <MacroBar
              label="Carbs"
              value={consumedCarbs}
              target={settings.carbsTarget}
              colorClass="from-sky-500 to-cyan-300"
              textClass="text-sky-300"
            />
            <MacroBar
              label="Fat"
              value={consumedFat}
              target={settings.fatTarget}
              colorClass="from-amber-500 to-yellow-300"
              textClass="text-amber-300"
            />
          </div>
        </div>
      </section>

      {/* Workout Summary Card */}
      <button
        onClick={() => onNavigateTab("workout")}
        className="glass-card flex w-full items-center justify-between rounded-3xl p-4 text-left transition active:scale-[0.99]"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/15 text-cyan-300">
            <Dumbbell className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400">Lịch tập gym hôm nay</p>
            <p className="text-base font-bold text-white">
              {log.workouts.length > 0
                ? `${log.workouts.length} bài tập • ${completedSets}/${totalSets} set`
                : "Chưa ghi bài tập nào"}
            </p>
            <p className="text-[11px] text-cyan-300">
              {totalVolume > 0
                ? `Tổng volume: ${Math.round(totalVolume).toLocaleString("vi-VN")} kg`
                : "Nhấn để chọn giáo án Push / Pull / Legs"}
            </p>
          </div>
        </div>
        <ChevronRight className="h-5 w-5 text-slate-500" />
      </button>

      {/* Hydration Card */}
      <section className="glass-card rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-4 w-4 text-cyan-400" />
            <span className="text-sm font-bold text-white">Lượng nước uống</span>
          </div>
          <span className="text-xs font-semibold tabular-nums text-cyan-300">
            {log.waterMl} / {settings.waterTargetMl} ml ({waterPct}%)
          </span>
        </div>
        <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all duration-300"
            style={{ width: `${waterPct}%` }}
          />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            onClick={() => adjustWater(-250)}
            className="rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-slate-300 transition active:scale-95"
          >
            -250 ml
          </button>
          <button
            onClick={() => adjustWater(250)}
            className="rounded-xl border border-cyan-500/30 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 transition active:scale-95"
          >
            +250 ml
          </button>
          <button
            onClick={() => adjustWater(500)}
            className="rounded-xl border border-blue-500/30 bg-blue-500/15 py-2 text-xs font-semibold text-blue-200 transition active:scale-95"
          >
            +500 ml
          </button>
        </div>
      </section>

      {/* Daily Goals Checklist */}
      <section className="glass-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white">Mục tiêu hôm nay</h2>
          </div>
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            {completedGoals}/{log.goals.length} ({goalPct}%)
          </span>
        </div>

        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        <div className="space-y-2">
          {log.goals.map((goal) => (
            <div
              key={goal.id}
              className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition ${
                goal.completed
                  ? "border-emerald-500/25 bg-emerald-500/10"
                  : "border-white/8 bg-white/[0.025]"
              }`}
            >
              <button
                onClick={() => toggleGoal(goal.id)}
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition active:scale-90 ${
                  goal.completed
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : "border-white/20 bg-white/5 text-transparent"
                }`}
                aria-label="Đánh dấu hoàn thành"
              >
                <Check className="h-3.5 w-3.5 stroke-[3]" />
              </button>
              <span
                onClick={() => toggleGoal(goal.id)}
                className={`flex-1 cursor-pointer text-sm ${
                  goal.completed ? "text-slate-400 line-through" : "text-slate-100"
                }`}
              >
                {goal.title}
              </span>
              <button
                onClick={() => deleteGoal(goal.id)}
                className="p-1 text-slate-500 transition hover:text-rose-400"
                aria-label="Xóa mục tiêu"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {log.goals.length === 0 && (
            <p className="py-2 text-center text-xs text-slate-500">
              Chưa có mục tiêu nào cho ngày này. Thêm mục tiêu bên dưới!
            </p>
          )}
        </div>

        <form onSubmit={handleAddGoal} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newGoal}
            onChange={(e) => setNewGoal(e.target.value)}
            placeholder="Thêm mục tiêu mới (VD: Ngủ trước 23h)..."
            className="flex-1 rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
          />
          <button
            type="submit"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition active:scale-95"
            aria-label="Thêm mục tiêu"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>
      </section>
    </div>
  );
}

function MacroBar({
  label,
  value,
  target,
  colorClass,
  textClass,
}: {
  label: string;
  value: number;
  target: number;
  colorClass: string;
  textClass: string;
}) {
  const pct = Math.min(100, Math.round((value / Math.max(1, target)) * 100));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className={`font-semibold ${textClass}`}>{label}</span>
        <span className="tabular-nums text-slate-300">
          {value}
          <span className="text-slate-500">/{target}g</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/8">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${colorClass} transition-all duration-500`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
