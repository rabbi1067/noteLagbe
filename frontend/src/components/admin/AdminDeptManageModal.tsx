"use client";

import React from "react";
import { Building2, X, RefreshCw, Save } from "lucide-react";

interface AdminDeptManageModalProps {
  showDeptManageModal: boolean;
  setShowDeptManageModal: React.Dispatch<React.SetStateAction<boolean>>;
  editingDeptCode: string | null;
  handleSaveDepartment: (e: React.FormEvent) => void;
  deptFormCode: string;
  setDeptFormCode: React.Dispatch<React.SetStateAction<string>>;
  deptFormName: string;
  setDeptFormName: React.Dispatch<React.SetStateAction<string>>;
  savingDept: boolean;
}

export default function AdminDeptManageModal({
  showDeptManageModal,
  setShowDeptManageModal,
  editingDeptCode,
  handleSaveDepartment,
  deptFormCode,
  setDeptFormCode,
  deptFormName,
  setDeptFormName,
  savingDept,
}: AdminDeptManageModalProps) {
  if (!showDeptManageModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">
                {editingDeptCode ? `Edit Department: ${editingDeptCode}` : "Register New Department"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {editingDeptCode
                  ? "Update department code and descriptive title."
                  : "Add a university academic department across NoteLagbe."}
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowDeptManageModal(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSaveDepartment} className="space-y-4 text-xs">
          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">
              Department Code *
            </label>
            <input
              type="text"
              required
              value={deptFormCode}
              onChange={(e) => setDeptFormCode(e.target.value.toUpperCase())}
              placeholder="e.g. ICT, SWE, BBA, ARCH"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
              Short abbreviation used across courses, faculty designations, and filters.
            </p>
          </div>

          <div>
            <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">
              Full Academic Name *
            </label>
            <input
              type="text"
              required
              value={deptFormName}
              onChange={(e) => setDeptFormName(e.target.value)}
              placeholder="e.g. Information & Communication Technology"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="p-3 rounded-2xl bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">
            💡 <strong>Senior SWE Note:</strong> Renaming an existing department code automatically cascades updates across all active curriculum courses and faculty profiles.
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowDeptManageModal(false)}
              className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingDept}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white shadow-md shadow-blue-600/25 transition-all flex items-center gap-1.5"
            >
              {savingDept ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingDeptCode ? "Update Department" : "Register Department"}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
