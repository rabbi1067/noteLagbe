"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, ArrowRight, X, Clock } from "lucide-react";
import { api } from "@/lib/api";
import { useDataSync } from "@/lib/sync";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

interface GlobalCampaignBannerProps {
  onVisibilityChange?: (visible: boolean) => void;
}

export default function GlobalCampaignBanner({ onVisibilityChange }: GlobalCampaignBannerProps = {}) {
  const pathname = usePathname();
  const { language } = useLanguage();
  const { user } = useAuth();
  const [campaign, setCampaign] = useState<any | null>(null);
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const fetchCampaign = useCallback(async () => {
    // Never fetch marketing campaign on admin routes
    if (pathname?.startsWith("/admin")) {
      setCampaign(null);
      return;
    }
    try {
      const data = await api.pricing.getCampaign();
      if (data?.campaignActive) {
        setCampaign(data);
      } else {
        setCampaign(null);
      }
    } catch {
      // Non-blocking silent fallback
      setCampaign(null);
    }
  }, [pathname]);

  useEffect(() => {
    if (pathname?.startsWith("/admin")) {
      setCampaign(null);
      return;
    }
    let active = true;
    api.bootstrap
      .getShell()
      .then((boot) => {
        if (!active) return;
        const data = boot?.activeCampaign;
        if (data?.campaignActive) {
          setCampaign(data);
        } else {
          setCampaign(null);
        }
      })
      .catch(() => {
        if (active) void fetchCampaign();
      });
    return () => {
      active = false;
    };
  }, [pathname, fetchCampaign]);

  // Live Sync listener strictly for pricing campaign mutations (avoids re-fetching on unrelated events or focus)
  useDataSync((payload) => {
    if (payload?.entity && !["pricing_campaign", "campaign", "payment", "all"].includes(payload.entity)) {
      return;
    }
    fetchCampaign();
  });

  // Real-time ticking countdown with multi-tier time resolution
  useEffect(() => {
    if (!campaign?.campaignActive) {
      setTimeLeft(null);
      return;
    }

    const calculateTime = () => {
      let diff = 0;
      if (campaign.expiresAt) {
        // Robust ISO date parsing supporting local and UTC formats
        const target = new Date(campaign.expiresAt).getTime();
        diff = target - Date.now();
      }
      // If date parsing yielded invalid or non-positive diff, fallback to server remainingSeconds
      if (isNaN(diff) || diff <= 0) {
        if (typeof campaign.remainingSeconds === "number" && campaign.remainingSeconds > 0) {
          diff = campaign.remainingSeconds * 1000;
        }
      }

      if (isNaN(diff) || diff <= 0) {
        setTimeLeft(null);
        setCampaign(null);
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [campaign?.campaignActive, campaign?.expiresAt, campaign?.remainingSeconds]);

  // DO NOT show promotional campaign banner on administrative console routes (/admin),
  // and do NOT show to administrators/staff who already have permanent unrestricted access.
  const isHidden = Boolean(
    pathname?.startsWith("/admin") ||
    user?.role === "ROLE_ADMIN" ||
    user?.role === "ROLE_SUPER_ADMIN" ||
    dismissed ||
    !campaign ||
    !campaign.campaignActive
  );

  useEffect(() => {
    onVisibilityChange?.(!isHidden);
    return () => {
      onVisibilityChange?.(false);
    };
  }, [isHidden, onVisibilityChange]);

  if (isHidden) {
    return null;
  }

  const formatUnit = (n: number) => String(n).padStart(2, "0");

  return (
    <div className="relative z-40 bg-gradient-to-r from-amber-600 via-rose-600 to-purple-700 text-white shadow-md border-b border-white/15 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-4">
        
        {/* Left: Campaign Tag & Title */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <span className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-black/25 shrink-0 shadow-inner">
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 animate-pulse" />
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2 truncate">
            <span className="font-black text-amber-200 uppercase tracking-wider text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.5 rounded bg-black/30 border border-amber-300/30 shrink-0">
              {campaign.badgeText || (language === "bn" ? "স্পেশাল অফার" : "Flash Offer")}
            </span>
            <span className="font-extrabold truncate text-white text-[11px] sm:text-xs md:text-[13px]">
              {campaign.campaignName || (language === "bn" ? "সীমিত সময়ের বিশেষ ডিসকাউন্ট চলছে!" : "Limited Time Flash Discount Active!")}
            </span>
          </div>
        </div>

        {/* Center / Desktop Countdown Timer */}
        {timeLeft && (
          <div className="hidden md:flex items-center gap-1.5 font-mono text-[11px] bg-black/35 px-2.5 py-1 rounded-xl border border-white/10 shrink-0 shadow-sm">
            <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="text-white/80 font-sans text-[10px] mr-1">
              {language === "bn" ? "শেষ হতে বাকি:" : "Ends in:"}
            </span>
            {timeLeft.days > 0 && (
              <>
                <span className="font-black text-amber-200">{formatUnit(timeLeft.days)}d</span>
                <span className="text-white/40">:</span>
              </>
            )}
            <span className="font-black text-amber-200">{formatUnit(timeLeft.hours)}h</span>
            <span className="text-white/40">:</span>
            <span className="font-black text-amber-200">{formatUnit(timeLeft.minutes)}m</span>
            <span className="text-white/40">:</span>
            <span className="font-black text-rose-300 animate-pulse">{formatUnit(timeLeft.seconds)}s</span>
          </div>
        )}

        {/* Center / Mobile Compact Timer (Visible on < md) */}
        {timeLeft && (
          <div className="flex md:hidden items-center gap-1 font-mono text-[10px] bg-black/35 px-1.5 sm:px-2 py-0.5 rounded-lg border border-white/10 shrink-0 shadow-xs">
            <Clock className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="font-black text-amber-200">
              {timeLeft.days > 0 ? `${timeLeft.days}d ` : ""}
              {formatUnit(timeLeft.hours)}:{formatUnit(timeLeft.minutes)}:{formatUnit(timeLeft.seconds)}
            </span>
          </div>
        )}

        {/* Right: CTA & Dismiss */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {pathname !== "/pricing" && (
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-xl font-black text-[10px] sm:text-[11px] bg-white text-slate-900 hover:bg-amber-100 hover:scale-105 active:scale-95 shadow-md transition-all shrink-0 cursor-pointer"
            >
              <span>{language === "bn" ? "অফার নিন" : "Claim Offer"}</span>
              <ArrowRight className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-900" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss banner"
            className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-black/20 transition-all cursor-pointer shrink-0"
          >
            <X className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
}
