"use client";

import { useMemo, useState } from "react";
import { BarChart3, Dumbbell, Flame, Sparkles, TrendingUp } from "lucide-react";
import { AppSettings, DailyLog } from "@/types/fitness";
import {
  formatShortDate,
  getRecentDateKeys,
  getWeekdayShort,
} from "@/lib/date";
import { BodyTrackerSection } from "@/components/fitness/BodyTrackerSection";

interface ProgressTabProps {
  selectedDate: string;
  currentLog: DailyLog;
  allLogs: DailyLog[];
  settings: AppSettings;
  onSelectDate: (dateKey: string) => void;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onApplyTargets: (next: AppSettings) => Promise<void>;
  onLoadDemoData: () => Promise<void>;
}

export function ProgressTab({
  selectedDate,
  currentLog,
  allLogs,
  settings,
  onSelectDate,
  onUpdateLog,
  onApplyTargets,
  onLoadDemoData,
}: ProgressTabProps) {
  const [subTab, setSubTab] = useState<"charts" | "body">("charts");
  const [range, setRange] = useState<7 | 14>(7);
  const [selectedTip, setSelectedTip] = useState<string | null>(null);
  const [chosenExercise, setChosenExercise] = useState<string>("");

  const logByDate = useMemo(() => {
    const map = new Map<string, DailyLog>();
    for (const l of allLogs) map.set(l.date, l);
    return map;
  }, [allLogs]);

  const dateStripKeys = useMemo(() => getRecentDateKeys(14), []);
  const chartDateKeys = useMemo(() => getRecentDateKeys(range), [range]);

  const calorieSeries = useMemo(() => {
    return chartDateKeys.map((date) => {
      const l = logByDate.get(date);
      const calories = l ? l.meals.reduce((s, m) => s + m.calories, 0) : 0;
      const protein = l ? l.meals.reduce((s, m) => s + m.protein, 0) : 0;
      return { date, calories, protein };
    });
  }, [chartDateKeys, logByDate]);

  const volumeSeries = useMemo(() => {
    return chartDateKeys.map((date) => {
      const l = logByDate.get(date);
      const volume = l
        ? l.workouts.reduce(
            (sum, ex) =>
              sum +
              ex.sets
                .filter((s) => s.completed)
                .reduce((vs, s) => vs + s.weight * s.reps, 0),
            0
          )
        : 0;
      return { date, volume: Math.round(volume) };
    });
  }, [chartDateKeys, logByDate]);

  const exerciseNames = useMemo(() => {
    const set = new Set<string>();
    for (const l of allLogs) {
      for (const ex of l.workouts) set.add(ex.name);
    }
    return Array.from(set).sort();
  }, [allLogs]);

  const activeExercise =
    chosenExercise && exerciseNames.includes(chosenExercise)
      ? chosenExercise
      : exerciseNames[0] ?? "";

  const exerciseHistory = useMemo(() => {
    if (!activeExercise) return [];
    const points: Array<{ date: string; maxWeight: number; volume: number }> = [];
    for (const l of allLogs) {
      const matches = l.workouts.filter((e) => e.name === activeExercise);
      if (matches.length === 0) continue;
      let maxWeight = 0;
      let volume = 0;
      for (const ex of matches) {
        for (const s of ex.sets) {
          if (!s.completed) continue;
          if (s.weight > maxWeight) maxWeight = s.weight;
          volume += s.weight * s.reps;
        }
      }
      if (volume > 0 || maxWeight > 0) {
        points.push({ date: l.date, maxWeight, volume: Math.round(volume) });
      }
    }
    return points.slice(-10);
  }, [allLogs, activeExercise]);

  const hasAnyData = allLogs.some((l) => l.meals.length > 0 || l.workouts.length > 0);

  const avgCal = useMemo(() => {
    const nonZero = calorieSeries.filter((p) => p.calories > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((s, p) => s + p.calories, 0) / nonZero.length);
  }, [calorieSeries]);

  const totalSessions = volumeSeries.filter((v) => v.volume > 0).length;

  const maxCal = Math.max(
    settings.calorieTarget * 1.15,
    ...calorieSeries.map((d) => d.calories),
    1000
  );
  const maxVol = Math.max(...volumeSeries.map((d) => d.volume), 1000);

  const activeCalTip = selectedTip
    ? calorieSeries.find((p) => p.date === selectedTip)
    : null;

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-tab toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("charts")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "charts" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
          }`}
        >
          📊 Biểu đồ tiến độ
        </button>
        <button
          onClick={() => setSubTab("body")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "body" ? "bg-cyan-400 text-slate-950" : "text-slate-400"
          }`}
        >
          ⚖️ Cơ thể & TDEE
        </button>
      </div>

      {subTab === "body" ? (
        <BodyTrackerSection
          currentLog={currentLog}
          allLogs={allLogs}
          settings={settings}
          onUpdateLog={onUpdateLog}
          onApplyTargets={onApplyTargets}
        />
      ) : (
        <>
          <section className="glass-card rounded-3xl p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Lịch sử 14 ngày gần nhất</h2>
              <span className="flex items-center gap-2 text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Ăn
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" /> Gym
                </span>
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {dateStripKeys.map((date) => {
                const l = logByDate.get(date);
                const hasFood = Boolean(l && l.meals.length > 0);
                const hasGym = Boolean(l && l.workouts.length > 0);
                const isSelected = date === selectedDate;
                const dayNum = date.slice(8);

                return (
                  <button
                    key={date}
                    onClick={() => onSelectDate(date)}
                    className={`flex w-11 shrink-0 flex-col items-center gap-1 rounded-2xl border py-2 transition active:scale-95 ${
                      isSelected
                        ? "border-emerald-400 bg-emerald-500/20 text-white"
                        : "border-white/8 bg-white/[0.03] text-slate-400"
                    }`}
                  >
                    <span className="text-[10px] font-medium">
                      {getWeekdayShort(date)}
                    </span>
                    <span className="text-xs font-bold tabular-nums">{dayNum}</span>
                    <div className="flex h-1.5 items-center gap-1">
                      {hasFood && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      )}
                      {hasGym && (
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {!hasAnyData && (
            <section className="rounded-3xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-cyan-300" />
              <p className="text-sm font-bold text-white">Chưa có dữ liệu lịch sử</p>
              <p className="mt-1 text-xs text-slate-300">
                Bạn có thể nạp nhanh dữ liệu mẫu 7 ngày để xem thử biểu đồ tiến độ.
              </p>
              <button
                onClick={onLoadDemoData}
                className="mt-3 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 active:scale-95"
              >
                Nạp dữ liệu mẫu 7 ngày
              </button>
            </section>
          )}

          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
              <BarChart3 className="h-4 w-4 text-emerald-400" />
              Biểu đồ xu hướng
            </div>
            <div className="flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5 text-[11px] font-semibold">
              <button
                onClick={() => setRange(7)}
                className={`rounded-lg px-3 py-1 transition ${
                  range === 7 ? "bg-emerald-500 text-slate-950" : "text-slate-400"
                }`}
              >
                7 ngày
              </button>
              <button
                onClick={() => setRange(14)}
                className={`rounded-lg px-3 py-1 transition ${
                  range === 14 ? "bg-emerald-500 text-slate-950" : "text-slate-400"
                }`}
              >
                14 ngày
              </button>
            </div>
          </div>

          <section className="glass-card rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Flame className="h-4 w-4 text-emerald-400" />
                  Calo nạp vào
                </p>
                <p className="text-[11px] text-slate-400">
                  TB: <span className="font-semibold text-emerald-300">{avgCal} kcal</span> • Mục tiêu: {settings.calorieTarget} kcal
                </p>
              </div>
              {activeCalTip && (
                <div className="rounded-xl bg-white/10 px-2.5 py-1 text-right text-[10px]">
                  <p className="text-slate-300">{formatShortDate(activeCalTip.date)}</p>
                  <p className="font-bold text-emerald-300">{activeCalTip.calories} kcal</p>
                </div>
              )}
            </div>

            <div className="relative h-40">
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-400/50"
                style={{
                  bottom: `${Math.min(95, (settings.calorieTarget / maxCal) * 100)}%`,
                }}
              >
                <span className="absolute -top-4 right-0 rounded bg-[#0d111a]/90 px-1 text-[9px] text-amber-300">
                  {settings.calorieTarget}
                </span>
              </div>

              <div className="flex h-full items-end gap-1.5 pt-4">
                {calorieSeries.map((point) => {
                  const hPct =
                    point.calories > 0 ? Math.max(4, (point.calories / maxCal) * 100) : 2;
                  const isOver = point.calories > settings.calorieTarget * 1.05;
                  const isTip = selectedTip === point.date;
                  return (
                    <button
                      key={point.date}
                      onClick={() => setSelectedTip(isTip ? null : point.date)}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    >
                      <div
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          point.calories === 0
                            ? "bg-white/8"
                            : isOver
                              ? "bg-gradient-to-t from-rose-600 to-amber-400"
                              : "bg-gradient-to-t from-emerald-600 to-cyan-400"
                        } ${isTip ? "ring-2 ring-white/70" : ""}`}
                        style={{ height: `${hPct}%` }}
                      />
                      <span className="text-[9px] tabular-nums text-slate-500">
                        {range === 7 ? getWeekdayShort(point.date) : point.date.slice(8)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="glass-card rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Dumbbell className="h-4 w-4 text-cyan-400" />
                  Khối lượng tập luyện (Volume)
                </p>
                <p className="text-[11px] text-slate-400">
                  {totalSessions} buổi tập trong {range} ngày qua
                </p>
              </div>
            </div>

            <div className="flex h-36 items-end gap-1.5 pt-2">
              {volumeSeries.map((point) => {
                const hPct =
                  point.volume > 0 ? Math.max(6, (point.volume / maxVol) * 100) : 2;
                return (
                  <div
                    key={point.date}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`${formatShortDate(point.date)}: ${point.volume} kg`}
                  >
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        point.volume > 0
                          ? "bg-gradient-to-t from-blue-600 to-cyan-300"
                          : "bg-white/8"
                      }`}
                      style={{ height: `${hPct}%` }}
                    />
                    <span className="text-[9px] tabular-nums text-slate-500">
                      {range === 7 ? getWeekdayShort(point.date) : point.date.slice(8)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {exerciseNames.length > 0 && (
            <section className="glass-card rounded-3xl p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <TrendingUp className="h-4 w-4 text-violet-400" />
                  Tiến bộ từng bài
                </p>
              </div>

              <select
                value={activeExercise}
                onChange={(e) => setChosenExercise(e.target.value)}
                className="mb-3 w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs font-medium text-white focus:border-violet-400/60 focus:outline-none"
              >
                {exerciseNames.map((name) => (
                  <option key={name} value={name} className="bg-[#0d111a]">
                    {name}
                  </option>
                ))}
              </select>

              <div className="space-y-1.5">
                {exerciseHistory.map((pt) => {
                  const bestEver = Math.max(...exerciseHistory.map((p) => p.maxWeight));
                  const isPR = pt.maxWeight === bestEver && bestEver > 0;
                  return (
                    <div
                      key={pt.date}
                      className="flex items-center justify-between rounded-xl border border-white/6 bg-white/[0.025] px-3 py-2 text-xs"
                    >
                      <span className="text-slate-400">{formatShortDate(pt.date)}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums text-white">
                          Max {pt.maxWeight} kg
                        </span>
                        <span className="text-[10px] tabular-nums text-slate-400">
                          ({pt.volume.toLocaleString("vi-VN")} kg vol)
                        </span>
                        {isPR && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                            PR
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
