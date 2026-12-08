"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  X,
  Sparkles,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  Download,
  Copy,
  Check,
  Send,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Share2,
  Link2,
  Link2Off,
  CalendarClock,
} from "lucide-react";
import { toast } from "sonner";
import { api, getToken } from "@/lib/api";
import { formatSemesterDisplay } from "@/lib/academicSemester";

interface FacebookShareModalProps {
  resource: any | null;
  onClose: () => void;
  onPublished?: (resourceId: number, postId: string, fbPostedAt?: string) => void;
}

const SITE_URL = "https://note-lagbe-sandy.vercel.app";
const SITE_HOST = "note-lagbe-sandy.vercel.app";
const CONTACT_EMAIL = "info.notelagbe@gmail.com";
const FB_PAGE_URL = "https://www.facebook.com/profile.php?id=61596670302773";

const PALETTES = [
  {
    name: "Midnight Blue",
    bg1: "#061024",
    bg2: "#13294B",
    accent: "#3B82F6",
    accent2: "#38BDF8",
    badgeBg: "rgba(59,130,246,0.22)",
  },
  {
    name: "Emerald Matrix",
    bg1: "#041B15",
    bg2: "#0B3B2E",
    accent: "#10B981",
    accent2: "#34D399",
    badgeBg: "rgba(16,185,129,0.22)",
  },
  {
    name: "Royal Indigo",
    bg1: "#0F0C29",
    bg2: "#24243E",
    accent: "#818CF8",
    accent2: "#C084FC",
    badgeBg: "rgba(129,140,248,0.22)",
  },
  {
    name: "Crimson Exam",
    bg1: "#1E0910",
    bg2: "#450A1F",
    accent: "#F43F5E",
    accent2: "#FB7185",
    badgeBg: "rgba(244,63,94,0.22)",
  },
  {
    name: "Amber Gold",
    bg1: "#181104",
    bg2: "#3B2808",
    accent: "#F59E0B",
    accent2: "#FBBF24",
    badgeBg: "rgba(245,158,11,0.22)",
  },
  {
    name: "Cyan Tech",
    bg1: "#051923",
    bg2: "#003554",
    accent: "#06B6D4",
    accent2: "#22D3EE",
    badgeBg: "rgba(6,182,212,0.22)",
  },
];

const LAYOUTS = [
  "Diagonal Split",
  "Academic Grid",
  "Orbital Spotlight",
  "Minimalist Spine",
  "Editorial Frame",
];

const TOTAL_STYLES = PALETTES.length * LAYOUTS.length; // 30 distinct designs

function formatTypeLabel(type?: string): string {
  switch (type) {
    case "NOTE":
      return "Lecture Handnote";
    case "MID_QUESTION":
      return "Midterm Question";
    case "FINAL_QUESTION":
      return "Final Question";
    case "QUIZ_CT":
    case "LAB_QUIZ":
      return "Quiz / CT Question";
    case "DOC_NOTE":
      return "Doc File Note";
    case "LAB_HAND_NOTE":
      return "Lab Handnote";
    case "LAB_REPORT":
      return "Lab Report";
    case "LAB_MANUAL":
      return "Lab Manual";
    case "LAB_FINAL":
      return "Lab Final Question";
    case "PROJECT_LINK":
      return "Project Resource";
    default:
      return "Academic Resource";
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = (text || "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}...`).width > maxWidth && last.length > 3) {
      last = last.slice(0, -1);
    }
    if (words.join(" ").length > lines.join(" ").length && !last.endsWith("...")) {
      lines[maxLines - 1] = `${last}...`;
    }
  }
  return lines;
}

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getDefaultCustomScheduleValue(): string {
  const target = new Date(Date.now() + 65 * 60 * 1000);
  const mins = target.getMinutes();
  const rounded = Math.ceil(mins / 5) * 5;
  target.setMinutes(rounded, 0, 0);
  return toLocalDateTimeInputValue(target);
}

function parseAndValidateCustomSchedule(value: string): {
  valid: boolean;
  epochSeconds: number | null;
  error: string | null;
  formattedLocal: string | null;
  relativeText: string | null;
} {
  if (!value) {
    return {
      valid: false,
      epochSeconds: null,
      error: "Please pick both date and time for scheduled publishing.",
      formattedLocal: null,
      relativeText: null,
    };
  }
  const parsed = new Date(value);
  const ms = parsed.getTime();
  if (Number.isNaN(ms)) {
    return {
      valid: false,
      epochSeconds: null,
      error: "Invalid date or time format.",
      formattedLocal: null,
      relativeText: null,
    };
  }

  const nowMs = Date.now();
  const diffMs = ms - nowMs;
  const minDiffMs = 10 * 60 * 1000;
  const maxDiffMs = 30 * 24 * 60 * 60 * 1000;

  if (diffMs < minDiffMs) {
    return {
      valid: false,
      epochSeconds: null,
      error: "Facebook requires scheduled time to be at least 10 minutes in the future.",
      formattedLocal: null,
      relativeText: null,
    };
  }
  if (diffMs > maxDiffMs) {
    return {
      valid: false,
      epochSeconds: null,
      error: "Facebook allows scheduling up to 30 days ahead.",
      formattedLocal: null,
      relativeText: null,
    };
  }

  const totalMinutes = Math.round(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);

  const formattedLocal = parsed.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return {
    valid: true,
    epochSeconds: Math.floor(ms / 1000),
    error: null,
    formattedLocal,
    relativeText: `in ${parts.join(" ")}`,
  };
}

function buildInstantFallbackCaption(
  resource: any,
  tone: string,
  lang: "en" | "bn" = "en",
  includeLinks = false
): string {
  const code = (resource?.course?.code || resource?.courseCode || "SEU").toUpperCase();
  const title = resource?.course?.title || resource?.title || "Course Archive";
  const dept = (resource?.department || resource?.course?.department || "CSE").toUpperCase();
  const typeLabel = formatTypeLabel(resource?.type);
  const sem = formatSemesterDisplay(resource?.semesterName, resource?.academicYear) || "Latest Semester";
  const faculty = resource?.teacher
    ? `${resource.teacher.name}${resource.teacher.initial ? ` [${resource.teacher.initial}]` : ""}`
    : "Department Faculty";
  const courseLink = `${SITE_URL}/courses/${encodeURIComponent(code)}`;

  if (lang === "bn") {
    const footerBn = includeLinks
      ? `সরাসরি কোর্স দেখতে ভিজিট করুন:\n${courseLink}\n\nযোগাযোগ: ${CONTACT_EMAIL}\nফেসবুক পেজ: ${FB_PAGE_URL}\n\n`
      : `যোগাযোগ: ${CONTACT_EMAIL}\n\n`;
    if (tone === "exam") {
      return `পরীক্ষার সেরা প্রস্তুতি — ${code} (${title})!\n\nকোর্স: ${code} — ${title}\nরিসোর্স: ${typeLabel}\nসেমিস্টার: ${sem}\nশিক্ষক: ${faculty}\n\n${footerBn}#NoteLagbe #SEUExamPrep #${code} #${dept} #SoutheastUniversity`;
    }
    return `NoteLagbe-তে নতুন একাডেমিক রিসোর্স যুক্ত হয়েছে!\n\nকোর্স: ${code} — ${title}\nরিসোর্স: ${typeLabel}\nসেমিস্টার: ${sem}\nশিক্ষক: ${faculty}\n\n${footerBn}#NoteLagbe #SEU #${code} #${dept} #SoutheastUniversity`;
  }

  const footerEn = includeLinks
    ? `Access directly:\n${courseLink}\n\nContact: ${CONTACT_EMAIL}\nFacebook Page: ${FB_PAGE_URL}\n\n`
    : `Contact: ${CONTACT_EMAIL}\n\n`;

  if (tone === "exam") {
    return `Exam Prep Alert for ${code}!\n\nCourse: ${code} — ${title}\nResource: ${typeLabel}\nSemester: ${sem}\nInstructor: ${faculty}\n\n${footerEn}#NoteLagbe #SEUExamPrep #${code} #${dept} #SoutheastUniversity`;
  }
  return `New Academic Resource Added on NoteLagbe\n\nCourse: ${code} — ${title}\nResource: ${typeLabel}\nSemester: ${sem}\nInstructor: ${faculty}\n\n${footerEn}#NoteLagbe #SEU #${code} #${dept} #SoutheastUniversity`;
}

function toggleLinksInExistingCaption(
  currentText: string,
  resource: any,
  lang: "en" | "bn",
  nextIncludeLinks: boolean
): string {
  const code = (resource?.course?.code || resource?.courseCode || "SEU").toUpperCase();
  const courseLink = `${SITE_URL}/courses/${encodeURIComponent(code)}`;

  if (!nextIncludeLinks) {
    // Strip Access directly / Facebook Page / raw URLs while preserving the AI caption above & contact email
    const lines = currentText.split(/\r?\n/);
    const filtered = lines.filter((line) => {
      const l = line.trim().toLowerCase();
      if (l.startsWith("access directly:") || l.startsWith("open directly") || l.startsWith("direct link:")) return false;
      if (l.startsWith("facebook page:") || l.startsWith("facebook:") || l.startsWith("ফেসবুক পেজ:")) return false;
      if (l.startsWith("সরাসরি নোট") || l.startsWith("সরাসরি কোর্স")) return false;
      if (/^https?:\/\//i.test(l)) return false;
      return true;
    });
    let result = filtered.join("\n").replace(/https?:\/\/\S+/gi, "").replace(/\n{3,}/g, "\n\n").trim();
    if (!result.includes(CONTACT_EMAIL)) {
      result = `${result}\n\n${lang === "bn" ? "যোগাযোগ" : "Contact"}: ${CONTACT_EMAIL}`;
    }
    return result;
  }

  // Restore Access directly & Facebook Page links cleanly above hashtags/contact
  if (currentText.includes(courseLink)) return currentText;
  const linkBlock =
    lang === "bn"
      ? `সরাসরি কোর্স দেখতে ভিজিট করুন:\n${courseLink}\n\nযোগাযোগ: ${CONTACT_EMAIL}\nফেসবুক পেজ: ${FB_PAGE_URL}`
      : `Access directly:\n${courseLink}\n\nContact: ${CONTACT_EMAIL}\nFacebook Page: ${FB_PAGE_URL}`;

  const contactRegex = lang === "bn" ? /যোগাযোগ:\s*info\.notelagbe@gmail\.com/i : /Contact:\s*info\.notelagbe@gmail\.com/i;
  if (contactRegex.test(currentText)) {
    return currentText.replace(contactRegex, linkBlock);
  }
  return `${currentText.trim()}\n\n${linkBlock}`;
}

export default function FacebookShareModal({
  resource,
  onClose,
  onPublished,
}: FacebookShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [styleIndex, setStyleIndex] = useState<number>(0);
  const [tone, setTone] = useState<"professional" | "exam" | "friendly">("professional");
  const [captionLang, setCaptionLang] = useState<"en" | "bn">("en");
  const [includeLinks, setIncludeLinks] = useState<boolean>(false);
  const [caption, setCaption] = useState<string>("");
  const [captionSource, setCaptionSource] = useState<string>("smart_template");
  const [generatingAi, setGeneratingAi] = useState<boolean>(false);
  const [publishMode, setPublishMode] = useState<"now" | "schedule">("now");
  const [scheduleChoice, setScheduleChoice] = useState<string>("120");
  const [customScheduleDateTime, setCustomScheduleDateTime] = useState<string>(() =>
    getDefaultCustomScheduleValue()
  );
  const [publishing, setPublishing] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [fbConfig, setFbConfig] = useState<{ configured: boolean; pageIdMasked?: string } | null>(null);

  const drawThumbnail = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !resource) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const palette = PALETTES[styleIndex % PALETTES.length];
    const layoutIdx = Math.floor(styleIndex / PALETTES.length) % LAYOUTS.length;

    const code = (resource?.course?.code || resource?.courseCode || "SEU").toUpperCase();
    const courseTitle = resource?.course?.title || resource?.title || "Course Archive";
    const typeLabel = formatTypeLabel(resource?.type).toUpperCase();
    const dept = (resource?.department || resource?.course?.department || "CSE").toUpperCase();
    const semester = formatSemesterDisplay(resource?.semesterName, resource?.academicYear) || "Current Semester";
    const faculty = resource?.teacher
      ? `${resource.teacher.name}${resource.teacher.initial ? ` [${resource.teacher.initial}]` : ""}`
      : "Department Faculty";

    // Base background gradient
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, palette.bg1);
    grad.addColorStop(1, palette.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Architectural layout shapes (5 distinct geometries x 6 palettes = 30 designs)
    ctx.save();
    if (layoutIdx === 0) {
      // Diagonal Split
      ctx.fillStyle = palette.badgeBg;
      ctx.beginPath();
      ctx.moveTo(W * 0.62, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, H);
      ctx.lineTo(W * 0.44, H);
      ctx.closePath();
      ctx.fill();
    } else if (layoutIdx === 1) {
      // Academic Grid
      ctx.strokeStyle = "rgba(255,255,255,0.065)";
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y < H; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    } else if (layoutIdx === 2) {
      // Orbital Spotlight
      const rad = ctx.createRadialGradient(W * 0.82, H * 0.28, 30, W * 0.82, H * 0.28, 440);
      rad.addColorStop(0, palette.badgeBg);
      rad.addColorStop(1, "transparent");
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.28, 175, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.28, 255, 0, Math.PI * 2);
      ctx.stroke();
    } else if (layoutIdx === 3) {
      // Minimalist Accent Spine
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, 0, 20, H);
      ctx.fillStyle = palette.badgeBg;
      ctx.fillRect(20, 0, 10, H);
    } else {
      // Editorial Frame
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 3;
      roundRect(ctx, 26, 26, W - 52, H - 52, 24);
      ctx.stroke();
      ctx.fillStyle = palette.badgeBg;
      ctx.beginPath();
      ctx.arc(W - 90, 90, 140, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Safe horizontal margins (64px each side => 1072px safe content width)
    const padX = 64;
    const safeW = W - padX * 2;

    // Top Brand Pill (Left)
    ctx.fillStyle = "rgba(255,255,255,0.11)";
    roundRect(ctx, padX, 48, 326, 46, 23);
    ctx.fill();
    ctx.fillStyle = palette.accent2;
    ctx.beginPath();
    ctx.arc(padX + 26, 71, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F8FAFC";
    ctx.font = "bold 20px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("NoteLagbe • SEU Archive", padX + 46, 78);

    // Top Type Pill (Right - dynamically sized so text never clips)
    ctx.font = "800 19px system-ui, -apple-system, Segoe UI, sans-serif";
    const typeTextW = ctx.measureText(typeLabel).width;
    const badgeW = Math.min(380, Math.max(210, typeTextW + 48));
    const badgeX = W - padX - badgeW;
    ctx.fillStyle = palette.accent;
    roundRect(ctx, badgeX, 48, badgeW, 46, 14);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "center";
    ctx.fillText(typeLabel, badgeX + badgeW / 2, 78);
    ctx.textAlign = "left";

    // Course Code Hero
    ctx.fillStyle = palette.accent2;
    ctx.font = "900 78px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(code, padX, 186);

    // Course Title (Safe multi-line wrapping up to 2 lines so nothing clips)
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 40px system-ui, -apple-system, Segoe UI, sans-serif";
    const titleLines = wrapCanvasLines(ctx, courseTitle, safeW, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, padX, 246 + idx * 50);
    });

    // Divider below title
    const cardTop = titleLines.length > 1 ? 352 : 318;
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(padX, cardTop - 22, safeW, 2);

    // Metadata Card (Course Instructor + Semester & Dept)
    const cardH = 124;
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    roundRect(ctx, padX, cardTop, safeW, cardH, 20);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, padX, cardTop, safeW, cardH, 20);
    ctx.stroke();

    const colSplit = padX + Math.round(safeW * 0.6);
    ctx.fillStyle = "#94A3B8";
    ctx.font = "700 17px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("COURSE INSTRUCTOR", padX + 28, cardTop + 38);
    ctx.fillText("SEMESTER & DEPT", colSplit, cardTop + 38);

    ctx.fillStyle = "#F8FAFC";
    ctx.font = "700 26px system-ui, -apple-system, Segoe UI, sans-serif";
    const facultySafe = wrapCanvasLines(ctx, faculty, colSplit - (padX + 48), 1)[0];
    ctx.fillText(facultySafe, padX + 28, cardTop + 82);

    const semSafe = wrapCanvasLines(ctx, `${semester} • ${dept}`, W - padX - 24 - colSplit, 1)[0];
    ctx.fillText(semSafe, colSplit, cardTop + 82);

    // Bottom Contact + Facebook Page + Website Bar (No "Verified Question Papers..." text!)
    const footerY = 562;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(padX, footerY - 38, safeW, 1.5);

    ctx.fillStyle = "#E2E8F0";
    ctx.font = "600 19px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(`Email: ${CONTACT_EMAIL}   •   FB Page: NoteLagbe`, padX, footerY);

    ctx.fillStyle = palette.accent2;
    ctx.font = "700 19px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(SITE_HOST, W - padX, footerY);
    ctx.textAlign = "left";
  }, [resource, styleIndex]);

  const requestAiCaption = useCallback(
    async (
      selectedTone: "professional" | "exam" | "friendly",
      selectedLang: "en" | "bn",
      withLinks: boolean,
      manualTrigger = false
    ) => {
      if (!resource?.id) return;
      setGeneratingAi(true);
      try {
        // 1. Try fast Vercel Next.js Gemini route first (< 1s)
        const token = getToken();
        if (token) {
          try {
            const vercelRes = await fetch("/api/ai/facebook-caption", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                courseCode: resource?.course?.code || resource?.courseCode || "SEU",
                courseTitle: resource?.course?.title || resource?.title || "Course Archive",
                materialTitle: resource?.title || "",
                materialType: formatTypeLabel(resource?.type),
                faculty: resource?.teacher
                  ? `${resource.teacher.name}${resource.teacher.initial ? ` [${resource.teacher.initial}]` : ""}`
                  : "Department Faculty",
                semester: formatSemesterDisplay(resource?.semesterName, resource?.academicYear) || "Current Semester",
                department: resource?.department || resource?.course?.department || "CSE",
                tone: selectedTone,
                language: selectedLang,
                includeLinks: withLinks,
              }),
            });
            if (vercelRes.ok) {
              const vData = await vercelRes.json();
              if (vData?.source === "gemini_ai" && vData?.caption) {
                setCaption(vData.caption);
                setCaptionSource("gemini_ai");
                if (manualTrigger) {
                  toast.success(
                    selectedLang === "bn"
                      ? "✨ Gemini AI দিয়ে বাংলা ক্যাপশন তৈরি হয়েছে!"
                      : "✨ Gemini AI caption generated!"
                  );
                }
                return;
              }
            }
          } catch {}
        }

        // 2. Fallback to Render Spring Boot Gemini endpoint
        const res = await api.admin.generateFacebookCaption(resource.id, {
          tone: selectedTone,
          language: selectedLang,
          includeLinks: withLinks,
          siteBaseUrl: SITE_URL,
        });
        if (res?.caption) {
          setCaption(res.caption);
          setCaptionSource(res.source || "gemini_ai");
          if (manualTrigger) {
            if (res.source === "gemini_ai") {
              toast.success(
                selectedLang === "bn"
                  ? "✨ Gemini AI দিয়ে বাংলা ক্যাপশন তৈরি হয়েছে!"
                  : "✨ Gemini AI caption generated!"
              );
            } else if (res.geminiConfigured === false) {
              toast.error("GEMINI_API_KEY is missing on backend — using smart template");
            } else {
              toast.error(
                res.aiError
                  ? `Gemini AI failed: ${res.aiError}`
                  : "Gemini AI returned empty response — using smart template"
              );
            }
          }
        }
      } catch (err: any) {
        setCaption(buildInstantFallbackCaption(resource, selectedTone, selectedLang, withLinks));
        setCaptionSource("smart_template");
        if (manualTrigger) {
          toast.error(err?.message || "Could not reach Gemini AI endpoint — using smart template");
        }
      } finally {
        setGeneratingAi(false);
      }
    },
    [resource]
  );

  useEffect(() => {
    if (!resource) return;
    setStyleIndex(Math.floor(Math.random() * TOTAL_STYLES));
    setCaptionLang("en");
    setTone("professional");
    setIncludeLinks(false);
    setCaption(buildInstantFallbackCaption(resource, "professional", "en", false));
    setCaptionSource("smart_template");
    setPublishMode("now");
    setScheduleChoice("120");
    setCustomScheduleDateTime(getDefaultCustomScheduleValue());
    void requestAiCaption("professional", "en", false, false);
    api.admin
      .getFacebookStatus()
      .then((res) => setFbConfig(res))
      .catch(() => setFbConfig({ configured: false }));
  }, [resource, requestAiCaption]);

  useEffect(() => {
    drawThumbnail();
  }, [drawThumbnail]);

  if (!resource) return null;

  const palette = PALETTES[styleIndex % PALETTES.length];
  const layoutName = LAYOUTS[Math.floor(styleIndex / PALETTES.length) % LAYOUTS.length];
  const courseCode = (resource?.course?.code || resource?.courseCode || "SEU").toUpperCase();

  const handleShuffle = () => {
    let next = Math.floor(Math.random() * TOTAL_STYLES);
    if (next === styleIndex) next = (next + 1) % TOTAL_STYLES;
    setStyleIndex(next);
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `${courseCode}-fb-thumbnail.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    toast.success("Thumbnail PNG downloaded!");
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      toast.success("Caption copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy caption");
    }
  };

  const customScheduleValidation =
    publishMode === "schedule" && scheduleChoice === "custom"
      ? parseAndValidateCustomSchedule(customScheduleDateTime)
      : null;

  const isScheduleInvalid = Boolean(
    publishMode === "schedule" &&
      scheduleChoice === "custom" &&
      customScheduleValidation &&
      !customScheduleValidation.valid
  );

  const handlePublish = async () => {
    if (!canvasRef.current || !resource?.id) return;
    if (!caption.trim()) {
      toast.error("Please enter a caption before publishing.");
      return;
    }

    let scheduleOffsetMinutes: number | null = null;
    let scheduledPublishTimeEpoch: number | null = null;

    if (publishMode === "schedule") {
      if (scheduleChoice === "custom") {
        const check = parseAndValidateCustomSchedule(customScheduleDateTime);
        if (!check.valid || !check.epochSeconds) {
          toast.error(check.error || "Invalid custom schedule date & time.");
          return;
        }
        scheduledPublishTimeEpoch = check.epochSeconds;
      } else {
        scheduleOffsetMinutes = Number(scheduleChoice) || 120;
      }
    }

    setPublishing(true);
    try {
      // Export high-quality JPEG (~80KB vs ~1MB PNG) for 10x faster upload & Facebook Graph API publishing
      const imageBase64 = canvasRef.current.toDataURL("image/jpeg", 0.92);
      const res = await api.admin.publishResourceToFacebook(resource.id, {
        caption: caption.trim(),
        imageBase64,
        scheduleOffsetMinutes,
        scheduledPublishTimeEpoch,
      });
      toast.success(res?.message || "Published to NoteLagbe Facebook Page!");
      onPublished?.(resource.id, res.postId, res.fbPostedAt);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to publish to Facebook Page");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && !publishing) onClose();
      }}
    >
      <div className="w-full max-w-5xl rounded-3xl bg-white dark:bg-[#0c1427] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#1877F2]/15 text-[#1877F2] border border-[#1877F2]/30 flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                  Share to NoteLagbe Facebook Page
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  SUPER_ADMIN
                </span>
                {resource.fbPostId && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Previously Shared
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {courseCode} • {resource.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={publishing}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: 30-Style Thumbnail Studio */}
          <div className="lg:col-span-7 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  Thumbnail Preview ({TOTAL_STYLES} Designs)
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Style <span className="font-mono font-bold text-slate-700 dark:text-slate-200">#{styleIndex + 1} / {TOTAL_STYLES}</span> — {palette.name} • {layoutName}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setStyleIndex((s) => (s + TOTAL_STYLES - 1) % TOTAL_STYLES)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Previous Style"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setStyleIndex((s) => (s + 1) % TOTAL_STYLES)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Next Style"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleShuffle}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 shadow-lg">
              <canvas ref={canvasRef} width={1200} height={630} className="w-full h-auto block" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>1200 × 630 px • Facebook Mobile &amp; Desktop Safe Margins</span>
              <span>Contact &amp; Page Footer Included</span>
            </div>
          </div>

          {/* Right: Gemini AI Caption & Publish */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Post Caption</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400 border border-purple-500/30 font-semibold">
                      {captionSource === "gemini_ai" ? "Gemini AI" : "Smart Template"}
                    </span>
                  </span>

                  {/* Compact EN / বাংলা Toggle */}
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 p-0.5 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => {
                        setCaptionLang("en");
                        setCaption(buildInstantFallbackCaption(resource, tone, "en", includeLinks));
                        void requestAiCaption(tone, "en", includeLinks, false);
                      }}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        captionLang === "en"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCaptionLang("bn");
                        setCaption(buildInstantFallbackCaption(resource, tone, "bn", includeLinks));
                        void requestAiCaption(tone, "bn", includeLinks, false);
                      }}
                      className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                        captionLang === "bn"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={tone}
                    onChange={(e) => {
                      const nextTone = e.target.value as "professional" | "exam" | "friendly";
                      setTone(nextTone);
                      setCaption(buildInstantFallbackCaption(resource, nextTone, captionLang, includeLinks));
                      void requestAiCaption(nextTone, captionLang, includeLinks, false);
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <option value="professional">Professional</option>
                    <option value="exam">Exam Prep</option>
                    <option value="friendly">Student Friendly</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void requestAiCaption(tone, captionLang, includeLinks, true)}
                    disabled={generatingAi}
                    className="px-2.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    title="Regenerate caption using Gemini AI"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${generatingAi ? "animate-spin" : ""}`} />
                    <span>{generatingAi ? "AI..." : "AI Rewrite"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextLinks = !includeLinks;
                      setIncludeLinks(nextLinks);
                      setCaption((prev) => toggleLinksInExistingCaption(prev, resource, captionLang, nextLinks));
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1 transition-all cursor-pointer ${
                      includeLinks
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/25"
                        : "bg-slate-200/70 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                    title={
                      includeLinks
                        ? "Links ON: Course URL & Facebook Page link included (Click to hide for higher organic reach)"
                        : "Links OFF: Links removed for higher organic reach — Contact email only"
                    }
                  >
                    {includeLinks ? <Link2 className="w-3.5 h-3.5" /> : <Link2Off className="w-3.5 h-3.5" />}
                    <span>{includeLinks ? "Links: ON" : "Links: OFF"}</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={8}
                  className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Publish Timing
                    </label>
                    <select
                      value={publishMode}
                      onChange={(e) => setPublishMode(e.target.value as "now" | "schedule")}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      <option value="now">Publish Immediately</option>
                      <option value="schedule">Schedule Later</option>
                    </select>
                  </div>
                  <div className={publishMode === "schedule" ? "" : "opacity-45 pointer-events-none"}>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Schedule Time / Preset
                    </label>
                    <select
                      value={scheduleChoice}
                      onChange={(e) => {
                        const val = e.target.value;
                        setScheduleChoice(val);
                        if (val === "custom" && !customScheduleDateTime) {
                          setCustomScheduleDateTime(getDefaultCustomScheduleValue());
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white"
                    >
                      <option value="30">+30 Minutes</option>
                      <option value="120">+2 Hours</option>
                      <option value="360">+6 Hours</option>
                      <option value="720">+12 Hours</option>
                      <option value="1440">+24 Hours (Tomorrow)</option>
                      <option value="custom">Manual Date &amp; Time...</option>
                    </select>
                  </div>
                </div>

                {publishMode === "schedule" && scheduleChoice === "custom" && (
                  <div className="p-3 rounded-2xl border border-blue-500/30 bg-blue-500/5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="fb-custom-schedule-input"
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-300 inline-flex items-center gap-1.5"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Pick Exact Date &amp; Time</span>
                      </label>
                      {customScheduleValidation?.valid && customScheduleValidation.relativeText && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                          {customScheduleValidation.relativeText}
                        </span>
                      )}
                    </div>
                    <input
                      id="fb-custom-schedule-input"
                      type="datetime-local"
                      value={customScheduleDateTime}
                      min={toLocalDateTimeInputValue(new Date(Date.now() + 10 * 60 * 1000))}
                      max={toLocalDateTimeInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))}
                      onChange={(e) => setCustomScheduleDateTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                    />
                    {customScheduleValidation?.error ? (
                      <p className="text-[11px] font-medium text-amber-500">
                        {customScheduleValidation.error}
                      </p>
                    ) : customScheduleValidation?.formattedLocal ? (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Will publish automatically on{" "}
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          {customScheduleValidation.formattedLocal}
                        </span>{" "}
                        (min 10m, max 30d).
                      </p>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              {fbConfig && !fbConfig.configured && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                  <span>
                    Set <code className="font-mono font-bold">FACEBOOK_PAGE_ID</code> &amp;{" "}
                    <code className="font-mono font-bold">FACEBOOK_PAGE_ACCESS_TOKEN</code> on your backend host to enable 1-click live publishing.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handlePublish}
                disabled={publishing || !fbConfig?.configured || isScheduleInvalid}
                className="w-full py-3 px-4 rounded-2xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-55 text-white text-xs font-black tracking-wide transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-600/25"
              >
                {publishing ? (
                  <>
                    <Clock className="w-4 h-4 animate-spin" />
                    <span>{publishMode === "schedule" ? "Scheduling..." : "Publishing to Facebook..."}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {publishMode === "schedule"
                        ? "Schedule Post on NoteLagbe Page"
                        : "Publish Post to NoteLagbe Page"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
