"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { 
  Upload, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  BookOpen, 
  FileText, 
  Check, 
  Lock, 
  Gift, 
  Coins, 
  Wallet, 
  Calendar, 
  ShieldCheck, 
  Info, 
  Zap, 
  RotateCcw, 
  ExternalLink,
  ChevronRight,
  Flame,
  Award,
  Star,
  CheckCheck,
  ArrowLeft,
  Building2,
  GraduationCap
} from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import SearchableCourseSelect, { sortCoursesNaturally } from "@/components/SearchableCourseSelect";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";

export default function ContributePreviewDemoPage() {
  const { user } = useAuth();
  const { language } = useLanguage();

  // Demo interactive state
  const [activeStep, setActiveStep] = useState<1 | 2>(2); // Default to Step 2 to show the reward UI immediately
  const [rewardMode, setRewardMode] = useState<"wallet" | "course">("wallet");
  
  // Simulated Material Details (Step 1)
  const [dept, setDept] = useState("CSE");
  const [materialCourse, setMaterialCourse] = useState("CSE281");
  const [materialType, setMaterialType] = useState("Final Exam Paper");
  const [semester, setSemester] = useState("Summer 2026");
  const [facultyName, setFacultyName] = useState("Faika Fairuj Preotee [FAFA]");

  // Step 2 Instant 1-Course Unlock selection state
  const [rewardCourseCode, setRewardCourseCode] = useState("CSE311");
  const [rewardTeacherId, setRewardTeacherId] = useState<number | null>(101);

  // Simulated Wallet interactive states
  const [simulatedWalletBalance, setSimulatedWalletBalance] = useState(10);
  const [isCourseUnlockedSimulated, setIsCourseUnlockedSimulated] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  // Mock course & teacher list for instant interactive demo
  const mockCourses = [
    { id: 1, code: "CSE311", title: "Database Management Systems", department: "CSE", isAssigned: true },
    { id: 2, code: "CSE325", title: "Operating Systems & System Programming", department: "CSE", isAssigned: true },
    { id: 3, code: "CSE327", title: "Software Engineering & Design Patterns", department: "CSE", isAssigned: true },
    { id: 4, code: "CSE411", title: "Computer Networks & Architecture", department: "CSE", isAssigned: true },
    { id: 5, code: "CSE281", title: "Communication Theory", department: "CSE", isAssigned: true },
  ];

  const mockTeachers = [
    { id: 101, name: "Dr. Shahriar Rahman", initial: "SR", designation: "Associate Professor", department: "CSE" },
    { id: 102, name: "Faika Fairuj Preotee", initial: "FAFA", designation: "Lecturer", department: "CSE" },
    { id: 103, name: "Mohammad Rifat", initial: "MR", designation: "Assistant Professor", department: "CSE" },
  ];

  const handleSimulateUnlock = () => {
    if (simulatedWalletBalance < 10) {
      toast.error(
        language === "bn"
          ? "পর্যাপ্ত ক্রেডিট নেই! ১টি কোর্স আনলক করতে ১০ ক্রেডিট প্রয়োজন।"
          : "Insufficient credits! 10 credits required to unlock 1 course."
      );
      return;
    }
    setSimulatedWalletBalance((prev) => prev - 10);
    setIsCourseUnlockedSimulated(true);
    confetti({
      particleCount: 60,
      spread: 70,
      origin: { y: 0.7 },
    });
    toast.success(
      language === "bn"
        ? "🎉 ১০ ক্রেডিট খরচ করে CSE311 কোর্সটি ৬ মাসের জন্য আনলক হয়েছে!"
        : "🎉 Successfully unlocked CSE311 for 6 months using 10 Credits!"
    );
  };

  const handleSimulateSubmit = () => {
    setSubmittedSuccess(true);
    confetti({
      particleCount: 100,
      spread: 80,
      origin: { y: 0.6 },
    });
    toast.success(
      rewardMode === "wallet"
        ? (language === "bn" ? "🚀 কন্ট্রিবিউশন জমা হয়েছে! অ্যাপ্রুভ হলেই আপনার ওয়ালেটে ১০ ক্রেডিট যোগ হবে (মেয়াদ ৬ মাস)।" : "🚀 Submission received! 10 Credits will be credited to your wallet upon review.")
        : (language === "bn" ? `🚀 কন্ট্রিবিউশন জমা হয়েছে! অ্যাপ্রুভ হলেই ${rewardCourseCode} কোর্সটি ৬ মাসের জন্য আনলক হবে।` : `🚀 Submission received! ${rewardCourseCode} will be unlocked for 6 months upon review.`)
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 py-8 px-3 sm:px-6 lg:px-8 selection:bg-amber-500/30 selection:text-amber-200">
      
      {/* Top Prototype Floating Notification Banner */}
      <div className="max-w-5xl mx-auto mb-6">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-emerald-500/15 to-blue-500/15 border border-amber-500/30 shadow-lg backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
            <div className="space-y-0.5">
              <span className="font-extrabold text-amber-400 uppercase tracking-wider text-[10px] block">
                Interactive Design Prototype (Demo Mode)
              </span>
              <p className="text-slate-300 text-[11px] sm:text-xs">
                {language === "bn"
                  ? "নতুন ক্রেডিট ওয়ালেট ও ১-কোর্স আনলক মডেলের লাইভ ডেমো। মেইন কোড সম্পূর্ণ অপরিবর্তিত রয়েছে।"
                  : "Live preview of the new 10-Credit Wallet & 1-Course Unlock model. Production contribute code is untouched."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/contribute"
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-[11px] border border-white/10 transition-all flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "বর্তমান পেজ দেখুন" : "View Live /contribute"}</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto space-y-8">

        {/* HERO BANNER: Modern Dark Glassmorphism with Dual Gold & Emerald Accent */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900/90 to-emerald-950/40 border border-slate-800 shadow-2xl p-6 sm:p-8 md:p-10">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-gradient-to-br from-amber-500/10 via-emerald-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "নতুন ক্রেডিট সিস্টেম ও রিওয়ার্ড" : "New Credit System & Rewards"}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight leading-tight">
              {language === "bn" ? (
                <>
                  স্টাডি মেটেরিয়াল দিন — পান{" "}
                  <span className="bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 bg-clip-text text-transparent">
                    ১০ ক্রেডিট
                  </span>{" "}
                  অথবা{" "}
                  <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                    ১টি কোর্স ৬ মাস ফ্রি!
                  </span>
                </>
              ) : (
                <>
                  Upload Study Materials — Earn{" "}
                  <span className="bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 bg-clip-text text-transparent">
                    10 Credits
                  </span>{" "}
                  or{" "}
                  <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                    Unlock 1 Course for 6 Months Free!
                  </span>
                </>
              )}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              {language === "bn"
                ? "ক্লাস টেস্ট, মিডটার্ম, ফাইনাল প্রশ্ন বা লেকচার নোটস শেয়ার করে স্টুডেন্টদের সাহায্য করুন। কন্ট্রিবিউশন অ্যাপ্রুভ হলেই আপনার ওয়ালেটে জমা হবে ১০ ক্রেডিট, অথবা তাৎক্ষণিক ১টি কোর্স পুরো ৬ মাসের (১টি সম্পূর্ণ সেমিস্টার) জন্য আনলক হবে!"
                : "Contribute handwritten notes, CTs, or past exam papers. Once verified by our faculty review team, choose to bank 10 Credits in your personal NoteLagbe Wallet or instantly unlock 1 course for 6 full months (180 days)!"}
            </p>

            {/* 4 Feature Pills */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
              <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Coins className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block font-bold leading-none">১ কন্ট্রিবিউশন</span>
                  <span className="text-xs font-black text-amber-300 truncate block mt-0.5">১০ ক্রেডিট</span>
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block font-bold leading-none">১০ ক্রেডিটে</span>
                  <span className="text-xs font-black text-emerald-300 truncate block mt-0.5">১ কোর্স আনলক</span>
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block font-bold leading-none">ভ্যালিডিটি</span>
                  <span className="text-xs font-black text-blue-300 truncate block mt-0.5">৬ মাস (১৮০ দিন)</span>
                </div>
              </div>

              <div className="p-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-slate-400 block font-bold leading-none">পরবর্তী সেমিস্টারে</span>
                  <span className="text-xs font-black text-purple-300 truncate block mt-0.5">১-ক্লিক ব্যবহার</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STEP PROGRESS BAR */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveStep(1)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeStep === 1
                  ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white/20 text-white flex items-center justify-center text-[10px] font-black">
                1
              </span>
              <span>{language === "bn" ? "ধাপ ১: মেটেরিয়াল আপলোড" : "Step 1: Upload Material"}</span>
            </button>

            <span className="text-slate-600">➔</span>

            <button
              onClick={() => setActiveStep(2)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeStep === 2
                  ? "bg-gradient-to-r from-amber-500 to-emerald-600 text-white shadow-md shadow-amber-500/20"
                  : "bg-slate-800/80 text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white/20 text-white flex items-center justify-center text-[10px] font-black">
                2
              </span>
              <span>{language === "bn" ? "ধাপ ২: আপনার পছন্দসই রিওয়ার্ড" : "Step 2: Choose Your Reward"}</span>
              <span className="text-[9px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-full uppercase ml-1">
                New
              </span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 font-bold hidden sm:block">
            {activeStep === 1 ? "৫০% সম্পন্ন" : "১০০% সম্পন্ন • ফাইনাল সাবমিশন"}
          </div>
        </div>

        {/* STEP 1 PREVIEW CONTAINER */}
        {activeStep === 1 && (
          <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>ধাপ ১: আপনি যা কন্ট্রিবিউট করছেন</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  আপনার ডিপার্টমেন্ট, কোর্স, ফাইল ও শিক্ষকের নাম নির্বাচন করুন।
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">ডিপার্টমেন্ট</span>
                <span className="font-black text-white text-sm mt-0.5 block">{dept}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">কোর্স কোড</span>
                <span className="font-black text-white text-sm mt-0.5 block">{materialCourse}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">মেটেরিয়ালের ধরন</span>
                <span className="font-black text-white text-sm mt-0.5 block">{materialType}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/80 border border-slate-700/80">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">কোর্স শিক্ষক</span>
                <span className="font-black text-white text-sm mt-0.5 block">{facultyName}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-emerald-300 block">
                    ফাইল সফলভাবে আপলোড হয়েছে (১টি A4 PDF - 1.2 MB)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    CSE281_Summer_2026_Final_Preotee.pdf • আনলিমিটেড সাইজ ভেরিফাইড
                  </span>
                </div>
              </div>
              <button
                onClick={() => setActiveStep(2)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 transition-all flex items-center gap-2 cursor-pointer"
              >
                <span>ধাপ ২-এ যান (রিওয়ার্ড নির্বাচন)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: THE NEW REWARD & CREDIT CENTER (MAIN PROTOTYPE) */}
        {activeStep === 2 && (
          <div className="space-y-6 animate-in fade-in duration-300">

            {/* Step 1 Recap Summary Card */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-black text-slate-300">
                  {language === "bn" ? "কন্ট্রিবিউশন সারাংশ:" : "Submission Recap:"}
                </span>
                <span className="text-xs font-bold text-white bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                  {materialCourse} • {materialType} • {facultyName}
                </span>
              </div>
              <button
                onClick={() => setActiveStep(1)}
                className="text-xs font-bold text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{language === "bn" ? "মেটেরিয়াল পরিবর্তন করুন" : "Edit Details"}</span>
              </button>
            </div>

            {/* MAIN REWARD PREFERENCE SELECTOR (THE STAR FEATURE) */}
            <div className="p-6 sm:p-8 rounded-3xl bg-slate-900/80 border border-slate-800 shadow-xl space-y-6">
              
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Gift className="w-5 h-5 text-amber-400" />
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    {language === "bn"
                      ? "আপনার উপহার গ্রহণের মাধ্যম বেছে নিন"
                      : "Choose How You Want to Receive Your Reward"}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {language === "bn"
                    ? "সব স্টুডেন্টের এখনই কোর্স আনলক করার প্রয়োজন নাও হতে পারে। আপনি চাইলে ১০ ক্রেডিট নিজের ওয়ালেটে জমা রাখতে পারেন, অথবা এখনই যেকোনো ১টি কোর্স ৬ মাসের জন্য সরাসরি আনলক করে নিতে পারেন।"
                    : "Not every student needs a course unlocked today. You can bank 10 Credits in your personal wallet for future semesters, or immediately unlock 1 course for 6 months."}
                </p>
              </div>

              {/* 2 Interactive Modern Cards (Option A: Wallet vs Option B: Instant Course) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                {/* CARD 1: 🪙 NoteLagbe Credit Wallet (Recommended) */}
                <div
                  onClick={() => setRewardMode("wallet")}
                  className={`relative p-5 sm:p-6 rounded-2xl cursor-pointer transition-all border-2 text-left group ${
                    rewardMode === "wallet"
                      ? "bg-gradient-to-br from-amber-500/10 via-slate-900 to-amber-950/20 border-amber-500 shadow-xl shadow-amber-500/10 ring-2 ring-amber-500/20"
                      : "bg-slate-800/40 hover:bg-slate-800/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {/* Top Badge */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow-sm flex items-center gap-1">
                      <Star className="w-3 h-3 fill-slate-950" />
                      <span>{language === "bn" ? "সর্বাধিক জনপ্রিয় ও ফ্লেক্সিবল" : "Most Popular & Flexible"}</span>
                    </span>

                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      rewardMode === "wallet"
                        ? "border-amber-400 bg-amber-400 text-slate-950"
                        : "border-slate-600 bg-transparent"
                    }`}>
                      {rewardMode === "wallet" && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-extrabold text-sm sm:text-base text-white">
                        {language === "bn" ? "NoteLagbe ক্রেডিট ওয়ালেটে জমা রাখুন" : "Store in NoteLagbe Credit Wallet"}
                      </h3>
                      <p className="text-xs text-amber-300 font-bold">
                        🪙 ১০ ক্রেডিট (ভ্যালু: ১টি পূর্ণাঙ্গ কোর্স আনলক)
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>মেয়াদ: পুরো ৬ মাস (১৮০ দিন) ভ্যালিডিটি থাকবে</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>পরবর্তী সেমিস্টারে যেকোনো কোর্সে ১-ক্লিকে ব্যবহারযোগ্য</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>কোনো তাড়াহুড়ো নেই, কোনো কোর্স লস হবে না</span>
                    </div>
                  </div>
                </div>

                {/* CARD 2: 🎓 Instant 1 Course Unlock (Direct Reward) */}
                <div
                  onClick={() => setRewardMode("course")}
                  className={`relative p-5 sm:p-6 rounded-2xl cursor-pointer transition-all border-2 text-left group ${
                    rewardMode === "course"
                      ? "bg-gradient-to-br from-emerald-500/10 via-slate-900 to-emerald-950/20 border-emerald-500 shadow-xl shadow-emerald-500/10 ring-2 ring-emerald-500/20"
                      : "bg-slate-800/40 hover:bg-slate-800/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {/* Top Badge */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {language === "bn" ? "তাৎক্ষণিক সেমিস্টার পাস" : "Instant Semester Pass"}
                    </span>

                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      rewardMode === "course"
                        ? "border-emerald-400 bg-emerald-400 text-slate-950"
                        : "border-slate-600 bg-transparent"
                    }`}>
                      {rewardMode === "course" && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-extrabold text-sm sm:text-base text-white">
                        {language === "bn" ? "এখনই ১টি কোর্স আনলক করুন" : "Unlock 1 Course Right Now"}
                      </h3>
                      <p className="text-xs text-emerald-300 font-bold">
                        🔓 ৬ মাসের অ্যাক্সেস (১৮০ দিন / ১ সেমিস্টার)
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-800/80 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>অ্যাপ্রুভ হওয়ার সাথে সাথে সিলেক্টেড কোর্স আনলক</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>চলতি সেমিস্টারে যারা নির্দিষ্ট বিষয় পড়তে চান তাদের জন্য উপযুক্ত</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 text-[11px]">
                      <CheckCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>নির্দিষ্ট শিক্ষকের সব হ্যান্ডনোট ও প্রশ্ন দেখা যাবে</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* DYNAMIC CONTENT BASED ON SELECTED MODE */}
              
              {/* If Wallet Mode is chosen */}
              {rewardMode === "wallet" && (
                <div className="p-5 sm:p-6 rounded-2xl bg-amber-500/5 border border-amber-500/25 space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Coins className="w-5 h-5 text-amber-400" />
                      <h4 className="font-extrabold text-sm text-white">
                        {language === "bn" ? "🪙 আপনার ওয়ালেট ড্যাশবোর্ড কেমন দেখাবে:" : "🪙 How Your Wallet Will Look:"}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      Live Interactive Simulation
                    </span>
                  </div>

                  {/* Interactive Live Wallet Card */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 flex items-center justify-center font-black text-base shadow-lg shadow-amber-500/25 shrink-0">
                        🪙
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                          NoteLagbe Wallet Balance
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-black text-amber-300">
                            {simulatedWalletBalance} Credits
                          </span>
                          <span className="text-[11px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                            = {Math.floor(simulatedWalletBalance / 10)} Course Unlock Available
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right w-full sm:w-auto border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                      <span className="text-[10px] text-slate-400 block font-bold">ভ্যালিডিটি স্ট্যাটাস</span>
                      <span className="text-xs font-black text-blue-300 flex items-center justify-end gap-1">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>১৮০ দিন বাকি (স্বয়ংক্রিয় এক্সপায়ার ট্র্যাকিং)</span>
                      </span>
                    </div>
                  </div>

                  {/* Interactive Simulation: Spend 10 Credits on Course Page */}
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Info className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="text-slate-300">
                        {isCourseUnlockedSimulated
                          ? "✅ টেস্ট সম্পন্ন: ১০ ক্রেডিট খরচ করে কোর্স আনলক হয়েছে!"
                          : "টেস্ট করে দেখুন: আগামী সেমিস্টারে কোর্স পেজে গিয়ে কীভাবে ১-ক্লিকে ১০ ক্রেডিট খরচ করে আনলক করবেন:"}
                      </span>
                    </div>
                    {!isCourseUnlockedSimulated ? (
                      <button
                        onClick={handleSimulateUnlock}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs transition-all shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>১-ক্লিকে ১০ ক্রেডিটে CSE311 আনলক টেস্ট</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setIsCourseUnlockedSimulated(false);
                          setSimulatedWalletBalance(10);
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        রিসেট টেস্ট
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* If Instant 1 Course Mode is chosen */}
              {rewardMode === "course" && (
                <div className="p-5 sm:p-6 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 space-y-4 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-emerald-400" />
                      <h4 className="font-extrabold text-sm text-white">
                        {language === "bn"
                          ? "🎁 আপনার পছন্দের ১টি কোর্স ও নির্দিষ্ট শিক্ষক বেছে নিন (৬ মাস ফ্রি):"
                          : "🎁 Choose 1 Course & Faculty to Unlock for 6 Months Free:"}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      ১৮০ দিন ফ্রি পাস
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                    {/* Course selector */}
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-bold text-slate-300 block">
                        ফ্রি আনলক কোর্স <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={rewardCourseCode}
                        onChange={(e) => setRewardCourseCode(e.target.value)}
                        className="w-full py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-bold focus:outline-none focus:border-emerald-500"
                      >
                        {mockCourses.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} — {c.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Faculty selector */}
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-bold text-slate-300 block">
                        নির্দিষ্ট শিক্ষক নির্বাচন <span className="text-red-400">*</span>
                      </label>
                      <select
                        value={rewardTeacherId || ""}
                        onChange={(e) => setRewardTeacherId(Number(e.target.value))}
                        className="w-full py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700 text-white text-xs font-bold focus:outline-none focus:border-emerald-500"
                      >
                        {mockTeachers.map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.initial}] {t.name} ({t.designation})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      অ্যাডমিন আপনার মেটেরিয়াল অনুমোদন করার সাথে সাথে <strong>{rewardCourseCode}</strong> কোর্সের এই শিক্ষকের সব প্রিমিয়াম নোট পুরো ৬ মাসের জন্য ফ্রি হয়ে যাবে।
                    </span>
                  </div>
                </div>
              )}

              {/* ACTION BUTTON: SUBMIT CONTRIBUTION */}
              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>ধাপ ১-এ ফিরে যান</span>
                </button>

                <button
                  type="button"
                  onClick={handleSimulateSubmit}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black text-xs sm:text-sm shadow-xl shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {rewardMode === "wallet"
                      ? "কন্ট্রিবিউশন জমা দিন ও ১০ ক্রেডিট পান"
                      : `কন্ট্রিবিউশন জমা দিন ও ${rewardCourseCode} আনলক করুন`}
                  </span>
                </button>
              </div>

            </div>

            {/* LIVE PREVIEWS OF PRODUCTION INTEGRATION */}
            <div className="p-6 rounded-3xl bg-slate-900/50 border border-slate-800 space-y-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>মেইন ওয়েবসাইটে এটি কেমন দেখাবে (Navbar & Course Page Integration):</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Navbar Widget */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                    ১. টপ নেভবারে গোল্ডেন ওয়ালেট ব্যাজ
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <span className="font-extrabold text-white">NoteLagbe</span>
                    <div className="flex items-center gap-2">
                      <div className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-black text-xs flex items-center gap-1.5 shadow-sm shadow-amber-500/10 animate-pulse">
                        <span>🪙</span>
                        <span>১০ Credits</span>
                      </div>
                      <div className="w-6 h-6 rounded-full bg-blue-600 text-[10px] font-bold text-white flex items-center justify-center">
                        FR
                      </div>
                    </div>
                  </div>
                </div>

                {/* Course Page Widget */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                    ২. যেকোনো লকড কোর্স পেজে ১-ক্লিক আনলক বাটন
                  </span>
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-white block">CSE325 — Operating Systems</span>
                      <span className="text-[10px] text-slate-400">লকড কোর্স • ৬ মাসের পাস</span>
                    </div>
                    <button className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-black text-[11px] shadow-sm flex items-center gap-1">
                      <span>🪙 ১০ ক্রেডিটে আনলক</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}
