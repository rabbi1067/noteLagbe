export function isBatch72Course(codeOrCourse?: string | { code?: string | null } | null): boolean {
  const raw = typeof codeOrCourse === "string" ? codeOrCourse : codeOrCourse?.code;
  const normalized = (raw || "").trim().toUpperCase();
  if (!normalized) return false;
  return /\d{4}|\dX{2,}/.test(normalized);
}

export function sortCoursesNaturally<T extends { code: string; title?: string }>(courses: T[]): T[] {
  if (!Array.isArray(courses)) return [];
  return [...courses].filter(Boolean).sort((a, b) => {
    const codeA = (a.code || "").toUpperCase().trim();
    const codeB = (b.code || "").toUpperCase().trim();

    const matchA = codeA.match(/^([A-Z]+)(\d[\dX]*)(.*)$/);
    const matchB = codeB.match(/^([A-Z]+)(\d[\dX]*)(.*)$/);

    if (matchA && matchB) {
      const deptA = matchA[1];
      const deptB = matchB[1];
      const numA = parseInt(matchA[2].replace(/X/g, "9"), 10);
      const numB = parseInt(matchB[2].replace(/X/g, "9"), 10);
      const suffixA = matchA[3];
      const suffixB = matchB[3];

      if (deptA === "CSE" && deptB !== "CSE") return -1;
      if (deptA !== "CSE" && deptB === "CSE") return 1;
      if (deptA !== deptB) return deptA.localeCompare(deptB);
      if (numA !== numB) return numA - numB;
      return suffixA.localeCompare(suffixB);
    }
    return codeA.localeCompare(codeB, undefined, { numeric: true });
  });
}

/**
 * Normalizes and sorts live courses received from the backend SQL database.
 * Strictly preserves real database counts, teachers, and unlock flags without overriding from static JSON.
 */
export function mergeCoursesWithCatalog(remoteCourses: any[]): any[] {
  if (!Array.isArray(remoteCourses)) return [];
  const seen = new Set<string>();
  const normalized: any[] = [];

  for (const rc of remoteCourses) {
    if (!rc || !rc.code) continue;
    const code = rc.code.trim().toUpperCase();
    if (seen.has(code)) continue;
    seen.add(code);

    normalized.push({
      ...rc,
      code,
      title: rc.title || code,
      credits: typeof rc.credits === "number" ? rc.credits : 3,
      semester: typeof rc.semester === "number" ? rc.semester : 1,
      department: (rc.department || "CSE").trim().toUpperCase(),
      isLab: Boolean(rc.isLab !== undefined ? rc.isLab : rc.lab),
      teachers: Array.isArray(rc.teachers) ? rc.teachers : [],
      hasNotes: Boolean(rc.hasNotes),
      hasQuestions: Boolean(rc.hasQuestions),
      statusBadge: rc.statusBadge || "NONE",
      notesCount: typeof rc.notesCount === "number" ? rc.notesCount : 0,
      questionsCount: typeof rc.questionsCount === "number" ? rc.questionsCount : 0,
      unlockCount: typeof rc.unlockCount === "number" ? rc.unlockCount : 0,
    });
  }

  return sortCoursesNaturally(normalized);
}

/**
 * Applies search, department, semester, elective group, and curriculum batch filters.
 */
export function filterCourseList(
  courses: any[],
  filters: {
    query?: string;
    semester?: number | null;
    electiveGroup?: string;
    department?: string;
    batchFilter?: "all" | "batch_60_71" | "batch_72_plus";
    filterType?: string;
  }
): any[] {
  if (!Array.isArray(courses)) return [];
  const { query, semester, electiveGroup, department, batchFilter, filterType } = filters;

  const q = query ? query.trim().toLowerCase() : "";
  const qNoSpace = q.replace(/\s+/g, "");
  const dept = department && department !== "ALL" ? department.trim().toUpperCase() : null;
  const grp = electiveGroup ? electiveGroup.trim().toUpperCase() : null;

  return courses.filter((c) => {
    const cDept = (c.department || "CSE").trim().toUpperCase();
    if (dept && cDept !== dept) return false;

    if (semester !== null && semester !== undefined && !isNaN(semester)) {
      if (c.semester !== semester) return false;
    }

    if (grp) {
      if ((c.electiveGroup || "").trim().toUpperCase() !== grp) return false;
    }

    if (filterType === "has_notes" && !c.hasNotes) return false;
    if (filterType === "has_questions" && !c.hasQuestions) return false;

    // Batch 72+ (4-digit / major wildcard codes) vs Batch 60-71 (3-digit legacy codes)
    if (batchFilter === "batch_72_plus") {
      if (!isBatch72Course(c.code)) return false;
    } else if (batchFilter === "batch_60_71") {
      if (isBatch72Course(c.code)) return false;
    }

    if (q) {
      const code = (c.code || "").toLowerCase();
      const codeClean = code.replace(/\s+/g, "");
      const title = (c.title || "").toLowerCase();

      const matchCode = code.includes(q) || codeClean.includes(qNoSpace);
      const matchTitle = title.includes(q);
      const matchTeacher = c.teachers?.some((t: any) => {
        const tName = (t.name || "").toLowerCase();
        const tInitial = (t.initial || "").toLowerCase();
        return tName.includes(q) || tInitial.includes(q);
      });

      if (!matchCode && !matchTitle && !matchTeacher) return false;
    }

    return true;
  });
}
