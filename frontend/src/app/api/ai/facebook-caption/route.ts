import { NextRequest, NextResponse } from "next/server";
import { verifyApiAuth } from "@/lib/authVerification";

const CANDIDATE_MODELS = [
  "gemini-2.0-flash",
  "gemini-2.5-flash",
  "gemini-flash-latest",
  "gemini-1.5-flash",
];

const SITE_URL = "https://note-lagbe-sandy.vercel.app";
const CONTACT_EMAIL = "info.notelagbe@gmail.com";
const FB_PAGE_URL = "https://www.facebook.com/profile.php?id=61596670302773";

export async function POST(req: NextRequest) {
  const auth = await verifyApiAuth(req);
  if (!auth.authenticated) {
    return NextResponse.json({ message: auth.error || "Unauthorized" }, { status: 401 });
  }
  if (auth.user?.role !== "ROLE_SUPER_ADMIN") {
    return NextResponse.json({ message: "Forbidden: Super Admin access required." }, { status: 403 });
  }

  const rawKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim().replace(/^["']|["']$/g, "");
  if (!rawKey) {
    return NextResponse.json(
      { source: "unavailable", geminiConfigured: false, aiError: "GEMINI_API_KEY not set on Vercel" },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const courseCode = String(body?.courseCode || "SEU").trim().toUpperCase();
    const courseTitle = String(body?.courseTitle || "Course Archive").trim();
    const materialTitle = String(body?.materialTitle || courseTitle).trim();
    const materialType = String(body?.materialType || "Academic Resource").trim();
    const faculty = String(body?.faculty || "Department Faculty").trim();
    const semester = String(body?.semester || "Current Semester").trim();
    const dept = String(body?.department || "CSE").trim().toUpperCase();
    const contributorName = body?.contributorName ? String(body.contributorName).trim() : "";
    const tone = String(body?.tone || "professional").toLowerCase();
    const language = body?.language === "bn" ? "bn" : "en";
    const includeLinks = body?.includeLinks !== false;
    const courseUrl = `${SITE_URL}/courses/${encodeURIComponent(courseCode)}`;

    const toneInstruction =
      tone === "exam"
        ? "Write an energetic, exam-focused alert for Southeast University (SEU) students preparing for midterms/finals."
        : tone === "friendly"
        ? "Write in a warm, engaging, student-friendly university community tone."
        : "Write in a clean, authoritative, professional academic announcement tone suitable for an official university archive page.";

    const langInstruction =
      language === "bn"
        ? `LANGUAGE REQUIREMENT: Write the entire caption in natural, polished Bengali (বাংলা) script (keep course codes like ${courseCode}, technical terms, and email in English).`
        : "LANGUAGE REQUIREMENT: Write the entire caption strictly in natural, polished English.";

    const linkRules = includeLinks
      ? `3. MUST include this exact Course Link: ${courseUrl}\n4. MUST include Contact Email: ${CONTACT_EMAIL}\n5. MUST include Facebook Page: ${FB_PAGE_URL}\n`
      : `3. DO NOT include ANY website URLs or http/https links (for maximum Facebook organic reach).\n4. MUST include ONLY Contact Email: ${CONTACT_EMAIL}\n5. Keep the caption clean and professional above the contact email.\n`;

    const prompt = `You are writing a Facebook Page post caption for 'NoteLagbe' (Southeast University academic archive).
${toneInstruction}
${langInstruction}
STRICT RULES:
1. Use ONLY the verified metadata below. Never invent topics, years, or claims.
2. Keep it crisp, scannable (4-7 short lines), with 2-4 tasteful emojis max.
3. Format the Resource and Semester cleanly on separate lines (for example: "Resource: ${materialType}" and "Semester: ${semester}") without duplicating the course code or type.
${linkRules}6. End with hashtags: #NoteLagbe #SEU #${courseCode} #${dept} #SoutheastUniversity
Variation seed: ${Date.now().toString(36)}

Verified Metadata:
- Course: ${courseCode} — ${courseTitle}
- Resource Type: ${materialType}
- Semester: ${semester}
- Instructor: ${faculty}
- Department: ${dept}${contributorName ? `\nContributor Credit: ${contributorName}` : ""}`;

    let lastErr = "";
    for (const model of CANDIDATE_MODELS) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": rawKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              maxOutputTokens: 1200,
              topP: 0.92,
            },
          }),
          signal: AbortSignal.timeout(6000),
        });

        if (res.ok) {
          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts;
          if (Array.isArray(parts)) {
            const textPart = parts.find((p: any) => !p?.thought && typeof p?.text === "string" && p.text.trim().length > 0);
            if (textPart?.text) {
              let finalCaption = String(textPart.text).trim();
              if (!includeLinks) {
                finalCaption = finalCaption
                  .replace(/https?:\/\/\S+/gi, "")
                  .replace(/\n{3,}/g, "\n\n")
                  .trim();
                if (!finalCaption.includes(CONTACT_EMAIL)) {
                  finalCaption = `${finalCaption}\n\n${language === "bn" ? "যোগাযোগ" : "Contact"}: ${CONTACT_EMAIL}`;
                }
              } else {
                if (!finalCaption.includes(courseUrl)) {
                  finalCaption += `\n\nDirect Link: ${courseUrl}`;
                }
                if (!finalCaption.includes(CONTACT_EMAIL)) {
                  finalCaption += `\nContact: ${CONTACT_EMAIL}`;
                }
              }
              return NextResponse.json({
                caption: finalCaption,
                source: "gemini_ai",
                geminiConfigured: true,
                model,
              });
            }
          }
          lastErr = `${model} returned empty text`;
        } else {
          const errBody = await res.json().catch(() => null);
          lastErr = `${model} HTTP ${res.status}: ${errBody?.error?.message || res.statusText}`;
        }
      } catch (err: any) {
        lastErr = `${model}: ${err?.message || "request failed"}`;
      }
    }

    return NextResponse.json(
      { source: "failed", geminiConfigured: true, aiError: lastErr },
      { status: 502 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { source: "failed", aiError: err?.message || "Invalid request" },
      { status: 400 }
    );
  }
}
