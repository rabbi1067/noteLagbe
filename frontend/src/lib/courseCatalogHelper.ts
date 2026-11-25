import catalogCourses from "@/data/courses_catalog.json";

export function sortCoursesNaturally<T extends { code: string; title?: string }>(courses: T[]): T[] {
  if (!Array.isArray(courses)) return [];
  return [...courses].filter(Boolean).sort((a, b) => {
    const codeA = (a.code || "").toUpperCase().trim();
    const codeB = (b.code || "").toUpperCase().trim();

    const matchA = codeA.match(/^([A-Z]+)(\d+)(.*)$/);
    const matchB = codeB.match(/^([A-Z]+)(\d+)(.*)$/);

    if (matchA && matchB) {
      const deptA = matchA[1];
      const deptB = matchB[1];
      const numA = parseInt(matchA[2], 10);
      const numB = parseInt(matchB[2], 10);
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

const catalogMap = new Map((catalogCourses as any[]).map((c) => [c.code?.toUpperCase(), c]));

/**
 * Merges courses received from the backend (which contain live database material counts,
 * questions counts, and student unlock statuses) with the complete 193-course official SEU curriculum catalog.
 * Guarantees that Batch 72+ (141 Cr OBE) courses are NEVER dropped or missing, even if the backend
 * database is cold, lagging, or running a prior sync state.
 */
export function mergeCoursesWithCatalog(remoteCourses: any[]): any[] {
  const processedCodes = new Set<string>();
  const merged: any[] = [];

  // 1. Process all remote courses returned by the backend
  if (Array.isArray(remoteCourses)) {
    for (const rc of remoteCourses) {
      if (!rc || !rc.code) continue;
      const code = rc.code.trim().toUpperCase();
      processedCodes.add(code);
      const cat = catalogMap.get(code);

      merged.push({
        ...cat,
        ...rc,
        code,
        title: rc.title || cat?.title || code,
        credits: typeof rc.credits === "number" ? rc.credits : (cat?.credits || 3),
        semester: typeof rc.semester === "number" ? rc.semester : (cat?.semester || 1),
        department: (rc.department || cat?.department || "CSE").trim().toUpperCase(),
        isLab: Boolean(rc.isLab !== undefined ? rc.isLab : (rc.lab !== undefined ? rc.lab : cat?.lab)),
        teachers: Array.isArray(rc.teachers) && rc.teachers.length > 0 ? rc.teachers : (cat?.teachers || []),
        hasNotes: Boolean(rc.hasNotes || cat?.hasNotes),
        hasQuestions: Boolean(rc.hasQuestions || cat?.hasQuestions),
        statusBadge: rc.statusBadge && rc.statusBadge !== "NONE" ? rc.statusBadge : (cat?.statusBadge || "NONE"),
        notesCount: typeof rc.notesCount === "number" && rc.notesCount > 0 ? rc.notesCount : (cat?.notesCount || 0),
        questionsCount: typeof rc.questionsCount === "number" && rc.questionsCount > 0 ? rc.questionsCount : (cat?.questionsCount || 0),
        unlockCount: typeof rc.unlockCount === "number" && rc.unlockCount > 0 ? rc.unlockCount : (cat?.unlockCount || 0),
      });
    }
  }

  // 2. Append all official catalog courses (especially Batch 72+ OBE courses) not yet registered in remote
  for (const cat of catalogCourses as any[]) {
    if (!cat || !cat.code) continue;
    const code = cat.code.trim().toUpperCase();
    if (!processedCodes.has(code)) {
      processedCodes.add(code);
      merged.push({
        ...cat,
        code,
        department: (cat.department || "CSE").trim().toUpperCase(),
        isLab: Boolean(cat.isLab !== undefined ? cat.isLab : cat.lab),
      });
    }
  }

  return sortCoursesNaturally(merged);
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

    // Batch 72+ (4-digit course codes) vs Batch 60-71 (3-digit course codes)
    if (batchFilter === "batch_72_plus") {
      const isBatch72 = /\d{4}/.test(c.code || "");
      if (!isBatch72) return false;
    } else if (batchFilter === "batch_60_71") {
      const isBatch72 = /\d{4}/.test(c.code || "");
      if (isBatch72) return false;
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
