"use client";

import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Edit3,
  Camera,
  Link as LinkIcon,
  Trash2,
  Lock,
  Phone,
  MapPin,
  Save,
  KeyRound,
  Eye,
  EyeOff,
  ShieldAlert,
  Mail,
  AlertCircle,
  Sliders,
  RefreshCw,
  Activity,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";

interface AdminSettingsTabProps {
  language: string;
  user: any;
  isSuperAdmin: boolean;
  refreshProfile?: () => Promise<void>;
  loadAllAdminData: () => void;
  emailNotificationsEnabled: boolean;
  setEmailNotificationsEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  smtpConfigured: boolean;
  setSmtpConfigured: React.Dispatch<React.SetStateAction<boolean>>;
  openDeleteConfirm: (config: {
    title: string;
    itemType: string;
    itemName: string;
    warningText?: string;
    confirmButtonText?: string;
    onConfirm: () => Promise<void>;
  }) => void;
  showDeleteSuccess: (title: string, message: string, deletedItemName?: string) => void;
}

export default function AdminSettingsTab({
  language,
  user,
  isSuperAdmin,
  refreshProfile,
  loadAllAdminData,
  emailNotificationsEnabled,
  setEmailNotificationsEnabled,
  smtpConfigured,
  setSmtpConfigured,
  openDeleteConfirm,
  showDeleteSuccess,
}: AdminSettingsTabProps) {
  const [adminProfile, setAdminProfile] = useState<any>(null);
  const [adminName, setAdminName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [adminAddress, setAdminAddress] = useState("");
  const [adminAvatarUrl, setAdminAvatarUrl] = useState("");
  const [uploadingAdminAvatar, setUploadingAdminAvatar] = useState(false);
  const [removingAdminAvatar, setRemovingAdminAvatar] = useState(false);
  const [showAvatarUrlInput, setShowAvatarUrlInput] = useState(false);
  const [customAvatarUrl, setCustomAvatarUrl] = useState("");
  const [isEditingAdminProfile, setIsEditingAdminProfile] = useState(false);
  const [savingAdminProfile, setSavingAdminProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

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
  const [emailEvents, setEmailEvents] = useState<Record<string, boolean>>({
    STUDENT_WELCOME: true,
    PASSWORD_RESET_OTP: true,
    PAYMENT_APPROVAL: true,
    PAYMENT_PENDING: true,
    PAYMENT_REJECTION: true,
    WAIVER_APPROVAL: true,
    COURSE_GIFT: true,
    CONTRIBUTION_APPROVAL: true,
    ADMIN_PAYMENT_ALERT: true,
    ADMIN_WAIVER_ALERT: true,
    ADMIN_SECURITY_ALERT: true,
  });
  const [togglingEventKey, setTogglingEventKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    api.admin
      .getSettings()
      .then((settingsData: any) => {
        if (!active || !settingsData) return;
        if (typeof settingsData.emailNotificationsEnabled === "boolean") {
          setEmailNotificationsEnabled(settingsData.emailNotificationsEnabled);
        }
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
        if (settingsData.emailEvents && typeof settingsData.emailEvents === "object") {
          setEmailEvents((prev) => ({ ...prev, ...settingsData.emailEvents }));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isSuperAdmin, setEmailNotificationsEnabled, setSmtpConfigured]);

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
      if (refreshProfile) await refreshProfile();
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
          if (refreshProfile) await refreshProfile();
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
      if (refreshProfile) await refreshProfile();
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
      if (refreshProfile) await refreshProfile();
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
      const res = await api.admin.changePassword({ currentPassword, newPassword });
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

  const handleToggleEmail = async () => {
    if (!isSuperAdmin) return;
    setTogglingEmail(true);
    try {
      const nextState = !emailNotificationsEnabled;
      const res = await api.admin.toggleEmail(nextState);
      setEmailNotificationsEnabled(res.emailNotificationsEnabled);
      toast.success(
        res.emailNotificationsEnabled
          ? smtpConfigured
            ? "Automated Email Notifications TURNED ON (Live SMTP Connected)"
            : "Automated Email Notifications TURNED ON (Dev Simulation Mode - No App Password)"
          : "Automated Email Notifications TURNED OFF"
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to toggle email notifications");
    } finally {
      setTogglingEmail(false);
    }
  };

  const handleToggleEmailEvent = async (eventKey: string) => {
    if (!isSuperAdmin) return;
    const nextEnabled = !(emailEvents[eventKey] ?? true);
    setTogglingEventKey(eventKey);
    try {
      const res = await api.admin.toggleEmailEvent(eventKey, nextEnabled);
      if (res?.emailEvents) {
        setEmailEvents((prev) => ({ ...prev, ...res.emailEvents }));
      } else {
        setEmailEvents((prev) => ({ ...prev, [eventKey]: nextEnabled }));
      }
      toast.success(
        nextEnabled
          ? `Enabled: ${eventKey.replaceAll("_", " ")}`
          : `Paused: ${eventKey.replaceAll("_", " ")}`
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to update email event toggle");
    } finally {
      setTogglingEventKey(null);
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

  return (
    <div className="space-y-6 w-full">
      {/* Card 1: Administrator Profile Info & Edit */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-6 shadow-sm w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">Executive Profile &amp; Account Details</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Logged-in administrator identity, contact information, and role clearance</p>
            </div>
          </div>

          {!isEditingAdminProfile && (
            <button
              onClick={() => {
                setAdminName(adminProfile?.name || user?.name || "");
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
            <div className="flex flex-col items-center gap-3 shrink-0">
              <div className="relative group">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-purple-600 to-blue-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-purple-500/20 overflow-hidden border-2 border-purple-400/30">
                  {adminProfile?.avatarUrl || user?.avatarUrl ? (
                    <img src={adminProfile?.avatarUrl || user?.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    (adminProfile?.name || user?.name || "A").charAt(0).toUpperCase()
                  )}
                </div>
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

      {/* Responsive 2-Column Balanced Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full items-start">
        <div className="space-y-6 w-full">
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

          <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm w-full">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Security Clearance &amp; Identity Policy</h3>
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
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                  {(adminProfile?.role || user?.role) === "ROLE_SUPER_ADMIN"
                    ? "ROOT SUPER_ADMIN"
                    : (adminProfile?.role || user?.role) === "ROLE_MANAGER"
                    ? "OPERATIONS MANAGER"
                    : "PLATFORM ADMIN"}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400 font-medium">Domain Email Enforcement</span>
                <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Verified (@seu.edu.bd)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6 w-full">
          {isSuperAdmin && (
            <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-5 shadow-sm w-full">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Mail className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    {language === "bn" ? "ইমেইল ও ওটিপি ডেলিভারি ইঞ্জিন" : "Automated Email & OTP Delivery Engine"}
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
                <span className="text-slate-500 dark:text-slate-400">{language === "bn" ? "ডেলিভারি গেটওয়ে:" : "Active Gateway:"}</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{smtpHost}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">{language === "bn" ? "প্রোটোকল ও সোর্স:" : "Provider & Source:"}</span>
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
                <span className="text-slate-500 dark:text-slate-400">{language === "bn" ? "প্রেরক ইমেইল:" : "Authenticated Sender:"}</span>
                <span className={`font-mono font-semibold ${smtpConfigured ? "text-blue-500 dark:text-blue-400" : "text-amber-500 dark:text-amber-400"}`}>
                  {smtpConfigured ? smtpSender : language === "bn" ? "কনফিগার করা নেই" : "Not Configured (Credentials Missing)"}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500 dark:text-slate-400">{language === "bn" ? "সাপোর্টেড ইভেন্ট:" : "Enabled Events:"}</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Password OTP, Payments, Waivers &amp; Gifts
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">{language === "bn" ? "ইনবক্স ডেলিভারি স্ট্যাটাস:" : "Inbox Delivery Status:"}</span>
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

            {!smtpConfigured && (
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-black text-amber-600 dark:text-amber-400">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{language === "bn" ? "ইমেইল ডেলিভারি (SMTP / API Key) সেট করা নেই" : "Email Delivery Gateway Not Configured"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSmtpGuide(!showSmtpGuide)}
                    className="text-[11px] font-bold text-amber-700 dark:text-amber-300 underline cursor-pointer hover:opacity-80 shrink-0"
                  >
                    {showSmtpGuide ? (language === "bn" ? "গাইড লুকান" : "Hide Guide") : language === "bn" ? "সেটআপ গাইড" : "Setup Guide"}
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
                      <li>Select <strong>Vercel Gmail Relay</strong> (or keep <strong>SMTP</strong> with automatic Vercel fallback) in <strong>Configure Email / SMTP</strong> below.</li>
                      <li>Enter your <strong>Gmail address</strong> and 16-character <strong>Google App Password</strong> (or set <code>SPRING_MAIL_USERNAME</code> and <code>SPRING_MAIL_PASSWORD</code> once on Render).</li>
                      <li>Click <strong>Save Settings</strong> then <strong>Send Test Email</strong> — NoteLagbe relays securely over HTTPS Port 443 via <code>/api/mail-relay</code>.</li>
                    </ol>
                  </div>
                )}
              </div>
            )}

            {isSuperAdmin && showEmailConfigForm && (
              <form
                onSubmit={handleSaveEmailConfig}
                className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-blue-500/30 space-y-4 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <KeyRound className="w-4 h-4 text-blue-500" />
                    <span>{language === "bn" ? "ইমেইল ডেলিভারি / SMTP কনফিগারেশন" : "Configure Email / SMTP Gateway"}</span>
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
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "প্রেরক ইমেইল *" : "Sender Email *"}</label>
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
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">{language === "bn" ? "প্রেরকের নাম" : "Sender Display Name"}</label>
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
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Google Apps Script Web App URL *</label>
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
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">SMTP Host</label>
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
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">SMTP Port</label>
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

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              {/* Professional Animated Sliding Master Switch */}
              <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  role="switch"
                  aria-checked={emailNotificationsEnabled}
                  aria-label={language === "bn" ? "মাস্টার ইমেইল ডেলিভারি" : "Master Email Notifications"}
                  disabled={togglingEmail}
                  onClick={handleToggleEmail}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
                    emailNotificationsEnabled ? "bg-emerald-500 shadow-sm shadow-emerald-500/30" : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      emailNotificationsEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
                <div className="text-xs">
                  <div className="font-bold text-slate-900 dark:text-white leading-tight">
                    {emailNotificationsEnabled
                      ? language === "bn" ? "সব ইমেইল চালু (ON)" : "Master Delivery ON"
                      : language === "bn" ? "সব ইমেইল বন্ধ (OFF)" : "Master Delivery OFF"}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {language === "bn" ? "ডাটাবেজ সুইচ" : "Global Kill Switch"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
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
                  {testingEmail ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5 text-blue-500" />}
                  <span>{testingEmail ? "Testing..." : "Send Test Email"}</span>
                </button>
              </div>
            </div>
          </div>
          )}

          <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-4 shadow-sm w-full">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>Platform Runtime &amp; Telemetry</span>
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>100% Operational</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Backend API Environment</p>
                <p className="font-bold text-slate-900 dark:text-white mt-1">Spring Boot 3 / Java 21 LTS</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Frontend Engine</p>
                <p className="font-bold text-slate-900 dark:text-white mt-1">Next.js 16 / React 19</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Database Architecture</p>
                <p className="font-bold text-slate-900 dark:text-white mt-1">TiDB Cloud (MySQL) &amp; H2 Dev Mode</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400 text-[11px]">Real-Time Sync Engine</p>
                <p className="font-bold text-purple-600 dark:text-purple-400 mt-1">LiveSync SSE Channel</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Balanced Email & OTP Event Controls (Super Admin Only — Zero Empty Space) */}
      {isSuperAdmin && (
        <div className="p-6 sm:p-7 rounded-3xl bg-white dark:bg-[#0d1527] border border-slate-200 dark:border-slate-800 space-y-5 shadow-sm w-full">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {language === "bn" ? "ইমেইল ও ওটিপি ইভেন্ট কন্ট্রোল (ডাটাবেজ)" : "Email & OTP Event Controls (Database-Synced)"}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30">
                  SUPER_ADMIN ONLY
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === "bn"
                  ? "যেকোনো ইউজার বা সুপার অ্যাডমিন ইমেইল আলাদাভাবে অন/অফ করুন — সাথে সাথে ডাটাবেজে সেভ হবে।"
                  : "Toggle individual student & Super Admin email flows ON or OFF. Changes persist immediately in TiDB database."}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border border-emerald-500/30">
                {Object.values(emailEvents).filter(Boolean).length} / {Object.keys(emailEvents).length} Active
              </span>
              {!emailNotificationsEnabled && (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30">
                  Master Switch OFF
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {[
              {
                groupTitle: language === "bn" ? "স্টুডেন্ট / ইউজার ইমেইল (৮টি ইভেন্ট)" : "Student & User Emails (8 Events)",
                items: [
                  { key: "STUDENT_WELCOME", label: "Registration Welcome Email", desc: "Sent to all newly registered users" },
                  { key: "PASSWORD_RESET_OTP", label: "Forgot Password / Login OTP", desc: "6-digit security verification code" },
                  { key: "PAYMENT_APPROVAL", label: "Payment Approved", desc: "Plan unlocked confirmation to student" },
                  { key: "PAYMENT_PENDING", label: "Payment Submitted (Pending)", desc: "Receipt confirmation to student" },
                  { key: "PAYMENT_REJECTION", label: "Payment Rejected", desc: "Declined TrxID notice to student" },
                  { key: "WAIVER_APPROVAL", label: "Financial Waiver Approved", desc: "Waiver grant confirmation to student" },
                  { key: "COURSE_GIFT", label: "Course / Faculty Gift Access", desc: "Complimentary course gift notification" },
                  { key: "CONTRIBUTION_APPROVAL", label: "Contribution Approved & Reward", desc: "2 free reward courses email to uploader" },
                ],
              },
              {
                groupTitle: language === "bn" ? "সুপার অ্যাডমিন অ্যালার্ট (শুধুমাত্র সুপার অ্যাডমিন)" : "Super Admin Alerts (Exclusive)",
                items: [
                  { key: "ADMIN_PAYMENT_ALERT", label: "New Payment Submitted (TrxID)", desc: "Sent only to Super Admin when a student pays" },
                  { key: "ADMIN_WAIVER_ALERT", label: "New Waiver Application", desc: "Sent only to Super Admin on waiver submit" },
                  { key: "ADMIN_SECURITY_ALERT", label: "Security Anomaly Alert", desc: "Critical threat & abuse alerts to Super Admin" },
                ],
              },
            ].map((group) => (
              <div key={group.groupTitle} className="space-y-2.5">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200 uppercase tracking-wider px-1">
                  {group.groupTitle}
                </div>
                <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 overflow-hidden">
                  {group.items.map((item) => {
                    const isOn = (emailEvents[item.key] ?? true) && emailNotificationsEnabled;
                    const rawOn = emailEvents[item.key] ?? true;
                    const busy = togglingEventKey === item.key;
                    return (
                      <div key={item.key} className="px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {item.desc}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className={`text-[10px] font-black w-6 text-right ${isOn ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"}`}>
                            {rawOn ? "ON" : "OFF"}
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={rawOn}
                            aria-label={item.label}
                            disabled={busy || !emailNotificationsEnabled}
                            onClick={() => handleToggleEmailEvent(item.key)}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed ${
                              isOn
                                ? "bg-emerald-500 shadow-sm shadow-emerald-500/30"
                                : "bg-slate-300 dark:bg-slate-700"
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                rawOn ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
