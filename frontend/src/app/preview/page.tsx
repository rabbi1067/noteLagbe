"use client";

import React, { useState } from "react";
import { Users, ExternalLink, Copy, MessageSquare, Quote } from "lucide-react";

export default function PreviewColorOptionsPage() {
  const [isDark, setIsDark] = useState(true);

  return (
    <div className={`min-h-screen p-6 sm:p-10 transition-colors duration-300 ${isDark ? "bg-[#0b1120] text-white" : "bg-slate-100 text-slate-900"}`}>
      {/* Top Header */}
      <div className="max-w-6xl mx-auto mb-10 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-slate-700/50 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-bold mb-2">
            <span>Live Color Palette Comparison</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">
            Section Description Live Proposals
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Toggle between Day and Night modes below to choose your favorite corporate color style.
          </p>
        </div>

        {/* Live Toggle */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-slate-800/80 border border-slate-700">
          <button
            onClick={() => setIsDark(true)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              isDark
                ? "bg-blue-600 text-white shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            🌙 Night (Dark Mode)
          </button>
          <button
            onClick={() => setIsDark(false)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              !isDark
                ? "bg-blue-600 text-white shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
          >
            ☀️ Day (Light Mode)
          </button>
        </div>
      </div>

      {/* Grid of 4 Live Options */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* ========================================================= */}
        {/* OPTION 1: Corporate Stealth Slate & Charcoal */}
        {/* ========================================================= */}
        <div className={`p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 shadow-xl ${
          isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        }`}>
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-blue-500/10 text-blue-400 border border-blue-500/30">
              Option 1: Corporate Stealth Slate
            </span>
            <span className="text-xs font-bold text-emerald-400">★ Highly Recommended</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="px-2.5 py-1 rounded-xl bg-slate-950 text-white font-mono text-[14px] font-black border border-slate-800">
                <span>CSE141</span><span className="text-cyan-400">.12</span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">CSE</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-950 text-blue-400 border border-blue-900">Fall 2026</span>
            </div>
            <div className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-800/80 text-slate-300 border border-slate-700 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" /> Community
            </div>
          </div>

          <h3 className="text-sm font-black truncate">Computer Fundamentals</h3>

          <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDark ? "border-slate-800 text-slate-300" : "border-slate-100 text-slate-700"}`}>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-900/60 text-blue-300 font-bold flex items-center justify-center text-xs ring-1 ring-blue-500/30">
                YMI
              </div>
              <div>
                <div className="font-bold">[YMI] Prof. Yusuf Mahbubul Islam PhD</div>
                <div className="text-[10px] text-slate-400">vc@seu.edu.bd</div>
              </div>
            </div>
            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-slate-800/60">👥 1</span>
          </div>

          {/* Description Box 1: Stealth Slate */}
          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark
              ? "bg-slate-950/70 border-slate-800/90 border-l-[3px] border-l-slate-400"
              : "bg-slate-50 border-slate-200 border-l-[3px] border-l-slate-700"
          }`}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider font-mono ${
                isDark ? "bg-slate-800 text-slate-300 border border-slate-700" : "bg-slate-200 text-slate-800 border border-slate-300"
              }`}>
                <MessageSquare className="w-2.5 h-2.5" />
                ABOUT GROUP
              </span>
            </div>
            <p className={`text-[12.5px] font-medium leading-relaxed ${isDark ? "text-slate-200" : "text-slate-800"}`}>
              Official Fall 2026 Sec 12 hub for CSE141 (Computer Fundamentals) with [YMI] Prof. Yusuf Mahbubul Islam PhD. Routine updates & discussions.
            </p>
          </div>

          {/* Bottom Button */}
          <div className="flex items-center gap-2">
            <button className="flex-1 py-2.5 rounded-2xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 shadow-sm flex items-center justify-center gap-2">
              <ExternalLink className="w-4 h-4" /> Join Community
            </button>
            <button className="p-2.5 rounded-2xl bg-slate-800/80 text-slate-300 border border-slate-700">
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>


        {/* ========================================================= */}
        {/* OPTION 2: Deep Obsidian & Carbon Tech */}
        {/* ========================================================= */}
        <div className={`p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 shadow-xl ${
          isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        }`}>
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-zinc-800 text-zinc-200 border border-zinc-700">
              Option 2: Deep Obsidian & Carbon
            </span>
            <span className="text-xs font-bold text-slate-400">Linear / Apple Tech</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="px-2.5 py-1 rounded-xl bg-slate-950 text-white font-mono text-[14px] font-black border border-slate-800">
                <span>CSE141</span><span className="text-cyan-400">.12</span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">CSE</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-950 text-blue-400 border border-blue-900">Fall 2026</span>
            </div>
            <div className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-800/80 text-slate-300 border border-slate-700 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" /> Community
            </div>
          </div>

          <h3 className="text-sm font-black truncate">Computer Fundamentals</h3>

          <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDark ? "border-slate-800 text-slate-300" : "border-slate-100 text-slate-700"}`}>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-900/60 text-blue-300 font-bold flex items-center justify-center text-xs ring-1 ring-blue-500/30">
                YMI
              </div>
              <div>
                <div className="font-bold">[YMI] Prof. Yusuf Mahbubul Islam PhD</div>
                <div className="text-[10px] text-slate-400">vc@seu.edu.bd</div>
              </div>
            </div>
            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-slate-800/60">👥 1</span>
          </div>

          {/* Description Box 2: Deep Obsidian */}
          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark
              ? "bg-black/60 border-zinc-800 border-l-[3px] border-l-zinc-500 shadow-inner"
              : "bg-zinc-50 border-zinc-200 border-l-[3px] border-l-zinc-700"
          }`}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider font-mono ${
                isDark ? "bg-zinc-900 text-zinc-300 border border-zinc-700/80" : "bg-zinc-200 text-zinc-800 border border-zinc-300"
              }`}>
                <MessageSquare className="w-2.5 h-2.5" />
                ABOUT GROUP
              </span>
            </div>
            <p className={`text-[12.5px] font-normal leading-relaxed ${isDark ? "text-zinc-200" : "text-zinc-800"}`}>
              Official Fall 2026 Sec 12 hub for CSE141 (Computer Fundamentals) with [YMI] Prof. Yusuf Mahbubul Islam PhD. Routine updates & discussions.
            </p>
          </div>

          {/* Bottom Button */}
          <div className="flex items-center gap-2">
            <button className="flex-1 py-2.5 rounded-2xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 shadow-sm flex items-center justify-center gap-2">
              <ExternalLink className="w-4 h-4" /> Join Community
            </button>
            <button className="p-2.5 rounded-2xl bg-slate-800/80 text-slate-300 border border-slate-700">
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>


        {/* ========================================================= */}
        {/* OPTION 3: Slate with Brand Blue Accent */}
        {/* ========================================================= */}
        <div className={`p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 shadow-xl ${
          isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        }`}>
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-blue-950 text-blue-300 border border-blue-800">
              Option 3: Slate + Brand Blue Accent
            </span>
            <span className="text-xs font-bold text-slate-400">NoteLagbe Signature</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="px-2.5 py-1 rounded-xl bg-slate-950 text-white font-mono text-[14px] font-black border border-slate-800">
                <span>CSE141</span><span className="text-cyan-400">.12</span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">CSE</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-950 text-blue-400 border border-blue-900">Fall 2026</span>
            </div>
            <div className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-800/80 text-slate-300 border border-slate-700 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" /> Community
            </div>
          </div>

          <h3 className="text-sm font-black truncate">Computer Fundamentals</h3>

          <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDark ? "border-slate-800 text-slate-300" : "border-slate-100 text-slate-700"}`}>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-900/60 text-blue-300 font-bold flex items-center justify-center text-xs ring-1 ring-blue-500/30">
                YMI
              </div>
              <div>
                <div className="font-bold">[YMI] Prof. Yusuf Mahbubul Islam PhD</div>
                <div className="text-[10px] text-slate-400">vc@seu.edu.bd</div>
              </div>
            </div>
            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-slate-800/60">👥 1</span>
          </div>

          {/* Description Box 3: Slate with Blue Accent */}
          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark
              ? "bg-slate-950/70 border-slate-800 border-l-[3px] border-l-blue-500"
              : "bg-slate-50 border-slate-200 border-l-[3px] border-l-blue-600"
          }`}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider font-mono ${
                isDark ? "bg-blue-950/80 text-blue-300 border border-blue-800/70" : "bg-blue-100 text-blue-800 border border-blue-300/60"
              }`}>
                <MessageSquare className="w-2.5 h-2.5" />
                ABOUT GROUP
              </span>
            </div>
            <p className={`text-[12.5px] font-medium leading-relaxed ${isDark ? "text-slate-200" : "text-slate-800"}`}>
              Official Fall 2026 Sec 12 hub for CSE141 (Computer Fundamentals) with [YMI] Prof. Yusuf Mahbubul Islam PhD. Routine updates & discussions.
            </p>
          </div>

          {/* Bottom Button */}
          <div className="flex items-center gap-2">
            <button className="flex-1 py-2.5 rounded-2xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 shadow-sm flex items-center justify-center gap-2">
              <ExternalLink className="w-4 h-4" /> Join Community
            </button>
            <button className="p-2.5 rounded-2xl bg-slate-800/80 text-slate-300 border border-slate-700">
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>


        {/* ========================================================= */}
        {/* OPTION 4: Classic Quoted Editorial Memo */}
        {/* ========================================================= */}
        <div className={`p-6 rounded-3xl border transition-all flex flex-col justify-between space-y-4 shadow-xl ${
          isDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
        }`}>
          <div className="flex items-center justify-between">
            <span className="px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-slate-800 text-slate-300 border border-slate-700">
              Option 4: Quoted Editorial Memo
            </span>
            <span className="text-xs font-bold text-slate-400">Original First Version</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="px-2.5 py-1 rounded-xl bg-slate-950 text-white font-mono text-[14px] font-black border border-slate-800">
                <span>CSE141</span><span className="text-cyan-400">.12</span>
              </div>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">CSE</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-950 text-blue-400 border border-blue-900">Fall 2026</span>
            </div>
            <div className="px-2.5 py-1 rounded-xl text-[11px] font-bold bg-slate-800/80 text-slate-300 border border-slate-700 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" /> Community
            </div>
          </div>

          <h3 className="text-sm font-black truncate">Computer Fundamentals</h3>

          <div className={`pt-2 border-t flex items-center justify-between text-xs ${isDark ? "border-slate-800 text-slate-300" : "border-slate-100 text-slate-700"}`}>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-900/60 text-blue-300 font-bold flex items-center justify-center text-xs ring-1 ring-blue-500/30">
                YMI
              </div>
              <div>
                <div className="font-bold">[YMI] Prof. Yusuf Mahbubul Islam PhD</div>
                <div className="text-[10px] text-slate-400">vc@seu.edu.bd</div>
              </div>
            </div>
            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-slate-800/60">👥 1</span>
          </div>

          {/* Description Box 4: Quoted Memo */}
          <div className={`p-3.5 rounded-2xl border transition-all ${
            isDark
              ? "bg-slate-950/50 border-slate-800/80"
              : "bg-slate-50 border-slate-200"
          }`}>
            <p className={`text-[12px] italic font-medium leading-relaxed select-text ${isDark ? "text-slate-300" : "text-slate-700"}`}>
              &ldquo;Official Fall 2026 Sec 12 hub for CSE141 (Computer Fundamentals) with [YMI] Prof. Yusuf Mahbubul Islam PhD. Routine updates & discussions.&rdquo;
            </p>
          </div>

          {/* Bottom Button */}
          <div className="flex items-center gap-2">
            <button className="flex-1 py-2.5 rounded-2xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 shadow-sm flex items-center justify-center gap-2">
              <ExternalLink className="w-4 h-4" /> Join Community
            </button>
            <button className="p-2.5 rounded-2xl bg-slate-800/80 text-slate-300 border border-slate-700">
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
