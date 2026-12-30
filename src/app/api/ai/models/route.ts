import { NextResponse } from "next/server";
import { mapGeminiError, resolveGeminiApiKey } from "@/lib/gemini";

export const dynamic = "force-dynamic";

interface GoogleModelInfo {
  name?: string;
  displayName?: string;
  description?: string;
  supportedGenerationMethods?: string[];
}

interface GoogleModelsResponse {
  models?: GoogleModelInfo[];
  error?: { message?: string };
}

function modelPriority(id: string): number {
  const lower = id.toLowerCase();
  if (lower.includes("neon")) return 10;
  if (lower.includes("carbon")) return 20;
  if (lower.includes("argon")) return 30;
  if (lower.includes("hydrogen")) return 35;
  if (lower.includes("helium")) return 40;
  if (lower.includes("gemini-4")) return 45;
  if (lower.includes("gemini-3")) return 50;
  if (lower.includes("gemini-2.5-flash")) return 60;
  if (lower.includes("gemini-2.5-pro")) return 65;
  if (lower.includes("gemini-2.5")) return 70;
  if (lower.includes("gemini-2.0")) return 80;
  return 100;
}

export async function GET(req: Request) {
  const apiKey = resolveGeminiApiKey(req);
  if (!apiKey) {
    return NextResponse.json(
      { error: "Hãy nhập Gemini API Key trước để tải danh sách model." },
      { status: 400 }
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`;

  try {
    const res = await fetch(endpoint, { method: "GET" });
    const data = (await res.json()) as GoogleModelsResponse;

    if (!res.ok) {
      return NextResponse.json(
        { error: mapGeminiError(res.status, data.error?.message) },
        { status: res.status >= 400 && res.status < 600 ? res.status : 500 }
      );
    }

    const raw = Array.isArray(data.models) ? data.models : [];
    const models = raw
      .filter(
        (m) =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes("generateContent") &&
          typeof m.name === "string"
      )
      .map((m) => {
        const id = m.name!.replace(/^models\//i, "");
        return {
          id,
          label: m.displayName?.trim() || id,
          desc: m.description?.trim() || "",
        };
      })
      .sort((a, b) => {
        const pa = modelPriority(a.id);
        const pb = modelPriority(b.id);
        if (pa !== pb) return pa - pb;
        return a.id.localeCompare(b.id);
      });

    return NextResponse.json({ models });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { error: `Không thể tải danh sách model từ Gemini: ${message}` },
      { status: 500 }
    );
  }
}
