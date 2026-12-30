"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ImagePlus,
  Plus,
  QrCode,
  ShoppingCart,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  formatVnd,
  QrCard,
  SHOPPING_CATEGORY_META,
  ShoppingCategory,
  ShoppingItem,
  VIETQR_BANKS,
} from "@/types/hub";
import {
  getQrCards,
  getShoppingItems,
  saveQrCards,
  saveShoppingItems,
} from "@/lib/storage";
import { makeId } from "@/lib/date";
import { compressImageFile } from "@/lib/image";

const QUICK_STAPLES: Array<{ name: string; category: ShoppingCategory }> = [
  { name: "Ức gà 1kg", category: "protein" },
  { name: "Trứng gà 1 vỉ", category: "protein" },
  { name: "Thịt bò nạc", category: "protein" },
  { name: "Chuối", category: "veggie" },
  { name: "Bông cải xanh", category: "veggie" },
  { name: "Yến mạch", category: "carb" },
  { name: "Khoai lang", category: "carb" },
  { name: "Sữa không đường", category: "other" },
];

export function ToolsModule() {
  const [subTab, setSubTab] = useState<"qr" | "split" | "shop">("qr");

  // QR Vault
  const [cards, setCards] = useState<QrCard[]>([]);
  const [showAddQr, setShowAddQr] = useState(false);
  const [qrMode, setQrMode] = useState<"vietqr" | "image">("vietqr");
  const [qrLabel, setQrLabel] = useState("");
  const [bankId, setBankId] = useState("VCB");
  const [accountNo, setAccountNo] = useState("");
  const [accountName, setAccountName] = useState("");
  const [uploadedQrUrl, setUploadedQrUrl] = useState<string>("");
  const [activeCard, setActiveCard] = useState<QrCard | null>(null);
  const [quickAmount, setQuickAmount] = useState("");

  // Bill Splitter
  const [totalBill, setTotalBill] = useState("");
  const [tipPct, setTipPct] = useState("0");
  const [peopleCount, setPeopleCount] = useState("2");
  const [billTitle, setBillTitle] = useState("Ăn uống");
  const [copiedSplit, setCopiedSplit] = useState(false);

  // Shopping List
  const [shopItems, setShopItems] = useState<ShoppingItem[]>([]);
  const [newShopName, setNewShopName] = useState("");
  const [newShopCat, setNewShopCat] = useState<ShoppingCategory>("protein");

  useEffect(() => {
    void (async () => {
      const [q, s] = await Promise.all([getQrCards(), getShoppingItems()]);
      setCards(q);
      setShopItems(s);
    })();
  }, []);

  // QR handlers
  async function handleQrImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.85);
      setUploadedQrUrl(compressed.dataUrl);
    } finally {
      e.target.value = "";
    }
  }

  async function handleAddQr(e: React.FormEvent) {
    e.preventDefault();
    if (qrMode === "vietqr" && !accountNo.trim()) return;
    if (qrMode === "image" && !uploadedQrUrl) return;
    const card: QrCard = {
      id: makeId("qr"),
      label: qrLabel.trim() || (qrMode === "vietqr" ? `${bankId} • ${accountNo}` : "QR cá nhân"),
      mode: qrMode,
      bankId: qrMode === "vietqr" ? bankId : undefined,
      accountNo: qrMode === "vietqr" ? accountNo.trim() : undefined,
      accountName: qrMode === "vietqr" ? accountName.trim() : undefined,
      imageDataUrl: qrMode === "image" ? uploadedQrUrl : undefined,
    };
    const next = [...cards, card];
    await saveQrCards(next);
    setCards(next);
    setQrLabel("");
    setAccountNo("");
    setAccountName("");
    setUploadedQrUrl("");
    setShowAddQr(false);
  }

  async function removeQr(id: string) {
    const next = cards.filter((c) => c.id !== id);
    await saveQrCards(next);
    setCards(next);
    if (activeCard?.id === id) setActiveCard(null);
  }

  function getQrSrc(card: QrCard, amountStr?: string): string {
    if (card.mode === "image") return card.imageDataUrl ?? "";
    const amt = Math.max(0, Math.round(Number(amountStr) || 0));
    const params = new URLSearchParams();
    if (amt > 0) params.set("amount", String(amt));
    if (card.accountName) params.set("accountName", card.accountName);
    const qs = params.toString();
    return `https://img.vietqr.io/image/${card.bankId}-${card.accountNo}-compact2.png${qs ? `?${qs}` : ""}`;
  }

  // Split calculations
  const billNum = Math.max(0, Number(totalBill) || 0);
  const tipNum = Math.max(0, Number(tipPct) || 0);
  const pplNum = Math.max(1, Math.round(Number(peopleCount) || 1));
  const grandTotal = Math.round(billNum * (1 + tipNum / 100));
  const perPerson = Math.round(grandTotal / pplNum);

  function copySplitMsg() {
    const msg = `Bill ${billTitle || "nhóm"}:\n- Tổng: ${formatVnd(grandTotal)}${tipNum > 0 ? ` (gồm ${tipNum}% VAT/tip)` : ""}\n- Chia ${pplNum} người\n=> Mỗi người: ${formatVnd(perPerson)} nhé!`;
    void navigator.clipboard?.writeText(msg);
    setCopiedSplit(true);
    window.setTimeout(() => setCopiedSplit(false), 1800);
  }

  // Shopping handlers
  async function addShopItem(name: string, category: ShoppingCategory) {
    if (!name.trim()) return;
    const item: ShoppingItem = {
      id: makeId("shop"),
      name: name.trim(),
      category,
      checked: false,
    };
    const next = [item, ...shopItems];
    await saveShoppingItems(next);
    setShopItems(next);
    setNewShopName("");
  }

  async function toggleShop(id: string) {
    const next = shopItems.map((i) =>
      i.id === id ? { ...i, checked: !i.checked } : i
    );
    await saveShoppingItems(next);
    setShopItems(next);
  }

  async function clearCheckedShop() {
    const next = shopItems.filter((i) => !i.checked);
    await saveShoppingItems(next);
    setShopItems(next);
  }

  async function deleteShop(id: string) {
    const next = shopItems.filter((i) => i.id !== id);
    await saveShoppingItems(next);
    setShopItems(next);
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
        <button
          onClick={() => setSubTab("qr")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "qr" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
          }`}
        >
          💳 QR Bank
        </button>
        <button
          onClick={() => setSubTab("split")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "split" ? "bg-amber-400 text-slate-950" : "text-slate-400"
          }`}
        >
          🧮 Chia tiền
        </button>
        <button
          onClick={() => setSubTab("shop")}
          className={`rounded-xl py-2 text-[11px] font-bold transition ${
            subTab === "shop" ? "bg-cyan-400 text-slate-950" : "text-slate-400"
          }`}
        >
          🛒 Đi chợ
        </button>
      </div>

      {/* QR BANK VAULT */}
      {subTab === "qr" && (
        <div className="space-y-3">
          {cards.map((card) => (
            <button
              key={card.id}
              onClick={() => {
                setActiveCard(card);
                setQuickAmount("");
              }}
              className="glass-card flex w-full items-center gap-3.5 rounded-3xl p-4 text-left transition active:scale-[0.98]"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                <QrCode className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{card.label}</p>
                <p className="text-xs text-slate-400">
                  {card.mode === "vietqr"
                    ? `${card.bankId} • ${card.accountNo}`
                    : "Ảnh QR lưu offline"}
                </p>
              </div>
              <span className="rounded-xl bg-white/8 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                Mở QR
              </span>
            </button>
          ))}

          {cards.length === 0 && (
            <div className="glass-card rounded-3xl px-5 py-8 text-center">
              <QrCode className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
              <p className="text-sm font-bold text-white">Chưa lưu mã QR ngân hàng</p>
              <p className="mt-1 text-xs text-slate-400">
                Lưu sẵn VietQR hoặc ảnh QR để mở lên nhận chuyển khoản siêu nhanh khi cần!
              </p>
            </div>
          )}

          <button
            onClick={() => setShowAddQr(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-slate-950 active:scale-[0.98]"
          >
            <Plus className="h-5 w-5" /> Thêm thẻ QR mới
          </button>
        </div>
      )}

      {/* BILL SPLITTER */}
      {subTab === "split" && (
        <section className="glass-card space-y-3.5 rounded-3xl p-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">Chia tiền nhóm nhanh</h3>
          </div>

          <input
            type="text"
            value={billTitle}
            onChange={(e) => setBillTitle(e.target.value)}
            placeholder="Tên buổi (VD: Lẩu tối thứ 6)"
            className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-white focus:outline-none"
          />

          <div>
            <label className="mb-1 block text-xs text-slate-400">Tổng bill (VNĐ)</label>
            <input
              type="number"
              inputMode="numeric"
              value={totalBill}
              onChange={(e) => setTotalBill(e.target.value)}
              placeholder="VD: 680000"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-base font-bold text-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Số người</label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={peopleCount}
                onChange={(e) => setPeopleCount(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm font-bold text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">VAT / Tip (%)</label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={tipPct}
                onChange={(e) => setTipPct(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-sm font-bold text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
            <p className="text-xs text-amber-200">Mỗi người cần trả</p>
            <p className="mt-1 text-3xl font-extrabold tabular-nums text-white">
              {formatVnd(perPerson)}
            </p>
            <p className="mt-1 text-[11px] text-slate-300">
              Tổng sau VAT/tip: {formatVnd(grandTotal)}
            </p>
          </div>

          <button
            onClick={copySplitMsg}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 text-xs font-extrabold text-slate-950 active:scale-[0.98]"
          >
            <Copy className="h-4 w-4" />
            {copiedSplit ? "Đã copy! Dán gửi Zalo/Messenger" : "Copy tin nhắn đòi tiền nhóm"}
          </button>
        </section>
      )}

      {/* SHOPPING LIST */}
      {subTab === "shop" && (
        <div className="space-y-3">
          <section className="glass-card space-y-2.5 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                <ShoppingCart className="h-4 w-4 text-cyan-400" /> Danh sách đi chợ
              </span>
              {shopItems.some((i) => i.checked) && (
                <button
                  onClick={() => void clearCheckedShop()}
                  className="text-[11px] font-semibold text-rose-400"
                >
                  Xóa mục đã mua
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newShopName}
                onChange={(e) => setNewShopName(e.target.value)}
                placeholder="Thêm đồ cần mua..."
                className="flex-1 rounded-xl border border-white/10 bg-[#080b12] px-3 py-2 text-xs text-white focus:outline-none"
              />
              <select
                value={newShopCat}
                onChange={(e) => setNewShopCat(e.target.value as ShoppingCategory)}
                className="rounded-xl border border-white/10 bg-[#080b12] px-2 py-2 text-[11px] text-white focus:outline-none"
              >
                {(Object.keys(SHOPPING_CATEGORY_META) as ShoppingCategory[]).map((k) => (
                  <option key={k} value={k} className="bg-[#0d111a]">
                    {SHOPPING_CATEGORY_META[k].emoji}
                  </option>
                ))}
              </select>
              <button
                onClick={() => void addShopItem(newShopName, newShopCat)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400 text-slate-950 active:scale-95"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_STAPLES.map((st) => (
                <button
                  key={st.name}
                  onClick={() => void addShopItem(st.name, st.category)}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-slate-300 active:scale-95"
                >
                  + {st.name}
                </button>
              ))}
            </div>
          </section>

          <div className="space-y-2">
            {shopItems.map((item) => {
              const meta = SHOPPING_CATEGORY_META[item.category];
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-2xl border p-3 transition ${
                    item.checked
                      ? "border-emerald-500/20 bg-emerald-500/8"
                      : "glass-card"
                  }`}
                >
                  <button
                    onClick={() => void toggleShop(item.id)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                      item.checked
                        ? "border-emerald-400 bg-emerald-500 text-slate-950"
                        : "border-white/20 bg-white/5 text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                  <span
                    className={`flex-1 text-sm ${
                      item.checked ? "text-slate-400 line-through" : "text-white"
                    }`}
                  >
                    {meta.emoji} {item.name}
                  </span>
                  <button
                    onClick={() => void deleteShop(item.id)}
                    className="p-1 text-slate-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add QR Modal */}
      {showAddQr && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setShowAddQr(false)} />
          <form
            onSubmit={handleAddQr}
            className="relative z-10 w-full max-w-[430px] space-y-3 rounded-t-3xl border-t border-white/10 bg-[#0d111a] p-5 pb-8 safe-bottom shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white">Thêm thẻ QR nhận tiền</h2>
              <button
                type="button"
                onClick={() => setShowAddQr(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setQrMode("vietqr")}
                className={`rounded-xl py-2 text-xs font-bold ${
                  qrMode === "vietqr" ? "bg-emerald-500 text-slate-950" : "bg-white/5 text-slate-400"
                }`}
              >
                VietQR tự động
              </button>
              <button
                type="button"
                onClick={() => setQrMode("image")}
                className={`rounded-xl py-2 text-xs font-bold ${
                  qrMode === "image" ? "bg-cyan-400 text-slate-950" : "bg-white/5 text-slate-400"
                }`}
              >
                Tải ảnh QR sẵn
              </button>
            </div>

            <input
              type="text"
              value={qrLabel}
              onChange={(e) => setQrLabel(e.target.value)}
              placeholder="Tên gọi (VD: VCB chính, MB phụ...)"
              className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white focus:outline-none"
            />

            {qrMode === "vietqr" ? (
              <>
                <select
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white focus:outline-none"
                >
                  {VIETQR_BANKS.map((b) => (
                    <option key={b.id} value={b.id} className="bg-[#0d111a]">
                      {b.name} ({b.id})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={accountNo}
                  onChange={(e) => setAccountNo(e.target.value)}
                  placeholder="Số tài khoản"
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm font-bold text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Tên chủ tài khoản (không dấu)"
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-3 py-2.5 text-sm text-white focus:outline-none"
                />
              </>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] py-6 text-xs text-slate-300">
                {uploadedQrUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={uploadedQrUrl}
                    alt="QR preview"
                    className="h-32 w-32 rounded-xl bg-white object-contain p-1"
                  />
                ) : (
                  <>
                    <ImagePlus className="h-6 w-6 text-cyan-300" />
                    <span>Chọn ảnh mã QR từ điện thoại</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrImage}
                  className="hidden"
                />
              </label>
            )}

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 py-3.5 text-sm font-extrabold text-slate-950"
            >
              Lưu thẻ QR
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen QR Viewer */}
      {activeCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-5">
          <div className="w-full max-w-[360px] space-y-3 rounded-3xl bg-white p-5 text-center text-slate-950 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold">{activeCard.label}</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => void removeQr(activeCard.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-600"
                  aria-label="Xóa thẻ QR"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setActiveCard(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-slate-800"
                  aria-label="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getQrSrc(activeCard, quickAmount)}
              alt={activeCard.label}
              className="mx-auto max-h-72 w-full rounded-2xl object-contain"
            />

            {activeCard.mode === "vietqr" && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-600">
                  {activeCard.bankId} • {activeCard.accountNo}
                  {activeCard.accountName ? ` • ${activeCard.accountName}` : ""}
                </p>
                <input
                  type="number"
                  inputMode="numeric"
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="Nhập số tiền sẵn (tùy chọn, VNĐ)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
