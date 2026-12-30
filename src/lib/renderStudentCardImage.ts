import { formatVnd, Student } from "@/types/hub";
import { formatShortDate } from "@/lib/date";

export interface RenderStudentCardParams {
  student: Student;
  monthKey: string; // YYYY-MM
  calendarCells: Array<string | null>;
  sessionByDate: Record<string, number>;
  dates: Array<{ date: string; sessions: number }>;
  totalSessions: number;
  totalFee: number;
}

export interface RenderedCardImage {
  blob: Blob;
  dataUrl: string;
  filename: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function slugifyVi(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "hoc-sinh";
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function renderStudentCardPng(
  params: RenderStudentCardParams
): Promise<RenderedCardImage> {
  const {
    student,
    monthKey,
    calendarCells,
    sessionByDate,
    dates,
    totalSessions,
    totalFee,
  } = params;

  const [yStr, mStr] = monthKey.split("-");
  const rows = Math.max(1, Math.ceil(calendarCells.length / 7));

  const outerPad = 24;
  const cardW = 792;
  const width = cardW + outerPad * 2;
  const cardPad = 32;
  const innerW = cardW - cardPad * 2;

  const headerH = 92;
  const weekdayH = 34;
  const gap = 10;
  const cellW = (innerW - gap * 6) / 7;
  const cellH = 82;
  const gridH = rows * cellH + (rows - 1) * gap;

  const dateSummaryText =
    dates.length > 0
      ? `Các ngày học: ${dates
          .map((d) =>
            d.sessions > 1
              ? `${formatShortDate(d.date)} (×${d.sessions})`
              : formatShortDate(d.date)
          )
          .join(", ")}`
      : "Chưa có buổi học nào trong tháng.";

  // Measure wrapped footer height
  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d")!;
  mctx.font = '500 20px -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "Helvetica Neue", "Segoe UI", sans-serif';
  const footerLines = wrapTextLines(mctx, dateSummaryText, innerW);
  const footerH = 26 + footerLines.length * 28 + 16;

  const cardH = cardPad + headerH + weekdayH + gridH + footerH + cardPad;
  const height = cardH + outerPad * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  const fontStack = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Segoe UI", sans-serif';
  const accent = student.color || "#3b82f6";

  // Outer dark backdrop
  ctx.fillStyle = "#090b10";
  ctx.fillRect(0, 0, width, height);

  // Card background
  drawRoundedRect(ctx, outerPad, outerPad, cardW, cardH, 36);
  const cardGrad = ctx.createLinearGradient(0, outerPad, 0, outerPad + cardH);
  cardGrad.addColorStop(0, "#161c27");
  cardGrad.addColorStop(1, "#0f131c");
  ctx.fillStyle = cardGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = hexToRgba(accent, 0.45);
  ctx.stroke();

  const startX = outerPad + cardPad;
  let y = outerPad + cardPad;

  // Icon badge
  const badgeSize = 64;
  drawRoundedRect(ctx, startX, y + 4, badgeSize, badgeSize, 20);
  ctx.fillStyle = hexToRgba(accent, 0.22);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = hexToRgba(accent, 0.55);
  ctx.stroke();

  // Simple cap icon inside badge
  ctx.save();
  ctx.translate(startX + badgeSize / 2, y + 4 + badgeSize / 2);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(18, -5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-18, -5);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-11, -1);
  ctx.lineTo(-11, 8);
  ctx.quadraticCurveTo(0, 14, 11, 8);
  ctx.lineTo(11, -1);
  ctx.stroke();
  ctx.restore();

  // Student name + dot
  const textX = startX + badgeSize + 18;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(textX + 6, y + 23, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `800 30px ${fontStack}`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(student.name, textX + 20, y + 24);

  const subText = `${student.subject ? `${student.subject} • ` : ""}${formatVnd(student.feePerSession)}/buổi • T${mStr}/${yStr}`;
  ctx.font = `500 20px ${fontStack}`;
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(subText, textX, y + 58);

  // Right-aligned total sessions & fee
  ctx.textAlign = "right";
  ctx.font = `700 24px ${fontStack}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${totalSessions} buổi`, startX + innerW, y + 22);

  ctx.font = `800 30px ${fontStack}`;
  ctx.fillStyle = accent;
  ctx.fillText(formatVnd(totalFee), startX + innerW, y + 58);
  ctx.textAlign = "left";

  y += headerH;

  // Weekday headers
  const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  ctx.font = `700 18px ${fontStack}`;
  ctx.fillStyle = "#64748b";
  ctx.textAlign = "center";
  weekdays.forEach((wd, i) => {
    ctx.fillText(wd, startX + i * (cellW + gap) + cellW / 2, y + 12);
  });
  ctx.textAlign = "left";

  y += weekdayH;

  // 7-column calendar cells
  calendarCells.forEach((date, idx) => {
    if (!date) return;
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const cx = startX + col * (cellW + gap);
    const cy = y + row * (cellH + gap);
    const sess = sessionByDate[date] ?? 0;
    const taught = sess > 0;
    const dayNum = Number(date.slice(8));
    const monthNum = Number(date.slice(5, 7));

    drawRoundedRect(ctx, cx, cy, cellW, cellH, 18);
    if (taught) {
      ctx.fillStyle = hexToRgba(accent, 0.25);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = accent;
      ctx.stroke();
    } else {
      ctx.fillStyle = "#0a0e16";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.stroke();
    }

    // Day/month label
    ctx.font = `700 19px ${fontStack}`;
    ctx.fillStyle = taught ? "#ffffff" : "#cbd5e1";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${dayNum}/${monthNum}`, cx + cellW / 2, cy + 25);

    // Tick pill if taught
    if (taught) {
      const pillW = Math.min(cellW - 14, 68);
      const pillH = 26;
      const px = cx + (cellW - pillW) / 2;
      const py = cy + cellH - pillH - 10;
      drawRoundedRect(ctx, px, py, pillW, pillH, 9);
      ctx.fillStyle = accent;
      ctx.fill();

      // Checkmark
      ctx.save();
      ctx.strokeStyle = "#090b10";
      ctx.lineWidth = 2.8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(px + 12, py + pillH / 2 + 1);
      ctx.lineTo(px + 17, py + pillH / 2 + 6);
      ctx.lineTo(px + 25, py + pillH / 2 - 5);
      ctx.stroke();
      ctx.restore();

      ctx.font = `800 15px ${fontStack}`;
      ctx.fillStyle = "#090b10";
      ctx.textAlign = "left";
      ctx.fillText(`${sess}b`, px + 29, py + pillH / 2 + 1);
    }
    ctx.textAlign = "left";
  });

  y += gridH + 22;

  // Subtle divider + footer
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(startX, y);
  ctx.lineTo(startX + innerW, y);
  ctx.stroke();

  y += 26;
  ctx.font = `500 20px ${fontStack}`;
  ctx.fillStyle = "#cbd5e1";
  footerLines.forEach((line, i) => {
    ctx.fillText(line, startX, y + i * 28);
  });

  const slug = slugifyVi(student.name);
  const filename = `hoc-phi-${slug}-T${mStr}-${yStr}.png`;
  const dataUrl = canvas.toDataURL("image/png");
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error("Không thể xuất ảnh PNG."));
    }, "image/png");
  });

  return { blob, dataUrl, filename };
}
