"use client";

import { useEffect, useRef, useState } from "react";
import {
  Send,
  Sparkles,
  ImagePlus,
  Trash2,
  X,
  Loader2,
  Settings2,
  FileText,
} from "lucide-react";
import { AppSettings, ChatMessage, DailyLog } from "@/types/fitness";
import { compressImageFile, CompressedImage } from "@/lib/image";
import { makeId } from "@/lib/date";

interface AiCoachTabProps {
  log: DailyLog;
  settings: AppSettings;
  serverKeyConfigured: boolean;
  messages: ChatMessage[];
  onUpdateMessages: (next: ChatMessage[]) => void;
  onOpenSettings: () => void;
}

const QUICK_PROMPTS = [
  "Đánh giá lượng ăn & tập hôm nay giúp tôi",
  "Tôi còn thiếu bao nhiêu đạm, gợi ý món ăn tối Việt Nam",
  "Nên tăng tạ hay tăng rep cho buổi tập tiếp theo?",
  "Lên nhanh thực đơn 1 ngày giàu protein khoảng 2000 kcal",
];

export function AiCoachTab({
  log,
  settings,
  serverKeyConfigured,
  messages,
  onUpdateMessages,
  onOpenSettings,
}: AiCoachTabProps) {
  const [input, setInput] = useState("");
  const [attachContext, setAttachContext] = useState(true);
  const [attachment, setAttachment] = useState<CompressedImage | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const hasApiKey = Boolean(settings.geminiApiKey.trim() || serverKeyConfigured);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  function buildDailyContext(): string {
    const kcal = log.meals.reduce((s, m) => s + m.calories, 0);
    const p = log.meals.reduce((s, m) => s + m.protein, 0);
    const c = log.meals.reduce((s, m) => s + m.carbs, 0);
    const f = log.meals.reduce((s, m) => s + m.fat, 0);
    const mealList =
      log.meals.length > 0
        ? log.meals
            .map(
              (m) =>
                `- ${m.name} (${m.calories} kcal, P:${m.protein}g C:${m.carbs}g F:${m.fat}g)`
            )
            .join("\n")
        : "- Chưa ghi món ăn";
    const workoutList =
      log.workouts.length > 0
        ? log.workouts
            .map((w) => {
              const setsStr = w.sets
                .map((s) => `${s.weight}kg×${s.reps}${s.completed ? "✓" : ""}`)
                .join(", ");
              return `- ${w.name}: ${setsStr}`;
            })
            .join("\n")
        : "- Chưa ghi bài tập";
    const goalList =
      log.goals.length > 0
        ? log.goals
            .map((g) => `- [${g.completed ? "x" : " "}] ${g.title}`)
            .join("\n")
        : "- Chưa có mục tiêu";

    return [
      `Ngày: ${log.date}`,
      `Mục tiêu dinh dưỡng: ${settings.calorieTarget} kcal | P:${settings.proteinTarget}g | C:${settings.carbsTarget}g | F:${settings.fatTarget}g | Nước:${settings.waterTargetMl}ml`,
      `Đã nạp hôm nay: ${kcal} kcal | P:${p}g | C:${c}g | F:${f}g | Nước:${log.waterMl}ml`,
      `Các món đã ăn:\n${mealList}`,
      `Bài tập gym hôm nay:\n${workoutList}`,
      `Mục tiêu trong ngày:\n${goalList}`,
    ].join("\n\n");
  }

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1024, 0.78);
      setAttachment(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể tải ảnh.");
    } finally {
      e.target.value = "";
    }
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text && !attachment) return;
    if (loading) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: makeId("msg"),
      role: "user",
      text: text || "Phân tích giúp tôi bức ảnh này",
      imageDataUrl: attachment?.dataUrl,
      timestamp: Date.now(),
    };

    const currentAttachment = attachment;
    const nextMessages = [...messages, userMsg];
    onUpdateMessages(nextMessages);
    setInput("");
    setAttachment(null);
    setLoading(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = settings.geminiApiKey.trim();
      }

      const payloadMessages = nextMessages.slice(-12).map((m, idx, arr) => {
        const isLast = idx === arr.length - 1;
        return {
          role: m.role,
          text: m.text,
          imageBase64: isLast && currentAttachment ? currentAttachment.base64 : undefined,
          mimeType: isLast && currentAttachment ? currentAttachment.mimeType : undefined,
        };
      });

      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: payloadMessages,
          dailyContext: attachContext ? buildDailyContext() : undefined,
          model: settings.geminiModel,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "AI Coach không phản hồi.");
        return;
      }

      const modelMsg: ChatMessage = {
        id: makeId("msg"),
        role: "model",
        text: data.reply,
        timestamp: Date.now(),
      };
      onUpdateMessages([...nextMessages, modelMsg]);
    } catch {
      setErrorMsg("Lỗi kết nối tới Gemini Cloud AI.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-250px)] min-h-[380px] flex-col">
      {/* Top Bar */}
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <button
          onClick={() => setAttachContext((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
            attachContext
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-white/10 bg-white/5 text-slate-400"
          }`}
        >
          <FileText className="h-3 w-3" />
          Đính kèm log hôm nay {attachContext ? "BẬT" : "TẮT"}
        </button>

        {messages.length > 0 && (
          <button
            onClick={() => {
              if (window.confirm("Xóa lịch sử trò chuyện AI Coach?")) {
                onUpdateMessages([]);
              }
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-[11px] text-slate-400 hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
            Xóa chat
          </button>
        )}
      </div>

      {!hasApiKey && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <span>Chưa có Gemini API Key để chat AI.</span>
          <button
            onClick={onOpenSettings}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950"
          >
            <Settings2 className="h-3 w-3" />
            Cài đặt
          </button>
        </div>
      )}

      {/* Message List */}
      <div className="flex-1 space-y-3 overflow-y-auto px-1 pb-3 no-scrollbar">
        {messages.length === 0 && (
          <div className="glass-card rounded-3xl p-4 text-center">
            <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 text-emerald-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="text-sm font-bold text-white">Gemini AI Coach cá nhân</h2>
            <p className="mt-1 text-xs text-slate-400">
              Hỏi về thực đơn, kỹ thuật tập gym hoặc gửi ảnh món ăn. Bật{" "}
              <strong className="text-emerald-300">Đính kèm log hôm nay</strong> để AI tư vấn sát nhất!
            </p>
            <div className="mt-3 space-y-1.5 text-left">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  className="w-full rounded-xl border border-white/8 bg-white/[0.03] px-3 py-2 text-xs text-slate-200 transition active:scale-[0.99] hover:border-emerald-400/40"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "rounded-br-sm bg-gradient-to-br from-emerald-500 to-cyan-500 font-medium text-slate-950"
                  : "glass-card rounded-bl-sm text-slate-100"
              }`}
            >
              {msg.imageDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={msg.imageDataUrl}
                  alt="Ảnh đính kèm"
                  className="mb-2 max-h-44 w-full rounded-xl object-cover"
                />
              )}
              <FormattedMessage text={msg.text} isUser={msg.role === "user"} />
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="glass-card flex items-center gap-2 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-emerald-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang suy nghĩ...
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Attachment Preview */}
      {attachment && (
        <div className="mb-2 flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={attachment.dataUrl}
            alt="Ảnh chuẩn bị gửi"
            className="h-11 w-11 rounded-lg object-cover"
          />
          <span className="flex-1 text-xs text-slate-300">Đã đính kèm 1 ảnh</span>
          <button
            onClick={() => setAttachment(null)}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-slate-300"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex items-center gap-2 pb-2"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleAttach}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cyan-300 transition active:scale-95"
          aria-label="Đính kèm ảnh"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi AI Coach về gym & ăn uống..."
          className="h-11 flex-1 rounded-2xl border border-white/10 bg-[#121722] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || (!input.trim() && !attachment)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 transition active:scale-95 disabled:opacity-40"
          aria-label="Gửi tin nhắn"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

function FormattedMessage({ text, isUser }: { text: string; isUser: boolean }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const segments = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="whitespace-pre-wrap break-words">
            {segments.map((seg, j) => {
              if (seg.startsWith("**") && seg.endsWith("**")) {
                return (
                  <strong
                    key={j}
                    className={isUser ? "font-extrabold" : "font-bold text-white"}
                  >
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              return <span key={j}>{seg}</span>;
            })}
          </p>
        );
      })}
    </div>
  );
}
