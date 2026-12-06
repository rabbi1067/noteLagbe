"use client";

import dynamic from "next/dynamic";
const AdminAnalyticsView = dynamic(() => import("@/components/AdminAnalyticsView"), { ssr: false });
const AdminAdvisingManager = dynamic(() => import("@/components/AdminAdvisingManager"), { ssr: false });
const AdminSectionGroupsManager = dynamic(() => import("@/components/AdminSectionGroupsManager"), { ssr: false });
const FacebookShareModal = dynamic(() => import("@/components/admin/FacebookShareModal"), { ssr: false });
import { getCurrentAcademicSemester, buildConciseAcademicTitle, formatSemesterDisplay } from "@/lib/academicSemester";
import { formatDhaka12HourDateTime, formatDhakaDate } from "@/lib/dateTime";

import React, { useState, useEffect, useMemo, useCallback, useRef, useDeferredValue } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import NotificationBell from "@/components/NotificationBell";
import BrandLogo from "@/components/BrandLogo";
import { api, ChatMessageDto, warmupBackend, getToken, clearClientApiCache } from "@/lib/api";
import { notifyDataChanged, useDataSync } from "@/lib/sync";
import {
  Calendar,
  RotateCcw,
  Tag,
  Percent,
  ShieldCheck,
  Crown,
  Gift,
  CreditCard,
  Upload,
  Users,
  BookOpen,
  Sparkles,
  Lock,
  Phone,
  Hash,
  MapPin,
  Plus,
  Trash2,
  Edit3,
  Pencil,
  ArrowRightLeft,
  ExternalLink,
  Check,
  X,
  Search,
  Filter,
  FileText,
  HelpCircle,
  AlertCircle,
  GraduationCap,
  RefreshCw,
  FolderOpen,
  Mail,
  Laptop,
  Star,
  Flame,
  EyeOff,
  User,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Layers,
  Settings,
  Activity,
  Globe,
  History,
  Menu,
  ChevronDown,
  LogOut,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  BarChart3,
  Building2,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Sliders,
  Award,
  Sun,
  Moon,
  Ban,
  KeyRound,
  ShieldAlert,
  UserCheck,
  Save,
  Camera,
  Image as ImageIcon,
  Link as LinkIcon,
  Download,
  FileQuestion,
  Megaphone,
  MessageSquare,
  Pin,
  Pause,
  PinOff,
  Volume2,
  Play,
  Video,
  UserX,
  Info,
  Loader2,
  Coins,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import SearchableCourseSelect, { sortCoursesNaturally } from "@/components/SearchableCourseSelect";
import { mergeCoursesWithCatalog, isBatch72Course } from "@/lib/courseCatalogHelper";
import { invalidateDepartmentsCache } from "@/lib/seuDepartments";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";
import SearchableDepartmentSelect, { type DeptStatCount } from "@/components/SearchableDepartmentSelect";
import SearchableResourceTypeSelect from "@/components/SearchableResourceTypeSelect";
import FacultyAvatar from "@/components/FacultyAvatar";
import TablePagination from "@/components/admin/AdminTablePagination";
const AdminActivityLogsTab = dynamic(() => import("@/components/admin/AdminActivityLogsTab"), { ssr: false });
const AdminChatModerationTab = dynamic(() => import("@/components/admin/AdminChatModerationTab"), { ssr: false });
const AdminSettingsTab = dynamic(() => import("@/components/admin/AdminSettingsTab"), { ssr: false });
const AdminPaymentsTab = dynamic(() => import("@/components/admin/AdminPaymentsTab"), { ssr: false });
const AdminResourcesTab = dynamic(() => import("@/components/admin/AdminResourcesTab"), { ssr: false });
const AdminCampaignModal = dynamic(() => import("@/components/admin/AdminCampaignModal"), { ssr: false });
const AdminReviewAndViewerModals = dynamic(() => import("@/components/admin/AdminReviewAndViewerModals"), { ssr: false });
const AdminStaffAndGiftModals = dynamic(() => import("@/components/admin/AdminStaffAndGiftModals"), { ssr: false });
const AdminResourceModal = dynamic(() => import("@/components/admin/AdminResourceModal"), { ssr: false });
const AdminCourseVideoModal = dynamic(() => import("@/components/admin/AdminCourseVideoModal"), { ssr: false });
const AdminCourseModal = dynamic(() => import("@/components/admin/AdminCourseModal"), { ssr: false });
const AdminDeptManageModal = dynamic(() => import("@/components/admin/AdminDeptManageModal"), { ssr: false });
import {
  useDuplicateResourceCheck,
  invalidateDuplicateSlotCache,
  type DuplicateSlotItem,
} from "@/hooks/useDuplicateResourceCheck";
import { DuplicateWarningBanner } from "@/components/DuplicateWarningBanner";
import {
  isValidAllowedEmail,
  isValidBdPhone,
  normalizeBdPhone,
  EMAIL_DOMAIN_ERROR,
  PHONE_FORMAT_ERROR,
} from "@/lib/validation";

/**
 * Format numbers compactly for high-volume virtual balances:
 * e.g. 0 -> "0", 950 -> "950", 1000 -> "1k", 1500 -> "1.5k", 10000 -> "10k", 1000000 -> "1M"
 */
function formatCompactCredits(credits: number | undefined | null): string {
  if (credits == null || isNaN(credits) || credits <= 0) return "0";
  if (credits >= 1_000_000) {
    const val = credits / 1_000_000;
    return `${val % 1 === 0 ? val : val.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (credits >= 1_000) {
    const val = credits / 1_000;
    return `${val % 1 === 0 ? val : val.toFixed(1).replace(/\.0$/, "")}k`;
  }
  return credits.toLocaleString();
}

const DEFAULT_DEPARTMENT_META: Record<
  string,
  { code: string; name: string; school: string; gradient: string }
> = {
  CSE: {
    code: "CSE",
    name: "Computer Science & Engineering",
    school: "School of Science & Engineering",
    gradient: "from-blue-600 to-indigo-600",
  },
  SWE: {
    code: "SWE",
    name: "Software Engineering",
    school: "School of Science & Engineering",
    gradient: "from-cyan-600 to-blue-600",
  },
  SOFTWARE: {
    code: "SWE",
    name: "Software Engineering",
    school: "School of Science & Engineering",
    gradient: "from-cyan-600 to-blue-600",
  },
  ICT: {
    code: "ICT",
    name: "Information & Communication Technology",
    school: "School of Science & Engineering",
    gradient: "from-teal-600 to-emerald-600",
  },
  EEE: {
    code: "EEE",
    name: "Electrical & Electronic Engineering",
    school: "School of Science & Engineering",
    gradient: "from-amber-600 to-orange-600",
  },
  TEX: {
    code: "TEX",
    name: "Textile Engineering",
    school: "School of Science & Engineering",
    gradient: "from-purple-600 to-pink-600",
  },
  TEXTILE: {
    code: "TEX",
    name: "Textile Engineering",
    school: "School of Science & Engineering",
    gradient: "from-purple-600 to-pink-600",
  },
  PHR: {
    code: "PHR",
    name: "Pharmacy",
    school: "School of Health Sciences",
    gradient: "from-emerald-600 to-teal-700",
  },
  PHARMACY: {
    code: "PHR",
    name: "Pharmacy",
    school: "School of Health Sciences",
    gradient: "from-emerald-600 to-teal-700",
  },
  BBA: {
    code: "BBA",
    name: "Business Administration",
    school: "School of Business Studies",
    gradient: "from-blue-700 to-sky-600",
  },
  LAW: {
    code: "LAW",
    name: "Law & Justice",
    school: "School of Law & Governance",
    gradient: "from-rose-600 to-red-700",
  },
  ENG: {
    code: "ENG",
    name: "English Language & Literature",
    school: "School of Arts & Social Sciences",
    gradient: "from-violet-600 to-purple-700",
  },
  ENGLISH: {
    code: "ENG",
    name: "English Language & Literature",
    school: "School of Arts & Social Sciences",
    gradient: "from-violet-600 to-purple-700",
  },
  BNG: {
    code: "BNG",
    name: "Bangla",
    school: "School of Arts & Social Sciences",
    gradient: "from-emerald-700 to-green-800",
  },
  BANGLA: {
    code: "BNG",
    name: "Bangla",
    school: "School of Arts & Social Sciences",
    gradient: "from-emerald-700 to-green-800",
  },
  ECO: {
    code: "ECO",
    name: "Economics",
    school: "School of Arts & Social Sciences",
    gradient: "from-teal-600 to-cyan-700",
  },
  ECONOMICS: {
    code: "ECO",
    name: "Economics",
    school: "School of Arts & Social Sciences",
    gradient: "from-teal-600 to-cyan-700",
  },
  ARCH: {
    code: "ARCH",
    name: "Architecture",
    school: "School of Science & Engineering",
    gradient: "from-indigo-600 to-fuchsia-600",
  },
};

// Official 11 departments strictly synced from Southeast University (seu.edu.bd/programs)
const DEFAULT_DEPARTMENT_CODES = [
  "CSE",
  "EEE",
  "ARCH",
  "TEX",
  "PHR",
  "BBA",
  "LAW",
  "ENG",
  "BNG",
  "ECO",
  "ICT",
];

const DEPT_CODE_ALIASES: Record<string, string> = {
  SOFTWARE: "SWE",
  "SOFTWARE ENGINEERING": "SWE",
  ENGLISH: "ENG",
  TEXTILE: "TEX",
  TE: "TEX",
  PHARMACY: "PHR",
  BANGLA: "BNG",
  BEN: "BNG",
  ECONOMICS: "ECO",
  ARCHITECTURE: "ARCH",
  SWE: "SWE",
  ENG: "ENG",
  TEX: "TEX",
  PHR: "PHR",
  BNG: "BNG",
  ECO: "ECO",
  ARCH: "ARCH",
  EEE: "EEE",
  CSE: "CSE",
  ICT: "ICT",
  BBA: "BBA",
  LAW: "LAW",
};

const normalizeDeptCode = (code?: string): string => {
  if (!code) return "CSE";
  const upper = code.trim().toUpperCase();
  return DEPT_CODE_ALIASES[upper] || upper;
};

const isDeptMatch = (itemDept?: string, targetDept?: string) => {
  if (!itemDept || !targetDept) return false;
  const a = itemDept.trim().toUpperCase();
  const b = targetDept.trim().toUpperCase();
  if (a === b) return true;
  const na = DEPT_CODE_ALIASES[a] || a;
  const nb = DEPT_CODE_ALIASES[b] || b;
  return na === nb;
};

const format12HourDateTime = (dateVal: string | number | Date | null | undefined): string => {
  return formatDhaka12HourDateTime(dateVal);
};

// Global RAM cache for teacher courses to make modal open in 0ms with instant in-memory resolution
const globalTeacherCoursesCache = new Map<number, any[]>();

export default function AdminDashboardPage() {
  const { user, isAuthenticated, isLoading, logout, refreshProfile, setShowAuthModal, updateChatLastRead } = useAuth();
  const { language, toggleLanguage } = useLanguage();
  const { theme, toggleTheme, isDark } = useTheme();
  const router = useRouter();

  // Navigation & Layout States
  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "analytics"
    | "departments"
    | "resources"
    | "courses"
    | "teachers"
    | "payments"
    | "contributions"
    | "waivers"
    | "reviews"
    | "staff"
    | "settings"
    | "notices"
    | "chat"
    | "activityLogs"
    | "advising"
    | "sectionGroups"
  >("overview");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Section Groups Live Count in Sidebar (lazy-loaded on sectionGroups tab open to keep initial load lean)
  const [sectionGroupsCount, setSectionGroupsCount] = useState<number>(0);

  // Top-Right Executive Profile Dropdown State
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileDropdownOpen(false);
      }
    };
    if (profileDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("touchstart", handleClickOutside, { passive: true });
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileDropdownOpen]);

  // Active Keep-Alive for Render backend while admin console is open
  useEffect(() => {
    // Immediate warmup ping upon admin panel load
    void warmupBackend(true);

    // Keep backend alive every 5 minutes so it never spins down into cold sleep while admin is active
    const keepAliveTimer = setInterval(() => {
      void warmupBackend(true);
    }, 5 * 60 * 1000);

    return () => clearInterval(keepAliveTimer);
  }, []);

  // Global Data
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [resources, setResources] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [paymentToApprove, setPaymentToApprove] = useState<any | null>(null);
  const [isApprovingPaymentModal, setIsApprovingPaymentModal] = useState<boolean>(false);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [contributions, setContributions] = useState<any[]>([]);
  const [waivers, setWaivers] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [adminBatchFilter, setAdminBatchFilter] = useState<"ALL" | "BATCH_60_71" | "BATCH_72_PLUS">("ALL");
  const [teachers, setTeachers] = useState<any[]>([]);
  const [adminReviews, setAdminReviews] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState<boolean>(true);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [syncingCse, setSyncingCse] = useState(false);

  // Pagination Settings
  const RESOURCE_PAGE_SIZE = 10;
  const COURSE_PAGE_SIZE = 12;
  const TEACHER_PAGE_SIZE = 12;
  const PAYMENT_PAGE_SIZE = 6;
  const STAFF_PAGE_SIZE = 10;
  const CONTRIBUTION_PAGE_SIZE = 6;
  const WAIVER_PAGE_SIZE = 6;
  const REVIEW_PAGE_SIZE = 6;
  const FACULTY_COURSE_PAGE_SIZE = 6;
  const NOTICE_PAGE_SIZE = 8;

  // Pagination State
  const [resourcePage, setResourcePage] = useState(1);
  const [coursePage, setCoursePage] = useState(1);
  const [teacherPage, setTeacherPage] = useState(1);
  const [paymentPage, setPaymentPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [contributionPage, setContributionPage] = useState(1);
  const [waiverPage, setWaiverPage] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);
  const [noticePage, setNoticePage] = useState(1);

  // Search & Filters
  const [resourceSearch, setResourceSearch] = useState("");
  const deferredResourceSearch = useDeferredValue(resourceSearch);
  const [resourceTypeFilter, setResourceTypeFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [facultyFilterForMaterials, setFacultyFilterForMaterials] = useState<string>("ALL");
  const [downloadingFacultyZipId, setDownloadingFacultyZipId] = useState<number | string | null>(null);
  const [courseSearch, setCourseSearch] = useState("");
  const deferredCourseSearch = useDeferredValue(courseSearch);
  const [courseDeptFilter, setCourseDeptFilter] = useState("ALL");
  const [courseTypeFilter, setCourseTypeFilter] = useState<"ALL" | "THEORY" | "LAB">("ALL");
  const [courseSemesterGroup, setCourseSemesterGroup] = useState<"ALL" | "1-4" | "5-8" | "9-12">("ALL");
  const [teacherSearch, setTeacherSearch] = useState("");
  const deferredTeacherSearch = useDeferredValue(teacherSearch);
  const [teacherDeptFilter, setTeacherDeptFilter] = useState("ALL");
  const [teacherCategoryFilter, setTeacherCategoryFilter] = useState("ALL");
  const [reviewStatusFilter, setReviewStatusFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "REJECTED">("PENDING");

  // Subscription Payments & Active / Inactive Subscribers States
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    "PENDING" | "APPROVED" | "REJECTED" | "ALL" | "SUBSCRIBERS" | "INACTIVE_SUBSCRIBERS" | "CAMPAIGNS"
  >("PENDING");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [allSubscriptions, setAllSubscriptions] = useState<any[]>([]);

  // Flash Pricing Campaigns States (Super Admin)
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [pricingCampaigns, setPricingCampaigns] = useState<any[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(false);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [editingCampaignId, setEditingCampaignId] = useState<number | null>(null);
  const [campaignName, setCampaignName] = useState("");
  const [campaignBadgeText, setCampaignBadgeText] = useState("");
  const [campaignSem1Price, setCampaignSem1Price] = useState<number | "">("");
  const [campaignSem2Price, setCampaignSem2Price] = useState<number | "">("");
  const [campaignYear1Price, setCampaignYear1Price] = useState<number | "">("");
  const [campaignStartsAt, setCampaignStartsAt] = useState<string>("");
  const [campaignExpiresAt, setCampaignExpiresAt] = useState<string>("");
  const [campaignActive, setCampaignActive] = useState(true);
  const [campaignDescription, setCampaignDescription] = useState("");

  // Student Submissions States
  const [contributionStatusFilter, setContributionStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [contributionSearch, setContributionSearch] = useState("");
  const [contributionRetention, setContributionRetention] = useState<{
    policy: "3_MONTHS" | "6_MONTHS" | "1_YEAR";
    months: number;
    defaultPolicy: string;
    expiredCount: number;
    expiredApprovedCount: number;
    expiredRejectedCount: number;
  }>({
    policy: "6_MONTHS",
    months: 6,
    defaultPolicy: "6_MONTHS",
    expiredCount: 0,
    expiredApprovedCount: 0,
    expiredRejectedCount: 0,
  });
  const [savingContributionRetention, setSavingContributionRetention] = useState(false);
  const [purgingContributions, setPurgingContributions] = useState(false);
  const [contributionToDelete, setContributionToDelete] = useState<any | null>(null);
  const [contributionDeleteInput, setContributionDeleteInput] = useState("");
  const [isDeletingContribution, setIsDeletingContribution] = useState(false);

  // Financial Waivers States
  const [waiverStatusFilter, setWaiverStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [waiverSearch, setWaiverSearch] = useState("");
  const [waiverToDelete, setWaiverToDelete] = useState<any | null>(null);
  const [waiverDeleteInput, setWaiverDeleteInput] = useState("");
  const [isDeletingWaiver, setIsDeletingWaiver] = useState(false);
  const [processingQueueKeys, setProcessingQueueKeys] = useState<Record<string, boolean>>({});
  const processingQueueKeysRef = useRef<Record<string, boolean>>({});
  const setQueueKeyBusy = useCallback((key: string, busy: boolean) => {
    if (busy) {
      processingQueueKeysRef.current = { ...processingQueueKeysRef.current, [key]: true };
    } else {
      const next = { ...processingQueueKeysRef.current };
      delete next[key];
      processingQueueKeysRef.current = next;
    }
    setProcessingQueueKeys(processingQueueKeysRef.current);
  }, []);

  // Campus Notice Board States
  const [noticeSearch, setNoticeSearch] = useState("");
  const [noticeTypeFilter, setNoticeTypeFilter] = useState<string>("ALL");
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<number | null>(null);
  const [noticeText, setNoticeText] = useState("");
  const [noticeType, setNoticeType] = useState<"INFO" | "ALERT" | "IMPORTANT" | "UPDATE">("INFO");
  const [noticeLink, setNoticeLink] = useState("");
  const [noticeActive, setNoticeActive] = useState(true);
  const [noticePriority, setNoticePriority] = useState(0);
  const [noticeStartsAt, setNoticeStartsAt] = useState<string>("");
  const [noticeExpiresAt, setNoticeExpiresAt] = useState<string>("");
  const [noticeHasSchedule, setNoticeHasSchedule] = useState(false);
  const [savingNotice, setSavingNotice] = useState(false);

  // Live Chat Moderation States
  const [chatMessages, setChatMessages] = useState<ChatMessageDto[]>([]);
  const [pinnedChatMessage, setPinnedChatMessage] = useState<ChatMessageDto | null>(null);
  const [activeChatUsersCount, setActiveChatUsersCount] = useState<number>(0);
  const [adminPreviewImage, setAdminPreviewImage] = useState<string | null>(null);
  const [chatRetention, setChatRetention] = useState<{
    retentionDays: number;
    defaultRetentionDays: number;
    allowedOptions: number[];
    totalActiveMessages: number;
    softDeletedMessages: number;
    messagesDueForPurge: number;
    oldestMessageAt: string | null;
  } | null>(null);
  const [selectedChatRetentionDays, setSelectedChatRetentionDays] = useState<number>(30);
  const lastAdminSyncedChatReadRef = useRef<Map<number, number>>(new Map());

  // Sync admin read watermark when viewing Live Chatroom Moderation tab
  useEffect(() => {
    if (activeTab !== "chat" || !isAuthenticated || !user?.id || chatMessages.length === 0) return;
    const maxId = Math.max(...chatMessages.map((m) => m.id));
    if (!Number.isFinite(maxId) || maxId <= 0) return;

    const userId = user.id;
    const prevSynced = lastAdminSyncedChatReadRef.current.get(userId) ?? 0;
    if (maxId <= prevSynced) return;

    lastAdminSyncedChatReadRef.current.set(userId, maxId);
    try {
      localStorage.setItem(`notelagbe_chat_read_${userId}`, String(maxId));
    } catch {}
    updateChatLastRead(maxId);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("notelagbe-chat-marked-read", {
          detail: { userId, maxId },
        })
      );
    }
    api.chat.markRead(maxId).catch(() => {
      if (lastAdminSyncedChatReadRef.current.get(userId) === maxId) {
        lastAdminSyncedChatReadRef.current.set(userId, prevSynced);
      }
    });
  }, [activeTab, isAuthenticated, user?.id, chatMessages, updateChatLastRead]);

  // Pure render clock snapshot & live queue synchronization refs
  const [renderNowMs, setRenderNowMs] = useState<number>(0);
  useEffect(() => {
    let active = true;
    const syncClock = () => {
      if (active) setRenderNowMs(Date.now());
    };
    queueMicrotask(syncClock);
    const interval = setInterval(syncClock, 60000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const isLoadingAdminRef = useRef(false);
  const pendingFullReloadRef = useRef(false);
  const loadedAdminTabsRef = useRef<Set<string>>(new Set());
  const inFlightTabLoadsRef = useRef<Map<string, Promise<void>>>(new Map());
  const [loadedAdminTabs, setLoadedAdminTabs] = useState<Record<string, boolean>>({});
  const isRefreshingQueuesRef = useRef(false);
  const pendingQueueRefreshOptsRef = useRef<{ includeResources: boolean; includeSubscribers: boolean; forceContributions: boolean } | null>(null);
  const queueSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const adminMountedAtRef = useRef<number>(Date.now());
  const lastVisibilitySyncAtRef = useRef<number>(0);
  const lastSelfQueueMutationAtRef = useRef(0);
  const markSelfQueueMutation = useCallback(() => {
    lastSelfQueueMutationAtRef.current = Date.now();
  }, []);

  // Department Management & Directory States
  const [departmentSearch, setDepartmentSearch] = useState("");
  const [showDeptManageModal, setShowDeptManageModal] = useState(false);
  const [editingDeptCode, setEditingDeptCode] = useState<string | null>(null);
  const [deptFormCode, setDeptFormCode] = useState("");
  const [deptFormName, setDeptFormName] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  // Live SQL Database Academic Departments Registry
  const [dbDepartments, setDbDepartments] = useState<any[]>([]);
  const [togglingDeptCode, setTogglingDeptCode] = useState<string | null>(null);
  const [seuSyncStatus, setSeuSyncStatus] = useState<{
    lastSyncAt?: string | null;
    nextSyncAt?: string | null;
    dueNow?: boolean;
    intervalDays?: number;
    syncInProgress?: boolean;
  } | null>(null);
  const [runningSeuSync, setRunningSeuSync] = useState(false);

  // Global Add Department State
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [newDeptInput, setNewDeptInput] = useState("");

  const dbDeptMap = useMemo(() => {
    const map: Record<string, any> = {};
    for (const d of dbDepartments) {
      if (d?.code) {
        map[String(d.code).trim().toUpperCase()] = d;
      }
    }
    return map;
  }, [dbDepartments]);

  // Derived Dynamic Unique Departments directly synced with SQL Departments Registry (No Duplicates)
  const dynamicDepartments = useMemo(() => {
    const set = new Set<string>();
    if (dbDepartments.length > 0) {
      dbDepartments.forEach((d) => {
        if (d?.code && typeof d.code === "string" && d.code.trim()) {
          set.add(normalizeDeptCode(d.code));
        }
      });
    } else {
      DEFAULT_DEPARTMENT_CODES.forEach((d) => set.add(d.toUpperCase()));
    }
    courses.forEach((c: any) => {
      if (c.department && typeof c.department === "string" && c.department.trim()) {
        const norm = normalizeDeptCode(c.department);
        if (norm !== "CE" && norm !== "CIVIL") set.add(norm);
      }
    });
    teachers.forEach((t: any) => {
      if (t.department && typeof t.department === "string" && t.department.trim()) {
        const norm = normalizeDeptCode(t.department);
        if (norm !== "CE" && norm !== "CIVIL") set.add(norm);
      }
    });
    return Array.from(set).sort();
  }, [dbDepartments, courses, teachers]);

  const [assigning, setAssigning] = useState(false);
  const [refreshingMaterialsFast, setRefreshingMaterialsFast] = useState(false);

  const handleFastRefreshMaterials = async () => {
    if (refreshingMaterialsFast) return;
    setRefreshingMaterialsFast(true);
    try {
      const [rData, cList, tList, sData] = await Promise.all([
        api.admin.getResources(),
        api.courses.getAll(),
        api.teachers.getAll(),
        api.admin.getStats().catch(() => null),
      ]);
      if (Array.isArray(rData)) {
        setResources(rData);
      }
      if (Array.isArray(cList) && cList.length > 0) {
        setCourses(mergeCoursesWithCatalog(cList));
      }
      if (Array.isArray(tList) && tList.length > 0) {
        setTeachers(tList);
      }
      if (sData) {
        setStats(sData);
      }
      toast.success(
        language === "bn"
          ? "ম্যাটেরিয়াল ও কোর্স ডিরেক্টরি সফলভাবে রিফ্রেশ হয়েছে"
          : "Materials & courses refreshed successfully!"
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to refresh materials");
    } finally {
      setRefreshingMaterialsFast(false);
    }
  };

  // Modals & Forms
  const [showResourceModal, setShowResourceModal] = useState(false);
  const [editingResource, setEditingResource] = useState<any | null>(null);
  const [viewingResource, setViewingResource] = useState<any | null>(null);
  const [fbShareResource, setFbShareResource] = useState<any | null>(null);
  const [resDeptFilter, setResDeptFilter] = useState("ALL");
  const [resCourseCode, setResCourseCode] = useState("");
  const [resTeacherId, setResTeacherId] = useState<number | "">("");
  const [resTitle, setResTitle] = useState("");
  const [resType, setResType] = useState("NOTE");
  // Faculty Course Video Management State (1 video/playlist per course conducted by a faculty)
  const [showCourseVideoModal, setShowCourseVideoModal] = useState(false);
  const [courseVideoTeacherId, setCourseVideoTeacherId] = useState<number | "">("");
  const [courseVideoCode, setCourseVideoCode] = useState("");
  const [courseVideoUrl, setCourseVideoUrl] = useState("");
  const [courseVideoDeptFilter, setCourseVideoDeptFilter] = useState("ALL");
  const [courseVideoOnlyActive, setCourseVideoOnlyActive] = useState(false);
  const [teacherCoursesList, setTeacherCoursesList] = useState<any[]>([]);
  const [loadingTeacherCourses, setLoadingTeacherCourses] = useState(false);
  const [savingCourseVideo, setSavingCourseVideo] = useState(false);
  const [resCourseVideoUrl, setResCourseVideoUrl] = useState("");
  const initialResCourseVideoRef = useRef<string>("");
  const [resFileUrl, setResFileUrl] = useState("");
  const [resFileName, setResFileName] = useState("");
  const [resFileSize, setResFileSize] = useState("");
  const [uploadingResFile, setUploadingResFile] = useState(false);
  const [isResDragOver, setIsResDragOver] = useState(false);
  const resFileInputRef = useRef<HTMLInputElement>(null);
  const [resSemester, setResSemester] = useState(() => getCurrentAcademicSemester());
  const [resYear, setResYear] = useState(() => new Date().getFullYear());
  const [savingResource, setSavingResource] = useState(false);

  const buildSeedSlotsForCourse = useCallback(
    (targetCourseCode: string): DuplicateSlotItem[] => {
      const target = (targetCourseCode || "").trim().toLowerCase();
      if (!target) return [];

      const map = new Map<number, DuplicateSlotItem>();
      const pushResource = (r: any, fallbackStatus?: string) => {
        if (!r?.id) return;
        const status = String(r.status || fallbackStatus || "APPROVED").toUpperCase();
        if (status === "REJECTED") return;
        const code = String(r.course?.code || "").trim();
        if (code.toLowerCase() !== target) return;
        map.set(Number(r.id), {
          id: Number(r.id),
          title: r.title || "",
          type: String(r.type || ""),
          semesterName: r.semesterName || "",
          status,
          courseCode: code,
          teacherId: r.teacher?.id ? Number(r.teacher.id) : null,
          teacherName: r.teacher?.name || null,
        });
      };

      for (const r of resources) pushResource(r);
      for (const c of contributions) {
        if (c?.status === "REJECTED") continue;
        if (c?.uploadedResource) pushResource(c.uploadedResource, c.status);
      }
      return Array.from(map.values());
    },
    [resources, contributions]
  );

  const resourceSeedSlots = useMemo(
    () => buildSeedSlotsForCourse(resCourseCode),
    [buildSeedSlotsForCourse, resCourseCode]
  );

  const resourceDupCheck = useDuplicateResourceCheck({
    enabled: showResourceModal,
    courseCode: resCourseCode,
    teacherId: resTeacherId,
    type: resType,
    semesterName: resSemester,
    title: resTitle,
    excludeId: editingResource?.id ?? null,
    seedSlots: resourceSeedSlots,
    language,
  });

  // Course Modal
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [courseFormCode, setCourseFormCode] = useState("");
  const [courseFormTitle, setCourseFormTitle] = useState("");
  const [courseFormCredits, setCourseFormCredits] = useState(3.0);
  const [courseFormSemester, setCourseFormSemester] = useState(1);
  const [courseFormDept, setCourseFormDept] = useState("CSE");
  const [courseFormCustomDept, setCourseFormCustomDept] = useState("");
  const [courseFormIsCustomDept, setCourseFormIsCustomDept] = useState(false);
  const [courseFormIsLab, setCourseFormIsLab] = useState(false);
  const [courseFormPrereq, setCourseFormPrereq] = useState("");
  const [courseFormDesc, setCourseFormDesc] = useState("");
  const [courseFormVideoUrl, setCourseFormVideoUrl] = useState("");
  const [courseFormTeacherId, setCourseFormTeacherId] = useState<number | "">("");
  const [savingCourse, setSavingCourse] = useState(false);

  // Helper to detect if a file URL is an image
  const isImageFile = (url?: string | null) => {
    if (!url) return false;
    const u = url.toLowerCase();
    return Boolean(
      u.match(/\.(jpg|jpeg|png|webp|gif|svg|avif)(\?.*)?$/i) ||
      u.includes("/image/upload/") ||
      u.includes("images.unsplash.com") ||
      (u.includes("cloudinary.com") && !u.endsWith(".pdf") && !u.includes("/raw/")) ||
      u.startsWith("data:image/")
    );
  };

  const [imageZoom, setImageZoom] = useState(1);
  const [imageRotate, setImageRotate] = useState(0);

  // Edit Contribution Modal State
  const [editingContribution, setEditingContribution] = useState<any | null>(null);
  const [contribEditTitle, setContribEditTitle] = useState("");
  const [contribEditCourseCode, setContribEditCourseCode] = useState("");
  const [contribEditTeacherId, setContribEditTeacherId] = useState<string | number>("0");
  const [contribEditDept, setContribEditDept] = useState("CSE");
  const [contribEditType, setContribEditType] = useState("NOTE");
  const [contribEditSemester, setContribEditSemester] = useState("");
  const [contribEditFeedback, setContribEditFeedback] = useState("");
  const [savingContributionEdit, setSavingContributionEdit] = useState(false);

  // Reject Contribution Modal State with AI Assist
  const [rejectingContribution, setRejectingContribution] = useState<any | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState("");
  const [rejectAiSuggestCount, setRejectAiSuggestCount] = useState(0);
  const [isAiGeneratingReject, setIsAiGeneratingReject] = useState(false);
  const [rejectAiObservation, setRejectAiObservation] = useState<{
    hasRealFlaw: boolean;
    analysisFindings: string;
    detectedCourseCode?: string;
    detectedDocType?: string;
    category?: string;
    source?: string;
  } | null>(null);

  // Reject Subscription Payment Modal State with AI Assist
  const [rejectingPayment, setRejectingPayment] = useState<any | null>(null);
  const [rejectPaymentNotes, setRejectPaymentNotes] = useState("");
  const [rejectPaymentAiSuggestCount, setRejectPaymentAiSuggestCount] = useState(0);
  const [isAiGeneratingPaymentReject, setIsAiGeneratingPaymentReject] = useState(false);

  const handleOpenRejectPaymentModal = (payment: any) => {
    setRejectingPayment(payment);
    setRejectPaymentNotes("");
    setRejectPaymentAiSuggestCount(0);
  };

  const handleAiSuggestPaymentRejectReason = async () => {
    if (!rejectingPayment) return;
    setIsAiGeneratingPaymentReject(true);
    try {
      const token = getToken();
      const res = await fetch("/api/ai/suggest-reject-note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          kind: "PAYMENT",
          planName: rejectingPayment.planType || "Subscription Plan",
          amount: rejectingPayment.amount || 0,
          method: rejectingPayment.paymentMethod || rejectingPayment.method || "bKash",
          trxId: rejectingPayment.transactionId || "",
          senderPhone: rejectingPayment.senderPhone || rejectingPayment.senderNumber || "",
          studentName: rejectingPayment.user?.name || "Student",
          cycleIndex: rejectPaymentAiSuggestCount,
          language: language || "en",
        }),
      });
      const data = await res.json();
      if (data?.success && data?.suggestion) {
        setRejectPaymentNotes(data.suggestion);
        setRejectPaymentAiSuggestCount((prev) => prev + 1);
        toast.success(
          language === "bn"
            ? `✨ AI রিজেকশন কারণ প্রস্তাবিত (অপশন #${(rejectPaymentAiSuggestCount % 5) + 1} / 5)`
            : `✨ AI Rejection feedback suggested (Option #${(rejectPaymentAiSuggestCount % 5) + 1} of 5)`
        );
      } else {
        toast.error(
          language === "bn"
            ? "AI সাজেশন তৈরি করা সম্ভব হয়নি"
            : "Failed to generate AI suggestion"
        );
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to generate AI reject note");
    } finally {
      setIsAiGeneratingPaymentReject(false);
    }
  };

  const handleConfirmRejectPaymentModal = async () => {
    if (!rejectingPayment) return;
    const id = rejectingPayment.id;
    const prevPayments = payments;
    const feedback = rejectPaymentNotes.trim() || "Payment could not be verified in mobile banking statement.";

    const actionKey = `payment-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;

    setQueueKeyBusy(actionKey, true);
    markSelfQueueMutation();

    setPayments((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: "REJECTED" as const,
              adminNotes: feedback,
              reviewedAt: new Date().toISOString(),
            }
          : p
      )
    );

    try {
      const updated = await api.admin.rejectPayment(id, feedback);
      setRejectingPayment(null);
      applyStatusUpdate(setPayments, id, updated, "REJECTED");
      clearClientApiCache();
      setStats((prev: any) =>
        prev ? { ...prev, pendingPayments: Math.max(0, (prev.pendingPayments || 1) - 1) } : prev
      );
      toast.success(
        language === "bn"
          ? "পেমেন্ট বাতিল ও শিক্ষার্থীকে নোট পাঠানো হয়েছে!"
          : "Payment declined and rejection note sent to student!"
      );
      notifyDataChanged("payment", "rejected", id);
    } catch (err: any) {
      setPayments(prevPayments);
      toast.error(err.message || "Failed to reject payment on server. Restored to pending.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const [pausingSubId, setPausingSubId] = useState<number | null>(null);

  const handleToggleSubscriptionPause = async (id: number, nextPaused: boolean) => {
    if (!isSuperAdmin) {
      toast.error(
        language === "bn"
          ? "শুধুমাত্র সুপার অ্যাডমিন সাবস্ক্রিপশন পজ বা রিজিউম করতে পারেন।"
          : "Only Super Admin can pause or resume student subscriptions."
      );
      return;
    }

    setPausingSubId(id);

    // Optimistic UI update (0ms delay)
    setAllSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, paused: nextPaused } : s))
    );

    try {
      const updated = await api.admin.toggleSubscriptionPause(id);
      setAllSubscriptions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updated } : s))
      );
      toast.success(
        nextPaused
          ? (language === "bn"
              ? "শিক্ষার্থীর প্রিমিয়াম সাবস্ক্রিপশন পজ করা হয়েছে! (কোটায় কোর্স আনলক বন্ধ থাকবে)"
              : "Student premium subscription paused! (Quota unlocks disabled)")
          : (language === "bn"
              ? "শিক্ষার্থীর প্রিমিয়াম সাবস্ক্রিপশন পুনরায় চালু করা হয়েছে!"
              : "Student premium subscription resumed! (Quota unlocks restored)")
      );
      notifyDataChanged("subscription", nextPaused ? "paused" : "resumed", id);
    } catch (err: any) {
      // Rollback on failure
      setAllSubscriptions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, paused: !nextPaused } : s))
      );
      toast.error(err.message || "Failed to update subscription pause status on server");
    } finally {
      setPausingSubId(null);
    }
  };

  const handleOpenRejectModal = (contribution: any) => {
    setRejectingContribution(contribution);
    setRejectFeedback("");
    setRejectAiSuggestCount(0);
    setRejectAiObservation(null);
  };

  const handleAiSuggestRejectReason = async () => {
    if (!rejectingContribution) return;
    setIsAiGeneratingReject(true);
    try {
      const courseCode = (
        rejectingContribution.uploadedResource?.course?.code ||
        rejectingContribution.courseCode ||
        "Course"
      ).toUpperCase().trim();

      const courseTitle =
        rejectingContribution.uploadedResource?.course?.title ||
        rejectingContribution.courseTitle ||
        "";

      const semester = (
        rejectingContribution.uploadedResource?.semesterName ||
        rejectingContribution.semesterName ||
        ""
      ).trim();

      const resourceType = (
        rejectingContribution.uploadedResource?.type ||
        rejectingContribution.type ||
        "NOTE"
      ).trim();

      const teacherObj =
        rejectingContribution.uploadedResource?.teacher ||
        rejectingContribution.teacher ||
        null;

      const teacherName = teacherObj?.name || "";
      const teacherInitial = teacherObj?.initial || "";
      const teacherId = teacherObj?.id ? Number(teacherObj.id) : null;

      // Filter all approved materials in NoteLagbe for this course
      const existingApprovedForCourse = (resources || [])
        .filter((r: any) => {
          const cCode = (r.course?.code || "").toUpperCase().trim();
          return cCode === courseCode && r.status === "APPROVED";
        })
        .map((r: any) => ({
          id: r.id,
          title: r.title,
          type: r.type,
          semester: r.semesterName,
          teacherName: r.teacher?.name || "",
          teacherInitial: r.teacher?.initial || "",
          teacherId: r.teacher?.id ? Number(r.teacher.id) : null,
        }));

      // Check whether an exact identical copy exists in NoteLagbe for:
      // SAME Course + SAME Faculty + SAME Semester + SAME Resource Type
      const targetSemNorm = semester.toLowerCase().replace(/\s+/g, "");
      const exactDuplicateMatch = existingApprovedForCourse.find((ex: any) => {
        const exType = (ex.type || "").toUpperCase().trim();
        const curType = resourceType.toUpperCase().trim();
        if (exType !== curType) return false;

        const exSem = (ex.semester || "").toLowerCase().replace(/\s+/g, "");
        if (!exSem || exSem !== targetSemNorm) return false;

        // Faculty check: match teacherId or initial or name
        if (teacherId && ex.teacherId && teacherId === ex.teacherId) return true;
        if (
          teacherInitial &&
          ex.teacherInitial &&
          teacherInitial.toUpperCase() === ex.teacherInitial.toUpperCase()
        ) {
          return true;
        }
        if (
          teacherName &&
          ex.teacherName &&
          teacherName.toLowerCase() === ex.teacherName.toLowerCase()
        ) {
          return true;
        }

        return false;
      });

      // Prepare absolute fileUrl (if relative /uploads/..., resolve using backend host)
      let fileUrl =
        rejectingContribution.uploadedResource?.fileUrl ||
        rejectingContribution.fileUrl ||
        "";
      if (fileUrl && fileUrl.startsWith("/")) {
        const directBackend =
          process.env.NEXT_PUBLIC_BACKEND_URL || "https://notelagbe-backend.onrender.com";
        fileUrl = `${directBackend.replace(/\/+$/, "")}${fileUrl}`;
      }

      const token = getToken();
      const res = await fetch("/api/ai/suggest-reject-note", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title:
            rejectingContribution.uploadedResource?.title ||
            rejectingContribution.title ||
            "",
          resourceType,
          courseCode,
          courseTitle,
          semester,
          teacherName,
          teacherInitial,
          teacherId,
          fileName:
            rejectingContribution.uploadedResource?.fileName ||
            rejectingContribution.uploadedResource?.title ||
            "",
          fileUrl,
          previewUrl:
            rejectingContribution.uploadedResource?.previewUrl ||
            rejectingContribution.previewUrl ||
            "",
          cycleIndex: rejectAiSuggestCount,
          language: language || "en",
          exactDuplicateFound: Boolean(exactDuplicateMatch),
          exactDuplicateDetails: exactDuplicateMatch
            ? {
                id: exactDuplicateMatch.id,
                title: exactDuplicateMatch.title,
                teacherName: exactDuplicateMatch.teacherName,
                teacherInitial: exactDuplicateMatch.teacherInitial,
                semester: exactDuplicateMatch.semester,
              }
            : null,
          existingMaterialsForCourse: existingApprovedForCourse.slice(0, 10),
        }),
      });
      const data = await res.json();
      if (data?.success && data?.suggestion) {
        setRejectFeedback(data.suggestion);
        setRejectAiSuggestCount((prev) => prev + 1);
        if (data.analysisFindings) {
          setRejectAiObservation({
            hasRealFlaw: Boolean(data.hasRealFlaw),
            analysisFindings: data.analysisFindings,
            detectedCourseCode: data.detectedCourseCode,
            detectedDocType: data.detectedDocType,
            category: data.category,
            source: data.source,
          });
        }
        if (data.hasRealFlaw) {
          toast.warning(
            language === "bn"
              ? "⚠️ AI নথিতে অসংগতি বা মানের ত্রুটি শনাক্ত করেছে!"
              : "⚠️ AI identified a document quality or tag discrepancy!"
          );
        } else if (data.category === "DUPLICATE_ARCHIVE") {
          toast.info(
            language === "bn"
              ? "ℹ️ AI অডিট: মেটেরিয়ালটি আর্কাইভে ইতোমধ্যে সংরক্ষিত"
              : "ℹ️ AI Audit: Material already archived in repository"
          );
        } else {
          toast.success(
            language === "bn"
              ? `✨ AI রিজেকশন কারণ প্রস্তাবিত (অপশন #${(rejectAiSuggestCount % 5) + 1} / 5)`
              : `✨ AI Rejection feedback suggested (Option #${(rejectAiSuggestCount % 5) + 1} of 5)`
          );
        }
      } else {
        toast.error(
          language === "bn"
            ? "AI সাজেশন তৈরি করা সম্ভব হয়নি"
            : "Failed to generate AI suggestion"
        );
      }
    } catch (e: any) {
      toast.error(e.message || "Failed to generate AI reject note");
    } finally {
      setIsAiGeneratingReject(false);
    }
  };

  const handleConfirmRejectModal = async () => {
    if (!rejectingContribution) return;
    const id = rejectingContribution.id;
    const actionKey = `contribution-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    const uploadedResId = rejectingContribution.uploadedResource?.id;
    const feedback = rejectFeedback.trim() || "Submission does not meet quality or curriculum standards.";

    setQueueKeyBusy(actionKey, true);
    markSelfQueueMutation();

    try {
      const updated = await api.admin.rejectContribution(id, feedback);
      applyStatusUpdate(setContributions, id, updated ?? { ...rejectingContribution, status: "REJECTED" as const, adminFeedback: feedback, reviewedAt: new Date().toISOString() }, "REJECTED");
      if (uploadedResId) {
        setResources((prev) => prev.filter((r) => r.id !== uploadedResId));
      }
      setStats((prev: any) =>
        prev
          ? {
              ...prev,
              pendingContributions: Math.max(0, (prev.pendingContributions || 0) - 1),
            }
          : prev
      );
      setRejectingContribution(null);
      clearClientApiCache();
      invalidateDuplicateSlotCache(rejectingContribution.courseCode);
      notifyDataChanged("contribution", "rejected", id);
      if (uploadedResId) {
        notifyDataChanged("resource", "deleted", uploadedResId);
      }
      toast.success(
        language === "bn"
          ? "সাবমিশন বাতিল করা হয়েছে এবং ডাটাবেজে আপডেট হয়েছে!"
          : "Contribution rejected and saved to database!"
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to reject contribution on server.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const contribEditSeedSlots = useMemo(
    () => buildSeedSlotsForCourse(contribEditCourseCode),
    [buildSeedSlotsForCourse, contribEditCourseCode]
  );

  const contribEditDupCheck = useDuplicateResourceCheck({
    enabled: Boolean(editingContribution),
    courseCode: contribEditCourseCode,
    teacherId: contribEditTeacherId,
    type: contribEditType,
    semesterName: contribEditSemester,
    title: contribEditTitle,
    excludeId: editingContribution?.uploadedResource?.id ?? null,
    seedSlots: contribEditSeedSlots,
    language,
  });

  const handleOpenEditContributionModal = (c: any) => {
    setEditingContribution(c);
    setContribEditTitle(c.uploadedResource?.title || "");
    setContribEditCourseCode(c.uploadedResource?.course?.code || "");
    setContribEditTeacherId(c.uploadedResource?.teacher?.id ? String(c.uploadedResource.teacher.id) : "0");
    setContribEditDept(c.uploadedResource?.department || c.uploadedResource?.course?.department || "CSE");
    setContribEditType(c.uploadedResource?.type || "NOTE");
    setContribEditSemester(c.uploadedResource?.semesterName || "");
    setContribEditFeedback(c.adminFeedback || "Verified and approved by academic admin! 2 reward courses unlocked.");
  };

  const handleSaveAndApproveContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContribution) return;

    if (contribEditTitle.trim().length < 5 || contribEditTitle.trim().length > 80) {
      toast.error("Material title must be between 5 and 80 characters.");
      return;
    }

    const liveDup = await contribEditDupCheck.checkNow();
    if (liveDup?.duplicate) {
      return;
    }

    const targetId = editingContribution.id;
    const actionKey = `contribution-${targetId}`;
    if (processingQueueKeysRef.current[actionKey]) return;

    setSavingContributionEdit(true);
    setQueueKeyBusy(actionKey, true);
    try {
      const updated = await api.admin.approveContribution(targetId, {
        title: contribEditTitle.trim(),
        teacherId: contribEditTeacherId === "0" || !contribEditTeacherId ? null : Number(contribEditTeacherId),
        resourceType: contribEditType,
        semesterName: contribEditSemester.trim(),
        courseCode: contribEditCourseCode.trim(),
        department: contribEditDept.trim().toUpperCase(),
        feedback: contribEditFeedback.trim(),
      });

      const resourceId = updated?.uploadedResource?.id ?? editingContribution.uploadedResource?.id;
      setContributions((prev) =>
        prev.map((c) => (c.id === targetId ? (updated ?? { ...c, status: "APPROVED" }) : c))
      );
      if (updated?.uploadedResource?.id) {
        setResources((prev) =>
          prev.some((r) => r.id === updated.uploadedResource.id)
            ? prev.map((r) => (r.id === updated.uploadedResource.id ? updated.uploadedResource : r))
            : [updated.uploadedResource, ...prev]
        );
      }
      setStats((prev: any) =>
        prev
          ? {
              ...prev,
              pendingContributions: Math.max(0, (prev.pendingContributions || 0) - 1),
              totalResources: (prev.totalResources || 0) + 1,
            }
          : prev
      );
      markSelfQueueMutation();
      clearClientApiCache();
      invalidateDuplicateSlotCache(contribEditCourseCode.trim());
      notifyDataChanged("contribution", "approved", targetId);
      notifyDataChanged("subscription", "unlocked", targetId);
      notifyDataChanged("resource", "approved", resourceId);
      if (contribEditCourseCode.trim()) {
        notifyDataChanged("course", "updated", contribEditCourseCode.trim());
      }
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      toast.success("Contribution updated, saved to database, and approved!");
      setEditingContribution(null);
      void refreshVerificationQueues({ includeResources: true });
    } catch (err: any) {
      toast.error(err.message || "Failed to update and approve contribution");
    } finally {
      setSavingContributionEdit(false);
      setQueueKeyBusy(actionKey, false);
    }
  };

  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<any | null>(null);
  const [teacherFormName, setTeacherFormName] = useState("");
  const [teacherFormInitial, setTeacherFormInitial] = useState("");
  const [teacherFormDesignation, setTeacherFormDesignation] = useState("");
  const [teacherFormRoom, setTeacherFormRoom] = useState("");
  const [teacherFormEmail, setTeacherFormEmail] = useState("");
  const [teacherFormPhone, setTeacherFormPhone] = useState("");
  const [teacherFormImage, setTeacherFormImage] = useState("");
  const [teacherFormYoutubeUrl, setTeacherFormYoutubeUrl] = useState("");
  const [teacherFormCategory, setTeacherFormCategory] = useState("FULL_TIME_FACULTY");
  const [teacherFormDept, setTeacherFormDept] = useState("CSE");
  const [teacherFormCustomDept, setTeacherFormCustomDept] = useState("");
  const [teacherFormIsCustomDept, setTeacherFormIsCustomDept] = useState(false);
  const [savingTeacher, setSavingTeacher] = useState(false);
  const [uploadingTeacherImage, setUploadingTeacherImage] = useState(false);

  // Activity & Audit Logs State (Dynamic Rolling Retention)
  const [activityLogsTotalCount, setActivityLogsTotalCount] = useState<number>(0);

  // User Accounts & RBAC State
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffStudentId, setStaffStudentId] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState("ROLE_STUDENT");
  const [savingStaff, setSavingStaff] = useState(false);

  // Edit User Modal & Actions
  const [showEditStaffModal, setShowEditStaffModal] = useState(false);
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null);
  const [editStaffName, setEditStaffName] = useState("");
  const [editStaffEmail, setEditStaffEmail] = useState("");
  const [editStaffStudentId, setEditStaffStudentId] = useState("");
  const [editStaffRole, setEditStaffRole] = useState("ROLE_STUDENT");
  const [editStaffPhone, setEditStaffPhone] = useState("");
  const [editStaffAddress, setEditStaffAddress] = useState("");
  const [updatingStaff, setUpdatingStaff] = useState(false);
  const [togglingStaffId, setTogglingStaffId] = useState<number | null>(null);

  // User Accounts Search & Filtering
  const [userSearch, setUserSearch] = useState("");
  const [userRoleCategory, setUserRoleCategory] = useState<"ALL" | "STUDENTS" | "STAFF">("ALL");
  const [userSpecificRole, setUserSpecificRole] = useState("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");

  // Gift Course to Student State (Super Admin Only)
  const [showGiftCourseModal, setShowGiftCourseModal] = useState(false);
  const [giftTargetStudent, setGiftTargetStudent] = useState<any | null>(null);
  const [giftCourseCode, setGiftCourseCode] = useState("");
  const [giftTeacherId, setGiftTeacherId] = useState<number | "">("");
  const [giftValidityMonths, setGiftValidityMonths] = useState<number | null>(4);
  const [giftNote, setGiftNote] = useState("");
  const [giftingCourse, setGiftingCourse] = useState(false);
  const [studentUnlockedCourses, setStudentUnlockedCourses] = useState<any[]>([]);
  const [loadingStudentUnlocks, setLoadingStudentUnlocks] = useState(false);
  const [revokingUnlockKey, setRevokingUnlockKey] = useState<string | number | null>(null);

  // Student Wallet & Credit Ledger Modal State (Read-Only)
  const [showStudentWalletModal, setShowStudentWalletModal] = useState(false);
  const [selectedWalletStudent, setSelectedWalletStudent] = useState<any | null>(null);
  const [studentWalletData, setStudentWalletData] = useState<any | null>(null);
  const [loadingStudentWallet, setLoadingStudentWallet] = useState(false);

  const handleOpenStudentWallet = async (student: any) => {
    setSelectedWalletStudent(student);
    setShowStudentWalletModal(true);
    setLoadingStudentWallet(true);
    setStudentWalletData(null);
    try {
      const data = await api.admin.getStudentWallet(student.id);
      setStudentWalletData(data);
    } catch (err: any) {
      toast.error(err.message || "Failed to load student wallet ledger");
    } finally {
      setLoadingStudentWallet(false);
    }
  };

  // Universal Delete Confirmation & Success Modal Suite
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    itemType?: string;
    itemName: string;
    warningText?: string;
    confirmButtonText?: string;
    onConfirm: () => Promise<void> | void;
  }>({
    isOpen: false,
    title: "",
    itemType: "",
    itemName: "",
    warningText: "",
    confirmButtonText: "Permanently Delete",
    onConfirm: () => {},
  });
  const [isProcessingDelete, setIsProcessingDelete] = useState(false);

  const [deleteSuccessModal, setDeleteSuccessModal] = useState<{
    isOpen: boolean;
    title: string;
    itemName?: string;
    message: string;
  }>({
    isOpen: false,
    title: "Deleted Successfully!",
    itemName: "",
    message: "",
  });

  const openDeleteConfirm = (config: {
    title: string;
    itemType?: string;
    itemName: string;
    warningText?: string;
    confirmButtonText?: string;
    onConfirm: () => Promise<void> | void;
  }) => {
    setDeleteConfirmModal({
      isOpen: true,
      title: config.title,
      itemType: config.itemType,
      itemName: config.itemName,
      warningText: config.warningText,
      confirmButtonText: config.confirmButtonText || "Permanently Delete",
      onConfirm: config.onConfirm,
    });
  };

  const showDeleteSuccess = (title: string, message: string, itemName?: string) => {
    setDeleteSuccessModal({
      isOpen: true,
      title,
      message,
      itemName,
    });
  };

  const handleExecuteDeleteConfirm = async () => {
    if (!deleteConfirmModal.onConfirm) return;
    setIsProcessingDelete(true);
    try {
      await deleteConfirmModal.onConfirm();
      notifyDataChanged("all", "deleted", deleteConfirmModal.itemName);
      setDeleteConfirmModal((prev) => ({ ...prev, isOpen: false }));
    } catch (err: any) {
      // Handled in individual onConfirm
    } finally {
      setIsProcessingDelete(false);
    }
  };

  const userRoleUpper = (user?.role || "").toUpperCase();
  const isAdmin =
    userRoleUpper === "ROLE_ADMIN" ||
    userRoleUpper === "ROLE_SUPER_ADMIN" ||
    userRoleUpper === "ROLE_MANAGER" ||
    userRoleUpper === "ADMIN" ||
    userRoleUpper === "SUPER_ADMIN" ||
    userRoleUpper === "MANAGER";
  const isSuperAdmin = userRoleUpper === "ROLE_SUPER_ADMIN" || userRoleUpper === "SUPER_ADMIN";

  const defaultAdminSettings = {
    emailNotificationsEnabled: true,
    smtpConfigured: false,
    provider: "SMTP",
    smtpSender: "Not Configured",
    senderEmail: "",
    senderName: "NoteLagbe • Southeast University",
    smtpHost: "smtp.gmail.com:587 (TLS)",
    rawSmtpHost: "smtp.gmail.com",
    smtpPort: 587,
    webhookUrl: "",
    hasSecret: false,
    secretPreview: "",
    credentialSource: "NOT_CONFIGURED",
    statusMessage: "Default",
  };

  const loadTabGroup = useCallback(
    async (groupKey: string, force = false): Promise<void> => {
      if (!isAdmin) return;
      if (!force && loadedAdminTabsRef.current.has(groupKey)) return;
      const existing = inFlightTabLoadsRef.current.get(groupKey);
      if (existing) return existing;

      const task = (async () => {
        let loadedOk = true;
        try {
          if (groupKey === "courses") {
            const [cList, deptList] = await Promise.all([
              api.courses.getAll().catch(() => null),
              api.admin.getDepartments().catch(() => null),
            ]);
            if (Array.isArray(deptList)) {
              setDbDepartments(deptList);
            }
            if (Array.isArray(cList)) {
              const sortedCourses = mergeCoursesWithCatalog(cList);
              setCourses(sortedCourses);
              setResCourseCode((prev) => prev || sortedCourses[0]?.code);
            } else {
              loadedOk = false;
            }
          } else if (groupKey === "departments") {
            const [deptList, syncStat] = await Promise.all([
              api.admin.getDepartments().catch(() => null),
              api.admin.getSeuSyncStatus().catch(() => null),
            ]);
            if (Array.isArray(deptList)) {
              setDbDepartments(deptList);
            } else {
              loadedOk = false;
            }
            if (syncStat && typeof syncStat === "object") {
              setSeuSyncStatus(syncStat);
            }
          } else if (groupKey === "teachers") {
            const tList = await api.teachers.getAll().catch(() => null);
            if (Array.isArray(tList) && tList.length > 0) {
              setTeachers(tList);
            } else {
              loadedOk = false;
            }
          } else if (groupKey === "resources") {
            const rData = await api.admin.getResources().catch(() => null);
            if (Array.isArray(rData)) {
              setResources(rData);
            } else {
              loadedOk = false;
            }
          } else if (groupKey === "payments") {
            if (!isSuperAdmin) return;
            const [pData, subs, camps] = await Promise.all([
              api.admin.getPayments().catch(() => null),
              api.admin.getSubscriptions().catch(() => null),
              api.admin.getPricingCampaigns().catch(() => null),
            ]);
            if (Array.isArray(pData)) setPayments(pData);
            else loadedOk = false;
            if (Array.isArray(subs)) setAllSubscriptions(subs);
            if (Array.isArray(camps)) setPricingCampaigns(camps);
          } else if (groupKey === "contributions") {
            const [cData, retData] = await Promise.all([
              api.admin.getContributions().catch(() => null),
              api.admin.getContributionRetention().catch(() => null),
            ]);
            if (Array.isArray(cData)) {
              setContributions(cData);
            } else {
              loadedOk = false;
            }
            if (retData && retData.policy) {
              setContributionRetention(retData);
            }
          } else if (groupKey === "waivers") {
            if (!isSuperAdmin) return;
            const wData = await api.admin.getWaivers().catch(() => null);
            if (Array.isArray(wData)) setWaivers(wData);
            else loadedOk = false;
          } else if (groupKey === "reviews") {
            const revData = await api.admin.getReviews().catch(() => null);
            if (Array.isArray(revData)) setAdminReviews(revData);
            else loadedOk = false;
          } else if (groupKey === "notices") {
            const noticeData = await api.admin.getNotices().catch(() => null);
            if (Array.isArray(noticeData)) setNotices(noticeData);
            else loadedOk = false;
          } else if (groupKey === "chat") {
            const [chatMsgs, pinnedChat, chatActiveData, chatRetentionData] = await Promise.all([
              api.chat.getMessages().catch(() => null),
              api.chat.getPinned().catch(() => undefined),
              api.chat.getActiveCount().catch(() => null),
              api.admin.getChatRetention().catch(() => null),
            ]);
            if (Array.isArray(chatMsgs)) setChatMessages(chatMsgs);
            else loadedOk = false;
            if (pinnedChat !== undefined) setPinnedChatMessage(pinnedChat);
            if (chatActiveData) setActiveChatUsersCount(chatActiveData?.activeCount ?? 0);
            if (chatRetentionData) {
              setChatRetention(chatRetentionData);
              setSelectedChatRetentionDays(chatRetentionData.retentionDays ?? 30);
            }
          } else if (groupKey === "staff") {
            const staffData = await api.admin.getStaff().catch(() => null);
            if (Array.isArray(staffData)) {
              const visibleStaffList = isSuperAdmin
                ? staffData
                : staffData.filter((u: any) => u.role === "ROLE_STUDENT");
              setStaffList(visibleStaffList);
            } else {
              loadedOk = false;
            }
          } else if (groupKey === "settings") {
            if (isSuperAdmin) {
              const settingsData = await api.admin.getSettings().catch(() => defaultAdminSettings);
              if (settingsData && typeof settingsData.emailNotificationsEnabled === "boolean") {
                setEmailNotificationsEnabled(settingsData.emailNotificationsEnabled);
                if (typeof settingsData.smtpConfigured === "boolean") {
                  setSmtpConfigured(settingsData.smtpConfigured);
                }
              }
            }
          } else if (groupKey === "sectionGroups") {
            const res = await fetch("/api/section-groups").catch(() => null);
            if (res && res.ok) {
              const data = await res.json();
              if (data && Array.isArray(data.groups)) {
                setSectionGroupsCount(data.groups.length);
              }
            } else {
              loadedOk = false;
            }
          }

          if (loadedOk) {
            loadedAdminTabsRef.current.add(groupKey);
            setLoadedAdminTabs((prev) => (prev[groupKey] ? prev : { ...prev, [groupKey]: true }));
          }
        } finally {
          inFlightTabLoadsRef.current.delete(groupKey);
        }
      })();

      inFlightTabLoadsRef.current.set(groupKey, task);
      return task;
    },
    [isAdmin, isSuperAdmin]
  );

  const ensureAdminTabLoaded = useCallback(
    async (tab: string, force = false) => {
      if (!isAdmin) return;
      const tasks: Promise<void>[] = [];
      if (tab === "departments") {
        tasks.push(loadTabGroup("departments", force));
        tasks.push(loadTabGroup("courses", force));
        tasks.push(loadTabGroup("teachers", force));
      } else if (tab === "courses") {
        tasks.push(loadTabGroup("courses", force));
        tasks.push(loadTabGroup("teachers", force));
      } else if (tab === "teachers") {
        tasks.push(loadTabGroup("teachers", force));
      } else if (tab === "resources") {
        tasks.push(loadTabGroup("resources", force));
        tasks.push(loadTabGroup("courses", force));
        tasks.push(loadTabGroup("teachers", force));
      } else if (tab === "payments") {
        tasks.push(loadTabGroup("payments", force));
      } else if (tab === "contributions") {
        tasks.push(loadTabGroup("contributions", force));
        tasks.push(loadTabGroup("courses", force));
        tasks.push(loadTabGroup("teachers", force));
      } else if (tab === "waivers") {
        tasks.push(loadTabGroup("waivers", force));
      } else if (tab === "reviews") {
        tasks.push(loadTabGroup("reviews", force));
      } else if (tab === "notices") {
        tasks.push(loadTabGroup("notices", force));
      } else if (tab === "chat") {
        tasks.push(loadTabGroup("chat", force));
      } else if (tab === "staff") {
        tasks.push(loadTabGroup("staff", force));
        tasks.push(loadTabGroup("courses", force));
      } else if (tab === "settings") {
        tasks.push(loadTabGroup("settings", force));
      } else if (tab === "sectionGroups") {
        tasks.push(loadTabGroup("sectionGroups", force));
      }
      await Promise.all(tasks);
    },
    [isAdmin, loadTabGroup]
  );

  const loadAllAdminData = async (isInitial = false) => {
    if (!isInitial && isLoadingAdminRef.current) {
      pendingFullReloadRef.current = true;
      return;
    }
    isLoadingAdminRef.current = true;
    if (isInitial) {
      setLoading(true);
    }

    try {
      if (isInitial) {
        // Single BFF call hydrates Overview KPIs, SMTP dot, recent 5 materials, and pending reviews in 1 round-trip
        const bundle = await api.admin.getOverviewBundle().catch(() => null);
        if (bundle) {
          if (bundle.stats) setStats(bundle.stats);
          if (bundle.settings && typeof bundle.settings.emailNotificationsEnabled === "boolean") {
            setEmailNotificationsEnabled(bundle.settings.emailNotificationsEnabled);
            if (typeof bundle.settings.smtpConfigured === "boolean") {
              setSmtpConfigured(bundle.settings.smtpConfigured);
            }
          }
          if (Array.isArray(bundle.recentResources)) {
            setResources(bundle.recentResources);
          }
          if (Array.isArray(bundle.pendingReviews)) {
            setAdminReviews(bundle.pendingReviews);
          }
          loadedAdminTabsRef.current.add("settings");
          setLoadedAdminTabs((prev) => ({ ...prev, settings: true }));
        } else {
          // Graceful fallback if single bundle wasn't reachable
          const [sData] = await Promise.all([
            api.admin.getStats().catch(() => null),
            loadTabGroup("resources", false),
            loadTabGroup("reviews", false),
            loadTabGroup("settings", false),
          ]);
          if (sData) setStats(sData);
        }
        setLoading(false);
        if (activeTab !== "overview") {
          await ensureAdminTabLoaded(activeTab, false);
        }
      } else {
        // On manual refresh or broad sync, refresh stats + currently active/opened tabs
        const [sData] = await Promise.all([
          api.admin.getStats().catch(() => null),
          ensureAdminTabLoaded(activeTab, true),
          ...Array.from(loadedAdminTabsRef.current)
            .filter((g) => g !== activeTab)
            .map((group) => loadTabGroup(group, true)),
        ]);
        if (sData) setStats(sData);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to load admin data");
    } finally {
      isLoadingAdminRef.current = false;
      setLoading(false);
      if (pendingFullReloadRef.current) {
        pendingFullReloadRef.current = false;
        void loadAllAdminData(false);
      }
    }
  };

  // Guard: if non-Super Admin somehow navigates to activityLogs tab, auto-fallback to overview
  useEffect(() => {
    if (!isSuperAdmin && activeTab === "activityLogs") {
      setActiveTab("overview");
      toast.error(
        language === "bn"
          ? "অ্যাক্সেস সংরক্ষিত: সিকিউরিটি ও অ্যাক্টিভিটি অডিট লগ শুধুমাত্র সুপার অ্যাডমিনের জন্য অনুমোদিত।"
          : "Access Denied: Security & Activity Logs are strictly restricted to Super Administrators."
      );
    }
  }, [isSuperAdmin, activeTab, language]);


  // Data Loading (initial boot) + On-Demand Tab Hydration
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void loadAllAdminData(true);
    });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin || activeTab === "overview") return;
    const isLiveQueueTab =
      activeTab === "resources" ||
      activeTab === "contributions" ||
      activeTab === "payments" ||
      activeTab === "waivers" ||
      activeTab === "reviews";
    void ensureAdminTabLoaded(activeTab, isLiveQueueTab);
    if (isLiveQueueTab) {
      api.admin.getStats().then((sData) => {
        if (sData) setStats(sData);
      }).catch(() => {});
    }
  }, [isAdmin, activeTab, ensureAdminTabLoaded]);

  // Restrict payments and waivers tabs strictly to Super Admin
  useEffect(() => {
    if (isSuperAdmin || (activeTab !== "payments" && activeTab !== "waivers")) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setActiveTab("overview");
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, activeTab]);

  const QUEUE_SYNC_ENTITIES = useMemo(
    () => new Set(["review", "payment", "waiver", "contribution", "subscription"]),
    []
  );

  const refreshVerificationQueues = useCallback(
    async (opts?: { includeResources?: boolean; includeSubscribers?: boolean; forceContributions?: boolean }) => {
      const includeResources = Boolean(opts?.includeResources);
      const includeSubscribers = Boolean(opts?.includeSubscribers) && isSuperAdmin;
      const forceContributions = Boolean(opts?.forceContributions);

      if (isRefreshingQueuesRef.current) {
        const prev = pendingQueueRefreshOptsRef.current;
        pendingQueueRefreshOptsRef.current = {
          includeResources: Boolean(prev?.includeResources || includeResources),
          includeSubscribers: Boolean(prev?.includeSubscribers || includeSubscribers),
          forceContributions: Boolean(prev?.forceContributions || forceContributions),
        };
        return;
      }

      isRefreshingQueuesRef.current = true;
      try {
        const shouldRefreshPayments = isSuperAdmin && (activeTab === "payments" || loadedAdminTabsRef.current.has("payments"));
        const shouldRefreshContribs = forceContributions || activeTab === "contributions" || loadedAdminTabsRef.current.has("contributions");
        const shouldRefreshWaivers = isSuperAdmin && (activeTab === "waivers" || loadedAdminTabsRef.current.has("waivers"));
        const [statsRes, pData, cData, wData, revData, resData, subData, campData] = await Promise.all([
          api.admin.getStats().catch(() => null),
          shouldRefreshPayments ? api.admin.getPayments().catch(() => null) : Promise.resolve(null),
          shouldRefreshContribs ? api.admin.getContributions().catch(() => null) : Promise.resolve(null),
          shouldRefreshWaivers ? api.admin.getWaivers().catch(() => null) : Promise.resolve(null),
          api.admin.getReviews().catch(() => null),
          includeResources ? api.admin.getResources().catch(() => null) : Promise.resolve(null),
          includeSubscribers && shouldRefreshPayments ? api.admin.getSubscriptions().catch(() => null) : Promise.resolve(null),
          shouldRefreshPayments ? api.admin.getPricingCampaigns().catch(() => null) : Promise.resolve(null),
        ]);

        if (statsRes) setStats(statsRes);
        if (Array.isArray(pData)) setPayments(pData);
        if (Array.isArray(cData)) {
          setContributions(cData);
          loadedAdminTabsRef.current.add("contributions");
          setLoadedAdminTabs((prev) => (prev.contributions ? prev : { ...prev, contributions: true }));
        }
        if (Array.isArray(wData)) setWaivers(wData);
        if (Array.isArray(revData)) setAdminReviews(revData);
        if (Array.isArray(resData)) setResources(resData);
        if (Array.isArray(subData)) setAllSubscriptions(subData);
        if (Array.isArray(campData)) setPricingCampaigns(campData);
      } finally {
        isRefreshingQueuesRef.current = false;
        const queued = pendingQueueRefreshOptsRef.current;
        pendingQueueRefreshOptsRef.current = null;
        if (queued) {
          void refreshVerificationQueues(queued);
        }
      }
    },
    [isSuperAdmin, activeTab]
  );

  // Revalidate queues/stats automatically when returning to Admin tab after sleep or background work (15s cooldown)
  useEffect(() => {
    if (!isAdmin || typeof window === "undefined") return;
    const handleWakeSync = () => {
      if (document.hidden) return;
      const now = Date.now();
      if (now - adminMountedAtRef.current < 4000 || now - lastVisibilitySyncAtRef.current < 15000) {
        return;
      }
      lastVisibilitySyncAtRef.current = now;
      void refreshVerificationQueues({
        forceContributions: activeTab === "contributions" || loadedAdminTabsRef.current.has("contributions"),
      });
    };
    window.addEventListener("focus", handleWakeSync);
    document.addEventListener("visibilitychange", handleWakeSync);
    return () => {
      window.removeEventListener("focus", handleWakeSync);
      document.removeEventListener("visibilitychange", handleWakeSync);
    };
  }, [isAdmin, activeTab, refreshVerificationQueues]);

  useEffect(() => {
    return () => {
      if (queueSyncTimerRef.current) {
        clearTimeout(queueSyncTimerRef.current);
      }
    };
  }, []);

  // Enterprise Live Sync: Coalesced refresh so backend SSE bursts never trigger redundant 18-request storms
  useDataSync((payload) => {
    if (!isAdmin || !payload) return;
    if (payload.action === "admin_broadcast") return;

    if (payload.action === "connected") {
      // On SSE reconnection after sleep/cold boot, pull missed queue updates immediately
      if (Date.now() - adminMountedAtRef.current > 4000) {
        if (queueSyncTimerRef.current) clearTimeout(queueSyncTimerRef.current);
        queueSyncTimerRef.current = setTimeout(() => {
          void refreshVerificationQueues({
            forceContributions: activeTab === "contributions" || loadedAdminTabsRef.current.has("contributions"),
          });
        }, 250);
      }
      return;
    }

    const entity = payload.entity || "all";
    const isQueueEvent = QUEUE_SYNC_ENTITIES.has(entity);

    // Ignore SSE echoes triggered by our own local moderation action, EXCEPT always process new external student submissions
    const isNewSubmissionCreated = entity === "contribution" && payload.action === "created";
    if (isQueueEvent && !isNewSubmissionCreated && Date.now() - lastSelfQueueMutationAtRef.current < 1500) {
      return;
    }

    if (isSuperAdmin && entity === "security_alert") {
      toast.error("🚨 Security Alert: High-frequency traffic spike or brute-force hit detected!");
    }

    if (entity === "activity_log" || payload.action === "view_count") {
      // Activity log events and view counters never require reloading admin queues
      return;
    }

    if (entity === "course_unlock") {
      if (Date.now() - lastSelfQueueMutationAtRef.current < 2000) {
        return;
      }
      if (showGiftCourseModal && giftTargetStudent?.id) {
        void fetchStudentUnlockedCourses(giftTargetStudent.id);
      }
      return;
    }

    if (isQueueEvent || entity === "focus") {
      const needResources = entity === "contribution" || entity === "focus";
      const needSubscribers = isSuperAdmin && (entity === "payment" || entity === "waiver" || entity === "subscription" || entity === "focus");
      if (queueSyncTimerRef.current) clearTimeout(queueSyncTimerRef.current);
      queueSyncTimerRef.current = setTimeout(() => {
        void refreshVerificationQueues({
          includeResources: needResources,
          includeSubscribers: needSubscribers,
          forceContributions: entity === "contribution",
        });
      }, isNewSubmissionCreated ? 100 : 300);
      return;
    }

    if (queueSyncTimerRef.current) clearTimeout(queueSyncTimerRef.current);
    queueSyncTimerRef.current = setTimeout(() => {
      void loadAllAdminData(false);
    }, 350);
  });

  // Reset pagination on filter changes (defined before any returns)
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setResourcePage(1);
    });
    return () => {
      active = false;
    };
  }, [resourceSearch, resourceTypeFilter, departmentFilter, facultyFilterForMaterials]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setCoursePage(1);
    });
    return () => {
      active = false;
    };
  }, [courseSearch, courseDeptFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setTeacherPage(1);
    });
    return () => {
      active = false;
    };
  }, [teacherSearch, teacherDeptFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setReviewPage(1);
    });
    return () => {
      active = false;
    };
  }, [reviewStatusFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setNoticePage(1);
    });
    return () => {
      active = false;
    };
  }, [noticeSearch, noticeTypeFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setStaffPage(1);
    });
    return () => {
      active = false;
    };
  }, [userSearch, userRoleCategory, userSpecificRole, userStatusFilter]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setPaymentPage(1);
    });
    return () => {
      active = false;
    };
  }, [paymentStatusFilter, paymentSearch]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setContributionPage(1);
    });
    return () => {
      active = false;
    };
  }, [contributionStatusFilter, contributionSearch]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) setWaiverPage(1);
    });
    return () => {
      active = false;
    };
  }, [waiverStatusFilter, waiverSearch]);

  // ---------------- Resource CRUD ----------------
  const filteredModalCourses = useMemo(() => {
    if (resDeptFilter === "ALL") return courses;
    return courses.filter(
      (c) => (c.department || "CSE").trim().toUpperCase() === resDeptFilter.trim().toUpperCase()
    );
  }, [courses, resDeptFilter]);

  const filteredModalTeachers = useMemo(() => {
    if (resDeptFilter === "ALL") return teachers;
    return teachers.filter(
      (t) => (t.department || "CSE").trim().toUpperCase() === resDeptFilter.trim().toUpperCase()
    );
  }, [teachers, resDeptFilter]);

  // Map each teacher to the set of courses they conduct (from resources and curriculum)
  const teacherCourseCountMap = useMemo(() => {
    const map = new Map<number, Set<string>>();
    resources.forEach((r) => {
      if (r.teacher?.id && r.course?.code) {
        const tid = Number(r.teacher.id);
        if (!map.has(tid)) map.set(tid, new Set());
        map.get(tid)!.add(r.course.code.toUpperCase());
      }
    });
    courses.forEach((c) => {
      (c.teachers || []).forEach((t: any) => {
        if (t?.id) {
          const tid = Number(t.id);
          if (!map.has(tid)) map.set(tid, new Set());
          map.get(tid)!.add(c.code.toUpperCase());
        }
      });
    });
    return map;
  }, [resources, courses]);

  // Teachers filtered by department and sorted by courses conducted
  const eligibleVideoTeachers = useMemo(() => {
    let list = teachers;
    if (courseVideoDeptFilter !== "ALL") {
      list = list.filter((t) => (t.department || "CSE").trim().toUpperCase() === courseVideoDeptFilter.toUpperCase());
    }
    if (courseVideoOnlyActive) {
      list = list.filter((t) => (teacherCourseCountMap.get(Number(t.id))?.size || 0) > 0);
    }
    // Teachers with conducted courses first, then alphabetical
    return [...list].sort((a, b) => {
      const countA = teacherCourseCountMap.get(Number(a.id))?.size || 0;
      const countB = teacherCourseCountMap.get(Number(b.id))?.size || 0;
      if (countA !== countB) return countB - countA;
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [teachers, courseVideoDeptFilter, courseVideoOnlyActive, teacherCourseCountMap]);

  const eligibleVideoTeacherOptions = useMemo(() => {
    return eligibleVideoTeachers.map((t) => {
      const cCount = teacherCourseCountMap.get(Number(t.id))?.size || 0;
      return {
        ...t,
        name: `${t.name}${cCount > 0 ? ` (${cCount} Course${cCount > 1 ? "s" : ""})` : ""}`,
      };
    });
  }, [eligibleVideoTeachers, teacherCourseCountMap]);

  const smartModalUploadMeta = useMemo(() => {
    const currentSemester = resSemester?.trim() || getCurrentAcademicSemester();
    const isQuizOrCt = resType === "QUIZ_CT" || resType === "LAB_QUIZ";
    const currentSemKey = (currentSemester || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    let existingQuizCount = 0;
    if (isQuizOrCt && resCourseCode) {
      const targetCode = resCourseCode.toUpperCase();
      for (const r of resources) {
        if (
          r.course?.code?.toUpperCase() === targetCode &&
          (r.type === resType || (resType === "QUIZ_CT" && r.type === "QUESTION_COURSE_IN")) &&
          (r.semesterName || "").toLowerCase().replace(/[^a-z0-9]/g, "") === currentSemKey
        ) {
          existingQuizCount++;
        }
      }
    }
    const nextQuizIndex = isQuizOrCt ? existingQuizCount + 1 : undefined;
    const smartBaseTitle = buildConciseAcademicTitle(resCourseCode, resType, resSemester, undefined, nextQuizIndex);
    const smartFileName = `${resCourseCode ? resCourseCode + "_" : ""}${currentSemester.replace(/\s+/g, "_")}_${resType}${nextQuizIndex ? `_Q${nextQuizIndex}` : ""}`;
    return { smartBaseTitle, smartFileName };
  }, [resources, resCourseCode, resType, resSemester]);

  const handleMaterialFileUpload = async (file: File) => {
    if (!file) return;

    // No file size limit for Admin
    setUploadingResFile(true);
    try {
      const res = await api.admin.uploadMaterialFile(file);
      setResFileUrl(res.url);
      setResFileName(res.fileName || file.name);
      setResFileSize(res.fileSize || `${(file.size / (1024 * 1024)).toFixed(1)} MB`);

      // Auto-suggest title if user hasn't typed one
      if (!resTitle.trim()) {
        const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
        setResTitle(cleanName);
      }

      toast.success("File uploaded successfully from device!");
    } catch (err: any) {
      toast.error(err.message || "Failed to upload file from device");
    } finally {
      setUploadingResFile(false);
    }
  };

  const closeResourceModal = () => {
    setShowResourceModal(false);
    setEditingResource(null);
    setResCourseCode("");
    setResTeacherId("");
    setResTitle("");
    setResType("NOTE");
    setResFileUrl("");
    setResFileName("");
    setResFileSize("");
    initialResCourseVideoRef.current = "";
    setResCourseVideoUrl("");
  };

  const openNewResourceModal = () => {
    void loadTabGroup("courses", false);
    void loadTabGroup("teachers", false);
    setEditingResource(null);
    const initialDept = departmentFilter !== "ALL" ? departmentFilter : "ALL";
    setResDeptFilter(initialDept);
    // Zero demo values! Completely clean slate
    setResCourseCode("");
    setResTeacherId("");
    setResTitle("");
    setResType("NOTE");
    setResFileUrl("");
    setResFileName("");
    setResFileSize("");
    setResSemester(getCurrentAcademicSemester());
    setResYear(new Date().getFullYear());
    initialResCourseVideoRef.current = "";
    setResCourseVideoUrl("");
    setShowResourceModal(true);
  };

  const openEditResourceModal = (r: any) => {
    setEditingResource(r);
    const dept = r.course?.department || "ALL";
    setResDeptFilter(dept);
    setResCourseCode(r.course?.code || "");
    setResTeacherId(r.teacher?.id || "");
    setResTitle(r.title || "");
    setResType(r.type || "NOTE");
    const effectiveFileUrl = r.fileUrl || (r.id ? `/api/resources/${r.id}/file` : "");
    setResFileUrl(effectiveFileUrl);
    const cleanFileName = effectiveFileUrl
      ? effectiveFileUrl.split("/").pop()?.split("?")[0] || `${r.title || "resource"}.pdf`
      : "Existing Document";
    setResFileName(cleanFileName);
    setResFileSize("");
    setResSemester(r.semesterName || "Fall 2026");
    setResYear(r.academicYear || 2026);
    const matchedCourse = courses.find((c) => c.code?.toUpperCase() === r.course?.code?.toUpperCase());
    const existingVideo = r.videoUrl || matchedCourse?.videoUrl || "";
    initialResCourseVideoRef.current = existingVideo;
    setResCourseVideoUrl(existingVideo);
    if (r.teacher?.id && r.course?.code) {
      api.teachers.getCourses(Number(r.teacher.id)).then((tchCourses: any[]) => {
        const found = tchCourses?.find(
          (tc: any) => (tc.course?.code || tc.code)?.toUpperCase() === r.course?.code?.toUpperCase()
        );
        if (found?.videoUrl) {
          initialResCourseVideoRef.current = found.videoUrl;
          setResCourseVideoUrl(found.videoUrl);
        }
      }).catch(() => {});
    }
    setShowResourceModal(true);
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingResource) return;

    const cleanTitle = resTitle.trim();
    const resolvedFileUrl = (resFileUrl.trim() || editingResource?.fileUrl || "").trim();

    if (!resCourseCode) {
      toast.error("Please select a target course for the material");
      return;
    }
    if (cleanTitle.length < 3 || cleanTitle.length > 150) {
      toast.error("Material title must be between 3 and 150 characters");
      return;
    }
    if (!resolvedFileUrl) {
      toast.error("Please upload a file or document from your device");
      return;
    }
    if (resolvedFileUrl.length > 1000) {
      toast.error("Uploaded file URL exceeds the 1000 character limit");
      return;
    }

    if (resourceDupCheck.isDuplicate) {
      toast.error("This material already exists for this course and semester.");
      return;
    }

    const payload: any = {
      title: cleanTitle,
      type: resType,
      fileUrl: resolvedFileUrl,
      previewUrl: resolvedFileUrl,
      courseCode: resCourseCode,
      teacherId: resTeacherId ? Number(resTeacherId) : null,
      semesterName: resSemester.trim(),
      academicYear: Number(resYear) || 2026,
    };

    const matchedCourse = courses.find((c) => c.code?.toUpperCase() === resCourseCode.toUpperCase());
    const matchedTeacher = teachers.find((t) => Number(t.id) === Number(resTeacherId));

    setSavingResource(true);
    try {
      let savedRecord: any;
      if (editingResource) {
        const targetId = editingResource.id;
        savedRecord = await api.admin.updateResource(targetId, payload);
        const mergedUpdated = {
          ...editingResource,
          ...payload,
          ...(savedRecord || {}),
          course: savedRecord?.course || matchedCourse || editingResource.course,
          teacher: savedRecord?.teacher !== undefined ? savedRecord.teacher : matchedTeacher || editingResource.teacher,
        };
        setResources((prev) => prev.map((r) => (r.id === targetId ? mergedUpdated : r)));
        invalidateDuplicateSlotCache(payload.courseCode);
        clearClientApiCache();
        notifyDataChanged("resource", "updated", targetId);
        toast.success("Resource updated and saved to database!");
      } else {
        savedRecord = await api.admin.createResource(payload);
        const persistedNew = {
          ...payload,
          ...(savedRecord || {}),
          course: savedRecord?.course || matchedCourse || { code: resCourseCode, name: resCourseCode },
          teacher: savedRecord?.teacher !== undefined ? savedRecord.teacher : matchedTeacher || null,
          status: savedRecord?.status || "APPROVED",
          createdAt: savedRecord?.createdAt || new Date().toISOString(),
        };
        setResources((prev) =>
          persistedNew.id && prev.some((r) => r.id === persistedNew.id)
            ? prev.map((r) => (r.id === persistedNew.id ? persistedNew : r))
            : [persistedNew, ...prev]
        );
        setStats((prev: any) =>
          prev
            ? {
                ...prev,
                totalResources: (prev.totalResources || 0) + 1,
              }
            : prev
        );
        invalidateDuplicateSlotCache(payload.courseCode);
        clearClientApiCache();
        notifyDataChanged("resource", "created", savedRecord?.id || payload.title);
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
        toast.success("New academic material saved to database!");
      }

      // Update course/faculty video ONLY if the video input was actually modified by admin
      const cleanVid = (resCourseVideoUrl || "").trim();
      const initialVid = (initialResCourseVideoRef.current || "").trim();
      if (resCourseCode && cleanVid !== initialVid) {
        setCourses((prev) =>
          prev.map((c) =>
            c.code?.toUpperCase() === resCourseCode.toUpperCase()
              ? { ...c, videoUrl: cleanVid ? cleanVid : null }
              : c
          )
        );
        const videoPromise = resTeacherId
          ? api.admin.updateTeacherCourseVideo(Number(resTeacherId), resCourseCode, cleanVid || null)
          : api.admin.updateCourse(resCourseCode, { videoUrl: cleanVid || "" });
        videoPromise.catch(() => {});
      }

      closeResourceModal();
    } catch (err: any) {
      toast.error(err.message || (editingResource ? "Failed to update resource in database" : "Failed to save material to database"));
    } finally {
      setSavingResource(false);
    }
  };

  const handleDeleteResource = (id: number) => {
    const targetResource = resources.find((r) => r.id === id);
    const resTitle = targetResource?.title || `Academic Resource #${id}`;
    openDeleteConfirm({
      title: "Delete Academic Resource",
      itemType: "Resource",
      itemName: resTitle,
      warningText: `Are you sure you want to permanently delete "${resTitle}"? The document link and associated record will be completely erased.`,
      confirmButtonText: "Delete Resource",
      onConfirm: async () => {
        try {
          await api.admin.deleteResource(id);
          clearClientApiCache();
          invalidateDuplicateSlotCache(targetResource?.course?.code);
          notifyDataChanged("resource", "deleted", id);
          notifyDataChanged("contribution", "deleted", id);
          setResources((prev) => prev.filter((r) => r.id !== id));
          setStats((prev: any) =>
            prev
              ? {
                  ...prev,
                  totalResources: Math.max(0, (prev.totalResources || 0) - 1),
                }
              : prev
          );
          toast.success("Resource deleted successfully");
          showDeleteSuccess(
            "Academic Resource Deleted!",
            `"${resTitle}" has been permanently removed from the learning archive.`,
            resTitle
          );
        } catch (err: any) {
          toast.error(err.message || "Failed to delete resource");
          throw err;
        }
      },
    });
  };

  // ---------------- Course CRUD ----------------
  const openNewCourseModal = () => {
    void loadTabGroup("teachers", false);
    setEditingCourse(null);
    setCourseFormCode("");
    setCourseFormTitle("");
    setCourseFormCredits(3.0);
    setCourseFormSemester(1);
    setCourseFormDept("CSE");
    setCourseFormCustomDept("");
    setCourseFormIsCustomDept(false);
    setCourseFormIsLab(false);
    setCourseFormPrereq("");
    setCourseFormDesc("");
    setCourseFormVideoUrl("");
    setCourseFormTeacherId("");
    setShowCourseModal(true);
  };

  const openEditCourseModal = (course: any) => {
    setEditingCourse(course);
    setCourseFormCode(course.code);
    setCourseFormTitle(course.title);
    setCourseFormCredits(course.credits || 3.0);
    setCourseFormSemester(course.semester || 1);
    const dept = (course.department || "CSE").toUpperCase();
    setCourseFormDept(dept);
    setCourseFormCustomDept("");
    setCourseFormIsCustomDept(false);
    setCourseFormIsLab(Boolean(course.lab || course.isLab));
    setCourseFormPrereq(course.prerequisite || "");
    setCourseFormDesc(course.description || "");
    setCourseFormVideoUrl(course.videoUrl || "");
    setShowCourseModal(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseFormTitle.trim()) {
      toast.error("Please enter the course title");
      return;
    }
    const finalDept = (courseFormIsCustomDept ? courseFormCustomDept : courseFormDept).trim().toUpperCase() || "CSE";
    setSavingCourse(true);
    try {
      if (editingCourse) {
        await api.admin.updateCourse(editingCourse.code, {
          title: courseFormTitle.trim(),
          credits: Number(courseFormCredits),
          semester: Number(courseFormSemester),
          department: finalDept,
          isLab: courseFormIsLab,
          prerequisite: courseFormPrereq.trim(),
          description: courseFormDesc.trim(),
          videoUrl: courseFormVideoUrl.trim() || "",
        });
        setCourses((prev) =>
          prev.map((c) =>
            c.code?.toUpperCase() === editingCourse.code?.toUpperCase()
              ? { ...c, videoUrl: courseFormVideoUrl.trim() || null }
              : c
          )
        );
        notifyDataChanged("course", "updated", editingCourse.code);
        toast.success(`Course ${editingCourse.code} updated successfully!`);
      } else {
        if (!courseFormCode.trim()) {
          toast.error("Please enter a course code (e.g. CSE325)");
          setSavingCourse(false);
          return;
        }
        await api.admin.createCourse({
          code: courseFormCode.trim().toUpperCase(),
          title: courseFormTitle.trim(),
          credits: Number(courseFormCredits),
          semester: Number(courseFormSemester),
          department: finalDept,
          isLab: courseFormIsLab,
          videoUrl: courseFormVideoUrl.trim() || "",
          teacherId: courseFormTeacherId ? Number(courseFormTeacherId) : null,
        });
        notifyDataChanged("course", "created", courseFormCode.trim().toUpperCase());
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
        toast.success(`Course ${courseFormCode.trim().toUpperCase()} created successfully!`);
      }
      setShowCourseModal(false);
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save course");
    } finally {
      setSavingCourse(false);
    }
  };

  // Faculty Course Video Lecture Management (Select Faculty -> Select Course -> Assign 1 video per course)
  // Senior Architecture: Instant in-memory synthesis from RAM (0ms) + 800ms race for live API refresh
  const loadTeacherCoursesForVideo = async (teacherId: number, targetCourseCode?: string) => {
    // 1. Instant Cache or In-Memory Synthesis (0ms)
    let initialList: any[] = [];
    if (globalTeacherCoursesCache.has(teacherId)) {
      initialList = globalTeacherCoursesCache.get(teacherId) || [];
    } else {
      const foundTeacher = teachers.find((t: any) => t.id === teacherId);
      const coursesTaught: string[] = Array.isArray(foundTeacher?.coursesTaught)
        ? foundTeacher.coursesTaught
        : [];
      const resourceCourseCodes = new Set<string>();
      for (const r of resources) {
        if ((r.teacher?.id === teacherId || r.teacherId === teacherId) && r.course?.code) {
          resourceCourseCodes.add(r.course.code.trim().toUpperCase());
        }
      }

      const seenCodes = new Set<string>();
      for (const cNameOrCode of coursesTaught) {
        const clean = String(cNameOrCode).trim().toLowerCase();
        const matchedCourse = courses.find((c: any) =>
          c.code?.toLowerCase() === clean ||
          c.title?.toLowerCase() === clean ||
          clean.includes(c.code?.toLowerCase())
        );
        if (matchedCourse && !seenCodes.has(matchedCourse.code.toUpperCase())) {
          seenCodes.add(matchedCourse.code.toUpperCase());
          initialList.push({
            course: matchedCourse,
            code: matchedCourse.code,
            title: matchedCourse.title,
            videoUrl: "", // Strictly empty unless explicitly assigned to this teacher!
          });
        }
      }

      for (const code of resourceCourseCodes) {
        if (!seenCodes.has(code)) {
          seenCodes.add(code);
          const matchedCourse = courses.find((c: any) => c.code?.toUpperCase() === code);
          if (matchedCourse) {
            initialList.push({
              course: matchedCourse,
              code: matchedCourse.code,
              title: matchedCourse.title,
              videoUrl: "", // Strictly empty unless explicitly assigned to this teacher!
            });
          }
        }
      }
    }

    if (initialList.length > 0) {
      setTeacherCoursesList(initialList);
    }

    // Only show spinner if memory has 0 courses for this teacher
    if (initialList.length === 0) {
      setLoadingTeacherCourses(true);
    }

    // Synchronously set selection if targetCourseCode was provided
    if (targetCourseCode) {
      const selected = initialList.find(
        (item: any) => (item.course?.code || item.code)?.toUpperCase() === targetCourseCode.toUpperCase()
      );
      if (selected) {
        setCourseVideoCode(selected.course?.code || selected.code || "");
        setCourseVideoUrl(selected.videoUrl || "");
      } else {
        setCourseVideoCode(targetCourseCode);
        setCourseVideoUrl("");
      }
    }

    // 2. Fast background revalidation with strict 800ms timeout
    try {
      const apiPromise = api.teachers.getCourses(teacherId);
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 800));
      const list = await Promise.race([apiPromise, timeoutPromise]);
      if (Array.isArray(list) && list.length > 0) {
        globalTeacherCoursesCache.set(teacherId, list);
        setTeacherCoursesList(list);

        if (targetCourseCode) {
          const selectedTc = list.find(
            (item: any) => (item.course?.code || item.code)?.toUpperCase() === targetCourseCode.toUpperCase()
          );
          if (selectedTc) {
            const cCode = selectedTc.course?.code || selectedTc.code || "";
            setCourseVideoCode(cCode);
            setCourseVideoUrl(selectedTc.videoUrl || "");
          }
        }
      }
    } catch {
      // Keep synthesized list
    } finally {
      setLoadingTeacherCourses(false);
    }
  };

  const closeCourseVideoModal = () => {
    setShowCourseVideoModal(false);
    setCourseVideoTeacherId("");
    setCourseVideoCode("");
    setCourseVideoUrl("");
    setTeacherCoursesList([]);
    setCourseVideoDeptFilter("ALL");
    setCourseVideoOnlyActive(false);
  };

  const openCourseVideoModal = (preselectedTeacherId?: number, preselectedCode?: string) => {
    // Zero demo values! Never auto-select random faculty or courses!
    const initialTeacherId: number | "" = preselectedTeacherId ? Number(preselectedTeacherId) : "";
    setCourseVideoTeacherId(initialTeacherId);
    setCourseVideoDeptFilter("ALL");
    setCourseVideoOnlyActive(false);
    setCourseVideoCode(preselectedCode || "");
    setCourseVideoUrl("");
    setTeacherCoursesList([]);
    setShowCourseVideoModal(true);

    if (initialTeacherId) {
      loadTeacherCoursesForVideo(Number(initialTeacherId), preselectedCode);
    }
  };

  const handleSelectTeacherForVideo = (teacherId: number | "") => {
    setCourseVideoTeacherId(teacherId);
    setCourseVideoCode("");
    setCourseVideoUrl("");
    if (teacherId) {
      loadTeacherCoursesForVideo(Number(teacherId));
    } else {
      setTeacherCoursesList([]);
    }
  };

  const handleSelectCourseForVideo = (code: string) => {
    setCourseVideoCode(code);
    const existingTc = teacherCoursesList.find(
      (item: any) => (item.course?.code || item.code)?.toUpperCase() === code.toUpperCase()
    );
    if (existingTc) {
      setCourseVideoUrl(existingTc.videoUrl || "");
    } else {
      setCourseVideoUrl("");
    }
  };

  const handleSaveCourseVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseVideoTeacherId) {
      toast.error("Please select a faculty member");
      return;
    }
    if (!courseVideoCode) {
      toast.error("Please select a course for this faculty member");
      return;
    }
    const cleanUrl = courseVideoUrl.trim();
    const teacherId = Number(courseVideoTeacherId);
    const code = courseVideoCode;
    const teacher = teachers.find((t) => Number(t.id) === teacherId);

    // ⚡ 1. Senior Engineer Optimistic UI: Update UI instantly in 0 milliseconds!
    setTeacherCoursesList((prev) =>
      prev.map((item) => {
        const itemCode = (item.course?.code || item.code || "").toUpperCase();
        if (itemCode === code.toUpperCase()) {
          return { ...item, videoUrl: cleanUrl || null };
        }
        return item;
      })
    );

    setCourses((prev) =>
      prev.map((c) =>
        c.code?.toUpperCase() === code.toUpperCase()
          ? { ...c, videoUrl: cleanUrl ? cleanUrl : null }
          : c
      )
    );

    notifyDataChanged("teacher_course", "updated", teacherId);
    notifyDataChanged("course", "updated", code);

    toast.success(
      cleanUrl
        ? `✓ Video lecture saved for ${teacher?.name || "faculty"} [${code}]!`
        : `✓ Video lecture removed from ${teacher?.name || "faculty"} [${code}]!`
    );

    // ⚡ 2. High-speed single-call background API sync (no sequential waiting!)
    setSavingCourseVideo(true);
    try {
      try {
        await api.admin.updateTeacherCourseVideo(teacherId, code, cleanUrl || null);
      } catch (err: any) {
        // Fallback to updateCourse only if primary endpoint failed
        const targetCourse = courses.find((c) => c.code?.toUpperCase() === code.toUpperCase());
        if (targetCourse) {
          await api.admin.updateCourse(targetCourse.code, {
            ...targetCourse,
            videoUrl: cleanUrl || "",
            teacherId: teacherId,
          });
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to persist to server. Please try again.");
    } finally {
      setSavingCourseVideo(false);
    }
  };

  const handleDeleteCourse = (code: string) => {
    const targetCourse = courses.find((c) => c.code === code);
    const courseDisplay = targetCourse ? `${targetCourse.code}: ${targetCourse.title}` : code;
    openDeleteConfirm({
      title: "Delete Academic Course",
      itemType: "Course",
      itemName: courseDisplay,
      warningText: `Are you sure you want to permanently delete course ${code}? All teacher assignments, materials links, and student enrollments will be permanently removed.`,
      confirmButtonText: "Delete Course",
      onConfirm: async () => {
        try {
          await api.admin.deleteCourse(code);
          notifyDataChanged("course", "deleted", code);
          toast.success(`Course ${code} deleted successfully`);
          showDeleteSuccess(
            "Course Deleted Successfully!",
            `Course "${courseDisplay}" and all associated teacher links have been removed.`,
            code
          );
          loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete course");
          throw err;
        }
      },
    });
  };

  // ---------------- Teacher CRUD ----------------
  const handleSyncCseFaculties = async () => {
    setSyncingCse(true);
    const toastId = toast.loading("Syncing CSE Faculty from official Southeast University website...");
    try {
      const res = await api.teachers.syncCse();
      toast.dismiss(toastId);
      toast.success(
        `CSE Faculty Sync Completed! Total: ${res.totalOfficialScraped} records (${res.updated} updated, ${res.added} added, ${res.unchanged} up-to-date).`,
        { duration: 5000 }
      );
      const freshTeachers = await api.teachers.getAll();
      setTeachers(freshTeachers || []);
      notifyDataChanged("teacher", "updated", "SYNC_CSE_ALL");
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error(err.message || "Failed to sync CSE faculty from official website");
    } finally {
      setSyncingCse(false);
    }
  };

  const openNewTeacherModal = () => {
    setEditingTeacher(null);
    setTeacherFormName("");
    setTeacherFormInitial("");
    setTeacherFormDesignation("Lecturer");
    setTeacherFormRoom("");
    setTeacherFormEmail("");
    setTeacherFormPhone("");
    setTeacherFormImage("");
    setTeacherFormYoutubeUrl("");
    setTeacherFormCategory("FULL_TIME_FACULTY");
    setTeacherFormDept("CSE");
    setTeacherFormCustomDept("");
    setTeacherFormIsCustomDept(false);
    setShowTeacherModal(true);
  };

  const openEditTeacherModal = (teacher: any) => {
    setEditingTeacher(teacher);
    setTeacherFormName(teacher.name || "");
    setTeacherFormInitial(teacher.initial || "");
    setTeacherFormDesignation(teacher.designation || "");
    setTeacherFormRoom(teacher.room || "");
    setTeacherFormEmail(teacher.email || "");
    setTeacherFormPhone(teacher.phone || "");
    setTeacherFormImage(teacher.image || "");
    setTeacherFormYoutubeUrl(teacher.youtubeUrl || "");
    setTeacherFormCategory(teacher.category || "FULL_TIME_FACULTY");
    setTeacherFormDept((teacher.department || "CSE").toUpperCase());
    setTeacherFormCustomDept("");
    setTeacherFormIsCustomDept(false);
    setShowTeacherModal(true);
  };

  const handleUploadTeacherImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPEG, PNG, WEBP, GIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image file size must be less than 5 MB.");
      return;
    }

    setUploadingTeacherImage(true);
    try {
      const res = await api.admin.uploadTeacherPhoto(file);
      setTeacherFormImage(res.url);
      toast.success("Faculty photo uploaded from device successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to upload faculty photo");
    } finally {
      setUploadingTeacherImage(false);
      e.target.value = "";
    }
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teacherFormName.trim()) {
      toast.error("Please enter the teacher's full name");
      return;
    }
    const finalDept = (teacherFormIsCustomDept ? teacherFormCustomDept : teacherFormDept).trim().toUpperCase() || "CSE";
    setSavingTeacher(true);
    try {
      const payload: any = {
        name: teacherFormName.trim(),
        initial: teacherFormInitial.trim().toUpperCase(),
        designation: teacherFormDesignation.trim(),
        room: teacherFormRoom.trim(),
        email: teacherFormEmail.trim(),
        phone: teacherFormPhone.trim(),
        image: teacherFormImage.trim(),
        youtubeUrl: teacherFormYoutubeUrl.trim() || null,
        category: teacherFormCategory,
        department: finalDept,
      };

      if (editingTeacher) {
        await api.admin.updateTeacher(editingTeacher.id, payload);
        notifyDataChanged("teacher", "updated", editingTeacher.id);
        toast.success(`Faculty profile for ${teacherFormName.trim()} updated successfully!`);
      } else {
        await api.admin.createTeacher(payload);
        notifyDataChanged("teacher", "created", teacherFormName.trim());
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        toast.success(`Faculty member ${teacherFormName.trim()} added successfully!`);
      }
      setShowTeacherModal(false);
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save faculty profile");
    } finally {
      setSavingTeacher(false);
    }
  };

  // ---------------- Department Management & Cascading ----------------
  const openAddDepartmentModal = () => {
    setEditingDeptCode(null);
    setDeptFormCode("");
    setDeptFormName("");
    setShowDeptManageModal(true);
  };

  const openEditDepartmentModal = (deptCode: string) => {
    const upper = deptCode.toUpperCase();
    const meta = DEFAULT_DEPARTMENT_META[upper];
    const currentName = dbDeptMap[upper]?.name || meta?.name || `${upper} Department`;
    setEditingDeptCode(upper);
    setDeptFormCode(upper);
    setDeptFormName(currentName);
    setShowDeptManageModal(true);
  };

  const handleRunSeuOfficialSync = async () => {
    setRunningSeuSync(true);
    try {
      const report = await api.admin.runSeuOfficialSync();
      invalidateDepartmentsCache();
      clearClientApiCache();
      await Promise.all([
        loadTabGroup("departments", true),
        loadTabGroup("courses", true),
        loadTabGroup("teachers", true),
      ]);
      notifyDataChanged("all", "updated", "seu-official-sync");

      const deptReport = report?.departments || {};
      const facReport = report?.faculty || {};
      const courseReport = report?.courses || {};
      const addedDepts = Number(deptReport.addedCount || 0);
      const addedFac = Number(facReport.added || 0);
      const updatedFac = Number(facReport.updated || 0);
      const removedFac = Number(facReport.removed || 0);
      const addedCurr = Number(courseReport.added || 0);

      toast.success(
        `SEU Official Sync complete: +${addedDepts} new dept(s), +${addedCurr} active-dept course(s), faculty +${addedFac}/~${updatedFac}/-${removedFac}.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to sync with SEU official website");
    } finally {
      setRunningSeuSync(false);
    }
  };

  const handleToggleDepartmentLive = async (deptCode: string, nextLive: boolean) => {
    const upper = deptCode.toUpperCase();
    setTogglingDeptCode(upper);
    try {
      const meta = DEFAULT_DEPARTMENT_META[upper];
      const existsInDb = Boolean(dbDeptMap[upper]);
      if (existsInDb) {
        await api.admin.updateDepartment(upper, { active: nextLive });
      } else {
        await api.admin.createDepartment({
          code: upper,
          name: meta?.name || `${upper} Department`,
          faculty: meta?.school || "Southeast University",
          active: nextLive,
        });
      }
      invalidateDepartmentsCache();
      await loadTabGroup("departments", true);
      notifyDataChanged("department", "updated", upper);
      toast.success(`Department ${upper} is now ${nextLive ? "Live" : "Coming Soon"}.`);
    } catch (err: any) {
      toast.error(err?.message || `Failed to update status for ${upper}`);
    } finally {
      setTogglingDeptCode(null);
    }
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = deptFormCode.trim().toUpperCase();
    const cleanName = deptFormName.trim();
    if (!cleanCode) {
      toast.error("Please enter a valid department code (e.g. ICT, SWE, BBA)");
      return;
    }

    setSavingDept(true);
    try {
      if (editingDeptCode) {
        const oldCode = editingDeptCode.toUpperCase();
        const existsInDb = Boolean(dbDeptMap[oldCode]);
        if (existsInDb) {
          await api.admin.updateDepartment(oldCode, {
            code: cleanCode,
            name: cleanName || DEFAULT_DEPARTMENT_META[cleanCode]?.name || `${cleanCode} Department`,
          });
        } else {
          await api.admin.createDepartment({
            code: cleanCode,
            name: cleanName || DEFAULT_DEPARTMENT_META[cleanCode]?.name || `${cleanCode} Department`,
            faculty: DEFAULT_DEPARTMENT_META[cleanCode]?.school || "Southeast University",
            active: true,
          });
        }

        if (oldCode !== cleanCode) {
          if (resDeptFilter.toUpperCase() === oldCode) setResDeptFilter(cleanCode);
          if (departmentFilter.toUpperCase() === oldCode) setDepartmentFilter(cleanCode);
          if (courseDeptFilter.toUpperCase() === oldCode) setCourseDeptFilter(cleanCode);
          if (teacherDeptFilter.toUpperCase() === oldCode) setTeacherDeptFilter(cleanCode);
          if (courseVideoDeptFilter.toUpperCase() === oldCode) setCourseVideoDeptFilter(cleanCode);
          toast.success(`Department code updated to "${cleanCode}" and cascaded across SQL records.`);
        } else {
          toast.success(`Department "${cleanCode}" updated in SQL database.`);
        }
      } else {
        if (dynamicDepartments.includes(cleanCode)) {
          toast.error(`Department "${cleanCode}" already exists in the system!`);
          setSavingDept(false);
          return;
        }
        await api.admin.createDepartment({
          code: cleanCode,
          name: cleanName || DEFAULT_DEPARTMENT_META[cleanCode]?.name || `${cleanCode} Department`,
          faculty: DEFAULT_DEPARTMENT_META[cleanCode]?.school || "Southeast University",
          active: true,
        });
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        toast.success(`Department "${cleanCode}" saved to database!`);
      }

      invalidateDepartmentsCache();
      setShowDeptManageModal(false);
      setShowAddDeptModal(false);
      setNewDeptInput("");
      notifyDataChanged("department", "updated", cleanCode);
      await loadTabGroup("departments", true);
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save department");
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = (deptCode: string) => {
    const upper = deptCode.toUpperCase();
    const deptFullName = dbDeptMap[upper]?.name || DEFAULT_DEPARTMENT_META[upper]?.name || `${upper} Department`;
    const coursesInDept = courses.filter((c) => c.department?.toUpperCase() === upper);
    const teachersInDept = teachers.filter((t) => t.department?.toUpperCase() === upper);
    const countWarning =
      coursesInDept.length > 0 || teachersInDept.length > 0
        ? ` Note: Department "${upper}" currently has ${coursesInDept.length} courses and ${teachersInDept.length} faculty members assigned.`
        : "";

    openDeleteConfirm({
      title: "Delete Academic Department",
      itemType: "Department",
      itemName: `${upper} — ${deptFullName}`,
      warningText: `Are you sure you want to delete "${upper}" from the SQL database?${countWarning}`,
      confirmButtonText: "Delete Department",
      onConfirm: async () => {
        await api.admin.deleteDepartment(upper);
        invalidateDepartmentsCache();
        await loadTabGroup("departments", true);

        if (resDeptFilter.toUpperCase() === upper) setResDeptFilter("ALL");
        if (departmentFilter.toUpperCase() === upper) setDepartmentFilter("ALL");
        if (courseDeptFilter.toUpperCase() === upper) setCourseDeptFilter("ALL");
        if (teacherDeptFilter.toUpperCase() === upper) setTeacherDeptFilter("ALL");
        if (courseVideoDeptFilter.toUpperCase() === upper) setCourseVideoDeptFilter("ALL");

        notifyDataChanged("department", "deleted", upper);
        toast.success(`Department "${upper}" removed from SQL database.`);
        showDeleteSuccess(
          "Department Deleted Successfully!",
          `Department "${upper}" has been permanently removed from the SQL registry.`,
          upper
        );
      },
    });
  };

  // ---------------- Quick Register Department Bridge ----------------
  const handleAddNewDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanDept = newDeptInput.trim().toUpperCase();
    if (!cleanDept) {
      toast.error("Please enter a department code (e.g. LAW, PHR, ARCH)");
      return;
    }
    if (dynamicDepartments.includes(cleanDept)) {
      toast.error(`Department "${cleanDept}" already exists in the system!`);
      return;
    }
    try {
      await api.admin.createDepartment({
        code: cleanDept,
        name: DEFAULT_DEPARTMENT_META[cleanDept]?.name || `${cleanDept} Department`,
        faculty: DEFAULT_DEPARTMENT_META[cleanDept]?.school || "Southeast University",
        active: true,
      });
      invalidateDepartmentsCache();
      await loadTabGroup("departments", true);
      setNewDeptInput("");
      setShowAddDeptModal(false);
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      notifyDataChanged("department", "created", cleanDept);
      toast.success(`Department "${cleanDept}" saved to SQL database across all modules!`);
    } catch (err: any) {
      toast.error(err?.message || "Failed to add department");
    }
  };

  const handleDeleteTeacher = (id: number, name: string) => {
    openDeleteConfirm({
      title: "Delete Faculty Member",
      itemType: "Faculty",
      itemName: name,
      warningText: `Are you sure you want to permanently delete faculty member "${name}"? All assigned course linkages will be cleared and profile details erased.`,
      confirmButtonText: "Delete Faculty",
      onConfirm: async () => {
        try {
          await api.admin.deleteTeacher(id);
          notifyDataChanged("teacher", "deleted", id);
          toast.success(`Faculty member "${name}" deleted successfully`);
          showDeleteSuccess(
            "Faculty Member Deleted!",
            `"${name}" has been permanently removed from the faculty directory.`,
            name
          );
          loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete teacher");
          throw err;
        }
      },
    });
  };

  const handleDownloadFacultyZip = async (teacherId: number | string, teacherName?: string) => {
    if (!isSuperAdmin) {
      toast.error("Access restricted: Only Super Admin can download faculty material archives.");
      return;
    }
    const tIdNum = Number(teacherId);
    if (!tIdNum) {
      toast.error("Please select a valid faculty member.");
      return;
    }
    const targetTeacher = teachers.find((t) => Number(t.id) === tIdNum);
    const resolvedName = targetTeacher?.name || teacherName || "Faculty";

    setDownloadingFacultyZipId(tIdNum);
    const toastId = toast.loading(`Generating 1-click material ZIP archive for ${resolvedName}...`);
    try {
      await api.admin.downloadFacultyMaterialsZip(tIdNum, resolvedName);
      toast.success(`Complete material archive for ${resolvedName} downloaded successfully!`, { id: toastId });
      confetti({ particleCount: 75, spread: 60, origin: { y: 0.6 } });
    } catch (err: any) {
      toast.error(err.message || `Failed to download materials for ${resolvedName}`, { id: toastId });
    } finally {
      setDownloadingFacultyZipId(null);
    }
  };

  // ---------------- User Accounts & RBAC CRUD ----------------
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim() || !staffPassword.trim()) {
      toast.error("Please fill in all required fields (Name, Email, Password)");
      return;
    }
    if (!isValidAllowedEmail(staffEmail)) {
      toast.error(EMAIL_DOMAIN_ERROR);
      return;
    }
    if (staffPhone.trim() && !isValidBdPhone(staffPhone)) {
      toast.error(PHONE_FORMAT_ERROR);
      return;
    }
    if (!isSuperAdmin && staffRole !== "ROLE_STUDENT") {
      toast.error("Access Denied: Standard Administrators can only register Student accounts.");
      return;
    }
    const roleToAssign = isSuperAdmin ? staffRole : "ROLE_STUDENT";
    setSavingStaff(true);
    try {
      await api.admin.createStaff({
        name: staffName.trim(),
        email: staffEmail.trim().toLowerCase(),
        password: staffPassword.trim(),
        role: roleToAssign,
        studentId: staffStudentId.trim() || undefined,
        phone: staffPhone.trim() ? normalizeBdPhone(staffPhone) : undefined,
      });
      notifyDataChanged("user", "created");
      notifyDataChanged("staff", "created");
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.6 } });
      toast.success(`Account for ${staffName} (${roleToAssign.replace("ROLE_", "")}) registered successfully!`);
      setShowStaffModal(false);
      setStaffName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffStudentId("");
      setStaffPassword("");
      setStaffRole(isSuperAdmin ? "ROLE_ADMIN" : "ROLE_STUDENT");
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to create account");
    } finally {
      setSavingStaff(false);
    }
  };

  const handleDeleteStaff = (staff: any) => {
    if (user?.id === staff.id) {
      toast.error("You cannot delete your own administrative account!");
      return;
    }
    const superAdminCount = staffList.filter((u) => u.role === "ROLE_SUPER_ADMIN").length;
    if (staff.role === "ROLE_SUPER_ADMIN" && superAdminCount <= 1) {
      toast.error("The last Super Admin account cannot be removed!");
      return;
    }
    if (!isSuperAdmin && staff.role !== "ROLE_STUDENT") {
      toast.error("Access Denied: Standard Administrators can only delete Student accounts. Super Admin clearance required.");
      return;
    }
    const roleLabel = staff.role === "ROLE_STUDENT" ? "Student" : staff.role === "ROLE_ADMIN" ? "Administrator" : "Staff Member";
    openDeleteConfirm({
      title: "Permanently Delete User Account",
      itemType: roleLabel,
      itemName: `${staff.name} (${staff.email})`,
      warningText: `Are you sure you want to permanently delete the account for ${staff.name}? All personal settings, roles, and authorization keys will be permanently erased.`,
      confirmButtonText: "Delete Account",
      onConfirm: async () => {
        try {
          await api.admin.deleteStaff(staff.id);
          notifyDataChanged("user", "deleted", staff.id);
          notifyDataChanged("staff", "deleted", staff.id);
          toast.success(`Account for ${staff.name} deleted successfully`);
          showDeleteSuccess(
            "Account Deleted Successfully!",
            `User account for ${staff.name} (${staff.email}) has been permanently deleted.`,
            staff.name
          );
          loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete user account");
          throw err;
        }
      },
    });
  };

  const handleOpenEditStaff = (staff: any) => {
    if (!isSuperAdmin && staff.role !== "ROLE_STUDENT") {
      toast.error("Access Denied: Standard Administrators can only edit Student accounts. Super Admin clearance required.");
      return;
    }
    setEditingStaffId(staff.id);
    setEditStaffName(staff.name || "");
    setEditStaffEmail(staff.email || "");
    setEditStaffStudentId(staff.studentId || "");
    setEditStaffRole(staff.role || "ROLE_STUDENT");
    setEditStaffPhone(staff.phone || "");
    setEditStaffAddress(staff.address || "");
    setShowEditStaffModal(true);
  };

  const handleUpdateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaffId || !editStaffName.trim()) {
      toast.error("Please enter a valid name.");
      return;
    }
    if (!editStaffEmail.trim()) {
      toast.error("Email address is required.");
      return;
    }
    if (!isValidAllowedEmail(editStaffEmail)) {
      toast.error(EMAIL_DOMAIN_ERROR);
      return;
    }
    if (editStaffPhone.trim() && !isValidBdPhone(editStaffPhone)) {
      toast.error(PHONE_FORMAT_ERROR);
      return;
    }
    setUpdatingStaff(true);
    try {
      const payload: any = {
        name: editStaffName.trim(),
        email: editStaffEmail.trim().toLowerCase(),
        role: isSuperAdmin ? editStaffRole : "ROLE_STUDENT",
        studentId: editStaffStudentId.trim() || undefined,
        phone: editStaffPhone.trim() ? normalizeBdPhone(editStaffPhone) : undefined,
        address: editStaffAddress.trim() || undefined,
      };
      await api.admin.updateStaff(editingStaffId, payload);
      notifyDataChanged("user", "updated", editingStaffId);
      notifyDataChanged("staff", "updated", editingStaffId);
      toast.success(`Account for "${editStaffName}" updated successfully!`);
      setShowEditStaffModal(false);
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to update account");
    } finally {
      setUpdatingStaff(false);
    }
  };

  const handleToggleStaffStatus = (staff: any) => {
    if (user?.id === staff.id) {
      toast.error("You cannot block your own administrative account!");
      return;
    }
    const activeSuperAdminCount = staffList.filter(
      (u) => u.role === "ROLE_SUPER_ADMIN" && u.enabled !== false
    ).length;
    if (staff.role === "ROLE_SUPER_ADMIN" && staff.enabled !== false && activeSuperAdminCount <= 1) {
      toast.error("The last active Super Admin account cannot be blocked!");
      return;
    }
    if (!isSuperAdmin && staff.role !== "ROLE_STUDENT") {
      toast.error("Access Denied: Standard Administrators can only block/unblock Student accounts. Super Admin clearance required.");
      return;
    }
    const isBlocking = staff.enabled !== false;
    const actionWord = isBlocking ? "block" : "unblock";

    openDeleteConfirm({
      title: isBlocking ? "Block User Account" : "Unblock User Account",
      itemType: "Access Control",
      itemName: `${staff.name} (${staff.email})`,
      warningText: isBlocking
        ? `Are you sure you want to block login access for ${staff.name}? They will be immediately signed out if currently logged in and barred from signing back in.`
        : `Are you sure you want to restore active access permissions for ${staff.name}?`,
      confirmButtonText: isBlocking ? "Block Access" : "Restore Access",
      onConfirm: async () => {
        setTogglingStaffId(staff.id);
        try {
          const res = await api.admin.toggleStaffStatus(staff.id);
          notifyDataChanged("user", isBlocking ? "blocked" : "unblocked", staff.id);
          notifyDataChanged("staff", "updated", staff.id);
          toast.success(res.message || `Account ${actionWord}ed successfully`);
          showDeleteSuccess(
            `Account ${isBlocking ? "Blocked" : "Unblocked"}!`,
            `Login access for ${staff.name} has been ${isBlocking ? "suspended" : "restored"}.`,
            staff.name
          );
          loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || `Failed to ${actionWord} account`);
          throw err;
        } finally {
          setTogglingStaffId(null);
        }
      },
    });
  };

  // ---------------- Course Gifting Handlers (Super Admin Only) ----------------
  const handleOpenGiftModal = async (student: any) => {
    if (!isSuperAdmin) {
      toast.error("Access Denied: Only Super Administrators have clearance to gift course access.");
      return;
    }
    if (student.role !== "ROLE_STUDENT") {
      toast.error("Courses can only be gifted to Student accounts.");
      return;
    }
    setGiftTargetStudent(student);
    setStudentUnlockedCourses([]);
    setGiftCourseCode("");
    setGiftTeacherId("");
    setGiftValidityMonths(4);
    setGiftNote("");
    setShowGiftCourseModal(true);
    fetchStudentUnlockedCourses(student.id);
  };

  const fetchStudentUnlockedCourses = async (studentId: number) => {
    setLoadingStudentUnlocks(true);
    try {
      const data = await api.admin.getStudentUnlockedCourses(studentId);
      setStudentUnlockedCourses(data || []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load student's unlocked courses.");
    } finally {
      setLoadingStudentUnlocks(false);
    }
  };

  const handleGiftCourseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error("Access Denied: Super Admin clearance required.");
      return;
    }
    if (!giftTargetStudent) return;
    if (!giftCourseCode) {
      toast.error("Please select a target course to gift.");
      return;
    }
    const targetTeacherId = giftTeacherId ? Number(giftTeacherId) : undefined;

    setGiftingCourse(true);
    try {
      markSelfQueueMutation();
      const res = await api.admin.giftCourseToStudent(giftTargetStudent.id, {
        courseCode: giftCourseCode,
        teacherId: targetTeacherId && targetTeacherId > 0 ? targetTeacherId : undefined,
        validityMonths: giftValidityMonths,
        note: giftNote.trim() || undefined,
      });

      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      const notifSuffix = res.emailQueued
        ? " 🔔 Bell & Email Notification sent!"
        : " 🔔 Bell Notification sent!";
      toast.success((res.message || `Access for ${giftCourseCode} gifted successfully!`) + notifSuffix);

      // Instantly update modal list from response payload without waiting for an extra round-trip
      if (res.unlockedCourse) {
        setStudentUnlockedCourses((prev) => {
          const filtered = prev.filter((item: any) => {
            if (res.unlockedCourse.id && item.id === res.unlockedCourse.id) return false;
            return !(
              item.courseId === res.unlockedCourse.courseId &&
              (item.teacherId ?? null) === (res.unlockedCourse.teacherId ?? null)
            );
          });
          return [res.unlockedCourse, ...filtered];
        });
      } else {
        void fetchStudentUnlockedCourses(giftTargetStudent.id);
      }

      // Reset selectors so admin can immediately gift another faculty or course if desired
      setGiftCourseCode("");
      setGiftTeacherId("");
      setGiftNote("");
      notifyDataChanged("course_unlock", "gifted", giftTargetStudent.id);
    } catch (err: any) {
      toast.error(err.message || "Failed to gift course.");
    } finally {
      setGiftingCourse(false);
    }
  };

  const handleRevokeUnlockedCourse = (unlockedCourse: any) => {
    if (!isSuperAdmin) {
      toast.error("Access Denied: Super Admin clearance required.");
      return;
    }
    if (!giftTargetStudent) return;

    const facultyLabel = unlockedCourse.teacherName
      ? ` — Faculty: ${unlockedCourse.teacherName}${unlockedCourse.teacherInitial ? ` [${unlockedCourse.teacherInitial}]` : ""}`
      : " (All Faculty)";

    openDeleteConfirm({
      title: "Revoke Course / Faculty Access",
      itemType: unlockedCourse.teacherName ? "Faculty Gift Access" : "Course Access",
      itemName: `${unlockedCourse.courseCode} (${unlockedCourse.courseTitle})${facultyLabel}`,
      warningText: `Are you sure you want to revoke access to ${unlockedCourse.courseCode}${facultyLabel} for ${giftTargetStudent.name}? The student will immediately lose access unless unlocked through a subscription.`,
      confirmButtonText: "Revoke Access",
      onConfirm: async () => {
        const revokeKey = `${unlockedCourse.id ?? "c"}-${unlockedCourse.courseId}-${unlockedCourse.teacherId ?? "all"}`;
        setRevokingUnlockKey(revokeKey);
        try {
          markSelfQueueMutation();
          await api.admin.revokeStudentUnlockedCourse(
            giftTargetStudent.id,
            unlockedCourse.courseId,
            unlockedCourse.id,
            unlockedCourse.teacherId ?? undefined
          );
          toast.success(`Access to ${unlockedCourse.courseCode}${facultyLabel} has been revoked.`);
          setStudentUnlockedCourses((prev) =>
            prev.filter((item: any) => {
              if (unlockedCourse.id && item.id) return item.id !== unlockedCourse.id;
              return !(
                item.courseId === unlockedCourse.courseId &&
                (item.teacherId ?? null) === (unlockedCourse.teacherId ?? null)
              );
            })
          );
          notifyDataChanged("course_unlock", "revoked", giftTargetStudent.id);
        } catch (err: any) {
          toast.error(err.message || "Failed to revoke course access.");
          throw err;
        } finally {
          setRevokingUnlockKey(null);
        }
      },
    });
  };


  // ---------------- Verification Queues ----------------
  const applyStatusUpdate = <T extends { id: number }>(
    setter: React.Dispatch<React.SetStateAction<T[]>>,
    id: number,
    updated: Partial<T> | null | undefined,
    fallbackStatus: "APPROVED" | "REJECTED"
  ) => {
    setter((prev) =>
      prev.map((item) =>
        item.id === id ? (updated && updated.id === id ? (updated as T) : { ...item, status: fallbackStatus }) : item
      )
    );
  };

  const handleOpenPaymentApproveModal = (p: any) => {
    if (processingQueueKeysRef.current[`payment-${p.id}`]) return;
    setPaymentToApprove(p);
  };

  const handleApprovePayment = (id: number) => {
    const targetItem = payments.find((p) => p.id === id);
    if (targetItem) {
      handleOpenPaymentApproveModal(targetItem);
    }
  };

  const handleConfirmPaymentApprove = async (id: number, notes: string) => {
    const actionKey = `payment-${id}`;
    if (isApprovingPaymentModal || processingQueueKeysRef.current[actionKey]) return;
    const targetItem = payments.find((p) => p.id === id);
    if (!targetItem) return;

    const prevPayments = payments;
    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);
    setIsApprovingPaymentModal(true);

    // Instant optimistic update (0ms UI latency)
    setPayments((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status: "APPROVED" as const } : p))
    );

    const planLabel = targetItem.planType === "YEAR_1_UNLIMITED"
      ? "1-Year Annual Pass (Unlimited Courses)"
      : targetItem.planType === "SEMESTER_2"
      ? "2-Semesters Plan (12 Courses)"
      : "1-Semester Plan (6 Courses)";

    try {
      const updated = await api.admin.approvePayment(id, notes);
      applyStatusUpdate(setPayments, id, updated, "APPROVED");
      clearClientApiCache();
      void api.admin.getSubscriptions().then((subs) => {
        if (Array.isArray(subs)) setAllSubscriptions(subs);
      }).catch(() => {});
      notifyDataChanged("payment", "approved", id);
      confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
      toast.success(
        language === "bn"
          ? `পেমেন্ট অনুমোদিত হয়েছে! ${targetItem.user?.name || "স্টুডেন্ট"}-এর জন্য ${planLabel} সক্রিয় করা হয়েছে।`
          : `Payment approved! ${planLabel} successfully activated for ${targetItem.user?.name || "student"}.`
      );
      setPaymentToApprove(null);
    } catch (err: any) {
      setPayments(prevPayments);
      toast.error(err.message || "Failed to approve payment. Restored to pending.");
    } finally {
      setIsApprovingPaymentModal(false);
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleRejectPayment = (id: number) => {
    if (processingQueueKeysRef.current[`payment-${id}`]) return;
    const found = payments.find((p) => p.id === id);
    if (found) {
      handleOpenRejectPaymentModal(found);
    } else {
      handleOpenRejectPaymentModal({ id });
    }
  };

  const handleDeletePaymentRecord = async (paymentId: number) => {
    if (!isSuperAdmin) return;
    const actionKey = `payment-delete-${paymentId}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);
    try {
      await api.admin.deletePayment(paymentId);
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));
      clearClientApiCache();
      notifyDataChanged("payment", "deleted", paymentId);
      toast.success(
        language === "bn"
          ? "পেমেন্ট রেকর্ডটি ডাটাবেজ থেকে স্থায়ীভাবে ডিলিট করা হয়েছে।"
          : "Payment history record permanently deleted from database."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete payment record.");
      throw err;
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleDeleteSubscriptionRecord = async (subId: number) => {
    if (!isSuperAdmin) return;
    const actionKey = `sub-delete-${subId}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);
    try {
      await api.admin.deleteSubscription(subId);
      setAllSubscriptions((prev) => prev.filter((s) => s.id !== subId));
      clearClientApiCache();
      notifyDataChanged("subscription", "deleted", subId);
      toast.success(
        language === "bn"
          ? "সাবস্ক্রিপশন রেকর্ডটি ডাটাবেজ থেকে স্থায়ীভাবে ডিলিট করা হয়েছে।"
          : "Subscription record permanently deleted from database."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete subscription record.");
      throw err;
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleApproveContribution = async (id: number) => {
    const actionKey = `contribution-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    const targetItem = contributions.find((c) => c.id === id);
    if (!targetItem) return;

    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);

    try {
      let updated: any;
      try {
        updated = await api.admin.approveContribution(id);
      } catch (firstErr: any) {
        if (/waking up|timed out|timeout|sleep|সংযোগ/i.test(firstErr?.message || "")) {
          await new Promise((r) => setTimeout(r, 800));
          updated = await api.admin.approveContribution(id);
        } else {
          throw firstErr;
        }
      }

      applyStatusUpdate(
        setContributions,
        id,
        updated ?? {
          ...targetItem,
          status: "APPROVED" as const,
          reviewedAt: new Date().toISOString(),
        },
        "APPROVED"
      );

      const approvedResource = updated?.uploadedResource;
      const targetResId = approvedResource?.id ?? targetItem.uploadedResource?.id;
      if (targetResId) {
        setResources((prev) =>
          prev.some((r) => r.id === targetResId)
            ? prev.map((r) =>
                r.id === targetResId
                  ? (approvedResource ? approvedResource : { ...r, status: "APPROVED" as const })
                  : r
              )
            : approvedResource
              ? [approvedResource, ...prev]
              : prev
        );
      }

      setStats((prev: any) =>
        prev
          ? {
              ...prev,
              pendingContributions: Math.max(0, (prev.pendingContributions || 0) - 1),
              totalResources: (prev.totalResources || 0) + 1,
            }
          : prev
      );

      clearClientApiCache();
      invalidateDuplicateSlotCache(targetItem?.courseCode || approvedResource?.course?.code);
      notifyDataChanged("contribution", "approved", id);
      notifyDataChanged("subscription", "unlocked", id);
      notifyDataChanged("resource", "approved", targetResId || id);
      if (targetItem?.courseCode) {
        notifyDataChanged("course", "updated", targetItem.courseCode);
      }

      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      toast.success(
        targetItem?.rewardType === "WALLET_10_CREDITS"
          ? "Contribution approved & saved to database! Resource published & 10 credits added to student's wallet."
          : "Contribution approved & saved to database! Resource published & 2 reward courses unlocked."
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to approve contribution on server.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleRejectContribution = (id: number) => {
    if (processingQueueKeysRef.current[`contribution-${id}`]) return;
    const found = contributions.find((c) => c.id === id);
    if (found) {
      handleOpenRejectModal(found);
    } else {
      handleOpenRejectModal({ id });
    }
  };

  const handleUpdateContributionRetention = async (policy: "3_MONTHS" | "6_MONTHS" | "1_YEAR") => {
    if (!isSuperAdmin) {
      toast.error("Access Denied: Only Super Administrators can modify submission retention policies.");
      return;
    }
    if (savingContributionRetention) return;
    setSavingContributionRetention(true);
    try {
      const res = await api.admin.updateContributionRetention(policy);
      const label = policy === "3_MONTHS" ? "3 Months" : policy === "1_YEAR" ? "1 Year" : "6 Months (Default)";
      const [cData, retData] = await Promise.all([
        api.admin.getContributions().catch(() => null),
        api.admin.getContributionRetention().catch(() => null),
      ]);
      if (Array.isArray(cData)) setContributions(cData);
      if (retData && retData.policy) setContributionRetention(retData);
      notifyDataChanged("contribution", "retention_updated", policy);
      toast.success(
        res?.purgedCount > 0
          ? `Auto-delete window set to ${label}. Cleaned ${res.purgedCount} expired submission records (contributor names & resources preserved).`
          : `Submission auto-delete window set to ${label}.`
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to update retention policy");
    } finally {
      setSavingContributionRetention(false);
    }
  };

  const handlePurgeExpiredContributions = async (statusFilter: "APPROVED" | "REJECTED" | "ALL") => {
    if (!isSuperAdmin) {
      toast.error("Access Denied: Only Super Administrators can purge submission history.");
      return;
    }
    if (purgingContributions) return;
    setPurgingContributions(true);
    try {
      const res = await api.admin.purgeExpiredContributions(statusFilter);
      const [cData, retData] = await Promise.all([
        api.admin.getContributions().catch(() => null),
        api.admin.getContributionRetention().catch(() => null),
      ]);
      if (Array.isArray(cData)) setContributions(cData);
      if (retData && retData.policy) setContributionRetention(retData);
      notifyDataChanged("contribution", "purged", statusFilter);
      if ((res?.purgedCount || 0) > 0) {
        toast.success(
          `Purged ${res.purgedCount} expired submission record(s). Published archive notes & contributor attributions remain preserved.`
        );
      } else {
        toast.info("No expired submissions exceeded the active retention window.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to purge expired submissions");
    } finally {
      setPurgingContributions(false);
    }
  };

  const handleConfirmDeleteContribution = async () => {
    if (!contributionToDelete || !isSuperAdmin) return;
    const norm = contributionDeleteInput.trim();
    if (norm.toUpperCase() !== "DELETE" && norm !== "ডিলিট") return;
    setIsDeletingContribution(true);
    const targetId = contributionToDelete.id;
    const actionKey = `contribution-delete-${targetId}`;
    setQueueKeyBusy(actionKey, true);
    try {
      const res = await api.admin.deleteContribution(targetId);
      setContributions((prev) => prev.filter((item) => item.id !== targetId));
      clearClientApiCache();
      setContributionToDelete(null);
      setContributionDeleteInput("");
      const retData = await api.admin.getContributionRetention().catch(() => null);
      if (retData && retData.policy) setContributionRetention(retData);
      notifyDataChanged("contribution", "deleted", targetId);
      toast.success(
        contributionToDelete.status === "APPROVED"
          ? "Submission queue history removed. Published material & contributor credit remain preserved!"
          : (res?.message || "Declined submission permanently deleted from database.")
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete submission record");
    } finally {
      setIsDeletingContribution(false);
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleApproveWaiver = async (id: number) => {
    const actionKey = `waiver-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    const targetItem = waivers.find((w) => w.id === id);
    if (!targetItem) return;

    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);

    setWaivers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, status: "APPROVED" as const } : w))
    );

    try {
      let updated: any;
      try {
        updated = await api.admin.approveWaiver(id, 6, "Approved ৳99 package with 6 course unlock quota by Administrator");
      } catch (firstErr: any) {
        if (/waking up|timed out|timeout|sleep|সংযোগ/i.test(firstErr?.message || "")) {
          await new Promise((r) => setTimeout(r, 1200));
          updated = await api.admin.approveWaiver(id, 6, "Approved ৳99 package with 6 course unlock quota by Administrator");
        } else {
          throw firstErr;
        }
      }
      applyStatusUpdate(setWaivers, id, updated, "APPROVED");
      clearClientApiCache();
      setStats((prev: any) =>
        prev
          ? {
              ...prev,
              pendingWaivers: Math.max(0, (prev.pendingWaivers || 1) - 1),
              activePremiumUsers: (prev.activePremiumUsers || 0) + 1,
            }
          : prev
      );
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      toast.success("Financial waiver approved! Student granted 1-Semester 6 Course Unlocks.");
      void api.admin.getSubscriptions().then((subs) => setAllSubscriptions(subs || [])).catch(() => {});
      notifyDataChanged("waiver", "approved", id);
    } catch (err: any) {
      setWaivers((prev) => prev.map((w) => (w.id === id ? targetItem : w)));
      toast.error(err.message || "Failed to approve waiver. Restored to pending.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleRejectWaiver = (id: number) => {
    const actionKey = `waiver-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    openDeleteConfirm({
      title: "Decline Financial Waiver",
      itemType: "Waiver",
      itemName: `Waiver Application #${id}`,
      warningText: "Are you sure you want to decline this financial waiver application?",
      confirmButtonText: "Decline Application",
      onConfirm: async () => {
        const snapshotItem = waivers.find((w) => w.id === id);
        setQueueKeyBusy(actionKey, true);
        markSelfQueueMutation();

        setWaivers((prev) =>
          prev.map((w) => (w.id === id ? { ...w, status: "REJECTED" as const } : w))
        );

        try {
          const updated = await api.admin.rejectWaiver(id, "Declined based on quota availability.");
          applyStatusUpdate(setWaivers, id, updated, "REJECTED");
          clearClientApiCache();
          setStats((prev: any) =>
            prev ? { ...prev, pendingWaivers: Math.max(0, (prev.pendingWaivers || 1) - 1) } : prev
          );
          toast.success("Waiver application declined");
          notifyDataChanged("waiver", "rejected", id);
        } catch (err: any) {
          if (snapshotItem) {
            setWaivers((prev) => prev.map((w) => (w.id === id ? snapshotItem : w)));
          }
          toast.error(err.message || "Failed to decline waiver. Restored to pending.");
          throw err;
        } finally {
          setQueueKeyBusy(actionKey, false);
        }
      },
    });
  };

  const isWaiverGrantActive = (w: any, nowMs: number = renderNowMs > 0 ? renderNowMs : Date.now()) => {
    if (!w || w.status !== "APPROVED") return false;
    if (typeof w.waiverActive === "boolean") {
      if (!w.waiverActive) return false;
      if (w.grantExpiresAt) {
        const expMs = new Date(w.grantExpiresAt).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }
      return true;
    }
    if (w.grantExpiresAt) {
      const expMs = new Date(w.grantExpiresAt).getTime();
      if (!Number.isNaN(expMs)) return expMs > nowMs;
    }
    const baseDate = w.reviewedAt || w.createdAt;
    if (baseDate) {
      const d = new Date(baseDate);
      if (!Number.isNaN(d.getTime())) {
        d.setMonth(d.getMonth() + 3);
        return d.getTime() > nowMs;
      }
    }
    return true;
  };

  const handleConfirmDeleteWaiver = async () => {
    if (!isSuperAdmin || !waiverToDelete || isDeletingWaiver) return;
    const normalized = waiverDeleteInput.trim();
    if (normalized.toUpperCase() !== "DELETE" && normalized !== "ডিলিট") return;
    if (waiverToDelete.status === "PENDING" || isWaiverGrantActive(waiverToDelete)) {
      toast.error(
        language === "bn"
          ? "অ্যাক্টিভ বা পেন্ডিং ফিনান্সিয়াল ওয়েভার ডিলিট করা যাবে না।"
          : "Active or pending financial waivers cannot be deleted."
      );
      return;
    }

    const waiverId = waiverToDelete.id;
    const actionKey = `waiver-delete-${waiverId}`;
    setIsDeletingWaiver(true);
    setQueueKeyBusy(actionKey, true);
    markSelfQueueMutation();
    try {
      await api.admin.deleteWaiver(waiverId);
      setWaivers((prev) => prev.filter((w) => w.id !== waiverId));
      clearClientApiCache();
      notifyDataChanged("waiver", "deleted", waiverId);
      toast.success(
        language === "bn"
          ? "ফিনান্সিয়াল ওয়েভার হিস্ট্রি ডাটাবেজ থেকে স্থায়ীভাবে ডিলিট করা হয়েছে।"
          : "Financial waiver history permanently deleted from database."
      );
      setWaiverToDelete(null);
      setWaiverDeleteInput("");
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete waiver history.");
    } finally {
      setIsDeletingWaiver(false);
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleApproveReview = async (id: number) => {
    const actionKey = `review-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    const snapshotItem = adminReviews.find((r) => r.id === id);
    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);

    setAdminReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "APPROVED" as const } : r))
    );

    try {
      const updated = await api.admin.approveReview(id);
      applyStatusUpdate(setAdminReviews, id, updated, "APPROVED");
      clearClientApiCache();
      if (snapshotItem?.status === "PENDING") {
        setStats((prev: any) =>
          prev ? { ...prev, pendingReviews: Math.max(0, (prev.pendingReviews || 1) - 1) } : prev
        );
      }
      toast.success("Review approved and published to public faculty profile!");
      notifyDataChanged("review", "approved", id);
    } catch (err: any) {
      if (snapshotItem) {
        setAdminReviews((prev) => prev.map((r) => (r.id === id ? snapshotItem : r)));
      }
      toast.error(err.message || "Failed to approve review. Restored to pending.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleRejectReview = async (id: number) => {
    const actionKey = `review-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    const snapshotItem = adminReviews.find((r) => r.id === id);
    markSelfQueueMutation();
    setQueueKeyBusy(actionKey, true);

    setAdminReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "REJECTED" as const } : r))
    );

    try {
      const updated = await api.admin.rejectReview(id);
      applyStatusUpdate(setAdminReviews, id, updated, "REJECTED");
      clearClientApiCache();
      if (snapshotItem?.status === "PENDING") {
        setStats((prev: any) =>
          prev ? { ...prev, pendingReviews: Math.max(0, (prev.pendingReviews || 1) - 1) } : prev
        );
      }
      toast.success("Review rejected / unpublished from public view.");
      notifyDataChanged("review", "rejected", id);
    } catch (err: any) {
      if (snapshotItem) {
        setAdminReviews((prev) => prev.map((r) => (r.id === id ? snapshotItem : r)));
      }
      toast.error(err.message || "Failed to reject review. Restored to pending.");
    } finally {
      setQueueKeyBusy(actionKey, false);
    }
  };

  const handleDeleteReview = (id: number) => {
    const actionKey = `review-${id}`;
    if (processingQueueKeysRef.current[actionKey]) return;
    openDeleteConfirm({
      title: "Permanently Delete Faculty Review",
      itemType: "Review",
      itemName: `Review Record #${id}`,
      warningText: "Are you sure you want to permanently delete this faculty review? It will be completely removed from public view and database.",
      confirmButtonText: "Delete Review",
      onConfirm: async () => {
        setQueueKeyBusy(actionKey, true);
        try {
          await api.admin.deleteReview(id);
          setAdminReviews((prev) => prev.filter((r) => r.id !== id));
          markSelfQueueMutation();
          clearClientApiCache();
          notifyDataChanged("review", "deleted", id);
          toast.success("Review deleted permanently");
          showDeleteSuccess("Review Deleted Successfully!", "The faculty review has been permanently erased.", `Review #${id}`);
          void refreshVerificationQueues();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete review");
          throw err;
        } finally {
          setQueueKeyBusy(actionKey, false);
        }
      },
    });
  };


  // ==========================================
  // CAMPUS NOTICE BOARD HANDLERS
  // ==========================================
  const openNewNoticeModal = () => {
    setEditingNoticeId(null);
    setNoticeText("");
    setNoticeType("INFO");
    setNoticeLink("");
    setNoticeActive(true);
    setNoticePriority(0);
    setNoticeStartsAt("");
    setNoticeExpiresAt("");
    setNoticeHasSchedule(false);
    setShowNoticeModal(true);
  };

  const toLocalDateTimeInputValue = (isoOrDate?: string | null): string => {
    if (!isoOrDate) return "";
    const d = new Date(isoOrDate);
    if (isNaN(d.getTime())) return String(isoOrDate).substring(0, 16);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const openEditNoticeModal = (notice: any) => {
    setEditingNoticeId(notice.id);
    setNoticeText(notice.text || "");
    setNoticeType(notice.type || "INFO");
    setNoticeLink(notice.link || "");
    setNoticeActive(notice.active ?? true);
    setNoticePriority(notice.priority || 0);
    const hasSched = Boolean(notice.startsAt || notice.expiresAt);
    setNoticeHasSchedule(hasSched);
    setNoticeStartsAt(toLocalDateTimeInputValue(notice.startsAt));
    setNoticeExpiresAt(toLocalDateTimeInputValue(notice.expiresAt));
    setShowNoticeModal(true);
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeText.trim()) {
      toast.error("Notice announcement text cannot be empty");
      return;
    }

    let finalStartsAt: string | undefined = undefined;
    let finalExpiresAt: string | undefined = undefined;

    if (noticeHasSchedule) {
      if (noticeExpiresAt) {
        const expTime = new Date(noticeExpiresAt).getTime();
        if (expTime <= Date.now()) {
          toast.error("Auto-pause expiration date must be in the future");
          return;
        }
        if (noticeStartsAt && expTime <= new Date(noticeStartsAt).getTime()) {
          toast.error("Expiration date must be strictly after the start time");
          return;
        }
        finalExpiresAt = noticeExpiresAt;
      }
      if (noticeStartsAt) {
        finalStartsAt = noticeStartsAt;
      }
    }

    setSavingNotice(true);
    try {
      if (editingNoticeId) {
        await api.admin.updateNotice(editingNoticeId, {
          text: noticeText.trim(),
          type: noticeType,
          link: noticeLink.trim() || undefined,
          active: noticeActive,
          priority: Number(noticePriority) || 0,
          startsAt: finalStartsAt,
          expiresAt: finalExpiresAt,
        });
        toast.success("Notice updated successfully");
        notifyDataChanged("notice", "update", editingNoticeId);
      } else {
        await api.admin.createNotice({
          text: noticeText.trim(),
          type: noticeType,
          link: noticeLink.trim() || undefined,
          active: noticeActive,
          priority: Number(noticePriority) || 0,
          startsAt: finalStartsAt,
          expiresAt: finalExpiresAt,
        });
        toast.success("Notice published to live banner successfully");
        notifyDataChanged("notice", "create");
      }
      setShowNoticeModal(false);
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save notice");
    } finally {
      setSavingNotice(false);
    }
  };

  const handleToggleNoticeStatus = async (notice: any) => {
    try {
      await api.admin.toggleNoticeStatus(notice.id);
      notifyDataChanged("notice", "toggle", notice.id);
      toast.success(notice.active ? "Notice paused from live banner" : "Notice is now LIVE on homepage banner!");
      await loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to toggle notice status");
    }
  };

  const handleDeleteNotice = (notice: any) => {
    openDeleteConfirm({
      title: "Permanently Delete Campus Notice",
      itemType: "Campus Notice",
      itemName: notice.text.length > 40 ? notice.text.substring(0, 40) + "..." : notice.text,
      warningText: "Are you sure you want to delete this notice? It will immediately stop appearing on the homepage marquee.",
      confirmButtonText: "Delete Notice",
      onConfirm: async () => {
        try {
          await api.admin.deleteNotice(notice.id);
          notifyDataChanged("notice", "delete", notice.id);
          toast.success("Notice deleted permanently");
          showDeleteSuccess("Notice Deleted Successfully!", "The notice has been removed from the platform.", notice.text.slice(0, 30));
          await loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete notice");
          throw err;
        }
      },
    });
  };

  // Pricing Flash Campaigns Handlers (Strictly Super Admin Only)
  const loadPricingCampaigns = async () => {
    if (!isSuperAdmin) return;
    setLoadingCampaigns(true);
    try {
      const data = await api.admin.getPricingCampaigns();
      setPricingCampaigns(data || []);
    } catch (err: any) {
      const msg = err?.message || "";
      if (msg.includes("not found") || msg.includes("404")) {
        // Backend container deployment completing on Render; handle seamlessly without noisy raw error
        setPricingCampaigns([]);
      } else {
        toast.error(language === "bn" ? "ক্যাম্পেইন ডেটা লোড হতে সমস্যা হয়েছে" : (err.message || "Failed to load pricing campaigns"));
      }
    } finally {
      setLoadingCampaigns(false);
    }
  };

  const openCreateCampaignModal = () => {
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ফ্ল্যাশ ক্যাম্পেইন তৈরি করতে পারেন।" : "Access Denied: Only Super Administrators can configure flash discount campaigns.");
      return;
    }
    setEditingCampaignId(null);
    setCampaignName("");
    setCampaignBadgeText("");
    setCampaignSem1Price("");
    setCampaignSem2Price("");
    setCampaignYear1Price("");
    setCampaignStartsAt("");
    setCampaignExpiresAt("");
    setCampaignActive(true);
    setCampaignDescription("");
    setShowCampaignModal(true);
    loadPricingCampaigns();
  };

  const openEditCampaignModal = (camp: any) => {
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ফ্ল্যাশ ক্যাম্পেইন পরিবর্তন করতে পারেন।" : "Access Denied: Only Super Administrators can edit flash discount campaigns.");
      return;
    }
    setEditingCampaignId(camp.id);
    setCampaignName(camp.name || "");
    setCampaignBadgeText(camp.badgeText || "");
    setCampaignSem1Price(camp.semester1Price != null ? camp.semester1Price : "");
    setCampaignSem2Price(camp.semester2Price != null ? camp.semester2Price : "");
    setCampaignYear1Price(camp.year1Price != null ? camp.year1Price : "");
    setCampaignStartsAt(toLocalDateTimeInputValue(camp.startsAt));
    setCampaignExpiresAt(toLocalDateTimeInputValue(camp.expiresAt));
    setCampaignActive(Boolean(camp.active));
    setCampaignDescription(camp.description || "");
    setShowCampaignModal(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ফ্ল্যাশ ক্যাম্পেইন সেভ করতে পারেন।" : "Access Denied: Super Admin privilege required to save flash campaigns.");
      return;
    }
    if (!campaignName.trim()) {
      toast.error(language === "bn" ? "ক্যাম্পেইনের নাম দেওয়া আবশ্যক" : "Campaign name is required");
      return;
    }

    if (campaignExpiresAt) {
      const expTime = new Date(campaignExpiresAt).getTime();
      if (expTime <= Date.now()) {
        toast.error(language === "bn" ? "অটো-এক্সপায়ারি তারিখ ও সময় ভবিষ্যতে হতে হবে" : "Auto-expiry date and time must be in the future");
        return;
      }
      if (campaignStartsAt && expTime <= new Date(campaignStartsAt).getTime()) {
        toast.error(language === "bn" ? "এক্সপায়ারি তারিখ শুরুর সময়ের পরে হতে হবে" : "Expiry date must be after the campaign start time");
        return;
      }
    }

    setSavingCampaign(true);
    try {
      const formattedStartsAt = campaignStartsAt ? new Date(campaignStartsAt).toISOString() : null;
      const formattedExpiresAt = campaignExpiresAt ? new Date(campaignExpiresAt).toISOString() : null;

      await api.admin.savePricingCampaign({
        id: editingCampaignId,
        name: campaignName.trim(),
        badgeText: campaignBadgeText.trim() || null,
        description: campaignDescription.trim() || null,
        semester1Price: campaignSem1Price !== "" ? Number(campaignSem1Price) : null,
        semester2Price: campaignSem2Price !== "" ? Number(campaignSem2Price) : null,
        year1Price: campaignYear1Price !== "" ? Number(campaignYear1Price) : null,
        startsAt: formattedStartsAt,
        expiresAt: formattedExpiresAt,
        active: campaignActive,
      });

      toast.success(
        editingCampaignId
          ? (language === "bn" ? "ক্যাম্পেইন সফলভাবে আপডেট করা হয়েছে!" : "Campaign updated successfully!")
          : (language === "bn" ? "নতুন ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন চালু হয়েছে!" : "Flash discount campaign created successfully!")
      );
      notifyDataChanged("pricing", "campaign_saved");
      setEditingCampaignId(null);
      setCampaignName("");
      setCampaignBadgeText("");
      setCampaignSem1Price("");
      setCampaignSem2Price("");
      setCampaignYear1Price("");
      setCampaignStartsAt("");
      setCampaignExpiresAt("");
      setCampaignDescription("");
      await loadPricingCampaigns();
    } catch (err: any) {
      toast.error(err.message || (language === "bn" ? "ক্যাম্পেইন সংরক্ষণ ব্যর্থ হয়েছে" : "Failed to save pricing campaign"));
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleQuickReactivate = async (camp: any, days = 7) => {
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ক্যাম্পেইন রিঅ্যাক্টিভ করতে পারেন।" : "Access Denied: Super Admin privilege required to reactivate campaign.");
      return;
    }
    try {
      const now = new Date();
      const future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      const newStartsAt = now.toISOString();
      const newExpiresAt = future.toISOString();

      await api.admin.savePricingCampaign({
        id: camp.id,
        name: camp.name,
        badgeText: camp.badgeText,
        description: camp.description,
        semester1Price: camp.semester1Price,
        semester2Price: camp.semester2Price,
        year1Price: camp.year1Price,
        startsAt: newStartsAt,
        expiresAt: newExpiresAt,
        active: true,
      });

      notifyDataChanged("pricing", "campaign_reactivated", camp.id);
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
        });
      } catch {
        // ignore
      }
      toast.success(
        language === "bn"
          ? `ক্যাম্পেইনটি সফলভাবে পুনরায় সক্রিয় (Reactivated) করা হয়েছে (আরও ${days} দিন)!`
          : `Campaign reactivated successfully (+${days} days)!`
      );
      await loadPricingCampaigns();
    } catch (err: any) {
      toast.error(err.message || (language === "bn" ? "ক্যাম্পেইন সক্রিয় করতে ব্যর্থ হয়েছে" : "Failed to reactivate campaign"));
    }
  };

  const handleToggleCampaign = async (camp: any) => {
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ক্যাম্পেইনের স্ট্যাটাস পরিবর্তন করতে পারেন।" : "Access Denied: Only Super Admin can toggle campaign status.");
      return;
    }
    try {
      await api.admin.togglePricingCampaign(camp.id);
      notifyDataChanged("pricing", "campaign_toggled", camp.id);
      toast.success(
        camp.active
          ? (language === "bn" ? "ক্যাম্পেইন পজ করা হয়েছে। স্বাভাবিক মূল্যে ফিরে গেছে।" : "Campaign deactivated. Reverted to standard pricing.")
          : (language === "bn" ? "ক্যাম্পেইন সক্রিয় করা হয়েছে!" : "Campaign activated!")
      );
      await loadPricingCampaigns();
    } catch (err: any) {
      toast.error(err.message || (language === "bn" ? "স্ট্যাটাস পরিবর্তন ব্যর্থ হয়েছে" : "Failed to toggle campaign status"));
    }
  };

  const handleDeleteCampaign = (camp: any) => {
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ক্যাম্পেইন মুছতে পারেন।" : "Access Denied: Only Super Admin can delete campaign.");
      return;
    }
    openDeleteConfirm({
      title: language === "bn" ? "প্রাইসিং ক্যাম্পেইন মুছুন" : "Delete Pricing Campaign",
      itemType: language === "bn" ? "প্রাইসিং ক্যাম্পেইন" : "Pricing Campaign",
      itemName: camp.name,
      warningText: language === "bn"
        ? "আপনি কি নিশ্চিতভাবে এই ক্যাম্পেইনটি মুছে ফেলতে চান? যদি এটি সক্রিয় থাকে, তবে লাইভ প্রাইসিং অবিলম্বে স্বাভাবিক মূল্যে ফিরে যাবে।"
        : "Are you sure you want to delete this campaign? If active, live pricing will immediately revert back to standard base prices.",
      confirmButtonText: language === "bn" ? "ক্যাম্পেইন মুছুন" : "Delete Campaign",
      onConfirm: async () => {
        try {
          await api.admin.deletePricingCampaign(camp.id);
          notifyDataChanged("pricing", "campaign_deleted", camp.id);
          toast.success(language === "bn" ? "ক্যাম্পেইন সফলভাবে মুছে ফেলা হয়েছে" : "Campaign deleted successfully");
          showDeleteSuccess(
            language === "bn" ? "ক্যাম্পেইন মুছে ফেলা হয়েছে!" : "Campaign Deleted!",
            language === "bn" ? "প্রাইসিং ক্যাম্পেইনটি স্থায়ীভাবে সরিয়ে নেওয়া হয়েছে।" : "The pricing campaign was permanently removed.",
            camp.name
          );
          await loadPricingCampaigns();
        } catch (err: any) {
          toast.error(err.message || (language === "bn" ? "ক্যাম্পেইন মুছতে ব্যর্থ হয়েছে" : "Failed to delete campaign"));
          throw err;
        }
      },
    });
  };


  // ---------------- Filter Computations ----------------
  // Only approved university learning assets belong in Materials & Exam Papers
  const approvedResources = useMemo(
    () => resources.filter((r) => !r.status || r.status === "APPROVED"),
    [resources]
  );

  // Pre-compute department statistics in one pass so modal & filter dropdowns never loop on keystrokes
  const departmentStatsMap = useMemo(() => {
    const map = new Map<string, DeptStatCount>();
    const bump = (deptRaw: any, key: keyof DeptStatCount) => {
      const code = ((typeof deptRaw === "string" ? deptRaw : "") || "CSE").trim().toUpperCase();
      if (!code) return;
      const curr = map.get(code) || { courses: 0, teachers: 0, resources: 0 };
      curr[key] += 1;
      map.set(code, curr);
    };
    courses.forEach((c) => bump(c.department, "courses"));
    teachers.forEach((t) => bump(t.department, "teachers"));
    approvedResources.forEach((r) => bump(r.course?.department || r.department, "resources"));
    return map;
  }, [courses, teachers, approvedResources]);

  const NOTE_AND_DOC_TYPES = useMemo(
    () => new Set(["NOTE", "DOC_NOTE", "QUESTION_COURSE_IN", "SYLLABUS", "PROJECT_LINK", "OTHERS"]),
    []
  );

  const filteredResources = useMemo(() => {
    const q = deferredResourceSearch.trim().toLowerCase();
    const deptFilterUpper = departmentFilter.toUpperCase();
    const facultyFilterStr = String(facultyFilterForMaterials);
    return approvedResources.filter((r) => {
      const matchSearch =
        !q ||
        r.title?.toLowerCase().includes(q) ||
        r.course?.code?.toLowerCase().includes(q) ||
        r.course?.title?.toLowerCase().includes(q) ||
        r.teacher?.name?.toLowerCase().includes(q) ||
        r.teacher?.initial?.toLowerCase().includes(q);
      const matchType =
        resourceTypeFilter === "ALL" ||
        r.type === resourceTypeFilter ||
        (resourceTypeFilter === "NOTES" && NOTE_AND_DOC_TYPES.has(r.type || "NOTE")) ||
        (resourceTypeFilter === "LABS" && Boolean(r.type && r.type.startsWith("LAB_"))) ||
        (resourceTypeFilter === "EXAMS" && (r.type === "MID_QUESTION" || r.type === "FINAL_QUESTION"));
      const resolvedDept = (r.course?.department || r.department || "CSE").trim().toUpperCase();
      const matchDept =
        departmentFilter === "ALL" ||
        resolvedDept === deptFilterUpper;
      const matchFaculty =
        facultyFilterForMaterials === "ALL" ||
        (r.teacher && String(r.teacher.id) === facultyFilterStr);
      return matchSearch && matchType && matchDept && matchFaculty;
    });
  }, [approvedResources, deferredResourceSearch, resourceTypeFilter, departmentFilter, facultyFilterForMaterials, NOTE_AND_DOC_TYPES]);

  // Resource Category KPIs (Single pass covering 100% of verified approved materials)
  const {
    totalMaterialsCount,
    lectureNotesCount,
    midQuestionsCount,
    finalQuestionsCount,
    examQuestionsCount,
    quizCtCount,
    labAssetsCount,
  } = useMemo(() => {
    let notes = 0;
    let mid = 0;
    let finalQ = 0;
    let quiz = 0;
    let labs = 0;
    for (const r of approvedResources) {
      if (r.type === "MID_QUESTION") mid++;
      else if (r.type === "FINAL_QUESTION") finalQ++;
      else if (r.type === "QUIZ_CT") quiz++;
      else if (r.type && r.type.startsWith("LAB_")) labs++;
      else notes++;
    }
    return {
      totalMaterialsCount: approvedResources.length,
      lectureNotesCount: notes,
      midQuestionsCount: mid,
      finalQuestionsCount: finalQ,
      examQuestionsCount: mid + finalQ,
      quizCtCount: quiz,
      labAssetsCount: labs,
    };
  }, [approvedResources]);

  const getDeptColorClass = (dept?: string) => {
    const code = normalizeDeptCode(dept);
    switch (code) {
      case "CSE":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
      case "EEE":
        return "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
      case "BBA":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
      case "ICT":
        return "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20";
      case "SWE":
        return "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20";
      case "PHR":
        return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
      case "ENG":
        return "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20";
      case "TEX":
        return "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20";
      case "LAW":
        return "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20";
      case "ARCH":
        return "bg-fuchsia-500/10 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/20";
      case "BNG":
        return "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 border-emerald-600/20";
      case "ECO":
        return "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20";
      default:
        return "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20";
    }
  };

  const getResourceTypeBadge = (type?: string) => {
    switch (type) {
      case "NOTE":
        return {
          label: "Lecture Note",
          className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        };
      case "MID_QUESTION":
        return {
          label: "Midterm Exam",
          className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
        };
      case "FINAL_QUESTION":
        return {
          label: "Final Exam",
          className: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20",
        };
      case "QUIZ_CT":
        return {
          label: "Quiz / CT",
          className: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
        };
      case "LAB_MANUAL":
        return {
          label: "Lab Manual",
          className: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
        };
      case "LAB_QUIZ":
        return {
          label: "Lab Quiz",
          className: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20",
        };
      case "LAB_FINAL":
        return {
          label: "Lab Final",
          className: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
        };
      case "LAB_REPORT":
        return {
          label: "Lab Report",
          className: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
        };
      case "LAB_HAND_NOTE":
        return {
          label: "Lab Note",
          className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
        };
      case "QUESTION_COURSE_IN":
        return {
          label: "Course-In",
          className: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20",
        };
      case "DOC_NOTE":
        return {
          label: "Doc Note",
          className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
        };
      case "PROJECT_LINK":
        return {
          label: "Project",
          className: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
        };
      case "SYLLABUS":
        return {
          label: "Syllabus",
          className: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20",
        };
      case "OTHERS":
        return {
          label: "Other Material",
          className: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
        };
      default:
        return {
          label: type || "Material",
          className: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20",
        };
    }
  };

  const filteredCourses = useMemo(() => {
    const q = deferredCourseSearch.toLowerCase();
    return courses.filter((c) => {
      const matchSearch =
        !q ||
        c.code?.toLowerCase().includes(q) ||
        c.title?.toLowerCase().includes(q) ||
        c.teachers?.some((t: any) => t.name?.toLowerCase().includes(q) || t.initial?.toLowerCase().includes(q));
      const matchDept =
        courseDeptFilter === "ALL" ||
        (c.department && c.department.toUpperCase() === courseDeptFilter.toUpperCase());
      const isLab = Boolean(c.lab || c.isLab);
      const matchType =
        courseTypeFilter === "ALL" ||
        (courseTypeFilter === "THEORY" && !isLab) ||
        (courseTypeFilter === "LAB" && isLab);
      const sem = Number(c.semester) || 1;
      const matchSem =
        courseSemesterGroup === "ALL" ||
        (courseSemesterGroup === "1-4" && sem >= 1 && sem <= 4) ||
        (courseSemesterGroup === "5-8" && sem >= 5 && sem <= 8) ||
        (courseSemesterGroup === "9-12" && sem >= 9 && sem <= 12);
      const isBatch72 = isBatch72Course(c.code);
      const matchBatch =
        adminBatchFilter === "ALL" ||
        (adminBatchFilter === "BATCH_72_PLUS" && isBatch72) ||
        (adminBatchFilter === "BATCH_60_71" && !isBatch72);
      return matchSearch && matchDept && matchType && matchSem && matchBatch;
    });
  }, [courses, deferredCourseSearch, courseDeptFilter, courseTypeFilter, courseSemesterGroup, adminBatchFilter]);

  const filteredTeachers = useMemo(() => {
    const q = deferredTeacherSearch.toLowerCase();
    return teachers.filter((t) => {
      const matchSearch =
        !q ||
        t.name?.toLowerCase().includes(q) ||
        t.initial?.toLowerCase().includes(q) ||
        t.designation?.toLowerCase().includes(q) ||
        t.room?.toLowerCase().includes(q) ||
        t.email?.toLowerCase().includes(q);
      const matchDept =
        teacherDeptFilter === "ALL" ||
        (t.department && t.department.toUpperCase() === teacherDeptFilter.toUpperCase());
      const matchCategory =
        teacherCategoryFilter === "ALL" ||
        (t.category && t.category.toUpperCase() === teacherCategoryFilter.toUpperCase());
      return matchSearch && matchDept && matchCategory;
    });
  }, [teachers, deferredTeacherSearch, teacherDeptFilter, teacherCategoryFilter]);

  const filteredDepartments = useMemo(() => {
    const q = departmentSearch.trim().toLowerCase();
    if (!q) return dynamicDepartments;
    return dynamicDepartments.filter((deptCode) => {
      const dbDept = dbDeptMap[deptCode];
      const meta = DEFAULT_DEPARTMENT_META[deptCode];
      const name = dbDept?.name || meta?.name || "";
      return deptCode.toLowerCase().includes(q) || name.toLowerCase().includes(q);
    });
  }, [dynamicDepartments, departmentSearch, dbDeptMap]);

  // Courses KPI metrics (Memoized single pass)
  const { theoryCoursesCount, labCoursesCount, totalCreditWeight } = useMemo(() => {
    let theory = 0;
    let lab = 0;
    let credits = 0;
    for (const c of courses) {
      if (c.lab || c.isLab) lab++;
      else theory++;
      credits += Number(c.credits) || 3;
    }
    return { theoryCoursesCount: theory, labCoursesCount: lab, totalCreditWeight: credits };
  }, [courses]);

  // Teachers KPI metrics (Memoized single pass)
  const { professorCount, lecturerCount, departmentsRepresentedCount } = useMemo(() => {
    let profs = 0;
    let lecs = 0;
    const deptSet = new Set<string>();
    for (const t of teachers) {
      const des = t.designation?.toLowerCase() || "";
      if (des.includes("prof")) profs++;
      if (des.includes("lecturer")) lecs++;
      if (t.department) deptSet.add(t.department.toUpperCase());
    }
    return { professorCount: profs, lecturerCount: lecs, departmentsRepresentedCount: deptSet.size };
  }, [teachers]);

  const pendingReviewsList = useMemo(() => adminReviews.filter((r) => r.status === "PENDING"), [adminReviews]);
  const pendingReviewsCount = pendingReviewsList.length;
  const filteredAdminReviews = useMemo(
    () => (reviewStatusFilter === "ALL" ? adminReviews : adminReviews.filter((r) => r.status === reviewStatusFilter)),
    [adminReviews, reviewStatusFilter]
  );

  // Paginated Data (Memoized)
  const totalResourcePages = Math.max(1, Math.ceil(filteredResources.length / RESOURCE_PAGE_SIZE));
  const safeResourcePage = Math.min(resourcePage, totalResourcePages);
  const paginatedResources = useMemo(
    () =>
      filteredResources.slice(
        (safeResourcePage - 1) * RESOURCE_PAGE_SIZE,
        safeResourcePage * RESOURCE_PAGE_SIZE
      ),
    [filteredResources, safeResourcePage]
  );

  const totalCoursePages = Math.max(1, Math.ceil(filteredCourses.length / COURSE_PAGE_SIZE));
  const paginatedCourses = useMemo(
    () =>
      filteredCourses.slice(
        (coursePage - 1) * COURSE_PAGE_SIZE,
        coursePage * COURSE_PAGE_SIZE
      ),
    [filteredCourses, coursePage]
  );

  const totalTeacherPages = Math.max(1, Math.ceil(filteredTeachers.length / TEACHER_PAGE_SIZE));
  const paginatedTeachers = useMemo(
    () =>
      filteredTeachers.slice(
        (teacherPage - 1) * TEACHER_PAGE_SIZE,
        teacherPage * TEACHER_PAGE_SIZE
      ),
    [filteredTeachers, teacherPage]
  );

  // Counts for Badges & KPI summaries (falls back accurately to backend stats until tab is opened)
  const isPaymentsLoaded = Boolean(loadedAdminTabs.payments);
  const isContributionsLoaded = Boolean(loadedAdminTabs.contributions);
  const isWaiversLoaded = Boolean(loadedAdminTabs.waivers);
  const isStaffLoaded = Boolean(loadedAdminTabs.staff);
  const isCoursesLoaded = Boolean(loadedAdminTabs.courses);
  const isTeachersLoaded = Boolean(loadedAdminTabs.teachers);
  const isResourcesLoaded = Boolean(loadedAdminTabs.resources);
  const isReviewsLoaded = Boolean(loadedAdminTabs.reviews);

  const pendingPaymentsCount = useMemo(
    () => (isPaymentsLoaded ? payments.filter((p) => p.status === "PENDING").length : (stats?.pendingPayments ?? 0)),
    [payments, isPaymentsLoaded, stats?.pendingPayments]
  );
  const approvedPaymentsCount = useMemo(() => payments.filter((p) => p.status === "APPROVED").length, [payments]);
  const rejectedPaymentsCount = useMemo(() => payments.filter((p) => p.status === "REJECTED").length, [payments]);
  const totalApprovedRevenue = useMemo(
    () => payments.filter((p) => p.status === "APPROVED").reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments]
  );

  const pendingContributionsCount = useMemo(
    () => (isContributionsLoaded ? contributions.filter((c) => c.status === "PENDING").length : (stats?.pendingContributions ?? 0)),
    [contributions, isContributionsLoaded, stats?.pendingContributions]
  );
  const approvedContributionsCount = useMemo(() => contributions.filter((c) => c.status === "APPROVED").length, [contributions]);
  const rejectedContributionsCount = useMemo(() => contributions.filter((c) => c.status === "REJECTED").length, [contributions]);

  const pendingWaiversCount = useMemo(
    () => (isWaiversLoaded ? waivers.filter((w) => w.status === "PENDING").length : (stats?.pendingWaivers ?? 0)),
    [waivers, isWaiversLoaded, stats?.pendingWaivers]
  );
  const approvedWaiversCount = useMemo(() => waivers.filter((w) => w.status === "APPROVED").length, [waivers]);
  const rejectedWaiversCount = useMemo(() => waivers.filter((w) => w.status === "REJECTED").length, [waivers]);

  const isSubscriptionActiveNow = (s: any, nowMs: number) => {
    if (!s || s.active === false || s.expired === true) return false;
    const endRaw = s.endDateIso || s.endDate;
    if (endRaw) {
      const endMs = new Date(endRaw).getTime();
      if (!Number.isNaN(endMs) && endMs <= nowMs) return false;
    }
    return true;
  };

  const sortByDateAndIdDesc = (list: any[], primaryField: "createdAt" | "startDate") => {
    const isoField = primaryField === "createdAt" ? "createdAtIso" : "startDateIso";
    return [...list].sort((a, b) => {
      const tA = new Date(a?.[isoField] || a?.[primaryField] || 0).getTime() || 0;
      const tB = new Date(b?.[isoField] || b?.[primaryField] || 0).getTime() || 0;
      if (tB !== tA) return tB - tA;
      return (Number(b?.id) || 0) - (Number(a?.id) || 0);
    });
  };

  const activeSubscribers = useMemo(() => {
    const nowMs = renderNowMs > 0 ? renderNowMs : Date.now();
    return sortByDateAndIdDesc(
      allSubscriptions.filter((s) => isSubscriptionActiveNow(s, nowMs)),
      "startDate"
    );
  }, [allSubscriptions, renderNowMs]);

  const inactiveSubscribers = useMemo(() => {
    const nowMs = renderNowMs > 0 ? renderNowMs : Date.now();
    return sortByDateAndIdDesc(
      allSubscriptions.filter((s) => !isSubscriptionActiveNow(s, nowMs)),
      "startDate"
    );
  }, [allSubscriptions, renderNowMs]);

  const matchesSubscriberSearch = (s: any, qRaw: string) => {
    if (!qRaw.trim()) return true;
    const q = qRaw.toLowerCase().trim();
    const name = (s.user?.name || "").toLowerCase();
    const email = (s.user?.email || "").toLowerCase();
    const studentId = (s.user?.studentId || "").toLowerCase();
    const phone = (s.senderPhone || s.paymentRequest?.senderPhone || s.user?.phone || "").toLowerCase();
    const trx = (s.transactionId || s.paymentRequest?.transactionId || "").toLowerCase();
    const plan = (s.planType || "").toLowerCase();
    return (
      name.includes(q) ||
      email.includes(q) ||
      studentId.includes(q) ||
      phone.includes(q) ||
      trx.includes(q) ||
      plan.includes(q)
    );
  };

  // Filtered Payments (strictly newest first DESC)
  const filteredPayments = useMemo(() => {
    if (
      paymentStatusFilter === "SUBSCRIBERS" ||
      paymentStatusFilter === "INACTIVE_SUBSCRIBERS" ||
      (paymentStatusFilter as string) === "CAMPAIGNS"
    ) {
      return [];
    }
    const matching = payments.filter((p) => {
      if (paymentStatusFilter !== "ALL") {
        if (p.status !== paymentStatusFilter) return false;
      }
      if (paymentSearch.trim()) {
        const q = paymentSearch.toLowerCase().trim();
        const studentName = (p.user?.name || "").toLowerCase();
        const studentEmail = (p.user?.email || "").toLowerCase();
        const studentId = (p.user?.studentId || "").toLowerCase();
        const trx = (p.transactionId || "").toLowerCase();
        const phone = (p.senderPhone || "").toLowerCase();
        const method = (p.paymentMethod || "").toLowerCase();
        const plan = (p.planType || "").toLowerCase();
        if (!studentName.includes(q) && !studentEmail.includes(q) && !studentId.includes(q) && !trx.includes(q) && !phone.includes(q) && !method.includes(q) && !plan.includes(q)) {
          return false;
        }
      }
      return true;
    });
    return sortByDateAndIdDesc(matching, "createdAt");
  }, [payments, paymentStatusFilter, paymentSearch]);

  // Filtered Active Subscribers (strictly newest first DESC)
  const filteredSubscribers = useMemo(() => {
    return activeSubscribers.filter((s) => matchesSubscriberSearch(s, paymentSearch));
  }, [activeSubscribers, paymentSearch]);

  // Filtered Inactive / Expired Subscribers (strictly newest first DESC)
  const filteredInactiveSubscribers = useMemo(() => {
    return inactiveSubscribers.filter((s) => matchesSubscriberSearch(s, paymentSearch));
  }, [inactiveSubscribers, paymentSearch]);

  // Filtered Flash Campaigns
  const filteredCampaigns = useMemo(() => {
    return pricingCampaigns.filter((camp) => {
      if (!paymentSearch.trim()) return true;
      const q = paymentSearch.toLowerCase().trim();
      const name = (camp.name || "").toLowerCase();
      const badge = (camp.badgeText || "").toLowerCase();
      const desc = (camp.description || "").toLowerCase();
      return name.includes(q) || badge.includes(q) || desc.includes(q);
    });
  }, [pricingCampaigns, paymentSearch]);

  const totalPaymentPages = Math.max(
    1,
    Math.ceil(
      (paymentStatusFilter === "CAMPAIGNS"
        ? filteredCampaigns.length
        : paymentStatusFilter === "SUBSCRIBERS"
        ? filteredSubscribers.length
        : paymentStatusFilter === "INACTIVE_SUBSCRIBERS"
        ? filteredInactiveSubscribers.length
        : filteredPayments.length) / PAYMENT_PAGE_SIZE
    )
  );

  const paginatedPayments = filteredPayments.slice(
    (paymentPage - 1) * PAYMENT_PAGE_SIZE,
    paymentPage * PAYMENT_PAGE_SIZE
  );

  const paginatedSubscribers = filteredSubscribers.slice(
    (paymentPage - 1) * PAYMENT_PAGE_SIZE,
    paymentPage * PAYMENT_PAGE_SIZE
  );

  const paginatedInactiveSubscribers = filteredInactiveSubscribers.slice(
    (paymentPage - 1) * PAYMENT_PAGE_SIZE,
    paymentPage * PAYMENT_PAGE_SIZE
  );

  const paginatedCampaigns = filteredCampaigns.slice(
    (paymentPage - 1) * PAYMENT_PAGE_SIZE,
    paymentPage * PAYMENT_PAGE_SIZE
  );

  const visibleDirectoryUsers = isSuperAdmin
    ? staffList
    : staffList.filter((u) => u.role === "ROLE_STUDENT");
  const studentUsersCount = visibleDirectoryUsers.filter((u) => u.role === "ROLE_STUDENT").length;
  const staffUsersCount = isSuperAdmin
    ? visibleDirectoryUsers.filter((u) => u.role !== "ROLE_STUDENT").length
    : 0;

  const filteredUsers = visibleDirectoryUsers.filter((u) => {
    const term = userSearch.toLowerCase().trim();
    if (term) {
      const matchName = u.name?.toLowerCase().includes(term);
      const matchEmail = u.email?.toLowerCase().includes(term);
      const matchStudentId = u.studentId?.toLowerCase().includes(term);
      if (!matchName && !matchEmail && !matchStudentId) return false;
    }

    if (isSuperAdmin) {
      if (userRoleCategory === "STUDENTS" && u.role !== "ROLE_STUDENT") return false;
      if (userRoleCategory === "STAFF" && u.role === "ROLE_STUDENT") return false;
      if (userSpecificRole !== "ALL" && u.role !== userSpecificRole) return false;
    }

    if (userStatusFilter === "ACTIVE" && u.enabled === false) return false;
    if (userStatusFilter === "BLOCKED" && u.enabled !== false) return false;

    return true;
  });

  const totalStaffPages = Math.max(1, Math.ceil(filteredUsers.length / STAFF_PAGE_SIZE));
  const paginatedStaff = filteredUsers.slice(
    (staffPage - 1) * STAFF_PAGE_SIZE,
    staffPage * STAFF_PAGE_SIZE
  );

  // Filtered Contributions
  const filteredContributions = useMemo(() => {
    return contributions.filter((c) => {
      if (contributionStatusFilter !== "ALL") {
        if (c.status !== contributionStatusFilter) return false;
      }
      if (contributionSearch.trim()) {
        const q = contributionSearch.toLowerCase().trim();
        const title = (c.uploadedResource?.title || "").toLowerCase();
        const code = (c.uploadedResource?.course?.code || c.courseCode || "").toLowerCase();
        const dept = (c.uploadedResource?.department || c.uploadedResource?.course?.department || "").toLowerCase();
        const uploader = (c.user?.name || "").toLowerCase();
        const email = (c.user?.email || "").toLowerCase();
        const teacher = (c.uploadedResource?.teacher?.name || c.uploadedResource?.teacher?.initial || "").toLowerCase();
        if (!title.includes(q) && !code.includes(q) && !dept.includes(q) && !uploader.includes(q) && !email.includes(q) && !teacher.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [contributions, contributionStatusFilter, contributionSearch]);

  const totalContributionPages = Math.max(1, Math.ceil(filteredContributions.length / CONTRIBUTION_PAGE_SIZE));
  const paginatedContributions = filteredContributions.slice(
    (contributionPage - 1) * CONTRIBUTION_PAGE_SIZE,
    contributionPage * CONTRIBUTION_PAGE_SIZE
  );

  // Filtered Waivers (strictly newest first DESC)
  const filteredWaivers = useMemo(() => {
    const filtered = waivers.filter((w) => {
      if (waiverStatusFilter !== "ALL") {
        if (w.status !== waiverStatusFilter) return false;
      }
      if (waiverSearch.trim()) {
        const q = waiverSearch.toLowerCase().trim();
        const name = (w.user?.name || "").toLowerCase();
        const email = (w.user?.email || "").toLowerCase();
        const studentId = (w.studentId || "").toLowerCase();
        const reason = (w.reason || "").toLowerCase();
        if (!name.includes(q) && !email.includes(q) && !studentId.includes(q) && !reason.includes(q)) {
          return false;
        }
      }
      return true;
    });
    return sortByDateAndIdDesc(filtered, "createdAt");
  }, [waivers, waiverStatusFilter, waiverSearch]);

  const totalWaiverPages = Math.max(1, Math.ceil(filteredWaivers.length / WAIVER_PAGE_SIZE));
  const paginatedWaivers = filteredWaivers.slice(
    (waiverPage - 1) * WAIVER_PAGE_SIZE,
    waiverPage * WAIVER_PAGE_SIZE
  );

  // Notice Board Computations
  const filteredNotices = notices.filter((n) => {
    const q = noticeSearch.toLowerCase().trim();
    const matchesSearch =
      q === "" ||
      (n.text && n.text.toLowerCase().includes(q)) ||
      (n.link && n.link.toLowerCase().includes(q));
    const matchesType = noticeTypeFilter === "ALL" || n.type === noticeTypeFilter;
    return matchesSearch && matchesType;
  });

  const totalNoticePages = Math.max(1, Math.ceil(filteredNotices.length / NOTICE_PAGE_SIZE));
  const paginatedNotices = filteredNotices.slice(
    (noticePage - 1) * NOTICE_PAGE_SIZE,
    noticePage * NOTICE_PAGE_SIZE
  );

  const totalReviewPages = Math.max(1, Math.ceil(filteredAdminReviews.length / REVIEW_PAGE_SIZE));
  const paginatedReviews = filteredAdminReviews.slice(
    (reviewPage - 1) * REVIEW_PAGE_SIZE,
    reviewPage * REVIEW_PAGE_SIZE
  );

  // Clamp pagination whenever queue items are approved/rejected/deleted
  useEffect(() => {
    if (paymentPage <= totalPaymentPages) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setPaymentPage(totalPaymentPages);
    });
    return () => {
      active = false;
    };
  }, [paymentPage, totalPaymentPages]);

  useEffect(() => {
    if (contributionPage <= totalContributionPages) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setContributionPage(totalContributionPages);
    });
    return () => {
      active = false;
    };
  }, [contributionPage, totalContributionPages]);

  useEffect(() => {
    if (waiverPage <= totalWaiverPages) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setWaiverPage(totalWaiverPages);
    });
    return () => {
      active = false;
    };
  }, [waiverPage, totalWaiverPages]);

  useEffect(() => {
    if (reviewPage <= totalReviewPages) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setReviewPage(totalReviewPages);
    });
    return () => {
      active = false;
    };
  }, [reviewPage, totalReviewPages]);

  // Total strictly-PENDING items requiring immediate administrative action
  const totalPendingActionItems =
    (isSuperAdmin ? pendingPaymentsCount : 0) +
    pendingContributionsCount +
    pendingWaiversCount +
    pendingReviewsCount;

  // ---------------- Route Guard (placed strictly after all React hooks) ----------------
  // 1. Session is currently loading or hydrating
  if (isLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-900 text-white space-y-4">
        <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-400">Verifying administrator credentials...</p>
      </div>
    );
  }

  // 2. Unauthenticated user (not logged in or during logout transition)
  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto py-32 px-4 text-center space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 mx-auto flex items-center justify-center shadow-lg">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Admin Authentication Required</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Please sign in with your verified Southeast University faculty or administrator account to access NoteLagbe HQ.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-bold text-xs bg-blue-600 text-white hover:bg-blue-700 shadow-md transition-all cursor-pointer"
          >
            Sign In to Console
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-all"
          prefetch={false}>
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  // 3. Authenticated user, but account is a public student account (ROLE_STUDENT)
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto py-32 px-4 text-center space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center shadow-lg">
          <Lock className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900 dark:text-white">Admin Access Restricted</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            This console is strictly restricted to Southeast University faculty and system administrators.
            Public student accounts cannot access administrative controls.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setShowAuthModal(true)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-blue-600 text-white hover:bg-blue-700 transition-all shadow-md cursor-pointer"
          >
            Switch to Admin Account
          </button>
          <Link
            href="/dashboard"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-all"
          prefetch={false}>
            Go to Student Dashboard
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-all"
          prefetch={false}>
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-slate-100 dark:bg-[#0a0f1d] text-slate-900 dark:text-slate-100 flex flex-col antialiased transition-colors duration-200">
      
      {/* ========================================================================= */}
      {/* 1. TOP UNIFIED EXECUTIVE ADMIN HEADER (64px / h-16)                       */}
      {/* ========================================================================= */}
      <header className="h-16 shrink-0 bg-white dark:bg-[#0d1527] border-b border-slate-200 dark:border-slate-800/80 px-3 sm:px-6 flex items-center justify-between z-40 transition-colors">
        {/* Left: Mobile Toggle, Brand & Breadcrumb */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="lg:hidden p-1.5 sm:p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Toggle Menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <BrandLogo variant="admin" size="sm" showTagline={false} className="shrink-0" />

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-2 hidden md:block" />

          <div className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 truncate">
            <span>Admin Console</span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span className="text-blue-600 dark:text-blue-400 font-bold capitalize">
              {activeTab === "overview"
                ? "Executive Dashboard"
                : activeTab === "analytics"
                ? "Reports & Platform Analytics"
                : activeTab === "departments"
                ? "Departments & Academic Units"
                : activeTab === "resources"
                ? "Materials & Exam Papers"
                : activeTab === "courses"
                ? "Courses Directory"
                : activeTab === "teachers"
                ? "Faculty Directory"
                : activeTab === "payments"
                ? "Subscription Payments"
                : activeTab === "contributions"
                ? "Student Submissions"
                : activeTab === "waivers"
                ? "Financial Waivers"
                : activeTab === "reviews"
                ? "Faculty Reviews Moderation"
                : activeTab === "notices"
                ? "Campus Notice Board"
                : activeTab === "chat"
                ? "Campus Live Chatroom Moderation"
                : activeTab === "staff"
                ? "User Accounts & RBAC"
                : activeTab === "activityLogs"
                ? "Security & Activity Logs"
                : activeTab === "sectionGroups"
                ? "Open Credit Section Groups Hub"
                : "System Settings"}
            </span>
          </div>
        </div>

        {/* Right: Quick Action, Refresh, Notifications, Lang, Theme, User Profile */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {activeTab === "departments" && (
            <button
              onClick={openAddDepartmentModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
              title="Add Department"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Department</span>
            </button>
          )}

          {activeTab === "resources" && (
            <button
              onClick={openNewResourceModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
              title="Upload Material"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Upload Material</span>
            </button>
          )}

          {activeTab === "courses" && (
            <button
              onClick={openNewCourseModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
              title="Add Course"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Course</span>
            </button>
          )}

          {activeTab === "teachers" && (
            <div className="hidden sm:flex items-center gap-1.5 sm:gap-2">
              <button
                onClick={handleSyncCseFaculties}
                disabled={syncingCse}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                title="Sync CSE Faculty directly from official website (cse.seu.edu.bd/cse-faculties-staff)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingCse ? "animate-spin text-emerald-500" : ""}`} />
                <span className="hidden md:inline">{syncingCse ? "Syncing..." : "⚡ Sync Official CSE"}</span>
              </button>
              <button
                onClick={openNewTeacherModal}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
                title="Add Faculty"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Add Faculty</span>
              </button>
            </div>
          )}

          {activeTab === "notices" && (
            <button
              onClick={openNewNoticeModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
              title="Add Notice"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Notice</span>
            </button>
          )}

          {activeTab === "staff" && (
            <button
              onClick={() => {
                setStaffRole(isSuperAdmin ? "ROLE_ADMIN" : "ROLE_STUDENT");
                setStaffStudentId("");
                setShowStaffModal(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-500 shadow-sm transition-all"
              title={isSuperAdmin ? "Add User / Staff" : "Add Student"}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isSuperAdmin ? "Add User / Staff" : "Add Student"}</span>
            </button>
          )}

          <button
            onClick={() => loadAllAdminData(true)}
            disabled={loading}
            className="hidden sm:inline-flex p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors border border-slate-200 dark:border-slate-700/60"
            title="Refresh All Data"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>

          <NotificationBell />

          <button
            onClick={toggleLanguage}
            className="hidden sm:inline-flex px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
            title="Toggle Language"
          >
            {language === "bn" ? "বাং" : "EN"}
          </button>

          {/* Day / Night Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center shrink-0 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors shadow-sm cursor-pointer active:scale-95"
            title={isDark ? "Switch to Day Mode (Light)" : "Switch to Night Mode (Dark)"}
            aria-label="Toggle Day / Night Mode"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-500 shrink-0 hover:rotate-45 transition-transform" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0 hover:-rotate-12 transition-transform" />
            )}
          </button>

          {/* Interactive Executive Profile & Session Dropdown */}
          <div className="relative pl-2 sm:pl-3 border-l border-slate-200 dark:border-slate-800" ref={profileDropdownRef}>
            <button
              onClick={() => {
                if (!profileDropdownOpen && typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setProfileDropdownOpen((prev) => !prev);
              }}
              className={`flex items-center gap-1.5 lg:gap-2.5 p-1 lg:px-2.5 lg:py-1.5 rounded-2xl transition-all duration-150 border cursor-pointer select-none ${
                profileDropdownOpen
                  ? "bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 shadow-sm"
                  : "border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:border-slate-200 dark:hover:border-slate-700/60"
              }`}
              title="Admin Account & Session Options"
              aria-expanded={profileDropdownOpen}
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shadow-sm overflow-hidden shrink-0">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name ? user.name[0]?.toUpperCase() : "A"
                )}
              </div>
              <div className="hidden lg:block text-left">
                <div className="text-xs font-bold text-slate-900 dark:text-white leading-none truncate max-w-[130px]">
                  {user?.name || "Admin"}
                </div>
                <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-bold leading-none mt-1 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{user?.role?.replace("ROLE_", "") || "ADMIN"}</span>
                </div>
              </div>
              <ChevronDown
                className={`hidden lg:block w-3.5 h-3.5 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
                  profileDropdownOpen ? "rotate-180 text-blue-500" : ""
                }`}
              />
            </button>

            {/* Dropdown Menu Panel & Event-Capturing Backdrop */}
            {profileDropdownOpen && (
              <>
                {/* Full-screen backdrop to intercept outside clicks/taps and prevent background click-through */}
                <div
                  className="fixed inset-0 z-40 bg-black/10 dark:bg-black/25 backdrop-blur-[0.5px] transition-opacity animate-in fade-in duration-150 cursor-default"
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setProfileDropdownOpen(false);
                  }}
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setProfileDropdownOpen(false);
                  }}
                  aria-hidden="true"
                />
                <div
                  className="absolute right-0 top-full mt-2 w-72 sm:w-80 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 space-y-1.5 text-xs select-none"
                >
                {/* User Info Header Card */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-base flex items-center justify-center shrink-0 shadow-md shadow-purple-500/20 overflow-hidden">
                    {user?.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      user?.name ? user.name[0]?.toUpperCase() : "A"
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-sm text-slate-900 dark:text-white truncate">
                      {user?.name || "Administrator"}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {user?.email || "—"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="font-mono text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                        {user?.role?.replace("ROLE_", "") || "SUPER_ADMIN"}
                      </span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Online
                      </span>
                    </div>
                  </div>
                </div>

                {/* Quick Navigation Items */}
                <div className="p-1 space-y-0.5">
                  <button
                    onClick={() => {
                      setActiveTab("overview");
                      setProfileDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-colors font-semibold ${
                      activeTab === "overview"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-blue-500" />
                    <span>Executive Overview</span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab("settings");
                      setProfileDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-colors font-semibold ${
                      activeTab === "settings"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <Settings className="w-4 h-4 text-purple-500" />
                    <div className="flex items-center justify-between flex-1">
                      <span>System Settings & Profile</span>
                      <span className="text-[10px] text-slate-400 font-normal">Edit info</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab("staff");
                      setProfileDropdownOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-colors font-semibold ${
                      activeTab === "staff"
                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>User Directory & Access Control</span>
                  </button>

                  <Link
                    href="/"
                    prefetch={false}
                    target="_blank"
                    onClick={() => setProfileDropdownOpen(false)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors font-semibold"
                  >
                    <div className="flex items-center gap-2.5">
                      <ExternalLink className="w-4 h-4 text-indigo-500" />
                      <span>View Public Website</span>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono">SEU Live</span>
                  </Link>
                </div>

                {/* Mobile Quick Toggles: Language & Theme */}
                <div className="sm:hidden p-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Language:</span>
                    <button
                      type="button"
                      onClick={toggleLanguage}
                      className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-blue-600 dark:text-blue-400 shadow-2xs cursor-pointer"
                    >
                      {language === "bn" ? "🇧🇩 বাংলা" : "🇺🇸 English"}
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Theme:</span>
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs cursor-pointer"
                    >
                      {isDark ? (
                        <>
                          <Sun className="w-3.5 h-3.5 text-amber-500" />
                          <span>Light Mode</span>
                        </>
                      ) : (
                        <>
                          <Moon className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Dark Mode</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-slate-200 dark:border-slate-800 my-1" />

                {/* Logout Action */}
                <div className="p-1">
                  <button
                    onClick={async () => {
                      setProfileDropdownOpen(false);
                      await Promise.resolve(logout(false));
                      if (typeof window !== "undefined") {
                        window.location.replace("/");
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold transition-all group cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <LogOut className="w-3.5 h-3.5" />
                    </div>
                    <div className="text-left flex-1">
                      <p className="leading-tight">Log Out</p>
                      <p className="text-[10px] font-normal text-slate-400 dark:text-slate-500">Securely sign out of NoteLagbe HQ</p>
                    </div>
                  </button>
                </div>
              </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* 2. BODY WRAPPER: FIXED SIDEBAR + INDEPENDENT SCROLLING CONTENT            */}
      {/* ========================================================================= */}
      <div className="flex-1 flex min-h-0 overflow-hidden">

        {/* Left Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 bg-white dark:bg-[#0d1527] border-r border-slate-200 dark:border-slate-800/80 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:w-72 lg:h-full shrink-0 ${
            mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
        <div className="flex flex-col h-full overflow-y-auto">
          {/* Mobile Drawer Header with Logo & Close Button */}
          <div className="lg:hidden p-4 px-5 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/40">
            <BrandLogo variant="admin" size="sm" showTagline={false} />
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close Admin Sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Live System Indicator */}
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800/60 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">Live Management</span>
            </div>
            <span className="font-mono text-slate-700 dark:text-slate-400 bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700/60 font-bold">
              {user?.role?.replace("ROLE_", "")}
            </span>
          </div>

          {/* Navigation Links */}
          <nav className="p-4 space-y-6 flex-1 text-xs font-semibold">
            
            {/* Group: CORE DASHBOARD */}
            <div>
              <div className="px-3 mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Dashboard & Analytics
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab("overview");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "overview"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Dashboard Overview</span>
                  </div>
                  {totalPendingActionItems > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-black">
                      {totalPendingActionItems}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab("analytics");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "analytics"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                    <span>{language === "bn" ? "রিপোর্ট ও অ্যানালিটিক্স" : "Reports & Analytics"}</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                    KPIs
                  </span>
                </button>
              </div>
            </div>

            {/* Group: ACADEMIC DIRECTORIES & CRUD */}
            <div>
              <div className="px-3 mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Academic Management
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab("departments");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "departments"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Building2 className="w-4 h-4" />
                    <span>Departments & Units</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                    {dynamicDepartments.length}
                  </span>
                </button>



                <button
                  onClick={() => {
                    setActiveTab("courses");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "courses"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <GraduationCap className="w-4 h-4" />
                    <span>Courses Directory</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                    {isCoursesLoaded ? courses.length : (stats?.totalCourses ?? courses.length)}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("teachers");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "teachers"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4" />
                    <span>Faculty Directory</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                    {isTeachersLoaded ? teachers.length : (stats?.totalTeachers ?? teachers.length)}
                  </span>
                </button>


                <button
                  onClick={() => {
                    setActiveTab("resources");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "resources"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <BookOpen className="w-4 h-4" />
                    <span>Materials & Exams</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                    {isResourcesLoaded ? totalMaterialsCount : (stats?.totalResources ?? totalMaterialsCount)}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("advising");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "advising"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4" />
                    <span>UMS Advising Catalog</span>
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold">
                    SEU
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("sectionGroups");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "sectionGroups"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4 text-cyan-400" />
                    <span>{language === "bn" ? "সেকশন গ্রুপ হাব" : "Section Groups Hub"}</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-lg font-bold ${
                      activeTab === "sectionGroups"
                        ? "bg-blue-700/60 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                    }`}
                  >
                    {sectionGroupsCount}
                  </span>
                </button>
              </div>
            </div>

            {/* Group: VERIFICATION QUEUES */}
            <div>
              <div className="px-3 mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Student Verification Queues
              </div>
              <div className="space-y-1">
                {isSuperAdmin && (
                  <button
                    onClick={() => {
                      setActiveTab("payments");
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                      activeTab === "payments"
                        ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-4 h-4" />
                      <span>Subscription Payments</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-lg ${
                        pendingPaymentsCount > 0
                          ? "bg-amber-500 text-black font-extrabold animate-pulse"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                      }`}
                    >
                      {pendingPaymentsCount}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setActiveTab("contributions");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "contributions"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4" />
                    <span>Student Submissions</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-lg ${
                      pendingContributionsCount > 0
                        ? "bg-emerald-500 text-white font-extrabold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                    }`}
                  >
                    {pendingContributionsCount}
                  </span>
                </button>

                {isSuperAdmin && (
                  <button
                    onClick={() => {
                      setActiveTab("waivers");
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                      activeTab === "waivers"
                        ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Award className="w-4 h-4" />
                      <span>Financial Waivers</span>
                    </div>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-lg ${
                        pendingWaiversCount > 0
                          ? "bg-purple-500 text-white font-extrabold"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                      }`}
                    >
                      {pendingWaiversCount}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setActiveTab("reviews");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "reviews"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Star className="w-4 h-4" />
                    <span>Faculty Reviews</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-lg ${
                      pendingReviewsCount > 0
                        ? "bg-amber-500 text-black font-extrabold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                    }`}
                  >
                    {pendingReviewsCount}
                  </span>
                </button>
              </div>
            </div>

            {/* Group: ACCESS & CONFIG */}
            <div>
              <div className="px-3 mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Security & Platform
              </div>
              <div className="space-y-1">
                <button
                  onClick={() => {
                    setActiveTab("notices");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "notices"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Megaphone className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                    <span>Campus Notice Board</span>
                  </div>
                  <span
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-lg ${
                      notices.filter((n) => n.active).length > 0
                        ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/30"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent"
                    }`}
                  >
                    {notices.filter((n) => n.active).length} active
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("chat");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "chat"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <MessageSquare className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />
                    <span>Live Chat Moderation</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 font-bold border border-cyan-500/30">
                    {chatMessages.length} msgs
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("staff");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "staff"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4" />
                    <span>User Accounts & RBAC</span>
                  </div>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                    {isStaffLoaded ? visibleDirectoryUsers.length : (stats?.totalUsers ?? visibleDirectoryUsers.length)}
                  </span>
                </button>

                {isSuperAdmin && (
                  <button
                    onClick={() => {
                      setActiveTab("activityLogs");
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                      activeTab === "activityLogs"
                        ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Activity className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                      <span>Security & Activity Logs</span>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
                      {activityLogsTotalCount > 0 ? activityLogsTotalCount : "Live"}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setActiveTab("settings");
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${
                    activeTab === "settings"
                      ? "bg-blue-600 text-white font-bold shadow-md shadow-blue-600/25"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Settings className="w-4 h-4" />
                    <span>System Settings</span>
                  </div>
                  <span className={`w-2 h-2 rounded-full ${
                    !emailNotificationsEnabled
                      ? "bg-slate-600"
                      : smtpConfigured
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`} />
                </button>
              </div>
            </div>
          </nav>

          {/* Footer User Card */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-900/40 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name?.charAt(0) || "A"
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name || "Administrator"}</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <Link
                href="/"
                target="_blank"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors border border-slate-200 dark:border-slate-700/60 shadow-2xs"
              prefetch={false}>
                <span>View Public Site</span>
                <ExternalLink className="w-3 h-3 text-slate-500 dark:text-slate-400" />
              </Link>
              <button
                onClick={async () => {
                  await Promise.resolve(logout(false));
                  if (typeof window !== "undefined") {
                    window.location.replace("/");
                  }
                }}
                className="p-2 rounded-xl bg-white hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/60 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition-colors border border-slate-200 dark:border-slate-700/60 shadow-2xs cursor-pointer"
                title="Log out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Backdrop for mobile sidebar */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN ADMIN PORTAL CONTENT AREA                                         */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto bg-slate-50/70 dark:bg-[#0a0f1d] transition-colors">
        
        {/* Section In-Page Title Header */}
        <div className="px-4 sm:px-8 pt-5 sm:pt-6 pb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              {activeTab === "overview" && "Executive Overview & Health"}
              {activeTab === "analytics" && "Reports & Platform Analytics"}
              {activeTab === "departments" && "Departments & Academic Units Management"}
              {activeTab === "courses" && "Academic Course Catalog Directory"}
              {activeTab === "teachers" && "Faculty Member Directory & Profiles"}
              {activeTab === "resources" && "Materials & Question Papers Management"}
              {activeTab === "payments" && "Student Subscription Payment Verifications"}
              {activeTab === "contributions" && "Peer Crowdsourcing Submissions & Rewards"}
              {activeTab === "waivers" && "Financial Aid & Hardship Waiver Requests"}
              {activeTab === "reviews" && "Student Feedback & Evaluation Moderation"}
              {activeTab === "notices" && "Campus Live Notice Board & Alerts"}
              {activeTab === "chat" && "SEU Campus Live Chatroom Moderation"}
              {activeTab === "staff" && "User Directory & Access Control (RBAC)"}
              {activeTab === "settings" && "Platform Configuration & SMTP Notifications"}
              {activeTab === "advising" && "Southeast University Advising Table & Routine Catalog"}
              {activeTab === "sectionGroups" && "Open Credit Section Groups Management & Moderation"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {activeTab === "overview" && "Real-time key performance indicators and university operational metrics."}
              {activeTab === "analytics" && "Real-time visual telemetry, financial velocity curves, subscription metrics, cohort acquisition, and academic asset distribution."}
              {activeTab === "departments" && "Manage university departments, faculty programs, curriculum allocations, and archives."}
              {activeTab === "courses" && "Create, update, and manage official SEU courses and syllabus metadata."}
              {activeTab === "teachers" && "Add new instructors, manage faculty designations, and update rooms & emails."}
              {activeTab === "resources" && "Search, edit, verify, and remove learning assets and examination archives."}
              {activeTab === "payments" && "Verify bKash / Nagad transaction IDs and approve student premium access."}
              {activeTab === "contributions" && "Review student uploads and grant 2 free course access rewards."}
              {activeTab === "waivers" && "Review and approve student financial hardship exemption applications."}
              {activeTab === "reviews" && "Moderate student ratings and course / teacher feedback submissions."}
              {activeTab === "notices" && "Broadcast real-time single-line ticker alerts, schedule news, and urgent campus announcements to the homepage."}
              {activeTab === "chat" && "Monitor live student conversations, voice notes, 24-hour pinned announcements, and enforce anti-harassment user blocking."}
              {activeTab === "staff" &&
                (isSuperAdmin
                  ? "Manage university student profiles, course managers, and administrative RBAC staff credentials."
                  : "Manage university student profiles, access statuses, and verified academic credentials.")}
              {activeTab === "settings" && "Configure university system alerts, SMTP server, and platform policies."}
              {activeTab === "advising" && "Import official SEU UMS advising schedule HTML (up to 10MB) and manage course sections."}
              {activeTab === "sectionGroups" && "Moderate student classroom & WhatsApp/Messenger section groups, track join clicks, configure retention auto-expiry, and manage section updates."}
            </p>
          </div>
        </div>

        {/* Dynamic Section Content */}
        <main className="p-4 sm:p-8 space-y-8 flex-1">
          
          {/* ========================================================================= */}
          {/* TAB: OVERVIEW (EXECUTIVE DASHBOARD)                                       */}
          {/* ========================================================================= */}
          {activeTab === "overview" && (
            <div className="space-y-8">
              
              {/* Alert Banner for pending tasks */}
              {totalPendingActionItems > 0 && (
                <div className="p-5 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-amber-950 dark:text-amber-200">
                        {totalPendingActionItems} Action {totalPendingActionItems === 1 ? "Item" : "Items"} Requiring Administrative Review
                      </h3>
                      <p className="text-xs text-amber-800 dark:text-amber-400/80 mt-0.5">
                        {isSuperAdmin ? `${pendingPaymentsCount} pending payments • ` : ""}
                        {pendingContributionsCount} material submissions • {pendingWaiversCount} financial waivers • {pendingReviewsCount} reviews to moderate
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {isSuperAdmin && pendingPaymentsCount > 0 && (
                      <button
                        onClick={() => {
                          setPaymentStatusFilter("PENDING");
                          setActiveTab("payments");
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-black hover:bg-amber-400 transition-colors shadow-sm"
                      >
                        Review Payments ({pendingPaymentsCount})
                      </button>
                    )}
                    {pendingContributionsCount > 0 && (
                      <button
                        onClick={() => {
                          setContributionStatusFilter("PENDING");
                          setActiveTab("contributions");
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors shadow-sm"
                      >
                        Verify Submissions ({pendingContributionsCount})
                      </button>
                    )}
                    {pendingWaiversCount > 0 && (
                      <button
                        onClick={() => {
                          setWaiverStatusFilter("PENDING");
                          setActiveTab("waivers");
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600 text-white hover:bg-purple-500 transition-colors shadow-sm"
                      >
                        Review Waivers ({pendingWaiversCount})
                      </button>
                    )}
                    {pendingReviewsCount > 0 && (
                      <button
                        onClick={() => {
                          setReviewStatusFilter("PENDING");
                          setActiveTab("reviews");
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-amber-100 text-amber-900 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700 transition-colors border border-amber-500/30 shadow-xs"
                      >
                        Moderate Reviews ({pendingReviewsCount})
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Top KPI Cards Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                
                {/* 1. Academic Materials */}
                <div
                  onClick={() => setActiveTab("resources")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800/90 shadow-sm hover:border-blue-500/50 cursor-pointer transition-all space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Materials & Exams</span>
                    <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <BookOpen className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{isResourcesLoaded ? totalMaterialsCount : (stats?.totalResources ?? totalMaterialsCount)}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                      <span>Notes & question papers</span>
                      <ArrowUpRight className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                </div>

                {/* 2. Active Courses */}
                <div
                  onClick={() => setActiveTab("courses")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800/90 shadow-sm hover:border-indigo-500/50 cursor-pointer transition-all space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Catalog Courses</span>
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{isCoursesLoaded ? courses.length : (stats?.totalCourses ?? courses.length)}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                      <span>Full curriculum</span>
                      <ArrowUpRight className="w-3 h-3 text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                </div>

                {/* 3. Faculty Members */}
                <div
                  onClick={() => setActiveTab("teachers")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800/90 shadow-sm hover:border-purple-500/50 cursor-pointer transition-all space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Faculty Members</span>
                    <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <div>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{isTeachersLoaded ? teachers.length : (stats?.totalTeachers ?? teachers.length)}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                      <span>Instructors & professors</span>
                      <ArrowUpRight className="w-3 h-3 text-purple-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                </div>

                {/* 4. Subscriptions / Payments (SUPER ADMIN ONLY) or Student Community */}
                {isSuperAdmin ? (
                  <div
                    onClick={() => setActiveTab("payments")}
                    className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800/90 shadow-sm hover:border-emerald-500/50 cursor-pointer transition-all space-y-3 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pending Payments</span>
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <CreditCard className="w-4 h-4" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{pendingPaymentsCount}</div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                        <span>{pendingPaymentsCount > 0 ? "Awaiting bKash/Nagad approval" : "Manual bKash/Nagad • All clear"}</span>
                        <ArrowUpRight className="w-3 h-3 text-emerald-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => setActiveTab("staff")}
                    className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800/90 shadow-sm hover:border-blue-500/50 cursor-pointer transition-all space-y-3 group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Student Community</span>
                      <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Users className="w-4 h-4" />
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{isStaffLoaded ? studentUsersCount : (stats?.totalStudents ?? studentUsersCount)}</div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                        <span>Active Students</span>
                        <ArrowUpRight className="w-3 h-3 text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </p>
                    </div>
                  </div>
                )}

              </div>

              {/* Second Row: Management Shortcuts Hub */}
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">Administrative Actions Hub</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Quickly provision resources, manage curriculum, and grant student access.</p>
                  </div>
                  <span className="text-[11px] font-bold text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-lg border border-blue-500/20">
                    Full CRUD Activated
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <button
                    onClick={openNewResourceModal}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-left transition-all space-y-2 group shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-blue-600/10 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Plus className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-white">Upload New Material</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Add lecture slides, midterm or final questions</p>
                    </div>
                  </button>

                  <button
                    onClick={openNewCourseModal}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-left transition-all space-y-2 group shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-indigo-600/10 dark:bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-white">Create New Course</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Add code, credits, lab status, and syllabus</p>
                    </div>
                  </button>

                  <button
                    onClick={openNewTeacherModal}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-left transition-all space-y-2 group shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-purple-600/10 dark:bg-purple-600/20 text-purple-600 dark:text-purple-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-white">Add Faculty Profile</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Register initials, room, photo, and designations</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setStaffRole(isSuperAdmin ? "ROLE_ADMIN" : "ROLE_STUDENT");
                      setStaffStudentId("");
                      setShowStaffModal(true);
                    }}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-800 text-left transition-all space-y-2 group shadow-xs"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-600/10 dark:bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                      {isSuperAdmin ? <ShieldCheck className="w-4 h-4" /> : <GraduationCap className="w-4 h-4" />}
                    </div>
                    <div>
                      <p className="font-bold text-xs text-slate-900 dark:text-white">
                        {isSuperAdmin ? "Provision Staff Member" : "Register Student"}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {isSuperAdmin
                          ? "Authorize Admins or Course Managers"
                          : "Register verified Southeast University student"}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Third Row: Recent Materials & Recent Student Feedback Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Recent Uploads */}
                <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-blue-500 dark:text-blue-400" />
                      <span>Recently Uploaded Materials</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab("resources")}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      View All ({resources.length})
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {resources.slice(0, 5).map((r) => (
                      <div
                        key={r.id}
                        className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs hover:bg-slate-100/80 dark:hover:bg-slate-800/50 transition-colors shadow-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{r.course?.code}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/80 dark:border-transparent">
                              {r.type}
                            </span>
                          </div>
                          <p className="font-medium text-slate-900 dark:text-white truncate mt-0.5">{r.title}</p>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {formatSemesterDisplay(r.semesterName, r.academicYear)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pending Student Reviews Preview (Strictly Pending Only) */}
                <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500 dark:text-amber-400" />
                      <span>Student Reviews Queue</span>
                    </h3>
                    <button
                      onClick={() => {
                        setReviewStatusFilter(pendingReviewsCount > 0 ? "PENDING" : "ALL");
                        setActiveTab("reviews");
                      }}
                      className="text-xs font-bold text-amber-500 dark:text-amber-400 hover:underline"
                    >
                      {pendingReviewsCount > 0 ? `Review Pending (${pendingReviewsCount})` : `View History (${adminReviews.length})`}
                    </button>
                  </div>

                  {pendingReviewsList.length > 0 ? (
                    <div className="space-y-2.5">
                      {pendingReviewsList.slice(0, 5).map((rev) => {
                        const isBusy = Boolean(processingQueueKeys[`review-${rev.id}`]);
                        return (
                          <div
                            key={rev.id}
                            className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs hover:bg-slate-100/80 dark:hover:bg-slate-800/50 transition-colors shadow-xs"
                          >
                            <div
                              onClick={() => {
                                setReviewStatusFilter("PENDING");
                                setActiveTab("reviews");
                              }}
                              className="min-w-0 flex-1 cursor-pointer"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{rev.courseCode || "CSE"}</span>
                                {(rev.teacherName || rev.teacher?.name) && (
                                  <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 truncate max-w-[140px]">
                                    • {rev.teacherName || rev.teacher?.name}
                                  </span>
                                )}
                                <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300">
                                  PENDING
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-500 dark:text-amber-400">
                                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                  {rev.rating || 5}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 truncate mt-0.5 italic">&quot;{rev.comment}&quot;</p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleApproveReview(rev.id)}
                                title="Approve & Publish"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
                              >
                                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRejectReview(rev.id)}
                                title="Reject"
                                className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 text-rose-500 dark:text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 px-4 text-center rounded-2xl bg-slate-50/70 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" />
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        All Caught Up!
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        No pending student reviews awaiting moderation right now.
                      </p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: DEPARTMENTS & UNITS MANAGEMENT (SENIOR SWE ARCHITECTURE)             */}
          {/* ========================================================================= */}
          {activeTab === "departments" && (
            <div className="space-y-6">
              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Total Departments */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Academic Units
                    </p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {dynamicDepartments.length}
                    </div>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-semibold">
                      University Departments
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                </div>

                {/* 2. Total Courses */}
                <div 
                  onClick={() => setActiveTab("courses")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm cursor-pointer hover:border-indigo-500/40 transition-all group"
                >
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Curriculum Courses
                    </p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {isCoursesLoaded ? courses.length : (stats?.totalCourses ?? courses.length)}
                    </div>
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 font-semibold flex items-center gap-1">
                      <span>Across All Semesters</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                </div>

                {/* 3. Total Faculty */}
                <div 
                  onClick={() => setActiveTab("teachers")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm cursor-pointer hover:border-purple-500/40 transition-all group"
                >
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Faculty Members
                    </p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {isTeachersLoaded ? teachers.length : (stats?.totalTeachers ?? teachers.length)}
                    </div>
                    <p className="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-semibold flex items-center gap-1">
                      <span>Instructors & Professors</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                </div>

                {/* 4. Total Study Materials */}
                <div 
                  onClick={() => setActiveTab("resources")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm cursor-pointer hover:border-emerald-500/40 transition-all group"
                >
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Learning Archives
                    </p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {isResourcesLoaded ? totalMaterialsCount : (stats?.totalResources ?? totalMaterialsCount)}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold flex items-center gap-1">
                      <span>Notes & Question Bank</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Controls Header & Search */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                <div className="relative w-full sm:w-96">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={departmentSearch}
                    onChange={(e) => setDepartmentSearch(e.target.value)}
                    placeholder="Search departments by code or name (e.g. CSE, ICT, BBA)..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={handleRunSeuOfficialSync}
                    disabled={runningSeuSync}
                    className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20 shrink-0"
                    title="Sync official SEU programs, active-department courses, and live faculty rosters"
                  >
                    <RefreshCw className={`w-4 h-4 ${runningSeuSync ? "animate-spin" : ""}`} />
                    <span>{runningSeuSync ? "Syncing SEU..." : "Sync SEU Portal"}</span>
                  </button>
                  <button
                    onClick={openAddDepartmentModal}
                    className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/25 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Department</span>
                  </button>
                </div>
              </div>

              {seuSyncStatus && (
                <div className="px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      SEU Portal Auto-Sync ({seuSyncStatus.intervalDays ?? 30}-day cycle)
                    </span>
                    <span className="text-slate-400">•</span>
                    <span>
                      Last sync:{" "}
                      <strong className="text-slate-800 dark:text-slate-100">
                        {seuSyncStatus.lastSyncAt ? format12HourDateTime(seuSyncStatus.lastSyncAt) : "Pending first run"}
                      </strong>
                    </span>
                    {seuSyncStatus.nextSyncAt && (
                      <>
                        <span className="text-slate-400">•</span>
                        <span>
                          Next scheduled:{" "}
                          <strong className="text-slate-800 dark:text-slate-100">
                            {formatDhakaDate(seuSyncStatus.nextSyncAt)}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Courses & faculty sync only for Active departments ({dbDepartments.filter((d) => d?.active !== false).length || 1}/{dynamicDepartments.length}); Coming Soon units stay empty until activated.
                  </span>
                </div>
              )}

              {/* Departments Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredDepartments.map((deptCode) => {
                  const normalized = normalizeDeptCode(deptCode);
                  const dbDept = dbDeptMap[deptCode] || dbDeptMap[normalized];
                  const meta = DEFAULT_DEPARTMENT_META[normalized] || DEFAULT_DEPARTMENT_META[deptCode] || {
                    code: normalized.length > 4 ? normalized.slice(0, 4) : normalized,
                    name: dbDept?.name || `${normalized} Department`,
                    school: dbDept?.faculty || "Southeast University Academic Unit",
                    gradient: "from-blue-600 to-indigo-600",
                  };
                  const displayBadge = meta.code || (normalized.length > 4 ? normalized.slice(0, 4) : normalized);
                  const deptName = dbDept?.name || meta.name;
                  const isDeptLive = dbDept ? Boolean(dbDept.isLive ?? dbDept.active ?? (normalized === "CSE")) : normalized === "CSE";
                  const deptCourses = courses.filter((c) => isDeptMatch(c.department, deptCode));
                  const deptTeachers = teachers.filter((t) => isDeptMatch(t.department, deptCode));
                  const deptMaterials = resources.filter((r) => isDeptMatch(r.course?.department, deptCode));

                  return (
                    <div
                      key={deptCode}
                      className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all flex flex-col justify-between space-y-4 sm:space-y-5 shadow-sm group"
                    >
                      <div className="space-y-4">
                        {/* Header: Badge & Actions */}
                        <div className="flex items-start justify-between gap-3 min-w-0">
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div
                              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-tr ${meta.gradient} text-white flex items-center justify-center shadow-md shadow-blue-600/15 shrink-0 overflow-hidden px-1 border border-white/20 select-none`}
                            >
                              <span
                                className={`font-black tracking-tight leading-none text-center select-none uppercase truncate max-w-full ${
                                  displayBadge.length > 4
                                    ? "text-[9px] sm:text-[10px]"
                                    : displayBadge.length === 4
                                    ? "text-xs"
                                    : "text-xs sm:text-sm"
                                }`}
                              >
                                {displayBadge}
                              </span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-mono text-[10px] font-black uppercase px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                                  {displayBadge} Unit
                                </span>
                                <button
                                  type="button"
                                  disabled={togglingDeptCode === deptCode}
                                  onClick={() => handleToggleDepartmentLive(deptCode, !isDeptLive)}
                                  className={`font-mono text-[9px] font-black uppercase px-2 py-0.5 rounded-lg border transition-colors shrink-0 ${
                                    isDeptLive
                                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25"
                                      : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/25"
                                  }`}
                                  title="Click to toggle Active / Coming Soon in SQL database"
                                >
                                  {togglingDeptCode === deptCode ? "Updating..." : isDeptLive ? "Live Active" : "Coming Soon"}
                                </button>
                                {deptCode !== displayBadge && (
                                  <span className="font-mono text-[9px] text-slate-400 dark:text-slate-500 shrink-0">
                                    ({deptCode})
                                  </span>
                                )}
                              </div>
                              <h3
                                className="font-black text-sm sm:text-base text-slate-900 dark:text-white mt-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate"
                                title={deptName}
                              >
                                {deptName}
                              </h3>
                              <p
                                className="text-[11px] text-slate-400 dark:text-slate-500 font-medium truncate"
                                title={dbDept?.faculty || meta.school}
                              >
                                {dbDept?.faculty || meta.school}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => openEditDepartmentModal(deptCode)}
                              className="p-2 rounded-xl text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Edit Department"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteDepartment(deptCode)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Delete Department"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Department Statistics Pill Matrix */}
                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setCourseDeptFilter(deptCode);
                              setActiveTab("courses");
                            }}
                            className="p-1 rounded-xl hover:bg-white dark:hover:bg-slate-800 hover:shadow-xs transition-all group/stat text-center"
                            title={`Filter ${deptCourses.length} Courses in ${deptCode}`}
                          >
                            <div className="font-black text-base text-slate-900 dark:text-white group-hover/stat:text-blue-600 dark:group-hover/stat:text-blue-400 transition-colors">
                              {deptCourses.length}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              Courses
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTeacherDeptFilter(deptCode);
                              setActiveTab("teachers");
                            }}
                            className="p-1 rounded-xl hover:bg-white dark:hover:bg-slate-800 hover:shadow-xs transition-all border-x border-slate-200/80 dark:border-slate-800/80 group/stat text-center"
                            title={`Filter ${deptTeachers.length} Faculty in ${deptCode}`}
                          >
                            <div className="font-black text-base text-slate-900 dark:text-white group-hover/stat:text-purple-600 dark:group-hover/stat:text-purple-400 transition-colors">
                              {deptTeachers.length}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              Faculty
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setDepartmentFilter(deptCode);
                              setActiveTab("resources");
                            }}
                            className="p-1 rounded-xl hover:bg-white dark:hover:bg-slate-800 hover:shadow-xs transition-all group/stat text-center"
                            title={`Filter ${deptMaterials.length} Materials in ${deptCode}`}
                          >
                            <div className="font-black text-base text-slate-900 dark:text-white group-hover/stat:text-emerald-600 dark:group-hover/stat:text-emerald-400 transition-colors">
                              {deptMaterials.length}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                              Materials
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* Quick Filter Navigation Buttons */}
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                        <button
                          onClick={() => {
                            setCourseDeptFilter(deptCode);
                            setActiveTab("courses");
                          }}
                          className="flex-1 py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-blue-50 dark:bg-slate-800/80 dark:hover:bg-blue-950/40 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-center border border-slate-200 dark:border-slate-700/60"
                        >
                          Courses ({deptCourses.length})
                        </button>
                        <button
                          onClick={() => {
                            setTeacherDeptFilter(deptCode);
                            setActiveTab("teachers");
                          }}
                          className="flex-1 py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-purple-50 dark:bg-slate-800/80 dark:hover:bg-purple-950/40 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 transition-colors text-center border border-slate-200 dark:border-slate-700/60"
                        >
                          Faculty ({deptTeachers.length})
                        </button>
                        <button
                          onClick={() => {
                            setDepartmentFilter(deptCode);
                            setActiveTab("resources");
                          }}
                          className="flex-1 py-1.5 px-2 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800/80 dark:hover:bg-emerald-950/40 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors text-center border border-slate-200 dark:border-slate-700/60"
                        >
                          Materials ({deptMaterials.length})
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: MATERIALS & EXAM PAPERS (FULL CRUD)                                   */}
          {/* ========================================================================= */}
          {activeTab === "resources" && (
            <AdminResourcesTab
              language={language}
              isSuperAdmin={isSuperAdmin}
              totalMaterialsCount={totalMaterialsCount}
              dynamicDepartments={dynamicDepartments}
              lectureNotesCount={lectureNotesCount}
              examQuestionsCount={examQuestionsCount}
              midQuestionsCount={midQuestionsCount}
              finalQuestionsCount={finalQuestionsCount}
              labAssetsCount={labAssetsCount}
              quizCtCount={quizCtCount}
              resourceTypeFilter={resourceTypeFilter}
              setResourceTypeFilter={setResourceTypeFilter}
              resourceSearch={resourceSearch}
              setResourceSearch={setResourceSearch}
              departmentFilter={departmentFilter}
              setDepartmentFilter={setDepartmentFilter}
              departmentStatsMap={departmentStatsMap}
              approvedResources={approvedResources}
              filteredResources={filteredResources}
              paginatedResources={paginatedResources}
              teachers={teachers}
              facultyFilterForMaterials={facultyFilterForMaterials}
              setFacultyFilterForMaterials={setFacultyFilterForMaterials}
              handleDownloadFacultyZip={handleDownloadFacultyZip}
              downloadingFacultyZipId={downloadingFacultyZipId}
              openNewResourceModal={openNewResourceModal}
              handleFastRefreshMaterials={handleFastRefreshMaterials}
              refreshingMaterialsFast={refreshingMaterialsFast}
              openCourseVideoModal={openCourseVideoModal}
              setShowAddDeptModal={setShowAddDeptModal}
              getResourceTypeBadge={getResourceTypeBadge}
              getDeptColorClass={getDeptColorClass}
              isImageFile={isImageFile}
              setViewingResource={setViewingResource}
              onOpenFacebookShare={isSuperAdmin ? setFbShareResource : undefined}
              openEditResourceModal={openEditResourceModal}
              handleDeleteResource={handleDeleteResource}
              resourcePage={safeResourcePage}
              totalResourcePages={totalResourcePages}
              RESOURCE_PAGE_SIZE={RESOURCE_PAGE_SIZE}
              setResourcePage={setResourcePage}
            />
          )}



          {/* ========================================================================= */}
          {/* TAB: UMS ADVISING MANAGEMENT                                              */}
          {/* ========================================================================= */}
          {activeTab === "advising" && <AdminAdvisingManager />}

          {/* ========================================================================= */}
          {/* TAB: SECTION GROUPS HUB MANAGEMENT                                        */}
          {/* ========================================================================= */}
          {activeTab === "sectionGroups" && (
            <AdminSectionGroupsManager onCountChange={setSectionGroupsCount} />
          )}

          {/* ========================================================================= */}
          {/* TAB: COURSES MANAGEMENT (FULL CRUD)                                       */}
          {/* ========================================================================= */}
          {activeTab === "courses" && (
            <div className="space-y-6">
              
              {/* Top Row: 4 KPI Cards for Courses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Total Courses */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Courses</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {isCoursesLoaded ? courses.length : (stats?.totalCourses ?? courses.length)}
                    </div>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-semibold">
                      Full University Catalog
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                </div>

                {/* 2. Theory Courses */}
                <div 
                  onClick={() => setCourseTypeFilter(courseTypeFilter === "THEORY" ? "ALL" : "THEORY")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm cursor-pointer hover:border-sky-500/40 transition-all group"
                >
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Theory Courses</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {theoryCoursesCount}
                    </div>
                    <p className="text-[11px] text-sky-600 dark:text-sky-400 mt-1 font-semibold flex items-center gap-1">
                      <span>Lectures & Conceptual</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-sky-500/10 text-sky-500 flex items-center justify-center shrink-0">
                    <BookOpen className="w-6 h-6" />
                  </div>
                </div>

                {/* 3. Practical Labs */}
                <div 
                  onClick={() => setCourseTypeFilter(courseTypeFilter === "LAB" ? "ALL" : "LAB")}
                  className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm cursor-pointer hover:border-purple-500/40 transition-all group"
                >
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Practical Labs</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {labCoursesCount}
                    </div>
                    <p className="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-semibold flex items-center gap-1">
                      <span>Hands-on Engineering</span>
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <Layers className="w-6 h-6" />
                  </div>
                </div>

                {/* 4. Total Credits */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Credit Weight</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {totalCreditWeight}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                      Cumulative Academic Hours
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Quick Filter Pills Row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {/* Batch Filter Pills */}
                <button
                  onClick={() => setAdminBatchFilter("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    adminBatchFilter === "ALL"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  All Batches ({courses.length})
                </button>

                <button
                  onClick={() => setAdminBatchFilter("BATCH_60_71")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    adminBatchFilter === "BATCH_60_71"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  Batch 60 - 71 ({courses.filter(c => !isBatch72Course(c.code)).length})
                </button>

                <button
                  onClick={() => setAdminBatchFilter("BATCH_72_PLUS")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    adminBatchFilter === "BATCH_72_PLUS"
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-500"
                  }`}
                >
                  Batch 72+ OBE ({courses.filter(c => isBatch72Course(c.code)).length})
                </button>

                <div className="h-4 w-px bg-slate-200 dark:border-slate-800 shrink-0 mx-1" />

                <button
                  onClick={() => setCourseTypeFilter("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    courseTypeFilter === "ALL"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span>All Types</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono">
                    {isCoursesLoaded ? courses.length : (stats?.totalCourses ?? courses.length)}
                  </span>
                </button>

                <button
                  onClick={() => setCourseTypeFilter("THEORY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    courseTypeFilter === "THEORY"
                      ? "bg-sky-600 text-white shadow-sm shadow-sky-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-sky-500"
                  }`}
                >
                  <span>Theory Only</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-sky-500/10 font-mono">
                    {theoryCoursesCount}
                  </span>
                </button>

                <button
                  onClick={() => setCourseTypeFilter("LAB")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    courseTypeFilter === "LAB"
                      ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-purple-500"
                  }`}
                >
                  <span>Practical Labs</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-purple-500/10 font-mono">
                    {labCoursesCount}
                  </span>
                </button>

                <div className="h-4 w-px bg-slate-200 dark:border-slate-800 shrink-0 mx-1" />

                <button
                  onClick={() => setCourseSemesterGroup("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    courseSemesterGroup === "ALL"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  All Semesters
                </button>

                <button
                  onClick={() => setCourseSemesterGroup("1-4")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    courseSemesterGroup === "1-4"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  1st - 4th Sem (Foundation)
                </button>

                <button
                  onClick={() => setCourseSemesterGroup("5-8")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    courseSemesterGroup === "5-8"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  5th - 8th Sem (Core Engineering)
                </button>

                <button
                  onClick={() => setCourseSemesterGroup("9-12")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    courseSemesterGroup === "9-12"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  9th - 12th Sem (Advanced / Elective)
                </button>
              </div>

              {/* Controls Header */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder="Search courses by code, title, teacher..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  {courseSearch && (
                    <button
                      onClick={() => setCourseSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                  <select
                    value={courseDeptFilter}
                    onChange={(e) => setCourseDeptFilter(e.target.value)}
                    className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold cursor-pointer"
                  >
                    <option value="ALL">All Departments ({filteredCourses.length})</option>
                    {dynamicDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept} Department
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={async () => {
                      toast.loading("Synchronizing Southeast University Academic Catalog (193 Courses)...", { id: "sync-catalog" });
                      try {
                        const token = getToken();
                        const syncRes = await fetch("/api/courses/sync-catalog", {
                          method: "POST",
                          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                        });
                        if (!syncRes.ok) {
                          throw new Error(`Sync failed (${syncRes.status})`);
                        }
                        const updated = await api.courses.getAll();
                        setCourses(mergeCoursesWithCatalog(updated));
                        notifyDataChanged("course", "updated", "ALL");
                        toast.success("Successfully synchronized 193 courses & faculty into database!", { id: "sync-catalog" });
                      } catch {
                        toast.error("Failed to sync with backend database right now. Please try again shortly.", { id: "sync-catalog" });
                      }
                    }}
                    className="px-3.5 py-2.5 rounded-2xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/25 shrink-0 cursor-pointer"
                    title="Idempotently synchronize all 193 official SEU courses (Batch 60-71 and Batch 72+ OBE) into database"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync 193 Courses to DB</span>
                  </button>

                  <button
                    onClick={openNewCourseModal}
                    className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/25 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Course</span>
                  </button>
                </div>
              </div>

              {/* Courses Grid / Table */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedCourses.map((c) => {
                  const assignedTeachers = c.teachers || [];
                  const isLab = Boolean(c.lab || c.isLab);

                  return (
                    <div
                      key={c.code}
                      className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all flex flex-col justify-between space-y-4 shadow-sm"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-xs px-2.5 py-1 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                              {c.code}
                            </span>
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                              {c.department || "CSE"}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-transparent">
                              {c.credits || 3} Credits
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${isLab ? "bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/20" : "bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-500/20"}`}>
                              {isLab ? "Practical Lab" : "Theory Course"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openEditCourseModal(c)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Edit Course"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteCourse(c.code)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Delete Course"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">{c.title}</h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{c.department || "CSE"} Department • Semester {c.semester || "General"}</p>
                        </div>

                        {/* Assigned Teachers Tags */}
                        <div className="pt-1">
                          <p className="text-[10px] uppercase font-bold text-slate-400 mb-1.5">Conducted Faculty ({assignedTeachers.length}):</p>
                          <div className="flex flex-wrap gap-1">
                            {assignedTeachers.length > 0 ? (
                              assignedTeachers.map((t: any) => (
                                <span
                                  key={t.id}
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/50"
                                >
                                  {t.name} {t.initial ? `[${t.initial}]` : ""}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-slate-400 italic">No faculty assigned yet</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                        <Link
                          href={`/courses/${c.code}`}
                          target="_blank"
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 text-[11px]"
                        prefetch={false}>
                          <span>Open Public Course Page</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          onClick={() => {
                            setResourceSearch(c.code);
                            setActiveTab("resources");
                          }}
                          className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          View Materials &rarr;
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1527]">
                <TablePagination
                  currentPage={coursePage}
                  totalPages={totalCoursePages}
                  totalItems={filteredCourses.length}
                  itemsPerPage={COURSE_PAGE_SIZE}
                  onPageChange={setCoursePage}
                  itemName="courses"
                />
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: FACULTY DIRECTORY (FULL CRUD)                                        */}
          {/* ========================================================================= */}
          {activeTab === "teachers" && (
            <div className="space-y-6">

              {/* Official SEU CSE Sync Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border border-emerald-500/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                        Official SEU CSE Faculty Directory Sync
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                        cse.seu.edu.bd
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Directly synchronizes profile pictures, official room numbers, emails, phone extensions, and designations with Southeast University official records without affecting student reviews.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleSyncCseFaculties}
                  disabled={syncingCse}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-600/25 transition-all flex items-center gap-2 shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingCse ? "animate-spin" : ""}`} />
                  <span>{syncingCse ? "Synchronizing with SEU..." : "Run Official Sync Now"}</span>
                </button>
              </div>
              
              {/* Top Row: 4 KPI Cards for Faculty */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Total Faculty */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Faculty</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {isTeachersLoaded ? teachers.length : (stats?.totalTeachers ?? teachers.length)}
                    </div>
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1 font-semibold">
                      Registered Instructors
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                </div>

                {/* 2. Professors */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Professors & Assoc.</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {professorCount}
                    </div>
                    <p className="text-[11px] text-purple-600 dark:text-purple-400 mt-1 font-semibold">
                      Senior Academic Leadership
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <Award className="w-6 h-6" />
                  </div>
                </div>

                {/* 3. Lecturers */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Lecturers & Staff</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {lecturerCount}
                    </div>
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1 font-semibold">
                      Teaching & Lab Faculty
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                </div>

                {/* 4. Departments Covered */}
                <div className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Depts Represented</p>
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1">
                      {departmentsRepresentedCount}
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                      Across All Faculties
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                </div>
              </div>

              {/* Quick Filter Pills Row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setTeacherCategoryFilter("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                    teacherCategoryFilter === "ALL"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span>All Faculty</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono">
                    {isTeachersLoaded ? teachers.length : (stats?.totalTeachers ?? teachers.length)}
                  </span>
                </button>

                <button
                  onClick={() => setTeacherCategoryFilter("FULL_TIME_FACULTY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                    teacherCategoryFilter === "FULL_TIME_FACULTY"
                      ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-blue-500"
                  }`}
                >
                  <span>Full-Time Faculty</span>
                </button>

                <button
                  onClick={() => setTeacherCategoryFilter("ADJUNCT_FACULTY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                    teacherCategoryFilter === "ADJUNCT_FACULTY"
                      ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-purple-500"
                  }`}
                >
                  <span>Adjunct Faculty</span>
                </button>

                <button
                  onClick={() => setTeacherCategoryFilter("VISITING_FACULTY")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 ${
                    teacherCategoryFilter === "VISITING_FACULTY"
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-500"
                  }`}
                >
                  <span>Visiting Faculty</span>
                </button>
              </div>

              {/* Controls Header */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    placeholder="Search faculty by name, initials, room..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                  {teacherSearch && (
                    <button
                      onClick={() => setTeacherSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                  <select
                    value={teacherDeptFilter}
                    onChange={(e) => setTeacherDeptFilter(e.target.value)}
                    className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                  >
                    <option value="ALL">All Departments ({filteredTeachers.length})</option>
                    {dynamicDepartments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept} Department
                      </option>
                    ))}
                  </select>

                  <button
                    onClick={openNewTeacherModal}
                    className="px-4 py-2 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/25 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Faculty Member</span>
                  </button>
                </div>
              </div>

              {/* Faculty Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {paginatedTeachers.map((t) => {
                  const teacherCourses = courses.filter((c) =>
                    c.teachers?.some((tc: any) => tc.id === t.id)
                  );

                  return (
                    <div
                      key={t.id}
                      className="p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 dark:hover:border-blue-500/40 transition-all flex flex-col justify-between space-y-4 shadow-sm"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <FacultyAvatar
                              image={t.image}
                              name={t.name}
                              initial={t.initial}
                              designation={t.designation}
                              size="md"
                            />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-bold text-sm text-slate-900 dark:text-white">{t.name}</h4>
                                {t.initial && (
                                  <span className="font-mono text-[10px] font-black px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                                    [{t.initial}]
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-[9px] font-black px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                                  {t.department || "CSE"}
                                </span>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.designation || "Faculty Member"}</p>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            {t.youtubeUrl && (
                              <a
                                href={t.youtubeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1.5 rounded-lg text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                title={`Faculty YouTube Channel: ${t.youtubeUrl}`}
                              >
                                <span className="text-[11px] font-black">▶</span>
                              </a>
                            )}
                            <button
                              onClick={() => openEditTeacherModal(t)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-500 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Edit Faculty Profile"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteTeacher(t.id, t.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              title="Delete Faculty Profile"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-2xl border border-slate-200 dark:border-slate-800/60">
                          {t.room && <p>📍 Room: <strong className="text-slate-900 dark:text-slate-200">{t.room}</strong></p>}
                          {t.email && <p>✉️ Email: <strong className="text-slate-900 dark:text-slate-200">{t.email}</strong></p>}
                          {t.phone && <p>📞 Phone: <strong className="text-slate-900 dark:text-slate-200">{t.phone}</strong></p>}
                          <p>
                            🎓 Conducted Courses:{" "}
                            <strong className="text-blue-600 dark:text-blue-400 font-bold">{teacherCourses.length} Courses</strong>
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                        <Link
                          href={`/teachers/${t.id}`}
                          target="_blank"
                          className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 text-[11px]"
                        prefetch={false}>
                          <span>View Public Profile</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <div className="flex items-center gap-2">
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDownloadFacultyZip(t.id, t.name)}
                              disabled={downloadingFacultyZipId === t.id}
                              className="px-2.5 py-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                              title={`Download all materials archive for ${t.name} (Super Admin Exclusive)`}
                            >
                              <Download className={`w-3 h-3 ${downloadingFacultyZipId === t.id ? "animate-bounce" : ""}`} />
                              <span>{downloadingFacultyZipId === t.id ? "Zipping..." : "ZIP Archive"}</span>
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setResourceSearch(t.name);
                              setActiveTab("resources");
                            }}
                            className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            View Materials &rarr;
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1527]">
                <TablePagination
                  currentPage={teacherPage}
                  totalPages={totalTeacherPages}
                  totalItems={filteredTeachers.length}
                  itemsPerPage={TEACHER_PAGE_SIZE}
                  onPageChange={setTeacherPage}
                  itemName="faculty members"
                />
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: PAYMENTS QUEUE                                                       */}
          {/* ========================================================================= */}
          {activeTab === "payments" && (
            <AdminPaymentsTab
              isSuperAdmin={isSuperAdmin}
              language={language}
              setActiveTab={setActiveTab}
              openCreateCampaignModal={openCreateCampaignModal}
              openEditCampaignModal={openEditCampaignModal}
              handleToggleCampaign={handleToggleCampaign}
              handleDeleteCampaign={handleDeleteCampaign}
              handleQuickReactivate={handleQuickReactivate}
              loadPricingCampaigns={loadPricingCampaigns}
              loadingCampaigns={loadingCampaigns}
              pricingCampaigns={pricingCampaigns}
              paginatedCampaigns={paginatedCampaigns}
              filteredCampaigns={filteredCampaigns}
              pendingPaymentsCount={pendingPaymentsCount}
              approvedPaymentsCount={approvedPaymentsCount}
              rejectedPaymentsCount={rejectedPaymentsCount}
              totalApprovedRevenue={totalApprovedRevenue}
              payments={payments}
              activeSubscribers={activeSubscribers}
              inactiveSubscribers={inactiveSubscribers}
              filteredSubscribers={filteredSubscribers}
              paginatedSubscribers={paginatedSubscribers}
              filteredInactiveSubscribers={filteredInactiveSubscribers}
              paginatedInactiveSubscribers={paginatedInactiveSubscribers}
              paymentStatusFilter={paymentStatusFilter}
              setPaymentStatusFilter={setPaymentStatusFilter}
              paymentPage={paymentPage}
              setPaymentPage={setPaymentPage}
              totalPaymentPages={totalPaymentPages}
              PAYMENT_PAGE_SIZE={PAYMENT_PAGE_SIZE}
              paymentSearch={paymentSearch}
              setPaymentSearch={setPaymentSearch}
              filteredPayments={filteredPayments}
              paginatedPayments={paginatedPayments}
              renderNowMs={renderNowMs}
              format12HourDateTime={format12HourDateTime}
              handleToggleSubscriptionPause={handleToggleSubscriptionPause}
              pausingSubId={pausingSubId}
              processingQueueKeys={processingQueueKeys}
              handleOpenPaymentApproveModal={handleOpenPaymentApproveModal}
              handleOpenRejectPaymentModal={handleOpenRejectPaymentModal}
              handleDeletePayment={handleDeletePaymentRecord}
              handleDeleteSubscription={handleDeleteSubscriptionRecord}
            />
          )}

          {/* ========================================================================= */}
          {/* TAB: STUDENT CONTRIBUTIONS                                                */}
          {/* ========================================================================= */}
          {activeTab === "contributions" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Upload className="w-5 h-5 text-emerald-500" />
                    <span>Student Academic Contribution Queue</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review student uploaded question papers and hand notes. Approving publishes the material and auto-unlocks 2 reward courses for the student.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                    {pendingContributionsCount} Pending Verification
                  </span>
                  <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    {approvedContributionsCount} Published
                  </span>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Pending Submissions</p>
                    <p className="text-lg font-black text-amber-500">{pendingContributionsCount}</p>
                    <p className="text-[10px] text-slate-500">Awaiting approval</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Published & Rewarded</p>
                    <p className="text-lg font-black text-emerald-500">{approvedContributionsCount}</p>
                    <p className="text-[10px] text-slate-500">Live in archive</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                    <Ban className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Declined Submissions</p>
                    <p className="text-lg font-black text-rose-500">{rejectedContributionsCount}</p>
                    <p className="text-[10px] text-slate-500">Quality / duplicate reject</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Total Submissions</p>
                    <p className="text-lg font-black text-blue-500">{contributions.length}</p>
                    <p className="text-[10px] text-slate-500">All-time uploads</p>
                  </div>
                </div>
              </div>

              {/* Auto-Delete Retention & Storage Optimization Bar (Default: 6 Months) */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="p-1.5 rounded-xl bg-blue-500/10 text-blue-500">
                      <Clock className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      Submission Queue Auto-Delete & DB Retention
                    </h3>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/25">
                      {contributionRetention.months} Months Window {contributionRetention.policy === "6_MONTHS" ? "(Default)" : ""}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      Contributor Names & Archive Preserved
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Reviewed submissions older than <strong>{contributionRetention.months} months</strong> are automatically disabled &amp; purged from the queue so the database stays lightweight. Published notes, question papers, uploader identities, student rewards &amp; Top Contributors Leaderboard credits remain intact.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    {(
                      [
                        { id: "3_MONTHS", label: "3 Months" },
                        { id: "6_MONTHS", label: "6 Months (Default)" },
                        { id: "1_YEAR", label: "1 Year" },
                      ] as const
                    ).map((opt) => {
                      const active = contributionRetention.policy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!isSuperAdmin || savingContributionRetention}
                          onClick={() => handleUpdateContributionRetention(opt.id)}
                          title={isSuperAdmin ? `Auto-delete reviewed submissions older than ${opt.label}` : "Super Admin clearance required"}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                            active
                              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-60"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={purgingContributions || contributionRetention.expiredCount === 0}
                      onClick={() =>
                        handlePurgeExpiredContributions(
                          contributionStatusFilter === "APPROVED"
                            ? "APPROVED"
                            : contributionStatusFilter === "REJECTED"
                            ? "REJECTED"
                            : "ALL"
                        )
                      }
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-45 text-rose-500 border border-rose-500/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                      title="Clean up expired reviewed submission records older than the retention window"
                    >
                      {purgingContributions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Purge Expired ({contributionRetention.expiredCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs & Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => {
                      setContributionStatusFilter("PENDING");
                      setContributionPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      contributionStatusFilter === "PENDING"
                        ? "bg-amber-500 text-white shadow-sm shadow-amber-500/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Pending</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pendingContributionsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContributionStatusFilter("APPROVED");
                      setContributionPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      contributionStatusFilter === "APPROVED"
                        ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Approved / Published</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{approvedContributionsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContributionStatusFilter("REJECTED");
                      setContributionPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      contributionStatusFilter === "REJECTED"
                        ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Declined</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{rejectedContributionsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContributionStatusFilter("ALL");
                      setContributionPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      contributionStatusFilter === "ALL"
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>All Submissions</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{contributions.length}</span>
                  </button>
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={contributionSearch}
                    onChange={(e) => {
                      setContributionSearch(e.target.value);
                      setContributionPage(1);
                    }}
                    placeholder="Search title, course code, dept, uploader..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {contributionSearch && (
                    <button
                      type="button"
                      onClick={() => setContributionSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Submissions List */}
              {paginatedContributions.length > 0 ? (
                <div className="space-y-3">
                  {paginatedContributions.map((c) => {
                    const isPending = c.status === "PENDING";
                    const isApproved = c.status === "APPROVED";
                    const isRejected = c.status === "REJECTED";
                    const refTimeMs = new Date(c.reviewedAt || c.createdAt || Date.now()).getTime();
                    const retentionCutoffMs = Date.now() - contributionRetention.months * 30 * 24 * 60 * 60 * 1000;
                    const isExpiredByRetention = !isPending && Number.isFinite(refTimeMs) && refTimeMs < retentionCutoffMs;
                    const canDeleteSubmission = isSuperAdmin && (isApproved || isRejected);

                    return (
                      <div
                        key={c.id}
                        className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                          isExpiredByRetention
                            ? "border-slate-200 dark:border-slate-800/40 opacity-55"
                            : isPending
                            ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs"
                            : isApproved
                            ? "border-slate-200 dark:border-slate-800/80 opacity-95"
                            : "border-slate-200 dark:border-slate-800/50 opacity-85"
                        }`}
                      >
                        <div className="space-y-2.5 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-blue-500/20 text-blue-600 dark:text-blue-400">
                              {c.uploadedResource?.course?.code || c.courseCode}
                            </span>
                            <span className="font-bold text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 uppercase">
                              Dept: {c.uploadedResource?.department || c.uploadedResource?.course?.department || "CSE"}
                            </span>
                            {c.uploadedResource?.teacher ? (
                              <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center gap-1">
                                <GraduationCap className="w-3.5 h-3.5" />
                                <span>[{c.uploadedResource.teacher.initial || "FA"}] {c.uploadedResource.teacher.name}</span>
                              </span>
                            ) : (
                              <span className="font-mono text-xs px-2.5 py-1 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400">
                                Central / Unassigned Faculty
                              </span>
                            )}
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white">{c.uploadedResource?.title}</h4>
                            {isPending && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Pending Approval</span>
                              </span>
                            )}
                            {isApproved && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Published</span>
                              </span>
                            )}
                            {isRejected && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                                <Ban className="w-3 h-3" />
                                <span>Declined</span>
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Uploader: <strong className="text-slate-900 dark:text-white">{c.user?.name}</strong> ({c.user?.email}) • Type:{" "}
                            <strong className="text-slate-700 dark:text-slate-300">{c.uploadedResource?.type}</strong>
                            <span className="text-slate-400"> • Submitted: {new Date(c.createdAt).toLocaleDateString()}</span>
                          </p>

                          {c.rewardType === "WALLET_10_CREDITS" ? (
                            <div className={`p-3 rounded-2xl border text-xs ${
                              isApproved
                                ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-400"
                                : "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                            }`}>
                              <p className="font-bold flex items-center gap-1.5">
                                <span>🪙</span>
                                <span>{isApproved ? "✓ 10 Credits added to student's wallet (Validity: 6 Months):" : "🪙 10 Credits to be added to student's wallet (Validity: 6 Months):"}</span>
                              </p>
                              <p className="text-[11px] mt-0.5 opacity-90">
                                Student chose flexible credit rewards. Can unlock any 1 course for 6 full months.
                              </p>
                            </div>
                          ) : (
                            <div className={`p-3 rounded-2xl border text-xs ${
                              isApproved
                                ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-400"
                                : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                            }`}>
                              <p className="font-bold text-emerald-600 dark:text-emerald-400">
                                {isApproved ? "✓ 2 Reward Courses permanently unlocked for student:" : "🎁 2 Reward Courses to be permanently unlocked:"}
                              </p>
                              <p className="font-mono mt-0.5">
                                1. {c.requestedCourse1?.code} ({c.requestedCourse1?.title}){c.requestedTeacher1 ? ` — Faculty: ${c.requestedTeacher1.name} (${c.requestedTeacher1.initial})` : ""}
                                <br />
                                2. {c.requestedCourse2?.code} ({c.requestedCourse2?.title}){c.requestedTeacher2 ? ` — Faculty: ${c.requestedTeacher2.name} (${c.requestedTeacher2.initial})` : ""}
                              </p>
                            </div>
                          )}

                          {/* File Preview Thumbnail & Actions */}
                          {c.uploadedResource?.fileUrl && (
                            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                              {isImageFile(c.uploadedResource.fileUrl) ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setViewingResource({
                                      ...c.uploadedResource,
                                      courseCode: c.courseCode || c.uploadedResource?.course?.code || "SUBMISSION",
                                    })
                                  }
                                  className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 group cursor-pointer p-0.5"
                                  title="Inspect, rotate & fix orientation"
                                >
                                  <img
                                    src={c.uploadedResource.fileUrl}
                                    alt={c.uploadedResource.title}
                                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                    <Eye className="w-5 h-5" />
                                  </div>
                                </button>
                              ) : (
                                <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                                  <FileText className="w-6 h-6" />
                                </div>
                              )}

                              <div className="min-w-0 flex-1 space-y-1">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title={c.uploadedResource.fileUrl}>
                                  {c.uploadedResource.fileUrl}
                                </p>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setViewingResource({
                                        ...c.uploadedResource,
                                        courseCode: c.courseCode || c.uploadedResource?.course?.code || "SUBMISSION",
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Document</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKeys[`contribution-${c.id}`])}
                                onClick={() => handleOpenEditContributionModal(c)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white shadow-md shadow-blue-600/25 flex items-center gap-1.5 cursor-pointer"
                                title="Edit title, faculty initial or details before approving"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit & Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKeys[`contribution-${c.id}`])}
                                onClick={() => handleApproveContribution(c.id)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                              >
                                {processingQueueKeys[`contribution-${c.id}`] ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>{processingQueueKeys[`contribution-${c.id}`] ? "Approving..." : "Quick Approve"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKeys[`contribution-${c.id}`])}
                                onClick={() => handleRejectContribution(c.id)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          ) : isApproved ? (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                <span>{isExpiredByRetention ? "Archived (> Window)" : "Published"}</span>
                              </span>
                              {canDeleteSubmission && (
                                <button
                                  type="button"
                                  disabled={Boolean(processingQueueKeys[`contribution-delete-${c.id}`])}
                                  onClick={() => {
                                    setContributionToDelete(c);
                                    setContributionDeleteInput("");
                                  }}
                                  title="Super Admin: Remove submission queue entry (published resource & contributor credit remain safe)"
                                  className="px-3 py-1.5 rounded-xl font-bold text-xs bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-500 border border-rose-500/25 flex items-center gap-1.5 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                                <Ban className="w-3.5 h-3.5" />
                                <span>{isExpiredByRetention ? "Declined (Expired)" : "Declined"}</span>
                              </span>
                              {canDeleteSubmission && (
                                <button
                                  type="button"
                                  disabled={Boolean(processingQueueKeys[`contribution-delete-${c.id}`])}
                                  onClick={() => {
                                    setContributionToDelete(c);
                                    setContributionDeleteInput("");
                                  }}
                                  title="Super Admin: Permanently delete declined submission"
                                  className="px-3 py-1.5 rounded-xl font-bold text-xs bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-500 border border-rose-500/25 flex items-center gap-1.5 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <TablePagination
                    currentPage={contributionPage}
                    totalPages={totalContributionPages}
                    totalItems={filteredContributions.length}
                    itemsPerPage={CONTRIBUTION_PAGE_SIZE}
                    onPageChange={setContributionPage}
                    itemName="submissions"
                  />
                </div>
              ) : (
                <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  {contributionSearch
                    ? "No student submissions match your search."
                    : contributionStatusFilter === "PENDING"
                    ? "No pending student submissions waiting for verification."
                    : "No student submissions found in this category."}
                </div>
              )}

              {/* Super Admin Typed-DELETE Contribution History Modal */}
              {contributionToDelete && isSuperAdmin && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
                  onClick={() => {
                    if (!isDeletingContribution) {
                      setContributionToDelete(null);
                      setContributionDeleteInput("");
                    }
                  }}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md rounded-3xl bg-[#0b1222] border border-rose-500/30 p-6 shadow-2xl space-y-5 text-white"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/30 shrink-0">
                          <Trash2 className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-[11px] font-black uppercase tracking-wider text-rose-400">
                            Super Admin Action Required
                          </p>
                          <h3 className="text-base font-black text-white">
                            {language === "bn" ? "সাবমিশন হিস্ট্রি স্থায়ীভাবে মুছুন" : "Delete Student Submission Record"}
                          </h3>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isDeletingContribution}
                        onClick={() => {
                          setContributionToDelete(null);
                          setContributionDeleteInput("");
                        }}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
                      <p className="text-sm font-black text-white truncate">
                        {contributionToDelete.uploadedResource?.course?.code || contributionToDelete.courseCode || "COURSE"} • {contributionToDelete.uploadedResource?.title || "Submission"}
                      </p>
                      <p className="text-xs text-slate-400 break-words">
                        {contributionToDelete.user?.name || "Student"} ({contributionToDelete.user?.email || ""}) • #{contributionToDelete.id} ({contributionToDelete.status})
                      </p>
                    </div>

                    {contributionToDelete.status === "APPROVED" ? (
                      <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300 leading-relaxed">
                        <strong>Safe Queue Cleanup:</strong> Only the submission queue entry is removed to keep the database lightweight. The published study material, contributor name, student rewards, and Top Contributors Leaderboard rank remain 100% preserved.
                      </div>
                    ) : (
                      <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-300 leading-relaxed">
                        <strong>Permanent Removal:</strong> This declined submission entry and its rejected file will be permanently deleted from database &amp; storage.
                      </div>
                    )}

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300">
                        {language === "bn" ? (
                          <>
                            ডিলিট সম্পন্ন করতে নিচের বক্সে{" "}
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                            লিখুন:
                          </>
                        ) : (
                          <>
                            Type{" "}
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                            below to confirm deletion:
                          </>
                        )}
                      </label>
                      <input
                        type="text"
                        autoFocus
                        value={contributionDeleteInput}
                        disabled={isDeletingContribution}
                        onChange={(e) => setContributionDeleteInput(e.target.value)}
                        onKeyDown={(e) => {
                          const norm = contributionDeleteInput.trim();
                          const ready = norm.toUpperCase() === "DELETE" || norm === "ডিলিট";
                          if (e.key === "Enter" && ready && !isDeletingContribution) {
                            void handleConfirmDeleteContribution();
                          } else if (e.key === "Escape" && !isDeletingContribution) {
                            setContributionToDelete(null);
                            setContributionDeleteInput("");
                          }
                        }}
                        placeholder="DELETE"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-sm font-mono font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isDeletingContribution}
                        onClick={() => {
                          setContributionToDelete(null);
                          setContributionDeleteInput("");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {language === "bn" ? "বাতিল" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        disabled={
                          isDeletingContribution ||
                          (contributionDeleteInput.trim().toUpperCase() !== "DELETE" && contributionDeleteInput.trim() !== "ডিলিট")
                        }
                        onClick={() => void handleConfirmDeleteContribution()}
                        className="px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 disabled:bg-rose-950/60 disabled:text-rose-400/40 disabled:cursor-not-allowed text-white shadow-lg shadow-rose-600/25 flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        {isDeletingContribution ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        <span>{isDeletingContribution ? "Deleting..." : language === "bn" ? "কনফার্ম ডিলিট" : "Confirm Delete"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: FINANCIAL WAIVERS                                                    */}
          {/* ========================================================================= */}
          {activeTab === "waivers" && (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-purple-500" />
                    <span>Financial Aid & Hardship Waiver Applications</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review applications from students requesting financial hardship assistance. Approving grants the student the ৳99 Package (6 Course Unlocks Quota for 3 months).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                    {pendingWaiversCount} Pending Review
                  </span>
                  <span className="text-xs font-bold text-purple-500 bg-purple-500/10 px-3 py-1 rounded-full border border-purple-500/20">
                    {approvedWaiversCount} Granted
                  </span>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Pending Review</p>
                    <p className="text-lg font-black text-amber-500">{pendingWaiversCount}</p>
                    <p className="text-[10px] text-slate-500">Awaiting clearance</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Granted Waivers</p>
                    <p className="text-lg font-black text-emerald-500">{approvedWaiversCount}</p>
                    <p className="text-[10px] text-slate-500">6 courses unlocked</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                    <Ban className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Declined</p>
                    <p className="text-lg font-black text-rose-500">{rejectedWaiversCount}</p>
                    <p className="text-[10px] text-slate-500">Not eligible</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Total Applications</p>
                    <p className="text-lg font-black text-purple-500">{waivers.length}</p>
                    <p className="text-[10px] text-slate-500">All-time applications</p>
                  </div>
                </div>
              </div>

              {/* Auto-Delete Retention & Storage Optimization Bar (Default: 6 Months) */}
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="p-1.5 rounded-xl bg-blue-500/10 text-blue-500">
                      <Clock className="w-4 h-4" />
                    </span>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                      Submission Queue Auto-Delete & DB Retention
                    </h3>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-500 border border-blue-500/25">
                      {contributionRetention.months} Months Window {contributionRetention.policy === "6_MONTHS" ? "(Default)" : ""}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                      Contributor Names & Archive Preserved
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Reviewed submissions older than <strong>{contributionRetention.months} months</strong> are automatically disabled &amp; purged from the queue so the database stays lightweight. Published notes, question papers, uploader identities, student rewards &amp; Top Contributors Leaderboard credits remain intact.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="inline-flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    {(
                      [
                        { id: "3_MONTHS", label: "3 Months" },
                        { id: "6_MONTHS", label: "6 Months (Default)" },
                        { id: "1_YEAR", label: "1 Year" },
                      ] as const
                    ).map((opt) => {
                      const active = contributionRetention.policy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!isSuperAdmin || savingContributionRetention}
                          onClick={() => handleUpdateContributionRetention(opt.id)}
                          title={isSuperAdmin ? `Auto-delete reviewed submissions older than ${opt.label}` : "Super Admin clearance required"}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer disabled:cursor-not-allowed ${
                            active
                              ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-60"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={purgingContributions || contributionRetention.expiredCount === 0}
                      onClick={() =>
                        handlePurgeExpiredContributions(
                          contributionStatusFilter === "APPROVED"
                            ? "APPROVED"
                            : contributionStatusFilter === "REJECTED"
                            ? "REJECTED"
                            : "ALL"
                        )
                      }
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-45 text-rose-500 border border-rose-500/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
                      title="Clean up expired reviewed submission records older than the retention window"
                    >
                      {purgingContributions ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>Purge Expired ({contributionRetention.expiredCount})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tabs & Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => {
                      setWaiverStatusFilter("PENDING");
                      setWaiverPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      waiverStatusFilter === "PENDING"
                        ? "bg-amber-500 text-white shadow-sm shadow-amber-500/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Pending</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pendingWaiversCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaiverStatusFilter("APPROVED");
                      setWaiverPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      waiverStatusFilter === "APPROVED"
                        ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Granted History</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{approvedWaiversCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaiverStatusFilter("REJECTED");
                      setWaiverPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      waiverStatusFilter === "REJECTED"
                        ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Declined</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{rejectedWaiversCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaiverStatusFilter("ALL");
                      setWaiverPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      waiverStatusFilter === "ALL"
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>All Applications</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{waivers.length}</span>
                  </button>
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={waiverSearch}
                    onChange={(e) => {
                      setWaiverSearch(e.target.value);
                      setWaiverPage(1);
                    }}
                    placeholder="Search student, email, ID, or statement..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {waiverSearch && (
                    <button
                      type="button"
                      onClick={() => setWaiverSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Waivers List */}
              {paginatedWaivers.length > 0 ? (
                <div className="space-y-3">
                  {paginatedWaivers.map((w) => {
                    const isPending = w.status === "PENDING";
                    const isApproved = w.status === "APPROVED";
                    const isRejected = w.status === "REJECTED";
                    const waiverActive = isWaiverGrantActive(w);
                    const canDeleteWaiver = isSuperAdmin && (isRejected || (isApproved && !waiverActive));

                    return (
                      <div
                        key={w.id}
                        className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isPending
                            ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs"
                            : isApproved && waiverActive
                            ? "border-emerald-500/25 dark:border-emerald-500/20 opacity-95"
                            : "border-slate-200 dark:border-slate-800/60 opacity-85"
                        }`}
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300">
                              Target: ৳99 Package ({w.grantedCoursesCount || 6} Courses)
                            </span>
                            <span className="text-xs text-slate-400 font-mono">
                              {new Date(w.createdAt).toLocaleDateString()}
                            </span>
                            {isPending && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Pending Review</span>
                              </span>
                            )}
                            {isApproved && waiverActive && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Granted &amp; Active</span>
                              </span>
                            )}
                            {isApproved && !waiverActive && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-500/15 text-slate-400 border border-slate-500/30 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Expired / Inactive</span>
                              </span>
                            )}
                            {isRejected && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                                <Ban className="w-3 h-3" />
                                <span>Declined</span>
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                            {w.user?.name} • Student ID: {w.studentId} {w.cgpa ? `• CGPA: ${w.cgpa}` : ""}
                          </h4>

                          <p className="text-xs text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 italic">
                            &quot;{w.reason}&quot;
                          </p>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Email: {w.user?.email}</span>
                            {w.grantExpiresAt && (
                              <span className="font-mono">
                                {waiverActive ? "Valid Until:" : "Ended On:"}{" "}
                                {new Date(w.grantExpiresAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKeys[`waiver-${w.id}`])}
                                onClick={() => handleApproveWaiver(w.id)}
                                className="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                              >
                                {processingQueueKeys[`waiver-${w.id}`] ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Check className="w-4 h-4" />
                                )}
                                <span>{processingQueueKeys[`waiver-${w.id}`] ? "Granting..." : "Accept & Grant 6"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKeys[`waiver-${w.id}`])}
                                onClick={() => handleRejectWaiver(w.id)}
                                className="px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : isApproved ? (
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-xs font-bold px-3 py-1.5 rounded-xl border flex items-center gap-1 ${
                                  waiverActive
                                    ? "text-emerald-500 bg-emerald-500/10 border-emerald-500/20"
                                    : "text-slate-400 bg-slate-500/10 border-slate-500/25"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{waiverActive ? "Granted (Active)" : "Expired"}</span>
                              </span>
                              {waiverActive ? (
                                <span
                                  className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-800/70 text-slate-400 border border-slate-700/70 inline-flex items-center gap-1 select-none"
                                  title={
                                    language === "bn"
                                      ? "অ্যাক্টিভ ওয়েভার ডিলিট করা যাবে না"
                                      : "Active waiver cannot be deleted until expired"
                                  }
                                >
                                  <Lock className="w-3 h-3 text-amber-400" />
                                  <span>{language === "bn" ? "অ্যাক্টিভ লকড" : "Active Locked"}</span>
                                </span>
                              ) : (
                                canDeleteWaiver && (
                                  <button
                                    type="button"
                                    disabled={Boolean(processingQueueKeys[`waiver-delete-${w.id}`])}
                                    onClick={() => {
                                      setWaiverToDelete(w);
                                      setWaiverDeleteInput("");
                                    }}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/35 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                                    title={language === "bn" ? "ওয়েভার হিস্ট্রি ডিলিট করুন" : "Delete waiver history"}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{language === "bn" ? "ডিলিট" : "Delete"}</span>
                                  </button>
                                )
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                                <X className="w-3.5 h-3.5" />
                                <span>Declined</span>
                              </span>
                              {canDeleteWaiver && (
                                <button
                                  type="button"
                                  disabled={Boolean(processingQueueKeys[`waiver-delete-${w.id}`])}
                                  onClick={() => {
                                    setWaiverToDelete(w);
                                    setWaiverDeleteInput("");
                                  }}
                                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600/15 hover:bg-rose-600/25 text-rose-400 border border-rose-500/35 flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                                  title={language === "bn" ? "ডিক্লাইন্ড ওয়েভার ডিলিট করুন" : "Delete declined waiver history"}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>{language === "bn" ? "ডিলিট" : "Delete"}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  <TablePagination
                    currentPage={waiverPage}
                    totalPages={totalWaiverPages}
                    totalItems={filteredWaivers.length}
                    itemsPerPage={WAIVER_PAGE_SIZE}
                    onPageChange={setWaiverPage}
                    itemName="waivers"
                  />
                </div>
              ) : (
                <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  {waiverSearch
                    ? "No waiver applications match your search."
                    : waiverStatusFilter === "PENDING"
                    ? "No pending financial waiver applications."
                    : "No waiver applications found in this category."}
                </div>
              )}

              {isSuperAdmin && waiverToDelete && (
                <div
                  className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-in fade-in duration-150"
                  onClick={() => {
                    if (!isDeletingWaiver) {
                      setWaiverToDelete(null);
                      setWaiverDeleteInput("");
                    }
                  }}
                >
                  <div
                    className="w-full max-w-md rounded-3xl bg-[#0d1527] border border-rose-500/30 shadow-2xl shadow-rose-950/50 p-6 space-y-5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                          <ShieldAlert className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/25 mb-1">
                            {waiverToDelete.status === "REJECTED" ? "Declined Waiver History" : "Expired Waiver History"}
                          </span>
                          <h3 className="text-base font-black text-white">
                            {language === "bn" ? "স্থায়ীভাবে ডিলিট নিশ্চিত করুন" : "Confirm Permanent Deletion"}
                          </h3>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isDeletingWaiver}
                        onClick={() => {
                          setWaiverToDelete(null);
                          setWaiverDeleteInput("");
                        }}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-1">
                      <p className="text-sm font-black text-white">
                        {waiverToDelete.user?.name || "Student User"} • ID: {waiverToDelete.studentId || "N/A"}
                      </p>
                      <p className="text-xs text-slate-400 break-words">
                        {waiverToDelete.user?.email || ""} • Waiver #{waiverToDelete.id}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-300">
                        {language === "bn" ? (
                          <>
                            ডিলিট সম্পন্ন করতে নিচের বক্সে{" "}
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                            লিখুন:
                          </>
                        ) : (
                          <>
                            Type{" "}
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-black">DELETE</span>{" "}
                            below to permanently remove this waiver history from the database:
                          </>
                        )}
                      </label>
                      <input
                        type="text"
                        autoFocus
                        value={waiverDeleteInput}
                        disabled={isDeletingWaiver}
                        onChange={(e) => setWaiverDeleteInput(e.target.value)}
                        onKeyDown={(e) => {
                          const norm = waiverDeleteInput.trim();
                          const ready = norm.toUpperCase() === "DELETE" || norm === "ডিলিট";
                          if (e.key === "Enter" && ready && !isDeletingWaiver) {
                            void handleConfirmDeleteWaiver();
                          } else if (e.key === "Escape" && !isDeletingWaiver) {
                            setWaiverToDelete(null);
                            setWaiverDeleteInput("");
                          }
                        }}
                        placeholder="DELETE"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-rose-500/40 text-sm font-mono font-bold text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                      <p className="text-[11px] text-rose-400/90">
                        {language === "bn"
                          ? "সতর্কতা: এটি ডাটাবেজ থেকে স্থায়ীভাবে মুছে যাবে এবং ফিরিয়ে আনা যাবে না।"
                          : "Warning: This action permanently deletes the waiver record from the database and cannot be undone."}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isDeletingWaiver}
                        onClick={() => {
                          setWaiverToDelete(null);
                          setWaiverDeleteInput("");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {language === "bn" ? "বাতিল" : "Cancel"}
                      </button>
                      <button
                        type="button"
                        disabled={
                          isDeletingWaiver ||
                          (waiverDeleteInput.trim().toUpperCase() !== "DELETE" && waiverDeleteInput.trim() !== "ডিলিট")
                        }
                        onClick={() => void handleConfirmDeleteWaiver()}
                        className="px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-500 disabled:bg-rose-950/60 disabled:text-rose-400/40 disabled:cursor-not-allowed text-white shadow-lg shadow-rose-600/25 flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        {isDeletingWaiver ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        <span>{isDeletingWaiver ? "Deleting..." : language === "bn" ? "কনফার্ম ডিলিট" : "Confirm Delete"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: REVIEWS MODERATION                                                   */}
          {/* ========================================================================= */}
          {activeTab === "reviews" && (
            <div className="space-y-6">
              
              <div className="p-4 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Student Reviews & Evaluation Moderation</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Verify feedback quality before publishing to faculty profiles.</p>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs font-bold">
                  <button
                    onClick={() => setReviewStatusFilter("PENDING")}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      reviewStatusFilter === "PENDING"
                        ? "bg-amber-500 text-slate-950 font-extrabold shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    Pending ({adminReviews.filter((r) => r.status === "PENDING").length})
                  </button>
                  <button
                    onClick={() => setReviewStatusFilter("APPROVED")}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      reviewStatusFilter === "APPROVED"
                        ? "bg-emerald-600 text-white font-extrabold shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    Approved ({adminReviews.filter((r) => r.status === "APPROVED").length})
                  </button>
                  <button
                    onClick={() => setReviewStatusFilter("REJECTED")}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      reviewStatusFilter === "REJECTED"
                        ? "bg-rose-600 text-white font-extrabold shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    Rejected ({adminReviews.filter((r) => r.status === "REJECTED").length})
                  </button>
                  <button
                    onClick={() => setReviewStatusFilter("ALL")}
                    className={`px-3 py-1.5 rounded-xl transition-all ${
                      reviewStatusFilter === "ALL"
                        ? "bg-blue-600 text-white font-extrabold shadow-sm"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    All ({adminReviews.length})
                  </button>
                </div>
              </div>

              {paginatedReviews.length > 0 ? (
                <div className="space-y-3">
                  {paginatedReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-start justify-between gap-5 shadow-sm"
                    >
                      <div className="space-y-3 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-blue-500/20 text-blue-600 dark:text-blue-400">
                            Course: {rev.courseCode || rev.course?.code || "CSE"}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              rev.status === "PENDING"
                                ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                                : rev.status === "APPROVED"
                                ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                                : "bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                            }`}
                          >
                            {rev.status}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-amber-500 dark:text-amber-400">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${s <= (rev.rating || 5) ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-700"}`}
                            />
                          ))}
                          <span className="text-xs font-bold text-slate-900 dark:text-white ml-1">({rev.rating || 5}/5)</span>
                        </div>

                        <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/80 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 italic leading-relaxed">
                          &quot;{rev.comment}&quot;
                        </p>

                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                          <span>
                            Reviewer:{" "}
                            <strong className="text-slate-900 dark:text-white">
                              {rev.anonymous ? "Anonymous Student" : rev.authorName || rev.studentName || "Student"}
                            </strong>
                          </span>
                          {(rev.teacherName || rev.teacher?.name) ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-semibold">
                              Faculty: <strong>{rev.teacherName || rev.teacher?.name}</strong>
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 font-semibold">
                              Course Feedback
                            </span>
                          )}
                          {rev.personality && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {rev.personality}
                            </span>
                          )}
                          {rev.marking && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {rev.marking}
                            </span>
                          )}
                          {rev.difficulty && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              Difficulty: {rev.difficulty}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {rev.status !== "APPROVED" && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKeys[`review-${rev.id}`])}
                            onClick={() => handleApproveReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
                          >
                            {processingQueueKeys[`review-${rev.id}`] ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            <span>{processingQueueKeys[`review-${rev.id}`] ? "Publishing..." : "Approve & Publish"}</span>
                          </button>
                        )}
                        {rev.status === "APPROVED" && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKeys[`review-${rev.id}`])}
                            onClick={() => handleRejectReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-50 text-amber-700 dark:text-amber-300 border border-amber-600/40 cursor-pointer"
                          >
                            Unpublish
                          </button>
                        )}
                        {rev.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKeys[`review-${rev.id}`])}
                            onClick={() => handleRejectReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-700 dark:text-rose-400 border border-rose-500/30 cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(processingQueueKeys[`review-${rev.id}`])}
                          onClick={() => handleDeleteReview(rev.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 disabled:opacity-50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <TablePagination
                    currentPage={reviewPage}
                    totalPages={totalReviewPages}
                    totalItems={filteredAdminReviews.length}
                    itemsPerPage={REVIEW_PAGE_SIZE}
                    onPageChange={setReviewPage}
                    itemName="reviews"
                  />
                </div>
              ) : (
                <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                  No reviews found matching the &quot;{reviewStatusFilter.toLowerCase()}&quot; filter.
                </div>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: USER DIRECTORY & RBAC MANAGEMENT                                     */}
          {/* ========================================================================= */}
          {activeTab === "notices" && (
            <button
              onClick={openNewNoticeModal}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Notice</span>
            </button>
          )}

          {activeTab === "staff" && (
            <div className="space-y-6">
              
              {/* Top Banner Card */}
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-500 dark:text-blue-400" />
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">
                      {isSuperAdmin
                        ? "All University Accounts & Access Control (RBAC)"
                        : "Student Accounts Directory & Access Control"}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
                    {isSuperAdmin
                      ? "Super Administrator Clearance: You have full authority to register, edit, block, and manage Students, Course Managers, Admins, and Super Admins."
                      : "Standard Administrator Clearance: You can register, edit, block, and manage Student accounts. Managing administrative staff accounts requires Super Admin clearance."}
                  </p>
                </div>

                <button
                  onClick={() => {
                    setStaffRole(isSuperAdmin ? "ROLE_ADMIN" : "ROLE_STUDENT");
                    setStaffStudentId("");
                    setShowStaffModal(true);
                  }}
                  className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-1.5 shadow-md shadow-purple-600/25 shrink-0 transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isSuperAdmin ? "Register User / Staff" : "Register Student"}</span>
                </button>
              </div>

              {/* Filtering & Search Controls */}
              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                  {/* Search Bar */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search accounts by name, email, or student ID..."
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:border-blue-500"
                    />
                    {userSearch && (
                      <button
                        onClick={() => setUserSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Filter Selects */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2 w-full lg:w-auto">
                    {/* Specific Role Dropdown (Super Admin Only) */}
                    {isSuperAdmin && (
                      <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs w-full lg:w-auto">
                        <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          value={userSpecificRole}
                          onChange={(e) => setUserSpecificRole(e.target.value)}
                          className="bg-transparent text-slate-700 dark:text-slate-300 font-bold focus:outline-none text-xs w-full"
                        >
                          <option value="ALL">All Role Types</option>
                          <option value="ROLE_STUDENT">Students Only</option>
                          <option value="ROLE_ADMIN">Administrators</option>
                          <option value="ROLE_MANAGER">Course Managers</option>
                          <option value="ROLE_SUPER_ADMIN">Super Administrators</option>
                        </select>
                      </div>
                    )}

                    {/* Status Dropdown */}
                    <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs w-full lg:w-auto">
                      <select
                        value={userStatusFilter}
                        onChange={(e) => setUserStatusFilter(e.target.value)}
                        className="bg-transparent text-slate-700 dark:text-slate-300 font-bold focus:outline-none text-xs w-full"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">Active Accounts</option>
                        <option value="BLOCKED">Blocked / Suspended</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Role Category Pills */}
                <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 overflow-x-auto text-xs">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Quick View:</span>
                  {isSuperAdmin ? (
                    <>
                      <button
                        onClick={() => setUserRoleCategory("ALL")}
                        className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors shrink-0 ${
                          userRoleCategory === "ALL"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        All Accounts ({visibleDirectoryUsers.length})
                      </button>
                      <button
                        onClick={() => setUserRoleCategory("STUDENTS")}
                        className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors shrink-0 ${
                          userRoleCategory === "STUDENTS"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        Students ({studentUsersCount})
                      </button>
                      <button
                        onClick={() => setUserRoleCategory("STAFF")}
                        className={`px-3 py-1 rounded-lg font-bold text-xs transition-colors shrink-0 ${
                          userRoleCategory === "STAFF"
                            ? "bg-purple-600 text-white"
                            : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        Staff & Admins ({staffUsersCount})
                      </button>
                    </>
                  ) : (
                    <span className="px-3 py-1 rounded-lg font-bold text-xs bg-emerald-600 text-white shrink-0">
                      Student Accounts ({studentUsersCount})
                    </span>
                  )}
                </div>
              </div>

              {/* User Accounts Table */}
              <div className="rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                {/* Desktop Multi-column Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="px-6 py-4">User Account</th>
                        <th className="px-6 py-4">University Email & Student ID</th>
                        <th className="px-6 py-4">Role Clearance</th>
                        <th className="px-6 py-4">Account Status</th>
                        <th className="px-6 py-4">Created Date</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {paginatedStaff.map((s) => {
                        const isStudent = s.role === "ROLE_STUDENT";
                        const canManage = isSuperAdmin || isStudent;
                        const isSelf = user?.id === s.id;
                        const superAdminCount = staffList.filter((u) => u.role === "ROLE_SUPER_ADMIN").length;
                        const activeSuperAdminCount = staffList.filter(
                          (u) => u.role === "ROLE_SUPER_ADMIN" && u.enabled !== false
                        ).length;
                        const isRoot =
                          s.role === "ROLE_SUPER_ADMIN" &&
                          (superAdminCount <= 1 || (s.enabled !== false && activeSuperAdminCount <= 1));

                        return (
                          <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full font-bold text-xs flex items-center justify-center shadow-sm text-white ${
                                  s.role === "ROLE_SUPER_ADMIN"
                                    ? "bg-amber-600"
                                    : s.role === "ROLE_ADMIN"
                                    ? "bg-purple-600"
                                    : s.role === "ROLE_MANAGER"
                                    ? "bg-blue-600"
                                    : "bg-emerald-600"
                                }`}>
                                  {s.name?.charAt(0) || "U"}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 dark:text-white block">{s.name}</span>
                                  {isSelf && (
                                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold">You (Current Admin)</span>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-6 py-4">
                              <span className="text-slate-600 dark:text-slate-300 font-mono text-[11px] block">{s.email}</span>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                                {s.studentId && (
                                  <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                    ID: {s.studentId}
                                  </span>
                                )}
                                {s.phone && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                    <Phone className="w-2.5 h-2.5 text-slate-400" />
                                    {s.phone}
                                  </span>
                                )}
                              </div>
                              {s.address && (
                                <span className="flex items-center gap-1 mt-0.5 text-[10px] text-slate-400 dark:text-slate-500 truncate max-w-[220px]" title={s.address}>
                                  <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                  {s.address}
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4">
                              <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-black border ${
                                s.role === "ROLE_SUPER_ADMIN"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30"
                                  : s.role === "ROLE_MANAGER"
                                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/30"
                                  : s.role === "ROLE_ADMIN"
                                  ? "bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-500/30"
                                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              }`}>
                                {s.role === "ROLE_STUDENT" ? "STUDENT" : s.role}
                              </span>
                            </td>

                            <td className="px-6 py-4">
                              {s.enabled === false ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                                  <span>Blocked</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span>Active</span>
                                </span>
                              )}
                            </td>

                            <td className="px-6 py-4 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                              {new Date(s.createdAt).toLocaleDateString()}
                            </td>

                            <td className="px-6 py-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Student Wallet & Credit Ledger Action (Read-Only) */}
                                {isStudent && (
                                  <button
                                    onClick={() => handleOpenStudentWallet(s)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-bold text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/25 transition-all shadow-sm hover:scale-105 cursor-pointer group"
                                    title={`View ${s.name}'s wallet ledger (Active: ${(s.creditBalance || 0).toLocaleString()} Credits)`}
                                  >
                                    <Coins className="w-3.5 h-3.5 text-amber-500 group-hover:rotate-12 transition-transform" />
                                    <span className="font-mono text-[11px] font-black">
                                      {formatCompactCredits(s.creditBalance)}
                                    </span>
                                  </button>
                                )}

                                {/* Gift Course Button (Super Admin Only, for Students Only) */}
                                {isStudent && isSuperAdmin && (
                                  <button
                                    onClick={() => handleOpenGiftModal(s)}
                                    className="p-2 rounded-xl text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                    title={`Gift Course Access to ${s.name} (Super Admin Only)`}
                                  >
                                    <Gift className="w-4 h-4" />
                                  </button>
                                )}

                                {/* Edit Account Details */}
                                <button
                                  onClick={() => handleOpenEditStaff(s)}
                                  disabled={!canManage}
                                  className={`p-2 rounded-xl transition-colors ${
                                    canManage
                                      ? "text-slate-500 dark:text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                                      : "text-slate-300 dark:text-slate-700 cursor-not-allowed opacity-40"
                                  }`}
                                  title={
                                    canManage
                                      ? "Edit account details"
                                      : "Requires Super Admin clearance to edit administrative staff"
                                  }
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>

                                {/* Toggle Block / Unblock */}
                                <button
                                  onClick={() => handleToggleStaffStatus(s)}
                                  disabled={!canManage || isSelf || isRoot || togglingStaffId === s.id}
                                  className={`p-2 rounded-xl transition-colors ${
                                    s.enabled === false
                                      ? "text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                      : "text-amber-500 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                  } disabled:opacity-30 disabled:cursor-not-allowed`}
                                  title={
                                    isSelf
                                      ? "Cannot block your own account"
                                      : isRoot
                                      ? "Root super admin cannot be blocked"
                                      : !canManage
                                      ? "Requires Super Admin clearance to suspend administrative staff"
                                      : s.enabled === false
                                      ? "Unblock account login"
                                      : "Block / Suspend account"
                                  }
                                >
                                  {s.enabled === false ? <CheckCircle2 className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                                </button>

                                {/* Delete / Revoke Access */}
                                <button
                                  onClick={() => handleDeleteStaff(s)}
                                  disabled={!canManage || isSelf || isRoot}
                                  className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                  title={
                                    isSelf
                                      ? "Cannot delete your own account"
                                      : isRoot
                                      ? "Root super admin cannot be deleted"
                                      : !canManage
                                      ? "Requires Super Admin clearance to delete administrative staff"
                                      : "Delete account"
                                  }
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile User Cards (< 768px) */}
                <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800/60">
                  {paginatedStaff.length === 0 ? (
                    <div className="p-8 text-center">
                      <Users className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2 stroke-[1.5]" />
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400">No user accounts found</p>
                    </div>
                  ) : (
                    paginatedStaff.map((s) => {
                      const isStudent = s.role === "ROLE_STUDENT";
                      const canManage = isSuperAdmin || isStudent;
                      const isSelf = user?.id === s.id;
                      const superAdminCount = staffList.filter((u) => u.role === "ROLE_SUPER_ADMIN").length;
                      const activeSuperAdminCount = staffList.filter(
                        (u) => u.role === "ROLE_SUPER_ADMIN" && u.enabled !== false
                      ).length;
                      const isRoot =
                        s.role === "ROLE_SUPER_ADMIN" &&
                        (superAdminCount <= 1 || (s.enabled !== false && activeSuperAdminCount <= 1));

                      return (
                        <div
                          key={s.id}
                          className="p-4 sm:p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors space-y-3"
                        >
                          {/* Top Row: Avatar + Name / Email + Status */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div
                                className={`w-10 h-10 rounded-2xl font-bold text-sm flex items-center justify-center shadow-sm text-white shrink-0 ${
                                  s.role === "ROLE_SUPER_ADMIN"
                                    ? "bg-amber-600"
                                    : s.role === "ROLE_ADMIN"
                                    ? "bg-purple-600"
                                    : s.role === "ROLE_MANAGER"
                                    ? "bg-blue-600"
                                    : "bg-emerald-600"
                                }`}
                              >
                                {s.name?.charAt(0) || "U"}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-slate-900 dark:text-white text-sm truncate block leading-snug">
                                    {s.name}
                                  </span>
                                  {isSelf && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold shrink-0">
                                      You
                                    </span>
                                  )}
                                </div>
                                <span
                                  className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate block mt-0.5"
                                  title={s.email}
                                >
                                  {s.email}
                                </span>
                              </div>
                            </div>

                            {/* Status Pill */}
                            <div className="shrink-0 pt-0.5">
                              {s.enabled === false ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse"></span>
                                  <span>Blocked</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span>Active</span>
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Middle Row: Role, Student ID, Phone, Created Date, Address */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {/* Role badge */}
                            <span
                              className={`px-2.5 py-0.5 rounded-md text-[10px] font-black border ${
                                s.role === "ROLE_SUPER_ADMIN"
                                  ? "bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/30"
                                  : s.role === "ROLE_MANAGER"
                                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-300 border-blue-500/30"
                                  : s.role === "ROLE_ADMIN"
                                  ? "bg-purple-500/10 text-purple-600 dark:text-purple-300 border-purple-500/30"
                                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                              }`}
                            >
                              {s.role === "ROLE_STUDENT" ? "STUDENT" : s.role}
                            </span>

                            {/* Student ID */}
                            {s.studentId && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                ID: {s.studentId}
                              </span>
                            )}

                            {/* Phone */}
                            {s.phone && (
                              <a
                                href={`tel:${s.phone}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40"
                              >
                                <Phone className="w-2.5 h-2.5 text-slate-400" />
                                <span>{s.phone}</span>
                              </a>
                            )}

                            {/* Created Date */}
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                              <Calendar className="w-2.5 h-2.5" />
                              <span>{new Date(s.createdAt).toLocaleDateString()}</span>
                            </span>

                            {/* Address */}
                            {s.address && (
                              <span
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] text-slate-400 dark:text-slate-500 max-w-full truncate"
                                title={s.address}
                              >
                                <MapPin className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{s.address}</span>
                              </span>
                            )}
                          </div>

                          {/* Bottom Row: Actions Bar */}
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/60 flex items-center justify-end gap-1.5 flex-wrap">
                            {/* View Wallet Action (Read-Only) */}
                            {isStudent && (
                              <button
                                onClick={() => handleOpenStudentWallet(s)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 transition-all cursor-pointer"
                                title={`View ${s.name}'s wallet ledger (${(s.creditBalance || 0).toLocaleString()} Credits)`}
                              >
                                <Coins className="w-3.5 h-3.5 text-amber-500" />
                                <span>{formatCompactCredits(s.creditBalance)} Credits</span>
                              </button>
                            )}

                            {/* Gift Course Button (Super Admin Only, for Students Only) */}
                            {isStudent && isSuperAdmin && (
                              <button
                                onClick={() => handleOpenGiftModal(s)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 border border-amber-500/20 transition-all cursor-pointer"
                                title={`Gift Course Access to ${s.name}`}
                              >
                                <Gift className="w-3.5 h-3.5" />
                                <span>Gift Access</span>
                              </button>
                            )}

                            {/* Edit Account Details */}
                            <button
                              onClick={() => handleOpenEditStaff(s)}
                              disabled={!canManage}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                canManage
                                  ? "text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-purple-500/30"
                                  : "text-slate-300 dark:text-slate-700 border-transparent cursor-not-allowed opacity-40"
                              }`}
                              title={canManage ? "Edit account details" : "Requires Super Admin clearance"}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            {/* Toggle Block / Unblock */}
                            <button
                              onClick={() => handleToggleStaffStatus(s)}
                              disabled={!canManage || isSelf || isRoot || togglingStaffId === s.id}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                                s.enabled === false
                                  ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20"
                                  : "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20"
                              } disabled:opacity-30 disabled:cursor-not-allowed`}
                              title={s.enabled === false ? "Unblock account login" : "Block / Suspend account"}
                            >
                              {s.enabled === false ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Unblock</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5" />
                                  <span>Block</span>
                                </>
                              )}
                            </button>

                            {/* Delete */}
                            <button
                              onClick={() => handleDeleteStaff(s)}
                              disabled={!canManage || isSelf || isRoot}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                              title={canManage ? "Delete account" : "Requires Super Admin clearance"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <TablePagination
                  currentPage={staffPage}
                  totalPages={totalStaffPages}
                  totalItems={filteredUsers.length}
                  itemsPerPage={STAFF_PAGE_SIZE}
                  onPageChange={setStaffPage}
                  itemName="accounts"
                />
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: SYSTEM & EMAIL SETTINGS                                              */}
          {/* ========================================================================= */}
          {activeTab === "settings" && (
            <AdminSettingsTab
              language={language}
              user={user}
              isSuperAdmin={isSuperAdmin}
              refreshProfile={refreshProfile}
              loadAllAdminData={loadAllAdminData}
              emailNotificationsEnabled={emailNotificationsEnabled}
              setEmailNotificationsEnabled={setEmailNotificationsEnabled}
              smtpConfigured={smtpConfigured}
              setSmtpConfigured={setSmtpConfigured}
              openDeleteConfirm={openDeleteConfirm}
              showDeleteSuccess={showDeleteSuccess}
            />
          )}


          {/* ========================================================================= */}
          {/* TAB: CAMPUS NOTICE BOARD & REAL-TIME MARQUEE ALERTS                       */}
          {/* ========================================================================= */}
          {activeTab === "notices" && (
            <div className="space-y-6">
              {/* Top Banner Card */}
              <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Megaphone className="w-5 h-5" />
                    </div>
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">
                      Campus Live Notice Board & Real-Time Marquee Ticker
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-2xl">
                    Publish real-time announcements, emergency alerts, and updates to the single-line banner on the Southeast University archive homepage. Changes stream instantly without student page reload.
                  </p>
                </div>

                <button
                  onClick={openNewNoticeModal}
                  className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 shadow-md shadow-blue-600/25 shrink-0 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publish Announcement</span>
                </button>
              </div>

              {/* Stats Overview */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400">Total Notices</p>
                    <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{notices.length}</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500">
                    <FileText className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400">Live On Hero</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <p className="text-xl font-black text-emerald-600 dark:text-emerald-400">
                        {notices.filter((n) => n.active).length}
                      </p>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400">Urgent Alerts</p>
                    <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">
                      {notices.filter((n) => n.type === "ALERT" || n.type === "IMPORTANT").length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-500">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400">Info & Routines</p>
                    <p className="text-xl font-black text-purple-600 dark:text-purple-400 mt-1">
                      {notices.filter((n) => n.type === "INFO" || n.type === "UPDATE").length}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-500">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Search & Filter Bar */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={noticeSearch}
                    onChange={(e) => setNoticeSearch(e.target.value)}
                    placeholder="Search announcements by keyword or link..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  {noticeSearch && (
                    <button
                      onClick={() => setNoticeSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                    <Filter className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={noticeTypeFilter}
                      onChange={(e) => setNoticeTypeFilter(e.target.value)}
                      className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
                    >
                      <option value="ALL">All Notice Types ({notices.length})</option>
                      <option value="INFO">Information (INFO)</option>
                      <option value="ALERT">Urgent Alerts (ALERT)</option>
                      <option value="IMPORTANT">Important (IMPORTANT)</option>
                      <option value="UPDATE">Updates (UPDATE)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Notices Table */}
              <div className="bg-white dark:bg-[#0d1527] rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40 text-slate-400 font-extrabold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 min-w-[280px]">Announcement Message</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Target Link</th>
                        <th className="py-3.5 px-4">Schedule / Auto-Pause</th>
                        <th className="py-3.5 px-4">Priority</th>
                        <th className="py-3.5 px-4">Live Toggle</th>
                        <th className="py-3.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {paginatedNotices.length > 0 ? (
                        paginatedNotices.map((notice) => (
                          <tr
                            key={notice.id}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                          >
                            {/* Status */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {notice.expiresAt && renderNowMs > 0 && new Date(notice.expiresAt).getTime() < renderNowMs ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                                  AUTO-PAUSED (EXPIRED)
                                </span>
                              ) : notice.active && notice.startsAt && renderNowMs > 0 && new Date(notice.startsAt).getTime() > renderNowMs ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                  SCHEDULED
                                </span>
                              ) : notice.active ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  LIVE
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-400 border border-slate-200/60 dark:border-slate-700/60">
                                  PAUSED
                                </span>
                              )}
                            </td>

                            {/* Message */}
                            <td className="py-3.5 px-4">
                              <div className="space-y-1">
                                <p className="font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                                  {notice.text}
                                </p>
                                {notice.createdAt && (
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    Added {new Date(notice.createdAt).toLocaleString()}
                                  </p>
                                )}
                              </div>
                            </td>

                            {/* Category Badge */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {notice.type === "ALERT" ? (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
                                  ALERT
                                </span>
                              ) : notice.type === "IMPORTANT" ? (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  IMPORTANT
                                </span>
                              ) : notice.type === "UPDATE" ? (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  UPDATE
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                  INFO
                                </span>
                              )}
                            </td>

                            {/* Link */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              {notice.link ? (
                                <Link
                                  href={notice.link}
                                  target={notice.link.startsWith("http") ? "_blank" : undefined}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline max-w-[150px] truncate"
                                  title={notice.link}
                                prefetch={false}>
                                  <span className="truncate">{notice.link}</span>
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </Link>
                              ) : (
                                <span className="text-slate-400 text-xs">-</span>
                              )}
                            </td>

                            {/* Schedule / Auto-Pause */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="space-y-0.5">
                                {notice.startsAt && (
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    From: {new Date(notice.startsAt).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                  </p>
                                )}
                                {notice.expiresAt ? (
                                  <p className={`text-[11px] font-bold font-mono ${renderNowMs > 0 && new Date(notice.expiresAt).getTime() < renderNowMs ? "text-rose-500" : "text-emerald-500 dark:text-emerald-400"}`}>
                                    {renderNowMs > 0 && new Date(notice.expiresAt).getTime() < renderNowMs ? "Auto-Paused: " : "Until: "}
                                    {new Date(notice.expiresAt).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                                  </p>
                                ) : (
                                  <span className="text-slate-400 text-xs">Permanent</span>
                                )}
                              </div>
                            </td>

                            {/* Priority */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                P: {notice.priority || 0}
                              </span>
                            </td>

                            {/* Live Toggle */}
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <button
                                onClick={() => handleToggleNoticeStatus(notice)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                  notice.active
                                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 border border-amber-500/30"
                                    : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30"
                                }`}
                                title={notice.active ? "Click to Pause notice" : "Click to Broadcast live"}
                              >
                                {notice.active ? "Pause" : "Go Live"}
                              </button>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => openEditNoticeModal(notice)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="Edit Notice"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteNotice(notice)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                  title="Delete Notice"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="py-12 text-center">
                            <div className="max-w-xs mx-auto space-y-3">
                              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                                <Megaphone className="w-6 h-6" />
                              </div>
                              <p className="font-bold text-sm text-slate-700 dark:text-slate-300">
                                No announcements found
                              </p>
                              <p className="text-xs text-slate-400">
                                {noticeSearch || noticeTypeFilter !== "ALL"
                                  ? "Try adjusting your search query or filter"
                                  : "Click the Publish Announcement button to post your first live hero banner notice."}
                              </p>
                              <button
                                onClick={openNewNoticeModal}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 transition-colors cursor-pointer"
                              >
                                Publish First Announcement
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Footer with TablePagination */}
                {totalNoticePages > 1 && (
                  <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30">
                    <TablePagination
                      currentPage={noticePage}
                      totalPages={totalNoticePages}
                      totalItems={filteredNotices.length}
                      itemsPerPage={NOTICE_PAGE_SIZE}
                      onPageChange={setNoticePage}
                      itemName="notices"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB: COMMUNITY LIVE CHATROOM MODERATION                                    */}
          {/* ========================================================================= */}
          {activeTab === "chat" && (
            <AdminChatModerationTab
              language={language}
              isSuperAdmin={isSuperAdmin}
              chatMessages={chatMessages}
              setChatMessages={setChatMessages}
              pinnedChatMessage={pinnedChatMessage}
              setPinnedChatMessage={setPinnedChatMessage}
              activeChatUsersCount={activeChatUsersCount}
              setActiveChatUsersCount={setActiveChatUsersCount}
              staffList={staffList}
              setStaffList={setStaffList}
              chatRetention={chatRetention}
              setChatRetention={setChatRetention}
              selectedChatRetentionDays={selectedChatRetentionDays}
              setSelectedChatRetentionDays={setSelectedChatRetentionDays}
              onPreviewImage={setAdminPreviewImage}
              openDeleteConfirm={openDeleteConfirm}
              showDeleteSuccess={showDeleteSuccess}
            />
          )}


          {/* ========================================================================= */}
          {/* TAB: REPORTS & ANALYTICS (EXECUTIVE VISUAL TELEMETRY)                      */}
          {/* ========================================================================= */}
          {activeTab === "analytics" && (
            <AdminAnalyticsView
              language={language}
              isSuperAdmin={isSuperAdmin}
              onNavigateTab={(tab: any) => setActiveTab(tab)}
            />
          )}

          {/* ========================================================================= */}
          {/* TAB: ENTERPRISE ACTIVITY & AUDIT LOGS (STRICTLY SUPER ADMIN ONLY)          */}
          {/* ========================================================================= */}
          {isSuperAdmin && activeTab === "activityLogs" && (
            <AdminActivityLogsTab
              isSuperAdmin={isSuperAdmin}
              userRole={user?.role}
              userEmail={user?.email}
              onTotalItemsChange={setActivityLogsTotalCount}
            />
          )}
        </main>
      </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT MATERIAL                                              */}
      {/* ========================================================================= */}
      <AdminResourceModal
        showResourceModal={showResourceModal}
        closeResourceModal={closeResourceModal}
        editingResource={editingResource}
        handleSaveResource={handleSaveResource}
        resDeptFilter={resDeptFilter}
        setResDeptFilter={setResDeptFilter}
        courses={courses}
        teachers={teachers}
        filteredModalCourses={filteredModalCourses}
        filteredModalTeachers={filteredModalTeachers}
        resCourseCode={resCourseCode}
        setResCourseCode={setResCourseCode}
        resTeacherId={resTeacherId}
        setResTeacherId={setResTeacherId}
        dynamicDepartments={dynamicDepartments}
        departmentStatsMap={departmentStatsMap}
        language={language}
        resTitle={resTitle}
        setResTitle={setResTitle}
        resType={resType}
        setResType={setResType}
        resSemester={resSemester}
        setResSemester={setResSemester}
        setResYear={setResYear}
        resourceDupCheck={resourceDupCheck}
        resCourseVideoUrl={resCourseVideoUrl}
        setResCourseVideoUrl={setResCourseVideoUrl}
        resFileUrl={resFileUrl}
        setResFileUrl={setResFileUrl}
        resFileName={resFileName}
        setResFileName={setResFileName}
        resFileSize={resFileSize}
        setResFileSize={setResFileSize}
        smartModalUploadMeta={smartModalUploadMeta}
        setViewingResource={setViewingResource}
        savingResource={savingResource}
      />

      {isSuperAdmin && fbShareResource && (
        <FacebookShareModal
          resource={fbShareResource}
          onClose={() => setFbShareResource(null)}
          onPublished={(resId, postId, fbPostedAt) => {
            setResources((prev) =>
              prev.map((item) =>
                item.id === resId
                  ? { ...item, fbPostId: postId, fbPostedAt: fbPostedAt || new Date().toISOString() }
                  : item
              )
            );
          }}
        />
      )}

      <AdminCourseModal
        showCourseModal={showCourseModal}
        setShowCourseModal={setShowCourseModal}
        editingCourse={editingCourse}
        handleSaveCourse={handleSaveCourse}
        courseFormCode={courseFormCode}
        setCourseFormCode={setCourseFormCode}
        courseFormIsCustomDept={courseFormIsCustomDept}
        setCourseFormIsCustomDept={setCourseFormIsCustomDept}
        courseFormCustomDept={courseFormCustomDept}
        setCourseFormCustomDept={setCourseFormCustomDept}
        courseFormDept={courseFormDept}
        setCourseFormDept={setCourseFormDept}
        dynamicDepartments={dynamicDepartments}
        courseFormTitle={courseFormTitle}
        setCourseFormTitle={setCourseFormTitle}
        courseFormCredits={courseFormCredits}
        setCourseFormCredits={setCourseFormCredits}
        courseFormSemester={courseFormSemester}
        setCourseFormSemester={setCourseFormSemester}
        courseFormIsLab={courseFormIsLab}
        setCourseFormIsLab={setCourseFormIsLab}
        courseFormPrereq={courseFormPrereq}
        setCourseFormPrereq={setCourseFormPrereq}
        courseFormTeacherId={courseFormTeacherId}
        setCourseFormTeacherId={setCourseFormTeacherId}
        teachers={teachers}
        courseFormVideoUrl={courseFormVideoUrl}
        setCourseFormVideoUrl={setCourseFormVideoUrl}
        savingCourse={savingCourse}
      />

      <AdminCourseVideoModal
        showCourseVideoModal={showCourseVideoModal}
        closeCourseVideoModal={closeCourseVideoModal}
        handleSaveCourseVideo={handleSaveCourseVideo}
        courseVideoDeptFilter={courseVideoDeptFilter}
        setCourseVideoDeptFilter={setCourseVideoDeptFilter}
        dynamicDepartments={dynamicDepartments}
        departmentStatsMap={departmentStatsMap}
        courses={courses}
        teachers={teachers}
        language={language}
        courseVideoOnlyActive={courseVideoOnlyActive}
        setCourseVideoOnlyActive={setCourseVideoOnlyActive}
        eligibleVideoTeachers={eligibleVideoTeachers}
        eligibleVideoTeacherOptions={eligibleVideoTeacherOptions}
        courseVideoTeacherId={courseVideoTeacherId}
        handleSelectTeacherForVideo={handleSelectTeacherForVideo}
        teacherCoursesList={teacherCoursesList}
        loadingTeacherCourses={loadingTeacherCourses}
        courseVideoCode={courseVideoCode}
        handleSelectCourseForVideo={handleSelectCourseForVideo}
        courseVideoUrl={courseVideoUrl}
        setCourseVideoUrl={setCourseVideoUrl}
        setTeacherCoursesList={setTeacherCoursesList}
        setCourses={setCourses}
        savingCourseVideo={savingCourseVideo}
      />



      {/* ========================================================================= */}
      {/* MODAL 3: ADD / EDIT FACULTY (FULL CRUD & LIGHT/DARK PARITY)               */}
      {/* ========================================================================= */}
      {showTeacherModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">
                  {editingTeacher ? `Edit Faculty: ${editingTeacher.name}` : "Add New Faculty Member"}
                </h3>
              </div>
              <button
                onClick={() => setShowTeacherModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={teacherFormName}
                    onChange={(e) => setTeacherFormName(e.target.value)}
                    placeholder="e.g. Prof. Dr. Abdul Kadar Muhammad Masum"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Initial (2-5 ch)</label>
                  <input
                    type="text"
                    value={teacherFormInitial}
                    onChange={(e) => setTeacherFormInitial(e.target.value.toUpperCase())}
                    placeholder="e.g. DAKM"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Designation</label>
                  <input
                    type="text"
                    value={teacherFormDesignation}
                    onChange={(e) => setTeacherFormDesignation(e.target.value)}
                    placeholder="e.g. Associate Professor & Director, IQAC"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Room / Office</label>
                  <input
                    type="text"
                    value={teacherFormRoom}
                    onChange={(e) => setTeacherFormRoom(e.target.value)}
                    placeholder="e.g. 105, 1st Floor"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-300 block">Department *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherFormIsCustomDept(!teacherFormIsCustomDept);
                        if (!teacherFormIsCustomDept) setTeacherFormCustomDept("");
                      }}
                      className="text-[10px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
                    >
                      {teacherFormIsCustomDept ? "← Pick from List" : "+ Enter Custom"}
                    </button>
                  </div>
                  {teacherFormIsCustomDept ? (
                    <input
                      type="text"
                      required
                      value={teacherFormCustomDept}
                      onChange={(e) => setTeacherFormCustomDept(e.target.value.toUpperCase())}
                      placeholder="e.g. CSE, EEE, LAW"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-purple-500/50 text-slate-900 dark:text-white font-mono placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  ) : (
                    <select
                      value={teacherFormDept}
                      onChange={(e) => {
                        if (e.target.value === "__NEW__") {
                          setTeacherFormIsCustomDept(true);
                          setTeacherFormCustomDept("");
                        } else {
                          setTeacherFormDept(e.target.value);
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

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Employment Category</label>
                  <select
                    value={teacherFormCategory}
                    onChange={(e) => setTeacherFormCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-semibold"
                  >
                    <option value="FULL_TIME_FACULTY">Full-Time Faculty</option>
                    <option value="ADJUNCT_FACULTY">Adjunct Faculty</option>
                    <option value="VISITING_FACULTY">Visiting Faculty</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">University Email</label>
                  <input
                    type="email"
                    value={teacherFormEmail}
                    onChange={(e) => setTeacherFormEmail(e.target.value)}
                    placeholder="e.g. director.iqac@seu.edu.bd"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 block">Phone / Mobile</label>
                  <input
                    type="text"
                    value={teacherFormPhone}
                    onChange={(e) => setTeacherFormPhone(e.target.value)}
                    placeholder="e.g. +8801700000000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 dark:text-slate-300 block">
                    Avatar / Profile Picture
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    Device upload or image URL
                  </span>
                </div>

                <div className="flex items-center gap-3.5">
                  {/* Photo Preview Thumbnail */}
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center overflow-hidden shrink-0 shadow-sm relative group">
                    {teacherFormImage ? (
                      <>
                        <img
                          src={teacherFormImage}
                          alt="Faculty Preview"
                          className="w-full h-full object-cover object-[center_15%]"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setTeacherFormImage("")}
                          title="Remove Photo"
                          className="absolute inset-0 bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 text-rose-400" />
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <Users className="w-5 h-5 text-slate-400 mb-0.5" />
                        <span className="text-[9px] font-bold text-slate-400">No Photo</span>
                      </div>
                    )}
                  </div>

                  {/* Device Upload Button + URL input */}
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="faculty-device-photo-upload"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-500 text-white shadow-sm cursor-pointer transition-all"
                      >
                        {uploadingTeacherImage ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Uploading...</span>
                          </>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload from Device</span>
                          </>
                        )}
                      </label>
                      <input
                        id="faculty-device-photo-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleUploadTeacherImage}
                        disabled={uploadingTeacherImage}
                        className="hidden"
                      />

                      {teacherFormImage && (
                        <button
                          type="button"
                          onClick={() => setTeacherFormImage("")}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <input
                        type="text"
                        value={teacherFormImage}
                        onChange={(e) => setTeacherFormImage(e.target.value)}
                        placeholder="Or enter image URL (https://... or /uploads/...)"
                        className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono text-[11px] placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Faculty YouTube Channel / Lecture Playlist URL */}
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between mb-1">
                  <span className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wide inline-flex items-center gap-1 shadow-2xs">
                      ▶ YouTube
                    </span>
                    <span>Official YouTube Channel / Lecture Playlist (Optional)</span>
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">One YouTube link per faculty</span>
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={teacherFormYoutubeUrl}
                    onChange={(e) => setTeacherFormYoutubeUrl(e.target.value)}
                    placeholder="https://www.youtube.com/@channel or playlist link"
                    className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-red-500 font-medium text-xs transition-colors"
                  />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-red-500 pointer-events-none">
                    <Video className="w-4 h-4" />
                  </div>
                  {teacherFormYoutubeUrl && (
                    <button
                      type="button"
                      onClick={() => setTeacherFormYoutubeUrl("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      title="Clear YouTube link"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-1">
                  <span>💡</span>
                  <span>শিক্ষকের নিজস্ব ইউটিউব চ্যানেল বা কোর্স লেকচার প্লেলিস্টের লিংক দিন (শিক্ষার্থীরা প্রোফাইলে দেখতে পাবে)।</span>
                </p>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTeacherModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTeacher}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5"
                >
                  {savingTeacher ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingTeacher ? "Save Faculty Profile" : "Register Faculty"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminDeptManageModal
        showDeptManageModal={showDeptManageModal}
        setShowDeptManageModal={setShowDeptManageModal}
        editingDeptCode={editingDeptCode}
        handleSaveDepartment={handleSaveDepartment}
        deptFormCode={deptFormCode}
        setDeptFormCode={setDeptFormCode}
        deptFormName={deptFormName}
        setDeptFormName={setDeptFormName}
        savingDept={savingDept}
      />

      {/* ========================================================================= */}
      {/* MODAL 4: PROVISION USER / STAFF ACCOUNT                                   */}
      {/* ========================================================================= */}
      <AdminStaffAndGiftModals
        language={language}
        isSuperAdmin={isSuperAdmin}
        courses={courses}
        teachers={teachers}
        showStaffModal={showStaffModal}
        setShowStaffModal={setShowStaffModal}
        staffName={staffName}
        setStaffName={setStaffName}
        staffEmail={staffEmail}
        setStaffEmail={setStaffEmail}
        staffPhone={staffPhone}
        setStaffPhone={setStaffPhone}
        staffStudentId={staffStudentId}
        setStaffStudentId={setStaffStudentId}
        staffPassword={staffPassword}
        setStaffPassword={setStaffPassword}
        staffRole={staffRole}
        setStaffRole={setStaffRole}
        savingStaff={savingStaff}
        handleCreateStaff={handleCreateStaff}
        showEditStaffModal={showEditStaffModal}
        setShowEditStaffModal={setShowEditStaffModal}
        editStaffName={editStaffName}
        setEditStaffName={setEditStaffName}
        editStaffEmail={editStaffEmail}
        setEditStaffEmail={setEditStaffEmail}
        editStaffStudentId={editStaffStudentId}
        setEditStaffStudentId={setEditStaffStudentId}
        editStaffRole={editStaffRole}
        setEditStaffRole={setEditStaffRole}
        editStaffPhone={editStaffPhone}
        setEditStaffPhone={setEditStaffPhone}
        editStaffAddress={editStaffAddress}
        setEditStaffAddress={setEditStaffAddress}
        updatingStaff={updatingStaff}
        handleUpdateStaff={handleUpdateStaff}
        showGiftCourseModal={showGiftCourseModal}
        setShowGiftCourseModal={setShowGiftCourseModal}
        giftTargetStudent={giftTargetStudent}
        giftCourseCode={giftCourseCode}
        setGiftCourseCode={setGiftCourseCode}
        giftTeacherId={giftTeacherId}
        setGiftTeacherId={setGiftTeacherId}
        giftValidityMonths={giftValidityMonths}
        setGiftValidityMonths={setGiftValidityMonths}
        giftNote={giftNote}
        setGiftNote={setGiftNote}
        giftingCourse={giftingCourse}
        handleGiftCourseSubmit={handleGiftCourseSubmit}
        studentUnlockedCourses={studentUnlockedCourses}
        loadingStudentUnlocks={loadingStudentUnlocks}
        revokingUnlockKey={revokingUnlockKey}
        handleRevokeUnlockedCourse={handleRevokeUnlockedCourse}
        showStudentWalletModal={showStudentWalletModal}
        setShowStudentWalletModal={setShowStudentWalletModal}
        selectedWalletStudent={selectedWalletStudent}
        setSelectedWalletStudent={setSelectedWalletStudent}
        studentWalletData={studentWalletData}
        setStudentWalletData={setStudentWalletData}
        loadingStudentWallet={loadingStudentWallet}
      />

      {/* ========================================================================= */}
      {/* MODAL 5: QUICK REGISTER NEW DEPARTMENT                                     */}
      {/* ========================================================================= */}
      {showAddDeptModal && (
        <div
          onClick={() => setShowAddDeptModal(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border-t sm:border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-2xl space-y-5 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-blue-500/20 text-blue-400 shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">Register Academic Department</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Instantly appears across all filters, courses &amp; faculty</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddDeptModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewDepartment} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">
                  Department Code or Acronym *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newDeptInput}
                  onChange={(e) => setNewDeptInput(e.target.value.toUpperCase())}
                  placeholder="e.g. LAW, PHR, ARCH, BNG, ECO"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono text-sm placeholder-slate-400 focus:outline-none focus:border-blue-500"
                />
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                  Enter uppercase acronym. System prevents duplicate department registrations automatically.
                </p>
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-2 block">
                  Currently Active Departments ({dynamicDepartments.length}):
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                  {dynamicDepartments.map((dept) => (
                    <span
                      key={dept}
                      className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                    >
                      {dept}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25"
                >
                  Register Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* ========================================================================= */}
      {/* MODAL: PUBLISH / EDIT CAMPUS NOTICE ANNOUNCEMENT                           */}
      {/* ========================================================================= */}
      {showNoticeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#0d1527] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-500">
                  <Megaphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    {editingNoticeId ? "Edit Campus Notice" : "Publish Campus Announcement"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Streams live to the single-line banner above hero on homepage
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowNoticeModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveNotice} className="p-6 space-y-4">
              {/* Notice Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-bold text-slate-700 dark:text-slate-300">
                    Announcement Message <span className="text-red-500">*</span>
                  </label>
                  <span className={`text-[11px] font-mono ${noticeText.length > 280 ? "text-amber-500 font-bold" : "text-slate-400"}`}>
                    {noticeText.length}/300
                  </span>
                </div>
                <textarea
                  required
                  rows={3}
                  maxLength={300}
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  placeholder="e.g. Southeast University Midterm Examination Fall 2026 routine is now officially published. Check courses for question archives!"
                  className="w-full px-3.5 py-2.5 rounded-2xl text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none leading-relaxed"
                />
              </div>

              {/* Notice Type Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Notice Type & Urgency
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: "INFO", label: "Information", color: "blue", desc: "General update" },
                    { id: "ALERT", label: "Urgent Alert", color: "red", desc: "Exam / Emergency" },
                    { id: "IMPORTANT", label: "Important", color: "amber", desc: "Deadline / Notice" },
                    { id: "UPDATE", label: "Routine", color: "emerald", desc: "Portal changes" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setNoticeType(item.id as any)}
                      className={`p-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                        noticeType === item.id
                          ? "bg-blue-500/10 border-blue-500 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/30"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      <p className="text-xs font-bold">{item.label}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{item.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Link (Optional) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Target Link / URL <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <div className="relative">
                  <LinkIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={noticeLink}
                    onChange={(e) => setNoticeLink(e.target.value)}
                    placeholder="e.g. /courses or /pricing or https://seu.edu.bd/notice"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-2xl text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              {/* Date & Time Scheduling with Auto-Pause (Optional) */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={noticeHasSchedule}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setNoticeHasSchedule(checked);
                        if (!checked) {
                          setNoticeStartsAt("");
                          setNoticeExpiresAt("");
                        }
                      }}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-blue-500" />
                        <span>Schedule For Later or Set Auto-Pause Expiry</span>
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {noticeHasSchedule
                          ? "Custom display time window active"
                          : "Default: Goes LIVE immediately & remains permanent indefinitely"}
                      </p>
                    </div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    noticeHasSchedule
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  }`}>
                    {noticeHasSchedule ? "Scheduled" : "Live Always"}
                  </span>
                </label>

                {noticeHasSchedule && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 space-y-3 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Starts At */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Starts From (Publish Time)
                        </label>
                        <input
                          type="datetime-local"
                          value={noticeStartsAt}
                          onChange={(e) => setNoticeStartsAt(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>

                      {/* Expires At */}
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          Auto-Pause At (Expiration)
                        </label>
                        <input
                          type="datetime-local"
                          min={noticeStartsAt || toLocalDateTimeInputValue(new Date().toISOString())}
                          value={noticeExpiresAt}
                          onChange={(e) => setNoticeExpiresAt(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                        />
                      </div>
                    </div>

                    {/* Quick Relative Presets */}
                    <div className="pt-1">
                      <p className="text-[10px] font-semibold text-slate-400 mb-1">Quick Relative Presets:</p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date(Date.now() + 1 * 24 * 60 * 60 * 1000);
                            const pad = (n: number) => String(n).padStart(2, "0");
                            setNoticeExpiresAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-colors cursor-pointer"
                        >
                          +24 Hours (1 Day)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
                            const pad = (n: number) => String(n).padStart(2, "0");
                            setNoticeExpiresAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 hover:bg-purple-500/20 transition-colors cursor-pointer"
                        >
                          +3 Days
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                            const pad = (n: number) => String(n).padStart(2, "0");
                            setNoticeExpiresAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors cursor-pointer"
                        >
                          +7 Days (1 Week)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
                            const pad = (n: number) => String(n).padStart(2, "0");
                            setNoticeExpiresAt(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-colors cursor-pointer"
                        >
                          +30 Days (1 Month)
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setNoticeStartsAt("");
                            setNoticeExpiresAt("");
                            setNoticeHasSchedule(false);
                          }}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          Clear (Permanent)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Display Priority & Status Toggle Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Priority */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Display Priority <span className="text-slate-400 font-normal">(Higher shows first)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={noticePriority}
                    onChange={(e) => setNoticePriority(parseInt(e.target.value) || 0)}
                    className="w-full px-3.5 py-2 rounded-2xl text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-mono"
                  />
                </div>

                {/* Status Toggle */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Live Broadcast Status
                  </label>
                  <label className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noticeActive}
                      onChange={(e) => setNoticeActive(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {noticeActive ? "Active on Live Banner" : "Draft (Paused)"}
                    </span>
                  </label>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowNoticeModal(false)}
                  className="px-4 py-2.5 rounded-2xl font-bold text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNotice}
                  className="px-5 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25 flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
                >
                  {savingNotice && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingNoticeId ? "Save Changes" : "Publish Announcement"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* FLASH PRICING CAMPAIGN MANAGEMENT MODAL (SUPER ADMIN ONLY)                 */}
      {/* ========================================================================= */}
      <AdminCampaignModal
        showCampaignModal={showCampaignModal}
        isSuperAdmin={isSuperAdmin}
        language={language}
        setShowCampaignModal={setShowCampaignModal}
        editingCampaignId={editingCampaignId}
        setEditingCampaignId={setEditingCampaignId}
        campaignName={campaignName}
        setCampaignName={setCampaignName}
        campaignBadgeText={campaignBadgeText}
        setCampaignBadgeText={setCampaignBadgeText}
        campaignDescription={campaignDescription}
        setCampaignDescription={setCampaignDescription}
        campaignSem1Price={campaignSem1Price}
        setCampaignSem1Price={setCampaignSem1Price}
        campaignSem2Price={campaignSem2Price}
        setCampaignSem2Price={setCampaignSem2Price}
        campaignYear1Price={campaignYear1Price}
        setCampaignYear1Price={setCampaignYear1Price}
        campaignStartsAt={campaignStartsAt}
        setCampaignStartsAt={setCampaignStartsAt}
        campaignExpiresAt={campaignExpiresAt}
        setCampaignExpiresAt={setCampaignExpiresAt}
        campaignActive={campaignActive}
        setCampaignActive={setCampaignActive}
        savingCampaign={savingCampaign}
        loadingCampaigns={loadingCampaigns}
        pricingCampaigns={pricingCampaigns}
        handleSaveCampaign={handleSaveCampaign}
        loadPricingCampaigns={loadPricingCampaigns}
        handleToggleCampaign={handleToggleCampaign}
        openEditCampaignModal={openEditCampaignModal}
        handleDeleteCampaign={handleDeleteCampaign}
      />

      <AdminReviewAndViewerModals
        language={language}
        courses={courses}
        teachers={teachers}
        isImageFile={isImageFile}
        editingContribution={editingContribution}
        setEditingContribution={setEditingContribution}
        contribEditTitle={contribEditTitle}
        setContribEditTitle={setContribEditTitle}
        contribEditDept={contribEditDept}
        setContribEditDept={setContribEditDept}
        contribEditCourseCode={contribEditCourseCode}
        setContribEditCourseCode={setContribEditCourseCode}
        contribEditTeacherId={contribEditTeacherId}
        setContribEditTeacherId={setContribEditTeacherId}
        contribEditType={contribEditType}
        setContribEditType={setContribEditType}
        contribEditSemester={contribEditSemester}
        setContribEditSemester={setContribEditSemester}
        contribEditFeedback={contribEditFeedback}
        setContribEditFeedback={setContribEditFeedback}
        contribEditDupCheck={contribEditDupCheck}
        savingContributionEdit={savingContributionEdit}
        handleSaveAndApproveContribution={handleSaveAndApproveContribution}
        rejectingContribution={rejectingContribution}
        setRejectingContribution={setRejectingContribution}
        rejectFeedback={rejectFeedback}
        setRejectFeedback={setRejectFeedback}
        rejectAiObservation={rejectAiObservation}
        isAiGeneratingReject={isAiGeneratingReject}
        handleAiSuggestRejectReason={handleAiSuggestRejectReason}
        handleConfirmRejectModal={handleConfirmRejectModal}
        rejectingPayment={rejectingPayment}
        setRejectingPayment={setRejectingPayment}
        rejectPaymentNotes={rejectPaymentNotes}
        setRejectPaymentNotes={setRejectPaymentNotes}
        isAiGeneratingPaymentReject={isAiGeneratingPaymentReject}
        handleAiSuggestPaymentRejectReason={handleAiSuggestPaymentRejectReason}
        handleConfirmRejectPaymentModal={handleConfirmRejectPaymentModal}
        processingQueueKeys={processingQueueKeys}
        deleteConfirmModal={deleteConfirmModal}
        setDeleteConfirmModal={setDeleteConfirmModal}
        isProcessingDelete={isProcessingDelete}
        handleExecuteDeleteConfirm={handleExecuteDeleteConfirm}
        deleteSuccessModal={deleteSuccessModal}
        setDeleteSuccessModal={setDeleteSuccessModal}
        adminPreviewImage={adminPreviewImage}
        setAdminPreviewImage={setAdminPreviewImage}
        imageZoom={imageZoom}
        setImageZoom={setImageZoom}
        imageRotate={imageRotate}
        setImageRotate={setImageRotate}
        viewingResource={viewingResource}
        setViewingResource={setViewingResource}
        setResFileUrl={setResFileUrl}
        setResFileName={setResFileName}
        setEditingResource={setEditingResource}
        setResources={setResources}
        loadAllAdminData={loadAllAdminData}
        paymentToApprove={paymentToApprove}
        setPaymentToApprove={setPaymentToApprove}
        handleConfirmPaymentApprove={handleConfirmPaymentApprove}
        isApprovingPaymentModal={isApprovingPaymentModal}
      />
    </div>
  );
}
