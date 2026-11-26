import { NextRequest, NextResponse } from "next/server";
import { checkSlidingWindowRateLimit, getClientIdentifier } from "@/lib/rateLimit";
import { verifyApiAuth } from "@/lib/authVerification";
import { getCurrentAcademicSemester } from "@/lib/academicSemester";
import { resolveBackendBaseUrl } from "@/lib/backendUrl";
import {
  SectionGroupItem,
  RetentionPolicy,
  RetentionConfig,
  detectPlatform,
} from "@/types/sectionGroup";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export type { SectionGroupItem, RetentionPolicy, RetentionConfig };
export { detectPlatform };

// Durable file persistence
function getTmpFilePath(): string {
  return path.join("/tmp", "persistedSectionGroups.json");
}

function getLocalFilePath(): string {
  return path.join(process.cwd(), "src/data/persistedSectionGroups.json");
}

// Deduplicate in-memory / stored section groups:
// Rule: Same Course + Same Section + Same Faculty is duplicate (different faculty with same section is allowed)
function deduplicateGroups(groups: SectionGroupItem[]): SectionGroupItem[] {
  if (!Array.isArray(groups)) return [];
  const seenFaculty = new Set<string>();
  const deduped: SectionGroupItem[] = [];

  for (const g of groups) {
    const code = (g.courseCode || "").toUpperCase().replace(/\s+/g, "").trim();
    const sec = String(g.sectionNumber || "").replace(/^\.+/, "").trim();
    const fac = (g.facultyInitial || "").toUpperCase().trim();

    if (!code || !sec) continue;

    // Key: Course + Section + Faculty
    const facKey = fac ? `${code}__${sec}__${fac}` : `${code}__${sec}__${g.id}`;

    if (facKey && seenFaculty.has(facKey)) {
      continue; // Skip duplicate!
    }

    if (facKey) seenFaculty.add(facKey);
    deduped.push(g);
  }

  return deduped;
}

function loadStorage(): { groups: SectionGroupItem[]; config: RetentionConfig } {
  try {
    const tmpPath = getTmpFilePath();
    if (fs.existsSync(tmpPath)) {
      const parsed = JSON.parse(fs.readFileSync(tmpPath, "utf-8"));
      if (Array.isArray(parsed?.groups)) {
        return {
          groups: deduplicateGroups(parsed.groups),
          config: parsed.config || { policy: "1_YEAR" },
        };
      }
    }
  } catch {}

  try {
    const localPath = getLocalFilePath();
    if (fs.existsSync(localPath)) {
      const parsed = JSON.parse(fs.readFileSync(localPath, "utf-8"));
      if (Array.isArray(parsed?.groups)) {
        return {
          groups: deduplicateGroups(parsed.groups),
          config: parsed.config || { policy: "1_YEAR" },
        };
      }
    }
  } catch {}

  return { groups: [], config: { policy: "1_YEAR" } };
}

function saveStorage(groups: SectionGroupItem[], config: RetentionConfig) {
  const deduped = deduplicateGroups(groups);
  const data = JSON.stringify({ groups: deduped, config, updatedAt: new Date().toISOString() }, null, 2);
  try {
    fs.writeFileSync(getTmpFilePath(), data, "utf-8");
  } catch {}
  try {
    fs.writeFileSync(getLocalFilePath(), data, "utf-8");
  } catch {}
}

// Global server memory state (hydrated on boot)
const initialLoaded = loadStorage();
let inMemorySectionGroups: SectionGroupItem[] = deduplicateGroups(initialLoaded.groups);
let activeRetentionConfig: RetentionConfig = initialLoaded.config;

// Sanitize inputs
function sanitizeText(str: string): string {
  if (!str) return "";
  return str.replace(/<[^>]*>?/gm, "").trim();
}

// Parse semester e.g. "Fall 2026", "Summer 2026", "Spring 2026" into a comparable weight
function getSemesterWeight(semStr: string): number {
  if (!semStr) return 0;
  const match = semStr.match(/(Spring|Summer|Fall)\s*(\d{4})/i);
  if (!match) return 0;
  const season = match[1].toLowerCase();
  const year = parseInt(match[2], 10);
  const seasonScore = season === "spring" ? 1 : season === "summer" ? 2 : 3;
  return year * 10 + seasonScore;
}

// Determine if a group is expired based on the active retention config
function isGroupExpired(group: SectionGroupItem, config: RetentionConfig): boolean {
  if (config.policy === "NEVER") return false;

  const now = new Date();
  const created = new Date(group.createdAt || now);

  // Policy 1: 1 Semester (Only current running semester is kept; past semesters are expired)
  if (config.policy === "1_SEMESTER") {
    const currentSem = getCurrentAcademicSemester(now);
    const currentWeight = getSemesterWeight(currentSem);
    const groupWeight = getSemesterWeight(group.semester);
    if (groupWeight > 0 && currentWeight > 0) {
      return groupWeight < currentWeight;
    }
    // Fallback: If creation date > 125 days (~4 months)
    const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays > 125;
  }

  // Policy 2: 6 Months (180 days)
  if (config.policy === "6_MONTHS") {
    const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays > 180;
  }

  // Policy 3: 1 Year (365 days)
  if (config.policy === "1_YEAR") {
    const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
    return diffDays > 365;
  }

  // Policy 4: MANUAL (Custom Months or Calendar Expiry Date)
  if (config.policy === "MANUAL") {
    if (config.manualExpiryDate) {
      const expDate = new Date(config.manualExpiryDate);
      if (!isNaN(expDate.getTime())) {
        return now >= expDate;
      }
    }
    if (config.manualMonths && config.manualMonths > 0) {
      const diffDays = (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24);
      return diffDays > config.manualMonths * 30;
    }
  }

  // Fallback check against explicit group.expiresAt if present
  if (group.expiresAt) {
    return now.toISOString() > group.expiresAt;
  }

  return false;
}

// Calculate explicit expiresAt ISO string when creating/updating a group
function calculateExpiresAt(createdDate: Date, config: RetentionConfig): string | null {
  if (config.policy === "NEVER") return null;

  const d = new Date(createdDate);
  if (config.policy === "1_SEMESTER") {
    d.setMonth(d.getMonth() + 4);
    return d.toISOString();
  }
  if (config.policy === "6_MONTHS") {
    d.setMonth(d.getMonth() + 6);
    return d.toISOString();
  }
  if (config.policy === "1_YEAR") {
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString();
  }
  if (config.policy === "MANUAL") {
    if (config.manualExpiryDate) {
      const exp = new Date(config.manualExpiryDate);
      if (!isNaN(exp.getTime())) return exp.toISOString();
    }
    if (config.manualMonths && config.manualMonths > 0) {
      d.setMonth(d.getMonth() + config.manualMonths);
      return d.toISOString();
    }
  }
  return null;
}



// Auto-purge expired section groups
function purgeExpiredGroups(): number {
  const initialCount = inMemorySectionGroups.length;
  inMemorySectionGroups = inMemorySectionGroups.filter((g) => !isGroupExpired(g, activeRetentionConfig));
  const purged = initialCount - inMemorySectionGroups.length;
  if (purged > 0) {
    saveStorage(inMemorySectionGroups, activeRetentionConfig);
  }
  return purged;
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

  // 1. Sync with Spring Boot database if awake
  try {
    const backendUrl = resolveBackendBaseUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${backendUrl}/api/section-groups?${searchParams.toString()}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    clearTimeout(timeout);
    if (res.ok) {
      const dbData = await res.json();
      if (dbData && Array.isArray(dbData.groups) && dbData.groups.length > 0) {
        inMemorySectionGroups = deduplicateGroups([...dbData.groups, ...inMemorySectionGroups]);
        saveStorage(inMemorySectionGroups, activeRetentionConfig);
      }
    }
  } catch {}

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
    retentionPolicy: activeRetentionConfig.policy,
    retentionConfig: activeRetentionConfig,
  });
}

function isStaffRole(role?: string): boolean {
  const r = (role || "").toUpperCase();
  return r === "ROLE_ADMIN" || r === "ROLE_SUPER_ADMIN" || r === "ROLE_MANAGER";
}

// =========================================================================
// 2. POST: Add Section Group with Auth, Rate Limit & Validations
// =========================================================================
export async function POST(request: NextRequest) {
  try {
    const authCheck = await verifyApiAuth(request);
    if (!authCheck.authenticated) {
      return NextResponse.json(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: authCheck.error || "Please sign in to share a section group.",
        },
        { status: 401 }
      );
    }

    const clientIp = getClientIdentifier(request, authCheck.user?.id || authCheck.user?.email);
    const rateLimit = checkSlidingWindowRateLimit(clientIp, {
      keyPrefix: "section-groups-add",
      maxRequests: 30,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.success) {
      return NextResponse.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: "Too many requests. Please wait a minute before adding another section group.",
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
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
      description,
    } = body;

    // Strict Validation
    if (!courseCode || !sanitizeText(courseCode)) {
      return NextResponse.json({ success: false, error: "Course code is required" }, { status: 400 });
    }
    if (!sectionNumber || !sanitizeText(String(sectionNumber))) {
      return NextResponse.json({ success: false, error: "Section number is required" }, { status: 400 });
    }
    if (!groupLink || !sanitizeText(groupLink)) {
      return NextResponse.json({ success: false, error: "Group link is required" }, { status: 400 });
    }

    const cleanCode = sanitizeText(courseCode).toUpperCase().replace(/\s+/g, "");
    const cleanSection = sanitizeText(String(sectionNumber)).replace(/^\.+/, "");
    const cleanSemester = sanitizeText(semester) || getCurrentAcademicSemester();
    const cleanDept = sanitizeText(department || "CSE").toUpperCase();
    const cleanFacultyInit = sanitizeText(facultyInitial || "").toUpperCase().trim();
    const cleanFacultyName = sanitizeText(facultyName || "").trim();

    // 1. Strict Duplicate Check: Same Course + Same Section + Same Faculty (across semesters)
    if (cleanFacultyInit || cleanFacultyName) {
      const facultyDup = inMemorySectionGroups.find((g) => {
        const gCode = (g.courseCode || "").toUpperCase().replace(/\s+/g, "").trim();
        const gSec = String(g.sectionNumber || "").replace(/^\.+/, "").trim();
        const gFacInit = (g.facultyInitial || "").toUpperCase().trim();
        const gFacName = (g.facultyName || "").toLowerCase().trim();

        const isSameCourseAndSec = gCode === cleanCode && gSec === cleanSection;
        const isSameFac =
          (cleanFacultyInit && gFacInit === cleanFacultyInit) ||
          (cleanFacultyName && gFacName === cleanFacultyName.toLowerCase());
        return isSameCourseAndSec && isSameFac;
      });

      if (facultyDup) {
        return NextResponse.json(
          {
            success: false,
            error: "DUPLICATE_SECTION",
            message: `Section ${cleanCode}.${cleanSection} already exists for faculty [${facultyDup.facultyInitial}] ${facultyDup.facultyName}! Same course, faculty & section cannot be duplicated.`,
            messageBn: `[${facultyDup.facultyInitial}] ${facultyDup.facultyName} শিক্ষকের জন্য ${cleanCode}.${cleanSection} সেকশনটি ইতিমধ্যে বিদ্যমান! একই কোর্স, শিক্ষক ও সেকশন ডুপ্লিকেট করা যাবে না।`,
          },
          { status: 409 }
        );
      }
    }

    // 2. Strict Duplicate Check: Same Invite Link
    const cleanLink = sanitizeText(groupLink);
    if (cleanLink && cleanLink.length > 15) {
      const linkDup = inMemorySectionGroups.find(
        (g) => (g.groupLink || "").trim().toLowerCase() === cleanLink.toLowerCase()
      );
      if (linkDup) {
        return NextResponse.json(
          {
            success: false,
            error: "DUPLICATE_LINK",
            message: `This group invite link is already registered for ${linkDup.fullSectionCode}!`,
            messageBn: `এই গ্রুপ ইনভাইট লিংকটি ইতিমধ্যে ${linkDup.fullSectionCode} এর জন্য রেজিস্টার করা রয়েছে!`,
          },
          { status: 409 }
        );
      }
    }
    try {
      const parsedUrl = new URL(cleanLink);
      if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
        return NextResponse.json({ success: false, error: "Invalid URL scheme" }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ success: false, error: "Invalid group URL format" }, { status: 400 });
    }

    const cleanAvatarRaw = facultyAvatar ? sanitizeText(facultyAvatar) : undefined;
    const cleanAvatar =
      cleanAvatarRaw &&
      (cleanAvatarRaw.startsWith("/") ||
        /^https?:\/\//i.test(cleanAvatarRaw))
        ? cleanAvatarRaw
        : undefined;

    const createdNow = new Date();
    const newGroup: SectionGroupItem = {
      id: `sec-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      department: cleanDept,
      courseCode: cleanCode,
      sectionNumber: cleanSection,
      fullSectionCode: `${cleanCode}.${cleanSection}`,
      courseTitle: sanitizeText(courseTitle) || `${cleanCode} Academic Course`,
      semester: cleanSemester,
      facultyInitial: sanitizeText(facultyInitial).toUpperCase() || "SEU",
      facultyName: sanitizeText(facultyName) || "Faculty Member",
      facultyEmail: facultyEmail ? sanitizeText(facultyEmail) : undefined,
      facultyAvatar: cleanAvatar,
      groupPlatform: detectPlatform(cleanLink),
      groupLink: cleanLink,
      description: description ? sanitizeText(description).slice(0, 180) : undefined,
      memberCount: 0,
      isVerified: true,
      expiresAt: calculateExpiresAt(createdNow, activeRetentionConfig),
      createdAt: createdNow.toISOString(),
    };

    inMemorySectionGroups.unshift(newGroup);
    saveStorage(inMemorySectionGroups, activeRetentionConfig);

    // Sync to Spring Boot database in background
    try {
      const backendUrl = resolveBackendBaseUrl();
      const authHeader = request.headers.get("authorization");
      fetch(`${backendUrl}/api/section-groups`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(newGroup),
      }).catch(() => {});
    } catch {}

    return NextResponse.json(
      {
        success: true,
        message: "Section group created successfully!",
        group: newGroup,
      },
      { status: 201 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: err?.message || "Failed to create group" },
      { status: 500 }
    );
  }
}

// =========================================================================
// 3. PATCH: Real Click Tracking, Retention Policy & Admin Update
// =========================================================================
export async function PATCH(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");
    const id = searchParams.get("id");

    // Action A: Real Click Tracker (rate-limited, integer increment only)
    if (action === "click" && id) {
      const clientIp = getClientIdentifier(request);
      const clickLimit = checkSlidingWindowRateLimit(clientIp, {
        keyPrefix: "section-groups-click",
        maxRequests: 40,
        windowMs: 60 * 1000,
      });
      if (!clickLimit.success) {
        return NextResponse.json({ success: false, error: "RATE_LIMITED" }, { status: 429 });
      }
      const idx = inMemorySectionGroups.findIndex((g) => g.id === id);
      if (idx !== -1) {
        inMemorySectionGroups[idx].memberCount = (inMemorySectionGroups[idx].memberCount || 0) + 1;
        saveStorage(inMemorySectionGroups, activeRetentionConfig);
        return NextResponse.json({
          success: true,
          action: "click",
          id,
          memberCount: inMemorySectionGroups[idx].memberCount,
        });
      }
      return NextResponse.json({ success: false, error: "NOT_FOUND" }, { status: 404 });
    }

    const authCheck = await verifyApiAuth(request);
    if (!authCheck.authenticated) {
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 });
    }
    if (!isStaffRole(authCheck.user?.role)) {
      return NextResponse.json({ success: false, error: "FORBIDDEN" }, { status: 403 });
    }

    // Action B: Admin Retention Policy Update
    if (action === "retention") {
      const body = await request.json().catch(() => ({}));
      const { policy, manualMonths, manualExpiryDate } = body;
      if (["1_SEMESTER", "6_MONTHS", "1_YEAR", "MANUAL", "NEVER"].includes(policy)) {
        activeRetentionConfig = {
          policy: policy as RetentionPolicy,
          manualMonths: typeof manualMonths === "number" ? manualMonths : activeRetentionConfig.manualMonths,
          manualExpiryDate: manualExpiryDate !== undefined ? manualExpiryDate : activeRetentionConfig.manualExpiryDate,
        };

        // Recalculate expiresAt for all groups
        inMemorySectionGroups = inMemorySectionGroups.map((g) => ({
          ...g,
          expiresAt: calculateExpiresAt(new Date(g.createdAt), activeRetentionConfig),
        }));

        saveStorage(inMemorySectionGroups, activeRetentionConfig);

        return NextResponse.json({
          success: true,
          retentionPolicy: activeRetentionConfig.policy,
          retentionConfig: activeRetentionConfig,
        });
      }
      return NextResponse.json({ success: false, error: "INVALID_POLICY" }, { status: 400 });
    }

    // Action C: Admin Group Edit / Update
    const body = await request.json().catch(() => ({}));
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
    const updatedFacultyInit = body.facultyInitial !== undefined ? sanitizeText(body.facultyInitial).toUpperCase().trim() : current.facultyInitial;
    const updatedFacultyName = body.facultyName !== undefined ? sanitizeText(body.facultyName).trim() : current.facultyName;

    // Check duplicate if key identifiers changed
    const keyChanged =
      updatedCode !== current.courseCode ||
      updatedSection !== current.sectionNumber ||
      updatedSemester !== current.semester ||
      updatedFacultyInit !== current.facultyInitial;

    if (keyChanged) {
      // 1. Same Course + Same Section + Same Faculty check (excluding self)
      const facultyDup = inMemorySectionGroups.find(
        (g) =>
          g.id !== targetId &&
          g.courseCode.toUpperCase().replace(/\s+/g, "").trim() === updatedCode &&
          String(g.sectionNumber).replace(/^\.+/, "").trim() === updatedSection &&
          ((updatedFacultyInit && (g.facultyInitial || "").toUpperCase().trim() === updatedFacultyInit) ||
           (updatedFacultyName && (g.facultyName || "").toLowerCase().trim() === updatedFacultyName.toLowerCase()))
      );
      if (facultyDup) {
        return NextResponse.json(
          {
            success: false,
            error: "DUPLICATE_SECTION",
            message: `Section ${updatedCode}.${updatedSection} already exists for faculty [${facultyDup.facultyInitial}] ${facultyDup.facultyName}!`,
          },
          { status: 409 }
        );
      }
    }

    const updatedLink = body.groupLink ? sanitizeText(body.groupLink) : current.groupLink;
    try {
      const parsedUpdatedUrl = new URL(updatedLink);
      if (parsedUpdatedUrl.protocol !== "https:" && parsedUpdatedUrl.protocol !== "http:") {
        return NextResponse.json({ success: false, error: "Invalid group URL scheme" }, { status: 400 });
      }
    } catch {
      return NextResponse.json({ success: false, error: "Invalid group URL format" }, { status: 400 });
    }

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
      description: body.description !== undefined ? sanitizeText(body.description).slice(0, 180) : current.description,
      expiresAt: body.expiresAt !== undefined ? body.expiresAt : current.expiresAt,
      updatedAt: new Date().toISOString(),
    };

    saveStorage(inMemorySectionGroups, activeRetentionConfig);

    // Sync to Spring Boot database in background
    try {
      const backendUrl = resolveBackendBaseUrl();
      const authHeader = request.headers.get("authorization");
      fetch(`${backendUrl}/api/section-groups?action=${encodeURIComponent(action || "")}&id=${encodeURIComponent(targetId || "")}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(body),
      }).catch(() => {});
    } catch {}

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
    const authCheck = await verifyApiAuth(request);
    if (!authCheck.authenticated) {
      return NextResponse.json({ success: false, error: "UNAUTHORIZED" }, { status: 401 });
    }
    if (!isStaffRole(authCheck.user?.role)) {
      return NextResponse.json({ success: false, error: "FORBIDDEN" }, { status: 403 });
    }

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
    saveStorage(inMemorySectionGroups, activeRetentionConfig);

    // Sync to Spring Boot database in background
    try {
      const backendUrl = resolveBackendBaseUrl();
      const authHeader = request.headers.get("authorization");
      fetch(`${backendUrl}/api/section-groups?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: authHeader ? { Authorization: authHeader } : undefined,
      }).catch(() => {});
    } catch {}

    return NextResponse.json({
      success: true,
      deletedGroup: deleted,
      remainingCount: inMemorySectionGroups.length,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err?.message || "Delete failed" }, { status: 500 });
  }
}
