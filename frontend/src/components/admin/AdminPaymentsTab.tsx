"use client";

import React, { useState } from "react";
import {
  Lock,
  CreditCard,
  Flame,
  Crown,
  Clock,
  CheckCircle2,
  Award,
  Search,
  X,
  RefreshCw,
  Plus,
  Tag,
  Ban,
  Pause,
  Play,
  FileText,
  Calendar,
  Percent,
  RotateCcw,
  Pencil,
  Trash2,
  Phone,
  Hash,
  BookOpen,
  Loader2,
  ExternalLink,
  Check,
  History,
  ShieldAlert,
} from "lucide-react";
import { formatDhakaDate } from "@/lib/dateTime";
import TablePagination from "@/components/admin/AdminTablePagination";

interface AdminPaymentsTabProps {
  isSuperAdmin: boolean;
  language: string;
  setActiveTab: React.Dispatch<React.SetStateAction<any>>;
  openCreateCampaignModal: () => void;
  openEditCampaignModal: (camp: any) => void;
  handleToggleCampaign: (camp: any) => void;
  handleDeleteCampaign: (camp: any) => void;
  handleQuickReactivate: (camp: any, days?: number) => void;
  loadPricingCampaigns: () => void;
  loadingCampaigns: boolean;
  pricingCampaigns: any[];
  paginatedCampaigns: any[];
  filteredCampaigns: any[];
  pendingPaymentsCount: number;
  approvedPaymentsCount: number;
  rejectedPaymentsCount: number;
  totalApprovedRevenue: number;
  payments: any[];
  activeSubscribers: any[];
  inactiveSubscribers: any[];
  filteredSubscribers: any[];
  paginatedSubscribers: any[];
  filteredInactiveSubscribers: any[];
  paginatedInactiveSubscribers: any[];
  paymentStatusFilter: "PENDING" | "APPROVED" | "REJECTED" | "ALL" | "SUBSCRIBERS" | "INACTIVE_SUBSCRIBERS" | "CAMPAIGNS";
  setPaymentStatusFilter: React.Dispatch<React.SetStateAction<"PENDING" | "APPROVED" | "REJECTED" | "ALL" | "SUBSCRIBERS" | "INACTIVE_SUBSCRIBERS" | "CAMPAIGNS">>;
  paymentPage: number;
  setPaymentPage: React.Dispatch<React.SetStateAction<number>>;
  totalPaymentPages: number;
  PAYMENT_PAGE_SIZE: number;
  paymentSearch: string;
  setPaymentSearch: React.Dispatch<React.SetStateAction<string>>;
  filteredPayments: any[];
  paginatedPayments: any[];
  renderNowMs: number;
  format12HourDateTime: (val?: string | null) => string;
  handleToggleSubscriptionPause: (subId: number, paused: boolean) => void;
  pausingSubId: number | null;
  processingQueueKeys: Record<string, boolean>;
  handleOpenPaymentApproveModal: (p: any) => void;
  handleOpenRejectPaymentModal: (p: any) => void;
  handleDeletePayment: (paymentId: number) => Promise<void>;
  handleDeleteSubscription: (subId: number) => Promise<void>;
}

export default function AdminPaymentsTab({
  isSuperAdmin,
  language,
  setActiveTab,
  openCreateCampaignModal,
  openEditCampaignModal,
  handleToggleCampaign,
  handleDeleteCampaign,
  handleQuickReactivate,
  loadPricingCampaigns,
  loadingCampaigns,
  pricingCampaigns,
  paginatedCampaigns,
  filteredCampaigns,
  pendingPaymentsCount,
  approvedPaymentsCount,
  rejectedPaymentsCount,
  totalApprovedRevenue,
  payments,
  activeSubscribers,
  inactiveSubscribers,
  filteredSubscribers,
  paginatedSubscribers,
  filteredInactiveSubscribers,
  paginatedInactiveSubscribers,
  paymentStatusFilter,
  setPaymentStatusFilter,
  paymentPage,
  setPaymentPage,
  totalPaymentPages,
  PAYMENT_PAGE_SIZE,
  paymentSearch,
  setPaymentSearch,
  filteredPayments,
  paginatedPayments,
  renderNowMs,
  format12HourDateTime,
  handleToggleSubscriptionPause,
  pausingSubId,
  processingQueueKeys,
  handleOpenPaymentApproveModal,
  handleOpenRejectPaymentModal,
  handleDeletePayment,
  handleDeleteSubscription,
}: AdminPaymentsTabProps) {
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: "payment" | "subscription";
    id: number;
    title: string;
    subtitle: string;
    badge: string;
  } | null>(null);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState("");
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

  const openTypedDeleteModal = (target: {
    kind: "payment" | "subscription";
    id: number;
    title: string;
    subtitle: string;
    badge: string;
  }) => {
    if (!isSuperAdmin) return;
    setDeleteTarget(target);
    setDeleteConfirmInput("");
  };

  const normalizedDeleteInput = deleteConfirmInput.trim();
  const isDeleteConfirmReady =
    normalizedDeleteInput.toUpperCase() === "DELETE" || normalizedDeleteInput === "ডিলিট";

  const handleConfirmTypedDelete = async () => {
    if (!isSuperAdmin || !deleteTarget || !isDeleteConfirmReady || isDeletingRecord) return;
    setIsDeletingRecord(true);
    try {
      if (deleteTarget.kind === "payment") {
        await handleDeletePayment(deleteTarget.id);
      } else {
        await handleDeleteSubscription(deleteTarget.id);
      }
      setDeleteTarget(null);
      setDeleteConfirmInput("");
    } catch {
      // Error toast displayed by parent handler
    } finally {
      setIsDeletingRecord(false);
    }
  };

  if (!isSuperAdmin) {
    return (
      <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="font-black text-base text-slate-900 dark:text-white">Super Admin Clearance Required</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Subscription Payments and financial ledger verifications are strictly restricted to Super Administrators.
        </p>
        <button
          onClick={() => setActiveTab("overview")}
          className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer"
        >
          Return to Executive Overview
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-blue-500" />
            <span>Student Subscription &amp; Payment Verification</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verify manual bKash/Nagad transactions, track verified revenue history, and manage active premium subscribers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateCampaignModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 hover:opacity-90 text-white font-black text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span>{language === "bn" ? "ফ্ল্যাশ ক্যাম্পেইন" : "Flash Campaigns"}</span>
          </button>
          <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
            {pendingPaymentsCount} Pending Action
          </span>
          <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
            {activeSubscribers.length} Active • {inactiveSubscribers.length} Inactive
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <Crown className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">Active Subscribers</p>
            <p className="text-lg font-black text-slate-900 dark:text-white">{activeSubscribers.length}</p>
            <p className="text-[10px] text-slate-500">{inactiveSubscribers.length} inactive / expired</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">Pending Requests</p>
            <p className="text-lg font-black text-amber-500">{pendingPaymentsCount}</p>
            <p className="text-[10px] text-slate-500">Requires verification</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">Approved Transactions</p>
            <p className="text-lg font-black text-emerald-500">{approvedPaymentsCount}</p>
            <p className="text-[10px] text-slate-500">Quota unlocked</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-slate-400">Verified Revenue</p>
            <p className="text-lg font-black text-purple-500">৳{totalApprovedRevenue.toLocaleString()}</p>
            <p className="text-[10px] text-slate-500">{rejectedPaymentsCount} rejected</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("PENDING");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "PENDING"
                ? "bg-amber-500 text-white shadow-sm shadow-amber-500/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Pending</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pendingPaymentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("APPROVED");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "APPROVED"
                ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Approved History</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{approvedPaymentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("REJECTED");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "REJECTED"
                ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>Declined</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{rejectedPaymentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("ALL");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "ALL"
                ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <span>All Requests</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{payments.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("SUBSCRIBERS");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "SUBSCRIBERS"
                ? "bg-purple-600 text-white shadow-sm shadow-purple-600/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            <span>{language === "bn" ? "অ্যাক্টিভ সাবস্ক্রাইবার" : "Active Subscribers"}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{activeSubscribers.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("INACTIVE_SUBSCRIBERS");
              setPaymentPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "INACTIVE_SUBSCRIBERS"
                ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <History className="w-3.5 h-3.5 text-rose-400" />
            <span>{language === "bn" ? "ইনঅ্যাক্টিভ / মেয়াদোত্তীর্ণ" : "Inactive / Expired"}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{inactiveSubscribers.length}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPaymentStatusFilter("CAMPAIGNS");
              setPaymentPage(1);
              loadPricingCampaigns();
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              paymentStatusFilter === "CAMPAIGNS"
                ? "bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 text-white shadow-sm shadow-amber-500/25"
                : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-amber-300 fill-current" />
            <span>{language === "bn" ? "ফ্ল্যাশ ক্যাম্পেইন স্টোরি" : "Flash Campaigns Story"}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pricingCampaigns.length}</span>
          </button>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={paymentSearch}
            onChange={(e) => {
              setPaymentSearch(e.target.value);
              setPaymentPage(1);
            }}
            placeholder={
              paymentStatusFilter === "CAMPAIGNS"
                ? language === "bn"
                  ? "ক্যাম্পেইনের নাম, ব্যাজ বা বিবরণ খুঁজুন..."
                  : "Search campaign title, badge text, note..."
                : paymentStatusFilter === "SUBSCRIBERS" || paymentStatusFilter === "INACTIVE_SUBSCRIBERS"
                ? language === "bn"
                  ? "সাবস্ক্রাইবারের নাম, ইমেইল, আইডি..."
                  : "Search subscriber name, email, ID..."
                : language === "bn"
                ? "শিক্ষার্থী, TrxID, ফোন, প্ল্যান..."
                : "Search student, TrxID, phone, plan..."
            }
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          {paymentSearch && (
            <button
              type="button"
              onClick={() => setPaymentSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {paymentStatusFilter === "CAMPAIGNS" ? (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-purple-500/10 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Flame className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{language === "bn" ? "ফ্ল্যাশ ডিসকাউন্ট ও অফার স্টোরি" : "Flash Discount Campaigns & Offer Story"}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 border border-amber-500/30">
                    {pricingCampaigns.filter((c) => {
                      if (!c.active) return false;
                      const now = renderNowMs > 0 ? renderNowMs : Date.now();
                      if (c.startsAt && new Date(c.startsAt).getTime() > now) return false;
                      if (c.expiresAt && new Date(c.expiresAt).getTime() <= now) return false;
                      return true;
                    }).length} {language === "bn" ? "সক্রিয় অফার" : "Live Active"}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === "bn"
                    ? "সব অতীত ও বর্তমান ক্যাম্পেইনের স্টোরি, শুরু/শেষের সময়, ডিসকাউন্ট এবং ১-ক্লিক রিঅ্যাক্টিভেশন।"
                    : "Track all past & live campaigns: start/expiry timeline, discount prices, story notes, and 1-click reactivation."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => loadPricingCampaigns()}
                disabled={loadingCampaigns}
                className="p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                title={language === "bn" ? "রিফ্রেশ করুন" : "Refresh campaigns"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCampaigns ? "animate-spin" : ""}`} />
              </button>

              <button
                type="button"
                onClick={openCreateCampaignModal}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 hover:opacity-90 text-white font-black text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{language === "bn" ? "নতুন ক্যাম্পেইন তৈরি করুন" : "New Flash Campaign"}</span>
              </button>
            </div>
          </div>

          {paginatedCampaigns.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {paginatedCampaigns.map((camp: any) => {
                  const now = renderNowMs > 0 ? renderNowMs : Date.now();
                  const startsAtMs = camp.startsAt ? new Date(camp.startsAt).getTime() : camp.createdAt ? new Date(camp.createdAt).getTime() : null;
                  const expiresAtMs = camp.expiresAt ? new Date(camp.expiresAt).getTime() : null;

                  const isUpcoming = camp.active && startsAtMs && startsAtMs > now;
                  const isExpired = expiresAtMs && expiresAtMs <= now;
                  const isLive = Boolean(camp.active) && !isUpcoming && !isExpired;
                  const isPaused = !camp.active;

                  let remainingText = "";
                  if (expiresAtMs) {
                    const diff = expiresAtMs - now;
                    if (diff > 0) {
                      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                      const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                      if (days > 0) {
                        remainingText = language === "bn" ? `${days} দিন ${hours} ঘণ্টা বাকি` : `${days}d ${hours}h remaining`;
                      } else if (hours > 0) {
                        remainingText = language === "bn" ? `${hours} ঘণ্টা ${mins} মি. বাকি` : `${hours}h ${mins}m remaining`;
                      } else {
                        remainingText = language === "bn" ? `${mins} মিনিট বাকি` : `${mins}m remaining`;
                      }
                    } else {
                      remainingText = language === "bn" ? "মেয়াদ শেষ হয়ে গেছে" : "Offer expired";
                    }
                  }

                  const formatDt = (dtStr: string | null) => {
                    if (!dtStr) return null;
                    try {
                      return new Date(dtStr).toLocaleString(language === "bn" ? "bn-BD" : "en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    } catch {
                      return dtStr;
                    }
                  };

                  const sem1Discount = camp.semester1Price != null && camp.semester1Price < 99 ? Math.round(((99 - camp.semester1Price) / 99) * 100) : null;
                  const sem2Discount = camp.semester2Price != null && camp.semester2Price < 149 ? Math.round(((149 - camp.semester2Price) / 149) * 100) : null;
                  const year1Discount = camp.year1Price != null && camp.year1Price < 499 ? Math.round(((499 - camp.year1Price) / 499) * 100) : null;

                  return (
                    <div
                      key={camp.id}
                      className={`p-5 rounded-2xl bg-white dark:bg-[#0d1527] border transition-all relative overflow-hidden flex flex-col justify-between group shadow-xs ${
                        isLive
                          ? "border-amber-500/40 dark:border-amber-500/30 hover:border-amber-500 shadow-amber-500/5 ring-1 ring-amber-500/20"
                          : isUpcoming
                          ? "border-blue-500/40 dark:border-blue-500/30 hover:border-blue-500 shadow-blue-500/5"
                          : isExpired
                          ? "border-slate-200 dark:border-slate-800/80 opacity-90 hover:opacity-100"
                          : "border-slate-200 dark:border-slate-800/60 opacity-80"
                      }`}
                    >
                      <div className="space-y-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="p-1 rounded-md bg-amber-500/10 text-amber-500">
                                <Flame className="w-3.5 h-3.5 fill-current" />
                              </span>
                              <h4 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">{camp.name}</h4>
                            </div>

                            {camp.badgeText && (
                              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                                <Tag className="w-2.5 h-2.5" />
                                <span>{camp.badgeText}</span>
                              </div>
                            )}
                          </div>

                          <div className="shrink-0">
                            {isLive && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                                <span>{language === "bn" ? "লাইভ সক্রিয়" : "LIVE & ACTIVE"}</span>
                              </span>
                            )}
                            {isUpcoming && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/15 text-blue-500 border border-blue-500/30">
                                <Clock className="w-3 h-3" />
                                <span>{language === "bn" ? "আসন্ন" : "UPCOMING"}</span>
                              </span>
                            )}
                            {isExpired && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/30">
                                <Ban className="w-3 h-3" />
                                <span>{language === "bn" ? "মেয়াদোত্তীর্ণ" : "EXPIRED"}</span>
                              </span>
                            )}
                            {isPaused && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-500/15 text-slate-400 border border-slate-500/30">
                                <Pause className="w-3 h-3" />
                                <span>{language === "bn" ? "পজ করা" : "PAUSED"}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <FileText className="w-3 h-3 text-blue-400" />
                            <span>{language === "bn" ? "ক্যাম্পেইন নোট / কি লিখেছিলাম" : "Campaign Story & Notes"}</span>
                          </p>
                          <p className="text-xs leading-relaxed italic line-clamp-3">
                            {camp.description ? `“${camp.description}”` : language === "bn" ? "(কোনো অতিরিক্ত নোট বা বিবরণ দেওয়া হয়নি)" : "(No campaign description note provided)"}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60">
                          <div className="space-y-0.5">
                            <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-emerald-400" />
                              <span>{language === "bn" ? "কবে অ্যাক্টিভ হয়েছে:" : "Active Since:"}</span>
                            </p>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {formatDt(camp.startsAt || camp.createdAt) || (language === "bn" ? "তাত্ক্ষণিক" : "Immediate")}
                            </p>
                          </div>

                          <div className="space-y-0.5">
                            <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-rose-400" />
                              <span>{language === "bn" ? "কবে মেয়াদ শেষ:" : "Expires At:"}</span>
                            </p>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {formatDt(camp.expiresAt) || (language === "bn" ? "সীমাহীন (ম্যানুয়াল)" : "Unlimited (Manual)")}
                            </p>
                            {remainingText && (
                              <p className={`text-[10px] font-bold ${isLive ? "text-amber-500 dark:text-amber-400" : isExpired ? "text-rose-500" : "text-blue-400"}`}>
                                ⏳ {remainingText}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Percent className="w-3 h-3 text-amber-500" />
                            <span>{language === "bn" ? "ডিসকাউন্ট মূল্য তালিকা" : "Discounted Price Tier"}</span>
                          </p>
                          <div className="grid grid-cols-3 gap-1.5 text-center">
                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                              <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "১-সেমিস্টার" : "1-Sem"}</p>
                              <p className="text-xs font-black text-slate-900 dark:text-white">৳{camp.semester1Price != null ? camp.semester1Price : 99}</p>
                              {sem1Discount ? <span className="text-[9px] font-extrabold text-emerald-500">-{sem1Discount}%</span> : <span className="text-[9px] text-slate-500">৳99 Base</span>}
                            </div>

                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                              <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "২-সেমিস্টার" : "2-Sem"}</p>
                              <p className="text-xs font-black text-slate-900 dark:text-white">৳{camp.semester2Price != null ? camp.semester2Price : 149}</p>
                              {sem2Discount ? <span className="text-[9px] font-extrabold text-emerald-500">-{sem2Discount}%</span> : <span className="text-[9px] text-slate-500">৳149 Base</span>}
                            </div>

                            <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                              <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "১-বছর পাস" : "1-Year"}</p>
                              <p className="text-xs font-black text-slate-900 dark:text-white">৳{camp.year1Price != null ? camp.year1Price : 499}</p>
                              {year1Discount ? <span className="text-[9px] font-extrabold text-emerald-500">-{year1Discount}%</span> : <span className="text-[9px] text-slate-500">৳499 Base</span>}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          {(isExpired || !camp.active) && (
                            <button
                              type="button"
                              onClick={() => handleQuickReactivate(camp, 7)}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-95 text-white transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                              title={language === "bn" ? "মেয়াদ আরও ৭ দিন বাড়িয়ে সক্রিয় করুন" : "Extend expiry +7 days and activate"}
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{language === "bn" ? "রিঅ্যাক্টিভ (+৭ দিন)" : "Reactivate (+7d)"}</span>
                            </button>
                          )}

                          {!isExpired && (
                            <button
                              type="button"
                              onClick={() => handleToggleCampaign(camp)}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                                camp.active
                                  ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border-amber-500/20"
                                  : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border-emerald-500/20"
                              }`}
                              title={camp.active ? "Pause campaign" : "Resume campaign"}
                            >
                              {camp.active ? (
                                <>
                                  <Pause className="w-3 h-3" />
                                  <span>{language === "bn" ? "পজ" : "Pause"}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3 h-3 fill-current" />
                                  <span>{language === "bn" ? "চালু" : "Resume"}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditCampaignModal(camp)}
                            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-500 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                            title={language === "bn" ? "এডিট করুন" : "Edit campaign"}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteCampaign(camp)}
                            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                            title={language === "bn" ? "স্থায়ীভাবে মুছুন" : "Delete campaign"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <TablePagination
                currentPage={paymentPage}
                totalPages={totalPaymentPages}
                totalItems={filteredCampaigns.length}
                itemsPerPage={PAYMENT_PAGE_SIZE}
                onPageChange={setPaymentPage}
                itemName={language === "bn" ? "ক্যাম্পেইন" : "campaigns"}
              />
            </div>
          ) : (
            <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
                <Flame className="w-6 h-6 fill-current" />
              </div>
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                {paymentSearch
                  ? language === "bn"
                    ? "অনুসন্ধানের সাথে কোনো ফ্ল্যাশ ক্যাম্পেইন মেলেনি।"
                    : "No flash discount campaigns match your search."
                  : language === "bn"
                  ? "এখনো কোনো ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন চালু করা হয়নি।"
                  : "No flash discount campaigns have been created yet."}
              </p>
              <button
                type="button"
                onClick={openCreateCampaignModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 text-white font-black text-xs shadow-md shadow-amber-500/20 hover:opacity-90 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{language === "bn" ? "প্রথম ফ্ল্যাশ ক্যাম্পেইন তৈরি করুন" : "Create First Flash Campaign"}</span>
              </button>
            </div>
          )}
        </div>
      ) : paymentStatusFilter === "SUBSCRIBERS" || paymentStatusFilter === "INACTIVE_SUBSCRIBERS" ? (
        (() => {
          const isInactiveView = paymentStatusFilter === "INACTIVE_SUBSCRIBERS";
          const currentSubs = isInactiveView ? paginatedInactiveSubscribers : paginatedSubscribers;
          const totalFilteredSubCount = isInactiveView ? filteredInactiveSubscribers.length : filteredSubscribers.length;

          return currentSubs.length > 0 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentSubs.map((sub: any) => {
                const daysLeft = sub.endDate && renderNowMs > 0 ? Math.max(0, Math.ceil((new Date(sub.endDate).getTime() - renderNowMs) / (1000 * 60 * 60 * 24))) : 0;
                const isExpiringSoon = !isInactiveView && daysLeft <= 7;
                const senderPhone = sub.senderPhone || sub.paymentRequest?.senderPhone || sub.user?.phone || "N/A";
                const trxId = sub.transactionId || sub.paymentRequest?.transactionId || "N/A";
                const paymentMethod = sub.paymentMethod || sub.paymentRequest?.paymentMethod || "bKash";
                const submittedAt =
                  sub.paymentSubmittedAtIso ||
                  sub.paymentRequest?.createdAtIso ||
                  sub.paymentSubmittedAt ||
                  sub.paymentRequest?.createdAt ||
                  sub.startDateIso ||
                  sub.startDate;
                const amount = sub.paymentAmount || sub.paymentRequest?.amount;
                const usedCount = sub.usedCoursesCount ?? (sub.unlockedCourseCodes ? sub.unlockedCourseCodes.length : sub.courseAccessCount || 0);
                const maxQuotaLabel = sub.isUnlimited ? "Unlimited" : sub.maxCoursesAllowed ?? sub.maxCourseLimit ?? 6;
                const isPaused = Boolean(sub.paused);

                return (
                  <div
                    key={sub.id}
                    className={`p-5 rounded-2xl bg-white dark:bg-[#0d1527] border space-y-3 relative overflow-hidden group transition-all shadow-xs ${
                      isInactiveView
                        ? "border-rose-500/30 bg-rose-500/[0.03] hover:border-rose-500/50"
                        : isPaused
                        ? "border-amber-500/50 bg-amber-500/5"
                        : "border-slate-200 dark:border-slate-800 hover:border-purple-500/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-purple-500/10 text-purple-400 border border-purple-500/20">
                            <Crown className="w-3 h-3 text-amber-400" />
                            <span>{sub.planType || "PREMIUM_6_COURSES"}</span>
                          </span>
                          {!isInactiveView && isPaused && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-500 border border-rose-500/30 animate-pulse">
                              <Pause className="w-2.5 h-2.5" />
                              <span>Paused</span>
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1.5">{sub.user?.name || "Student User"}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{sub.user?.email}</p>
                      </div>

                      {isInactiveView ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 bg-rose-500/15 text-rose-400 border border-rose-500/30">
                          {language === "bn" ? "মেয়াদোত্তীর্ণ" : "Inactive / Expired"}
                        </span>
                      ) : (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${isExpiringSoon ? "bg-amber-500/10 text-amber-400 border border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"}`}>
                          {daysLeft} days left
                        </span>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-emerald-500" /> Mobile Number:
                        </span>
                        <strong className="font-mono text-slate-900 dark:text-white">{senderPhone}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <CreditCard className="w-3 h-3 text-purple-500" /> Method:
                        </span>
                        <span className="font-bold flex items-center gap-1.5">
                          <span className={`px-2 py-0.2 rounded text-[10px] font-black uppercase ${String(paymentMethod).toUpperCase() === "BKASH" ? "bg-pink-500/15 text-pink-500 border border-pink-500/25" : "bg-orange-500/15 text-orange-500 border border-orange-500/25"}`}>
                            {paymentMethod}
                          </span>
                          {amount ? <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">৳{Math.round(amount)}</span> : null}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Hash className="w-3 h-3 text-cyan-500" /> TrxID:
                        </span>
                        <strong className="font-mono text-cyan-500 dark:text-cyan-400 font-bold select-all">{trxId}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-500" /> Submitted:
                        </span>
                        <strong className="font-mono text-[11px] text-slate-700 dark:text-slate-200 font-bold">{format12HourDateTime(submittedAt)}</strong>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                      {sub.user?.studentId && (
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">Student ID:</span>
                          <strong className="font-mono text-slate-900 dark:text-white">{sub.user.studentId}</strong>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">{isInactiveView ? "Ended On:" : "Valid Until:"}</span>
                        <strong className="font-mono text-slate-900 dark:text-white">{sub.endDateIso || sub.endDate ? formatDhakaDate(sub.endDateIso || sub.endDate) : "N/A"}</strong>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">Course Quota:</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">
                          <strong className="text-emerald-500 font-black">{usedCount}</strong> / {maxQuotaLabel} courses used
                        </span>
                      </div>

                      {sub.unlockedCourseCodes && sub.unlockedCourseCodes.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                          <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                            <BookOpen className="w-3 h-3 text-blue-400" /> Unlocked Courses ({sub.unlockedCourseCodes.length}):
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {sub.unlockedCourseCodes.map((code: string) => (
                              <span key={code} className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                {code}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="text-[11px]">
                        {isInactiveView ? (
                          <span className="text-rose-500 dark:text-rose-400 font-bold flex items-center gap-1">
                            <Ban className="w-3 h-3" /> Expired / Inactive
                          </span>
                        ) : isPaused ? (
                          <span className="text-rose-500 dark:text-rose-400 font-bold flex items-center gap-1">
                            <Pause className="w-3 h-3" /> Quota Paused
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isInactiveView && (
                          <button
                            type="button"
                            onClick={() => handleToggleSubscriptionPause(sub.id, !isPaused)}
                            disabled={pausingSubId === sub.id}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                              isPaused
                                ? "bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-xs"
                                : "bg-amber-600/15 hover:bg-amber-600/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs"
                            }`}
                          >
                            {pausingSubId === sub.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : isPaused ? (
                              <>
                                <Play className="w-3 h-3 fill-current" />
                                <span>{language === "bn" ? "রিজিউম করুন" : "Resume Premium"}</span>
                              </>
                            ) : (
                              <>
                                <Pause className="w-3 h-3" />
                                <span>{language === "bn" ? "পজ করুন" : "Pause Premium"}</span>
                              </>
                            )}
                          </button>
                        )}

                        {isSuperAdmin && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKeys[`sub-delete-${sub.id}`])}
                            onClick={() =>
                              openTypedDeleteModal({
                                kind: "subscription",
                                id: sub.id,
                                title: sub.user?.name || "Student User",
                                subtitle: `${sub.user?.email || ""} • ${sub.planType || "SUBSCRIPTION"} • TrxID: ${trxId}`,
                                badge: isInactiveView ? "Inactive / Expired Subscription" : "Active Subscription",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 border border-rose-500/30 flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                            title={language === "bn" ? "স্থায়ীভাবে ডিলিট করুন" : "Delete subscription history"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{language === "bn" ? "ডিলিট" : "Delete"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <TablePagination
              currentPage={paymentPage}
              totalPages={totalPaymentPages}
              totalItems={totalFilteredSubCount}
              itemsPerPage={PAYMENT_PAGE_SIZE}
              onPageChange={setPaymentPage}
              itemName={isInactiveView ? "inactive subscribers" : "subscribers"}
            />
          </div>
        ) : (
          <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
            {paymentSearch
              ? isInactiveView
                ? "No inactive or expired subscribers match your search."
                : "No active subscribers match your search."
              : isInactiveView
              ? "No inactive or expired subscriber history records found."
              : "No active premium subscribers found."}
          </div>
        );
        })()
      ) : paginatedPayments.length > 0 ? (
        <div className="space-y-3">
          {paginatedPayments.map((p) => {
            let selectedCourses: any[] = [];
            try {
              if (p.selectedCoursesJson) selectedCourses = JSON.parse(p.selectedCoursesJson);
            } catch {
              selectedCourses = [];
            }

            const isPending = p.status === "PENDING";
            const isApproved = p.status === "APPROVED";
            const isRejected = p.status === "REJECTED";

            return (
              <div
                key={p.id}
                className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                  isPending ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs" : isApproved ? "border-slate-200 dark:border-slate-800/80 opacity-95" : "border-slate-200 dark:border-slate-800/50 opacity-75"
                }`}
              >
                <div className="space-y-3 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-blue-500/20 text-blue-400 border border-blue-500/30">{p.paymentMethod}</span>
                    <span className="text-lg font-black text-slate-900 dark:text-white">৳{p.amount} • {p.planType}</span>
                    {isPending && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>Pending Verification</span>
                      </span>
                    )}
                    {isApproved && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Verified &amp; Granted</span>
                      </span>
                    )}
                    {isRejected && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                        <Ban className="w-3 h-3" />
                        <span>Declined</span>
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>
                      Student: <strong className="text-slate-900 dark:text-white">{p.user?.name}</strong> ({p.user?.email})
                      {p.user?.studentId && <span className="text-slate-400"> • ID: <strong className="font-mono text-slate-800 dark:text-slate-200">{p.user.studentId}</strong></span>}
                    </p>
                    <p>
                      Phone: <strong className="font-mono text-slate-900 dark:text-white">{p.senderPhone}</strong> • TrxID:{" "}
                      <strong className="font-mono text-blue-600 dark:text-blue-400">{p.transactionId}</strong>
                      <span className="text-slate-400"> • Submitted: {format12HourDateTime(p.createdAtIso || p.createdAt)}</span>
                    </p>
                  </div>

                  {selectedCourses.length > 0 && (
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">6 Quota Courses Chosen by Student:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCourses.map((c: any, idx: number) => (
                          <span key={idx} className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300/60 dark:border-transparent">
                            {c.code || c.courseCode}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {p.slipUrl && (
                    <a href={p.slipUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 hover:underline">
                      <span>View Payment Slip Screenshot</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isPending ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(processingQueueKeys[`payment-${p.id}`])}
                        onClick={() => handleOpenPaymentApproveModal(p)}
                        className="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                      >
                        {processingQueueKeys[`payment-${p.id}`] ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        <span>{processingQueueKeys[`payment-${p.id}`] ? "Processing..." : language === "bn" ? "যাচাই ও অনুমোদন" : "Review & Approve"}</span>
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(processingQueueKeys[`payment-${p.id}`])}
                        onClick={() => handleOpenRejectPaymentModal(p)}
                        className="px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  ) : isApproved ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Approved</span>
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          disabled={Boolean(processingQueueKeys[`payment-delete-${p.id}`])}
                          onClick={() =>
                            openTypedDeleteModal({
                              kind: "payment",
                              id: p.id,
                              title: `${p.paymentMethod || ""} • ৳${p.amount} • ${p.planType || ""}`,
                              subtitle: `${p.user?.name || "Student"} (${p.user?.email || ""}) • TrxID: ${p.transactionId || "N/A"}`,
                              badge: "Approved Payment History",
                            })
                          }
                          className="p-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 transition-all cursor-pointer disabled:opacity-50"
                          title={language === "bn" ? "পেমেন্ট রেকর্ড ডিলিট করুন" : "Delete payment history"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                        <X className="w-3.5 h-3.5" />
                        <span>Declined</span>
                      </span>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          disabled={Boolean(processingQueueKeys[`payment-delete-${p.id}`])}
                          onClick={() =>
                            openTypedDeleteModal({
                              kind: "payment",
                              id: p.id,
                              title: `${p.paymentMethod || ""} • ৳${p.amount} • ${p.planType || ""}`,
                              subtitle: `${p.user?.name || "Student"} (${p.user?.email || ""}) • TrxID: ${p.transactionId || "N/A"}`,
                              badge: "Declined Payment History",
                            })
                          }
                          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/35 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                          title={language === "bn" ? "ডিক্লাইন্ড হিস্ট্রি ডিলিট করুন" : "Delete declined history"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{language === "bn" ? "ডিলিট" : "Delete"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          <TablePagination
            currentPage={paymentPage}
            totalPages={totalPaymentPages}
            totalItems={filteredPayments.length}
            itemsPerPage={PAYMENT_PAGE_SIZE}
            onPageChange={setPaymentPage}
            itemName="payments"
          />
        </div>
      ) : (
        <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
          {paymentSearch
            ? "No payment records match your search."
            : paymentStatusFilter === "PENDING"
            ? "No pending subscription requests at this time."
            : "No payment records found in this category."}
        </div>
      )}

      {isSuperAdmin && deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => {
            if (!isDeletingRecord) {
              setDeleteTarget(null);
              setDeleteConfirmInput("");
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#0d1527] border border-rose-500/30 shadow-2xl shadow-rose-950/50 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/25 mb-1">
                    {deleteTarget.badge}
                  </span>
                  <h3 className="text-base font-black text-white">
                    {language === "bn" ? "স্থায়ীভাবে ডিলিট নিশ্চিত করুন" : "Confirm Permanent Deletion"}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={isDeletingRecord}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmInput("");
                }}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
              <p className="text-sm font-black text-white">{deleteTarget.title}</p>
              <p className="text-xs text-slate-400 break-words">{deleteTarget.subtitle}</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300">
                {language === "bn" ? (
                  <>
                    ডিলিট সম্পন্ন করতে নিচের বক্সে{" "}
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                    লিখুন:
                  </>
                ) : (
                  <>
                    Type{" "}
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                    below to permanently remove this record from the database:
                  </>
                )}
              </label>
              <input
                type="text"
                autoFocus
                value={deleteConfirmInput}
                disabled={isDeletingRecord}
                onChange={(e) => setDeleteConfirmInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && isDeleteConfirmReady && !isDeletingRecord) {
                    void handleConfirmTypedDelete();
                  } else if (e.key === "Escape" && !isDeletingRecord) {
                    setDeleteTarget(null);
                    setDeleteConfirmInput("");
                  }
                }}
                placeholder="DELETE"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-sm font-mono font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <p className="text-[11px] text-rose-400/90">
                {language === "bn"
                  ? "সতর্কতা: এটি ডাটাবেজ থেকে স্থায়ীভাবে মুছে যাবে এবং ফিরিয়ে আনা যাবে না।"
                  : "Warning: This action permanently deletes the record from the database and cannot be undone."}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeletingRecord}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmInput("");
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={!isDeleteConfirmReady || isDeletingRecord}
                onClick={() => void handleConfirmTypedDelete()}
                className="px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 disabled:bg-rose-950/60 disabled:text-rose-400/40 disabled:cursor-not-allowed text-white shadow-lg shadow-rose-600/25 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                {isDeletingRecord ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{isDeletingRecord ? "Deleting..." : language === "bn" ? "কনফার্ম ডিলিট" : "Confirm Delete"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
