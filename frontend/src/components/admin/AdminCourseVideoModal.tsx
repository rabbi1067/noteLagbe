"use client";

import React from "react";
import {
  Video,
  X,
  GraduationCap,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { notifyDataChanged } from "@/lib/sync";
import SearchableCourseSelect from "@/components/SearchableCourseSelect";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";
import SearchableDepartmentSelect, { type DeptStatCount } from "@/components/SearchableDepartmentSelect";
import FacultyAvatar from "@/components/FacultyAvatar";

interface AdminCourseVideoModalProps {
  showCourseVideoModal: boolean;
  closeCourseVideoModal: () => void;
  handleSaveCourseVideo: (e: React.FormEvent) => void;
  courseVideoDeptFilter: string;
  setCourseVideoDeptFilter: React.Dispatch<React.SetStateAction<string>>;
  dynamicDepartments: any[];
  departmentStatsMap: Map<string, DeptStatCount>;
  courses: any[];
  teachers: any[];
  language: "en" | "bn";
  courseVideoOnlyActive: boolean;
  setCourseVideoOnlyActive: React.Dispatch<React.SetStateAction<boolean>>;
  eligibleVideoTeachers: any[];
  eligibleVideoTeacherOptions: any[];
  courseVideoTeacherId: number | "";
  handleSelectTeacherForVideo: (teacherId: number | "") => void;
  teacherCoursesList: any[];
  loadingTeacherCourses: boolean;
  courseVideoCode: string;
  handleSelectCourseForVideo: (code: string) => void;
  courseVideoUrl: string;
  setCourseVideoUrl: React.Dispatch<React.SetStateAction<string>>;
  setTeacherCoursesList: React.Dispatch<React.SetStateAction<any[]>>;
  setCourses: React.Dispatch<React.SetStateAction<any[]>>;
  savingCourseVideo: boolean;
}

export default function AdminCourseVideoModal({
  showCourseVideoModal,
  closeCourseVideoModal,
  handleSaveCourseVideo,
  courseVideoDeptFilter,
  setCourseVideoDeptFilter,
  dynamicDepartments,
  departmentStatsMap,
  courses,
  teachers,
  language,
  courseVideoOnlyActive,
  setCourseVideoOnlyActive,
  eligibleVideoTeachers,
  eligibleVideoTeacherOptions,
  courseVideoTeacherId,
  handleSelectTeacherForVideo,
  teacherCoursesList,
  loadingTeacherCourses,
  courseVideoCode,
  handleSelectCourseForVideo,
  courseVideoUrl,
  setCourseVideoUrl,
  setTeacherCoursesList,
  setCourses,
  savingCourseVideo,
}: AdminCourseVideoModalProps) {
  if (!showCourseVideoModal) return null;

  const targetTeacher = teachers.find((t) => Number(t.id) === Number(courseVideoTeacherId));

  return (
    <div
      onClick={closeCourseVideoModal}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border-t sm:border border-slate-200 dark:border-slate-800 p-4 sm:p-7 shadow-2xl space-y-4 max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 sm:p-2.5 rounded-xl sm:rounded-2xl bg-red-600/10 text-red-600 dark:text-red-400 flex items-center justify-center shadow-xs shrink-0">
              <Video className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Faculty Course Video Lectures</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900">
                  1 Video Per Course
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Assign YouTube video lecture or playlist for each course taught by faculty members
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCourseVideoModal}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveCourseVideo} className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className="font-bold text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                Dept:
              </span>
              <div className="flex-1 min-w-0 sm:max-w-[230px]">
                <SearchableDepartmentSelect
                  value={courseVideoDeptFilter}
                  onChange={setCourseVideoDeptFilter}
                  departments={dynamicDepartments}
                  statsMap={departmentStatsMap}
                  totalCoursesCount={courses.length}
                  totalTeachersCount={teachers.length}
                  allLabel={`All Departments (${teachers.length})`}
                  mode="catalog"
                  compact={true}
                  accentColor="blue"
                  language={language}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCourseVideoOnlyActive(!courseVideoOnlyActive)}
              className={`px-2.5 py-2 sm:py-1.5 rounded-xl text-[11px] font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
                courseVideoOnlyActive
                  ? "bg-purple-600 text-white border-purple-500 shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:text-purple-600"
              }`}
              title="Only show faculty members with minimum 1 conducted course"
            >
              <span className="text-[10px]">⭐</span>
              <span>With Conducted Courses</span>
            </button>
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
              <span>Select Faculty Member *</span>
              <span className="text-[10px] text-slate-400 font-medium">
                {eligibleVideoTeachers.length} Faculty Members Available
              </span>
            </label>
            <SearchableTeacherSelect
              value={courseVideoTeacherId ? Number(courseVideoTeacherId) : null}
              onChange={handleSelectTeacherForVideo}
              teachers={eligibleVideoTeacherOptions}
              allowGeneral={false}
              placeholder="Search faculty by name or initial (e.g. Sakib, Gazi, Belal)..."
            />
          </div>

          {!targetTeacher ? (
            <div className="p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center space-y-2">
              <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
                <GraduationCap className="w-5 h-5" />
              </div>
              <p className="font-bold text-xs text-slate-700 dark:text-slate-300">
                Please select a faculty member above
              </p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Choose any faculty member to view their conducted courses and assign or update YouTube video lectures.
              </p>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-transparent dark:from-blue-950/40 dark:via-purple-950/40 border border-blue-500/20 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FacultyAvatar
                    image={targetTeacher.image}
                    name={targetTeacher.name}
                    initial={targetTeacher.initial}
                    designation={targetTeacher.designation}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="font-extrabold text-xs text-slate-900 dark:text-white truncate">
                      {targetTeacher.name} {targetTeacher.initial ? `[${targetTeacher.initial}]` : ""}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {targetTeacher.designation || "Faculty"} • {targetTeacher.department || "CSE"} • {targetTeacher.room || "Room 606"}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-extrabold text-[11px] shrink-0 border border-purple-200 dark:border-purple-800">
                  {teacherCoursesList.length} Courses Conducted
                </span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700 dark:text-slate-300">
                    Select Course for Video Lecture:
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Click any course to edit its video
                  </span>
                </div>

                {loadingTeacherCourses && teacherCoursesList.length === 0 ? (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-red-500" />
                    <span>Loading courses conducted by {targetTeacher.name}...</span>
                  </div>
                ) : teacherCoursesList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {teacherCoursesList.map((item: any) => {
                      const cCode = item.course?.code || item.code || "";
                      const cTitle = item.course?.title || item.title || "";
                      const hasVideo = Boolean(item.videoUrl);
                      const isSelected = cCode.toUpperCase() === courseVideoCode.toUpperCase();

                      return (
                        <button
                          key={cCode}
                          type="button"
                          onClick={() => handleSelectCourseForVideo(cCode)}
                          className={`p-2.5 rounded-xl text-left transition-all border flex items-center justify-between gap-2 cursor-pointer ${
                            isSelected
                              ? "bg-red-50 dark:bg-red-950/40 border-red-500 ring-2 ring-red-500/20 shadow-xs"
                              : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-black text-[11px] text-blue-600 dark:text-blue-400">
                                {cCode}
                              </span>
                              {isSelected && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-red-600 text-white">
                                  Selected
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-xs text-slate-900 dark:text-white truncate mt-0.5">
                              {cTitle}
                            </p>
                          </div>
                          <div className="shrink-0 flex items-center">
                            {hasVideo ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-extrabold text-[10px] border border-emerald-500/20 flex items-center gap-0.5">
                                <span>▶</span>
                                <span>Video</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-medium">
                                No video
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400 text-xs">
                    No courses currently conducted by this faculty. You can pick any course from the catalog below!
                  </div>
                )}

                {!courseVideoCode && teacherCoursesList.length > 0 && (
                  <div className="mt-2.5 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
                    <span className="font-bold">👆 Please click a course above</span>
                    <span>to view or assign its YouTube video lecture URL.</span>
                  </div>
                )}

                <div className="mt-2.5 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                    Or pick any course from catalog:
                  </span>
                  <SearchableCourseSelect
                    value={courseVideoCode}
                    onChange={(val) => handleSelectCourseForVideo(val)}
                    courses={courses}
                    placeholder="Search any course from catalog..."
                  />
                </div>
              </div>

              {courseVideoCode && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wide inline-flex items-center gap-1">
                        ▶ YouTube
                      </span>
                      <span>Video URL for <span className="font-mono text-blue-600 dark:text-blue-400">{courseVideoCode}</span></span>
                    </label>
                    {courseVideoUrl && (
                      <a
                        href={courseVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                      >
                        <span>Preview Link</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      type="url"
                      value={courseVideoUrl}
                      onChange={(e) => setCourseVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/playlist?list=... or video link"
                      className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs font-mono focus:outline-none focus:border-red-500 transition-colors"
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-red-500 pointer-events-none">
                      <Video className="w-4 h-4" />
                    </div>
                    {courseVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setCourseVideoUrl("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title="Clear video link"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    💡 Enter official YouTube playlist or video for {targetTeacher.name}&apos;s {courseVideoCode} course. This button will show on their profile page and courses list.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="pt-3.5 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 border-t border-slate-200 dark:border-slate-800">
            {courseVideoUrl ? (
              <button
                type="button"
                onClick={() => {
                  setCourseVideoUrl("");
                  if (courseVideoTeacherId && courseVideoCode) {
                    const code = courseVideoCode;
                    const teacherId = Number(courseVideoTeacherId);
                    setTeacherCoursesList((prev) =>
                      prev.map((item) => {
                        const itemCode = (item.course?.code || item.code || "").toUpperCase();
                        if (itemCode === code.toUpperCase()) {
                          return { ...item, videoUrl: null };
                        }
                        return item;
                      })
                    );
                    setCourses((prev) =>
                      prev.map((c) =>
                        c.code?.toUpperCase() === code.toUpperCase()
                          ? { ...c, videoUrl: null }
                          : c
                      )
                    );
                    notifyDataChanged("teacher_course", "updated", teacherId);
                    notifyDataChanged("course", "updated", code);
                    toast.success(`✓ Video lecture link removed for [${code}]`);
                    api.admin.updateTeacherCourseVideo(teacherId, code, null).catch(() => {});
                  }
                }}
                className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
              >
                Remove Video Link
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeCourseVideoModal}
                className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCourseVideo || !courseVideoTeacherId || !courseVideoCode}
                className="px-5 py-2.5 rounded-xl font-bold text-xs bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
              >
                {savingCourseVideo ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-black">▶</span>
                    <span>Save Course Video</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
