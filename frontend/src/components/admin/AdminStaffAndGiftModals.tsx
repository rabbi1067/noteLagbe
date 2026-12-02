"use client";

import React from "react";
import {
  ShieldCheck,
  X,
  GraduationCap,
  Edit3,
  Mail,
  Phone,
  MapPin,
  Gift,
  Sparkles,
  BookOpen,
  Coins,
  Loader2,
  AlertCircle,
  History,
} from "lucide-react";
import SearchableCourseSelect from "@/components/SearchableCourseSelect";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";

function formatCompactCredits(credits: number | undefined | null): string {
  if (credits == null || isNaN(credits) || credits <= 0) return "0";
  if (credits >= 1_000_000) {
    const val = Number((credits / 1_000_000).toFixed(1));
    return `${val % 1 === 0 ? val : val.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (credits >= 1_000) {
    const val = Number((credits / 1_000).toFixed(1));
    return `${val % 1 === 0 ? val : val.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return String(credits);
}

interface AdminStaffAndGiftModalsProps {
  language: string;
  isSuperAdmin: boolean;
  courses: any[];
  teachers: any[];
  showStaffModal: boolean;
  setShowStaffModal: React.Dispatch<React.SetStateAction<boolean>>;
  staffName: string;
  setStaffName: React.Dispatch<React.SetStateAction<string>>;
  staffEmail: string;
  setStaffEmail: React.Dispatch<React.SetStateAction<string>>;
  staffPhone: string;
  setStaffPhone: React.Dispatch<React.SetStateAction<string>>;
  staffStudentId: string;
  setStaffStudentId: React.Dispatch<React.SetStateAction<string>>;
  staffPassword: string;
  setStaffPassword: React.Dispatch<React.SetStateAction<string>>;
  staffRole: string;
  setStaffRole: React.Dispatch<React.SetStateAction<string>>;
  savingStaff: boolean;
  handleCreateStaff: (e: React.FormEvent) => void;
  showEditStaffModal: boolean;
  setShowEditStaffModal: React.Dispatch<React.SetStateAction<boolean>>;
  editStaffName: string;
  setEditStaffName: React.Dispatch<React.SetStateAction<string>>;
  editStaffEmail: string;
  setEditStaffEmail: React.Dispatch<React.SetStateAction<string>>;
  editStaffStudentId: string;
  setEditStaffStudentId: React.Dispatch<React.SetStateAction<string>>;
  editStaffRole: string;
  setEditStaffRole: React.Dispatch<React.SetStateAction<string>>;
  editStaffPhone: string;
  setEditStaffPhone: React.Dispatch<React.SetStateAction<string>>;
  editStaffAddress: string;
  setEditStaffAddress: React.Dispatch<React.SetStateAction<string>>;
  updatingStaff: boolean;
  handleUpdateStaff: (e: React.FormEvent) => void;
  showGiftCourseModal: boolean;
  setShowGiftCourseModal: React.Dispatch<React.SetStateAction<boolean>>;
  giftTargetStudent: any | null;
  giftCourseCode: string;
  setGiftCourseCode: React.Dispatch<React.SetStateAction<string>>;
  giftTeacherId: number | "";
  setGiftTeacherId: React.Dispatch<React.SetStateAction<number | "">>;
  giftValidityMonths: number | null;
  setGiftValidityMonths: React.Dispatch<React.SetStateAction<number | null>>;
  giftNote: string;
  setGiftNote: React.Dispatch<React.SetStateAction<string>>;
  giftingCourse: boolean;
  handleGiftCourseSubmit: (e: React.FormEvent) => void;
  studentUnlockedCourses: any[];
  loadingStudentUnlocks: boolean;
  revokingUnlockKey: any;
  handleRevokeUnlockedCourse: (uc: any) => void;
  showStudentWalletModal: boolean;
  setShowStudentWalletModal: React.Dispatch<React.SetStateAction<boolean>>;
  selectedWalletStudent: any | null;
  setSelectedWalletStudent: React.Dispatch<React.SetStateAction<any | null>>;
  studentWalletData: any | null;
  setStudentWalletData: React.Dispatch<React.SetStateAction<any | null>>;
  loadingStudentWallet: boolean;
}

export default function AdminStaffAndGiftModals({
  language,
  isSuperAdmin,
  courses,
  teachers,
  showStaffModal,
  setShowStaffModal,
  staffName,
  setStaffName,
  staffEmail,
  setStaffEmail,
  staffPhone,
  setStaffPhone,
  staffStudentId,
  setStaffStudentId,
  staffPassword,
  setStaffPassword,
  staffRole,
  setStaffRole,
  savingStaff,
  handleCreateStaff,
  showEditStaffModal,
  setShowEditStaffModal,
  editStaffName,
  setEditStaffName,
  editStaffEmail,
  setEditStaffEmail,
  editStaffStudentId,
  setEditStaffStudentId,
  editStaffRole,
  setEditStaffRole,
  editStaffPhone,
  setEditStaffPhone,
  editStaffAddress,
  setEditStaffAddress,
  updatingStaff,
  handleUpdateStaff,
  showGiftCourseModal,
  setShowGiftCourseModal,
  giftTargetStudent,
  giftCourseCode,
  setGiftCourseCode,
  giftTeacherId,
  setGiftTeacherId,
  giftValidityMonths,
  setGiftValidityMonths,
  giftNote,
  setGiftNote,
  giftingCourse,
  handleGiftCourseSubmit,
  studentUnlockedCourses,
  loadingStudentUnlocks,
  revokingUnlockKey,
  handleRevokeUnlockedCourse,
  showStudentWalletModal,
  setShowStudentWalletModal,
  selectedWalletStudent,
  setSelectedWalletStudent,
  studentWalletData,
  setStudentWalletData,
  loadingStudentWallet,
}: AdminStaffAndGiftModalsProps) {
  return (
    <>
      {showStaffModal && (() => {
        const closeStaffModal = () => {
          setStaffName("");
          setStaffEmail("");
          setStaffPhone("");
          setStaffStudentId("");
          setStaffPassword("");
          setShowStaffModal(false);
        };
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-base text-slate-900 dark:text-white">
                      {isSuperAdmin ? "Register User / Staff Account" : "Register Student Account"}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isSuperAdmin
                        ? "Provision student or administrative access clearance"
                        : "Register verified Southeast University student credentials"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeStaffModal}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateStaff} autoComplete="off" className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Full Name *</label>
                  <input
                    name="nl-staff-name"
                    type="text"
                    autoComplete="off"
                    required
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="e.g. Mahfuzur Rahman"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">University Email *</label>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">@seu.edu.bd or @gmail.com</span>
                  </div>
                  <input
                    name="nl-staff-email"
                    type="email"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder={staffRole === "ROLE_STUDENT" ? "2021000000012@seu.edu.bd or name@gmail.com" : "mahfuz@seu.edu.bd or name@gmail.com"}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">Mobile Number (Optional)</label>
                    <span className="text-[10px] text-slate-400 font-mono">01XXXXXXXXX</span>
                  </div>
                  <input
                    name="nl-staff-phone"
                    type="tel"
                    autoComplete="off"
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="e.g. 01712345678"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 font-mono"
                  />
                </div>

                {staffRole === "ROLE_STUDENT" && (
                  <div>
                    <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Student ID Number</label>
                    <input
                      name="nl-staff-student-id"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={staffStudentId}
                      onChange={(e) => setStaffStudentId(e.target.value)}
                      placeholder="e.g. 2021000000012"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-purple-500"
                    />
                  </div>
                )}

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Initial Password *</label>
                  <input
                    name="nl-staff-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none font-mono focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Account Role / Access Level *</label>
                  {isSuperAdmin ? (
                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-purple-500"
                    >
                      <option value="ROLE_STUDENT">Student (Standard Academic Access)</option>
                      <option value="ROLE_ADMIN">Administrator (Materials &amp; Academic Operations)</option>
                      <option value="ROLE_MANAGER">Course Manager (Materials &amp; Offerings)</option>
                      <option value="ROLE_SUPER_ADMIN">Super Administrator (Full System &amp; Access)</option>
                    </select>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-blue-500" />
                        <span className="font-bold text-xs text-slate-900 dark:text-white">Student Account</span>
                      </div>
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-semibold">Standard Admin Permission</span>
                    </div>
                  )}
                  {!isSuperAdmin && (
                    <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Standard administrators can register student accounts. Only Super Administrators can provision staff/admin roles.
                    </p>
                  )}
                </div>

                <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                  <button type="button" onClick={closeStaffModal} className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingStaff} className="px-5 py-2.5 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/25 disabled:opacity-50 transition-all">
                    {savingStaff ? "Registering..." : isSuperAdmin ? "Authorize Account" : "Register Student"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {showEditStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-500/20 text-purple-600 dark:text-purple-400">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {editStaffRole === "ROLE_STUDENT" ? "Edit Student Account" : "Edit Staff Account"}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Update account credentials &amp; security access</p>
                </div>
              </div>
              <button onClick={() => setShowEditStaffModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateStaff} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editStaffName}
                  onChange={(e) => setEditStaffName(e.target.value)}
                  placeholder="e.g. Mahfuzur Rahman"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 dark:text-slate-300 block">University Email *</label>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">@seu.edu.bd or @gmail.com</span>
                </div>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={editStaffEmail}
                    onChange={(e) => setEditStaffEmail(e.target.value)}
                    placeholder="e.g. 2021000000012@seu.edu.bd or student@gmail.com"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 font-medium text-xs"
                  />
                  <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  {language === "bn"
                    ? "অ্যাডমিন ক্লিয়ারেন্স: আপনি স্টুডেন্টের ইমেইল পরিবর্তন করতে পারবেন (@seu.edu.bd অথবা @gmail.com)।"
                    : "Admin Clearance: You can edit student email. Must be @seu.edu.bd or @gmail.com."}
                </p>
              </div>

              {(editStaffRole === "ROLE_STUDENT" || isSuperAdmin) && (
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Student ID Number</label>
                  <input
                    type="text"
                    value={editStaffStudentId}
                    onChange={(e) => setEditStaffStudentId(e.target.value)}
                    placeholder="e.g. 2021000000012"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-purple-500"
                  />
                </div>
              )}

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Account Role / Access Level *</label>
                {isSuperAdmin ? (
                  <select
                    value={editStaffRole}
                    onChange={(e) => setEditStaffRole(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-purple-500"
                  >
                    <option value="ROLE_STUDENT">Student (Standard Academic Access)</option>
                    <option value="ROLE_ADMIN">Administrator (Materials &amp; Academic Operations)</option>
                    <option value="ROLE_MANAGER">Course Manager (Materials &amp; Offerings)</option>
                    <option value="ROLE_SUPER_ADMIN">Super Administrator (Full System &amp; Access)</option>
                  </select>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-blue-500" />
                      <span className="font-bold text-xs text-slate-900 dark:text-white">Student Account</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-semibold">Locked</span>
                  </div>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Contact Phone Number</label>
                <div className="relative">
                  <input
                    type="tel"
                    value={editStaffPhone}
                    onChange={(e) => setEditStaffPhone(e.target.value)}
                    placeholder="e.g. +880 1711-234567"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 text-xs"
                  />
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Physical Address / Location</label>
                <div className="relative">
                  <input
                    type="text"
                    value={editStaffAddress}
                    onChange={(e) => setEditStaffAddress(e.target.value)}
                    placeholder="e.g. Tejgaon, Dhaka-1208, Bangladesh"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 text-xs"
                  />
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setShowEditStaffModal(false)} className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={updatingStaff} className="px-5 py-2.5 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/25 disabled:opacity-50 transition-all">
                  {updatingStaff ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGiftCourseModal && giftTargetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 scrollbar-none">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-500 border border-amber-500/30">
                  <Gift className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Gift Course Access</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      Super Admin Clearance
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Directly grant course unlocks to this student account without subscription
                  </p>
                </div>
              </div>
              <button onClick={() => setShowGiftCourseModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-500 font-black text-sm flex items-center justify-center shrink-0">
                  {giftTargetStudent.name?.charAt(0) || "S"}
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">{giftTargetStudent.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">{giftTargetStudent.email}</p>
                  {giftTargetStudent.studentId && (
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-mono font-bold mt-0.5">
                      Student ID: {giftTargetStudent.studentId}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-[11px] font-bold text-slate-400 block">Active Unlocks</span>
                <span className="text-sm font-black text-amber-500">
                  {studentUnlockedCourses.length} {studentUnlockedCourses.length === 1 ? "Grant" : "Grants"}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
              <strong className="font-extrabold">Flexible Gift Scope:</strong> Leave <strong>Full Course (All Faculty)</strong> selected to unlock every instructor under the course, or pick <strong>1 Specific Faculty</strong> to limit access to that instructor only.
            </div>

            <form onSubmit={handleGiftCourseSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>1. Target Course to Gift *</span>
                  <span className="text-[10px] text-slate-400">Can gift multiple courses/faculty sequentially</span>
                </label>
                <SearchableCourseSelect
                  courses={courses}
                  value={giftCourseCode}
                  onChange={(code: string) => {
                    setGiftCourseCode(code);
                    setGiftTeacherId("");
                  }}
                  placeholder="Search and select course to gift..."
                />
              </div>

              {giftCourseCode && (() => {
                const selectedCourseObj = courses.find((c: any) => c.code?.toLowerCase() === giftCourseCode.toLowerCase());
                const courseTeachers: any[] = selectedCourseObj?.teachers || [];
                const courseTeacherIds = new Set(courseTeachers.map((t: any) => Number(t.id)));
                const giftFacultyOptions = [
                  ...courseTeachers.map((t: any) => {
                    const count = (t.notesCount || 0) + (t.questionsCount || 0);
                    return {
                      id: Number(t.id),
                      name: t.name,
                      initial: t.initial,
                      designation: count > 0 ? `${giftCourseCode} Instructor (${count} Materials)` : `${giftCourseCode} Instructor`,
                      department: selectedCourseObj?.department || t.department,
                    };
                  }),
                  ...teachers
                    .filter((t: any) => !courseTeacherIds.has(Number(t.id)))
                    .map((t: any) => ({
                      id: Number(t.id),
                      name: t.name,
                      initial: t.initial,
                      designation: t.designation || "Faculty Directory",
                      department: t.department,
                    })),
                ];

                return (
                  <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-2.5 animate-in fade-in duration-200">
                    <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span>2. Target Faculty Scope under {giftCourseCode}</span>
                      <span className="text-[10px] text-amber-500 font-semibold">
                        {giftTeacherId ? "1 Faculty Selected" : "Full Course (All Faculty)"}
                      </span>
                    </label>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        key="all-faculty"
                        type="button"
                        onClick={() => setGiftTeacherId("")}
                        className={`px-3 py-1.5 rounded-xl border text-[11px] font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                          !giftTeacherId || Number(giftTeacherId) === 0
                            ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white border-emerald-400 shadow-sm shadow-emerald-500/30"
                            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500/50"
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>All Faculty (Full Course 🎁)</span>
                      </button>

                      {courseTeachers.map((t: any) => {
                        const isSelected = Number(giftTeacherId) === Number(t.id);
                        const count = (t.notesCount || 0) + (t.questionsCount || 0);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => setGiftTeacherId(Number(t.id))}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              isSelected
                                ? "bg-amber-500 text-slate-950 border-amber-400 shadow-sm shadow-amber-500/30"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-amber-500/50"
                            }`}
                          >
                            <span>{t.name}{t.initial ? ` [${t.initial}]` : ""}</span>
                            {count > 0 && (
                              <span className={`text-[9px] px-1.5 py-0.2 rounded-full ${isSelected ? "bg-slate-950/20 text-slate-950" : "bg-blue-500/15 text-blue-500"}`}>
                                {count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <SearchableTeacherSelect
                      teachers={giftFacultyOptions}
                      value={giftTeacherId}
                      onChange={(id) => setGiftTeacherId(id)}
                      allowGeneral={true}
                      generalLabel="All Faculty (Full Course Unlock)"
                      required={false}
                      placeholder={`Search faculty under ${giftCourseCode} or leave empty for full course...`}
                    />
                  </div>
                );
              })()}

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Gift Access Validity Period *</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: "1 Semester (4 Mo)", val: 4 },
                    { label: "3 Months", val: 3 },
                    { label: "1 Year (12 Mo)", val: 12 },
                    { label: "Permanent / Lifetime", val: null },
                  ].map((opt) => (
                    <button
                      key={String(opt.val)}
                      type="button"
                      onClick={() => setGiftValidityMonths(opt.val)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer font-bold ${
                        giftValidityMonths === opt.val
                          ? "bg-amber-500/20 border-amber-500 text-amber-500 dark:text-amber-400 shadow-sm"
                          : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700"
                      }`}
                    >
                      <span className="block text-xs">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Admin Note / Award Reason (Optional)</label>
                <input
                  type="text"
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="e.g. Merit Award, Special Grant, Hackathon Winner, Class Rep"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button type="button" onClick={() => setShowGiftCourseModal(false)} className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">
                  Close
                </button>
                <button type="submit" disabled={giftingCourse || !giftCourseCode} className="px-5 py-2.5 rounded-xl font-bold text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/25 disabled:opacity-50 flex items-center gap-1.5 transition-all cursor-pointer">
                  <Gift className="w-4 h-4" />
                  <span>{giftingCourse ? "Gifting Access..." : giftTeacherId ? "Confirm & Gift Faculty Access 🎁" : "Confirm & Gift Full Course Access 🎁"}</span>
                </button>
              </div>
            </form>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                  <span>Currently Unlocked Courses ({studentUnlockedCourses.length})</span>
                </h4>
                {loadingStudentUnlocks && <span className="text-[11px] text-slate-400 animate-pulse">Loading...</span>}
              </div>

              {studentUnlockedCourses.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {studentUnlockedCourses.map((uc: any) => (
                    <div key={uc.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{uc.courseCode}</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{uc.courseTitle}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-bold uppercase bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">{uc.source}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {uc.teacherName ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                              🎁 Faculty: {uc.teacherName}{uc.teacherInitial ? ` [${uc.teacherInitial}]` : ""}
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                              🌐 All Faculty (Full Course)
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {uc.expiresAt ? `Valid until: ${new Date(uc.expiresAt).toLocaleDateString()}` : "Permanent Lifetime"}
                          </span>
                        </div>
                      </div>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRevokeUnlockedCourse(uc)}
                          disabled={revokingUnlockKey === `${uc.id ?? "c"}-${uc.courseId}-${uc.teacherId ?? "all"}`}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-500 hover:text-white hover:bg-rose-600 border border-rose-500/30 transition-all shrink-0 cursor-pointer disabled:opacity-40"
                          title="Revoke student unlock access"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 italic text-center py-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
                  No courses unlocked yet for this student. Use the form above to gift their first course!
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {showStudentWalletModal && selectedWalletStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 scrollbar-none">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0 shadow-sm">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-base text-slate-900 dark:text-white">Student Credit &amp; Wallet Ledger</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      Read-Only Audit
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {selectedWalletStudent.name} • {selectedWalletStudent.email}
                    {selectedWalletStudent.studentId && ` • ID: ${selectedWalletStudent.studentId}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowStudentWalletModal(false);
                  setSelectedWalletStudent(null);
                  setStudentWalletData(null);
                }}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingStudentWallet ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="w-8 h-8 text-amber-500 animate-spin mx-auto" />
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Loading student wallet telemetry...</p>
              </div>
            ) : studentWalletData ? (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-amber-600 dark:text-amber-400 block">Active Balance</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-amber-600 dark:text-amber-300 font-mono">{formatCompactCredits(studentWalletData.balance)}</span>
                      <span className="text-xs font-bold text-amber-500/80">Credits</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-mono">Exact: {Number(studentWalletData.balance || 0).toLocaleString()}</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 block">Can Unlock</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-blue-600 dark:text-blue-300 font-mono">{studentWalletData.unlockableCourses || 0}</span>
                      <span className="text-xs font-bold text-blue-500/80">Courses</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">@ 10 Credits / course</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 dark:text-emerald-400 block">Total Earned</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-emerald-600 dark:text-emerald-300 font-mono">+{formatCompactCredits(studentWalletData.totalEarnedCredits || 0)}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-mono">From contributions</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-purple-500/5 dark:bg-purple-500/10 border border-purple-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-purple-600 dark:text-purple-400 block">Unlocked</span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-purple-600 dark:text-purple-300 font-mono">{studentWalletData.coursesUnlockedWithCredits || 0}</span>
                      <span className="text-xs font-bold text-purple-500/80">Spent</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">Via credit wallet</span>
                  </div>
                </div>

                {studentWalletData.nextExpiringAt && studentWalletData.nextExpiringAmount > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <div>
                        <span className="font-bold text-amber-700 dark:text-amber-300">Earliest Expiring Batch:</span>{" "}
                        <span className="text-slate-600 dark:text-slate-300">
                          {studentWalletData.nextExpiringAmount} credits will expire on{" "}
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                            {new Date(studentWalletData.nextExpiringAt).toLocaleDateString()}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                      <History className="w-4 h-4 text-amber-500" />
                      <span>Credit Ledger History ({studentWalletData.history?.length || 0})</span>
                    </h4>
                    <span className="text-[11px] text-slate-400">FIFO Expiry Logic</span>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    {studentWalletData.history && studentWalletData.history.length > 0 ? (
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                        {studentWalletData.history.map((tx: any) => {
                          const isEarned = tx.amount > 0;
                          return (
                            <div key={tx.id} className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3">
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${isEarned ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"}`}>
                                    {tx.type || (isEarned ? "EARNED" : "SPENT")}
                                  </span>
                                  <span className="font-medium text-slate-800 dark:text-slate-200 text-xs truncate">{tx.description || "Credit transaction"}</span>
                                </div>
                                <div className="flex items-center gap-3 text-[10px] text-slate-400 font-mono">
                                  <span>{new Date(tx.createdAt).toLocaleString()}</span>
                                  {tx.expiresAt && <span>Expires: {new Date(tx.expiresAt).toLocaleDateString()}</span>}
                                  {tx.remainingAmount !== undefined && isEarned && <span className="text-slate-500">Remaining unspent: {tx.remainingAmount}</span>}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <span className={`text-sm font-black font-mono ${isEarned ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                                  {isEarned ? `+${tx.amount}` : tx.amount}
                                </span>
                                <span className="block text-[10px] text-slate-400">Credits</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-xs text-slate-400">No credit transactions recorded yet for this student.</div>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>Audit Mode Active — This ledger reflects immutable server-verified records.</span>
                  </div>
                  <button
                    onClick={() => {
                      setShowStudentWalletModal(false);
                      setSelectedWalletStudent(null);
                      setStudentWalletData(null);
                    }}
                    className="px-4 py-1.5 rounded-xl font-bold text-xs bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-white transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
