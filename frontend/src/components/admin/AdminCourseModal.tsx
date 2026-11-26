"use client";

import React from "react";
import { GraduationCap, X, Video, RefreshCw } from "lucide-react";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";

interface AdminCourseModalProps {
  showCourseModal: boolean;
  setShowCourseModal: React.Dispatch<React.SetStateAction<boolean>>;
  editingCourse: any | null;
  handleSaveCourse: (e: React.FormEvent) => void;
  courseFormCode: string;
  setCourseFormCode: React.Dispatch<React.SetStateAction<string>>;
  courseFormIsCustomDept: boolean;
  setCourseFormIsCustomDept: React.Dispatch<React.SetStateAction<boolean>>;
  courseFormCustomDept: string;
  setCourseFormCustomDept: React.Dispatch<React.SetStateAction<string>>;
  courseFormDept: string;
  setCourseFormDept: React.Dispatch<React.SetStateAction<string>>;
  dynamicDepartments: any[];
  courseFormTitle: string;
  setCourseFormTitle: React.Dispatch<React.SetStateAction<string>>;
  courseFormCredits: number;
  setCourseFormCredits: React.Dispatch<React.SetStateAction<number>>;
  courseFormSemester: number;
  setCourseFormSemester: React.Dispatch<React.SetStateAction<number>>;
  courseFormIsLab: boolean;
  setCourseFormIsLab: React.Dispatch<React.SetStateAction<boolean>>;
  courseFormPrereq: string;
  setCourseFormPrereq: React.Dispatch<React.SetStateAction<string>>;
  courseFormTeacherId: number | "";
  setCourseFormTeacherId: React.Dispatch<React.SetStateAction<number | "">>;
  teachers: any[];
  courseFormVideoUrl: string;
  setCourseFormVideoUrl: React.Dispatch<React.SetStateAction<string>>;
  savingCourse: boolean;
}

export default function AdminCourseModal({
  showCourseModal,
  setShowCourseModal,
  editingCourse,
  handleSaveCourse,
  courseFormCode,
  setCourseFormCode,
  courseFormIsCustomDept,
  setCourseFormIsCustomDept,
  courseFormCustomDept,
  setCourseFormCustomDept,
  courseFormDept,
  setCourseFormDept,
  dynamicDepartments,
  courseFormTitle,
  setCourseFormTitle,
  courseFormCredits,
  setCourseFormCredits,
  courseFormSemester,
  setCourseFormSemester,
  courseFormIsLab,
  setCourseFormIsLab,
  courseFormPrereq,
  setCourseFormPrereq,
  courseFormTeacherId,
  setCourseFormTeacherId,
  teachers,
  courseFormVideoUrl,
  setCourseFormVideoUrl,
  savingCourse,
}: AdminCourseModalProps) {
  if (!showCourseModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h3 className="font-black text-base text-slate-900 dark:text-white">
              {editingCourse ? `Edit Course: ${editingCourse.code}` : "Add New Academic Course"}
            </h3>
          </div>
          <button
            onClick={() => setShowCourseModal(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveCourse} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Course Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingCourse)}
                value={courseFormCode}
                onChange={(e) => setCourseFormCode(e.target.value.toUpperCase())}
                placeholder="e.g. CSE325"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700 dark:text-slate-300 block">Department *</label>
                <button
                  type="button"
                  onClick={() => {
                    setCourseFormIsCustomDept(!courseFormIsCustomDept);
                    if (!courseFormIsCustomDept) setCourseFormCustomDept("");
                  }}
                  className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {courseFormIsCustomDept ? "← Pick from List" : "+ Enter Custom"}
                </button>
              </div>
              {courseFormIsCustomDept ? (
                <input
                  type="text"
                  required
                  value={courseFormCustomDept}
                  onChange={(e) => setCourseFormCustomDept(e.target.value.toUpperCase())}
                  placeholder="e.g. LAW, PHR, ARCH, ENG"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-blue-500/50 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              ) : (
                <select
                  value={courseFormDept}
                  onChange={(e) => {
                    if (e.target.value === "__NEW__") {
                      setCourseFormIsCustomDept(true);
                      setCourseFormCustomDept("");
                    } else {
                      setCourseFormDept(e.target.value);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                >
                  {dynamicDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept} Department
                    </option>
                  ))}
                  <option value="__NEW__">+ Add New Department...</option>
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Course Title *</label>
            <input
              type="text"
              required
              value={courseFormTitle}
              onChange={(e) => setCourseFormTitle(e.target.value)}
              placeholder="e.g. Artificial Intelligence & Expert Systems"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Credits *</label>
              <input
                type="number"
                step="0.5"
                required
                value={courseFormCredits}
                onChange={(e) => setCourseFormCredits(parseFloat(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Semester (1-12)</label>
              <input
                type="number"
                value={courseFormSemester}
                onChange={(e) => setCourseFormSemester(parseInt(e.target.value, 10))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                id="labCheckbox"
                checked={courseFormIsLab}
                onChange={(e) => setCourseFormIsLab(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 bg-slate-100 dark:bg-slate-900 border-slate-300 dark:border-slate-800"
              />
              <label htmlFor="labCheckbox" className="font-bold text-slate-700 dark:text-slate-300 select-none cursor-pointer">
                Practical Lab?
              </label>
            </div>
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Prerequisite (Optional)</label>
            <input
              type="text"
              value={courseFormPrereq}
              onChange={(e) => setCourseFormPrereq(e.target.value)}
              placeholder="e.g. CSE141, CSE241"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          {!editingCourse && (
            <div>
              <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Initial Assigning Faculty (Optional)</label>
              <SearchableTeacherSelect
                value={courseFormTeacherId}
                onChange={setCourseFormTeacherId}
                teachers={
                  courseFormDept && courseFormDept !== "ALL"
                    ? teachers.filter((t) => (t.department || "CSE").trim().toUpperCase() === courseFormDept.trim().toUpperCase())
                    : teachers
                }
                placeholder={
                  courseFormDept && courseFormDept !== "ALL"
                    ? `Assign initial ${courseFormDept} faculty member...`
                    : "Assign initial faculty member..."
                }
              />
            </div>
          )}

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wide inline-flex items-center gap-1 shadow-2xs">
                  ▶ YouTube
                </span>
                <span>Course Video Lecture / Playlist (Optional)</span>
              </span>
              <span className="text-[10px] text-slate-400 font-medium">1 link per course</span>
            </label>
            <div className="relative">
              <input
                type="url"
                value={courseFormVideoUrl}
                onChange={(e) => setCourseFormVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/playlist?list=... or video link"
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-red-500 text-xs font-mono transition-colors"
              />
              <div className="absolute left-3 top-1/2 -translate-y-1/2 text-red-500 pointer-events-none">
                <Video className="w-4 h-4" />
              </div>
              {courseFormVideoUrl && (
                <button
                  type="button"
                  onClick={() => setCourseFormVideoUrl("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear video link"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowCourseModal(false)}
              className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingCourse}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5"
            >
              {savingCourse ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{editingCourse ? "Save Course Changes" : "Create Course"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
