import { NextRequest, NextResponse } from "next/server";
import defaultGroups from "@/data/defaultSectionGroups.json";

export const dynamic = "force-dynamic";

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
  memberCount?: number;
  isVerified?: boolean;
  createdAt: string;
}

// In-memory cache for ultra-fast response and server-side state persistence (starts clean, zero demo data)
let inMemorySectionGroups: SectionGroupItem[] = [];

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

export async function GET(request: NextRequest) {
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
      const q = query.replace(/^\.+/, ""); // allow searching ".8" or "8"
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
  });
}

export async function POST(request: NextRequest) {
  try {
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

    // 1. Mandatory Fields Validation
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

    // 2. Normalization & Constraints
    const cleanCode = courseCode.toUpperCase().replace(/\s+/g, "").trim().slice(0, 15);
    const cleanSection = String(sectionNumber).trim().replace(/^\.+/, "").slice(0, 3);
    const cleanSem = semester.trim();
    const cleanInitial = facultyInitial.toUpperCase().replace(/[\[\]]/g, "").trim().slice(0, 10);
    const cleanFacultyName = facultyName.trim().slice(0, 80);
    const cleanCourseTitle = courseTitle.trim().slice(0, 120);
    const cleanLink = groupLink.trim().slice(0, 300);
    const fullSectionCode = `${cleanCode}.${cleanSection}`;

    // 2a. Strict Numeric & Format Validation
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

    // 2b. Default Initial Description if user didn't provide one
    const finalDescription = description && description.trim().length > 0
      ? description.trim().slice(0, 180)
      : `Official classroom discussion, study materials & announcements for ${cleanSem} Section ${cleanSection}.`;

    // 3. Strict Duplicate Prevention (courseCode + sectionNumber + semester)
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

    // 4. Auto-detect Platform
    const detectedPlatform =
      groupPlatform && groupPlatform !== "auto"
        ? groupPlatform
        : detectPlatform(cleanLink);

    // 5. Construct New Section Group Item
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
      facultyEmail: facultyEmail?.trim() || undefined,
      facultyAvatar: facultyAvatar?.trim() || undefined,
      groupPlatform: detectedPlatform,
      groupLink: cleanLink,
      description: finalDescription,
      memberCount: 1,
      isVerified: true,
      createdAt: new Date().toISOString(),
    };

    // Prepend to in-memory list (latest on top)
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
