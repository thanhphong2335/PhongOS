"use client";

import {
  CheckCircle2,
  Dumbbell,
  Wallet,
  NotebookPen,
  Repeat,
  Wrench,
  X,
  Sparkles,
} from "lucide-react";
import { ModuleId } from "@/types/hub";

interface HubSwitcherSheetProps {
  open: boolean;
  activeModule: ModuleId;
  onSelectModule: (mod: ModuleId) => void;
  onClose: () => void;
}

const MODULES: Array<{
  id: ModuleId;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  iconActive: string;
}> = [
  {
    id: "fitness",
    name: "Gym & Dinh dưỡng",
    description: "Tracklog lịch tập, Rest Timer, chia bánh tạ, TDEE, check dáng & Gemini AI soi ảnh món ăn/nhãn",
    icon: Dumbbell,
    accent: "from-emerald-500/20 to-cyan-500/20 border-emerald-500/40",
    iconActive: "border-emerald-400/30 bg-emerald-500/20 text-emerald-300",
  },
  {
    id: "finance",
    name: "Tài chính (Làm, Dạy & Chi tiêu)",
    description: "Tổng thu nhập dự kiến, lịch chấm công & dạy học riêng từng học sinh, xuất ảnh báo học phí + quản lý chi tiêu AI",
    icon: Wallet,
    accent: "from-indigo-500/20 to-amber-500/15 border-indigo-500/40",
    iconActive: "border-indigo-400/30 bg-indigo-500/20 text-indigo-300",
  },
  {
    id: "habits",
    name: "Thói quen & Pomodoro",
    description: "Chuỗi streak hàng ngày, lưới 7 ngày & đồng hồ tập trung Pomodoro có chuông báo",
    icon: Repeat,
    accent: "from-violet-500/20 to-fuchsia-500/15 border-violet-500/40",
    iconActive: "border-violet-400/30 bg-violet-500/20 text-violet-300",
  },
  {
    id: "notes",
    name: "Ghi chú, To-do & Quét AI",
    description: "Nhờ AI dọn checklist thông minh, lưu ghi chú & chụp tài liệu dịch/tóm tắt/OCR",
    icon: NotebookPen,
    accent: "from-sky-500/20 to-indigo-500/15 border-sky-500/40",
    iconActive: "border-sky-400/30 bg-sky-500/20 text-sky-300",
  },
  {
    id: "tools",
    name: "Tiện ích bỏ túi",
    description: "Ví QR ngân hàng (VietQR/offline), chia tiền nhóm gửi Zalo & danh sách đi chợ",
    icon: Wrench,
    accent: "from-cyan-500/20 to-teal-500/15 border-cyan-500/40",
    iconActive: "border-cyan-400/30 bg-cyan-500/20 text-cyan-300",
  },
];

export function HubSwitcherSheet({
  open,
  activeModule,
  onSelectModule,
  onClose,
}: HubSwitcherSheetProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative z-10 max-h-[88dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-[#0f131c] p-5 pb-8 safe-bottom shadow-2xl no-scrollbar">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/15" />

        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              PhongOS Super-App
            </h2>
            <p className="text-xs text-slate-400">
              Tất cả công cụ cá nhân hàng ngày trong 1 ứng dụng
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-slate-300 transition active:scale-95 hover:bg-white/10"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            const isActive = mod.id === activeModule;
            return (
              <button
                key={mod.id}
                onClick={() => {
                  onSelectModule(mod.id);
                  onClose();
                }}
                className={`w-full rounded-2xl border bg-gradient-to-br p-3.5 text-left transition active:scale-[0.98] ${
                  isActive
                    ? mod.accent
                    : "border-white/10 from-white/[0.03] to-white/[0.01] hover:border-white/20"
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                      isActive
                        ? mod.iconActive
                        : "border-white/10 bg-white/5 text-slate-300"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">{mod.name}</span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Đang mở
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">
                      {mod.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
