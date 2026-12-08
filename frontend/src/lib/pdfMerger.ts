import { PDFDocument, degrees } from "pdf-lib";

export const A4_PORTRAIT_WIDTH = 595.28;
export const A4_PORTRAIT_HEIGHT = 841.89;
export const A4_LANDSCAPE_WIDTH = 841.89;
export const A4_LANDSCAPE_HEIGHT = 595.28;

export type RotationDegrees = 0 | 90 | 180 | 270;

export interface MergeProgressCallback {
  (current: number, total: number, message: string): void;
}

export interface ImageOrientationInfo {
  width: number;
  height: number;
  isLandscape: boolean;
}

export interface AutoRotationAnalysis {
  rotations: Record<number, RotationDegrees>;
  autoAlignedIndices: number[];
  hasPortrait: boolean;
  landscapeIndices: number[];
}

export interface NormalizedCropRect {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

export interface MergePdfOptions {
  pageRotations?: Record<number, number>;
  pageCrops?: Record<number, NormalizedCropRect>;
  pageAdjustments?: Record<number, { brightness?: number; contrast?: number }>;
  autoAlignMixed?: boolean;
  forcePortraitA4?: boolean;
  maxDim?: number;
  quality?: number;
  enhanceContrast?: boolean;
  autoTrimBorders?: boolean;
}

export interface PdfInspectionResult {
  pageCount: number;
  orientations: ("portrait" | "landscape")[];
  rotations: RotationDegrees[];
  sizes: { width: number; height: number }[];
  hasMixedOrientations: boolean;
  hasMixedPageSizes: boolean;
}

export interface PdfNormalizationResult {
  bytes: Uint8Array;
  pageCount: number;
  autoAlignedPages: number[];
  effectiveOrientations: ("portrait" | "landscape")[];
  changed: boolean;
}

/**
 * Normalizes any angle to 0, 90, 180, or 270 degrees clockwise.
 */
export function normalizeRotationDegrees(deg: number): RotationDegrees {
  const normalized = (((Math.round(deg / 90) * 90) % 360) + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export function isImageFileObject(file: File): boolean {
  return (
    file.type.startsWith("image/") ||
    /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)
  );
}

export function isPdfFileObject(file: File): boolean {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

/**
 * Decodes an image File honoring EXIF orientation whenever supported by the browser.
 * Caller must invoke `close()` after reading or drawing to release GPU resources.
 */
async function decodeImageSource(file: File): Promise<{
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  close: () => void;
}> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("Browser environment required for image processing");
  }

  if (typeof createImageBitmap === "function") {
    try {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => {
          try {
            bitmap.close();
          } catch {}
        },
      };
    } catch {
      // Fall through to HTMLImageElement loader
    }
  }

  const img = await loadImageElement(file);
  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    close: () => {},
  };
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to load image: ${file.name}`));
    };
    img.src = url;
  });
}

/**
 * Reads true post-EXIF pixel dimensions for an image File.
 */
export async function inspectImageFile(
  file: File
): Promise<ImageOrientationInfo> {
  const decoded = await decodeImageSource(file);
  try {
    return {
      width: decoded.width,
      height: decoded.height,
      isLandscape: decoded.width > decoded.height,
    };
  } finally {
    decoded.close();
  }
}

/**
 * Computes consistent rotations so sideways photos mixed into portrait exam/note uploads
 * automatically rotate +90deg CW into upright Portrait A4 while preserving user overrides.
 * Runs sequentially to avoid exhausting mobile/WebView GPU/RAM with parallel high-MP decodes.
 */
export async function computeAutoPortraitRotations(
  files: File[],
  manualRotations?: Record<number, number>
): Promise<AutoRotationAnalysis> {
  // Fast path: if every image already has an explicit rotation override, skip the extra full-bitmap decode pass
  const allImagesExplicit =
    Boolean(manualRotations) &&
    files.every((file, idx) => !isImageFileObject(file) || manualRotations?.[idx] !== undefined);
  if (allImagesExplicit) {
    const rotations: Record<number, RotationDegrees> = {};
    files.forEach((_, idx) => {
      rotations[idx] =
        manualRotations?.[idx] !== undefined
          ? normalizeRotationDegrees(manualRotations[idx])
          : 0;
    });
    return {
      rotations,
      autoAlignedIndices: [],
      hasPortrait: true,
      landscapeIndices: [],
    };
  }

  const infos: (ImageOrientationInfo | null)[] = [];
  for (const file of files) {
    if (!isImageFileObject(file)) {
      infos.push(null);
      continue;
    }
    try {
      infos.push(await inspectImageFile(file));
    } catch {
      infos.push(null);
    }
  }

  const rotations: Record<number, RotationDegrees> = {};
  const landscapeIndices: number[] = [];
  let hasPortrait = false;

  infos.forEach((info, idx) => {
    const explicit =
      manualRotations && manualRotations[idx] !== undefined
        ? normalizeRotationDegrees(manualRotations[idx])
        : undefined;

    if (!info) {
      rotations[idx] = explicit ?? 0;
      return;
    }

    const baseRot = explicit ?? 0;
    rotations[idx] = baseRot;
    const swap = baseRot === 90 || baseRot === 270;
    const effW = swap ? info.height : info.width;
    const effH = swap ? info.width : info.height;

    if (effW > effH) {
      landscapeIndices.push(idx);
    } else {
      hasPortrait = true;
    }
  });

  const autoAlignedIndices: number[] = [];
  if (hasPortrait && landscapeIndices.length > 0) {
    for (const idx of landscapeIndices) {
      if (!manualRotations || manualRotations[idx] === undefined) {
        rotations[idx] = 90;
        autoAlignedIndices.push(idx);
      }
    }
  }

  return {
    rotations,
    autoAlignedIndices,
    hasPortrait,
    landscapeIndices,
  };
}

/**
 * Detects non-paper outer borders (table, bedsheet, dark floor) on a document photo
 * and returns a safe bounding rectangle that always preserves a ~2.5% safety margin
 * so text/headers near the paper edge are never clipped.
 */
export function detectSafeDocumentBounds(
  canvas: HTMLCanvasElement
): NormalizedCropRect {
  const srcW = canvas.width;
  const srcH = canvas.height;
  if (srcW < 80 || srcH < 80) return { x: 0, y: 0, w: 1, h: 1 };

  const sampleMax = 220;
  const scale = Math.min(1, sampleMax / Math.max(srcW, srcH));
  const sw = Math.max(24, Math.round(srcW * scale));
  const sh = Math.max(24, Math.round(srcH * scale));

  const probe = document.createElement("canvas");
  probe.width = sw;
  probe.height = sh;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return { x: 0, y: 0, w: 1, h: 1 };
  pCtx.drawImage(canvas, 0, 0, sw, sh);

  const img = pCtx.getImageData(0, 0, sw, sh).data;
  probe.width = 0;
  probe.height = 0;

  // Measure center paper tone (middle 40% box)
  const cx0 = Math.floor(sw * 0.3);
  const cx1 = Math.ceil(sw * 0.7);
  const cy0 = Math.floor(sh * 0.3);
  const cy1 = Math.ceil(sh * 0.7);
  const centerLums: number[] = [];
  for (let y = cy0; y < cy1; y++) {
    for (let x = cx0; x < cx1; x++) {
      const idx = (y * sw + x) * 4;
      const lum = 0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2];
      centerLums.push(lum);
    }
  }
  centerLums.sort((a, b) => a - b);
  const center85 = centerLums[Math.floor(centerLums.length * 0.85)] ?? 200;
  const centerMedian = centerLums[Math.floor(centerLums.length * 0.5)] ?? 180;

  // Do not auto-crop dark-mode slides/screenshots (where center itself is dark)
  if (centerMedian < 110 || center85 < 140) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }

  const isBackgroundPixel = (r: number, g: number, b: number): boolean => {
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    // Clearly dark non-paper surroundings OR strongly colored cloth/wood desk vs bright paper
    if (lum < center85 * 0.62) return true;
    if (sat > 34 && lum < center85 * 0.86) return true;
    return false;
  };

  const maxTrimX = Math.floor(sw * 0.22);
  const maxTrimY = Math.floor(sh * 0.22);
  const marginCheckStartX = Math.floor(sw * 0.12);
  const marginCheckEndX = Math.ceil(sw * 0.88);
  const marginCheckStartY = Math.floor(sh * 0.12);
  const marginCheckEndY = Math.ceil(sh * 0.88);

  const rowIsBg = (y: number): boolean => {
    let bgCount = 0;
    let total = 0;
    for (let x = marginCheckStartX; x < marginCheckEndX; x++) {
      const idx = (y * sw + x) * 4;
      if (isBackgroundPixel(img[idx], img[idx + 1], img[idx + 2])) bgCount++;
      total++;
    }
    return total > 0 && bgCount / total >= 0.84;
  };

  const colIsBg = (x: number): boolean => {
    let bgCount = 0;
    let total = 0;
    for (let y = marginCheckStartY; y < marginCheckEndY; y++) {
      const idx = (y * sw + x) * 4;
      if (isBackgroundPixel(img[idx], img[idx + 1], img[idx + 2])) bgCount++;
      total++;
    }
    return total > 0 && bgCount / total >= 0.84;
  };

  let top = 0;
  while (top < maxTrimY && rowIsBg(top)) top++;

  let bottom = sh - 1;
  while (bottom > sh - 1 - maxTrimY && rowIsBg(bottom)) bottom--;

  let left = 0;
  while (left < maxTrimX && colIsBg(left)) left++;

  let right = sw - 1;
  while (right > sw - 1 - maxTrimX && colIsBg(right)) right--;

  // Require a meaningful margin on at least one edge before applying any crop
  const trimmedRatioX = (left + (sw - 1 - right)) / sw;
  const trimmedRatioY = (top + (sh - 1 - bottom)) / sh;
  if (trimmedRatioX < 0.035 && trimmedRatioY < 0.035) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }

  // Always back off with a generous ~2.5% safety margin so edge text/headers are never clipped
  const padX = Math.max(2, Math.round(sw * 0.025));
  const padY = Math.max(2, Math.round(sh * 0.025));
  const safeLeft = Math.max(0, left > 0 ? left - padX : 0);
  const safeRight = Math.min(sw, right < sw - 1 ? right + 1 + padX : sw);
  const safeTop = Math.max(0, top > 0 ? top - padY : 0);
  const safeBottom = Math.min(sh, bottom < sh - 1 ? bottom + 1 + padY : sh);

  const nx = safeLeft / sw;
  const ny = safeTop / sh;
  const nw = (safeRight - safeLeft) / sw;
  const nh = (safeBottom - safeTop) / sh;

  if (nw < 0.55 || nh < 0.55) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }
  return { x: nx, y: ny, w: nw, h: nh };
}

/**
 * CamScanner-grade "Magic Color" document scanner pipeline:
 * 1. Estimates local illumination on a 16x16 grid to lift camera shadows & whiten paper evenly.
 * 2. Preserves natural colors (crests, highlights, pens) while crisp-darkening ink & handwriting.
 * 3. Applies light thresholded unsharp sharpening so small characters stay razor-sharp without noise.
 * (Automatically switches to gentle contrast+brightness lift for dark-background slides/screenshots.)
 */
export function enhanceDocumentCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  adjustments?: { brightness?: number; contrast?: number }
): void {
  if (width < 16 || height < 16) return;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // Quick global luminance check to distinguish light paper docs vs dark slides/screenshots
  const lumSamples: number[] = [];
  const stride = Math.max(4, Math.floor((width * height) / 4000));
  for (let p = 0; p < width * height; p += stride) {
    const i = p * 4;
    lumSamples.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }
  lumSamples.sort((a, b) => a - b);
  const medianLum = lumSamples[Math.floor(lumSamples.length * 0.5)] ?? 180;
  const p90Lum = lumSamples[Math.floor(lumSamples.length * 0.9)] ?? 220;

  const userB = (adjustments?.brightness ?? 100) / 100;
  const userC = (adjustments?.contrast ?? 100) / 100;

  // Dark-background slide/code mode: skip white-paper flattening, only lift readability cleanly
  if (medianLum < 92 && p90Lum < 160) {
    const bFactor = 1.08 * userB;
    const cFactor = 1.1 * userC;
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = data[i + c] * bFactor;
        v = (v - 128) * cFactor + 128;
        data[i + c] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return;
  }

  // Build 16x16 local illumination (85th percentile paper white per cell)
  const GRID = 16;
  const cellW = width / GRID;
  const cellH = height / GRID;
  const bgR = new Float32Array(GRID * GRID);
  const bgG = new Float32Array(GRID * GRID);
  const bgB = new Float32Array(GRID * GRID);

  for (let gy = 0; gy < GRID; gy++) {
    const y0 = Math.floor(gy * cellH);
    const y1 = Math.min(height, Math.floor((gy + 1) * cellH));
    for (let gx = 0; gx < GRID; gx++) {
      const x0 = Math.floor(gx * cellW);
      const x1 = Math.min(width, Math.floor((gx + 1) * cellW));
      const samples: { lum: number; r: number; g: number; b: number }[] = [];
      const stepY = Math.max(1, Math.floor((y1 - y0) / 12));
      const stepX = Math.max(1, Math.floor((x1 - x0) / 12));
      for (let y = y0; y < y1; y += stepY) {
        for (let x = x0; x < x1; x += stepX) {
          const i = (y * width + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          samples.push({ lum, r, g, b });
        }
      }
      const gIdx = gy * GRID + gx;
      if (samples.length === 0) {
        bgR[gIdx] = 240;
        bgG[gIdx] = 240;
        bgB[gIdx] = 240;
      } else {
        samples.sort((a, b) => a.lum - b.lum);
        const target = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.86))];
        // Clamp local background floor so dark figures/photos inside a page don't blow out
        bgR[gIdx] = Math.max(125, target.r);
        bgG[gIdx] = Math.max(125, target.g);
        bgB[gIdx] = Math.max(125, target.b);
      }
    }
  }

  // Smooth local background grid (3x3 box pass) to avoid tile seams across sharp photo boundaries
  const smoothR = new Float32Array(GRID * GRID);
  const smoothG = new Float32Array(GRID * GRID);
  const smoothB = new Float32Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = gy + dy;
        if (ny < 0 || ny >= GRID) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= GRID) continue;
          const idx = ny * GRID + nx;
          sr += bgR[idx];
          sg += bgG[idx];
          sb += bgB[idx];
          cnt++;
        }
      }
      const outIdx = gy * GRID + gx;
      smoothR[outIdx] = sr / cnt;
      smoothG[outIdx] = sg / cnt;
      smoothB[outIdx] = sb / cnt;
    }
  }

  // Normalize paper illumination + boost brightness + crisp ink contrast curve
  const contrastBoost = 1.18 * userC;
  const brightnessLift = 1.05 * userB;

  for (let y = 0; y < height; y++) {
    const fy = Math.max(0, Math.min(GRID - 1.0001, (y + 0.5) / cellH - 0.5));
    const gy0 = Math.floor(fy);
    const gy1 = Math.min(GRID - 1, gy0 + 1);
    const ty = fy - gy0;

    for (let x = 0; x < width; x++) {
      const fx = Math.max(0, Math.min(GRID - 1.0001, (x + 0.5) / cellW - 0.5));
      const gx0 = Math.floor(fx);
      const gx1 = Math.min(GRID - 1, gx0 + 1);
      const tx = fx - gx0;

      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;

      const idx00 = gy0 * GRID + gx0;
      const idx10 = gy0 * GRID + gx1;
      const idx01 = gy1 * GRID + gx0;
      const idx11 = gy1 * GRID + gx1;

      const lr = smoothR[idx00] * w00 + smoothR[idx10] * w10 + smoothR[idx01] * w01 + smoothR[idx11] * w11;
      const lg = smoothG[idx00] * w00 + smoothG[idx10] * w10 + smoothG[idx01] * w01 + smoothG[idx11] * w11;
      const lb = smoothB[idx00] * w00 + smoothB[idx10] * w10 + smoothB[idx01] * w01 + smoothB[idx11] * w11;

      const pIdx = (y * width + x) * 4;
      const r0 = data[pIdx];
      const g0 = data[pIdx + 1];
      const b0 = data[pIdx + 2];

      // White-point normalized RGB (lifts shadows and removes dim yellow/gray cast)
      let nr = Math.min(255, (r0 / lr) * 255);
      let ng = Math.min(255, (g0 / lg) * 255);
      let nb = Math.min(255, (b0 / lb) * 255);

      // Blend 76% normalized + 24% raw so shaded logos/illustrations keep natural depth
      nr = nr * 0.76 + r0 * 0.24;
      ng = ng * 0.76 + g0 * 0.24;
      nb = nb * 0.76 + b0 * 0.24;

      // Apply user + default brightness & tonal contrast curve (clean pure-white highlights, crisp dark ink)
      const applyCurve = (v: number): number => {
        let out = v * brightnessLift;
        // Pull paper whites (>= 220) cleanly toward crisp white without clipping ink
        if (out > 220) {
          out = 220 + (out - 220) * 1.18;
        }
        // Subtle S-curve centered slightly above mid-gray so dark text deepens cleanly
        out = (out - 138) * contrastBoost + 138;
        return out < 0 ? 0 : out > 255 ? 255 : Math.round(out);
      };

      data[pIdx] = applyCurve(nr);
      data[pIdx + 1] = applyCurve(ng);
      data[pIdx + 2] = applyCurve(nb);
    }
  }

  // Light thresholded unsharp sharpening (on luminance) for razor-sharp typography without paper grain
  const lumCopy = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    lumCopy[p] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }

  const sharpAmount = 0.28;
  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = rowOff + x;
      const center = lumCopy[p];
      const avgNeighbor =
        (lumCopy[p - 1] + lumCopy[p + 1] + lumCopy[p - width] + lumCopy[p + width]) * 0.25;
      const detail = center - avgNeighbor;
      // Ignore tiny paper grain (< 7), sharpen real text & line edges cleanly
      if (Math.abs(detail) > 7) {
        const delta = Math.max(-32, Math.min(32, Math.round(detail * sharpAmount)));
        const i = p * 4;
        data[i] = Math.max(0, Math.min(255, data[i] + delta));
        data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + delta));
        data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + delta));
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Converts an image File to normalized upright JPEG bytes, applying EXIF orientation,
 * optional clockwise rotation, optional manual/auto border crop, and CamScanner-grade enhancement.
 */
export async function convertImageToJpegBytes(
  file: File,
  extraRotationDeg = 0,
  compressionOptions?: {
    maxDim?: number;
    quality?: number;
    enhanceContrast?: boolean;
    autoTrimBorders?: boolean;
    crop?: NormalizedCropRect;
    adjustments?: { brightness?: number; contrast?: number };
  }
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const decoded = await decodeImageSource(file);
  const rotation = normalizeRotationDegrees(extraRotationDeg);

  try {
    // 1. Render raw image upright (rotated) at high working resolution first so safe-crop & enhancement work on upright bounds
    const maxDim = compressionOptions?.maxDim ?? 2400;
    const swap = rotation === 90 || rotation === 270;
    let baseW = swap ? decoded.height : decoded.width;
    let baseH = swap ? decoded.width : decoded.height;

    const workScale = Math.min(1, maxDim / Math.max(baseW, baseH));
    const workW = Math.max(1, Math.round(baseW * workScale));
    const workH = Math.max(1, Math.round(baseH * workScale));

    const drawPreScaleW = Math.max(1, Math.round(decoded.width * workScale));
    const drawPreScaleH = Math.max(1, Math.round(decoded.height * workScale));

    const workCanvas = document.createElement("canvas");
    workCanvas.width = workW;
    workCanvas.height = workH;
    const workCtx = workCanvas.getContext("2d");
    if (!workCtx) {
      throw new Error("Canvas 2D context not available");
    }

    workCtx.fillStyle = "#ffffff";
    workCtx.fillRect(0, 0, workW, workH);
    workCtx.imageSmoothingEnabled = true;
    workCtx.imageSmoothingQuality = "high";

    workCtx.save();
    workCtx.translate(workW / 2, workH / 2);
    if (rotation !== 0) {
      workCtx.rotate((rotation * Math.PI) / 180);
    }
    workCtx.drawImage(
      decoded.source,
      -drawPreScaleW / 2,
      -drawPreScaleH / 2,
      drawPreScaleW,
      drawPreScaleH
    );
    workCtx.restore();

    // 2. Determine crop rectangle: explicit user crop OR safe auto-trim (never clips edge text)
    let cropRect: NormalizedCropRect | null = compressionOptions?.crop ?? null;
    if (!cropRect && compressionOptions?.autoTrimBorders !== false) {
      cropRect = detectSafeDocumentBounds(workCanvas);
    }

    let finalCanvas = workCanvas;
    let finalCtx = workCtx;

    if (
      cropRect &&
      (cropRect.x > 0.005 || cropRect.y > 0.005 || cropRect.w < 0.995 || cropRect.h < 0.995)
    ) {
      const safeX = Math.max(0, Math.min(0.9, cropRect.x));
      const safeY = Math.max(0, Math.min(0.9, cropRect.y));
      const safeW = Math.max(0.1, Math.min(1 - safeX, cropRect.w));
      const safeH = Math.max(0.1, Math.min(1 - safeY, cropRect.h));

      // Compute cropped dimensions relative to native post-rotation pixels, clamped to maxDim
      const nativeCropW = baseW * safeW;
      const nativeCropH = baseH * safeH;
      const outScale = Math.min(1, maxDim / Math.max(nativeCropW, nativeCropH));
      const targetOutW = Math.max(10, Math.round(nativeCropW * outScale));
      const targetOutH = Math.max(10, Math.round(nativeCropH * outScale));

      const fullOutW = targetOutW / safeW;
      const fullOutH = targetOutH / safeH;
      const fullDrawW = swap ? fullOutH : fullOutW;
      const fullDrawH = swap ? fullOutW : fullOutH;

      const croppedCanvas = document.createElement("canvas");
      croppedCanvas.width = targetOutW;
      croppedCanvas.height = targetOutH;
      const croppedCtx = croppedCanvas.getContext("2d");
      if (croppedCtx) {
        croppedCtx.fillStyle = "#ffffff";
        croppedCtx.fillRect(0, 0, targetOutW, targetOutH);
        croppedCtx.imageSmoothingEnabled = true;
        croppedCtx.imageSmoothingQuality = "high";
        croppedCtx.save();
        // Single-pass draw directly from original full-res decoded.source into cropped frame
        croppedCtx.translate(fullOutW / 2 - safeX * fullOutW, fullOutH / 2 - safeY * fullOutH);
        if (rotation !== 0) {
          croppedCtx.rotate((rotation * Math.PI) / 180);
        }
        croppedCtx.drawImage(
          decoded.source,
          -fullDrawW / 2,
          -fullDrawH / 2,
          fullDrawW,
          fullDrawH
        );
        croppedCtx.restore();

        workCanvas.width = 0;
        workCanvas.height = 0;
        finalCanvas = croppedCanvas;
        finalCtx = croppedCtx;
      }
    }

    // 3. Apply CamScanner-grade Document Scan Enhancement (brightness lift + shadow removal + crisp ink)
    if (compressionOptions?.enhanceContrast !== false) {
      enhanceDocumentCanvas(
        finalCtx,
        finalCanvas.width,
        finalCanvas.height,
        compressionOptions?.adjustments
      );
    }

    // High-clarity document JPEG quality (0.87 removes text mosquito noise while staying ~350-600KB/page)
    const quality = compressionOptions?.quality ?? 0.87;
    const outW = finalCanvas.width;
    const outH = finalCanvas.height;

    return await new Promise((resolve, reject) => {
      finalCanvas.toBlob(
        async (blob) => {
          try {
            if (!blob) {
              reject(new Error(`Failed to process image: ${file.name}`));
              return;
            }
            const buffer = await blob.arrayBuffer();
            resolve({
              bytes: new Uint8Array(buffer),
              width: outW,
              height: outH,
            });
          } finally {
            // Release backing GPU/RAM surface immediately for mobile/WebView stability
            finalCanvas.width = 0;
            finalCanvas.height = 0;
          }
        },
        "image/jpeg",
        quality
      );
    });
  } finally {
    decoded.close();
  }
}

/**
 * Computes PDF drawPage placement + CCW rotation for embedding raw PDF page content
 * rotated `totalCW` clockwise onto a target `[targetW, targetH]` frame with margins.
 */
function computeEmbeddedPageDrawParams(
  embW: number,
  embH: number,
  totalCW: RotationDegrees,
  targetW: number,
  targetH: number,
  margin = 15
) {
  const availW = targetW - margin * 2;
  const availH = targetH - margin * 2;
  const swap = totalCW === 90 || totalCW === 270;
  const rotW = swap ? embH : embW;
  const rotH = swap ? embW : embH;

  const scale = Math.min(availW / rotW, availH / rotH);
  const w = embW * scale;
  const h = embH * scale;
  const ox = (targetW - (swap ? h : w)) / 2;
  const oy = (targetH - (swap ? w : h)) / 2;

  switch (totalCW) {
    case 90:
      return { x: ox, y: oy + w, width: w, height: h, rotate: degrees(-90) };
    case 180:
      return { x: ox + w, y: oy + h, width: w, height: h, rotate: degrees(180) };
    case 270:
      return { x: ox + h, y: oy, width: w, height: h, rotate: degrees(90) };
    default:
      return { x: ox, y: oy, width: w, height: h, rotate: degrees(0) };
  }
}

/**
 * Inspects page sizes, orientations, and /Rotate attributes of any existing PDF byte buffer.
 */
export async function inspectPdfOrientations(
  pdfBytes: Uint8Array
): Promise<PdfInspectionResult> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pages = srcDoc.getPages();
  const orientations: ("portrait" | "landscape")[] = [];
  const rotations: RotationDegrees[] = [];
  const sizes: { width: number; height: number }[] = [];

  let portraitCount = 0;
  let landscapeCount = 0;
  let firstW: number | null = null;
  let firstH: number | null = null;
  let hasMixedPageSizes = false;

  for (const page of pages) {
    const { width, height } = page.getSize();
    const rot = normalizeRotationDegrees(page.getRotation().angle);
    const swap = rot === 90 || rot === 270;
    const visW = swap ? height : width;
    const visH = swap ? width : height;

    const isLand = visW > visH;
    if (isLand) landscapeCount++;
    else portraitCount++;

    orientations.push(isLand ? "landscape" : "portrait");
    rotations.push(rot);
    sizes.push({ width: visW, height: visH });

    if (firstW === null || firstH === null) {
      firstW = visW;
      firstH = visH;
    } else if (Math.abs(visW - firstW) > 5 || Math.abs(visH - firstH) > 5) {
      hasMixedPageSizes = true;
    }
  }

  return {
    pageCount: pages.length,
    orientations,
    rotations,
    sizes,
    hasMixedOrientations: portraitCount > 0 && landscapeCount > 0,
    hasMixedPageSizes,
  };
}

/**
 * Normalizes an existing PDF so mixed portrait/landscape pages align cleanly to uniform A4
 * format, and applies optional 1-based page extra clockwise rotations (e.g. `{ 2: 90 }`).
 */
export async function normalizeAndRotatePdfBytes(
  pdfBytes: Uint8Array,
  options: {
    autoAlignMixed?: boolean;
    pageOrder?: number[]; // 1-based page order: e.g. [2, 1]
    pageExtraRotations?: Record<number, number>; // 1-based page number -> extra CW deg
    targetOrientation?: "UNIFORM_PORTRAIT" | "AUTO_UNIFORM";
  } = {}
): Promise<PdfNormalizationResult> {
  const {
    autoAlignMixed = true,
    pageOrder,
    pageExtraRotations = {},
    targetOrientation = "AUTO_UNIFORM",
  } = options;

  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const srcPages = srcDoc.getPages();
  const n = srcPages.length;

  if (n === 0) {
    return {
      bytes: pdfBytes,
      pageCount: 0,
      autoAlignedPages: [],
      effectiveOrientations: [],
      changed: false,
    };
  }

  let rawPortraitCount = 0;
  let rawLandscapeCount = 0;
  const pageMeta = srcPages.map((p) => {
    const { width, height } = p.getSize();
    const srcRot = normalizeRotationDegrees(p.getRotation().angle);
    const swap = srcRot === 90 || srcRot === 270;
    const visW = swap ? height : width;
    const visH = swap ? width : height;
    const isLand = visW > visH;
    if (isLand) rawLandscapeCount++;
    else rawPortraitCount++;
    return { width, height, srcRot, visW, visH, isLand };
  });

  const isMixedRaw = rawPortraitCount > 0 && rawLandscapeCount > 0;
  const hasMixedSizes = pageMeta.some(
    (m) =>
      Math.abs(m.visW - pageMeta[0].visW) > 5 ||
      Math.abs(m.visH - pageMeta[0].visH) > 5
  );

  const autoAlignedPages: number[] = [];
  const totalCWList: RotationDegrees[] = [];
  const effectiveOrientations: ("portrait" | "landscape")[] = [];
  let postPortraitCount = 0;
  let anyExtraRotation = false;

  for (let i = 0; i < n; i++) {
    const meta = pageMeta[i];
    const pageNum = i + 1;
    let extraRot: RotationDegrees = 0;

    if (pageExtraRotations[pageNum] !== undefined) {
      extraRot = normalizeRotationDegrees(pageExtraRotations[pageNum]);
    } else if (autoAlignMixed && isMixedRaw && meta.isLand) {
      extraRot = 90;
      autoAlignedPages.push(pageNum);
    }

    if (extraRot !== 0) anyExtraRotation = true;

    const totalCW = normalizeRotationDegrees(meta.srcRot + extraRot);
    totalCWList.push(totalCW);

    const swapTotal = totalCW === 90 || totalCW === 270;
    const effW = swapTotal ? meta.height : meta.width;
    const effH = swapTotal ? meta.width : meta.height;
    const effLand = effW > effH;
    effectiveOrientations.push(effLand ? "landscape" : "portrait");
    if (!effLand) postPortraitCount++;
  }

  const isReordered = Boolean(
    pageOrder &&
    pageOrder.length > 0 &&
    (pageOrder.length !== n || pageOrder.some((p, idx) => p !== idx + 1))
  );

  const needsUniformRebuild =
    isReordered ||
    anyExtraRotation ||
    isMixedRaw ||
    hasMixedSizes ||
    (targetOrientation === "UNIFORM_PORTRAIT" && postPortraitCount < n);

  if (!needsUniformRebuild) {
    return {
      bytes: pdfBytes,
      pageCount: n,
      autoAlignedPages: [],
      effectiveOrientations,
      changed: false,
    };
  }

  const usePortraitFrame =
    targetOrientation === "UNIFORM_PORTRAIT" || postPortraitCount > 0;
  const targetW = usePortraitFrame ? A4_PORTRAIT_WIDTH : A4_LANDSCAPE_WIDTH;
  const targetH = usePortraitFrame ? A4_PORTRAIT_HEIGHT : A4_LANDSCAPE_HEIGHT;

  const outputSequence = (pageOrder && pageOrder.length > 0)
    ? pageOrder.filter((p) => p >= 1 && p <= n)
    : Array.from({ length: n }, (_, i) => i + 1);

  const outDoc = await PDFDocument.create();

  for (let outIdx = 0; outIdx < outputSequence.length; outIdx++) {
    const srcPageNum = outputSequence[outIdx]; // 1-based original page
    const srcIdx = srcPageNum - 1;
    const srcPage = srcPages[srcIdx];
    const totalCW = totalCWList[srcIdx];
    const outPage = outDoc.addPage([targetW, targetH]);

    try {
      const embeddedPage = await outDoc.embedPage(srcPage);
      const drawOpts = computeEmbeddedPageDrawParams(
        embeddedPage.width,
        embeddedPage.height,
        totalCW,
        targetW,
        targetH,
        15
      );
      outPage.drawPage(embeddedPage, drawOpts);
    } catch {
      // Fallback for blank/unusual PDF pages without standard content streams
      const outPages = outDoc.getPages();
      outDoc.removePage(outPages.length - 1);
      const [copied] = await outDoc.copyPages(srcDoc, [srcIdx]);
      copied.setRotation(degrees(totalCW));
      outDoc.addPage(copied);
    }
  }

  const savedBytes = await outDoc.save();
  return {
    bytes: new Uint8Array(savedBytes),
    pageCount: outputSequence.length,
    autoAlignedPages,
    effectiveOrientations,
    changed: true,
  };
}

/**
 * Convenience helper: Reorders and rotates pages of an existing PDF document.
 * @param pdfBytes Source PDF binary buffer
 * @param pageOrder 1-based page sequence (e.g. [2, 1])
 * @param pageRotations Optional 1-based original page number -> extra CW degrees
 */
export async function reorderAndRotatePdfBytes(
  pdfBytes: Uint8Array,
  pageOrder: number[],
  pageRotations: Record<number, number> = {}
): Promise<Uint8Array> {
  const result = await normalizeAndRotatePdfBytes(pdfBytes, {
    pageOrder,
    pageExtraRotations: pageRotations,
    autoAlignMixed: false,
    targetOrientation: "AUTO_UNIFORM",
  });
  return result.bytes;
}

/**
 * Merges multiple files (images, PDFs, or mixed) into a single unified PDF File.
 * Ensures all output pages share uniform A4 dimensions (Portrait A4 by default whenever any page
 * is portrait) and auto-aligns sideways images in mixed batches so no page appears out of format.
 */
export async function mergeFilesToSinglePdf(
  files: File[],
  baseTitle?: string,
  onProgress?: MergeProgressCallback,
  options?: MergePdfOptions
): Promise<File> {
  if (!files || files.length === 0) {
    throw new Error("No files provided to merge");
  }

  const autoAlignMixed = options?.autoAlignMixed ?? true;
  const forcePortraitA4 = options?.forcePortraitA4 ?? false;

  // If 1 file is already a PDF, still inspect & normalize mixed orientations cleanly if needed
  if (files.length === 1 && isPdfFileObject(files[0])) {
    try {
      const buf = new Uint8Array(await files[0].arrayBuffer());
      const singleRot = options?.pageRotations?.[0];
      const normalized = await normalizeAndRotatePdfBytes(buf, {
        autoAlignMixed,
        pageExtraRotations: singleRot ? { 1: singleRot } : undefined,
        targetOrientation: forcePortraitA4 ? "UNIFORM_PORTRAIT" : "AUTO_UNIFORM",
      });
      if (!normalized.changed) {
        return files[0];
      }
      const cleanPdfName = files[0].name.toLowerCase().endsWith(".pdf")
        ? files[0].name
        : `${files[0].name}.pdf`;
      return new File([normalized.bytes as any], cleanPdfName, {
        type: "application/pdf",
      });
    } catch (pdfErr) {
      console.warn("Direct PDF upload fallback (normalization skipped):", pdfErr);
      return files[0];
    }
  }

  // Resolve image rotations automatically for mixed batches if caller didn't override all indices
  const autoAnalysis = autoAlignMixed
    ? await computeAutoPortraitRotations(files, options?.pageRotations)
    : null;

  type PreparedItem =
    | { kind: "image"; bytes: Uint8Array; width: number; height: number }
    | { kind: "pdf"; bytes: Uint8Array };

  const prepared: PreparedItem[] = [];
  const total = files.length;
  let anyPortraitPage = forcePortraitA4;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (onProgress) {
      onProgress(i + 1, total, `Processing page ${i + 1} of ${total}: ${file.name}`);
    }

    if (isPdfFileObject(file)) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const info = await inspectPdfOrientations(buf);
      if (info.orientations.some((o) => o === "portrait")) {
        anyPortraitPage = true;
      }
      prepared.push({ kind: "pdf", bytes: buf });
    } else if (isImageFileObject(file)) {
      const rot =
        options?.pageRotations?.[i] !== undefined
          ? normalizeRotationDegrees(options.pageRotations[i])
          : autoAnalysis?.rotations[i] ?? 0;

      const jpg = await convertImageToJpegBytes(file, rot, {
        maxDim: options?.maxDim,
        quality: options?.quality,
        enhanceContrast: options?.enhanceContrast,
        autoTrimBorders: options?.autoTrimBorders,
        crop: options?.pageCrops?.[i],
        adjustments: options?.pageAdjustments?.[i],
      });
      if (jpg.height >= jpg.width) {
        anyPortraitPage = true;
      }
      prepared.push({
        kind: "image",
        bytes: jpg.bytes,
        width: jpg.width,
        height: jpg.height,
      });
    } else {
      throw new Error(`Cannot merge non-image/non-PDF document "${file.name}" into PDF. Please upload it as a standalone document.`);
    }
  }

  const pageWidth = anyPortraitPage ? A4_PORTRAIT_WIDTH : A4_LANDSCAPE_WIDTH;
  const pageHeight = anyPortraitPage ? A4_PORTRAIT_HEIGHT : A4_LANDSCAPE_HEIGHT;
  const margin = 6;
  const availW = pageWidth - margin * 2;
  const availH = pageHeight - margin * 2;

  const mergedDoc = await PDFDocument.create();

  for (const item of prepared) {
    if (item.kind === "pdf") {
      const normalizedPdf = await normalizeAndRotatePdfBytes(item.bytes, {
        autoAlignMixed,
        targetOrientation: anyPortraitPage ? "UNIFORM_PORTRAIT" : "AUTO_UNIFORM",
      });
      const srcDoc = await PDFDocument.load(normalizedPdf.bytes, {
        ignoreEncryption: true,
      });
      const copiedPages = await mergedDoc.copyPages(
        srcDoc,
        srcDoc.getPageIndices()
      );
      copiedPages.forEach((p) => mergedDoc.addPage(p));
    } else {
      const embeddedJpg = await mergedDoc.embedJpg(item.bytes);
      const page = mergedDoc.addPage([pageWidth, pageHeight]);
      const scale = Math.min(availW / item.width, availH / item.height);
      const drawW = item.width * scale;
      const drawH = item.height * scale;

      page.drawImage(embeddedJpg, {
        x: (pageWidth - drawW) / 2,
        y: (pageHeight - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    }
  }

  if (onProgress) {
    onProgress(total, total, "Finalizing merged PDF document...");
  }

  const mergedPdfBytes = await mergedDoc.save({ useObjectStreams: true });
  const pdfBlob = new Blob([mergedPdfBytes as any], { type: "application/pdf" });

  let sanitizedTitle = (baseTitle || "Exam_Material")
    .trim()
    .replace(/[^\w\s\u0980-\u09FF-]/g, "")
    .replace(/\s+/g, "_")
    .substring(0, 60);

  if (sanitizedTitle.toLowerCase().endsWith(".pdf")) {
    sanitizedTitle = sanitizedTitle.substring(0, sanitizedTitle.length - 4);
  }

  const finalFileName = `${sanitizedTitle || "Exam_Material"}.pdf`;
  return new File([pdfBlob], finalFileName, { type: "application/pdf" });
}
