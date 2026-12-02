"use client";

import React from "react";
import dynamic from "next/dynamic";
import {
  Pencil,
  X,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCw,
  Check,
  Ban,
  ExternalLink,
  Loader2,
  Sparkles,
  ShieldAlert,
  Info,
} from "lucide-react";
import { DuplicateWarningBanner } from "@/components/DuplicateWarningBanner";
import { notifyDataChanged } from "@/lib/sync";

const DeleteConfirmationModal = dynamic(
  () => import("@/components/DeleteConfirmationModal").then((m) => m.DeleteConfirmationModal),
  { ssr: false }
);
const DeleteSuccessModal = dynamic(
  () => import("@/components/DeleteConfirmationModal").then((m) => m.DeleteSuccessModal),
  { ssr: false }
);
const PDFViewerModal = dynamic(() => import("@/components/PDFViewerModal"), { ssr: false });
const PaymentApproveModal = dynamic(() => import("@/components/PaymentApproveModal"), { ssr: false });

interface AdminReviewAndViewerModalsProps {
  language: "en" | "bn";
  courses: any[];
  teachers: any[];
  isImageFile: (url?: string | null) => boolean;
  editingContribution: any | null;
  setEditingContribution: React.Dispatch<React.SetStateAction<any | null>>;
  contribEditTitle: string;
  setContribEditTitle: React.Dispatch<React.SetStateAction<string>>;
  contribEditDept: string;
  setContribEditDept: React.Dispatch<React.SetStateAction<string>>;
  contribEditCourseCode: string;
  setContribEditCourseCode: React.Dispatch<React.SetStateAction<string>>;
  contribEditTeacherId: string | number;
  setContribEditTeacherId: React.Dispatch<React.SetStateAction<string | number>>;
  contribEditType: string;
  setContribEditType: React.Dispatch<React.SetStateAction<string>>;
  contribEditSemester: string;
  setContribEditSemester: React.Dispatch<React.SetStateAction<string>>;
  contribEditFeedback: string;
  setContribEditFeedback: React.Dispatch<React.SetStateAction<string>>;
  contribEditDupCheck: any;
  savingContributionEdit: boolean;
  handleSaveAndApproveContribution: (e: React.FormEvent) => void;
  rejectingContribution: any | null;
  setRejectingContribution: React.Dispatch<React.SetStateAction<any | null>>;
  rejectFeedback: string;
  setRejectFeedback: React.Dispatch<React.SetStateAction<string>>;
  rejectAiObservation: any | null;
  isAiGeneratingReject: boolean;
  handleAiSuggestRejectReason: () => void;
  handleConfirmRejectModal: () => void;
  rejectingPayment: any | null;
  setRejectingPayment: React.Dispatch<React.SetStateAction<any | null>>;
  rejectPaymentNotes: string;
  setRejectPaymentNotes: React.Dispatch<React.SetStateAction<string>>;
  isAiGeneratingPaymentReject: boolean;
  handleAiSuggestPaymentRejectReason: () => void;
  handleConfirmRejectPaymentModal: () => void;
  processingQueueKeys: Record<string, boolean>;
  deleteConfirmModal: any;
  setDeleteConfirmModal: React.Dispatch<React.SetStateAction<any>>;
  isProcessingDelete: boolean;
  handleExecuteDeleteConfirm: () => Promise<void>;
  deleteSuccessModal: any;
  setDeleteSuccessModal: React.Dispatch<React.SetStateAction<any>>;
  adminPreviewImage: string | null;
  setAdminPreviewImage: React.Dispatch<React.SetStateAction<string | null>>;
  imageZoom: number;
  setImageZoom: React.Dispatch<React.SetStateAction<number>>;
  imageRotate: number;
  setImageRotate: React.Dispatch<React.SetStateAction<number>>;
  viewingResource: any | null;
  setViewingResource: React.Dispatch<React.SetStateAction<any | null>>;
  setResFileUrl: React.Dispatch<React.SetStateAction<string>>;
  setResFileName: React.Dispatch<React.SetStateAction<string>>;
  setEditingResource: React.Dispatch<React.SetStateAction<any | null>>;
  setResources: React.Dispatch<React.SetStateAction<any[]>>;
  loadAllAdminData: () => void;
  paymentToApprove: any | null;
  setPaymentToApprove: React.Dispatch<React.SetStateAction<any | null>>;
  handleConfirmPaymentApprove: (id: number, notes: string) => Promise<void>;
  isApprovingPaymentModal: boolean;
}

export default function AdminReviewAndViewerModals({
  language,
  courses,
  teachers,
  isImageFile,
  editingContribution,
  setEditingContribution,
  contribEditTitle,
  setContribEditTitle,
  contribEditDept,
  setContribEditDept,
  contribEditCourseCode,
  setContribEditCourseCode,
  contribEditTeacherId,
  setContribEditTeacherId,
  contribEditType,
  setContribEditType,
  contribEditSemester,
  setContribEditSemester,
  contribEditFeedback,
  setContribEditFeedback,
  contribEditDupCheck,
  savingContributionEdit,
  handleSaveAndApproveContribution,
  rejectingContribution,
  setRejectingContribution,
  rejectFeedback,
  setRejectFeedback,
  rejectAiObservation,
  isAiGeneratingReject,
  handleAiSuggestRejectReason,
  handleConfirmRejectModal,
  rejectingPayment,
  setRejectingPayment,
  rejectPaymentNotes,
  setRejectPaymentNotes,
  isAiGeneratingPaymentReject,
  handleAiSuggestPaymentRejectReason,
  handleConfirmRejectPaymentModal,
  processingQueueKeys,
  deleteConfirmModal,
  setDeleteConfirmModal,
  isProcessingDelete,
  handleExecuteDeleteConfirm,
  deleteSuccessModal,
  setDeleteSuccessModal,
  adminPreviewImage,
  setAdminPreviewImage,
  imageZoom,
  setImageZoom,
  imageRotate,
  setImageRotate,
  viewingResource,
  setViewingResource,
  setResFileUrl,
  setResFileName,
  setEditingResource,
  setResources,
  loadAllAdminData,
  paymentToApprove,
  setPaymentToApprove,
  handleConfirmPaymentApprove,
  isApprovingPaymentModal,
}: AdminReviewAndViewerModalsProps) {
  return (
    <>
      {editingContribution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    Edit &amp; Review Material Before Approval
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Uploader: <span className="font-bold text-slate-700 dark:text-slate-300">{editingContribution.user?.name}</span> ({editingContribution.user?.email})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingContribution(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editingContribution.uploadedResource?.fileUrl && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-500" />
                    <span>Uploaded Academic File:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setViewingResource({
                        ...editingContribution.uploadedResource,
                        courseCode:
                          editingContribution.courseCode ||
                          editingContribution.uploadedResource?.course?.code ||
                          "SUBMISSION",
                      });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View &amp; Fix Document</span>
                  </button>
                </div>

                {isImageFile(editingContribution.uploadedResource.fileUrl) && (
                  <div
                    onClick={() => {
                      setViewingResource({
                        ...editingContribution.uploadedResource,
                        courseCode:
                          editingContribution.courseCode ||
                          editingContribution.uploadedResource?.course?.code ||
                          "SUBMISSION",
                      });
                    }}
                    className="relative max-h-48 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 flex items-center justify-center cursor-pointer group"
                    title="Click to inspect, rotate & fix orientation"
                  >
                    <img
                      src={editingContribution.uploadedResource.fileUrl}
                      alt={editingContribution.uploadedResource.title}
                      className="max-h-48 w-auto object-contain group-hover:scale-102 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white font-bold text-xs">
                      <ZoomIn className="w-4 h-4" />
                      <span>Click to view &amp; zoom image</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSaveAndApproveContribution} className="space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "ম্যাটেরিয়াল শিরোনাম (পরিচ্ছন্ন টাইটেল)" : "Material Title"} <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">{contribEditTitle.length}/80</span>
                </div>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={contribEditTitle}
                  onChange={(e) => setContribEditTitle(e.target.value)}
                  placeholder="e.g. Programming Language I Midterm Exam Solution"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Department <span className="text-red-500">*</span></label>
                  <select
                    value={contribEditDept}
                    onChange={(e) => setContribEditDept(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="CSE">CSE (Computer Science &amp; Engineering)</option>
                    <option value="EEE">EEE (Electrical &amp; Electronic Engineering)</option>
                    <option value="ARCH">ARCH (Architecture)</option>
                    <option value="TEX">TEX (Textile Engineering)</option>
                    <option value="PHR">PHR (Pharmacy)</option>
                    <option value="BBA">BBA (Business Administration)</option>
                    <option value="LAW">LAW (Law &amp; Justice)</option>
                    <option value="ENG">ENG (English)</option>
                    <option value="BNG">BNG (Bangla)</option>
                    <option value="ECO">ECO (Economics)</option>
                    <option value="ICT">ICT (Information &amp; Communication Tech)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Course Code <span className="text-red-500">*</span></label>
                  <select
                    value={contribEditCourseCode}
                    onChange={(e) => setContribEditCourseCode(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    {courses.map((co: any) => (
                      <option key={co.id || co.code} value={co.code}>{co.code} - {co.title}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Course Faculty <span className="text-red-500">*</span></label>
                  <select
                    value={contribEditTeacherId}
                    onChange={(e) => setContribEditTeacherId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="0">Central Exam (All)</option>
                    {teachers.map((t: any) => (
                      <option key={t.id} value={t.id}>[{t.initial || "FA"}] {t.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Resource Type <span className="text-red-500">*</span></label>
                  <select
                    value={contribEditType}
                    onChange={(e) => setContribEditType(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="NOTE">Lecture Notes (Handwritten/Slides)</option>
                    <option value="QUIZ_CT">Quiz / Class Test (Quiz / CT)</option>
                    <option value="MID_QUESTION">Midterm Exam Paper</option>
                    <option value="FINAL_QUESTION">Final Exam Paper</option>
                    <option value="LAB_HAND_NOTE">Lab Hand Note</option>
                    <option value="LAB_QUIZ">Lab Quiz / CT</option>
                    <option value="LAB_FINAL">Lab Final Examination</option>
                    <option value="PROJECT_CODE">Project Code / Live Link</option>
                    <option value="DOC_NOTE">Document / Word Note</option>
                    <option value="LAB_MANUAL">Lab Manual / Code Solution</option>
                    <option value="QUESTION_COURSE_IN">Course-In Material</option>
                    <option value="OTHERS">Other Material</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Semester (e.g. Fall 2026) <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    required
                    maxLength={25}
                    value={contribEditSemester}
                    onChange={(e) => setContribEditSemester(e.target.value)}
                    placeholder="e.g. Fall 2026, Summer 2026"
                    className={`w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border text-slate-900 dark:text-white text-xs font-semibold focus:outline-none ${
                      contribEditDupCheck.isDuplicate
                        ? "border-red-500 ring-2 ring-red-500/20"
                        : "border-slate-200 dark:border-slate-800 focus:border-blue-500"
                    }`}
                  />
                </div>
              </div>

              <DuplicateWarningBanner checking={contribEditDupCheck.checkingDuplicate} duplicateInfo={contribEditDupCheck.duplicateInfo} language={language} />

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  {language === "bn" ? "শিক্ষার্থীর জন্য অ্যাপ্রুভাল ফিডব্যাক (ঐচ্ছিক)" : "Approval Feedback to Student (Optional)"}
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={contribEditFeedback}
                  onChange={(e) => setContribEditFeedback(e.target.value)}
                  placeholder={
                    editingContribution.rewardType === "WALLET_10_CREDITS"
                      ? "Verified and approved! 10 Credits added to your NoteLagbe Wallet."
                      : "Verified and approved! Your 2 reward courses have been unlocked."
                  }
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              {editingContribution.rewardType === "WALLET_10_CREDITS" ? (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
                  <span className="font-bold flex items-center gap-1.5">
                    <span>🪙</span>
                    <span>10 Credits will be credited to student&apos;s wallet upon approval:</span>
                  </span>
                  <p className="text-[11px] mt-0.5 text-slate-600 dark:text-slate-300">
                    Validity: Full 6 Months (180 Days) • Can unlock any 1 course for all faculties.
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-400">
                  <span className="font-bold">🎁 2 Reward Courses will be unlocked upon approval:</span>
                  <p className="font-mono text-[11px] mt-0.5">
                    1. {editingContribution.requestedCourse1?.code} ({editingContribution.requestedCourse1?.title}){editingContribution.requestedTeacher1 ? ` — Faculty: ${editingContribution.requestedTeacher1.name} (${editingContribution.requestedTeacher1.initial})` : ""}<br />
                    2. {editingContribution.requestedCourse2?.code} ({editingContribution.requestedCourse2?.title}){editingContribution.requestedTeacher2 ? ` — Faculty: ${editingContribution.requestedTeacher2.name} (${editingContribution.requestedTeacher2.initial})` : ""}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingContribution(null)}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingContributionEdit || contribEditDupCheck.isDuplicate}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  {savingContributionEdit ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving &amp; Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save, Publish &amp; Unlock 2</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {rejectingContribution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-rose-500/30 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold border border-rose-500/20">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === "bn" ? "শিক্ষার্থীর সাবমিশন বাতিল করুন" : "Reject Student Submission"}</span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                      #{rejectingContribution.id}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "শিক্ষার্থী:" : "Student:"} <span className="font-bold text-slate-700 dark:text-slate-300">{rejectingContribution.user?.name || "Student"}</span> ({rejectingContribution.user?.email || "SEU"})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRejectingContribution(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {rejectingContribution.uploadedResource?.course?.code || rejectingContribution.courseCode || "Course"} • {rejectingContribution.uploadedResource?.type || rejectingContribution.type || "NOTE"}
                </span>
                <span>{rejectingContribution.uploadedResource?.semesterName || rejectingContribution.semesterName || "N/A"}</span>
              </div>
              <p className="font-bold text-slate-900 dark:text-white truncate">
                {rejectingContribution.uploadedResource?.title || "Material"}
              </p>
              {rejectingContribution.uploadedResource?.fileUrl && (
                <a
                  href={rejectingContribution.uploadedResource.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline pt-0.5"
                >
                  <Eye className="w-3 h-3" />
                  <span>{language === "bn" ? "ডকুমেন্ট / ফাইল যাচাই করুন" : "Inspect Document / File"}</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  {language === "bn" ? "প্রত্যাখ্যানের সুনির্দিষ্ট কারণ / নোট" : "Rejection Reason / Feedback Note"} <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleAiSuggestRejectReason}
                  disabled={isAiGeneratingReject}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-black text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                >
                  {isAiGeneratingReject ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{language === "bn" ? "নোট তৈরি হচ্ছে..." : "Generating Note..."}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 fill-amber-500" />
                      <span>
                        {rejectFeedback
                          ? language === "bn"
                            ? "✨ AI কারণ পরিবর্তন"
                            : "✨ Change AI Reason"
                          : language === "bn"
                          ? "✨ AI সাজেস্টেড কারণ"
                          : "✨ AI Suggest Reason"}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {rejectAiObservation && (
                <div
                  className={`p-3 rounded-2xl border text-xs space-y-1 animate-in fade-in ${
                    rejectAiObservation.hasRealFlaw
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
                      : rejectAiObservation.category === "DUPLICATE_ARCHIVE"
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300"
                      : "bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    {rejectAiObservation.hasRealFlaw ? (
                      <>
                        <ShieldAlert className="w-4 h-4 text-rose-500" />
                        <span>{language === "bn" ? "AI অডিট পর্যবেক্ষণ: মেটেরিয়ালে অসংগতি বা মানের ত্রুটি" : "AI Quality Audit: Document Discrepancy / Quality Issue"}</span>
                      </>
                    ) : rejectAiObservation.category === "DUPLICATE_ARCHIVE" ? (
                      <>
                        <Info className="w-4 h-4 text-amber-500" />
                        <span>{language === "bn" ? "AI অডিট পর্যবেক্ষণ: মেটেরিয়ালটি আর্কাইভে ইতোমধ্যে বিদ্যমান" : "AI Audit Observation: Material Already Exists in Archive"}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-sky-500" />
                        <span>{language === "bn" ? "AI রিভিউ অ্যাসিস্ট: রিজেকশন কারণ ও মতামত প্রস্তাবিত" : "AI Review Assist: Suggested Rejection Feedback"}</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90 font-normal">{rejectAiObservation.analysisFindings}</p>
                </div>
              )}

              <textarea
                rows={4}
                value={rejectFeedback}
                onChange={(e) => setRejectFeedback(e.target.value)}
                placeholder={
                  language === "bn"
                    ? "প্রত্যাখ্যানের সুনির্দিষ্ট কারণ লিখুন অথবা উপরের 'AI সাজেস্টেড কারণ' বাটনে ক্লিক করুন..."
                    : "Write specific rejection reason or click 'AI Suggest Reason' above..."
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500 leading-relaxed font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRejectingContribution(null)}
                className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleConfirmRejectModal}
                disabled={Boolean(processingQueueKeys[`contribution-${rejectingContribution.id}`])}
                className="px-5 py-2.5 rounded-xl font-black text-xs text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 shadow-md shadow-rose-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {processingQueueKeys[`contribution-${rejectingContribution.id}`] ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === "bn" ? "বাতিল ও জানানো হচ্ছে..." : "Rejecting & Notifying..."}</span>
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "বাতিল নিশ্চিত করুন ও নোট পাঠান" : "Confirm Reject & Send Note"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-rose-500/30 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center font-bold border border-rose-500/20">
                  <Ban className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === "bn" ? "পেমেন্ট ভেরিফিকেশন বাতিল করুন" : "Decline Payment Verification"}</span>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                      #{rejectingPayment.id}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "শিক্ষার্থী:" : "Student:"} <span className="font-bold text-slate-700 dark:text-slate-300">{rejectingPayment.user?.name || "Student"}</span> ({rejectingPayment.user?.email || "SEU"})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-bold uppercase">{rejectingPayment.method || "bKash"}</span>
                <span className="font-bold text-slate-900 dark:text-white">BDT {Math.round(rejectingPayment.amount || 0)} • {rejectingPayment.planType || "Subscription Plan"}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/60 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Transaction ID</span>
                  <span className="font-bold text-blue-600 dark:text-blue-400 select-all">{rejectingPayment.transactionId || "N/A"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Sender Phone</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{rejectingPayment.senderPhone || rejectingPayment.senderNumber || "N/A"}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                  {language === "bn" ? "প্রত্যাখ্যানের সুনির্দিষ্ট কারণ / নোট" : "Rejection Reason / Note to Student"} <span className="text-rose-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleAiSuggestPaymentRejectReason}
                  disabled={isAiGeneratingPaymentReject}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-[11px] font-black text-amber-500 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
                >
                  {isAiGeneratingPaymentReject ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{language === "bn" ? "নোট তৈরি হচ্ছে..." : "Generating Note..."}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 fill-amber-500" />
                      <span>
                        {rejectPaymentNotes
                          ? language === "bn"
                            ? "✨ AI কারণ পরিবর্তন"
                            : "✨ Change AI Reason"
                          : language === "bn"
                          ? "✨ AI সাজেস্টেড কারণ"
                          : "✨ AI Suggest Reason"}
                      </span>
                    </>
                  )}
                </button>
              </div>

              <textarea
                rows={4}
                value={rejectPaymentNotes}
                onChange={(e) => setRejectPaymentNotes(e.target.value)}
                placeholder={
                  language === "bn"
                    ? "পেমেন্ট বাতিলের সুনির্দিষ্ট কারণ লিখুন অথবা উপরের 'AI সাজেস্টেড কারণ' বাটনে ক্লিক করুন..."
                    : "Write specific reason why payment could not be verified, or click 'AI Suggest Reason' above..."
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500 leading-relaxed font-medium"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRejectingPayment(null)}
                className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                {language === "bn" ? "বাতিল" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={handleConfirmRejectPaymentModal}
                disabled={Boolean(processingQueueKeys[`payment-${rejectingPayment.id}`])}
                className="px-5 py-2.5 rounded-xl font-black text-xs text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 shadow-md shadow-rose-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {processingQueueKeys[`payment-${rejectingPayment.id}`] ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{language === "bn" ? "বাতিল ও জানানো হচ্ছে..." : "Rejecting & Notifying..."}</span>
                  </>
                ) : (
                  <>
                    <Ban className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "পেমেন্ট বাতিল নিশ্চিত করুন ও নোট পাঠান" : "Confirm Reject & Send Note"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={deleteConfirmModal.isOpen}
        onClose={() => {
          if (!isProcessingDelete) {
            setDeleteConfirmModal((prev: any) => ({ ...prev, isOpen: false }));
          }
        }}
        onConfirm={handleExecuteDeleteConfirm}
        title={deleteConfirmModal.title}
        itemType={deleteConfirmModal.itemType}
        itemName={deleteConfirmModal.itemName}
        warningText={deleteConfirmModal.warningText}
        confirmButtonText={deleteConfirmModal.confirmButtonText}
        isProcessing={isProcessingDelete}
      />

      {adminPreviewImage && (
        <div
          className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => {
            setAdminPreviewImage(null);
            setImageZoom(1);
            setImageRotate(0);
          }}
        >
          <div className="relative max-w-4xl max-h-[92vh] flex flex-col items-center" onClick={(e) => e.stopPropagation()}>
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950 p-2 flex items-center justify-center">
              <img
                src={adminPreviewImage}
                alt="Attachment preview"
                style={{
                  transform: `scale(${imageZoom}) rotate(${imageRotate}deg)`,
                  transition: "transform 0.15s ease-out",
                  maxHeight: "75vh",
                  maxWidth: "85vw",
                  objectFit: "contain",
                }}
                className="rounded-lg shadow-2xl"
              />
            </div>
            <div className="flex items-center gap-2 mt-3 flex-wrap justify-center">
              <button
                type="button"
                onClick={() => setImageZoom((z) => Math.max(0.5, z - 0.25))}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
                title="Zoom Out (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono text-slate-300 px-1">{Math.round(imageZoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setImageZoom((z) => Math.min(3, z + 0.25))}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
                title="Zoom In (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setImageRotate((r) => (r + 90) % 360)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 shadow cursor-pointer"
                title="Rotate 90° Clockwise"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setImageZoom(1);
                  setImageRotate(0);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold shadow cursor-pointer"
              >
                Reset
              </button>
              <a
                href={adminPreviewImage}
                download="academic-material"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open in Tab</span>
              </a>
              <button
                onClick={() => {
                  setAdminPreviewImage(null);
                  setImageZoom(1);
                  setImageRotate(0);
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteSuccessModal
        isOpen={deleteSuccessModal.isOpen}
        onClose={() => setDeleteSuccessModal((prev: any) => ({ ...prev, isOpen: false }))}
        title={deleteSuccessModal.title}
        itemName={deleteSuccessModal.itemName}
        message={deleteSuccessModal.message}
      />

      {viewingResource && (
        <PDFViewerModal
          isOpen={Boolean(viewingResource)}
          onClose={() => setViewingResource(null)}
          resource={viewingResource}
          courseCode={viewingResource.course?.code || viewingResource.courseCode || "CSE361"}
          isUnlocked={true}
          onUnlockedSuccess={() => {}}
          isAdminMode={true}
          onFileUpdated={(newUrl) => {
            const targetId = viewingResource?.id;
            setViewingResource((prev: any) => (prev ? { ...prev, fileUrl: newUrl, previewUrl: newUrl } : null));
            setResFileUrl(newUrl);
            setResFileName(newUrl.split("/").pop() || "Fixed File");
            if (targetId) {
              setEditingResource((prev: any) =>
                prev && String(prev.id) === String(targetId)
                  ? { ...prev, fileUrl: newUrl, previewUrl: newUrl }
                  : prev
              );
              setEditingContribution((prev: any) =>
                prev?.uploadedResource && String(prev.uploadedResource.id) === String(targetId)
                  ? { ...prev, uploadedResource: { ...prev.uploadedResource, fileUrl: newUrl, previewUrl: newUrl } }
                  : prev
              );
              setResources((prevList: any[]) =>
                Array.isArray(prevList)
                  ? prevList.map((item) =>
                      String(item.id) === String(targetId) ? { ...item, fileUrl: newUrl, previewUrl: newUrl } : item
                    )
                  : prevList
              );
              notifyDataChanged("resource", "updated", targetId);
            }
            loadAllAdminData();
          }}
        />
      )}

      <PaymentApproveModal
        isOpen={Boolean(paymentToApprove)}
        payment={paymentToApprove}
        onClose={() => setPaymentToApprove(null)}
        onConfirm={handleConfirmPaymentApprove}
        isLoading={isApprovingPaymentModal}
      />
    </>
  );
}
