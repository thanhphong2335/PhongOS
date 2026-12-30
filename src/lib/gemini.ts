const SAFE_MODEL_RE = /^[a-zA-Z0-9._-]{2,80}$/;

export function resolveGeminiApiKey(req: Request): string | null {
  const headerKey = req.headers.get("x-gemini-api-key")?.trim();
  if (headerKey) return headerKey;
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (envKey) return envKey;
  return null;
}

export function resolveGeminiModel(requested?: string): string {
  const cleaned = requested?.trim().replace(/^models\//i, "") ?? "";
  if (cleaned && SAFE_MODEL_RE.test(cleaned)) return cleaned;
  return "gemini-2.5-flash";
}

export function mapGeminiError(status: number, rawMessage?: string): string {
  if (status === 400) {
    if (rawMessage && /api key/i.test(rawMessage)) {
      return "Gemini API Key không hợp lệ. Vui lòng kiểm tra lại trong Cài đặt.";
    }
    return `Yêu cầu không hợp lệ gửi tới Gemini (${rawMessage ?? "400"}).`;
  }
  if (status === 401 || status === 403) {
    return "Gemini API Key bị từ chối hoặc chưa được kích hoạt quyền truy cập.";
  }
  if (status === 404) {
    return "Model Gemini đã chọn hiện không khả dụng. Hãy thử chuyển sang gemini-2.5-flash.";
  }
  if (status === 429) {
    return "Đã vượt quá giới hạn lượt gọi (Rate Limit / Quota) của Gemini API Key. Hãy thử lại sau ít phút.";
  }
  return `Lỗi kết nối tới Gemini Cloud AI (HTTP ${status}).`;
}

export function stripMarkdownCodeFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export function toSafeInt(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.round(num));
}
