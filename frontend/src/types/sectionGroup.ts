export type RetentionPolicy = "1_SEMESTER" | "6_MONTHS" | "1_YEAR" | "MANUAL" | "NEVER";

export interface SectionGroupItem {
  id: string;
  department: string;
  courseCode: string;
  sectionNumber: string;
  fullSectionCode: string;
  courseTitle: string;
  semester: string;
  facultyInitial: string;
  facultyName: string;
  facultyEmail?: string;
  facultyAvatar?: string;
  groupPlatform: "whatsapp" | "messenger" | "telegram" | "discord" | "classroom" | "other";
  groupLink: string;
  description?: string;
  memberCount: number; // Real click/join counter
  isVerified?: boolean;
  expiresAt?: string | null; // ISO timestamp for auto-deletion
  createdAt: string;
  updatedAt?: string;
}

export interface RetentionConfig {
  policy: RetentionPolicy;
  manualMonths?: number;
  manualExpiryDate?: string | null; // YYYY-MM-DD
}

// Platform detector
export function detectPlatform(url: string): SectionGroupItem["groupPlatform"] {
  const clean = (url || "").toLowerCase().trim();
  if (clean.includes("chat.whatsapp.com") || clean.includes("wa.me") || clean.includes("whatsapp.com")) {
    return "whatsapp";
  }
  if (clean.includes("m.me") || clean.includes("messenger.com") || clean.includes("facebook.com")) {
    return "messenger";
  }
  if (clean.includes("t.me") || clean.includes("telegram.me") || clean.includes("telegram.dog")) {
    return "telegram";
  }
  if (clean.includes("discord.gg") || clean.includes("discord.com")) {
    return "discord";
  }
  if (clean.includes("classroom.google.com")) {
    return "classroom";
  }
  return "other";
}
