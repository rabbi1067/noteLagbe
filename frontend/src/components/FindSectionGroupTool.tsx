"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSeuDepartments } from "@/lib/seuDepartments";
import {
  getCurrentAcademicSemester,
  getRollingAcademicSemesters,
} from "@/lib/academicSemester";
import { SEU_OFFICIAL_COURSE_TITLES } from "@/data/seuCourseTitles";
import { isBatch72Course } from "@/lib/courseCatalogHelper";
import teachersDirectoryData from "@/data/teachers_directory.json";
import defaultGroups from "@/data/defaultSectionGroups.json";
import { SectionGroupItem, detectPlatform } from "@/types/sectionGroup";
import FacultyAvatar from "@/components/FacultyAvatar";
import { toast } from "sonner";
import { getToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import {
  Search,
  Plus,
  Users,
  Calendar,
  Building2,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  MessageCircle,
  MessageSquare,
  Send,
  Sparkles,
  Loader2,
  X,
  ChevronDown,
  Filter,
  CheckCircle2,
  GraduationCap,
  Mail,
  BookOpen,
  ArrowRight,
  Share2,
} from "lucide-react";

interface FindSectionGroupToolProps {
  language: "en" | "bn";
}

const LOCAL_STORAGE_KEY = "notelagbe_section_groups_custom";

export default function FindSectionGroupTool({ language }: FindSectionGroupToolProps) {
  const { isAuthenticated, setShowAuthModal } = useAuth();
  const { departments: liveDepartments, loading: deptsLoading } = useSeuDepartments();
  // Starts completely clean (zero demo data)
  const [groups, setGroups] = useState<SectionGroupItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Filters & Universal Live Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedSemester, setSelectedSemester] = useState<string>("ALL");

  // Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form State
  const [formDept, setFormDept] = useState("CSE");
  const isCseDepartment = formDept === "CSE";
  const [formCourseSearch, setFormCourseSearch] = useState("");
  const [formCourseCode, setFormCourseCode] = useState("");
  const [formCourseTitle, setFormCourseTitle] = useState("");
  const [formSectionNumber, setFormSectionNumber] = useState("");
  const [formSemester, setFormSemester] = useState("");
  const [formFacultySearch, setFormFacultySearch] = useState("");
  const [formFacultyInitial, setFormFacultyInitial] = useState("");
  const [formFacultyName, setFormFacultyName] = useState("");
  const [formFacultyEmail, setFormFacultyEmail] = useState("");
  const [formFacultyAvatar, setFormFacultyAvatar] = useState("");
  const [formGroupLink, setFormGroupLink] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [aiCycleIndex, setAiCycleIndex] = useState(0);

  // UI Dropdown controls in Modal
  const [isCourseDropdownOpen, setIsCourseDropdownOpen] = useState(false);
  const [isFacultyDropdownOpen, setIsFacultyDropdownOpen] = useState(false);

  // Semesters: Rolling 2-year dynamic list connected to Academic Calendar
  const currentSemester = useMemo(() => getCurrentAcademicSemester(), []);
  const availableSemesters = useMemo(() => {
    return getRollingAcademicSemesters(new Date(), 2);
  }, []);

  // Immediate hydration from local storage on mount (0ms latency, persists across refresh/logout)
  useEffect(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setGroups(parsed);
        }
      }
    } catch {}
  }, []);

  // Sync with API on mount & persist to local storage
  useEffect(() => {
    async function loadSectionGroups() {
      setLoading(true);
      try {
        const res = await fetch("/api/section-groups");
        if (res.ok) {
          const json = await res.json();
          if (json.groups && Array.isArray(json.groups)) {
            if (json.groups.length > 0) {
              setGroups(json.groups);
              try {
                localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(json.groups));
              } catch {}
            } else {
              // If server returned empty (e.g. backend waking up), check cached groups to prevent data loss
              try {
                const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
                if (cached) {
                  const parsed = JSON.parse(cached);
                  if (Array.isArray(parsed) && parsed.length > 0) {
                    setGroups(parsed);
                    // Re-sync local items to server in background
                    for (const item of parsed) {
                      fetch("/api/section-groups", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(item),
                      }).catch(() => {});
                    }
                  }
                }
              } catch {}
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch section groups:", err);
      } finally {
        setLoading(false);
      }
    }
    loadSectionGroups();
  }, []);

  // Set default semester for form
  useEffect(() => {
    if (!formSemester && currentSemester) {
      setFormSemester(currentSemester);
    }
  }, [currentSemester, formSemester]);

  // Clean Course Catalog array for searching
  const officialCourses = useMemo(() => {
    return Object.entries(SEU_OFFICIAL_COURSE_TITLES).map(([code, title]) => ({
      code,
      title,
    }));
  }, []);

  // Filtered courses in modal dropdown
  const filteredCourses = useMemo(() => {
    if (!formCourseSearch.trim()) return officialCourses.slice(0, 15);
    const q = formCourseSearch.toLowerCase().trim();
    return officialCourses
      .filter((c) => c.code.toLowerCase().includes(q) || c.title.toLowerCase().includes(q))
      .slice(0, 20);
  }, [formCourseSearch, officialCourses]);

  // Teachers directory list
  const teachersList = useMemo(() => {
    return (teachersDirectoryData as any[]) || [];
  }, []);

  // Filtered teachers in modal dropdown (Matches user screenshot: circle avatar, [INITIAL] Name, Email)
  const filteredTeachers = useMemo(() => {
    if (!formFacultySearch.trim()) {
      // Prioritize teachers belonging to selected department
      return teachersList
        .filter((t) => !formDept || t.department === formDept || formDept === "ALL")
        .slice(0, 25);
    }
    const q = formFacultySearch.toLowerCase().trim();
    return teachersList
      .filter((t) => {
        const init = (t.initial || "").toLowerCase();
        const nm = (t.name || "").toLowerCase();
        const em = (t.email || "").toLowerCase();
        return init.includes(q) || nm.includes(q) || em.includes(q);
      })
      .slice(0, 30);
  }, [formFacultySearch, teachersList, formDept]);

  // Live Auto-detected Platform
  const detectedPlatform = useMemo(() => {
    return detectPlatform(formGroupLink);
  }, [formGroupLink]);

  // Formatted Section Preview
  const formattedPreviewCode = useMemo(() => {
    const code = formCourseCode.toUpperCase().trim();
    const sec = formSectionNumber.trim().replace(/^\.+/, "");
    if (!code && !sec) return "";
    if (code && sec) return `${code}.${sec}`;
    return code || `.${sec}`;
  }, [formCourseCode, formSectionNumber]);

  // Live Duplicate Check in Form
  const duplicateMatch = useMemo(() => {
    const code = formCourseCode.toUpperCase().replace(/\s+/g, "").trim();
    const sec = formSectionNumber.trim().replace(/^\.+/, "");
    const sem = formSemester.trim().toLowerCase();
    const facInit = formFacultyInitial.toUpperCase().trim();
    const facName = formFacultyName.toLowerCase().trim();
    const link = formGroupLink.trim().toLowerCase();

    if (!code || !sec) return null;

    // Check 1: Same Course + Same Section + Same Faculty (Regardless of semester)
    if (facInit || facName) {
      const matchFaculty = groups.find((g) => {
        const gCode = (g.courseCode || "").toUpperCase().replace(/\s+/g, "").trim();
        const gSec = String(g.sectionNumber || "").replace(/^\.+/, "").trim();
        const gFacInit = (g.facultyInitial || "").toUpperCase().trim();
        const gFacName = (g.facultyName || "").toLowerCase().trim();

        const isSameCourseAndSec = gCode === code && gSec === sec;
        const isSameFac =
          (facInit && gFacInit === facInit) ||
          (facName && gFacName === facName);
        return isSameCourseAndSec && isSameFac;
      });

      if (matchFaculty) {
        return {
          type: "FACULTY_SECTION_EXISTS",
          group: matchFaculty,
          message:
            language === "bn"
              ? `⚠️ [${matchFaculty.facultyInitial}] ${matchFaculty.facultyName} শিক্ষকের জন্য ${code}.${sec} সেকশনটি ইতিমধ্যে বিদ্যমান! একই কোর্স, শিক্ষক ও সেকশন ডুপ্লিকেট করা যাবে না।`
              : `⚠️ Section ${code}.${sec} already exists for faculty [${matchFaculty.facultyInitial}] ${matchFaculty.facultyName}! Same course, faculty & section cannot be duplicated.`,
        };
      }
    }

    // Check 2: Exact Same Group Link
    if (link && link.length > 15) {
      const matchLink = groups.find((g) => (g.groupLink || "").trim().toLowerCase() === link);
      if (matchLink) {
        return {
          type: "LINK_EXISTS",
          group: matchLink,
          message:
            language === "bn"
              ? `⚠️ এই ইনভাইট লিংকটি ইতিমধ্যে ${matchLink.fullSectionCode} গ্রুপের জন্য যুক্ত আছে!`
              : `⚠️ This invite link is already registered for ${matchLink.fullSectionCode}!`,
        };
      }
    }

    return null;
  }, [formCourseCode, formSectionNumber, formSemester, formFacultyInitial, formFacultyName, formGroupLink, groups, language]);

  // Reset Add Form
  const resetForm = () => {
    setFormDept("CSE");
    setFormCourseSearch("");
    setFormCourseCode("");
    setFormCourseTitle("");
    setFormSectionNumber("");
    setFormSemester(currentSemester || "Fall 2026");
    setFormFacultySearch("");
    setFormFacultyInitial("");
    setFormFacultyName("");
    setFormFacultyEmail("");
    setFormFacultyAvatar("");
    setFormGroupLink("");
    setFormDescription("");
    setIsCourseDropdownOpen(false);
    setIsFacultyDropdownOpen(false);
  };

  // Gemini AI Section Description Generator (Dynamic Fresh Suggestion on Every Click)
  const handleGeminiGenerate = async () => {
    const token = getToken();
    if (!isAuthenticated || !token) {
      toast.info(
        language === "bn"
          ? "AI বিবরণ তৈরি করতে অনুগ্রহ করে সাইন ইন করুন।"
          : "Please sign in to generate AI descriptions."
      );
      setShowAuthModal(true);
      return;
    }
    setIsGeneratingAi(true);
    try {
      const nextCycle = aiCycleIndex + 1;
      setAiCycleIndex(nextCycle);

      const res = await fetch("/api/ai/suggest-section-description", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          courseCode: formCourseCode || "CSE",
          courseTitle: formCourseTitle || "Academic Course",
          sectionNumber: formSectionNumber || "1",
          facultyName: formFacultyName,
          facultyInitial: formFacultyInitial,
          semester: formSemester || currentSemester || "Fall 2026",
          department: formDept,
          platform: formGroupLink ? detectPlatform(formGroupLink) : "whatsapp",
          language,
          cycleIndex: nextCycle,
          currentDescription: formDescription || "",
        }),
      });

      const data = await res.json();
      if (res.ok && data.suggestion) {
        setFormDescription(data.suggestion);
        toast.success(
          language === "bn"
            ? "✨ নতুন AI বিবরণ তৈরি হয়েছে!"
            : "✨ Generated fresh AI description!"
        );
      } else {
        toast.error(
          language === "bn"
            ? "AI বিবরণ তৈরি করতে সমস্যা হয়েছে।"
            : "Could not generate AI description."
        );
      }
    } catch {
      toast.error(
        language === "bn"
          ? "সার্ভার সংযোগ সমস্যা হয়েছে।"
          : "Network error generating description."
      );
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Submit Handler
  const handleAddSectionGroup = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Mandatory Validations
    if (!formCourseCode.trim()) {
      toast.error(
        language === "bn"
          ? "অনুগ্রহ করে একটি কোর্স সিলেক্ট বা কোড প্রদান করুন।"
          : "Please select or enter a course."
      );
      return;
    }

    const cleanSection = formSectionNumber.trim().replace(/^\.+/, "");
    if (!cleanSection || !/^\d{1,3}$/.test(cleanSection)) {
      toast.error(
        language === "bn"
          ? "অনুগ্রহ করে ১ থেকে ৩ সংখ্যার মধ্যে একটি সঠিক সেকশন নম্বর দিন (যেমন: 8 বা 12)।"
          : "Please enter a valid section number between 1 and 3 digits (e.g. 8 or 12)."
      );
      return;
    }

    if (!formCourseTitle.trim()) {
      toast.error(
        language === "bn"
          ? "কোর্সের নাম প্রদান করা আবশ্যক।"
          : "Course title is required."
      );
      return;
    }

    if (!formSemester.trim()) {
      toast.error(
        language === "bn"
          ? "অনুগ্রহ করে সেমিস্টার সিলেক্ট করুন।"
          : "Please select a semester."
      );
      return;
    }

    if (!formFacultyInitial.trim() || !formFacultyName.trim()) {
      toast.error(
        language === "bn"
          ? "অনুগ্রহ করে ফ্যাকাল্টির ইনিশিয়াল ও নাম সিলেক্ট করুন।"
          : "Please select the course faculty (initial and name)."
      );
      return;
    }

    const cleanLink = formGroupLink.trim();
    if (!cleanLink || !/^https?:\/\//i.test(cleanLink) || cleanLink.length < 10) {
      toast.error(
        language === "bn"
          ? "অনুগ্রহ করে একটি সঠিক ও কার্যকর লিংক দিন (যেমন: https://chat.whatsapp.com/... বা https://m.me/j/...)"
          : "Please provide a valid group invite URL starting with http:// or https://"
      );
      return;
    }

    if (cleanLink.length > 300) {
      toast.error(
        language === "bn"
          ? "গ্রুপ লিংক সর্বোচ্চ ৩০০ অক্ষরের মধ্যে হতে হবে।"
          : "Group link cannot exceed 300 characters."
      );
      return;
    }

    // 2. Strict Duplicate Prevention
    if (duplicateMatch) {
      toast.error(duplicateMatch.message);
      return;
    }

    // 3. Smart Initial Description (if empty, generates balanced standard description)
    const initialDefaultDesc =
      language === "bn"
        ? `${formSemester} সেকশন ${cleanSection} এর অফিসিয়াল ক্লাসরুম আলোচনা, লেকচার নোট ও নোটিশ গ্রুপ।`
        : `Official classroom discussion, study materials & announcements for ${formSemester} Section ${cleanSection}.`;
    const finalDescription = formDescription.trim() ? formDescription.trim().slice(0, 180) : initialDefaultDesc;

    const token = getToken();
    if (!isAuthenticated || !token) {
      toast.info(
        language === "bn"
          ? "নতুন সেকশন গ্রুপ শেয়ার করতে অনুগ্রহ করে সাইন ইন করুন।"
          : "Please sign in to share a section group."
      );
      setShowAuthModal(true);
      return;
    }

    setIsSubmitting(true);

    const payload = {
      department: formDept,
      courseCode: formCourseCode.toUpperCase().trim(),
      sectionNumber: cleanSection,
      courseTitle: formCourseTitle.trim(),
      semester: formSemester.trim(),
      facultyInitial: formFacultyInitial.toUpperCase().trim(),
      facultyName: formFacultyName.trim(),
      facultyEmail: formFacultyEmail.trim() || undefined,
      facultyAvatar: formFacultyAvatar || undefined,
      groupLink: cleanLink,
      groupPlatform: detectedPlatform,
      description: finalDescription,
    };

    try {
      const res = await fetch("/api/section-groups", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        const errorMsg =
          language === "bn" && json.messageBn
            ? json.messageBn
            : json.message ||
              (language === "bn"
                ? "সেকশন গ্রুপ যুক্ত করতে সমস্যা হয়েছে।"
                : "Failed to add section group.");
        toast.error(errorMsg);
        return;
      }

      const created = json.group as SectionGroupItem;

      // Update state directly from API response and persist in local storage
      setGroups((prev) => {
        const next = [created, ...prev.filter((g) => g.id !== created.id)];
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      toast.success(
        language === "bn"
          ? `🎉 ${created.fullSectionCode} সেকশন গ্রুপ সফলভাবে তৈরি হয়েছে!`
          : `🎉 Section group ${created.fullSectionCode} created successfully!`
      );

      // Close modal and reset form
      setIsAddModalOpen(false);
      resetForm();

      // Scroll smoothly to newly created card
      setTimeout(() => {
        const el = document.getElementById(`section-card-${created.id}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 300);
    } catch (err: any) {
      toast.error(
        err?.message ||
          (language === "bn"
            ? "সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।"
            : "Connection error. Please try again.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Real Click Tracker when student clicks Join Group
  const handleJoinClick = (group: SectionGroupItem) => {
    // 1. Fire-and-forget background click increment on server
    fetch(`/api/section-groups?action=click&id=${group.id}`, { method: "PATCH" }).catch(() => {});

    // 2. Instant real-time UI state update
    setGroups((prev) =>
      prev.map((g) => (g.id === group.id ? { ...g, memberCount: (g.memberCount || 0) + 1 } : g))
    );

    // 3. Update local storage
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const updated = parsed.map((g: any) =>
            g.id === group.id ? { ...g, memberCount: (g.memberCount || 0) + 1 } : g
          );
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
        }
      }
    } catch {}
  };

  // Copy Link with Toast
  const handleCopyLink = (link: string, code: string) => {
    navigator.clipboard.writeText(link);
    toast.success(
      language === "bn"
        ? `${code} এর গ্রুপ লিংক কপি করা হয়েছে!`
        : `Group link for ${code} copied to clipboard!`
    );
  };

  // Filtered List based on Universal Live Search
  const filteredGroups = useMemo(() => {
    let result = [...groups];

    if (selectedDept !== "ALL") {
      result = result.filter(
        (g) => g.department?.toUpperCase() === selectedDept.toUpperCase()
      );
    }

    if (selectedSemester !== "ALL") {
      result = result.filter(
        (g) => g.semester?.toLowerCase() === selectedSemester.toLowerCase()
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const strippedQ = q.replace(/^\.+/, "");
      result = result.filter((g) => {
        return (
          g.fullSectionCode.toLowerCase().includes(q) ||
          g.courseCode.toLowerCase().includes(q) ||
          g.sectionNumber.toLowerCase() === strippedQ ||
          g.courseTitle.toLowerCase().includes(q) ||
          g.facultyInitial.toLowerCase().includes(q) ||
          g.facultyName.toLowerCase().includes(q) ||
          (g.facultyEmail && g.facultyEmail.toLowerCase().includes(q)) ||
          g.semester.toLowerCase().includes(q) ||
          g.department.toLowerCase().includes(q)
        );
      });
    }

    return result;
  }, [groups, selectedDept, selectedSemester, searchQuery]);

  // Platform style helpers
  const getPlatformDetails = (platform: SectionGroupItem["groupPlatform"]) => {
    switch (platform) {
      case "whatsapp":
        return {
          label: "WhatsApp",
          colorClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
          buttonClass: "bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white shadow-emerald-600/25",
          icon: <MessageCircle className="w-4 h-4" />,
        };
      case "messenger":
        return {
          label: "Messenger",
          colorClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
          buttonClass: "bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-blue-600/25",
          icon: <MessageCircle className="w-4 h-4" />,
        };
      case "telegram":
        return {
          label: "Telegram",
          colorClass: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
          buttonClass: "bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white shadow-sky-600/25",
          icon: <Send className="w-4 h-4" />,
        };
      case "discord":
        return {
          label: "Discord",
          colorClass: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
          buttonClass: "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-indigo-600/25",
          icon: <Users className="w-4 h-4" />,
        };
      case "classroom":
        return {
          label: "Classroom",
          colorClass: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
          buttonClass: "bg-gradient-to-r from-amber-600 to-yellow-600 text-white shadow-amber-600/25",
          icon: <GraduationCap className="w-4 h-4" />,
        };
      default:
        return {
          label: "Community",
          colorClass: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
          buttonClass: "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-600/25 hover:shadow-lg hover:shadow-blue-600/35",
          icon: <ExternalLink className="w-4 h-4" />,
        };
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-2 sm:px-4">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & INTRO BANNER */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-900/40 via-indigo-900/20 to-slate-900/80 border border-blue-500/20 dark:border-blue-500/25 p-6 sm:p-8 backdrop-blur-md shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-blue-400 text-xs font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === "bn" ? "ওপেন ক্রেডিট সেকশন হাব" : "Open Credit Section Hub"}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
              <span className="text-[11px] opacity-80">{currentSemester}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
              {language === "bn"
                ? "ফাইন্ড সেকশন গ্রুপ (কোর্সমেট কানেক্ট)"
                : "Find Section Group (Coursemate Connect)"}
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {language === "bn"
                ? "ওপেন ক্রেডিট সিস্টেমে আপনার সেকশন ও ব্যাচমেটদের হোয়াটসঅ্যাপ ও মেসেঞ্জার গ্রুপ এক ক্লিকে খুঁজে নিন বা আপনার সেকশনের গ্রুপ লিংক যুক্ত করুন।"
                : "Find verified WhatsApp & Messenger groups for your open-credit sections across all departments, or add your section's group link."}
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-3">
            <button
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 cursor-pointer"
            >
              <Plus className="w-5 h-5" />
              <span>{language === "bn" ? "নতুন সেকশন গ্রুপ যোগ করুন" : "Add Section Group"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. UNIVERSAL LIVE SEARCH & FILTERS BAR */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 backdrop-blur-md">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
          {/* Universal Live Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === "bn"
                  ? "কোর্স কোড (CSE382), সেকশন (.8), কোর্সের নাম, ফ্যাকাল্টি (NAAO) বা সেমিস্টার খুঁজুন..."
                  : "Search by course (CSE382), section (.8), title, faculty (NAAO), or semester..."
              }
              className="w-full pl-11 pr-10 py-3 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Semester Selector Filter */}
          <div className="relative min-w-[190px]">
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="w-full appearance-none px-4 py-3 pr-9 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
            >
              <option value="ALL">
                {language === "bn" ? "সকল সেমিস্টার" : "All Semesters"}
              </option>
              {availableSemesters.map((sem) => (
                <option key={sem} value={sem}>
                  {sem} {sem === currentSemester ? `(Current)` : ""}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>
        </div>

        {/* Live Department Filter Chips (Connected to /api/departments) */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none text-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider pl-1 shrink-0 flex items-center gap-1">
            <Building2 className="w-3.5 h-3.5" />
            {language === "bn" ? "ডিপার্টমেন্ট:" : "Dept:"}
          </span>

          <button
            onClick={() => setSelectedDept("ALL")}
            className={`px-3 py-1.5 rounded-xl font-bold tracking-tight transition-all duration-150 shrink-0 cursor-pointer ${
              selectedDept === "ALL"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {language === "bn" ? "সকল ডিপার্টমেন্ট" : "All Departments"}
          </button>

          {liveDepartments.map((dept) => (
            <button
              key={dept.code}
              onClick={() => setSelectedDept(dept.code)}
              className={`px-3 py-1.5 rounded-xl font-bold tracking-tight transition-all duration-150 shrink-0 cursor-pointer ${
                selectedDept === dept.code
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                  : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              {dept.code}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. SECTION GROUPS CARDS GRID (SEU PORTAL MATCHED FORMAT) */}
      {/* ========================================================================= */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
            {language === "bn"
              ? `মোট ${filteredGroups.length} টি সেকশন গ্রুপ পাওয়া গেছে`
              : `Found ${filteredGroups.length} active section groups`}
          </span>

          {(searchQuery || selectedDept !== "ALL" || selectedSemester !== "ALL") && (
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedDept("ALL");
                setSelectedSemester("ALL");
              }}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {language === "bn" ? "ফিল্টার ক্লিয়ার করুন" : "Clear filters"}
            </button>
          )}
        </div>

        {filteredGroups.length === 0 ? (
          <div className="p-10 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
              <Users className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {language === "bn"
                  ? "কোনো সেকশন গ্রুপ খুঁজে পাওয়া যায়নি"
                  : "No section groups found"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {language === "bn"
                  ? "আপনার কাঙ্ক্ষিত সেকশনটি এখনও যুক্ত করা হয়নি। আপনি নিজেই গ্রুপটি যুক্ত করে ব্যাচমেটদের সাথে শেয়ার করতে পারেন!"
                  : "The section group you are searching for is not added yet. Be the first to add it for your classmates!"}
              </p>
            </div>
            <button
              onClick={() => {
                resetForm();
                setIsAddModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{language === "bn" ? "এই সেকশন গ্রুপটি যোগ করুন" : "Add this section group"}</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredGroups.map((group) => {
              const platform = getPlatformDetails(group.groupPlatform);

              return (
                <div
                  key={group.id}
                  id={`section-card-${group.id}`}
                  className="p-5 rounded-3xl border transition-all duration-200 flex flex-col justify-between space-y-4 group relative bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600/80 hover:shadow-lg shadow-sm"
                >
                  {/* Top Bar: Section Code (SEU Format: CSE382.8) & Platform Badge */}
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      {/* Course Code & Section Dot */}
                      <div className="inline-flex items-center px-2.5 py-1 rounded-xl bg-slate-900 dark:bg-slate-950 text-white font-mono text-[15px] font-black tracking-tight border border-slate-700 shadow-sm shrink-0">
                        <span className="text-white">{group.courseCode}</span>
                        <span className="text-cyan-400">.{group.sectionNumber}</span>
                      </div>

                      {/* Department Tag */}
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                        {group.department}
                      </span>

                      {/* Semester Chip */}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 shrink-0">
                        {group.semester}
                      </span>
                    </div>

                    {/* Platform Badge */}
                    <div
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-black shrink-0 ${platform.colorClass}`}
                    >
                      {platform.icon}
                      <span>{platform.label}</span>
                    </div>
                  </div>

                  {/* Course Title: Dedicated Full-Width Single Row (Never wraps 'Lab' to next row) */}
                  <div className="w-full min-w-0 pt-0.5">
                    <h3
                      className="text-sm sm:text-[14.5px] font-black text-slate-900 dark:text-white leading-normal truncate whitespace-nowrap overflow-hidden text-ellipsis"
                      title={group.courseTitle}
                    >
                      {group.courseTitle}
                    </h3>
                  </div>

                  {/* Middle: Faculty Details (Matching User Screenshot 3) */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FacultyAvatar
                        image={group.facultyAvatar}
                        name={group.facultyName}
                        initial={group.facultyInitial}
                        size="sm"
                        className="w-9 h-9 rounded-full ring-2 ring-blue-500/30 shrink-0"
                      />
                      <div className="min-w-0 flex flex-col">
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate flex items-center gap-1">
                          <span className="text-blue-600 dark:text-blue-400 font-mono">
                            [{group.facultyInitial}]
                          </span>
                          <span className="truncate">{group.facultyName}</span>
                        </span>
                        {group.facultyEmail ? (
                          <span className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                            <Mail className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">{group.facultyEmail}</span>
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">
                            {language === "bn" ? "অনুষদ সদস্য" : "Faculty Member"}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className="text-[10px] font-mono text-slate-400 shrink-0 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/50 flex items-center gap-1"
                      title={language === "bn" ? `${group.memberCount || 0} টি ক্লিক` : `${group.memberCount || 0} clicks`}
                    >
                      <span>👥</span>
                      <span className="font-bold text-slate-700 dark:text-slate-300">{group.memberCount || 0}</span>
                    </span>
                  </div>

                  {/* Card Description (Option 4: Quoted Editorial Memo - Upgraded Bold & Clean Corporate) */}
                  <div
                    className="relative p-3.5 rounded-2xl transition-all duration-200 min-h-[72px] flex items-center
                      bg-slate-50/80 dark:bg-slate-950/60
                      border border-slate-200/90 dark:border-slate-800/80
                      hover:border-slate-300 dark:hover:border-slate-700/80 shadow-xs"
                    title={
                      group.description ||
                      (language === "bn"
                        ? `${group.semester} সেকশন ${group.sectionNumber} এর অফিসিয়াল ক্লাসরুম আলোচনা, লেকচার ও নোটিশ গ্রুপ।`
                        : `Official classroom discussion, study materials & announcements for ${group.semester} Section ${group.sectionNumber}.`)
                    }
                  >
                    <p className="text-[12.5px] sm:text-[13px] font-bold leading-relaxed select-text text-slate-800 dark:text-slate-100 break-words w-full">
                      <span className="text-slate-400 dark:text-slate-500 font-serif text-base mr-0.5 select-none">&ldquo;</span>
                      {group.description ||
                        (language === "bn"
                          ? `${group.semester} সেকশন ${group.sectionNumber} এর অফিসিয়াল ক্লাসরুম আলোচনা, লেকচার ও নোটিশ গ্রুপ।`
                          : `Official classroom discussion, study materials & announcements for ${group.semester} Section ${group.sectionNumber}.`)}
                      <span className="text-slate-400 dark:text-slate-500 font-serif text-base ml-0.5 select-none">&rdquo;</span>
                    </p>
                  </div>

                  {/* Bottom Actions: 1-Click Join & Copy Link */}
                  <div className="pt-2 flex items-center gap-2">
                    <a
                      href={group.groupLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleJoinClick(group)}
                      className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl font-extrabold text-xs shadow-md transition-all duration-200 cursor-pointer ${platform.buttonClass}`}
                    >
                      {platform.icon}
                      <span>
                        {language === "bn"
                          ? `${platform.label} এ জয়েন করুন`
                          : `Join ${platform.label}`}
                      </span>
                    </a>

                    <button
                      onClick={() => handleCopyLink(group.groupLink, group.fullSectionCode)}
                      title={language === "bn" ? "লিংক কপি করুন" : "Copy group link"}
                      className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors shrink-0 cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 4. ADD SECTION GROUP MODAL (STRICT ZERO DUPLICATE + VALIDATIONS) */}
      {/* ========================================================================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-md overflow-y-auto animate-fadeIn">
          <div className="relative w-full max-w-xl my-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 space-y-6 text-slate-900 dark:text-white">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200 dark:border-blue-900">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black">
                    {language === "bn" ? "নতুন সেকশন গ্রুপ যোগ করুন" : "Add New Section Group"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {language === "bn"
                      ? "আপনার সেকশনের ব্যাচমেটদের জন্য গ্রুপ লিংক শেয়ার করুন"
                      : "Share WhatsApp or Messenger group for your classmates"}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleAddSectionGroup} className="space-y-4">
              {/* Target Department Selection (Connected to /api/departments) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>{language === "bn" ? "টার্গেট ডিপার্টমেন্ট *" : "Target Department *"}</span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">
                    {liveDepartments.length} {language === "bn" ? "টি ডিপার্টমেন্ট সক্রিয়" : "Depts Active"}
                  </span>
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                  {liveDepartments.map((dept) => (
                    <button
                      type="button"
                      key={dept.code}
                      onClick={() => {
                        if (formDept !== dept.code) {
                          setFormDept(dept.code);
                          setFormCourseCode("");
                          setFormCourseTitle("");
                          setFormCourseSearch("");
                          setFormFacultyInitial("");
                          setFormFacultyName("");
                          setFormFacultyEmail("");
                          setFormFacultyAvatar("");
                          setFormFacultySearch("");
                          setIsCourseDropdownOpen(false);
                          setIsFacultyDropdownOpen(false);
                        }
                      }}
                      className={`py-2 px-1 text-center rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        formDept === dept.code
                          ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 ring-2 ring-blue-500/50"
                          : "bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/50 dark:border-slate-700/50"
                      }`}
                    >
                      {dept.code}
                    </button>
                  ))}
                </div>
              </div>

              {/* Course Selection: CSE has official searchable catalog, Non-CSE has manual inputs with NO dropdowns */}
              {isCseDepartment ? (
                <div className="space-y-1.5 relative">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "কোর্স নির্বাচন করুন *" : "Select Course *"}
                  </label>
                  <div className="relative">
                    <BookOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={formCourseSearch || (formCourseCode ? `${formCourseCode} - ${formCourseTitle}` : "")}
                      onChange={(e) => {
                        setFormCourseSearch(e.target.value);
                        setIsCourseDropdownOpen(true);
                      }}
                      onFocus={() => setIsCourseDropdownOpen(true)}
                      placeholder={
                        language === "bn"
                          ? "কোর্স কোড বা নাম লিখুন (যেমন: CSE382 বা Embedded)..."
                          : "Type course code or title (e.g. CSE382 or Embedded)..."
                      }
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    {formCourseCode && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormCourseCode("");
                          setFormCourseTitle("");
                          setFormCourseSearch("");
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Course Suggestions Dropdown */}
                  {isCourseDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-48 overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 space-y-1">
                      {filteredCourses.map((c) => (
                        <button
                          type="button"
                          key={c.code}
                          onClick={() => {
                            setFormCourseCode(c.code);
                            setFormCourseTitle(c.title);
                            setFormCourseSearch("");
                            setIsCourseDropdownOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/50 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="font-mono font-black text-blue-600 dark:text-blue-400">
                              {c.code}
                            </span>
                            {(() => {
                              const isBatch72 = isBatch72Course(c.code);
                              return isBatch72 ? (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/60 shrink-0">
                                  {language === "bn" ? "ব্যাচ ৭২+" : "Batch 72+"}
                                </span>
                              ) : (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-blue-50/80 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-800/40 shrink-0">
                                  {language === "bn" ? "ব্যাচ ৬০-৭১" : "Batch 60-71"}
                                </span>
                              );
                            })()}
                            <span className="text-slate-600 dark:text-slate-300 ml-1 truncate">
                              {c.title}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Course Code (Manual) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {language === "bn" ? "কোর্স কোড *" : "Course Code *"}
                      </label>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-mono font-bold">
                        {formDept}
                      </span>
                    </div>
                    <div className="relative">
                      <BookOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        maxLength={10}
                        value={formCourseCode}
                        onChange={(e) => setFormCourseCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                        placeholder={language === "bn" ? `যেমন: ${formDept}101` : `e.g. ${formDept}101`}
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      />
                    </div>
                  </div>

                  {/* Course Title (Manual) */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "কোর্সের নাম *" : "Course Title *"}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={formCourseTitle}
                      onChange={(e) => setFormCourseTitle(e.target.value)}
                      placeholder={
                        language === "bn"
                          ? `${formDept} কোর্সের পুরো নাম লিখুন...`
                          : `Enter full title of ${formDept} course...`
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                </div>
              )}

              {/* Section Number & Semester Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Section Number (Max 3 Digits) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "সেকশন নম্বর *" : "Section Number *"}
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {language === "bn" ? "সর্বোচ্চ ৩ সংখ্যা" : "Max 3 digits"}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={3}
                    value={formSectionNumber}
                    onChange={(e) => setFormSectionNumber(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                    placeholder="e.g. 8, 12"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                  />
                </div>

                {/* Semester (Dynamic Rolling 2-year calendar) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "সেমিস্টার *" : "Academic Semester *"}
                  </label>
                  <select
                    value={formSemester}
                    onChange={(e) => setFormSemester(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/50 cursor-pointer"
                  >
                    {availableSemesters.map((sem) => (
                      <option key={sem} value={sem}>
                        {sem} {sem === currentSemester ? `(Current)` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* LIVE FORMAT PREVIEW & REAL-TIME DUPLICATE WARNING */}
              {formattedPreviewCode && (
                <div
                  className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
                    duplicateMatch
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {duplicateMatch ? (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    )}
                    <div>
                      <span className="font-mono font-black">{formattedPreviewCode}</span>
                      <span className="opacity-95 ml-2 font-medium">
                        {duplicateMatch
                          ? duplicateMatch.message
                          : language === "bn"
                          ? "✅ নতুন সেকশন হিসেবে উপলব্ধ"
                          : "✅ Available to add as new section"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Faculty Selection: CSE has searchable directory dropdown, Non-CSE has manual initial & name inputs */}
              {isCseDepartment ? (
                <div className="space-y-1.5 relative">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "ফ্যাকাল্টি ইনিশিয়াল ও নাম *" : "Faculty Initial & Name *"}
                  </label>
                  <div className="relative">
                    <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={
                        formFacultySearch ||
                        (formFacultyInitial ? `[${formFacultyInitial}] ${formFacultyName}` : "")
                      }
                      onChange={(e) => {
                        setFormFacultySearch(e.target.value);
                        setIsFacultyDropdownOpen(true);
                      }}
                      onFocus={() => setIsFacultyDropdownOpen(true)}
                      placeholder={
                        language === "bn"
                          ? "ফ্যাকাল্টির ইনিশিয়াল (NAAO) বা নাম লিখে সার্চ করুন..."
                          : "Search by faculty initial (NAAO) or name..."
                      }
                      className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                    {formFacultyInitial && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormFacultyInitial("");
                          setFormFacultyName("");
                          setFormFacultyEmail("");
                          setFormFacultyAvatar("");
                          setFormFacultySearch("");
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Faculty Suggestions Dropdown (Direct from Faculty Directory) */}
                  {isFacultyDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 space-y-1">
                      {filteredTeachers.map((t) => (
                        <button
                          type="button"
                          key={`${t.id}-${t.initial}`}
                          onClick={() => {
                            setFormFacultyInitial(t.initial || "FAC");
                            setFormFacultyName(t.name);
                            setFormFacultyEmail(t.email ? t.email.split(",")[0].trim() : "");
                            setFormFacultyAvatar(t.image || "");
                            setFormFacultySearch("");
                            setIsFacultyDropdownOpen(false);
                          }}
                          className="w-full text-left p-2.5 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/50 flex items-center gap-3 text-xs transition-colors cursor-pointer"
                        >
                          <FacultyAvatar
                            image={t.image}
                            name={t.name}
                            initial={t.initial}
                            size="sm"
                            className="w-9 h-9 rounded-full ring-2 ring-blue-500/20 shrink-0"
                          />
                          <div className="min-w-0 flex flex-col">
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              <span className="text-blue-600 dark:text-blue-400 font-mono mr-1">
                                [{t.initial || "SEU"}]
                              </span>
                              {t.name}
                            </span>
                            {t.email && (
                              <span className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                                <Mail className="w-2.5 h-2.5 shrink-0" />
                                {t.email.split(",")[0]}
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Faculty Initial (Manual) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {language === "bn" ? "ফ্যাকাল্টি ইনিশিয়াল *" : "Faculty Initial *"}
                      </label>
                      <span className="text-[10px] text-slate-400 font-mono">
                        2-6 letters
                      </span>
                    </div>
                    <div className="relative">
                      <GraduationCap className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        maxLength={6}
                        value={formFacultyInitial}
                        onChange={(e) =>
                          setFormFacultyInitial(
                            e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6)
                          )
                        }
                        placeholder="e.g. NAAO"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                      />
                    </div>
                  </div>

                  {/* Faculty Full Name (Manual) */}
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "শিক্ষক / অনুষদের পুরো নাম *" : "Faculty Full Name *"}
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={formFacultyName}
                      onChange={(e) => setFormFacultyName(e.target.value)}
                      placeholder={
                        language === "bn"
                          ? "শিক্ষক / প্রভাষকের পুরো নাম লিখুন..."
                          : "Enter full faculty name..."
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    />
                  </div>
                </div>
              )}

              {/* Group Invite Link (Real-time auto-platform detection & limit) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "গ্রুপ ইনভাইট লিংক *" : "Group Invite Link *"}
                  </label>
                  {formGroupLink && (
                    <span className="text-[10px] font-bold text-blue-600 dark:text-blue-400 capitalize">
                      {language === "bn" ? "ডিটেক্টেড: " : "Detected: "} {detectedPlatform}
                    </span>
                  )}
                </div>
                <input
                  type="url"
                  maxLength={300}
                  value={formGroupLink}
                  onChange={(e) => setFormGroupLink(e.target.value.slice(0, 300))}
                  placeholder="https://chat.whatsapp.com/... or https://m.me/j/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                />
                <p className="text-[10px] text-slate-400">
                  {language === "bn"
                    ? "🔗 সঠিক WhatsApp, Messenger বা Telegram ইনভাইট লিংক দিন (সর্বোচ্চ ৩০০ অক্ষর)।"
                    : "🔗 Provide a valid WhatsApp, Messenger, or Telegram invite URL (max 300 characters)."}
                </p>
              </div>

              {/* Short Description Field with AI Suggest */}
              <div className="space-y-2 p-3.5 rounded-2xl border-2 transition-all duration-200
                bg-gradient-to-br from-blue-50/90 via-indigo-50/60 to-purple-50/40 border-blue-200/90 shadow-sm
                dark:bg-gradient-to-br dark:from-blue-950/40 dark:via-indigo-950/30 dark:to-purple-950/20 dark:border-blue-800/60">

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <span>{language === "bn" ? "শর্ট ডেসক্রিপশন (ঐচ্ছিক)" : "Short Description (Optional)"}</span>
                    </label>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs">
                      AI Suggest
                    </span>
                  </div>

                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 shadow-xs">
                    {formDescription.length}/180
                  </span>
                </div>

                {/* Textarea */}
                <textarea
                  rows={2}
                  maxLength={180}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value.slice(0, 180))}
                  placeholder={
                    language === "bn"
                      ? "গ্রুপের সংক্ষিপ্ত বিবরণ লিখুন বা নিচের 'AI Suggest' বাটনে ক্লিক করুন..."
                      : "Brief group purpose, or click 'AI Suggest' below..."
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border font-medium text-xs sm:text-sm resize-none transition-all
                    bg-white/95 dark:bg-slate-900/95
                    border-blue-300 dark:border-blue-700/80
                    text-slate-900 dark:text-blue-50
                    placeholder:text-slate-400 dark:placeholder:text-slate-500
                    focus:outline-none focus:border-blue-600 dark:focus:border-cyan-400 focus:ring-4 focus:ring-blue-500/20 shadow-xs"
                />

                {/* AI Suggest Action Bar - Clean, Single Powerful Action (Generates Fresh Description on Every Click) */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-2">
                    {/* Primary AI Suggest Button */}
                    <button
                      type="button"
                      onClick={() => handleGeminiGenerate()}
                      disabled={isGeneratingAi}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-white font-extrabold text-xs shadow-md transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed hover:scale-[1.02] active:scale-[0.98] ${
                        formDescription
                          ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 hover:from-indigo-500 hover:to-purple-500 shadow-indigo-600/25 hover:shadow-indigo-600/40"
                          : "bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:to-indigo-500 shadow-blue-600/25 hover:shadow-blue-600/40"
                      }`}
                    >
                      {isGeneratingAi ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                      )}
                      <span>
                        {isGeneratingAi
                          ? language === "bn"
                            ? "নতুন বিবরণ তৈরি হচ্ছে..."
                            : "Generating..."
                          : formDescription
                          ? language === "bn"
                            ? "🔄 ভিন্ন AI Suggestion"
                            : "🔄 Try Another Suggestion"
                          : language === "bn"
                          ? "✨ AI Suggest"
                          : "✨ AI Suggest"}
                      </span>
                    </button>

                    <span className="text-[10px] text-slate-400 hidden sm:inline-block">
                      {language === "bn" ? "ক্লিক করলে প্রতিবার ভিন্ন বিবরণ আসবে" : "Click to cycle fresh suggestions"}
                    </span>
                  </div>

                  {formDescription && (
                    <button
                      type="button"
                      onClick={() => setFormDescription("")}
                      className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      {language === "bn" ? "মুছুন" : "Clear"}
                    </button>
                  )}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  {language === "bn" ? "বাতিল" : "Cancel"}
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(duplicateMatch)}
                  className={`px-6 py-2.5 rounded-xl text-white text-xs font-extrabold shadow-md transition-all cursor-pointer ${
                    duplicateMatch || isSubmitting
                      ? "bg-slate-400 dark:bg-slate-700 cursor-not-allowed opacity-60"
                      : "bg-blue-600 hover:bg-blue-700 shadow-blue-600/30 hover:scale-[1.02] active:scale-[0.98]"
                  }`}
                >
                  {isSubmitting
                    ? language === "bn"
                      ? "যুক্ত হচ্ছে..."
                      : "Adding..."
                    : language === "bn"
                    ? "সেকশন গ্রুপ যুক্ত করুন"
                    : "Add Section Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
