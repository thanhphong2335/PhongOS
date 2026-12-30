import { NextResponse } from "next/server";
import {
  mapGeminiError,
  resolveGeminiApiKey,
  resolveGeminiModel,
  stripMarkdownCodeFence,
  toSafeInt,
} from "@/lib/gemini";
import { ExpenseCategory } from "@/types/hub";

export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set<ExpenseCategory>([
  "food",
  "gym",
  "transport",
  "shopping",
  "bills",
  "entertainment",
  "health",
  "income",
  "other",
]);

interface ParseExpenseBody {
  text?: string;
  imageBase64?: string;
  mimeType?: string;
  model?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
  error?: { message?: string };
}

export async function POST(req: Request) {
  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Chưa cấu hình Gemini API Key. Hãy vào Cài đặt (⚙️) để dán API Key hoặc thêm GEMINI_API_KEY vào .env.local.",
      },
      { status: 400 }
    );
  }

  let body: ParseExpenseBody;
  try {
    body = (await req.json()) as ParseExpenseBody;
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const text = body.text?.trim();
  const imageBase64 = body.imageBase64?.trim();
  const mimeType = body.mimeType?.trim() || "image/jpeg";
  const model = resolveGeminiModel(body.model);

  if (!text && !imageBase64) {
    return NextResponse.json(
      { error: "Hãy nhập mô tả chi tiêu hoặc tải ảnh hóa đơn để AI bóc tách." },
      { status: 400 }
    );
  }

  const prompt = [
    "Bạn là trợ lý tài chính cá nhân tại Việt Nam.",
    "Hãy phân tích nội dung mô tả hoặc ảnh hóa đơn/biên lai chuyển khoản để bóc tách thành danh sách giao dịch thu chi theo đơn vị VNĐ (số nguyên).",
    "Hiểu các cách viết tắt tiếng Việt: 45k = 45000, 1tr2 = 1200000, 500 = 500000 nếu rõ ngữ cảnh chi tiêu VNĐ.",
    text ? `Nội dung người dùng nhập: "${text}"` : "",
    "Chỉ chọn category trong danh sách: food, gym, transport, shopping, bills, entertainment, health, income, other.",
    "Chỉ chọn type là expense hoặc income.",
    "Chỉ trả về DUY NHẤT JSON đúng schema sau:",
    `{
  "transactions": [
    { "type": "expense", "title": "Tên khoản ngắn gọn", "amount": 45000, "category": "food", "note": "" }
  ],
  "summary": "Tóm tắt ngắn gọn 1 câu"
}`,
  ]
    .filter(Boolean)
    .join("\n");

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: imageBase64,
      },
    });
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    const data = (await res.json()) as GeminiResponse;
    if (!res.ok) {
      return NextResponse.json(
        { error: mapGeminiError(res.status, data.error?.message) },
        { status: res.status >= 400 && res.status < 600 ? res.status : 500 }
      );
    }

    const rawText = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!rawText) {
      return NextResponse.json(
        { error: "Gemini không đọc được giao dịch nào. Hãy thử mô tả rõ hơn." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(stripMarkdownCodeFence(rawText)) as {
      transactions?: Array<Record<string, unknown>>;
      summary?: unknown;
    };

    const transactions = Array.isArray(parsed.transactions)
      ? parsed.transactions
          .map((t) => {
            const type: "expense" | "income" = t?.type === "income" ? "income" : "expense";
            const rawCat = String(t?.category ?? "other") as ExpenseCategory;
            const category: ExpenseCategory =
              type === "income"
                ? "income"
                : ALLOWED_CATEGORIES.has(rawCat)
                  ? rawCat
                  : "other";
            return {
              type,
              title: String(t?.title ?? "Giao dịch").trim() || "Giao dịch",
              amount: toSafeInt(t?.amount),
              category,
              note: String(t?.note ?? "").trim(),
            };
          })
          .filter((t) => t.amount > 0)
      : [];

    return NextResponse.json({
      transactions,
      summary: String(parsed.summary ?? "").trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { error: `Không thể phân tích chi tiêu từ Gemini: ${message}` },
      { status: 500 }
    );
  }
}
