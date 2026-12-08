"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, Crop, Sun, Contrast, Sparkles, RotateCcw, Check } from "lucide-react";
import {
  NormalizedCropRect,
  RotationDegrees,
  detectSafeDocumentBounds,
  enhanceDocumentCanvas,
} from "@/lib/pdfMerger";

interface PageScanCropModalProps {
  isOpen: boolean;
  file: File | null;
  pageNumber: number;
  rotation: RotationDegrees;
  initialCrop?: NormalizedCropRect;
  initialAdjustments?: { brightness?: number; contrast?: number };
  enhanceEnabled: boolean;
  language?: "en" | "bn";
  onClose: () => void;
  onApply: (
    crop: NormalizedCropRect | undefined,
    adjustments: { brightness: number; contrast: number }
  ) => void;
}

type DragHandle = "move" | "nw" | "ne" | "sw" | "se" | "n" | "s" | "w" | "e" | null;

const FULL_CROP: NormalizedCropRect = { x: 0, y: 0, w: 1, h: 1 };

export default function PageScanCropModal({
  isOpen,
  file,
  pageNumber,
  rotation,
  initialCrop,
  initialAdjustments,
  enhanceEnabled,
  language = "en",
  onClose,
  onApply,
}: PageScanCropModalProps) {
  const [crop, setCrop] = useState<NormalizedCropRect>(initialCrop ?? FULL_CROP);
  const [brightness, setBrightness] = useState<number>(initialAdjustments?.brightness ?? 100);
  const [contrast, setContrast] = useState<number>(initialAdjustments?.contrast ?? 110);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewRatio, setPreviewRatio] = useState<number>(0.707);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    handle: DragHandle;
    startX: number;
    startY: number;
    origCrop: NormalizedCropRect;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCrop(initialCrop ?? FULL_CROP);
    setBrightness(initialAdjustments?.brightness ?? 100);
    setContrast(initialAdjustments?.contrast ?? 110);
  }, [isOpen, initialCrop, initialAdjustments]);

  // Render an upright preview (with live brightness/contrast/scan enhancement) cleanly inside modal
  useEffect(() => {
    if (!isOpen || !file) return;
    let active = true;

    const renderPreview = async () => {
      try {
        const url = URL.createObjectURL(file);
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error("Preview load failed"));
          i.src = url;
        });
        URL.revokeObjectURL(url);
        if (!active) return;

        const swap = rotation === 90 || rotation === 270;
        const rawW = swap ? img.naturalHeight : img.naturalWidth;
        const rawH = swap ? img.naturalWidth : img.naturalHeight;
        const maxPreview = 900;
        const scale = Math.min(1, maxPreview / Math.max(rawW, rawH));
        const cw = Math.max(1, Math.round(rawW * scale));
        const ch = Math.max(1, Math.round(rawH * scale));
        const dw = Math.max(1, Math.round(img.naturalWidth * scale));
        const dh = Math.max(1, Math.round(img.naturalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, cw, ch);
        ctx.save();
        ctx.translate(cw / 2, ch / 2);
        if (rotation !== 0) ctx.rotate((rotation * Math.PI) / 180);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();

        // If no crop was customized yet, compute safe auto-crop suggestion only on explicit Auto Trim button
        if (enhanceEnabled) {
          enhanceDocumentCanvas(ctx, cw, ch, { brightness, contrast });
        }

        if (active) {
          setPreviewRatio(cw / ch);
          setPreviewDataUrl(canvas.toDataURL("image/jpeg", 0.85));
        }
        canvas.width = 0;
        canvas.height = 0;
      } catch {
        // Ignore preview errors
      }
    };

    const timer = setTimeout(() => {
      void renderPreview();
    }, 60);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOpen, file, rotation, brightness, contrast, enhanceEnabled]);

  const handleAutoTrim = async () => {
    if (!file) return;
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error("Image load failed"));
        i.src = url;
      });
      URL.revokeObjectURL(url);

      const swap = rotation === 90 || rotation === 270;
      const cw = swap ? img.naturalHeight : img.naturalWidth;
      const ch = swap ? img.naturalWidth : img.naturalHeight;
      const scale = Math.min(1, 500 / Math.max(cw, ch));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      const dw = Math.max(1, Math.round(img.naturalWidth * scale));
      const dh = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (rotation !== 0) ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();

      const detected = detectSafeDocumentBounds(canvas);
      canvas.width = 0;
      canvas.height = 0;
      setCrop(detected);
    } catch {
      // Ignore
    }
  };

  const handlePointerDown = (e: React.PointerEvent, handle: DragHandle) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      handle,
      startX: e.clientX,
      startY: e.clientY,
      origCrop: { ...crop },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = (e.clientX - dragRef.current.startX) / rect.width;
    const dy = (e.clientY - dragRef.current.startY) / rect.height;
    const orig = dragRef.current.origCrop;
    const minSize = 0.2;

    let { x, y, w, h } = orig;
    const handle = dragRef.current.handle;

    if (handle === "move") {
      x = Math.max(0, Math.min(1 - w, orig.x + dx));
      y = Math.max(0, Math.min(1 - h, orig.y + dy));
    } else {
      let left = orig.x;
      let top = orig.y;
      let right = orig.x + orig.w;
      let bottom = orig.y + orig.h;

      if (handle?.includes("w")) left = Math.max(0, Math.min(right - minSize, orig.x + dx));
      if (handle?.includes("e")) right = Math.min(1, Math.max(left + minSize, orig.x + orig.w + dx));
      if (handle?.includes("n")) top = Math.max(0, Math.min(bottom - minSize, orig.y + dy));
      if (handle?.includes("s")) bottom = Math.min(1, Math.max(top + minSize, orig.y + orig.h + dy));

      x = left;
      y = top;
      w = right - left;
      h = bottom - top;
    }

    setCrop({ x, y, w, h });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  if (!isOpen || !file) return null;

  const isCustomCrop =
    crop.x > 0.005 || crop.y > 0.005 || crop.w < 0.995 || crop.h < 0.995;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl bg-slate-950 border border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-900/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <Crop className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                {language === "bn"
                  ? `পৃষ্ঠা ${pageNumber} — ক্রপ ও স্ক্যান ব্রাইটনেস`
                  : `Page ${pageNumber} — Safe Crop & Scan Clarity`}
              </h3>
              <p className="text-[11px] text-slate-400">
                {language === "bn"
                  ? "কোণা টেনে বাড়তি অংশ কাটুন; কোনো লেখা না কাটতে সেফ মার্জিন রাখুন"
                  : "Drag edges/corners to trim unwanted background margins without clipping text"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crop Canvas Area */}
        <div className="flex-1 min-h-0 overflow-auto p-4 bg-slate-950 flex items-center justify-center">
          <div
            ref={stageRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              aspectRatio: String(previewRatio),
              maxHeight: "54vh",
              maxWidth: "100%",
              touchAction: "none",
            }}
            className="relative w-auto h-full max-h-[54vh] rounded-xl overflow-hidden bg-white select-none shadow-lg border border-slate-700"
          >
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt={`Page ${pageNumber} crop preview`}
                className="w-full h-full object-contain block pointer-events-none select-none"
                draggable={false}
              />
            ) : (
              <div className="w-64 h-80 flex items-center justify-center text-xs text-slate-500">
                Loading preview...
              </div>
            )}

            {/* Darkened outside area + draggable crop rectangle */}
            <div
              onPointerDown={(e) => handlePointerDown(e, "move")}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
                boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.58)",
              }}
              className="absolute border-2 border-emerald-400 cursor-move"
            >
              {/* Rule-of-thirds visual grid */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none opacity-35">
                <div className="border-r border-b border-emerald-300/60" />
                <div className="border-r border-b border-emerald-300/60" />
                <div className="border-b border-emerald-300/60" />
                <div className="border-r border-b border-emerald-300/60" />
                <div className="border-r border-b border-emerald-300/60" />
                <div className="border-b border-emerald-300/60" />
                <div className="border-r border-emerald-300/60" />
                <div className="border-r border-emerald-300/60" />
                <div />
              </div>

              {/* Corner & Edge Handles */}
              {(
                [
                  { id: "nw", cls: "-top-2 -left-2 cursor-nwse-resize" },
                  { id: "ne", cls: "-top-2 -right-2 cursor-nesw-resize" },
                  { id: "sw", cls: "-bottom-2 -left-2 cursor-nesw-resize" },
                  { id: "se", cls: "-bottom-2 -right-2 cursor-nwse-resize" },
                  { id: "n", cls: "-top-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
                  { id: "s", cls: "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize" },
                  { id: "w", cls: "-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize" },
                  { id: "e", cls: "-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize" },
                ] as { id: DragHandle; cls: string }[]
              ).map((h) => (
                <div
                  key={h.id}
                  onPointerDown={(e) => handlePointerDown(e, h.id)}
                  className={`absolute w-4 h-4 rounded-full bg-emerald-400 border-2 border-slate-950 shadow-md ${h.cls}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Sliders & Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-slate-800 bg-slate-900/70 space-y-3">
          {enhanceEnabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1 text-slate-300">
                <span className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    {language === "bn" ? "ব্রাইটনেস (Brightness)" : "Brightness"}
                  </span>
                  <span className="font-mono text-amber-300">{brightness}%</span>
                </span>
                <input
                  type="range"
                  min={85}
                  max={135}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="accent-amber-400 cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1 text-slate-300">
                <span className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    <Contrast className="w-3.5 h-3.5 text-blue-400" />
                    {language === "bn" ? "কনট্রাস্ট / লেখার গাঢ়ত্ব" : "Text Contrast"}
                  </span>
                  <span className="font-mono text-blue-300">{contrast}%</span>
                </span>
                <input
                  type="range"
                  min={85}
                  max={140}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="accent-blue-400 cursor-pointer"
                />
              </label>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAutoTrim}
                className="px-3 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {language === "bn" ? "অটো বর্ডার ট্রিম" : "Auto Trim Margins"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCrop(FULL_CROP);
                  setBrightness(100);
                  setContrast(110);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {language === "bn" ? "রিসেট" : "Reset"}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() =>
                  onApply(isCustomCrop ? crop : undefined, { brightness, contrast })
                }
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
              >
                <Check className="w-3.5 h-3.5" />
                {language === "bn" ? "সেভ ও আপডেট করুন" : "Apply & Rebuild PDF"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
