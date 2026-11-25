import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";
import catalogCourses from "@/data/courses_catalog.json";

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
  const cat = (catalogCourses as any[]).find((c) => c.code?.toUpperCase() === code);

  // 1. Try backend
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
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
      if (data && data.code) {
        return NextResponse.json({
          ...cat,
          ...data,
          code,
          teachers: (data.teachers && data.teachers.length > 0) ? data.teachers : (cat?.teachers || []),
        });
      }
    }
  } catch {
    // Backend timeout or offline
  } finally {
    clearTimeout(timeoutId);
  }

  // 2. Return catalog course if available
  if (cat) {
    return NextResponse.json(cat, {
      headers: { "X-Data-Source": "catalog-fallback" },
    });
  }

  return NextResponse.json({ message: `Course ${code} not found in catalog` }, { status: 404 });
}
