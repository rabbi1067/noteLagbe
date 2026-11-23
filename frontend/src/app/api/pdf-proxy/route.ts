import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Universal Server-Side Document & PDF Proxy
 * Eliminates browser CORS, X-Frame-Options, and cross-origin iframe blocking
 * by fetching directly from cloud storage (Cloudinary, Cloudflare R2, backend)
 * on the server and streaming bytes cleanly to the client canvas viewer.
 */
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const targetUrl = searchParams.get("url");

  if (!targetUrl || !targetUrl.startsWith("http")) {
    return NextResponse.json({ error: "Invalid or missing url parameter" }, { status: 400 });
  }

  try {
    const upstreamRes = await fetch(targetUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) NoteLagbe-PDF-Proxy/1.0",
        Accept: "*/*",
      },
      next: { revalidate: 3600 },
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: `Upstream fetch failed with status ${upstreamRes.status}` },
        { status: upstreamRes.status }
      );
    }

    const contentType = upstreamRes.headers.get("content-type") || "application/pdf";
    const arrayBuffer = await upstreamRes.arrayBuffer();

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=43200",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to proxy document", details: err?.message || String(err) },
      { status: 502 }
    );
  }
}
