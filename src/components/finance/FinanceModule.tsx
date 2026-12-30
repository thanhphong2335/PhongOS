"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
  AlertTriangle,
} from "lucide-react";
import { AppSettings } from "@/types/fitness";
import {
  EXPENSE_CATEGORY_META,
  ExpenseCategory,
  FinanceConfig,
  formatVnd,
  Transaction,
} from "@/types/hub";
import {
  deleteTransaction,
  getFinanceConfig,
  getTransactions,
  saveFinanceConfig,
  saveTransaction,
} from "@/lib/storage";
import { formatShortDate, getTodayKey, makeId } from "@/lib/date";
import { compressImageFile, CompressedImage } from "@/lib/image";

interface FinanceModuleProps {
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onOpenSettings: () => void;
  monthKey?: string;
  hideMonthNav?: boolean;
  onDataChanged?: () => void;
}

interface ParsedDraftItem {
  type: "expense" | "income";
  title: string;
  amount: number;
  category: ExpenseCategory;
  note?: string;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "food",
  "gym",
  "transport",
  "shopping",
  "bills",
  "entertainment",
  "health",
  "other",
];

function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function FinanceModule({
  settings,
  serverKeyConfigured,
  onOpenSettings,
  monthKey: controlledMonthKey,
  hideMonthNav = false,
  onDataChanged,
}: FinanceModuleProps) {
  const [subTab, setSubTab] = useState<"list" | "stats">("list");
  const [internalMonthKey, setInternalMonthKey] = useState(() => getMonthKey(getTodayKey()));
  const monthKey = controlledMonthKey ?? internalMonthKey;
  const setMonthKey = setInternalMonthKey;
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [config, setConfig] = useState<FinanceConfig>({ monthlyBudget: 8000000 });

  // AI Quick Entry state
  const [aiText, setAiText] = useState("");
  const [receiptImg, setReceiptImg] = useState<CompressedImage | null>(null);
  const [parsing, setParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [parsedDrafts, setParsedDrafts] = useState<ParsedDraftItem[] | null>(null);
  const [aiSummary, setAiSummary] = useState("");

  // Manual Sheet state
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [mType, setMType] = useState<"expense" | "income">("expense");
  const [mTitle, setMTitle] = useState("");
  const [mAmount, setMAmount] = useState("");
  const [mCat, setMCat] = useState<ExpenseCategory>("food");
  const [mDate, setMDate] = useState(getTodayKey());

  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const hasApiKey = Boolean(settings.geminiApiKey.trim() || serverKeyConfigured);

  useEffect(() => {
    void (async () => {
      const [txs, cfg] = await Promise.all([getTransactions(), getFinanceConfig()]);
      setTransactions(txs);
      setConfig(cfg);
    })();
  }, []);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => getMonthKey(t.date) === monthKey),
    [transactions, monthKey]
  );

  const monthExpense = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === "expense")
        .reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const monthIncome = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === "income")
        .reduce((s, t) => s + t.amount, 0),
    [monthTransactions]
  );

  const budgetPct = Math.min(
    100,
    Math.round((monthExpense / Math.max(1, config.monthlyBudget)) * 100)
  );
  const isOverBudget = monthExpense > config.monthlyBudget;
  const isNearBudget = !isOverBudget && budgetPct >= 80;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of monthTransactions) {
      if (t.type !== "expense") continue;
      map[t.category] = (map[t.category] ?? 0) + t.amount;
    }
    return Object.entries(map)
      .map(([cat, amount]) => ({
        category: cat as ExpenseCategory,
        amount,
        pct: monthExpense > 0 ? Math.round((amount / monthExpense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [monthTransactions, monthExpense]);

  async function handleReceiptFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiError(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.78);
      setReceiptImg(compressed);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Không thể xử lý ảnh.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleParseAi() {
    if (!aiText.trim() && !receiptImg) return;
    setParsing(true);
    setAiError(null);
    setParsedDrafts(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = settings.geminiApiKey.trim();
      }
      const res = await fetch("/api/ai/parse-expense", {
        method: "POST",
        headers,
        body: JSON.stringify({
          text: aiText.trim() || undefined,
          imageBase64: receiptImg?.base64,
          mimeType: receiptImg?.mimeType,
          model: settings.geminiModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error ?? "Không thể phân tích chi tiêu.");
        return;
      }
      const items = Array.isArray(data.transactions) ? data.transactions : [];
      if (items.length === 0) {
        setAiError("Không tìm thấy khoản thu/chi rõ ràng. Hãy ghi rõ số tiền (VD: 45k).");
        return;
      }
      setParsedDrafts(items);
      setAiSummary(data.summary ?? "");
    } catch {
      setAiError("Lỗi mạng khi gọi Gemini AI.");
    } finally {
      setParsing(false);
    }
  }

  async function handleSaveParsedDrafts() {
    if (!parsedDrafts || parsedDrafts.length === 0) return;
    const today = getTodayKey();
    const created: Transaction[] = [];
    for (let i = 0; i < parsedDrafts.length; i++) {
      const item = parsedDrafts[i];
      const tx: Transaction = {
        id: makeId("tx"),
        type: item.type,
        title: item.title,
        amount: Math.max(0, Math.round(item.amount)),
        category: item.type === "income" ? "income" : item.category,
        date: today,
        note: item.note,
        timestamp: Date.now() + i,
      };
      await saveTransaction(tx);
      created.push(tx);
    }
    setTransactions((prev) =>
      [...created, ...prev].sort((a, b) =>
        a.date === b.date ? b.timestamp - a.timestamp : b.date.localeCompare(a.date)
      )
    );
    setParsedDrafts(null);
    setAiText("");
    setReceiptImg(null);
    setAiSummary("");
    if (!controlledMonthKey) setMonthKey(getMonthKey(today));
    onDataChanged?.();
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amount = Math.max(0, Math.round(Number(mAmount) || 0));
    if (!mTitle.trim() || amount <= 0) return;
    const tx: Transaction = {
      id: makeId("tx"),
      type: mType,
      title: mTitle.trim(),
      amount,
      category: mType === "income" ? "income" : mCat,
      date: mDate || getTodayKey(),
      timestamp: Date.now(),
    };
    await saveTransaction(tx);
    setTransactions((prev) =>
      [tx, ...prev].sort((a, b) =>
        a.date === b.date ? b.timestamp - a.timestamp : b.date.localeCompare(a.date)
      )
    );
    setMTitle("");
    setMAmount("");
    setShowAddSheet(false);
    if (!controlledMonthKey) setMonthKey(getMonthKey(tx.date));
    onDataChanged?.();
  }

  async function handleDelete(id: string) {
    await deleteTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    onDataChanged?.();
  }

  async function handleEditBudget() {
    const raw = window.prompt(
      "Nhập hạn mức chi tiêu tháng (VNĐ):",
      String(config.monthlyBudget)
    );
    if (!raw) return;
    const val = Math.max(100000, Math.round(Number(raw.replace(/[^\d]/g, "")) || 0));
    const next = { monthlyBudget: val };
    await saveFinanceConfig(next);
    setConfig(next);
  }

  const [yStr, mStr] = monthKey.split("-");

  return (
    <div className="space-y-4 pb-6">
      {!hideMonthNav && (
        <div className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
          <button
            onClick={() => setMonthKey((k) => shiftMonth(k, -1))}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/5"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-white">
            Tháng {mStr}/{yStr}
          </span>
          <button
            onClick={() => setMonthKey((k) => shiftMonth(k, 1))}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-300 hover:bg-white/5"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Monthly Summary Card */}
      <section className="glass-card space-y-3 rounded-3xl p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] text-rose-300">
              <TrendingDown className="h-3 w-3" /> Đã chi
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-white">
              {formatVnd(monthExpense)}
            </p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] text-emerald-300">
              <TrendingUp className="h-3 w-3" /> Thu nhập
            </p>
            <p className="mt-0.5 text-sm font-extrabold tabular-nums text-emerald-300">
              {formatVnd(monthIncome)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-cyan-300">Chênh lệch</p>
            <p
              className={`mt-0.5 text-sm font-extrabold tabular-nums ${
                monthIncome - monthExpense >= 0 ? "text-cyan-300" : "text-rose-400"
              }`}
            >
              {formatVnd(monthIncome - monthExpense)}
            </p>
          </div>
        </div>

        <div className="border-t border-white/8 pt-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1 text-slate-300">
              <Wallet className="h-3.5 w-3.5 text-amber-400" />
              Hạn mức tháng: <strong>{formatVnd(config.monthlyBudget)}</strong>
            </span>
            <button
              onClick={() => void handleEditBudget()}
              className="text-[10px] font-semibold text-cyan-400 hover:underline"
            >
              Đổi hạn mức
            </button>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/8">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOverBudget
                  ? "bg-gradient-to-r from-rose-500 to-orange-400"
                  : isNearBudget
                    ? "bg-gradient-to-r from-amber-500 to-yellow-300"
                    : "bg-gradient-to-r from-emerald-500 to-cyan-400"
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          {(isOverBudget || isNearBudget) && (
            <p
              className={`mt-1.5 flex items-center gap-1 text-[10px] font-semibold ${
                isOverBudget ? "text-rose-400" : "text-amber-300"
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              {isOverBudget
                ? `Bạn đã vượt hạn mức ${formatVnd(monthExpense - config.monthlyBudget)}!`
                : `Đã dùng ${budgetPct}% hạn mức tháng, chú ý tiết kiệm nhé!`}
            </p>
          )}
        </div>
      </section>

      {/* Sub-tabs */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("list")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "list" ? "bg-amber-400 text-slate-950" : "text-slate-400"
          }`}
        >
          🧾 Ghi & Lịch sử
        </button>
        <button
          onClick={() => setSubTab("stats")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            subTab === "stats" ? "bg-cyan-400 text-slate-950" : "text-slate-400"
          }`}
        >
          📊 Thống kê danh mục
        </button>
      </div>

      {subTab === "list" ? (
        <>
          {/* AI Quick Expense Parser */}
          <section className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-950/35 via-[#101622] to-orange-950/25 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  <Sparkles className="h-3 w-3" /> Gemini AI Tài chính
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-white">
                  Gõ tự nhiên hoặc chụp hóa đơn
                </h3>
              </div>
              {!hasApiKey && (
                <button
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-300"
                >
                  <Settings2 className="h-3 w-3" /> Cắm Key
                </button>
              )}
            </div>

            <textarea
              rows={2}
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              placeholder='VD: "cơm tấm 45k, gửi xe 5k, mua whey 1tr2, thưởng 500k"'
              className="w-full resize-none rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-amber-400/60 focus:outline-none"
            />

            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleReceiptFile}
              className="hidden"
            />
            <input
              ref={galleryRef}
              type="file"
              accept="image/*"
              onChange={handleReceiptFile}
              className="hidden"
            />

            {receiptImg && (
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receiptImg.dataUrl}
                  alt="Hóa đơn"
                  className="h-11 w-11 rounded-lg object-cover"
                />
                <span className="flex-1 text-xs text-slate-200">
                  Đã đính kèm ảnh hóa đơn
                </span>
                <button
                  onClick={() => setReceiptImg(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => cameraRef.current?.click()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-300 active:scale-95"
                aria-label="Chụp hóa đơn"
              >
                <Camera className="h-4 w-4" />
              </button>
              <button
                onClick={() => galleryRef.current?.click()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-cyan-300 active:scale-95"
                aria-label="Chọn ảnh hóa đơn"
              >
                <ImagePlus className="h-4 w-4" />
              </button>
              <button
                onClick={() => void handleParseAi()}
                disabled={parsing || (!aiText.trim() && !receiptImg)}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-xs font-extrabold text-slate-950 active:scale-[0.98] disabled:opacity-50"
              >
                {parsing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Đang bóc tách...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" /> Nhờ AI bóc tách & xếp nhóm
                  </>
                )}
              </button>
            </div>

            {aiError && (
              <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {aiError}
              </p>
            )}

            {parsedDrafts && (
              <div className="space-y-2 rounded-2xl border border-amber-400/30 bg-[#0a0e16] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold text-amber-300">
                    Tìm thấy {parsedDrafts.length} khoản ({aiSummary || "Kiểm tra trước khi lưu"})
                  </p>
                  <button
                    onClick={() => setParsedDrafts(null)}
                    className="text-slate-400"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {parsedDrafts.map((item, idx) => {
                  const meta = EXPENSE_CATEGORY_META[item.category] ?? EXPENSE_CATEGORY_META.other;
                  return (
                    <div
                      key={`${item.title}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-semibold text-white">
                          {meta.emoji} {item.title}
                        </p>
                        <p className="text-[10px] text-slate-400">{meta.label}</p>
                      </div>
                      <span
                        className={`shrink-0 font-bold tabular-nums ${
                          item.type === "income" ? "text-emerald-300" : "text-rose-300"
                        }`}
                      >
                        {item.type === "income" ? "+" : "-"}
                        {formatVnd(item.amount)}
                      </span>
                    </div>
                  );
                })}
                <button
                  onClick={() => void handleSaveParsedDrafts()}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
                >
                  Lưu tất cả {parsedDrafts.length} giao dịch
                </button>
              </div>
            )}
          </section>

          <button
            onClick={() => setShowAddSheet(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] py-3 text-xs font-bold text-slate-200 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4 text-amber-400" />
            Thêm thu / chi thủ công
          </button>

          {/* Transaction List */}
          <div className="space-y-2">
            {monthTransactions.map((tx) => {
              const meta = EXPENSE_CATEGORY_META[tx.category] ?? EXPENSE_CATEGORY_META.other;
              return (
                <div
                  key={tx.id}
                  className="glass-card flex items-center gap-3 rounded-2xl p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg">
                    {meta.emoji}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {tx.title}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {meta.label} • {formatShortDate(tx.date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`text-sm font-extrabold tabular-nums ${
                        tx.type === "income" ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {tx.type === "income" ? "+" : "-"}
                      {formatVnd(tx.amount)}
                    </p>
                  </div>
                  <button
                    onClick={() => void handleDelete(tx.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-400"
                    aria-label="Xóa giao dịch"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}

            {monthTransactions.length === 0 && (
              <div className="glass-card rounded-3xl px-5 py-8 text-center">
                <p className="text-sm font-semibold text-white">
                  Chưa có giao dịch tháng {mStr}/{yStr}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Thử gõ &quot;cơm tấm 45k, gửi xe 5k&quot; ở ô AI phía trên để trải nghiệm!
                </p>
              </div>
            )}
          </div>
        </>
      ) : (
        <section className="glass-card space-y-3 rounded-3xl p-4">
          <h3 className="text-sm font-bold text-white">
            Cơ cấu chi tiêu tháng {mStr}/{yStr}
          </h3>
          {categoryBreakdown.length > 0 ? (
            <div className="space-y-3">
              {categoryBreakdown.map((row) => {
                const meta = EXPENSE_CATEGORY_META[row.category];
                return (
                  <div key={row.category}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        {meta.emoji} {meta.label}
                      </span>
                      <span className="tabular-nums text-slate-300">
                        <strong>{formatVnd(row.amount)}</strong>{" "}
                        <span className="text-slate-500">({row.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-white/8">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${meta.barClass}`}
                        style={{ width: `${Math.max(4, row.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-slate-400">
              Chưa có khoản chi nào trong tháng này để thống kê.
            </p>
          )}
        </section>
      )}

      {/* Manual Sheet */}
      {showAddSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowAddSheet(false)} />
          <form
            onSubmit={handleManualSubmit}
            className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Thêm thu / chi</h2>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setMType("expense")}
                className={`rounded-xl py-2 text-xs font-bold ${
                  mType === "expense" ? "bg-rose-500 text-white" : "bg-white/5 text-slate-400"
                }`}
              >
                Chi tiêu
              </button>
              <button
                type="button"
                onClick={() => setMType("income")}
                className={`rounded-xl py-2 text-xs font-bold ${
                  mType === "income" ? "bg-emerald-500 text-slate-950" : "bg-white/5 text-slate-400"
                }`}
              >
                Thu nhập
              </button>
            </div>

            <input
              type="text"
              required
              value={mTitle}
              onChange={(e) => setMTitle(e.target.value)}
              placeholder="Nội dung (VD: Ăn trưa, Tiền lương...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />

            <input
              type="number"
              inputMode="numeric"
              required
              value={mAmount}
              onChange={(e) => setMAmount(e.target.value)}
              placeholder="Số tiền (VNĐ)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-500 focus:outline-none"
            />

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {[20000, 50000, 100000, 200000, 500000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMAmount(String((Number(mAmount) || 0) + v))}
                  className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-amber-300"
                >
                  +{v / 1000}k
                </button>
              ))}
            </div>

            {mType === "expense" && (
              <div className="grid grid-cols-4 gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMCat(cat)}
                    className={`rounded-xl border px-1 py-2 text-[10px] font-semibold ${
                      mCat === cat
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-white/8 bg-white/5 text-slate-400"
                    }`}
                  >
                    <div className="text-sm">{EXPENSE_CATEGORY_META[cat].emoji}</div>
                    <div className="truncate">{EXPENSE_CATEGORY_META[cat].label.split(" /")[0]}</div>
                  </button>
                ))}
              </div>
            )}

            <input
              type="date"
              value={mDate}
              onChange={(e) => setMDate(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2 text-xs text-white focus:outline-none"
            />

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 py-3.5 text-sm font-extrabold text-slate-950 active:scale-[0.98]"
            >
              Lưu giao dịch
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
