"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import {
  X,
  Lock,
  Download,
  ShieldCheck,
  Sparkles,
  BookOpen,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Maximize2,
  Minimize2,
  FileText,
  Columns,
  Maximize,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  Layers,
  Save,
  AlertCircle,
  Loader2,
  RefreshCw,
  Eye,
  GripVertical,
  Coins,
  CheckCircle2,
  GraduationCap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { formatSemesterDisplay } from "@/lib/academicSemester";
import { api, API_BASE_URL, getToken, resolveDirectBackendApiUrl } from "@/lib/api";
import {
  convertImageToJpegBytes,
  inspectImageFile,
  inspectPdfOrientations,
  mergeFilesToSinglePdf,
  normalizeAndRotatePdfBytes,
  normalizeRotationDegrees,
} from "@/lib/pdfMerger";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import PDFCanvasViewer, { getPdfJs } from "@/components/PDFCanvasViewer";
import StudentPackUpgradePrompt from "@/components/StudentPackUpgradePrompt";

type ViewerDocKind = "pdf" | "image" | "drive-embed" | "pdf-embed" | "unsupported";

interface CachedDocEntry {
  kind: ViewerDocKind;
  blob: Blob;
  rawBytes: Uint8Array | null;
  timestamp: number;
}
const documentSessionCache = new Map<string, CachedDocEntry>();
const PERSISTENT_DOC_CACHE_NAME = "notelagbe-doc-cache-v3";
const PERSISTENT_DOC_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days on mobile/desktop device

if (typeof window !== "undefined" && "caches" in window) {
  void window.caches.delete("notelagbe-doc-cache-v1").catch(() => {});
  void window.caches.delete("notelagbe-doc-cache-v2").catch(() => {});
}

function buildPersistentCacheRequestUrl(docCacheKey: string): string {
  return `https://notelagbe.cache.local/doc/${encodeURIComponent(docCacheKey)}`;
}

function storeCachedDoc(key: string, entry: CachedDocEntry) {
  if (documentSessionCache.has(key)) {
    documentSessionCache.delete(key);
  }
  documentSessionCache.set(key, entry);
  // Bounded LRU/FIFO eviction (max 10 entries in RAM) to protect mobile heap memory
  if (documentSessionCache.size > 10) {
    const oldestKey = documentSessionCache.keys().next().value;
    if (oldestKey) documentSessionCache.delete(oldestKey);
  }
}

async function readPersistentCachedDoc(key: string): Promise<{ blob: Blob; contentType: string } | null> {
  if (typeof window === "undefined" || !("caches" in window)) return null;
  try {
    const cache = await window.caches.open(PERSISTENT_DOC_CACHE_NAME);
    const cacheReqUrl = buildPersistentCacheRequestUrl(key);
    const match = await cache.match(cacheReqUrl);
    if (!match) return null;
    const cachedAt = Number(match.headers.get("X-Cached-At") || 0);
    if (cachedAt > 0 && Date.now() - cachedAt > PERSISTENT_DOC_CACHE_TTL_MS) {
      void cache.delete(cacheReqUrl);
      return null;
    }
    const blob = await match.blob();
    if (!blob || blob.size === 0) {
      void cache.delete(cacheReqUrl);
      return null;
    }
    const contentType = match.headers.get("Content-Type") || blob.type || "";
    return { blob, contentType };
  } catch {
    return null;
  }
}

async function writePersistentCachedDoc(key: string, blob: Blob, contentType: string): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window) || !blob || blob.size === 0) return;
  // Keep persistent browser storage healthy: avoid caching files > 25MB on mobile Safari/Chrome
  if (blob.size > 25 * 1024 * 1024) return;
  try {
    const cache = await window.caches.open(PERSISTENT_DOC_CACHE_NAME);
    const keys = await cache.keys();
    if (keys.length >= 20) {
      await cache.delete(keys[0]);
    }
    const cacheRes = new Response(blob, {
      status: 200,
      headers: {
        "Content-Type": contentType || blob.type || "application/pdf",
        "X-Cached-At": String(Date.now()),
      },
    });
    await cache.put(buildPersistentCacheRequestUrl(key), cacheRes);
  } catch {
    // Ignore private-browsing quota errors gracefully
  }
}

async function evictCachedDocsForResource(resourceId?: number | string | null): Promise<void> {
  if (!resourceId) return;
  const prefix = `${resourceId}_`;
  for (const k of Array.from(documentSessionCache.keys())) {
    if (k.startsWith(prefix)) {
      documentSessionCache.delete(k);
    }
  }
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      const cache = await window.caches.open(PERSISTENT_DOC_CACHE_NAME);
      const encodedPrefix = encodeURIComponent(prefix);
      const reqs = await cache.keys();
      await Promise.all(
        reqs
          .filter((r) => r.url.includes(`/doc/${encodedPrefix}`))
          .map((r) => cache.delete(r))
      );
    } catch {}
  }
}

function getGoogleDrivePreviewUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^#]*id=)([a-zA-Z0-9_-]{10,})/);
  if (driveMatch?.[1]) {
    return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  }
  const docsMatch = trimmed.match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]+)/);
  if (docsMatch?.[1] && docsMatch?.[2]) {
    return `https://docs.google.com/${docsMatch[1]}/d/${docsMatch[2]}/preview`;
  }
  return null;
}

function getAuthStreamUrl(
  resourceId: number | string,
  isAdminMode?: boolean,
  download = false,
  cacheBuster?: string | number
): string {
  const directBase = typeof window !== "undefined" ? resolveDirectBackendApiUrl() : null;
  const cleanBase = (directBase || API_BASE_URL).replace(/\/+$/, "");
  const base = `${cleanBase}/${isAdminMode ? "admin/" : ""}resources/${resourceId}/file`;
  const token = getToken();
  const tokenParam = token ? `&token=${encodeURIComponent(token)}` : "";
  const cb = cacheBuster !== undefined ? `&_t=${cacheBuster}` : "";
  return `${base}?${download ? "download=true" : "preview=true"}${tokenParam}${cb}`;
}

export function isRawR2StorageUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    url.includes(".r2.cloudflarestorage.com") ||
    ((url.includes(".r2.") || url.includes("r2_")) &&
      !url.includes("X-Amz-Signature") &&
      !url.includes(".r2.dev"))
  );
}

export function resolveSafeEmbedUrl(
  rawUrl?: string | null,
  resourceId?: number | string,
  isAdmin?: boolean
): string {
  if (!rawUrl) return "";
  // If it's a raw un-presigned Cloudflare R2 endpoint, direct browser iframe access will fail with InvalidArgumentAuthorization.
  // Instead, route through the backend streaming endpoint which generates an authentic AWS HMAC-SHA256 presigned redirect!
  if (isRawR2StorageUrl(rawUrl) && resourceId) {
    return getAuthStreamUrl(resourceId, isAdmin, false);
  }
  return rawUrl;
}

async function inspectBlobFormat(
  blob: Blob,
  headerContentType: string,
  fallbackUrl?: string
): Promise<{ kind: ViewerDocKind; normalizedBlob: Blob }> {
  const ct = (headerContentType || blob.type || "").split(";")[0].trim().toLowerCase();
  const headBytes = new Uint8Array(await blob.slice(0, 16).arrayBuffer());

  const startsWith = (...sig: number[]) =>
    headBytes.length >= sig.length && sig.every((b, idx) => headBytes[idx] === b);

  // Magic-byte PDF detection (%PDF) fixes un-extensioned Cloudinary raw URLs served as application/octet-stream
  if (startsWith(0x25, 0x50, 0x44, 0x46)) {
    const mime = "application/pdf";
    return { kind: "pdf", normalizedBlob: ct === mime ? blob : new Blob([blob], { type: mime }) };
  }

  let detectedImgMime = "";
  if (startsWith(0x89, 0x50, 0x4e, 0x47)) detectedImgMime = "image/png";
  else if (startsWith(0xff, 0xd8, 0xff)) detectedImgMime = "image/jpeg";
  else if (startsWith(0x47, 0x49, 0x46, 0x38)) detectedImgMime = "image/gif";
  else if (startsWith(0x52, 0x49, 0x46, 0x46) && headBytes[8] === 0x57 && headBytes[9] === 0x45) detectedImgMime = "image/webp";

  if (detectedImgMime || ct.startsWith("image/")) {
    const mime = detectedImgMime || ct;
    return { kind: "image", normalizedBlob: ct === mime ? blob : new Blob([blob], { type: mime }) };
  }

  if (ct === "application/pdf") {
    return { kind: "pdf", normalizedBlob: blob };
  }

  const lowerUrl = (fallbackUrl || "").toLowerCase();
  if (
    startsWith(0x50, 0x4b, 0x03, 0x04) ||
    ct.includes("wordprocessingml") ||
    ct.includes("msword") ||
    ct.includes("zip") ||
    /\.(docx?|pptx?|xlsx?|zip|rar)(\?|$)/i.test(lowerUrl)
  ) {
    return { kind: "unsupported", normalizedBlob: blob };
  }

  if (lowerUrl.includes(".pdf")) {
    const mime = "application/pdf";
    return { kind: "pdf", normalizedBlob: new Blob([blob], { type: mime }) };
  }

  return { kind: "unsupported", normalizedBlob: blob };
}

function PageThumbnail({
  pdfBytes,
  blobUrl,
  pageNum,
  rotation = 0,
}: {
  pdfBytes?: Uint8Array | null;
  blobUrl?: string | null;
  pageNum: number;
  rotation?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let loadingTask: any = null;
    let docInstance: any = null;
    async function renderThumb() {
      if (!blobUrl && !pdfBytes) return;
      try {
        const pdfjs = await import("pdfjs-dist");
        if (pdfjs.GlobalWorkerOptions) {
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
        }
        loadingTask = pdfjs.getDocument(
          blobUrl
            ? {
                url: blobUrl,
                cMapUrl: "/cmaps/",
                cMapPacked: true,
              }
            : {
                data: pdfBytes as Uint8Array,
                cMapUrl: "/cmaps/",
                cMapPacked: true,
              }
        );
        docInstance = await loadingTask.promise;
        if (!active) return;
        const page = await docInstance.getPage(pageNum);
        if (!active) return;
        const viewport = page.getViewport({ scale: 0.22, rotation });
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (active) setLoading(false);
      } catch {
        if (active) setLoading(false);
      } finally {
        if (docInstance) {
          try {
            await docInstance.destroy();
          } catch {}
        }
      }
    }
    void renderThumb();
    return () => {
      active = false;
      if (loadingTask) {
        try {
          void loadingTask.destroy();
        } catch {}
      }
    };
  }, [pdfBytes, blobUrl, pageNum, rotation]);

  return (
    <div className="relative w-full h-44 flex items-center justify-center bg-slate-900/60 rounded-xl overflow-hidden border border-slate-700/60 p-2">
      {loading && (
        <div className="flex flex-col items-center gap-1.5 text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-amber-500" />
          <span className="text-[10px]">Page {pageNum}</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
        }}
        className={loading ? "hidden" : "block shadow-md rounded"}
      />
    </div>
  );
}

interface PDFViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  resource: any;
  courseCode: string;
  isUnlocked: boolean;
  onUnlockedSuccess: () => void;
  isAdminMode?: boolean;
  simulateNoQuota?: boolean;
  onFileUpdated?: (newFileUrl: string) => void;
}

export default function PDFViewerModal({
  isOpen,
  onClose,
  resource,
  courseCode,
  isUnlocked,
  onUnlockedSuccess,
  isAdminMode = false,
  simulateNoQuota = false,
  onFileUpdated,
}: PDFViewerModalProps) {
  const { user, isAuthenticated, isAdmin, isSuperAdmin, setShowAuthModal, refreshProfile } = useAuth();
  const { language } = useLanguage();
  const hasCourseQuota = Boolean(
    isAuthenticated &&
      user &&
      !user.subscriptionPaused &&
      !simulateNoQuota &&
      (isAdmin ||
        isSuperAdmin ||
        user.role === "ROLE_MANAGER" ||
        user.unlimited ||
        (user.hasActiveSubscription && (user.remainingCoursesCount ?? 0) > 0))
  );
  const [unlocking, setUnlocking] = useState(false);
  const [unlockingCredits, setUnlockingCredits] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270 degrees (for images/embeds)
  const [viewWidthMode, setViewWidthMode] = useState<"narrow" | "wide">("wide");
  const [pdfViewLayout, setPdfViewLayout] = useState<"scroll" | "single">("scroll");
  const [hdClarity, setHdClarity] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Per-page PDF orientation normalization & rotation state
  const [rawPdfBytes, setRawPdfBytes] = useState<Uint8Array | null>(null);
  const [activePdfBytes, setActivePdfBytes] = useState<Uint8Array | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [activePdfPage, setActivePdfPage] = useState(1);
  const [pageExtraRotations, setPageExtraRotations] = useState<Record<number, number>>({});
  const [pageOrder, setPageOrder] = useState<number[]>([]);
  const [draggedCardIndex, setDraggedCardIndex] = useState<number | null>(null);
  const [dragOverCardIndex, setDragOverCardIndex] = useState<number | null>(null);
  const [pageOrganizerOpen, setPageOrganizerOpen] = useState(false);
  const [autoAlignMixedPdf, setAutoAlignMixedPdf] = useState(true);
  const [autoAlignedPagesList, setAutoAlignedPagesList] = useState<number[]>([]);
  const [pdfChangedFromRaw, setPdfChangedFromRaw] = useState(false);

  // Standalone image orientation & physical save state
  const [rawImageBlob, setRawImageBlob] = useState<Blob | null>(null);
  const [activeImageBytes, setActiveImageBytes] = useState<Uint8Array | null>(null);
  const [imageIsLandscape, setImageIsLandscape] = useState(false);
  const [imageCssFallback, setImageCssFallback] = useState(false);
  const [savingFixedFile, setSavingFixedFile] = useState(false);

  // Download and external new-tab privileges are enabled in Admin mode (inside /admin console),
  // whereas document editing controls (Crop/Re-Scan/Organize/Rotate/HD toggle) are strictly SUPER_ADMIN only.
  const canDownloadAndOpen = Boolean(isAdminMode);
  const canEditDocument = Boolean(isAdminMode && isSuperAdmin);

  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [accessLockedByServer, setAccessLockedByServer] = useState(false);
  const [sessionAuthError, setSessionAuthError] = useState(false);
  const effectiveUnlocked = Boolean(isUnlocked && !accessLockedByServer);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const justSavedUrlRef = useRef<string | null>(null);
  const justSavedResourceIdRef = useRef<number | string | null>(null);
  const justSavedTimeRef = useRef<number>(0);
  const [detectedKind, setDetectedKind] = useState<ViewerDocKind>("pdf");
  const [embedUrl, setEmbedUrl] = useState<string>("");
  const [useGoogleDocsEmbed, setUseGoogleDocsEmbed] = useState(true);
  const [retryTick, setRetryTick] = useState(0);

  const replaceBlobUrl = useCallback((nextUrl: string | null) => {
    const prevUrl = activeBlobUrlRef.current;
    activeBlobUrlRef.current = nextUrl;
    setBlobUrl(nextUrl);
    if (prevUrl && prevUrl !== nextUrl) {
      setTimeout(() => {
        try {
          URL.revokeObjectURL(prevUrl);
        } catch {}
      }, 5000);
    }
  }, []);

  const drivePreviewUrl = useMemo(
    () => getGoogleDrivePreviewUrl(resource?.fileUrl),
    [resource?.fileUrl]
  );

  // Reset controls whenever a new resource is opened
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setZoom(100);
      setRotation(0);
      setActivePdfPage(1);
      setPageExtraRotations({});
      setPageOrder([]);
      setPageOrganizerOpen(false);
      setAutoAlignMixedPdf(true);
      setAutoAlignedPagesList([]);
      setPdfChangedFromRaw(false);
      setRawImageBlob(null);
      setActiveImageBytes(null);
      setImageIsLandscape(false);
      setImageCssFallback(false);
      setAccessLockedByServer(false);
      setSessionAuthError(false);
    });
    return () => {
      active = false;
    };
  }, [isOpen, resource?.id, isUnlocked]);

  // Fetch document securely via Authorization header and render from local Blob URL
  useEffect(() => {
    if (!isOpen || !resource || !effectiveUnlocked || (!resource.id && !resource.fileUrl)) {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        replaceBlobUrl(null);
        setRawPdfBytes(null);
        setActivePdfBytes(null);
        setPdfPageCount(0);
        setRawImageBlob(null);
        setActiveImageBytes(null);
        setImageIsLandscape(false);
        setImageCssFallback(false);
        setDocError(null);
        setDocLoading(false);
        setSessionAuthError(false);
      });
      return () => {
        active = false;
      };
    }

    if (drivePreviewUrl) {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        replaceBlobUrl(null);
        setRawPdfBytes(null);
        setActivePdfBytes(null);
        setPdfPageCount(0);
        setRawImageBlob(null);
        setActiveImageBytes(null);
        setImageIsLandscape(false);
        setImageCssFallback(false);
        setDetectedKind("drive-embed");
        setDocError(null);
        setDocLoading(false);
      });
      return () => {
        active = false;
      };
    }

    let cancelled = false;
    const controller = new AbortController();

    const loadDocument = async () => {
      // If this re-render was triggered by saving the currently active PDF/image in this modal,
      // the newly normalized/rotated PDF or image is ALREADY active in memory.
      const isJustSaved =
        justSavedResourceIdRef.current &&
        String(justSavedResourceIdRef.current) === String(resource.id) &&
        Date.now() - justSavedTimeRef.current < 15000;

      if (isJustSaved) {
        setDocLoading(false);
        return;
      }
      justSavedUrlRef.current = null;
      justSavedResourceIdRef.current = null;

      // In-Memory RAM Cache: 0ms reopen for viewed materials
      const docCacheKey = `${resource.id || ""}_${resource.fileUrl || ""}`;
      const cachedDoc = documentSessionCache.get(docCacheKey);
      if (cachedDoc && Date.now() - cachedDoc.timestamp < 1000 * 60 * 60) {
        setDetectedKind(cachedDoc.kind);
        const freshDisplayUrl = URL.createObjectURL(cachedDoc.blob);
        if (cachedDoc.kind === "pdf") {
          setRawPdfBytes(cachedDoc.rawBytes);
          setActivePdfBytes(cachedDoc.rawBytes);
          replaceBlobUrl(freshDisplayUrl);
          setDocLoading(false);
          return;
        } else if (cachedDoc.kind === "image") {
          setRawImageBlob(cachedDoc.blob);
          replaceBlobUrl(freshDisplayUrl);
          setDocLoading(false);
          return;
        }
        URL.revokeObjectURL(freshDisplayUrl);
      }

      setDocLoading(true);
      setDocError(null);
      setSessionAuthError(false);
      replaceBlobUrl(null);
      setEmbedUrl("");
      setRawPdfBytes(null);
      setActivePdfBytes(null);
      setPdfPageCount(0);
      setRawImageBlob(null);
      setActiveImageBytes(null);
      setImageIsLandscape(false);
      setImageCssFallback(false);
      setDetectedKind("pdf");

      // Persistent Device Disk Cache (Mobile + PC): < 30ms reopen even after page refresh
      const diskCached = await readPersistentCachedDoc(docCacheKey);
      if (diskCached && !cancelled) {
        const { kind, normalizedBlob } = await inspectBlobFormat(
          diskCached.blob,
          diskCached.contentType,
          resource.fileUrl
        );
        if (!cancelled && (kind === "pdf" || kind === "image")) {
          if (kind === "pdf") {
            const rawBytes = new Uint8Array(await normalizedBlob.arrayBuffer());
            if (!cancelled) {
              const displayUrl = URL.createObjectURL(normalizedBlob);
              setRawPdfBytes(rawBytes);
              setActivePdfBytes(rawBytes);
              replaceBlobUrl(displayUrl);
              storeCachedDoc(docCacheKey, {
                kind: "pdf",
                blob: normalizedBlob,
                rawBytes,
                timestamp: Date.now(),
              });
              setDetectedKind("pdf");
              setDocLoading(false);
              if (rawBytes.length < 15 * 1024 * 1024) {
                inspectPdfOrientations(rawBytes).then((info) => {
                  if (!cancelled) {
                    setPdfPageCount(info.pageCount);
                    setPageOrder(Array.from({ length: info.pageCount }, (_, i) => i + 1));
                    setActivePdfPage(1);
                  }
                }).catch(() => {});
              }
              return;
            }
          } else {
            const displayUrl = URL.createObjectURL(normalizedBlob);
            setRawImageBlob(normalizedBlob);
            replaceBlobUrl(displayUrl);
            storeCachedDoc(docCacheKey, {
              kind: "image",
              blob: normalizedBlob,
              rawBytes: null,
              timestamp: Date.now(),
            });
            setDetectedKind("image");
            setDocLoading(false);
            return;
          }
        }
      }

      try {
        let res: Response | null = null;
        let authOrLockStatus: number | null = null;

        // Senior Performance Strategy:
        // 1. Direct CDN Fetch: Skip URLs known to block direct browser XHR (raw R2 S3 endpoints, Cloudinary image/upload PDFs, Google Drive)
        const lowerFileUrl = (resource.fileUrl || "").toLowerCase();
        const isCloudinaryImagePdf =
          lowerFileUrl.includes("res.cloudinary.com") &&
          lowerFileUrl.includes("/image/upload/") &&
          lowerFileUrl.endsWith(".pdf");

        const isDirectCdn = Boolean(
          resource.fileUrl &&
          resource.fileUrl.startsWith("https://") &&
          !isRawR2StorageUrl(resource.fileUrl) &&
          !isCloudinaryImagePdf &&
          !lowerFileUrl.includes("drive.google.com") &&
          !lowerFileUrl.includes("docs.google.com")
        );

        if (isDirectCdn && resource.fileUrl) {
          try {
            const cdnTimeout = new AbortController();
            const cdnTimer = setTimeout(() => cdnTimeout.abort(), 18000);
            const abortHandler = () => cdnTimeout.abort();
            controller.signal.addEventListener("abort", abortHandler);

            res = await fetch(resource.fileUrl, {
              method: "GET",
              signal: cdnTimeout.signal,
            });
            clearTimeout(cdnTimer);
            controller.signal.removeEventListener("abort", abortHandler);
            if (!res.ok) res = null;
          } catch {
            res = null;
          }
        }

        // 2. Authenticated Backend Stream (handles private R2 S3 streams, Cloudinary ACL fallback & multi-page assembly)
        if (!res && resource.id && !cancelled) {
          const token = getToken();
          const targetUrl = getAuthStreamUrl(resource.id, isAdminMode, false);
          const headers: HeadersInit = {};
          if (token && !targetUrl.includes("token=")) {
            headers.Authorization = `Bearer ${token}`;
          }

          for (let attempt = 1; attempt <= 2 && !res && !cancelled; attempt++) {
            try {
              const streamTimeout = new AbortController();
              const timeoutTimer = setTimeout(() => streamTimeout.abort(), attempt === 1 ? 25000 : 30000);

              const abortHandler = () => streamTimeout.abort();
              controller.signal.addEventListener("abort", abortHandler);

              const streamRes = await fetch(targetUrl, {
                method: "GET",
                headers,
                signal: streamTimeout.signal,
              });
              clearTimeout(timeoutTimer);
              controller.signal.removeEventListener("abort", abortHandler);

              if (streamRes.status === 401 || streamRes.status === 403) {
                authOrLockStatus = streamRes.status;
                if (streamRes.status === 401) {
                  if (!cancelled) {
                    setSessionAuthError(true);
                    setDocError(
                      language === "bn"
                        ? "আপনার লগইন সেশন মেয়াদোত্তীর্ণ হয়েছে অথবা সাইন-ইন প্রয়োজন।"
                        : "Your session has expired or you need to sign in to view this material."
                    );
                    setDocLoading(false);
                  }
                  return;
                }
                void refreshProfile();
                if (!cancelled) {
                  setAccessLockedByServer(true);
                  setDocError(null);
                  setDocLoading(false);
                }
                return;
              }
              if (streamRes.ok) {
                res = streamRes;
              } else if (attempt === 2) {
                res = streamRes;
              }
            } catch (fetchErr) {
              console.warn(`Backend stream attempt ${attempt} failed:`, fetchErr);
              res = null;
              if (attempt === 1 && !cancelled) {
                await new Promise((r) => setTimeout(r, 400));
              }
            }
          }
        }

        // 3. Server-Side Next.js Streaming Proxy Fallback (eliminates CORS & retries Cloudinary raw/upload)
        if ((!res || !res.ok) && !authOrLockStatus && resource.fileUrl && !cancelled && resource.fileUrl.startsWith("http")) {
          try {
            const proxyTimeout = new AbortController();
            const proxyTimer = setTimeout(() => proxyTimeout.abort(), 22000);
            const abortHandler = () => proxyTimeout.abort();
            controller.signal.addEventListener("abort", abortHandler);

            const proxyRes = await fetch(`/api/pdf-proxy?url=${encodeURIComponent(resource.fileUrl)}`, {
              method: "GET",
              signal: proxyTimeout.signal,
            });
            clearTimeout(proxyTimer);
            controller.signal.removeEventListener("abort", abortHandler);
            if (proxyRes.ok) {
              res = proxyRes;
            }
          } catch {
            // continue to fallback
          }
        }

        // 5. Ultra-Resilient Fallback: If byte fetch fails or times out, immediately switch to seamless cloud iframe!
        if (!res || !res.ok) {
          if (drivePreviewUrl && !cancelled) {
            setDetectedKind("drive-embed");
            setDocError(null);
            setDocLoading(false);
            return;
          }
          if (resource.fileUrl && !cancelled) {
            setDetectedKind("pdf-embed");
            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
            setDocError(null);
            setDocLoading(false);
            return;
          }
          let message = "Unable to load document preview.";
          if (res && !res.ok) {
            message = `Unable to load document (HTTP ${res.status}).`;
            try {
              const errData = await res.json();
              if (errData?.message) message = errData.message;
            } catch {}
          }
          throw new Error(message);
        }

        const contentType = (res.headers.get("content-type") || "").toLowerCase();

        // Check if response body is an error JSON
        if (contentType.includes("application/json")) {
          let message = "Document could not be retrieved from server.";
          try {
            const errData = await res.json();
            if (errData?.message) message = errData.message;
          } catch {}
          if (resource.fileUrl && !cancelled) {
            setDetectedKind("pdf-embed");
            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
            setDocError(null);
            setDocLoading(false);
            return;
          }
          throw new Error(message);
        }

        const rawBlob = await res.blob();
        if (rawBlob.size === 0) {
          if (resource.fileUrl && !cancelled) {
            setDetectedKind("pdf-embed");
            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
            setDocError(null);
            setDocLoading(false);
            return;
          }
          throw new Error("The server returned an empty file.");
        }

        const previewText = (await rawBlob.slice(0, 512).text()).trim();
        const lowerHead = previewText.toLowerCase();
        if (
          contentType.includes("application/json") ||
          (previewText.startsWith("{") && previewText.includes('"status"'))
        ) {
          if (resource.fileUrl && !cancelled) {
            setDetectedKind("pdf-embed");
            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
            setDocError(null);
            setDocLoading(false);
            return;
          }
          let jsonMsg = "Document could not be retrieved from storage.";
          try {
            const parsed = JSON.parse(await rawBlob.text());
            if (parsed?.message) jsonMsg = parsed.message;
          } catch {}
          throw new Error(jsonMsg);
        }

        if (
          contentType.startsWith("text/html") ||
          lowerHead.startsWith("<!doctype html") ||
          lowerHead.startsWith("<html")
        ) {
          if (drivePreviewUrl) {
            if (!cancelled) {
              setDetectedKind("drive-embed");
              setDocError(null);
              setDocLoading(false);
            }
            return;
          }
          if (resource.fileUrl && !cancelled) {
            setDetectedKind("pdf-embed");
            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
            setDocError(null);
            setDocLoading(false);
            return;
          }
          throw new Error("Source returned a webpage instead of a viewable document.");
        }

        const { kind, normalizedBlob } = await inspectBlobFormat(rawBlob, contentType, resource.fileUrl);
        if (cancelled) return;

        if (kind === "pdf") {
          const buf = await normalizedBlob.arrayBuffer();
          if (cancelled) return;
          const rawBytes = new Uint8Array(buf);
          const displayUrl = URL.createObjectURL(normalizedBlob);

          setRawPdfBytes(rawBytes);
          setActivePdfBytes(rawBytes);
          replaceBlobUrl(displayUrl);

          storeCachedDoc(docCacheKey, {
            kind: "pdf",
            blob: normalizedBlob,
            rawBytes,
            timestamp: Date.now(),
          });
          void writePersistentCachedDoc(docCacheKey, normalizedBlob, "application/pdf");

          setDetectedKind("pdf");
          setDocLoading(false);

          // Lightweight asynchronous inspection for page count and rotations
          if (rawBytes.length < 15 * 1024 * 1024) {
            inspectPdfOrientations(rawBytes).then((info) => {
              if (!cancelled) {
                setPdfPageCount(info.pageCount);
                setPageOrder(Array.from({ length: info.pageCount }, (_, i) => i + 1));
                setActivePdfPage(1);
              }
            }).catch(() => {});
          }
        } else {
          if (kind === "image") {
            setRawImageBlob(normalizedBlob);
            const displayUrl = URL.createObjectURL(normalizedBlob);
            replaceBlobUrl(displayUrl);
            setDocLoading(false);

            storeCachedDoc(docCacheKey, {
              kind: "image",
              blob: normalizedBlob,
              rawBytes: null,
              timestamp: Date.now(),
            });
            void writePersistentCachedDoc(docCacheKey, normalizedBlob, normalizedBlob.type || "image/jpeg");

            try {
              inspectImageFile(
                new File([normalizedBlob], "preview.jpg", {
                  type: normalizedBlob.type || "image/jpeg",
                })
              ).then((info) => {
                if (!cancelled) {
                  setImageIsLandscape(info.isLandscape);
                }
              }).catch(() => {});
            } catch {
              if (!cancelled) {
                setImageIsLandscape(false);
              }
            }
          } else {
            if (!cancelled) {
              replaceBlobUrl(URL.createObjectURL(normalizedBlob));
              setDocLoading(false);
            }
          }
        }
      } catch (err: unknown) {
        if (cancelled || (err instanceof DOMException && err.name === "AbortError")) return;
        if (drivePreviewUrl) {
          setDetectedKind("drive-embed");
          setDocError(null);
          setDocLoading(false);
        } else if (resource.fileUrl) {
          setDetectedKind("pdf-embed");
          setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
          setDocError(null);
          setDocLoading(false);
        } else {
          const msg = err instanceof Error ? err.message : "Failed to load document preview.";
          setDocError(msg);
          setDocLoading(false);
        }
      } finally {
        if (!cancelled) {
          setDocLoading(false);
        }
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
      controller.abort();
      const keepingJustSaved =
        justSavedResourceIdRef.current &&
        String(justSavedResourceIdRef.current) === String(resource?.id) &&
        Date.now() - justSavedTimeRef.current < 15000;
      if (!keepingJustSaved && activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
        activeBlobUrlRef.current = null;
      }
    };
  }, [isOpen, resource?.id, resource?.fileUrl, effectiveUnlocked, isAdminMode, drivePreviewUrl, retryTick, replaceBlobUrl, language, refreshProfile]);

  const handleRotateActivePdfPage = useCallback(
    (deltaDeg: number) => {
      if (!rawPdfBytes || pdfPageCount === 0) return;
      const origPageNum =
        pageOrder && pageOrder[activePdfPage - 1] !== undefined
          ? pageOrder[activePdfPage - 1]
          : activePdfPage;
      const currentEffective = pageExtraRotations[origPageNum] ?? 0;
      const nextRot = normalizeRotationDegrees(currentEffective + deltaDeg);
      const nextMap = { ...pageExtraRotations, [origPageNum]: nextRot };
      setPageExtraRotations(nextMap);
      setPdfChangedFromRaw(true);
    },
    [rawPdfBytes, pdfPageCount, pageOrder, pageExtraRotations, activePdfPage]
  );

  const handleResetPdfRotations = useCallback(() => {
    setPageExtraRotations({});
    setAutoAlignMixedPdf(false);
    const hasOrderChanged = pageOrder.length > 0 && pageOrder.some((p, i) => p !== i + 1);
    setPdfChangedFromRaw(hasOrderChanged);
    toast.info("PDF page rotations reset to 0°.");
  }, [pageOrder]);

  const handleToggleAutoAlignPdf = useCallback(() => {
    const nextAuto = !autoAlignMixedPdf;
    setAutoAlignMixedPdf(nextAuto);
    if (!nextAuto) {
      setPageExtraRotations({});
      const hasOrderChanged = pageOrder.length > 0 && pageOrder.some((p, i) => p !== i + 1);
      setPdfChangedFromRaw(hasOrderChanged);
    }
  }, [autoAlignMixedPdf, pageOrder]);

  const handleRotateAllPdfPages = useCallback(
    (deltaDeg: number) => {
      if (!rawPdfBytes || pdfPageCount === 0) return;
      const nextMap: Record<number, number> = {};
      for (let p = 1; p <= pdfPageCount; p++) {
        const currentEffective = pageExtraRotations[p] ?? 0;
        nextMap[p] = normalizeRotationDegrees(currentEffective + deltaDeg);
      }
      setPageExtraRotations(nextMap);
      setPdfChangedFromRaw(true);
    },
    [rawPdfBytes, pdfPageCount, pageExtraRotations]
  );

  const handleSwapPages = useCallback(
    (idxA: number, idxB: number) => {
      if (!rawPdfBytes || pdfPageCount <= 1) return;
      const effectiveOrder =
        pageOrder.length === pdfPageCount && pageOrder.length > 0
          ? [...pageOrder]
          : Array.from({ length: pdfPageCount }, (_, i) => i + 1);
      if (idxA < 0 || idxA >= effectiveOrder.length || idxB < 0 || idxB >= effectiveOrder.length) return;
      const nextOrder = [...effectiveOrder];
      const temp = nextOrder[idxA];
      nextOrder[idxA] = nextOrder[idxB];
      nextOrder[idxB] = temp;
      setPageOrder(nextOrder);
      setPdfChangedFromRaw(true);
      toast.success(`Position updated: Page ${idxA + 1} ↔ Page ${idxB + 1}`);
    },
    [rawPdfBytes, pdfPageCount, pageOrder]
  );

  const handleMovePageOrder = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (!rawPdfBytes || pdfPageCount <= 1 || fromIdx === toIdx) return;
      const effectiveOrder =
        pageOrder.length === pdfPageCount && pageOrder.length > 0
          ? [...pageOrder]
          : Array.from({ length: pdfPageCount }, (_, i) => i + 1);
      if (fromIdx < 0 || fromIdx >= effectiveOrder.length || toIdx < 0 || toIdx >= effectiveOrder.length) return;

      const nextOrder = [...effectiveOrder];
      const [movedItem] = nextOrder.splice(fromIdx, 1);
      nextOrder.splice(toIdx, 0, movedItem);

      setPageOrder(nextOrder);
      setPdfChangedFromRaw(true);
      toast.success(`Page moved: Page ${fromIdx + 1} ➔ Position ${toIdx + 1}`);
    },
    [rawPdfBytes, pdfPageCount, pageOrder]
  );

  const handleMoveActivePageUp = useCallback(() => {
    if (activePdfPage <= 1) return;
    const currentIdx = activePdfPage - 1;
    handleSwapPages(currentIdx, currentIdx - 1);
    setActivePdfPage((p) => Math.max(1, p - 1));
  }, [activePdfPage, handleSwapPages]);

  const handleMoveActivePageDown = useCallback(() => {
    if (activePdfPage >= pdfPageCount) return;
    const currentIdx = activePdfPage - 1;
    handleSwapPages(currentIdx, currentIdx + 1);
    setActivePdfPage((p) => Math.min(pdfPageCount, p + 1));
  }, [activePdfPage, pdfPageCount, handleSwapPages]);

  const handleReverseAllPages = useCallback(() => {
    if (!rawPdfBytes || pdfPageCount <= 1) return;
    const effectiveOrder =
      pageOrder.length === pdfPageCount && pageOrder.length > 0
        ? [...pageOrder]
        : Array.from({ length: pdfPageCount }, (_, i) => i + 1);
    const nextOrder = [...effectiveOrder].reverse();
    setPageOrder(nextOrder);
    setPdfChangedFromRaw(true);
    toast.success("All pages reversed! Click 'Save Fixed PDF' to save permanently.");
  }, [rawPdfBytes, pdfPageCount, pageOrder]);

  const handleRotateSpecificPage = useCallback(
    (origPageNum: number, deltaDeg: number) => {
      if (!rawPdfBytes) return;
      const current = pageExtraRotations[origPageNum] ?? 0;
      const nextRot = normalizeRotationDegrees(current + deltaDeg);
      const nextMap = { ...pageExtraRotations, [origPageNum]: nextRot };
      setPageExtraRotations(nextMap);
      setPdfChangedFromRaw(true);
    },
    [rawPdfBytes, pageExtraRotations]
  );

  const handleResetPageOrderAndRotations = useCallback(() => {
    if (!rawPdfBytes) return;
    const originalOrder = Array.from({ length: pdfPageCount }, (_, i) => i + 1);
    setPageOrder(originalOrder);
    setPageExtraRotations({});
    setAutoAlignMixedPdf(false);
    setPdfChangedFromRaw(false);
    toast.info("Page order and rotations reset to original.");
  }, [rawPdfBytes, pdfPageCount]);

  const applyImageRotation = useCallback(
    (targetDeg: number) => {
      const next = normalizeRotationDegrees(targetDeg);
      setRotation(next);
      setImageCssFallback(false);
    },
    []
  );

  const persistFixedFileToResource = useCallback(
    async (fixedFile: File, successMessage: string) => {
      if (!canDownloadAndOpen || !resource?.id) return null;
      setSavingFixedFile(true);
      try {
        const uploadRes = await api.admin.uploadMaterialFile(fixedFile);
        // Mark just-saved BEFORE updating resource or notifying parent
        void evictCachedDocsForResource(resource.id);
        justSavedUrlRef.current = uploadRes.url;
        justSavedResourceIdRef.current = resource.id;
        justSavedTimeRef.current = Date.now();

        await api.admin.updateResourceFile(resource.id, uploadRes.url);
        toast.success(successMessage);
        if (onFileUpdated) {
          onFileUpdated(uploadRes.url);
        }
        return uploadRes.url;
      } catch (err: any) {
        toast.error(err?.message || "Failed to save fixed file");
        return null;
      } finally {
        setSavingFixedFile(false);
      }
    },
    [canDownloadAndOpen, resource, onFileUpdated]
  );

  const handleSaveFixedPdfToServer = useCallback(async () => {
    if (!canDownloadAndOpen || !resource?.id || !rawPdfBytes) return;
    const safeTitle = (resource.title || courseCode || "normalized_document")
      .replace(/[^a-z0-9._-]+/gi, "_")
      .replace(/\.pdf$/i, "");
    setSavingFixedFile(true);
    try {
      const res = await normalizeAndRotatePdfBytes(rawPdfBytes, {
        autoAlignMixed: false,
        pageOrder: pageOrder && pageOrder.length > 0 ? pageOrder : undefined,
        pageExtraRotations,
        targetOrientation: "AUTO_UNIFORM",
      });
      const fixedFile = new File([res.bytes as any], `${safeTitle}.pdf`, {
        type: "application/pdf",
      });

      // 1. Immediately update local state with rotated/normalized PDF bytes and object URL
      setRawPdfBytes(res.bytes);
      setActivePdfBytes(res.bytes);
      setPageOrder(Array.from({ length: (pageOrder.length || pdfPageCount) }, (_, i) => i + 1));
      setPageExtraRotations({});
      setAutoAlignedPagesList([]);
      setPdfChangedFromRaw(false);
      setPageOrganizerOpen(false);
      const updatedBlob = new Blob([res.bytes as any], { type: "application/pdf" });
      replaceBlobUrl(URL.createObjectURL(updatedBlob));

      // 2. Mark resource ID and timestamp BEFORE upload
      justSavedResourceIdRef.current = resource.id;
      justSavedTimeRef.current = Date.now();

      // 3. Upload & persist to server
      const savedUrl = await persistFixedFileToResource(
        fixedFile,
        "Fixed document with updated page positions & rotations saved permanently!"
      );
      if (savedUrl) {
        justSavedUrlRef.current = savedUrl;
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save fixed PDF");
    } finally {
      setSavingFixedFile(false);
    }
  }, [canDownloadAndOpen, resource, courseCode, rawPdfBytes, pageOrder, pageExtraRotations, pdfPageCount, persistFixedFileToResource, replaceBlobUrl]);

  // Admin 1-Click HD Re-Scan: Re-renders existing PDF pages, safely trims outer bedsheet/desk borders,
  // boosts paper whiteness & text clarity, and permanently replaces the stored PDF.
  const handleAdminHdRescanPdfToServer = useCallback(async () => {
    if (!canDownloadAndOpen || !resource?.id || !rawPdfBytes) return;
    const safeTitle = (resource.title || courseCode || "hd_rescanned_document")
      .replace(/[^a-z0-9._-]+/gi, "_")
      .replace(/\.pdf$/i, "");

    setSavingFixedFile(true);
    const toastId = toast.loading("Re-scanning & brightening pages to HD document scan...");
    let pdfDoc: any = null;
    try {
      const pdfjs = await getPdfJs();
      if (!pdfjs) throw new Error("PDF engine unavailable.");
      pdfDoc = await pdfjs.getDocument({
        data: rawPdfBytes.slice(0),
        cMapUrl: "/cmaps/",
        cMapPacked: true,
      }).promise;

      const total = pdfDoc.numPages;
      const effectiveOrder =
        pageOrder && pageOrder.length === total
          ? pageOrder
          : Array.from({ length: total }, (_, i) => i + 1);

      const pagePngFiles: File[] = [];
      for (let i = 0; i < effectiveOrder.length; i++) {
        const pageNum = effectiveOrder[i];
        const page = await pdfDoc.getPage(pageNum);
        const extraRot = pageExtraRotations[pageNum] || 0;
        const totalRot = ((page.rotate || 0) + extraRot) % 360;
        const baseVp = page.getViewport({ scale: 1, rotation: totalRot });
        const scale = Math.min(4.0, Math.max(1.8, 2600 / Math.max(baseVp.width, baseVp.height)));
        const vp = page.getViewport({ scale, rotation: totalRot });

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) throw new Error("Canvas context unavailable.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error(`Failed to snapshot page ${pageNum}`))),
            "image/png"
          );
        });
        canvas.width = 0;
        canvas.height = 0;
        pagePngFiles.push(new File([pngBlob], `Page_${i + 1}.png`, { type: "image/png" }));
      }

      const hdPdfFile = await mergeFilesToSinglePdf(pagePngFiles, safeTitle, undefined, {
        autoAlignMixed: true,
        enhanceContrast: true,
        autoTrimBorders: true,
        maxDim: 2600,
        quality: 0.92,
      });

      const hdBytes = new Uint8Array(await hdPdfFile.arrayBuffer());
      setRawPdfBytes(hdBytes);
      setActivePdfBytes(hdBytes);
      setPageOrder(Array.from({ length: effectiveOrder.length }, (_, i) => i + 1));
      setPageExtraRotations({});
      setAutoAlignedPagesList([]);
      setPdfChangedFromRaw(false);
      setPageOrganizerOpen(false);
      replaceBlobUrl(URL.createObjectURL(new Blob([hdBytes as any], { type: "application/pdf" })));

      const savedUrl = await persistFixedFileToResource(
        hdPdfFile,
        "HD white-paper scan saved permanently!"
      );
      if (savedUrl) {
        justSavedUrlRef.current = savedUrl;
        toast.success("✨ HD Re-Scan complete & saved!", { id: toastId });
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
      } else {
        toast.dismiss(toastId);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to HD re-scan PDF", { id: toastId });
    } finally {
      if (pdfDoc) {
        try {
          void pdfDoc.destroy();
        } catch {}
      }
      setSavingFixedFile(false);
    }
  }, [canDownloadAndOpen, resource, courseCode, rawPdfBytes, pageOrder, pageExtraRotations, persistFixedFileToResource, replaceBlobUrl]);

  const handleSaveFixedImageToServer = useCallback(
    async (convertToPortraitPdf: boolean) => {
      if (!canDownloadAndOpen || !resource?.id || !rawImageBlob) return;
      const safeTitle = (resource.title || courseCode || "material")
        .replace(/[^a-z0-9._-]+/gi, "_")
        .replace(/\.(jpe?g|png|webp|gif|pdf)$/i, "");
      const srcFile = new File([rawImageBlob], `${safeTitle}.jpg`, {
        type: rawImageBlob.type || "image/jpeg",
      });

      if (convertToPortraitPdf) {
        setSavingFixedFile(true);
        try {
          const pdfFile = await mergeFilesToSinglePdf([srcFile], safeTitle, undefined, {
            pageRotations: { 0: rotation },
            forcePortraitA4: true,
            maxDim: 2400,
            quality: 0.92,
            enhanceContrast: true,
            autoTrimBorders: true,
          });
          const pdfBytes = new Uint8Array(await pdfFile.arrayBuffer());
          setRotation(0);
          setActiveImageBytes(null);
          setRawImageBlob(null);
          setDetectedKind("pdf");
          setRawPdfBytes(pdfBytes);
          setActivePdfBytes(pdfBytes);
          setPdfPageCount(1);
          setPageOrder([1]);
          setPageExtraRotations({});
          const newBlob = new Blob([pdfBytes as any], { type: "application/pdf" });
          replaceBlobUrl(URL.createObjectURL(newBlob));

          justSavedResourceIdRef.current = resource.id;
          justSavedTimeRef.current = Date.now();

          const savedUrl = await persistFixedFileToResource(
            pdfFile,
            "Image converted to Portrait A4 PDF and saved!"
          );
          if (savedUrl) {
            justSavedUrlRef.current = savedUrl;
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
          }
        } catch (err: any) {
          toast.error(err?.message || "Failed to convert image to Portrait A4 PDF");
        } finally {
          setSavingFixedFile(false);
        }
        return;
      }

      setSavingFixedFile(true);
      try {
        const converted = await convertImageToJpegBytes(srcFile, rotation, {
          maxDim: 2400,
          quality: 0.9,
          enhanceContrast: true,
          autoTrimBorders: true,
        });
        const fixedImgFile = new File([converted.bytes as any], `${safeTitle}.jpg`, {
          type: "image/jpeg",
        });
        const nextRawBlob = new Blob([converted.bytes as any], { type: "image/jpeg" });
        setRawImageBlob(nextRawBlob);
        setActiveImageBytes(null);
        setImageCssFallback(false);
        setRotation(0);
        replaceBlobUrl(URL.createObjectURL(nextRawBlob));

        justSavedResourceIdRef.current = resource.id;
        justSavedTimeRef.current = Date.now();

        const savedUrl = await persistFixedFileToResource(
          fixedImgFile,
          "Upright image saved permanently!"
        );
        if (savedUrl) {
          justSavedUrlRef.current = savedUrl;
          confetti({ particleCount: 70, spread: 60, origin: { y: 0.6 } });
        }
      } catch (err: any) {
        toast.error(err?.message || "Failed to save upright image");
      } finally {
        setSavingFixedFile(false);
      }
    },
    [
      canDownloadAndOpen,
      resource,
      courseCode,
      rawImageBlob,
      rotation,
      persistFixedFileToResource,
      replaceBlobUrl,
    ]
  );

  const rotateShortcutRef = useRef<() => void>(() => {});
  useEffect(() => {
    rotateShortcutRef.current = () => {
      if (detectedKind === "pdf" && rawPdfBytes && pdfPageCount > 0) {
        void handleRotateActivePdfPage(90);
      } else if (detectedKind === "image" && rawImageBlob) {
        void applyImageRotation(rotation + 90);
      } else {
        setRotation((prev) => (prev + 90) % 360);
      }
    };
  });

  // Keyboard accessibility & hotkeys for reading
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === "Escape") {
        if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      } else if (e.key === "+" || e.key === "=") {
        setZoom((prev) => Math.min(prev + 20, 300));
      } else if (e.key === "-" || e.key === "_") {
        setZoom((prev) => Math.max(prev - 20, 50));
      } else if (e.key === "0") {
        setZoom(100);
      } else if (e.key === "r" || e.key === "R") {
        rotateShortcutRef.current();
      } else if (e.key === "f" || e.key === "F") {
        setIsFullscreen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isFullscreen, onClose]);

  if (!isOpen || !resource) return null;

  const handleUnlockClick = async () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    setUnlocking(true);
    try {
      await api.courses.unlock(courseCode);
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 } });
      toast.success(`${courseCode} materials successfully unlocked!`);
      if (refreshProfile) await refreshProfile();
      onUnlockedSuccess();
    } catch (err: any) {
      toast.error(err.message || "Failed to unlock course");
    } finally {
      setUnlocking(false);
    }
  };

  const handleCreditUnlockTeacher = async () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    const teacherId = resource?.teacher?.id;
    if (!teacherId) {
      toast.error("Faculty information not found for this resource");
      return;
    }
    if ((user?.creditBalance || 0) < 10) {
      toast.error("Insufficient credits. 10 credits required to unlock this faculty's materials.");
      return;
    }

    setUnlockingCredits(true);
    try {
      await api.wallet.unlockCourse(courseCode, teacherId);
      confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      const teacherName = resource?.teacher?.name || resource?.teacher?.initial || "Teacher";
      toast.success(`${teacherName}'s materials unlocked for 6 Months!`);
      if (refreshProfile) {
        await refreshProfile();
      }
      onUnlockedSuccess();
    } catch (err: any) {
      toast.error(err.message || "Failed to unlock faculty materials with credits");
    } finally {
      setUnlockingCredits(false);
    }
  };

  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 20, 300));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 20, 50));
  const handleResetZoom = () => setZoom(100);
  const handleRotateStep = (deltaDeg: number) => {
    if (detectedKind === "image" && rawImageBlob) {
      void applyImageRotation(rotation + deltaDeg);
    } else {
      setRotation((prev) => normalizeRotationDegrees(prev + deltaDeg));
    }
  };
  const handleResetRotation = () => {
    if (detectedKind === "image" && rawImageBlob) {
      void applyImageRotation(0);
    } else {
      setRotation(0);
    }
  };
  const toggleFullscreen = () => setIsFullscreen((prev) => !prev);

  const openableTabUrl =
    blobUrl ||
    (detectedKind === "drive-embed" ? drivePreviewUrl : "") ||
    (detectedKind === "pdf-embed" ? embedUrl : "") ||
    resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode) ||
    "";

  const handleDownload = async () => {
    if (!resource || !canDownloadAndOpen) return;
    try {
      if (resource.id) await api.resources.trackDownload(resource.id);
    } catch {}

    const safeTitle = (resource.title || courseCode || "document").replace(/[^a-z0-9._-]+/gi, "_");
    const triggerSave = (href: string, filename: string) => {
      const link = document.createElement("a");
      link.href = href;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    };

    if (blobUrl) {
      const ext = detectedKind === "image" ? (activeImageBytes ? ".jpg" : "") : ".pdf";
      const filename = safeTitle.includes(".") ? safeTitle : `${safeTitle}${ext}`;
      triggerSave(blobUrl, filename);
      return;
    }

    if (resource.id) {
      try {
        const token = getToken();
        const dlEndpoint = getAuthStreamUrl(resource.id, isAdminMode, true);
        const res = await fetch(dlEndpoint, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) {
          throw new Error(`Download failed (HTTP ${res.status})`);
        }
        const dlBlob = await res.blob();
        const tempUrl = URL.createObjectURL(dlBlob);
        triggerSave(tempUrl, safeTitle);
        setTimeout(() => URL.revokeObjectURL(tempUrl), 10000);
        return;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Download failed");
        return;
      }
    }

    if (resource.fileUrl) {
      window.open(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode), "_blank", "noopener,noreferrer");
    }
  };

  const displayTitle = resource.title || `${courseCode} Academic Document`;
  const applyCssTransformRotation =
    rotation !== 0 && detectedKind !== "image" && detectedKind !== "pdf";
  const cssRotationDeg = applyCssTransformRotation ? rotation : 0;
  const isRotated = applyCssTransformRotation && rotation % 180 !== 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={displayTitle}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md animate-in fade-in duration-150 ${
        viewWidthMode === "wide" ? "p-0 sm:p-4" : "p-2 sm:p-4"
      }`}
    >
      <div
        className={`w-full transition-all duration-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden relative ${
          isFullscreen
            ? "fixed inset-0 max-w-none h-full rounded-none"
            : viewWidthMode === "narrow"
            ? "max-w-3xl h-[92vh] rounded-2xl"
            : "max-w-6xl h-[100dvh] sm:h-[92vh] rounded-none sm:rounded-2xl"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-3 sm:px-6 py-2 sm:py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70">
          <div className="flex items-center gap-2.5 min-w-0 mr-4">
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 shrink-0">
              {courseCode}
            </span>
            <div className="min-w-0">
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100 truncate" title={displayTitle}>
                {displayTitle}
              </h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                  {resource.type ? resource.type.replace(/_/g, " ") : "Document"} • {formatSemesterDisplay(resource.semesterName, resource.academicYear)}
                </span>
                {canDownloadAndOpen ? (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    <ShieldCheck className="w-2.5 h-2.5" />
                    Admin Access
                  </span>
                ) : (
                  <span className="hidden sm:inline-flex items-center gap-1 text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                    <BookOpen className="w-2.5 h-2.5" />
                    Student Reader
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* ONLY ADMINS GET DIRECT OPEN & DOWNLOAD BUTTONS */}
            {canDownloadAndOpen && effectiveUnlocked && (resource.fileUrl || resource.id) && (
              <>
                {openableTabUrl && (
                  <a
                    href={openableTabUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 shadow-sm"
                    title="Open in new window (Admin only)"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">New Tab</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-all shadow-md shadow-blue-600/25 cursor-pointer"
                  title="Download Raw File to Device (Admin only)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
              title={isFullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen Mode (F)"}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
              title="Close Viewer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Reader Controls Toolbar: Zoom, Rotate ("Side Korao"), View Width Mode */}
        {effectiveUnlocked && (resource.fileUrl || resource.id) && (
          <div className="flex items-center justify-between px-2.5 sm:px-6 py-1.5 sm:py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90 text-xs flex-wrap gap-1.5 sm:gap-2">
            
            {/* Left: View Width Switcher (Narrow vs Full Page) & PDF Page Layout Switcher */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden md:inline">
                View:
              </span>
              <div className="flex items-center bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                <button
                  type="button"
                  onClick={() => setViewWidthMode("narrow")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    viewWidthMode === "narrow" && !isFullscreen
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                  title="Narrow Reading Container (Book Style)"
                >
                  <Columns className="w-3 h-3" />
                  <span>Narrow</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewWidthMode("wide")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    viewWidthMode === "wide" && !isFullscreen
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                  title="Full Page Wide Container"
                >
                  <Maximize className="w-3 h-3" />
                  <span>Full Page</span>
                </button>
              </div>

              {detectedKind === "pdf" && (
                <div className="flex items-center bg-white dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setPdfViewLayout("scroll")}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      pdfViewLayout === "scroll"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                    title="Continuous vertical scroll for all pages"
                  >
                    Scroll
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfViewLayout("single")}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                      pdfViewLayout === "single"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                    title="Single page flip mode"
                  >
                    Single
                  </button>
                </div>
              )}
            </div>

            {/* Center: Zoom and Rotate ("Side Korao") Controls */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Zoom Bar */}
              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 50}
                  className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors cursor-pointer"
                  title="Zoom Out (-)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="px-2 py-0.5 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors"
                  title="Reset Zoom to 100% (0)"
                >
                  {zoom}%
                </button>

                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 300}
                  className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors cursor-pointer"
                  title="Zoom In (+)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors border-l border-slate-200 dark:border-slate-700 ml-0.5"
                  title="Reset Scale to 100%"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* HD Clarity is ALWAYS ON for everyone; only SUPER_ADMIN can toggle Raw View */}
              {canEditDocument && (detectedKind === "pdf" || detectedKind === "image") && (
                <button
                  type="button"
                  onClick={() => setHdClarity((prev) => !prev)}
                  className={`px-2 py-1 rounded-xl text-[10px] font-bold border transition-all flex items-center gap-1 cursor-pointer shadow-sm ${
                    hdClarity
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                  }`}
                  title="Super Admin: Toggle HD Clarity vs Raw View"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{hdClarity ? "HD Clarity" : "Raw View"}</span>
                </button>
              )}

              {/* Rotate Controls (Per-Page PDF Normalization vs Global Image Rotate) */}
              {detectedKind === "pdf" && rawPdfBytes && pdfPageCount > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {pdfPageCount > 1 && (
                    <div className="flex items-center bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                      <button
                        type="button"
                        disabled={activePdfPage <= 1}
                        onClick={() => setActivePdfPage((p) => Math.max(1, p - 1))}
                        className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors cursor-pointer"
                        title="Previous Page"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200">
                        Pg {activePdfPage}/{pdfPageCount}
                      </span>
                      <button
                        type="button"
                        disabled={activePdfPage >= pdfPageCount}
                        onClick={() => setActivePdfPage((p) => Math.min(pdfPageCount, p + 1))}
                        className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors cursor-pointer"
                        title="Next Page"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* SUPER_ADMIN ONLY: Quick Move Current Page Up/Down and Reverse All */}
                  {canEditDocument && pdfPageCount > 1 && (
                    <div className="flex items-center bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm gap-0.5">
                      <button
                        type="button"
                        disabled={activePdfPage <= 1}
                        onClick={handleMoveActivePageUp}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors flex items-center gap-1 cursor-pointer"
                        title={`Move Page ${activePdfPage} earlier (Up)`}
                      >
                        <ArrowUp className="w-3 h-3 text-amber-500" />
                        <span>Move Pg {activePdfPage} ↑</span>
                      </button>
                      <button
                        type="button"
                        disabled={activePdfPage >= pdfPageCount}
                        onClick={handleMoveActivePageDown}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30 transition-colors flex items-center gap-1 cursor-pointer"
                        title={`Move Page ${activePdfPage} later (Down)`}
                      >
                        <ArrowDown className="w-3 h-3 text-amber-500" />
                        <span>Move Pg {activePdfPage} ↓</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReverseAllPages}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer border-l border-slate-200 dark:border-slate-700 pl-1.5"
                        title="Reverse all page order (e.g. Page 2 becomes Page 1, Page 1 becomes Page 2)"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-amber-500" />
                        <span>Reverse ⇄</span>
                      </button>
                    </div>
                  )}

                  {/* SUPER_ADMIN ONLY: Open Full Page Position & Rotation Organizer */}
                  {canEditDocument && pdfPageCount > 1 && (
                    <button
                      type="button"
                      onClick={() => setPageOrganizerOpen(true)}
                      className="px-2.5 py-1 rounded-xl text-[10px] font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-colors flex items-center gap-1 cursor-pointer shadow-sm"
                      title="Open visual Page Position & Rotation Organizer"
                    >
                      <Layers className="w-3.5 h-3.5 text-amber-500" />
                      <span>Organize Pages</span>
                    </button>
                  )}

                  {canEditDocument && (
                    <div className="flex items-center bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                      <button
                        type="button"
                        onClick={() => handleRotateActivePdfPage(-90)}
                        className="p-1 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        title={`Rotate Page ${activePdfPage} 90° Counter-Clockwise`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-blue-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotateActivePdfPage(90)}
                        className="px-2 py-1 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 font-bold text-[11px] cursor-pointer"
                        title={`Rotate Page ${activePdfPage} 90° Clockwise [Key: R]`}
                      >
                        <RotateCw className="w-3.5 h-3.5 text-blue-500" />
                        <span>
                          {(pageExtraRotations[activePdfPage] || 0) === 0
                            ? `Rotate ${pdfPageCount > 1 ? `Pg ${activePdfPage}` : "90°"}`
                            : `${pageExtraRotations[activePdfPage]}°`}
                        </span>
                      </button>
                      {(pdfChangedFromRaw || (pageExtraRotations[activePdfPage] || 0) !== 0) && (
                        <button
                          type="button"
                          onClick={handleResetPdfRotations}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors border-l border-slate-200 dark:border-slate-700 ml-0.5 cursor-pointer"
                          title="Restore original PDF pages"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {canEditDocument && pdfPageCount > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRotateAllPdfPages(90)}
                      className="px-2 py-1 rounded-xl text-[10px] font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 cursor-pointer shadow-sm"
                      title="Rotate all pages 90° clockwise together"
                    >
                      <RotateCw className="w-3 h-3 text-blue-500" />
                      <span>All +90°</span>
                    </button>
                  )}

                  {canEditDocument && autoAlignedPagesList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleToggleAutoAlignPdf}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors cursor-pointer ${
                        autoAlignMixedPdf
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                      }`}
                      title={`Pages ${autoAlignedPagesList.join(", ")} were normalized to Portrait A4. Click to toggle.`}
                    >
                      {autoAlignMixedPdf
                        ? `✓ Pg ${autoAlignedPagesList.join(",")} Aligned`
                        : "Original Format"}
                    </button>
                  )}

                  {canEditDocument && resource.id && (
                    <button
                      type="button"
                      onClick={handleAdminHdRescanPdfToServer}
                      disabled={savingFixedFile}
                      className="px-2.5 py-1.5 rounded-xl text-[10px] font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-sm flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      title="Super Admin: Re-scan old blurry/shadowy pages into clean bright HD white-paper PDF and save"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{savingFixedFile ? "Scanning..." : "HD Re-Scan"}</span>
                    </button>
                  )}

                  {canEditDocument && resource.id && pdfChangedFromRaw && (
                    <button
                      type="button"
                      onClick={handleSaveFixedPdfToServer}
                      disabled={savingFixedFile}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      title="Persist uniform normalized PDF to database & storage"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingFixedFile ? "Saving..." : "Save Fixed PDF"}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {canEditDocument && (
                    <div className="flex items-center bg-white dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                      <button
                        type="button"
                        onClick={() => handleRotateStep(-90)}
                        className="p-1 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        title="Rotate 90° Counter-Clockwise"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-blue-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotateStep(90)}
                        className="px-2 py-1 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-1 font-bold text-[11px] cursor-pointer"
                        title="Rotate document 90° clockwise (Side korao) [Key: R]"
                      >
                        <RotateCw className="w-3.5 h-3.5 text-blue-500" />
                        <span>{rotation === 0 ? "Rotate 90°" : `${rotation}°`}</span>
                      </button>

                      {rotation !== 0 && (
                        <button
                          type="button"
                          onClick={handleResetRotation}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors border-l border-slate-200 dark:border-slate-700 ml-0.5 cursor-pointer"
                          title="Reset rotation to 0°"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {canEditDocument && resource.id && detectedKind === "image" && rawImageBlob && (
                    <>
                      {rotation !== 0 && (
                        <button
                          type="button"
                          onClick={() => void handleSaveFixedImageToServer(false)}
                          disabled={savingFixedFile}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                          title="Permanently overwrite material with this upright image"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingFixedFile ? "Saving..." : "Save Fixed Image"}</span>
                        </button>
                      )}
                      {(rotation !== 0 || imageIsLandscape) && (
                        <button
                          type="button"
                          onClick={() => void handleSaveFixedImageToServer(true)}
                          disabled={savingFixedFile}
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                          title="Convert and permanently save as uniform Portrait A4 PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{savingFixedFile ? "Saving..." : "Save as A4 PDF"}</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
              {detectedKind === "pdf-embed" && embedUrl.startsWith("http") && (
                <button
                  type="button"
                  onClick={() => setUseGoogleDocsEmbed((v) => !v)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                    useGoogleDocsEmbed
                      ? "bg-blue-600 text-white border-blue-500 shadow-sm"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs"
                  }`}
                  title="Switch between Direct Native PDF Viewer and Google Docs Cloud Viewer"
                >
                  <FileText className="w-3 h-3 text-blue-400" />
                  <span>{useGoogleDocsEmbed ? "Using Google Docs Viewer" : "Switch to Google Viewer"}</span>
                </button>
              )}
            </div>

            {/* Right: Security & Reader Status Notice */}
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              {!canDownloadAndOpen ? (
                <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Website Study View</span>
                </span>
              ) : (
                <span className="font-mono text-[10px] text-slate-400 hidden sm:inline">
                  Admin Full Mode
                </span>
              )}
            </div>

          </div>
        )}

        {/* Content Body */}
        <div
          className={`flex-1 relative overflow-auto bg-slate-200/80 dark:bg-slate-950 flex items-start justify-center select-none ${
            detectedKind === "pdf" ? "px-0.5 py-1 sm:p-4" : "p-1 sm:p-4"
          }`}
          onContextMenu={(e) => {
            if (!canDownloadAndOpen) {
              e.preventDefault(); // Stop right-click saving for students
            }
          }}
        >
          {effectiveUnlocked && (resource.fileUrl || resource.id) ? (
            <div
              className={`relative flex items-center justify-center transition-all duration-200 ease-out origin-center w-full ${
                detectedKind === "pdf"
                  ? "min-h-full h-auto py-0.5 sm:py-2"
                  : "min-h-[72vh] sm:min-h-[80vh] h-[78vh] sm:h-[82vh]"
              }`}
              style={
                detectedKind === "pdf" || detectedKind === "image"
                  ? undefined
                  : {
                      transform: `rotate(${cssRotationDeg}deg) scale(${zoom / 100})`,
                      transformOrigin: "center center",
                      width: isRotated ? "80vh" : "100%",
                      height: isRotated ? "80vw" : "100%",
                      minHeight: zoom > 100 ? `${zoom}%` : isRotated ? "80vw" : "75vh",
                      minWidth: zoom > 100 ? `${zoom}%` : isRotated ? "80vh" : "100%",
                    }
              }
            >
              {/* Security Watermark Overlay */}
              <div className="absolute inset-0 pointer-events-none z-10 flex flex-wrap items-center justify-around opacity-[0.05] select-none overflow-hidden">
                {Array.from({ length: 24 }).map((_, i) => (
                  <div key={i} className="transform -rotate-45 font-sans text-sm sm:text-base font-bold text-slate-900 dark:text-white whitespace-nowrap p-8 tracking-widest select-none">
                    NoteLagbe
                  </div>
                ))}
              </div>

              {docLoading ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 rounded-xl bg-slate-900/95 border border-slate-800 text-slate-200 p-6">
                  <Loader2 className="w-9 h-9 animate-spin text-blue-400" />
                  <p className="text-sm font-semibold">Loading document preview...</p>
                  <p className="text-xs text-slate-400">Verifying credentials & streaming file securely</p>
                </div>
              ) : docError ? (
                <div className="w-full h-full flex items-center justify-center p-6 rounded-xl bg-slate-900/95 border border-slate-800">
                  <div className="max-w-md w-full rounded-2xl bg-slate-950/90 border border-rose-500/30 p-6 text-center space-y-4 shadow-xl">
                    <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-6 h-6 text-rose-400" />
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-base font-bold text-white">
                        {sessionAuthError
                          ? (language === "bn" ? "সাইন-ইন প্রয়োজন" : "Sign In Required")
                          : "Document Preview Unavailable"}
                      </h4>
                      <p className="text-xs text-slate-300 leading-relaxed break-words">{docError}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      {sessionAuthError && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            setShowAuthModal(true);
                          }}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          {language === "bn" ? "সাইন ইন করুন" : "Sign In to View"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setRetryTick((t) => t + 1)}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry Preview
                      </button>
                      {resource.fileUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setDetectedKind("pdf-embed");
                            setEmbedUrl(resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
                            setDocError(null);
                          }}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Force Preview
                        </button>
                      )}
                      {canDownloadAndOpen && resource.fileUrl && (
                        <a
                          href={resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Cloud Link
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ) : detectedKind === "image" && blobUrl ? (
                <div className="w-full h-full overflow-auto rounded-xl bg-slate-950 p-1 sm:p-4">
                  <div className="min-w-full min-h-full w-fit flex items-center justify-center">
                    <img
                      src={blobUrl}
                      alt={displayTitle}
                      style={{
                        transform: rotation !== 0 ? `rotate(${rotation}deg)` : undefined,
                        transformOrigin: "center center",
                        transition: "width 0.2s ease, transform 0.25s cubic-bezier(0.2, 0, 0, 1)",
                        width: zoom !== 100 && rotation % 180 === 0 ? `${zoom}%` : "auto",
                        maxHeight: zoom > 100 ? "none" : rotation % 180 !== 0 ? "75vw" : "82vh",
                        maxWidth: zoom > 100 ? "none" : rotation % 180 !== 0 ? "75vh" : "100%",
                        filter: hdClarity ? "contrast(1.1) brightness(1.01) saturate(1.02)" : "none",
                      }}
                      className="object-contain rounded-lg shadow-2xl mx-auto block select-none bg-white"
                      draggable={false}
                    />
                  </div>
                </div>
              ) : detectedKind === "pdf-embed" && embedUrl ? (
                /* Resilient Embedded Cloud Document Frame for 50MB+ Files */
                <div className="w-full h-full relative min-h-[500px]">
                  <iframe
                    key={useGoogleDocsEmbed ? `gdocs-${embedUrl}` : `direct-${embedUrl}`}
                    src={
                      useGoogleDocsEmbed && embedUrl.startsWith("http")
                        ? `https://docs.google.com/viewer?url=${encodeURIComponent(embedUrl)}&embedded=true`
                        : (embedUrl.includes("#") ? embedUrl : `${embedUrl}#toolbar=0&navpanes=0`)
                    }
                    className="w-full h-full border-none rounded-xl shadow-lg bg-white min-h-[500px]"
                    title={displayTitle}
                  />
                </div>
              ) : detectedKind === "drive-embed" && drivePreviewUrl ? (
                <iframe
                  src={drivePreviewUrl}
                  className="w-full h-full border-none rounded-xl shadow-lg bg-white min-h-[500px]"
                  title={displayTitle}
                  allow="autoplay"
                />
              ) : detectedKind === "pdf" && (rawPdfBytes || activePdfBytes || blobUrl) ? (
                /* High-Resolution HTML5 Canvas PDF Renderer (100% Mobile & Desktop Compatibility) */
                <div className="w-full max-w-full flex justify-center overflow-x-auto">
                  <PDFCanvasViewer
                    pdfBytes={rawPdfBytes || activePdfBytes}
                    blobUrl={blobUrl}
                    activePage={activePdfPage}
                    pageOrder={pageOrder}
                    onPageChange={(p) => {
                      setActivePdfPage(p);
                      if (pdfViewLayout === "scroll") {
                        const targetEl = document.getElementById(`pdf-page-${p}`);
                        targetEl?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    }}
                    onTotalPagesDetected={(total) => {
                      setPdfPageCount(total);
                      setPageOrder((prev) =>
                        prev.length === total && prev.length > 0
                          ? prev
                          : Array.from({ length: total }, (_, i) => i + 1)
                      );
                    }}
                    zoom={zoom}
                    rotation={0}
                    pageExtraRotations={pageExtraRotations}
                    viewMode={pdfViewLayout}
                    clarityBoost={hdClarity}
                    watermarkText="NoteLagbe"
                    onFallbackRequested={() => {
                      setDetectedKind("pdf-embed");
                      setEmbedUrl(blobUrl || resolveSafeEmbedUrl(resource.fileUrl, resource.id, isAdminMode));
                    }}
                  />
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 rounded-xl bg-slate-900/95 border border-slate-800">
                  <div className="max-w-md w-full rounded-2xl bg-slate-950/90 border border-slate-800 p-6 text-center space-y-4">
                    <FileText className="w-10 h-10 text-blue-400 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-white">Inline Preview Not Supported</h4>
                      <p className="text-xs text-slate-400">
                        This file format cannot be rendered directly inside the browser frame.
                      </p>
                    </div>
                    {canDownloadAndOpen && (
                      <button
                        type="button"
                        onClick={handleDownload}
                        className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download File
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Locked Preview Overlay */
            <div className="w-full h-full flex flex-col items-center justify-center p-4 sm:p-6 text-center relative overflow-y-auto">
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-900/60 to-slate-950/95 z-0 pointer-events-none" />

              <div className="relative z-10 max-w-lg w-full p-6 sm:p-8 rounded-3xl bg-white/95 dark:bg-[#0d1527]/95 border border-slate-200 dark:border-slate-800 shadow-2xl backdrop-blur-xl animate-in zoom-in-95 duration-200">
                {/* Glowing Lock Icon */}
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500/20 via-amber-400/25 to-yellow-500/15 border border-amber-500/40 text-amber-500 dark:text-amber-400 flex items-center justify-center mx-auto mb-3 shadow-lg shadow-amber-500/20">
                  <Lock className="w-7 h-7" />
                </div>

                <div className="space-y-1 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Protected Academic Material</span>
                  </span>
                  <h4 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight">
                    {resource?.title || "Academic Resource Protected"}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Course: <strong className="text-slate-700 dark:text-slate-200">{courseCode}</strong>
                  </p>
                </div>

                {/* Faculty Association Card */}
                {resource?.teacher ? (
                  <div className="p-3 sm:p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-amber-500/25 mb-5 text-left flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 font-black text-xs flex items-center justify-center shrink-0 shadow-md shadow-amber-500/20">
                      {resource.teacher.initial || resource.teacher.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {resource.teacher.name} {resource.teacher.initial ? `[${resource.teacher.initial}]` : ""}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {resource.teacher.designation || "Assigned Faculty"}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono font-black px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 shrink-0">
                      🪙 10 Credits
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-5">
                    This lecture note / question paper requires an active plan or unlocked quota for {courseCode}.
                  </p>
                )}

                {/* Unlock Action Flow */}
                <div className="space-y-3">
                  {/* Faculty-Scoped 10-Credit Unlock / Earn Credits Button */}
                  {resource?.teacher && (
                    <div>
                      {(user?.creditBalance || 0) >= 10 ? (
                        <button
                          type="button"
                          onClick={handleCreditUnlockTeacher}
                          disabled={unlockingCredits}
                          className="w-full py-3 px-4 rounded-2xl text-xs font-black text-slate-950 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 shadow-lg shadow-amber-500/25 transition-all flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98] disabled:opacity-50"
                        >
                          <span className="flex items-center gap-2">
                            <Coins className="w-4 h-4 text-slate-950 shrink-0" />
                            <span>
                              {unlockingCredits
                                ? "Unlocking..."
                                : `Unlock ${resource.teacher.initial || resource.teacher.name} (10 Credits)`}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-950/15 text-slate-950 shrink-0">
                            Balance: {user?.creditBalance || 0}
                          </span>
                        </button>
                      ) : (
                        <Link
                          href="/contribute"
                          prefetch={false}
                          onClick={onClose}
                          className="w-full py-3 px-4 rounded-2xl text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 transition-all flex items-center justify-between gap-2 cursor-pointer active:scale-[0.98]"
                        >
                          <span className="flex items-center gap-2">
                            <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                            <span>
                              Earn Credits to Unlock {resource.teacher.initial || "Faculty"} (10 Cr)
                            </span>
                          </span>
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300 shrink-0">
                            Balance: {user?.creditBalance || 0}
                          </span>
                        </Link>
                      )}
                    </div>
                  )}

                  {/* Divider */}
                  <div className="relative py-1 flex items-center justify-center">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                    </div>
                    <span className="relative px-3 bg-white dark:bg-[#0d1527] text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                      {resource?.teacher ? "OR UNLOCK FULL COURSE" : "COURSE ACCESS"}
                    </span>
                  </div>

                  {/* Quota Unlock (ONLY shown if user has active quota/unlimited) OR Student Pack Upgrade CTA */}
                  {hasCourseQuota ? (
                    <button
                      type="button"
                      onClick={handleUnlockClick}
                      disabled={unlocking}
                      data-testid="viewer-quota-unlock-btn"
                      className="w-full py-3 px-4 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 transition-all flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-98 disabled:opacity-50"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {unlocking
                            ? language === "bn"
                              ? "আনলক হচ্ছে..."
                              : "Unlocking..."
                            : language === "bn"
                            ? "কোটা দিয়ে ফুল কোর্স আনলক করুন (সব ফ্যাকাল্টি)"
                            : "Unlock Full Course (All Faculty) with Quota"}
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-blue-100">
                        {isAdmin || isSuperAdmin || user?.unlimited
                          ? language === "bn"
                            ? "আনলিমিটেড অ্যাক্সেস • সকল শিক্ষকের নোট আনলক হবে"
                            : "Unlimited Access • Unlocks all instructors"
                          : language === "bn"
                          ? `১ কোটা ব্যবহৃত হবে • বাকি আছে ${user?.remainingCoursesCount ?? 0}টি`
                          : `1 Quota • Remaining: ${user?.remainingCoursesCount ?? 0} Left`}
                      </span>
                    </button>
                  ) : (
                    <StudentPackUpgradePrompt
                      courseCode={courseCode}
                      language={language}
                      compact
                      onNavigate={onClose}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ============================================================== */}
        {/* ADMIN ONLY: Page Position & Rotation Organizer Visual Overlay */}
        {/* ============================================================== */}
        {pageOrganizerOpen && canEditDocument && pdfPageCount > 1 && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
            <div
              className="bg-slate-900 border border-slate-700/80 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/70">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Layers className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      Organize Document Pages
                      <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        Admin Tool
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      Reorder page positions, rotate individual sheets, and save permanently to server.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReverseAllPages}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Reverse all pages (e.g. Pg 2 ↔ Pg 1)"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                    <span>Reverse All</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetPageOrderAndRotations}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Reset to original uploaded sequence"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageOrganizerOpen(false)}
                    className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer ml-1"
                    title="Close Organizer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body: Cards Grid */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                  <span className="font-bold">Tip:</span>
                  <span>
                    মাউস দিয়ে চেপে ধরে টেনে <strong>(Drag & Drop)</strong> যেকোনো পেজ নতুন পজিশনে ছেড়ে দিন (PDF Marker-এর মতো), অথবা <strong>(← / →)</strong> তীর বোতাম ব্যবহার করুন। সাজানো শেষ হলে <strong>Save & Persist to Server</strong> এ ক্লিক করুন।
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {pageOrder.map((origNum, idx) => {
                    const extraRot = pageExtraRotations[origNum] || 0;
                    const isFirst = idx === 0;
                    const isLast = idx === pageOrder.length - 1;
                    const isDragging = draggedCardIndex === idx;
                    const isDragOver = dragOverCardIndex === idx && !isDragging;

                    return (
                      <div
                        key={`page-card-${origNum}-${idx}`}
                        draggable
                        onDragStart={(e) => {
                          setDraggedCardIndex(idx);
                          e.dataTransfer.setData("text/plain", String(idx));
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                          if (dragOverCardIndex !== idx) {
                            setDragOverCardIndex(idx);
                          }
                        }}
                        onDragEnter={(e) => {
                          e.preventDefault();
                          if (dragOverCardIndex !== idx) {
                            setDragOverCardIndex(idx);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                          if (dragOverCardIndex === idx) {
                            setDragOverCardIndex(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (draggedCardIndex !== null && draggedCardIndex !== idx) {
                            void handleMovePageOrder(draggedCardIndex, idx);
                          }
                          setDraggedCardIndex(null);
                          setDragOverCardIndex(null);
                        }}
                        onDragEnd={() => {
                          setDraggedCardIndex(null);
                          setDragOverCardIndex(null);
                        }}
                        className={`relative select-none bg-slate-950/80 rounded-2xl border transition-all duration-150 p-3.5 flex flex-col gap-2.5 shadow-md group cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? "opacity-30 scale-95 border-amber-500/80 border-dashed ring-2 ring-amber-500/50 shadow-inner"
                            : isDragOver
                            ? "border-amber-400 ring-2 ring-amber-400/80 bg-amber-950/30 scale-[1.03] shadow-xl shadow-amber-500/20 z-10"
                            : "border-slate-800 hover:border-slate-700 hover:shadow-lg"
                        }`}
                      >
                        {/* Drop Target Badge Indicator */}
                        {isDragOver && (
                          <div className="absolute inset-x-2 -top-3 z-20 flex justify-center pointer-events-none animate-bounce">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-slate-950 shadow-lg flex items-center gap-1">
                              Drop to make Page {idx + 1}
                            </span>
                          </div>
                        )}

                        {/* Card Header with Drag Handle */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <div
                              className="p-1 -ml-1 text-slate-500 group-hover:text-amber-400 cursor-grab active:cursor-grabbing transition-colors"
                              title="Click and drag with mouse to change page position"
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>
                            <span className="w-6 h-6 rounded-lg bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center text-xs font-black">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-slate-200">
                              Page {idx + 1}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {extraRot !== 0 && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                                {extraRot > 0 ? `+${extraRot}°` : `${extraRot}°`}
                              </span>
                            )}
                            <span className="text-[10px] font-mono text-slate-500">
                              (Src #{origNum})
                            </span>
                          </div>
                        </div>

                        {/* Visual Thumbnail */}
                        <div className="pointer-events-none">
                          <PageThumbnail
                            pdfBytes={rawPdfBytes}
                            blobUrl={blobUrl}
                            pageNum={origNum}
                            rotation={extraRot}
                          />
                        </div>

                        {/* Action Buttons (Clicks shouldn't trigger drag) */}
                        <div
                          draggable={false}
                          onMouseDown={(e) => e.stopPropagation()}
                          className="grid grid-cols-4 gap-1 pt-1"
                        >
                          <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => handleSwapPages(idx, idx - 1)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-20 text-slate-200 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                            title="Move earlier (Swap Left)"
                          >
                            <ChevronLeft className="w-4 h-4 text-amber-400" />
                          </button>
                          <button
                            type="button"
                            disabled={isLast}
                            onClick={() => handleSwapPages(idx, idx + 1)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-20 text-slate-200 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                            title="Move later (Swap Right)"
                          >
                            <ChevronRight className="w-4 h-4 text-amber-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRotateSpecificPage(origNum, -90)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                            title="Rotate 90° Counter-Clockwise"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-blue-400" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRotateSpecificPage(origNum, 90)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center transition-colors cursor-pointer"
                            title="Rotate 90° Clockwise"
                          >
                            <RotateCw className="w-3.5 h-3.5 text-blue-400" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800 bg-slate-950/70 flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>Current Sequence:</span>
                  <div className="flex items-center gap-1 font-mono font-bold text-slate-200">
                    {pageOrder.map((num, i) => (
                      <React.Fragment key={`seq-${num}-${i}`}>
                        {i > 0 && <span className="text-slate-600">→</span>}
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                          Pg {num}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                  {pdfChangedFromRaw && (
                    <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Modified
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPageOrganizerOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Done Editing
                  </button>
                  {pdfChangedFromRaw && (
                    <button
                      type="button"
                      disabled={savingFixedFile}
                      onClick={async () => {
                        await handleSaveFixedPdfToServer();
                        setPageOrganizerOpen(false);
                      }}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingFixedFile ? "Saving to Cloud..." : "Save & Persist to Server"}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
