"use client";

import { useMemo, useState } from "react";
import { Calculator, Disc3, X } from "lucide-react";

interface GymCalculatorsSheetProps {
  open: boolean;
  onClose: () => void;
}

const PLATES = [
  { weight: 25, color: "bg-rose-500 border-rose-300", h: "h-16" },
  { weight: 20, color: "bg-blue-500 border-blue-300", h: "h-14" },
  { weight: 15, color: "bg-amber-400 border-amber-200 text-slate-950", h: "h-12" },
  { weight: 10, color: "bg-emerald-500 border-emerald-300", h: "h-11" },
  { weight: 5, color: "bg-slate-200 border-white text-slate-950", h: "h-9" },
  { weight: 2.5, color: "bg-slate-600 border-slate-400", h: "h-8" },
  { weight: 1.25, color: "bg-zinc-700 border-zinc-500", h: "h-7" },
];

export function GymCalculatorsSheet({ open, onClose }: GymCalculatorsSheetProps) {
  const [tab, setTab] = useState<"plates" | "1rm">("plates");

  // Plate calculator state
  const [targetWeight, setTargetWeight] = useState(80);
  const [barWeight, setBarWeight] = useState(20);

  // 1RM state
  const [liftWeight, setLiftWeight] = useState(60);
  const [liftReps, setLiftReps] = useState(8);

  const plateBreakdown = useMemo(() => {
    const perSideTarget = Math.max(0, (targetWeight - barWeight) / 2);
    let remaining = Math.round(perSideTarget * 100) / 100;
    const used: Array<{ weight: number; count: number; color: string; h: string }> = [];

    for (const plate of PLATES) {
      const count = Math.floor((remaining + 1e-6) / plate.weight);
      if (count > 0) {
        used.push({ ...plate, count });
        remaining = Math.round((remaining - count * plate.weight) * 100) / 100;
      }
    }
    const perSideActual = used.reduce((s, p) => s + p.weight * p.count, 0);
    return {
      used,
      perSideActual,
      totalActual: barWeight + perSideActual * 2,
      leftover: remaining,
    };
  }, [targetWeight, barWeight]);

  const epley1RM = useMemo(() => {
    const w = Math.max(0, liftWeight);
    const r = Math.max(1, liftReps);
    if (r === 1) return w;
    return Math.round(w * (1 + r / 30) * 10) / 10;
  }, [liftWeight, liftReps]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl no-scrollbar">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Công cụ tính tạ Gym</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
          <button
            onClick={() => setTab("plates")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === "plates" ? "bg-cyan-500 text-slate-950" : "text-slate-400"
            }`}
          >
            Chia bánh tạ
          </button>
          <button
            onClick={() => setTab("1rm")}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === "1rm" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
            }`}
          >
            Tính 1RM tối đa
          </button>
        </div>

        {tab === "plates" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Mức tạ mục tiêu (kg)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step={2.5}
                  value={targetWeight}
                  onChange={(e) => setTargetWeight(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-base font-bold text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Trọng lượng thanh đòn
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {[20, 15, 10].map((bw) => (
                    <button
                      key={bw}
                      onClick={() => setBarWeight(bw)}
                      className={`rounded-xl border py-2.5 text-xs font-bold ${
                        barWeight === bw
                          ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                          : "border-white/10 bg-white/5 text-slate-400"
                      }`}
                    >
                      {bw}kg
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[40, 60, 70, 80, 90, 100, 120].map((w) => (
                <button
                  key={w}
                  onClick={() => setTargetWeight(w)}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold text-slate-300 active:scale-95"
                >
                  {w} kg
                </button>
              ))}
            </div>

            {/* Visual Plates per side */}
            <div className="rounded-2xl border border-white/10 bg-[#080b12] p-4">
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300">
                  Lắp MỖI BÊN thanh đòn:
                </span>
                <span className="font-bold text-cyan-300">
                  {plateBreakdown.perSideActual} kg / bên
                </span>
              </div>

              {plateBreakdown.used.length > 0 ? (
                <>
                  <div className="flex min-h-[76px] items-center justify-center gap-1 overflow-x-auto pb-2">
                    <div className="h-3 w-8 rounded-l bg-slate-500" />
                    {plateBreakdown.used.flatMap((p) =>
                      Array.from({ length: p.count }, (_, idx) => (
                        <div
                          key={`${p.weight}-${idx}`}
                          className={`flex w-7 shrink-0 items-center justify-center rounded-md border text-[9px] font-extrabold shadow ${p.color} ${p.h}`}
                        >
                          {p.weight}
                        </div>
                      ))
                    )}
                    <div className="h-3 w-4 rounded-r bg-slate-400" />
                  </div>

                  <div className="mt-3 space-y-1.5 border-t border-white/8 pt-3">
                    {plateBreakdown.used.map((p) => (
                      <div
                        key={p.weight}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-2 text-slate-200">
                          <Disc3 className="h-3.5 w-3.5 text-cyan-400" />
                          Bánh <strong>{p.weight} kg</strong>
                        </span>
                        <span className="font-bold text-white">× {p.count} cái/bên</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="py-4 text-center text-xs text-slate-400">
                  Chỉ cần thanh đòn {barWeight} kg (không cần thêm bánh tạ).
                </p>
              )}

              <div className="mt-3 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-[11px]">
                <span className="text-slate-400">Tổng thực tế cả đòn:</span>
                <span className="font-bold text-emerald-300">
                  {plateBreakdown.totalActual} kg
                  {plateBreakdown.leftover > 0 && ` (thiếu ${plateBreakdown.leftover * 2}kg)`}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Mức tạ đã nâng (kg)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  value={liftWeight}
                  onChange={(e) => setLiftWeight(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-base font-bold text-white focus:border-emerald-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Số rep thực hiện</label>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={30}
                  value={liftReps}
                  onChange={(e) => setLiftReps(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-base font-bold text-white focus:border-emerald-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 to-cyan-500/10 p-4 text-center">
              <p className="text-xs text-emerald-200">Ước tính 1RM tối đa (Epley)</p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums text-white">
                {epley1RM} <span className="text-base font-semibold text-emerald-300">kg</span>
              </p>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-white/8 bg-[#080b12] p-3">
              {[
                { pct: 95, reps: "1–2 rep", desc: "Sức mạnh tối đa" },
                { pct: 90, reps: "3–4 rep", desc: "Sức mạnh" },
                { pct: 85, reps: "5–6 rep", desc: "Sức mạnh & cơ" },
                { pct: 80, reps: "7–8 rep", desc: "Tăng cơ (Hypertrophy)" },
                { pct: 75, reps: "9–10 rep", desc: "Tăng cơ chuẩn" },
                { pct: 70, reps: "11–12 rep", desc: "Bơm cơ / sức bền" },
              ].map((row) => (
                <div
                  key={row.pct}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs odd:bg-white/[0.02]"
                >
                  <span className="font-bold text-cyan-300">{row.pct}%</span>
                  <span className="font-semibold text-white">
                    {(Math.round((epley1RM * row.pct) / 100 * 2) / 2).toFixed(1)} kg
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {row.reps} • {row.desc}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
