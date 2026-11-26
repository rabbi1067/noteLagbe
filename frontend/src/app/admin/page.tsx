"use client";

import dynamic from "next/dynamic";
const AdminAnalyticsView = dynamic(() => import("@/components/AdminAnalyticsView"), { ssr: false });
const AdminAdvisingManager = dynamic(() => import("@/components/AdminAdvisingManager"), { ssr: false });
const AdminSectionGroupsManager = dynamic(() => import("@/components/AdminSectionGroupsManager"), { ssr: false });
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
import { api, ChatMessageDto, warmupBackend, getToken } from "@/lib/api";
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
import coursesCatalogData from "@/data/courses_catalog.json";
import { mergeCoursesWithCatalog } from "@/lib/courseCatalogHelper";
import SearchableTeacherSelect from "@/components/SearchableTeacherSelect";
import SearchableDepartmentSelect, { type DeptStatCount } from "@/components/SearchableDepartmentSelect";
import SearchableResourceTypeSelect from "@/components/SearchableResourceTypeSelect";
import FacultyAvatar from "@/components/FacultyAvatar";
const DeleteConfirmationModal = dynamic(
  () => import("@/components/DeleteConfirmationModal").then((m) => m.DeleteConfirmationModal),
  { ssr: false }
);
const DeleteSuccessModal = dynamic(
  () => import("@/components/DeleteConfirmationModal").then((m) => m.DeleteSuccessModal),
  { ssr: false }
);
const MultiPageUploader = dynamic(() => import("@/components/MultiPageUploader"), { ssr: false });
const PDFViewerModal = dynamic(() => import("@/components/PDFViewerModal"), { ssr: false });
const PaymentApproveModal = dynamic(() => import("@/components/PaymentApproveModal"), { ssr: false });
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

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  itemName?: string;
}

function TablePagination({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  itemName = "items",
}: PaginationProps) {
  if (totalItems <= 0) return null;

  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentPage <= 4) {
        pages.push(1, 2, 3, 4, 5, "...", totalPages);
      } else if (currentPage >= totalPages - 3) {
        pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages);
      }
    }
    return pages;
  };

  return (
    <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div className="text-slate-500 font-medium">
        Showing <span className="font-bold text-slate-800 dark:text-slate-200">{startItem}</span> to{" "}
        <span className="font-bold text-slate-800 dark:text-slate-200">{endItem}</span> of{" "}
        <span className="font-bold text-slate-800 dark:text-slate-200">{totalItems}</span> {itemName}
      </div>

      <div className="flex items-center gap-1.5 self-center sm:self-auto flex-wrap">
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage === 1}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 transition-colors"
          title="Previous Page"
        >
          <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>

        {getPageNumbers().map((p, idx) =>
          typeof p === "number" ? (
            <button
              key={idx}
              onClick={() => onPageChange(p)}
              className={`w-7 h-7 rounded-lg font-bold text-xs transition-colors ${
                currentPage === p
                  ? "bg-blue-600 text-white shadow-sm"
                  : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700"
              }`}
            >
              {p}
            </button>
          ) : (
            <span key={idx} className="px-1 text-slate-400 font-bold select-none">
              ...
            </span>
          )
        )}

        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage === totalPages}
          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 transition-colors"
          title="Next Page"
        >
          <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </button>
      </div>
    </div>
  );
}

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
  SOFTWARE: "CSE",
  ENGLISH: "ENG",
  TEXTILE: "TEX",
  TE: "TEX",
  PHARMACY: "PHR",
  BANGLA: "BNG",
  BEN: "BNG",
  ECONOMICS: "ECO",
  ARCHITECTURE: "ARCH",
  SWE: "CSE",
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

  // Section Groups Live Count in Sidebar
  const [sectionGroupsCount, setSectionGroupsCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    const fetchSectionGroupsCount = async () => {
      try {
        const res = await fetch("/api/section-groups");
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data && Array.isArray(data.groups)) {
            setSectionGroupsCount(data.groups.length);
          }
        }
      } catch (err) {
        // silent fallback
      }
    };

    fetchSectionGroupsCount();
    return () => {
      isMounted = false;
    };
  }, []);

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
  const [courses, setCourses] = useState<any[]>(() => sortCoursesNaturally(coursesCatalogData as any[]));
  const [adminBatchFilter, setAdminBatchFilter] = useState<"ALL" | "BATCH_60_71" | "BATCH_72_PLUS">("ALL");
  const [teachers, setTeachers] = useState<any[]>([]);
  const [adminReviews, setAdminReviews] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState<boolean>(true);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean>(false);
  const [smtpSender, setSmtpSender] = useState<string>("Not Configured");
  const [smtpHost, setSmtpHost] = useState<string>("smtp.gmail.com:587 (TLS)");
  const [emailProvider, setEmailProvider] = useState<string>("SMTP");
  const [emailSenderInput, setEmailSenderInput] = useState<string>("");
  const [emailSenderNameInput, setEmailSenderNameInput] = useState<string>("NoteLagbe • Southeast University");
  const [emailHostInput, setEmailHostInput] = useState<string>("smtp.gmail.com");
  const [emailPortInput, setEmailPortInput] = useState<number>(587);
  const [emailWebhookUrlInput, setEmailWebhookUrlInput] = useState<string>("");
  const [emailSecretInput, setEmailSecretInput] = useState<string>("");
  const [showEmailSecret, setShowEmailSecret] = useState<boolean>(false);
  const [emailHasSecret, setEmailHasSecret] = useState<boolean>(false);
  const [emailSecretPreview, setEmailSecretPreview] = useState<string>("");
  const [emailCredentialSource, setEmailCredentialSource] = useState<string>("NOT_CONFIGURED");
  const [savingEmailConfig, setSavingEmailConfig] = useState<boolean>(false);
  const [showEmailConfigForm, setShowEmailConfigForm] = useState<boolean>(false);
  const [togglingEmail, setTogglingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [showSmtpGuide, setShowSmtpGuide] = useState(false);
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

  // Subscription Payments & Active Subscribers States
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL" | "SUBSCRIBERS" | "CAMPAIGNS">("PENDING");
  const [paymentSearch, setPaymentSearch] = useState("");
  const [activeSubscribers, setActiveSubscribers] = useState<any[]>([]);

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

  // Financial Waivers States
  const [waiverStatusFilter, setWaiverStatusFilter] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [waiverSearch, setWaiverSearch] = useState("");
  const [processingQueueKey, setProcessingQueueKey] = useState<string | null>(null);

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
  const [chatSearch, setChatSearch] = useState("");
  const [chatSenderFilter, setChatSenderFilter] = useState<"ALL" | "STUDENT" | "FACULTY" | "ADMIN">("ALL");
  const [chatTypeFilter, setChatTypeFilter] = useState<"ALL" | "TEXT" | "VOICE" | "IMAGE">("ALL");
  const [chatDateFilter, setChatDateFilter] = useState<"ALL" | "TODAY" | "YESTERDAY" | "WEEK" | "CUSTOM">("ALL");
  const [chatCustomDate, setChatCustomDate] = useState<string>("");
  const [chatPage, setChatPage] = useState(1);
  const [chatPageSize, setChatPageSize] = useState(10);
  const [adminPreviewImage, setAdminPreviewImage] = useState<string | null>(null);
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null);
  const adminAudioRef = useRef<HTMLAudioElement | null>(null);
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
  const [savingChatRetention, setSavingChatRetention] = useState(false);
  const [purgingChatMessages, setPurgingChatMessages] = useState(false);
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
  const isRefreshingQueuesRef = useRef(false);
  const pendingQueueRefreshOptsRef = useRef<{ includeResources: boolean; includeSubscribers: boolean } | null>(null);
  const queueSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  // Custom Department full names mapping (e.g. { "ICT": "Information & Communication Technology" })
  const [customDeptNames, setCustomDeptNames] = useState<Record<string, string>>({});
  const hasHydratedDeptPrefsRef = useRef(false);

  // Deleted Departments tracked cleanly so deleting a default or custom unit stays reflected everywhere
  const [deletedDepartments, setDeletedDepartments] = useState<string[]>([]);

  // Global Add Department State
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [newDeptInput, setNewDeptInput] = useState("");

  // Custom Departments registered by Admin (persisted in localStorage)
  const [customDepartments, setCustomDepartments] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const savedNames = localStorage.getItem("notelagbe_admin_custom_dept_names");
        if (savedNames) {
          const parsed: Record<string, string> = JSON.parse(savedNames);
          const migrated: Record<string, string> = {};
          Object.entries(parsed).forEach(([key, val]) => {
            const normalized = normalizeDeptCode(key);
            migrated[normalized] = val;
          });
          setCustomDeptNames(migrated);
        }

        const savedDepts = localStorage.getItem("notelagbe_admin_custom_departments");
        if (savedDepts) {
          const list: string[] = JSON.parse(savedDepts);
          const migrated = Array.from(
            new Set(
              list
                .map((d) => normalizeDeptCode(d))
                .filter((d) => d && d !== "CE" && d !== "CIVIL")
            )
          );
          setCustomDepartments(migrated);
          localStorage.setItem("notelagbe_admin_custom_departments", JSON.stringify(migrated));
        }

        const savedDeleted = localStorage.getItem("notelagbe_admin_deleted_departments");
        if (savedDeleted) {
          const list: string[] = JSON.parse(savedDeleted);
          const migratedDeleted = Array.from(
            new Set(list.map((d) => normalizeDeptCode(d)).filter(Boolean))
          );
          setDeletedDepartments(migratedDeleted);
        }
      } catch {}
      hasHydratedDeptPrefsRef.current = true;
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && hasHydratedDeptPrefsRef.current) {
      try {
        localStorage.setItem("notelagbe_admin_custom_dept_names", JSON.stringify(customDeptNames));
      } catch {}
    }
  }, [customDeptNames]);

  useEffect(() => {
    if (typeof window !== "undefined" && hasHydratedDeptPrefsRef.current) {
      try {
        localStorage.setItem("notelagbe_admin_custom_departments", JSON.stringify(customDepartments));
      } catch {}
    }
  }, [customDepartments]);

  useEffect(() => {
    if (typeof window !== "undefined" && hasHydratedDeptPrefsRef.current) {
      try {
        localStorage.setItem("notelagbe_admin_deleted_departments", JSON.stringify(deletedDepartments));
      } catch {}
    }
  }, [deletedDepartments]);

  // Derived Dynamic Unique Departments directly synced with Departments & Academic Units (No Duplicates)
  const dynamicDepartments = useMemo(() => {
    const deletedSet = new Set(deletedDepartments.map((d) => d.trim().toUpperCase()));
    const set = new Set<string>();
    DEFAULT_DEPARTMENT_CODES.forEach((d) => {
      const code = d.toUpperCase();
      if (!deletedSet.has(code)) set.add(code);
    });
    courses.forEach((c: any) => {
      if (c.department && typeof c.department === "string" && c.department.trim()) {
        const norm = normalizeDeptCode(c.department);
        if (norm !== "CE" && norm !== "CIVIL" && !deletedSet.has(norm)) set.add(norm);
      }
    });
    teachers.forEach((t: any) => {
      if (t.department && typeof t.department === "string" && t.department.trim()) {
        const norm = normalizeDeptCode(t.department);
        if (norm !== "CE" && norm !== "CIVIL" && !deletedSet.has(norm)) set.add(norm);
      }
    });
    customDepartments.forEach((d) => {
      if (d && typeof d === "string" && d.trim()) {
        const norm = normalizeDeptCode(d);
        if (norm !== "CE" && norm !== "CIVIL" && !deletedSet.has(norm)) set.add(norm);
      }
    });
    return Array.from(set).sort();
  }, [courses, teachers, customDepartments, deletedDepartments]);

  const [assigning, setAssigning] = useState(false);
  const [refreshingMaterialsFast, setRefreshingMaterialsFast] = useState(false);

  const handleFastRefreshMaterials = async () => {
    if (refreshingMaterialsFast) return;
    setRefreshingMaterialsFast(true);
    try {
      const [rData, cList, tList] = await Promise.all([
        api.admin.getResources(),
        api.courses.getAll(),
        api.teachers.getAll(),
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
  const isImageFile = (url?: string) => {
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
          method: rejectingPayment.method || "bKash",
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

    // 1. Instantly close modal and optimistically update UI (0ms delay)
    setRejectingPayment(null);
    setProcessingQueueKey(`payment-${id}`);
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

    toast.success(
      language === "bn"
        ? "পেমেন্ট বাতিল ও শিক্ষার্থীকে নোট পাঠানো হয়েছে!"
        : "Payment declined and rejection note sent to student!"
    );

    // 2. Background persistence to server
    try {
      const updated = await api.admin.rejectPayment(id, feedback);
      applyStatusUpdate(setPayments, id, updated, "REJECTED");
      notifyDataChanged("payment", "rejected", id);
    } catch (err: any) {
      setPayments(prevPayments);
      toast.error(err.message || "Failed to reject payment on server. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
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
    setActiveSubscribers((prev) =>
      prev.map((s) => (s.id === id ? { ...s, paused: nextPaused } : s))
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

    try {
      const updated = await api.admin.toggleSubscriptionPause(id);
      setActiveSubscribers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updated } : s))
      );
      notifyDataChanged("subscription", nextPaused ? "paused" : "resumed", id);
    } catch (err: any) {
      // Rollback on failure
      setActiveSubscribers((prev) =>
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
    const uploadedResId = rejectingContribution.uploadedResource?.id;
    const prevContributions = contributions;
    const prevResources = resources;
    const feedback = rejectFeedback.trim() || "Submission does not meet quality or curriculum standards.";

    // 1. Instantly close modal and optimistically update UI (0ms delay)
    setRejectingContribution(null);
    setProcessingQueueKey(`contribution-${id}`);
    markSelfQueueMutation();

    setContributions((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              status: "REJECTED" as const,
              adminFeedback: feedback,
              reviewedAt: new Date().toISOString(),
            }
          : c
      )
    );
    if (uploadedResId) {
      setResources((prev) => prev.filter((r) => r.id !== uploadedResId));
    }

    toast.success(
      language === "bn"
        ? "সাবমিশন বাতিল করা হয়েছে!"
        : "Contribution rejected and file purged!"
    );

    // 2. Background persistence to server
    try {
      const updated = await api.admin.rejectContribution(id, feedback);
      applyStatusUpdate(setContributions, id, updated, "REJECTED");
      notifyDataChanged("contribution", "rejected", id);
      if (uploadedResId) {
        notifyDataChanged("resource", "deleted", uploadedResId);
      }
    } catch (err: any) {
      // Rollback on network failure
      setContributions(prevContributions);
      if (uploadedResId) {
        setResources(prevResources);
      }
      toast.error(err.message || "Failed to reject contribution on server. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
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

    setSavingContributionEdit(true);
    setProcessingQueueKey(`contribution-${editingContribution.id}`);
    try {
      const updated = await api.admin.approveContribution(editingContribution.id, {
        title: contribEditTitle.trim(),
        teacherId: contribEditTeacherId === "0" || !contribEditTeacherId ? null : Number(contribEditTeacherId),
        resourceType: contribEditType,
        semesterName: contribEditSemester.trim(),
        courseCode: contribEditCourseCode.trim(),
        department: contribEditDept.trim().toUpperCase(),
        feedback: contribEditFeedback.trim(),
      });

      const targetId = editingContribution.id;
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
      markSelfQueueMutation();
      invalidateDuplicateSlotCache();
      notifyDataChanged("contribution", "approved", targetId);
      notifyDataChanged("subscription", "unlocked", targetId);
      notifyDataChanged("resource", "approved", resourceId);
      if (contribEditCourseCode.trim()) {
        notifyDataChanged("course", "updated", contribEditCourseCode.trim());
      }
      confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
      toast.success("Contribution updated and approved! Published with correct details.");
      setEditingContribution(null);
      void refreshVerificationQueues({ includeResources: true });
    } catch (err: any) {
      toast.error(err.message || "Failed to update and approve contribution");
    } finally {
      setSavingContributionEdit(false);
      setProcessingQueueKey(null);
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
  const [activityLogsData, setActivityLogsData] = useState<{
    items: any[];
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
    retentionPolicy: string;
    todayCount: number;
    uniqueIpCount: number;
    retentionDays?: number;
  }>({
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

  const handleUpdateActivityLogRetention = async (days: number) => {
    if (!isSuperAdmin || user?.role !== "ROLE_SUPER_ADMIN") {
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
      loadActivityLogs(1, activityLogSearch, activityLogCategory);
      notifyDataChanged("activity_log", "retention_updated", days);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update retention policy.");
    } finally {
      setUpdatingActivityLogRetention(false);
    }
  };

  const loadActivityLogs = useCallback(
    async (page = 1, search = "", category = "ALL") => {
      setLoadingActivityLogs(true);
      try {
        const res = await api.admin.getActivityLogs({
          page,
          size: 15,
          search: search.trim() || undefined,
          actionType: category !== "ALL" ? category : undefined,
        });
        const isSuper =
          (user?.role || "").toUpperCase() === "ROLE_SUPER_ADMIN" ||
          (user?.role || "").toUpperCase() === "SUPER_ADMIN";
        if (res) {
          if (!isSuper && Array.isArray(res.items)) {
            const sanitized = res.items.filter(
              (item: any) =>
                item.actionType !== "BILLING" &&
                !item.action?.startsWith("PAYMENT_") &&
                !item.action?.startsWith("WAIVER_")
            );
            setActivityLogsData({
              ...res,
              items: sanitized,
              totalItems: Math.min(res.totalItems, sanitized.length),
            });
          } else {
            setActivityLogsData(res);
          }
        }
      } catch (err: any) {
        console.error("Failed to load activity logs:", err);
      } finally {
        setLoadingActivityLogs(false);
      }
    },
    []
  );

  const handleOpenClearLogsModal = () => {
    if (!isSuperAdmin || activeTab !== "activityLogs") {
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
    if (!isSuperAdmin || activeTab !== "activityLogs") {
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
      loadActivityLogs(1, "", "ALL");
      notifyDataChanged("activity_log", "cleared", 0);
    } catch (err: any) {
      setClearLogsError(err?.message || "Invalid Super Admin password or permission denied.");
    } finally {
      setClearingLogs(false);
    }
  };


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
  const [revokingUnlockKey, setRevokingUnlockKey] = useState<number | null>(null);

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

  // Admin Profile & Security State
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminAddress, setAdminAddress] = useState("");
  const [adminAvatarUrl, setAdminAvatarUrl] = useState("");
  const [uploadingAdminAvatar, setUploadingAdminAvatar] = useState(false);
  const [removingAdminAvatar, setRemovingAdminAvatar] = useState(false);
  const [showAvatarUrlInput, setShowAvatarUrlInput] = useState(false);
  const [customAvatarUrl, setCustomAvatarUrl] = useState("");
  const [isEditingAdminProfile, setIsEditingAdminProfile] = useState(false);
  const [savingAdminProfile, setSavingAdminProfile] = useState(false);

  // Password Management State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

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

  const loadAllAdminData = async (isInitial = false) => {
    if (!isInitial && isLoadingAdminRef.current) {
      pendingFullReloadRef.current = true;
      return;
    }
    isLoadingAdminRef.current = true;
    if (isInitial) {
      setLoading(true);
    }
    const defaultSettings = {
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

    try {
      // Launch core overview & academic directory requests together in Tier 1 so
      // entering /admin or Materials & Exam Papers renders immediately in 1 round-trip.
      const tier1Promises = Promise.all([
        api.admin.getStats().catch(() => null).then((sData) => {
          setStats(sData);
          return sData;
        }),
        api.admin.getProfile().catch(() => null).then((profileData) => {
          if (profileData) {
            setAdminProfile(profileData);
            setAdminName(profileData.name || "");
            setAdminEmail(profileData.email || "");
            setAdminPhone(profileData.phone || "");
            setAdminAddress(profileData.address || "");
            setAdminAvatarUrl(profileData.avatarUrl || "");
          } else if (user) {
            setAdminProfile({
              name: user.name,
              email: user.email,
              phone: user.phone || "",
              address: user.address || "",
              role: user.role,
              avatarUrl: user.avatarUrl || "",
              enabled: true,
            });
            setAdminName(user.name || "");
            setAdminEmail(user.email || "");
            setAdminPhone(user.phone || "");
            setAdminAddress(user.address || "");
            setAdminAvatarUrl(user.avatarUrl || "");
          }
          return profileData;
        }),
        api.admin.getResources().then((rData) => {
          if (Array.isArray(rData)) {
            setResources(rData);
          }
        }).catch((err) => {
          console.warn('[Admin] Preserving cached resources after refresh error:', err);
        }),
        api.courses.getAll().then((cList) => {
          if (Array.isArray(cList) && cList.length > 0) {
            const sortedCourses = mergeCoursesWithCatalog(cList);
            setCourses(sortedCourses);
            setResCourseCode((prev) => prev || sortedCourses[0]?.code);
          }
        }).catch((err) => {
          console.warn('[Admin] Preserving cached courses after refresh error:', err);
          setCourses((prev) => prev.length > 0 ? prev : sortCoursesNaturally(coursesCatalogData as any[]));
        }),
        api.teachers.getAll().then((tList) => {
          if (Array.isArray(tList) && tList.length > 0) {
            setTeachers(tList);
          }
        }).catch((err) => {
          console.warn('[Admin] Preserving cached teachers after refresh error:', err);
        }),
      ]).finally(() => {
        if (isInitial) {
          setLoading(false);
        }
      });

      // Staged, bounded concurrency batches to protect Render free-tier container and HikariCP connection pool.
      // Critical: Existing data is retained on transient network lag/reboots and never zeroed out.
      await tier1Promises;

      // Batch 1: Settings, Notices & User Directory Data
      await Promise.all([
        api.admin.getNotices().catch(() => []).then((noticeData) => {
          setNotices(noticeData || []);
          return noticeData;
        }),
        api.admin.getSettings().catch(() => defaultSettings).then((settingsData) => {
          if (settingsData && typeof settingsData.emailNotificationsEnabled === "boolean") {
            setEmailNotificationsEnabled(settingsData.emailNotificationsEnabled);
            if (typeof settingsData.smtpConfigured === "boolean") {
              setSmtpConfigured(settingsData.smtpConfigured);
            }
            if (settingsData.smtpSender) setSmtpSender(settingsData.smtpSender);
            if (settingsData.smtpHost) setSmtpHost(settingsData.smtpHost);
            if (settingsData.provider) setEmailProvider(settingsData.provider);
            if (settingsData.senderEmail !== undefined) setEmailSenderInput(settingsData.senderEmail || "");
            if (settingsData.senderName) setEmailSenderNameInput(settingsData.senderName);
            if (settingsData.rawSmtpHost) setEmailHostInput(settingsData.rawSmtpHost);
            if (settingsData.smtpPort) setEmailPortInput(settingsData.smtpPort);
            if (settingsData.webhookUrl !== undefined) setEmailWebhookUrlInput(settingsData.webhookUrl || "");
            if (typeof settingsData.hasSecret === "boolean") setEmailHasSecret(settingsData.hasSecret);
            if (settingsData.secretPreview !== undefined) setEmailSecretPreview(settingsData.secretPreview || "");
            if (settingsData.credentialSource) setEmailCredentialSource(settingsData.credentialSource);
          }
          return settingsData;
        }),
        api.admin.getStaff().then((staffData) => {
          if (Array.isArray(staffData)) {
            const visibleStaffList = isSuperAdmin
              ? staffData
              : staffData.filter((u: any) => u.role === 'ROLE_STUDENT');
            setStaffList(visibleStaffList);
          }
        }).catch((err) => {
          console.warn('[Admin] Preserving cached staff after refresh error:', err);
        }),
      ]);

      // Batch 2: Moderation & Verification Queues
      await Promise.all([
        (isSuperAdmin ? api.admin.getPayments().catch(() => null) : Promise.resolve([])).then((pData) => {
          if (Array.isArray(pData)) setPayments(pData);
        }),
        api.admin.getContributions().then((cData) => {
          if (Array.isArray(cData)) setContributions(cData);
        }).catch(() => {}),
        api.admin.getWaivers().then((wData) => {
          if (Array.isArray(wData)) setWaivers(wData);
        }).catch(() => {}),
        api.admin.getReviews().then((revData) => {
          if (Array.isArray(revData)) setAdminReviews(revData);
        }).catch(() => {}),
      ]);

      // Batch 3: Background Telemetry, Chat & System State
      await Promise.all([
        api.chat.getMessages().then((chatMsgs) => {
          if (Array.isArray(chatMsgs)) setChatMessages(chatMsgs);
        }).catch(() => {}),
        api.chat.getPinned().then((pinnedChat) => {
          if (pinnedChat !== undefined) setPinnedChatMessage(pinnedChat);
        }).catch(() => {}),
        api.chat.getActiveCount().then((chatActiveData) => {
          setActiveChatUsersCount(chatActiveData?.activeCount ?? 0);
        }).catch(() => {}),
        api.admin.getChatRetention().then((chatRetentionData) => {
          if (chatRetentionData) {
            setChatRetention(chatRetentionData);
            setSelectedChatRetentionDays(chatRetentionData.retentionDays ?? 30);
          }
        }).catch(() => {}),
        isSuperAdmin
          ? api.admin.getSubscriptions(true).then((subs) => {
              if (Array.isArray(subs)) setActiveSubscribers(subs);
            }).catch(() => {})
          : Promise.resolve(),
        isSuperAdmin
          ? api.admin.getPricingCampaigns().then((camps) => {
              if (Array.isArray(camps)) setPricingCampaigns(camps);
            }).catch(() => {})
          : Promise.resolve(),
        api.admin.getActivityLogs({ page: 1, size: 15 }).then((logData) => {
          if (logData) setActivityLogsData(logData);
        }).catch(() => {}),
      ]);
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

  useEffect(() => {
    if (!isSuperAdmin || activeTab !== "activityLogs") return;
    let active = true;
    queueMicrotask(() => {
      if (active) {
        void loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
      }
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, activeTab, activityLogPage, activityLogSearch, activityLogCategory, loadActivityLogs]);

  // Real-time automatic polling (4 seconds) when viewing Security & Activity Logs tab (Super Admin Only)
  useEffect(() => {
    if (!isSuperAdmin || activeTab !== "activityLogs") return;
    const interval = setInterval(() => {
      loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
    }, 4000);
    return () => clearInterval(interval);
  }, [isSuperAdmin, activeTab, activityLogPage, activityLogSearch, activityLogCategory, loadActivityLogs]);


  // Data Loading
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
    async (opts?: { includeResources?: boolean; includeSubscribers?: boolean }) => {
      const includeResources = Boolean(opts?.includeResources);
      const includeSubscribers = Boolean(opts?.includeSubscribers) && isSuperAdmin;

      if (isRefreshingQueuesRef.current) {
        const prev = pendingQueueRefreshOptsRef.current;
        pendingQueueRefreshOptsRef.current = {
          includeResources: Boolean(prev?.includeResources || includeResources),
          includeSubscribers: Boolean(prev?.includeSubscribers || includeSubscribers),
        };
        return;
      }

      isRefreshingQueuesRef.current = true;
      try {
        const [pData, cData, wData, revData, resData, subData, campData] = await Promise.all([
          isSuperAdmin ? api.admin.getPayments().catch(() => null) : Promise.resolve(null),
          api.admin.getContributions().catch(() => null),
          api.admin.getWaivers().catch(() => null),
          api.admin.getReviews().catch(() => null),
          includeResources ? api.admin.getResources().catch(() => null) : Promise.resolve(null),
          includeSubscribers ? api.admin.getSubscriptions(true).catch(() => null) : Promise.resolve(null),
          isSuperAdmin ? api.admin.getPricingCampaigns().catch(() => null) : Promise.resolve(null),
        ]);

        if (Array.isArray(pData)) setPayments(pData);
        if (Array.isArray(cData)) setContributions(cData);
        if (Array.isArray(wData)) setWaivers(wData);
        if (Array.isArray(revData)) setAdminReviews(revData);
        if (Array.isArray(resData)) setResources(resData);
        if (Array.isArray(subData)) setActiveSubscribers(subData);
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
    [isSuperAdmin]
  );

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
    if (payload.action === "admin_broadcast" || payload.action === "connected") return;

    const entity = payload.entity || "all";
    const isQueueEvent = QUEUE_SYNC_ENTITIES.has(entity);

    // Ignore SSE echoes triggered by our own local moderation action (state is already updated instantly)
    if (isQueueEvent && Date.now() - lastSelfQueueMutationAtRef.current < 1500) {
      return;
    }

    if (isSuperAdmin && (activeTab === "activityLogs" || entity === "activity_log" || entity === "security_alert")) {
      loadActivityLogs(activityLogPage, activityLogSearch, activityLogCategory);
      if (entity === "security_alert") {
        toast.error("🚨 Security Alert: High-frequency traffic spike or brute-force hit detected!");
      }
    }

    if (isQueueEvent || entity === "focus") {
      const needResources = entity === "contribution" || entity === "focus";
      const needSubscribers = isSuperAdmin && (entity === "payment" || entity === "waiver" || entity === "subscription" || entity === "focus");
      if (queueSyncTimerRef.current) clearTimeout(queueSyncTimerRef.current);
      queueSyncTimerRef.current = setTimeout(() => {
        void refreshVerificationQueues({
          includeResources: needResources,
          includeSubscribers: needSubscribers,
        });
      }, 300);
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
    setResCourseVideoUrl("");
  };

  const openNewResourceModal = () => {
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
    setResCourseVideoUrl(existingVideo);
    if (r.teacher?.id && r.course?.code) {
      api.teachers.getCourses(Number(r.teacher.id)).then((tchCourses: any[]) => {
        const found = tchCourses?.find(
          (tc: any) => (tc.course?.code || tc.code)?.toUpperCase() === r.course?.code?.toUpperCase()
        );
        if (found?.videoUrl) {
          setResCourseVideoUrl(found.videoUrl);
        }
      }).catch(() => {});
    }
    setShowResourceModal(true);
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resCourseCode) {
      toast.error("Please select a target course for the material");
      return;
    }
    if (!resTitle.trim()) {
      toast.error("Please enter a title for the material");
      return;
    }
    if (!resFileUrl.trim()) {
      toast.error("Please upload a file or document from your device");
      return;
    }

    if (resourceDupCheck.isDuplicate) {
      toast.error("This material already exists for this course and semester.");
      return;
    }

    const resolvedFileUrl = resFileUrl.trim() || editingResource?.fileUrl || "";
    const payload: any = {
      title: resTitle.trim(),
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

    if (editingResource) {
      const targetId = editingResource.id;
      const prevResource = editingResource;
      const optimisticUpdated = {
        ...editingResource,
        ...payload,
        course: matchedCourse || editingResource.course,
        teacher: matchedTeacher || editingResource.teacher,
      };

      // 1. Instant 0ms Optimistic UI update
      setResources((prev) => prev.map((r) => (r.id === targetId ? optimisticUpdated : r)));
      closeResourceModal();
      toast.success("Resource updated successfully!");

      // 2. Perform API call in background without blocking UI
      api.admin.updateResource(targetId, payload)
        .then((updated) => {
          if (updated) {
            setResources((prev) => prev.map((r) => (r.id === targetId ? { ...optimisticUpdated, ...updated } : r)));
          }
          invalidateDuplicateSlotCache();
          notifyDataChanged("resource", "updated", targetId);
        })
        .catch((err: any) => {
          // Rollback on error
          setResources((prev) => prev.map((r) => (r.id === targetId ? prevResource : r)));
          toast.error(err.message || "Failed to update resource");
        });
    } else {
      const tempId = Date.now();
      const optimisticNew = {
        id: tempId,
        ...payload,
        course: matchedCourse || { code: resCourseCode, name: resCourseCode },
        teacher: matchedTeacher || null,
        status: "APPROVED",
        createdAt: new Date().toISOString(),
      };

      // 1. Instant 0ms Optimistic UI update
      setResources((prev) => [optimisticNew, ...prev]);
      closeResourceModal();
      confetti({ particleCount: 50, spread: 60, origin: { y: 0.7 } });
      toast.success("New academic material uploaded successfully!");

      // 2. Perform API call in background without blocking UI
      api.admin.createResource(payload)
        .then((created) => {
          if (created?.id) {
            setResources((prev) => prev.map((r) => (r.id === tempId ? created : r)));
            notifyDataChanged("resource", "created", payload.title);
          }
          invalidateDuplicateSlotCache(payload.courseCode);
        })
        .catch((err: any) => {
          // Rollback on error
          setResources((prev) => prev.filter((r) => r.id !== tempId));
          toast.error(err.message || "Failed to save resource");
        });
    }

    // If resCourseVideoUrl was modified while editing/uploading, update course video optimistically in background
    if (resCourseCode && resCourseVideoUrl !== undefined) {
      const cleanVid = resCourseVideoUrl.trim();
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
          notifyDataChanged("resource", "deleted", id);
          notifyDataChanged("contribution", "deleted", id);
          setResources((prev) => prev.filter((r) => r.id !== id));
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
    if (!customDepartments.includes(finalDept)) {
      setCustomDepartments((prev) => [...prev, finalDept]);
    }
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
    if (!customDepartments.includes(finalDept)) {
      setCustomDepartments((prev) => [...prev, finalDept]);
    }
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
    const currentName = customDeptNames[upper] || meta?.name || `${upper} Department`;
    setEditingDeptCode(upper);
    setDeptFormCode(upper);
    setDeptFormName(currentName);
    setShowDeptManageModal(true);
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

        // 1. Update custom department names
        setCustomDeptNames((prev) => {
          const next = { ...prev };
          if (oldCode !== cleanCode) {
            delete next[oldCode];
          }
          next[cleanCode] = cleanName || DEFAULT_DEPARTMENT_META[cleanCode]?.name || `${cleanCode} Department`;
          return next;
        });

        // 2. Update custom & deleted departments arrays
        setDeletedDepartments((prev) => {
          const filtered = prev.filter((d) => d.toUpperCase() !== cleanCode);
          return oldCode !== cleanCode && !filtered.includes(oldCode)
            ? [...filtered, oldCode]
            : filtered;
        });
        setCustomDepartments((prev) => {
          const filtered = prev.filter((d) => d.toUpperCase() !== oldCode);
          if (!filtered.some((d) => d.toUpperCase() === cleanCode)) {
            filtered.push(cleanCode);
          }
          return filtered;
        });

        // 3. Cascade updates to courses, teachers, and active filters if department code changed
        if (oldCode !== cleanCode) {
          if (resDeptFilter.toUpperCase() === oldCode) setResDeptFilter(cleanCode);
          if (departmentFilter.toUpperCase() === oldCode) setDepartmentFilter(cleanCode);
          if (courseDeptFilter.toUpperCase() === oldCode) setCourseDeptFilter(cleanCode);
          if (teacherDeptFilter.toUpperCase() === oldCode) setTeacherDeptFilter(cleanCode);
          if (courseVideoDeptFilter.toUpperCase() === oldCode) setCourseVideoDeptFilter(cleanCode);
          const affectedCourses = courses.filter((c) => c.department?.toUpperCase() === oldCode);
          const affectedTeachers = teachers.filter((t) => t.department?.toUpperCase() === oldCode);

          for (const course of affectedCourses) {
            try {
              await api.admin.updateCourse(course.code, {
                title: course.title,
                department: cleanCode,
                credits: course.credits,
                semester: course.semester,
                isLab: course.lab || course.isLab,
                prerequisite: course.prerequisite,
                description: course.description,
              });
            } catch (err) {
              console.error("Course cascade update error:", err);
            }
          }

          for (const teacher of affectedTeachers) {
            try {
              await api.admin.updateTeacher(teacher.id, {
                name: teacher.name,
                initial: teacher.initial,
                department: cleanCode,
                designation: teacher.designation,
                room: teacher.room,
                email: teacher.email,
                phone: teacher.phone,
                image: teacher.image,
                category: teacher.category,
              });
            } catch (err) {
              console.error("Teacher cascade update error:", err);
            }
          }

          toast.success(
            `Department code updated to "${cleanCode}"! Cascaded to ${affectedCourses.length} courses and ${affectedTeachers.length} faculty members.`
          );
        } else {
          toast.success(`Department "${cleanCode}" details updated successfully!`);
        }
      } else {
        // Adding new department (also clears any prior deletion tombstone)
        if (dynamicDepartments.includes(cleanCode)) {
          toast.error(`Department "${cleanCode}" already exists in the system!`);
          setSavingDept(false);
          return;
        }

        setDeletedDepartments((prev) => prev.filter((d) => d.toUpperCase() !== cleanCode));
        setCustomDepartments((prev) =>
          prev.some((d) => d.toUpperCase() === cleanCode) ? prev : [...prev, cleanCode]
        );
        setCustomDeptNames((prev) => ({
          ...prev,
          [cleanCode]: cleanName || DEFAULT_DEPARTMENT_META[cleanCode]?.name || `${cleanCode} Department`,
        }));

        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
        toast.success(`Department "${cleanCode}" registered successfully!`);
      }

      setShowDeptManageModal(false);
      setShowAddDeptModal(false);
      setNewDeptInput("");
      notifyDataChanged("department", "updated", cleanCode);
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save department");
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = (deptCode: string) => {
    const upper = deptCode.toUpperCase();
    const deptFullName = customDeptNames[upper] || DEFAULT_DEPARTMENT_META[upper]?.name || `${upper} Department`;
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
      warningText: `Are you sure you want to delete the department definition for "${upper}"?${countWarning} It will be removed from all active filters and academic modules.`,
      confirmButtonText: "Delete Department",
      onConfirm: () => {
        setDeletedDepartments((prev) =>
          prev.some((d) => d.toUpperCase() === upper) ? prev : [...prev, upper]
        );
        setCustomDepartments((prev) => prev.filter((d) => d.toUpperCase() !== upper));
        setCustomDeptNames((prev) => {
          const next = { ...prev };
          delete next[upper];
          return next;
        });

        // Reset any active filters/modals still pointing at the deleted department
        if (resDeptFilter.toUpperCase() === upper) setResDeptFilter("ALL");
        if (departmentFilter.toUpperCase() === upper) setDepartmentFilter("ALL");
        if (courseDeptFilter.toUpperCase() === upper) setCourseDeptFilter("ALL");
        if (teacherDeptFilter.toUpperCase() === upper) setTeacherDeptFilter("ALL");
        if (courseVideoDeptFilter.toUpperCase() === upper) setCourseVideoDeptFilter("ALL");

        notifyDataChanged("department", "deleted", upper);
        toast.success(`Department "${upper}" removed successfully.`);
        showDeleteSuccess(
          "Department Deleted Successfully!",
          `Department "${upper}" has been removed from the university registry.`,
          upper
        );
      },
    });
  };

  // ---------------- Quick Register Department Legacy Bridge ----------------
  const handleAddNewDepartment = (e: React.FormEvent) => {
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
    setDeletedDepartments((prev) => prev.filter((d) => d.toUpperCase() !== cleanDept));
    setCustomDepartments((prev) =>
      prev.some((d) => d.toUpperCase() === cleanDept) ? prev : [...prev, cleanDept]
    );
    setNewDeptInput("");
    setShowAddDeptModal(false);
    confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
    notifyDataChanged("department", "created", cleanDept);
    toast.success(`Department "${cleanDept}" added successfully across all filters and modules!`);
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
      console.error("Failed to load student unlocked courses", err);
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
      // Reset selectors so admin can immediately gift another faculty or course if desired
      setGiftCourseCode("");
      setGiftTeacherId("");
      setGiftNote("");
      // Refresh the student's unlocked courses list in real-time
      fetchStudentUnlockedCourses(giftTargetStudent.id);
      notifyDataChanged("course_unlock", "gifted", giftTargetStudent.id);
      loadActivityLogs(1, activityLogSearch, activityLogCategory);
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
        setRevokingUnlockKey(unlockedCourse.id || unlockedCourse.courseId);
        try {
          await api.admin.revokeStudentUnlockedCourse(
            giftTargetStudent.id,
            unlockedCourse.courseId,
            unlockedCourse.id,
            unlockedCourse.teacherId ?? undefined
          );
          toast.success(`Access to ${unlockedCourse.courseCode}${facultyLabel} has been revoked.`);
          fetchStudentUnlockedCourses(giftTargetStudent.id);
          notifyDataChanged("course_unlock", "revoked", giftTargetStudent.id);
          loadActivityLogs(1, activityLogSearch, activityLogCategory);
        } catch (err: any) {
          toast.error(err.message || "Failed to revoke course access.");
          throw err;
        } finally {
          setRevokingUnlockKey(null);
        }
      },
    });
  };

  // ---------------- Admin Profile & Password Handlers ----------------
  const handleUploadAdminAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    setUploadingAdminAvatar(true);
    try {
      const res = await api.admin.uploadAvatar(file);
      setAdminAvatarUrl(res.avatarUrl);
      setAdminProfile((prev: any) => ({ ...prev, avatarUrl: res.avatarUrl }));
      toast.success("Profile image updated successfully!");
      if (refreshProfile) {
        await refreshProfile();
      }
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to upload profile image");
    } finally {
      setUploadingAdminAvatar(false);
      e.target.value = "";
    }
  };

  const handleRemoveAdminAvatar = () => {
    openDeleteConfirm({
      title: "Remove Profile Image",
      itemType: "Avatar",
      itemName: user?.name || "Administrator Profile Image",
      warningText: "Are you sure you want to remove your custom profile image? Your account will revert to the standard initial letter avatar.",
      confirmButtonText: "Remove Image",
      onConfirm: async () => {
        setRemovingAdminAvatar(true);
        try {
          await api.admin.removeAvatar();
          setAdminAvatarUrl("");
          setAdminProfile((prev: any) => ({ ...prev, avatarUrl: "" }));
          toast.success("Profile image removed successfully.");
          showDeleteSuccess(
            "Profile Image Removed!",
            "Your profile image has been removed and reset to default.",
            user?.name
          );
          if (refreshProfile) {
            await refreshProfile();
          }
          loadAllAdminData();
        } catch (err: any) {
          toast.error(err.message || "Failed to remove profile image");
          throw err;
        } finally {
          setRemovingAdminAvatar(false);
        }
      },
    });
  };

  const handleSaveAdminAvatarUrl = async () => {
    if (!customAvatarUrl.trim()) {
      toast.error("Please enter a valid image URL.");
      return;
    }
    setUploadingAdminAvatar(true);
    try {
      const res = await api.admin.updateProfile({
        name: adminName.trim() || user?.name || "Admin",
        phone: adminPhone.trim() || undefined,
        address: adminAddress.trim() || undefined,
        avatarUrl: customAvatarUrl.trim(),
      });
      setAdminAvatarUrl(res.avatarUrl || customAvatarUrl.trim());
      setAdminProfile((prev: any) => ({ ...prev, avatarUrl: res.avatarUrl || customAvatarUrl.trim() }));
      setShowAvatarUrlInput(false);
      setCustomAvatarUrl("");
      toast.success("Profile image URL updated successfully!");
      if (refreshProfile) {
        await refreshProfile();
      }
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile image URL");
    } finally {
      setUploadingAdminAvatar(false);
    }
  };

  const handleUpdateAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) {
      toast.error("Full name cannot be empty.");
      return;
    }
    setSavingAdminProfile(true);
    try {
      const res = await api.admin.updateProfile({
        name: adminName.trim(),
        phone: adminPhone.trim() || undefined,
        address: adminAddress.trim() || undefined,
        avatarUrl: adminAvatarUrl || null,
      });
      toast.success(res.message || "Admin profile updated successfully!");
      setAdminProfile((prev: any) => ({
        ...prev,
        name: adminName.trim(),
        phone: adminPhone.trim(),
        address: adminAddress.trim(),
      }));
      setIsEditingAdminProfile(false);
      if (refreshProfile) {
        await refreshProfile();
      }
      loadAllAdminData();
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setSavingAdminProfile(false);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Please enter your current password.");
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password do not match!");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await api.admin.changePassword({
        currentPassword,
        newPassword,
      });
      toast.success(res.message || "Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      toast.error(err.message || "Failed to update password");
    } finally {
      setChangingPassword(false);
    }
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
    if (processingQueueKey) return;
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
    if (isApprovingPaymentModal || processingQueueKey) return;
    const targetItem = payments.find((p) => p.id === id);
    if (!targetItem) return;

    const prevPayments = payments;
    markSelfQueueMutation();
    setProcessingQueueKey(actionKey);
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
      setProcessingQueueKey(null);
    }
  };

  const handleRejectPayment = (id: number) => {
    if (processingQueueKey) return;
    const found = payments.find((p) => p.id === id);
    if (found) {
      handleOpenRejectPaymentModal(found);
    } else {
      handleOpenRejectPaymentModal({ id });
    }
  };

  const handleApproveContribution = async (id: number) => {
    const actionKey = `contribution-${id}`;
    if (processingQueueKey) return;
    const targetItem = contributions.find((c) => c.id === id);
    if (!targetItem) return;

    const prevContributions = contributions;
    const prevResources = resources;

    // Instant optimistic update (0ms delay - instantly moves from pending to published)
    markSelfQueueMutation();
    setProcessingQueueKey(actionKey);

    const optimisticUpdated = {
      ...targetItem,
      status: "APPROVED" as const,
      reviewedAt: new Date().toISOString(),
    };
    applyStatusUpdate(setContributions, id, optimisticUpdated, "APPROVED");

    if (targetItem.uploadedResource?.id) {
      const resId = targetItem.uploadedResource.id;
      setResources((prev) =>
        prev.map((r) => (r.id === resId ? { ...r, status: "APPROVED" as const } : r))
      );
    }

    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
    toast.success(
      targetItem?.rewardType === "WALLET_10_CREDITS"
        ? "Contribution approved! Resource published & 10 credits added to student's wallet."
        : "Contribution approved! Resource is published and student's 2 reward courses unlocked."
    );

    try {
      let updated: any;
      try {
        updated = await api.admin.approveContribution(id);
      } catch (firstErr: any) {
        if (/waking up|timed out|timeout|sleep|সংযোগ/i.test(firstErr?.message || "")) {
          await new Promise((r) => setTimeout(r, 1200));
          updated = await api.admin.approveContribution(id);
        } else {
          throw firstErr;
        }
      }

      applyStatusUpdate(setContributions, id, updated, "APPROVED");
      if (updated?.uploadedResource?.id) {
        setResources((prev) =>
          prev.some((r) => r.id === updated.uploadedResource.id)
            ? prev.map((r) => (r.id === updated.uploadedResource.id ? updated.uploadedResource : r))
            : [updated.uploadedResource, ...prev]
        );
      }
      notifyDataChanged("contribution", "approved", id);
      notifyDataChanged("subscription", "unlocked", id);
      notifyDataChanged("resource", "approved", id);
      if (targetItem?.courseCode) {
        notifyDataChanged("course", "updated", targetItem.courseCode);
      }
    } catch (err: any) {
      setContributions(prevContributions);
      setResources(prevResources);
      toast.error(err.message || "Failed to approve contribution on server. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
    }
  };

  const handleRejectContribution = (id: number) => {
    if (processingQueueKey) return;
    const found = contributions.find((c) => c.id === id);
    if (found) {
      handleOpenRejectModal(found);
    } else {
      handleOpenRejectModal({ id });
    }
  };

  const handleApproveWaiver = async (id: number) => {
    const actionKey = `waiver-${id}`;
    if (processingQueueKey) return;
    const targetItem = waivers.find((w) => w.id === id);
    if (!targetItem) return;

    const prevWaivers = waivers;
    markSelfQueueMutation();
    setProcessingQueueKey(actionKey);

    // Instant optimistic update
    setWaivers((prev) =>
      prev.map((w) => (w.id === id ? { ...w, status: "APPROVED" as const } : w))
    );
    confetti({ particleCount: 70, spread: 80, origin: { y: 0.6 } });
    toast.success("Financial waiver approved! Student granted 1-Semester 6 Course Unlocks.");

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
      notifyDataChanged("waiver", "approved", id);
    } catch (err: any) {
      setWaivers(prevWaivers);
      toast.error(err.message || "Failed to approve waiver. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
    }
  };

  const handleRejectWaiver = (id: number) => {
    if (processingQueueKey) return;
    openDeleteConfirm({
      title: "Decline Financial Waiver",
      itemType: "Waiver",
      itemName: `Waiver Application #${id}`,
      warningText: "Are you sure you want to decline this financial waiver application?",
      confirmButtonText: "Decline Application",
      onConfirm: async () => {
        const prevWaivers = waivers;
        setProcessingQueueKey(`waiver-${id}`);
        markSelfQueueMutation();

        // Instant optimistic update
        setWaivers((prev) =>
          prev.map((w) => (w.id === id ? { ...w, status: "REJECTED" as const } : w))
        );
        toast.success("Waiver application declined");

        try {
          const updated = await api.admin.rejectWaiver(id, "Declined based on quota availability.");
          applyStatusUpdate(setWaivers, id, updated, "REJECTED");
          notifyDataChanged("waiver", "rejected", id);
        } catch (err: any) {
          setWaivers(prevWaivers);
          toast.error(err.message || "Failed to decline waiver. Restored to pending.");
          throw err;
        } finally {
          setProcessingQueueKey(null);
        }
      },
    });
  };

  const handleApproveReview = async (id: number) => {
    const actionKey = `review-${id}`;
    if (processingQueueKey) return;
    const prevReviews = adminReviews;
    markSelfQueueMutation();
    setProcessingQueueKey(actionKey);

    // Instant optimistic update
    setAdminReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "APPROVED" as const } : r))
    );
    toast.success("Review approved and published to public faculty profile!");

    try {
      const updated = await api.admin.approveReview(id);
      applyStatusUpdate(setAdminReviews, id, updated, "APPROVED");
      notifyDataChanged("review", "approved", id);
    } catch (err: any) {
      setAdminReviews(prevReviews);
      toast.error(err.message || "Failed to approve review. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
    }
  };

  const handleRejectReview = async (id: number) => {
    const actionKey = `review-${id}`;
    if (processingQueueKey) return;
    const prevReviews = adminReviews;
    markSelfQueueMutation();
    setProcessingQueueKey(actionKey);

    // Instant optimistic update
    setAdminReviews((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: "REJECTED" as const } : r))
    );
    toast.success("Review rejected / unpublished from public view.");

    try {
      const updated = await api.admin.rejectReview(id);
      applyStatusUpdate(setAdminReviews, id, updated, "REJECTED");
      notifyDataChanged("review", "rejected", id);
    } catch (err: any) {
      setAdminReviews(prevReviews);
      toast.error(err.message || "Failed to reject review. Restored to pending.");
    } finally {
      setProcessingQueueKey(null);
    }
  };

  const handleDeleteReview = (id: number) => {
    if (processingQueueKey) return;
    openDeleteConfirm({
      title: "Permanently Delete Faculty Review",
      itemType: "Review",
      itemName: `Review Record #${id}`,
      warningText: "Are you sure you want to permanently delete this faculty review? It will be completely removed from public view and database.",
      confirmButtonText: "Delete Review",
      onConfirm: async () => {
        setProcessingQueueKey(`review-${id}`);
        try {
          await api.admin.deleteReview(id);
          setAdminReviews((prev) => prev.filter((r) => r.id !== id));
          markSelfQueueMutation();
          notifyDataChanged("review", "deleted", id);
          toast.success("Review deleted permanently");
          showDeleteSuccess("Review Deleted Successfully!", "The faculty review has been permanently erased.", `Review #${id}`);
          void refreshVerificationQueues();
        } catch (err: any) {
          toast.error(err.message || "Failed to delete review");
          throw err;
        } finally {
          setProcessingQueueKey(null);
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

  const openEditNoticeModal = (notice: any) => {
    setEditingNoticeId(notice.id);
    setNoticeText(notice.text || "");
    setNoticeType(notice.type || "INFO");
    setNoticeLink(notice.link || "");
    setNoticeActive(notice.active ?? true);
    setNoticePriority(notice.priority || 0);
    const hasSched = Boolean(notice.startsAt || notice.expiresAt);
    setNoticeHasSchedule(hasSched);
    setNoticeStartsAt(notice.startsAt ? String(notice.startsAt).substring(0, 16) : "");
    setNoticeExpiresAt(notice.expiresAt ? String(notice.expiresAt).substring(0, 16) : "");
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
    setCampaignStartsAt(camp.startsAt ? String(camp.startsAt).substring(0, 16) : "");
    setCampaignExpiresAt(camp.expiresAt ? String(camp.expiresAt).substring(0, 16) : "");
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

  // Chat Moderation Actions
  const handleAdminDeleteChatMessage = (msg: ChatMessageDto) => {
    const preview = msg.text
      ? (msg.text.length > 50 ? msg.text.substring(0, 50) + "..." : msg.text)
      : (msg.messageType === "VOICE" ? `🎙️ Voice Note (${msg.voiceDuration || 1}s)` : "📷 Image Attachment");

    openDeleteConfirm({
      title: "Permanently Delete Chat Message",
      itemType: "Campus Live Message",
      itemName: `${msg.senderName}: "${preview}"`,
      warningText: "Are you sure you want to delete this message? It will be permanently removed from SEU Campus Live for all students and administrators immediately.",
      confirmButtonText: "Delete Message",
      onConfirm: async () => {
        try {
          await api.admin.deleteChatMessage(msg.id);
          setChatMessages((prev) => prev.filter((m) => m.id !== msg.id));
          if (pinnedChatMessage?.id === msg.id) setPinnedChatMessage(null);
          notifyDataChanged("chat", "deleted", msg.id);
          toast.success("Chat message removed permanently.");
          showDeleteSuccess(
            "Message Deleted Successfully!",
            "The chat message has been permanently deleted from SEU Campus Live stream.",
            preview
          );
        } catch (err: any) {
          toast.error(err.message || "Failed to delete chat message.");
          throw err;
        }
      },
    });
  };

  const handleAdminPinChatMessage = async (id: number) => {
    try {
      const pinned = await api.admin.pinChatMessage(id);
      setPinnedChatMessage(pinned);
      setChatMessages((prev) => prev.map((m) => (m.id === id ? { ...m, pinned: true } : { ...m, pinned: false })));
      toast.success("Message pinned as top campus announcement for 24 hours!");
      notifyDataChanged("chat", "pinned", id);
    } catch (err: any) {
      toast.error(err.message || "Failed to pin message.");
    }
  };

  const handleAdminUnpinChatMessage = async (id: number) => {
    try {
      await api.admin.unpinChatMessage(id);
      setPinnedChatMessage(null);
      setChatMessages((prev) => prev.map((m) => (m.id === id ? { ...m, pinned: false } : m)));
      toast.success("Announcement unpinned.");
      notifyDataChanged("chat", "unpinned", id);
    } catch (err: any) {
      toast.error(err.message || "Failed to unpin message.");
    }
  };

  const handleAdminBlockChatUser = async (userId: number, userName: string) => {
    if (!confirm(`Are you sure you want to suspend chat access for "${userName}"?`)) return;
    try {
      await api.admin.blockUserFromChat(userId);
      setStaffList((prev) => prev.map((u) => (u.id === userId ? { ...u, chatBlocked: true } : u)));
      toast.success(`Student "${userName}" has been blocked from chat.`);
      notifyDataChanged("user", "chat_blocked", userId);
    } catch (err: any) {
      toast.error(err.message || "Failed to block user.");
    }
  };

  const handleAdminUnblockChatUser = async (userId: number, userName: string) => {
    try {
      await api.admin.unblockUserFromChat(userId);
      setStaffList((prev) => prev.map((u) => (u.id === userId ? { ...u, chatBlocked: false } : u)));
      toast.success(`Student "${userName}" has been unblocked.`);
      notifyDataChanged("user", "chat_unblocked", userId);
    } catch (err: any) {
      toast.error(err.message || "Failed to unblock user.");
    }
  };

  const playAdminVoice = (id: number, url?: string | null) => {
    if (!url) return;
    if (playingVoiceId === id && adminAudioRef.current) {
      if (adminAudioRef.current.paused) {
        adminAudioRef.current.play().catch(() => {});
      } else {
        adminAudioRef.current.pause();
        setPlayingVoiceId(null);
      }
      return;
    }
    if (adminAudioRef.current) adminAudioRef.current.pause();
    const resolvedUrl = url.startsWith("http")
      ? url
      : `${typeof window !== "undefined" ? window.location.origin : ""}${url.startsWith("/") ? "" : "/"}${url}`;
    const audio = new Audio(resolvedUrl);
    adminAudioRef.current = audio;
    audio
      .play()
      .then(() => setPlayingVoiceId(id))
      .catch(() => {
        setPlayingVoiceId(null);
        toast.error("Failed to play voice note.");
      });
    audio.onended = () => setPlayingVoiceId(null);
    audio.onerror = () => {
      setPlayingVoiceId(null);
      toast.error("Failed to play voice note.");
    };
  };

  const handleToggleEmail = async () => {
    setTogglingEmail(true);
    try {
      const nextState = !emailNotificationsEnabled;
      const res = await api.admin.toggleEmail(nextState);
      setEmailNotificationsEnabled(res.emailNotificationsEnabled);
      toast.success(
        res.emailNotificationsEnabled
          ? (smtpConfigured
              ? "Automated Email Notifications TURNED ON (Live SMTP Connected)"
              : "Automated Email Notifications TURNED ON (Dev Simulation Mode - No App Password)")
          : "Automated Email Notifications TURNED OFF"
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to toggle email notifications");
    } finally {
      setTogglingEmail(false);
    }
  };

  const handleSaveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) {
      toast.error(language === "bn" ? "শুধুমাত্র সুপার অ্যাডমিন ইমেইল কনফিগারেশন পরিবর্তন করতে পারবেন।" : "Only Super Administrators can update email delivery settings.");
      return;
    }
    setSavingEmailConfig(true);
    try {
      const updated = await api.admin.saveEmailConfig({
        provider: emailProvider,
        senderEmail: emailSenderInput.trim(),
        senderName: emailSenderNameInput.trim(),
        smtpHost: emailHostInput.trim(),
        smtpPort: emailPortInput,
        webhookUrl: emailProvider === "APPS_SCRIPT" ? emailWebhookUrlInput.trim() : "",
        secret: emailSecretInput.trim(),
      });
      setSmtpConfigured(updated.smtpConfigured);
      setSmtpSender(updated.smtpSender);
      setSmtpHost(updated.smtpHost);
      setEmailProvider(updated.provider);
      setEmailSenderInput(updated.senderEmail || "");
      setEmailSenderNameInput(updated.senderName || "NoteLagbe • Southeast University");
      setEmailHostInput(updated.rawSmtpHost || "smtp.gmail.com");
      setEmailPortInput(updated.smtpPort || 587);
      setEmailWebhookUrlInput(updated.webhookUrl || "");
      setEmailHasSecret(updated.hasSecret);
      setEmailSecretPreview(updated.secretPreview || "");
      setEmailCredentialSource(updated.credentialSource || "ADMIN_PANEL");
      setEmailSecretInput("");
      setShowEmailConfigForm(false);
      toast.success(
        language === "bn"
          ? "ইমেইল ও SMTP কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে!"
          : "Email delivery settings saved! Click 'Send Test Email' to verify live inbox delivery."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to save email configuration.");
    } finally {
      setSavingEmailConfig(false);
    }
  };

  const handleResetEmailConfig = async () => {
    if (!isSuperAdmin) return;
    setSavingEmailConfig(true);
    try {
      const updated = await api.admin.saveEmailConfig({
        provider: "SMTP",
        senderEmail: "",
        clearSavedConfig: true,
      });
      setSmtpConfigured(updated.smtpConfigured);
      setSmtpSender(updated.smtpSender);
      setSmtpHost(updated.smtpHost);
      setEmailProvider(updated.provider);
      setEmailSenderInput(updated.senderEmail || "");
      setEmailSenderNameInput(updated.senderName || "NoteLagbe • Southeast University");
      setEmailHostInput(updated.rawSmtpHost || "smtp.gmail.com");
      setEmailPortInput(updated.smtpPort || 587);
      setEmailWebhookUrlInput(updated.webhookUrl || "");
      setEmailHasSecret(updated.hasSecret);
      setEmailSecretPreview(updated.secretPreview || "");
      setEmailCredentialSource(updated.credentialSource || "NOT_CONFIGURED");
      setEmailSecretInput("");
      toast.success(
        language === "bn"
          ? "কাস্টম সেটিংস মুছে সার্ভার ডিফল্টে ফিরিয়ে আনা হয়েছে।"
          : "Reverted to server environment defaults."
      );
    } catch (err: any) {
      toast.error(err?.message || "Failed to reset email settings.");
    } finally {
      setSavingEmailConfig(false);
    }
  };

  const handleTestEmail = async () => {
    if (!smtpConfigured) {
      toast.error(
        language === "bn"
          ? "ইমেইল ডেলিভারি ক্রেডেনশিয়াল কনফিগার করা নেই!"
          : "Email delivery credentials are not configured yet!",
        {
          description:
            language === "bn"
              ? "নিচের 'Configure Email / SMTP' বাটনে ক্লিক করে Vercel Gmail Relay বা আপনার Gmail App Password সেট করুন।"
              : "Click 'Configure Email / SMTP' below to enter your Gmail App Password (works automatically via NoteLagbe Vercel Relay).",
        }
      );
      if (isSuperAdmin) setShowEmailConfigForm(true);
      return;
    }
    setTestingEmail(true);
    try {
      const recipient = adminProfile?.email || user?.email || "";
      if (!recipient) {
        toast.error("Administrative email address is not available.");
        setTestingEmail(false);
        return;
      }
      const res = await api.admin.sendTestEmail(recipient);
      if (res.success) {
        toast.success(res.message || "Test email dispatched successfully!");
      } else {
        toast.error(res.message || "Failed to dispatch test email.");
      }
    } catch (err: any) {
      toast.error(err.message || "Error testing email delivery connection");
    } finally {
      setTestingEmail(false);
    }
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
    approvedResources.forEach((r) => bump(r.course?.department, "resources"));
    return map;
  }, [courses, teachers, approvedResources]);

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
        (resourceTypeFilter === "LABS" && Boolean(r.type && r.type.startsWith("LAB_"))) ||
        (resourceTypeFilter === "EXAMS" && (r.type === "MID_QUESTION" || r.type === "FINAL_QUESTION"));
      const matchDept =
        departmentFilter === "ALL" ||
        (r.course?.department && r.course.department.toUpperCase() === deptFilterUpper);
      const matchFaculty =
        facultyFilterForMaterials === "ALL" ||
        (r.teacher && String(r.teacher.id) === facultyFilterStr);
      return matchSearch && matchType && matchDept && matchFaculty;
    });
  }, [approvedResources, deferredResourceSearch, resourceTypeFilter, departmentFilter, facultyFilterForMaterials]);

  // Resource Category KPIs (Single pass over verified approved materials)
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
      if (r.type === "NOTE") notes++;
      else if (r.type === "MID_QUESTION") mid++;
      else if (r.type === "FINAL_QUESTION") finalQ++;
      else if (r.type === "QUIZ_CT") quiz++;
      else if (r.type && r.type.startsWith("LAB_")) labs++;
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
      const isBatch72 = /\d{4}/.test(c.code || "");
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
      const meta = DEFAULT_DEPARTMENT_META[deptCode];
      const name = customDeptNames[deptCode] || meta?.name || "";
      return deptCode.toLowerCase().includes(q) || name.toLowerCase().includes(q);
    });
  }, [dynamicDepartments, departmentSearch, customDeptNames]);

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
  const paginatedResources = useMemo(
    () =>
      filteredResources.slice(
        (resourcePage - 1) * RESOURCE_PAGE_SIZE,
        resourcePage * RESOURCE_PAGE_SIZE
      ),
    [filteredResources, resourcePage]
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

  // Counts for Badges & KPI summaries
  const pendingPaymentsCount = useMemo(() => payments.filter((p) => p.status === "PENDING").length, [payments]);
  const approvedPaymentsCount = useMemo(() => payments.filter((p) => p.status === "APPROVED").length, [payments]);
  const rejectedPaymentsCount = useMemo(() => payments.filter((p) => p.status === "REJECTED").length, [payments]);
  const totalApprovedRevenue = useMemo(
    () => payments.filter((p) => p.status === "APPROVED").reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [payments]
  );

  const pendingContributionsCount = useMemo(() => contributions.filter((c) => c.status === "PENDING").length, [contributions]);
  const approvedContributionsCount = useMemo(() => contributions.filter((c) => c.status === "APPROVED").length, [contributions]);
  const rejectedContributionsCount = useMemo(() => contributions.filter((c) => c.status === "REJECTED").length, [contributions]);

  const pendingWaiversCount = useMemo(() => waivers.filter((w) => w.status === "PENDING").length, [waivers]);
  const approvedWaiversCount = useMemo(() => waivers.filter((w) => w.status === "APPROVED").length, [waivers]);
  const rejectedWaiversCount = useMemo(() => waivers.filter((w) => w.status === "REJECTED").length, [waivers]);

  // Filtered Payments
  const filteredPayments = useMemo(() => {
    if (paymentStatusFilter === "SUBSCRIBERS" || (paymentStatusFilter as string) === "CAMPAIGNS") return [];
    return payments.filter((p) => {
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
  }, [payments, paymentStatusFilter, paymentSearch]);

  // Filtered Active Subscribers
  const filteredSubscribers = useMemo(() => {
    return activeSubscribers.filter((s) => {
      if (!paymentSearch.trim()) return true;
      const q = paymentSearch.toLowerCase().trim();
      const name = (s.user?.name || "").toLowerCase();
      const email = (s.user?.email || "").toLowerCase();
      const studentId = (s.user?.studentId || "").toLowerCase();
      const phone = (s.user?.phone || "").toLowerCase();
      const plan = (s.planType || "").toLowerCase();
      return name.includes(q) || email.includes(q) || studentId.includes(q) || phone.includes(q) || plan.includes(q);
    });
  }, [activeSubscribers, paymentSearch]);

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

  // Filtered Waivers
  const filteredWaivers = useMemo(() => {
    return waivers.filter((w) => {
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
          >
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
          >
            Go to Student Dashboard
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-all"
          >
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
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      if (typeof window !== "undefined") {
                        window.location.replace("/");
                      }
                      logout(false);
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
                    {courses.length}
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
                    {teachers.length}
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
                    {resources.length}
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
                    {visibleDirectoryUsers.length}
                  </span>
                </button>

                {isSuperAdmin && (
                  <button
                    onClick={() => {
                      setActiveTab("activityLogs");
                      setMobileSidebarOpen(false);
                      loadActivityLogs(1, activityLogSearch, activityLogCategory);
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
                      {activityLogsData.totalItems > 0 ? activityLogsData.totalItems : "Live"}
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
              >
                <span>View Public Site</span>
                <ExternalLink className="w-3 h-3 text-slate-500 dark:text-slate-400" />
              </Link>
              <button
                onClick={() => {
                  if (typeof window !== "undefined") {
                    window.location.replace("/");
                  }
                  logout(false);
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
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{resources.length}</div>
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
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{courses.length}</div>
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
                    <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{teachers.length}</div>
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
                      <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">{studentUsersCount}</div>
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
                        const isBusy = processingQueueKey === `review-${rev.id}`;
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
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleApproveReview(rev.id)}
                                title="Approve & Publish"
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white transition-colors cursor-pointer"
                              >
                                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKey)}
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
                      {courses.length}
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
                      {teachers.length}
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
                      {resources.length}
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

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={openAddDepartmentModal}
                    className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-all shadow-md shadow-blue-600/25 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Department</span>
                  </button>
                </div>
              </div>

              {/* Departments Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredDepartments.map((deptCode) => {
                  const normalized = normalizeDeptCode(deptCode);
                  const meta = DEFAULT_DEPARTMENT_META[normalized] || DEFAULT_DEPARTMENT_META[deptCode] || {
                    code: normalized.length > 4 ? normalized.slice(0, 4) : normalized,
                    name: customDeptNames[deptCode] || customDeptNames[normalized] || `${normalized} Department`,
                    school: "Southeast University Academic Unit",
                    gradient: "from-blue-600 to-indigo-600",
                  };
                  const displayBadge = meta.code || (normalized.length > 4 ? normalized.slice(0, 4) : normalized);
                  const deptName = customDeptNames[deptCode] || customDeptNames[normalized] || meta.name;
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
                                title={meta.school}
                              >
                                {meta.school}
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
            <div className="space-y-4 sm:space-y-6">
              
              {/* Top Row: 4 KPI Cards (Compact 2x2 Grid on Mobile, Exact Desktop Parity) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
                
                {/* 1. Total Archives */}
                <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm">
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight sm:tracking-wider leading-tight">Total Materials</p>
                    <div className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">
                      {totalMaterialsCount}
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-blue-600 dark:text-blue-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
                      <span>Across {dynamicDepartments.length} <span className="sm:hidden">Depts</span><span className="hidden sm:inline">Departments</span></span>
                    </p>
                  </div>
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <BookOpen className="w-4 h-4 sm:w-6 sm:h-6" />
                  </div>
                </div>

                {/* 2. Lecture Notes */}
                <div 
                  onClick={() => setResourceTypeFilter(resourceTypeFilter === "NOTE" ? "ALL" : "NOTE")}
                  className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-emerald-500/40 transition-all group"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                      <span className="sm:hidden">Handnotes</span>
                      <span className="hidden sm:inline">Lecture Handnotes</span>
                    </p>
                    <div className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">
                      {lectureNotesCount}
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
                      <span className="truncate sm:hidden">Slides &amp; Notes</span>
                      <span className="truncate hidden sm:inline">Slides &amp; Student Notes</span>
                      <ArrowUpRight className="w-3 h-3 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </p>
                  </div>
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 sm:w-6 sm:h-6" />
                  </div>
                </div>

                {/* 3. Question Papers */}
                <div 
                  onClick={() => setResourceTypeFilter(resourceTypeFilter === "EXAMS" ? "ALL" : "EXAMS")}
                  className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-purple-500/40 transition-all group"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                      <span className="sm:hidden">Exam Papers</span>
                      <span className="hidden sm:inline">Exam Questions</span>
                    </p>
                    <div className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">
                      {examQuestionsCount}
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-purple-600 dark:text-purple-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
                      <span className="truncate">{midQuestionsCount} <span className="sm:hidden">Mid</span><span className="hidden sm:inline">Midterm</span> • {finalQuestionsCount} Final</span>
                      <ArrowUpRight className="w-3 h-3 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </p>
                  </div>
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <FileQuestion className="w-4 h-4 sm:w-6 sm:h-6" />
                  </div>
                </div>

                {/* 4. Lab Assets & Quizzes */}
                <div 
                  onClick={() => setResourceTypeFilter(resourceTypeFilter === "LABS" ? "ALL" : "LABS")}
                  className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shadow-sm cursor-pointer hover:border-cyan-500/40 transition-all group"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">Labs &amp; Quizzes</p>
                    <div className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white mt-0.5 sm:mt-1">
                      {labAssetsCount + quizCtCount}
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-cyan-600 dark:text-cyan-400 mt-0.5 sm:mt-1 font-semibold flex items-center gap-1 truncate">
                      <span className="truncate">{labAssetsCount} Lab • {quizCtCount} <span className="sm:hidden">CT/Quiz</span><span className="hidden sm:inline">Quizzes/CT</span></span>
                      <ArrowUpRight className="w-3 h-3 hidden sm:inline opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </p>
                  </div>
                  <div className="w-9 h-9 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4 sm:w-6 sm:h-6" />
                  </div>
                </div>

              </div>

              {/* Quick Filter Pills Row */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                  onClick={() => setResourceTypeFilter("ALL")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "ALL"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  <span>All Materials</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-slate-500/10 font-mono">
                    {totalMaterialsCount}
                  </span>
                </button>

                <button
                  onClick={() => setResourceTypeFilter("NOTE")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "NOTE"
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-500"
                  }`}
                >
                  <span>Lecture Handnotes</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-emerald-500/10 font-mono">
                    {lectureNotesCount}
                  </span>
                </button>

                <button
                  onClick={() => setResourceTypeFilter("MID_QUESTION")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "MID_QUESTION"
                      ? "bg-amber-600 text-white shadow-sm shadow-amber-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-amber-500"
                  }`}
                >
                  <span>Midterm Questions</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-amber-500/10 font-mono">
                    {midQuestionsCount}
                  </span>
                </button>

                <button
                  onClick={() => setResourceTypeFilter("FINAL_QUESTION")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "FINAL_QUESTION"
                      ? "bg-purple-600 text-white shadow-sm shadow-purple-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-purple-500"
                  }`}
                >
                  <span>Final Exam Questions</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-purple-500/10 font-mono">
                    {finalQuestionsCount}
                  </span>
                </button>

                <button
                  onClick={() => setResourceTypeFilter("QUIZ_CT")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "QUIZ_CT"
                      ? "bg-sky-600 text-white shadow-sm shadow-sky-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-sky-500"
                  }`}
                >
                  <span>Quizzes & CTs</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-sky-500/10 font-mono">
                    {quizCtCount}
                  </span>
                </button>

                <button
                  onClick={() => setResourceTypeFilter("LABS")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all flex items-center gap-1.5 cursor-pointer ${
                    resourceTypeFilter === "LABS"
                      ? "bg-cyan-600 text-white shadow-sm shadow-cyan-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-cyan-500"
                  }`}
                >
                  <span>Lab Manuals & Reports</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-cyan-500/10 font-mono">
                    {labAssetsCount}
                  </span>
                </button>
              </div>

              {/* Search & Action Toolbar */}
              <div className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col gap-3 sm:gap-3.5 shadow-sm">
                {/* Row 1: Full-width Search Bar */}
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

                {/* Row 2: Filters & Action Buttons */}
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  {/* Left Side: Mobile Custom Pickers (< sm) + Classic Desktop Filters (sm+) */}
                  <div className="flex flex-col sm:flex-row sm:items-center sm:flex-wrap gap-2 w-full lg:w-auto min-w-0">
                    {/* Mobile (< sm): Compact Custom Department & Type Pickers (Zero full-screen native popup) */}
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

                    {/* Desktop & Tablet (sm+): Exact Classic Filter Selects Preserved Intact */}
                    <div className="hidden sm:flex items-center gap-2 flex-wrap">
                      <select
                        value={departmentFilter}
                        onChange={(e) => setDepartmentFilter(e.target.value)}
                        className="px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
                      >
                        <option value="ALL">All Departments ({filteredResources.length})</option>
                        {dynamicDepartments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept} Department
                          </option>
                        ))}
                      </select>

                      <select
                        value={resourceTypeFilter}
                        onChange={(e) => setResourceTypeFilter(e.target.value)}
                        className="px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
                      >
                        <option value="ALL">All Material Types</option>
                        <option value="NOTE">Lecture Notes</option>
                        <option value="MID_QUESTION">Midterm Exams</option>
                        <option value="FINAL_QUESTION">Final Exams</option>
                        <option value="QUIZ_CT">Quiz &amp; Class Tests</option>
                        <option value="LABS">All Lab Assets</option>
                        <option value="LAB_MANUAL">Lab Manuals</option>
                        <option value="LAB_QUIZ">Lab Quizzes</option>
                        <option value="LAB_FINAL">Lab Finals</option>
                        <option value="LAB_REPORT">Lab Reports</option>
                        <option value="LAB_HAND_NOTE">Lab Hand Notes</option>
                      </select>
                    </div>

                    {/* SUPER ADMIN EXCLUSIVE: Searchable Faculty Selector & 1-Click Material ZIP Archive Download (Stacks cleanly on mobile!) */}
                    {isSuperAdmin && (
                      <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-1.5 p-2 sm:p-1 rounded-2xl bg-purple-500/10 border border-purple-500/30 shadow-xs min-w-0">
                        <div className="w-full sm:w-64 md:w-72 min-w-0">
                          <SearchableTeacherSelect
                            value={facultyFilterForMaterials !== "ALL" && facultyFilterForMaterials ? Number(facultyFilterForMaterials) : ""}
                            onChange={(val) => setFacultyFilterForMaterials(val ? String(val) : "ALL")}
                            teachers={teachers}
                            placeholder={
                              language === "bn"
                                ? `শিক্ষক খুঁজুন (মোট ${teachers.length} জন)...`
                                : `Search faculty (${teachers.length} total)...`
                            }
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
                              toast.error(
                                language === "bn"
                                  ? "অনুগ্রহ করে প্রথমে শিক্ষক নির্বাচন করুন।"
                                  : "Please search and select a faculty member first."
                              );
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
                          title={
                            facultyFilterForMaterials !== "ALL" && facultyFilterForMaterials
                              ? "Super Admin Exclusive: 1-Click Download ALL materials of this faculty as ZIP archive"
                              : "Search and select a faculty to enable 1-Click complete materials download"
                          }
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

                  {/* Right Side Action Buttons: Mobile Native Stacked Bar (< sm) */}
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

                  {/* Right Side Action Buttons: Desktop & Tablet Bar (sm+ Preserved Intact) */}
                  <div className="hidden sm:flex items-center gap-2 shrink-0 flex-wrap">
                    {/* FAST REFRESH ACTION: 1-Click scoped refresh for Materials & Courses */}
                    <button
                      type="button"
                      onClick={handleFastRefreshMaterials}
                      disabled={refreshingMaterialsFast}
                      className="px-3.5 py-2.5 rounded-2xl font-bold text-xs bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                      title={language === "bn" ? "ম্যাটেরিয়াল ও কোর্স রিফ্রেশ করুন" : "Refresh Materials & Courses"}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${refreshingMaterialsFast ? "animate-spin" : ""}`} />
                      <span>{language === "bn" ? "রিফ্রেশ" : "Refresh"}</span>
                    </button>

                    {/* PRIMARY ACTION: Upload Material */}
                    <button
                      type="button"
                      onClick={openNewResourceModal}
                      className="px-4 py-2.5 rounded-2xl font-bold text-xs bg-blue-600 hover:bg-blue-500 text-white shadow-md shadow-blue-600/25 flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                      title="Upload new lecture notes, exam papers, or lab manuals"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Upload Material</span>
                    </button>

                    {/* COURSE VIDEO ACTION: Assign / Update Video Lecture per Course */}
                    <button
                      type="button"
                      onClick={() => openCourseVideoModal()}
                      className="px-3.5 py-2.5 rounded-2xl font-bold text-xs bg-red-600 hover:bg-red-500 text-white shadow-md shadow-red-600/20 flex items-center gap-1.5 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                      title="Add or update official YouTube video lecture playlist for any course"
                    >
                      <span className="text-[11px] font-black">▶</span>
                      <span>+ Course Video</span>
                    </button>

                    {/* Secondary Action: Add Department */}
                    <button
                      type="button"
                      onClick={() => setShowAddDeptModal(true)}
                      className="px-3.5 py-2.5 rounded-2xl font-bold text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-all shadow-sm cursor-pointer hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
                      title="Register a new academic department into the system"
                    >
                      <Building2 className="w-3.5 h-3.5 text-blue-500" />
                      <span>+ Dept</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Materials List: Mobile Card View (< sm) + Desktop Table View (sm+) */}
              <div className="rounded-2xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                {/* Mobile Cards View (Zero Horizontal Overflow on Phones) */}
                <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800/70">
                  {paginatedResources.length > 0 ? (
                    paginatedResources.map((r) => {
                      const typeBadge = getResourceTypeBadge(r.type);
                      const deptBadgeClass = getDeptColorClass(r.course?.department);
                      return (
                        <div key={`mob-res-${r.id}`} className="p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono font-black text-[11px] px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                {r.course?.code || "GEN"}
                              </span>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${deptBadgeClass}`}>
                                {r.course?.department || "CSE"}
                              </span>
                              <span className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold border ${typeBadge.className}`}>
                                {typeBadge.label}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                              {formatSemesterDisplay(r.semesterName, r.academicYear)}
                            </span>
                          </div>

                          <div className="space-y-0.5">
                            <p className="font-bold text-xs text-slate-900 dark:text-white leading-snug line-clamp-2">
                              {r.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {r.course?.title || "General Course"} •{" "}
                              <span className="font-mono">
                                {isImageFile(r.fileUrl)
                                  ? "Image"
                                  : r.fileUrl?.includes("drive.google.com")
                                  ? "Drive"
                                  : "PDF"}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100/80 dark:border-slate-800/60">
                            {r.teacher ? (
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-6 h-6 rounded-lg bg-purple-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold text-[10px] flex items-center justify-center shrink-0">
                                  {r.teacher.initial ? r.teacher.initial.slice(0, 2) : r.teacher.name?.charAt(0)}
                                </div>
                                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                                  {r.teacher.name}
                                  {r.teacher.initial ? ` [${r.teacher.initial}]` : ""}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">General / Shared</span>
                            )}

                            <div className="flex items-center gap-1 shrink-0">
                              {(r.fileUrl || r.id) && (
                                <button
                                  type="button"
                                  onClick={() => setViewingResource(r)}
                                  className="px-2 py-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                  title="View & Fix Orientation"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>View</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openCourseVideoModal(r.teacher?.id, r.course?.code)}
                                className="p-1.5 rounded-lg bg-red-500/10 text-red-500 border border-red-500/20 cursor-pointer"
                                title="Course Video"
                              >
                                <Video className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditResourceModal(r)}
                                className="p-1.5 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 cursor-pointer"
                                title="Edit Material"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteResource(r.id)}
                                className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 cursor-pointer"
                                title="Delete"
                              >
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

                {/* Desktop & Tablet Table View */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="px-6 py-4">Course & Dept</th>
                        <th className="px-6 py-4">Material Title & Format</th>
                        <th className="px-6 py-4">Assigned Faculty</th>
                        <th className="px-6 py-4">Category</th>
                        <th className="px-6 py-4">Semester</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                      {paginatedResources.length > 0 ? (
                        paginatedResources.map((r) => {
                          const typeBadge = getResourceTypeBadge(r.type);
                          const deptBadgeClass = getDeptColorClass(r.course?.department);
                          return (
                            <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex flex-col gap-1 shrink-0">
                                    <span className="font-mono font-black text-xs px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-center">
                                      {r.course?.code || "GEN"}
                                    </span>
                                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border text-center ${deptBadgeClass}`}>
                                      {r.course?.department || "CSE"}
                                    </span>
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-bold text-slate-900 dark:text-white truncate max-w-[140px] sm:max-w-xs" title={r.course?.title}>
                                      {r.course?.title || "General Course"}
                                    </p>
                                    <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                      {r.course?.credits || 3.0} Credits {r.course?.isLab ? "• Lab Course" : ""}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="px-6 py-4">
                                <div className="space-y-1">
                                  <p className="font-bold text-slate-900 dark:text-white max-w-xs sm:max-w-md truncate" title={r.title}>
                                    {r.title}
                                  </p>
                                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                    <span className="flex items-center gap-1 font-mono">
                                      <FileText className="w-3 h-3 text-slate-400" />
                                      <span>
                                        {isImageFile(r.fileUrl)
                                          ? "Image Asset"
                                          : r.fileUrl?.includes("drive.google.com")
                                          ? "Google Drive"
                                          : "PDF Document"}
                                      </span>
                                    </span>
                                    {(r.fileUrl || r.id) && (
                                      <button
                                        type="button"
                                        onClick={() => setViewingResource(r)}
                                        className="text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                                        title="View document, align/rotate sideways pages, or save fixed file"
                                      >
                                        <Eye className="w-3 h-3" />
                                        <span>View & Fix</span>
                                      </button>
                                    )}

                                  </div>
                                </div>
                              </td>

                              <td className="px-6 py-4">
                                {r.teacher ? (
                                  <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-xl bg-purple-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold text-xs flex items-center justify-center shrink-0">
                                      {r.teacher.initial ? r.teacher.initial.slice(0, 2) : r.teacher.name?.charAt(0)}
                                    </div>
                                    <div className="min-w-0">
                                      <span className="text-slate-800 dark:text-slate-200 font-semibold block truncate max-w-[130px]">
                                        {r.teacher.name}
                                      </span>
                                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                                        {r.teacher.initial && (
                                          <span className="font-mono text-purple-600 dark:text-purple-400">[{r.teacher.initial}]</span>
                                        )}
                                        {r.teacher.room && <span>• Rm {r.teacher.room}</span>}
                                      </div>
                                    </div>
                                    {isSuperAdmin && r.teacher?.id && (
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadFacultyZip(r.teacher.id, r.teacher.name)}
                                        disabled={downloadingFacultyZipId === r.teacher.id}
                                        className="p-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-colors shrink-0 cursor-pointer"
                                        title={`1-Click Download ALL materials for ${r.teacher.name} as ZIP (Super Admin Exclusive)`}
                                      >
                                        <Download className={`w-3.5 h-3.5 ${downloadingFacultyZipId === r.teacher.id ? "animate-bounce" : ""}`} />
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 italic text-[11px]">General / Dept Shared</span>
                                )}
                              </td>

                              <td className="px-6 py-4">
                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border inline-block ${typeBadge.className}`}>
                                  {typeBadge.label}
                                </span>
                              </td>

                              <td className="px-6 py-4">
                                <span className="font-mono text-xs text-slate-700 dark:text-slate-300 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                  {formatSemesterDisplay(r.semesterName, r.academicYear)}
                                </span>
                              </td>

                              <td className="px-6 py-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* Direct Video Action Button */}
                                  <button
                                    type="button"
                                    onClick={() => openCourseVideoModal(r.teacher?.id, r.course?.code)}
                                    className="p-2 rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-500/10 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                                    title={`Manage Video Lecture for ${r.course?.code || "Course"} (${r.teacher?.name || "Faculty"})`}
                                  >
                                    <Video className="w-4 h-4" />
                                  </button>
                                  {(r.fileUrl || r.id) && (
                                    <button
                                      type="button"
                                      onClick={() => setViewingResource(r)}
                                      className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                      title="View, Rotate & Fix Orientation"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    onClick={() => openEditResourceModal(r)}
                                    className="p-2 rounded-xl text-slate-500 hover:text-amber-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-amber-400 dark:hover:bg-slate-800 transition-colors"
                                    title="Edit Material"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteResource(r.id)}
                                    className="p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-slate-800 transition-colors"
                                    title="Delete Permanently"
                                  >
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
                      {courses.length}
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
                  Batch 60 - 71 ({courses.filter(c => !/\d{4}/.test(c.code)).length})
                </button>

                <button
                  onClick={() => setAdminBatchFilter("BATCH_72_PLUS")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                    adminBatchFilter === "BATCH_72_PLUS"
                      ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                      : "bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-emerald-500"
                  }`}
                >
                  Batch 72+ OBE ({courses.filter(c => /\d{4}/.test(c.code)).length})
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
                    {courses.length}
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
                        await fetch("/api/courses/sync-catalog", {
                          method: "POST",
                          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
                        });
                        const updated = await api.courses.getAll();
                        setCourses(mergeCoursesWithCatalog(updated));
                        toast.success("Successfully synchronized 193 courses & faculty into database!", { id: "sync-catalog" });
                      } catch {
                        setCourses(mergeCoursesWithCatalog([]));
                        toast.success("193 official courses active in catalog!", { id: "sync-catalog" });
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
                        >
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
                      {teachers.length}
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
                    {teachers.length}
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
                        >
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
            !isSuperAdmin ? (
              <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
                  <Lock className="w-6 h-6" />
                </div>
                <h3 className="font-black text-base text-slate-900 dark:text-white">Super Admin Clearance Required</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Subscription Payments and financial ledger verifications are strictly restricted to Super Administrators.
                </p>
                <button
                  onClick={() => setActiveTab("overview")}
                  className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold text-xs cursor-pointer"
                >
                  Return to Executive Overview
                </button>
              </div>
            ) : (
            <div className="space-y-6">
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-blue-500" />
                    <span>Student Subscription & Payment Verification</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verify manual bKash/Nagad transactions, track verified revenue history, and manage active premium subscribers.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={openCreateCampaignModal}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 hover:opacity-90 text-white font-black text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5 fill-current" />
                    <span>{language === "bn" ? "ফ্ল্যাশ ক্যাম্পেইন" : "Flash Campaigns"}</span>
                  </button>
                  <span className="text-xs font-bold text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                    {pendingPaymentsCount} Pending Action
                  </span>
                  <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    {activeSubscribers.length} Active Subscribers
                  </span>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Active Subscribers</p>
                    <p className="text-lg font-black text-slate-900 dark:text-white">{activeSubscribers.length}</p>
                    <p className="text-[10px] text-slate-500">Currently using Premium</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Pending Requests</p>
                    <p className="text-lg font-black text-amber-500">{pendingPaymentsCount}</p>
                    <p className="text-[10px] text-slate-500">Requires verification</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Approved Transactions</p>
                    <p className="text-lg font-black text-emerald-500">{approvedPaymentsCount}</p>
                    <p className="text-[10px] text-slate-500">Quota unlocked</p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-400">Verified Revenue</p>
                    <p className="text-lg font-black text-purple-500">৳{totalApprovedRevenue.toLocaleString()}</p>
                    <p className="text-[10px] text-slate-500">{rejectedPaymentsCount} rejected</p>
                  </div>
                </div>
              </div>

              {/* Filter Tabs & Search Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter("PENDING");
                      setPaymentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      paymentStatusFilter === "PENDING"
                        ? "bg-amber-500 text-white shadow-sm shadow-amber-500/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Pending</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pendingPaymentsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter("APPROVED");
                      setPaymentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      paymentStatusFilter === "APPROVED"
                        ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Approved History</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{approvedPaymentsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter("REJECTED");
                      setPaymentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      paymentStatusFilter === "REJECTED"
                        ? "bg-rose-600 text-white shadow-sm shadow-rose-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>Declined</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{rejectedPaymentsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter("ALL");
                      setPaymentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      paymentStatusFilter === "ALL"
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <span>All Requests</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{payments.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentStatusFilter("SUBSCRIBERS");
                      setPaymentPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                      paymentStatusFilter === "SUBSCRIBERS"
                        ? "bg-purple-600 text-white shadow-sm shadow-purple-600/25"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5 text-amber-400" />
                    <span>{language === "bn" ? "অ্যাক্টিভ সাবস্ক্রাইবার" : "Active Subscribers"}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{activeSubscribers.length}</span>
                  </button>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentStatusFilter("CAMPAIGNS");
                        setPaymentPage(1);
                        loadPricingCampaigns();
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                        paymentStatusFilter === "CAMPAIGNS"
                          ? "bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 text-white shadow-sm shadow-amber-500/25"
                          : "bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-300 fill-current" />
                      <span>{language === "bn" ? "ফ্ল্যাশ ক্যাম্পেইন স্টোরি" : "Flash Campaigns Story"}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">{pricingCampaigns.length}</span>
                    </button>
                  )}
                </div>

                <div className="relative min-w-[240px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={paymentSearch}
                    onChange={(e) => {
                      setPaymentSearch(e.target.value);
                      setPaymentPage(1);
                    }}
                    placeholder={
                      paymentStatusFilter === "CAMPAIGNS"
                        ? (language === "bn" ? "ক্যাম্পেইনের নাম, ব্যাজ বা বিবরণ খুঁজুন..." : "Search campaign title, badge text, note...")
                        : paymentStatusFilter === "SUBSCRIBERS"
                        ? (language === "bn" ? "সাবস্ক্রাইবারের নাম, ইমেইল, আইডি..." : "Search subscriber name, email, ID...")
                        : (language === "bn" ? "শিক্ষার্থী, TrxID, ফোন, প্ল্যান..." : "Search student, TrxID, phone, plan...")
                    }
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {paymentSearch && (
                    <button
                      type="button"
                      onClick={() => setPaymentSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* View 1: Flash Campaigns Story Cards (Strictly Super Admin Only) */}
              {isSuperAdmin && paymentStatusFilter === "CAMPAIGNS" ? (
                <div className="space-y-4">
                  {/* Subheader Toolbar: Quick Summary & Create Button */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-purple-500/10 border border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Flame className="w-5 h-5 fill-current" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{language === "bn" ? "ফ্ল্যাশ ডিসকাউন্ট ও অফার স্টোরি" : "Flash Discount Campaigns & Offer Story"}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500 border border-amber-500/30">
                            {pricingCampaigns.filter((c) => {
                              if (!c.active) return false;
                              const now = renderNowMs > 0 ? renderNowMs : Date.now();
                              if (c.startsAt && new Date(c.startsAt).getTime() > now) return false;
                              if (c.expiresAt && new Date(c.expiresAt).getTime() <= now) return false;
                              return true;
                            }).length} {language === "bn" ? "সক্রিয় অফার" : "Live Active"}
                          </span>
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {language === "bn"
                            ? "সব অতীত ও বর্তমান ক্যাম্পেইনের স্টোরি, শুরু/শেষের সময়, ডিসকাউন্ট এবং ১-ক্লিক রিঅ্যাক্টিভেশন।"
                            : "Track all past & live campaigns: start/expiry timeline, discount prices, story notes, and 1-click reactivation."}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadPricingCampaigns()}
                        disabled={loadingCampaigns}
                        className="p-2 rounded-xl bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition-all cursor-pointer disabled:opacity-50"
                        title={language === "bn" ? "রিফ্রেশ করুন" : "Refresh campaigns"}
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingCampaigns ? "animate-spin" : ""}`} />
                      </button>

                      <button
                        type="button"
                        onClick={openCreateCampaignModal}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 hover:opacity-90 text-white font-black text-xs shadow-md shadow-amber-500/20 transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{language === "bn" ? "নতুন ক্যাম্পেইন তৈরি করুন" : "New Flash Campaign"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Campaigns Grid */}
                  {paginatedCampaigns.length > 0 ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {paginatedCampaigns.map((camp: any) => {
                          const now = renderNowMs > 0 ? renderNowMs : Date.now();
                          const startsAtMs = camp.startsAt ? new Date(camp.startsAt).getTime() : (camp.createdAt ? new Date(camp.createdAt).getTime() : null);
                          const expiresAtMs = camp.expiresAt ? new Date(camp.expiresAt).getTime() : null;

                          const isUpcoming = camp.active && startsAtMs && startsAtMs > now;
                          const isExpired = expiresAtMs && expiresAtMs <= now;
                          const isLive = Boolean(camp.active) && !isUpcoming && !isExpired;
                          const isPaused = !camp.active;

                          // Live remaining countdown
                          let remainingText = "";
                          if (expiresAtMs) {
                            const diff = expiresAtMs - now;
                            if (diff > 0) {
                              const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                              const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                              const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                              if (days > 0) {
                                remainingText = language === "bn" ? `${days} দিন ${hours} ঘণ্টা বাকি` : `${days}d ${hours}h remaining`;
                              } else if (hours > 0) {
                                remainingText = language === "bn" ? `${hours} ঘণ্টা ${mins} মি. বাকি` : `${hours}h ${mins}m remaining`;
                              } else {
                                remainingText = language === "bn" ? `${mins} মিনিট বাকি` : `${mins}m remaining`;
                              }
                            } else {
                              remainingText = language === "bn" ? "মেয়াদ শেষ হয়ে গেছে" : "Offer expired";
                            }
                          }

                          const formatDt = (dtStr: string | null) => {
                            if (!dtStr) return null;
                            try {
                              const d = new Date(dtStr);
                              return d.toLocaleString(language === "bn" ? "bn-BD" : "en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              });
                            } catch {
                              return dtStr;
                            }
                          };

                          const sem1Discount = camp.semester1Price != null && camp.semester1Price < 99
                            ? Math.round(((99 - camp.semester1Price) / 99) * 100)
                            : null;
                          const sem2Discount = camp.semester2Price != null && camp.semester2Price < 149
                            ? Math.round(((149 - camp.semester2Price) / 149) * 100)
                            : null;
                          const year1Discount = camp.year1Price != null && camp.year1Price < 499
                            ? Math.round(((499 - camp.year1Price) / 499) * 100)
                            : null;

                          return (
                            <div
                              key={camp.id}
                              className={`p-5 rounded-2xl bg-white dark:bg-[#0d1527] border transition-all relative overflow-hidden flex flex-col justify-between group shadow-xs ${
                                isLive
                                  ? "border-amber-500/40 dark:border-amber-500/30 hover:border-amber-500 shadow-amber-500/5 ring-1 ring-amber-500/20"
                                  : isUpcoming
                                  ? "border-blue-500/40 dark:border-blue-500/30 hover:border-blue-500 shadow-blue-500/5"
                                  : isExpired
                                  ? "border-slate-200 dark:border-slate-800/80 opacity-90 hover:opacity-100"
                                  : "border-slate-200 dark:border-slate-800/60 opacity-80"
                              }`}
                            >
                              <div className="space-y-3.5">
                                {/* Top Bar: Title, Badge Text & Status Pill */}
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="p-1 rounded-md bg-amber-500/10 text-amber-500">
                                        <Flame className="w-3.5 h-3.5 fill-current" />
                                      </span>
                                      <h4 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-amber-500 transition-colors">
                                        {camp.name}
                                      </h4>
                                    </div>

                                    {camp.badgeText && (
                                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-gradient-to-r from-amber-500/15 via-rose-500/15 to-purple-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                                        <Tag className="w-2.5 h-2.5" />
                                        <span>{camp.badgeText}</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="shrink-0">
                                    {isLive && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 animate-pulse">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                                        <span>{language === "bn" ? "লাইভ সক্রিয়" : "LIVE & ACTIVE"}</span>
                                      </span>
                                    )}
                                    {isUpcoming && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/15 text-blue-500 border border-blue-500/30">
                                        <Clock className="w-3 h-3" />
                                        <span>{language === "bn" ? "আসন্ন" : "UPCOMING"}</span>
                                      </span>
                                    )}
                                    {isExpired && (
                                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500/15 text-rose-500 border border-rose-500/30">
                                        <Ban className="w-3 h-3" />
                                        <span>{language === "bn" ? "মেয়াদোত্তীর্ণ" : "EXPIRED"}</span>
                                      </span>
                                    )}
                                    {isPaused && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-500/15 text-slate-400 border border-slate-500/30">
                                        <Pause className="w-3 h-3" />
                                        <span>{language === "bn" ? "পজ করা" : "PAUSED"}</span>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Story & Description Box (কি কি লিখেছিলাম) */}
                                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                    <FileText className="w-3 h-3 text-blue-400" />
                                    <span>{language === "bn" ? "ক্যাম্পেইন নোট / কি লিখেছিলাম" : "Campaign Story & Notes"}</span>
                                  </p>
                                  <p className="text-xs leading-relaxed italic line-clamp-3">
                                    {camp.description ? `“${camp.description}”` : (language === "bn" ? "(কোনো অতিরিক্ত নোট বা বিবরণ দেওয়া হয়নি)" : "(No campaign description note provided)")}
                                  </p>
                                </div>

                                {/* Timeline (কবে অ্যাক্টিভ হয়েছে ও কবে এক্সপায়ার্ড হবে/হয়েছে) */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-slate-50/50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/60">
                                  <div className="space-y-0.5">
                                    <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                      <Calendar className="w-3 h-3 text-emerald-400" />
                                      <span>{language === "bn" ? "কবে অ্যাক্টিভ হয়েছে:" : "Active Since:"}</span>
                                    </p>
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                                      {formatDt(camp.startsAt || camp.createdAt) || (language === "bn" ? "তাত্ক্ষণিক" : "Immediate")}
                                    </p>
                                  </div>

                                  <div className="space-y-0.5">
                                    <p className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-rose-400" />
                                      <span>{language === "bn" ? "কবে মেয়াদ শেষ:" : "Expires At:"}</span>
                                    </p>
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                                      {formatDt(camp.expiresAt) || (language === "bn" ? "সীমাহীন (ম্যানুয়াল)" : "Unlimited (Manual)")}
                                    </p>
                                    {remainingText && (
                                      <p className={`text-[10px] font-bold ${isLive ? "text-amber-500 dark:text-amber-400" : isExpired ? "text-rose-500" : "text-blue-400"}`}>
                                        ⏳ {remainingText}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* Pricing Breakdown: 1-Sem, 2-Sem, 1-Year */}
                                <div className="space-y-1">
                                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                                    <Percent className="w-3 h-3 text-amber-500" />
                                    <span>{language === "bn" ? "ডিসকাউন্ট মূল্য তালিকা" : "Discounted Price Tier"}</span>
                                  </p>
                                  <div className="grid grid-cols-3 gap-1.5 text-center">
                                    <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                      <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "১-সেমিস্টার" : "1-Sem"}</p>
                                      <p className="text-xs font-black text-slate-900 dark:text-white">
                                        ৳{camp.semester1Price != null ? camp.semester1Price : 99}
                                      </p>
                                      {sem1Discount ? (
                                        <span className="text-[9px] font-extrabold text-emerald-500">-{sem1Discount}%</span>
                                      ) : (
                                        <span className="text-[9px] text-slate-500">৳99 Base</span>
                                      )}
                                    </div>

                                    <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                      <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "২-সেমিস্টার" : "2-Sem"}</p>
                                      <p className="text-xs font-black text-slate-900 dark:text-white">
                                        ৳{camp.semester2Price != null ? camp.semester2Price : 149}
                                      </p>
                                      {sem2Discount ? (
                                        <span className="text-[9px] font-extrabold text-emerald-500">-{sem2Discount}%</span>
                                      ) : (
                                        <span className="text-[9px] text-slate-500">৳149 Base</span>
                                      )}
                                    </div>

                                    <div className="p-2 rounded-xl bg-slate-100/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                      <p className="text-[9px] font-bold text-slate-400 uppercase">{language === "bn" ? "১-বছর পাস" : "1-Year"}</p>
                                      <p className="text-xs font-black text-slate-900 dark:text-white">
                                        ৳{camp.year1Price != null ? camp.year1Price : 499}
                                      </p>
                                      {year1Discount ? (
                                        <span className="text-[9px] font-extrabold text-emerald-500">-{year1Discount}%</span>
                                      ) : (
                                        <span className="text-[9px] text-slate-500">৳499 Base</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Card Actions Footer: Reactivate, Pause/Play, Edit, Delete */}
                              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5 flex-wrap">
                                <div className="flex items-center gap-1.5">
                                  {/* Reactivate Button (Prominent for Expired or Inactive) */}
                                  {(isExpired || !camp.active) && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuickReactivate(camp, 7)}
                                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-95 text-white transition-all flex items-center gap-1 cursor-pointer shadow-xs"
                                      title={language === "bn" ? "মেয়াদ আরও ৭ দিন বাড়িয়ে সক্রিয় করুন" : "Extend expiry +7 days and activate"}
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>{language === "bn" ? "রিঅ্যাক্টিভ (+৭ দিন)" : "Reactivate (+7d)"}</span>
                                    </button>
                                  )}

                                  {/* Pause / Resume Button (for unexpired campaigns) */}
                                  {!isExpired && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleCampaign(camp)}
                                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                                        camp.active
                                          ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border-amber-500/20"
                                          : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 border-emerald-500/20"
                                      }`}
                                      title={camp.active ? "Pause campaign" : "Resume campaign"}
                                    >
                                      {camp.active ? (
                                        <>
                                          <Pause className="w-3 h-3" />
                                          <span>{language === "bn" ? "পজ" : "Pause"}</span>
                                        </>
                                      ) : (
                                        <>
                                          <Play className="w-3 h-3 fill-current" />
                                          <span>{language === "bn" ? "চালু" : "Resume"}</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditCampaignModal(camp)}
                                    className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-500 dark:hover:text-blue-400 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                                    title={language === "bn" ? "এডিট করুন" : "Edit campaign"}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCampaign(camp)}
                                    className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer"
                                    title={language === "bn" ? "স্থায়ীভাবে মুছুন" : "Delete campaign"}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <TablePagination
                        currentPage={paymentPage}
                        totalPages={totalPaymentPages}
                        totalItems={filteredCampaigns.length}
                        itemsPerPage={PAYMENT_PAGE_SIZE}
                        onPageChange={setPaymentPage}
                        itemName={language === "bn" ? "ক্যাম্পেইন" : "campaigns"}
                      />
                    </div>
                  ) : (
                    <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
                        <Flame className="w-6 h-6 fill-current" />
                      </div>
                      <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                        {paymentSearch
                          ? (language === "bn" ? "অনুসন্ধানের সাথে কোনো ফ্ল্যাশ ক্যাম্পেইন মেলেনি।" : "No flash discount campaigns match your search.")
                          : (language === "bn" ? "এখনো কোনো ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন চালু করা হয়নি।" : "No flash discount campaigns have been created yet.")}
                      </p>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        {language === "bn"
                          ? "লিমিটেড টাইম ছাড় দিয়ে শিক্ষার্থীদের জন্য আকর্ষণীয় ফ্ল্যাশ অফার শুরু করুন।"
                          : "Launch a limited-time discount offer to boost student subscriptions with automatic expiry."}
                      </p>
                      <button
                        type="button"
                        onClick={openCreateCampaignModal}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 text-white font-black text-xs shadow-md shadow-amber-500/20 hover:opacity-90 transition-all cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{language === "bn" ? "প্রথম ফ্ল্যাশ ক্যাম্পেইন তৈরি করুন" : "Create First Flash Campaign"}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : paymentStatusFilter === "SUBSCRIBERS" ? (
                paginatedSubscribers.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {paginatedSubscribers.map((sub: any) => {
                        const daysLeft = sub.endDate && renderNowMs > 0
                          ? Math.max(0, Math.ceil((new Date(sub.endDate).getTime() - renderNowMs) / (1000 * 60 * 60 * 24)))
                          : 0;
                        const isExpiringSoon = daysLeft <= 7;

                        // Payment Details extraction
                        const senderPhone = sub.senderPhone || sub.paymentRequest?.senderPhone || sub.user?.phone || "N/A";
                        const trxId = sub.transactionId || sub.paymentRequest?.transactionId || "N/A";
                        const paymentMethod = sub.paymentMethod || sub.paymentRequest?.paymentMethod || "bKash";
                        const submittedAt =
                          sub.paymentSubmittedAtIso ||
                          sub.paymentRequest?.createdAtIso ||
                          sub.paymentSubmittedAt ||
                          sub.paymentRequest?.createdAt ||
                          sub.startDateIso ||
                          sub.startDate;
                        const amount = sub.paymentAmount || sub.paymentRequest?.amount;

                        // Quota extraction
                        const usedCount = sub.usedCoursesCount ?? (sub.unlockedCourseCodes ? sub.unlockedCourseCodes.length : (sub.courseAccessCount || 0));
                        const maxQuotaLabel = sub.isUnlimited ? "Unlimited" : (sub.maxCoursesAllowed ?? sub.maxCourseLimit ?? 6);
                        const isPaused = Boolean(sub.paused);

                        return (
                          <div
                            key={sub.id}
                            className={`p-5 rounded-2xl bg-white dark:bg-[#0d1527] border space-y-3 relative overflow-hidden group transition-all shadow-xs ${
                              isPaused
                                ? "border-amber-500/50 bg-amber-500/5"
                                : "border-slate-200 dark:border-slate-800 hover:border-purple-500/40"
                            }`}
                          >
                            {/* Card Header: Plan & Badges */}
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-black bg-purple-500/10 text-purple-400 border border-purple-500/20">
                                    <Crown className="w-3 h-3 text-amber-400" />
                                    <span>{sub.planType || "PREMIUM_6_COURSES"}</span>
                                  </span>

                                  {isPaused && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/15 text-rose-500 border border-rose-500/30 animate-pulse">
                                      <Pause className="w-2.5 h-2.5" />
                                      <span>Paused</span>
                                    </span>
                                  )}
                                </div>

                                <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1.5">
                                  {sub.user?.name || "Student User"}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {sub.user?.email}
                                </p>
                              </div>

                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                  isExpiringSoon
                                    ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                    : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                                }`}
                              >
                                {daysLeft} days left
                              </span>
                            </div>

                            {/* Section 1: Payment Verification Metadata */}
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-emerald-500" /> Mobile Number:
                                </span>
                                <strong className="font-mono text-slate-900 dark:text-white">{senderPhone}</strong>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                  <CreditCard className="w-3 h-3 text-purple-500" /> Method:
                                </span>
                                <span className="font-bold flex items-center gap-1.5">
                                  <span className={`px-2 py-0.2 rounded text-[10px] font-black uppercase ${
                                    String(paymentMethod).toUpperCase() === "BKASH"
                                      ? "bg-pink-500/15 text-pink-500 border border-pink-500/25"
                                      : "bg-orange-500/15 text-orange-500 border border-orange-500/25"
                                  }`}>
                                    {paymentMethod}
                                  </span>
                                  {amount ? <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">৳{Math.round(amount)}</span> : null}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                  <Hash className="w-3 h-3 text-cyan-500" /> TrxID:
                                </span>
                                <strong className="font-mono text-cyan-500 dark:text-cyan-400 font-bold select-all">{trxId}</strong>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-amber-500" /> Submitted:
                                </span>
                                <strong className="font-mono text-[11px] text-slate-700 dark:text-slate-200 font-bold">
                                  {format12HourDateTime(submittedAt)}
                                </strong>
                              </div>
                            </div>

                            {/* Section 2: Quota & Unlocked Courses */}
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs space-y-1.5">
                              {sub.user?.studentId && (
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-500 dark:text-slate-400">Student ID:</span>
                                  <strong className="font-mono text-slate-900 dark:text-white">{sub.user.studentId}</strong>
                                </div>
                              )}

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400">Valid Until:</span>
                                <strong className="font-mono text-slate-900 dark:text-white">
                                  {(sub.endDateIso || sub.endDate) ? formatDhakaDate(sub.endDateIso || sub.endDate) : "N/A"}
                                </strong>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-slate-400">Course Quota:</span>
                                <span className="text-slate-800 dark:text-slate-200 font-medium">
                                  <strong className="text-emerald-500 font-black">{usedCount}</strong> / {maxQuotaLabel} courses used
                                </span>
                              </div>

                              {sub.unlockedCourseCodes && sub.unlockedCourseCodes.length > 0 && (
                                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                                  <p className="text-[10px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                                    <BookOpen className="w-3 h-3 text-blue-400" /> Unlocked Courses ({sub.unlockedCourseCodes.length}):
                                  </p>
                                  <div className="flex flex-wrap gap-1">
                                    {sub.unlockedCourseCodes.map((code: string) => (
                                      <span
                                        key={code}
                                        className="px-2 py-0.5 rounded-md font-mono text-[10px] font-bold bg-blue-500/10 text-blue-400 border border-blue-500/20"
                                      >
                                        {code}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Section 3: Super Admin Pause / Resume Action Footer */}
                            {isSuperAdmin && (
                              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                                <div className="text-[11px]">
                                  {isPaused ? (
                                    <span className="text-rose-500 dark:text-rose-400 font-bold flex items-center gap-1">
                                      <Pause className="w-3 h-3" /> Quota Paused
                                    </span>
                                  ) : (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                                      <CheckCircle2 className="w-3 h-3" /> Active
                                    </span>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleToggleSubscriptionPause(sub.id, !isPaused)}
                                  disabled={pausingSubId === sub.id}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                    isPaused
                                      ? "bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-xs"
                                      : "bg-amber-600/15 hover:bg-amber-600/25 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs"
                                  }`}
                                  title={isPaused ? "Resume student premium access and course unlock quota" : "Pause student premium quota unlock"}
                                >
                                  {pausingSubId === sub.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : isPaused ? (
                                    <>
                                      <Play className="w-3 h-3 fill-current" />
                                      <span>{language === "bn" ? "রিজিউম করুন" : "Resume Premium"}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Pause className="w-3 h-3" />
                                      <span>{language === "bn" ? "পজ করুন" : "Pause Premium"}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <TablePagination
                      currentPage={paymentPage}
                      totalPages={totalPaymentPages}
                      totalItems={filteredSubscribers.length}
                      itemsPerPage={PAYMENT_PAGE_SIZE}
                      onPageChange={setPaymentPage}
                      itemName="subscribers"
                    />
                  </div>
                ) : (
                  <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                    {paymentSearch ? "No active subscribers match your search." : "No active premium subscribers found."}
                  </div>
                )
              ) : (
                /* View 2: Payments Requests & History */
                paginatedPayments.length > 0 ? (
                  <div className="space-y-3">
                    {paginatedPayments.map((p) => {
                      let selectedCourses: any[] = [];
                      try {
                        if (p.selectedCoursesJson) selectedCourses = JSON.parse(p.selectedCoursesJson);
                      } catch {
                        selectedCourses = [];
                      }

                      const isPending = p.status === "PENDING";
                      const isApproved = p.status === "APPROVED";
                      const isRejected = p.status === "REJECTED";

                      return (
                        <div
                          key={p.id}
                          className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                            isPending
                              ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs"
                              : isApproved
                              ? "border-slate-200 dark:border-slate-800/80 opacity-95"
                              : "border-slate-200 dark:border-slate-800/50 opacity-75"
                          }`}
                        >
                          <div className="space-y-3 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-blue-500/20 text-blue-400 border border-blue-500/30">
                                {p.paymentMethod}
                              </span>
                              <span className="text-lg font-black text-slate-900 dark:text-white">
                                ৳{p.amount} • {p.planType}
                              </span>
                              {isPending && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Pending Verification</span>
                                </span>
                              )}
                              {isApproved && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Verified & Granted</span>
                                </span>
                              )}
                              {isRejected && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                                  <Ban className="w-3 h-3" />
                                  <span>Declined</span>
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                              <p>
                                Student: <strong className="text-slate-900 dark:text-white">{p.user?.name}</strong> ({p.user?.email})
                                {p.user?.studentId && <span className="text-slate-400"> • ID: <strong className="font-mono text-slate-800 dark:text-slate-200">{p.user.studentId}</strong></span>}
                              </p>
                              <p>
                                Phone: <strong className="font-mono text-slate-900 dark:text-white">{p.senderPhone}</strong> • TrxID:{" "}
                                <strong className="font-mono text-blue-600 dark:text-blue-400">{p.transactionId}</strong>
                                <span className="text-slate-400"> • Submitted: {format12HourDateTime(p.createdAtIso || p.createdAt)}</span>
                              </p>
                            </div>

                            {selectedCourses.length > 0 && (
                              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                                  6 Quota Courses Chosen by Student:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                  {selectedCourses.map((c: any, idx: number) => (
                                    <span
                                      key={idx}
                                      className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300/60 dark:border-transparent"
                                    >
                                      {c.code || c.courseCode}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {p.slipUrl && (
                              <a
                                href={p.slipUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 hover:underline"
                              >
                                <span>View Payment Slip Screenshot</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  disabled={Boolean(processingQueueKey)}
                                  onClick={() => handleOpenPaymentApproveModal(p)}
                                  className="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                                >
                                  {processingQueueKey === `payment-${p.id}` ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <CheckCircle2 className="w-4 h-4" />
                                  )}
                                  <span>{processingQueueKey === `payment-${p.id}` ? "Processing..." : language === "bn" ? "যাচাই ও অনুমোদন" : "Review & Approve"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(processingQueueKey)}
                                  onClick={() => handleOpenRejectPaymentModal(p)}
                                  className="px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            ) : isApproved ? (
                              <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                <span>Approved</span>
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                                <X className="w-3.5 h-3.5" />
                                <span>Declined</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <TablePagination
                      currentPage={paymentPage}
                      totalPages={totalPaymentPages}
                      totalItems={filteredPayments.length}
                      itemsPerPage={PAYMENT_PAGE_SIZE}
                      onPageChange={setPaymentPage}
                      itemName="payments"
                    />
                  </div>
                ) : (
                  <div className="p-16 text-center rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 text-slate-500 text-xs">
                    {paymentSearch
                      ? "No payment records match your search."
                      : paymentStatusFilter === "PENDING"
                      ? "No pending subscription requests at this time."
                      : "No payment records found in this category."}
                  </div>
                )
              )}
            </div>
            )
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

                    return (
                      <div
                        key={c.id}
                        className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-6 ${
                          isPending
                            ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs"
                            : isApproved
                            ? "border-slate-200 dark:border-slate-800/80 opacity-95"
                            : "border-slate-200 dark:border-slate-800/50 opacity-75"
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
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleOpenEditContributionModal(c)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white shadow-md shadow-blue-600/25 flex items-center gap-1.5 cursor-pointer"
                                title="Edit title, faculty initial or details before approving"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit & Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleApproveContribution(c.id)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                              >
                                {processingQueueKey === `contribution-${c.id}` ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                                <span>{processingQueueKey === `contribution-${c.id}` ? "Approving..." : "Quick Approve"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleRejectContribution(c.id)}
                                className="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          ) : isApproved ? (
                            <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Published</span>
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                              <Ban className="w-3.5 h-3.5" />
                              <span>Declined</span>
                            </span>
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

                    return (
                      <div
                        key={w.id}
                        className={`p-6 rounded-3xl bg-white dark:bg-[#0d1527] border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                          isPending
                            ? "border-amber-500/30 dark:border-amber-500/20 shadow-xs"
                            : isApproved
                            ? "border-slate-200 dark:border-slate-800/80 opacity-95"
                            : "border-slate-200 dark:border-slate-800/50 opacity-75"
                        }`}
                      >
                        <div className="space-y-2 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-500/20 text-purple-300">
                              Target: ৳99 Package (6 Courses)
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
                            {isApproved && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Granted & Active</span>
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
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">Email: {w.user?.email}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isPending ? (
                            <>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleApproveWaiver(w.id)}
                                className="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white shadow-md shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
                              >
                                {processingQueueKey === `waiver-${w.id}` ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Check className="w-4 h-4" />
                                )}
                                <span>{processingQueueKey === `waiver-${w.id}` ? "Granting..." : "Accept & Grant 6"}</span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(processingQueueKey)}
                                onClick={() => handleRejectWaiver(w.id)}
                                className="px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-950/40 hover:bg-rose-900/60 disabled:opacity-50 text-rose-400 border border-rose-800/60 cursor-pointer"
                              >
                                Decline
                              </button>
                            </>
                          ) : isApproved ? (
                            <span className="text-xs font-bold text-emerald-500 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Granted</span>
                            </span>
                          ) : (
                            <span className="text-xs font-bold text-rose-400 bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1">
                              <X className="w-3.5 h-3.5" />
                              <span>Declined</span>
                            </span>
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
                            disabled={Boolean(processingQueueKey)}
                            onClick={() => handleApproveReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
                          >
                            {processingQueueKey === `review-${rev.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            )}
                            <span>{processingQueueKey === `review-${rev.id}` ? "Publishing..." : "Approve & Publish"}</span>
                          </button>
                        )}
                        {rev.status === "APPROVED" && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKey)}
                            onClick={() => handleRejectReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-600/20 hover:bg-amber-600/30 disabled:opacity-50 text-amber-700 dark:text-amber-300 border border-amber-600/40 cursor-pointer"
                          >
                            Unpublish
                          </button>
                        )}
                        {rev.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={Boolean(processingQueueKey)}
                            onClick={() => handleRejectReview(rev.id)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50 text-rose-700 dark:text-rose-400 border border-rose-500/30 cursor-pointer"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={Boolean(processingQueueKey)}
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
            <div className="space-y-6 w-full">
              
              {/* Card 1: Administrator Profile Info & Edit (Full Width Top Hero) */}
              <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-6 shadow-sm w-full">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white">Executive Profile & Account Details</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Logged-in administrator identity, contact information, and role clearance</p>
                    </div>
                  </div>

                  {!isEditingAdminProfile && (
                    <button
                      onClick={() => {
                        setAdminName(adminProfile?.name || user?.name || "");
                        setAdminEmail(adminProfile?.email || user?.email || "");
                        setAdminPhone(adminProfile?.phone || user?.phone || "");
                        setAdminAddress(adminProfile?.address || user?.address || "");
                        setIsEditingAdminProfile(true);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-900 dark:text-white flex items-center gap-1.5 transition-colors self-start sm:self-auto cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Profile Info</span>
                    </button>
                  )}
                </div>

                {!isEditingAdminProfile ? (
                  <div className="flex flex-col lg:flex-row items-center lg:items-start gap-6 p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 w-full">
                    {/* Avatar Display & Actions */}
                    <div className="flex flex-col items-center gap-3 shrink-0">
                      <div className="relative group">
                        <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-purple-600 to-blue-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-purple-500/20 overflow-hidden border-2 border-purple-400/30">
                          {(adminProfile?.avatarUrl || user?.avatarUrl) ? (
                            <img src={adminProfile?.avatarUrl || user?.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                          ) : (
                            (adminProfile?.name || user?.name || "A").charAt(0).toUpperCase()
                          )}
                        </div>
                        {/* Camera overlay on hover */}
                        <label
                          htmlFor="admin-avatar-file"
                          className="absolute inset-0 bg-black/60 rounded-2xl flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-[10px] font-bold"
                          title="Change Profile Picture"
                        >
                          <Camera className="w-5 h-5 mb-0.5" />
                          <span>{uploadingAdminAvatar ? "..." : "Change"}</span>
                        </label>
                        <input
                          id="admin-avatar-file"
                          type="file"
                          accept="image/*"
                          onChange={handleUploadAdminAvatar}
                          disabled={uploadingAdminAvatar}
                          className="hidden"
                        />
                      </div>

                      {/* Quick Avatar Controls */}
                      <div className="flex items-center gap-1.5 flex-wrap justify-center">
                        <label
                          htmlFor="admin-avatar-file-btn"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 dark:hover:bg-purple-900 cursor-pointer transition-colors"
                        >
                          <Camera className="w-3 h-3" />
                          <span>{uploadingAdminAvatar ? "Uploading..." : "Upload"}</span>
                        </label>
                        <input
                          id="admin-avatar-file-btn"
                          type="file"
                          accept="image/*"
                          onChange={handleUploadAdminAvatar}
                          disabled={uploadingAdminAvatar}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => setShowAvatarUrlInput(!showAvatarUrlInput)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                          title="Enter image URL"
                        >
                          <LinkIcon className="w-3 h-3" />
                          <span>URL</span>
                        </button>

                        {(adminProfile?.avatarUrl || user?.avatarUrl) && (
                          <button
                            type="button"
                            onClick={handleRemoveAdminAvatar}
                            disabled={removingAdminAvatar}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors"
                            title="Remove profile picture"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>{removingAdminAvatar ? "Removing..." : "Remove"}</span>
                          </button>
                        )}
                      </div>

                      {/* URL Input Box (if toggled) */}
                      {showAvatarUrlInput && (
                        <div className="flex items-center gap-1.5 w-full max-w-xs mt-1 animate-in fade-in">
                          <input
                            type="url"
                            value={customAvatarUrl}
                            onChange={(e) => setCustomAvatarUrl(e.target.value)}
                            placeholder="https://example.com/avatar.jpg"
                            className="flex-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:border-purple-500"
                          />
                          <button
                            type="button"
                            onClick={handleSaveAdminAvatarUrl}
                            disabled={uploadingAdminAvatar}
                            className="px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold hover:bg-purple-500 transition-all shrink-0"
                          >
                            Save
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 6 Responsive Info Cards Across Full Width */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 flex-1 text-xs w-full">
                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Admin Full Name</span>
                        <span className="text-sm font-black text-slate-900 dark:text-white truncate block">{adminProfile?.name || user?.name || "Administrator"}</span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Registered Email</span>
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">
                            <Lock className="w-2.5 h-2.5" /> Fixed
                          </span>
                        </div>
                        <span className="font-mono text-xs text-slate-700 dark:text-slate-300 font-medium truncate block">{adminProfile?.email || user?.email || "—"}</span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Phone className="w-3 h-3 text-blue-500" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Phone Number</span>
                        </div>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {adminProfile?.phone || user?.phone || <span className="text-slate-400 italic">Not added yet</span>}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <div className="flex items-center gap-1.5 mb-1">
                          <MapPin className="w-3 h-3 text-rose-500" />
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Address / Location</span>
                        </div>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {adminProfile?.address || user?.address || <span className="text-slate-400 italic">Not added yet</span>}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Security Role</span>
                        <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                          {adminProfile?.role || user?.role || "ROLE_SUPER_ADMIN"}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Account Status</span>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                          <span>Active Access</span>
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleUpdateAdminProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={adminName}
                          onChange={(e) => setAdminName(e.target.value)}
                          placeholder="e.g. Super Admin"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 text-xs"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                            <Lock className="w-3.5 h-3.5 text-amber-500" />
                            <span>Registered University Email</span>
                          </span>
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                            Fixed / Non-editable
                          </span>
                        </label>
                        <input
                          type="email"
                          disabled
                          readOnly
                          value={adminProfile?.email || user?.email || ""}
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 font-mono cursor-not-allowed select-none text-xs"
                        />
                        <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                          Registration email is permanently fixed to your university identity.
                        </p>
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-blue-500" />
                          <span>Contact Phone Number</span>
                        </label>
                        <input
                          type="tel"
                          value={adminPhone}
                          onChange={(e) => setAdminPhone(e.target.value)}
                          placeholder="e.g. +880 1712-345678"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 text-xs"
                        />
                      </div>

                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-500" />
                          <span>Physical Address / Office</span>
                        </label>
                        <input
                          type="text"
                          value={adminAddress}
                          onChange={(e) => setAdminAddress(e.target.value)}
                          placeholder="e.g. Room 402, Academic Building 1"
                          className="w-full px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingAdminProfile(false)}
                        className="px-4 py-2 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingAdminProfile}
                        className="px-5 py-2 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingAdminProfile ? "Saving Changes..." : "Save Profile Changes"}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Responsive 2-Column Balanced Grid for System Operations & Security */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full items-start">
                
                {/* Column 1: Security & Password Management */}
                <div className="space-y-6 w-full">
                  {/* Card 2: Password Change */}
                  <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-6 shadow-sm w-full">
                    <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-5">
                      <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">Change Admin Password</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Update your account login security password (minimum 6 characters)</p>
                      </div>
                    </div>

                    <form onSubmit={handleChangeAdminPassword} className="space-y-4 text-xs w-full">
                      <div>
                        <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Current Password *</label>
                        <div className="relative">
                          <input
                            type={showCurrentPassword ? "text" : "password"}
                            autoComplete="current-password"
                            required
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Enter your current password"
                            className="w-full px-4 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-amber-500 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          >
                            {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">New Password *</label>
                          <div className="relative">
                            <input
                              type={showNewPassword ? "text" : "password"}
                              autoComplete="new-password"
                              required
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              placeholder="Min 6 characters"
                              className="w-full px-4 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-amber-500 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewPassword(!showNewPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">Confirm New Password *</label>
                          <div className="relative">
                            <input
                              type={showConfirmPassword ? "text" : "password"}
                              autoComplete="new-password"
                              required
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Re-enter new password"
                              className="w-full px-4 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-mono placeholder-slate-400 focus:outline-none focus:border-amber-500 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={changingPassword}
                          className="px-5 py-2.5 rounded-xl font-bold text-xs bg-amber-600 hover:bg-amber-500 text-white shadow-sm flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>{changingPassword ? "Updating Password..." : "Update Password"}</span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Card 2B: Security Clearance & Identity Policy */}
                  <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm w-full">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">Security Clearance & Identity Policy</h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">University enterprise role-based authorization standards</p>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Session Token Protocol</span>
                        <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">JWT Bearer (HMAC-SHA256)</span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Administrative Clearance Level</span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">ROOT SUPER_ADMIN</span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Domain Email Enforcement</span>
                        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Verified (@seu.edu.bd)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Column 2: SMTP Email Notifications & Platform Runtime */}
                <div className="space-y-6 w-full">
                  {/* Card 3: Email & Password-Reset Delivery Engine */}
                  <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-5 shadow-sm w-full">
                    <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            <Mail className="w-5 h-5" />
                          </div>
                          <h3 className="text-base font-black text-slate-900 dark:text-white">
                            {language === "bn"
                              ? "ইমেইল ও ওটিপি ডেলিভারি ইঞ্জিন"
                              : "Automated Email & OTP Delivery Engine"}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                          {language === "bn"
                            ? "সক্রিয় থাকলে পেমেন্ট, ওয়েভার, গিফট ও পাসওয়ার্ড রিসেট ৬-ডিজিট নিরাপত্তা কোড সরাসরি শিক্ষার্থীর ইনবক্সে পাঠানো হয়।"
                            : "Dispatches password-reset 6-digit security codes, payment approvals, waiver confirmations, and gift notifications directly to student inboxes."}
                        </p>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1.5">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-black shrink-0 ${
                            !emailNotificationsEnabled
                              ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700"
                              : smtpConfigured
                              ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30"
                              : "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {!emailNotificationsEnabled
                            ? language === "bn"
                              ? "বন্ধ (OFF)"
                              : "DISABLED (OFF)"
                            : smtpConfigured
                            ? `${emailProvider} LIVE`
                            : language === "bn"
                            ? "কনফিগার প্রয়োজন"
                            : "SETUP REQUIRED"}
                        </span>
                        {emailNotificationsEnabled && !smtpConfigured && (
                          <span className="text-[10px] font-bold text-amber-500 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />{" "}
                            {language === "bn" ? "সিমুলেশন মোড" : "Simulation Mode (OTP Blocked)"}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "ডেলিভারি গেটওয়ে:" : "Active Gateway:"}
                        </span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{smtpHost}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "প্রোটোকল ও সোর্স:" : "Provider & Source:"}
                        </span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          {emailProvider} •{" "}
                          {emailCredentialSource === "ADMIN_PANEL"
                            ? "Admin Console"
                            : emailCredentialSource === "ENVIRONMENT"
                            ? "Server Env Vars"
                            : "Unconfigured"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "প্রেরক ইমেইল:" : "Authenticated Sender:"}
                        </span>
                        <span className={`font-mono font-semibold ${smtpConfigured ? "text-blue-500 dark:text-blue-400" : "text-amber-500 dark:text-amber-400"}`}>
                          {smtpConfigured
                            ? smtpSender
                            : language === "bn"
                            ? "কনফিগার করা নেই"
                            : "Not Configured (Credentials Missing)"}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "সাপোর্টেড ইভেন্ট:" : "Enabled Events:"}
                        </span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Password OTP, Payments, Waivers &amp; Gifts
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                        <span className="text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "ইনবক্স ডেলিভারি স্ট্যাটাস:" : "Inbox Delivery Status:"}
                        </span>
                        <span className={`font-bold ${smtpConfigured ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                          {smtpConfigured
                            ? language === "bn"
                              ? "সক্রিয় (শিক্ষার্থীর ইনবক্সে ইমেইল যাচ্ছে)"
                              : "Active (Real emails & OTP codes dispatched)"
                            : language === "bn"
                            ? "সেটআপ বাকি (পাসওয়ার্ড রিসেট কোড যাবে না)"
                            : "Inactive (Password-reset OTP requires live gateway)"}
                        </span>
                      </div>
                    </div>

                    {/* Alert banner + Guide when Email Gateway isn't configured */}
                    {!smtpConfigured && (
                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-black text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>
                              {language === "bn"
                                ? "ইমেইল ডেলিভারি (SMTP / API Key) সেট করা নেই"
                                : "Email Delivery Gateway Not Configured"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowSmtpGuide(!showSmtpGuide)}
                            className="text-[11px] font-bold text-amber-700 dark:text-amber-300 underline cursor-pointer hover:opacity-80 shrink-0"
                          >
                            {showSmtpGuide
                              ? language === "bn"
                                ? "গাইড লুকান"
                                : "Hide Guide"
                              : language === "bn"
                              ? "সেটআপ গাইড"
                              : "Setup Guide"}
                          </button>
                        </div>
                        <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {language === "bn"
                            ? "Render Free-তে আউটবাউন্ড SMTP পোর্ট (465/587) ব্লক থাকে। তাই NoteLagbe স্বয়ংক্রিয়ভাবে Vercel Gmail Relay (Port 443)-এর মাধ্যমে আপনার Gmail App Password দিয়ে OTP পাঠাতে পারে — কোনো থার্ড-পার্টি অ্যাকাউন্ট ছাড়াই।"
                            : "Cloud hosts such as Render Free block outbound SMTP ports (25/465/587). NoteLagbe includes a built-in Vercel Gmail Relay (Port 443) so your regular Gmail App Password works without any third-party account."}
                        </p>

                        {showSmtpGuide && (
                          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-2 text-[11px] text-slate-200">
                            <p className="font-bold text-amber-400">
                              {language === "bn"
                                ? "সবচেয়ে সহজ উপায়: Vercel Gmail Relay (কোনো নতুন অ্যাকাউন্ট লাগবে না):"
                                : "Easiest Zero-Account Setup: NoteLagbe Built-in Vercel Gmail Relay:"}
                            </p>
                            <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                              <li>
                                Select <strong>Vercel Gmail Relay</strong> (or keep <strong>SMTP</strong> with automatic Vercel fallback) in{" "}
                                <strong>Configure Email / SMTP</strong> below.
                              </li>
                              <li>
                                Enter your <strong>Gmail address</strong> and 16-character{" "}
                                <strong>Google App Password</strong> (or set <code>SPRING_MAIL_USERNAME</code> and{" "}
                                <code>SPRING_MAIL_PASSWORD</code> once on Render).
                              </li>
                              <li>
                                Click <strong>Save Settings</strong> then <strong>Send Test Email</strong> — NoteLagbe relays securely over HTTPS Port 443 via{" "}
                                <code>/api/mail-relay</code>.
                              </li>
                            </ol>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Super Admin Interactive Gateway Config Form */}
                    {isSuperAdmin && showEmailConfigForm && (
                      <form
                        onSubmit={handleSaveEmailConfig}
                        className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-blue-500/30 space-y-4 text-xs"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                            <KeyRound className="w-4 h-4 text-blue-500" />
                            <span>
                              {language === "bn"
                                ? "ইমেইল ডেলিভারি / SMTP কনফিগারেশন"
                                : "Configure Email / SMTP Gateway"}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowEmailConfigForm(false)}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              {language === "bn" ? "ডেলিভারি প্রোভাইডার" : "Delivery Gateway Provider"}
                            </label>
                            <select
                              value={emailProvider}
                              onChange={(e) => setEmailProvider(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            >
                              <option value="VERCEL_RELAY">Vercel Gmail Relay (Port 443 — Uses Gmail App Password, Zero 3rd-Party Accounts)</option>
                              <option value="SMTP">Google / Custom SMTP (Auto-falls back to Vercel Relay if Port 587 blocked)</option>
                              <option value="APPS_SCRIPT">Gmail via Google Apps Script (Port 443 — No App Password Needed)</option>
                              <option value="BREVO">Brevo HTTPS API (Port 443 — Works on Render Free)</option>
                              <option value="RESEND">Resend HTTPS API (Port 443 — Verified Domain)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              {language === "bn" ? "প্রেরক ইমেইল *" : "Sender Email *"}
                            </label>
                            <input
                              type="email"
                              required
                              placeholder="your_email@gmail.com"
                              value={emailSenderInput}
                              onChange={(e) => setEmailSenderInput(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              {language === "bn" ? "প্রেরকের নাম" : "Sender Display Name"}
                            </label>
                            <input
                              type="text"
                              placeholder="NoteLagbe • Southeast University"
                              value={emailSenderNameInput}
                              onChange={(e) => setEmailSenderNameInput(e.target.value)}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                            />
                          </div>

                          {emailProvider === "APPS_SCRIPT" && (
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                Google Apps Script Web App URL *
                              </label>
                              <input
                                type="url"
                                required
                                placeholder="https://script.google.com/macros/s/.../exec"
                                value={emailWebhookUrlInput}
                                onChange={(e) => setEmailWebhookUrlInput(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                              />
                            </div>
                          )}

                          {(emailProvider === "SMTP" || emailProvider === "VERCEL_RELAY") && (
                            <>
                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                  SMTP Host
                                </label>
                                <input
                                  type="text"
                                  required
                                  placeholder="smtp.gmail.com"
                                  value={emailHostInput}
                                  onChange={(e) => setEmailHostInput(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                  SMTP Port
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  max={65535}
                                  required
                                  value={emailPortInput}
                                  onChange={(e) => setEmailPortInput(Number(e.target.value) || 587)}
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                                />
                              </div>
                            </>
                          )}

                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                              {emailProvider === "SMTP" || emailProvider === "VERCEL_RELAY"
                                ? language === "bn"
                                  ? "Google App Password / SMTP পাসওয়ার্ড"
                                  : "Google App Password / SMTP Password"
                                : emailProvider === "APPS_SCRIPT"
                                ? language === "bn"
                                  ? "Apps Script সিক্রেট টোকেন (সর্বনিম্ন ৮ অক্ষর)"
                                  : "Apps Script Shared Secret Token (min 8 chars)"
                                : `${emailProvider} API Key`}
                            </label>
                            <div className="relative">
                              <input
                                type={showEmailSecret ? "text" : "password"}
                                required={!emailHasSecret}
                                placeholder={
                                  emailHasSecret
                                    ? `Saved credential (${emailSecretPreview || "••••"}) — leave blank to keep`
                                    : emailProvider === "APPS_SCRIPT"
                                    ? "NoteLagbeSecret2026"
                                    : emailProvider === "BREVO"
                                    ? "xkeysib-..."
                                    : emailProvider === "RESEND"
                                    ? "re_..."
                                    : "xxxx xxxx xxxx xxxx"
                                }
                                value={emailSecretInput}
                                onChange={(e) => setEmailSecretInput(e.target.value)}
                                className="w-full pl-3 pr-9 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowEmailSecret(!showEmailSecret)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                              >
                                {showEmailSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {emailCredentialSource === "ADMIN_PANEL" ? (
                            <button
                              type="button"
                              disabled={savingEmailConfig}
                              onClick={handleResetEmailConfig}
                              className="px-3 py-2 rounded-xl text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
                            >
                              {language === "bn" ? "ডিফল্টে ফেরান" : "Revert to Env Defaults"}
                            </button>
                          ) : (
                            <span />
                          )}

                          <button
                            type="submit"
                            disabled={savingEmailConfig}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 shadow-sm transition-all"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>
                              {savingEmailConfig
                                ? language === "bn"
                                  ? "সংরক্ষণ হচ্ছে..."
                                  : "Saving..."
                                : language === "bn"
                                ? "সেটিংস সংরক্ষণ করুন"
                                : "Save Email Gateway"}
                            </span>
                          </button>
                        </div>
                      </form>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-3">
                      <button
                        onClick={handleToggleEmail}
                        disabled={togglingEmail}
                        className={`w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer ${
                          emailNotificationsEnabled
                            ? "bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60"
                            : "bg-blue-600 hover:bg-blue-500 text-white"
                        }`}
                      >
                        <Mail className="w-4 h-4" />
                        <span>{emailNotificationsEnabled ? "Turn OFF Email Notifications" : "Turn ON Email Notifications"}</span>
                      </button>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => setShowEmailConfigForm(!showEmailConfigForm)}
                          className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>
                            {showEmailConfigForm
                              ? language === "bn"
                                ? "ফর্ম বন্ধ করুন"
                                : "Close Setup Form"
                              : language === "bn"
                              ? "SMTP / API সেটআপ"
                              : "Configure Email / SMTP"}
                          </span>
                        </button>
                      )}

                      <button
                        onClick={handleTestEmail}
                        disabled={testingEmail}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        title="Send a live test verification email to admin address"
                      >
                        {testingEmail ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Mail className="w-3.5 h-3.5 text-blue-500" />
                        )}
                        <span>{testingEmail ? "Testing Connection..." : "Send Test Email"}</span>
                      </button>
                    </div>
                  </div>

                  {/* Card 4: Platform Runtime & Telemetry */}
                  <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm w-full">
                    <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Activity className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                        <span>Platform Runtime & Telemetry</span>
                      </h3>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>100% Operational</span>
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-500 dark:text-slate-400 text-[11px]">Backend API Environment</p>
                        <p className="font-bold text-slate-900 dark:text-white mt-1">Spring Boot 3.3.5 / Java 21 LTS</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-500 dark:text-slate-400 text-[11px]">Frontend Engine</p>
                        <p className="font-bold text-slate-900 dark:text-white mt-1">Next.js 16 (Turbopack) / React 19</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-500 dark:text-slate-400 text-[11px]">Database Architecture</p>
                        <p className="font-bold text-slate-900 dark:text-white mt-1">PostgreSQL & In-Memory H2 Dev Mode</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <p className="text-slate-500 dark:text-slate-400 text-[11px]">Real-Time Sync Engine</p>
                        <p className="font-bold text-purple-600 dark:text-purple-400 mt-1">LiveSync SSE Channel (:8888)</p>
                      </div>
                    </div>
                  </div>
                </div>

              </div>

            </div>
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
                                >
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
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Quick Metrics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Chat Messages</p>
                      <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">{chatMessages.length}</h3>
                    </div>
                    <div className="p-3 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">Active campus conversation stream</p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">24-Hour Pinned Notice</p>
                      <h3 className="text-sm font-bold text-amber-500 mt-1 truncate max-w-[170px]">
                        {pinnedChatMessage ? (pinnedChatMessage.text || "🎙️ Voice Announcement") : "None Active"}
                      </h3>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
                      <Pin className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                    {pinnedChatMessage ? "Auto-expires after 24 hours" : "Click Pin on any message to feature"}
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Connected Students</p>
                      <h3 className="text-2xl font-black text-emerald-500 mt-1">{activeChatUsersCount} Active</h3>
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
                      <Users className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-600 dark:text-emerald-400 mt-2">
                    <span className={`w-2 h-2 rounded-full ${activeChatUsersCount > 0 ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
                    <span>{activeChatUsersCount > 0 ? "Real-time LiveSync connected" : "No active LiveSync sessions"}</span>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Restricted Students</p>
                      <h3 className="text-2xl font-black text-rose-500 mt-1">
                        {staffList.filter((s: any) => s.chatBlocked).length} Blocked
                      </h3>
                    </div>
                    <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500">
                      <ShieldAlert className="w-5 h-5" />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">Chat access suspended by moderation</p>
                </div>
              </div>

              {/* Rolling FIFO Retention & Storage Governance Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-blue-50/40 dark:from-[#0c1322] dark:via-[#0e172a] dark:to-indigo-950/20 border border-slate-200 dark:border-slate-800/90 shadow-sm backdrop-blur-xl">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/15 to-indigo-500/15 border border-blue-500/20 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {language === "bn"
                            ? "রোলিং চ্যাট রিটেনশন ও অটো-পার্জ ইঞ্জিন"
                            : "Rolling FIFO Chat Retention & Auto-Purge"}
                        </h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                          {language === "bn"
                            ? `${chatRetention?.retentionDays ?? 30} দিন সক্রিয়`
                            : `${chatRetention?.retentionDays ?? 30}-Day Active Window`}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          {language === "bn" ? "দৈনিক রাত ২:০০ টায় অটো-ক্লিন" : "Daily Auto-Purge @ 2:00 AM"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
                        {language === "bn"
                          ? `ডিফল্ট ৩০ দিনের রোলিং উইন্ডো অনুযায়ী মেয়াদোত্তীর্ণ পুরোনো দিনের মেসেজ ও মিডিয়া প্রতিদিন স্বয়ংক্রিয়ভাবে স্থায়ী ডিলিট হয়; সাম্প্রতিক ${chatRetention?.retentionDays ?? 30} দিনের চ্যাট অক্ষত থাকে।`
                          : `Keeps the most recent ${chatRetention?.retentionDays ?? 30} days intact and permanently prunes expired day(s) & media attachments daily via FIFO rolling cleanup instead of wiping active conversations.`}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          {language === "bn" ? "মোট সক্রিয় মেসেজ:" : "Stored Active:"}{" "}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {chatRetention?.totalActiveMessages ?? chatMessages.length}
                          </strong>
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">•</span>
                        <span>
                          {language === "bn" ? "মেয়াদোত্তীর্ণ পার্জ কিউ:" : "Expired Queue:"}{" "}
                          <strong
                            className={
                              (chatRetention?.messagesDueForPurge ?? 0) > 0
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-slate-800 dark:text-slate-200"
                            }
                          >
                            {chatRetention?.messagesDueForPurge ?? 0}
                          </strong>
                        </span>
                        {chatRetention?.oldestMessageAt && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <span>
                              {language === "bn" ? "সবচেয়ে পুরোনো মেসেজ:" : "Oldest Active:"}{" "}
                              <strong className="text-slate-800 dark:text-slate-200">
                                {new Date(chatRetention.oldestMessageAt).toLocaleDateString()}
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {isSuperAdmin ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {language === "bn" ? "সীমা:" : "Window:"}
                        </span>
                        <select
                          aria-label={language === "bn" ? "চ্যাট রিটেনশন সময়সীমা" : "Chat Retention Window"}
                          value={selectedChatRetentionDays}
                          onChange={(e) => setSelectedChatRetentionDays(Number(e.target.value))}
                          className="bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                        >
                          {(chatRetention?.allowedOptions || [7, 15, 30, 60, 90]).map((daysOption) => (
                            <option key={daysOption} value={daysOption} className="bg-white dark:bg-slate-900">
                              {daysOption === 30
                                ? language === "bn"
                                  ? "৩০ দিন (ডিফল্ট)"
                                  : "30 Days (Default)"
                                : language === "bn"
                                ? `${daysOption} দিন`
                                : `${daysOption} Days`}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        disabled={
                          savingChatRetention ||
                          selectedChatRetentionDays === (chatRetention?.retentionDays ?? 30)
                        }
                        onClick={async () => {
                          setSavingChatRetention(true);
                          try {
                            const updated = await api.admin.updateChatRetention(selectedChatRetentionDays);
                            setChatRetention(updated);
                            setSelectedChatRetentionDays(updated.retentionDays);
                            toast.success(
                              language === "bn"
                                ? `চ্যাট রিটেনশন নীতি ${updated.retentionDays} দিনে আপডেট হয়েছে।`
                                : `Chat retention updated to ${updated.retentionDays}-day rolling window.`
                            );
                          } catch (err: any) {
                            toast.error(err?.message || "Failed to update chat retention policy.");
                          } finally {
                            setSavingChatRetention(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 disabled:opacity-45 disabled:cursor-not-allowed shadow-sm transition-all"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>
                          {savingChatRetention
                            ? language === "bn"
                              ? "সংরক্ষণ হচ্ছে..."
                              : "Saving..."
                            : language === "bn"
                            ? "নীতি সংরক্ষণ"
                            : "Save Policy"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={purgingChatMessages}
                        onClick={() => {
                          const targetDays = chatRetention?.retentionDays ?? selectedChatRetentionDays ?? 30;
                          openDeleteConfirm({
                            title:
                              language === "bn"
                                ? "মেয়াদোত্তীর্ণ চ্যাট স্থায়ীভাবে ডিলিট"
                                : "Purge Expired Chat Messages",
                            itemType: "Live Chat Archive",
                            itemName:
                              language === "bn"
                                ? `${targetDays} দিনের আগের সব মেসেজ ও মিডিয়া`
                                : `Messages older than ${targetDays} days`,
                            warningText:
                              language === "bn"
                                ? `এতে শুধুমাত্র ${targetDays} দিনের চেয়ে পুরোনো মেসেজ এবং সংযুক্ত ছবি/ভয়েস ফাইল স্থায়ীভাবে মুছে যাবে। সাম্প্রতিক ${targetDays} দিনের চ্যাট অক্ষত থাকবে।`
                                : `Only unpinned messages older than ${targetDays} days (and their local media uploads) will be permanently deleted. The most recent ${targetDays} days remain intact.`,
                            confirmButtonText:
                              language === "bn" ? "এখনই পার্জ করুন" : "Purge Expired Now",
                            onConfirm: async () => {
                              setPurgingChatMessages(true);
                              try {
                                const res = await api.admin.purgeOldChatMessages(targetDays);
                                const [msgs, pinned, retentionData] = await Promise.all([
                                  api.chat.getMessages().catch(() => []),
                                  api.chat.getPinned().catch(() => null),
                                  api.admin.getChatRetention().catch(() => null),
                                ]);
                                setChatMessages(msgs || []);
                                setPinnedChatMessage(pinned || null);
                                if (retentionData) setChatRetention(retentionData);
                                showDeleteSuccess(
                                  language === "bn" ? "চ্যাট পার্জ সম্পন্ন" : "Chat Retention Purge Complete",
                                  res.message || `Purged ${res.purgedCount} expired message(s).`,
                                  `${res.purgedCount} message(s)`
                                );
                              } catch (err: any) {
                                toast.error(err?.message || "Failed to purge expired chat messages.");
                                throw err;
                              } finally {
                                setPurgingChatMessages(false);
                              }
                            },
                          });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25 hover:bg-rose-500/20 disabled:opacity-50 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {language === "bn"
                            ? `পুরোনো পার্জ (>${chatRetention?.retentionDays ?? 30}d)`
                            : `Purge Expired (>${chatRetention?.retentionDays ?? 30}d)`}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-400 shrink-0">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                      <span>
                        {language === "bn" ? "সুপার অ্যাডমিন দ্বারা নিয়ন্ত্রিত" : "Policy Managed by Super Admin"}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Search, Filter & Actions Bar */}
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                  {/* Left: Search input */}
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search messages by student name, email, or text..."
                      value={chatSearch}
                      onChange={(e) => {
                        setChatSearch(e.target.value);
                        setChatPage(1);
                      }}
                      className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>

                  {/* Right: Quick actions (Refresh) */}
                  <div className="flex items-center gap-2 justify-end">
                    <button
                      onClick={async () => {
                        try {
                          const [msgs, pinned, activeData, retentionData] = await Promise.all([
                            api.chat.getMessages(),
                            api.chat.getPinned().catch(() => null),
                            api.chat.getActiveCount().catch(() => ({ activeCount: 0 })),
                            api.admin.getChatRetention().catch(() => null),
                          ]);
                          setChatMessages(msgs || []);
                          setPinnedChatMessage(pinned || null);
                          setActiveChatUsersCount(activeData?.activeCount ?? 0);
                          if (retentionData) {
                            setChatRetention(retentionData);
                            setSelectedChatRetentionDays(retentionData.retentionDays ?? 30);
                          }
                          toast.success("Chat stream and active metrics refreshed.");
                        } catch {
                          toast.error("Failed to refresh chat.");
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Stream</span>
                    </button>
                  </div>
                </div>

                {/* Filter Controls Row */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  {/* Sender Role Filter */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-[11px] font-medium">Role:</span>
                    <select
                      value={chatSenderFilter}
                      onChange={(e: any) => {
                        setChatSenderFilter(e.target.value);
                        setChatPage(1);
                      }}
                      className="py-1.5 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-colors"
                    >
                      <option value="ALL">All Roles</option>
                      <option value="STUDENT">Students Only</option>
                      <option value="FACULTY">Faculty Only</option>
                      <option value="ADMIN">Admins Only</option>
                    </select>
                  </div>

                  {/* Message Type Filter */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-[11px] font-medium">Type:</span>
                    <select
                      value={chatTypeFilter}
                      onChange={(e: any) => {
                        setChatTypeFilter(e.target.value);
                        setChatPage(1);
                      }}
                      className="py-1.5 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-colors"
                    >
                      <option value="ALL">All Types</option>
                      <option value="TEXT">📝 Text Only</option>
                      <option value="VOICE">🎙️ Voice Notes</option>
                      <option value="IMAGE">📷 Images</option>
                    </select>
                  </div>

                  {/* Date Filter (Today, Yesterday, Week, Custom) */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-[11px] font-medium">Date:</span>
                    <select
                      value={chatDateFilter}
                      onChange={(e: any) => {
                        setChatDateFilter(e.target.value);
                        setChatPage(1);
                      }}
                      className="py-1.5 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 transition-colors font-medium"
                    >
                      <option value="ALL">📅 All Time</option>
                      <option value="TODAY">Today Only</option>
                      <option value="YESTERDAY">Yesterday</option>
                      <option value="WEEK">Last 7 Days</option>
                      <option value="CUSTOM">Specific Date...</option>
                    </select>
                  </div>

                  {/* Specific Date Picker Input */}
                  {chatDateFilter === "CUSTOM" && (
                    <input
                      type="date"
                      value={chatCustomDate}
                      onChange={(e) => {
                        setChatCustomDate(e.target.value);
                        setChatPage(1);
                      }}
                      className="py-1 px-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-blue-400 text-slate-900 dark:text-white focus:outline-none"
                    />
                  )}

                  {/* Per Page Selector */}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <span className="text-slate-500 text-[11px] font-medium">Per Page:</span>
                    <select
                      value={chatPageSize}
                      onChange={(e) => {
                        setChatPageSize(Number(e.target.value));
                        setChatPage(1);
                      }}
                      className="py-1.5 px-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white font-semibold focus:outline-none"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                  </div>

                  {/* Reset Filters button if any filter active */}
                  {(chatSearch || chatSenderFilter !== "ALL" || chatTypeFilter !== "ALL" || chatDateFilter !== "ALL") && (
                    <button
                      onClick={() => {
                        setChatSearch("");
                        setChatSenderFilter("ALL");
                        setChatTypeFilter("ALL");
                        setChatDateFilter("ALL");
                        setChatCustomDate("");
                        setChatPage(1);
                      }}
                      className="px-2 py-1 text-[11px] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors font-semibold"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>

              {/* Messages Table */}
              <div className="rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                        <th className="py-3.5 px-4">Sender</th>
                        <th className="py-3.5 px-4">Message / Media</th>
                        <th className="py-3.5 px-4">Date & Time</th>
                        <th className="py-3.5 px-4">Reactions</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Moderation Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {(() => {
                        const filtered = chatMessages.filter((m) => {
                          const q = chatSearch.toLowerCase().trim();
                          const matchesQuery =
                            !q ||
                            m.senderName?.toLowerCase().includes(q) ||
                            m.senderEmail?.toLowerCase().includes(q) ||
                            m.text?.toLowerCase().includes(q);

                          const matchesRole =
                            chatSenderFilter === "ALL" ||
                            (chatSenderFilter === "STUDENT" && m.senderRole === "ROLE_STUDENT") ||
                            (chatSenderFilter === "FACULTY" && m.senderRole === "ROLE_FACULTY") ||
                            (chatSenderFilter === "ADMIN" && (m.senderRole === "ROLE_ADMIN" || m.senderRole === "ROLE_SUPER_ADMIN"));

                          const matchesType =
                            chatTypeFilter === "ALL" ||
                            (chatTypeFilter === "TEXT" && m.messageType === "TEXT") ||
                            (chatTypeFilter === "VOICE" && m.messageType === "VOICE") ||
                            (chatTypeFilter === "IMAGE" && (m.messageType === "IMAGE" || Boolean(m.imageUrl)));

                          let matchesDate = true;
                          if (chatDateFilter !== "ALL" && m.createdAt) {
                            const msgDate = new Date(m.createdAt);
                            const now = new Date();
                            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                            const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
                            const startOfWeek = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);

                            if (chatDateFilter === "TODAY") {
                              matchesDate = msgDate >= startOfToday;
                            } else if (chatDateFilter === "YESTERDAY") {
                              matchesDate = msgDate >= startOfYesterday && msgDate < startOfToday;
                            } else if (chatDateFilter === "WEEK") {
                              matchesDate = msgDate >= startOfWeek;
                            } else if (chatDateFilter === "CUSTOM" && chatCustomDate) {
                              const msgDateStr = msgDate.toISOString().split("T")[0];
                              matchesDate = msgDateStr === chatCustomDate;
                            }
                          }

                          return matchesQuery && matchesRole && matchesType && matchesDate;
                        });

                        // Professional Descending Order Sort: Newer/later messages appear at the top
                        const sortedFiltered = [...filtered].sort((a, b) => {
                          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                          if (timeB !== timeA) return timeB - timeA;
                          return (b.id || 0) - (a.id || 0);
                        });

                        if (sortedFiltered.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="py-12 text-center text-slate-400">
                                <MessageSquare className="w-10 h-10 mx-auto text-slate-500 mb-2" />
                                <p className="font-semibold text-slate-700 dark:text-slate-300">No chat messages match your filters</p>
                                <p className="text-xs text-slate-500 mt-1">Try adjusting your date range, role, or search keyword</p>
                              </td>
                            </tr>
                          );
                        }

                        const startIndex = (chatPage - 1) * chatPageSize;
                        const pageItems = sortedFiltered.slice(startIndex, startIndex + chatPageSize);

                        return pageItems.map((msg) => {
                          const isRoleAdmin =
                            msg.senderRole === "ROLE_ADMIN" ||
                            msg.senderRole === "ROLE_SUPER_ADMIN" ||
                            msg.senderRole === "ROLE_MANAGER";
                          const isRoleFaculty = msg.senderRole === "ROLE_FACULTY";
                          const matchedUser = staffList.find((s: any) => s.id === msg.senderId);
                          const isBlocked = Boolean(matchedUser?.chatBlocked);

                          return (
                            <tr key={msg.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                              {/* Sender Profile */}
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0 ring-1 ring-white/10 overflow-hidden">
                                    {isRoleAdmin ? (
                                      <div className="w-full h-full bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600 flex items-center justify-center text-white" title="Official Staff Shield">
                                        <ShieldCheck className="w-4 h-4" />
                                      </div>
                                    ) : msg.senderAvatarUrl ? (
                                      <img src={msg.senderAvatarUrl} alt={msg.senderName} className="w-full h-full object-cover" />
                                    ) : (
                                      msg.senderName?.charAt(0).toUpperCase() || "U"
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-bold text-slate-900 dark:text-white truncate max-w-[120px]">
                                        {isRoleAdmin ? "NoteLagbe Admin" : msg.senderName}
                                      </span>
                                      {isRoleAdmin ? (
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 inline-flex items-center gap-0.5">
                                          <ShieldCheck className="w-2.5 h-2.5" />
                                          Admin
                                        </span>
                                      ) : isRoleFaculty ? (
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                                          Faculty
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                          Student
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                                      {isRoleAdmin ? "• Official Staff Team" : (msg.senderEmail || "—")}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              {/* Content / Media */}
                              <td className="py-3 px-4 max-w-xs">
                                {msg.replyToText && (
                                  <div className="mb-1 text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-900/80 px-2 py-0.5 rounded border-l-2 border-cyan-500 truncate">
                                    Replying to {msg.replyToSender && (msg.replyToSender.toLowerCase().includes("admin") || msg.replyToSender.toLowerCase().includes("fazle") || msg.replyToSender.toLowerCase().includes("rabbi")) ? "NoteLagbe Admin" : (msg.replyToSender || "User")}: {msg.replyToText}
                                  </div>
                                )}
                                {msg.messageType === "IMAGE" || msg.imageUrl ? (
                                  <div className="space-y-1">
                                    <div
                                      onClick={() => setAdminPreviewImage(msg.imageUrl || null)}
                                      className="relative group/thumb w-24 h-16 rounded-lg overflow-hidden border border-slate-200 dark:border-white/10 cursor-pointer bg-black/10 shadow-sm"
                                      title="Click to view full image"
                                    >
                                      <img
                                        src={
                                          msg.imageUrl?.startsWith("http")
                                            ? msg.imageUrl
                                            : `${typeof window !== "undefined" ? window.location.origin : ""}${msg.imageUrl?.startsWith("/") ? "" : "/"}${msg.imageUrl}`
                                        }
                                        alt="Chat attachment"
                                        className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform"
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center text-white text-[10px] font-bold transition-opacity">
                                        View
                                      </div>
                                    </div>
                                    {msg.text && (
                                      <p className="text-slate-800 dark:text-slate-200 line-clamp-2 text-xs">
                                        {msg.text}
                                      </p>
                                    )}
                                  </div>
                                ) : msg.messageType === "VOICE" ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => playAdminVoice(msg.id, msg.voiceUrl)}
                                      className="w-7 h-7 rounded-full bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0 shadow transition-transform active:scale-95"
                                    >
                                      {playingVoiceId === msg.id ? (
                                        <Pause className="w-3.5 h-3.5 fill-slate-950" />
                                      ) : (
                                        <Play className="w-3.5 h-3.5 fill-slate-950 ml-0.5" />
                                      )}
                                    </button>
                                    <span className="text-xs text-slate-400 font-mono">🎙️ Voice ({msg.voiceDuration || 1}s)</span>
                                  </div>
                                ) : (
                                  <p className="text-slate-800 dark:text-slate-200 line-clamp-2">{msg.text}</p>
                                )}
                              </td>

                              {/* Date & Time */}
                              <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                <div className="flex flex-col">
                                  <span className="font-medium text-slate-800 dark:text-slate-200">
                                    {msg.createdAt
                                      ? new Date(msg.createdAt).toLocaleDateString("en-US", {
                                          month: "short",
                                          day: "numeric",
                                          year: "numeric",
                                        })
                                      : "—"}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {msg.createdAt
                                      ? new Date(msg.createdAt).toLocaleTimeString("en-US", {
                                          hour: "numeric",
                                          minute: "2-digit",
                                          hour12: true,
                                        })
                                      : ""}
                                  </span>
                                </div>
                              </td>

                              {/* Reactions */}
                              <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                <div className="flex items-center gap-2.5 font-semibold text-xs">
                                  <span className="inline-flex items-center gap-1 text-rose-500" title="Love Reactions">
                                    ❤️ {msg.likesCount || 0}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-slate-400 dark:text-slate-500" title="Dislike Reactions">
                                    👎 {msg.dislikesCount || 0}
                                  </span>
                                </div>
                              </td>

                              {/* Status */}
                              <td className="py-3 px-4">
                                {msg.pinned ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30">
                                    <Pin className="w-3 h-3 fill-amber-500" />
                                    24h Pinned
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[11px]">Normal</span>
                                )}
                              </td>

                              {/* Moderation Actions */}
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {/* Pin / Unpin Button */}
                                  {msg.pinned ? (
                                    <button
                                      onClick={() => handleAdminUnpinChatMessage(msg.id)}
                                      className="p-1.5 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 transition-colors"
                                      title="Unpin from top announcement"
                                    >
                                      <PinOff className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      onClick={() => handleAdminPinChatMessage(msg.id)}
                                      className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-amber-500 transition-colors"
                                      title="Pin as top announcement for 24 hours"
                                    >
                                      <Pin className="w-3.5 h-3.5" />
                                    </button>
                                  )}

                                  {/* Delete Message Button */}
                                  <button
                                    onClick={() => handleAdminDeleteChatMessage(msg)}
                                    className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-colors"
                                    title="Delete this message"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Block / Unblock User from Chat */}
                                  {msg.senderRole === "ROLE_STUDENT" && (
                                    isBlocked ? (
                                      <button
                                        onClick={() => handleAdminUnblockChatUser(msg.senderId, msg.senderName)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 text-[10px] font-bold transition-colors"
                                        title="Unblock user to restore chat access"
                                      >
                                        <Check className="w-3 h-3" />
                                        Unblock
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => handleAdminBlockChatUser(msg.senderId, msg.senderName)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 text-[10px] font-bold transition-colors"
                                        title="Block user from sending messages"
                                      >
                                        <Ban className="w-3 h-3" />
                                        Block
                                      </button>
                                    )
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>

                {/* Table Pagination Bar with Page Numbers and Items Per Page */}
                {(() => {
                  const filtered = chatMessages.filter((m) => {
                    const q = chatSearch.toLowerCase().trim();
                    const matchesQuery =
                      !q ||
                      m.senderName?.toLowerCase().includes(q) ||
                      m.senderEmail?.toLowerCase().includes(q) ||
                      m.text?.toLowerCase().includes(q);

                    const matchesRole =
                      chatSenderFilter === "ALL" ||
                      (chatSenderFilter === "STUDENT" && m.senderRole === "ROLE_STUDENT") ||
                      (chatSenderFilter === "FACULTY" && m.senderRole === "ROLE_FACULTY") ||
                      (chatSenderFilter === "ADMIN" && (m.senderRole === "ROLE_ADMIN" || m.senderRole === "ROLE_SUPER_ADMIN"));

                    const matchesType =
                      chatTypeFilter === "ALL" ||
                      (chatTypeFilter === "TEXT" && m.messageType === "TEXT") ||
                      (chatTypeFilter === "VOICE" && m.messageType === "VOICE") ||
                      (chatTypeFilter === "IMAGE" && (m.messageType === "IMAGE" || Boolean(m.imageUrl)));

                    let matchesDate = true;
                    if (chatDateFilter !== "ALL" && m.createdAt) {
                      const msgDate = new Date(m.createdAt);
                      const now = new Date();
                      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                      const startOfYesterday = new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000);
                      const startOfWeek = new Date(startOfToday.getTime() - 7 * 24 * 60 * 60 * 1000);

                      if (chatDateFilter === "TODAY") {
                        matchesDate = msgDate >= startOfToday;
                      } else if (chatDateFilter === "YESTERDAY") {
                        matchesDate = msgDate >= startOfYesterday && msgDate < startOfToday;
                      } else if (chatDateFilter === "WEEK") {
                        matchesDate = msgDate >= startOfWeek;
                      } else if (chatDateFilter === "CUSTOM" && chatCustomDate) {
                        const msgDateStr = msgDate.toISOString().split("T")[0];
                        matchesDate = msgDateStr === chatCustomDate;
                      }
                    }

                    return matchesQuery && matchesRole && matchesType && matchesDate;
                  });

                  const totalItems = filtered.length;
                  const totalPages = Math.max(1, Math.ceil(totalItems / chatPageSize));
                  const startItem = totalItems > 0 ? (chatPage - 1) * chatPageSize + 1 : 0;
                  const endItem = Math.min(chatPage * chatPageSize, totalItems);

                  return (
                    <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:grid sm:grid-cols-3 items-center justify-between gap-3 text-xs">
                      {/* Left: Showing count */}
                      <div className="text-slate-500 font-medium text-center sm:text-left">
                        Showing <span className="font-bold text-slate-800 dark:text-slate-200">{startItem}</span> to{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">{endItem}</span> of{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">{totalItems}</span> messages
                        {totalItems !== chatMessages.length && (
                          <span className="text-slate-400 ml-1 font-normal block sm:inline">(filtered from {chatMessages.length})</span>
                        )}
                      </div>

                      {/* Middle: Numbered Page Buttons & Navigation */}
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => setChatPage((p) => Math.max(1, p - 1))}
                          disabled={chatPage === 1}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
                          title="Previous Page"
                        >
                          <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                        </button>

                        {/* Page Numbers */}
                        {Array.from({ length: totalPages }, (_, i) => i + 1)
                          .filter((pageNum) => {
                            if (totalPages <= 7) return true;
                            return (
                              pageNum === 1 ||
                              pageNum === totalPages ||
                              Math.abs(pageNum - chatPage) <= 1
                            );
                          })
                          .map((pageNum, idx, arr) => {
                            const prevPage = arr[idx - 1];
                            const hasGap = prevPage && pageNum - prevPage > 1;

                            return (
                              <React.Fragment key={pageNum}>
                                {hasGap && <span className="px-1 text-slate-400 select-none">...</span>}
                                <button
                                  onClick={() => setChatPage(pageNum)}
                                  className={`min-w-[32px] h-8 px-2.5 rounded-lg font-bold text-xs transition-all shadow-sm ${
                                    chatPage === pageNum
                                      ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-500/25 ring-2 ring-blue-500/30 scale-105"
                                      : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              </React.Fragment>
                            );
                          })}

                        <button
                          onClick={() => setChatPage((p) => Math.min(totalPages, p + 1))}
                          disabled={chatPage === totalPages}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
                          title="Next Page"
                        >
                          <ChevronRight className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                        </button>
                      </div>

                      {/* Right: Page Indicator summary */}
                      <div className="text-right text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
                        Page <span className="font-bold text-slate-800 dark:text-slate-200">{chatPage}</span> of{" "}
                        <span className="font-bold text-slate-800 dark:text-slate-200">{totalPages}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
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
            <div className="space-y-6">
              {/* Top Banner Header Card */}
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-emerald-500 animate-pulse" />
                    <h3 className="font-black text-sm text-slate-900 dark:text-white">
                      Enterprise Activity & Security Audit Log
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
                    {isSuperAdmin && user?.role === "ROLE_SUPER_ADMIN" ? (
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

                    {isSuperAdmin && user?.role === "ROLE_SUPER_ADMIN" && (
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

              {/* Metric Overview KPI Cards - 2 Columns on Mobile, 4 on Desktop */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {/* 1. Total Events */}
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

                {/* 2. Today's Events */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Today's Operations</span>
                    <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">{activityLogsData.todayCount}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Active today since 12:00 AM</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                </div>

                {/* 3. Unique IPs */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Unique Client IPs</span>
                    <span className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-0.5 block">{activityLogsData.uniqueIpCount}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">Campus subnets & remote nodes</span>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <Globe className="w-5 h-5" />
                  </div>
                </div>

                {/* 4. Automated Retention Engine */}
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
                  {/* Search Input */}
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={activityLogSearch}
                      onChange={(e) => {
                        const val = e.target.value;
                        setActivityLogSearch(val);
                        setActivityLogPage(1);
                        loadActivityLogs(1, val, activityLogCategory);
                      }}
                      placeholder="Search by action, details, user email, or IP address (e.g. 103.145, login, CSE355)..."
                      className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 text-xs focus:outline-none focus:border-blue-500"
                    />
                    {activityLogSearch && (
                      <button
                        onClick={() => {
                          setActivityLogSearch("");
                          setActivityLogPage(1);
                          loadActivityLogs(1, "", activityLogCategory);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Category / Action Type Select - High Contrast Day/Night */}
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
                          loadActivityLogs(1, activityLogSearch, cat);
                        }}
                        aria-label="Filter events by category"
                        className="w-full sm:w-auto bg-transparent text-slate-900 dark:text-slate-100 font-bold text-xs py-2.5 pl-2.5 pr-8 rounded-xl focus:outline-none cursor-pointer appearance-none"
                      >
                        <option value="ALL" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          🌐 All Event Categories
                        </option>
                        <option value="AUTH" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          🔐 Authentication & Logins (AUTH)
                        </option>
                        {isSuperAdmin && (
                          <option value="BILLING" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                            💳 Subscriptions & Payments (BILLING)
                          </option>
                        )}
                        <option value="CONTENT" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          📚 Materials & Course Unlocks (CONTENT)
                        </option>
                        <option value="ACADEMIC" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          🎓 Curriculum & Faculty (ACADEMIC)
                        </option>
                        <option value="STAFF" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          🛡️ Staff & User RBAC (STAFF)
                        </option>
                        <option value="USER_MANAGEMENT" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          🎁 Course Gifts & Revocations (USER_MANAGEMENT)
                        </option>
                        <option value="SYSTEM" className="bg-white dark:bg-[#0b132b] text-slate-900 dark:text-slate-100 font-semibold py-2">
                          ⚙️ System Notices & Automated (SYSTEM)
                        </option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Quick-Filter Pills for 1-Click Category Switching */}
                <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-0.5 scrollbar-none no-scrollbar">
                  {[
                    { id: "ALL", label: "All Logs", icon: "🌐" },
                    { id: "AUTH", label: "Logins & Auth", icon: "🔐" },
                    ...(isSuperAdmin ? [{ id: "BILLING", label: "Payments & Waivers", icon: "💳" }] : []),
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
                          loadActivityLogs(1, activityLogSearch, cat.id);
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
                {/* 1. Mobile Event Cards Stream (Screens < md) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
                  {activityLogsData.items.length > 0 ? (
                    activityLogsData.items.map((log: any) => {
                      const statusText = (log.status || "SUCCESS").toUpperCase();
                      const isFailure = statusText === "FAILED" || statusText === "DENIED";
                      const cleanRole = log.userRole ? log.userRole.replace("ROLE_", "") : null;
                      return (
                        <div key={`m-${log.id}`} className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          {/* Row 1: Timestamp & Status Badge */}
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

                          {/* Row 2: Action Badge & Relative Time */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-black border ${
                              log.action === "LOGS_CLEAR_DENIED" || log.action?.includes("FAILED") || log.action?.includes("BLOCKED") || (log.status || "").toUpperCase() === "FAILED" || (log.status || "").toUpperCase() === "DENIED" || log.action?.startsWith("SECURITY_")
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
                              <span className="text-[10px] text-slate-400 font-mono">
                                {log.relativeTime}
                              </span>
                            )}
                          </div>

                          {/* Row 3: Event Details */}
                          <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
                            {log.details}
                          </p>

                          {/* Row 4: Actor & Client IP Bar */}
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

                {/* 2. Desktop Tabular View (Screens >= md) */}
                <div className="hidden md:block overflow-x-auto w-full">
                  <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 min-w-[900px]">
                    <thead className="bg-slate-50 dark:bg-slate-900/80 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-5 py-4 whitespace-nowrap min-w-[170px]">Timestamp & Date</th>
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
                          return (
                            <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                              {/* Timestamp */}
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

                              {/* Action Badge */}
                              <td className="px-5 py-3.5 whitespace-nowrap">
                                <span className={`px-2.5 py-1 rounded-md text-[10px] font-black font-mono border ${
                                  log.action === "LOGS_CLEAR_DENIED" || log.action?.includes("FAILED") || log.action?.includes("BLOCKED") || (log.status || "").toUpperCase() === "FAILED" || (log.status || "").toUpperCase() === "DENIED" || log.action?.startsWith("SECURITY_")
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

                              {/* Actor */}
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

                              {/* Details */}
                              <td className="px-5 py-3.5 max-w-md">
                                <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-normal">
                                  {log.details}
                                </p>
                              </td>

                              {/* Client IP Address & Device */}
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

                              {/* Status */}
                              <td className="px-5 py-3.5 whitespace-nowrap text-center">
                                {(() => {
                                  const statusText = (log.status || "SUCCESS").toUpperCase();
                                  const isFailure = statusText === "FAILED" || statusText === "DENIED";
                                  return (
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
                                  );
                                })()}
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

                {/* Pagination Controls with Page Numbers */}
                <TablePagination
                  currentPage={activityLogsData.currentPage}
                  totalPages={activityLogsData.totalPages}
                  totalItems={activityLogsData.totalItems}
                  itemsPerPage={activityLogsData.itemsPerPage}
                  onPageChange={(newPage) => {
                    setActivityLogPage(newPage);
                    loadActivityLogs(newPage, activityLogSearch, activityLogCategory);
                  }}
                  itemName={`activity logs (${activityLogsData.retentionDays || 365}-day retention)`}
                />
              </div>
            </div>
          )}
        </main>
      </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: ADD / EDIT MATERIAL                                              */}
      {/* ========================================================================= */}
      {showResourceModal && (
        <div
          onClick={closeResourceModal}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-5 sm:p-8 shadow-2xl space-y-5 sm:space-y-6 max-h-[90dvh] overflow-y-auto"
          >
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
              {/* Target Department Selector (Sleek inline picker — never overflows mobile or desktop) */}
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
                        : courses.filter(
                            (c) => (c.department || "CSE").trim().toUpperCase() === nextDept.trim().toUpperCase()
                          );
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

              {/* Clean 1-col on mobile, aligned 2-col on desktop with guaranteed single-line labels & matching control heights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center h-4 whitespace-nowrap">
                    Material Type *
                  </label>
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
                      resourceDupCheck.isDuplicate
                        ? "border-red-500 ring-2 ring-red-500/20"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  />
                </div>
              </div>

              {/* If editing an existing resource, allow viewing / editing the course video lecture link right here */}
              {editingResource && (
                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2 mb-1 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-red-600 text-white font-black text-[9px] tracking-wide inline-flex items-center gap-1 shadow-2xs">
                        ▶ YouTube
                      </span>
                      <span>Course Video Lecture / Walkthrough (Optional)</span>
                    </span>
                    {resCourseVideoUrl && (
                      <a
                        href={resCourseVideoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-red-500 font-bold hover:underline flex items-center gap-1"
                      >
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
                      <button
                        type="button"
                        onClick={() => setResCourseVideoUrl("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title="Clear video link"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1">
                    YouTube playlist or lecture video for {resCourseCode}.
                  </p>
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

              <DuplicateWarningBanner
                checking={resourceDupCheck.checkingDuplicate}
                duplicateInfo={resourceDupCheck.duplicateInfo}
                language={language}
              />

              {/* Direct Multi-Page / Device File Upload with Auto-Merge to 1 PDF */}
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <label className="font-bold text-slate-700 dark:text-slate-300">
                      Attach Material / Examination File *
                    </label>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold border border-emerald-500/20 shrink-0">
                      Multi-Page Auto-Merge
                    </span>
                  </div>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                    Question Paper Page 1 &amp; 2 Auto-Merge into 1 PDF
                  </span>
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
                <button
                  type="button"
                  onClick={closeResourceModal}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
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
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADD / EDIT COURSE (FULL CRUD & LIGHT/DARK PARITY)                */}
      {/* ========================================================================= */}
      {showCourseModal && (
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

              {/* Optional Course Video Lecture Link */}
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
      )}

      {/* ========================================================================= */}
      {/* MODAL 2.5: ASSIGN / UPDATE COURSE VIDEO LECTURE PER FACULTY (1 PER COURSE) */}
      {/* ========================================================================= */}
      {showCourseVideoModal && (
        <div
          onClick={closeCourseVideoModal}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0d1527] border-t sm:border border-slate-200 dark:border-slate-800 p-4 sm:p-7 shadow-2xl space-y-4 max-h-[92dvh] sm:max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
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
              {/* Filter bar: Department filter & Conducted Courses Toggle */}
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

              {/* Step 1: Select Faculty / Instructor */}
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

              {/* Step 2: Show Selected Faculty Info & Conducted Courses */}
              {(() => {
                const targetTeacher = teachers.find((t) => Number(t.id) === Number(courseVideoTeacherId));
                if (!targetTeacher) {
                  return (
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
                  );
                }

                return (
                  <div className="space-y-3 pt-1">
                    {/* Faculty Profile Summary */}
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

                    {/* Conducted Courses Grid */}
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

                      {/* Prompt to click a course if none selected yet */}
                      {!courseVideoCode && teacherCoursesList.length > 0 && (
                        <div className="mt-2.5 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2">
                          <span className="font-bold">👆 Please click a course above</span>
                          <span>to view or assign its YouTube video lecture URL.</span>
                        </div>
                      )}

                      {/* Or Pick another course from University Catalog (Searchable custom selector) */}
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

                    {/* Step 3: YouTube Video URL Input for Selected Course */}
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
                );
              })()}

              {/* Actions */}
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
      )}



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

      {/* ========================================================================= */}
      {/* MODAL: ADD / EDIT DEPARTMENT (FULL CRUD & CASCADING)                      */}
      {/* ========================================================================= */}
      {showDeptManageModal && (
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
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: PROVISION USER / STAFF ACCOUNT                                   */}
      {/* ========================================================================= */}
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
                    <option value="ROLE_ADMIN">Administrator (Materials & Academic Operations)</option>
                    <option value="ROLE_MANAGER">Course Manager (Materials & Offerings)</option>
                    <option value="ROLE_SUPER_ADMIN">Super Administrator (Full System & Access)</option>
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
                <button
                  type="button"
                  onClick={closeStaffModal}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStaff}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/25 disabled:opacity-50 transition-all"
                >
                  {savingStaff
                    ? "Registering..."
                    : isSuperAdmin
                    ? "Authorize Account"
                    : "Register Student"}
                </button>
              </div>
            </form>
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 4B: EDIT USER / STAFF ACCOUNT                                      */}
      {/* ========================================================================= */}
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
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Update account credentials & security access
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowEditStaffModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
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
                    <option value="ROLE_ADMIN">Administrator (Materials & Academic Operations)</option>
                    <option value="ROLE_MANAGER">Course Manager (Materials & Offerings)</option>
                    <option value="ROLE_SUPER_ADMIN">Super Administrator (Full System & Access)</option>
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
                <button
                  type="button"
                  onClick={() => setShowEditStaffModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingStaff}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/25 disabled:opacity-50 transition-all"
                >
                  {updatingStaff ? "Saving Changes..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4C: GIFT COURSE ACCESS TO STUDENT (SUPER ADMIN ONLY)                */}
      {/* ========================================================================= */}
      {showGiftCourseModal && giftTargetStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 scrollbar-none">
            {/* Header */}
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
              <button
                onClick={() => setShowGiftCourseModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student Info Card */}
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

            {/* Policy Note */}
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
              <strong className="font-extrabold">Single-Faculty Gift Mode:</strong> Each gift unlocks <strong>1 Course + 1 Specific Faculty</strong> so other sections remain protected. Subscriptions &amp; contribution rewards continue to unlock full courses.
            </div>

            {/* Gift Form */}
            <form onSubmit={handleGiftCourseSubmit} className="space-y-4 text-xs">
              {/* Course Selector (1 Course at a time) */}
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

              {/* Faculty Selector Under Course (1 Faculty required for gift) */}
              {giftCourseCode && (() => {
                const selectedCourseObj = courses.find(
                  (c: any) => c.code?.toLowerCase() === giftCourseCode.toLowerCase()
                );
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
                              <span className={`text-[9px] px-1.5 py-0.2 rounded-full ${
                                isSelected ? "bg-slate-950/20 text-slate-950" : "bg-blue-500/15 text-blue-500"
                              }`}>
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

              {/* Validity Duration */}
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">
                  Gift Access Validity Period *
                </label>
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

              {/* Optional Administrative Note */}
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 mb-1.5 block">
                  Admin Note / Award Reason (Optional)
                </label>
                <input
                  type="text"
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  placeholder="e.g. Merit Award, Special Grant, Hackathon Winner, Class Rep"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGiftCourseModal(false)}
                  className="px-4 py-2.5 rounded-xl font-bold text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={giftingCourse || !giftCourseCode}
                  className="px-5 py-2.5 rounded-xl font-bold text-xs bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/25 disabled:opacity-50 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Gift className="w-4 h-4" />
                  <span>
                    {giftingCourse
                      ? "Gifting Access..."
                      : giftTeacherId
                      ? "Confirm & Gift Faculty Access 🎁"
                      : "Confirm & Gift Full Course Access 🎁"}
                  </span>
                </button>
              </div>
            </form>

            {/* Currently Unlocked Courses by Student */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-500" />
                  <span>Currently Unlocked Courses ({studentUnlockedCourses.length})</span>
                </h4>
                {loadingStudentUnlocks && (
                  <span className="text-[11px] text-slate-400 animate-pulse">Loading...</span>
                )}
              </div>

              {studentUnlockedCourses.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {studentUnlockedCourses.map((uc: any) => (
                    <div
                      key={uc.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                            {uc.courseCode}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
                            {uc.courseTitle}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded font-bold uppercase bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {uc.source}
                          </span>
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
                            {uc.expiresAt
                              ? `Valid until: ${new Date(uc.expiresAt).toLocaleDateString()}`
                              : "Permanent Lifetime"}
                          </span>
                        </div>
                      </div>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRevokeUnlockedCourse(uc)}
                          disabled={revokingUnlockKey === (uc.id || uc.courseId)}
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

      {/* ========================================================================= */}
      {/* MODAL 4D: STUDENT WALLET & CREDIT LEDGER (READ-ONLY AUDIT VIEW)            */}
      {/* ========================================================================= */}
      {showStudentWalletModal && selectedWalletStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-2xl space-y-6 scrollbar-none">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0 shadow-sm">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-base text-slate-900 dark:text-white">
                      Student Credit & Wallet Ledger
                    </h3>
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
                
                {/* KPI Overview Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {/* Active Balance */}
                  <div className="p-4 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-amber-600 dark:text-amber-400 block">
                      Active Balance
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-amber-600 dark:text-amber-300 font-mono">
                        {formatCompactCredits(studentWalletData.balance)}
                      </span>
                      <span className="text-xs font-bold text-amber-500/80">Credits</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-mono">
                      Exact: {Number(studentWalletData.balance || 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Unlockable Courses */}
                  <div className="p-4 rounded-2xl bg-blue-500/5 dark:bg-blue-500/10 border border-blue-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-blue-600 dark:text-blue-400 block">
                      Can Unlock
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-blue-600 dark:text-blue-300 font-mono">
                        {studentWalletData.unlockableCourses || 0}
                      </span>
                      <span className="text-xs font-bold text-blue-500/80">Courses</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                      @ 10 Credits / course
                    </span>
                  </div>

                  {/* Lifetime Earned */}
                  <div className="p-4 rounded-2xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-600 dark:text-emerald-400 block">
                      Total Earned
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-emerald-600 dark:text-emerald-300 font-mono">
                        +{formatCompactCredits(studentWalletData.totalEarnedCredits || 0)}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block font-mono">
                      From contributions
                    </span>
                  </div>

                  {/* Unlocked via Credits */}
                  <div className="p-4 rounded-2xl bg-purple-500/5 dark:bg-purple-500/10 border border-purple-500/20 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-purple-600 dark:text-purple-400 block">
                      Unlocked
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl font-black text-purple-600 dark:text-purple-300 font-mono">
                        {studentWalletData.coursesUnlockedWithCredits || 0}
                      </span>
                      <span className="text-xs font-bold text-purple-500/80">Spent</span>
                    </div>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block">
                      Via credit wallet
                    </span>
                  </div>
                </div>

                {/* Expiry Warning Box if any batch is expiring */}
                {studentWalletData.nextExpiringAt && studentWalletData.nextExpiringAmount > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <div>
                        <span className="font-bold text-amber-700 dark:text-amber-300">
                          Earliest Expiring Batch:
                        </span>{" "}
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

                {/* Transaction Ledger Table */}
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
                            <div
                              key={tx.id}
                              className="p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-center justify-between gap-3"
                            >
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                                      isEarned
                                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                                    }`}
                                  >
                                    {tx.type || (isEarned ? "EARNED" : "SPENT")}
                                  </span>
                                  <span className="font-medium text-slate-800 dark:text-slate-200 text-xs truncate">
                                    {tx.description || "Credit transaction"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 text-[10px] text-slate-400 font-mono">
                                  <span>{new Date(tx.createdAt).toLocaleString()}</span>
                                  {tx.expiresAt && (
                                    <span>Expires: {new Date(tx.expiresAt).toLocaleDateString()}</span>
                                  )}
                                  {tx.remainingAmount !== undefined && isEarned && (
                                    <span className="text-slate-500">
                                      Remaining unspent: {tx.remainingAmount}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <span
                                  className={`text-sm font-black font-mono ${
                                    isEarned
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-rose-600 dark:text-rose-400"
                                  }`}
                                >
                                  {isEarned ? `+${tx.amount}` : tx.amount}
                                </span>
                                <span className="block text-[10px] text-slate-400">Credits</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No credit transactions recorded yet for this student.
                      </div>
                    )}
                  </div>
                </div>

                {/* Read-Only Notice Footer */}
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
                          min={noticeStartsAt || new Date().toISOString().slice(0, 16)}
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
      {showCampaignModal && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-4xl bg-white dark:bg-[#0d1527] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-500 to-rose-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20">
                  <Flame className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{language === "bn" ? "ফ্ল্যাশ ডিসকাউন্ট ও স্পেশাল ক্যাম্পেইন" : "Flash Discount & Pricing Campaigns"}</span>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      ADMIN
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === "bn"
                      ? "নির্দিষ্ট মেয়াদের জন্য বিশেষ ছাড় নির্ধারণ করুন। মেয়াদ শেষ হলে স্বয়ংক্রিয়ভাবে বেস প্রাইসে ফিরে যাবে।"
                      : "Set time-limited flash discounts. Pricing automatically rolls back to standard base prices upon expiry."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCampaignModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body: Scrollable */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {/* Form Section */}
              <form onSubmit={handleSaveCampaign} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>
                      {editingCampaignId
                        ? (language === "bn" ? "ক্যাম্পেইন এডিট করুন" : "Edit Campaign")
                        : (language === "bn" ? "নতুন ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন তৈরি করুন" : "Create New Flash Discount Campaign")}
                    </span>
                  </h4>
                  {editingCampaignId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCampaignId(null);
                        setCampaignName("");
                        setCampaignBadgeText("");
                        setCampaignSem1Price("");
                        setCampaignSem2Price("");
                        setCampaignYear1Price("");
                        setCampaignStartsAt("");
                        setCampaignExpiresAt("");
                        setCampaignDescription("");
                        setCampaignActive(true);
                      }}
                      className="text-[11px] font-bold text-blue-500 hover:underline cursor-pointer"
                    >
                      {language === "bn" ? "+ নতুন ক্যাম্পেইনে যান" : "+ Switch to New Campaign"}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Campaign Name */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "ক্যাম্পেইন টাইটেল *" : "Campaign Title *"}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={language === "bn" ? "যেমন: রমাদান স্পেশাল মেগা ডিসকাউন্ট" : "e.g. Ramadan Special Discount"}
                      value={campaignName}
                      onChange={(e) => setCampaignName(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  {/* Badge Text */}
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "কার্ড ও ব্যানারের ব্যাজ টেক্সট" : "Header / Card Badge Text"}
                    </label>
                    <input
                      type="text"
                      placeholder={language === "bn" ? "যেমন: 🔥 সীমিত সময়ের বিশেষ ছাড়" : "e.g. 🔥 Limited Time Flash Offer"}
                      value={campaignBadgeText}
                      onChange={(e) => setCampaignBadgeText(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                {/* Campaign Story & Notes */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-blue-500" />
                      <span>{language === "bn" ? "ক্যাম্পেইন স্টোরি ও ইন্টারনাল নোটস (ঐচ্ছিক)" : "Campaign Story & Description Notes (Optional)"}</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {language === "bn" ? "স্টোরি হিস্ট্রি কার্ড ও প্রাইসিং পেজে প্রদর্শিত হবে" : "Visible in Story Tracker & Pricing Page"}
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={500}
                    placeholder={
                      language === "bn"
                        ? "যেমন: সেমিস্টার ফাইনাল উপলক্ষ্যে সকল কোর্সের আনলকে আকর্ষণীয় ছাড়। কি কারণে বা কার অনুরোধে ক্যাম্পেইন চালু হয়েছিল তার নোট লিখে রাখুন..."
                        : "e.g. Special semester final flash discount notes. Add campaign background, why it was launched, or custom promotional messages..."
                    }
                    value={campaignDescription}
                    onChange={(e) => setCampaignDescription(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none leading-relaxed"
                  />
                </div>

                {/* 3 Tier Discount Prices */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {language === "bn" ? "ক্যাম্পেইনের নির্ধারিত ছাড় মূল্য (৳ টাকা)" : "Campaign Discount Prices (৳ Taka)"}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "১-সেমিস্টার প্ল্যান" : "1-Semester Plan"}</span>
                        <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳৯৯" : "Base: ৳99"}</span>
                      </div>
                      <input
                        type="number"
                        min="1"
                        placeholder={language === "bn" ? "যেমন: ৭৯ (অথবা ৯৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 79 (or blank for 99)"}
                        value={campaignSem1Price}
                        onChange={(e) => setCampaignSem1Price(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "২-সেমিস্টার প্ল্যান" : "2-Semesters Plan"}</span>
                        <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳১৪৯" : "Base: ৳149"}</span>
                      </div>
                      <input
                        type="number"
                        min="1"
                        placeholder={language === "bn" ? "যেমন: ১১৯ (অথবা ১৪৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 119 (or blank for 149)"}
                        value={campaignSem2Price}
                        onChange={(e) => setCampaignSem2Price(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "১-বছর অ্যানুয়াল পাস" : "1-Year Annual Pass"}</span>
                        <span className="text-slate-400 line-through">{language === "bn" ? "বেস: ৳৪৯৯" : "Base: ৳499"}</span>
                      </div>
                      <input
                        type="number"
                        min="1"
                        placeholder={language === "bn" ? "যেমন: ৩৯৯ (অথবা ৪৯৯ এর জন্য ফাঁকা রাখুন)" : "e.g. 399 (or blank for 499)"}
                        value={campaignYear1Price}
                        onChange={(e) => setCampaignYear1Price(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full text-xs p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Expiry and Start Date Schedule */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span>{language === "bn" ? "অটো-এক্সপায়ারি তারিখ ও সময় *" : "Auto-Expiry Date & Time *"}</span>
                      <span className="text-[10px] text-amber-500 font-semibold">
                        {language === "bn" ? "মেয়াদ শেষে স্বয়ংক্রিয়ভাবে বন্ধ হবে" : "Auto reverts upon arrival"}
                      </span>
                    </label>
                    <input
                      type="datetime-local"
                      value={campaignExpiresAt}
                      onChange={(e) => setCampaignExpiresAt(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "ক্যাম্পেইন শুরুর সময় (ঐচ্ছিক)" : "Campaign Start Time (Optional)"}
                    </label>
                    <input
                      type="datetime-local"
                      value={campaignStartsAt}
                      onChange={(e) => setCampaignStartsAt(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                    />
                  </div>
                </div>

                {/* Status Toggle & Submit */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={campaignActive}
                      onChange={(e) => setCampaignActive(e.target.checked)}
                      className="w-4 h-4 rounded text-amber-500 focus:ring-amber-500"
                    />
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "ক্যাম্পেইন অবিলম্বে সক্রিয় রাখুন" : "Set Campaign Active"}
                    </span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingCampaign}
                      className="px-5 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-500 to-rose-600 hover:opacity-90 text-white shadow-md shadow-amber-500/20 flex items-center gap-2 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      {savingCampaign && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>
                        {editingCampaignId
                          ? (language === "bn" ? "পরিবর্তন সংরক্ষণ করুন" : "Update Campaign")
                          : (language === "bn" ? "ক্যাম্পেইন চালু করুন" : "Save & Activate Campaign")}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Campaign History & Active Campaigns List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-blue-500" />
                    <span>{language === "bn" ? "ক্যাম্পেইন হিস্ট্রি ও অ্যাক্টিভ অফার ট্র্যাকার" : "Campaign History & Active Offer Tracker"}</span>
                  </h4>
                  <button
                    type="button"
                    onClick={loadPricingCampaigns}
                    disabled={loadingCampaigns}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                    title={language === "bn" ? "রিফ্রেশ করুন" : "Refresh"}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingCampaigns ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {pricingCampaigns.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                    {language === "bn"
                      ? "এখনো কোনো ফ্ল্যাশ ডিসকাউন্ট ক্যাম্পেইন সেট করা হয়নি। উপরে ফর্ম পূরণ করে নতুন অফার শুরু করুন!"
                      : "No flash discount campaigns configured yet. Create one above to launch a limited-time offer!"}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pricingCampaigns.map((camp: any) => {
                      const isExpired = camp.expiresAt && new Date(camp.expiresAt).getTime() <= Date.now();
                      const isLive = camp.active && !isExpired && (!camp.startsAt || new Date(camp.startsAt).getTime() <= Date.now());

                      return (
                        <div
                          key={camp.id}
                          className={`p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                            isLive
                              ? "bg-amber-500/5 border-amber-500/30 dark:bg-amber-500/10"
                              : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 opacity-80"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-slate-900 dark:text-white">
                                {camp.name}
                              </span>
                              {isLive ? (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                  {language === "bn" ? "লাইভ চলছে" : "LIVE NOW"}
                                </span>
                              ) : isExpired ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                                  {language === "bn" ? "মেয়াদোত্তীর্ণ (স্বয়ংক্রিয় রিভার্ট)" : "EXPIRED (Auto-Reverted)"}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/40 text-amber-600">
                                  {language === "bn" ? "পজ করা" : "PAUSED"}
                                </span>
                              )}
                              {camp.badgeText && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400">
                                  {camp.badgeText}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                              <span>{language === "bn" ? "১-সেম:" : "1-Sem:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.semester1Price || 99}</strong></span>
                              <span>•</span>
                              <span>{language === "bn" ? "২-সেম:" : "2-Sem:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.semester2Price || 149}</strong></span>
                              <span>•</span>
                              <span>{language === "bn" ? "১-বছর:" : "1-Year:"} <strong className="text-slate-800 dark:text-slate-200">৳{camp.year1Price || 499}</strong></span>
                              {camp.expiresAt && (
                                <>
                                  <span>•</span>
                                  <span className="flex items-center gap-1 text-slate-400">
                                    <Clock className="w-3 h-3" />
                                    <span>{language === "bn" ? "মেয়াদ শেষ:" : "Expires:"} {new Date(camp.expiresAt).toLocaleString(language === "bn" ? "bn-BD" : "en-GB", { dateStyle: "short", timeStyle: "short" })}</span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleCampaign(camp)}
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border transition-colors cursor-pointer ${
                                camp.active
                                  ? "border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500/20"
                                  : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100"
                              }`}
                            >
                              {camp.active ? (language === "bn" ? "পজ করুন" : "Pause") : (language === "bn" ? "চালু করুন" : "Activate")}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditCampaignModal(camp)}
                              className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                              title={language === "bn" ? "ক্যাম্পেইন এডিট করুন" : "Edit Campaign"}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCampaign(camp)}
                              className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                              title={language === "bn" ? "ক্যাম্পেইন মুছুন" : "Delete Campaign"}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end bg-slate-50/50 dark:bg-slate-900/50 shrink-0">
              <button
                type="button"
                onClick={() => setShowCampaignModal(false)}
                className="px-4 py-2 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                {language === "bn" ? "বন্ধ করুন" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Enterprise Delete Confirmation Modal */}
      {/* EDIT & APPROVE CONTRIBUTION MODAL */}
      {editingContribution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-base text-slate-900 dark:text-white">
                    Edit & Review Material Before Approval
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

            {/* Uploaded File Visual Inspection Card */}
            {editingContribution.uploadedResource?.fileUrl && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-blue-500" />
                    <span>Uploaded Academic File:</span>
                  </span>
                  <div className="flex items-center gap-2">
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
                      <span>View & Fix Document</span>
                    </button>
                  </div>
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
                      <span>Click to view & zoom image</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSaveAndApproveContribution} className="space-y-4">
              {/* Material Title */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "ম্যাটেরিয়াল শিরোনাম (পরিচ্ছন্ন টাইটেল)" : "Material Title"} <span className="text-red-500">*</span>
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    {contribEditTitle.length}/80
                  </span>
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

              {/* Academic Department, Course & Faculty Initial (3 Columns) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Academic Department */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={contribEditDept}
                    onChange={(e) => setContribEditDept(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="CSE">CSE (Computer Science & Engineering)</option>
                    <option value="EEE">EEE (Electrical & Electronic Engineering)</option>
                    <option value="ARCH">ARCH (Architecture)</option>
                    <option value="TEX">TEX (Textile Engineering)</option>
                    <option value="PHR">PHR (Pharmacy)</option>
                    <option value="BBA">BBA (Business Administration)</option>
                    <option value="LAW">LAW (Law & Justice)</option>
                    <option value="ENG">ENG (English)</option>
                    <option value="BNG">BNG (Bangla)</option>
                    <option value="ECO">ECO (Economics)</option>
                    <option value="ICT">ICT (Information & Communication Tech)</option>
                  </select>
                </div>

                {/* Course Code */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Course Code <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={contribEditCourseCode}
                    onChange={(e) => setContribEditCourseCode(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    {courses.map((co: any) => (
                      <option key={co.id || co.code} value={co.code}>
                        {co.code} - {co.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Faculty / Teacher Initial */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Course Faculty <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={contribEditTeacherId}
                    onChange={(e) => setContribEditTeacherId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white text-xs font-semibold focus:outline-none focus:border-blue-500"
                  >
                    <option value="0">Central Exam (All)</option>
                    {teachers.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        [{t.initial || "FA"}] {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Resource Type & Semester (2 Columns) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Resource Type */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Resource Type <span className="text-red-500">*</span>
                  </label>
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

                {/* Semester */}
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Semester (e.g. Fall 2026) <span className="text-red-500">*</span>
                  </label>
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

              <DuplicateWarningBanner
                checking={contribEditDupCheck.checkingDuplicate}
                duplicateInfo={contribEditDupCheck.duplicateInfo}
                language={language}
              />

              {/* Admin Feedback Message */}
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

              {/* Reward Courses / Credits Reminder */}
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

              {/* Modal Action Buttons */}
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
                      <span>Saving & Publishing...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save, Publish & Unlock 2</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REJECT CONTRIBUTION MODAL WITH AI ASSIST & MANUAL NOTE */}
      {rejectingContribution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-rose-500/30 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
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

            {/* Submission Quick Summary Card */}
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

            {/* Rejection Note / Feedback Field with AI Suggest */}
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
                  title={language === "bn" ? "AI কারণ জেনারেট করতে ক্লিক করুন। ভিন্ন কারণ পেতে পুনরায় ক্লিক করুন!" : "Click to generate AI rejection note. Click again for different reasons!"}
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
                          ? (language === "bn" ? "✨ AI কারণ পরিবর্তন" : "✨ Change AI Reason")
                          : (language === "bn" ? "✨ AI সাজেস্টেড কারণ" : "✨ AI Suggest Reason")}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {/* AI Vision Observation Inspection Banner */}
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
                        <span>
                          {language === "bn"
                            ? "AI অডিট পর্যবেক্ষণ: মেটেরিয়ালে অসংগতি বা মানের ত্রুটি"
                            : "AI Quality Audit: Document Discrepancy / Quality Issue"}
                        </span>
                      </>
                    ) : rejectAiObservation.category === "DUPLICATE_ARCHIVE" ? (
                      <>
                        <Info className="w-4 h-4 text-amber-500" />
                        <span>
                          {language === "bn"
                            ? "AI অডিট পর্যবেক্ষণ: মেটেরিয়ালটি আর্কাইভে ইতোমধ্যে বিদ্যমান"
                            : "AI Audit Observation: Material Already Exists in Archive"}
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-sky-500" />
                        <span>
                          {language === "bn"
                            ? "AI রিভিউ অ্যাসিস্ট: রিজেকশন কারণ ও মতামত প্রস্তাবিত"
                            : "AI Review Assist: Suggested Rejection Feedback"}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90 font-normal">
                    {rejectAiObservation.analysisFindings}
                  </p>
                  <p className="text-[10px] text-sky-600 dark:text-sky-400 font-medium italic pt-0.5">
                    {language === "bn"
                      ? "💡 অন্য কোনো কারণ প্রয়োজন হলে উপরের 'AI কারণ পরিবর্তন' বাটনে ক্লিক করে ভিন্ন অপশন বাছাই করুন।"
                      : "💡 Click 'Change AI Reason' above to cycle through different rejection reasons (scan clarity, missing pages, or tag mismatch)."}
                  </p>
                </div>
              )}

              <textarea
                rows={4}
                value={rejectFeedback}
                onChange={(e) => setRejectFeedback(e.target.value)}
                placeholder={
                  language === "bn"
                    ? "প্রত্যাখ্যানের সুনির্দিষ্ট কারণ লিখুন অথবা উপরের 'AI সাজেস্টেড কারণ' বাটনে ক্লিক করুন। এটি শিক্ষার্থীর নোটিফিকেশন বারে দেখানো হবে..."
                    : "Write specific rejection reason or click 'AI Suggest Reason' above. This note will be shown to the student in their notification bell icon..."
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500 leading-relaxed font-medium"
              />

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                💡 <span className="font-semibold">{language === "bn" ? "নোট:" : "Note:"}</span>{" "}
                {language === "bn"
                  ? "এই নোটটি সরাসরি শিক্ষার্থীর নোটিফিকেশন বারে চলে যাবে যেন সে বুঝতে পারে কেন রিজেক্ট হয়েছে এবং সঠিক ফাইল পুনরায় জমা দিতে পারে। আপনি চাইলে AI সাজেস্ট নিয়ে ইচ্ছামতো এডিটও করতে পারেন।"
                  : "This message will be sent directly to the student's notification tray so they understand why the submission was declined and how to re-submit correctly. You can edit this AI-generated note anytime."}
              </p>
            </div>

            {/* Action Buttons */}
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
                disabled={Boolean(processingQueueKey)}
                className="px-5 py-2.5 rounded-xl font-black text-xs text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 shadow-md shadow-rose-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {processingQueueKey === `contribution-${rejectingContribution.id}` ? (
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

      {/* REJECT SUBSCRIPTION PAYMENT MODAL WITH AI ASSIST & MANUAL NOTE */}
      {rejectingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0d1527] border border-rose-500/30 p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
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

            {/* Payment Quick Summary Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-bold uppercase">
                  {rejectingPayment.method || "bKash"}
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  BDT {Math.round(rejectingPayment.amount || 0)} • {rejectingPayment.planType || "Subscription Plan"}
                </span>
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

            {/* Rejection Note Field with AI Suggest Button */}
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
                  title={language === "bn" ? "AI কারণ জেনারেট করতে ক্লিক করুন। ভিন্ন কারণ পেতে পুনরায় ক্লিক করুন!" : "Click to generate AI rejection note. Click again for different reasons!"}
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
                          ? (language === "bn" ? "✨ AI কারণ পরিবর্তন" : "✨ Change AI Reason")
                          : (language === "bn" ? "✨ AI সাজেস্টেড কারণ" : "✨ AI Suggest Reason")}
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
                    ? "পেমেন্ট বাতিলের সুনির্দিষ্ট কারণ লিখুন অথবা উপরের 'AI সাজেস্টেড কারণ' বাটনে ক্লিক করুন। এটি শিক্ষার্থীর ইমেইল ও নোটিফিকেশনে পাঠানো হবে..."
                    : "Write specific reason why payment could not be verified, or click 'AI Suggest Reason' above. This note will be sent in email and notification to the student..."
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-rose-500 leading-relaxed font-medium"
              />

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                💡 <span className="font-semibold">{language === "bn" ? "নোট:" : "Note:"}</span>{" "}
                {language === "bn"
                  ? "এই কারণটি শিক্ষার্থীর কাছে অফিসিয়াল ইমেইল এবং ইন-অ্যাপ নোটিফিকেশনে পাঠানো হবে, যাতে সে TrxID বা প্রেরক নম্বর যাচাই করে সঠিক তথ্যসহ পুনরায় পেমেন্ট সাবমিট করতে পারে।"
                  : "This note will be dispatched via official email and notification directly to the student so they understand why verification failed and can correct their TrxID or phone number."}
              </p>
            </div>

            {/* Action Buttons */}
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
                disabled={Boolean(processingQueueKey)}
                className="px-5 py-2.5 rounded-xl font-black text-xs text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 shadow-md shadow-rose-600/25 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {processingQueueKey === `payment-${rejectingPayment.id}` ? (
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
            setDeleteConfirmModal((prev) => ({ ...prev, isOpen: false }));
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

      {/* Admin Image Lightbox Modal with Zoom & Rotate Controls */}
      {adminPreviewImage && (
        <div
          className="fixed inset-0 z-[99999] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => { setAdminPreviewImage(null); setImageZoom(1); setImageRotate(0); }}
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
                onClick={() => { setImageZoom(1); setImageRotate(0); }}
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
                onClick={() => { setAdminPreviewImage(null); setImageZoom(1); setImageRotate(0); }}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Enterprise Delete Success Notification Popup */}
      <DeleteSuccessModal
        isOpen={deleteSuccessModal.isOpen}
        onClose={() => setDeleteSuccessModal((prev) => ({ ...prev, isOpen: false }))}
        title={deleteSuccessModal.title}
        itemName={deleteSuccessModal.itemName}
        message={deleteSuccessModal.message}
      />

      {/* Interactive Material PDF & Document Viewer Modal */}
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

      {/* Super Admin Password Confirmation Modal for Clearing Activity Logs */}
      {showClearLogsModal && isSuperAdmin && user?.role === "ROLE_SUPER_ADMIN" && activeTab === "activityLogs" && (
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
                    <span className="font-mono">{user?.email}</span>.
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
                    {showClearLogsPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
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

      {/* Super Admin Subscription Payment Approval Confirmation Modal */}
      <PaymentApproveModal
        isOpen={Boolean(paymentToApprove)}
        payment={paymentToApprove}
        onClose={() => setPaymentToApprove(null)}
        onConfirm={handleConfirmPaymentApprove}
        isLoading={isApprovingPaymentModal}
      />
    </div>
  );
}
