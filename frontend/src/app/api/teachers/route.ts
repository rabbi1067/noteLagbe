import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const queryString = searchParams.toString();
    const clientIp = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
    const res = await fetch(`${backendUrl}/api/teachers${queryString ? `?${queryString}` : ""}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      cache: "no-store",
    });

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return NextResponse.json(data, {
          headers: {
            "Cache-Control": "no-store",
            "X-Data-Source": "backend-database",
          },
        });
      }
    }

    return NextResponse.json(
      { message: "Faculty directory database returned an unexpected response." },
      { status: res.status || 502 }
    );
  } catch {
    return NextResponse.json(
      { message: "Faculty directory database is temporarily unavailable." },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
