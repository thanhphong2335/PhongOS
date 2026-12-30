"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Scale,
  Trash2,
  X,
  Calculator,
} from "lucide-react";
import { AppSettings, DailyLog } from "@/types/fitness";
import { ActivityLevel, BodyPhoto, BodyProfile, FitnessGoalType } from "@/types/hub";
import {
  deleteBodyPhoto,
  getBodyPhotos,
  getBodyProfile,
  saveBodyPhoto,
  saveBodyProfile,
} from "@/lib/storage";
import { formatShortDate, getTodayKey, makeId } from "@/lib/date";
import { compressImageFile } from "@/lib/image";

interface BodyTrackerSectionProps {
  currentLog: DailyLog;
  allLogs: DailyLog[];
  settings: AppSettings;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onApplyTargets: (next: AppSettings) => Promise<void>;
}

const ACTIVITY_FACTORS: Record<ActivityLevel, { label: string; factor: number }> = {
  sedentary: { label: "Ít vận động (văn phòng)", factor: 1.2 },
  light: { label: "Nhẹ (tập 1–3 buổi/tuần)", factor: 1.375 },
  moderate: { label: "Vừa (tập 3–5 buổi/tuần)", factor: 1.55 },
  active: { label: "Nặng (tập 6–7 buổi/tuần)", factor: 1.725 },
  very_active: { label: "Rất nặng (lao động + tập)", factor: 1.9 },
};

const GOAL_DELTA: Record<FitnessGoalType, { label: string; delta: number; protPerKg: number }> = {
  cut: { label: "Giảm mỡ (-400 kcal)", delta: -400, protPerKg: 2.1 },
  maintain: { label: "Giữ cân", delta: 0, protPerKg: 1.8 },
  bulk: { label: "Tăng cơ (+300 kcal)", delta: 300, protPerKg: 2.0 },
};

export function BodyTrackerSection({
  currentLog,
  allLogs,
  settings,
  onUpdateLog,
  onApplyTargets,
}: BodyTrackerSectionProps) {
  const [profile, setProfile] = useState<BodyProfile>({
    gender: "male",
    age: 24,
    heightCm: 172,
    weightKg: 70,
    activity: "moderate",
    goal: "maintain",
  });
  const [weightInput, setWeightInput] = useState(
    currentLog.bodyWeightKg ? String(currentLog.bodyWeightKg) : ""
  );
  const [photos, setPhotos] = useState<BodyPhoto[]>([]);
  const [appliedToast, setAppliedToast] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<BodyPhoto | null>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setWeightInput(currentLog.bodyWeightKg ? String(currentLog.bodyWeightKg) : "");
  }, [currentLog.date, currentLog.bodyWeightKg]);

  useEffect(() => {
    void (async () => {
      const [p, ph] = await Promise.all([getBodyProfile(), getBodyPhotos()]);
      setProfile(p);
      setPhotos(ph);
    })();
  }, []);

  const weightHistory = useMemo(() => {
    return allLogs
      .filter((l) => typeof l.bodyWeightKg === "number" && l.bodyWeightKg > 0)
      .slice(-14)
      .map((l) => ({ date: l.date, weight: l.bodyWeightKg as number }));
  }, [allLogs]);

  const tdeeStats = useMemo(() => {
    const { gender, age, heightCm, weightKg, activity, goal } = profile;
    const bmr =
      gender === "male"
        ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
        : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    const tdee = Math.round(bmr * (ACTIVITY_FACTORS[activity]?.factor ?? 1.55));
    const goalMeta = GOAL_DELTA[goal] ?? GOAL_DELTA.maintain;
    const targetCalories = Math.max(1200, Math.round((tdee + goalMeta.delta) / 10) * 10);
    const protein = Math.round(weightKg * goalMeta.protPerKg);
    const fat = Math.round((targetCalories * 0.25) / 9);
    const carbs = Math.max(50, Math.round((targetCalories - protein * 4 - fat * 9) / 4));
    return { bmr: Math.round(bmr), tdee, targetCalories, protein, carbs, fat };
  }, [profile]);

  function handleSaveWeight() {
    const w = Number(weightInput);
    if (!Number.isFinite(w) || w <= 20 || w >= 300) return;
    const rounded = Math.round(w * 10) / 10;
    onUpdateLog((prev) => ({ ...prev, bodyWeightKg: rounded }));
    const nextProfile = { ...profile, weightKg: rounded };
    setProfile(nextProfile);
    void saveBodyProfile(nextProfile);
  }

  function updateProfile(patch: Partial<BodyProfile>) {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      void saveBodyProfile(next);
      return next;
    });
  }

  async function handleApplyTdee() {
    await onApplyTargets({
      ...settings,
      calorieTarget: tdeeStats.targetCalories,
      proteinTarget: tdeeStats.protein,
      carbsTarget: tdeeStats.carbs,
      fatTarget: tdeeStats.fat,
    });
    setAppliedToast(true);
    window.setTimeout(() => setAppliedToast(false), 2500);
  }

  async function handleUploadBodyPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 960, 0.78);
      const photo: BodyPhoto = {
        id: makeId("bp"),
        date: getTodayKey(),
        weightKg: currentLog.bodyWeightKg ?? profile.weightKg,
        imageDataUrl: compressed.dataUrl,
        createdAt: Date.now(),
      };
      await saveBodyPhoto(photo);
      setPhotos((prev) => [photo, ...prev]);
    } finally {
      e.target.value = "";
    }
  }

  async function handleDeletePhoto(id: string) {
    await deleteBodyPhoto(id);
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    if (previewPhoto?.id === id) setPreviewPhoto(null);
  }

  const minW = weightHistory.length ? Math.min(...weightHistory.map((p) => p.weight)) - 1 : 0;
  const maxW = weightHistory.length ? Math.max(...weightHistory.map((p) => p.weight)) + 1 : 100;

  return (
    <div className="space-y-4">
      {/* Daily Weight Check-in */}
      <section className="glass-card rounded-3xl p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Cân nặng hôm nay</h3>
          </div>
          {currentLog.bodyWeightKg && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
              {currentLog.bodyWeightKg} kg
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={weightInput}
            onChange={(e) => setWeightInput(e.target.value)}
            placeholder="Nhập cân nặng buổi sáng (kg)..."
            className="flex-1 rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm font-bold text-white placeholder:font-normal placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
          />
          <button
            onClick={handleSaveWeight}
            className="rounded-xl bg-emerald-500 px-4 text-xs font-bold text-slate-950 active:scale-95"
          >
            Lưu
          </button>
        </div>

        {weightHistory.length >= 2 && (
          <div className="mt-4">
            <div className="flex h-24 items-end gap-1.5">
              {weightHistory.map((pt) => {
                const pct = Math.max(
                  12,
                  ((pt.weight - minW) / Math.max(0.5, maxW - minW)) * 100
                );
                return (
                  <div key={pt.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-[8px] tabular-nums text-emerald-300">
                      {pt.weight}
                    </span>
                    <div
                      className="w-full rounded-t-md bg-gradient-to-t from-emerald-600 to-cyan-300"
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[8px] text-slate-500">
                      {formatShortDate(pt.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* BMR & TDEE Auto Calculator */}
      <section className="glass-card space-y-3 rounded-3xl p-4">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-white">Tính TDEE & Gợi ý Macro</h3>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => updateProfile({ gender: "male" })}
            className={`rounded-xl border py-2 text-xs font-bold ${
              profile.gender === "male"
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                : "border-white/10 bg-white/5 text-slate-400"
            }`}
          >
            Nam
          </button>
          <button
            onClick={() => updateProfile({ gender: "female" })}
            className={`rounded-xl border py-2 text-xs font-bold ${
              profile.gender === "female"
                ? "border-pink-400 bg-pink-500/20 text-pink-200"
                : "border-white/10 bg-white/5 text-slate-400"
            }`}
          >
            Nữ
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Tuổi</label>
            <input
              type="number"
              inputMode="numeric"
              value={profile.age}
              onChange={(e) => updateProfile({ age: Math.max(12, Number(e.target.value) || 20) })}
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-2.5 py-2 text-sm font-bold text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Cao (cm)</label>
            <input
              type="number"
              inputMode="numeric"
              value={profile.heightCm}
              onChange={(e) =>
                updateProfile({ heightCm: Math.max(120, Number(e.target.value) || 170) })
              }
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-2.5 py-2 text-sm font-bold text-white focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10px] text-slate-400">Nặng (kg)</label>
            <input
              type="number"
              inputMode="decimal"
              value={profile.weightKg}
              onChange={(e) =>
                updateProfile({ weightKg: Math.max(30, Number(e.target.value) || 70) })
              }
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-2.5 py-2 text-sm font-bold text-white focus:outline-none"
            />
          </div>
        </div>

        <select
          value={profile.activity}
          onChange={(e) => updateProfile({ activity: e.target.value as ActivityLevel })}
          className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-xs text-white focus:outline-none"
        >
          {(Object.keys(ACTIVITY_FACTORS) as ActivityLevel[]).map((k) => (
            <option key={k} value={k} className="bg-[#0d111a]">
              {ACTIVITY_FACTORS[k].label}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(GOAL_DELTA) as FitnessGoalType[]).map((g) => (
            <button
              key={g}
              onClick={() => updateProfile({ goal: g })}
              className={`rounded-xl border px-1.5 py-2 text-[10px] font-bold transition ${
                profile.goal === g
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                  : "border-white/8 bg-white/5 text-slate-400"
              }`}
            >
              {GOAL_DELTA[g].label.split(" (")[0]}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-3">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>BMR: {tdeeStats.bmr} kcal</span>
            <span>TDEE: <strong className="text-white">{tdeeStats.tdee} kcal</strong></span>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
            <div className="rounded-xl bg-black/30 py-2">
              <p className="text-[9px] text-slate-400">Mục tiêu</p>
              <p className="text-xs font-extrabold text-white">{tdeeStats.targetCalories}</p>
            </div>
            <div className="rounded-xl bg-black/30 py-2">
              <p className="text-[9px] text-emerald-300">Protein</p>
              <p className="text-xs font-extrabold text-emerald-300">{tdeeStats.protein}g</p>
            </div>
            <div className="rounded-xl bg-black/30 py-2">
              <p className="text-[9px] text-sky-300">Carbs</p>
              <p className="text-xs font-extrabold text-sky-300">{tdeeStats.carbs}g</p>
            </div>
            <div className="rounded-xl bg-black/30 py-2">
              <p className="text-[9px] text-amber-300">Fat</p>
              <p className="text-xs font-extrabold text-amber-300">{tdeeStats.fat}g</p>
            </div>
          </div>
          <button
            onClick={() => void handleApplyTdee()}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-2.5 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
          >
            <CheckCircle2 className="h-4 w-4" />
            {appliedToast ? "Đã áp dụng mục tiêu mới!" : "Áp dụng làm mục tiêu dinh dưỡng ngày"}
          </button>
        </div>
      </section>

      {/* Body Progress Photos */}
      <section className="glass-card rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-bold text-white">Ảnh check dáng theo tuần</h3>
          </div>
          <button
            onClick={() => photoInputRef.current?.click()}
            className="rounded-xl bg-violet-500/20 px-3 py-1.5 text-[11px] font-bold text-violet-300 active:scale-95"
          >
            + Thêm ảnh
          </button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadBodyPhoto}
            className="hidden"
          />
        </div>

        {photos.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5">
            {photos.map((p) => (
              <div
                key={p.id}
                className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#080b12]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.imageDataUrl}
                  alt={p.date}
                  onClick={() => setPreviewPhoto(p)}
                  className="h-40 w-full cursor-pointer object-cover"
                />
                <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px]">
                  <span className="font-semibold text-slate-200">
                    {formatShortDate(p.date)}
                  </span>
                  {p.weightKg && (
                    <span className="font-bold text-emerald-300">{p.weightKg} kg</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-5 text-center text-xs text-slate-500">
            Lưu ảnh check dáng hàng tuần ngay trên máy (riêng tư 100%, không tải lên cloud).
          </p>
        )}
      </section>

      {previewPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="relative w-full max-w-[400px] space-y-3">
            <div className="flex items-center justify-between text-white">
              <span className="text-sm font-bold">
                {formatShortDate(previewPhoto.date)}{" "}
                {previewPhoto.weightKg ? `• ${previewPhoto.weightKg} kg` : ""}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void handleDeletePhoto(previewPhoto.id)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-500/20 text-rose-300"
                  aria-label="Xóa ảnh"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPreviewPhoto(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewPhoto.imageDataUrl}
              alt="Ảnh check dáng"
              className="max-h-[75dvh] w-full rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
