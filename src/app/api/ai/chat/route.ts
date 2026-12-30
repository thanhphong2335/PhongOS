import { NextResponse } from "next/server";
import {
  mapGeminiError,
  resolveGeminiApiKey,
  resolveGeminiModel,
} from "@/lib/gemini";

export const dynamic = "force-dynamic";

interface IncomingMessage {
  role: "user" | "model";
  text: string;
  imageBase64?: string;
  mimeType?: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  dailyContext?: string;
  model?: string;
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
          "Chưa cấu hình Gemini API Key. Hãy mở Cài đặt (⚙️) để nhập API Key hoặc cấu hình GEMINI_API_KEY trong .env.local.",
      },
      { status: 400 }
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return NextResponse.json({ error: "Dữ liệu chat không hợp lệ." }, { status: 400 });
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  if (rawMessages.length === 0) {
    return NextResponse.json({ error: "Tin nhắn trống." }, { status: 400 });
  }

  const model = resolveGeminiModel(body.model);
  const systemText = [
    "Bạn là AI Coach cá nhân về tập gym và dinh dưỡng trong ứng dụng PhongOS.",
    "Phong cách trả lời: tiếng Việt tự nhiên, ngắn gọn, dễ đọc trên màn hình điện thoại (dùng gạch đầu dòng súc tích), thực tế với món ăn Việt Nam và phòng gym phổ thông.",
    "Nếu người dùng gửi dữ liệu log hôm nay, hãy dựa trực tiếp vào số liệu đó để góp ý cụ thể (ví dụ còn thiếu bao nhiêu kcal/protein, bài nào có thể tăng tạ/set).",
    body.dailyContext ? `\n--- DỮ LIỆU HÔM NAY CỦA NGƯỜI DÙNG ---\n${body.dailyContext}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const contents = rawMessages.slice(-16).map((msg) => {
    const parts: Array<Record<string, unknown>> = [];
    if (msg.text?.trim()) {
      parts.push({ text: msg.text.trim() });
    }
    if (msg.imageBase64) {
      parts.push({
        inline_data: {
          mime_type: msg.mimeType || "image/jpeg",
          data: msg.imageBase64,
        },
      });
    }
    if (parts.length === 0) {
      parts.push({ text: "(Đã gửi hình ảnh)" });
    }
    return {
      role: msg.role === "model" ? "model" : "user",
      parts,
    };
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 1200,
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

    const reply = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!reply) {
      return NextResponse.json(
        { error: "Gemini không trả về phản hồi. Hãy thử hỏi lại." },
        { status: 502 }
      );
    }

    return NextResponse.json({ reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { error: `Lỗi kết nối AI Coach: ${message}` },
      { status: 500 }
    );
  }
}
