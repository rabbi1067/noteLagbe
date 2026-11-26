"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  SectionGroupItem,
  RetentionPolicy,
  RetentionConfig,
  detectPlatform,
} from "@/types/sectionGroup";
import { useSeuDepartments } from "@/lib/seuDepartments";
import { getRollingAcademicSemesters } from "@/lib/academicSemester";
import FacultyAvatar from "@/components/FacultyAvatar";
import { useLanguage } from "@/context/LanguageContext";
import { toast } from "sonner";
import { getToken } from "@/lib/api";
import {
  Users,
  Search,
  Filter,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  MessageCircle,
  Send,
  Calendar,
  Building2,
  Clock,
  Sparkles,
  Loader2,
  AlertTriangle,
  RefreshCw,
  X,
  CheckCircle2,
  GraduationCap,
  Mail,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  CalendarDays,
} from "lucide-react";

interface AdminSectionGroupsManagerProps {
  onCountChange?: (count: number) => void;
}

export default function AdminSectionGroupsManager({ onCountChange }: AdminSectionGroupsManagerProps = {}) {
  const { language } = useLanguage();
  const isBn = language === "bn";

  const { departments: liveDepartments } = useSeuDepartments();
  const [groups, setGroups] = useState<SectionGroupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [retentionConfig, setRetentionConfig] = useState<RetentionConfig>({ policy: "1_YEAR" });
  const [isUpdatingPolicy, setIsUpdatingPolicy] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedSemester, setSelectedSemester] = useState("ALL");
  const [selectedPlatform, setSelectedPlatform] = useState("ALL");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Manual Expiry Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [manualMonthsInput, setManualMonthsInput] = useState<number>(6);
  const [manualDateInput, setManualDateInput] = useState<string>("");

  // Edit Modal State
  const [editingGroup, setEditingGroup] = useState<SectionGroupItem | null>(null);
  const [editCourseCode, setEditCourseCode] = useState("");
  const [editSectionNumber, setEditSectionNumber] = useState("");
  const [editCourseTitle, setEditCourseTitle] = useState("");
  const [editFacultyInitial, setEditFacultyInitial] = useState("");
  const [editFacultyName, setEditFacultyName] = useState("");
  const [editFacultyEmail, setEditFacultyEmail] = useState("");
  const [editGroupLink, setEditGroupLink] = useState("");
  const [editSemester, setEditSemester] = useState("");
  const [editDepartment, setEditDepartment] = useState("CSE");
  const [editDescription, setEditDescription] = useState("");
  const [editExpiresAt, setEditExpiresAt] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);
  const [adminAiCycle, setAdminAiCycle] = useState(0);

  // Delete Confirmation State
  const [deletingGroup, setDeletingGroup] = useState<SectionGroupItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const availableSemesters = useMemo(() => getRollingAcademicSemesters(new Date(), 2), []);

  // Fetch Section Groups from API
  const fetchGroups = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/section-groups");
      if (res.ok) {
        const json = await res.json();
        if (json.groups && Array.isArray(json.groups)) {
          if (json.groups.length > 0) {
            setGroups(json.groups);
            onCountChange?.(json.groups.length);
            try {
              localStorage.setItem("notelagbe_section_groups_custom", JSON.stringify(json.groups));
            } catch {}
          } else {
            // Check if local cache has items
            try {
              const cached = localStorage.getItem("notelagbe_section_groups_custom");
              if (cached) {
                const parsed = JSON.parse(cached);
                if (Array.isArray(parsed) && parsed.length > 0) {
                  setGroups(parsed);
                  onCountChange?.(parsed.length);
                } else {
                  setGroups([]);
                  onCountChange?.(0);
                }
              } else {
                setGroups([]);
                onCountChange?.(0);
              }
            } catch {
              setGroups([]);
              onCountChange?.(0);
            }
          }
        }
        if (json.retentionConfig) {
          setRetentionConfig(json.retentionConfig);
        } else if (json.retentionPolicy) {
          setRetentionConfig({ policy: json.retentionPolicy });
        }
      }
    } catch (err) {
      console.error("Failed to load section groups in admin:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGroups();
  }, []);

  // Reset to page 1 whenever search or filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedDept, selectedSemester, selectedPlatform]);

  // Update Retention Policy
  const handleRetentionChange = async (newPolicy: RetentionPolicy) => {
    if (newPolicy === "MANUAL") {
      setIsManualModalOpen(true);
      return;
    }

    setIsUpdatingPolicy(true);
    try {
      const token = getToken();
      const res = await fetch("/api/section-groups?action=retention", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ policy: newPolicy }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setRetentionConfig(json.retentionConfig || { policy: newPolicy });
        toast.success(
          isBn
            ? `অটো-ডিলিট পলিসি সফলভাবে '${getPolicyLabel(newPolicy)}' এ আপডেট হয়েছে!`
            : `Retention policy successfully updated to '${getPolicyLabel(newPolicy)}'!`
        );
        fetchGroups();
      } else {
        toast.error(isBn ? "পলিসি আপডেট করতে ব্যর্থ হয়েছে।" : "Failed to update retention policy.");
      }
    } catch {
      toast.error(isBn ? "সার্ভার সংযোগ সমস্যা হয়েছে।" : "Server error updating policy.");
    } finally {
      setIsUpdatingPolicy(false);
    }
  };

  // Save Custom / Manual Retention Policy
  const handleSaveManualPolicy = async () => {
    setIsUpdatingPolicy(true);
    try {
      const token = getToken();
      const res = await fetch("/api/section-groups?action=retention", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          policy: "MANUAL",
          manualMonths: manualMonthsInput > 0 ? manualMonthsInput : undefined,
          manualExpiryDate: manualDateInput || undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setRetentionConfig(json.retentionConfig || { policy: "MANUAL" });
        setIsManualModalOpen(false);
        toast.success(
          isBn
            ? "কাস্টম ম্যানুয়াল রিটেনশন পলিসি সফলভাবে সেভ হয়েছে!"
            : "Custom manual retention policy saved successfully!"
        );
        fetchGroups();
      } else {
        toast.error(isBn ? "পলিসি আপডেট করতে ব্যর্থ হয়েছে।" : "Failed to save manual policy.");
      }
    } catch {
      toast.error(isBn ? "সার্ভার সংযোগ সমস্যা হয়েছে।" : "Server error saving manual policy.");
    } finally {
      setIsUpdatingPolicy(false);
    }
  };

  // Clean Expired Groups
  const handleCleanExpired = async () => {
    try {
      const token = getToken();
      const res = await fetch("/api/section-groups?action=clean_expired", {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(
          isBn
            ? `সফলভাবে ${json.deletedCount} টি মেয়াদোত্তীর্ণ সেকশন গ্রুপ মোছা হয়েছে!`
            : `Successfully cleaned ${json.deletedCount} expired section groups!`
        );
        fetchGroups();
      } else {
        toast.error(isBn ? "মেয়াদোত্তীর্ণ সেকশন মুছতে সমস্যা হয়েছে।" : "Failed to clean expired groups.");
      }
    } catch {
      toast.error(isBn ? "সার্ভার সংযোগ সমস্যা হয়েছে।" : "Server error cleaning expired groups.");
    }
  };

  // Open Edit Modal
  const openEditModal = (group: SectionGroupItem) => {
    setEditingGroup(group);
    setEditCourseCode(group.courseCode);
    setEditSectionNumber(group.sectionNumber);
    setEditCourseTitle(group.courseTitle);
    setEditFacultyInitial(group.facultyInitial);
    setEditFacultyName(group.facultyName);
    setEditFacultyEmail(group.facultyEmail || "");
    setEditGroupLink(group.groupLink);
    setEditSemester(group.semester);
    setEditDepartment(group.department);
    setEditDescription(group.description || "");
    setEditExpiresAt(group.expiresAt ? group.expiresAt.substring(0, 10) : "");
  };

  // Admin AI Description Generator (Cycles Fresh Descriptions)
  const handleAdminAiGenerate = async () => {
    setIsGeneratingAi(true);
    try {
      const nextCycle = adminAiCycle + 1;
      setAdminAiCycle(nextCycle);
      const token = getToken();
      const res = await fetch("/api/ai/suggest-section-description", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          courseCode: editCourseCode,
          courseTitle: editCourseTitle,
          sectionNumber: editSectionNumber,
          facultyName: editFacultyName,
          facultyInitial: editFacultyInitial,
          semester: editSemester,
          department: editDepartment,
          platform: editGroupLink ? detectPlatform(editGroupLink) : "whatsapp",
          language,
          cycleIndex: nextCycle,
          currentDescription: editDescription || "",
        }),
      });
      const data = await res.json();
      if (res.ok && data.suggestion) {
        setEditDescription(data.suggestion);
        toast.success(
          isBn ? "✨ নতুন AI বিবরণ তৈরি হয়েছে!" : "✨ Generated fresh AI description!"
        );
      }
    } catch {
      toast.error(isBn ? "AI বিবরণ তৈরিতে সমস্যা হয়েছে।" : "Failed to generate AI description.");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Save Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;

    setIsSavingEdit(true);
    try {
      const token = getToken();
      const res = await fetch(`/api/section-groups?id=${editingGroup.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          courseCode: editCourseCode,
          sectionNumber: editSectionNumber,
          courseTitle: editCourseTitle,
          facultyInitial: editFacultyInitial,
          facultyName: editFacultyName,
          facultyEmail: editFacultyEmail,
          groupLink: editGroupLink,
          semester: editSemester,
          department: editDepartment,
          description: editDescription,
          expiresAt: editExpiresAt ? new Date(editExpiresAt).toISOString() : undefined,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(
          isBn
            ? `সেকশন গ্রুপ ${json.group.fullSectionCode} সফলভাবে আপডেট হয়েছে!`
            : `Section group ${json.group.fullSectionCode} updated successfully!`
        );
        setEditingGroup(null);
        fetchGroups();
      } else {
        toast.error(json.message || (isBn ? "আপডেট করতে সমস্যা হয়েছে।" : "Failed to update group."));
      }
    } catch {
      toast.error(isBn ? "সার্ভার সংযোগ সমস্যা হয়েছে।" : "Server error updating group.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Confirm Delete Group
  const confirmDeleteGroup = async () => {
    if (!deletingGroup) return;
    setIsDeleting(true);
    try {
      const token = getToken();
      const res = await fetch(`/api/section-groups?id=${deletingGroup.id}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(
          isBn
            ? `${deletingGroup.fullSectionCode} সেকশন গ্রুপ সফলভাবে ডিলিট হয়েছে!`
            : `Section group ${deletingGroup.fullSectionCode} deleted successfully!`
        );
        try {
          const cached = localStorage.getItem("notelagbe_section_groups_custom");
          if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed)) {
              const updated = parsed.filter((g: any) => g.id !== deletingGroup.id);
              localStorage.setItem("notelagbe_section_groups_custom", JSON.stringify(updated));
            }
          }
        } catch {}
        setDeletingGroup(null);
        fetchGroups();
      } else {
        toast.error(isBn ? "ডিলিট করতে সমস্যা হয়েছে।" : "Failed to delete section group.");
      }
    } catch {
      toast.error(isBn ? "সার্ভার সংযোগ সমস্যা হয়েছে।" : "Server error deleting group.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Policy Labels
  const getPolicyLabel = (policy: RetentionPolicy) => {
    switch (policy) {
      case "1_SEMESTER":
        return isBn ? "১ সেমিস্টার" : "1 Semester";
      case "6_MONTHS":
        return isBn ? "৬ মাস" : "6 Months";
      case "1_YEAR":
        return isBn ? "১ বছর" : "1 Year";
      case "MANUAL":
        return isBn ? "ম্যানুয়াল" : "Manual";
      case "NEVER":
        return isBn ? "স্থায়ী (Never)" : "Never";
      default:
        return policy;
    }
  };

  // Filtered Groups
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      // Dept filter
      if (selectedDept !== "ALL" && g.department?.toUpperCase() !== selectedDept.toUpperCase()) {
        return false;
      }
      // Semester filter
      if (selectedSemester !== "ALL" && g.semester?.toLowerCase() !== selectedSemester.toLowerCase()) {
        return false;
      }
      // Platform filter
      if (selectedPlatform !== "ALL" && g.groupPlatform !== selectedPlatform) {
        return false;
      }
      // Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim().replace(/^\.+/, "");
        const matchCode = g.fullSectionCode?.toLowerCase().includes(q) || g.courseCode?.toLowerCase().includes(q);
        const matchSec = g.sectionNumber === q;
        const matchTitle = g.courseTitle?.toLowerCase().includes(q);
        const matchFac = g.facultyInitial?.toLowerCase().includes(q) || g.facultyName?.toLowerCase().includes(q);
        const matchEmail = g.facultyEmail?.toLowerCase().includes(q);
        return matchCode || matchSec || matchTitle || matchFac || matchEmail;
      }
      return true;
    });
  }, [groups, selectedDept, selectedSemester, selectedPlatform, searchQuery]);

  // Pagination Calculations
  const totalItems = filteredGroups.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedGroups = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGroups.slice(start, start + pageSize);
  }, [filteredGroups, currentPage, pageSize]);

  // Overall Statistics
  const totalClicks = useMemo(() => {
    return groups.reduce((acc, curr) => acc + (curr.memberCount || 0), 0);
  }, [groups]);

  const uniqueDepartmentsCount = useMemo(() => {
    return new Set(groups.map((g) => g.department)).size;
  }, [groups]);

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. OVERVIEW STATS (4 KPIS) */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Card 1: Active Groups */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {isBn ? "সক্রিয় সেকশন গ্রুপ" : "Active Section Groups"}
              </p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white pt-1">{groups.length}</h3>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>

          {/* Card 2: Total Clicks */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {isBn ? "মোট স্টুডেন্ট জয়েন ক্লিক" : "Total Join Clicks"}
              </p>
              <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 pt-1">{totalClicks}</h3>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          {/* Card 3: Dept Coverage */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {isBn ? "ডিপার্টমেন্ট কভারেজ" : "Department Coverage"}
              </p>
              <h3 className="text-2xl font-black text-indigo-600 dark:text-indigo-400 pt-1">
                {uniqueDepartmentsCount}
              </h3>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
          </div>

          {/* Card 4: Active Policy */}
          <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {isBn ? "অটো-ডিলিট পলিসি" : "Auto-Delete Policy"}
              </p>
              <h3 className="text-sm sm:text-base font-black text-purple-600 dark:text-purple-400 pt-1 uppercase">
                {getPolicyLabel(retentionConfig.policy)}
              </h3>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. RETENTION POLICY CONTROL BAR */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-blue-900/20 via-indigo-900/15 to-purple-900/20 border border-blue-500/20 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500" />
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              {isBn ? "সেকশন অটো-ডিলিট ও রিটেনশন পলিসি" : "Section Auto-Delete & Retention Policy"}
            </h4>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isBn
              ? "নির্ধারিত টাইম-পিরিয়ডের পর পুরাতন সেকশন গ্রুপ স্বয়ংক্রিয়ভাবে ক্লিন হয়ে যাবে।"
              : "Automatically cleans old section groups after the configured retention time period."}
            {retentionConfig.policy === "MANUAL" && (
              <span className="ml-1 text-purple-600 dark:text-purple-400 font-bold">
                {retentionConfig.manualExpiryDate
                  ? `(${isBn ? "নির্দিষ্ট তারিখ:" : "Expiry Date:"} ${retentionConfig.manualExpiryDate})`
                  : `(${isBn ? "মেয়াদ:" : "Duration:"} ${retentionConfig.manualMonths || 6} ${isBn ? "মাস" : "Months"})`}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Policy Option Buttons */}
          <div className="inline-flex items-center p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
            {(["1_SEMESTER", "6_MONTHS", "1_YEAR", "MANUAL"] as RetentionPolicy[]).map((policy) => (
              <button
                key={policy}
                disabled={isUpdatingPolicy}
                onClick={() => handleRetentionChange(policy)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  retentionConfig.policy === policy
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {getPolicyLabel(policy)}
              </button>
            ))}
          </div>

          {/* Clean Expired Button */}
          <button
            onClick={handleCleanExpired}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
            title={isBn ? "মেয়াদোত্তীর্ণ গ্রুপগুলো এখনই ক্লিন করুন" : "Clean all expired groups right now"}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isBn ? "মেয়াদোত্তীর্ণ মুছুন" : "Clean Expired"}</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. FILTERS & SEARCH BAR */}
      {/* ========================================================================= */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isBn
                  ? "কোর্স কোড (CSE382), সেকশন (.8), ফ্যাকাল্টি (NAAO)..."
                  : "Search by course (CSE382), section (.8), faculty (NAAO)..."
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Department Filter */}
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
            >
              <option value="ALL">{isBn ? "সকল ডিপার্টমেন্ট" : "All Departments"}</option>
              {liveDepartments.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>

            {/* Semester Filter */}
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
            >
              <option value="ALL">{isBn ? "সকল সেমিস্টার" : "All Semesters"}</option>
              {availableSemesters.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            {/* Refresh Button */}
            <button
              onClick={fetchGroups}
              className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title={isBn ? "রিফ্রেশ" : "Refresh"}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. DATA TABLE */}
      {/* ========================================================================= */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-extrabold uppercase tracking-wider">
                <th className="py-3.5 px-4">{isBn ? "সেকশন কোড" : "Section Code"}</th>
                <th className="py-3.5 px-4">{isBn ? "কোর্স টাইটেল & ডিপার্টমেন্ট" : "Course Title & Dept"}</th>
                <th className="py-3.5 px-4">{isBn ? "ফ্যাকাল্টি" : "Faculty"}</th>
                <th className="py-3.5 px-4">{isBn ? "সেমিস্টার" : "Semester"}</th>
                <th className="py-3.5 px-4">{isBn ? "গ্রুপ প্ল্যাটফর্ম" : "Platform"}</th>
                <th className="py-3.5 px-4 text-center">{isBn ? "জয়েন ক্লিক" : "Join Clicks"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "অ্যাকশন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {paginatedGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-slate-400 font-medium">
                    {loading
                      ? (isBn ? "লোড হচ্ছে..." : "Loading section groups...")
                      : (isBn ? "কোনো সেকশন গ্রুপ পাওয়া যায়নি।" : "No section groups found.")}
                  </td>
                </tr>
              ) : (
                paginatedGroups.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Section Code */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center px-2.5 py-1 rounded-xl bg-slate-900 text-white font-mono text-sm font-black border border-slate-700 shadow-xs">
                        <span>{g.courseCode}</span>
                        <span className="text-cyan-400">.{g.sectionNumber}</span>
                      </div>
                    </td>

                    {/* Course Title, Dept & Description */}
                    <td className="py-3.5 px-4 min-w-[220px]">
                      <div className="font-bold text-slate-900 dark:text-white leading-snug">{g.courseTitle}</div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {g.department}
                        </span>
                        {g.description && (
                          <span
                            className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[280px]"
                            title={g.description}
                          >
                            💬 {g.description}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Faculty */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <FacultyAvatar
                          image={g.facultyAvatar}
                          name={g.facultyName}
                          initial={g.facultyInitial}
                          size="sm"
                          className="w-7 h-7 rounded-full"
                        />
                        <div>
                          <div className="font-extrabold text-slate-900 dark:text-white">
                            <span className="text-blue-600 dark:text-blue-400 font-mono mr-1">[{g.facultyInitial}]</span>
                            {g.facultyName}
                          </div>
                          {g.facultyEmail && <div className="text-[10px] text-slate-400">{g.facultyEmail}</div>}
                        </div>
                      </div>
                    </td>

                    {/* Semester */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-bold text-slate-700 dark:text-slate-300">
                      {g.semester}
                    </td>

                    {/* Group Platform & Direct Link */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <a
                        href={g.groupLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900 font-bold hover:underline"
                      >
                        <span className="capitalize">{g.groupPlatform}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>

                    {/* Real Join Clicks */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-center">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                        👥 {g.memberCount || 0}
                      </span>
                    </td>

                    {/* Actions: Edit & Delete */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEditModal(g)}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                          title={isBn ? "এডিট করুন" : "Edit Group"}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setDeletingGroup(g)}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          title={isBn ? "ডিলিট করুন" : "Delete Group"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ========================================================================= */}
        {/* PAGINATION BAR */}
        {/* ========================================================================= */}
        {totalItems > 0 && (
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            {/* Left: Range Info */}
            <div className="text-slate-500 dark:text-slate-400 font-medium">
              {isBn
                ? `${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalItems)} দেখাচ্ছে (মোট ${totalItems} টি সেকশন গ্রুপ)`
                : `Showing ${(currentPage - 1) * pageSize + 1}-${Math.min(currentPage * pageSize, totalItems)} of ${totalItems} section groups`}
            </div>

            {/* Right: Controls & Page Chips */}
            <div className="flex items-center gap-3">
              {/* Page Size Dropdown */}
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">{isBn ? "প্রতি পেজে:" : "Per page:"}</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-300"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>

              {/* Prev / Next & Page Buttons */}
              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                  title={isBn ? "পূর্ববর্তী পেজ" : "Previous page"}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                      currentPage === page
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                  title={isBn ? "পরবর্তী পেজ" : "Next page"}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 5. MANUAL RETENTION MODAL POPUP */}
      {/* ========================================================================= */}
      {isManualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {isBn ? "ম্যানুয়াল রিটেনশন ও এক্সপায়ারি কনফিগার" : "Configure Manual Retention & Expiry"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <p className="text-slate-500 dark:text-slate-400">
                {isBn
                  ? "সেকশন গ্রুপের মেয়াদ কত মাস থাকবে অথবা নির্দিষ্ট কোন তারিখে স্বয়ংক্রিয়ভাবে মুছে যাবে তা সেট করুন:"
                  : "Set how many months section groups stay active, or specify an exact calendar date for auto-deletion:"}
              </p>

              {/* Option A: Custom Duration in Months */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-purple-500" />
                  <span>{isBn ? "অপশন ১: নির্দিষ্ট মাস নির্ধারণ (মাস ভিত্তিক)" : "Option A: Duration in Months"}</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={manualMonthsInput}
                    onChange={(e) => setManualMonthsInput(parseInt(e.target.value, 10) || 1)}
                    className="w-24 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white text-sm"
                  />
                  <span className="font-medium text-slate-500">{isBn ? "মাস পর অটো-ডিলিট হবে" : "months active"}</span>
                </div>
              </div>

              {/* Option B: Specific Calendar Expiry Date */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-blue-500" />
                  <span>{isBn ? "অপশন ২: সুনির্দিষ্ট এক্সপায়ারি তারিখ (ক্যালেন্ডার)" : "Option B: Specific Expiry Date"}</span>
                </label>
                <input
                  type="date"
                  value={manualDateInput}
                  onChange={(e) => setManualDateInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white text-xs sm:text-sm"
                />
                <span className="text-[11px] text-slate-400 block">
                  {isBn
                    ? "এই তারিখ বা তার পরবর্তী সময়ে পুরাতন গ্রুপগুলো মেয়াদোত্তীর্ণ হিসেবে গণ্য হবে।"
                    : "Groups will expire on or after this exact calendar date."}
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                {isBn ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={isUpdatingPolicy}
                onClick={handleSaveManualPolicy}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold shadow-md cursor-pointer"
              >
                {isUpdatingPolicy
                  ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
                  : (isBn ? "পলিসি সেভ করুন" : "Save Policy")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. FULL-FEATURED EDIT MODAL POPUP */}
      {/* ========================================================================= */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[92vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {isBn ? "সেকশন গ্রুপ এডিট করুন" : "Edit Section Group"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {/* Department & Course Code */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "টার্গেট ডিপার্টমেন্ট *" : "Target Department *"}
                  </label>
                  <select
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    {liveDepartments.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "কোর্স কোড *" : "Course Code *"}
                  </label>
                  <input
                    type="text"
                    value={editCourseCode}
                    onChange={(e) => setEditCourseCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold uppercase"
                  />
                </div>
              </div>

              {/* Course Title */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isBn ? "কোর্স টাইটেল *" : "Course Title *"}
                </label>
                <input
                  type="text"
                  value={editCourseTitle}
                  onChange={(e) => setEditCourseTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                />
              </div>

              {/* Section Number & Semester */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "সেকশন নম্বর *" : "Section Number *"}
                  </label>
                  <input
                    type="text"
                    value={editSectionNumber}
                    onChange={(e) => setEditSectionNumber(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "সেমিস্টার *" : "Semester *"}
                  </label>
                  <select
                    value={editSemester}
                    onChange={(e) => setEditSemester(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  >
                    {availableSemesters.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Faculty Initial & Name */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "ফ্যাকাল্টি ইনিশিয়াল *" : "Faculty Initial *"}
                  </label>
                  <input
                    type="text"
                    value={editFacultyInitial}
                    onChange={(e) => setEditFacultyInitial(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold uppercase"
                  />
                </div>
                <div className="col-span-2 space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isBn ? "ফ্যাকাল্টির নাম *" : "Faculty Name *"}
                  </label>
                  <input
                    type="text"
                    value={editFacultyName}
                    onChange={(e) => setEditFacultyName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Faculty Email */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isBn ? "ফ্যাকাল্টি ইমেইল (ঐচ্ছিক)" : "Faculty Email (Optional)"}
                </label>
                <input
                  type="email"
                  value={editFacultyEmail}
                  onChange={(e) => setEditFacultyEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                />
              </div>

              {/* Group Invite Link */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isBn ? "গ্রুপ ইনভাইট লিংক *" : "Group Invite Link *"}
                </label>
                <input
                  type="url"
                  value={editGroupLink}
                  onChange={(e) => setEditGroupLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                />
              </div>

              {/* Short Description with AI Suggest */}
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                    <span>{isBn ? "শর্ট ডেসক্রিপশন" : "Short Description"}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-gradient-to-r from-blue-600 to-indigo-600 text-white">
                      AI Suggest
                    </span>
                  </label>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800">
                    {editDescription.length}/180
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value.slice(0, 180))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm font-medium focus:outline-none focus:border-blue-500 resize-none transition-all"
                />
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleAdminAiGenerate}
                    disabled={isGeneratingAi}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-white font-extrabold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-md cursor-pointer disabled:opacity-60"
                  >
                    {isGeneratingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-cyan-300" />}
                    <span>
                      {isGeneratingAi
                        ? (isBn ? "লিখছে..." : "Writing...")
                        : editDescription
                        ? (isBn ? "🔄 ভিন্ন AI Suggestion" : "🔄 Try Another Suggestion")
                        : (isBn ? "✨ AI Suggest" : "✨ AI Suggest")}
                    </span>
                  </button>
                  {editDescription && (
                    <button
                      type="button"
                      onClick={() => setEditDescription("")}
                      className="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      {isBn ? "মুছুন" : "Clear"}
                    </button>
                  )}
                </div>
              </div>

              {/* Expiry Date (Optional Override) */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isBn ? "কাস্টম এক্সপায়ারি তারিখ (ঐচ্ছিক)" : "Custom Expiry Date (Optional)"}
                </label>
                <input
                  type="date"
                  value={editExpiresAt}
                  onChange={(e) => setEditExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                />
              </div>

              {/* Modal Actions */}
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-60"
                >
                  {isSavingEdit
                    ? (isBn ? "সংরক্ষণ হচ্ছে..." : "Saving...")
                    : (isBn ? "আপডেট করুন" : "Save Changes")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. DEDICATED DELETE CONFIRMATION MODAL POPUP */}
      {/* ========================================================================= */}
      {deletingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
                {isBn ? "সেকশন গ্রুপ ডিলিট করবেন?" : "Confirm Delete Section Group?"}
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBn
                  ? `আপনি কি নিশ্চিত যে আপনি ${deletingGroup.fullSectionCode} (${deletingGroup.courseTitle}) গ্রুপটি স্থায়ীভাবে মুছে ফেলতে চান?`
                  : `Are you sure you want to permanently delete ${deletingGroup.fullSectionCode} (${deletingGroup.courseTitle})?`}
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                disabled={isDeleting}
                onClick={() => setDeletingGroup(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                {isBn ? "বাতিল" : "Cancel"}
              </button>
              <button
                disabled={isDeleting}
                onClick={confirmDeleteGroup}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-md cursor-pointer disabled:opacity-60"
              >
                {isDeleting
                  ? (isBn ? "ডিলিট হচ্ছে..." : "Deleting...")
                  : (isBn ? "হ্যাঁ, ডিলিট করুন" : "Yes, Delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
