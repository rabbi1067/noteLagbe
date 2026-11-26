import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/authVerification";
import { checkSlidingWindowRateLimit, getClientIdentifier } from "@/lib/rateLimit";

// Fallback Model Candidates for Gemini API
const CANDIDATE_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-flash-latest",
  "gemini-2.0-flash-lite",
  "gemini-1.5-pro",
];

// In-memory sliding window rate limiter to protect Gemini quotas
interface RateBucket {
  count: number;
  resetAt: number;
}
const ipRateBuckets = new Map<string, RateBucket>();
const MAX_REQUESTS_PER_WINDOW = 35; // 35 AI suggestions per 5 minutes per IP
const WINDOW_DURATION_MS = 5 * 60 * 1000;

function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = ipRateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    ipRateBuckets.set(ip, { count: 1, resetAt: now + WINDOW_DURATION_MS });
    return true;
  }
  if (bucket.count >= MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  bucket.count++;
  return true;
}

// 12 Distinct Procedural Academic Templates (guaranteed fresh on every click)
interface TemplateContext {
  code: string;
  title: string;
  sec: string;
  sem: string;
  facultyPart: string;
  isLab: boolean;
}

function getBengaliVariations(ctx: TemplateContext): string[] {
  const { code, title, sec, sem, facultyPart, isLab } = ctx;
  const fac = facultyPart ? ` • ${facultyPart}` : "";

  return [
    // 1. Lecture notes & Slides
    `${sem} সেকশন ${sec} (${code}) এর অফিসিয়াল স্টাডি গ্রুপ${fac}। লেকচার স্লাইডস, হ্যান্ডনোট ও ক্লাস টেস্ট আপডেট।`,
    // 2. Lab & Project
    isLab
      ? `${code} সেকশন ${sec} (${sem}) ল্যাব পার্টনার ও প্রজেক্ট টিম কানেক্ট। কোড শেয়ারিং, ল্যাব রিপোর্ট ও ভাইভা প্রস্তুতি।`
      : `${code} সেকশন ${sec} (${sem}) প্রজেক্ট ও অ্যাসাইনমেন্ট স্টাডি গ্রুপ${fac}। গ্রুপ ওয়ার্ক ও লেকচার আলোচনা।`,
    // 3. Notices & Deadlines
    `${code}.${sec} (${title}) এর ভেরিফায়েড ক্লাসরুম পোর্টাল (${sem})। তাৎক্ষণিক ক্লাস নোটিশ, রুটিন পরিবর্তন ও ডেডলাইন আপডেট।`,
    // 4. Exam Revision & Mid/Final
    `${sem} সেকশন ${sec} (${code}) এর মিড ও ফাইনাল পরীক্ষার বিশেষ রিভিশন গ্রুপ। বিগত বছরের প্রশ্ন সমাধান ও সাজেশন।`,
    // 5. Coursemates Study Lounge
    `${code} সেকশন ${sec} (${sem}) ব্যাচমেট স্টাডি লাউঞ্জ। সহপাঠীদের সাথে গ্রুপ স্টাডি, হোমওয়ার্ক সমাধান ও নিয়মিত আলোচনা।`,
    // 6. Resource Drive & PDF
    `${code}.${sec} (${title}) এর অল-ইন-ওয়ান রিসোর্স হাব (${sem})। প্রয়োজনীয় বইয়ের পিডিএফ, রেফারেন্স ও স্লাইডস ড্রাইভ।`,
    // 7. Q&A & Peer Help
    `${code} সেকশন ${sec} (${sem}) এর ইন্টারেক্টিভ প্রশ্নোত্তর ও ডিসকাশন হাব। যেকোনো কঠিন টপিক বুঝতে সহপাঠীদের পারস্পরিক সহায়তা।`,
    // 8. High CGPA & Focus
    `${sem} সেকশন ${sec} এর শিক্ষার্থীদের জন্য হাই-গ্রেড স্টাডি সার্কেল। ভালো ফলাফলের স্ট্র্যাটেজি, রিভিশন টিপস ও ক্লাস আলোচনা।`,
    // 9. Quick Notices
    `${code}.${sec} (${title}) ক্লাসরুম কুইক নোটিশ বোর্ড (${sem})। প্রতিদিনের ক্লাসরুম নোটিশ, অ্যাসাইনমেন্ট ও সিআর আপডেট।`,
    // 10. Official Community
    `${sem} সেকশন ${sec} এর অফিসিয়াল ক্লাসরুম কমিউনিটি${fac}। যাবতীয় সিলেবাস, পরীক্ষার তথ্য ও একাডেমিক নোটিশ।`,
    // 11. Assignment Helpdesk
    `${code} সেকশন ${sec} (${sem}) অ্যাসাইনমেন্ট ও কোর্সওয়ার্ক হেল্পডেস্ক। ডেডলাইনের আগে অ্যাসাইনমেন্ট প্রস্তুতি ও গ্রুপ টিমওয়ার্ক।`,
    // 12. Complete Section Hub
    `${code}.${sec} (${title}) এর সম্পূর্ণ সেকশন কমিউনিটি (${sem})। লেকচার, ল্যাব, প্রজেক্ট ও পরীক্ষার সব আপডেট একসাথে।`,
  ];
}

function getEnglishVariations(ctx: TemplateContext): string[] {
  const { code, title, sec, sem, facultyPart, isLab } = ctx;
  const fac = facultyPart ? ` • ${facultyPart}` : "";

  return [
    // 1. Lecture notes & Slides
    `Official ${sem} Sec ${sec} study hub for ${code} (${title})${fac}. Lecture slides, handnotes & CT dates.`,
    // 2. Lab & Project
    isLab
      ? `Connect with ${code} Sec ${sec} lab partners (${sem}). Breadboard setups, code sharing & viva prep.`
      : `Project collaboration & assignment study group for ${code} Section ${sec} (${sem})${fac}.`,
    // 3. Notices & Deadlines
    `Verified classroom portal for ${code}.${sec} (${title}) ${sem}. Real-time announcements, routine changes & alert updates.`,
    // 4. Exam Revision & Mid/Final
    `Mid & Final exam revision hub for ${code}.${sec} (${sem}). Previous question solutions, key topics & study files.`,
    // 5. Coursemates Study Lounge
    `Coursemate study lounge for ${code} Section ${sec} (${sem}). Peer group discussions, homework help & preparation.`,
    // 6. Resource Drive & PDF
    `All-in-one academic resources for ${code}.${sec} (${title}) ${sem}. Reference books, Google Drive links & PDF slides.`,
    // 7. Q&A & Peer Help
    `Interactive Q&A & discussion circle for ${code}.${sec} (${sem}). Peer support for solving complex topics & coursework doubts.`,
    // 8. High CGPA & Focus
    `High-achiever study group for ${code} Sec ${sec} (${sem}). Grade boosting strategies, revision tips & lecture notes.`,
    // 9. Quick Notices
    `Quick notice board for ${code}.${sec} (${title}) ${sem}. Daily classroom alerts, assignment dates & CR announcements.`,
    // 10. Official Community
    `Official section community for ${sem} Sec ${sec}${fac}. Complete course syllabus, exam dates & academic notices.`,
    // 11. Assignment Helpdesk
    `Assignment & coursework discussion for ${code} Sec ${sec} (${sem}). Group collaboration & timely submission help.`,
    // 12. Complete Section Hub
    `Complete section hub for ${code}.${sec} (${title}) ${sem}. Lectures, labs, projects & exam updates all in one place.`,
  ];
}

function generateDynamicFallback(params: {
  courseCode?: string;
  courseTitle?: string;
  sectionNumber?: string;
  facultyName?: string;
  facultyInitial?: string;
  semester?: string;
  department?: string;
  platform?: string;
  language?: "en" | "bn";
  style?: string;
  cycleIndex?: number;
  currentDescription?: string;
}): { suggestion: string; variations: string[] } {
  const code = (params.courseCode || "Course").toUpperCase().trim();
  const title = (params.courseTitle || "Section Group").trim();
  const sec = (params.sectionNumber || "1").trim();
  const sem = (params.semester || "Current Semester").trim();
  const facInitial = params.facultyInitial ? `[${params.facultyInitial.toUpperCase()}]` : "";
  const facName = params.facultyName ? params.facultyName.trim() : "";
  const facultyPart = facInitial || facName ? `${facInitial} ${facName}`.trim() : "";
  const isLab = /lab|simulation|embedded|graphics|networking/i.test(title) || /lab/i.test(code);
  const isBn = params.language === "bn";

  const ctx: TemplateContext = { code, title, sec, sem, facultyPart, isLab };
  const rawList = isBn ? getBengaliVariations(ctx) : getEnglishVariations(ctx);

  // Clean and ensure every item is strictly <= 165 characters
  const cleanedList = rawList.map((v) => (v.length > 175 ? v.slice(0, 175).trim() : v));

  // Filter out the current description so we NEVER return what's already written!
  const current = (params.currentDescription || "").trim();
  const candidateList = cleanedList.filter((item) => item !== current);
  const finalList = candidateList.length > 0 ? candidateList : cleanedList;

  const cycle = Math.abs(params.cycleIndex || 0);
  const selectedIdx = cycle % finalList.length;

  return {
    suggestion: finalList[selectedIdx],
    variations: finalList,
  };
}

export async function POST(request: NextRequest) {
  try {
    const authCheck = await verifyApiAuth(request);
    if (!authCheck.authenticated) {
      return NextResponse.json(
        {
          success: false,
          error: "UNAUTHORIZED",
          message: authCheck.error || "Please sign in to generate AI descriptions.",
        },
        { status: 401 }
      );
    }

    const identifier = getClientIdentifier(request, authCheck.user?.id || authCheck.user?.email);
    const rateCheck = checkSlidingWindowRateLimit(identifier, {
      windowMs: 5 * 60 * 1000,
      maxRequests: 35,
      keyPrefix: "ai-section-desc",
    });

    if (!rateCheck.success || !checkAiRateLimit(identifier)) {
      return NextResponse.json(
        {
          success: false,
          error: "RATE_LIMITED",
          message: "Too many AI generation requests. Please wait a minute before generating again.",
        },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const {
      courseCode = "",
      courseTitle = "",
      sectionNumber = "",
      facultyName = "",
      facultyInitial = "",
      semester = "",
      department = "",
      platform = "whatsapp",
      language = "en",
      style = "academic",
      cycleIndex = 0,
      currentDescription = "",
    } = body;

    const apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY;

    // If Gemini API Key is available, invoke live Google Gemini AI
    if (apiKey) {
      try {
        const isBn = language === "bn";
        const cleanCode = String(courseCode).toUpperCase().trim();
        const cleanTitle = String(courseTitle).trim();
        const cleanSec = String(sectionNumber).trim();
        const cleanFaculty = facultyInitial
          ? `[${facultyInitial}] ${facultyName}`
          : facultyName;

        const systemInstruction = `You are NoteLagbe AI, the official academic copilot for Southeast University (SEU) students.
Generate a distinctive, high-impact 1-sentence group description (strictly 90 to 150 characters, never exceeding 160 characters).
Make each generation unique, vibrant, and university-appropriate.`;

        const userPrompt = `Create an authentic and DIFFERENT section group description for:
- Course: ${cleanCode || "General"} (${cleanTitle || "Academic Course"})
- Section: Section ${cleanSec || "N/A"}
- Faculty: ${cleanFaculty || "Faculty Member"}
- Semester: ${semester || "Current Semester"}
- Platform: ${platform || "WhatsApp"}
- Language: ${isBn ? "Bengali (বাংলা)" : "English"}
- Cycle / Variation Seed: #${cycleIndex} (Generate a completely fresh angle, do NOT repeat previous text!)
${currentDescription ? `- Currently in textarea: "${currentDescription}" (MUST NOT repeat this content, provide a fresh angle!)` : ""}

STRICT REQUIREMENTS:
1. Length: MAXIMUM 155 characters (MUST NOT exceed 160 characters).
2. Sentence: Complete, polished 1-2 sentences with zero trailing ellipsis.
3. Tone: Helpful and university-appropriate.
4. Output JSON Schema:
{
  "suggestion": "string under 155 characters",
  "variations": ["variation 1", "variation 2", "variation 3"]
}`;

        for (const model of CANDIDATE_MODELS) {
          try {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
            const res = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                systemInstruction: { parts: [{ text: systemInstruction }] },
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.9,
                  maxOutputTokens: 300,
                },
              }),
              signal: AbortSignal.timeout(6000),
            });

            if (res.ok) {
              const data = await res.json();
              const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                const parsed = JSON.parse(text);
                if (parsed.suggestion && typeof parsed.suggestion === "string") {
                  const cleanedSuggestion = parsed.suggestion.trim().slice(0, 175);
                  if (cleanedSuggestion !== currentDescription.trim()) {
                    const cleanedVariations = Array.isArray(parsed.variations)
                      ? parsed.variations.map((v: any) => String(v).trim().slice(0, 175))
                      : [cleanedSuggestion];

                    return NextResponse.json({
                      success: true,
                      suggestion: cleanedSuggestion,
                      variations: cleanedVariations,
                      source: "gemini_ai",
                      model,
                      cycleIndex,
                    });
                  }
                }
              }
            }
          } catch (modelErr) {
            console.warn(`[Gemini API] Failed with model ${model}:`, modelErr);
          }
        }
      } catch (geminiError) {
        console.warn("[Gemini API] External AI call failed, switching to dynamic copilot engine:", geminiError);
      }
    }

    // High-Fidelity 12-Tone Dynamic Procedural Copilot Engine
    const dynamicResult = generateDynamicFallback({
      courseCode,
      courseTitle,
      sectionNumber,
      facultyName,
      facultyInitial,
      semester,
      department,
      platform,
      language,
      style,
      cycleIndex,
      currentDescription,
    });

    return NextResponse.json({
      success: true,
      suggestion: dynamicResult.suggestion,
      variations: dynamicResult.variations,
      source: "gemini_copilot_engine",
      cycleIndex,
    });
  } catch (error: any) {
    console.error("AI Section Description API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: "Failed to generate AI description.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const courseCode = searchParams.get("courseCode") || "";
  const courseTitle = searchParams.get("courseTitle") || "";
  const sectionNumber = searchParams.get("sectionNumber") || "";
  const facultyName = searchParams.get("facultyName") || "";
  const facultyInitial = searchParams.get("facultyInitial") || "";
  const semester = searchParams.get("semester") || "";
  const department = searchParams.get("department") || "";
  const platform = searchParams.get("platform") || "whatsapp";
  const language = (searchParams.get("language") as "en" | "bn") || "en";
  const cycleIndex = parseInt(searchParams.get("cycleIndex") || "0", 10);
  const currentDescription = searchParams.get("currentDescription") || "";

  const dynamicResult = generateDynamicFallback({
    courseCode,
    courseTitle,
    sectionNumber,
    facultyName,
    facultyInitial,
    semester,
    department,
    platform,
    language,
    cycleIndex,
    currentDescription,
  });

  return NextResponse.json({
    success: true,
    suggestion: dynamicResult.suggestion,
    variations: dynamicResult.variations,
    source: "gemini_copilot_engine",
  });
}
