"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { Building2, Check, ChevronDown, Search, X, Sparkles } from "lucide-react";

export interface DeptStatCount {
  courses: number;
  teachers: number;
  resources: number;
}

interface SearchableDepartmentSelectProps {
  value: string;
  onChange: (dept: string) => void;
  departments: string[];
  statsMap?: Map<string, DeptStatCount>;
  totalCoursesCount?: number;
  totalTeachersCount?: number;
  totalResourcesCount?: number;
  includeAll?: boolean;
  allLabel?: string;
  mode?: "resources" | "catalog";
  compact?: boolean;
  variant?: "card" | "classic";
  accentColor?: "blue" | "emerald";
  language?: "en" | "bn";
}

const DEPT_FULL_NAMES: Record<string, string> = {
  CSE: "Computer Science & Engineering",
  EEE: "Electrical & Electronic Engineering",
  BBA: "Southeast Business School",
  ARC: "Architecture",
  ARCH: "Architecture",
  TEX: "Textile Engineering",
  PHR: "Pharmacy",
  LAW: "Law & Justice",
  ENG: "English",
  BNG: "Bangla",
  ECO: "Economics",
  ICT: "Information & Communication Tech",
  SWE: "Software Engineering",
};

export default function SearchableDepartmentSelect({
  value,
  onChange,
  departments,
  statsMap,
  totalCoursesCount = 0,
  totalTeachersCount = 0,
  totalResourcesCount = 0,
  includeAll = true,
  allLabel,
  mode = "catalog",
  compact = false,
  variant = "card",
  accentColor = "blue",
  language = "en",
}: SearchableDepartmentSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isBn = language === "bn";
  const isBlue = accentColor === "blue";

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery("");
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, []);

  useEffect(() => {
    if (isOpen && departments.length > 5) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 40);
      return () => clearTimeout(id);
    }
  }, [isOpen, departments.length]);

  const sortedAndFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = departments.filter((dept) => {
      if (!q) return true;
      const full = (DEPT_FULL_NAMES[dept.toUpperCase()] || "").toLowerCase();
      return dept.toLowerCase().includes(q) || full.includes(q);
    });

    // Prioritize departments that actually have courses, teachers, or resources first
    const active: string[] = [];
    const empty: string[] = [];
    for (const dept of filtered) {
      const st = statsMap?.get(dept.toUpperCase());
      const hasActivity = st ? st.courses > 0 || st.teachers > 0 || st.resources > 0 : false;
      if (hasActivity) active.push(dept);
      else empty.push(dept);
    }
    return { active, empty, total: filtered.length };
  }, [departments, query, statsMap]);

  const selectedStats = value !== "ALL" ? statsMap?.get(value.toUpperCase()) : undefined;

  const getSummaryText = (deptCode: string, st?: DeptStatCount) => {
    if (deptCode === "ALL") {
      if (mode === "resources") {
        return `${totalResourcesCount} ${isBn ? "টি" : "materials"}`;
      }
      return `${totalCoursesCount} ${isBn ? "কোর্স" : "Courses"} • ${totalTeachersCount} ${isBn ? "শিক্ষক" : "Faculty"}`;
    }
    const c = st?.courses ?? 0;
    const t = st?.teachers ?? 0;
    const r = st?.resources ?? 0;
    if (mode === "resources") {
      return `${r} ${isBn ? "টি ফাইল" : r === 1 ? "material" : "materials"}`;
    }
    return `${c} ${isBn ? "কোর্স" : "courses"} • ${t} ${isBn ? "শিক্ষক" : "faculty"}`;
  };

  const resolvedAllLabel = allLabel || (isBn ? "সকল ডিপার্টমেন্ট" : "All Departments");
  const isClassic = variant === "classic";
  const triggerPrimary = isClassic
    ? value === "ALL"
      ? `${resolvedAllLabel} (${totalCoursesCount} ${isBn ? "কোর্স" : "Courses"}, ${totalTeachersCount} ${isBn ? "শিক্ষক" : "Faculty"})`
      : `${value} Department (${selectedStats?.courses ?? 0} ${isBn ? "কোর্স" : "courses"}, ${selectedStats?.teachers ?? 0} ${isBn ? "শিক্ষক" : "faculty"})`
    : value === "ALL"
    ? resolvedAllLabel
    : `${value} Department`;
  const triggerSecondary = getSummaryText(value, selectedStats);

  return (
    <div ref={containerRef} className="relative w-full">
      {isClassic ? (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`w-full h-[38px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border text-left transition-all flex items-center justify-between gap-2 cursor-pointer text-xs font-semibold ${
            isOpen
              ? isBlue
                ? "border-blue-500 ring-2 ring-blue-500/20 text-slate-900 dark:text-white"
                : "border-emerald-500 ring-2 ring-emerald-500/20 text-slate-900 dark:text-white"
              : "border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <span className="truncate min-w-0 flex-1">{triggerPrimary}</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
              isOpen ? (isBlue ? "rotate-180 text-blue-500" : "rotate-180 text-emerald-500") : ""
            }`}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`w-full ${
            compact ? "px-3 py-2 sm:py-2.5 rounded-2xl" : "px-3.5 py-2.5 rounded-xl"
          } text-left transition-all flex items-center justify-between gap-2 cursor-pointer border ${
            isOpen
              ? isBlue
                ? "border-blue-500 ring-2 ring-blue-500/20 bg-white dark:bg-slate-900 shadow-sm"
                : "border-emerald-500 ring-2 ring-emerald-500/20 bg-white dark:bg-slate-900 shadow-sm"
              : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div
              className={`${
                compact ? "w-6 h-6 rounded-lg" : "w-7 h-7 rounded-lg"
              } flex items-center justify-center shrink-0 ${
                value !== "ALL"
                  ? isBlue
                    ? "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
            </div>

            <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {triggerPrimary}
              </span>
              {!compact && (
                <span className="hidden xs:inline-block sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 font-mono">
                  {triggerSecondary}
                </span>
              )}
            </div>
          </div>

          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
              isOpen ? (isBlue ? "rotate-180 text-blue-500" : "rotate-180 text-emerald-500") : ""
            }`}
          />
        </button>
      )}

      {isOpen && isClassic && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 p-1.5 rounded-xl bg-white dark:bg-[#0b1324] border border-slate-200 dark:border-slate-700/90 shadow-2xl animate-in fade-in zoom-in-95 duration-150 w-full">
          <div className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar">
            {includeAll && (
              <button
                type="button"
                onClick={() => {
                  onChange("ALL");
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-lg text-left text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  value === "ALL"
                    ? "bg-blue-600 text-white font-bold"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-medium"
                }`}
              >
                <span className="truncate min-w-0">
                  {resolvedAllLabel} ({totalCoursesCount} {isBn ? "কোর্স" : "Courses"}, {totalTeachersCount} {isBn ? "শিক্ষক" : "Faculty"})
                </span>
                {value === "ALL" && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
              </button>
            )}

            {departments.map((dept) => {
              const st = statsMap?.get(dept.toUpperCase());
              const isSelected = value.toUpperCase() === dept.toUpperCase();
              const countC = st?.courses ?? 0;
              const countT = st?.teachers ?? 0;
              return (
                <button
                  key={dept}
                  type="button"
                  onClick={() => {
                    onChange(dept);
                    setIsOpen(false);
                  }}
                  className={`w-full px-3 py-2 rounded-lg text-left text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white font-bold"
                      : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-medium"
                  }`}
                >
                  <span className="truncate min-w-0">
                    {dept} Department ({countC} {isBn ? "কোর্স" : "courses"}, {countT} {isBn ? "শিক্ষক" : "faculty"})
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isOpen && !isClassic && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 p-2 rounded-2xl bg-white dark:bg-[#0b1324] border border-slate-200 dark:border-slate-700/90 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 space-y-2 w-full">
          {departments.length > 5 && (
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 absolute left-3 text-slate-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isBn ? "ডিপার্টমেন্ট খুঁজুন (যেমন CSE)..." : "Search department (e.g. CSE, EEE)..."}
                className="w-full pl-8 pr-7 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-500 font-medium"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          <div className="max-h-64 overflow-y-auto space-y-1 p-0.5 custom-scrollbar">
            {includeAll && (!query.trim() || "all departments".includes(query.trim().toLowerCase())) && (
              <button
                type="button"
                onClick={() => {
                  onChange("ALL");
                  setIsOpen(false);
                  setQuery("");
                }}
                className={`w-full px-2.5 py-2 rounded-xl text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  value === "ALL"
                    ? isBlue
                      ? "bg-blue-500/15 text-blue-700 dark:text-blue-200 ring-1 ring-blue-500/40 font-bold"
                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 ring-1 ring-emerald-500/40 font-bold"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-semibold"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-xs block truncate">{resolvedAllLabel}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block">
                      {getSummaryText("ALL")}
                    </span>
                  </div>
                </div>
                {value === "ALL" && (
                  <div className={`w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0 ${isBlue ? "bg-blue-600" : "bg-emerald-600"}`}>
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                )}
              </button>
            )}

            {sortedAndFiltered.active.length > 0 && (
              <div className="pt-1 space-y-1">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {isBn ? "সক্রিয় ডিপার্টমেন্ট" : "Active Departments"}
                </div>
                {sortedAndFiltered.active.map((dept) => {
                  const st = statsMap?.get(dept.toUpperCase());
                  const isSelected = value.toUpperCase() === dept.toUpperCase();
                  return (
                    <button
                      key={dept}
                      type="button"
                      onClick={() => {
                        onChange(dept);
                        setIsOpen(false);
                        setQuery("");
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-left transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? isBlue
                            ? "bg-blue-500/15 text-blue-700 dark:text-blue-200 ring-1 ring-blue-500/40 font-bold"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 ring-1 ring-emerald-500/40 font-bold"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200 font-semibold"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span className="px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
                          {dept}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs block truncate text-slate-900 dark:text-white">
                            {DEPT_FULL_NAMES[dept.toUpperCase()] || `${dept} Department`}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono block">
                            {getSummaryText(dept, st)}
                          </span>
                        </div>
                      </div>
                      {isSelected && (
                        <div className={`w-4 h-4 rounded-full text-white flex items-center justify-center shrink-0 ${isBlue ? "bg-blue-600" : "bg-emerald-600"}`}>
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {sortedAndFiltered.empty.length > 0 && (
              <div className="pt-1.5 space-y-1">
                <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {isBn ? "অন্যান্য নিবন্ধিত ডিপার্টমেন্ট" : "Other Departments"}
                </div>
                <div className="grid grid-cols-2 gap-1 px-0.5">
                  {sortedAndFiltered.empty.map((dept) => {
                    const isSelected = value.toUpperCase() === dept.toUpperCase();
                    const st = statsMap?.get(dept.toUpperCase());
                    return (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => {
                          onChange(dept);
                          setIsOpen(false);
                          setQuery("");
                        }}
                        className={`px-2.5 py-2 rounded-xl text-left transition-all flex items-center justify-between gap-1.5 cursor-pointer ${
                          isSelected
                            ? isBlue
                              ? "bg-blue-500/15 text-blue-700 dark:text-blue-200 ring-1 ring-blue-500/40 font-bold"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 ring-1 ring-emerald-500/40 font-bold"
                            : "bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 font-semibold"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="text-[11px] font-mono font-bold block truncate">{dept}</span>
                          <span className="text-[9px] text-slate-400 block truncate">
                            {mode === "resources" ? `${st?.resources ?? 0} files` : `${st?.courses ?? 0} courses`}
                          </span>
                        </div>
                        {isSelected && (
                          <Check className={`w-3.5 h-3.5 shrink-0 ${isBlue ? "text-blue-500" : "text-emerald-500"}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {sortedAndFiltered.total === 0 && (
              <div className="p-4 text-center text-xs text-slate-400">
                No department matching &quot;{query}&quot;
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
