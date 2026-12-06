"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, BookOpen } from "lucide-react";

export default function CourseDetailErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[NoteLagbe CourseDetailErrorBoundary]:", error);
  }, [error]);

  const isChunkOrMemoryError =
    error?.name === "ChunkLoadError" ||
    /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module/i.test(error?.message || "");

  useEffect(() => {
    if (!isChunkOrMemoryError || typeof window === "undefined") return;
    try {
      const reloadKey = "notelagbe_course_chunk_reload_at";
      const lastReload = Number(sessionStorage.getItem(reloadKey) || 0);
      if (Date.now() - lastReload > 15_000) {
        sessionStorage.setItem(reloadKey, String(Date.now()));
        window.location.reload();
      }
    } catch {}
  }, [isChunkOrMemoryError]);

  const handleRecover = () => {
    try {
      if (typeof window !== "undefined") {
        // Clear stale course/resource JSON caches in case a WebView persisted a malformed entry
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("notelagbe_res_") || k.startsWith("notelagbe_rev_") || k.startsWith("notelagbe_course_")) {
            localStorage.removeItem(k);
          }
        });
      }
    } catch {}
    if (isChunkOrMemoryError && typeof window !== "undefined") {
      window.location.reload();
    } else {
      reset();
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 text-center space-y-5 backdrop-blur-xl">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            {isChunkOrMemoryError ? "Page Reload Needed" : "Course View Interrupted"}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            {isChunkOrMemoryError
              ? "A fresh app update is ready or the mobile browser paused this tab. Tap below to reload cleanly."
              : "Something unexpected interrupted loading this course on your device. Tap Try Again to recover cleanly."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleRecover}
            className="w-full sm:flex-1 py-3 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{isChunkOrMemoryError ? "Reload Course" : "Try Again"}</span>
          </button>

          <Link
            href="/courses"
            className="w-full sm:w-auto py-3 px-4 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 transition-colors"
          prefetch={false}>
            <BookOpen className="w-4 h-4" />
            <span>All Courses</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
