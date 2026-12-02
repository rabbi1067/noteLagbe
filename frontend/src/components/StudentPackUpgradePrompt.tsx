"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Crown, Flame, Sparkles, Zap, Pause } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

interface StudentPackPrices {
  p1: number;
  p2: number;
  p3: number;
  campaignActive: boolean;
}

const DEFAULT_PRICES: StudentPackPrices = {
  p1: 99,
  p2: 149,
  p3: 499,
  campaignActive: false,
};

let cachedPrices: { data: StudentPackPrices; fetchedAt: number } | null = null;

export interface StudentPackUpgradePromptProps {
  courseCode: string;
  language?: "en" | "bn";
  compact?: boolean;
  onNavigate?: () => void;
}

/**
 * Conversion-focused Student Pack upgrade prompt displayed when a student or guest
 * lacks active premium course quota, linking smoothly into /pricing with course & plan context.
 */
export default function StudentPackUpgradePrompt({
  courseCode,
  language = "en",
  compact = false,
  onNavigate,
}: StudentPackUpgradePromptProps) {
  const { user, isAuthenticated } = useAuth();
  const [prices, setPrices] = useState<StudentPackPrices>(() =>
    cachedPrices && Date.now() - cachedPrices.fetchedAt < 60000 ? cachedPrices.data : DEFAULT_PRICES
  );

  useEffect(() => {
    if (cachedPrices && Date.now() - cachedPrices.fetchedAt < 60000) {
      return;
    }
    let active = true;
    api.pricing
      .getOverview()
      .then((res) => {
        if (!active || !res?.plans) return;
        const findPrice = (key: string, fallback: number) => {
          const item = res.plans.find((p: any) => p.planType === key);
          return typeof item?.currentPrice === "number" ? item.currentPrice : fallback;
        };
        const next: StudentPackPrices = {
          p1: findPrice("SEMESTER_1", 99),
          p2: findPrice("SEMESTER_2", 149),
          p3: findPrice("YEAR_1_UNLIMITED", 499),
          campaignActive: Boolean(res.campaignActive),
        };
        cachedPrices = { data: next, fetchedAt: Date.now() };
        setPrices(next);
      })
      .catch(() => {
        // Keep fast default fallback prices on network error
      });
    return () => {
      active = false;
    };
  }, []);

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

  const encodedCourse = encodeURIComponent(courseCode || "");
  const buildPricingHref = (planKey?: "SEMESTER_1" | "SEMESTER_2" | "YEAR_1_UNLIMITED") => {
    const params = new URLSearchParams();
    if (courseCode) params.set("course", courseCode);
    if (planKey) params.set("plan", planKey);
    const qs = params.toString();
    return qs ? `/pricing?${qs}` : "/pricing";
  };

  const quickPlans: Array<{
    key: "SEMESTER_1" | "SEMESTER_2" | "YEAR_1_UNLIMITED";
    nameEn: string;
    nameBn: string;
    price: number;
    quotaEn: string;
    quotaBn: string;
    highlight?: boolean;
    vip?: boolean;
  }> = [
    {
      key: "SEMESTER_1",
      nameEn: "1-Sem",
      nameBn: "১-সেমিস্টার",
      price: prices.p1,
      quotaEn: "6 Courses • 3 Mo",
      quotaBn: "৬ কোর্স • ৩ মাস",
    },
    {
      key: "SEMESTER_2",
      nameEn: "2-Sem",
      nameBn: "২-সেমিস্টার",
      price: prices.p2,
      quotaEn: "12 Courses • 6 Mo",
      quotaBn: "১২ কোর্স • ৬ মাস",
      highlight: true,
    },
    {
      key: "YEAR_1_UNLIMITED",
      nameEn: "1-Year VIP",
      nameBn: "১-বছর VIP",
      price: prices.p3,
      quotaEn: "Unlimited • 1 Yr",
      quotaBn: "আনলিমিটেড • ১ বছর",
      vip: true,
    },
  ];

  return (
    <div
      className={`w-full rounded-2xl border border-blue-500/35 bg-gradient-to-br from-slate-900/95 via-[#0f1a33]/95 to-indigo-950/90 text-white shadow-xl shadow-blue-950/30 backdrop-blur-xl text-left ${
        compact ? "p-3.5 space-y-2.5" : "p-4 space-y-3"
      }`}
    >
      {/* Top Status & Context Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
            {isPaused ? (
              <>
                <Pause className="w-3 h-3 text-amber-400" />
                <span>{isBn ? "প্ল্যান পজ রয়েছে" : "Plan Paused"}</span>
              </>
            ) : isQuotaExhausted ? (
              <>
                <Zap className="w-3 h-3 text-amber-400" />
                <span>
                  {isBn
                    ? `কোটা শেষ (${user?.usedCoursesCount}/${user?.maxCoursesAllowed})`
                    : `Quota Used (${user?.usedCoursesCount}/${user?.maxCoursesAllowed})`}
                </span>
              </>
            ) : prices.campaignActive ? (
              <>
                <Flame className="w-3 h-3 text-amber-400" />
                <span>{isBn ? `অফার • ৳${prices.p1} থেকে শুরু` : `Flash Offer • From ৳${prices.p1}`}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3 h-3 text-cyan-300" />
                <span>{isBn ? `স্টুডেন্ট প্যাক • ৳${prices.p1} থেকে` : `Student Pack • From ৳${prices.p1}`}</span>
              </>
            )}
          </div>

          <h4 className="text-xs sm:text-[13px] font-black text-white leading-snug pt-0.5">
            {isPaused
              ? isBn
                ? "পুনরায় অ্যাক্সেস চালু বা প্ল্যান আপগ্রেড করুন"
                : "Reactivate or Upgrade Your Student Plan"
              : isQuotaExhausted
              ? isBn
                ? `${courseCode || "কোর্স"} আনলক করতে আরও কোর্স কোটা নিন`
                : `Top Up Quota to Unlock ${courseCode || "This Course"}`
              : isBn
              ? `${courseCode || "এই কোর্সের"} সব ফ্যাকাল্টি নোট আনলক করুন`
              : `Unlock All Faculty Notes for ${courseCode || "This Course"}`}
          </h4>
        </div>
      </div>

      {/* Interactive 3-Tier Student Pack Selector Chips */}
      <div className="grid grid-cols-3 gap-1.5">
        {quickPlans.map((plan) => (
          <Link
            key={plan.key}
            href={buildPricingHref(plan.key)}
            prefetch={false}
            onClick={() => onNavigate?.()}
            data-testid={`upgrade-plan-chip-${plan.key}`}
            className={`relative rounded-xl p-2 border text-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer flex flex-col justify-between ${
              plan.highlight
                ? "bg-blue-600/25 border-blue-400/70 ring-1 ring-blue-400/40 hover:bg-blue-600/35"
                : plan.vip
                ? "bg-purple-600/15 border-purple-400/40 hover:bg-purple-600/25"
                : "bg-white/5 border-white/15 hover:bg-white/10 hover:border-blue-400/40"
            }`}
          >
            {plan.highlight && (
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 text-[8px] font-black uppercase tracking-wider text-white whitespace-nowrap shadow-xs">
                {isBn ? "জনপ্রিয়" : "Popular"}
              </span>
            )}
            {plan.vip && (
              <span className="inline-flex items-center justify-center gap-0.5 text-[8px] font-black text-purple-300 uppercase">
                <Crown className="w-2.5 h-2.5" />
                VIP
              </span>
            )}
            {!plan.vip && (
              <span className="text-[10px] font-bold text-slate-300 leading-tight">
                {isBn ? plan.nameBn : plan.nameEn}
              </span>
            )}
            <div className="text-sm sm:text-base font-black text-white leading-tight my-0.5">
              ৳{plan.price}
            </div>
            <span className="text-[9px] font-semibold text-blue-200/90 leading-tight">
              {isBn ? plan.quotaBn : plan.quotaEn}
            </span>
          </Link>
        ))}
      </div>

      {/* Primary Gradient CTA -> Navigates to /pricing to choose & buy */}
      <Link
        href={encodedCourse ? buildPricingHref() : "/pricing"}
        prefetch={false}
        onClick={() => onNavigate?.()}
        data-testid="upgrade-to-pricing-cta"
        className="w-full py-2.5 px-4 rounded-xl text-xs font-black text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:via-indigo-500 hover:to-violet-500 shadow-lg shadow-blue-600/30 transition-all duration-200 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
        <span>
          {isBn
            ? "স্টুডেন্ট প্ল্যান চুজ করুন ও কিনুন"
            : "Choose Student Plan & Unlock"}
        </span>
        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      </Link>

      <p className="text-[10px] text-slate-300/80 text-center leading-tight">
        {isBn
          ? "bKash / Nagad পেমেন্ট • ১ কোটায় কোর্সের সব ফ্যাকাল্টির নোট, সিটি ও প্রশ্ন আনলক"
          : "Instant bKash / Nagad checkout • Unlocks all faculty notes, CTs & exam papers"}
      </p>
    </div>
  );
}
