"use client";

import React, { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[NoteLagbe GlobalError]:", error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 flex items-center justify-center p-4 font-sans antialiased">
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto text-2xl">
            ⚠️
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-white">Page Needs a Quick Refresh</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              An unexpected error interrupted this screen. Reloading will restore everything safely.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") {
                  window.location.reload();
                } else {
                  reset();
                }
              }}
              className="flex-1 py-3 px-4 rounded-xl text-xs font-black text-white bg-blue-600 hover:bg-blue-700 cursor-pointer transition-all"
            >
              Reload Page
            </button>
            <button
              type="button"
              onClick={() => reset()}
              className="py-3 px-4 rounded-xl text-xs font-bold text-slate-300 bg-slate-800 hover:bg-slate-700 cursor-pointer transition-all"
            >
              Retry
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
