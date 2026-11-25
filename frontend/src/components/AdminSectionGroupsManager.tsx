"use client";

import React, { useState, useEffect, useMemo } from "react";
import { SectionGroupItem, RetentionPolicy, detectPlatform } from "@/app/api/section-groups/route";
import { useSeuDepartments } from "@/lib/seuDepartments";
import { getCurrentAcademicSemester, getRollingAcademicSemesters } from "@/lib/academicSemester";
import FacultyAvatar from "@/components/FacultyAvatar";
import { toast } from "sonner";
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
} from "lucide-react";

export default function AdminSectionGroupsManager() {
  const { departments: liveDepartments } = useSeuDepartments();
  const [groups, setGroups] = useState<SectionGroupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [retentionPolicy, setRetentionPolicy] = useState<RetentionPolicy>("1_YEAR");
  const [isUpdatingPolicy, setIsUpdatingPolicy] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("ALL");
  const [selectedSemester, setSelectedSemester] = useState("ALL");
  const [selectedPlatform, setSelectedPlatform] = useState("ALL");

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
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Delete Confirmation State
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);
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
          setGroups(json.groups);
        }
        if (json.retentionPolicy) {
          setRetentionPolicy(json.retentionPolicy);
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

  // Update Retention Policy
  const handleRetentionChange = async (newPolicy: RetentionPolicy) => {
    setIsUpdatingPolicy(true);
    try {
      const res = await fetch("/api/section-groups?action=retention", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ policy: newPolicy }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setRetentionPolicy(newPolicy);
        toast.success(`অটো-ডিলিট পলিসি সফলভাবে '${newPolicy.replace("_", " ")}' এ আপডেট হয়েছে!`);
      } else {
        toast.error("পলিসি আপডেট করতে ব্যর্থ হয়েছে।");
      }
    } catch {
      toast.error("সার্ভার ত্রুটি।");
    } finally {
      setIsUpdatingPolicy(false);
    }
  };

  // Clean Expired Groups
  const handleCleanExpired = async () => {
    try {
      const res = await fetch("/api/section-groups?action=clean_expired", { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(`সফলভাবে ${json.deletedCount} টি মেয়াদোত্তীর্ণ সেকশন গ্রুপ ডিলিট করা হয়েছে!`);
        fetchGroups();
      } else {
        toast.error("মেয়াদোত্তীর্ণ সেকশন মুছতে সমস্যা হয়েছে।");
      }
    } catch {
      toast.error("সার্ভার ত্রুটি।");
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
  };

  // Save Edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGroup) return;

    if (!editCourseCode || !editSectionNumber || !editCourseTitle || !editFacultyInitial || !editFacultyName || !editGroupLink) {
      toast.error("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
      return;
    }

    if (!/^https?:\/\//i.test(editGroupLink.trim())) {
      toast.error("সঠিক গ্রুপ লিঙ্ক দিন (http:// বা https:// সহ)");
      return;
    }

    setIsSavingEdit(true);
    try {
      const res = await fetch(`/api/section-groups?id=${editingGroup.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingGroup.id,
          courseCode: editCourseCode.toUpperCase().trim(),
          sectionNumber: editSectionNumber.trim(),
          courseTitle: editCourseTitle.trim(),
          department: editDepartment,
          semester: editSemester,
          facultyInitial: editFacultyInitial.toUpperCase().trim(),
          facultyName: editFacultyName.trim(),
          facultyEmail: editFacultyEmail.trim() || undefined,
          groupLink: editGroupLink.trim(),
          description: editDescription.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(`সেকশন গ্রুপ ${editCourseCode}.${editSectionNumber} সফলভাবে আপডেট হয়েছে!`);
        setEditingGroup(null);
        fetchGroups();
      } else {
        toast.error(json.message || "আপডেট ব্যর্থ হয়েছে।");
      }
    } catch {
      toast.error("সার্ভার ত্রুটি।");
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Admin Gemini AI Description Generator (Cycles Fresh Descriptions)
  const [adminAiCycle, setAdminAiCycle] = useState(0);
  const handleAdminGeminiGenerate = async () => {
    setIsGeneratingAi(true);
    try {
      const nextCycle = adminAiCycle + 1;
      setAdminAiCycle(nextCycle);
      const res = await fetch("/api/ai/suggest-section-description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseCode: editCourseCode,
          courseTitle: editCourseTitle,
          sectionNumber: editSectionNumber,
          facultyName: editFacultyName,
          facultyInitial: editFacultyInitial,
          semester: editSemester,
          department: editDepartment,
          platform: editGroupLink ? detectPlatform(editGroupLink) : "whatsapp",
          language: "bn",
          cycleIndex: nextCycle,
          currentDescription: editDescription || "",
        }),
      });
      const data = await res.json();
      if (res.ok && data.suggestion) {
        setEditDescription(data.suggestion);
        toast.success("✨ নতুন AI বিবরণ তৈরি হয়েছে!");
      }
    } catch {
      toast.error("AI জেনারেশনে সমস্যা হয়েছে।");
    } finally {
      setIsGeneratingAi(false);
    }
  };

  // Delete Group
  const confirmDeleteGroup = async () => {
    if (!deletingGroupId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/section-groups?id=${deletingGroupId}`, { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success("সেকশন গ্রুপটি সফলভাবে ডিলিট করা হয়েছে!");
        setGroups((prev) => prev.filter((g) => g.id !== deletingGroupId));
        setDeletingGroupId(null);
      } else {
        toast.error(json.message || "ডিলিট ব্যর্থ হয়েছে।");
      }
    } catch {
      toast.error("সার্ভার ত্রুটি।");
    } finally {
      setIsDeleting(false);
    }
  };

  // Filtered Groups
  const filteredGroups = useMemo(() => {
    return groups.filter((g) => {
      const matchDept = selectedDept === "ALL" || g.department?.toUpperCase() === selectedDept.toUpperCase();
      const matchSem = selectedSemester === "ALL" || g.semester?.toLowerCase() === selectedSemester.toLowerCase();
      const matchPlat = selectedPlatform === "ALL" || g.groupPlatform === selectedPlatform;

      if (!matchDept || !matchSem || !matchPlat) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      const strippedQ = q.replace(/^\.+/, "");
      return (
        g.fullSectionCode.toLowerCase().includes(q) ||
        g.courseCode.toLowerCase().includes(q) ||
        g.sectionNumber.toLowerCase() === strippedQ ||
        g.courseTitle.toLowerCase().includes(q) ||
        g.facultyInitial.toLowerCase().includes(q) ||
        g.facultyName.toLowerCase().includes(q) ||
        (g.facultyEmail && g.facultyEmail.toLowerCase().includes(q))
      );
    });
  }, [groups, selectedDept, selectedSemester, selectedPlatform, searchQuery]);

  // Aggregate Stats
  const totalClicks = useMemo(() => {
    return groups.reduce((acc, g) => acc + (g.memberCount || 0), 0);
  }, [groups]);

  const totalDepts = useMemo(() => {
    return new Set(groups.map((g) => g.department)).size;
  }, [groups]);

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. TOP STATS CARDS */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">সক্রিয় সেকশন গ্রুপ</span>
            <h3 className="text-2xl font-black text-slate-900 dark:text-white">{groups.length}</h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Users className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">মোট স্টুডেন্ট জয়েন ক্লিক</span>
            <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{totalClicks}</h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">ডিপার্টমেন্ট কভারেজ</span>
            <h3 className="text-2xl font-black text-indigo-600 dark:text-indigo-400">{totalDepts}</h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">অটো-ডিলিট পলিসি</span>
            <h3 className="text-sm font-black text-purple-600 dark:text-purple-400 capitalize">
              {retentionPolicy.replace("_", " ")}
            </h3>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. AUTO-EXPIRY & RETENTION SETTINGS BAR */}
      {/* ========================================================================= */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white border border-indigo-500/20 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-cyan-400" />
            <h4 className="text-sm font-extrabold text-white">সেকশন অটো-ডিলিট ও রিটেনশন পলিসি</h4>
          </div>
          <p className="text-xs text-slate-300">
            নির্ধারিত টাইম-পিরিয়ডের পর পুরাতন সেকশন গ্রুপ স্বয়ংক্রিয়ভাবে ক্লিন হয়ে যাবে।
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-800/80 border border-slate-700 text-xs">
            {(["1_SEMESTER", "1_YEAR", "2_YEARS", "NEVER"] as RetentionPolicy[]).map((policy) => (
              <button
                key={policy}
                disabled={isUpdatingPolicy}
                onClick={() => handleRetentionChange(policy)}
                className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                  retentionPolicy === policy
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                    : "text-slate-300 hover:text-white hover:bg-slate-700/60"
                }`}
              >
                {policy === "1_SEMESTER"
                  ? "১ সেমিস্টার"
                  : policy === "1_YEAR"
                  ? "১ বছর"
                  : policy === "2_YEARS"
                  ? "২ বছর"
                  : "ম্যানুয়াল"}
              </button>
            ))}
          </div>

          <button
            onClick={handleCleanExpired}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs shadow-md transition-all cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>মেয়াদোত্তীর্ণ মুছুন</span>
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
              placeholder="কোর্স কোড (CSE382), সেকশন (.8), ফ্যাকাল্টি (NAAO)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
            >
              <option value="ALL">সকল ডিপার্টমেন্ট</option>
              {liveDepartments.map((d) => (
                <option key={d.code} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>

            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-bold"
            >
              <option value="ALL">সকল সেমিস্টার</option>
              {availableSemesters.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              onClick={fetchGroups}
              className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4" />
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
                <th className="py-3.5 px-4">সেকশন কোড</th>
                <th className="py-3.5 px-4">কোর্স টাইটেল & ডিপার্টমেন্ট</th>
                <th className="py-3.5 px-4">ফ্যাকাল্টি</th>
                <th className="py-3.5 px-4">সেমিস্টার</th>
                <th className="py-3.5 px-4">গ্রুপ প্ল্যাটফর্ম</th>
                <th className="py-3.5 px-4 text-center">জয়েন ক্লিক</th>
                <th className="py-3.5 px-4 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {filteredGroups.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    কোনো সেকশন গ্রুপ পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                filteredGroups.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    {/* Section Code */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center px-2.5 py-1 rounded-xl bg-slate-900 text-white font-mono text-sm font-black border border-slate-700">
                        <span>{g.courseCode}</span>
                        <span className="text-cyan-400">.{g.sectionNumber}</span>
                      </div>
                    </td>

                    {/* Course Title, Dept & Description */}
                    <td className="py-3.5 px-4 min-w-[220px]">
                      <div className="font-bold text-slate-900 dark:text-white leading-snug">{g.courseTitle}</div>
                      <div className="flex items-center gap-1.5 mt-1">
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
                          title="Edit Group"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => setDeletingGroupId(g.id)}
                          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                          title="Delete Group"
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
      </div>

      {/* ========================================================================= */}
      {/* 5. EDIT MODAL */}
      {/* ========================================================================= */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
          <div className="relative w-full max-w-lg my-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 text-slate-900 dark:text-white shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-lg font-black">সেকশন গ্রুপ আপডেট করুন</h3>
              <button
                onClick={() => setEditingGroup(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">কোর্স কোড *</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={editCourseCode}
                    onChange={(e) => setEditCourseCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold uppercase"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">সেকশন নম্বর (সর্বোচ্চ ৩) *</label>
                  <input
                    type="text"
                    maxLength={3}
                    value={editSectionNumber}
                    onChange={(e) => setEditSectionNumber(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">কোর্সের পূর্ণ নাম *</label>
                <input
                  type="text"
                  maxLength={120}
                  value={editCourseTitle}
                  onChange={(e) => setEditCourseTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">ফ্যাকাল্টি ইনিশিয়াল *</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={editFacultyInitial}
                    onChange={(e) => setEditFacultyInitial(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">ফ্যাকাল্টির পুরো নাম *</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editFacultyName}
                    onChange={(e) => setEditFacultyName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">গ্রুপ ইনভাইট লিংক *</label>
                <input
                  type="url"
                  maxLength={300}
                  value={editGroupLink}
                  onChange={(e) => setEditGroupLink(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                    <span>শর্ট ডেসক্রিপশন</span>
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
                    onClick={handleAdminGeminiGenerate}
                    disabled={isGeneratingAi}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-white font-extrabold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-md cursor-pointer disabled:opacity-60"
                  >
                    {isGeneratingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-cyan-300" />}
                    <span>{isGeneratingAi ? "লিখছে..." : "✨ AI Suggest"}</span>
                  </button>
                  {editDescription && (
                    <button
                      type="button"
                      onClick={() => setEditDescription("")}
                      className="text-[11px] text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      ক্লিয়ার
                    </button>
                  )}
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-md"
                >
                  {isSavingEdit ? "সংরক্ষণ হচ্ছে..." : "আপডেট করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. DELETE CONFIRMATION MODAL */}
      {/* ========================================================================= */}
      {deletingGroupId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h4 className="text-base font-extrabold text-slate-900 dark:text-white">সেকশন গ্রুপ ডিলিট করবেন?</h4>
              <p className="text-xs text-slate-500">
                এই সেকশন গ্রুপটি স্থায়ীভাবে মুছে ফেলা হবে।
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                disabled={isDeleting}
                onClick={() => setDeletingGroupId(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300"
              >
                বাতিল
              </button>
              <button
                disabled={isDeleting}
                onClick={confirmDeleteGroup}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold shadow-md"
              >
                {isDeleting ? "ডিলিট হচ্ছে..." : "হ্যাঁ, ডিলিট করুন"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
