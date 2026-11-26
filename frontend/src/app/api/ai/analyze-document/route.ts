import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/authVerification";
import { checkSlidingWindowRateLimit, getClientIdentifier } from "@/lib/rateLimit";
import {
  getCurrentAcademicSemester,
  getShortResourceTypeName,
  buildConciseAcademicTitle,
} from "@/lib/academicSemester";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function detectBufferMime(buf: Buffer, headerMime?: string): string {
  if (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (buf.length >= 12 && buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45) {
    return "image/webp";
  }
  if (headerMime && (headerMime.startsWith("image/") || headerMime.includes("pdf"))) {
    return headerMime.includes("pdf") ? "application/pdf" : headerMime.split(";")[0].trim();
  }
  return "image/jpeg";
}

interface AnalysisResult {
  suggestedTitle: string;
  suggestedSemester: string;
  detectedType: string | null;
  hasMismatch: boolean;
  mismatchReason: string | null;
  mismatchReasonEn?: string | null;
  mismatchReasonBn?: string | null;
  isValidAcademicDoc: boolean;
  confidence: number;
}

function isSafeInspectionHost(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.startsWith("127.") ||
      host.startsWith("192.168.") ||
      host.startsWith("10.") ||
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host) ||
      host === "169.254.169.254" ||
      host === "::1" ||
      host === "0.0.0.0"
    ) {
      return false;
    }
    const isCloudinary = host === "res.cloudinary.com" || host.endsWith(".cloudinary.com");
    const isCloudflareR2 = host.endsWith(".r2.cloudflarestorage.com") || host.endsWith(".r2.dev");
    const isNoteLagbe =
      host === "notelagbe.com" ||
      host.endsWith(".notelagbe.com") ||
      host.endsWith(".vercel.app") ||
      host.endsWith(".onrender.com");
    return isCloudinary || isCloudflareR2 || isNoteLagbe;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    const authCheck = await verifyApiAuth(req);
    if (!authCheck.authenticated) {
      return NextResponse.json(
        { success: false, error: authCheck.error || "Authentication required." },
        { status: 401 }
      );
    }

    // 🛡️ Sliding Window Rate Limiter: Max 5 AI analyses per minute per user/IP
    const userRole = authCheck.user?.role;
    const isStaff = userRole === "ROLE_SUPER_ADMIN" || userRole === "ROLE_ADMIN" || userRole === "ROLE_MANAGER";
    const maxAllowedRequests = isStaff ? 25 : 5;

    const userIdentifier = authCheck.user?.id || authCheck.user?.email;
    const clientKey = getClientIdentifier(req, userIdentifier);
    const rateCheck = checkSlidingWindowRateLimit(clientKey, {
      windowMs: 60_000,
      maxRequests: maxAllowedRequests,
      keyPrefix: "ai-analyze-doc",
    });

    if (!rateCheck.success) {
      return NextResponse.json(
        {
          success: false,
          error: rateCheck.message,
          retryAfter: rateCheck.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateCheck.retryAfterSeconds),
            "X-RateLimit-Limit": String(rateCheck.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(rateCheck.resetSeconds),
          },
        }
      );
    }

    const body = await req.json();
    const {
      fileName = "",
      fileUrl = "",
      courseCode = "",
      courseTitle = "",
      resourceType = "NOTE",
      currentSemester = "",
      language = "bn",
    } = body;

    const lowerName = fileName.toLowerCase();
    const cleanCourse = (courseCode || "Course").toUpperCase().trim();

    // 1. Academic Resource Type Mapping
    const typeTitleMap: Record<string, string> = {
      MID_QUESTION: "Midterm Examination Paper",
      FINAL_QUESTION: "Final Examination Paper",
      QUIZ_CT: "Class Test & Quiz (CT)",
      NOTE: "Lecture Hand Notes",
      LAB_MANUAL: "Lab Manual & Solutions",
      LAB_REPORT: "Lab Report Sheet",
      LAB_QUIZ: "Lab Quiz & Viva Questions",
      LAB_FINAL: "Lab Final Examination Paper",
      QUESTION_COURSE_IN: "Course-In Material",
      OTHERS: "Academic Study Material",
    };

    // 2. Dynamic Semester Detection from filename, user input, or Southeast University tri-semester cycle
    let detectedSemester = "";
    const semMatch = fileName.match(/(fall|summer|spring|autumn|winter)[\s_\-.]*(\d{2,4})/i);
    if (semMatch) {
      let season = semMatch[1].charAt(0).toUpperCase() + semMatch[1].slice(1).toLowerCase();
      if (season === "Autumn" || season === "Winter") season = "Fall";
      let year = semMatch[2];
      if (year.length === 2) year = `20${year}`;
      detectedSemester = `${season} ${year}`;
    } else {
      const yearMatch = fileName.match(/\b(20\d\d)\b/);
      if (yearMatch) {
        const currentSem = getCurrentAcademicSemester();
        const currentSeason = currentSem.split(" ")[0];
        detectedSemester = `${currentSeason} ${yearMatch[1]}`;
      } else if (currentSemester?.trim()) {
        detectedSemester = currentSemester.trim();
      } else {
        detectedSemester = getCurrentAcademicSemester();
      }
    }

    // 3. Resource Type Detection from filename (for mismatch checking)
    let detectedType: string | null = null;
    if (lowerName.includes("final") || lowerName.includes("fnl")) {
      detectedType = "FINAL_QUESTION";
    } else if (lowerName.includes("mid") || lowerName.includes("midterm")) {
      detectedType = "MID_QUESTION";
    } else if (lowerName.includes("quiz") || lowerName.includes("ct") || lowerName.includes("class_test")) {
      detectedType = "QUIZ_CT";
    } else if (lowerName.includes("lab_manual") || lowerName.includes("manual")) {
      detectedType = "LAB_MANUAL";
    } else if (lowerName.includes("lab_report") || lowerName.includes("report")) {
      detectedType = "LAB_REPORT";
    } else if (lowerName.includes("lab_quiz") || lowerName.includes("viva")) {
      detectedType = "LAB_QUIZ";
    } else if (lowerName.includes("lab") && (lowerName.includes("exam") || lowerName.includes("final"))) {
      detectedType = "LAB_FINAL";
    } else if (lowerName.includes("note") || lowerName.includes("handnote") || lowerName.includes("lecture")) {
      detectedType = "NOTE";
    }

    // 4. Mismatch Checking
    let hasMismatch = false;
    let mismatchReason: string | null = null;
    let mismatchReasonEn: string | null = null;
    let mismatchReasonBn: string | null = null;

    if (detectedType && detectedType !== resourceType) {
      const typeLabelsBn: Record<string, string> = {
        NOTE: "লেকচার হ্যান্ড নোট",
        MID_QUESTION: "মিডটার্ম পরীক্ষার প্রশ্ন",
        FINAL_QUESTION: "ফাইনাল পরীক্ষার প্রশ্ন",
        QUIZ_CT: "কুইজ / ক্লাস টেস্ট",
        LAB_MANUAL: "ল্যাব ম্যানুয়াল",
        LAB_REPORT: "ল্যাব রিপোর্ট",
        LAB_QUIZ: "ল্যাব কুইজ",
        LAB_FINAL: "ল্যাব ফাইনাল",
      };
      const typeLabelsEn: Record<string, string> = {
        NOTE: "Lecture Hand Note",
        MID_QUESTION: "Midterm Exam Paper",
        FINAL_QUESTION: "Final Exam Paper",
        QUIZ_CT: "Quiz / Class Test",
        LAB_MANUAL: "Lab Manual",
        LAB_REPORT: "Lab Report",
        LAB_QUIZ: "Lab Quiz",
        LAB_FINAL: "Lab Final",
      };

      const selectedLabelBn = typeLabelsBn[resourceType] || resourceType;
      const detectedLabelBn = typeLabelsBn[detectedType] || detectedType;
      const selectedLabelEn = typeLabelsEn[resourceType] || resourceType;
      const detectedLabelEn = typeLabelsEn[detectedType] || detectedType;

      hasMismatch = true;
      mismatchReasonBn = `সতর্কতা: আপনি সিলেক্ট করেছেন '${selectedLabelBn}', কিন্তু আপলোডকৃত ফাইলের তথ্য অনুযায়ী এটি '${detectedLabelBn}' মনে হচ্ছে। সঠিক ক্যাটাগরি নিশ্চিত করুন।`;
      mismatchReasonEn = `Notice: You selected '${selectedLabelEn}', but the uploaded document appears to be '${detectedLabelEn}'. Please verify your selection.`;
      mismatchReason = language === "bn" ? mismatchReasonBn : mismatchReasonEn;
    }

    // 5. Build Default Deterministic Concise Title based on user's selected parameters (e.g. "CSE141 Midterm Question")
    const effectiveType = resourceType || detectedType || "NOTE";
    const semPart = detectedSemester || currentSemester || getCurrentAcademicSemester();
    const candidateTitle = buildConciseAcademicTitle(cleanCourse, effectiveType);

    const result: AnalysisResult = {
      suggestedTitle: candidateTitle.slice(0, 80),
      suggestedSemester: semPart,
      detectedType,
      hasMismatch,
      mismatchReason,
      mismatchReasonEn,
      mismatchReasonBn,
      isValidAcademicDoc: !/(meme|selfie|whatsapp_image_funny|screenshot_game|wallpaper)/i.test(lowerName),
      confidence: 0.92,
    };

    // 6. Gemini Multimodal Vision API Integration (server-only env secrets)
    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;

    if (apiKey && fileUrl && /^https?:\/\//i.test(fileUrl) && isSafeInspectionHost(fileUrl)) {
      try {
        let imagePart: any = null;
        let inspectionUrl = fileUrl;

        // If Cloudinary PDF, convert to 1st page JPG thumbnail for faster multimodal inspection
        if (inspectionUrl.includes("res.cloudinary.com") && inspectionUrl.includes("/image/upload/")) {
          inspectionUrl = inspectionUrl.replace(/\.pdf(\?.*)?$/i, ".jpg").replace("/image/upload/", "/image/upload/pg_1,w_1200/");
        }

        try {
          let imgRes = await fetch(inspectionUrl, {
            redirect: "manual",
            signal: AbortSignal.timeout(6000),
          });
          if (imgRes.status >= 300 && imgRes.status < 400) {
            const loc = imgRes.headers.get("location");
            if (loc && isSafeInspectionHost(loc)) {
              imgRes = await fetch(loc, { redirect: "manual", signal: AbortSignal.timeout(6000) });
            }
          }
          if (imgRes.ok) {
            const buffer = await imgRes.arrayBuffer();
            const nodeBuf = Buffer.from(buffer);
            if (nodeBuf.length > 0 && nodeBuf.length <= 10 * 1024 * 1024) {
              const detectedMime = detectBufferMime(nodeBuf, imgRes.headers.get("content-type") || undefined);
              imagePart = {
                inlineData: {
                  mimeType: detectedMime,
                  data: nodeBuf.toString("base64"),
                },
              };
            }
          }
        } catch {
          // Proceed to text prompt fallback
        }

        const isBn = language === "bn";
        const shortTypeName = getShortResourceTypeName(resourceType);
        const promptText = `You are an academic document analyzer for Southeast University (SEU).
The student is uploading study material with the following form selection:
- Course Code: "${cleanCourse}" (${courseTitle || ""})
- Resource Type: "${resourceType}" (${shortTypeName})
- Target Semester: "${semPart}"
- Uploaded File Name: "${fileName}"
- Preferred Language: "${isBn ? "Bengali (Bangla)" : "English"}"

Analyze the document image or file metadata.
Return STRICT JSON ONLY:
{
  "detectedCourseCode": string or null,
  "detectedType": "NOTE" | "MID_QUESTION" | "FINAL_QUESTION" | "QUIZ_CT" | "LAB_MANUAL" | "LAB_REPORT" | "OTHER",
  "detectedSemester": string or null,
  "hasMismatch": boolean,
  "mismatchReason": string or null,
  "mismatchReasonEn": string or null,
  "mismatchReasonBn": string or null,
  "suggestedTitle": string
}

CRITICAL RULES:
1. "suggestedTitle" MUST be concise and strictly follow the format: "${cleanCourse} [Short Resource Type]" (e.g. "${cleanCourse} Midterm Question", "${cleanCourse} Final Question", "${cleanCourse} Lecture Handnote", "${cleanCourse} Lab Manual", "${cleanCourse} Quiz & CT Question").
   Keep it concise under 40 characters. Do NOT add full course names (e.g. do NOT write Computer Fundamentals) and do NOT add semester in parenthesis.
2. "detectedSemester" MUST accurately extract the semester and year from the paper if present (e.g. "Spring 2027", "Summer 2027", "Fall 2026", "Spring 2026").
3. If the document content completely contradicts an academic study material (e.g. meme, selfie, payment receipt, non-educational photo/screenshot, casual social media screenshot, browser window), set "hasMismatch": true.
4. LANGUAGE REQUIREMENT FOR "mismatchReason":
   - "mismatchReasonEn" MUST be in fluent, professional English (e.g. "The uploaded file is not an academic document. It appears to be a computer screenshot displaying a social media feed and browser window.").
   - "mismatchReasonBn" MUST be in natural, polite Bengali (e.g. "আপলোডকৃত ফাইলটি একাডেমিক কোনো নথিপত্র নয়, এটি একটি কম্পিউটারের স্ক্রিনশটের ছবি যেখানে ফেসবুক ফিড এবং একটি ব্রাউজারের উইন্ডো দেখা যাচ্ছে।").
   - "mismatchReason" MUST match the Preferred Language:
     * If Preferred Language is "English", write "mismatchReason" in English!
     * If Preferred Language is "Bengali (Bangla)", write "mismatchReason" in Bengali!`;

        const parts: any[] = [];
        if (imagePart) parts.push(imagePart);
        parts.push({ text: promptText });

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.1,
              },
            }),
            signal: AbortSignal.timeout(6000),
          }
        );

        if (geminiRes.ok) {
          const aiJson = await geminiRes.json();
          const rawText = aiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            const recognizedType = parsed.detectedType || resourceType;
            result.suggestedTitle = buildConciseAcademicTitle(cleanCourse, recognizedType);

            if (parsed.detectedSemester && typeof parsed.detectedSemester === "string" && parsed.detectedSemester.trim()) {
              result.suggestedSemester = parsed.detectedSemester.trim().slice(0, 20);
            }
            if (parsed.hasMismatch && (parsed.mismatchReason || parsed.mismatchReasonEn || parsed.mismatchReasonBn)) {
              result.hasMismatch = true;
              result.mismatchReasonEn = parsed.mismatchReasonEn || (!/[\u0980-\u09FF]/.test(parsed.mismatchReason || "") ? parsed.mismatchReason : null);
              result.mismatchReasonBn = parsed.mismatchReasonBn || (/[\u0980-\u09FF]/.test(parsed.mismatchReason || "") ? parsed.mismatchReason : null);
              result.mismatchReason = isBn
                ? (result.mismatchReasonBn || parsed.mismatchReason)
                : (result.mismatchReasonEn || parsed.mismatchReason);
            }
          }
        }
      } catch {
        // Fallback already prepared and deterministic
      }
    }

    return NextResponse.json({ success: true, ...result });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to analyze document" },
      { status: 500 }
    );
  }
}
