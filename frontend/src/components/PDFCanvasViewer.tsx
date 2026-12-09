"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { Loader2, AlertCircle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCw } from "lucide-react";

interface PDFCanvasViewerProps {
  pdfBytes?: Uint8Array | null;
  blobUrl?: string | null;
  activePage: number;
  onPageChange: (page: number) => void;
  onTotalPagesDetected: (total: number) => void;
  zoom: number; // 50 to 300
  rotation: number; // global rotation delta
  pageExtraRotations?: Record<number, number>; // per-page extra rotation
  pageOrder?: number[];
  viewMode?: "single" | "scroll"; // single page flip vs continuous scroll
  clarityBoost?: boolean; // bright crisp paper + ink readability boost
  watermarkText?: string;
  onFallbackRequested?: () => void;
}

// Mild ink-richness LUT for already-white scans: preserves thin serif anti-aliasing above 220!
const CLEAN_SCAN_INK_LUT = (() => {
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    if (v >= 224) {
      lut[v] = v;
    } else {
      const norm = Math.max(0, (v - 8) / (224 - 8));
      lut[v] = Math.max(0, Math.min(224, Math.round(Math.pow(norm, 1.24) * 224)));
    }
  }
  return lut;
})();

// Photo/shadowy scan LUT: gently brightens off-white/gray paper while keeping thin strokes solid
const SHADOW_SCAN_INK_LUT = (() => {
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    if (v >= 224) {
      const t = (v - 224) / 31;
      const smooth = t * t * (3 - 2 * t);
      lut[v] = Math.min(255, Math.round(230 + smooth * 25));
    } else {
      const norm = Math.max(0, (v - 10) / (224 - 10));
      lut[v] = Math.max(0, Math.min(230, Math.round(Math.pow(norm, 1.32) * 230)));
    }
  }
  return lut;
})();

function applyViewerInkCrispPass(ctx: CanvasRenderingContext2D, width: number, height: number) {
  if (width < 16 || height < 16) return;
  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const total = width * height;
    const stride = Math.max(4, Math.floor(total / 2500));
    const samples: number[] = [];
    for (let p = 0; p < total; p += stride) {
      const i = p * 4;
      samples.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    }
    samples.sort((a, b) => a - b);
    const median = samples[Math.floor(samples.length * 0.5)] ?? 180;
    const p85 = samples[Math.floor(samples.length * 0.85)] ?? 220;
    // Skip dark-background pages (e.g. dark code slides) so dark themes stay untouched
    if (median < 95) return;

    const isAlreadyClean = p85 >= 242 && median >= 234;
    const lut = isAlreadyClean ? CLEAN_SCAN_INK_LUT : SHADOW_SCAN_INK_LUT;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]];
      data[i + 1] = lut[data[i + 1]];
      data[i + 2] = lut[data[i + 2]];
    }

    // Only apply gentle unsharp micro-clarity on un-enhanced/shadowy scans so already-scanned docs never double-sharpen or crack!
    if (!isAlreadyClean && total <= 18_500_000) {
      const lum = new Uint8Array(total);
      for (let p = 0; p < total; p++) {
        const i = p * 4;
        lum[p] = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8;
      }
      const amount = 0.14;
      for (let y = 1; y < height - 1; y++) {
        const rowOff = y * width;
        for (let x = 1; x < width - 1; x++) {
          const p = rowOff + x;
          const center = lum[p];
          const avg = (lum[p - 1] + lum[p + 1] + lum[p - width] + lum[p + width]) >> 2;
          const detail = center - avg;
          if (detail > 14 || detail < -14) {
            const delta = Math.max(-12, Math.min(12, Math.round(detail * amount)));
            const i = p * 4;
            const r = data[i] + delta;
            const g = data[i + 1] + delta;
            const b = data[i + 2] + delta;
            data[i] = r < 0 ? 0 : r > 255 ? 255 : r;
            data[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
            data[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Ignore cross-origin / memory errors cleanly
  }
}

// Global cached PDF.js reference
let pdfjsPromise: Promise<any> | null = null;

export async function getPdfJs() {
  if (typeof window === "undefined") return null;
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist");
      try {
        if (pdfjs.GlobalWorkerOptions) {
          // Point directly to same-origin public worker
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
        }
      } catch (e) {
        console.warn("Failed to set workerSrc, will use fallback:", e);
      }
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

// Background prewarm during browser idle time so PDF.js is instant on first open
if (typeof window !== "undefined") {
  if ("requestIdleCallback" in window) {
    (window as any).requestIdleCallback(() => void getPdfJs());
  } else {
    setTimeout(() => void getPdfJs(), 1000);
  }
}

export default function PDFCanvasViewer({
  pdfBytes,
  blobUrl,
  activePage,
  onPageChange,
  onTotalPagesDetected,
  zoom,
  rotation,
  pageExtraRotations = {},
  pageOrder,
  viewMode = "scroll",
  clarityBoost = true,
  watermarkText = "NoteLagbe",
  onFallbackRequested,
}: PDFCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<any>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() => {
    if (typeof window !== "undefined") {
      return Math.max(280, Math.min(window.innerWidth - 32, 800));
    }
    return 600;
  });

  // Keep stable refs to callbacks so parent re-renders don't trigger document reload or observer churn
  const onTotalPagesDetectedRef = useRef(onTotalPagesDetected);
  const onPageChangeRef = useRef(onPageChange);
  useEffect(() => {
    onTotalPagesDetectedRef.current = onTotalPagesDetected;
    onPageChangeRef.current = onPageChange;
  });

  // Track the source signature currently loaded to prevent redundant reload / detached ArrayBuffer errors
  const currentDocSourceRef = useRef<string | null>(null);

  // Active rendering tasks, per-page rendered signature, and virtualization state (prevents mobile OOM crashes)
  const renderTasksRef = useRef<Map<number, any>>(new Map());
  const canvasRefs = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const pageContainerRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const renderedSignaturesRef = useRef<Map<number, string>>(new Map());
  const [pageAspectRatios, setPageAspectRatios] = useState<Record<number, number>>({});
  const [defaultAspectRatio, setDefaultAspectRatio] = useState<number>(0.707); // A4 portrait fallback
  const [activeRenderWindow, setActiveRenderWindow] = useState<number[]>([1, 2, 3]);

  // Observe container dimensions for perfect responsive scaling
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (width > 0) {
          setContainerWidth(width);
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Load PDF Document when pdfBytes or blobUrl changes
  useEffect(() => {
    if (!pdfBytes && !blobUrl) return;

    // Signature to identify if the file actually changed: prioritize in-memory bytes length & sample points
    const sourceSignature = pdfBytes
      ? `bytes_${pdfBytes.byteLength}_${pdfBytes[0] || 0}_${pdfBytes[pdfBytes.byteLength - 1] || 0}`
      : (blobUrl || null);
    if (!sourceSignature) return;

    // If document is already loaded, do NOT reload it!
    if (pdfDoc && currentDocSourceRef.current) {
      if (currentDocSourceRef.current === sourceSignature) {
        return;
      }
      // If already loaded via blobUrl and now received matching bytes, adopt signature without reloading
      if (currentDocSourceRef.current.startsWith("blob:") && sourceSignature.startsWith("bytes_")) {
        currentDocSourceRef.current = sourceSignature;
        return;
      }
    }

    let cancelled = false;
    let loadedDoc: any = null;

    const loadDocument = async () => {
      setLoading(true);
      setRenderError(null);

      try {
        const pdfjs = await getPdfJs();
        if (!pdfjs || cancelled) return;

        // Cancel any pending render tasks
        renderTasksRef.current.forEach((task) => {
          try {
            task.cancel();
          } catch {}
        });
        renderTasksRef.current.clear();

        // Senior Engineer Fix:
        // Always prefer direct binary data (pdfBytes) when available!
        // Direct memory transfer via Uint8Array clone is instant, zero network overhead,
        // and immune to blob URL revocation / worker fetch sandbox errors!
        let docData: Uint8Array | null = null;
        if (pdfBytes && pdfBytes.length > 0) {
          docData = pdfBytes.slice(0);
        } else if (blobUrl) {
          try {
            // Read blob into memory on main thread first to avoid worker fetch(blob:) status 0 errors
            const blobRes = await fetch(blobUrl);
            const buf = await blobRes.arrayBuffer();
            docData = new Uint8Array(buf);
          } catch (e) {
            console.warn("Main thread blobUrl read failed, will pass url directly:", e);
          }
        }

        const loadingTask = pdfjs.getDocument(
          docData
            ? {
                data: docData,
                cMapUrl: "/cmaps/",
                cMapPacked: true,
              }
            : {
                url: blobUrl,
                cMapUrl: "/cmaps/",
                cMapPacked: true,
              }
        );

        loadedDoc = await loadingTask.promise;
        if (cancelled) {
          try {
            loadedDoc.destroy();
          } catch {}
          return;
        }

        currentDocSourceRef.current = sourceSignature;
        renderedSignaturesRef.current.clear();
        setPageAspectRatios({});
        setPdfDoc(loadedDoc);
        const total = loadedDoc.numPages;
        setNumPages(total);
        setActiveRenderWindow(total <= 6 ? Array.from({ length: total }, (_, i) => i + 1) : [1, 2, 3]);
        onTotalPagesDetectedRef.current?.(total);
        setLoading(false);
      } catch (err: any) {
        if (cancelled) return;
        console.error("PDF.js document loading error:", err);
        setRenderError(err?.message || "Failed to parse PDF document");
        setLoading(false);
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
      if (loadedDoc) {
        try {
          loadedDoc.destroy();
        } catch {}
      }
    };
  }, [pdfBytes, blobUrl]);

  // Release offscreen canvas GPU bitmap memory so iOS/Android Safari never exceeds Jetsam RAM limits
  const releaseOffscreenPageCanvas = useCallback((pageIndex: number) => {
    const existingTask = renderTasksRef.current.get(pageIndex);
    if (existingTask) {
      try {
        existingTask.cancel();
      } catch {}
      renderTasksRef.current.delete(pageIndex);
    }
    const canvas = canvasRefs.current.get(pageIndex);
    if (canvas && (canvas.width > 0 || canvas.height > 0)) {
      canvas.width = 0;
      canvas.height = 0;
    }
    renderedSignaturesRef.current.delete(pageIndex);
  }, []);

  // Render a specific page onto its corresponding canvas
  const renderPage = useCallback(
    async (pageIndex: number, canvas: HTMLCanvasElement) => {
      if (!pdfDoc || pageIndex < 1 || pageIndex > numPages) return;

      const extraRot = pageExtraRotations[pageIndex] || 0;
      const renderSignature = `${currentDocSourceRef.current || ""}_${zoom}_${rotation}_${extraRot}_${Math.round(containerWidth)}_${clarityBoost}`;
      if (renderedSignaturesRef.current.get(pageIndex) === renderSignature && canvas.width > 0 && canvas.height > 0) {
        return;
      }

      // Cancel any ongoing render task for this specific page
      const existingTask = renderTasksRef.current.get(pageIndex);
      if (existingTask) {
        try {
          existingTask.cancel();
        } catch {}
      }

      try {
        const page = await pdfDoc.getPage(pageIndex);

        // Calculate rotation: base page rotation + global rotation + per-page rotation
        const totalRotation = ((page.rotate || 0) + rotation + extraRot) % 360;

        // Measure base viewport at 1.0 scale to fit container
        const baseViewport = page.getViewport({ scale: 1, rotation: totalRotation });
        if (baseViewport.width > 0 && baseViewport.height > 0) {
          const aspect = baseViewport.width / baseViewport.height;
          setPageAspectRatios((prev) => {
            if (prev[pageIndex] !== undefined && Math.abs(prev[pageIndex] - aspect) <= 0.01) {
              return prev;
            }
            return { ...prev, [pageIndex]: aspect };
          });
          if (pageIndex === 1) {
            setDefaultAspectRatio((prev) => (Math.abs(prev - aspect) > 0.01 ? aspect : prev));
          }
        }

        // Calculate fit-width scale with maximum readable width on mobile & clean margins on desktop
        const horizontalPadding = containerWidth > 640 ? 24 : 2;
        const targetWidth = Math.max(containerWidth - horizontalPadding, 260);
        const fitScale = targetWidth / baseViewport.width;

        // Apply user zoom multiplier
        const userScale = zoom / 100;
        const effectiveScale = fitScale * userScale;

        // Retina / High-DPI Supersampling + Safe Pixel Budget Guard:
        // Ensures PDF.js ALWAYS renders at crisp >=1720px (mobile) / >=2200px (desktop) backing resolution
        // even on 1x desktop displays or 360px phones, so tiny 8pt exam text stays razor-sharp!
        const isCompactMobile =
          typeof window !== "undefined" && (window.innerWidth < 768 || navigator.maxTouchPoints > 0);
        const deviceDpr = typeof window !== "undefined" ? Math.max(1, window.devicePixelRatio || 1) : 1;
        const minBackingWidth = (isCompactMobile ? 1720 : 2200) * Math.min(2.2, Math.max(1, userScale));
        const displayCssWidth = baseViewport.width * effectiveScale;
        const targetPixelWidth = Math.max(displayCssWidth * Math.min(deviceDpr, 3), minBackingWidth);
        let renderScale = targetPixelWidth / baseViewport.width;

        const maxCanvasPixels = isCompactMobile ? 10_500_000 : 20_000_000;
        const estWidth = baseViewport.width * renderScale;
        const estHeight = baseViewport.height * renderScale;
        const estPixels = estWidth * estHeight;
        if (estPixels > maxCanvasPixels && estPixels > 0) {
          renderScale = Math.max(0.75, renderScale * Math.sqrt(maxCanvasPixels / estPixels));
        }

        const viewport = page.getViewport({
          scale: renderScale,
          rotation: totalRotation,
        });

        // Set high-res pixel dimensions on canvas buffer
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));

        // Strict Aspect-Ratio Preservation:
        // Container wrapper owns CSS display width; canvas fills 100% cleanly without scaling mismatch.
        canvas.style.width = "100%";
        canvas.style.maxWidth = "100%";
        canvas.style.height = "auto";
        canvas.style.aspectRatio = `${viewport.width} / ${viewport.height}`;

        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const renderContext = {
          canvasContext: ctx,
          viewport: viewport,
        };

        const renderTask = page.render(renderContext);
        renderTasksRef.current.set(pageIndex, renderTask);

        await renderTask.promise;
        renderTasksRef.current.delete(pageIndex);
        if (clarityBoost) {
          applyViewerInkCrispPass(ctx, canvas.width, canvas.height);
        }
        renderedSignaturesRef.current.set(pageIndex, renderSignature);
      } catch (err: any) {
        if (err?.name === "RenderingCancelledException") {
          // Harmless: superseded by a newer render
          return;
        }
        console.warn(`Render error on page ${pageIndex}:`, err);
      }
    },
    [pdfDoc, numPages, rotation, pageExtraRotations, containerWidth, zoom, clarityBoost]
  );

  // Viewport IntersectionObserver for scroll mode virtualization (keeps max ~5-6 pages decoded in RAM)
  useEffect(() => {
    if (!pdfDoc || numPages === 0 || viewMode !== "scroll") return;
    if (numPages <= 6) {
      setActiveRenderWindow(Array.from({ length: numPages }, (_, i) => i + 1));
      return;
    }
    if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
      setActiveRenderWindow(Array.from({ length: Math.min(numPages, 8) }, (_, i) => i + 1));
      return;
    }

    const orderList =
      pageOrder && pageOrder.length === numPages
        ? pageOrder
        : Array.from({ length: numPages }, (_, i) => i + 1);
    const intersectingPositions = new Set<number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const idxAttr = entry.target.getAttribute("data-page-idx");
          const pos = idxAttr ? parseInt(idxAttr, 10) : -1;
          if (pos < 0) continue;
          if (entry.isIntersecting) {
            intersectingPositions.add(pos);
          } else {
            intersectingPositions.delete(pos);
          }
        }

        if (intersectingPositions.size === 0) return;
        const minPos = Math.min(...intersectingPositions);
        const maxPos = Math.max(...intersectingPositions);
        const startPos = Math.max(0, minPos - 1);
        const endPos = Math.min(orderList.length - 1, maxPos + 2);
        const nextWindow = orderList.slice(startPos, endPos + 1);
        setActiveRenderWindow(nextWindow);
        onPageChangeRef.current?.(minPos + 1);
      },
      {
        root: null,
        rootMargin: "550px 0px",
        threshold: 0.01,
      }
    );

    orderList.forEach((_, idx) => {
      const el = pageContainerRefs.current.get(idx + 1);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [pdfDoc, numPages, viewMode, pageOrder]);

  // Trigger render when relevant parameters or active visible window changes
  useEffect(() => {
    if (!pdfDoc || numPages === 0) return;

    let cancelled = false;
    const scheduledTimers: number[] = [];

    if (viewMode === "single") {
      const pageToRender =
        pageOrder && pageOrder[activePage - 1] !== undefined
          ? pageOrder[activePage - 1]
          : activePage;
      // Release far canvases so switching pages in single-page mode stays minimal-RAM
      canvasRefs.current.forEach((_, p) => {
        if (p !== pageToRender) {
          releaseOffscreenPageCanvas(p);
        }
      });
      const canvas = canvasRefs.current.get(pageToRender);
      if (canvas) {
        void renderPage(pageToRender, canvas);
      }
    } else {
      const orderList =
        pageOrder && pageOrder.length === numPages
          ? pageOrder
          : Array.from({ length: numPages }, (_, i) => i + 1);
      const activeSet = new Set(activeRenderWindow);

      // Keep pages slightly outside active window (+/- 2 pages) before reclaiming bitmaps on mobile
      if (numPages > 6) {
        orderList.forEach((p, idx) => {
          const inActiveOrBuffer =
            activeSet.has(p) ||
            activeSet.has(orderList[Math.max(0, idx - 1)]) ||
            activeSet.has(orderList[Math.min(orderList.length - 1, idx + 1)]);
          if (!inActiveOrBuffer) {
            releaseOffscreenPageCanvas(p);
          }
        });
      }

      const pagesToRender =
        numPages <= 6 ? orderList : activeRenderWindow.filter((p) => p >= 1 && p <= numPages);
      const firstPage = pagesToRender[0];
      const firstCanvas = firstPage ? canvasRefs.current.get(firstPage) : undefined;
      if (firstPage && firstCanvas) {
        void renderPage(firstPage, firstCanvas).then(() => {
          if (cancelled) return;
          let delay = 15;
          for (let i = 1; i < pagesToRender.length; i++) {
            const p = pagesToRender[i];
            const canvas = canvasRefs.current.get(p);
            if (canvas) {
              const tId = window.setTimeout(() => {
                if (!cancelled) void renderPage(p, canvas);
              }, delay);
              scheduledTimers.push(tId);
              delay += 25;
            }
          }
        });
      }
    }

    return () => {
      cancelled = true;
      scheduledTimers.forEach((tId) => window.clearTimeout(tId));
    };
  }, [pdfDoc, numPages, activePage, viewMode, pageOrder, activeRenderWindow, renderPage, releaseOffscreenPageCanvas]);

  // Touch Swipe navigation support for mobile single-page flip
  const touchStartXRef = useRef<number | null>(null);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (viewMode !== "single" || e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (viewMode !== "single" || touchStartXRef.current === null || e.changedTouches.length !== 1) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartXRef.current - touchEndX;
    touchStartXRef.current = null;

    if (Math.abs(diff) > 50) {
      if (diff > 0 && activePage < numPages) {
        onPageChange(activePage + 1); // Swipe left -> next page
      } else if (diff < 0 && activePage > 1) {
        onPageChange(activePage - 1); // Swipe right -> previous page
      }
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-[420px] h-full flex flex-col items-center justify-center gap-3 p-8 rounded-2xl bg-slate-900/90 text-slate-200">
        <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
        <p className="text-sm font-bold text-white">Rendering PDF Study Document...</p>
        <p className="text-xs text-slate-400">High-resolution mobile canvas engine active</p>
      </div>
    );
  }

  if (renderError) {
    return (
      <div className="w-full min-h-[420px] h-full flex flex-col items-center justify-center p-6 text-center rounded-2xl bg-slate-950 border border-rose-500/30">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto mb-3">
          <AlertCircle className="w-6 h-6 text-rose-400" />
        </div>
        <h4 className="text-base font-bold text-white mb-1">Canvas Render Issue</h4>
        <p className="text-xs text-slate-400 max-w-sm mb-4">{renderError}</p>
        {onFallbackRequested && (
          <button
            type="button"
            onClick={onFallbackRequested}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
          >
            Switch to Embedded Viewer
          </button>
        )}
      </div>
    );
  }

  const horizontalPadding = containerWidth > 640 ? 24 : 2;
  const singleTargetPage =
    pageOrder && pageOrder[activePage - 1] !== undefined
      ? pageOrder[activePage - 1]
      : activePage;
  const singleAspectRatio = pageAspectRatios[singleTargetPage] || defaultAspectRatio;
  const singleCssWidth = Math.max(containerWidth - horizontalPadding, 260) * (zoom / 100);

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="w-full py-1 sm:py-2 overflow-x-auto relative"
    >
      <div className="w-fit min-w-full flex flex-col items-center justify-start gap-4 sm:gap-6">
      {viewMode === "single" ? (
        // Single Page Mode
        <div className="relative flex flex-col items-center">
          <div
            style={{
              width: `${Math.floor(singleCssWidth)}px`,
              maxWidth: zoom > 100 ? "none" : "100%",
              aspectRatio: String(singleAspectRatio),
            }}
            className="relative shadow-2xl rounded-lg sm:rounded-xl overflow-hidden border border-slate-700/60 bg-white mx-auto flex items-center justify-center"
          >
            <canvas
              ref={(el) => {
                if (el) canvasRefs.current.set(singleTargetPage, el);
                else canvasRefs.current.delete(singleTargetPage);
              }}
              className="block w-full h-auto select-none"
            />
            {/* Watermark overlay directly on canvas */}
            {watermarkText && (
              <div className="absolute inset-0 pointer-events-none z-10 flex flex-wrap items-center justify-around opacity-[0.05] select-none overflow-hidden">
                {Array.from({ length: 16 }).map((_, i) => (
                  <div
                    key={i}
                    className="transform -rotate-45 font-sans text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap p-6 tracking-widest select-none"
                  >
                    {watermarkText}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center gap-3 bg-slate-900/90 border border-slate-800 px-4 py-1.5 rounded-full text-xs text-slate-300 shadow-lg">
            <button
              type="button"
              disabled={activePage <= 1}
              onClick={() => onPageChange(Math.max(1, activePage - 1))}
              className="p-1 rounded-lg hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-mono font-bold text-white">
              Page {activePage} of {numPages}
            </span>
            <button
              type="button"
              disabled={activePage >= numPages}
              onClick={() => onPageChange(Math.min(numPages, activePage + 1))}
              className="p-1 rounded-lg hover:bg-slate-800 disabled:opacity-30 cursor-pointer transition-colors"
              title="Next Page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        // Continuous Scroll Mode (Virtualized page list so mobile never OOM-crashes)
        (pageOrder && pageOrder.length === numPages
          ? pageOrder
          : Array.from({ length: numPages }, (_, i) => i + 1)
        ).map((pageNum, idx) => {
          const displayNum = idx + 1;
          const aspectRatio = pageAspectRatios[pageNum] || defaultAspectRatio;
          const horizontalPadding = containerWidth > 640 ? 24 : 2;
          const targetCssWidth = Math.max(containerWidth - horizontalPadding, 260) * (zoom / 100);
          return (
            <div
              key={`${pageNum}-${displayNum}`}
              id={`pdf-page-${displayNum}`}
              data-page-idx={idx}
              ref={(el) => {
                if (el) pageContainerRefs.current.set(displayNum, el);
                else pageContainerRefs.current.delete(displayNum);
              }}
              className="relative flex flex-col items-center"
            >
              {/* Page Number Badge */}
              <div className="mb-1.5 sm:mb-2 self-center px-3 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-[10px] font-mono font-bold text-slate-300 shadow-xs">
                Page {displayNum} of {numPages}
              </div>

              {/* Page Canvas Container with Strict Aspect Ratio Preservation */}
              <div
                style={{
                  maxWidth: zoom > 100 ? "none" : "100%",
                  width: `${Math.floor(targetCssWidth)}px`,
                  aspectRatio: String(aspectRatio),
                }}
                className="relative shadow-2xl rounded-lg sm:rounded-xl overflow-hidden border border-slate-700/60 bg-white mx-auto flex items-center justify-center"
              >
                <canvas
                  ref={(el) => {
                    if (el) canvasRefs.current.set(pageNum, el);
                    else canvasRefs.current.delete(pageNum);
                  }}
                  className="block w-full h-auto select-none"
                />

                {/* Watermark overlay */}
                {watermarkText && (
                  <div className="absolute inset-0 pointer-events-none z-10 flex flex-wrap items-center justify-around opacity-[0.05] select-none overflow-hidden">
                    {Array.from({ length: 16 }).map((_, i) => (
                      <div
                        key={i}
                        className="transform -rotate-45 font-sans text-xs sm:text-sm font-bold text-slate-900 whitespace-nowrap p-6 tracking-widest select-none"
                      >
                        {watermarkText}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}
      </div>
    </div>
  );
}
