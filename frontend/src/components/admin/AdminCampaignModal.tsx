"use client";

import React from "react";
import { Flame, Sparkles, FileText, RefreshCw, History, Clock, Pencil, Trash2, X } from "lucide-react";

interface AdminCampaignModalProps {
  showCampaignModal: boolean;
  isSuperAdmin: boolean;
  language: string;
  setShowCampaignModal: React.Dispatch<React.SetStateAction<boolean>>;
  editingCampaignId: number | null;
  setEditingCampaignId: React.Dispatch<React.SetStateAction<number | null>>;
  campaignName: string;
  setCampaignName: React.Dispatch<React.SetStateAction<string>>;
  campaignBadgeText: string;
  setCampaignBadgeText: React.Dispatch<React.SetStateAction<string>>;
  campaignDescription: string;
  setCampaignDescription: React.Dispatch<React.SetStateAction<string>>;
  campaignSem1Price: number | "";
  setCampaignSem1Price: React.Dispatch<React.SetStateAction<number | "">>;
  campaignSem2Price: number | "";
  setCampaignSem2Price: React.Dispatch<React.SetStateAction<number | "">>;
  campaignYear1Price: number | "";
  setCampaignYear1Price: React.Dispatch<React.SetStateAction<number | "">>;
  campaignStartsAt: string;
  setCampaignStartsAt: React.Dispatch<React.SetStateAction<string>>;
  campaignExpiresAt: string;
  setCampaignExpiresAt: React.Dispatch<React.SetStateAction<string>>;
  campaignActive: boolean;
  setCampaignActive: React.Dispatch<React.SetStateAction<boolean>>;
  savingCampaign: boolean;
  loadingCampaigns: boolean;
  pricingCampaigns: any[];
  handleSaveCampaign: (e: React.FormEvent) => void;
  loadPricingCampaigns: () => void;
  handleToggleCampaign: (camp: any) => void;
  openEditCampaignModal: (camp: any) => void;
  handleDeleteCampaign: (camp: any) => void;
}

export default function AdminCampaignModal({
  showCampaignModal,
  isSuperAdmin,
  language,
  setShowCampaignModal,
  editingCampaignId,
  setEditingCampaignId,
  campaignName,
  setCampaignName,
  campaignBadgeText,
  setCampaignBadgeText,
  campaignDescription,
  setCampaignDescription,
  campaignSem1Price,
  setCampaignSem1Price,
  campaignSem2Price,
  setCampaignSem2Price,
  campaignYear1Price,
  setCampaignYear1Price,
  campaignStartsAt,
  setCampaignStartsAt,
  campaignExpiresAt,
  setCampaignExpiresAt,
  campaignActive,
  setCampaignActive,
  savingCampaign,
  loadingCampaigns,
  pricingCampaigns,
  handleSaveCampaign,
  loadPricingCampaigns,
  handleToggleCampaign,
  openEditCampaignModal,
  handleDeleteCampaign,
}: AdminCampaignModalProps) {
  if (!showCampaignModal || !isSuperAdmin) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#0d1527] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
              <Flame className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>{language === "bn" ? "ফ্ল্যাশ ডিসকাউন্ট ও স্পেশাল ক্যাম্পেইন" : "Flash Discount & Pricing Campaigns"}</span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                  ADMIN
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "bn"
                  ? "নির্দিষ্ট মেয়াদের জন্য বিশেষ ছাড় নির্ধারণ করুন। মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে বেস প্রাইসে ফিরে যাবে।"
                  : "Set time-limited flash discounts. Pricing automatically rolls back to standard base prices upon expiry."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCampaignModal(false)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          <form onSubmit={handleSaveCampaign} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {editingCampaignId
                    ? language === "bn"
                      ? "ক্যাম্পেইন এডিট করুন"
                      : "Edit Campaign"
                    : language === "bn"
                    ? "নতুন ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন তৈরি করুন"
                    : "Create New Flash Discount Campaign"}
                </span>
              </h4>
              {editingCampaignId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCampaignId(null);
                    setCampaignName("");
                    setCampaignBadgeText("");
                    setCampaignSem1Price("");
                    setCampaignSem2Price("");
                    setCampaignYear1Price("");
                    setCampaignStartsAt("");
                    setCampaignExpiresAt("");
                    setCampaignDescription("");
                    setCampaignActive(true);
                  }}
                  className="text-[11px] font-bold text-blue-500 hover:underline cursor-pointer"
                >
                  {language === "bn" ? "+ নতুন ক্যাম্পেইনে যান" : "+ Switch to New Campaign"}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "ক্যাম্পেইন টাইটেল *" : "Campaign Title *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder={language === "bn" ? "যেমন: রমাদান স্পেশাল মেগা ডিসকাউন্ট" : "e.g. Ramadan Special Discount"}
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "কার্ড ও ব্যানারের ব্যাজ টেক্সট" : "Header / Card Badge Text"}
                </label>
                <input
                  type="text"
                  placeholder={language === "bn" ? "যেমন: 🔥 সীমিত সময়ের বিশেষ ছাড়" : "e.g. 🔥 Limited Time Flash Offer"}
                  value={campaignBadgeText}
                  onChange={(e) => setCampaignBadgeText(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-500" />
                  <span>{language === "bn" ? "ক্যাম্পেইন স্টোরি ও ইন্টারনাল নোটস (ঐচ্ছিক)" : "Campaign Story & Description Notes (Optional)"}</span>
                </label>
                <span className="text-[10px] text-slate-400 font-medium">
                  {language === "bn" ? "স্টোরি হিস্ট্রি কার্ড ও প্রাইসিং পেজে প্রদর্শিত হবে" : "Visible in Story Tracker & Pricing Page"}
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={500}
                placeholder={
                  language === "bn"
                    ? "যেমন: সেমিস্টার ফাইনাল উপলক্ষ্যে সকল কোর্সের আনলকে আকর্ষণীয় ছাড়..."
                    : "e.g. Special semester final flash discount notes..."
                }
                value={campaignDescription}
                onChange={(e) => setCampaignDescription(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                {language === "bn" ? "ক্যাম্পেইনের নির্ধারিত ছাড় মূল্য (৳ টাকা)" : "Campaign Discount Prices (৳ Taka)"}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "১-সেমিস্টার প্ল্যান" : "1-Semester Plan"}</span>
                    <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳৯৯" : "Base: ৳99"}</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    placeholder={language === "bn" ? "যেমন: ৭৯ (অথবা ৯৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 79 (or blank for 99)"}
                    value={campaignSem1Price}
                    onChange={(e) => setCampaignSem1Price(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "২-সেমিস্টার প্ল্যান" : "2-Semesters Plan"}</span>
                    <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳১৪৯" : "Base: ৳149"}</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    placeholder={language === "bn" ? "যেমন: ১১৯ (অথবা ১৪৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 119 (or blank for 149)"}
                    value={campaignSem2Price}
                    onChange={(e) => setCampaignSem2Price(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "১-বছর অ্যানুয়াল পাস" : "1-Year Annual Pass"}</span>
                    <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳৪৯৯" : "Base: ৳499"}</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    placeholder={language === "bn" ? "যেমন: ৩৯৯ (অথবা ৪৯৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 399 (or blank for 499)"}
                    value={campaignYear1Price}
                    onChange={(e) => setCampaignYear1Price(e.target.value === "" ? "" : Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>{language === "bn" ? "অটো-এক্সপায়ারি তারিখ ও সময় *" : "Auto-Expiry Date & Time *"}</span>
                  <span className="text-[10px] text-amber-500 font-semibold">
                    {language === "bn" ? "মেয়াদ শেষে স্বয়ংক্রিয়ভাবে বন্ধ হবে" : "Auto reverts upon arrival"}
                  </span>
                </label>
                <input
                  type="datetime-local"
                  value={campaignExpiresAt}
                  onChange={(e) => setCampaignExpiresAt(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "ক্যাম্পেইন শুরুর সময় (ঐচ্ছিক)" : "Campaign Start Time (Optional)"}
                </label>
                <input
                  type="datetime-local"
                  value={campaignStartsAt}
                  onChange={(e) => setCampaignStartsAt(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={campaignActive}
                  onChange={(e) => setCampaignActive(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500"
                />
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "ক্যাম্পেইন অবিলম্বে সক্রিয় রাখুন" : "Set Campaign Active"}
                </span>
              </label>

              <button
                type="submit"
                disabled={savingCampaign}
                className="px-5 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-90 text-white shadow-md shadow-amber-500/20 flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
              >
                {savingCampaign && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <Flame className="w-3.5 h-3.5 fill-current" />
                <span>
                  {editingCampaignId
                    ? language === "bn"
                      ? "পরিবর্তন সংরক্ষণ করুন"
                      : "Update Campaign"
                    : language === "bn"
                    ? "ক্যাম্পেইন চালু করুন"
                    : "Save & Activate Campaign"}
                </span>
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-blue-500" />
                <span>{language === "bn" ? "ক্যাম্পেইন হিস্ট্রি ও অ্যাক্টিভ অফার ট্র্যাকার" : "Campaign History & Active Offer Tracker"}</span>
              </h4>
              <button
                type="button"
                onClick={loadPricingCampaigns}
                disabled={loadingCampaigns}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                title={language === "bn" ? "রিফ্রেশ করুন" : "Refresh"}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCampaigns ? "animate-spin" : ""}`} />
              </button>
            </div>

            {pricingCampaigns.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                {language === "bn"
                  ? "এখনো কোনো ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন সেট করা হয়নি। উপরে ফর্ম পূরণ করে নতুন অফার শুরু করুন!"
                  : "No flash discount campaigns configured yet. Create one above to launch a limited-time offer!"}
              </div>
            ) : (
              <div className="space-y-2.5">
                {pricingCampaigns.map((camp: any) => {
                  const isExpired = camp.expiresAt && new Date(camp.expiresAt).getTime() <= Date.now();
                  const isLive = camp.active && !isExpired && (!camp.startsAt || new Date(camp.startsAt).getTime() <= Date.now());

                  return (
                    <div
                      key={camp.id}
                      className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                        isLive
                          ? "bg-amber-500/5 border-amber-500/30 dark:bg-amber-500/10"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-80"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-slate-900 dark:text-white">{camp.name}</span>
                          {isLive ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              {language === "bn" ? "লাইভ চলছে" : "LIVE NOW"}
                            </span>
                          ) : isExpired ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                              {language === "bn" ? "মেয়াদোত্তীর্ণ (স্বয়ংক্রিয় রিভার্ট)" : "EXPIRED (Auto-Reverted)"}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600">
                              {language === "bn" ? "পজ করা" : "PAUSED"}
                            </span>
                          )}
                          {camp.badgeText && (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400">
                              {camp.badgeText}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          <span>{language === "bn" ? "১-সেম:" : "1-Sem:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.semester1Price || 99}</strong></span>
                          <span>•</span>
                          <span>{language === "bn" ? "২-সেম:" : "2-Sem:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.semester2Price || 149}</strong></span>
                          <span>•</span>
                          <span>{language === "bn" ? "১-বছর:" : "1-Year:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.year1Price || 499}</strong></span>
                          {camp.expiresAt && (
                            <>
                              <span>•</span>
                              <span className="flex items-center gap-1 text-slate-400">
                                <Clock className="w-3 h-3" />
                                <span>{language === "bn" ? "মেয়াদ শেষ:" : "Expires:"} {new Date(camp.expiresAt).toLocaleString(language === "bn" ? "bn-BD" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCampaign(camp)}
                          className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                            camp.active
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                          }`}
                        >
                          {camp.active ? (language === "bn" ? "পজ করুন" : "Pause") : language === "bn" ? "চালু করুন" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditCampaignModal(camp)}
                          className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                          title={language === "bn" ? "ক্যাম্পেইন এডিট করুন" : "Edit Campaign"}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(camp)}
                          className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                          title={language === "bn" ? "ক্যাম্পেইন মুছুন" : "Delete Campaign"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
          <button
            type="button"
            onClick={() => setShowCampaignModal(false)}
            className="px-4 py-2 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            {language === "bn" ? "বন্ধ করুন" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
