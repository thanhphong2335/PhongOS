"use client";

import { useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  Sparkles,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Settings2,
} from "lucide-react";
import {
  AppSettings,
  DailyLog,
  FoodItemBreakdown,
  MEAL_TYPE_META,
  MealEntry,
  MealType,
} from "@/types/fitness";
import { compressImageFile, CompressedImage } from "@/lib/image";
import { makeId } from "@/lib/date";

interface FoodTabProps {
  log: DailyLog;
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onOpenSettings: () => void;
}

interface PendingAiDraft {
  name: string;
  mealType: MealType;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  multiplier: number;
  healthScore: number;
  assessment: string;
  suggestion: string;
  items: FoodItemBreakdown[];
  imageDataUrl: string;
}

const MEAL_ORDER: MealType[] = ["breakfast", "lunch", "dinner", "snack"];
const MULTIPLIERS = [0.5, 1, 1.5, 2];

export function FoodTab({
  log,
  settings,
  serverKeyConfigured,
  onUpdateLog,
  onOpenSettings,
}: FoodTabProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [scanMode, setScanMode] = useState<"meal" | "label">("meal");
  const [selectedImage, setSelectedImage] = useState<CompressedImage | null>(null);
  const [scanNote, setScanNote] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<PendingAiDraft | null>(null);

  const [showManualSheet, setShowManualSheet] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualType, setManualType] = useState<MealType>(guessMealType());
  const [manualCal, setManualCal] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");

  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);

  const hasApiKey = Boolean(settings.geminiApiKey.trim() || serverKeyConfigured);

  const totalCal = log.meals.reduce((s, m) => s + m.calories, 0);
  const totalP = log.meals.reduce((s, m) => s + m.protein, 0);
  const totalC = log.meals.reduce((s, m) => s + m.carbs, 0);
  const totalF = log.meals.reduce((s, m) => s + m.fat, 0);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setAiDraft(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.78);
      setSelectedImage(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể xử lý ảnh.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleAnalyzeFood() {
    if (!selectedImage) return;
    setAnalyzing(true);
    setErrorMsg(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = settings.geminiApiKey.trim();
      }
      const res = await fetch("/api/ai/analyze-food", {
        method: "POST",
        headers,
        body: JSON.stringify({
          imageBase64: selectedImage.base64,
          mimeType: selectedImage.mimeType,
          note: scanNote.trim(),
          model: settings.geminiModel,
          scanMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Phân tích thất bại. Vui lòng thử lại.");
        return;
      }
      const cals = data.totals?.calories ?? 0;
      const prot = data.totals?.protein ?? 0;
      const carb = data.totals?.carbs ?? 0;
      const fat = data.totals?.fat ?? 0;
      setAiDraft({
        name: data.mealName ?? "Món ăn",
        mealType: guessMealType(),
        baseCalories: cals,
        baseProtein: prot,
        baseCarbs: carb,
        baseFat: fat,
        calories: cals,
        protein: prot,
        carbs: carb,
        fat,
        multiplier: 1,
        healthScore: data.healthScore ?? 7,
        assessment: data.assessment ?? "",
        suggestion: data.suggestion ?? "",
        items: Array.isArray(data.items) ? data.items : [],
        imageDataUrl: selectedImage.dataUrl,
      });
    } catch {
      setErrorMsg("Lỗi mạng khi gọi Gemini Cloud AI. Hãy kiểm tra kết nối.");
    } finally {
      setAnalyzing(false);
    }
  }

  function applyMultiplier(mult: number) {
    setAiDraft((d) =>
      d
        ? {
            ...d,
            multiplier: mult,
            calories: Math.round(d.baseCalories * mult),
            protein: Math.round(d.baseProtein * mult),
            carbs: Math.round(d.baseCarbs * mult),
            fat: Math.round(d.baseFat * mult),
          }
        : d
    );
  }

  function handleSaveAiDraft() {
    if (!aiDraft) return;
    const entry: MealEntry = {
      id: makeId("meal"),
      mealType: aiDraft.mealType,
      name:
        aiDraft.multiplier !== 1
          ? `${aiDraft.name.trim() || "Món ăn"} (×${aiDraft.multiplier})`
          : aiDraft.name.trim() || "Món ăn",
      calories: Math.max(0, Math.round(Number(aiDraft.calories) || 0)),
      protein: Math.max(0, Math.round(Number(aiDraft.protein) || 0)),
      carbs: Math.max(0, Math.round(Number(aiDraft.carbs) || 0)),
      fat: Math.max(0, Math.round(Number(aiDraft.fat) || 0)),
      imageDataUrl: aiDraft.imageDataUrl,
      aiAnalysis: {
        healthScore: aiDraft.healthScore,
        assessment: aiDraft.assessment,
        suggestion: aiDraft.suggestion,
        items: aiDraft.items,
      },
      timestamp: Date.now(),
    };
    onUpdateLog((prev) => ({
      ...prev,
      meals: [...prev.meals, entry],
    }));
    setAiDraft(null);
    setSelectedImage(null);
    setScanNote("");
  }

  function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!manualName.trim()) return;
    const entry: MealEntry = {
      id: makeId("meal"),
      mealType: manualType,
      name: manualName.trim(),
      calories: Math.max(0, Math.round(Number(manualCal) || 0)),
      protein: Math.max(0, Math.round(Number(manualP) || 0)),
      carbs: Math.max(0, Math.round(Number(manualC) || 0)),
      fat: Math.max(0, Math.round(Number(manualF) || 0)),
      timestamp: Date.now(),
    };
    onUpdateLog((prev) => ({
      ...prev,
      meals: [...prev.meals, entry],
    }));
    setManualName("");
    setManualCal("");
    setManualP("");
    setManualC("");
    setManualF("");
    setShowManualSheet(false);
  }

  function deleteMeal(id: string) {
    onUpdateLog((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Totals Strip */}
      <div className="glass-card grid grid-cols-4 gap-2 rounded-3xl p-3.5 text-center">
        <div>
          <p className="text-[10px] text-slate-400">Calo</p>
          <p className="text-base font-extrabold tabular-nums text-white">{totalCal}</p>
          <p className="text-[9px] text-slate-500">/{settings.calorieTarget}</p>
        </div>
        <div>
          <p className="text-[10px] text-emerald-300">Protein</p>
          <p className="text-base font-extrabold tabular-nums text-emerald-300">{totalP}g</p>
          <p className="text-[9px] text-slate-500">/{settings.proteinTarget}g</p>
        </div>
        <div>
          <p className="text-[10px] text-sky-300">Carbs</p>
          <p className="text-base font-extrabold tabular-nums text-sky-300">{totalC}g</p>
          <p className="text-[9px] text-slate-500">/{settings.carbsTarget}g</p>
        </div>
        <div>
          <p className="text-[10px] text-amber-300">Fat</p>
          <p className="text-base font-extrabold tabular-nums text-amber-300">{totalF}g</p>
          <p className="text-[9px] text-slate-500">/{settings.fatTarget}g</p>
        </div>
      </div>

      {/* Hero Gemini AI Food Scanner */}
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 via-[#101826] to-cyan-950/50 p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Gemini Cloud Vision
            </div>
            <h2 className="mt-1.5 text-base font-extrabold text-white">
              {scanMode === "meal"
                ? "Phân tích ảnh thức ăn bằng AI"
                : "Đọc nhãn Nutrition Facts"}
            </h2>
            <p className="text-xs text-slate-400">
              {scanMode === "meal"
                ? "Chụp hoặc tải ảnh bữa ăn để tự ước lượng Calo & Macro"
                : "Chụp bảng thành phần sau bao bì thực phẩm để đọc số chuẩn xác"}
            </p>
          </div>
          {!hasApiKey && (
            <button
              onClick={onOpenSettings}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-semibold text-amber-300 active:scale-95"
            >
              <Settings2 className="h-3 w-3" />
              Cắm Key
            </button>
          )}
        </div>

        {/* Scan Mode Toggle */}
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-black/25 p-1">
          <button
            onClick={() => setScanMode("meal")}
            className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
              scanMode === "meal"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            🍽️ Ảnh món ăn
          </button>
          <button
            onClick={() => setScanMode("label")}
            className={`rounded-xl py-1.5 text-[11px] font-bold transition ${
              scanMode === "label"
                ? "bg-cyan-400 text-slate-950"
                : "text-slate-400 hover:text-white"
            }`}
          >
            🏷️ Nhãn dinh dưỡng
          </button>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileSelect}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        {!selectedImage && !aiDraft && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => cameraInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 py-3.5 text-slate-950 shadow-lg shadow-emerald-500/20 transition active:scale-95"
            >
              <Camera className="h-5 w-5" />
              <span className="text-xs font-extrabold">Chụp ảnh</span>
            </button>
            <button
              onClick={() => galleryInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/15 bg-white/8 py-3.5 text-white transition active:scale-95"
            >
              <ImagePlus className="h-5 w-5 text-cyan-300" />
              <span className="text-xs font-bold">Chọn từ thư viện</span>
            </button>
          </div>
        )}

        {selectedImage && !aiDraft && (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedImage.dataUrl}
                alt="Ảnh đã chọn"
                className="max-h-60 w-full object-cover"
              />
              <button
                onClick={() => {
                  setSelectedImage(null);
                  setErrorMsg(null);
                }}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-sm"
                aria-label="Hủy ảnh"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={scanNote}
              onChange={(e) => setScanNote(e.target.value)}
              placeholder={
                scanMode === "meal"
                  ? "Ghi chú thêm (VD: 1.5 chén cơm, không mỡ hành...)"
                  : "Ghi chú thêm (VD: tính cho 1 muỗng / 100g...)"
              }
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-400 focus:border-emerald-400/60 focus:outline-none"
            />

            {analyzing && (
              <div className="space-y-2 rounded-2xl border border-emerald-500/20 bg-black/30 p-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {scanMode === "meal"
                    ? "Gemini AI đang phân tích từng thành phần món ăn..."
                    : "Gemini AI đang đọc bảng giá trị dinh dưỡng..."}
                </div>
                <div className="h-2 w-full rounded-full shimmer-bar" />
                <div className="h-2 w-2/3 rounded-full shimmer-bar" />
              </div>
            )}

            <button
              onClick={handleAnalyzeFood}
              disabled={analyzing}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg transition active:scale-[0.98] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {analyzing ? "Đang phân tích..." : "Phân tích bằng Gemini AI"}
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/15 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div className="flex-1">
              <p>{errorMsg}</p>
              {!hasApiKey && (
                <button
                  onClick={onOpenSettings}
                  className="mt-1.5 font-bold text-amber-300 underline"
                >
                  Mở Cài đặt để nhập Gemini API Key
                </button>
              )}
            </div>
          </div>
        )}

        {aiDraft && (
          <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#0b1019]/95 p-3.5">
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={aiDraft.imageDataUrl}
                alt={aiDraft.name}
                className="h-16 w-16 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Điểm dinh dưỡng: {aiDraft.healthScore}/10
                  </span>
                  <button
                    onClick={() => setAiDraft(null)}
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={aiDraft.name}
                  onChange={(e) =>
                    setAiDraft((d) => (d ? { ...d, name: e.target.value } : d))
                  }
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-sm font-bold text-white focus:border-emerald-400/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Serving Multiplier */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/[0.03] px-2.5 py-1.5">
              <span className="text-[10px] font-semibold text-slate-400">
                Khẩu phần:
              </span>
              <div className="flex gap-1.5">
                {MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    onClick={() => applyMultiplier(m)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                      aiDraft.multiplier === m
                        ? "bg-cyan-400 text-slate-950"
                        : "bg-white/5 text-slate-300"
                    }`}
                  >
                    {m}×
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {MEAL_ORDER.map((type) => (
                <button
                  key={type}
                  onClick={() =>
                    setAiDraft((d) => (d ? { ...d, mealType: type } : d))
                  }
                  className={`rounded-xl py-1.5 text-[10px] font-semibold transition ${
                    aiDraft.mealType === type
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-white/5 text-slate-400"
                  }`}
                >
                  {MEAL_TYPE_META[type].emoji}{" "}
                  {MEAL_TYPE_META[type].label.replace("Bữa ", "").replace("Ăn ", "")}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2">
              <EditableMacro
                label="Calo"
                value={aiDraft.calories}
                onChange={(v) =>
                  setAiDraft((d) =>
                    d ? { ...d, calories: v, baseCalories: Math.round(v / d.multiplier) } : d
                  )
                }
              />
              <EditableMacro
                label="Protein"
                value={aiDraft.protein}
                accent="text-emerald-300"
                onChange={(v) =>
                  setAiDraft((d) =>
                    d ? { ...d, protein: v, baseProtein: Math.round(v / d.multiplier) } : d
                  )
                }
              />
              <EditableMacro
                label="Carbs"
                value={aiDraft.carbs}
                accent="text-sky-300"
                onChange={(v) =>
                  setAiDraft((d) =>
                    d ? { ...d, carbs: v, baseCarbs: Math.round(v / d.multiplier) } : d
                  )
                }
              />
              <EditableMacro
                label="Fat"
                value={aiDraft.fat}
                accent="text-amber-300"
                onChange={(v) =>
                  setAiDraft((d) =>
                    d ? { ...d, fat: v, baseFat: Math.round(v / d.multiplier) } : d
                  )
                }
              />
            </div>

            {aiDraft.items.length > 0 && (
              <div className="space-y-1.5 rounded-xl bg-white/[0.03] p-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Chi tiết ước lượng
                </p>
                {aiDraft.items.map((item, idx) => (
                  <div
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between text-[11px]"
                  >
                    <span className="min-w-0 truncate pr-2 text-slate-200">
                      • {item.name}{" "}
                      <span className="text-slate-500">({item.portion})</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-300">
                      {item.calories} kcal
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(aiDraft.assessment || aiDraft.suggestion) && (
              <div className="space-y-1 rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-2.5 text-[11px] leading-relaxed text-cyan-100">
                {aiDraft.assessment && <p>{aiDraft.assessment}</p>}
                {aiDraft.suggestion && (
                  <p className="font-semibold text-emerald-300">
                    💡 {aiDraft.suggestion}
                  </p>
                )}
              </div>
            )}

            <button
              onClick={handleSaveAiDraft}
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3 text-sm font-extrabold text-slate-950 transition active:scale-[0.98]"
            >
              Lưu vào nhật ký hôm nay
            </button>
          </div>
        )}
      </section>

      <button
        onClick={() => setShowManualSheet(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] py-3 text-xs font-bold text-slate-200 transition active:scale-[0.98]"
      >
        <Plus className="h-4 w-4 text-emerald-400" />
        Nhập món ăn thủ công
      </button>

      <div className="space-y-3">
        {MEAL_ORDER.map((type) => {
          const meals = log.meals.filter((m) => m.mealType === type);
          if (meals.length === 0) return null;
          const groupCal = meals.reduce((s, m) => s + m.calories, 0);
          const meta = MEAL_TYPE_META[type];

          return (
            <section key={type} className="glass-card rounded-3xl p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className={`text-sm font-bold ${meta.accent}`}>
                  {meta.emoji} {meta.label}
                </h3>
                <span className="text-xs font-semibold tabular-nums text-slate-400">
                  {groupCal} kcal
                </span>
              </div>

              <div className="space-y-2.5">
                {meals.map((meal) => {
                  const isExpanded = expandedMealId === meal.id;
                  return (
                    <div
                      key={meal.id}
                      className="rounded-2xl border border-white/6 bg-[#0a0e16] p-2.5"
                    >
                      <div className="flex items-center gap-3">
                        {meal.imageDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={meal.imageDataUrl}
                            alt={meal.name}
                            onClick={() =>
                              setExpandedMealId(isExpanded ? null : meal.id)
                            }
                            className="h-12 w-12 shrink-0 cursor-pointer rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/5 text-lg">
                            {meta.emoji}
                          </div>
                        )}
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() =>
                            setExpandedMealId(isExpanded ? null : meal.id)
                          }
                        >
                          <p className="truncate text-sm font-semibold text-white">
                            {meal.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                            <span className="text-slate-200">{meal.calories} kcal</span>
                            <span className="text-emerald-300">P {meal.protein}g</span>
                            <span className="text-sky-300">C {meal.carbs}g</span>
                            <span className="text-amber-300">F {meal.fat}g</span>
                            {meal.aiAnalysis && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300">
                                AI {meal.aiAnalysis.healthScore}/10
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => deleteMeal(meal.id)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                          aria-label="Xóa món"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {isExpanded && meal.aiAnalysis && (
                        <div className="mt-2.5 space-y-1.5 border-t border-white/8 pt-2.5 text-[11px] text-slate-300">
                          {meal.aiAnalysis.assessment && (
                            <p>{meal.aiAnalysis.assessment}</p>
                          )}
                          {meal.aiAnalysis.suggestion && (
                            <p className="text-emerald-300">
                              💡 {meal.aiAnalysis.suggestion}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {log.meals.length === 0 && (
          <div className="glass-card rounded-3xl px-5 py-8 text-center">
            <p className="text-sm font-semibold text-white">Chưa ghi món ăn nào hôm nay</p>
            <p className="mt-1 text-xs text-slate-400">
              Hãy chụp ảnh bữa ăn / nhãn dinh dưỡng để Gemini AI phân tích tự động.
            </p>
          </div>
        )}
      </div>

      {showManualSheet && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowManualSheet(false)} />
          <form
            onSubmit={handleManualAdd}
            className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Thêm món ăn thủ công</h2>
              <button
                type="button"
                onClick={() => setShowManualSheet(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {MEAL_ORDER.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setManualType(t)}
                  className={`rounded-xl py-2 text-[10px] font-semibold ${
                    manualType === t
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-white/5 text-slate-400"
                  }`}
                >
                  {MEAL_TYPE_META[t].emoji}{" "}
                  {MEAL_TYPE_META[t].label.replace("Bữa ", "").replace("Ăn ", "")}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Tên món (VD: Cơm ức gà, 1 muỗng Whey...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                inputMode="numeric"
                required
                value={manualCal}
                onChange={(e) => setManualCal(e.target.value)}
                placeholder="Calo (kcal)"
                className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                value={manualP}
                onChange={(e) => setManualP(e.target.value)}
                placeholder="Protein (g)"
                className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                value={manualC}
                onChange={(e) => setManualC(e.target.value)}
                placeholder="Carbs (g)"
                className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
              />
              <input
                type="number"
                inputMode="numeric"
                value={manualF}
                onChange={(e) => setManualF(e.target.value)}
                placeholder="Fat (g)"
                className="rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-bold text-slate-950 active:scale-[0.98]"
            >
              Thêm vào nhật ký
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function EditableMacro({
  label,
  value,
  accent = "text-white",
  onChange,
}: {
  label: string;
  value: number;
  accent?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/[0.03] p-1.5 text-center">
      <p className={`text-[10px] font-semibold ${accent}`}>{label}</p>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))}
        className="mt-0.5 w-full bg-transparent text-center text-sm font-extrabold tabular-nums text-white focus:outline-none"
      />
    </div>
  );
}

function guessMealType(): MealType {
  const hour = new Date().getHours();
  if (hour < 10) return "breakfast";
  if (hour < 14) return "lunch";
  if (hour < 17) return "snack";
  return "dinner";
}
