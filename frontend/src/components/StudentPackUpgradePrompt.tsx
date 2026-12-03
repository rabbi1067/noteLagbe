"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Pause, Sparkles, Zap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export interface StudentPackUpgradePromptProps {
  courseCode: string;
  language?: "en" | "bn";
  compact?: boolean;
  onNavigate?: () => void;
}

/**
 * Clean, distraction-free Student Plan CTA displayed when a student or guest
 * lacks active premium course quota, routing to /pricing with course context.
 */
export default function StudentPackUpgradePrompt({
  courseCode,
  language = "en",
  compact = false,
  onNavigate,
}: StudentPackUpgradePromptProps) {
  const { user, isAuthenticated } = useAuth();

  const isBn = language === "bn";
  const isPaused = Boolean(isAuthenticated && user?.subscriptionPaused);
  const isQuotaExhausted = Boolean(
    isAuthenticated &&
      user &&
      !user.subscriptionPaused &&
      !user.unlimited &&
      (user.maxCoursesAllowed ?? 0) > 0 &&
      (user.remainingCoursesCount ?? 0) <= 0
  );

  const pricingHref = courseCode
    ? `/pricing?course=${encodeURIComponent(courseCode)}`
    : "/pricing";

  const statusPill = isPaused ? (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-400/30">
      <Pause className="w-3 h-3" />
      <span>{isBn ? "প্ল্যান পজ রয়েছে" : "Plan Paused"}</span>
    </div>
  ) : isQuotaExhausted ? (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-400/30">
      <Zap className="w-3 h-3" />
      <span>
        {isBn
          ? `কোটা শেষ (${user?.usedCoursesCount}/${user?.maxCoursesAllowed})`
          : `Quota Used (${user?.usedCoursesCount}/${user?.maxCoursesAllowed})`}
      </span>
    </div>
  ) : null;

  const headingText = isPaused
    ? isBn
      ? "প্ল্যান পুনরায় চালু করুন"
      : "Reactivate Your Student Plan"
    : isQuotaExhausted
    ? isBn
      ? `${courseCode || "কোর্স"} আনলক করতে প্ল্যান আপগ্রেড করুন`
      : `Upgrade Plan to Unlock ${courseCode || "Course"}`
    : isBn
    ? `${courseCode || "এই কোর্সের"} সম্পূর্ণ অ্যাক্সেস আনলক করুন`
    : `Unlock Full Access for ${courseCode || "This Course"}`;

  if (compact) {
    return (
      <div className="w-full space-y-2">
        {statusPill && <div className="flex justify-center">{statusPill}</div>}
        <Link
          href={pricingHref}
          prefetch={false}
          onClick={() => onNavigate?.()}
          data-testid="upgrade-to-pricing-cta"
          className="w-full py-3 px-4 rounded-2xl text-xs font-black text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 shadow-lg shadow-blue-600/25 transition-all duration-200 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            {isBn ? "স্টুডেন্ট প্ল্যান বেছে নিন ও আনলক করুন" : "Choose Student Plan & Unlock"}
          </span>
          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full rounded-2xl border border-blue-500/30 bg-gradient-to-br from-slate-900/95 via-[#0f1a33]/95 to-indigo-950/90 text-white shadow-xl shadow-blue-950/30 backdrop-blur-xl p-4 space-y-3 text-left">
      {statusPill}
      <h4 className="text-xs sm:text-[13px] font-bold text-slate-100 leading-snug">
        {headingText}
      </h4>
      <Link
        href={pricingHref}
        prefetch={false}
        onClick={() => onNavigate?.()}
        data-testid="upgrade-to-pricing-cta"
        className="w-full py-2.5 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 shadow-lg shadow-blue-600/30 transition-all duration-200 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>
          {isBn ? "স্টুডেন্ট প্ল্যান বেছে নিন ও আনলক করুন" : "Choose Student Plan & Unlock"}
        </span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      </Link>
    </div>
  );
}
