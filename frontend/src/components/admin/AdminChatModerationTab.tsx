"use client";

import React, { useState, useRef } from "react";
import {
  MessageSquare,
  Pin,
  PinOff,
  Users,
  ShieldAlert,
  Clock,
  Save,
  Trash2,
  Search,
  RefreshCw,
  ShieldCheck,
  Pause,
  Play,
  Check,
  Ban,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { api, ChatMessageDto } from "@/lib/api";
import { notifyDataChanged } from "@/lib/sync";

export interface ChatRetentionInfo {
  retentionDays: number;
  defaultRetentionDays: number;
  allowedOptions: number[];
  totalActiveMessages: number;
  softDeletedMessages: number;
  messagesDueForPurge: number;
  oldestMessageAt: string | null;
}

interface AdminChatModerationTabProps {
  language: string;
  isSuperAdmin: boolean;
  chatMessages: ChatMessageDto[];
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessageDto[]>>;
  pinnedChatMessage: ChatMessageDto | null;
  setPinnedChatMessage: React.Dispatch<React.SetStateAction<ChatMessageDto | null>>;
  activeChatUsersCount: number;
  setActiveChatUsersCount: React.Dispatch<React.SetStateAction<number>>;
  staffList: any[];
  setStaffList: React.Dispatch<React.SetStateAction<any[]>>;
  chatRetention: ChatRetentionInfo | null;
  setChatRetention: React.Dispatch<React.SetStateAction<ChatRetentionInfo | null>>;
  selectedChatRetentionDays: number;
  setSelectedChatRetentionDays: React.Dispatch<React.SetStateAction<number>>;
  onPreviewImage: (url: string | null) => void;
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

export default function AdminChatModerationTab({
  language,
  isSuperAdmin,
  chatMessages,
  setChatMessages,
  pinnedChatMessage,
  setPinnedChatMessage,
  activeChatUsersCount,
  setActiveChatUsersCount,
  staffList,
  setStaffList,
  chatRetention,
  setChatRetention,
  selectedChatRetentionDays,
  setSelectedChatRetentionDays,
  onPreviewImage,
  openDeleteConfirm,
  showDeleteSuccess,
}: AdminChatModerationTabProps) {
  const [chatSearch, setChatSearch] = useState("");
  const [chatSenderFilter, setChatSenderFilter] = useState<"ALL" | "STUDENT" | "FACULTY" | "ADMIN">("ALL");
  const [chatTypeFilter, setChatTypeFilter] = useState<"ALL" | "TEXT" | "VOICE" | "IMAGE">("ALL");
  const [chatDateFilter, setChatDateFilter] = useState<"ALL" | "TODAY" | "YESTERDAY" | "WEEK" | "CUSTOM">("ALL");
  const [chatCustomDate, setChatCustomDate] = useState<string>("");
  const [chatPage, setChatPage] = useState(1);
  const [chatPageSize, setChatPageSize] = useState(10);
  const [savingChatRetention, setSavingChatRetention] = useState(false);
  const [purgingChatMessages, setPurgingChatMessages] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null);
  const adminAudioRef = useRef<HTMLAudioElement | null>(null);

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

  const sortedFiltered = [...filtered].sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.id || 0) - (a.id || 0);
  });

  const startIndex = (chatPage - 1) * chatPageSize;
  const pageItems = sortedFiltered.slice(startIndex, startIndex + chatPageSize);
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / chatPageSize));
  const startItem = totalItems > 0 ? (chatPage - 1) * chatPageSize + 1 : 0;
  const endItem = Math.min(chatPage * chatPageSize, totalItems);

  return (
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
                disabled={savingChatRetention || selectedChatRetentionDays === (chatRetention?.retentionDays ?? 30)}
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
                    title: language === "bn" ? "মেয়াদোত্তীর্ণ চ্যাট স্থায়ীভাবে ডিলিট" : "Purge Expired Chat Messages",
                    itemType: "Live Chat Archive",
                    itemName: language === "bn" ? `${targetDays} দিনের আগের সব মেসেজ ও মিডিয়া` : `Messages older than ${targetDays} days`,
                    warningText:
                      language === "bn"
                        ? `এতে শুধুমাত্র ${targetDays} দিনের চেয়ে পুরোনো মেসেজ এবং সংযুক্ত ছবি/ভয়েস ফাইল স্থায়ীভাবে মুছে যাবে। সাম্প্রতিক ${targetDays} দিনের চ্যাট অক্ষত থাকবে।`
                        : `Only unpinned messages older than ${targetDays} days (and their local media uploads) will be permanently deleted. The most recent ${targetDays} days remain intact.`,
                    confirmButtonText: language === "bn" ? "এখনই পার্জ করুন" : "Purge Expired Now",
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
              <span>{language === "bn" ? "সুপার অ্যাডমিন দ্বারা নিয়ন্ত্রিত" : "Policy Managed by Super Admin"}</span>
            </div>
          )}
        </div>
      </div>

      {/* Search, Filter & Actions Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0c1322] border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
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
                <th className="py-3.5 px-4">Date &amp; Time</th>
                <th className="py-3.5 px-4">Reactions</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Moderation Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {sortedFiltered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <MessageSquare className="w-10 h-10 mx-auto text-slate-500 mb-2" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">No chat messages match your filters</p>
                    <p className="text-xs text-slate-500 mt-1">Try adjusting your date range, role, or search keyword</p>
                  </td>
                </tr>
              ) : (
                pageItems.map((msg) => {
                  const isRoleAdmin =
                    msg.senderRole === "ROLE_ADMIN" ||
                    msg.senderRole === "ROLE_SUPER_ADMIN" ||
                    msg.senderRole === "ROLE_MANAGER";
                  const isRoleFaculty = msg.senderRole === "ROLE_FACULTY";
                  const matchedUser = staffList.find((s: any) => s.id === msg.senderId);
                  const isBlocked = Boolean(matchedUser?.chatBlocked);

                  return (
                    <tr key={msg.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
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

                      <td className="py-3 px-4 max-w-xs">
                        {msg.replyToText && (
                          <div className="mb-1 text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-900/80 px-2 py-0.5 rounded border-l-2 border-cyan-500 truncate">
                            Replying to {msg.replyToSender && (msg.replyToSender.toLowerCase().includes("admin") || msg.replyToSender.toLowerCase().includes("fazle") || msg.replyToSender.toLowerCase().includes("rabbi")) ? "NoteLagbe Admin" : (msg.replyToSender || "User")}: {msg.replyToText}
                          </div>
                        )}
                        {msg.messageType === "IMAGE" || msg.imageUrl ? (
                          <div className="space-y-1">
                            <div
                              onClick={() => onPreviewImage(msg.imageUrl || null)}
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

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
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

                          <button
                            onClick={() => handleAdminDeleteChatMessage(msg)}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-colors"
                            title="Delete this message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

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
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/30 flex flex-col sm:grid sm:grid-cols-3 items-center justify-between gap-3 text-xs">
          <div className="text-slate-500 font-medium text-center sm:text-left">
            Showing <span className="font-bold text-slate-800 dark:text-slate-200">{startItem}</span> to{" "}
            <span className="font-bold text-slate-800 dark:text-slate-200">{endItem}</span> of{" "}
            <span className="font-bold text-slate-800 dark:text-slate-200">{totalItems}</span> messages
            {totalItems !== chatMessages.length && (
              <span className="text-slate-400 ml-1 font-normal block sm:inline">(filtered from {chatMessages.length})</span>
            )}
          </div>

          <div className="flex items-center justify-center gap-1.5 flex-wrap">
            <button
              onClick={() => setChatPage((p) => Math.max(1, p - 1))}
              disabled={chatPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white dark:hover:bg-slate-700 transition-colors shadow-sm"
              title="Previous Page"
            >
              <ChevronLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((pageNum) => {
                if (totalPages <= 7) return true;
                return pageNum === 1 || pageNum === totalPages || Math.abs(pageNum - chatPage) <= 1;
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

          <div className="text-right text-slate-500 dark:text-slate-400 font-medium hidden sm:block">
            Page <span className="font-bold text-slate-800 dark:text-slate-200">{chatPage}</span> of{" "}
            <span className="font-bold text-slate-800 dark:text-slate-200">{totalPages}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
