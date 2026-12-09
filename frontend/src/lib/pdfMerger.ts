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

export interface QuadPoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface DocumentQuad {
  tl: QuadPoint;
  tr: QuadPoint;
  br: QuadPoint;
  bl: QuadPoint;
}

/**
 * Fits a robust straight line y = m*x + c (horizontal) or x = m*y + c (vertical)
 * using boundary-touch pinning + Theil-Sen paired median slope + outer-envelope inlier fit
 * so tilted papers align accurately without thumbs clipping edges or black bars remaining.
 */
function fitTrimmedEdgeLine(
  samples: Array<{ pos: number; val: number }>,
  keepOuterHigh: boolean,
  frameMax: number
): { m: number; c: number; pinned: boolean } | null {
  if (samples.length < 10) return null;

  // 1. Zero-clip guard: if paper reaches the photo boundary across >= 25% of span, pin squarely to edge
  let touchCount = 0;
  for (const s of samples) {
    if (!keepOuterHigh && s.val <= 2) touchCount++;
    else if (keepOuterHigh && s.val >= frameMax - 3) touchCount++;
  }
  if (touchCount / samples.length >= 0.25) {
    return { m: 0, c: keepOuterHigh ? frameMax : 0, pinned: true };
  }

  // 2. Theil-Sen paired median slope across separated halves (handles tilted edges cleanly!)
  const half = Math.floor(samples.length / 2);
  const slopes: number[] = [];
  for (let i = 0; i < half; i++) {
    const a = samples[i];
    const b = samples[i + half];
    const dp = b.pos - a.pos;
    if (Math.abs(dp) > 2) {
      slopes.push((b.val - a.val) / dp);
    }
  }
  if (slopes.length === 0) return null;
  slopes.sort((a, b) => a - b);
  const medianSlope = slopes[Math.floor(slopes.length * 0.5)];
  if (Math.abs(medianSlope) > 0.42) return null;

  // 3. Outer envelope intercept (rejects thumbs/shadows indented inward toward page center)
  const residuals = samples.map((s) => s.val - medianSlope * s.pos).sort((a, b) => a - b);
  const envIntercept = keepOuterHigh
    ? residuals[Math.min(residuals.length - 1, Math.floor(residuals.length * 0.90))]
    : residuals[Math.max(0, Math.floor(residuals.length * 0.10))];

  // 4. Refit least-squares on clean outer edge inliers within +/- 6px of outer envelope
  const inliers = samples.filter((s) => {
    const pred = medianSlope * s.pos + envIntercept;
    const diff = s.val - pred;
    return keepOuterHigh ? diff >= -6 && diff <= 6 : diff <= 6 && diff >= -6;
  });
  const fitPts = inliers.length >= 8 ? inliers : samples;

  let sumP = 0, sumV = 0, sumPP = 0, sumPV = 0;
  for (const s of fitPts) {
    sumP += s.pos;
    sumV += s.val;
    sumPP += s.pos * s.pos;
    sumPV += s.pos * s.val;
  }
  const n = fitPts.length;
  const denom = n * sumPP - sumP * sumP;
  if (Math.abs(denom) < 1e-6) {
    return { m: 0, c: sumV / n, pinned: false };
  }
  const m = (n * sumPV - sumP * sumV) / denom;
  const c = (sumV - m * sumP) / n;
  if (Math.abs(m) > 0.42) return null;
  return { m, c, pinned: false };
}

/**
 * Detects a skewed rectangular paper sheet surrounded by dark/gray/colored floor, desk,
 * or bedsheet via per-edge color modeling + perimeter flood-fill + tilted Theil-Sen edge intersection.
 */
export function detectDocumentQuad(canvas: HTMLCanvasElement): DocumentQuad | null {
  const srcW = canvas.width;
  const srcH = canvas.height;
  if (srcW < 80 || srcH < 80) return null;

  const sampleMax = 240;
  const scale = Math.min(1, sampleMax / Math.max(srcW, srcH));
  const sw = Math.max(32, Math.round(srcW * scale));
  const sh = Math.max(32, Math.round(srcH * scale));

  const probe = document.createElement("canvas");
  probe.width = sw;
  probe.height = sh;
  const pCtx = probe.getContext("2d");
  if (!pCtx) return null;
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
      centerLums.push(0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2]);
    }
  }
  centerLums.sort((a, b) => a - b);
  const center85 = centerLums[Math.floor(centerLums.length * 0.85)] ?? 200;
  const centerMedian = centerLums[Math.floor(centerLums.length * 0.5)] ?? 180;

  // Skip dark slides/code screenshots
  if (centerMedian < 95 || center85 < 130) return null;

  const totalPx = sw * sh;
  const isBgCandidate = new Uint8Array(totalPx);

  // Peel any uniform pure-white outer PDF padding frame (up to 12% on each side)
  // so re-scanning an already-wrapped PDF still reaches inner desk/floor/bedsheet borders cleanly.
  const isPureWhiteFramePixel = (p: number): boolean => {
    const i = p * 4;
    return img[i] >= 244 && img[i + 1] >= 244 && img[i + 2] >= 244;
  };
  const maxPeelX = Math.floor(sw * 0.12);
  const maxPeelY = Math.floor(sh * 0.12);

  let bx0 = 0;
  while (bx0 < maxPeelX) {
    let wCnt = 0;
    for (let y = 0; y < sh; y++) if (isPureWhiteFramePixel(y * sw + bx0)) wCnt++;
    if (wCnt / sh < 0.94) break;
    bx0++;
  }
  let bx1 = sw - 1;
  while (bx1 > sw - 1 - maxPeelX) {
    let wCnt = 0;
    for (let y = 0; y < sh; y++) if (isPureWhiteFramePixel(y * sw + bx1)) wCnt++;
    if (wCnt / sh < 0.94) break;
    bx1--;
  }
  let by0 = 0;
  while (by0 < maxPeelY) {
    let wCnt = 0;
    for (let x = 0; x < sw; x++) if (isPureWhiteFramePixel(by0 * sw + x)) wCnt++;
    if (wCnt / sw < 0.94) break;
    by0++;
  }
  let by1 = sh - 1;
  while (by1 > sh - 1 - maxPeelY) {
    let wCnt = 0;
    for (let x = 0; x < sw; x++) if (isPureWhiteFramePixel(by1 * sw + x)) wCnt++;
    if (wCnt / sw < 0.94) break;
    by1--;
  }

  // Per-edge background color profiling (so top gray concrete tile & dark bottom floor are BOTH caught cleanly!)
  const extractEdgeRef = (pixels: number[]): { r: number; g: number; b: number } | null => {
    const rs: number[] = [];
    const gs: number[] = [];
    const bs: number[] = [];
    for (const p of pixels) {
      const i = p * 4;
      const r = img[i], g = img[i + 1], b = img[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < center85 * 0.85 || (maxC - minC > 22 && lum < center85 * 0.93)) {
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
    if (rs.length < Math.max(8, pixels.length * 0.25)) return null;
    rs.sort((a, b) => a - b);
    gs.sort((a, b) => a - b);
    bs.sort((a, b) => a - b);
    const mid = Math.floor(rs.length * 0.5);
    return { r: rs[mid], g: gs[mid], b: bs[mid] };
  };

  const topPx: number[] = [], botPx: number[] = [], leftPx: number[] = [], rightPx: number[] = [];
  for (let x = bx0; x <= bx1; x += 2) {
    topPx.push(by0 * sw + x);
    if (by0 + 2 < by1) topPx.push((by0 + 2) * sw + x);
    botPx.push(by1 * sw + x);
    if (by1 - 2 > by0) botPx.push((by1 - 2) * sw + x);
  }
  for (let y = by0; y <= by1; y += 2) {
    leftPx.push(y * sw + bx0);
    if (bx0 + 2 < bx1) leftPx.push(y * sw + (bx0 + 2));
    rightPx.push(y * sw + bx1);
    if (bx1 - 2 > bx0) rightPx.push(y * sw + (bx1 - 2));
  }
  const edgeRefs = [
    extractEdgeRef(topPx),
    extractEdgeRef(botPx),
    extractEdgeRef(leftPx),
    extractEdgeRef(rightPx),
  ].filter((e): e is { r: number; g: number; b: number } => e !== null);

  for (let p = 0; p < totalPx; p++) {
    const i = p * 4;
    const r = img[i], g = img[i + 1], b = img[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;

    // Match outer edge background ONLY if genuinely darker/colored than paper (prevents paper shadows from matching!)
    let matchesDetectedEdge = false;
    if (lum < centerMedian * 0.78) {
      for (const er of edgeRefs) {
        if (Math.abs(r - er.r) + Math.abs(g - er.g) + Math.abs(b - er.b) <= 46) {
          matchesDetectedEdge = true;
          break;
        }
      }
    }
    if (lum < centerMedian * 0.65 || (sat > 24 && lum < center85 * 0.94) || matchesDetectedEdge) {
      isBgCandidate[p] = 1;
    }
  }

  // Majority-neighbor closing pass bridges small bright floral highlights inside patterned bedsheets
  const closedBg = new Uint8Array(isBgCandidate);
  for (let y = by0 + 1; y < by1; y++) {
    for (let x = bx0 + 1; x < bx1; x++) {
      const p = y * sw + x;
      if (isBgCandidate[p]) continue;
      let bgNeighbors = 0;
      if (isBgCandidate[p - 1]) bgNeighbors++;
      if (isBgCandidate[p + 1]) bgNeighbors++;
      if (isBgCandidate[p - sw]) bgNeighbors++;
      if (isBgCandidate[p + sw]) bgNeighbors++;
      if (isBgCandidate[p - sw - 1]) bgNeighbors++;
      if (isBgCandidate[p - sw + 1]) bgNeighbors++;
      if (isBgCandidate[p + sw - 1]) bgNeighbors++;
      if (isBgCandidate[p + sw + 1]) bgNeighbors++;
      if (bgNeighbors >= 5) closedBg[p] = 1;
    }
  }
  isBgCandidate.set(closedBg);

  // BFS Flood-fill strictly from outer content perimeter so black ink/logos INSIDE paper stay untouched!
  const outerBg = new Uint8Array(totalPx);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (x < bx0 || x > bx1 || y < by0 || y > by1) {
        outerBg[y * sw + x] = 1;
      }
    }
  }

  const queue = new Int32Array(totalPx);
  let head = 0, tail = 0;

  const trySeed = (p: number) => {
    if (isBgCandidate[p] && !outerBg[p]) {
      outerBg[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = bx0; x <= bx1; x++) {
    trySeed(by0 * sw + x);
    trySeed(by1 * sw + x);
  }
  for (let y = by0; y <= by1; y++) {
    trySeed(y * sw + bx0);
    trySeed(y * sw + bx1);
  }

  while (head < tail) {
    const cur = queue[head++];
    const cx = cur % sw;
    const cy = (cur - cx) / sw;
    if (cx > bx0) trySeed(cur - 1);
    if (cx < bx1) trySeed(cur + 1);
    if (cy > by0) trySeed(cur - sw);
    if (cy < by1) trySeed(cur + sw);
  }

  // Count foreground (paper) area
  let paperArea = 0;
  for (let p = 0; p < totalPx; p++) {
    if (!outerBg[p]) paperArea++;
  }
  const coverage = paperArea / totalPx;
  // Require meaningful outer background border (>= 4.5%) and sane minimum paper (>= 32%)
  if (coverage > 0.955 || coverage < 0.32) return null;

  // Collect boundary edges along interior spans (10%..90%)
  const topSamples: Array<{ pos: number; val: number }> = [];
  const bottomSamples: Array<{ pos: number; val: number }> = [];
  for (let x = Math.floor(sw * 0.1); x <= Math.ceil(sw * 0.9); x++) {
    let minY = -1, maxY = -1;
    for (let y = 0; y < sh; y++) {
      if (!outerBg[y * sw + x]) {
        if (minY === -1) minY = y;
        maxY = y;
      }
    }
    if (minY !== -1 && maxY - minY > sh * 0.35) {
      topSamples.push({ pos: x, val: minY });
      bottomSamples.push({ pos: x, val: maxY });
    }
  }

  const leftSamples: Array<{ pos: number; val: number }> = [];
  const rightSamples: Array<{ pos: number; val: number }> = [];
  for (let y = Math.floor(sh * 0.1); y <= Math.ceil(sh * 0.9); y++) {
    let minX = -1, maxX = -1;
    for (let x = 0; x < sw; x++) {
      if (!outerBg[y * sw + x]) {
        if (minX === -1) minX = x;
        maxX = x;
      }
    }
    if (minX !== -1 && maxX - minX > sw * 0.35) {
      leftSamples.push({ pos: y, val: minX });
      rightSamples.push({ pos: y, val: maxX });
    }
  }

  const topLine = fitTrimmedEdgeLine(topSamples, false, sh - 1);
  const bottomLine = fitTrimmedEdgeLine(bottomSamples, true, sh - 1);
  const leftLine = fitTrimmedEdgeLine(leftSamples, false, sw - 1);
  const rightLine = fitTrimmedEdgeLine(rightSamples, true, sw - 1);
  if (!topLine || !bottomLine || !leftLine || !rightLine) return null;

  // Full-frame & perspective geometry sanity checks:
  // 1. If 2+ edges already reach the photo boundary, the document fills the frame — never chop corners/text.
  const pinnedCount =
    (topLine.pinned ? 1 : 0) +
    (bottomLine.pinned ? 1 : 0) +
    (leftLine.pinned ? 1 : 0) +
    (rightLine.pinned ? 1 : 0);
  if (pinnedCount >= 2) return null;

  // 2. If one edge is pinned flat while its opposite edge is tilted, reject to avoid slicing across tilted text.
  if (topLine.pinned !== bottomLine.pinned && Math.abs(topLine.m - bottomLine.m) > 0.06) return null;
  if (leftLine.pinned !== rightLine.pinned && Math.abs(leftLine.m - rightLine.m) > 0.06) return null;

  // 3. Opposite edges of a real sheet in perspective must stay roughly parallel & orthogonal.
  if (Math.abs(topLine.m - bottomLine.m) > 0.16) return null;
  if (Math.abs(leftLine.m - rightLine.m) > 0.16) return null;
  const avgH = (topLine.m + bottomLine.m) * 0.5;
  const avgV = (leftLine.m + rightLine.m) * 0.5;
  if (Math.abs(avgH + avgV) > 0.22) return null;

  // Intersect horizontal line (y = mh*x + ch) with vertical line (x = mv*y + cv)
  const intersect = (
    hLine: { m: number; c: number; pinned: boolean },
    vLine: { m: number; c: number; pinned: boolean }
  ): QuadPoint | null => {
    const denom = 1 - vLine.m * hLine.m;
    if (Math.abs(denom) < 1e-4) return null;
    const x = (vLine.m * hLine.c + vLine.c) / denom;
    const y = hLine.m * x + hLine.c;
    return { x: x / sw, y: y / sh };
  };

  const tl = intersect(topLine, leftLine);
  const tr = intersect(topLine, rightLine);
  const br = intersect(bottomLine, rightLine);
  const bl = intersect(bottomLine, leftLine);
  if (!tl || !tr || !br || !bl) return null;

  // Apply only a tiny 0.4% margin outward on cropped edges (so black floor stays out & paper edge stays in),
  // and keep boundary-pinned edges strictly locked at 0 or 1.
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const pad = 0.004;
  const q = {
    tl: {
      x: leftLine.pinned ? 0 : clamp01(tl.x - pad),
      y: topLine.pinned ? 0 : clamp01(tl.y - pad),
    },
    tr: {
      x: rightLine.pinned ? 1 : clamp01(tr.x + pad),
      y: topLine.pinned ? 0 : clamp01(tr.y - pad),
    },
    br: {
      x: rightLine.pinned ? 1 : clamp01(br.x + pad),
      y: bottomLine.pinned ? 1 : clamp01(br.y + pad),
    },
    bl: {
      x: leftLine.pinned ? 0 : clamp01(bl.x - pad),
      y: bottomLine.pinned ? 1 : clamp01(bl.y + pad),
    },
  };

  const topW = Math.hypot(q.tr.x - q.tl.x, q.tr.y - q.tl.y);
  const botW = Math.hypot(q.br.x - q.bl.x, q.br.y - q.bl.y);
  const leftH = Math.hypot(q.bl.x - q.tl.x, q.bl.y - q.tl.y);
  const rightH = Math.hypot(q.br.x - q.tr.x, q.br.y - q.tr.y);
  if (Math.min(topW, botW) < 0.45 || Math.min(leftH, rightH) < 0.45) return null;

  // 4. Zero-Text-Clip Safety Guard:
  // Check pixels inside [bx0..bx1, by0..by1] that fall OUTSIDE the proposed quad.
  // If that discarded border contains high-contrast ink next to bright paper (printed questions!), abort crop!
  const isPointInsideQuad = (nx: number, ny: number): boolean => {
    const cross = (ax: number, ay: number, bx: number, by: number, px: number, py: number) =>
      (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    return (
      cross(q.tl.x, q.tl.y, q.tr.x, q.tr.y, nx, ny) >= 0 &&
      cross(q.tr.x, q.tr.y, q.br.x, q.br.y, nx, ny) >= 0 &&
      cross(q.br.x, q.br.y, q.bl.x, q.bl.y, nx, ny) >= 0 &&
      cross(q.bl.x, q.bl.y, q.tl.x, q.tl.y, nx, ny) >= 0
    );
  };
  let discardedContentSamples = 0;
  let discardedInkOnPaper = 0;
  for (let y = by0 + 2; y <= by1 - 2; y += 2) {
    for (let x = bx0 + 2; x <= bx1 - 2; x += 2) {
      if (isPointInsideQuad(x / sw, y / sh)) continue;
      discardedContentSamples++;
      const p = y * sw + x;
      const idx = p * 4;
      const lum = 0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2];
      if (lum < centerMedian * 0.55) {
        // Check 2px neighborhood for NEUTRAL bright paper -> indicates text/table lines on white paper (ignores colored bedsheet flowers!)
        const checkNeutralBright = (nIdx: number) => {
          const r = img[nIdx], g = img[nIdx + 1], b = img[nIdx + 2];
          const nLum = 0.299 * r + 0.587 * g + 0.114 * b;
          const nSat = Math.max(r, g, b) - Math.min(r, g, b);
          return nLum > center85 * 0.85 && nSat < 22;
        };
        if (
          checkNeutralBright((p - 2) * 4) ||
          checkNeutralBright((p + 2) * 4) ||
          checkNeutralBright((p - 2 * sw) * 4) ||
          checkNeutralBright((p + 2 * sw) * 4)
        ) {
          discardedInkOnPaper++;
        }
      }
    }
  }
  if (discardedContentSamples > 30 && discardedInkOnPaper / discardedContentSamples > 0.015) {
    return null;
  }

  return q;
}

/**
 * Solves 3x3 homography mapping target rectangle (dstW x dstH) back onto normalized quad coordinates,
 * and renders a perfectly straightened, deskewed rectangular canvas with bilinear interpolation.
 */
function warpPerspectiveQuad(
  srcCanvas: HTMLCanvasElement,
  quad: DocumentQuad,
  maxDim: number
): HTMLCanvasElement | null {
  const sw = srcCanvas.width;
  const sh = srcCanvas.height;
  const srcPts = [
    { x: quad.tl.x * sw, y: quad.tl.y * sh },
    { x: quad.tr.x * sw, y: quad.tr.y * sh },
    { x: quad.br.x * sw, y: quad.br.y * sh },
    { x: quad.bl.x * sw, y: quad.bl.y * sh },
  ];

  const avgW =
    (Math.hypot(srcPts[1].x - srcPts[0].x, srcPts[1].y - srcPts[0].y) +
      Math.hypot(srcPts[2].x - srcPts[3].x, srcPts[2].y - srcPts[3].y)) *
    0.5;
  const avgH =
    (Math.hypot(srcPts[3].x - srcPts[0].x, srcPts[3].y - srcPts[0].y) +
      Math.hypot(srcPts[2].x - srcPts[1].x, srcPts[2].y - srcPts[1].y)) *
    0.5;

  if (avgW < 20 || avgH < 20) return null;
  const scale = Math.min(1, maxDim / Math.max(avgW, avgH));
  const dw = Math.max(20, Math.round(avgW * scale));
  const dh = Math.max(20, Math.round(avgH * scale));

  // Solve 8x8 linear system mapping dst (0,0)-(dw,0)-(dw,dh)-(0,dh) -> src quad points
  const dstPts = [
    { x: 0, y: 0 },
    { x: dw, y: 0 },
    { x: dw, y: dh },
    { x: 0, y: dh },
  ];

  const A: number[][] = [];
  const B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const u = dstPts[i].x, v = dstPts[i].y;
    const x = srcPts[i].x, y = srcPts[i].y;
    A.push([u, v, 1, 0, 0, 0, -x * u, -x * v]);
    B.push(x);
    A.push([0, 0, 0, u, v, 1, -y * u, -y * v]);
    B.push(y);
  }

  // Gaussian elimination with partial pivoting
  const n = 8;
  for (let col = 0; col < n; col++) {
    let maxRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[maxRow][col])) maxRow = r;
    }
    [A[col], A[maxRow]] = [A[maxRow], A[col]];
    [B[col], B[maxRow]] = [B[maxRow], B[col]];
    const piv = A[col][col];
    if (Math.abs(piv) < 1e-9) return null;
    for (let c = col; c < n; c++) A[col][c] /= piv;
    B[col] /= piv;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let c = col; c < n; c++) A[r][c] -= factor * A[col][c];
      B[r] -= factor * B[col];
    }
  }

  const [h0, h1, h2, h3, h4, h5, h6, h7] = B;
  const sCtx = srcCanvas.getContext("2d");
  if (!sCtx) return null;
  const srcImg = sCtx.getImageData(0, 0, sw, sh).data;

  const outCanvas = document.createElement("canvas");
  outCanvas.width = dw;
  outCanvas.height = dh;
  const oCtx = outCanvas.getContext("2d");
  if (!oCtx) return null;
  const outImageData = oCtx.createImageData(dw, dh);
  const out = outImageData.data;

  const maxSx = sw - 1.001;
  const maxSy = sh - 1.001;

  for (let v = 0; v < dh; v++) {
    const vH1 = h1 * v + h2;
    const vH4 = h4 * v + h5;
    const vH7 = h7 * v + 1;
    const rowOff = v * dw;
    for (let u = 0; u < dw; u++) {
      const denom = h6 * u + vH7;
      const sx = (h0 * u + vH1) / denom;
      const sy = (h3 * u + vH4) / denom;
      const dIdx = (rowOff + u) * 4;

      if (sx < 0 || sy < 0 || sx > maxSx || sy > maxSy) {
        out[dIdx] = 255;
        out[dIdx + 1] = 255;
        out[dIdx + 2] = 255;
        out[dIdx + 3] = 255;
        continue;
      }

      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const ifx = 1 - fx;
      const ify = 1 - fy;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      out[dIdx] = (srcImg[i00] * w00 + srcImg[i10] * w10 + srcImg[i01] * w01 + srcImg[i11] * w11) + 0.5 | 0;
      out[dIdx + 1] = (srcImg[i00 + 1] * w00 + srcImg[i10 + 1] * w10 + srcImg[i01 + 1] * w01 + srcImg[i11 + 1] * w11) + 0.5 | 0;
      out[dIdx + 2] = (srcImg[i00 + 2] * w00 + srcImg[i10 + 2] * w10 + srcImg[i01 + 2] * w01 + srcImg[i11 + 2] * w11) + 0.5 | 0;
      out[dIdx + 3] = 255;
    }
  }

  oCtx.putImageData(outImageData, 0, 0);
  return outCanvas;
}

/**
 * Returns a clean bounding rectangle using the 4-corner quad detector (for UI crop preview).
 */
export function detectSafeDocumentBounds(
  canvas: HTMLCanvasElement
): NormalizedCropRect {
  const quad = detectDocumentQuad(canvas);
  if (!quad) return { x: 0, y: 0, w: 1, h: 1 };
  const minX = Math.max(0, Math.min(quad.tl.x, quad.bl.x));
  const maxX = Math.min(1, Math.max(quad.tr.x, quad.br.x));
  const minY = Math.max(0, Math.min(quad.tl.y, quad.tr.y));
  const maxY = Math.min(1, Math.max(quad.bl.y, quad.br.y));
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 0.45 || h < 0.45) return { x: 0, y: 0, w: 1, h: 1 };
  return { x: minX, y: minY, w, h };
}

/**
 * CamScanner "Magic Color V2" Document Scanner Pipeline:
 * 1. Estimates local illumination with 16x16 grid + morphological max dilation (shadows vanish cleanly).
 * 2. Strictly separates Paper (>=86% of local white) vs Ink (<86% of local white):
 *    - Paper lifts to crisp clean white (~250-255).
 *    - Ink, handwriting & faint gray letters are NEVER washed white; instead darkened cleanly via
 *      gamma-ink preservation + black stretch while keeping natural crest/pen colors vivid!
 * 3. Applies thresholded unsharp sharpening for razor-sharp typography.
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

  const lumSamples: number[] = [];
  const stride = Math.max(4, Math.floor((width * height) / 4000));
  for (let p = 0; p < width * height; p += stride) {
    const i = p * 4;
    lumSamples.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }
  lumSamples.sort((a, b) => a - b);
  const p25Lum = lumSamples[Math.floor(lumSamples.length * 0.25)] ?? 140;
  const medianLum = lumSamples[Math.floor(lumSamples.length * 0.5)] ?? 180;
  const p90Lum = lumSamples[Math.floor(lumSamples.length * 0.9)] ?? 220;
  const isAlreadyBrightUniformPaper = medianLum >= 230 && p90Lum >= 244 && (p90Lum - p25Lum) <= 42;

  const userB = (adjustments?.brightness ?? 100) / 100;
  const userC = (adjustments?.contrast ?? 100) / 100;

  // Dark-background slide/code mode: preserve dark background & boost foreground text crisply
  if (medianLum < 92 && p90Lum < 165) {
    const cFactor = 1.14 * userC;
    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c++) {
        let v = (data[i + c] - 128) * cFactor + 128;
        if (userB !== 1) v *= userB;
        data[i + c] = v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
      }
    }
    ctx.putImageData(imageData, 0, 0);
    return;
  }

  // Fine adaptive local paper white estimation (~40x40 grid tracks sharp fold creases cleanly!)
  const GRID = Math.min(44, Math.max(20, Math.floor(Math.min(width, height) / 36)));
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
      const stepY = Math.max(1, Math.floor((y1 - y0) / 8));
      const stepX = Math.max(1, Math.floor((x1 - x0) / 8));
      for (let y = y0; y < y1; y += stepY) {
        for (let x = x0; x < x1; x += stepX) {
          const i = (y * width + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2];
          samples.push({ lum: 0.299 * r + 0.587 * g + 0.114 * b, r, g, b });
        }
      }
      const gIdx = gy * GRID + gx;
      if (samples.length === 0) {
        bgR[gIdx] = 240;
        bgG[gIdx] = 240;
        bgB[gIdx] = 240;
      } else {
        samples.sort((a, b) => a.lum - b.lum);
        const target = samples[Math.min(samples.length - 1, Math.floor(samples.length * 0.85))];
        bgR[gIdx] = Math.max(108, target.r);
        bgG[gIdx] = Math.max(108, target.g);
        bgB[gIdx] = Math.max(108, target.b);
      }
    }
  }

  // Smooth local illumination map (0.55 mean + 0.45 max so fold creases stay tracked & dense text stays safe)
  const smoothR = new Float32Array(GRID * GRID);
  const smoothG = new Float32Array(GRID * GRID);
  const smoothB = new Float32Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      let maxR = 0, maxG = 0, maxB = 0;
      let sr = 0, sg = 0, sb = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = gy + dy;
        if (ny < 0 || ny >= GRID) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= GRID) continue;
          const idx = ny * GRID + nx;
          if (bgR[idx] > maxR) maxR = bgR[idx];
          if (bgG[idx] > maxG) maxG = bgG[idx];
          if (bgB[idx] > maxB) maxB = bgB[idx];
          sr += bgR[idx];
          sg += bgG[idx];
          sb += bgB[idx];
          cnt++;
        }
      }
      const outIdx = gy * GRID + gx;
      smoothR[outIdx] = (sr / cnt) * 0.55 + maxR * 0.45;
      smoothG[outIdx] = (sg / cnt) * 0.55 + maxG * 0.45;
      smoothB[outIdx] = (sb / cnt) * 0.55 + maxB * 0.45;
    }
  }

  const blackPoint = isAlreadyBrightUniformPaper ? 0.12 : 0.22;
  const baseGamma = isAlreadyBrightUniformPaper ? 1.45 : 2.10;
  const inkGamma = baseGamma * Math.max(0.85, Math.min(1.35, userC));
  const basePaperThreshold = isAlreadyBrightUniformPaper ? 0.90 : 0.88;
  const paperThreshold = Math.max(0.80, Math.min(0.93, basePaperThreshold / Math.max(0.9, userB)));
  const boundaryLevel = isAlreadyBrightUniformPaper ? 0.91 : 0.895; // Continuous C1 join without washing out thin ink!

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
      const r0 = data[pIdx], g0 = data[pIdx + 1], b0 = data[pIdx + 2];

      const nr = r0 / lr;
      const ng = g0 / lg;
      const nb = b0 / lb;
      const bgLum = 0.299 * lr + 0.587 * lg + 0.114 * lb;
      const pLum = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
      const ratio = pLum / bgLum;

      let outR: number, outG: number, outB: number;

      if (ratio >= paperThreshold) {
        // PAPER ZONE: smoothly ramps from boundaryLevel (~228) up to clean bright paper (~253)
        const paperT = Math.min(1, (ratio - paperThreshold) / (1 - paperThreshold + 0.04));
        const smoothT = paperT * paperT * (3 - 2 * paperT); // smoothstep C1 curve
        const targetPaper = (boundaryLevel + smoothT * (0.992 - boundaryLevel)) * 255;
        outR = Math.min(255, targetPaper * 0.92 + Math.min(255, nr * 255) * 0.08);
        outG = Math.min(255, targetPaper * 0.92 + Math.min(255, ng * 255) * 0.08);
        outB = Math.min(255, targetPaper * 0.92 + Math.min(255, nb * 255) * 0.08);
      } else {
        // INK / ANTI-ALIASED EDGE ZONE: deepens mid-gray ink & keeps smooth unbroken strokes!
        const norm = Math.max(0, (ratio - blackPoint) / (paperThreshold - blackPoint));
        const targetNormLum = Math.pow(norm, inkGamma) * boundaryLevel;
        const rawNormLum = Math.max(0.01, 0.299 * nr + 0.587 * ng + 0.114 * nb);
        const scale = targetNormLum / rawNormLum;

        const meanN = (nr + ng + nb) / 3;
        const cBoost = 1.1;
        const cr = (meanN + (nr - meanN) * cBoost) * scale * 255;
        const cg = (meanN + (ng - meanN) * cBoost) * scale * 255;
        const cb = (meanN + (nb - meanN) * cBoost) * scale * 255;

        outR = cr < 0 ? 0 : cr > 252 ? 252 : cr;
        outG = cg < 0 ? 0 : cg > 252 ? 252 : cg;
        outB = cb < 0 ? 0 : cb > 252 ? 252 : cb;
      }

      data[pIdx] = Math.round(outR);
      data[pIdx + 1] = Math.round(outG);
      data[pIdx + 2] = Math.round(outB);
    }
  }

  // Gentle anti-halo clarity (high gate so character stems & curves never crack or speck!)
  const lumCopy = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const i = p * 4;
    lumCopy[p] = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }

  const sharpAmount = 0.12;
  const sharpGate = 14;
  for (let y = 1; y < height - 1; y++) {
    const rowOff = y * width;
    for (let x = 1; x < width - 1; x++) {
      const p = rowOff + x;
      const center = lumCopy[p];
      const avgNeighbor =
        (lumCopy[p - 1] + lumCopy[p + 1] + lumCopy[p - width] + lumCopy[p + width]) * 0.25;
      const detail = center - avgNeighbor;
      if (Math.abs(detail) > sharpGate) {
        const delta = Math.max(-12, Math.min(12, Math.round(detail * sharpAmount)));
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
 * optional clockwise rotation, automatic 4-corner perspective deskew & border crop,
 * and CamScanner Magic Color V2 document scan clarity.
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
    const maxDim = compressionOptions?.maxDim ?? 2400;
    const swap = rotation === 90 || rotation === 270;
    const baseW = swap ? decoded.height : decoded.width;
    const baseH = swap ? decoded.width : decoded.height;

    // Work at up to 2800px so 4-corner deskew/crop preserves full crisp detail into 2400px final output
    const workMax = Math.max(maxDim, Math.min(2800, Math.max(baseW, baseH)));
    const workScale = Math.min(1, workMax / Math.max(baseW, baseH));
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

    let finalCanvas = workCanvas;
    let finalCtx = workCtx;
    const explicitCrop = compressionOptions?.crop ?? null;

    if (
      explicitCrop &&
      (explicitCrop.x > 0.005 || explicitCrop.y > 0.005 || explicitCrop.w < 0.995 || explicitCrop.h < 0.995)
    ) {
      const safeX = Math.max(0, Math.min(0.9, explicitCrop.x));
      const safeY = Math.max(0, Math.min(0.9, explicitCrop.y));
      const safeW = Math.max(0.1, Math.min(1 - safeX, explicitCrop.w));
      const safeH = Math.max(0.1, Math.min(1 - safeY, explicitCrop.h));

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
        croppedCtx.translate(fullOutW / 2 - safeX * fullOutW, fullOutH / 2 - safeY * fullOutH);
        if (rotation !== 0) croppedCtx.rotate((rotation * Math.PI) / 180);
        croppedCtx.drawImage(decoded.source, -fullDrawW / 2, -fullDrawH / 2, fullDrawW, fullDrawH);
        croppedCtx.restore();

        workCanvas.width = 0;
        workCanvas.height = 0;
        finalCanvas = croppedCanvas;
        finalCtx = croppedCtx;
      }
    } else if (compressionOptions?.autoTrimBorders !== false) {
      // Automatic 4-Corner CamScanner Quad Detection + Perspective Straightening
      const detectedQuad = detectDocumentQuad(workCanvas);
      if (detectedQuad) {
        const warped = warpPerspectiveQuad(workCanvas, detectedQuad, maxDim);
        if (warped) {
          const wCtx = warped.getContext("2d");
          if (wCtx) {
            workCanvas.width = 0;
            workCanvas.height = 0;
            finalCanvas = warped;
            finalCtx = wCtx;
          }
        }
      } else if (Math.max(workW, workH) > maxDim) {
        // Downscale neatly to maxDim if workCanvas was up to 2800px
        const s = maxDim / Math.max(workW, workH);
        const dw = Math.max(1, Math.round(workW * s));
        const dh = Math.max(1, Math.round(workH * s));
        const scaledCanvas = document.createElement("canvas");
        scaledCanvas.width = dw;
        scaledCanvas.height = dh;
        const sCtx = scaledCanvas.getContext("2d");
        if (sCtx) {
          sCtx.fillStyle = "#ffffff";
          sCtx.fillRect(0, 0, dw, dh);
          sCtx.imageSmoothingEnabled = true;
          sCtx.imageSmoothingQuality = "high";
          sCtx.drawImage(workCanvas, 0, 0, dw, dh);
          workCanvas.width = 0;
          workCanvas.height = 0;
          finalCanvas = scaledCanvas;
          finalCtx = sCtx;
        }
      }
    }

    // Apply CamScanner Magic Color V2 Enhancement (white paper + deepened dark ink + crisp sharpening)
    if (compressionOptions?.enhanceContrast !== false) {
      enhanceDocumentCanvas(
        finalCtx,
        finalCanvas.width,
        finalCanvas.height,
        compressionOptions?.adjustments
      );
    }

    const quality = compressionOptions?.quality ?? 0.92;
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
 * Detects whether an uploaded single PDF contains embedded camera/scanned images without selectable
 * vector text (e.g. a phone gallery-to-PDF export). If so, extracts its pages as lossless PNG files
 * so CamScanner 4-Corner Deskew + Border Trim + Magic Color V2 can brighten and straighten them!
 * Returns null for genuine typed/LaTeX/Word vector PDFs so vector text remains infinitely crisp.
 */
async function extractScannedPdfPagesIfImageOnly(
  pdfBytes: Uint8Array,
  maxPages = 24
): Promise<File[] | null> {
  if (typeof window === "undefined" || pdfBytes.byteLength > 28 * 1024 * 1024) {
    return null;
  }
  let pdfDoc: any = null;
  try {
    const pdfjs = await import("pdfjs-dist");
    if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.js";
    }
    pdfDoc = await pdfjs.getDocument({
      data: pdfBytes.slice(0),
      cMapUrl: "/cmaps/",
      cMapPacked: true,
    }).promise;

    const total = pdfDoc.numPages;
    if (total === 0 || total > maxPages) return null;

    // Check first 2 pages for genuine selectable digital typography
    let meaningfulTextCount = 0;
    const pagesToProbe = Math.min(total, 2);
    for (let p = 1; p <= pagesToProbe; p++) {
      const page = await pdfDoc.getPage(p);
      const tc = await page.getTextContent();
      for (const item of tc.items as any[]) {
        if (typeof item?.str === "string" && item.str.trim().length > 1) {
          meaningfulTextCount++;
        }
      }
    }
    if (meaningfulTextCount >= 12) {
      return null; // Digital vector PDF — do NOT rasterize!
    }

    const extracted: File[] = [];
    for (let p = 1; p <= total; p++) {
      const page = await pdfDoc.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const scale = Math.min(3.5, Math.max(1.5, 2200 / Math.max(baseVp.width, baseVp.height)));
      const vp = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return null;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Snapshot failed for page ${p}`))),
          "image/png"
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      extracted.push(new File([pngBlob], `Scanned_Page_${p}.png`, { type: "image/png" }));
    }
    return extracted.length > 0 ? extracted : null;
  } catch {
    return null;
  } finally {
    if (pdfDoc) {
      try {
        void pdfDoc.destroy();
      } catch {}
    }
  }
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

  // If 1 file is already a PDF, check if it is an image-only photo PDF (needs CamScanner deskew/clean) or crisp vector PDF
  if (files.length === 1 && isPdfFileObject(files[0])) {
    try {
      const buf = new Uint8Array(await files[0].arrayBuffer());
      if (options?.enhanceContrast !== false && !options?.pageRotations?.[0]) {
        const scannedPages = await extractScannedPdfPagesIfImageOnly(buf);
        if (scannedPages && scannedPages.length > 0) {
          return await mergeFilesToSinglePdf(scannedPages, baseTitle, onProgress, {
            ...options,
            enhanceContrast: true,
            autoTrimBorders: true,
          });
        }
      }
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
