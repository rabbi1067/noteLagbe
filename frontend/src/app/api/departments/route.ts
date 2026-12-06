import { NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const clientIp = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
    const backendRes = await fetch(`${backendUrl}/api/departments`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      cache: "no-store",
    });

    if (backendRes.ok) {
      const data = await backendRes.json();
      if (data && Array.isArray(data.departments)) {
        return NextResponse.json(data, {
          headers: {
            "Cache-Control": "no-store",
            "X-Data-Source": "backend-database",
          },
        });
      }
    }
    return NextResponse.json(
      { success: false, error: "BACKEND_ERROR", departments: [] },
      { status: backendRes.status || 502 }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "BACKEND_UNAVAILABLE", departments: [] },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
