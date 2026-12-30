"use client";

import { useEffect, useRef, useState } from "react";
import {
  X,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
  Download,
  Upload,
  Trash2,
  Database,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Target,
  RefreshCw,
} from "lucide-react";
import { AppSettings } from "@/types/fitness";
import { GEMINI_MODELS } from "@/lib/seedData";
import { BackupPayload } from "@/lib/storage";

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onExportBackup: () => Promise<BackupPayload>;
  onImportBackup: (payload: Partial<BackupPayload>) => Promise<void>;
  onLoadDemoData: () => Promise<void>;
  onClearLogs: () => Promise<void>;
}

export function SettingsSheet({
  open,
  onClose,
  settings,
  serverKeyConfigured,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onLoadDemoData,
  onClearLogs,
}: SettingsSheetProps) {
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [liveModels, setLiveModels] = useState<Array<{ id: string; label: string; desc: string }>>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelsNote, setModelsNote] = useState<string | null>(null);
  const [customModelMode, setCustomModelMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setFeedback(null);
      setModelsNote(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const hasAnyKey = Boolean(draft.geminiApiKey.trim() || serverKeyConfigured);

  const mergedModels = (() => {
    const map = new Map<string, { id: string; label: string; desc: string }>();
    for (const m of liveModels) map.set(m.id, m);
    for (const m of GEMINI_MODELS) {
      if (!map.has(m.id)) map.set(m.id, m);
    }
    if (draft.geminiModel && !map.has(draft.geminiModel)) {
      map.set(draft.geminiModel, { id: draft.geminiModel, label: draft.geminiModel, desc: "" });
    }
    return Array.from(map.values());
  })();

  async function handleFetchModels() {
    setLoadingModels(true);
    setModelsNote(null);
    try {
      const headers: Record<string, string> = {};
      if (draft.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = draft.geminiApiKey.trim();
      }
      const res = await fetch("/api/ai/models", { headers });
      const data = await res.json();
      if (!res.ok) {
        setModelsNote(data.error ?? "Không tải được danh sách model.");
        return;
      }
      const list = Array.isArray(data.models) ? data.models : [];
      setLiveModels(list);
      setModelsNote(`Đã tải ${list.length} model khả dụng trực tiếp từ API Key của bạn.`);
    } catch {
      setModelsNote("Lỗi kết nối khi tải danh sách model.");
    } finally {
      setLoadingModels(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setFeedback(null);
    try {
      await onSaveSettings({
        ...draft,
        calorieTarget: Math.max(800, Math.round(Number(draft.calorieTarget) || 2200)),
        proteinTarget: Math.max(20, Math.round(Number(draft.proteinTarget) || 150)),
        carbsTarget: Math.max(20, Math.round(Number(draft.carbsTarget) || 230)),
        fatTarget: Math.max(15, Math.round(Number(draft.fatTarget) || 65)),
        waterTargetMl: Math.max(500, Math.round(Number(draft.waterTargetMl) || 2500)),
        geminiApiKey: draft.geminiApiKey.trim(),
      });
      setFeedback({ type: "ok", text: "Đã lưu cài đặt thành công!" });
    } catch {
      setFeedback({ type: "err", text: "Không thể lưu cài đặt. Hãy thử lại." });
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    try {
      const data = await onExportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `phongos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ type: "ok", text: "Đã xuất file backup JSON." });
    } catch {
      setFeedback({ type: "err", text: "Lỗi khi xuất file backup." });
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      await onImportBackup(parsed);
      setFeedback({ type: "ok", text: "Đã khôi phục dữ liệu thành công!" });
    } catch {
      setFeedback({ type: "err", text: "File JSON không hợp lệ." });
    } finally {
      e.target.value = "";
    }
  }

  async function handleLoadDemo() {
    await onLoadDemoData();
    setFeedback({ type: "ok", text: "Đã nạp dữ liệu mẫu 7 ngày để xem biểu đồ!" });
  }

  async function handleClear() {
    if (!window.confirm("Bạn chắc chắn muốn xóa toàn bộ nhật ký tập luyện & ăn uống?")) {
      return;
    }
    await onClearLogs();
    setFeedback({ type: "ok", text: "Đã xóa toàn bộ nhật ký." });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90dvh] w-full max-w-[430px] flex-col rounded-t-3xl border-t border-white/10 bg-[#0d111a] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">Cài đặt & AI Key</h2>
            <p className="text-xs text-slate-400">
              Cấu hình Gemini Cloud AI, mục tiêu ngày & sao lưu
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-slate-300 transition active:scale-95"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 no-scrollbar">
          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.type === "ok"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-300"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Gemini AI Section */}
          <section className="space-y-3 rounded-2xl border border-white/8 bg-white/[0.025] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4 text-cyan-400" />
                Gemini Cloud AI
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  hasAnyKey
                    ? "bg-emerald-500/15 text-emerald-300"
                    : "bg-amber-500/15 text-amber-300"
                }`}
              >
                {hasAnyKey ? "Đã sẵn sàng" : "Chưa có Key"}
              </span>
            </div>

            {serverKeyConfigured && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                Server đã có sẵn <code className="font-mono">GEMINI_API_KEY</code> trong môi trường. Bạn không cần nhập thêm, hoặc có thể dán key riêng bên dưới để ghi đè.
              </div>
            )}

            <div>
              <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-slate-400" />
                  Gemini API Key cá nhân
                </span>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
                >
                  Lấy key miễn phí
                  <ExternalLink className="h-3 w-3" />
                </a>
              </label>
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  value={draft.geminiApiKey}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, geminiApiKey: e.target.value }))
                  }
                  placeholder="AIzaSy..."
                  autoComplete="off"
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Hiện hoặc ẩn API Key"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
                Key cá nhân được lưu ngay trên trình duyệt thiết bị này (IndexedDB) và gửi qua API route riêng khi phân tích ảnh hoặc chat.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-300">
                  Chọn model Gemini
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomModelMode((v) => !v)}
                    className="text-[10px] font-medium text-slate-400 hover:text-white"
                  >
                    {customModelMode ? "Chọn danh sách" : "Tự nhập mã"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleFetchModels()}
                    disabled={loadingModels || !hasAnyKey}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-300 transition active:scale-95 disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingModels ? "animate-spin" : ""}`} />
                    Tải từ Key
                  </button>
                </div>
              </div>

              {customModelMode ? (
                <input
                  type="text"
                  value={draft.geminiModel}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, geminiModel: e.target.value.trim() }))
                  }
                  placeholder="VD: gemini-4-neon, gemini-4-argon, gemini-helium..."
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
              ) : (
                <select
                  value={draft.geminiModel}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, geminiModel: e.target.value }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                >
                  {mergedModels.map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#0d111a]">
                      {m.label} ({m.id})
                    </option>
                  ))}
                </select>
              )}

              {modelsNote && (
                <p className="text-[10px] leading-relaxed text-cyan-300/90">
                  {modelsNote}
                </p>
              )}
              <p className="text-[10px] leading-relaxed text-slate-500">
                Mẹo: Dán API Key rồi bấm <strong className="text-slate-300">Tải từ Key</strong> để lấy đúng danh sách model mà tài khoản Google AI Studio của bạn được phép gọi.
              </p>
            </div>
          </section>

          {/* Daily Targets Section */}
          <section className="space-y-3 rounded-2xl border border-white/8 bg-white/[0.025] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Target className="h-4 w-4 text-emerald-400" />
              Mục tiêu dinh dưỡng mỗi ngày
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Tên hiển thị</label>
              <input
                type="text"
                value={draft.userName}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, userName: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-emerald-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Calo (kcal)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft.calorieTarget}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      calorieTarget: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-emerald-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Nước (ml)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  step={100}
                  value={draft.waterTargetMl}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      waterTargetMl: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-emerald-300">Protein (g)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft.proteinTarget}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      proteinTarget: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-emerald-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-sky-300">Carbs (g)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft.carbsTarget}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      carbsTarget: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-sky-400/60 focus:outline-none"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-xs text-amber-300">Fat / Chất béo (g)</label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={draft.fatTarget}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      fatTarget: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Data Management */}
          <section className="space-y-2.5 rounded-2xl border border-white/8 bg-white/[0.025] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="h-4 w-4 text-violet-400" />
              Dữ liệu & Sao lưu
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-slate-200 transition active:scale-95"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất JSON
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-xs font-medium text-slate-200 transition active:scale-95"
              >
                <Upload className="h-3.5 w-3.5" />
                Nhập JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            <button
              onClick={handleLoadDemo}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2.5 text-xs font-semibold text-cyan-300 transition active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Nạp dữ liệu mẫu 7 ngày
            </button>
            <button
              onClick={handleClear}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2.5 text-xs font-semibold text-rose-300 transition active:scale-95"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Xóa toàn bộ nhật ký
            </button>
          </section>
        </div>

        <div className="border-t border-white/8 p-4 safe-bottom">
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition active:scale-[0.98] disabled:opacity-60"
          >
            {saving ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </div>
      </div>
    </div>
  );
}
