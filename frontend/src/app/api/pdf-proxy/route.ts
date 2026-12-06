import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";
import { checkSlidingWindowRateLimit, getClientIdentifier } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const MAX_PROXY_BYTES = 60 * 1024 * 1024; // 60 MB ceiling

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (!ip) return true;
  if (ip === "::1" || ip === "::" || ip.startsWith("fe80:") || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("64:ff9b:") || ip.startsWith("2001:db8:")) {
    return true;
  }
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const ipv4 = v4.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  return false;
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "0.0.0.0" || h === "::1") return true;
  if (h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return true;
  if (net.isIP(h)) {
    return isPrivateOrReservedIp(h);
  }
  return false;
}

async function verifyDnsPublicHost(hostname: string): Promise<boolean> {
  const cleanHost = hostname.trim().replace(/^\[|\]$/g, "");
  if (net.isIP(cleanHost)) {
    return !isPrivateOrReservedIp(cleanHost);
  }
  try {
    const addrs = await dns.lookup(cleanHost, { all: true });
    if (!addrs || addrs.length === 0) return false;
    return addrs.every((entry) => !isPrivateOrReservedIp(entry.address));
  } catch {
    return false;
  }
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
  const clientKey = getClientIdentifier(req);
  const rateCheck = checkSlidingWindowRateLimit(clientKey, {
    windowMs: 60_000,
    maxRequests: 60,
    keyPrefix: "pdf-proxy",
  });
  if (!rateCheck.success) {
    return NextResponse.json(
      { error: rateCheck.message || "Too many proxy requests." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfterSeconds) } }
    );
  }

  const searchParams = req.nextUrl.searchParams;
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  let currentUrl = isAllowedDocumentHost(targetUrl);
  if (!currentUrl || !(await verifyDnsPublicHost(currentUrl.hostname))) {
    return NextResponse.json(
      { error: "URL host or protocol is not permitted by document proxy policy." },
      { status: 403 }
    );
  }

  try {
    const fetchWithRedirects = async (initialUrl: URL): Promise<Response | null> => {
      let current = initialUrl;
      let res: Response | null = null;
      for (let redirects = 0; redirects < 4; redirects++) {
        res = await fetch(current.toString(), {
          method: "GET",
          redirect: "manual",
          headers: {
            "User-Agent": "NoteLagbe-PDF-Proxy/1.0",
            Accept: "application/pdf,image/*,application/octet-stream,*/*;q=0.8",
          },
          signal: AbortSignal.timeout(25000),
        });

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get("location");
          if (!location) break;
          const resolvedRedirect = new URL(location, current).toString();
          const safeNext = isAllowedDocumentHost(resolvedRedirect);
          if (!safeNext || !(await verifyDnsPublicHost(safeNext.hostname))) {
            return NextResponse.json(
              { error: "Redirect destination is not permitted by document proxy policy." },
              { status: 403 }
            );
          }
          current = safeNext;
          continue;
        }
        break;
      }
      return res;
    };

    let upstreamRes = await fetchWithRedirects(currentUrl);

    // Fallback: If Cloudinary image/upload rejects PDF delivery (401/403/404), retry raw/upload automatically
    if (
      (!upstreamRes || (!upstreamRes.ok && [401, 403, 404].includes(upstreamRes.status))) &&
      currentUrl.hostname.toLowerCase().endsWith("cloudinary.com") &&
      currentUrl.pathname.includes("/image/upload/")
    ) {
      const rawAlt = new URL(currentUrl.toString().replace("/image/upload/", "/raw/upload/"));
      if (isAllowedDocumentHost(rawAlt.toString()) && (await verifyDnsPublicHost(rawAlt.hostname))) {
        const altRes = await fetchWithRedirects(rawAlt);
        if (altRes && altRes.ok) {
          upstreamRes = altRes;
        }
      }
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
    const responseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    };
    if (contentLengthHeader) {
      responseHeaders["Content-Length"] = contentLengthHeader;
    }

    if (upstreamRes.body) {
      return new NextResponse(upstreamRes.body, {
        status: 200,
        headers: responseHeaders,
      });
    }

    const arrayBuffer = await upstreamRes.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_PROXY_BYTES) {
      return NextResponse.json({ error: "Document exceeds maximum proxy size limit." }, { status: 413 });
    }

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to proxy document" },
      { status: 502 }
    );
  }
}
