import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";
import { sortCoursesNaturally } from "@/lib/courseCatalogHelper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const queryString = searchParams.toString();
  const authHeader = request.headers.get("authorization") || "";
  const clientIp = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/courses${queryString ? `?${queryString}` : ""}`, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(authHeader ? { Authorization: authHeader } : {}),
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      cache: "no-store",
    });

    if (res.ok) {
      const rawData = await res.json();
      if (Array.isArray(rawData)) {
        const sorted = sortCoursesNaturally(rawData);
        return NextResponse.json(sorted, {
          headers: {
            "Cache-Control": authHeader.trim() ? "private, no-store" : "no-store",
            "X-Data-Source": "backend-database",
          },
        });
      }
    }

    return NextResponse.json(
      { message: "Courses database returned an unexpected response." },
      { status: res.status || 502 }
    );
  } catch {
    return NextResponse.json(
      { message: "Courses database is temporarily unavailable." },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
