import { NextResponse } from "next/server";
import {
  mapGeminiError,
  resolveGeminiApiKey,
  resolveGeminiModel,
  stripMarkdownCodeFence,
  toSafeInt,
} from "@/lib/gemini";

export const dynamic = "force-dynamic";

interface AnalyzeFoodBody {
  imageBase64?: string;
  mimeType?: string;
  note?: string;
  model?: string;
  scanMode?: "meal" | "label";
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

export async function POST(req: Request) {
  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Chưa cấu hình Gemini API Key. Hãy vào biểu tượng Cài đặt (⚙️) để dán API Key hoặc thêm GEMINI_API_KEY vào file .env.local.",
      },
      { status: 400 }
    );
  }

  let body: AnalyzeFoodBody;
  try {
    body = (await req.json()) as AnalyzeFoodBody;
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const imageBase64 = body.imageBase64?.trim();
  const mimeType = body.mimeType?.trim() || "image/jpeg";
  const note = body.note?.trim();
  const model = resolveGeminiModel(body.model);
  const scanMode = body.scanMode === "label" ? "label" : "meal";

  if (!imageBase64) {
    return NextResponse.json(
      { error: "Thiếu dữ liệu ảnh để phân tích." },
      { status: 400 }
    );
  }

  const instructionLines =
    scanMode === "label"
      ? [
          "Bạn là chuyên gia đọc nhãn dinh dưỡng (Nutrition Facts / Bảng giá trị dinh dưỡng trên bao bì thực phẩm).",
          "Hãy đọc CHÍNH XÁC các con số in trên nhãn: tên sản phẩm, khẩu phần (serving size), Calories/Energy (nếu ghi kJ thì quy đổi 1 kcal ≈ 4.184 kJ), Protein (đạm), Carbohydrate (tinh bột/đường), Fat (chất béo).",
          note ? `Ghi chú bổ sung từ người dùng: "${note}".` : "",
        ]
      : [
          "Bạn là chuyên gia dinh dưỡng thể hình thực tế tại Việt Nam.",
          "Hãy quan sát kỹ ảnh món ăn này (đặc biệt hiểu rõ ẩm thực Việt Nam như cơm tấm, phở, bún, bánh mì, cơm ức gà, đồ ăn gym...) và ước lượng năng lượng cùng các chất đa lượng (macro).",
          note ? `Ghi chú bổ sung từ người dùng: "${note}".` : "",
        ];

  const prompt = [
    ...instructionLines,
    "Chỉ trả về DUY NHẤT một đối tượng JSON đúng schema sau (tất cả giá trị số là số nguyên không âm, không thêm markdown hay văn bản khác):",
    `{
  "mealName": "Tên món ăn hoặc tên sản phẩm ngắn gọn bằng tiếng Việt",
  "items": [
    { "name": "Tên thành phần hoặc dòng thông số nhãn", "portion": "Ước lượng khẩu phần (VD: 1 serving ~30g)", "calories": 0, "protein": 0, "carbs": 0, "fat": 0 }
  ],
  "totals": { "calories": 0, "protein": 0, "carbs": 0, "fat": 0 },
  "healthScore": 8,
  "assessment": "Nhận xét ngắn gọn 1-2 câu về mức độ phù hợp cho người tập gym",
  "suggestion": "Gợi ý điều chỉnh ngắn gọn 1 câu"
}`,
  ]
    .filter(Boolean)
    .join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: imageBase64,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: scanMode === "label" ? 0.1 : 0.2,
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
        { error: "Gemini không trả về kết quả phân tích. Hãy thử chụp ảnh rõ hơn." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(stripMarkdownCodeFence(rawText)) as {
      mealName?: unknown;
      items?: Array<Record<string, unknown>>;
      totals?: Record<string, unknown>;
      healthScore?: unknown;
      assessment?: unknown;
      suggestion?: unknown;
    };

    const items = Array.isArray(parsed.items)
      ? parsed.items.map((item) => ({
          name: String(item?.name ?? "Thành phần"),
          portion: String(item?.portion ?? "1 phần"),
          calories: toSafeInt(item?.calories),
          protein: toSafeInt(item?.protein),
          carbs: toSafeInt(item?.carbs),
          fat: toSafeInt(item?.fat),
        }))
      : [];

    const summedCalories = items.reduce((s, i) => s + i.calories, 0);
    const summedProtein = items.reduce((s, i) => s + i.protein, 0);
    const summedCarbs = items.reduce((s, i) => s + i.carbs, 0);
    const summedFat = items.reduce((s, i) => s + i.fat, 0);

    const totals = {
      calories: toSafeInt(parsed.totals?.calories) || summedCalories,
      protein: toSafeInt(parsed.totals?.protein) || summedProtein,
      carbs: toSafeInt(parsed.totals?.carbs) || summedCarbs,
      fat: toSafeInt(parsed.totals?.fat) || summedFat,
    };

    const healthScore = Math.min(10, Math.max(1, toSafeInt(parsed.healthScore) || 7));

    return NextResponse.json({
      mealName: String(parsed.mealName ?? "Món ăn").trim() || "Món ăn",
      items,
      totals,
      healthScore,
      assessment: String(parsed.assessment ?? "").trim(),
      suggestion: String(parsed.suggestion ?? "").trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { error: `Không thể phân tích phản hồi từ Gemini: ${message}` },
      { status: 500 }
    );
  }
}
