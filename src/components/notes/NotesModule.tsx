"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppSettings } from "@/types/fitness";
import { NoteItem, TodoItem, TodoPriority } from "@/types/hub";
import {
  deleteNote,
  deleteTodo,
  getNotes,
  getTodos,
  saveNote,
  saveTodo,
} from "@/lib/storage";
import { makeId } from "@/lib/date";
import { compressImageFile, CompressedImage } from "@/lib/image";

interface NotesModuleProps {
  settings: AppSettings;
  serverKeyConfigured: boolean;
  onOpenSettings: () => void;
}

const PRIORITY_META: Record<TodoPriority, { label: string; cls: string }> = {
  high: { label: "Cao", cls: "bg-rose-500/20 text-rose-300 border-rose-500/30" },
  medium: { label: "Vừa", cls: "bg-amber-500/20 text-amber-300 border-amber-500/30" },
  low: { label: "Thấp", cls: "bg-slate-500/20 text-slate-300 border-slate-500/30" },
};

type ScanMode = "summarize" | "translate" | "ocr" | "explain";

export function NotesModule({
  settings,
  serverKeyConfigured,
  onOpenSettings,
}: NotesModuleProps) {
  const [subTab, setSubTab] = useState<"todo" | "notes" | "scan">("todo");
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);

  // To-do state
  const [todoInput, setTodoInput] = useState("");
  const [todoFilter, setTodoFilter] = useState<"all" | "active" | "done">("all");
  const [aiOrganizing, setAiOrganizing] = useState(false);
  const [todoError, setTodoError] = useState<string | null>(null);

  // Notes state
  const [noteSearch, setNoteSearch] = useState("");
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);

  // Scanner state
  const [scanImg, setScanImg] = useState<CompressedImage | null>(null);
  const [scanText, setScanText] = useState("");
  const [scanMode, setScanMode] = useState<ScanMode>("summarize");
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<{ title: string; content: string } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  const hasApiKey = Boolean(settings.geminiApiKey.trim() || serverKeyConfigured);

  useEffect(() => {
    void (async () => {
      const [t, n] = await Promise.all([getTodos(), getNotes()]);
      setTodos(t);
      setNotes(n);
    })();
  }, []);

  const filteredTodos = useMemo(() => {
    return todos.filter((t) => {
      if (todoFilter === "active") return !t.completed;
      if (todoFilter === "done") return t.completed;
      return true;
    });
  }, [todos, todoFilter]);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tag.toLowerCase().includes(q)
    );
  }, [notes, noteSearch]);

  async function handleAddSingleTodo() {
    const title = todoInput.trim();
    if (!title) return;
    const item: TodoItem = {
      id: makeId("todo"),
      title,
      priority: "medium",
      completed: false,
      createdAt: Date.now(),
    };
    await saveTodo(item);
    setTodos((prev) => [item, ...prev]);
    setTodoInput("");
  }

  async function handleOrganizeTodoAi() {
    const raw = todoInput.trim();
    if (!raw) return;
    setAiOrganizing(true);
    setTodoError(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = settings.geminiApiKey.trim();
      }
      const res = await fetch("/api/ai/scan-doc", {
        method: "POST",
        headers,
        body: JSON.stringify({
          text: raw,
          mode: "organize_todo",
          model: settings.geminiModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTodoError(data.error ?? "Không thể nhờ AI sắp xếp checklist.");
        return;
      }
      const items = Array.isArray(data.todos) ? data.todos : [];
      const created: TodoItem[] = [];
      for (let i = 0; i < items.length; i++) {
        const t: TodoItem = {
          id: makeId("todo"),
          title: items[i].title,
          priority: items[i].priority ?? "medium",
          completed: false,
          createdAt: Date.now() + (items.length - i),
        };
        await saveTodo(t);
        created.push(t);
      }
      setTodos((prev) => [...created, ...prev]);
      setTodoInput("");
    } catch {
      setTodoError("Lỗi mạng khi gọi Gemini AI.");
    } finally {
      setAiOrganizing(false);
    }
  }

  async function toggleTodo(item: TodoItem) {
    const next = { ...item, completed: !item.completed };
    await saveTodo(next);
    setTodos((prev) => prev.map((t) => (t.id === item.id ? next : t)));
  }

  async function removeTodo(id: string) {
    await deleteTodo(id);
    setTodos((prev) => prev.filter((t) => t.id !== id));
  }

  async function handleSaveNote() {
    if (!editingNote) return;
    const saved: NoteItem = {
      ...editingNote,
      title: editingNote.title.trim() || "Ghi chú không tiêu đề",
      updatedAt: Date.now(),
    };
    await saveNote(saved);
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === saved.id);
      const list = exists
        ? prev.map((n) => (n.id === saved.id ? saved : n))
        : [saved, ...prev];
      return list.sort((a, b) => b.updatedAt - a.updatedAt);
    });
    setEditingNote(null);
  }

  async function removeNote(id: string) {
    await deleteNote(id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (editingNote?.id === id) setEditingNote(null);
  }

  async function handleScanFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError(null);
    setScanResult(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.8);
      setScanImg(compressed);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Lỗi xử lý ảnh.");
    } finally {
      e.target.value = "";
    }
  }

  async function runDocScan() {
    if (!scanImg && !scanText.trim()) return;
    setScanning(true);
    setScanError(null);
    setScanResult(null);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (settings.geminiApiKey.trim()) {
        headers["x-gemini-api-key"] = settings.geminiApiKey.trim();
      }
      const res = await fetch("/api/ai/scan-doc", {
        method: "POST",
        headers,
        body: JSON.stringify({
          imageBase64: scanImg?.base64,
          mimeType: scanImg?.mimeType,
          text: scanText.trim() || undefined,
          mode: scanMode,
          model: settings.geminiModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setScanError(data.error ?? "Không thể quét tài liệu.");
        return;
      }
      setScanResult({ title: data.title ?? "Kết quả AI", content: data.content ?? "" });
    } catch {
      setScanError("Lỗi kết nối Gemini AI.");
    } finally {
      setScanning(false);
    }
  }

  async function saveScanAsNote() {
    if (!scanResult) return;
    const n: NoteItem = {
      id: makeId("note"),
      title: scanResult.title,
      content: scanResult.content,
      tag: scanMode === "translate" ? "Dịch AI" : "Quét AI",
      imageDataUrl: scanImg?.dataUrl,
      updatedAt: Date.now(),
    };
    await saveNote(n);
    setNotes((prev) => [n, ...prev]);
    setSubTab("notes");
  }

  function copyResult() {
    if (!scanResult) return;
    void navigator.clipboard?.writeText(`${scanResult.title}\n\n${scanResult.content}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("todo")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "todo" ? "bg-sky-400 text-slate-950" : "text-slate-400"
          }`}
        >
          ✅ To-do
        </button>
        <button
          onClick={() => setSubTab("notes")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "notes" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
          }`}
        >
          📝 Ghi chú
        </button>
        <button
          onClick={() => setSubTab("scan")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "scan" ? "bg-violet-500 text-white" : "text-slate-400"
          }`}
        >
          📸 Quét AI
        </button>
      </div>

      {subTab === "todo" && (
        <div className="space-y-3">
          <section className="glass-card space-y-2.5 rounded-3xl p-4">
            <textarea
              rows={2}
              value={todoInput}
              onChange={(e) => setTodoInput(e.target.value)}
              placeholder="Gõ 1 việc hoặc quăng cả đoạn lộn xộn để AI dọn thành checklist..."
              className="w-full resize-none rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                onClick={() => void handleAddSingleTodo()}
                disabled={!todoInput.trim()}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-white/10 py-2.5 text-xs font-bold text-white active:scale-95 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" /> Thêm nhanh
              </button>
              <button
                onClick={() => void handleOrganizeTodoAi()}
                disabled={aiOrganizing || !todoInput.trim()}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-sky-400 to-violet-500 py-2.5 text-xs font-extrabold text-slate-950 active:scale-95 disabled:opacity-40"
              >
                {aiOrganizing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI dọn Checklist
              </button>
            </div>
            {todoError && (
              <p className="text-[11px] text-rose-300">{todoError}</p>
            )}
          </section>

          <div className="flex gap-1.5 px-1">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "active", label: "Chưa xong" },
                { id: "done", label: "Đã xong" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setTodoFilter(f.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  todoFilter === f.id
                    ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/40"
                    : "bg-white/5 text-slate-400"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredTodos.map((item) => {
              const pMeta = PRIORITY_META[item.priority];
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
                    item.completed
                      ? "border-emerald-500/20 bg-emerald-500/8"
                      : "glass-card"
                  }`}
                >
                  <button
                    onClick={() => void toggleTodo(item)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                      item.completed
                        ? "border-emerald-400 bg-emerald-500 text-slate-950"
                        : "border-white/20 bg-white/5 text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm ${
                        item.completed ? "text-slate-400 line-through" : "text-white"
                      }`}
                    >
                      {item.title}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-bold ${pMeta.cls}`}
                  >
                    {pMeta.label}
                  </span>
                  <button
                    onClick={() => void removeTodo(item.id)}
                    className="p-1 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
            {filteredTodos.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                Danh sách trống — thêm việc cần làm ở trên nhé!
              </p>
            )}
          </div>
        </div>
      )}

      {subTab === "notes" && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Tìm ghi chú..."
                className="w-full rounded-xl border border-white/10 bg-[#0d111a] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <button
              onClick={() =>
                setEditingNote({
                  id: makeId("note"),
                  title: "",
                  content: "",
                  tag: "Cá nhân",
                  updatedAt: Date.now(),
                })
              }
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 active:scale-95"
              aria-label="Tạo ghi chú"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {filteredNotes.map((n) => (
              <button
                key={n.id}
                onClick={() => setEditingNote(n)}
                className="glass-card w-full rounded-2xl p-3.5 text-left transition active:scale-[0.99]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-white">{n.title}</span>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300">
                    {n.tag}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-slate-400">
                  {n.content || "(Trống)"}
                </p>
              </button>
            ))}
            {filteredNotes.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                Chưa có ghi chú nào. Bấm nút + để tạo mới hoặc lưu từ mục Quét AI.
              </p>
            )}
          </div>
        </div>
      )}

      {subTab === "scan" && (
        <div className="space-y-3">
          <section className="rounded-3xl border border-violet-500/30 bg-gradient-to-br from-violet-950/45 via-[#101622] to-sky-950/30 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-300">
                  <Sparkles className="h-3 w-3" /> Camera AI Scanner
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-white">
                  Chụp tài liệu, sách, nhãn → Dịch & Tóm tắt
                </h3>
              </div>
              {!hasApiKey && (
                <button
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2 py-1 text-[10px] font-semibold text-amber-300"
                >
                  <Settings2 className="h-3 w-3" /> Key
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: "summarize", label: "✨ Tóm tắt 3 ý" },
                  { id: "translate", label: "🌐 Dịch tiếng Việt" },
                  { id: "ocr", label: "🔎 Đọc chữ (OCR)" },
                  { id: "explain", label: "💡 Giải thích nhãn" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setScanMode(m.id)}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    scanMode === m.id
                      ? "border-violet-400 bg-violet-500/25 text-white"
                      : "border-white/8 bg-white/5 text-slate-400"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <input
              ref={camRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScanFile}
              className="hidden"
            />
            <input
              ref={galRef}
              type="file"
              accept="image/*"
              onChange={handleScanFile}
              className="hidden"
            />

            {!scanImg ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => camRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-2xl bg-violet-500 py-3 text-xs font-bold text-white active:scale-95"
                >
                  <Camera className="h-4 w-4" /> Chụp ảnh
                </button>
                <button
                  onClick={() => galRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/5 py-3 text-xs font-bold text-white active:scale-95"
                >
                  <ImagePlus className="h-4 w-4 text-sky-300" /> Chọn ảnh
                </button>
              </div>
            ) : (
              <div className="relative overflow-hidden rounded-2xl border border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={scanImg.dataUrl}
                  alt="Ảnh cần quét"
                  className="max-h-56 w-full object-cover"
                />
                <button
                  onClick={() => setScanImg(null)}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <textarea
              rows={2}
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              placeholder="Hoặc dán đoạn văn bản cần dịch / tóm tắt tại đây..."
              className="w-full resize-none rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />

            <button
              onClick={() => void runDocScan()}
              disabled={scanning || (!scanImg && !scanText.trim())}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-sky-400 py-3 text-xs font-extrabold text-slate-950 active:scale-[0.98] disabled:opacity-50"
            >
              {scanning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang xử lý bằng Gemini...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Chạy AI Scanner
                </>
              )}
            </button>

            {scanError && (
              <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {scanError}
              </p>
            )}
          </section>

          {scanResult && (
            <section className="glass-card space-y-3 rounded-3xl p-4">
              <h4 className="text-sm font-bold text-white">{scanResult.title}</h4>
              <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
                {scanResult.content}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={copyResult}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 py-2.5 text-xs font-bold text-slate-200 active:scale-95"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Đã copy!" : "Copy"}
                </button>
                <button
                  onClick={() => void saveScanAsNote()}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 active:scale-95"
                >
                  <Save className="h-3.5 w-3.5" /> Lưu Ghi chú
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* Note Editor Modal */}
      {editingNote && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setEditingNote(null)} />
          <div className="relative z-10 flex max-h-[88dvh] w-full max-w-[430px] flex-col space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Ghi chú</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void removeNote(editingNote.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/15 text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setEditingNote(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <input
              type="text"
              value={editingNote.title}
              onChange={(e) =>
                setEditingNote({ ...editingNote, title: e.target.value })
              }
              placeholder="Tiêu đề..."
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-sm font-bold text-white focus:outline-none"
            />
            <input
              type="text"
              value={editingNote.tag}
              onChange={(e) => setEditingNote({ ...editingNote, tag: e.target.value })}
              placeholder="Nhãn (VD: Cá nhân, Gym, Học tập...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2 text-xs text-emerald-300 focus:outline-none"
            />
            <textarea
              rows={8}
              value={editingNote.content}
              onChange={(e) =>
                setEditingNote({ ...editingNote, content: e.target.value })
              }
              placeholder="Nội dung ghi chú..."
              className="w-full flex-1 resize-none rounded-xl border border-white/10 bg-[#080b12] px-3.5 py-2.5 text-xs leading-relaxed text-slate-100 focus:outline-none"
            />
            <button
              onClick={() => void handleSaveNote()}
              className="w-full rounded-2xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 active:scale-[0.98]"
            >
              Lưu ghi chú
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
