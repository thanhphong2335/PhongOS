"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  TrendingDown,
  Wallet,
} from "lucide-react";
import { AppSettings } from "@/types/fitness";
import { formatVnd, WorkConfig } from "@/types/hub";
import {
  getStudents,
  getTransactions,
  getWorkConfig,
  getWorkDays,
} from "@/lib/storage";
import { formatShortDate, getTodayKey, shiftDateKey } from "@/lib/date";
import { WorkModule } from "@/components/work/WorkModule";
import { FinanceModule } from "@/components/finance/FinanceModule";

interface FinanceHubModuleProps {
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onOpenSettings: () => void;
}

function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthLastDay(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function clampDateInMonth(year: number, month1Based: number, day: number): string {
  const maxDay = getMonthLastDay(year, month1Based);
  const clamped = Math.min(maxDay, Math.max(1, Math.round(day)));
  return `${year}-${String(month1Based).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

function resolveWorkPeriod(monthKey: string, config: WorkConfig) {
  const [y, m] = monthKey.split("-").map(Number);
  const year = y || new Date().getFullYear();
  const month = m || new Date().getMonth() + 1;
  const mode = config.cycleMode ?? "calendar_month";

  let startDate = clampDateInMonth(year, month, 1);
  let endDate = clampDateInMonth(year, month, getMonthLastDay(year, month));

  if (mode === "cutoff_day") {
    const cutoff = Math.min(31, Math.max(1, Math.round(config.cutoffDay ?? 25)));
    const prevDate = new Date(year, month - 2, 1);
    const prevCutoff = clampDateInMonth(
      prevDate.getFullYear(),
      prevDate.getMonth() + 1,
      cutoff
    );
    startDate = shiftDateKey(prevCutoff, 1);
    endDate = clampDateInMonth(year, month, cutoff);
  } else if (
    mode === "custom_range" &&
    config.customStartDate &&
    config.customEndDate
  ) {
    startDate = config.customStartDate;
    endDate = config.customEndDate;
    if (startDate > endDate) {
      const tmp = startDate;
      startDate = endDate;
      endDate = tmp;
    }
  }

  return {
    startDate,
    endDate,
    shortLabel: `${formatShortDate(startDate)} – ${formatShortDate(endDate)}`,
  };
}

interface CombinedSummary {
  totalWorkDays: number;
  workIncome: number;
  workPeriodLabel: string;
  totalTeachingSessions: number;
  totalTuition: number;
  paidTuition: number;
  monthExpense: number;
  otherIncome: number;
  expectedTotalIncome: number;
  projectedBalance: number;
}

export function FinanceHubModule({
  settings,
  serverKeyConfigured,
  onOpenSettings,
}: FinanceHubModuleProps) {
  const todayKey = getTodayKey();
  const [monthKey, setMonthKey] = useState(() => getMonthKey(todayKey));
  const [subTab, setSubTab] = useState<"work" | "expense">("work");
  const [summary, setSummary] = useState<CombinedSummary>({
    totalWorkDays: 0,
    workIncome: 0,
    workPeriodLabel: "",
    totalTeachingSessions: 0,
    totalTuition: 0,
    paidTuition: 0,
    monthExpense: 0,
    otherIncome: 0,
    expectedTotalIncome: 0,
    projectedBalance: 0,
  });

  const refreshSummary = useCallback(async () => {
    const [students, workDays, workConfig, transactions] = await Promise.all([
      getStudents(),
      getWorkDays(),
      getWorkConfig(),
      getTransactions(),
    ]);

    const period = resolveWorkPeriod(monthKey, workConfig);
    const studentMap = new Map(students.map((s) => [s.id, s]));

    let totalWorkDays = 0;
    let totalTeachingSessions = 0;
    let totalTuition = 0;
    const perStudentFee: Record<string, number> = {};

    for (const rec of workDays) {
      if (rec.worked && rec.date >= period.startDate && rec.date <= period.endDate) {
        totalWorkDays += rec.workValue || 1;
      }
      if (getMonthKey(rec.date) === monthKey) {
        for (const sess of rec.teaching) {
          const st = studentMap.get(sess.studentId);
          if (!st || sess.sessions <= 0) continue;
          const fee = Math.round(sess.sessions * (sess.feeOverride ?? st.feePerSession));
          totalTeachingSessions += sess.sessions;
          totalTuition += fee;
          perStudentFee[st.id] = (perStudentFee[st.id] ?? 0) + fee;
        }
      }
    }

    let paidTuition = 0;
    for (const s of students) {
      if (s.paidMonths?.[monthKey]) {
        paidTuition += perStudentFee[s.id] ?? 0;
      }
    }

    let monthExpense = 0;
    let otherIncome = 0;
    for (const tx of transactions) {
      if (getMonthKey(tx.date) !== monthKey) continue;
      if (tx.type === "expense") monthExpense += tx.amount;
      else otherIncome += tx.amount;
    }

    const roundedDays = Math.round(totalWorkDays * 10) / 10;
    const workIncome = Math.round(roundedDays * (workConfig.dailyWage || 0));
    const expectedTotalIncome = workIncome + totalTuition + otherIncome;

    setSummary({
      totalWorkDays: roundedDays,
      workIncome,
      workPeriodLabel: period.shortLabel,
      totalTeachingSessions: Math.round(totalTeachingSessions * 10) / 10,
      totalTuition,
      paidTuition,
      monthExpense,
      otherIncome,
      expectedTotalIncome,
      projectedBalance: expectedTotalIncome - monthExpense,
    });
  }, [monthKey]);

  useEffect(() => {
    void refreshSummary();
  }, [refreshSummary]);

  const [yStr, mStr] = monthKey.split("-");
  const paidPct =
    summary.totalTuition > 0
      ? Math.min(100, Math.round((summary.paidTuition / summary.totalTuition) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {/* Shared Month Navigator */}
      <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
        <button
          onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 transition active:scale-90 hover:bg-white/5"
          aria-label="Tháng trước"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          onClick={() => setMonthKey(getMonthKey(todayKey))}
          className="text-xs font-bold text-white"
        >
          Tháng {mStr}/{yStr}
        </button>
        <button
          onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
          className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 transition active:scale-90 hover:bg-white/5"
          aria-label="Tháng sau"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Hero Summary Card — Thu nhập dự kiến nổi bật nhất */}
      <section className="glass-card space-y-3 rounded-3xl p-4">
        <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/18 via-cyan-500/10 to-indigo-500/15 px-4 py-3.5 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
            Thu nhập dự kiến • T{mStr}/{yStr}
          </p>
          <p className="mt-1 bg-gradient-to-r from-emerald-300 via-cyan-200 to-sky-300 bg-clip-text text-[32px] font-extrabold leading-tight tabular-nums text-transparent">
            {formatVnd(summary.expectedTotalIncome)}
          </p>
          {summary.monthExpense > 0 && (
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-black/30 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200">
              Còn dư dự kiến:{" "}
              <strong
                className={
                  summary.projectedBalance >= 0 ? "text-emerald-300" : "text-rose-400"
                }
              >
                {formatVnd(summary.projectedBalance)}
              </strong>
            </p>
          )}
        </div>

        {/* Compact 3-way breakdown */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-indigo-500/10 px-1.5 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-indigo-300">
              <Briefcase className="h-3 w-3" /> {summary.totalWorkDays} công
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold tabular-nums text-white">
              {formatVnd(summary.workIncome)}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-500/10 px-1.5 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-emerald-300">
              <GraduationCap className="h-3 w-3" /> {summary.totalTeachingSessions} buổi
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold tabular-nums text-white">
              {formatVnd(summary.totalTuition)}
            </p>
          </div>
          <div className="rounded-2xl bg-rose-500/10 px-1.5 py-2">
            <p className="flex items-center justify-center gap-1 text-[10px] text-rose-300">
              <TrendingDown className="h-3 w-3" /> Đã chi
            </p>
            <p className="mt-0.5 truncate text-xs font-extrabold tabular-nums text-rose-200">
              {formatVnd(summary.monthExpense)}
            </p>
          </div>
        </div>

        {/* Shrunk Học phí đã thu micro-line */}
        <div className="space-y-1 border-t border-white/[0.06] pt-2">
          <div className="flex items-center justify-between text-[10px] text-slate-400">
            <span>
              Học phí đã thu: {formatVnd(summary.paidTuition)} /{" "}
              {formatVnd(summary.totalTuition)}
            </span>
            <span className="tabular-nums">{paidPct}%</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-white/8">
            <div
              className="h-full rounded-full bg-emerald-400/75 transition-all duration-300"
              style={{ width: `${paidPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Unified Sub-tab Switcher */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("work")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            subTab === "work"
              ? "bg-indigo-500 text-white shadow-md shadow-indigo-500/20"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          Làm & Dạy
        </button>
        <button
          onClick={() => setSubTab("expense")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            subTab === "expense"
              ? "bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          Chi tiêu AI
        </button>
      </div>

      {/* Active Sub-module */}
      {subTab === "work" ? (
        <WorkModule
          monthKey={monthKey}
          hideHeaderSummary
          onDataChanged={() => void refreshSummary()}
        />
      ) : (
        <FinanceModule
          monthKey={monthKey}
          hideMonthNav
          settings={settings}
          serverKeyConfigured={serverKeyConfigured}
          onOpenSettings={onOpenSettings}
          onDataChanged={() => void refreshSummary()}
        />
      )}
    </div>
  );
}
