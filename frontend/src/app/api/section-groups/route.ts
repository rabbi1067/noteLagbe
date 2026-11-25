import { NextRequest, NextResponse } from "next/server";
import defaultGroups from "@/data/defaultSectionGroups.json";
import { checkSlidingWindowRateLimit, getClientIdentifier } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

export type RetentionPolicy = "1_SEMESTER" | "1_YEAR" | "2_YEARS" | "NEVER";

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

// Global server memory store (starts empty / clean)
let inMemorySectionGroups: SectionGroupItem[] = [];
let activeRetentionPolicy: RetentionPolicy = "1_YEAR"; // Default 1 year auto-retention

// Sanitize inputs (strip script tags and HTML)
function sanitizeText(str: string): string {
  if (!str) return "";
  return str.replace(/<[^>]*>?/gm, "").trim();
}

// Calculate expiration date based on retention policy
function calculateExpiry(policy: RetentionPolicy): string | null {
  const now = new Date();
  if (policy === "1_SEMESTER") {
    now.setMonth(now.getMonth() + 4); // 4 months
    return now.toISOString();
  }
  if (policy === "1_YEAR") {
    now.setFullYear(now.getFullYear() + 1); // 1 year
    return now.toISOString();
  }
  if (policy === "2_YEARS") {
    now.setFullYear(now.getFullYear() + 2); // 2 years
    return now.toISOString();
  }
  return null; // NEVER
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

// Auto-purge expired section groups
function purgeExpiredGroups(): number {
  if (activeRetentionPolicy === "NEVER") return 0;
  const nowIso = new Date().toISOString();
  const initialCount = inMemorySectionGroups.length;
  inMemorySectionGroups = inMemorySectionGroups.filter((g) => {
    if (!g.expiresAt) return true;
    return g.expiresAt > nowIso;
  });
  return initialCount - inMemorySectionGroups.length;
}

// =========================================================================
// 1. GET: Fetch Section Groups with Live Search & Policy
// =========================================================================
export async function GET(request: NextRequest) {
  // Purge any expired items on read
  purgeExpiredGroups();

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.toLowerCase().trim() || "";
  const department = searchParams.get("department")?.trim().toUpperCase();
  const semester = searchParams.get("semester")?.trim();

  let filtered = [...inMemorySectionGroups];

  if (department && department !== "ALL") {
    filtered = filtered.filter(
      (g) => g.department?.toUpperCase() === department
    );
  }

  if (semester && semester !== "ALL") {
    filtered = filtered.filter(
      (g) => g.semester?.toLowerCase() === semester.toLowerCase()
    );
  }

  if (query) {
    filtered = filtered.filter((g) => {
      const q = query.replace(/^\.+/, "");
      return (
        g.fullSectionCode.toLowerCase().includes(query) ||
        g.courseCode.toLowerCase().includes(query) ||
        g.sectionNumber.toLowerCase() === q ||
        g.courseTitle.toLowerCase().includes(query) ||
        g.facultyInitial.toLowerCase().includes(query) ||
        g.facultyName.toLowerCase().includes(query) ||
        (g.facultyEmail && g.facultyEmail.toLowerCase().includes(query)) ||
        g.semester.toLowerCase().includes(query) ||
        g.department.toLowerCase().includes(query)
      );
    });
  }

  return NextResponse.json({
    success: true,
    count: filtered.length,
    groups: filtered,
    retentionPolicy: activeRetentionPolicy,
  });
}

// =========================================================================
// 2. POST: Add Section Group with Rate Limit & Strict Validations
// =========================================================================
export async function POST(request: NextRequest) {
  try {
    // 1. Rate Limiting Protection (Max 6 requests per min per IP to prevent spam attacks)
    const clientIp = getClientIdentifier(request);
    const rateLimit = checkSlidingWindowRateLimit(clientIp, {
      maxRequests: 6,
      windowMs: 60_000,
      keyPrefix: "sec-group-post",
    });

    if (!rateLimit.success) {
      return NextResponse.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: `স্প্যাম প্রতিরোধে প্রতি মিনিটে সর্বোচ্চ ৬টি সেকশন যোগ করা যাবে। অনুগ্রহ করে ${rateLimit.retryAfterSeconds} সেকেন্ড পর চেষ্টা করুন। (Rate limit exceeded)`,
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const {
      department,
      courseCode,
      sectionNumber,
      courseTitle,
      semester,
      facultyInitial,
      facultyName,
      facultyEmail,
      facultyAvatar,
      groupLink,
      groupPlatform,
      description,
    } = body;

    // 2. Mandatory Fields Validation
    if (!courseCode || !sectionNumber || !courseTitle || !semester || !facultyInitial || !facultyName || !groupLink) {
      return NextResponse.json(
        {
          success: false,
          error: "MISSING_FIELDS",
          message: "Please fill in all mandatory fields: Course, Section Number, Course Title, Semester, Faculty Initial, Faculty Name, and Group Link.",
        },
        { status: 400 }
      );
    }

    // 3. Normalization & Sanitization
    const cleanCode = sanitizeText(courseCode).toUpperCase().replace(/\s+/g, "").slice(0, 15);
    const cleanSection = sanitizeText(String(sectionNumber)).replace(/^\.+/, "").slice(0, 3);
    const cleanSem = sanitizeText(semester).slice(0, 30);
    const cleanInitial = sanitizeText(facultyInitial).toUpperCase().replace(/[\[\]]/g, "").slice(0, 10);
    const cleanFacultyName = sanitizeText(facultyName).slice(0, 80);
    const cleanCourseTitle = sanitizeText(courseTitle).slice(0, 120);
    const cleanLink = sanitizeText(groupLink).slice(0, 300);
    const fullSectionCode = `${cleanCode}.${cleanSection}`;

    // 4. Strict Numeric & Format Validation
    if (!/^\d{1,3}$/.test(cleanSection)) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_SECTION",
          message: "Section number must be a valid number up to 3 digits (e.g. 1 to 999).",
        },
        { status: 400 }
      );
    }

    if (!/^https?:\/\//i.test(cleanLink) || cleanLink.length < 10) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_LINK",
          message: "Please enter a valid URL (starting with http:// or https://, minimum 10 characters).",
        },
        { status: 400 }
      );
    }

    // 5. Duplicate Check (courseCode + sectionNumber + semester)
    const existingIndex = inMemorySectionGroups.findIndex(
      (g) =>
        g.courseCode.toUpperCase() === cleanCode &&
        g.sectionNumber === cleanSection &&
        g.semester.toLowerCase() === cleanSem.toLowerCase()
    );

    if (existingIndex !== -1) {
      const existing = inMemorySectionGroups[existingIndex];
      return NextResponse.json(
        {
          success: false,
          error: "DUPLICATE_SECTION",
          message: `Section group for ${fullSectionCode} (${cleanSem}) already exists! Duplicate entry is not allowed.`,
          existingGroup: existing,
        },
        { status: 409 }
      );
    }

    // 6. Platform Detection & Expiry Calculation
    const detectedPlatform =
      groupPlatform && groupPlatform !== "auto"
        ? groupPlatform
        : detectPlatform(cleanLink);

    const initialDefaultDesc = `Official classroom discussion, study materials & announcements for ${cleanSem} Section ${cleanSection}.`;
    const finalDescription = description && description.trim().length > 0
      ? sanitizeText(description).slice(0, 180)
      : initialDefaultDesc;

    const expiresAt = calculateExpiry(activeRetentionPolicy);

    // 7. Construct Item (Starts at 0 clicks)
    const newGroup: SectionGroupItem = {
      id: `sec-${cleanCode.toLowerCase()}-${cleanSection}-${Date.now()}`,
      department: (department || "CSE").toUpperCase().trim(),
      courseCode: cleanCode,
      sectionNumber: cleanSection,
      fullSectionCode,
      courseTitle: cleanCourseTitle,
      semester: cleanSem,
      facultyInitial: cleanInitial,
      facultyName: cleanFacultyName,
      facultyEmail: facultyEmail ? sanitizeText(facultyEmail) : undefined,
      facultyAvatar: facultyAvatar ? sanitizeText(facultyAvatar) : undefined,
      groupPlatform: detectedPlatform,
      groupLink: cleanLink,
      description: finalDescription,
      memberCount: 0, // Starts at 0 real clicks
      isVerified: true,
      expiresAt,
      createdAt: new Date().toISOString(),
    };

    inMemorySectionGroups.unshift(newGroup);

    return NextResponse.json({
      success: true,
      group: newGroup,
      groups: inMemorySectionGroups,
    });
  } catch (error: any) {
    console.error("Failed to add section group:", error);
    return NextResponse.json(
      {
        success: false,
        error: "SERVER_ERROR",
        message: error?.message || "Failed to add section group",
      },
      { status: 500 }
    );
  }
}

// =========================================================================
// 3. PATCH: Real Click Tracking & Admin Update
// =========================================================================
export async function PATCH(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");
    const id = searchParams.get("id");

    // Action A: Real Click Tracker (When student clicks Join Group)
    if (action === "click" && id) {
      const idx = inMemorySectionGroups.findIndex((g) => g.id === id);
      if (idx !== -1) {
        inMemorySectionGroups[idx].memberCount = (inMemorySectionGroups[idx].memberCount || 0) + 1;
        return NextResponse.json({
          success: true,
          action: "click",
          id,
          memberCount: inMemorySectionGroups[idx].memberCount,
        });
      }
      return NextResponse.json({ success: false, error: "NOT_FOUND" }, { status: 404 });
    }

    // Action B: Admin Retention Policy Update
    if (action === "retention") {
      const body = await request.json();
      const { policy } = body;
      if (["1_SEMESTER", "1_YEAR", "2_YEARS", "NEVER"].includes(policy)) {
        activeRetentionPolicy = policy as RetentionPolicy;
        return NextResponse.json({
          success: true,
          retentionPolicy: activeRetentionPolicy,
        });
      }
      return NextResponse.json({ success: false, error: "INVALID_POLICY" }, { status: 400 });
    }

    // Action C: Admin Group Edit / Update
    const body = await request.json();
    const targetId = id || body.id;
    if (!targetId) {
      return NextResponse.json({ success: false, error: "ID_REQUIRED" }, { status: 400 });
    }

    const idx = inMemorySectionGroups.findIndex((g) => g.id === targetId);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: "GROUP_NOT_FOUND" }, { status: 404 });
    }

    const current = inMemorySectionGroups[idx];
    const updatedCode = body.courseCode ? sanitizeText(body.courseCode).toUpperCase().replace(/\s+/g, "") : current.courseCode;
    const updatedSection = body.sectionNumber ? sanitizeText(String(body.sectionNumber)).replace(/^\.+/, "") : current.sectionNumber;
    const updatedSemester = body.semester ? sanitizeText(body.semester) : current.semester;

    // Check duplicate if key fields changed
    if (updatedCode !== current.courseCode || updatedSection !== current.sectionNumber || updatedSemester !== current.semester) {
      const dup = inMemorySectionGroups.find(
        (g) =>
          g.id !== targetId &&
          g.courseCode.toUpperCase() === updatedCode &&
          g.sectionNumber === updatedSection &&
          g.semester.toLowerCase() === updatedSemester.toLowerCase()
      );
      if (dup) {
        return NextResponse.json(
          {
            success: false,
            error: "DUPLICATE_SECTION",
            message: `Section ${updatedCode}.${updatedSection} (${updatedSemester}) already exists!`,
          },
          { status: 409 }
        );
      }
    }

    const updatedLink = body.groupLink ? sanitizeText(body.groupLink) : current.groupLink;

    inMemorySectionGroups[idx] = {
      ...current,
      department: body.department ? sanitizeText(body.department).toUpperCase() : current.department,
      courseCode: updatedCode,
      sectionNumber: updatedSection,
      fullSectionCode: `${updatedCode}.${updatedSection}`,
      courseTitle: body.courseTitle ? sanitizeText(body.courseTitle) : current.courseTitle,
      semester: updatedSemester,
      facultyInitial: body.facultyInitial ? sanitizeText(body.facultyInitial).toUpperCase() : current.facultyInitial,
      facultyName: body.facultyName ? sanitizeText(body.facultyName) : current.facultyName,
      facultyEmail: body.facultyEmail !== undefined ? sanitizeText(body.facultyEmail) : current.facultyEmail,
      groupLink: updatedLink,
      groupPlatform: body.groupLink ? detectPlatform(updatedLink) : current.groupPlatform,
      description: body.description !== undefined ? sanitizeText(body.description) : current.description,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({
      success: true,
      group: inMemorySectionGroups[idx],
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Failed to update" }, { status: 500 });
  }
}

// =========================================================================
// 4. DELETE: Single Group Delete & Bulk Expired Clean
// =========================================================================
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");
    const id = searchParams.get("id");

    // Action A: Clean all expired groups
    if (action === "clean_expired") {
      const deletedCount = purgeExpiredGroups();
      return NextResponse.json({
        success: true,
        deletedCount,
        remainingCount: inMemorySectionGroups.length,
      });
    }

    // Action B: Single Group Delete
    if (!id) {
      return NextResponse.json({ success: false, error: "ID_REQUIRED" }, { status: 400 });
    }

    const idx = inMemorySectionGroups.findIndex((g) => g.id === id);
    if (idx === -1) {
      return NextResponse.json({ success: false, error: "NOT_FOUND" }, { status: 404 });
    }

    const deleted = inMemorySectionGroups.splice(idx, 1)[0];

    return NextResponse.json({
      success: true,
      deletedGroup: deleted,
      remainingCount: inMemorySectionGroups.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Delete failed" }, { status: 500 });
  }
}
