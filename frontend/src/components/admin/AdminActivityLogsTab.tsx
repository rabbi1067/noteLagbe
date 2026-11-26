"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Activity,
  Clock,
  ChevronDown,
  RefreshCw,
  Trash2,
  FileText,
  Globe,
  ShieldCheck,
  Search,
  X,
  Filter,
  AlertCircle,
  Check,
  Laptop,
  ShieldAlert,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { notifyDataChanged, useDataSync } from "@/lib/sync";
import TablePagination from "@/components/admin/AdminTablePagination";

interface ActivityLogsResponse {
  items: any[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  retentionPolicy: string;
  todayCount: number;
  uniqueIpCount: number;
  retentionDays?: number;
}

interface AdminActivityLogsTabProps {
  isSuperAdmin: boolean;
  userRole?: string | null;
  userEmail?: string | null;
  onTotalItemsChange?: (totalItems: number) => void;
}

export default function AdminActivityLogsTab({
  isSuperAdmin,
  userRole,
  userEmail,
  onTotalItemsChange,
}: AdminActivityLogsTabProps) {
  const [activityLogsData, setActivityLogsData] = useState<ActivityLogsResponse>({
    items: [],
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 15,
    retentionPolicy: "Rolling 365-Day Retention Window",
    todayCount: 0,
    uniqueIpCount: 0,
    retentionDays: 365,
  });
  const [activityLogPage, setActivityLogPage] = useState(1);
  const [activityLogSearch, setActivityLogSearch] = useState("");
  const [activityLogCategory, setActivityLogCategory] = useState("ALL");
  const [loadingActivityLogs, setLoadingActivityLogs] = useState(false);
  const [updatingActivityLogRetention, setUpdatingActivityLogRetention] = useState(false);
  const [showClearLogsModal, setShowClearLogsModal] = useState(false);
  const [clearLogsPassword, setClearLogsPassword] = useState("");
  const [showClearLogsPassword, setShowClearLogsPassword] = useState(false);
  const [clearingLogs, setClearingLogs] = useState(false);
  const [clearLogsError, setClearLogsError] = useState("");

  const loadActivityLogs = useCallback(
    async (page = 1, search = "", category = "ALL") => {
      if (!isSuperAdmin) return;
      setLoadingActivityLogs(true);
      try {
        const res = await api.admin.getActivityLogs({
          page,
          size: 15,
          search: search.trim() || undefined,
          actionType: category !== "ALL" ? category : undefined,
        });
        const isSuper =
          (userRole || "").toUpperCase() === "ROLE_SUPER_ADMIN" ||
          (userRole || "").toUpperCase() === "SUPER_ADMIN";
        if (res) {
          if (!isSuper && Array.isArray(res.items)) {
            const sanitized = res.items.filter(
              (item: any) =>
                item.actionType !== "BILLING" &&
                !item.action?.startsWith("PAYMENT_") &&
                !item.action?.startsWith("WAIVER_")
            );
            const nextTotal = Math.min(res.totalItems, sanitized.length);
            setActivityLogsData({
              ...res,
              items: sanitized,
              totalItems: nextTotal,
            });
            onTotalItemsChange?.(nextTotal);
          } else {
            setActivityLogsData(res);
            onTotalItemsChange?.(res.totalItems || 0);
          }
        }
      } catch (err: any) {
        console.error("Failed to load activity logs:", err);
      } finally {
        setLoadingActivityLogs(false);
      }
    },
    [isSuperAdmin, userRole, onTotalItemsChange]
  );

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
      }
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, activityLogPage, activityLogSearch, activityLogCategory, loadActivityLogs]);

  useEffect(() => {
    if (!isSuperAdmin) return;
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
    }, 15000);
    return () => clearInterval(interval);
  }, [isSuperAdmin, activityLogPage, activityLogSearch, activityLogCategory, loadActivityLogs]);

  const logSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (logSyncTimerRef.current) clearTimeout(logSyncTimerRef.current);
    };
  }, []);

  useDataSync((payload) => {
    if (!isSuperAdmin || !payload) return;
    const entity = (payload.entity || "").toLowerCase();
    if (entity === "activity_log" || entity === "security_alert") {
      if (logSyncTimerRef.current) clearTimeout(logSyncTimerRef.current);
      logSyncTimerRef.current = setTimeout(() => {
        void loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
      }, 300);
    }
  });

  const handleUpdateActivityLogRetention = async (days: number) => {
    if (!isSuperAdmin || userRole !== "ROLE_SUPER_ADMIN") {
      toast.error("Only Super Administrators can change the rolling audit retention window.");
      return;
    }
    setUpdatingActivityLogRetention(true);
    try {
      const res = await api.admin.updateActivityLogRetention(days);
      const label = res?.windowLabel || `${days} Days`;
      setActivityLogsData((prev) => ({
        ...prev,
        retentionDays: res?.retentionDays || days,
        retentionPolicy: `Rolling ${label} (Auto-Purges Daily @ 2:00 AM)`,
      }));
      toast.success(`Activity log rolling retention window updated to ${label}`);
      void loadActivityLogs(1, activityLogSearch, activityLogCategory);
      notifyDataChanged("activity_log", "retention_updated", days);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update retention policy.");
    } finally {
      setUpdatingActivityLogRetention(false);
    }
  };

  const handleOpenClearLogsModal = () => {
    if (!isSuperAdmin) {
      toast.error("Access Denied: Only Super Administrators can clear audit logs from the Super Panel.");
      return;
    }
    setClearLogsPassword("");
    setClearLogsError("");
    setShowClearLogsPassword(false);
    setShowClearLogsModal(true);
  };

  const handleConfirmClearLogs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error("Access Denied: Super Admin clearance required.");
      setShowClearLogsModal(false);
      return;
    }
    if (!clearLogsPassword.trim()) {
      setClearLogsError("Please enter your Super Admin password to confirm clearing logs.");
      return;
    }

    setClearingLogs(true);
    setClearLogsError("");
    try {
      await api.admin.clearActivityLogs(clearLogsPassword);
      setShowClearLogsModal(false);
      setClearLogsPassword("");
      setActivityLogPage(1);
      setActivityLogSearch("");
      setActivityLogCategory("ALL");
      toast.success("All security & activity audit logs have been cleared.");
      void loadActivityLogs(1, "", "ALL");
      notifyDataChanged("activity_log", "cleared", 0);
    } catch (err: any) {
      setClearLogsError(err?.message || "Invalid Super Admin password or permission denied.");
    } finally {
      setClearingLogs(false);
    }
  };

  if (!isSuperAdmin) return null;

  return (
    <div className="space-y-6">
      {/* Top Banner Header Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-500 animate-pulse" />
            <h3 className="font-black text-sm text-slate-900 dark:text-white">
              Enterprise Activity &amp; Security Audit Log
            </h3>
            <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Live Monitoring
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-3xl">
            Continuous real-time telemetry tracking all administrative operations, course updates, student registrations, logins, and client IP addresses across the Southeast University portal.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <div className="px-3.5 py-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-right">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1 mb-0.5">
              <Clock className="w-3 h-3 text-blue-500" />
              Rolling Retention Window
            </div>
            {userRole === "ROLE_SUPER_ADMIN" ? (
              <div className="relative flex items-center justify-end">
                <select
                  value={activityLogsData.retentionDays || 365}
                  onChange={(e) => handleUpdateActivityLogRetention(Number(e.target.value))}
                  disabled={updatingActivityLogRetention}
                  aria-label="Select Activity Log Rolling Retention Window"
                  className="bg-transparent text-xs font-black text-blue-600 dark:text-blue-400 focus:outline-none cursor-pointer pr-4 appearance-none hover:underline"
                >
                  <option value={30} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">1 Month (30 Days)</option>
                  <option value={90} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">3 Months (90 Days - 1 Semester)</option>
                  <option value={180} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">6 Months (180 Days)</option>
                  <option value={365} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">12 Months (365 Days - 1 Year)</option>
                </select>
                <ChevronDown className="w-3 h-3 text-blue-500 absolute right-0 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            ) : (
              <div className="text-xs font-black text-blue-600 dark:text-blue-400">
                {activityLogsData.retentionDays ? `${activityLogsData.retentionDays} Days Active (Auto-Purges Daily)` : "365 Days Active (Auto-Purges Daily)"}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory)}
              disabled={loadingActivityLogs}
              className="px-3 py-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 cursor-pointer flex items-center gap-1.5 text-xs font-bold"
              title="Refresh Activity Logs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingActivityLogs ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            {userRole === "ROLE_SUPER_ADMIN" && (
              <button
                onClick={handleOpenClearLogsModal}
                className="px-3 py-2 rounded-2xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/50 shadow-xs transition-all cursor-pointer flex items-center gap-1.5 text-xs font-bold"
                title="Clear All Activity Logs (Super Admin Panel Only)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Logs</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Metric Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Recorded Events</span>
            <span className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 block">{activityLogsData.totalItems}</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Within {activityLogsData.retentionDays || 365}-day retention window</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Today&apos;s Operations</span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">{activityLogsData.todayCount}</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Active today since 12:00 AM</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Unique Client IPs</span>
            <span className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-0.5 block">{activityLogsData.uniqueIpCount}</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Campus subnets &amp; remote nodes</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Auto-Purge Engine</span>
            <span className="text-sm font-black text-amber-600 dark:text-amber-400 mt-1 block">Every Night @ 2:00 AM</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Prunes records older than {(activityLogsData.retentionDays || 365) <= 30 ? "1 month (30 days)" : (activityLogsData.retentionDays || 365) <= 90 ? "3 months (1 semester)" : (activityLogsData.retentionDays || 365) <= 180 ? "6 months (180 days)" : "1 year (365 days)"}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={activityLogSearch}
              onChange={(e) => {
                const val = e.target.value;
                setActivityLogSearch(val);
                setActivityLogPage(1);
                void loadActivityLogs(1, val, activityLogCategory);
              }}
              placeholder="Search by action, details, user email, or IP address (e.g. 103.145, login, CSE355)..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:border-blue-500"
            />
            {activityLogSearch && (
              <button
                onClick={() => {
                  setActivityLogSearch("");
                  setActivityLogPage(1);
                  void loadActivityLogs(1, "", activityLogCategory);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex items-center bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 shadow-xs hover:border-blue-500 transition-colors">
              <div className="pl-3 pointer-events-none text-slate-500 dark:text-slate-400">
                <Filter className="w-4 h-4" />
              </div>
              <select
                value={activityLogCategory}
                onChange={(e) => {
                  const cat = e.target.value;
                  setActivityLogCategory(cat);
                  setActivityLogPage(1);
                  void loadActivityLogs(1, activityLogSearch, cat);
                }}
                aria-label="Filter events by category"
                className="w-full sm:w-auto bg-transparent text-slate-900 dark:text-slate-100 font-bold text-xs py-2.5 pl-2.5 pr-8 rounded-xl focus:outline-none cursor-pointer appearance-none"
              >
                <option value="ALL" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  🌐 All Event Categories
                </option>
                <option value="AUTH" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  🔐 Authentication &amp; Logins (AUTH)
                </option>
                <option value="BILLING" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  💳 Subscriptions &amp; Payments (BILLING)
                </option>
                <option value="CONTENT" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  📚 Materials &amp; Course Unlocks (CONTENT)
                </option>
                <option value="ACADEMIC" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  🎓 Curriculum &amp; Faculty (ACADEMIC)
                </option>
                <option value="STAFF" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  🛡️ Staff &amp; User RBAC (STAFF)
                </option>
                <option value="USER_MANAGEMENT" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  🎁 Course Gifts &amp; Revocations (USER_MANAGEMENT)
                </option>
                <option value="SYSTEM" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                  ⚙️ System Notices &amp; Automated (SYSTEM)
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-0.5 scrollbar-none no-scrollbar">
          {[
            { id: "ALL", label: "All Logs", icon: "🌐" },
            { id: "AUTH", label: "Logins & Auth", icon: "🔐" },
            { id: "BILLING", label: "Payments & Waivers", icon: "💳" },
            { id: "CONTENT", label: "Materials & Unlocks", icon: "📚" },
            { id: "ACADEMIC", label: "Faculty & Courses", icon: "🎓" },
            { id: "STAFF", label: "Staff & RBAC", icon: "🛡️" },
            { id: "USER_MANAGEMENT", label: "Course Gifts", icon: "🎁" },
            { id: "SYSTEM", label: "System", icon: "⚙️" },
          ].map((cat) => {
            const isActive = activityLogCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActivityLogCategory(cat.id);
                  setActivityLogPage(1);
                  void loadActivityLogs(1, activityLogSearch, cat.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer border ${
                  isActive
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/20 scale-[1.02]"
                    : "bg-slate-50 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="text-xs">{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity Log Table & Mobile Event Cards */}
      <div className="rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
          {activityLogsData.items.length > 0 ? (
            activityLogsData.items.map((log: any) => {
              const statusText = (log.status || "SUCCESS").toUpperCase();
              const isFailure = statusText === "FAILED" || statusText === "DENIED";
              const cleanRole = log.userRole ? log.userRole.replace("ROLE_", "") : null;
              return (
                <div key={`m-${log.id}`} className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <span>
                        {log.formattedDate || (log.createdAt ? new Date(log.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Today")}
                      </span>
                      <span className="text-slate-400 font-normal">•</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {log.formattedTime || (log.createdAt ? new Date(log.createdAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "")}
                      </span>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase border ${
                      isFailure
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    }`}>
                      {isFailure ? <AlertCircle className="w-2.5 h-2.5" /> : <Check className="w-2.5 h-2.5" />}
                      {statusText}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black border ${
                      log.action === "LOGS_CLEAR_DENIED" || log.action?.includes("FAILED") || log.action?.includes("BLOCKED") || isFailure || log.action?.startsWith("SECURITY_")
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                        : log.action === "COURSE_UNLOCK_CREDIT" || log.action === "WALLET_CREDIT_SPENT"
                        ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30"
                        : log.action === "WALLET_CREDIT_EARNED"
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                        : log.action === "COURSE_UNLOCK_QUOTA" || log.action === "COURSE_UNLOCK" || log.action === "COURSE_LOCK"
                        ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                        : log.action === "ACTIVITY_RETENTION_UPDATE" || log.action === "ACTIVITY_LOG_RETENTION_UPDATE"
                        ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
                        : log.action?.includes("LOGIN") || log.action === "USER_REGISTER" || log.action?.includes("RESET")
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                        : log.actionType === "BILLING" || log.action?.startsWith("PAYMENT_") || log.action?.startsWith("WAIVER_")
                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                        : log.actionType === "CONTENT" || log.action?.startsWith("RESOURCE_")
                        ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25"
                        : log.actionType === "ACADEMIC" || log.action?.startsWith("FACULTY_")
                        ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25"
                        : log.actionType === "STAFF" || log.action?.startsWith("ADMIN_")
                        ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25"
                        : log.actionType === "USER_MANAGEMENT" || log.action?.includes("GIFT") || log.action?.includes("REVOKE")
                        ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/25"
                        : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25"
                    }`}>
                      {log.action}
                    </span>
                    {log.relativeTime && (
                      <span className="text-[10px] text-slate-400 font-mono">{log.relativeTime}</span>
                    )}
                  </div>

                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
                    {log.details}
                  </p>

                  <div className="pt-2 flex items-center justify-between text-[11px] border-t border-slate-100 dark:border-slate-800/60 text-slate-500 dark:text-slate-400 gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 truncate min-w-0">
                      <span className="font-bold text-slate-700 dark:text-slate-300 truncate">
                        {log.userName || "System"}
                      </span>
                      {cleanRole && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-[8px] font-mono font-bold uppercase shrink-0">
                          {cleanRole}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 font-mono text-[10px] text-blue-600 dark:text-blue-400 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                      <Globe className="w-2.5 h-2.5 text-slate-400" />
                      <span>{log.ipAddress || "127.0.0.1"}</span>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-12 px-4 text-center space-y-2">
              {loadingActivityLogs ? (
                <div className="flex items-center justify-center gap-2 text-slate-500 text-xs">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                  <span>Loading activity logs...</span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center space-y-2">
                  <Activity className="w-8 h-8 text-slate-400" />
                  <p className="font-bold text-slate-700 dark:text-slate-300 text-xs">No activity logs recorded yet</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto w-full">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 min-w-[900px]">
            <thead className="bg-slate-50 dark:bg-slate-900/80 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-4 whitespace-nowrap min-w-[170px]">Timestamp &amp; Date</th>
                <th className="px-5 py-4 whitespace-nowrap">Action Event</th>
                <th className="px-5 py-4 whitespace-nowrap">Actor / User</th>
                <th className="px-5 py-4">Activity Description</th>
                <th className="px-5 py-4 whitespace-nowrap">Client IP Address</th>
                <th className="px-5 py-4 whitespace-nowrap text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {activityLogsData.items.length > 0 ? (
                activityLogsData.items.map((log: any) => {
                  const statusText = (log.status || "SUCCESS").toUpperCase();
                  const isFailure = statusText === "FAILED" || statusText === "DENIED";
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap min-w-[185px]">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 dark:text-white text-xs">
                            {log.formattedDate || (log.createdAt ? new Date(log.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Today")}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                            {log.relativeTime || "Recent"}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1.5 mt-1">
                          <Clock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            {log.formattedTime || (log.createdAt ? new Date(log.createdAt).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "")}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 text-[9px] font-sans font-medium">BST (UTC+6)</span>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-black font-mono border ${
                          log.action === "LOGS_CLEAR_DENIED" || log.action?.includes("FAILED") || log.action?.includes("BLOCKED") || isFailure || log.action?.startsWith("SECURITY_")
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                            : log.action === "COURSE_UNLOCK_CREDIT" || log.action === "WALLET_CREDIT_SPENT"
                            ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30"
                            : log.action === "WALLET_CREDIT_EARNED"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30"
                            : log.action === "COURSE_UNLOCK_QUOTA" || log.action === "COURSE_UNLOCK" || log.action === "COURSE_LOCK"
                            ? "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25"
                            : log.action === "ACTIVITY_RETENTION_UPDATE" || log.action === "ACTIVITY_LOG_RETENTION_UPDATE"
                            ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30"
                            : log.action?.includes("LOGIN") || log.action === "USER_REGISTER" || log.action?.includes("RESET")
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                            : log.actionType === "BILLING" || log.action?.startsWith("PAYMENT_") || log.action?.startsWith("WAIVER_")
                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                            : log.actionType === "CONTENT" || log.action?.startsWith("RESOURCE_")
                            ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25"
                            : log.actionType === "ACADEMIC" || log.action?.startsWith("FACULTY_")
                            ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25"
                            : log.actionType === "STAFF" || log.action?.startsWith("ADMIN_")
                            ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25"
                            : log.actionType === "USER_MANAGEMENT" || log.action?.includes("GIFT") || log.action?.includes("REVOKE")
                            ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/25"
                            : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25"
                        }`}>
                          {log.action}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="font-bold text-slate-900 dark:text-white text-xs">
                          {log.userName || "System"}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                          {log.userEmail || "system@seu.edu.bd"}
                        </div>
                        {log.userRole && (() => {
                          const cleanRole = log.userRole.replace("ROLE_", "");
                          const roleBadgeClass =
                            cleanRole === "SUPER_ADMIN"
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25"
                              : cleanRole === "ADMIN"
                              ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25"
                              : cleanRole === "MANAGER"
                              ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/25"
                              : "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/25";
                          return (
                            <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border ${roleBadgeClass}`}>
                              {cleanRole}
                            </span>
                          );
                        })()}
                      </td>

                      <td className="px-5 py-3.5 max-w-md">
                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
                          {log.details}
                        </p>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-blue-600 dark:text-blue-400 font-semibold shadow-2xs">
                            <Globe className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{log.ipAddress || "127.0.0.1"}</span>
                          </span>
                          {log.deviceInfo && (
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1 pl-1">
                              <Laptop className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                              <span className="truncate max-w-[140px]" title={log.deviceInfo}>{log.deviceInfo}</span>
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          isFailure
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                        }`}>
                          {isFailure ? (
                            <AlertCircle className="w-3 h-3 text-rose-500" />
                          ) : (
                            <Check className="w-3 h-3 text-emerald-500" />
                          )}
                          {statusText}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 text-xs">
                    {loadingActivityLogs ? (
                      <div className="flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                        <span>Loading enterprise activity logs...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                          <Activity className="w-6 h-6" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">No activity logs recorded yet</p>
                          <p className="text-xs text-slate-400 mt-1 max-w-sm">
                            All demo logs have been removed. As authentic user logins, registrations, and administrative updates occur, they will appear here in real-time.
                          </p>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          currentPage={activityLogsData.currentPage}
          totalPages={activityLogsData.totalPages}
          totalItems={activityLogsData.totalItems}
          itemsPerPage={activityLogsData.itemsPerPage}
          onPageChange={(newPage) => {
            setActivityLogPage(newPage);
            void loadActivityLogs(newPage, activityLogSearch, activityLogCategory);
          }}
          itemName={`activity logs (${activityLogsData.retentionDays || 365}-day retention)`}
        />
      </div>

      {/* Super Admin Password Confirmation Modal for Clearing Activity Logs */}
      {showClearLogsModal && userRole === "ROLE_SUPER_ADMIN" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-rose-500/5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-500 shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      Clear Activity Audit Logs
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                      Super Panel
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Super Admin password verification required
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={clearingLogs}
                onClick={() => {
                  setShowClearLogsModal(false);
                  setClearLogsPassword("");
                  setClearLogsError("");
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-40"
                aria-label="Close Clear Logs verification modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmClearLogs} className="p-6 space-y-4">
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-700 dark:text-rose-300 leading-relaxed flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Permanent Audit Log Purge</span>
                  <span>
                    This will permanently delete all{" "}
                    <strong className="font-mono">{activityLogsData.totalItems || 0}</strong>{" "}
                    recorded security &amp; activity entries. This operation is itself audited under{" "}
                    <span className="font-mono">{userEmail}</span>.
                  </span>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  <KeyRound className="w-3.5 h-3.5 text-amber-500" />
                  <span>Confirm with Super Admin Password</span>
                </label>
                <div className="relative">
                  <input
                    type={showClearLogsPassword ? "text" : "password"}
                    value={clearLogsPassword}
                    onChange={(e) => {
                      setClearLogsPassword(e.target.value);
                      if (clearLogsError) setClearLogsError("");
                    }}
                    placeholder="Enter your Super Admin password..."
                    autoFocus
                    disabled={clearingLogs}
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-500 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowClearLogsPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                    aria-label={showClearLogsPassword ? "Hide password" : "Show password"}
                  >
                    {showClearLogsPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {clearLogsError && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-400 font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{clearLogsError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={clearingLogs}
                  onClick={() => {
                    setShowClearLogsModal(false);
                    setClearLogsPassword("");
                    setClearLogsError("");
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={clearingLogs || !clearLogsPassword.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 shadow-lg shadow-rose-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{clearingLogs ? "Verifying & Clearing..." : "Verify & Clear All Logs"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
