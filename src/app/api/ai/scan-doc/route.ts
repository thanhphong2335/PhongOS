import { NextResponse } from "next/server";
import {
  mapGeminiError,
  resolveGeminiApiKey,
  resolveGeminiModel,
  stripMarkdownCodeFence,
} from "@/lib/gemini";
import { TodoPriority } from "@/types/hub";

export const dynamic = "force-dynamic";

type ScanMode = "summarize" | "translate" | "ocr" | "explain" | "organize_todo";

interface ScanDocBody {
  imageBase64?: string;
  mimeType?: string;
  text?: string;
  mode?: ScanMode;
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

  let body: ScanDocBody;
  try {
    body = (await req.json()) as ScanDocBody;
  } catch {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const imageBase64 = body.imageBase64?.trim();
  const mimeType = body.mimeType?.trim() || "image/jpeg";
  const text = body.text?.trim();
  const mode: ScanMode = body.mode ?? "summarize";
  const model = resolveGeminiModel(body.model);

  if (!imageBase64 && !text) {
    return NextResponse.json(
      { error: "Vui lòng chụp/chọn ảnh hoặc nhập văn bản cần xử lý." },
      { status: 400 }
    );
  }

  const prompt =
    mode === "organize_todo"
      ? [
          "Bạn là trợ lý sắp xếp công việc cá nhân thông minh.",
          "Hãy đọc văn bản lộn xộn người dùng nhập (hoặc ảnh ghi chú) và tách thành danh sách checklist To-do ngắn gọn, hành động cụ thể, sắp theo mức độ ưu tiên.",
          text ? `Nội dung:\n${text}` : "",
          'Chỉ chọn priority trong: "high", "medium", "low".',
          "Chỉ trả về DUY NHẤT JSON đúng schema sau:",
          `{
  "todos": [
    { "title": "Việc cần làm ngắn gọn", "priority": "high" }
  ],
  "summaryNote": "Ghi chú ngắn 1 câu"
}`,
        ]
          .filter(Boolean)
          .join("\n")
      : [
          "Bạn là trợ lý đọc tài liệu, dịch thuật và tóm tắt thông minh bằng tiếng Việt.",
          mode === "summarize"
            ? "Hãy tóm tắt nội dung trong ảnh/văn bản thành các gạch đầu dòng ngắn gọn, dễ đọc trên điện thoại (ưu tiên 3–5 ý chính nhất)."
            : mode === "translate"
              ? "Hãy dịch toàn bộ nội dung trong ảnh/văn bản sang tiếng Việt tự nhiên, rõ nghĩa."
              : mode === "ocr"
                ? "Hãy trích xuất chính xác toàn bộ chữ viết có trong ảnh, giữ nguyên bố cục đoạn văn sạch sẽ."
                : "Hãy giải thích chi tiết nhưng dễ hiểu nội dung/nhãn thành phần/bảng biểu trong ảnh hoặc văn bản này, lưu ý các điểm quan trọng cần chú ý.",
          text ? `Văn bản bổ sung:\n${text}` : "",
          "Chỉ trả về DUY NHẤT JSON đúng schema sau:",
          `{
  "title": "Tiêu đề ngắn gọn bằng tiếng Việt",
  "content": "Nội dung kết quả (có thể xuống dòng bằng \\n và dùng gạch đầu dòng '- ')"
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
          temperature: mode === "ocr" ? 0.1 : 0.3,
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
        { error: "Gemini không trả về kết quả. Hãy thử lại." },
        { status: 502 }
      );
    }

    const parsed = JSON.parse(stripMarkdownCodeFence(rawText)) as Record<string, unknown>;

    if (mode === "organize_todo") {
      const rawTodos = Array.isArray(parsed.todos) ? parsed.todos : [];
      const todos = rawTodos
        .map((t) => {
          const item = t as Record<string, unknown>;
          const p = String(item?.priority ?? "medium");
          const priority: TodoPriority =
            p === "high" || p === "low" ? p : "medium";
          return {
            title: String(item?.title ?? "").trim(),
            priority,
          };
        })
        .filter((t) => t.title.length > 0);
      return NextResponse.json({
        todos,
        summaryNote: String(parsed.summaryNote ?? "").trim(),
      });
    }

    return NextResponse.json({
      title: String(parsed.title ?? "Kết quả quét AI").trim() || "Kết quả quét AI",
      content: String(parsed.content ?? "").trim(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { error: `Không thể xử lý kết quả từ Gemini: ${message}` },
      { status: 500 }
    );
  }
}
