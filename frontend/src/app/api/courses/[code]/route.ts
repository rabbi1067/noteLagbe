import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code: rawCode } = await params;
  if (!rawCode) {
    return NextResponse.json({ message: "Course code is required" }, { status: 400 });
  }

  const code = rawCode.trim().toUpperCase();
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const clientIp = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
    const authHeader = request.headers.get("authorization") || "";

    const res = await fetch(`${backendUrl}/api/courses/${encodeURIComponent(code)}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data, {
        headers: {
          "Cache-Control": "private, no-store",
          "X-Data-Source": "backend-database",
        },
      });
    }

    const errData = await res.json().catch(() => null);
    return NextResponse.json(
      errData || { message: `Course ${code} not found in database` },
      { status: res.status }
    );
  } catch {
    return NextResponse.json(
      { message: "Course database is temporarily unavailable." },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
