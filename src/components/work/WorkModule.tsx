"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  GraduationCap,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  formatVnd,
  Student,
  TeachingSession,
  WorkConfig,
  WorkCycleMode,
  WorkDayRecord,
} from "@/types/hub";
import {
  deleteStudent,
  getStudents,
  getWorkConfig,
  getWorkDays,
  saveStudent,
  saveWorkConfig,
  saveWorkDay,
} from "@/lib/storage";
import {
  formatShortDate,
  getTodayKey,
  makeId,
  parseDateKey,
  shiftDateKey,
} from "@/lib/date";
import {
  RenderedCardImage,
  renderStudentCardPng,
} from "@/lib/renderStudentCardImage";

const STUDENT_COLORS = [
  "#10b981", // emerald
  "#06b6d4", // cyan
  "#6366f1", // indigo
  "#a855f7", // purple
  "#f59e0b", // amber
  "#f43f5e", // rose
  "#3b82f6", // blue
  "#84cc16", // lime
];

const FEE_PRESETS = [150000, 200000, 250000, 300000, 400000, 500000];
const WAGE_PRESETS = [200000, 300000, 400000, 500000, 600000, 800000, 1000000];
const CUTOFF_PRESETS = [20, 25, 26, 28];
const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

function getMonthLastDay(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function clampDateInMonth(year: number, month1Based: number, day: number): string {
  const maxDay = getMonthLastDay(year, month1Based);
  const clamped = Math.min(maxDay, Math.max(1, Math.round(day)));
  return `${year}-${String(month1Based).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

function resolveWorkPeriod(
  monthKey: string,
  config: WorkConfig
): { startDate: string; endDate: string; shortLabel: string; spansMonths: boolean } {
  const [y, m] = monthKey.split("-").map(Number);
  const year = y || new Date().getFullYear();
  const month = m || new Date().getMonth() + 1;

  const mode: WorkCycleMode = config.cycleMode ?? "calendar_month";
  let startDate = clampDateInMonth(year, month, 1);
  let endDate = clampDateInMonth(year, month, getMonthLastDay(year, month));

  if (mode === "cutoff_day") {
    const cutoff = Math.min(31, Math.max(1, Math.round(config.cutoffDay ?? 25)));
    const prevDate = new Date(year, month - 2, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth() + 1;
    const prevCutoff = clampDateInMonth(prevYear, prevMonth, cutoff);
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
    spansMonths: startDate.slice(0, 7) !== endDate.slice(0, 7),
  };
}

function buildDateRangeCalendarCells(
  startDate: string,
  endDate: string
): Array<string | null> {
  const startOffset = (parseDateKey(startDate).getDay() + 6) % 7;
  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);

  let cur = startDate;
  let guard = 0;
  while (cur <= endDate && guard < 62) {
    cells.push(cur);
    cur = shiftDateKey(cur, 1);
    guard += 1;
  }

  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function shiftMonthKey(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function buildCalendarCells(monthKey: string): Array<string | null> {
  const [y, m] = monthKey.split("-").map(Number);
  const firstDay = new Date(y, (m || 1) - 1, 1);
  const daysInMonth = new Date(y, m || 1, 0).getDate();
  const startOffset = (firstDay.getDay() + 6) % 7;
  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(`${monthKey}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function makeEmptyDay(date: string): WorkDayRecord {
  return { date, worked: false, workValue: 0, teaching: [] };
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatK(amount: number): string {
  const rounded = Math.round(amount || 0);
  if (rounded % 1000 === 0) {
    return `${(rounded / 1000).toLocaleString("vi-VN")}k`;
  }
  return `${(rounded / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}k`;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for HTTP LAN origins on iOS Safari
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-1000px";
    textarea.style.left = "-1000px";
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function triggerDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

interface ExportPreviewState {
  studentName: string;
  message: string;
  image: RenderedCardImage;
  copiedOk: boolean;
}

interface WorkModuleProps {
  monthKey?: string;
  hideHeaderSummary?: boolean;
  onDataChanged?: () => void;
}

export function WorkModule({
  monthKey: controlledMonthKey,
  hideHeaderSummary = false,
  onDataChanged,
}: WorkModuleProps = {}) {
  const todayKey = getTodayKey();
  const [internalMonthKey, setInternalMonthKey] = useState(() => getMonthKey(todayKey));
  const monthKey = controlledMonthKey ?? internalMonthKey;
  const setMonthKey = setInternalMonthKey;
  const [filter, setFilter] = useState<string>("all"); // "all" | "work" | student.id
  const [workTapValue, setWorkTapValue] = useState<1 | 0.5>(1);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [lastTappedByStudent, setLastTappedByStudent] = useState<Record<string, string>>({});

  const [students, setStudents] = useState<Student[]>([]);
  const [workDaysMap, setWorkDaysMap] = useState<Record<string, WorkDayRecord>>({});
  const [workConfig, setWorkConfig] = useState<WorkConfig>({
    dailyWage: 0,
    cycleMode: "calendar_month",
    cutoffDay: 25,
  });
  const [editingWage, setEditingWage] = useState(false);
  const [wageDraft, setWageDraft] = useState("");
  const [cycleModeDraft, setCycleModeDraft] = useState<WorkCycleMode>("calendar_month");
  const [cutoffDraft, setCutoffDraft] = useState("25");
  const [customStartDraft, setCustomStartDraft] = useState("");
  const [customEndDraft, setCustomEndDraft] = useState("");

  // Student modal state
  const [showStudentModal, setShowStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [sName, setSName] = useState("");
  const [sSubject, setSSubject] = useState("");
  const [sFee, setSFee] = useState("250000");
  const [sColor, setSColor] = useState(STUDENT_COLORS[0]);
  const [sNote, setSNote] = useState("");

  // Copy & Snapshot state
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportPreview, setExportPreview] = useState<ExportPreviewState | null>(null);

  useEffect(() => {
    void (async () => {
      const [sts, wds, cfg] = await Promise.all([
        getStudents(),
        getWorkDays(),
        getWorkConfig(),
      ]);
      setStudents(sts);
      setWorkConfig(cfg);
      setWageDraft(cfg.dailyWage > 0 ? String(cfg.dailyWage) : "");
      setCycleModeDraft(cfg.cycleMode ?? "calendar_month");
      setCutoffDraft(String(cfg.cutoffDay ?? 25));
      setCustomStartDraft(cfg.customStartDate ?? "");
      setCustomEndDraft(cfg.customEndDate ?? "");
      const map: Record<string, WorkDayRecord> = {};
      for (const w of wds) map[w.date] = w;
      setWorkDaysMap(map);
    })();
  }, []);

  const studentById = useMemo(() => {
    const map = new Map<string, Student>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);

  const activeFilter =
    filter === "all" || filter === "work" || studentById.has(filter) ? filter : "all";

  const calendarCells = useMemo(() => buildCalendarCells(monthKey), [monthKey]);
  const workPeriod = useMemo(
    () => resolveWorkPeriod(monthKey, workConfig),
    [monthKey, workConfig]
  );
  const workCalendarCells = useMemo(
    () => buildDateRangeCalendarCells(workPeriod.startDate, workPeriod.endDate),
    [workPeriod.startDate, workPeriod.endDate]
  );
  const draftPreviewPeriod = useMemo(
    () =>
      resolveWorkPeriod(monthKey, {
        dailyWage: Number(wageDraft) || 0,
        cycleMode: cycleModeDraft,
        cutoffDay: Math.min(31, Math.max(1, Math.round(Number(cutoffDraft) || 25))),
        customStartDate: customStartDraft || undefined,
        customEndDate: customEndDraft || undefined,
      }),
    [monthKey, wageDraft, cycleModeDraft, cutoffDraft, customStartDraft, customEndDraft]
  );

  const monthStats = useMemo(() => {
    let totalWorkDays = 0;
    let totalTeachingSessions = 0;
    let totalTuition = 0;
    let paidTuition = 0;

    const perStudent: Record<
      string,
      {
        sessions: number;
        totalFee: number;
        dates: Array<{ date: string; sessions: number }>;
        sessionByDate: Record<string, number>;
      }
    > = {};

    for (const s of students) {
      perStudent[s.id] = { sessions: 0, totalFee: 0, dates: [], sessionByDate: {} };
    }

    const allDates = Object.keys(workDaysMap).sort();

    for (const date of allDates) {
      const rec = workDaysMap[date];
      if (!rec) continue;
      if (rec.worked && date >= workPeriod.startDate && date <= workPeriod.endDate) {
        totalWorkDays += rec.workValue || 1;
      }
      if (getMonthKey(date) === monthKey) {
        for (const sess of rec.teaching) {
          const st = studentById.get(sess.studentId);
          if (!st || sess.sessions <= 0) continue;
          const unitFee = sess.feeOverride ?? st.feePerSession;
          const fee = Math.round(sess.sessions * unitFee);
          totalTeachingSessions += sess.sessions;
          totalTuition += fee;
          if (perStudent[st.id]) {
            perStudent[st.id].sessions += sess.sessions;
            perStudent[st.id].totalFee += fee;
            perStudent[st.id].dates.push({ date, sessions: sess.sessions });
            perStudent[st.id].sessionByDate[date] = sess.sessions;
          }
        }
      }
    }

    for (const s of students) {
      if (s.paidMonths?.[monthKey]) {
        paidTuition += perStudent[s.id]?.totalFee ?? 0;
      }
    }

    const roundedWorkDays = Math.round(totalWorkDays * 10) / 10;
    const workIncome = Math.round(roundedWorkDays * (workConfig.dailyWage || 0));
    const expectedTotalIncome = workIncome + totalTuition;

    return {
      totalWorkDays: roundedWorkDays,
      workIncome,
      totalTeachingSessions: Math.round(totalTeachingSessions * 10) / 10,
      totalTuition,
      expectedTotalIncome,
      paidTuition,
      unpaidTuition: Math.max(0, totalTuition - paidTuition),
      perStudent,
    };
  }, [workDaysMap, monthKey, workPeriod.startDate, workPeriod.endDate, students, studentById, workConfig.dailyWage]);

  const paidPct =
    monthStats.totalTuition > 0
      ? Math.min(100, Math.round((monthStats.paidTuition / monthStats.totalTuition) * 100))
      : 0;

  async function persistDay(next: WorkDayRecord) {
    setWorkDaysMap((prev) => ({ ...prev, [next.date]: next }));
    await saveWorkDay(next);
    onDataChanged?.();
  }

  function toggleWorkDay(date: string) {
    const cur = workDaysMap[date] ?? makeEmptyDay(date);
    const nextVal = cur.worked ? 0 : workTapValue;
    void persistDay({
      ...cur,
      worked: nextVal > 0,
      workValue: nextVal,
    });
  }

  async function handleSaveDailyWage() {
    const nextWage = Math.max(0, Math.round(Number(wageDraft) || 0));
    const nextCutoff = Math.min(31, Math.max(1, Math.round(Number(cutoffDraft) || 25)));
    const nextCfg: WorkConfig = {
      dailyWage: nextWage,
      cycleMode: cycleModeDraft,
      cutoffDay: nextCutoff,
      customStartDate:
        cycleModeDraft === "custom_range" && customStartDraft
          ? customStartDraft
          : workConfig.customStartDate,
      customEndDate:
        cycleModeDraft === "custom_range" && customEndDraft
          ? customEndDraft
          : workConfig.customEndDate,
    };
    await saveWorkConfig(nextCfg);
    setWorkConfig(nextCfg);
    setEditingWage(false);
    onDataChanged?.();
  }

  function openWorkSettings() {
    setWageDraft(workConfig.dailyWage > 0 ? String(workConfig.dailyWage) : "");
    setCycleModeDraft(workConfig.cycleMode ?? "calendar_month");
    setCutoffDraft(String(workConfig.cutoffDay ?? 25));
    setCustomStartDraft(workConfig.customStartDate || workPeriod.startDate);
    setCustomEndDraft(workConfig.customEndDate || workPeriod.endDate);
    setEditingWage((v) => !v);
  }

  function setStudentSessions(date: string, studentId: string, sessions: number) {
    const cur = workDaysMap[date] ?? makeEmptyDay(date);
    const clamped = Math.max(0, Math.round(sessions * 2) / 2);
    const existing = cur.teaching.find((t) => t.studentId === studentId);
    let nextTeaching: TeachingSession[];

    if (clamped <= 0) {
      nextTeaching = cur.teaching.filter((t) => t.studentId !== studentId);
    } else if (existing) {
      nextTeaching = cur.teaching.map((t) =>
        t.studentId === studentId ? { ...t, sessions: clamped } : t
      );
    } else {
      nextTeaching = [...cur.teaching, { studentId, sessions: clamped }];
    }

    void persistDay({ ...cur, teaching: nextTeaching });
  }

  function handleToggleStudentDay(studentId: string, date: string) {
    const cur = workDaysMap[date] ?? makeEmptyDay(date);
    const existing = cur.teaching.find((t) => t.studentId === studentId);
    if (existing && existing.sessions > 0) {
      setStudentSessions(date, studentId, 0);
    } else {
      setStudentSessions(date, studentId, 1);
      setLastTappedByStudent((prev) => ({ ...prev, [studentId]: date }));
    }
  }

  function toggleCollapse(key: string) {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function openAddStudent() {
    setEditingStudent(null);
    setSName("");
    setSSubject("");
    setSFee("250000");
    setSColor(STUDENT_COLORS[students.length % STUDENT_COLORS.length]);
    setSNote("");
    setShowStudentModal(true);
  }

  function openEditStudent(s: Student) {
    setEditingStudent(s);
    setSName(s.name);
    setSSubject(s.subject ?? "");
    setSFee(String(s.feePerSession));
    setSColor(s.color);
    setSNote(s.note ?? "");
    setShowStudentModal(true);
  }

  async function handleSaveStudent(e: React.FormEvent) {
    e.preventDefault();
    if (!sName.trim()) return;
    const fee = Math.max(0, Math.round(Number(sFee) || 0));
    const saved: Student = editingStudent
      ? {
          ...editingStudent,
          name: sName.trim(),
          subject: sSubject.trim() || undefined,
          feePerSession: fee,
          color: sColor,
          note: sNote.trim() || undefined,
        }
      : {
          id: makeId("stu"),
          name: sName.trim(),
          subject: sSubject.trim() || undefined,
          feePerSession: fee,
          color: sColor,
          note: sNote.trim() || undefined,
          paidMonths: {},
          createdAt: Date.now(),
        };
    await saveStudent(saved);
    setStudents((prev) => {
      const exists = prev.some((x) => x.id === saved.id);
      return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
    });
    setShowStudentModal(false);
    onDataChanged?.();
  }

  async function handleDeleteStudent(s: Student) {
    if (!window.confirm(`Xóa học sinh "${s.name}"?`)) return;
    await deleteStudent(s.id);
    setStudents((prev) => prev.filter((x) => x.id !== s.id));
    if (filter === s.id) setFilter("all");
    onDataChanged?.();
  }

  async function togglePaidMonth(s: Student) {
    const isPaid = Boolean(s.paidMonths?.[monthKey]);
    const updated: Student = {
      ...s,
      paidMonths: {
        ...(s.paidMonths ?? {}),
        [monthKey]: !isPaid,
      },
    };
    await saveStudent(updated);
    setStudents((prev) => prev.map((x) => (x.id === s.id ? updated : x)));
    onDataChanged?.();
  }

  async function handleCopyAndSnapshot(s: Student) {
    const [, mStr] = monthKey.split("-");
    const stats = monthStats.perStudent[s.id] ?? {
      sessions: 0,
      totalFee: 0,
      dates: [],
      sessionByDate: {},
    };
    const msg = `Dạ con gửi học phí tháng ${Number(mStr)} của em ${s.name} ạ, tháng này em học ${stats.sessions} buổi mỗi buổi ${formatK(s.feePerSession)} nên học phí tháng này của em là ${formatK(stats.totalFee)} ạ.`;

    setExportingId(s.id);
    try {
      const copiedOk = await copyTextWithFallback(msg);
      const image = await renderStudentCardPng({
        student: s,
        monthKey,
        calendarCells,
        sessionByDate: stats.sessionByDate,
        dates: stats.dates,
        totalSessions: stats.sessions,
        totalFee: stats.totalFee,
      });
      if (!isIosDevice()) {
        triggerDownloadBlob(image.blob, image.filename);
      }
      setCopiedId(s.id);
      window.setTimeout(() => setCopiedId(null), 2200);
      setExportPreview({
        studentName: s.name,
        message: msg,
        image,
        copiedOk,
      });
    } finally {
      setExportingId(null);
    }
  }

  const [yStr, mStr] = monthKey.split("-");
  const showWorkCard = activeFilter === "all" || activeFilter === "work";
  const visibleStudents =
    activeFilter === "all"
      ? students
      : activeFilter === "work"
        ? []
        : students.filter((s) => s.id === activeFilter);

  return (
    <div className="space-y-4 pb-6">
      {!hideHeaderSummary && (
        <>
          {/* Month Navigator */}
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

          {/* Monthly Summary Card */}
          <section className="glass-card space-y-3 rounded-3xl p-4">
            <div className="rounded-2xl bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-indigo-500/10 px-4 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-cyan-300">
                Thu nhập dự kiến
              </p>
              <p className="mt-1 bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-3xl font-extrabold tabular-nums text-transparent">
                {formatVnd(monthStats.expectedTotalIncome)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-indigo-500/10 px-2 py-2">
                <p className="text-[10px] text-indigo-300">
                  Đi làm ({monthStats.totalWorkDays} công)
                </p>
                <p className="text-xs font-extrabold tabular-nums text-white">
                  {formatVnd(monthStats.workIncome)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-500/10 px-2 py-2">
                <p className="text-[10px] text-emerald-300">
                  Đi dạy ({monthStats.totalTeachingSessions} buổi)
                </p>
                <p className="text-xs font-extrabold tabular-nums text-white">
                  {formatVnd(monthStats.totalTuition)}
                </p>
              </div>
            </div>

            {/* Shrunk Paid Tuition Micro-line */}
            <div className="space-y-1 pt-0.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>
                  Học phí đã thu: {formatVnd(monthStats.paidTuition)} /{" "}
                  {formatVnd(monthStats.totalTuition)}
                </span>
                <span>{paidPct}%</span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/8">
                <div
                  className="h-full rounded-full bg-emerald-400/80 transition-all duration-300"
                  style={{ width: `${paidPct}%` }}
                />
              </div>
            </div>
          </section>
        </>
      )}

      {/* Quick Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          onClick={() => setFilter("all")}
          className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
            activeFilter === "all"
              ? "bg-white text-slate-950"
              : "border border-white/10 bg-white/[0.04] text-slate-300"
          }`}
        >
          Tất cả ({students.length + 1})
        </button>
        <button
          onClick={() => setFilter("work")}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
            activeFilter === "work"
              ? "bg-indigo-500 text-white"
              : "border border-white/10 bg-white/[0.04] text-slate-300"
          }`}
        >
          <Briefcase className="h-3 w-3" /> Đi làm
        </button>
        {students.map((st) => {
          const isAct = activeFilter === st.id;
          return (
            <button
              key={st.id}
              onClick={() => setFilter(st.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                isAct
                  ? "text-white"
                  : "border-white/10 bg-white/[0.04] text-slate-300"
              }`}
              style={
                isAct
                  ? {
                      backgroundColor: hexToRgba(st.color, 0.28),
                      borderColor: st.color,
                    }
                  : undefined
              }
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: st.color }}
              />
              {st.name}
            </button>
          );
        })}
        <button
          onClick={openAddStudent}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-emerald-400/40 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-300 active:scale-95"
        >
          <Plus className="h-3 w-3" /> Học sinh
        </button>
      </div>

      {/* DEDICATED CARD 1: ĐI LÀM */}
      {showWorkCard && (
        <section className="glass-card rounded-3xl p-4">
          <div className="flex items-start justify-between gap-2">
            <button
              onClick={() => toggleCollapse("work")}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/35 bg-indigo-500/20 text-indigo-300">
                <Briefcase className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white">Lịch Đi làm</h3>
                <p className="truncate text-[11px] text-slate-400">
                  {workPeriod.shortLabel}
                  {workConfig.dailyWage > 0
                    ? ` • ${formatVnd(workConfig.dailyWage)}/ngày`
                    : ""}
                </p>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="text-right">
                <p className="text-[11px] font-bold tabular-nums text-white">
                  {monthStats.totalWorkDays} công
                </p>
                <p className="text-xs font-extrabold tabular-nums text-indigo-300">
                  {formatVnd(monthStats.workIncome)}
                </p>
              </div>
              <button
                onClick={() => toggleCollapse("work")}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-slate-400"
                aria-label="Thu gọn hoặc mở rộng"
              >
                {collapsed["work"] ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronUp className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {!collapsed["work"] && (
            <div className="mt-3 space-y-2.5">
              {/* Daily Wage + Period + Tap mode bar */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-black/25 px-2.5 py-2">
                <button
                  onClick={openWorkSettings}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300 hover:underline"
                >
                  <Pencil className="h-3 w-3" />
                  Cài đặt lương & kỳ chốt
                </button>

                <div className="flex rounded-lg border border-white/10 bg-black/40 p-0.5 text-[10px] font-bold">
                  <button
                    onClick={() => setWorkTapValue(1)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      workTapValue === 1 ? "bg-indigo-500 text-white" : "text-slate-400"
                    }`}
                  >
                    1 công
                  </button>
                  <button
                    onClick={() => setWorkTapValue(0.5)}
                    className={`rounded-md px-2 py-0.5 transition ${
                      workTapValue === 0.5 ? "bg-indigo-500 text-white" : "text-slate-400"
                    }`}
                  >
                    0.5
                  </button>
                </div>
              </div>

              {editingWage && (
                <div className="space-y-3 rounded-2xl border border-indigo-400/30 bg-indigo-950/35 p-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-indigo-200">
                      Lương 1 ngày đi làm (VNĐ)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={wageDraft}
                      onChange={(e) => setWageDraft(e.target.value)}
                      placeholder="Nhập lương 1 ngày (VNĐ)..."
                      className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
                    />
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {WAGE_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setWageDraft(String(amt))}
                          className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-200 active:scale-95"
                        >
                          {amt >= 1000000 ? `${amt / 1000000}tr` : `${amt / 1000}k`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-white/10 pt-2.5">
                    <p className="text-[10px] font-semibold text-indigo-200">
                      Kỳ chốt công đi làm
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { id: "calendar_month", label: "Đầu–cuối tháng" },
                          { id: "cutoff_day", label: "Chốt cố định" },
                          { id: "custom_range", label: "Tùy chọn ngày" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setCycleModeDraft(m.id)}
                          className={`rounded-xl border py-1.5 text-[10px] font-bold transition ${
                            cycleModeDraft === m.id
                              ? "border-indigo-400 bg-indigo-500 text-white"
                              : "border-white/10 bg-white/5 text-slate-400"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    {cycleModeDraft === "cutoff_day" && (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-slate-300">Chốt ngày:</span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={31}
                            value={cutoffDraft}
                            onChange={(e) => setCutoffDraft(e.target.value)}
                            className="w-20 rounded-xl border border-white/10 bg-[#080b12] px-2.5 py-1.5 text-center text-sm font-bold text-white focus:border-indigo-400 focus:outline-none"
                          />
                          <span className="text-[10px] text-slate-400">hàng tháng</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {CUTOFF_PRESETS.map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setCutoffDraft(String(d))}
                              className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${
                                Number(cutoffDraft) === d
                                  ? "border-indigo-400 bg-indigo-500/25 text-indigo-200"
                                  : "border-white/10 bg-white/5 text-slate-300"
                              }`}
                            >
                              Ngày {d}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {cycleModeDraft === "custom_range" && (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">
                            Từ ngày
                          </label>
                          <input
                            type="date"
                            value={customStartDraft}
                            onChange={(e) => setCustomStartDraft(e.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-[#080b12] px-2 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] text-slate-400">
                            Đến ngày
                          </label>
                          <input
                            type="date"
                            value={customEndDraft}
                            onChange={(e) => setCustomEndDraft(e.target.value)}
                            className="w-full rounded-xl border border-white/10 bg-[#080b12] px-2 py-1.5 text-xs text-white focus:border-indigo-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <p className="rounded-lg bg-black/30 px-2.5 py-1.5 text-[10px] text-cyan-200">
                      Kỳ T{mStr} sẽ hiển thị:{" "}
                      <strong>{draftPreviewPeriod.shortLabel}</strong>
                    </p>
                  </div>

                  <button
                    onClick={() => void handleSaveDailyWage()}
                    className="w-full rounded-xl bg-indigo-500 py-2.5 text-xs font-extrabold text-white active:scale-[0.98]"
                  >
                    Lưu cài đặt
                  </button>
                </div>
              )}

              <div className="grid grid-cols-7 gap-1 pt-0.5 text-center text-[10px] font-bold text-slate-500">
                {WEEKDAY_HEADERS.map((wd) => (
                  <span key={wd}>{wd}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {workCalendarCells.map((date, idx) => {
                  if (!date) return <div key={`we-${idx}`} className="h-[54px]" />;
                  const rec = workDaysMap[date];
                  const worked = Boolean(rec?.worked);
                  const workVal = rec?.workValue || 1;
                  const isToday = date === todayKey;
                  const dayNum = Number(date.slice(8));
                  const monthNum = Number(date.slice(5, 7));
                  const label = `${dayNum}/${monthNum}`;

                  return (
                    <button
                      key={date}
                      onClick={() => toggleWorkDay(date)}
                      className={`flex h-[54px] flex-col items-center justify-between rounded-xl border p-1 transition active:scale-90 ${
                        worked
                          ? "border-indigo-400 bg-indigo-500/28 shadow-sm shadow-indigo-500/20"
                          : "border-white/6 bg-[#0a0e16]"
                      } ${isToday ? "ring-2 ring-white/85 shadow-[0_0_12px_rgba(255,255,255,0.16)]" : ""}`}
                    >
                      <span
                        className={`text-[10px] font-bold tabular-nums leading-none tracking-tight ${
                          isToday || worked ? "text-white" : "text-slate-300"
                        }`}
                      >
                        {label}
                      </span>
                      {isToday && (
                        <span className="whitespace-nowrap text-[7px] font-extrabold leading-none tracking-tight text-white/90">
                          Hôm nay
                        </span>
                      )}
                      <div className="flex h-4 items-center justify-center">
                        {worked && (
                          <span className="inline-flex items-center gap-0.5 rounded-md bg-indigo-400 px-1 py-0.5 text-[8px] font-extrabold leading-none text-slate-950">
                            <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                            {workVal === 0.5 ? "½" : ""}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* DEDICATED CALENDAR CARD PER STUDENT */}
      {visibleStudents.map((st) => {
        const stStats = monthStats.perStudent[st.id] ?? {
          sessions: 0,
          totalFee: 0,
          dates: [],
          sessionByDate: {},
        };
        const isPaid = Boolean(st.paidMonths?.[monthKey]);
        const isCollapsed = Boolean(collapsed[st.id]);
        const isExporting = exportingId === st.id;
        const lastDate = lastTappedByStudent[st.id];
        const lastSessions =
          lastDate && getMonthKey(lastDate) === monthKey
            ? stStats.sessionByDate[lastDate] ?? 0
            : 0;

        return (
          <section
            key={st.id}
            className="glass-card rounded-3xl p-4"
            style={{ borderColor: hexToRgba(st.color, 0.3) }}
          >
            {/* Card Header */}
            <div className="flex items-start justify-between gap-2">
              <button
                onClick={() => toggleCollapse(st.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border font-extrabold text-white"
                  style={{
                    backgroundColor: hexToRgba(st.color, 0.2),
                    borderColor: hexToRgba(st.color, 0.45),
                  }}
                >
                  <GraduationCap className="h-5 w-5" style={{ color: st.color }} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: st.color }}
                    />
                    <h3 className="truncate text-sm font-extrabold text-white">
                      {st.name}
                    </h3>
                  </div>
                  <p className="truncate text-[11px] text-slate-400">
                    {st.subject ? `${st.subject} • ` : ""}
                    {formatVnd(st.feePerSession)}/buổi
                  </p>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1.5">
                <div className="text-right">
                  <p className="text-[11px] font-bold tabular-nums text-white">
                    {stStats.sessions} buổi
                  </p>
                  <p
                    className="text-xs font-extrabold tabular-nums"
                    style={{ color: st.color }}
                  >
                    {formatVnd(stStats.totalFee)}
                  </p>
                </div>
                <button
                  onClick={() => toggleCollapse(st.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-slate-400"
                  aria-label="Thu gọn hoặc mở rộng"
                >
                  {isCollapsed ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronUp className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {!isCollapsed && (
              <div className="mt-3.5 space-y-3">
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500">
                  {WEEKDAY_HEADERS.map((wd) => (
                    <span key={wd}>{wd}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {calendarCells.map((date, idx) => {
                    if (!date) return <div key={`${st.id}-e-${idx}`} className="h-[54px]" />;
                    const sess = stStats.sessionByDate[date] ?? 0;
                    const taught = sess > 0;
                    const isToday = date === todayKey;
                    const dayNum = Number(date.slice(8));
                    const monthNum = Number(date.slice(5, 7));

                    return (
                      <button
                        key={date}
                        onClick={() => handleToggleStudentDay(st.id, date)}
                        className={`flex h-[54px] flex-col items-center justify-between rounded-xl border p-1 transition active:scale-90 ${
                          taught ? "shadow-sm" : "border-white/6 bg-[#0a0e16]"
                        } ${isToday ? "ring-2 ring-white/85 shadow-[0_0_12px_rgba(255,255,255,0.16)]" : ""}`}
                        style={
                          taught
                            ? {
                                backgroundColor: hexToRgba(st.color, 0.24),
                                borderColor: st.color,
                              }
                            : undefined
                        }
                      >
                        <span
                          className={`text-[10px] font-bold tabular-nums leading-none tracking-tight ${
                            isToday || taught ? "text-white" : "text-slate-300"
                          }`}
                        >
                          {dayNum}/{monthNum}
                        </span>
                        {isToday && (
                          <span className="whitespace-nowrap text-[7px] font-extrabold leading-none tracking-tight text-white/90">
                            Hôm nay
                          </span>
                        )}
                        <div className="flex h-4 items-center justify-center">
                          {taught && (
                            <span
                              className="inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[8px] font-extrabold leading-none text-slate-950"
                              style={{ backgroundColor: st.color }}
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3.5]" />
                              {sess}b
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {lastDate && lastSessions > 0 && (
                  <div className="flex items-center justify-between rounded-xl border border-white/8 bg-black/30 px-3 py-1.5 text-[11px]">
                    <span className="text-slate-300">
                      Ngày <strong className="text-white">{formatShortDate(lastDate)}</strong>:{" "}
                      <strong style={{ color: st.color }}>{lastSessions} buổi</strong>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          setStudentSessions(lastDate, st.id, lastSessions - 0.5)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 text-white active:scale-90"
                        aria-label="Giảm buổi"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() =>
                          setStudentSessions(lastDate, st.id, lastSessions + 0.5)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/10 text-white active:scale-90"
                        aria-label="Tăng buổi"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    onClick={() => void togglePaidMonth(st)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-bold transition active:scale-95 ${
                      isPaid
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                        : "border-amber-400/35 bg-amber-500/12 text-amber-300"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isPaid ? "Đã thu" : "Chưa thu"}
                  </button>
                  <button
                    onClick={() => void handleCopyAndSnapshot(st)}
                    disabled={isExporting}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2 text-[11px] font-bold text-slate-200 transition active:scale-95 disabled:opacity-60"
                  >
                    {isExporting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-cyan-300" />
                    )}
                    {copiedId === st.id ? "Đã lưu & copy!" : "Copy gửi PH"}
                  </button>
                  <button
                    onClick={() => openEditStudent(st)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 active:scale-90"
                    aria-label="Sửa học sinh"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => void handleDeleteStudent(st)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-rose-400 active:scale-90"
                    aria-label="Xóa học sinh"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}

      {/* Empty Students Notice */}
      {students.length === 0 && activeFilter !== "work" && (
        <div className="glass-card space-y-3 rounded-3xl px-5 py-7 text-center">
          <GraduationCap className="mx-auto h-8 w-8 text-emerald-400" />
          <p className="text-sm font-bold text-white">Chưa có học sinh nào</p>
          <p className="text-xs text-slate-400">
            Bấm chip <strong className="text-emerald-300">+ Học sinh</strong> phía trên để thêm lịch dạy đầu tiên.
          </p>
        </div>
      )}

      {/* Copy & Snapshot Preview Modal */}
      {exportPreview && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setExportPreview(null)} />
          <div className="relative z-10 max-h-[90dvh] w-full max-w-[430px] space-y-3 overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl no-scrollbar">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white">
                  {exportPreview.copiedOk
                    ? "Đã copy câu gửi PH!"
                    : "Ảnh báo học phí sẵn sàng"}
                </h2>
                <p className="text-[11px] text-slate-400">
                  Nhấn giữ trực tiếp lên ảnh → Lưu vào Ảnh (hoặc Sao chép dán Zalo)
                </p>
              </div>
              <button
                onClick={() => setExportPreview(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={exportPreview.image.dataUrl}
              alt={`Lịch học phí ${exportPreview.studentName}`}
              className="w-full select-auto rounded-2xl border border-white/10"
              style={{ WebkitTouchCallout: "default" }}
            />

            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-100">
              {exportPreview.message}
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Student Modal */}
      {showStudentModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowStudentModal(false)} />
          <form
            onSubmit={handleSaveStudent}
            className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">
                {editingStudent ? "Sửa thông tin học sinh" : "Thêm học sinh mới"}
              </h2>
              <button
                type="button"
                onClick={() => setShowStudentModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={sName}
              onChange={(e) => setSName(e.target.value)}
              placeholder="Tên học sinh (VD: Nam, Tài, Minh Anh...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
            />

            <input
              type="text"
              value={sSubject}
              onChange={(e) => setSSubject(e.target.value)}
              placeholder="Môn / Lớp (VD: Toán lớp 9, Piano, Tiếng Anh...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />

            <div>
              <label className="mb-1 block text-xs text-slate-400">
                Học phí mỗi buổi (VNĐ)
              </label>
              <input
                type="number"
                inputMode="numeric"
                required
                min={0}
                value={sFee}
                onChange={(e) => setSFee(e.target.value)}
                placeholder="250000"
                className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-base font-bold text-emerald-300 focus:border-emerald-400/60 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {FEE_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSFee(String(amt))}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-slate-300 active:scale-95"
                  >
                    {amt / 1000}k
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs text-slate-400">Màu lịch học sinh</p>
              <div className="flex flex-wrap gap-2.5">
                {STUDENT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSColor(c)}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      sColor === c ? "scale-110 border-white" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <input
              type="text"
              value={sNote}
              onChange={(e) => setSNote(e.target.value)}
              placeholder="Ghi chú thêm (lịch cố định, SĐT phụ huynh...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-slate-950 active:scale-[0.98]"
            >
              {editingStudent ? "Lưu thay đổi" : "Thêm học sinh"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
