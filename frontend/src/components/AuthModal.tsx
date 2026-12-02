"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage, localizeErrorMessage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { 
  X, 
  Lock, 
  Mail, 
  User, 
  ShieldCheck, 
  Sparkles, 
  Eye, 
  EyeOff, 
  KeyRound, 
  ArrowLeft, 
  Send, 
  CheckCircle2,
  Info,
  Phone,
  GraduationCap,
  Clock,
  RefreshCw,
  Loader2,
  ExternalLink,
  Copy
} from "lucide-react";
import { toast } from "sonner";
import { notifyDataChanged } from "@/lib/sync";
import { api, warmupBackend } from "@/lib/api";
import { detectInAppBrowser, buildAndroidChromeIntentUrl } from "@/lib/inAppBrowser";
import {
  isValidAllowedEmail,
  isValidBdPhone,
  normalizeBdPhone,
  EMAIL_DOMAIN_ERROR,
  EMAIL_DOMAIN_ERROR_BN,
  PHONE_FORMAT_ERROR,
  PHONE_FORMAT_ERROR_BN,
  ALLOWED_EMAIL_HINT,
  ALLOWED_EMAIL_HINT_BN,
} from "@/lib/validation";

export default function AuthModal() {
  const { showAuthModal } = useAuth();
  if (!showAuthModal) return null;
  return <AuthModalContent />;
}

function AuthModalContent() {
  const { setShowAuthModal, login, loginWithGoogle, register } = useAuth();
  const { language } = useLanguage();
  const { isDark } = useTheme();
  const router = useRouter();
  
  // Modes: "signin" | "register" | "forgot"
  const [authMode, setAuthMode] = useState<"signin" | "register" | "forgot">("signin");
  
  // Dedicated Login Form State (completely isolated from registration)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Dedicated Register Form State (isolated to prevent cross-tab field pollution)
  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerStudentId, setRegisterStudentId] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [showGoogleComingSoon, setShowGoogleComingSoon] = useState(false);
  const [inAppInfo, setInAppInfo] = useState(() => detectInAppBrowser());
  const [showInAppGoogleGuide, setShowInAppGoogleGuide] = useState(false);

  const clientId =
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() ||
    "101375932786-12edi62fbs6ia9vi5m40c3ecj7uqtbki.apps.googleusercontent.com";
  const hasGoogleClientId = Boolean(
    clientId && clientId.trim() !== "" && !clientId.includes("placeholder") && clientId.length > 15
  );

  // Forgot password 3-step OTP recovery state
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [resetStep, setResetStep] = useState<"email" | "code" | "password">("email");
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [codeExpiresIn, setCodeExpiresIn] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [authWaitSeconds, setAuthWaitSeconds] = useState(0);
  const [wakingBackend, setWakingBackend] = useState(false);

  const isAnyAuthPending = loading || forgotLoading || otpLoading || resetLoading;
  const visibleWaitSeconds = isAnyAuthPending ? authWaitSeconds : 0;

  useEffect(() => {
    void warmupBackend();
    router.prefetch("/admin");
    router.prefetch("/dashboard");
  }, [router]);

  useEffect(() => {
    if (!isAnyAuthPending) return;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      setAuthWaitSeconds(Math.max(1, Math.floor((Date.now() - startedAt) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [isAnyAuthPending]);

  useEffect(() => {
    const handleBackendWaking = () => setWakingBackend(true);
    window.addEventListener("notelagbe:backend-waking", handleBackendWaking);
    return () => window.removeEventListener("notelagbe:backend-waking", handleBackendWaking);
  }, []);

  useEffect(() => {
    if (authMode !== "forgot" || resetStep !== "code") return;
    if (codeExpiresIn <= 0 && resendCooldown <= 0) return;

    const timer = setInterval(() => {
      setCodeExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [authMode, resetStep, codeExpiresIn > 0, resendCooldown > 0]);

  const isRegister = authMode === "register";
  const isForgot = authMode === "forgot";

  const loginWithGoogleRef = React.useRef(loginWithGoogle);
  useEffect(() => {
    loginWithGoogleRef.current = loginWithGoogle;
  }, [loginWithGoogle]);

  // Load Google Identity Services (GSI) Client SDK cleanly (skip in embedded Messenger/FB WebViews where OAuth popups turn white)
  const loadGsiScript = useCallback(() => {
    if (typeof window === "undefined") return;
    if ((window as any).google?.accounts?.oauth2) {
      setGoogleReady(true);
      return;
    }

    const scriptId = "google-identity-services";
    const onScriptLoaded = () => setGoogleReady(true);
    const existing = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", onScriptLoaded);
      return () => existing.removeEventListener("load", onScriptLoaded);
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", onScriptLoaded);
    script.addEventListener("error", () => {
      script.remove();
    });
    document.body.appendChild(script);
    return () => {
      script.removeEventListener("load", onScriptLoaded);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const detected = detectInAppBrowser();
    setInAppInfo(detected);
    if (detected.isInApp) return;

    return loadGsiScript();
  }, [loadGsiScript]);

  // Safety guard so googleLoading overlay can never freeze UI if a popup is blocked or silently dismissed on mobile Safari/Chrome
  useEffect(() => {
    if (!googleLoading) return;
    let focusResetTimer: ReturnType<typeof setTimeout> | null = null;
    const hardTimer = setTimeout(() => {
      setGoogleLoading(false);
    }, 15000);

    const scheduleResetOnReturn = () => {
      if (document.hidden) return;
      if (focusResetTimer) clearTimeout(focusResetTimer);
      focusResetTimer = setTimeout(() => {
        setGoogleLoading(false);
      }, 2000);
    };

    window.addEventListener("focus", scheduleResetOnReturn);
    document.addEventListener("visibilitychange", scheduleResetOnReturn);

    return () => {
      clearTimeout(hardTimer);
      if (focusResetTimer) clearTimeout(focusResetTimer);
      window.removeEventListener("focus", scheduleResetOnReturn);
      document.removeEventListener("visibilitychange", scheduleResetOnReturn);
    };
  }, [googleLoading]);

  const handleCopyCurrentLink = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(
        language === "bn"
          ? "লিংক কপি হয়েছে! এখন Chrome বা Safari ব্রাউজারে পেস্ট করে ওপেন করুন।"
          : "Link copied! Paste and open it in Chrome or Safari."
      );
    } catch {
      toast.info(url);
    }
  };

  const handleGoogleSignIn = () => {
    if (inAppInfo.isInApp) {
      setShowInAppGoogleGuide(true);
      toast.info(
        language === "bn"
          ? `${inAppInfo.name} ইন-অ্যাপ ব্রাউজারে Google লগইন সাপোর্ট করে না। অনুগ্রহ করে ইমেইল দিয়ে লগইন করুন অথবা Chrome-এ ওপেন করুন।`
          : `Google Sign-In is blocked inside ${inAppInfo.name}'s built-in browser. Use Email login below or open in Chrome/Safari.`,
        { duration: 5000 }
      );
      return;
    }

    if (!hasGoogleClientId) {
      setShowGoogleComingSoon(true);
      toast.info(
        language === "bn"
          ? "🚀 গুগল ডিরেক্ট সাইন-ইন খুব শীঘ্রই আসছে! সাউথইস্ট ইউনিভার্সিটি ও-অথ সেটআপ প্রক্রিয়াধীন।"
          : "🚀 Direct Google Sign-In is launching soon! Southeast University OAuth setup in progress.",
        { id: "google-coming-soon" }
      );
      return;
    }

    const google = (window as any).google;
    if (!google?.accounts?.oauth2) {
      loadGsiScript();
      toast.error(
        language === "bn"
          ? "গুগল সার্ভিস লোড হচ্ছে — অনুগ্রহ করে ২ সেকেন্ড পর আবার ট্যাপ করুন অথবা নিচে ইমেইল দিয়ে লগইন করুন।"
          : "Google services are still loading on your connection — tap again in 2 seconds or use Email login below."
      );
      return;
    }

    void warmupBackend(true);
    setGoogleLoading(true);

    try {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId!.trim(),
        scope: "openid email profile",
        prompt: "select_account", // ALWAYS force clean account picker; NEVER stuck on logged out user!
        callback: async (tokenResponse: any) => {
          if (tokenResponse?.error) {
            setGoogleLoading(false);
            console.warn("Google OAuth response error:", tokenResponse);
            if (tokenResponse.error !== "access_denied" && tokenResponse.error !== "popup_closed_by_user") {
              const raw = tokenResponse.error_description || tokenResponse.error;
              toast.error(localizeErrorMessage(raw, language));
            }
            return;
          }

          if (tokenResponse?.access_token) {
            try {
              await loginWithGoogleRef.current(tokenResponse.access_token);
              clearCredentialFields();
            } catch (err: any) {
              const raw = err.message || (language === "bn" ? "গুগল সাইন ইন ব্যর্থ হয়েছে" : "Google sign-in failed");
              toast.error(localizeErrorMessage(raw, language));
            } finally {
              setGoogleLoading(false);
            }
          } else {
            setGoogleLoading(false);
          }
        },
        error_callback: (err: any) => {
          setGoogleLoading(false);
          console.warn("Google OAuth error_callback:", err);
          const errType = String(err?.type || "").toLowerCase();
          if (errType === "popup_failed_to_open" || String(err?.message || "").toLowerCase().includes("popup_failed")) {
            toast.error(
              language === "bn"
                ? "আপনার মোবাইল ব্রাউজার গুগল পপ-আপ ব্লক করেছে। ব্রাউজার সেটিংস থেকে Pop-up Allow করুন অথবা নিচে ইমেইল দিয়ে সাইন-ইন করুন।"
                : "Your mobile browser blocked the Google pop-up. Allow pop-ups in browser settings or sign in with Email below."
            );
            return;
          }
          if (err?.message && !err.message.includes("closed")) {
            toast.error(localizeErrorMessage(err.message, language));
          }
        },
      });

      // Request token with forced account selection
      client.requestAccessToken({ prompt: "select_account" });
    } catch (err: any) {
      setGoogleLoading(false);
      console.error("Failed to initiate Google OAuth flow:", err);
      toast.error(language === "bn" ? "গুগল সাইন-ইন শুরু করা যায়নি।" : "Could not launch Google Sign-In.");
    }
  };

  const clearCredentialFields = () => {
    setLoginEmail("");
    setLoginPassword("");
    setShowLoginPassword(false);

    setRegisterName("");
    setRegisterEmail("");
    setRegisterPassword("");
    setRegisterStudentId("");
    setRegisterPhone("");
    setShowRegisterPassword(false);

    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const switchToSignIn = () => {
    setShowLoginPassword(false);
    setAuthMode("signin");
  };

  const switchToRegister = () => {
    setShowRegisterPassword(false);
    setAuthMode("register");
  };

  const resetForgotFlow = () => {
    setResetStep("email");
    setOtpCode("");
    setResetToken("");
    setCodeExpiresIn(0);
    setResendCooldown(0);
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const maskEmail = (raw: string) => {
    const clean = raw.trim();
    const at = clean.indexOf("@");
    if (at <= 2) return clean;
    const local = clean.slice(0, at);
    const domain = clean.slice(at);
    const visibleStart = local.slice(0, Math.min(3, local.length - 1));
    return `${visibleStart}***${domain}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Immediately dismiss mobile virtual keyboard so viewport unfreezes and transitions instantly
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (isRegister) {
      const cleanEmail = registerEmail.trim().toLowerCase();
      const cleanPassword = registerPassword;

      if (!cleanEmail) {
        toast.error(language === "bn" ? "অনুগ্রহ করে আপনার ইমেইল ঠিকানা দিন।" : "Please enter your email address.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        toast.error(language === "bn" ? "সঠিক ইমেইল ফরম্যাট দিন (e.g. name@seu.edu.bd)।" : "Please enter a valid email address (e.g. name@seu.edu.bd).");
        return;
      }
      if (cleanEmail.length > 100) {
        toast.error(language === "bn" ? "ইমেইল ১০০ অক্ষরের বেশি হতে পারবে না।" : "Email address cannot exceed 100 characters.");
        return;
      }

      if (!isValidAllowedEmail(cleanEmail)) {
        toast.error(language === "bn" ? EMAIL_DOMAIN_ERROR_BN : EMAIL_DOMAIN_ERROR);
        return;
      }

      const cleanName = registerName.trim();
      const cleanId = registerStudentId.trim();
      const cleanPhone = registerPhone.trim();

      if (cleanName.length < 2 || cleanName.length > 60) {
        toast.error(language === "bn" ? "পুরো নাম ২ থেকে ৬০ অক্ষরের মধ্যে হতে হবে।" : "Full name must be between 2 and 60 characters.");
        return;
      }

      // Student ID is strictly mandatory
      if (!cleanId) {
        toast.error(language === "bn" ? "স্টুডেন্ট আইডি প্রদান করা আবশ্যক।" : "Student ID is required.");
        return;
      }

      if (cleanId.length < 5 || cleanId.length > 20) {
        toast.error(language === "bn" ? "স্টুডেন্ট আইডি ৫ থেকে ২০ অক্ষরের মধ্যে হতে হবে।" : "Student ID must be between 5 and 20 characters.");
        return;
      }

      if (!/^[A-Za-z0-9-]+$/.test(cleanId)) {
        toast.error(language === "bn" ? "স্টুডেন্ট আইডিতে শুধু বর্ণ, সংখ্যা এবং হাইফেন ব্যবহার করা যাবে।" : "Student ID can only contain letters, numbers, and hyphens.");
        return;
      }

      // Mobile number is strictly mandatory
      if (!cleanPhone) {
        toast.error(language === "bn" ? "মোবাইল নম্বর প্রদান করা আবশ্যক।" : "Mobile number is required.");
        return;
      }

      if (!isValidBdPhone(cleanPhone)) {
        toast.error(language === "bn" ? PHONE_FORMAT_ERROR_BN : PHONE_FORMAT_ERROR);
        return;
      }

      if (!cleanPassword || cleanPassword.length < 6) {
        toast.error(language === "bn" ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" : "Password must be at least 6 characters.");
        return;
      }
      if (cleanPassword.length > 64) {
        toast.error(language === "bn" ? "পাসওয়ার্ড ৬৪ অক্ষরের বেশি হতে পারবে না।" : "Password cannot exceed 64 characters.");
        return;
      }

      setAuthWaitSeconds(0);
      setWakingBackend(false);
      setLoading(true);
      try {
        const canonicalPhone = normalizeBdPhone(cleanPhone);
        await register(cleanName, cleanEmail, cleanPassword, cleanId, canonicalPhone);
        clearCredentialFields();
        notifyDataChanged("user", "created");
        notifyDataChanged("staff", "created");
      } catch (err: any) {
        const raw = err.message || (language === "bn" ? "রেজিস্ট্রেশন ব্যর্থ হয়েছে" : "Registration failed");
        toast.error(localizeErrorMessage(raw, language));
      } finally {
        setLoading(false);
      }
    } else {
      // SIGN IN (Uses dedicated login state)
      const cleanEmail = loginEmail.trim().toLowerCase();
      const cleanPassword = loginPassword;

      if (!cleanEmail) {
        toast.error(language === "bn" ? "অনুগ্রহ করে আপনার ইমেইল ঠিকানা দিন।" : "Please enter your email address.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        toast.error(language === "bn" ? "সঠিক ইমেইল ফরম্যাট দিন (e.g. name@seu.edu.bd)।" : "Please enter a valid email address (e.g. name@seu.edu.bd).");
        return;
      }
      if (cleanEmail.length > 100) {
        toast.error(language === "bn" ? "ইমেইল ১০০ অক্ষরের বেশি হতে পারবে না।" : "Email address cannot exceed 100 characters.");
        return;
      }

      if (!cleanPassword || cleanPassword.length < 6) {
        toast.error(language === "bn" ? "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" : "Password must be at least 6 characters.");
        return;
      }
      if (cleanPassword.length > 64) {
        toast.error(language === "bn" ? "পাসওয়ার্ড ৬৪ অক্ষরের বেশি হতে পারবে না।" : "Password cannot exceed 64 characters.");
        return;
      }

      setAuthWaitSeconds(0);
      setWakingBackend(false);
      setLoading(true);
      try {
        await login(cleanEmail, cleanPassword);
        clearCredentialFields();
      } catch (err: any) {
        if (err?.code !== "ACCOUNT_BLOCKED" && !err?.blocked) {
          const raw = err.message || (language === "bn" ? "লগইন ব্যর্থ হয়েছে" : "Authentication failed");
          const msg = localizeErrorMessage(raw, language);
          toast.error(msg);
        }
      } finally {
        setLoading(false);
      }
    }
  };

  const requestSecurityCode = async (isResend = false) => {
    const cleanForgotEmail = forgotEmail.trim().toLowerCase();

    if (!cleanForgotEmail) {
      toast.error(language === "bn" ? "অনুগ্রহ করে আপনার রেজিস্টার্ড ইমেইল দিন।" : "Please enter your registered email address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanForgotEmail)) {
      toast.error(language === "bn" ? "সঠিক ইমেইল ফরম্যাট দিন (e.g. name@seu.edu.bd)।" : "Please enter a valid email address (e.g. name@seu.edu.bd).");
      return;
    }

    setAuthWaitSeconds(0);
    setWakingBackend(false);
    setForgotLoading(true);
    try {
      const res = await api.auth.forgotPassword(cleanForgotEmail);
      if (res && res.success && res.codeSent) {
        setForgotEmail(res.email || cleanForgotEmail);
        setOtpCode("");
        setResetToken("");
        setCodeExpiresIn(res.expiresInSeconds || 600);
        setResendCooldown(res.resendCooldownSeconds || 45);
        setResetStep("code");
        toast.success(
          language === "bn"
            ? isResend
              ? "আপনার ইমেইলে নতুন ৬-ডিজিটের সিকিউরিটি কোড পাঠানো হয়েছে।"
              : "আপনার ইমেইলে ৬-ডিজিটের সিকিউরিটি কোড পাঠানো হয়েছে।"
            : isResend
              ? "A new 6-digit security code has been sent to your email."
              : "A 6-digit security code has been sent to your email."
        );
      } else {
        toast.error(
          res?.message ||
            (language === "bn" ? "এই ইমেইলটি ডাটাবেজে নেই।" : "This email does not exist.")
        );
      }
    } catch (err: any) {
      if (err?.code !== "ACCOUNT_BLOCKED" && !err?.blocked) {
        const rawMsg = typeof err?.message === "string" ? err.message : "";
        const isNotFound = /does not exist|not found|no registered account/i.test(rawMsg);
        toast.error(
          isNotFound
            ? language === "bn"
              ? "এই ইমেইলটি ডাটাবেজে নেই।"
              : "This email does not exist."
            : rawMsg || (language === "bn" ? "সিকিউরিটি কোড পাঠানো যায়নি।" : "Unable to send security code.")
        );
      }
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestSecurityCode(false);
  };

  const handleVerifyCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      toast.error(language === "bn" ? "৬-ডিজিটের সিকিউরিটি কোড লিখুন।" : "Please enter the 6-digit security code.");
      return;
    }

    setAuthWaitSeconds(0);
    setWakingBackend(false);
    setOtpLoading(true);
    try {
      const res = await api.auth.verifyResetCode({
        email: forgotEmail.trim().toLowerCase(),
        code: cleanCode,
      });
      if (res && res.success && res.verified && res.resetToken) {
        setResetToken(res.resetToken);
        setResetStep("password");
        toast.success(
          language === "bn"
            ? "সিকিউরিটি কোড ভেরিফাইড হয়েছে! এখন নতুন পাসওয়ার্ড দিন।"
            : "Security code verified! You can now set your new password."
        );
      } else {
        toast.error(
          res?.message ||
            (language === "bn" ? "সিকিউরিটি কোডটি সঠিক নয়।" : "Invalid security code.")
        );
      }
    } catch (err: any) {
      if (err?.code !== "ACCOUNT_BLOCKED" && !err?.blocked) {
        toast.error(
          err?.message ||
            (language === "bn" ? "সিকিউরিটি কোড যাচাই করা যায়নি।" : "Failed to verify security code.")
        );
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetToken) {
      setResetStep("code");
      toast.error(language === "bn" ? "আগে ইমেইলের সিকিউরিটি কোড ভেরিফাই করুন।" : "Please verify your email security code first.");
      return;
    }

    if (!newPassword || newPassword.trim().length < 6) {
      toast.error(language === "bn" ? "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।" : "New password must be at least 6 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(language === "bn" ? "পাসওয়ার্ড দুটি মেলেনি! দয়া করে আবার চেক করুন।" : "Passwords do not match! Please check again.");
      return;
    }

    setAuthWaitSeconds(0);
    setWakingBackend(false);
    setResetLoading(true);
    try {
      const cleanEmail = forgotEmail.trim().toLowerCase();
      const res = await api.auth.resetPassword({
        email: cleanEmail,
        resetToken,
        newPassword: newPassword.trim(),
      });

      if (res && res.success) {
        toast.success(language === "bn" ? "পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে! এখন লগইন করুন।" : "Password updated successfully! Please sign in now.");
        setLoginEmail(cleanEmail);
        setLoginPassword("");
        setShowLoginPassword(false);
        resetForgotFlow();
        setAuthMode("signin");
      } else {
        toast.error(res.message || (language === "bn" ? "পাসওয়ার্ড পরিবর্তন করা যায়নি।" : "Unable to update password."));
      }
    } catch (err: any) {
      if (err?.code !== "ACCOUNT_BLOCKED" && !err?.blocked) {
        toast.error(err?.message || (language === "bn" ? "পাসওয়ার্ড রিসেট করতে সমস্যা হয়েছে।" : "Failed to reset password. Please try again."));
      }
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[12000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="w-full max-w-[430px] rounded-[28px] bg-white dark:bg-[#0b0f19] border border-slate-200/90 dark:border-white/10 shadow-2xl p-6 sm:p-7 relative max-h-[92vh] overflow-y-auto transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle top inner highlight line */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-blue-500/50 to-transparent pointer-events-none" />

        {/* Close Button */}
        <button
          onClick={() => {
            resetForgotFlow();
            clearCredentialFields();
            setShowAuthModal(false);
          }}
          className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          title="Close"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-5">
          {!isForgot ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs mb-2.5">
              {/* NoteLagbe Official Squircle Logo */}
              <div className="w-6 h-6 shrink-0 drop-shadow-sm">
                <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-full">
                  <defs>
                    <linearGradient id="nl-auth-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#1d4ed8" />
                      <stop offset="50%" stopColor="#2563eb" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                    <linearGradient id="nl-auth-ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#60a5fa" />
                    </linearGradient>
                    <linearGradient id="nl-auth-page" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#f8fafc" />
                      <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>
                    <linearGradient id="nl-auth-star" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fbbf24" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <rect width="44" height="44" rx="11" fill="url(#nl-auth-bg)" />
                  <path d="M0 0 L22 0 L0 22 Z" fill="white" fillOpacity="0.15" />
                  <path d="M9.5 13C9.5 11.9 10.4 11 11.5 11H20.5C21.3 11 22 11.7 22 12.5V30.5C22 31.3 21.3 32 20.5 32H11.5C10.4 32 9.5 31.1 9.5 30V13Z" fill="url(#nl-auth-page)" />
                  <path d="M34.5 13C34.5 11.9 33.6 11 32.5 11H23.5C22.7 11 22 11.7 22 12.5V30.5C22 31.3 22.7 32 23.5 32H32.5C33.6 32 34.5 31.1 34.5 30V13Z" fill="#ffffff" />
                  <line x1="22" y1="11" x2="22" y2="32" stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1="12.5" y1="16" x2="19" y2="16" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1="12.5" y1="20" x2="19" y2="20" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1="25" y1="16" x2="31.5" y2="16" stroke="#3b82f6" strokeWidth="1.2" strokeLinecap="round" />
                  <line x1="25" y1="20" x2="31.5" y2="20" stroke="#94a3b8" strokeWidth="1.2" strokeLinecap="round" />
                  <path d="M20.5 11V22.5L22 21L23.5 22.5V11H20.5Z" fill="url(#nl-auth-ribbon)" />
                  <path d="M31.5 7.5L32.2 9.2L34 10L32.2 10.8L31.5 12.5L30.8 10.8L29 10L30.8 9.2L31.5 7.5Z" fill="url(#nl-auth-star)" />
                </svg>
              </div>
              <span className="text-xs font-black tracking-tight text-slate-900 dark:text-white">NoteLagbe</span>
            </div>
          ) : (
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white mx-auto mb-2.5 shadow-lg shadow-blue-500/25">
              <KeyRound className="w-5 h-5" />
            </div>
          )}

          <h3 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {isForgot
              ? language === "bn"
                ? "পাসওয়ার্ড রিসেট করুন"
                : "Reset Your Password"
              : isRegister
                ? language === "bn"
                  ? "নতুন স্টুডেন্ট অ্যাকাউন্ট"
                  : "Create Student Account"
                : language === "bn"
                  ? "NoteLagbe-তে স্বাগতম"
                  : "Welcome to NoteLagbe"}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 font-medium">
            {isForgot
              ? resetStep === "email"
                ? language === "bn"
                  ? "সিকিউরিটি কোড পেতে আপনার রেজিস্টার্ড ইমেইল দিন"
                  : "Enter your registered email to receive a 6-digit security code"
                : resetStep === "code"
                  ? language === "bn"
                    ? "আপনার ইমেইলে পাঠানো ৬-ডিজিটের সিকিউরিটি কোড লিখুন"
                    : "Enter the 6-digit security code sent to your email"
                  : language === "bn"
                    ? "আপনার অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড সেট করুন"
                    : "Create a strong new password for your account"
              : language === "bn"
                ? "একাডেমিক রিসোর্স ও পরীক্ষা আর্কাইভ"
                : "Academic Resource & Examination Archive"}
          </p>
        </div>

        {/* Tab Toggle for Sign In / Register (Hidden in Forgot Password view) */}
        {!isForgot && (
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-950/70 border border-slate-200/80 dark:border-white/10 rounded-2xl mb-4 text-xs font-semibold transition-colors">
            <button
              type="button"
              onClick={switchToSignIn}
              className={`py-2 px-3 rounded-xl transition-all touch-manipulation cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 ${
                !isRegister
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{language === "bn" ? "সাইন ইন" : "Sign In"}</span>
            </button>
            <button
              type="button"
              onClick={switchToRegister}
              className={`py-2 px-3 rounded-xl transition-all touch-manipulation cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 ${
                isRegister
                  ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{language === "bn" ? "নতুন একাউন্ট" : "Register"}</span>
            </button>
          </div>
        )}

        {/* MESSENGER / IN-APP BROWSER GUIDANCE BANNER */}
        {!isForgot && inAppInfo.isInApp && (
          <div className="mb-3.5 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-left space-y-2">
            <p className="text-[11px] font-bold text-amber-600 dark:text-amber-300 leading-snug">
              {language === "bn"
                ? `📱 আপনি ${inAppInfo.name} ব্রাউজার থেকে ওপেন করেছেন। দ্রুত সাইন-ইনের জন্য নিচে ইমেইল ও পাসওয়ার্ড ব্যবহার করুন অথবা Chrome-এ খুলুন।`
                : `📱 Opened inside ${inAppInfo.name}. Use Email & Password below for instant login, or open in your main browser for Google Sign-In.`}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              {inAppInfo.isAndroid && (
                <a
                  href={buildAndroidChromeIntentUrl()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-[10px] hover:bg-amber-400 transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{language === "bn" ? "Chrome-এ খুলুন" : "Open in Chrome"}</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyCurrentLink}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-700 font-bold text-[10px] hover:bg-slate-700 cursor-pointer transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span>{language === "bn" ? "লিংক কপি করুন" : "Copy Link"}</span>
              </button>
            </div>
          </div>
        )}

        {/* DIRECT GOOGLE AUTHENTICATION */}
        {!isForgot && (
          <div className="mb-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs border border-slate-200 dark:border-white/15 bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 text-slate-800 dark:text-white shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-2.5 cursor-pointer active:scale-[0.99] group touch-manipulation select-none disabled:opacity-60"
            >
              {googleLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {language === "bn" ? "গুগল একাউন্ট যাচাই করা হচ্ছে..." : "Connecting with Google..."}
                  </span>
                </>
              ) : (
                <>
                  {/* Official Multi-Color Google G SVG */}
                  <svg className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span className="font-extrabold tracking-wide">
                    {isRegister
                      ? (language === "bn" ? "Google দিয়ে সাইন-আপ করুন" : "Sign up with Google")
                      : (language === "bn" ? "Google দিয়ে সাইন-ইন করুন" : "Continue with Google")}
                  </span>
                  <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 border border-blue-500/20 dark:border-blue-400/30 ml-auto hidden sm:inline-block">
                    1-Click
                  </span>
                </>
              )}
            </button>

            {/* Hairline Sleek Divider */}
            <div className="relative flex items-center justify-center my-3.5">
              <div className="border-t border-slate-200 dark:border-white/10 w-full" />
              <span className="bg-white dark:bg-[#0b0f19] px-3 text-[10px] font-extrabold text-slate-500 dark:text-slate-400 uppercase tracking-widest shrink-0">
                {language === "bn" ? "অথবা ইমেইল দিয়ে" : "or with email"}
              </span>
              <div className="border-t border-slate-200 dark:border-white/10 w-full" />
            </div>
          </div>
        )}

        

        {/* FORGOT PASSWORD VIEW */}
        {isForgot ? (
          <div className="space-y-4">
            {/* 3-Step Security Progress Indicator */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 text-[11px] font-bold">
              {[
                { key: "email", labelEn: "1. Email", labelBn: "১. ইমেইল" },
                { key: "code", labelEn: "2. Code", labelBn: "২. কোড" },
                { key: "password", labelEn: "3. Reset", labelBn: "৩. পাসওয়ার্ড" },
              ].map((step, idx) => {
                const currentIdx = resetStep === "email" ? 0 : resetStep === "code" ? 1 : 2;
                const isDone = idx < currentIdx;
                const isActive = idx === currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`py-1.5 px-2 rounded-xl text-center transition-all ${
                      isActive
                        ? "bg-blue-600 text-white shadow-sm"
                        : isDone
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {language === "bn" ? step.labelBn : step.labelEn}
                  </div>
                );
              })}
            </div>

            {resetStep === "password" ? (
              /* STEP 3: CODE VERIFIED -> SET NEW PASSWORD */
              <form onSubmit={handleResetPasswordSubmit} autoComplete="off" className="space-y-3.5">
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60">
                  <div className="flex items-center gap-2 mb-0.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      {language === "bn" ? "সিকিউরিটি কোড ভেরিফাইড" : "Security Code Verified"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {language === "bn"
                      ? `${maskEmail(forgotEmail)} অ্যাকাউন্টের জন্য নতুন পাসওয়ার্ড দিন।`
                      : `Set a strong new password for ${maskEmail(forgotEmail)}.`}
                  </p>
                </div>

                {/* New Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {language === "bn" ? "নতুন পাসওয়ার্ড" : "New Password"} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="nl-reset-new-password"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={64}
                      placeholder={language === "bn" ? "কমপক্ষে ৬ অক্ষর" : "Minimum 6 characters"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value.slice(0, 64))}
                      className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {language === "bn" ? "নতুন পাসওয়ার্ড নিশ্চিত করুন" : "Confirm New Password"} <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="nl-reset-confirm-password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={6}
                      maxLength={64}
                      placeholder={language === "bn" ? "আবার নতুন পাসওয়ার্ড লিখুন" : "Re-enter new password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value.slice(0, 64))}
                      className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 active:scale-[0.99] transition-all shadow-lg shadow-indigo-600/25 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {resetLoading ? (
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      {language === "bn" ? "নতুন পাসওয়ার্ড সেভ করে লগইন করুন" : "Save New Password & Sign In"}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={resetForgotFlow}
                  className="w-full py-2 px-4 rounded-xl font-semibold text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {language === "bn" ? "ইমেইল পরিবর্তন করুন / আবার শুরু করুন" : "Change Email / Start Over"}
                </button>
              </form>
            ) : resetStep === "code" ? (
              /* STEP 2: VERIFY 6-DIGIT SECURITY CODE FROM EMAIL */
              <form onSubmit={handleVerifyCodeSubmit} autoComplete="off" className="space-y-3.5">
                <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-blue-950 dark:text-blue-200 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                      {language === "bn" ? "সিকিউরিটি কোড পাঠানো হয়েছে" : "Verification Code Sent"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                        codeExpiresIn > 0
                          ? "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300"
                          : "bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-300"
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      {codeExpiresIn > 0
                        ? formatTimer(codeExpiresIn)
                        : language === "bn"
                          ? "মেয়াদ শেষ"
                          : "Expired"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {language === "bn"
                      ? `${maskEmail(forgotEmail)} ইমেইলের ইনবক্স (বা স্প্যাম ফোল্ডার) চেক করে ৬-ডিজিটের সিকিউরিটি কোডটি দিন।`
                      : `Check ${maskEmail(forgotEmail)} (including Spam/Junk) and enter the 6-digit security code below.`}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {language === "bn" ? "৬-ডিজিট সিকিউরিটি কোড" : "6-Digit Security Code"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    name="nl-reset-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    placeholder="000000"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="w-full py-3 px-4 text-center text-lg font-mono font-black tracking-[0.55em] rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={otpLoading || otpCode.length !== 6}
                  className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 active:scale-[0.99] transition-all shadow-lg shadow-indigo-600/25 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {otpLoading ? (
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      {language === "bn" ? "সিকিউরিটি কোড যাচাই করুন" : "Verify Security Code"}
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={forgotLoading || resendCooldown > 0}
                    onClick={() => requestSecurityCode(true)}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${forgotLoading ? "animate-spin" : ""}`} />
                    {resendCooldown > 0
                      ? language === "bn"
                        ? `${resendCooldown} সেকেন্ড পর আবার পাঠান`
                        : `Resend in ${resendCooldown}s`
                      : language === "bn"
                        ? "নতুন কোড পাঠান"
                        : "Resend Security Code"}
                  </button>

                  <button
                    type="button"
                    onClick={resetForgotFlow}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    {language === "bn" ? "ইমেইল বদলান" : "Change Email"}
                  </button>
                </div>
              </form>
            ) : (
              /* STEP 1: ENTER EMAIL TO RECEIVE SECURITY CODE */
              <form onSubmit={handleForgotPasswordSubmit} autoComplete="off" className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "রেজিস্টার্ড ইমেইল ঠিকানা" : "Registered Email Address"} <span className="text-red-500">*</span>
                    </label>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="nl-forgot-email"
                      type="email"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      placeholder="e.g. 2022100010045@seu.edu.bd or name@gmail.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    {language === "bn"
                      ? "অ্যাকাউন্ট থাকলে আপনার ইমেইলে একটি ৬-ডিজিটের সিকিউরিটি কোড পাঠানো হবে।"
                      : "We will send a 6-digit security verification code to your registered email."}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={forgotLoading}
                  className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 active:scale-[0.99] transition-all shadow-lg shadow-indigo-600/25 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {forgotLoading ? (
                    <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      {language === "bn" ? "সিকিউরিটি কোড পাঠান" : "Send Security Code"}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetForgotFlow();
                    setAuthMode("signin");
                  }}
                  className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {language === "bn" ? "সাইন ইন-এ ফিরে যান" : "Return to Sign In"}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* SIGN IN & REGISTER FORM */
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isRegister ? (
              <>
                {/* Full Name */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "পুরো নাম" : "Full Name"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">{registerName.length}/60</span>
                  </div>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="registerName"
                      type="text"
                      autoComplete="name"
                      autoCapitalize="words"
                      required
                      minLength={2}
                      maxLength={60}
                      placeholder={language === "bn" ? "যেমন: Fazle Rabbi" : "e.g. Fazle Rabbi"}
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value.slice(0, 60))}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                  </div>
                </div>

                {/* Register Email */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "ইমেইল ঠিকানা" : "Email Address"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                      {language === "bn" ? ALLOWED_EMAIL_HINT_BN : ALLOWED_EMAIL_HINT}
                    </span>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="registerEmail"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      maxLength={100}
                      placeholder="e.g. 2024100000122@seu.edu.bd or name@gmail.com"
                      value={registerEmail}
                      onChange={(e) => {
                        const val = e.target.value.slice(0, 100);
                        setRegisterEmail(val);
                        if (!registerStudentId) {
                          const extracted = val.split("@")[0]?.trim();
                          if (extracted && /^[A-Za-z0-9-]{5,20}$/.test(extracted) && val.toLowerCase().includes("@seu.edu.bd")) {
                            setRegisterStudentId(extracted);
                          }
                        }
                      }}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                  </div>
                </div>

                {/* Required Student ID */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "স্টুডেন্ট আইডি" : "Student ID"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">{registerStudentId.length}/20</span>
                  </div>
                  <div className="relative">
                    <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="registerStudentId"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      maxLength={20}
                      placeholder="e.g. 2022100010045"
                      value={registerStudentId}
                      onChange={(e) => setRegisterStudentId(e.target.value.replace(/[^a-zA-Z0-9-]/g, "").slice(0, 20))}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono transition-all"
                    />
                  </div>
                </div>

                {/* Mobile Number */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "মোবাইল নম্বর" : "Mobile Number"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">01XXXXXXXXX</span>
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="registerPhone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      maxLength={15}
                      placeholder="e.g. 01712345678"
                      value={registerPhone}
                      onChange={(e) => setRegisterPhone(e.target.value.replace(/[^0-9+-\s]/g, "").slice(0, 15))}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-mono transition-all"
                    />
                  </div>
                </div>

                {/* Register Password */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "পাসওয়ার্ড" : "Password"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {language === "bn" ? "কমপক্ষে ৬ অক্ষর" : "Min 6 characters"}
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="registerPassword"
                      type={showRegisterPassword ? "text" : "password"}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      minLength={6}
                      maxLength={64}
                      placeholder="••••••••••••"
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value.slice(0, 64))}
                      className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegisterPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title={showRegisterPassword ? "Hide password" : "Show password"}
                      aria-label={showRegisterPassword ? "Hide password" : "Show password"}
                    >
                      {showRegisterPassword ? (
                        <EyeOff className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                      ) : (
                        <Eye className="w-4 h-4 text-slate-400 dark:text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Sign In Email */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "ইমেইল ঠিকানা" : "Email Address"} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                      {language === "bn" ? ALLOWED_EMAIL_HINT_BN : ALLOWED_EMAIL_HINT}
                    </span>
                  </div>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="loginEmail"
                      type="email"
                      inputMode="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      maxLength={100}
                      placeholder="e.g. 2024100000122@seu.edu.bd or name@gmail.com"
                      value={loginEmail}
                      onChange={(e) => {
                        const val = e.target.value.slice(0, 100);
                        setLoginEmail(val);
                        if (val.length === 1) {
                          void warmupBackend();
                        }
                      }}
                      className="w-full text-xs pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                  </div>
                </div>

                {/* Sign In Password */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {language === "bn" ? "পাসওয়ার্ড" : "Password"} <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        resetForgotFlow();
                        setShowLoginPassword(false);
                        setForgotEmail(loginEmail.trim());
                        setAuthMode("forgot");
                      }}
                      className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline transition-all cursor-pointer"
                    >
                      {language === "bn" ? "পাসওয়ার্ড ভুলে গেছেন?" : "Forgot Password?"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      name="loginPassword"
                      type={showLoginPassword ? "text" : "password"}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required
                      minLength={6}
                      maxLength={64}
                      placeholder="••••••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value.slice(0, 64))}
                      className="w-full text-xs pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-slate-50/90 dark:bg-slate-950/80 focus:bg-white dark:focus:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 font-medium transition-all"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      title={showLoginPassword ? "Hide password" : "Show password"}
                      aria-label={showLoginPassword ? "Hide password" : "Show password"}
                    >
                      {showLoginPassword ? (
                        <EyeOff className="w-4 h-4 text-slate-500 dark:text-slate-300" />
                      ) : (
                        <Eye className="w-4 h-4 text-slate-400 dark:text-slate-400" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-2xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:from-blue-500 hover:to-violet-500 active:scale-[0.99] transition-all shadow-lg shadow-indigo-600/25 disabled:opacity-70 mt-2 flex items-center justify-center gap-2 cursor-pointer touch-manipulation select-none"
            >
              {loading ? (
                <>
                  <span className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                  <span>
                    {wakingBackend || visibleWaitSeconds >= 3
                      ? language === "bn"
                        ? `সার্ভার চালু হচ্ছে... (${visibleWaitSeconds}s)`
                        : `Waking server... (${visibleWaitSeconds}s)`
                      : isRegister
                        ? language === "bn"
                          ? "অ্যাকাউন্ট তৈরি হচ্ছে..."
                          : "Creating account..."
                        : language === "bn"
                          ? "সাইন ইন হচ্ছে..."
                          : "Signing in..."}
                  </span>
                </>
              ) : isRegister ? (
                language === "bn" ? "রেজিস্ট্রেশন সম্পন্ন করুন" : "Complete Registration"
              ) : (
                language === "bn" ? "সাইন ইন" : "Sign In"
              )}
            </button>

            {/* Quick Switch between Sign In and Student Register */}
            <div className="text-center pt-2">
              {isRegister ? (
                <button
                  type="button"
                  onClick={switchToSignIn}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {language === "bn" ? "ইতোমধ্যে অ্যাকাউন্ট আছে? " : "Already have an account? "}
                  <span className="font-bold text-blue-600 dark:text-blue-400 underline cursor-pointer">
                    {language === "bn" ? "সাইন ইন করুন" : "Sign In"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={switchToRegister}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {language === "bn" ? "নতুন শিক্ষার্থী? " : "New student? "}
                  <span className="font-bold text-blue-600 dark:text-blue-400 underline cursor-pointer">
                    {language === "bn" ? "এখানে অ্যাকাউন্ট খুলুন" : "Create account"}
                  </span>
                </button>
              )}
            </div>

            {loading && (wakingBackend || visibleWaitSeconds >= 4) && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:text-amber-300 flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  {language === "bn"
                    ? "সার্ভার স্লিপ মোড থেকে চালু হচ্ছে। প্রথমবার লগইনে সাধারণত ২০–৪৫ সেকেন্ড সময় লাগতে পারে; অনুগ্রহ করে অপেক্ষা করুন।"
                    : "Server is waking up from idle sleep. The first request typically takes 20–45 seconds; please hold on."}
                </span>
              </div>
            )}
          </form>
        )}

        {/* IN-APP BROWSER GOOGLE OAUTH WARNING POPUP */}
        {showInAppGoogleGuide && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-in fade-in duration-200">
            <div
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-amber-500/30 shadow-2xl p-6 text-center space-y-4 animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-500 text-xl">
                🌐
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  {language === "bn"
                    ? `${inAppInfo.name}-এ Google লগইন সাপোর্ট করে না`
                    : `Google Login Blocked in ${inAppInfo.name}`}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === "bn"
                    ? "গুগলের নিরাপত্তা নীতির কারণে Messenger/Facebook অ্যাপের ভেতরে Google সাইন-ইন সাদা স্ক্রিন দেখায়। আপনি চাইলে Chrome/Safari-তে লিংকটি খুলতে পারেন অথবা সরাসরি ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করতে পারেন।"
                    : "Google blocks OAuth inside Messenger/Facebook browsers (which shows a white screen). Open in Chrome/Safari or use Email & Password below."}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                {inAppInfo.isAndroid && (
                  <a
                    href={buildAndroidChromeIntentUrl()}
                    className="w-full py-2.5 px-4 rounded-xl font-black text-xs text-slate-950 bg-amber-400 hover:bg-amber-500 flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{language === "bn" ? "Chrome ব্রাউজারে ওপেন করুন" : "Open in Google Chrome"}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleCopyCurrentLink}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{language === "bn" ? "পেজ লিংক কপি করুন" : "Copy Page Link"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowInAppGoogleGuide(false)}
                  className="w-full py-2.5 px-4 rounded-xl font-black text-xs text-white bg-blue-600 hover:bg-blue-700 cursor-pointer"
                >
                  {language === "bn" ? "ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন" : "Use Email & Password Instead"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* GOOGLE INTEGRATION COMING SOON MODAL POPUP */}
        {showGoogleComingSoon && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div 
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center space-y-4 animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-500/10 to-indigo-500/15 border border-blue-500/20 flex items-center justify-center mx-auto shadow-sm">
                <svg className="w-7 h-7" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800/60 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  {language === "bn" ? "খুব শীঘ্রই চালু হচ্ছে" : "Launching Very Soon"}
                </span>
                <h4 className="text-base font-black text-slate-900 dark:text-white pt-1">
                  {language === "bn" ? "গুগল ডিরেক্ট লগইন সুবিধা" : "Direct Google Sign-In Feature"}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {language === "bn"
                    ? "১-ক্লিকে গুগল সাইন-ইন ব্যাকএন্ডে সম্পূর্ণ প্রস্তুত। সাউথইস্ট ইউনিভার্সিটি অফিশিয়াল গুগল ক্লায়েন্ট আইডি কানেক্ট করা মাত্রই এটি সবার জন্য লাইভ হবে।"
                    : "1-Click Google SSO is fully wired in the backend. As soon as official SEU Google Client credentials are confirmed, it will activate instantly."}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-[11px] text-blue-900 dark:text-blue-200 text-left font-medium">
                {language === "bn"
                  ? "💡 সাময়িকভাবে নিচে আপনার রেজিস্টার্ড ইমেইল ও পাসওয়ার্ড দিয়ে সাইন-ইন বা রেজিস্টার করুন।"
                  : "💡 For now, please use your registered email and password below to sign in or register."}
              </div>

              <button
                type="button"
                onClick={() => setShowGoogleComingSoon(false)}
                className="w-full py-2.5 px-4 rounded-xl font-black text-xs text-white bg-blue-600 hover:bg-blue-700 active:scale-[0.99] transition-all shadow-md shadow-blue-500/25 cursor-pointer"
              >
                {language === "bn" ? "ইমেইল দিয়ে এগিয়ে যান" : "Continue with Email"}
              </button>
            </div>
          </div>
        )}

        {/* Fullscreen Blur Loading Overlay during Google Verification */}
        {googleLoading && (
          <div className="fixed inset-0 z-70 flex flex-col items-center justify-center bg-slate-950/70 backdrop-blur-md animate-in fade-in duration-200">
            <div className="p-7 rounded-3xl bg-slate-900/95 border border-slate-800 shadow-2xl flex flex-col items-center gap-3.5 text-center max-w-xs mx-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  {language === "bn" ? "গুগল অ্যাকাউন্ট যাচাই করা হচ্ছে..." : "Verifying Google Account..."}
                </p>
                <p className="text-xs text-slate-400">
                  {language === "bn" ? "নিরাপদ সাইন ইন সম্পন্ন হচ্ছে, অনুগ্রহ করে অপেক্ষা করুন" : "Completing secure sign-in, please wait"}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
