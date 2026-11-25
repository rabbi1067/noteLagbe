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

// In-memory cache for ultra-fast response and server-side state persistence
let inMemorySectionGroups: SectionGroupItem[] = [...(defaultGroups as SectionGroupItem[])];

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

    // 2. Normalization
    const cleanCode = courseCode.toUpperCase().replace(/\s+/g, "").trim();
    const cleanSection = String(sectionNumber).trim().replace(/^\.+/, "");
    const cleanSem = semester.trim();
    const cleanInitial = facultyInitial.toUpperCase().replace(/[\[\]]/g, "").trim();
    const cleanLink = groupLink.trim();
    const fullSectionCode = `${cleanCode}.${cleanSection}`;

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
      courseTitle: courseTitle.trim(),
      semester: cleanSem,
      facultyInitial: cleanInitial,
      facultyName: facultyName.trim(),
      facultyEmail: facultyEmail?.trim() || undefined,
      facultyAvatar: facultyAvatar?.trim() || undefined,
      groupPlatform: detectedPlatform,
      groupLink: cleanLink,
      description: description?.trim() || undefined,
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
