"use client";

import React, { useEffect, useState } from "react";
import {
  Coins,
  Unlock,
  X,
  CheckCircle2,
  Calendar,
  GraduationCap,
  BookOpen,
  Sparkles,
  Clock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import Link from "next/link";

export interface CreditUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (teacherId?: number | null) => Promise<void> | void;
  isUnlocking: boolean;
  courseCode: string;
  courseTitle?: string;
  courseDepartment?: string;
  userCredits: number;
  creditCost?: number; // default 10
  validityMonths?: number; // default 6
  language?: "en" | "bn";
  targetTeacher?: { id: number; name: string; initial?: string; image?: string; designation?: string } | null;
  teachers?: Array<{ id: number; name: string; initial?: string; image?: string; designation?: string }>;
}

export default function CreditUnlockModal({
  isOpen,
  onClose,
  onConfirm,
  isUnlocking,
  courseCode,
  courseTitle,
  courseDepartment = "CSE",
  userCredits,
  creditCost = 10,
  validityMonths = 6,
  language = "en",
  targetTeacher = null,
  teachers = [],
}: CreditUnlockModalProps) {
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(targetTeacher?.id || null);

  useEffect(() => {
    if (targetTeacher?.id) {
      setSelectedTeacherId(targetTeacher.id);
    } else if (teachers && teachers.length > 0 && !selectedTeacherId) {
      setSelectedTeacherId(teachers[0].id);
    }
  }, [targetTeacher, teachers, selectedTeacherId]);

  // Handle ESC key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isUnlocking) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isUnlocking, onClose]);

  if (!isOpen) return null;

  const activeTeacher =
    (targetTeacher && targetTeacher.id === selectedTeacherId ? targetTeacher : null) ||
    teachers.find((t) => t.id === selectedTeacherId) ||
    targetTeacher;

  const hasEnoughCredits = userCredits >= creditCost;
  const remainingCredits = Math.max(0, userCredits - creditCost);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credit-unlock-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isUnlocking) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-3xl bg-slate-900/95 dark:bg-[#0c1427]/95 border border-amber-500/40 p-6 sm:p-7 shadow-2xl shadow-amber-500/10 text-center relative overflow-hidden backdrop-blur-xl animate-in zoom-in-95 duration-200">
        {/* Ambient decorative glow */}
        <div className="absolute -top-20 -right-20 w-44 h-44 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-20 w-44 h-44 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isUnlocking}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          title={language === "bn" ? "বন্ধ করুন" : "Close dialog"}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Floating Glowing Icon */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/25 via-amber-400/30 to-yellow-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/20 mb-4">
          <Coins className="w-8 h-8 animate-pulse" />
        </div>

        {/* Header Pill & Title */}
        <div className="space-y-1.5 mb-5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>{language === "bn" ? "একাডেমিক ক্রেডিট ওয়ালেট" : "Academic Credit Wallet"}</span>
          </span>

          <h3
            id="credit-unlock-title"
            className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white"
          >
            {activeTeacher ? (
              language === "bn" ? (
                <>
                  <span className="text-amber-500">{activeTeacher.name}</span> {activeTeacher.initial ? `[${activeTeacher.initial}]` : ""} স্যারের মেটেরিয়াল আনলক করবেন?
                </>
              ) : (
                <>
                  Unlock <span className="text-amber-500">{activeTeacher.name}</span>'s Materials?
                </>
              )
            ) : (
              language === "bn" ? (
                <>
                  <span className="text-amber-500">{courseCode}</span> শিক্ষক আর্কাইভ আনলক করবেন?
                </>
              ) : (
                <>
                  Unlock <span className="text-amber-500">{courseCode}</span> Faculty Archive?
                </>
              )
            )}
          </h3>

          {courseTitle && (
            <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 line-clamp-1">
              {courseCode} — {courseTitle}
            </p>
          )}
        </div>

        {/* Teacher Selection List (if multiple teachers available) */}
        {teachers && teachers.length > 1 && (
          <div className="mb-4 text-left">
            <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              {language === "bn" ? "শিক্ষক নির্বাচন করুন (১০ ক্রেডিটে যেকোনো ১ জন):" : "Choose Instructor (10 Credits per faculty):"}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
              {teachers.map((t) => {
                const isSelected = selectedTeacherId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTeacherId(t.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                      isSelected
                        ? "bg-amber-500/20 border-amber-500 ring-1 ring-amber-500/50 shadow-sm"
                        : "bg-slate-950/40 border-slate-800 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-[11px] shrink-0 ${
                      isSelected ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300"
                    }`}>
                      {t.initial || t.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`font-bold text-xs truncate ${isSelected ? "text-amber-400" : "text-slate-200"}`}>
                        {t.name}
                      </p>
                      {t.initial && (
                        <p className="text-[10px] text-slate-400 truncate">
                          [{t.initial}] {t.designation || ""}
                        </p>
                      )}
                    </div>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-amber-500 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Balance & Deduction Breakdown Card */}
        <div className="p-4 rounded-2xl bg-slate-950/60 border border-amber-500/20 space-y-3 mb-4 text-xs">
          <div className="flex items-center justify-between text-slate-400">
            <span>{language === "bn" ? "বর্তমান ওয়ালেট ব্যালেন্স" : "Active Credit Balance"}</span>
            <span className="font-bold text-slate-200 text-sm">
              {userCredits} {language === "bn" ? "ক্রেডিট" : "Credits"}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-amber-600 dark:text-amber-400 font-semibold">
              {language === "bn" ? "ফ্যাকাল্টি আনলক খরচ" : "Faculty Archive Unlock Cost"}
            </span>
            <span className="font-mono font-black text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30">
              -{creditCost} {language === "bn" ? "ক্রেডিট" : "Credits"}
            </span>
          </div>

          <div className="border-t border-slate-800 pt-2.5 flex items-center justify-between font-bold">
            <span className="text-slate-300">
              {language === "bn" ? "আনলক পরবর্তী অবশিষ্ট ব্যালেন্স" : "Remaining After Unlock"}
            </span>
            <span
              className={`font-mono text-sm ${
                hasEnoughCredits
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {remainingCredits} {language === "bn" ? "ক্রেডিট" : "Credits"}
            </span>
          </div>
        </div>

        {/* Benefits Checklist Card */}
        <div className="p-4 rounded-2xl bg-slate-950/40 border border-slate-800 text-left space-y-2.5 mb-5 text-xs">
          <div className="flex items-start gap-2.5 text-slate-300">
            <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold text-slate-100">
                {language === "bn"
                  ? `${validityMonths} মাস (${validityMonths * 30} দিন) মেয়াদে সম্পূর্ণ অ্যাক্সেস`
                  : `Full Access for ${validityMonths} Months (${validityMonths * 30} Days)`}
              </strong>
              <span className="text-[11px] text-slate-400">
                {language === "bn"
                  ? "উক্ত শিক্ষকের সব নোট ও প্রশ্নপত্রের মেয়াদ আনলক হওয়ার পর থেকে পূর্ণ ৬ মাস থাকবে।"
                  : "Unrestricted access starts immediately upon confirmation."}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-slate-300">
            <GraduationCap className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold text-slate-100">
                {activeTeacher ? (
                  language === "bn"
                    ? `${activeTeacher.name} ${activeTeacher.initial ? `[${activeTeacher.initial}]` : ""} স্যারের সম্পূর্ণ আর্কাইভ`
                    : `All Archive by ${activeTeacher.name}`
                ) : (
                  language === "bn"
                    ? "নির্বাচিত শিক্ষকের সম্পূর্ণ আর্কাইভ"
                    : "Selected Faculty Member's Archive"
                )}
              </strong>
              <span className="text-[11px] text-slate-400">
                {language === "bn"
                  ? "উক্ত শিক্ষকের সকল লেকচার নোট, ৫টি সিটি, মিডটার্ম ও ফাইনাল প্রশ্নপত্র একসাথে আনলক হবে।"
                  : "All lecture notes, quiz/CT questions, midterm and final papers by this teacher unlock together."}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-slate-300">
            <BookOpen className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold text-slate-100">
                {language === "bn"
                  ? "অনলাইন ভিউয়ারে সরাসরি পড়ার পূর্ণ সুবিধা"
                  : "Instant High-Speed Document Viewer"}
              </strong>
              <span className="text-[11px] text-slate-400">
                {language === "bn"
                  ? "সব ভেরিফায়েড পিডিএফ ও প্রশ্নপত্র অনলাইন ভিউয়ারে যেকোনো সময় পড়তে পারবেন।"
                  : "Seamless high-speed reading with zero interruptions."}
              </span>
            </div>
          </div>
        </div>

        {/* Warning if insufficient credits */}
        {!hasEnoughCredits && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2 mb-4 text-left">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {language === "bn"
                ? `আপনার পর্যাপ্ত ক্রেডিট নেই। কোর্সটি আনলক করতে ন্যূনতম ${creditCost} ক্রেডিট প্রয়োজন।`
                : `Insufficient credits. You need at least ${creditCost} credits to unlock this course.`}
            </span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isUnlocking}
            className="flex-1 py-3 px-4 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-40"
          >
            {language === "bn" ? "বাতিল করুন" : "Cancel"}
          </button>

          {hasEnoughCredits ? (
            <button
              type="button"
              onClick={() => onConfirm(selectedTeacherId)}
              disabled={isUnlocking}
              className="flex-1 py-3 px-4 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-500 hover:to-amber-700 shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUnlocking ? (
                <>
                  <Clock className="w-4 h-4 animate-spin" />
                  <span>{language === "bn" ? "আনলক হচ্ছে..." : "Unlocking..."}</span>
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  <span>
                    {language === "bn"
                      ? (activeTeacher ? `${activeTeacher.initial || "শিক্ষক"} আর্কাইভ আনলক (${creditCost} Cr)` : `কনফার্ম ও আনলক (${creditCost} Cr)`)
                      : `Confirm & Unlock (${creditCost} Cr)`}
                  </span>
                </>
              )}
            </button>
          ) : (
            <Link
              href="/contribute"
              prefetch={false}
              className="flex-1 py-3 px-4 rounded-xl text-xs font-black text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-500 hover:to-teal-600 shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center"
            >
              <span>{language === "bn" ? "নোট দিয়ে ক্রেডিট নিন" : "Contribute & Earn"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
