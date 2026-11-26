import { NextRequest, NextResponse } from "next/server";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";

export const dynamic = "force-dynamic";

const MAX_PROXY_BYTES = 60 * 1024 * 1024; // 60 MB ceiling

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (!h || h === "localhost" || h === "0.0.0.0" || h === "::1" || h === "[::1]") return true;
  if (h.endsWith(".local") || h.endsWith(".internal")) return true;
  // IPv4 private / loopback / link-local / CGNAT
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }
  return false;
}

function isAllowedDocumentHost(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") {
      // Allow http only for explicit local dev backend URL
      const backendHost = new URL(resolveBackendBaseUrl()).host;
      if (!(parsed.protocol === "http:" && parsed.host === backendHost && parsed.hostname === "localhost")) {
        return null;
      }
    }
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLoopbackHost(host)) {
      return null;
    }

    let backendHostname = "";
    try {
      backendHostname = new URL(resolveBackendBaseUrl()).hostname.toLowerCase();
    } catch {}

    const allowed =
      host === "res.cloudinary.com" ||
      host.endsWith(".cloudinary.com") ||
      host.endsWith(".r2.dev") ||
      host.endsWith(".r2.cloudflarestorage.com") ||
      host === "notelagbe-backend.onrender.com" ||
      (backendHostname && host === backendHostname) ||
      host === "drive.google.com" ||
      host === "docs.google.com" ||
      host.endsWith(".googleusercontent.com");

    return allowed ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Restricted Server-Side Document & PDF Proxy
 * Fetches documents strictly from allowlisted academic cloud storage origins
 * to bypass storage CORS blocks without exposing open SSRF.
 */
export async function GET(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams;
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  let currentUrl = isAllowedDocumentHost(targetUrl);
  if (!currentUrl) {
    return NextResponse.json(
      { error: "URL host or protocol is not permitted by document proxy policy." },
      { status: 403 }
    );
  }

  try {
    let upstreamRes: Response | null = null;
    for (let redirects = 0; redirects < 4; redirects++) {
      upstreamRes = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "NoteLagbe-PDF-Proxy/1.0",
          Accept: "application/pdf,image/*,application/octet-stream,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(15000),
      });

      if (upstreamRes.status >= 300 && upstreamRes.status < 400) {
        const location = upstreamRes.headers.get("location");
        if (!location) break;
        const resolvedRedirect = new URL(location, currentUrl).toString();
        const safeNext = isAllowedDocumentHost(resolvedRedirect);
        if (!safeNext) {
          return NextResponse.json(
            { error: "Redirect destination is not permitted by document proxy policy." },
            { status: 403 }
          );
        }
        currentUrl = safeNext;
        continue;
      }
      break;
    }

    if (!upstreamRes || !upstreamRes.ok) {
      return NextResponse.json(
        { error: `Upstream fetch failed with status ${upstreamRes?.status || 502}` },
        { status: upstreamRes?.status || 502 }
      );
    }

    const contentLengthHeader = upstreamRes.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_PROXY_BYTES) {
      return NextResponse.json({ error: "Document exceeds maximum proxy size limit." }, { status: 413 });
    }

    const contentType = upstreamRes.headers.get("content-type") || "application/pdf";
    const arrayBuffer = await upstreamRes.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_PROXY_BYTES) {
      return NextResponse.json({ error: "Document exceeds maximum proxy size limit." }, { status: 413 });
    }

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to proxy document" },
      { status: 502 }
    );
  }
}
