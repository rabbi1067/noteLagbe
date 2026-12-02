"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken, removeToken, warmupBackend, clearClientApiCache } from "@/lib/api";
import { subscribeToSync, SyncPayload } from "@/lib/sync";
import { toast } from "sonner";
import AccountBlockedModal, { AccountBlockedNotice } from "@/components/AccountBlockedModal";
import { getActiveLanguage } from "@/context/LanguageContext";

export interface UnlockedCourseDetail {
  id?: number;
  courseId: number;
  courseCode: string;
  courseTitle: string;
  department: string;
  teacherId?: number | null;
  teacherName?: string | null;
  teacherInitial?: string | null;
  source: string;
  unlockedAt: string;
  expiresAt?: string;
  remainingDays: number;
  remainingHours: number;
  isExpired: boolean;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  studentId?: string;
  phone?: string;
  address?: string;
  role: "ROLE_STUDENT" | "ROLE_ADMIN" | "ROLE_MANAGER" | "ROLE_SUPER_ADMIN";
  avatarUrl?: string;
  hasActiveSubscription: boolean;
  subscriptionPaused?: boolean;
  planName?: string;
  maxCoursesAllowed: number;
  usedCoursesCount: number;
  remainingCoursesCount: number;
  unlimited: boolean;
  subscriptionExpiresAt?: string;
  unlockedCourseCodes: string[];
  unlockedCourseDetails?: UnlockedCourseDetail[];
  activeAccessRemainingDays?: number;
  activeAccessRemainingHours?: number;
  activeAccessExpiresAt?: string;
  activeAccessSource?: string;
  chatBlocked?: boolean;
  creditBalance?: number;
  chatLastReadMessageId?: number;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  isStudent: boolean;
  login: (email: string, pass: string) => Promise<void>;
  loginWithGoogle: (idToken: string, email?: string, name?: string) => Promise<void>;
  register: (name: string, email: string, pass: string, studentId?: string, phone?: string) => Promise<void>;
  logout: (showToast?: boolean) => void;
  refreshProfile: () => Promise<void>;
  updateChatLastRead: (lastReadId: number) => void;
  hasUnlocked: (courseCode: string) => boolean;
  hasUnlockedForTeacher: (courseCode: string, teacherId?: number | null) => boolean;
  showAuthModal: boolean;
  setShowAuthModal: (show: boolean) => void;
  showSpotlight: boolean;
  setShowSpotlight: (show: boolean) => void;
  blockedNotice: AccountBlockedNotice | null;
  dismissBlockedNotice: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [token, setTokenState] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showSpotlight, setShowSpotlight] = useState<boolean>(false);
  const [blockedNotice, setBlockedNotice] = useState<AccountBlockedNotice | null>(null);
  const userRef = useRef<UserProfile | null>(null);
  const lastProfileCheckRef = useRef<number>(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Keyboard shortcut Ctrl+K / Cmd+K for Spotlight search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowSpotlight((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const clearLocalSession = useCallback(() => {
    removeToken();
    clearClientApiCache();
    try {
      localStorage.removeItem("notelagbe_user");
    } catch {}
    lastProfileCheckRef.current = 0;
    userRef.current = null;
    setTokenState(null);
    setUser(null);
    setShowAuthModal(false);
    setShowSpotlight(false);
  }, []);

  const forceBlockedLogout = useCallback(
    (
      reason: "auto_logout" | "login_denied",
      message?: string,
      email?: string
    ) => {
      const targetEmail = email || userRef.current?.email;
      if (reason === "auto_logout") {
        clearLocalSession();
        setShowAuthModal(false);
        if (typeof window !== "undefined") {
          if (window.location.pathname.startsWith("/admin") || window.location.pathname.startsWith("/dashboard")) {
            window.location.replace("/");
            return;
          }
        }
        router.push("/");
      }
      setBlockedNotice({
        reason,
        message,
        email: targetEmail,
      });
    },
    [clearLocalSession, router]
  );

  const getHighestKnownChatRead = useCallback((userId: number, serverVal?: number): number | undefined => {
    const currentVal =
      userRef.current?.id === userId ? userRef.current.chatLastReadMessageId : undefined;
    let localVal: number | undefined;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`notelagbe_chat_read_${userId}`);
        if (raw !== null) {
          const parsed = Number(raw);
          if (Number.isFinite(parsed) && parsed > 0) {
            localVal = parsed;
          }
        }
      } catch {}
    }
    const candidates = [serverVal, currentVal, localVal].filter(
      (v): v is number => typeof v === "number" && Number.isFinite(v)
    );
    if (candidates.length === 0) return undefined;
    return Math.max(...candidates);
  }, []);

  const updateChatLastRead = useCallback((lastReadId: number) => {
    if (!Number.isFinite(lastReadId) || lastReadId <= 0) return;
    setUser((prev) => {
      if (!prev) return prev;
      const currentRead = prev.chatLastReadMessageId ?? 0;
      if (lastReadId <= currentRead) return prev;
      const updated: UserProfile = { ...prev, chatLastReadMessageId: lastReadId };
      userRef.current = updated;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("notelagbe_user", JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
  }, []);

  const hydrateProfileData = useCallback((profile: UserProfile) => {
    const mergedChatRead = getHighestKnownChatRead(profile.id, profile.chatLastReadMessageId);
    const mergedProfile: UserProfile =
      typeof mergedChatRead === "number"
        ? { ...profile, chatLastReadMessageId: mergedChatRead }
        : profile;
    setUser(mergedProfile);
    userRef.current = mergedProfile;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("notelagbe_user", JSON.stringify(mergedProfile));
        if (typeof mergedChatRead === "number" && mergedChatRead > 0) {
          localStorage.setItem(`notelagbe_chat_read_${profile.id}`, String(mergedChatRead));
        }
      } catch {}
    }
  }, [getHighestKnownChatRead]);

  const handleProfileError = useCallback((err: any) => {
    if (err?.code === "ACCOUNT_BLOCKED" || err?.blocked) {
      forceBlockedLogout("auto_logout", err?.message, userRef.current?.email);
      return;
    }
    const msg = err?.message || "";
    if (
      err?.status === 401 ||
      msg.includes("401") ||
      msg.includes("Unauthorized") ||
      msg.includes("no longer exists")
    ) {
      clearLocalSession();
      if (typeof window !== "undefined") {
        if (window.location.pathname.startsWith("/admin") || window.location.pathname.startsWith("/dashboard")) {
          window.location.replace("/");
          return;
        }
      }
      router.push("/");
    }
  }, [clearLocalSession, forceBlockedLogout, router]);

  const refreshProfile = useCallback(async () => {
    if (!getToken()) return;
    lastProfileCheckRef.current = Date.now();
    try {
      const profile = await api.auth.getMe();
      hydrateProfileData(profile);
    } catch (err: any) {
      handleProfileError(err);
    }
  }, [handleProfileError, hydrateProfileData]);

  useEffect(() => {
    const storedToken = getToken();
    if (storedToken) {
      setTokenState(storedToken);
      lastProfileCheckRef.current = Date.now();
      try {
        const savedUser = localStorage.getItem("notelagbe_user");
        if (savedUser) {
          const parsed = JSON.parse(savedUser);
          if (parsed && parsed.name) {
            setUser(parsed);
            userRef.current = parsed;
          }
        }
      } catch {}
      // Coalesce initial profile hydration with notices, unread count, and campaign into 1 /api/bootstrap call
      api.bootstrap
        .getShell()
        .then((boot) => {
          if (boot?.user) {
            hydrateProfileData(boot.user);
          } else if (getToken()) {
            // If /bootstrap returned user: null while token existed, verify session directly once
            return refreshProfile();
          }
        })
        .catch((err) => handleProfileError(err))
        .finally(() => setIsLoading(false));
    } else {
      // Warm shared shell cache once cleanly on public arrival
      void api.bootstrap.getShell().catch(() => {});
      setIsLoading(false);
    }
  }, [handleProfileError, hydrateProfileData, refreshProfile]);

  const logoutRef = useRef<(showToast?: boolean) => void>(() => {});
  const refreshProfileRef = useRef<() => Promise<void>>(async () => {});

  // -------------------------------------------------------------
  // Enterprise Inactivity Session Expiry & Security Guardian (OWASP)
  // Auto-logs out privileged staff/admin consoles after 25m idle to protect unattended PCs.
  // Student mobile/web sessions stay signed in across tab/screen sleep (7-day JWT validity).
  // -------------------------------------------------------------
  useEffect(() => {
    if (!token || !user?.id) return;

    const isStaff = user.role === "ROLE_ADMIN" || user.role === "ROLE_SUPER_ADMIN" || user.role === "ROLE_MANAGER";
    const IDLE_TIMEOUT_MS = 25 * 60 * 1000;
    const WARNING_THRESHOLD_MS = 2 * 60 * 1000; // 2 minutes before auto-logout

    let lastRecordTime = Date.now();
    let warningToastShown = false;

    // Reset idle timer on any genuine user interaction (throttled to every 2 seconds)
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastRecordTime > 2000) {
        lastRecordTime = now;
        try {
          localStorage.setItem("notelagbe_last_activity", String(now));
        } catch {}
        if (warningToastShown) {
          warningToastShown = false;
          toast.dismiss("inactivity-warn");
        }
      }
    };

    if (isStaff) {
      // Ensure current activity baseline is registered immediately for staff
      try {
        if (!localStorage.getItem("notelagbe_last_activity")) {
          localStorage.setItem("notelagbe_last_activity", String(Date.now()));
        }
      } catch {}
    }

    const events = ["mousedown", "keydown", "scroll", "touchstart", "click"];
    if (isStaff) {
      events.forEach((evt) => window.addEventListener(evt, recordActivity, { passive: true }));
    }

    // Heartbeat check every 10 seconds across all tabs for privileged staff sessions only
    const checkInterval = isStaff
      ? setInterval(() => {
          let storedLast = Date.now();
          try {
            const raw = localStorage.getItem("notelagbe_last_activity");
            if (raw) storedLast = parseInt(raw, 10);
          } catch {}

          const elapsed = Date.now() - storedLast;

          // 1. Session Exceeded Inactivity Limit -> Auto Logout
          if (elapsed >= IDLE_TIMEOUT_MS) {
            if (checkInterval) clearInterval(checkInterval);
            toast.dismiss("inactivity-warn");
            logoutRef.current(false);
            const isBn = getActiveLanguage() === "bn";
            toast.error(
              isBn
                ? "🔒 নিরাপত্তার স্বার্থে ইনঅ্যাক্টিভিটির কারণে স্বয়ংক্রিয়ভাবে লগ-আউট করা হয়েছে। অনুগ্রহ করে আবার লগইন করুন।"
                : "🔒 Security Session Timeout: You were automatically signed out due to inactivity to protect your account. Please log in again.",
              { duration: 8000 }
            );
            return;
          }

          // 2. Approaching Inactivity Limit (Within 2 minutes) -> Show warning alert
          if (elapsed >= IDLE_TIMEOUT_MS - WARNING_THRESHOLD_MS && !warningToastShown) {
            warningToastShown = true;
            const minutesLeft = Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 60000);
            const isBn = getActiveLanguage() === "bn";
            toast.warning(
              isBn
                ? `⚠️ ইনঅ্যাক্টিভিটি সতর্কতা: নিরাপত্তার জন্য আর ${minutesLeft} মিনিটের মধ্যে আপনার সেশন শেষ হবে। লগইন থাকতে কোথাও ক্লিক করুন।`
                : `⚠️ Inactivity Warning: Your session will expire in ${minutesLeft} minute(s) due to inactivity for security. Click anywhere or press a key to stay logged in.`,
              { id: "inactivity-warn", duration: 12000 }
            );
          }
        }, 10000)
      : null;

    // Cross-tab and 401 session-expired listener
    const handleSessionExpired = () => {
      logoutRef.current(false);
      const isBn = getActiveLanguage() === "bn";
      toast.info(isBn ? "সেশন শেষ হয়েছে অথবা অন্য ট্যাব থেকে লগ আউট করা হয়েছে।" : "Session expired or signed out from another tab.");
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "notelagbe_token" && !e.newValue) {
        logoutRef.current(false);
      }
    };

    window.addEventListener("notelagbe:session-expired", handleSessionExpired);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      if (isStaff) {
        events.forEach((evt) => window.removeEventListener(evt, recordActivity));
      }
      if (checkInterval) clearInterval(checkInterval);
      window.removeEventListener("notelagbe:session-expired", handleSessionExpired);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [token, user?.id, user?.role]);

  // Global listener for ACCOUNT_BLOCKED HTTP interceptor events (works both logged-in and during login attempts)
  useEffect(() => {
    const handleAccountBlockedEvent = (e: Event) => {
      const detail = (e as CustomEvent)?.detail || {};
      const reason: "auto_logout" | "login_denied" =
        detail.reason === "auto_logout" || Boolean(userRef.current)
          ? "auto_logout"
          : "login_denied";
      forceBlockedLogout(reason, detail.message, detail.email || userRef.current?.email);
    };

    window.addEventListener("notelagbe:account-blocked", handleAccountBlockedEvent);
    return () => {
      window.removeEventListener("notelagbe:account-blocked", handleAccountBlockedEvent);
    };
  }, [forceBlockedLogout]);

  // Active session heartbeat & tab visibility check (auto-logs out blocked users even when idle or when SSE is buffered)
  useEffect(() => {
    if (!token || !user?.id) return;

    const verifyIfDue = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (!getToken()) return;
      if (Date.now() - lastProfileCheckRef.current < 30000) return;
      void refreshProfileRef.current();
    };

    const heartbeatId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (getToken()) {
        void refreshProfileRef.current();
      }
    }, 60000);

    window.addEventListener("focus", verifyIfDue);
    document.addEventListener("visibilitychange", verifyIfDue);

    return () => {
      clearInterval(heartbeatId);
      window.removeEventListener("focus", verifyIfDue);
      document.removeEventListener("visibilitychange", verifyIfDue);
    };
  }, [token, user?.id]);

  // Universal Live Sync: Automatically keep user profile, subscription, and quota in sync across tabs
  useEffect(() => {
    const handleSync = (payload: SyncPayload) => {
      if (
        payload.entity === "payment" ||
        payload.entity === "waiver" ||
        payload.entity === "subscription" ||
        payload.entity === "contribution" ||
        payload.entity === "course_unlock" ||
        payload.entity === "notification" ||
        payload.entity === "user" ||
        payload.entity === "staff" ||
        payload.entity === "all"
      ) {
        if (getToken()) {
          if (payload.entity === "user" && (payload.action === "blocked" || payload.action === "deleted")) {
            const activeUser = userRef.current;
            if (payload.data && activeUser?.id && String(payload.data) === String(activeUser.id)) {
              if (payload.action === "blocked") {
                forceBlockedLogout(
                  "auto_logout",
                  "An administrator has blocked your account from User Accounts & RBAC. You have been signed out automatically.",
                  activeUser.email
                );
              } else {
                clearLocalSession();
                router.push("/");
                toast.error("Your account has been removed by an administrator.");
              }
              return;
            }
          }
          void refreshProfile();
        }
      }
    };
    return subscribeToSync(handleSync);
  }, [clearLocalSession, forceBlockedLogout, refreshProfile, router]);

  const applySessionFromAuthResponse = useCallback(
    (res: {
      id: number;
      name: string;
      email: string;
      studentId?: string;
      role: UserProfile["role"];
      avatarUrl?: string;
      profile?: UserProfile;
    }) => {
      const baseProfile: UserProfile = res.profile
        ? res.profile
        : {
            id: res.id,
            name: res.name,
            email: res.email,
            studentId: res.studentId,
            role: res.role,
            avatarUrl: res.avatarUrl,
            hasActiveSubscription: false,
            planName: "Free Preview / Expired",
            maxCoursesAllowed: 0,
            usedCoursesCount: 0,
            remainingCoursesCount: 0,
            unlimited: false,
            unlockedCourseCodes: [],
          };
      const mergedChatRead = getHighestKnownChatRead(
        baseProfile.id,
        baseProfile.chatLastReadMessageId
      );
      const nextProfile: UserProfile =
        typeof mergedChatRead === "number"
          ? { ...baseProfile, chatLastReadMessageId: mergedChatRead }
          : baseProfile;
      setUser(nextProfile);
      userRef.current = nextProfile;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("notelagbe_user", JSON.stringify(nextProfile));
          if (typeof mergedChatRead === "number" && mergedChatRead > 0) {
            localStorage.setItem(`notelagbe_chat_read_${nextProfile.id}`, String(mergedChatRead));
          }
        } catch {}
      }
      if (!res.profile) {
        // Hydrate full subscription details asynchronously if backend omitted embedded profile
        void refreshProfile();
      }
    },
    [getHighestKnownChatRead, refreshProfile]
  );

  const login = useCallback(async (email: string, pass: string) => {
    try {
      const res = await api.auth.login({ email, password: pass });
      clearClientApiCache();
      setToken(res.token);
      setTokenState(res.token);
      applySessionFromAuthResponse(res);
      setShowAuthModal(false);
      setBlockedNotice(null);
      const isBn = getActiveLanguage() === "bn";
      toast.success(isBn ? `স্বাগতম, ${res.name}!` : `Welcome back, ${res.name}!`);

      // Mandatory Role-Based Direct Redirection:
      // Admins/Staff MUST always land directly in Admin Console (/admin)
      // Students MUST always land directly in Student Dashboard (/dashboard)
      const isStaff = res.role === "ROLE_ADMIN" || res.role === "ROLE_SUPER_ADMIN" || res.role === "ROLE_MANAGER";
      const targetPath = isStaff ? "/admin" : "/dashboard";
      router.replace(targetPath);
    } catch (err: any) {
      if (err?.code === "ACCOUNT_BLOCKED" || err?.blocked) {
        setBlockedNotice({
          reason: "login_denied",
          message: err?.message,
          email,
        });
      }
      throw err;
    }
  }, [applySessionFromAuthResponse, router]);

  const loginWithGoogle = useCallback(async (idToken: string, email?: string, name?: string) => {
    try {
      const res = await api.auth.googleLogin({ idToken, email, name });
      clearClientApiCache();
      setToken(res.token);
      setTokenState(res.token);
      applySessionFromAuthResponse(res);
      setShowAuthModal(false);
      setBlockedNotice(null);
      const isBn = getActiveLanguage() === "bn";
      toast.success(isBn ? `গুগল দিয়ে সফলভাবে সাইন ইন হয়েছে, ${res.name}!` : `Signed in with Google, welcome ${res.name}!`);

      // Mandatory Role-Based Direct Redirection:
      // Admins/Staff MUST always land directly in Admin Console (/admin)
      // Students MUST always land directly in Student Dashboard (/dashboard)
      const isStaff = res.role === "ROLE_ADMIN" || res.role === "ROLE_SUPER_ADMIN" || res.role === "ROLE_MANAGER";
      const targetPath = isStaff ? "/admin" : "/dashboard";
      router.replace(targetPath);
    } catch (err: any) {
      if (err?.code === "ACCOUNT_BLOCKED" || err?.blocked) {
        setBlockedNotice({
          reason: "login_denied",
          message: err?.message,
          email,
        });
      }
      throw err;
    }
  }, [applySessionFromAuthResponse, router]);

  const register = useCallback(async (name: string, email: string, pass: string, studentId?: string, phone?: string) => {
    const res = await api.auth.register({ name, email, password: pass, studentId, phone });
    setToken(res.token);
    setTokenState(res.token);
    applySessionFromAuthResponse(res);
    setShowAuthModal(false);
    const isBn = getActiveLanguage() === "bn";
    toast.success(isBn ? "স্টুডেন্ট অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে! NoteLagbe-তে স্বাগতম।" : "Student account created successfully! Welcome to NoteLagbe.");
    // Newly registered students go straight to their dashboard
    router.replace("/dashboard");
  }, [applySessionFromAuthResponse, router]);

  const logout = useCallback((showToast: boolean = true) => {
    api.auth.logout().catch(() => {});
    clearLocalSession();
    // Notify Google Identity Services that the user has explicitly logged out
    if (typeof window !== "undefined" && (window as any).google?.accounts?.id) {
      try {
        (window as any).google.accounts.id.disableAutoSelect();
      } catch (e) {
        console.warn("Failed to disable Google auto-select on logout", e);
      }
    }
    if (showToast) {
      const isBn = getActiveLanguage() === "bn";
      toast.info(isBn ? "সফলভাবে সাইন আউট হয়েছেন।" : "Signed out successfully.");
    }
    if (typeof window !== "undefined") {
      if (window.location.pathname.startsWith("/admin") || window.location.pathname.startsWith("/dashboard")) {
        window.location.replace("/");
        return;
      }
    }
    router.push("/");
  }, [clearLocalSession, router]);

  useEffect(() => {
    logoutRef.current = logout;
    refreshProfileRef.current = refreshProfile;
  }, [logout, refreshProfile]);

  const hasUnlocked = (courseCode: string): boolean => {
    if (!user) return false;
    const isStaff = user.role === "ROLE_ADMIN" || user.role === "ROLE_SUPER_ADMIN" || user.role === "ROLE_MANAGER";
    if (isStaff) return true;
    if (user.unlimited) return true;
    return user.unlockedCourseCodes?.some(
      (c) => c.toLowerCase() === courseCode.toLowerCase()
    ) ?? false;
  };

  const hasUnlockedForTeacher = (courseCode: string, teacherId?: number | null): boolean => {
    if (hasUnlocked(courseCode)) return true;
    if (!user || teacherId == null) return false;
    return user.unlockedCourseDetails?.some(
      (d) =>
        !d.isExpired &&
        d.courseCode?.toLowerCase() === courseCode.toLowerCase() &&
        d.teacherId != null &&
        Number(d.teacherId) === Number(teacherId)
    ) ?? false;
  };

  const isStaffUser = user?.role === "ROLE_ADMIN" || user?.role === "ROLE_SUPER_ADMIN" || user?.role === "ROLE_MANAGER";

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user,
        isAdmin: isStaffUser,
        isSuperAdmin: user?.role === "ROLE_SUPER_ADMIN",
        isStudent: user?.role === "ROLE_STUDENT",
        login,
        loginWithGoogle,
        register,
        logout,
        refreshProfile,
        updateChatLastRead,
        hasUnlocked,
        hasUnlockedForTeacher,
        showAuthModal,
        setShowAuthModal,
        showSpotlight,
        setShowSpotlight,
        blockedNotice,
        dismissBlockedNotice: () => setBlockedNotice(null),
      }}
    >
      {children}
      <AccountBlockedModal notice={blockedNotice} onClose={() => setBlockedNotice(null)} />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
