"use client";

import React from "react";
import dynamic from "next/dynamic";
import { FolderOpen, X, Video, ExternalLink } from "lucide-react";
import { api } from "@/lib/api";
import SearchableCourseSelect from "@/components/SearchableCourseSelect";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";
import SearchableDepartmentSelect, { type DeptStatCount } from "@/components/SearchableDepartmentSelect";
import { DuplicateWarningBanner } from "@/components/DuplicateWarningBanner";

const MultiPageUploader = dynamic(() => import("@/components/MultiPageUploader"), { ssr: false });

interface AdminResourceModalProps {
  showResourceModal: boolean;
  closeResourceModal: () => void;
  editingResource: any | null;
  handleSaveResource: (e: React.FormEvent) => void;
  resDeptFilter: string;
  setResDeptFilter: React.Dispatch<React.SetStateAction<string>>;
  courses: any[];
  teachers: any[];
  filteredModalCourses: any[];
  filteredModalTeachers: any[];
  resCourseCode: string;
  setResCourseCode: React.Dispatch<React.SetStateAction<string>>;
  resTeacherId: any;
  setResTeacherId: React.Dispatch<React.SetStateAction<any>>;
  dynamicDepartments: any[];
  departmentStatsMap: Map<string, DeptStatCount>;
  language: "en" | "bn";
  resTitle: string;
  setResTitle: React.Dispatch<React.SetStateAction<string>>;
  resType: string;
  setResType: React.Dispatch<React.SetStateAction<string>>;
  resSemester: string;
  setResSemester: React.Dispatch<React.SetStateAction<string>>;
  setResYear: React.Dispatch<React.SetStateAction<number>>;
  resourceDupCheck: any;
  resCourseVideoUrl: string;
  setResCourseVideoUrl: React.Dispatch<React.SetStateAction<string>>;
  resFileUrl: string;
  setResFileUrl: React.Dispatch<React.SetStateAction<string>>;
  resFileName: string;
  setResFileName: React.Dispatch<React.SetStateAction<string>>;
  resFileSize: string;
  setResFileSize: React.Dispatch<React.SetStateAction<string>>;
  smartModalUploadMeta: { smartBaseTitle: string; smartFileName: string };
  setViewingResource: React.Dispatch<React.SetStateAction<any | null>>;
  savingResource: boolean;
}

export default function AdminResourceModal({
  showResourceModal,
  closeResourceModal,
  editingResource,
  handleSaveResource,
  resDeptFilter,
  setResDeptFilter,
  courses,
  teachers,
  filteredModalCourses,
  filteredModalTeachers,
  resCourseCode,
  setResCourseCode,
  resTeacherId,
  setResTeacherId,
  dynamicDepartments,
  departmentStatsMap,
  language,
  resTitle,
  setResTitle,
  resType,
  setResType,
  resSemester,
  setResSemester,
  setResYear,
  resourceDupCheck,
  resCourseVideoUrl,
  setResCourseVideoUrl,
  resFileUrl,
  setResFileUrl,
  resFileName,
  setResFileName,
  resFileSize,
  setResFileSize,
  smartModalUploadMeta,
  setViewingResource,
  savingResource,
}: AdminResourceModalProps) {
  if (!showResourceModal) return null;

  return (
    <div onClick={closeResourceModal} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-blue-500/20 text-blue-500 shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">
                {editingResource ? "Edit Academic Resource" : "Upload New Academic Material"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {editingResource ? "Update syllabus, title or cloud PDF attachment" : "Register learning materials, question papers or lab assets"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeResourceModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveResource} className="space-y-4 text-xs">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="font-bold text-slate-700 dark:text-slate-300">Target Department</label>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold truncate">
                {resDeptFilter === "ALL" ? "All Departments active" : `Filters ${resDeptFilter} courses & faculty`}
              </span>
            </div>
            <SearchableDepartmentSelect
              value={resDeptFilter}
              onChange={(nextDept) => {
                setResDeptFilter(nextDept);
                const matchingCourses =
                  nextDept === "ALL"
                    ? courses
                    : courses.filter((c) => (c.department || "CSE").trim().toUpperCase() === nextDept.trim().toUpperCase());
                if (matchingCourses.length === 0) {
                  setResCourseCode("");
                } else if (!resCourseCode || !matchingCourses.some((c) => c.code === resCourseCode)) {
                  setResCourseCode(matchingCourses[0].code);
                }
                if (nextDept !== "ALL" && resTeacherId) {
                  const teacher = teachers.find((t) => Number(t.id) === Number(resTeacherId));
                  if (teacher && (teacher.department || "CSE").trim().toUpperCase() !== nextDept.trim().toUpperCase()) {
                    setResTeacherId("");
                  }
                }
              }}
              departments={dynamicDepartments}
              statsMap={departmentStatsMap}
              totalCoursesCount={courses.length}
              totalTeachersCount={teachers.length}
              mode="catalog"
              variant="classic"
              accentColor="blue"
              language={language}
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Target Course *</label>
            <SearchableCourseSelect
              value={resCourseCode}
              onChange={setResCourseCode}
              courses={filteredModalCourses}
              placeholder={
                resDeptFilter === "ALL"
                  ? `Search course across all departments (${courses.length} courses)...`
                  : filteredModalCourses.length === 0
                  ? `No courses found in ${resDeptFilter} department`
                  : `Select ${resDeptFilter} course (${filteredModalCourses.length} available)...`
              }
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Course Instructor / Faculty</label>
            <SearchableTeacherSelect
              value={resTeacherId}
              onChange={setResTeacherId}
              teachers={filteredModalTeachers}
              placeholder={
                resDeptFilter === "ALL"
                  ? `Search faculty across all departments (${teachers.length} faculty)...`
                  : filteredModalTeachers.length === 0
                  ? `No faculty found in ${resDeptFilter} department (or select General)`
                  : `Select ${resDeptFilter} faculty (${filteredModalTeachers.length} available) or general...`
              }
            />
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Material Title *</label>
            <input
              type="text"
              required
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder={
                resType === "QUIZ_CT" || resType === "LAB_QUIZ"
                  ? `e.g. ${resCourseCode || "CSE"} Quiz & CT Question 1 (or CT-1, CT-2, Section A)`
                  : "e.g. Lecture Slides - Graph BFS & DFS Traversal"
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="min-w-0">
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center h-4 whitespace-nowrap">Material Type *</label>
              <select
                value={resType}
                onChange={(e) => setResType(e.target.value)}
                className="w-full h-[38px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium"
              >
                <option value="NOTE">Lecture Hand Note / Slides</option>
                <option value="MID_QUESTION">Midterm Question Paper</option>
                <option value="FINAL_QUESTION">Final Exam Paper</option>
                <option value="QUIZ_CT">Quiz / Class Test (CT)</option>
                <option value="LAB_MANUAL">Lab Manual / Experiment Sheet</option>
                <option value="LAB_QUIZ">Lab Quiz Paper</option>
                <option value="LAB_FINAL">Lab Final Examination</option>
                <option value="LAB_REPORT">Lab Report Sample</option>
                <option value="LAB_HAND_NOTE">Lab Hand Note</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between gap-1 h-4 whitespace-nowrap">
                <span>Semester *</span>
                <span className="text-[10px] font-medium text-slate-400">(e.g. Fall 2026)</span>
              </label>
              <input
                type="text"
                required
                value={resSemester}
                onChange={(e) => {
                  setResSemester(e.target.value);
                  const m = e.target.value.match(/(20\d\d)/);
                  if (m) setResYear(parseInt(m[1], 10));
                }}
                placeholder="e.g. Fall 2026"
                className={`w-full h-[38px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-blue-500 font-medium ${
                  resourceDupCheck.isDuplicate ? "border-red-500 ring-2 ring-red-500/20" : "border-slate-200 dark:border-slate-800"
                }`}
              />
            </div>
          </div>

          {editingResource && (
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2 mb-1 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wide inline-flex items-center gap-1 shadow-2xs">▶ YouTube</span>
                  <span>Course Video Lecture / Walkthrough (Optional)</span>
                </span>
                {resCourseVideoUrl && (
                  <a href={resCourseVideoUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-red-500 font-bold hover:underline flex items-center gap-1">
                    <span>Preview Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={resCourseVideoUrl}
                  onChange={(e) => setResCourseVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/playlist?list=... or video link"
                  className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-red-500 font-medium text-xs font-mono transition-colors"
                />
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-red-500 pointer-events-none">
                  <Video className="w-4 h-4" />
                </div>
                {resCourseVideoUrl && (
                  <button type="button" onClick={() => setResCourseVideoUrl("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer" title="Clear video link">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-400 mt-1">YouTube playlist or lecture video for {resCourseCode}.</p>
            </div>
          )}

          {(resType === "QUIZ_CT" || resType === "LAB_QUIZ") && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
              <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span>
                {language === "bn"
                  ? "একই সেমিস্টারে একাধিক কুইজ / সিটি প্রশ্ন আপলোড অনুমোদিত (যেমন: CT 1, CT 2, CT 3, Section A/B)।"
                  : "Supported: Multiple Quiz & CT questions can be uploaded for the same semester (e.g. CT 1, CT 2, CT 3, Section A/B)."}
              </span>
            </div>
          )}

          <DuplicateWarningBanner checking={resourceDupCheck.checkingDuplicate} duplicateInfo={resourceDupCheck.duplicateInfo} language={language} />

          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <label className="font-bold text-slate-700 dark:text-slate-300">Attach Material / Examination File *</label>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-500/20 shrink-0">
                  Multi-Page Auto-Merge
                </span>
              </div>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Question Paper Page 1 &amp; 2 Auto-Merge into 1 PDF</span>
            </div>

            <MultiPageUploader
              key={editingResource?.id ? `edit-res-${editingResource.id}-${resFileUrl}` : `new-res-${resFileUrl}`}
              uploadFn={api.admin.uploadMaterialFile}
              maxFileSizeMb={0}
              onUploadSuccess={(res) => {
                setResFileUrl(res.url);
                setResFileName(res.fileName || "");
                setResFileSize(res.fileSize || "");
                const isGenericTitle =
                  !resTitle.trim() ||
                  resTitle.toLowerCase().startsWith("whatsapp") ||
                  resTitle.toLowerCase().startsWith("img_") ||
                  resTitle.toLowerCase().startsWith("screenshot") ||
                  resTitle.toLowerCase().startsWith("document") ||
                  resTitle.toLowerCase().startsWith("file");
                if (isGenericTitle) {
                  setResTitle(smartModalUploadMeta.smartBaseTitle);
                }
              }}
              onClear={() => {
                setResFileUrl("");
                setResFileName("");
                setResFileSize("");
              }}
              onInspectExisting={
                editingResource && resFileUrl
                  ? () =>
                      setViewingResource({
                        ...editingResource,
                        fileUrl: resFileUrl,
                        title: resTitle || editingResource.title,
                        type: resType,
                        semesterName: resSemester,
                        courseCode: resCourseCode || editingResource.course?.code,
                      })
                  : undefined
              }
              initialUrl={resFileUrl}
              initialFileName={resFileName}
              initialFileSize={resFileSize}
              titleHint={
                resTitle.trim() &&
                !resTitle.toLowerCase().startsWith("whatsapp") &&
                !resTitle.toLowerCase().startsWith("img_") &&
                !resTitle.toLowerCase().startsWith("screenshot")
                  ? resTitle
                  : smartModalUploadMeta.smartFileName
              }
              language="en"
              accentColor="blue"
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={closeResourceModal} className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingResource || resourceDupCheck.isDuplicate}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-600/25 disabled:opacity-50 transition-all cursor-pointer"
            >
              {savingResource ? "Saving..." : editingResource ? "Update Resource" : "Upload Material"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
