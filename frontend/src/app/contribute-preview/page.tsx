"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { api } from "@/lib/api";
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
  AlertTriangle,
  Gift, 
  Coins, 
  Wallet, 
  Calendar, 
  ShieldCheck, 
  Info, 
  Zap, 
  RotateCcw, 
  CheckCheck, 
  ArrowLeft, 
  GraduationCap 
} from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import SearchableCourseSelect, { sortCoursesNaturally } from "@/components/SearchableCourseSelect";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";

export default function ContributePreviewDemoPage() {
  const { user } = useAuth();
  const { language } = useLanguage();

  // Active form step: 2 by default so user can immediately inspect Step 2
  const [formStep, setFormStep] = useState<1 | 2>(2);

  // REWARD TYPE:
  // "instant_2_courses" is THE DEFAULT with the EXACT ORIGINAL text & layout!
  // "wallet_10_credits" is the alternative for students who want 10 credits (6 months / 1 course unlock)
  const [rewardOption, setRewardOption] = useState<"instant_2_courses" | "wallet_10_credits">("instant_2_courses");

  // Step 1 simulated details (What student is contributing)
  const [selectedDepartment] = useState("CSE");
  const [courseCode, setCourseCode] = useState("CSE281");
  const [resourceType, setResourceType] = useState("Final Exam Paper");
  const [semester, setSemester] = useState("Summer 2026");
  const [selectedTeacherName, setSelectedTeacherName] = useState("Faika Fairuj Preotee [FAFA]");

  // Step 2 Reward Course & Faculty Selections
  const [requestedCourseCode1, setRequestedCourseCode1] = useState("CSE311");
  const [requestedTeacherId1, setRequestedTeacherId1] = useState<number | string>(101);
  const [requestedCourseCode2, setRequestedCourseCode2] = useState("CSE325");
  const [requestedTeacherId2, setRequestedTeacherId2] = useState<number | string>(102);

  const [hasAttemptedFinalSubmit, setHasAttemptedFinalSubmit] = useState(false);
  const [courses, setCourses] = useState<any[]>([]);
  const [allTeachers, setAllTeachers] = useState<any[]>([]);

  // Load real courses and faculties from API
  useEffect(() => {
    api.courses
      .getAll()
      .then((res) => {
        const sorted = sortCoursesNaturally(res || []);
        if (sorted && sorted.length > 0) {
          setCourses(sorted);
        } else {
          setCourses([
            { id: 1, code: "CSE311", title: "Database Management Systems", department: "CSE", isAssigned: true },
            { id: 2, code: "CSE325", title: "Operating Systems & System Programming", department: "CSE", isAssigned: true },
            { id: 3, code: "CSE327", title: "Software Engineering & Architecture", department: "CSE", isAssigned: true },
            { id: 4, code: "CSE411", title: "Computer Networks & Security", department: "CSE", isAssigned: true },
            { id: 5, code: "CSE281", title: "Communication Theory", department: "CSE", isAssigned: true },
            { id: 6, code: "CSE245", title: "Data Structures & Algorithms", department: "CSE", isAssigned: true },
          ]);
        }
      })
      .catch(() => {
        setCourses([
          { id: 1, code: "CSE311", title: "Database Management Systems", department: "CSE", isAssigned: true },
          { id: 2, code: "CSE325", title: "Operating Systems & System Programming", department: "CSE", isAssigned: true },
          { id: 3, code: "CSE327", title: "Software Engineering & Architecture", department: "CSE", isAssigned: true },
          { id: 4, code: "CSE411", title: "Computer Networks & Security", department: "CSE", isAssigned: true },
        ]);
      });

    api.teachers
      .getAll()
      .then((data) => {
        if (data && data.length > 0) {
          setAllTeachers(data);
        } else {
          setAllTeachers([
            { id: 101, name: "Dr. Shahriar Rahman", initial: "SR", designation: "Associate Professor", department: "CSE" },
            { id: 102, name: "Faika Fairuj Preotee", initial: "FAFA", designation: "Lecturer", department: "CSE" },
            { id: 103, name: "Mohammad Rifat", initial: "MR", designation: "Assistant Professor", department: "CSE" },
            { id: 104, name: "Kazi Sadia", initial: "KS", designation: "Senior Lecturer", department: "CSE" },
          ]);
        }
      })
      .catch(() => {
        setAllTeachers([
          { id: 101, name: "Dr. Shahriar Rahman", initial: "SR", designation: "Associate Professor", department: "CSE" },
          { id: 102, name: "Faika Fairuj Preotee", initial: "FAFA", designation: "Lecturer", department: "CSE" },
          { id: 103, name: "Mohammad Rifat", initial: "MR", designation: "Assistant Professor", department: "CSE" },
        ]);
      });
  }, []);

  const rewardCourses = useMemo(() => {
    return courses.filter((c) => !c.department || c.department.toUpperCase() === selectedDepartment.toUpperCase());
  }, [courses, selectedDepartment]);

  // Teachers for Course 1
  const req1Teachers = useMemo(() => {
    if (!requestedCourseCode1) return [];
    const foundCourse = courses.find((c) => c.code?.toLowerCase() === requestedCourseCode1.toLowerCase());
    if (foundCourse?.teachers && Array.isArray(foundCourse.teachers) && foundCourse.teachers.length > 0) {
      return foundCourse.teachers;
    }
    return allTeachers.filter((t) => !t.department || t.department.toUpperCase() === selectedDepartment.toUpperCase());
  }, [requestedCourseCode1, courses, allTeachers, selectedDepartment]);

  // Teachers for Course 2
  const req2Teachers = useMemo(() => {
    if (!requestedCourseCode2) return [];
    const foundCourse = courses.find((c) => c.code?.toLowerCase() === requestedCourseCode2.toLowerCase());
    if (foundCourse?.teachers && Array.isArray(foundCourse.teachers) && foundCourse.teachers.length > 0) {
      return foundCourse.teachers;
    }
    return allTeachers.filter((t) => !t.department || t.department.toUpperCase() === selectedDepartment.toUpperCase());
  }, [requestedCourseCode2, courses, allTeachers, selectedDepartment]);

  const handleRequestedCourse1Change = (val: string) => {
    setRequestedCourseCode1(val);
    const found = courses.find((c) => c.code?.toLowerCase() === val.toLowerCase());
    if (found?.teachers && found.teachers.length > 0) {
      setRequestedTeacherId1(found.teachers[0].id);
    } else {
      setRequestedTeacherId1("");
    }
  };

  const handleRequestedCourse2Change = (val: string) => {
    setRequestedCourseCode2(val);
    const found = courses.find((c) => c.code?.toLowerCase() === val.toLowerCase());
    if (found?.teachers && found.teachers.length > 0) {
      setRequestedTeacherId2(found.teachers[0].id);
    } else {
      setRequestedTeacherId2("");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedFinalSubmit(true);

    if (rewardOption === "instant_2_courses") {
      if (!requestedCourseCode1 || !requestedTeacherId1 || !requestedCourseCode2 || !requestedTeacherId2) {
        toast.error(
          language === "bn"
            ? "৩ মাসের ফ্রি অ্যাক্সেস পেতে অবশ্যই ২টি পছন্দের কোর্স এবং উভয় কোর্সের শিক্ষক নির্বাচন করুন।"
            : "Please choose both 2 reward courses and their assigned faculties to unlock 3 months free access."
        );
        return;
      }
      if (requestedCourseCode1.toLowerCase() === requestedCourseCode2.toLowerCase()) {
        toast.error(
          language === "bn"
            ? "দয়া করে দুটি ভিন্ন কোর্স নির্বাচন করুন (একই কোর্স দুইবার নেওয়া যাবে না)।"
            : "Please select two different courses."
        );
        return;
      }
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      toast.success(
        language === "bn"
          ? `🎉 কন্ট্রিবিউশন সফলভাবে জমা হয়েছে! ভেরিফাই হলেই ${requestedCourseCode1} ও ${requestedCourseCode2} ৩ মাসের জন্য আনলক হয়ে যাবে!`
          : `🎉 Submitted! ${requestedCourseCode1} and ${requestedCourseCode2} will unlock for 3 months upon review.`
      );
    } else {
      confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      toast.success(
        language === "bn"
          ? "🎉 কন্ট্রিবিউশন জমা হয়েছে! ভেরিফাই হলেই আপনার ওয়ালেটে ১০ ক্রেডিট জমা হবে (মেয়াদ ৬ মাস, যেকোনো ১টি কোর্স আনলকযোগ্য)!"
          : "🎉 Submitted! 10 Credits will be stored in your NoteLagbe Wallet (Valid for 6 months, unlocks 1 course)."
      );
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-slate-900 dark:text-slate-100 selection:bg-emerald-500/30">
      
      {/* Top Demo Context Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-blue-500/15 to-purple-500/15 border border-emerald-500/30 shadow-md backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
          <div>
            <span className="font-extrabold text-emerald-400 uppercase tracking-wider text-[10px] block">
              Interactive Design Preview (Exact Original + Credit Toggle)
            </span>
            <p className="text-slate-300 text-[11px] sm:text-xs">
              {language === "bn"
                ? "ডিফল্টভাবে আগের সম্পূর্ণ ২-কোর্স আনলক অপশন বহাল রয়েছে। উপরে একটি সুইচার দিয়ে ১০ ক্রেডিট ওয়ালেট বেছে নেওয়া যাবে।"
                : "The exact original 2-course unlock UI is selected by default, with an optional switch to 10 Credits."}
            </p>
          </div>
        </div>
        <Link
          href="/contribute"
          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-[11px] border border-white/10 transition-all flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{language === "bn" ? "মেইন /contribute পেজ" : "Main /contribute Page"}</span>
        </Link>
      </div>

      {/* 1. Header Banner (Exact Original Layout & Text) */}
      <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white shadow-xl space-y-3">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider backdrop-blur-sm">
          <Sparkles className="w-3.5 h-3.5" /> {language === "bn" ? "শিক্ষার্থীদের অ্যাকাডেমিক অবদান" : "Peer Academic Crowdsourcing"}
        </span>
        <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
          {language === "bn"
            ? "পড়াশোনার ম্যাটেরিয়াল আপলোড করুন — ২টি কোর্স ৩ মাসের জন্য ফ্রিতে আনলক করুন!"
            : "Upload Study Materials — Unlock 2 Courses for 3 Months Free!"}
        </h1>
        <p className="text-xs sm:text-sm text-emerald-50 leading-relaxed max-w-2xl">
          {language === "bn"
            ? "সাউথইস্ট বিশ্ববিদ্যালয়ের সহপাঠীদের সহযোগিতার লক্ষ্যে হস্তলিখিত লেকচার নোট, ক্লাস টেস্ট (CT/Quiz), মিডটার্ম বা ফাইনাল পরীক্ষার প্রশ্ন আপলোড করুন। অ্যাডমিন ভেরিফাই করলেই আপনার পছন্দের যেকোনো ২টি কোর্স ১টি পূর্ণ সেমিস্টারের (৩ মাস / ৯০ দিন) জন্য সম্পূর্ণ বিনামূল্যে আনলক হয়ে যাবে।"
            : "Contribute handwritten lecture notes, class tests (CT/Quiz), midterm questions, or final papers to help fellow Southeast University students. Once verified by our faculty review team, your 2 chosen courses will be unlocked for 3 months (1 Full Semester / 90 Days) completely free!"}
        </p>
      </div>

      {/* 2. Main Upload Form Container */}
      <div id="submission-form-container" className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl space-y-6 scroll-mt-20">
        
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              {language === "bn" ? "অ্যাকাডেমিক ম্যাটেরিয়াল সাবমিশন ফর্ম" : "Academic Submission Form"}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {language === "bn" ? "* চিহ্নিত তথ্য দেওয়া বাধ্যতামূলক" : "* Required fields"}
          </span>
        </div>

        {/* 2-Step Interactive Progress Bar */}
        <div className="p-3 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 dark:bg-emerald-400/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                {formStep === 1
                  ? (language === "bn" ? "ধাপ ১ / ৩" : "STEP 1 OF 3")
                  : (language === "bn" ? "ধাপ ২ / ৩" : "STEP 2 OF 3")}
              </span>
              <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                {formStep === 1
                  ? (language === "bn" ? "১. ম্যাটেরিয়ালের বিবরণ ও ফাইল" : "1. Material Details & Upload")
                  : (language === "bn" ? "২. আপনার পছন্দের ফ্রি উপহার" : "2. Choose Free Reward Courses")}
              </span>
            </div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              {formStep === 1
                ? (language === "bn" ? "৫০% সম্পন্ন • পরবর্তী ধাপে রিওয়ার্ড" : "50% Completed • Rewards Next")
                : (language === "bn" ? "১০০% চূড়ান্ত ধাপ • নিশ্চিতকরণ" : "100% Final Step • Confirmation")}
            </span>
          </div>

          {/* Visual Progress Line */}
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 h-full rounded-full transition-all duration-300 ease-out"
              style={{ width: formStep === 1 ? "50%" : "100%" }}
            />
          </div>

          {/* Clickable Step Pills */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setFormStep(1)}
              className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer flex items-center gap-2.5 ${
                formStep === 1
                  ? "bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-500/60 text-emerald-950 dark:text-emerald-200 font-bold shadow-xs ring-1 ring-emerald-500/30"
                  : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
              }`}
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                formStep === 1
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-emerald-600/20 text-emerald-600 dark:text-emerald-400"
              }`}>
                {formStep === 2 ? <Check className="w-3.5 h-3.5" /> : "1"}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-black truncate leading-tight">
                  {language === "bn" ? "ধাপ ১: ম্যাটেরিয়াল আপলোড" : "Step 1: Upload Material"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {courseCode ? `${courseCode} • ${resourceType}` : (language === "bn" ? "কোর্স ও ফাইল দিন" : "Course & file details")}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormStep(2)}
              className={`p-2.5 rounded-xl text-left border transition-all flex items-center gap-2.5 ${
                formStep === 2
                  ? "bg-emerald-500/10 dark:bg-emerald-950/40 border-emerald-500/60 text-emerald-950 dark:text-emerald-200 font-bold shadow-xs ring-1 ring-emerald-500/30"
                  : "bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
              }`}
            >
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                formStep === 2
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-slate-200 dark:bg-slate-700 text-slate-500"
              }`}>
                2
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-black truncate leading-tight">
                  {language === "bn" ? "ধাপ ২: ফ্রি উপহার নির্বাচন" : "Step 2: Choose Free Reward"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {rewardOption === "instant_2_courses"
                    ? `${requestedCourseCode1 || "কোর্স ১"} + ${requestedCourseCode2 || "কোর্স ২"}`
                    : (language === "bn" ? "১০ ক্রেডিট ওয়ালেট (৬ মাস)" : "10 Credits Wallet (6 Mos)")}
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* STEP 1 DETAILS (View mode for demo) */}
        {formStep === 1 && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">ডিপার্টমেন্ট</span>
                <span className="font-black text-slate-900 dark:text-white text-sm mt-0.5 block">{selectedDepartment}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">কোর্স কোড</span>
                <span className="font-black text-slate-900 dark:text-white text-sm mt-0.5 block">{courseCode}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">মেটেরিয়ালের ধরন</span>
                <span className="font-bold text-slate-900 dark:text-white text-sm mt-0.5 block">{resourceType}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">কোর্স শিক্ষক</span>
                <span className="font-bold text-slate-900 dark:text-white text-sm mt-0.5 block">{selectedTeacherName}</span>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-xs text-slate-800 dark:text-slate-200 font-bold">
                  ফাইল সংযুক্ত রয়েছে: <strong>CSE281_Summer_2026_Final_Preotee.pdf</strong> (1.2 MB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFormStep(2)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <span>পরবর্তী ধাপ: আপনার উপহার বেছে নিন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: REWARD SELECTION (EXACT ORIGINAL LOGIC + CLEAN CREDIT SWITCHER) */}
        {formStep === 2 && (
          <div className="space-y-6 animate-in fade-in duration-300">

            {/* Step 1 Recap Summary Card (Exact Original) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-50 to-blue-50/30 dark:from-slate-800/60 dark:to-slate-900 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "ধাপ ১ সারাংশ: আপনি যা আপলোড করছেন" : "Step 1 Recap: What You Are Contributing"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormStep(1)}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{language === "bn" ? "তথ্য বা ফাইল পরিবর্তন করুন" : "Edit Details or File"}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    {language === "bn" ? "ডিপার্টমেন্ট ও কোর্স" : "Dept & Course"}
                  </span>
                  <span className="font-black text-slate-900 dark:text-white truncate block mt-0.5">
                    {courseCode} ({selectedDepartment})
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    {language === "bn" ? "ম্যাটেরিয়ালের ধরন" : "Resource Type"}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5">
                    {resourceType}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    {language === "bn" ? "কোর্স শিক্ষক" : "Faculty"}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5">
                    {selectedTeacherName}
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    {language === "bn" ? "সেমিস্টার" : "Semester"}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white truncate block mt-0.5">
                    {semester}
                  </span>
                </div>
              </div>
            </div>

            {/* SLEEK TOP REWARD SWITCHER (OPTION A: DEFAULT 2 COURSES VS OPTION B: 10 CREDITS) */}
            <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row gap-1.5 shadow-inner">
              
              {/* TAB 1: 🎁 2 COURSES UNLOCK (SELECTED BY DEFAULT) */}
              <button
                type="button"
                onClick={() => setRewardOption("instant_2_courses")}
                className={`flex-1 py-3 px-4 rounded-xl text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  rewardOption === "instant_2_courses"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-black shadow-md border border-emerald-500/40 ring-1 ring-emerald-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    rewardOption === "instant_2_courses"
                      ? "bg-emerald-500 text-white shadow-xs"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-500"
                  }`}>
                    <Gift className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black truncate">
                        {language === "bn" ? "🎁 ২টি কোর্স আনলক (ডিফল্ট)" : "🎁 Unlock 2 Courses (Default)"}
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hidden sm:inline-block">
                        ৩ মাস ফ্রি
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {language === "bn" ? "পছন্দের ২টি কোর্স ৩ মাসের জন্য ফ্রি" : "2 Courses unlocked for 3 months"}
                    </p>
                  </div>
                </div>

                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  rewardOption === "instant_2_courses"
                    ? "border-emerald-500 bg-emerald-500 text-white"
                    : "border-slate-400 dark:border-slate-600"
                }`}>
                  {rewardOption === "instant_2_courses" && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
              </button>

              {/* TAB 2: 🪙 10 CREDITS IN WALLET (6 MONTHS TIME • 1 COURSE UNLOCK) */}
              <button
                type="button"
                onClick={() => setRewardOption("wallet_10_credits")}
                className={`flex-1 py-3 px-4 rounded-xl text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  rewardOption === "wallet_10_credits"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-black shadow-md border border-amber-500/40 ring-1 ring-amber-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    rewardOption === "wallet_10_credits"
                      ? "bg-amber-500 text-slate-950 shadow-xs"
                      : "bg-slate-200 dark:bg-slate-700 text-slate-500"
                  }`}>
                    <Coins className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black truncate">
                        {language === "bn" ? "🪙 ১০ ক্রেডিট ওয়ালেটে জমা রাখুন" : "🪙 Save 10 Credits to Wallet"}
                      </span>
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 hidden sm:inline-block">
                        ৬ মাস মেয়াদ
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {language === "bn" ? "পরবর্তী সেমিস্টারের জন্য • ১ কোর্স আনলক" : "For next semester • 1 Course unlock"}
                    </p>
                  </div>
                </div>

                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  rewardOption === "wallet_10_credits"
                    ? "border-amber-500 bg-amber-500 text-slate-950"
                    : "border-slate-400 dark:border-slate-600"
                }`}>
                  {rewardOption === "wallet_10_credits" && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                </div>
              </button>

            </div>

            {/* CASE 1: 🎁 IF "INSTANT 2 COURSES" IS SELECTED (EXACT ORIGINAL LOGIC & TEXT — NO CHANGE) */}
            {rewardOption === "instant_2_courses" && (
              <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border-2 border-dashed border-emerald-500/40 space-y-5 animate-in fade-in duration-200">
                
                {/* Header (Exact Original) */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Gift className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="font-extrabold text-xs sm:text-sm text-emerald-950 dark:text-emerald-200">
                      {language === "bn"
                        ? "🎁 আপনার ফ্রি উপহার: পছন্দের ২টি কোর্স ও নির্দিষ্ট শিক্ষক বেছে নিন (৩ মাস সম্পূর্ণ ফ্রি)"
                        : "🎁 Your Free Gift: Unlock Any 2 Courses with Specific Faculty (3 Months Free)"}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 bg-white dark:bg-emerald-900/80 px-2.5 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-700 shadow-xs">
                      {selectedDepartment} {language === "bn" ? "ডিপার্টমেন্ট" : "Dept"} ({rewardCourses.length} {language === "bn" ? "কোর্স উপলব্ধ" : "courses"})
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-full">
                      {language === "bn" ? "১ সেমিস্টার (৯০ দিন) ফ্রি!" : "1 Full Semester Free!"}
                    </span>
                  </div>
                </div>

                {/* Visual Distinction & Guidance Card (Contributing Course vs Reward Gifts) (Exact Original) */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-emerald-400/30 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div className="text-left min-w-0">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                        {language === "bn" ? "১. আপনি যেটির নোট দিচ্ছেন" : "1. What You Contribute"}
                      </span>
                      <span className="text-xs font-black text-slate-900 dark:text-white truncate block">
                        {courseCode ? `${courseCode}` : (language === "bn" ? "উপরে কোর্স নির্বাচন করুন" : "Select course above first")}
                      </span>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center text-emerald-500 dark:text-emerald-400 font-black text-base">
                    ➔
                  </div>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto bg-emerald-500/10 dark:bg-emerald-950/40 p-2 sm:px-3 rounded-xl border border-emerald-500/20">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                      <Gift className="w-4 h-4" />
                    </div>
                    <div className="text-left min-w-0">
                      <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300 block tracking-wider">
                        {language === "bn" ? "২. উপহারে ফ্রিতে পাবেন" : "2. What You Unlock for Free"}
                      </span>
                      <span className="text-xs font-black text-emerald-800 dark:text-emerald-200 truncate block">
                        {requestedCourseCode1 && requestedCourseCode2 && requestedTeacherId1 && requestedTeacherId2
                          ? `${requestedCourseCode1} + ${requestedCourseCode2} (৩ মাস ফ্রি)`
                          : requestedCourseCode1 && requestedCourseCode2
                          ? `${requestedCourseCode1} + ${requestedCourseCode2}`
                          : (language === "bn" ? "নিচে ২টি ভিন্ন কোর্স ও শিক্ষক সিলেক্ট করুন" : "Pick 2 courses & faculties below")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Explanatory helper box (Exact Original) */}
                <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-white/60 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                  {language === "bn"
                    ? `💡 নির্দেশিকা: আপনি আগামী সেমিস্টারে যে ২টি কোর্স পড়তে চান সেগুলো এবং আপনার পছন্দের শিক্ষক নির্বাচন করুন। প্রতিটি কোর্সের জন্য শুধুমাত্র সেই কোর্সে অ্যাসাইনকৃত শিক্ষক তালিকা থেকে নির্বাচন করতে পারবেন। অ্যাডমিন ভেরিফাই করলেই ওই শিক্ষকের ম্যাটেরিয়াল ৩ মাসের জন্য সম্পূর্ণ ফ্রিতে আনলক হয়ে যাবে!`
                    : `💡 Guidance: Choose any 2 upcoming courses you plan to study and their specific instructor. Only instructors assigned to each course will be selectable. Once verified, materials for those instructors will unlock for 3 months free!`}
                </p>

                {/* Reward 1 & 2 Cards (Exact Original) */}
                <div className="space-y-4">
                  
                  {/* REWARD 1: Course + Faculty (Exact Original) */}
                  <div className="p-4 sm:p-4.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-emerald-500/30 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-black text-xs flex items-center justify-center border border-emerald-500/30">
                          1
                        </span>
                        <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                          {language === "bn" ? "১ম ফ্রি পুরস্কার (কোর্স ও শিক্ষক)" : "1st Free Reward (Course & Faculty)"} <span className="text-red-500">*</span>
                        </h4>
                      </div>
                      {requestedCourseCode1 && (
                        <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                          {req1Teachers.length} {language === "bn" ? "জন শিক্ষক অ্যাসাইন" : "faculty assigned"}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                      {/* 1st Reward Course */}
                      <div>
                        <SearchableCourseSelect
                          label={language === "bn" ? "১ম ফ্রি কোর্স (আপনার উপহার)" : "1st Free Course (Your Reward)"}
                          required
                          value={requestedCourseCode1}
                          onChange={handleRequestedCourse1Change}
                          courses={rewardCourses}
                          placeholder={language === "bn" ? `${selectedDepartment} ১ম ফ্রি উপহার কোর্স খুঁজুন...` : "Search 1st free reward course..."}
                          variant="reward"
                          disabledCodes={[
                            ...(courseCode
                              ? [{
                                  code: courseCode,
                                  reason: language === "bn" ? "আপলোড করা কোর্স (অন্য কোর্স নিন)" : "Currently Uploading (Pick another)",
                                }]
                              : []),
                            ...(requestedCourseCode2
                              ? [{
                                  code: requestedCourseCode2,
                                  reason: language === "bn" ? "২য় কোর্সে নির্বাচিত" : "Chosen as 2nd",
                                }]
                              : []),
                          ]}
                          disabledCodeReason={language === "bn" ? "অনুপলব্ধ" : "Unavailable"}
                          language={language}
                        />
                      </div>

                      {/* 1st Reward Faculty */}
                      <div>
                        <SearchableTeacherSelect
                          label={language === "bn" ? "১ম ফ্রি শিক্ষক/ফ্যাকাল্টি (আপনার উপহার)" : "1st Free Faculty (Your Reward)"}
                          required
                          value={requestedTeacherId1 ? Number(requestedTeacherId1) : ""}
                          onChange={(val) => setRequestedTeacherId1(val)}
                          teachers={req1Teachers}
                          variant="reward"
                          allowGeneral={false}
                          disabled={!requestedCourseCode1 || req1Teachers.length === 0}
                          placeholder={
                            !requestedCourseCode1
                              ? (language === "bn" ? "প্রথমে ১ম কোর্স সিলেক্ট করুন" : "Select 1st course first")
                              : req1Teachers.length === 0
                              ? (language === "bn" ? "কোনো শিক্ষক অ্যাসাইন নেই — অন্য কোর্স বেছে নিন" : "No faculty assigned — pick another course")
                              : (language === "bn" ? "শিক্ষক/ফ্যাকাল্টি বেছে নিন..." : "Select assigned faculty...")
                          }
                          language={language}
                        />
                      </div>
                    </div>
                  </div>

                  {/* REWARD 2: Course + Faculty (Exact Original) */}
                  <div className="p-4 sm:p-4.5 rounded-2xl bg-white/80 dark:bg-slate-900/70 border border-emerald-500/30 shadow-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-700 dark:text-teal-300 font-black text-xs flex items-center justify-center border border-teal-500/30">
                          2
                        </span>
                        <h4 className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                          {language === "bn" ? "২য় ফ্রি পুরস্কার (কোর্স ও শিক্ষক)" : "2nd Free Reward (Course & Faculty)"} <span className="text-red-500">*</span>
                        </h4>
                      </div>
                      {requestedCourseCode2 && (
                        <span className="text-[11px] font-mono font-bold text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 px-2.5 py-0.5 rounded-full border border-teal-500/20">
                          {req2Teachers.length} {language === "bn" ? "জন শিক্ষক অ্যাসাইন" : "faculty assigned"}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                      {/* 2nd Reward Course */}
                      <div>
                        <SearchableCourseSelect
                          label={language === "bn" ? "২য় ফ্রি কোর্স (আপনার উপহার)" : "2nd Free Course (Your Reward)"}
                          required
                          value={requestedCourseCode2}
                          onChange={handleRequestedCourse2Change}
                          courses={rewardCourses}
                          placeholder={language === "bn" ? `${selectedDepartment} ২য় ফ্রি উপহার কোর্স খুঁজুন...` : "Search 2nd free reward course..."}
                          variant="reward"
                          disabledCodes={[
                            ...(courseCode
                              ? [{
                                  code: courseCode,
                                  reason: language === "bn" ? "আপলোড করা কোর্স (অন্য কোর্স নিন)" : "Currently Uploading (Pick another)",
                                }]
                              : []),
                            ...(requestedCourseCode1
                              ? [{
                                  code: requestedCourseCode1,
                                  reason: language === "bn" ? "১ম কোর্সে নির্বাচিত" : "Chosen as 1st",
                                }]
                              : []),
                          ]}
                          disabledCodeReason={language === "bn" ? "অনুপলব্ধ" : "Unavailable"}
                          language={language}
                        />
                      </div>

                      {/* 2nd Reward Faculty */}
                      <div>
                        <SearchableTeacherSelect
                          label={language === "bn" ? "২য় ফ্রি শিক্ষক/ফ্যাকাল্টি (আপনার উপহার)" : "2nd Free Faculty (Your Reward)"}
                          required
                          value={requestedTeacherId2 ? Number(requestedTeacherId2) : ""}
                          onChange={(val) => setRequestedTeacherId2(val)}
                          teachers={req2Teachers}
                          variant="reward"
                          allowGeneral={false}
                          disabled={!requestedCourseCode2 || req2Teachers.length === 0}
                          placeholder={
                            !requestedCourseCode2
                              ? (language === "bn" ? "প্রথমে ২য় কোর্স সিলেক্ট করুন" : "Select 2nd course first")
                              : req2Teachers.length === 0
                              ? (language === "bn" ? "কোনো শিক্ষক অ্যাসাইন নেই — অন্য কোর্স বেছে নিন" : "No faculty assigned — pick another course")
                              : (language === "bn" ? "শিক্ষক/ফ্যাকাল্টি বেছে নিন..." : "Select assigned faculty...")
                          }
                          language={language}
                        />
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            )}

            {/* CASE 2: 🪙 IF "SAVE 10 CREDITS IN WALLET" IS CHOSEN (NO COURSES TO PICK!) */}
            {rewardOption === "wallet_10_credits" && (
              <div className="p-6 sm:p-7 rounded-2xl bg-gradient-to-br from-amber-500/10 via-slate-900 to-amber-950/20 border-2 border-amber-500/40 space-y-5 animate-in fade-in duration-200 shadow-xl">
                
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center text-2xl font-black shrink-0 shadow-lg shadow-amber-500/20">
                    🪙
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                      <span>১০ ক্রেডিট আপনার NoteLagbe ওয়ালেটে জমা থাকবে</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-400 text-slate-950">
                        ৬ মাস মেয়াদ
                      </span>
                    </h3>
                    <p className="text-xs sm:text-sm text-amber-200/90 font-medium leading-relaxed">
                      ✨ <strong>কোনো কোর্স বা শিক্ষক সিলেক্ট করার প্রয়োজন নেই!</strong> কন্ট্রিবিউশন ভেরিফাই হলেই আপনার অ্যাকাউন্টে ১০ ক্রেডিট ক্রেডিট হয়ে যাবে।
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-amber-400 font-bold">
                      <Coins className="w-4 h-4" />
                      <span>১টি কোর্স আনলক</span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      প্রতি ১০ ক্রেডিট দিয়ে যেকোনো ১টি কোর্স নিজের পছন্দমতো সময়ে সম্পূর্ণ আনলক করতে পারবেন।
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
                      <Clock className="w-4 h-4" />
                      <span>৬ মাসের দীর্ঘ মেয়াদ</span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      মেয়াদ থাকবে পুরো ১৮০ দিন (৬ মাস)। পরবর্তী সেমিস্টারের শুরুতে নিশ্চিন্তে ব্যবহার করুন।
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-blue-400 font-bold">
                      <Zap className="w-4 h-4" />
                      <span>১-ক্লিকে রিডিম</span>
                    </div>
                    <p className="text-slate-300 text-[11px] leading-relaxed">
                      লকড কোনো কোর্স পেজে গেলে সরাসরি "১০ ক্রেডিটে আনলক" বাটন দেখতে পাবেন।
                    </p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    অ্যাডমিন ভেরিফিকেশন সম্পন্ন হওয়ামাত্র স্বয়ংক্রিয়ভাবে আপনার ওয়ালেটে ১০ ক্রেডিট জমা হবে।
                  </span>
                </div>
              </div>
            )}

            {/* ACTION BUTTONS (EXACT ORIGINAL BUTTON WITH DYNAMIC LABEL) */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setFormStep(1)}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{language === "bn" ? "ধাপ ১-এ ফিরে যান" : "Back to Step 1"}</span>
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                className={`w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-xs sm:text-sm shadow-xl transition-all flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${
                  rewardOption === "instant_2_courses"
                    ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-700 hover:to-teal-800 text-white shadow-emerald-500/25"
                    : "bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 hover:from-amber-600 hover:to-yellow-600 text-slate-950 shadow-amber-500/25"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {rewardOption === "instant_2_courses"
                    ? (language === "bn"
                        ? "কন্ট্রিবিউশন জমা দিন ও ২টি কোর্স ফ্রিতে আনলক করুন ➔"
                        : "Submit Contribution & Unlock 2 Courses Free ➔")
                    : (language === "bn"
                        ? "কন্ট্রিবিউশন জমা দিন ও ১০ ক্রেডিট ওয়ালেটে নিন ➔"
                        : "Submit Contribution & Save 10 Credits in Wallet ➔")}
                </span>
              </button>
            </div>

          </div>
        )}

      </div>

    </div>
  );
}
