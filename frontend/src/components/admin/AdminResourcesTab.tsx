"use client";

import React from "react";
import {
  BookOpen,
  ArrowUpRight,
  FileText,
  FileQuestion,
  Layers,
  Search,
  X,
  Download,
  Plus,
  RefreshCw,
  Building2,
  Eye,
  Video,
  Edit3,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { formatSemesterDisplay } from "@/lib/academicSemester";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";
import SearchableDepartmentSelect, { type DeptStatCount } from "@/components/SearchableDepartmentSelect";
import SearchableResourceTypeSelect from "@/components/SearchableResourceTypeSelect";
import TablePagination from "@/components/admin/AdminTablePagination";

interface AdminResourcesTabProps {
  language: "en" | "bn";
  isSuperAdmin: boolean;
  totalMaterialsCount: number;
  dynamicDepartments: any[];
  lectureNotesCount: number;
  examQuestionsCount: number;
  midQuestionsCount: number;
  finalQuestionsCount: number;
  labAssetsCount: number;
  quizCtCount: number;
  resourceTypeFilter: string;
  setResourceTypeFilter: React.Dispatch<React.SetStateAction<string>>;
  resourceSearch: string;
  setResourceSearch: React.Dispatch<React.SetStateAction<string>>;
  departmentFilter: string;
  setDepartmentFilter: React.Dispatch<React.SetStateAction<string>>;
  departmentStatsMap: Map<string, DeptStatCount>;
  approvedResources: any[];
  filteredResources: any[];
  paginatedResources: any[];
  teachers: any[];
  facultyFilterForMaterials: string;
  setFacultyFilterForMaterials: React.Dispatch<React.SetStateAction<string>>;
  handleDownloadFacultyZip: (teacherId: any, teacherName: string) => void;
  downloadingFacultyZipId: any;
  openNewResourceModal: () => void;
  handleFastRefreshMaterials: () => void;
  refreshingMaterialsFast: boolean;
  openCourseVideoModal: (teacherId?: any, courseCode?: string) => void;
  setShowAddDeptModal: React.Dispatch<React.SetStateAction<boolean>>;
  getResourceTypeBadge: (type: string) => { label: string; className: string };
  getDeptColorClass: (dept?: string) => string;
  isImageFile: (url?: string | null) => boolean;
  setViewingResource: React.Dispatch<React.SetStateAction<any | null>>;
  onOpenFacebookShare?: (res: any) => void;
  openEditResourceModal: (res: any) => void;
  handleDeleteResource: (id: number) => void;
  resourcePage: number;
  totalResourcePages: number;
  RESOURCE_PAGE_SIZE: number;
  setResourcePage: React.Dispatch<React.SetStateAction<number>>;
}

export default function AdminResourcesTab({
  language,
  isSuperAdmin,
  totalMaterialsCount,
  dynamicDepartments,
  lectureNotesCount,
  examQuestionsCount,
  midQuestionsCount,
  finalQuestionsCount,
  labAssetsCount,
  quizCtCount,
  resourceTypeFilter,
  setResourceTypeFilter,
  resourceSearch,
  setResourceSearch,
  departmentFilter,
  setDepartmentFilter,
  departmentStatsMap,
  approvedResources,
  filteredResources,
  paginatedResources,
  teachers,
  facultyFilterForMaterials,
  setFacultyFilterForMaterials,
  handleDownloadFacultyZip,
  downloadingFacultyZipId,
  openNewResourceModal,
  handleFastRefreshMaterials,
  refreshingMaterialsFast,
  openCourseVideoModal,
  setShowAddDeptModal,
  getResourceTypeBadge,
  getDeptColorClass,
  isImageFile,
  setViewingResource,
  onOpenFacebookShare,
  openEditResourceModal,
  handleDeleteResource,
  resourcePage,
  totalResourcePages,
  RESOURCE_PAGE_SIZE,
  setResourcePage,
}: AdminResourcesTabProps) {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight sm:tracking-wider leading-tight">Total Materials</p>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">{totalMaterialsCount}</div>
            <p className="text-[11px] sm:text-xs text-blue-600 dark:text-blue-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
              <span>Across {dynamicDepartments.length} <span className="sm:hidden">Depts</span><span className="hidden sm:inline">Departments</span></span>
            </p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>

        <div
          onClick={() => setResourceTypeFilter(resourceTypeFilter === "NOTES" ? "ALL" : "NOTES")}
          className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-emerald-500/40 transition-all group"
        >
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
              <span className="sm:hidden">Handnotes</span>
              <span className="hidden sm:inline">Lecture Handnotes</span>
            </p>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">{lectureNotesCount}</div>
            <p className="text-[11px] sm:text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
              <span className="truncate sm:hidden">Slides &amp; Notes</span>
              <span className="truncate hidden sm:inline">Slides &amp; Student Notes</span>
              <ArrowUpRight className="w-3.5 h-3.5 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>

        <div
          onClick={() => setResourceTypeFilter(resourceTypeFilter === "EXAMS" ? "ALL" : "EXAMS")}
          className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-purple-500/40 transition-all group"
        >
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
              <span className="sm:hidden">Exam Papers</span>
              <span className="hidden sm:inline">Exam Questions</span>
            </p>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">{examQuestionsCount}</div>
            <p className="text-[11px] sm:text-xs text-purple-600 dark:text-purple-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
              <span className="truncate">{midQuestionsCount} <span className="sm:hidden">Mid</span><span className="hidden sm:inline">Midterm</span> • {finalQuestionsCount} Final</span>
              <ArrowUpRight className="w-3.5 h-3.5 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
            <FileQuestion className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>

        <div
          onClick={() => setResourceTypeFilter(resourceTypeFilter === "LABS" ? "ALL" : "LABS")}
          className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-cyan-500/40 transition-all group"
        >
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">Labs &amp; Quizzes</p>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">{labAssetsCount + quizCtCount}</div>
            <p className="text-[11px] sm:text-xs text-cyan-600 dark:text-cyan-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
              <span className="truncate">{labAssetsCount} Lab • {quizCtCount} <span className="sm:hidden">CT/Quiz</span><span className="hidden sm:inline">Quizzes/CT</span></span>
              <ArrowUpRight className="w-3.5 h-3.5 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            </p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => setResourceTypeFilter("ALL")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "ALL"
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <span>All Materials</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono">{totalMaterialsCount}</span>
        </button>

        <button
          onClick={() => setResourceTypeFilter("NOTES")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "NOTES" || resourceTypeFilter === "NOTE"
              ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-500"
          }`}
        >
          <span>Lecture Handnotes</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-emerald-500/10 font-mono">{lectureNotesCount}</span>
        </button>

        <button
          onClick={() => setResourceTypeFilter("MID_QUESTION")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "MID_QUESTION"
              ? "bg-amber-600 text-white shadow-sm shadow-amber-600/30"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-amber-500"
          }`}
        >
          <span>Midterm Questions</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-amber-500/10 font-mono">{midQuestionsCount}</span>
        </button>

        <button
          onClick={() => setResourceTypeFilter("FINAL_QUESTION")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "FINAL_QUESTION"
              ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-purple-500"
          }`}
        >
          <span>Final Exam Questions</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-purple-500/10 font-mono">{finalQuestionsCount}</span>
        </button>

        <button
          onClick={() => setResourceTypeFilter("QUIZ_CT")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "QUIZ_CT"
              ? "bg-sky-600 text-white shadow-sm shadow-sky-600/30"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-sky-500"
          }`}
        >
          <span>Quizzes &amp; CTs</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-sky-500/10 font-mono">{quizCtCount}</span>
        </button>

        <button
          onClick={() => setResourceTypeFilter("LABS")}
          className={`px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
            resourceTypeFilter === "LABS"
              ? "bg-cyan-600 text-white shadow-sm shadow-cyan-600/30"
              : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-cyan-500"
          }`}
        >
          <span>Lab Manuals &amp; Reports</span>
          <span className="text-[11px] px-1.5 py-0.2 rounded-md bg-cyan-500/10 font-mono">{labAssetsCount}</span>
        </button>
      </div>

      <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col gap-3 sm:gap-3.5 shadow-sm">
        <div className="relative w-full">
          <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={resourceSearch}
            onChange={(e) => setResourceSearch(e.target.value)}
            placeholder="Search title, course code, teacher..."
            className="w-full pl-10 sm:pl-11 pr-10 py-2.5 sm:py-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all shadow-inner"
          />
          {resourceSearch && (
            <button
              onClick={() => setResourceSearch("")}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs rounded-lg transition-colors cursor-pointer"
              title="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-2 w-full lg:w-auto min-w-0">
            <div className="grid grid-cols-2 sm:hidden gap-2 w-full">
              <div className="w-full min-w-0">
                <SearchableDepartmentSelect
                  value={departmentFilter}
                  onChange={setDepartmentFilter}
                  departments={dynamicDepartments}
                  statsMap={departmentStatsMap}
                  totalResourcesCount={approvedResources.length}
                  allLabel="All Depts"
                  mode="resources"
                  compact={true}
                  accentColor="blue"
                  language={language}
                />
              </div>

              <div className="w-full min-w-0">
                <SearchableResourceTypeSelect
                  value={resourceTypeFilter}
                  onChange={setResourceTypeFilter}
                  includeAll={true}
                  allLabel="All Types"
                  allowClear={false}
                  compact={true}
                  accentColor="blue"
                  language={language}
                />
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-2 flex-wrap">
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[13px] text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Departments ({filteredResources.length})</option>
                {dynamicDepartments.map((dept) => (
                  <option key={dept} value={dept}>{dept} Department</option>
                ))}
              </select>

              <select
                value={resourceTypeFilter}
                onChange={(e) => setResourceTypeFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[13px] text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Material Types</option>
                <option value="NOTES">All Notes &amp; Docs</option>
                <option value="NOTE">Lecture Notes</option>
                <option value="EXAMS">All Exam Papers (Mid &amp; Final)</option>
                <option value="MID_QUESTION">Midterm Exams</option>
                <option value="FINAL_QUESTION">Final Exams</option>
                <option value="QUIZ_CT">Quiz &amp; Class Tests</option>
                <option value="LABS">All Lab Assets</option>
                <option value="LAB_MANUAL">Lab Manuals</option>
                <option value="LAB_QUIZ">Lab Quizzes</option>
                <option value="LAB_FINAL">Lab Finals</option>
                <option value="LAB_REPORT">Lab Reports</option>
                <option value="LAB_HAND_NOTE">Lab Hand Notes</option>
                <option value="QUESTION_COURSE_IN">Course-In / Assignments</option>
                <option value="OTHERS">Other Materials</option>
              </select>
            </div>

            {isSuperAdmin && (
              <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-1.5 p-2 sm:p-1 rounded-2xl bg-purple-500/10 border border-purple-500/30 shadow-xs min-w-0">
                <div className="w-full sm:w-60 xl:w-68 min-w-0">
                  <SearchableTeacherSelect
                    value={facultyFilterForMaterials !== "ALL" && facultyFilterForMaterials ? Number(facultyFilterForMaterials) : ""}
                    onChange={(val) => setFacultyFilterForMaterials(val ? String(val) : "ALL")}
                    teachers={teachers}
                    placeholder={language === "bn" ? `শিক্ষক খুঁজুন (মোট ${teachers.length} জন)...` : `Search faculty (${teachers.length} total)...`}
                    allowGeneral={true}
                    generalLabel={language === "bn" ? `👨‍🏫 সকল শিক্ষক (${teachers.length})` : `👨‍🏫 All Faculty (${teachers.length})`}
                    generalSubLabel={language === "bn" ? "সকল ডিপার্টমেন্টের সব ম্যাটেরিয়াল দেখাবে" : "Show all materials across departments"}
                    compact={true}
                    language={language}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (facultyFilterForMaterials === "ALL" || !facultyFilterForMaterials) {
                      toast.error(language === "bn" ? "অনুগ্রহ করে প্রথমে শিক্ষক নির্বাচন করুন।" : "Please search and select a faculty member first.");
                      return;
                    }
                    const tObj = teachers.find((t) => String(t.id) === String(facultyFilterForMaterials));
                    handleDownloadFacultyZip(facultyFilterForMaterials, tObj?.name || "Faculty");
                  }}
                  disabled={facultyFilterForMaterials === "ALL" || !facultyFilterForMaterials || downloadingFacultyZipId !== null}
                  className={`w-full sm:w-auto justify-center px-3 py-2 rounded-xl font-black text-xs flex items-center gap-1.5 transition-all shadow-md shrink-0 ${
                    facultyFilterForMaterials !== "ALL" && facultyFilterForMaterials
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-600/30 cursor-pointer hover:scale-[1.02] sm:hover:scale-105 active:scale-95"
                      : "bg-slate-800 text-slate-400 sm:text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60 sm:opacity-50"
                  }`}
                >
                  <Download className={`w-3.5 h-3.5 shrink-0 ${downloadingFacultyZipId ? "animate-bounce" : ""}`} />
                  <span className="truncate whitespace-nowrap">
                    {downloadingFacultyZipId
                      ? "Zipping..."
                      : facultyFilterForMaterials !== "ALL" && facultyFilterForMaterials
                      ? `Download Faculty ZIP (${filteredResources.length})`
                      : "Download Faculty ZIP"}
                  </span>
                  <span className="text-[10px] bg-white/20 px-1 py-0.2 rounded font-black shrink-0">👑</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex sm:hidden flex-col gap-2 w-full pt-1">
            <button
              type="button"
              onClick={openNewResourceModal}
              className="w-full py-3 px-4 rounded-2xl font-extrabold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Upload Material</span>
            </button>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleFastRefreshMaterials}
                disabled={refreshingMaterialsFast}
                className="py-2.5 px-2 rounded-xl font-bold text-[11px] bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-blue-500 shrink-0 ${refreshingMaterialsFast ? "animate-spin" : ""}`} />
                <span className="truncate">Refresh</span>
              </button>

              <button
                type="button"
                onClick={() => openCourseVideoModal()}
                className="py-2.5 px-2 rounded-xl font-bold text-[11px] bg-red-600/95 hover:bg-red-500 text-white shadow-sm shadow-red-600/20 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
              >
                <span className="text-[10px] font-black shrink-0">▶</span>
                <span className="truncate">Video</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAddDeptModal(true)}
                className="py-2.5 px-2 rounded-xl font-bold text-[11px] bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span className="truncate">+ Dept</span>
              </button>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleFastRefreshMaterials}
              disabled={refreshingMaterialsFast}
              className="px-4 py-2.5 rounded-2xl font-bold text-[13px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title={language === "bn" ? "ম্যাটেরিয়াল ও কোর্স রিফ্রেশ করুন" : "Refresh Materials & Courses"}
            >
              <RefreshCw className={`w-4 h-4 text-blue-500 ${refreshingMaterialsFast ? "animate-spin" : ""}`} />
              <span>{language === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
            </button>

            <button
              type="button"
              onClick={openNewResourceModal}
              className="px-4 py-2.5 rounded-2xl font-bold text-[13px] bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25 flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Material</span>
            </button>

            <button
              type="button"
              onClick={() => openCourseVideoModal()}
              className="px-4 py-2.5 rounded-2xl font-bold text-[13px] bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/20 flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <span className="text-xs font-black">▶</span>
              <span>+ Course Video</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddDeptModal(true)}
              className="px-4 py-2.5 rounded-2xl font-bold text-[13px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-all shadow-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <Building2 className="w-4 h-4 text-blue-500" />
              <span>+ Dept</span>
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
          {paginatedResources.length > 0 ? (
            paginatedResources.map((r) => {
              const typeBadge = getResourceTypeBadge(r.type);
              const resDept = r.course?.department || r.department || "CSE";
              const deptBadgeClass = getDeptColorClass(resDept);
              return (
                <div key={`mob-res-${r.id}`} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-black text-[11px] px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">{r.course?.code || "GEN"}</span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${deptBadgeClass}`}>{resDept}</span>
                      <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${typeBadge.className}`}>{typeBadge.label}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                      {formatSemesterDisplay(r.semesterName, r.academicYear)}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <p className="font-bold text-xs text-slate-900 dark:text-white leading-snug line-clamp-2">{r.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {r.course?.title || "General Course"} •{" "}
                      <span className="font-mono">{isImageFile(r.fileUrl) ? "Image" : r.fileUrl?.includes("drive.google.com") ? "Drive" : "PDF"}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100/80 dark:border-slate-800/60">
                    {r.teacher ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-6 h-6 rounded-lg bg-purple-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {r.teacher.initial ? r.teacher.initial.slice(0, 2) : r.teacher.name?.charAt(0)}
                        </div>
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                          {r.teacher.name}{r.teacher.initial ? ` [${r.teacher.initial}]` : ""}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic text-[11px]">General / Shared</span>
                    )}

                    <div className="flex items-center gap-1 shrink-0">
                      {(r.fileUrl || r.id) && (
                        <button type="button" onClick={() => setViewingResource(r)} className="px-2 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[10px] font-bold flex items-center gap-1 cursor-pointer">
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      )}
                      <button type="button" onClick={() => openCourseVideoModal(r.teacher?.id, r.course?.code)} className="p-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 cursor-pointer" title="Course Video">
                        <Video className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => openEditResourceModal(r)} className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 cursor-pointer" title="Edit Material">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDeleteResource(r.id)} className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 cursor-pointer" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="px-4 py-10 text-center text-slate-500 dark:text-slate-400">
              <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
              <p className="font-bold text-xs">No academic materials found matching your filters.</p>
              <p className="text-[11px] mt-1">Try resetting the department filter or search term.</p>
            </div>
          )}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
              <tr>
                <th className="px-4 xl:px-5 py-4 whitespace-nowrap">Course &amp; Dept</th>
                <th className="px-4 xl:px-5 py-4 whitespace-nowrap">Material Title &amp; Format</th>
                <th className="px-4 xl:px-5 py-4 whitespace-nowrap">Assigned Faculty</th>
                <th className="px-4 xl:px-5 py-4 whitespace-nowrap">Category</th>
                <th className="px-4 xl:px-5 py-4 whitespace-nowrap">Semester</th>
                <th className="px-4 xl:px-5 py-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {paginatedResources.length > 0 ? (
                paginatedResources.map((r) => {
                  const typeBadge = getResourceTypeBadge(r.type);
                  const resDept = r.course?.department || r.department || "CSE";
                  const deptBadgeClass = getDeptColorClass(resDept);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 xl:px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col gap-1 shrink-0">
                            <span className="font-mono font-black text-xs px-2.5 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-center whitespace-nowrap">{r.course?.code || "GEN"}</span>
                            <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border text-center whitespace-nowrap ${deptBadgeClass}`}>{resDept}</span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[175px] xl:max-w-[235px]" title={r.course?.title}>{r.course?.title || "General Course"}</p>
                            <p className="text-xs text-slate-400 font-mono mt-0.5 whitespace-nowrap">{r.course?.credits || 3.0} Credits {r.course?.isLab ? "• Lab Course" : ""}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 xl:px-5 py-4">
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900 dark:text-white max-w-[195px] xl:max-w-[280px] truncate" title={r.title}>{r.title}</p>
                          <div className="flex items-center gap-2.5 text-xs text-slate-400 whitespace-nowrap">
                            <span className="flex items-center gap-1 font-mono">
                              <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{isImageFile(r.fileUrl) ? "Image Asset" : r.fileUrl?.includes("drive.google.com") ? "Google Drive" : "PDF Document"}</span>
                            </span>
                            {(r.fileUrl || r.id) && (
                              <button
                                type="button"
                                onClick={() => setViewingResource(r)}
                                className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                <span>View &amp; Fix</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 xl:px-5 py-4">
                        {r.teacher ? (
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-purple-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold text-xs flex items-center justify-center shrink-0">
                              {r.teacher.initial ? r.teacher.initial.slice(0, 2) : r.teacher.name?.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <span className="text-sm text-slate-800 dark:text-slate-200 font-semibold block truncate max-w-[150px] xl:max-w-[200px]" title={r.teacher.name}>{r.teacher.name}</span>
                              <div className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
                                {r.teacher.initial && <span className="font-mono text-purple-600 dark:text-purple-400">[{r.teacher.initial}]</span>}
                                {r.teacher.room && <span className="truncate max-w-[110px] xl:max-w-[160px]">• Rm {r.teacher.room}</span>}
                              </div>
                            </div>
                            {isSuperAdmin && r.teacher?.id && (
                              <button
                                type="button"
                                onClick={() => handleDownloadFacultyZip(r.teacher.id, r.teacher.name)}
                                disabled={downloadingFacultyZipId === r.teacher.id}
                                className="p-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors shrink-0 cursor-pointer"
                              >
                                <Download className={`w-4 h-4 ${downloadingFacultyZipId === r.teacher.id ? "animate-bounce" : ""}`} />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-xs whitespace-nowrap">General / Dept Shared</span>
                        )}
                      </td>

                      <td className="px-4 xl:px-5 py-4 whitespace-nowrap">
                        <span className={`px-3 py-1 rounded-lg text-xs font-extrabold border inline-block whitespace-nowrap ${typeBadge.className}`}>{typeBadge.label}</span>
                      </td>

                      <td className="px-4 xl:px-5 py-4 whitespace-nowrap">
                        <span className="font-mono text-xs text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 whitespace-nowrap inline-block">
                          {formatSemesterDisplay(r.semesterName, r.academicYear)}
                        </span>
                      </td>

                      <td className="px-4 xl:px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button type="button" onClick={() => openCourseVideoModal(r.teacher?.id, r.course?.code)} className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-500/10 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer" title={`Manage Video Lecture for ${r.course?.code || "Course"} (${r.teacher?.name || "Faculty"})`}>
                            <Video className="w-4 h-4" />
                          </button>
                          {isSuperAdmin && onOpenFacebookShare ? (
                            <button
                              type="button"
                              onClick={() => onOpenFacebookShare(r)}
                              className={`relative p-2 rounded-xl transition-colors cursor-pointer ${
                                r.fbPostId
                                  ? "text-[#1877F2] bg-[#1877F2]/10 hover:bg-[#1877F2]/20"
                                  : "text-slate-500 hover:text-[#1877F2] hover:bg-[#1877F2]/10 dark:text-slate-400 dark:hover:text-[#60A5FA] dark:hover:bg-[#1877F2]/15"
                              }`}
                              title={r.fbPostId ? "Shared on NoteLagbe Facebook Page (Click to Re-Share)" : "Share to NoteLagbe Facebook Page"}
                            >
                              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
                              </svg>
                              {r.fbPostId && (
                                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              )}
                            </button>
                          ) : (
                            (r.fileUrl || r.id) && (
                              <button type="button" onClick={() => setViewingResource(r)} className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="View, Rotate & Fix Orientation">
                                <Eye className="w-4 h-4" />
                              </button>
                            )
                          )}
                          <button onClick={() => openEditResourceModal(r)} className="p-2 rounded-xl text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-amber-400 dark:hover:bg-slate-800 transition-colors" title="Edit Material">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeleteResource(r.id)} className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-slate-800 transition-colors" title="Delete Permanently">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                    <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2 opacity-50" />
                    <p className="font-bold">No academic materials found matching your filters.</p>
                    <p className="text-xs mt-1">Try resetting the department filter or search term.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={resourcePage}
          totalPages={totalResourcePages}
          totalItems={filteredResources.length}
          itemsPerPage={RESOURCE_PAGE_SIZE}
          onPageChange={setResourcePage}
          itemName="materials"
        />
      </div>
    </div>
  );
}
