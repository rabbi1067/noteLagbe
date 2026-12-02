import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";
import { mergeCoursesWithCatalog, filterCourseList } from "@/lib/courseCatalogHelper";

export const dynamic = "force-dynamic";

let cachedCoursesResponse: { data: any[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 15 * 1000; // 15 seconds server memory cache (zero-lag freshness)

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim() || "";
  const semesterStr = searchParams.get("semester");
  const electiveGroup = searchParams.get("electiveGroup")?.trim();
  const department = searchParams.get("department")?.trim();
  const batchFilter = searchParams.get("batchFilter") as ("all" | "batch_60_71" | "batch_72_plus") | null;
  const filterType = searchParams.get("filterType")?.trim() || "";

  const semester = semesterStr ? parseInt(semesterStr, 10) : null;
  const authHeader = request.headers.get("authorization") || "";
  const isAuthenticatedReq = Boolean(authHeader.trim());
  const isDefaultQuery = !isAuthenticatedReq && !query && semester === null && !electiveGroup && (!department || department === "ALL") && (!batchFilter || batchFilter === "all") && !filterType;

  // 1. Ultra-fast Server-Memory Hit (<1ms) strictly for public unauthenticated catalog requests
  if (isDefaultQuery && cachedCoursesResponse && (Date.now() - cachedCoursesResponse.timestamp < CACHE_TTL_MS)) {
    return NextResponse.json(cachedCoursesResponse.data, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        "X-Data-Source": "edge-memory",
      },
    });
  }

  // 2. Fetch live data from Spring Boot backend with 6s timeout, merging with complete 193-course catalog
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);
  try {
    const backendUrl = resolveBackendBaseUrl();
    const queryString = searchParams.toString();
    const clientIp = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "";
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
        const mergedAll = mergeCoursesWithCatalog(rawData);
        if (isAuthenticatedReq) {
          return NextResponse.json(mergedAll, {
            headers: {
              "Cache-Control": "private, no-store",
              "X-Data-Source": "backend-live-auth",
            },
          });
        }
        if (isDefaultQuery) {
          cachedCoursesResponse = { data: mergedAll, timestamp: Date.now() };
          return NextResponse.json(mergedAll, {
            headers: {
              "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
              "X-Data-Source": "backend-live-merged",
            },
          });
        }
        const filterParams = { query, semester, electiveGroup, department, batchFilter: batchFilter || undefined, filterType };
        const filtered = filterCourseList(mergedAll, filterParams);
        return NextResponse.json(filtered, {
          headers: {
            "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
            "X-Data-Source": "backend-live-filtered",
          },
        });
      }
    }
  } catch {
    // Backend cold or offline -> trigger background warm-up ping
    try {
      const backendUrl = resolveBackendBaseUrl();
      fetch(`${backendUrl}/api/courses`, { cache: "no-store" }).catch(() => {});
    } catch {}
  } finally {
    clearTimeout(timeoutId);
  }

  // 3. Resilient Fallback using pre-bundled authentic 193 courses (Batch 60-71 & Batch 72+ OBE)
  const fullCatalog = mergeCoursesWithCatalog([]);
  const filterParams = { query, semester, electiveGroup, department, batchFilter: batchFilter || undefined, filterType };
  const result = isDefaultQuery
    ? fullCatalog
    : filterCourseList(fullCatalog, filterParams);

  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "no-store",
      "X-Data-Source": "catalog-bundled-fallback",
    },
  });
}
