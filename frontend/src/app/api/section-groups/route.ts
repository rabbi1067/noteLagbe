import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function extractForwardHeaders(request: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  const auth = request.headers.get("authorization");
  if (auth) headers.Authorization = auth;
  const xff = request.headers.get("x-forwarded-for");
  if (xff) headers["X-Forwarded-For"] = xff;
  return headers;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/section-groups${qs ? `?${qs}` : ""}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(
      data || { success: res.ok, count: 0, groups: [], retentionPolicy: "1_YEAR" },
      { status: res.status }
    );
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "BACKEND_UNAVAILABLE",
        message: err?.message || "Section groups database is temporarily unavailable.",
        groups: [],
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const body = await request.text();
    const backendUrl = resolveBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/section-groups`, {
      method: "POST",
      signal: controller.signal,
      headers: extractForwardHeaders(request),
      body,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({ success: false, message: "Invalid backend response." }));
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "BACKEND_UNAVAILABLE",
        message: err?.message || "Could not save section group to database.",
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function PATCH(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const body = await request.text();
    const backendUrl = resolveBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/section-groups${qs ? `?${qs}` : ""}`, {
      method: "PATCH",
      signal: controller.signal,
      headers: extractForwardHeaders(request),
      body: body || undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({ success: res.ok }));
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "BACKEND_UNAVAILABLE",
        message: err?.message || "Could not update section group in database.",
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const qs = searchParams.toString();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const res = await fetch(`${backendUrl}/api/section-groups${qs ? `?${qs}` : ""}`, {
      method: "DELETE",
      signal: controller.signal,
      headers: extractForwardHeaders(request),
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({ success: res.ok }));
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: "BACKEND_UNAVAILABLE",
        message: err?.message || "Could not delete section group from database.",
      },
      { status: 503 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
