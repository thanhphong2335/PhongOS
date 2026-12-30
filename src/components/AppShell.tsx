"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Home,
  LayoutGrid,
  NotebookPen,
  Repeat,
  Settings,
  Sparkles,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  Wrench,
} from "lucide-react";
import {
  AppSettings,
  ChatMessage,
  DailyLog,
  TabKey,
  WorkoutTemplate,
} from "@/types/fitness";
import { ModuleId } from "@/types/hub";
import {
  DEFAULT_SETTINGS,
  generateDemoWeekLogs,
} from "@/lib/seedData";
import {
  BackupPayload,
  clearAllLogs,
  exportAllData,
  getAllDailyLogs,
  getChatHistory,
  getDailyLog,
  getSettings,
  getTemplates,
  importAllData,
  saveChatHistory,
  saveDailyLog,
  saveSettings,
  saveTemplate,
} from "@/lib/storage";
import { formatVietnameseDate, getTodayKey, shiftDateKey } from "@/lib/date";
import { HubSwitcherSheet } from "@/components/HubSwitcherSheet";
import { SettingsSheet } from "@/components/SettingsSheet";
import { TodayTab } from "@/components/fitness/TodayTab";
import { WorkoutTab } from "@/components/fitness/WorkoutTab";
import { FoodTab } from "@/components/fitness/FoodTab";
import { ProgressTab } from "@/components/fitness/ProgressTab";
import { AiCoachTab } from "@/components/fitness/AiCoachTab";
import { FinanceHubModule } from "@/components/finance/FinanceHubModule";
import { HabitsModule } from "@/components/habits/HabitsModule";
import { NotesModule } from "@/components/notes/NotesModule";
import { ToolsModule } from "@/components/tools/ToolsModule";

const MAIN_MODULES: Array<{
  id: ModuleId;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  activeText: string;
  activeBg: string;
  activeBar: string;
}> = [
  {
    id: "fitness",
    label: "Gym",
    title: "Gym & Dinh dưỡng",
    icon: Dumbbell,
    activeText: "text-emerald-300",
    activeBg: "bg-emerald-500/20 ring-1 ring-emerald-400/40",
    activeBar: "bg-emerald-400",
  },
  {
    id: "finance",
    label: "Tài chính",
    title: "Tài chính",
    icon: Wallet,
    activeText: "text-indigo-300",
    activeBg: "bg-indigo-500/22 ring-1 ring-indigo-400/45",
    activeBar: "bg-indigo-400",
  },
  {
    id: "habits",
    label: "Thói quen",
    title: "Thói quen",
    icon: Repeat,
    activeText: "text-violet-300",
    activeBg: "bg-violet-500/22 ring-1 ring-violet-400/45",
    activeBar: "bg-violet-400",
  },
  {
    id: "notes",
    label: "Ghi chú",
    title: "Ghi chú & AI",
    icon: NotebookPen,
    activeText: "text-sky-300",
    activeBg: "bg-sky-500/22 ring-1 ring-sky-400/45",
    activeBar: "bg-sky-400",
  },
  {
    id: "tools",
    label: "Tiện ích",
    title: "Tiện ích bỏ túi",
    icon: Wrench,
    activeText: "text-cyan-300",
    activeBg: "bg-cyan-500/22 ring-1 ring-cyan-400/45",
    activeBar: "bg-cyan-400",
  },
];

const FITNESS_SUB_TABS: Array<{
  key: TabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "today", label: "Hôm nay", icon: Home },
  { key: "workout", label: "Tập", icon: Dumbbell },
  { key: "food", label: "Thức ăn", icon: UtensilsCrossed },
  { key: "progress", label: "Tiến độ", icon: TrendingUp },
  { key: "coach", label: "AI", icon: Sparkles },
];

export function AppShell() {
  const [ready, setReady] = useState(false);
  const [activeModule, setActiveModule] = useState<ModuleId>("fitness");
  const [activeTab, setActiveTab] = useState<TabKey>("today");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayKey());
  const [currentLog, setCurrentLog] = useState<DailyLog | null>(null);
  const [allLogs, setAllLogs] = useState<DailyLog[]>([]);
  const [templates, setTemplates] = useState<WorkoutTemplate[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);
  const [hubOpen, setHubOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const reloadAll = useCallback(async (targetDate: string) => {
    const [s, tpls, logs, dayLog, chat] = await Promise.all([
      getSettings(),
      getTemplates(),
      getAllDailyLogs(),
      getDailyLog(targetDate),
      getChatHistory(),
    ]);
    setSettings(s);
    setTemplates(tpls);
    setAllLogs(logs);
    setCurrentLog(dayLog);
    setChatMessages(chat);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await reloadAll(selectedDate);
        const res = await fetch("/api/ai/status");
        if (res.ok) {
          const status = (await res.json()) as { serverKeyConfigured?: boolean };
          if (mounted) setServerKeyConfigured(Boolean(status.serverKeyConfigured));
        }
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSelectDate(dateKey: string) {
    setSelectedDate(dateKey);
    const dayLog = await getDailyLog(dateKey);
    setCurrentLog(dayLog);
    if (activeModule === "fitness" && activeTab === "progress") {
      setActiveTab("today");
    }
  }

  function handleUpdateLog(updater: (prev: DailyLog) => DailyLog) {
    setCurrentLog((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveDailyLog(next);
      setAllLogs((logs) => {
        const exists = logs.some((l) => l.date === next.date);
        const updated = exists
          ? logs.map((l) => (l.date === next.date ? next : l))
          : [...logs, next];
        return updated.sort((a, b) => a.date.localeCompare(b.date));
      });
      return next;
    });
  }

  async function handleSaveTemplate(tpl: WorkoutTemplate) {
    await saveTemplate(tpl);
    setTemplates((prev) => [...prev, tpl]);
  }

  async function handleSaveSettings(next: AppSettings) {
    await saveSettings(next);
    setSettings(next);
  }

  function handleUpdateMessages(next: ChatMessage[]) {
    setChatMessages(next);
    void saveChatHistory(next);
  }

  async function handleExportBackup(): Promise<BackupPayload> {
    return exportAllData();
  }

  async function handleImportBackup(payload: Partial<BackupPayload>) {
    await importAllData(payload);
    await reloadAll(selectedDate);
  }

  async function handleLoadDemoData() {
    const demoLogs = generateDemoWeekLogs();
    for (const dl of demoLogs) {
      await saveDailyLog(dl);
    }
    await reloadAll(selectedDate);
  }

  async function handleClearLogs() {
    await clearAllLogs();
    await reloadAll(selectedDate);
  }

  const hasAiKey = Boolean(settings.geminiApiKey.trim() || serverKeyConfigured);
  const showDateNav = activeModule === "fitness" || activeModule === "habits";
  const currentModuleMeta =
    MAIN_MODULES.find((m) => m.id === activeModule) ?? MAIN_MODULES[0];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#090b10] shadow-[0_0_80px_rgba(0,0,0,0.65)] sm:border-x sm:border-white/[0.06]">
      {/* Clean Minimal Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#090b10]/92 px-4 pb-2.5 backdrop-blur-xl safe-top">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              onClick={() => setHubOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-1.5 text-xs font-bold text-white transition active:scale-95"
              aria-label="Mở menu chức năng"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-emerald-400" />
              <span>PhongOS</span>
            </button>
            <h1 className={`truncate text-base font-extrabold ${currentModuleMeta.activeText}`}>
              {currentModuleMeta.title}
            </h1>
          </div>

          <button
            onClick={() => setSettingsOpen(true)}
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-200 transition active:scale-95"
            aria-label="Cài đặt"
          >
            <Settings className="h-4 w-4" />
            {!hasAiKey && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-[#090b10]" />
            )}
          </button>
        </div>

        {/* Date Navigator (for Fitness & Habits) */}
        {showDateNav && (
          <div className="mt-2.5 flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.03] px-1.5 py-1">
            <button
              onClick={() => void handleSelectDate(shiftDateKey(selectedDate, -1))}
              className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-300 transition active:scale-90 hover:bg-white/5"
              aria-label="Ngày trước"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              onClick={() => void handleSelectDate(getTodayKey())}
              className="text-xs font-bold text-slate-100"
            >
              {formatVietnameseDate(selectedDate)}
            </button>

            <button
              onClick={() => void handleSelectDate(shiftDateKey(selectedDate, 1))}
              className="flex h-7 w-7 items-center justify-center rounded-xl text-slate-300 transition active:scale-90 hover:bg-white/5"
              aria-label="Ngày sau"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pt-3 pb-28">
        {!ready || !currentLog ? (
          <div className="space-y-3 pt-4">
            <div className="h-24 rounded-3xl shimmer-bar" />
            <div className="h-44 rounded-3xl shimmer-bar" />
            <div className="h-28 rounded-3xl shimmer-bar" />
          </div>
        ) : (
          <>
            {activeModule === "fitness" && (
              <div className="space-y-3.5">
                {/* Compact Secondary Sub-Tabs inside Gym */}
                <div className="grid grid-cols-5 gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-1">
                  {FITNESS_SUB_TABS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => setActiveTab(item.key)}
                        className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 transition active:scale-95 ${
                          active
                            ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35"
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="text-[10px] font-semibold leading-tight">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeTab === "today" && (
                  <TodayTab
                    log={currentLog}
                    settings={settings}
                    onUpdateLog={handleUpdateLog}
                    onNavigateTab={setActiveTab}
                  />
                )}
                {activeTab === "workout" && (
                  <WorkoutTab
                    log={currentLog}
                    allLogs={allLogs}
                    templates={templates}
                    onUpdateLog={handleUpdateLog}
                    onSaveTemplate={handleSaveTemplate}
                  />
                )}
                {activeTab === "food" && (
                  <FoodTab
                    log={currentLog}
                    settings={settings}
                    serverKeyConfigured={serverKeyConfigured}
                    onUpdateLog={handleUpdateLog}
                    onOpenSettings={() => setSettingsOpen(true)}
                  />
                )}
                {activeTab === "progress" && (
                  <ProgressTab
                    selectedDate={selectedDate}
                    currentLog={currentLog}
                    allLogs={allLogs}
                    settings={settings}
                    onSelectDate={(d) => void handleSelectDate(d)}
                    onUpdateLog={handleUpdateLog}
                    onApplyTargets={handleSaveSettings}
                    onLoadDemoData={handleLoadDemoData}
                  />
                )}
                {activeTab === "coach" && (
                  <AiCoachTab
                    log={currentLog}
                    settings={settings}
                    serverKeyConfigured={serverKeyConfigured}
                    messages={chatMessages}
                    onUpdateMessages={handleUpdateMessages}
                    onOpenSettings={() => setSettingsOpen(true)}
                  />
                )}
              </div>
            )}

            {activeModule === "finance" && (
              <FinanceHubModule
                settings={settings}
                serverKeyConfigured={serverKeyConfigured}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {activeModule === "habits" && (
              <HabitsModule selectedDate={selectedDate} />
            )}

            {activeModule === "notes" && (
              <NotesModule
                settings={settings}
                serverKeyConfigured={serverKeyConfigured}
                onOpenSettings={() => setSettingsOpen(true)}
              />
            )}

            {activeModule === "tools" && <ToolsModule />}
          </>
        )}
      </main>

      {/* Prominent Fixed Bottom Navigation Bar — 5 MAIN MODULES */}
      <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-white/[0.1] bg-[#0a0d14]/95 px-2 pt-2 shadow-[0_-10px_30px_rgba(0,0,0,0.45)] backdrop-blur-xl safe-bottom">
        <div className="grid grid-cols-5 gap-1">
          {MAIN_MODULES.map((mod) => {
            const Icon = mod.icon;
            const active = activeModule === mod.id;
            return (
              <button
                key={mod.id}
                onClick={() => setActiveModule(mod.id)}
                className={`relative flex flex-col items-center gap-1 rounded-2xl py-1.5 transition active:scale-95 ${
                  active ? mod.activeText : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {active && (
                  <span
                    className={`absolute -top-2 h-0.5 w-8 rounded-full ${mod.activeBar}`}
                  />
                )}
                <div
                  className={`flex h-9 w-12 items-center justify-center rounded-2xl transition ${
                    active ? mod.activeBg : ""
                  }`}
                >
                  <Icon className="h-[22px] w-[22px]" />
                </div>
                <span className="text-[11px] font-bold leading-tight">
                  {mod.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sheets */}
      <HubSwitcherSheet
        open={hubOpen}
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        onClose={() => setHubOpen(false)}
      />
      <SettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        serverKeyConfigured={serverKeyConfigured}
        onSaveSettings={handleSaveSettings}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onLoadDemoData={handleLoadDemoData}
        onClearLogs={handleClearLogs}
      />
    </div>
  );
}
