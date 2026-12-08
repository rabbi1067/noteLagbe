package com.notelagbe.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.entity.Resource;
import com.notelagbe.entity.ResourceType;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.ResourceRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Super Admin Facebook Page Auto-Post & Gemini AI Caption Service.
 * All credentials (FACEBOOK_PAGE_ID, FACEBOOK_PAGE_ACCESS_TOKEN, GEMINI_API_KEY)
 * are resolved strictly from server environment variables — never stored in Git/YAML.
 */
@Service
public class FacebookPostService {

    private static final Logger log = LoggerFactory.getLogger(FacebookPostService.class);
    private static final String DEFAULT_SITE_URL = "https://note-lagbe-sandy.vercel.app";
    private static final String CONTACT_EMAIL = "info.notelagbe@gmail.com";
    private static final String DEFAULT_FB_PAGE_URL = "https://www.facebook.com/profile.php?id=61596670302773";
    private static final String GRAPH_API_BASE = "https://graph.facebook.com/v21.0";
    private static final int MAX_THUMBNAIL_BYTES = 8 * 1024 * 1024;

    private final ResourceRepository resourceRepository;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final Map<String, CachedPageToken> pageTokenCache = new ConcurrentHashMap<>();

    private record CachedPageToken(String token, long expiresAtMs) {}

    @Value("${FACEBOOK_PAGE_ID:}")
    private String facebookPageId;

    @Value("${FACEBOOK_PAGE_ACCESS_TOKEN:}")
    private String facebookPageAccessToken;

    @Value("${gemini.api-key:}")
    private String geminiApiKey;

    @Autowired(required = false)
    private LiveSyncService liveSyncService;

    public FacebookPostService(ResourceRepository resourceRepository, ObjectMapper objectMapper) {
        this.resourceRepository = resourceRepository;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .build();
    }

    public Map<String, Object> getConfigStatus() {
        String pageId = resolvePageId();
        String token = resolvePageToken();
        boolean configured = !pageId.isBlank() && !token.isBlank();

        Map<String, Object> status = new LinkedHashMap<>();
        status.put("configured", configured);
        status.put("pageIdMasked", maskValue(pageId));
        status.put("pageUrl", !pageId.isBlank() ? "https://www.facebook.com/profile.php?id=" + pageId : DEFAULT_FB_PAGE_URL);
        status.put("contactEmail", CONTACT_EMAIL);
        status.put("siteUrl", DEFAULT_SITE_URL);
        status.put("geminiConfigured", !resolveGeminiKey().isBlank());
        return status;
    }

    public Map<String, Object> generateAiCaption(Long resourceId, String tone, String language, boolean includeLinks, String siteBaseUrl) {
        Resource resource = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + resourceId));

        String cleanTone = (tone != null && !tone.isBlank()) ? tone.trim().toLowerCase(Locale.ROOT) : "professional";
        String cleanLang = (language != null && "bn".equalsIgnoreCase(language.trim())) ? "bn" : "en";
        String cleanBase = normalizeSiteUrl(siteBaseUrl);
        String courseCode = resource.getCourse() != null && resource.getCourse().getCode() != null
                ? resource.getCourse().getCode().trim().toUpperCase(Locale.ROOT)
                : "SEU";
        String courseTitle = resource.getCourse() != null && resource.getCourse().getTitle() != null
                ? resource.getCourse().getTitle().trim()
                : resource.getTitle();
        String dept = resource.getDepartment() != null && !resource.getDepartment().isBlank()
                ? resource.getDepartment().trim().toUpperCase(Locale.ROOT)
                : (resource.getCourse() != null && resource.getCourse().getDepartment() != null
                        ? resource.getCourse().getDepartment().trim().toUpperCase(Locale.ROOT)
                        : "CSE");
        String facultyLabel = resource.getTeacher() != null
                ? resource.getTeacher().getName() + (resource.getTeacher().getInitial() != null && !resource.getTeacher().getInitial().isBlank()
                        ? " [" + resource.getTeacher().getInitial() + "]"
                        : "")
                : "Department Faculty";
        String semester = resource.getSemesterName() != null && !resource.getSemesterName().isBlank()
                ? resource.getSemesterName().trim()
                : String.valueOf(resource.getAcademicYear());
        String typeLabel = formatResourceTypeLabel(resource.getType());
        String courseUrl = cleanBase + "/courses/" + URLEncoder.encode(courseCode, StandardCharsets.UTF_8);

        String fallbackCaption = buildFallbackCaption(
                cleanTone, cleanLang, includeLinks, courseCode, courseTitle, resource.getTitle(), typeLabel, facultyLabel, semester, dept, courseUrl);

        String apiKey = resolveGeminiKey();
        String finalCaption = fallbackCaption;
        String source = "smart_template";
        String[] aiErrorOut = new String[1];

        if (!apiKey.isBlank()) {
            String aiGenerated = callGeminiForCaption(
                    apiKey, cleanTone, cleanLang, includeLinks, courseCode, courseTitle, resource.getTitle(), typeLabel, facultyLabel, semester, dept, courseUrl, aiErrorOut);
            if (aiGenerated != null && !aiGenerated.isBlank()) {
                finalCaption = ensureMandatoryFooterLinks(aiGenerated, courseUrl, includeLinks);
                source = "gemini_ai";
            }
        } else {
            aiErrorOut[0] = "GEMINI_API_KEY is not configured on backend.";
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("caption", finalCaption);
        result.put("source", source);
        result.put("geminiConfigured", !apiKey.isBlank());
        result.put("aiError", "gemini_ai".equals(source) ? null : aiErrorOut[0]);
        result.put("tone", cleanTone);
        result.put("language", cleanLang);
        result.put("includeLinks", includeLinks);
        result.put("courseCode", courseCode);
        result.put("courseUrl", courseUrl);
        return result;
    }

    public Map<String, Object> publishResourceToFacebook(
            Long resourceId,
            String caption,
            String imageBase64,
            Integer scheduleOffsetMinutes) {
        return publishResourceToFacebook(resourceId, caption, imageBase64, scheduleOffsetMinutes, null);
    }

    public Map<String, Object> publishResourceToFacebook(
            Long resourceId,
            String caption,
            String imageBase64,
            Integer scheduleOffsetMinutes,
            Long scheduledPublishTimeEpoch) {
        Resource resource = resourceRepository.findById(resourceId)
                .orElseThrow(() -> new ResourceNotFoundException("Resource not found: " + resourceId));

        String pageId = resolvePageId();
        String accessToken = resolvePageToken();
        if (pageId.isBlank() || accessToken.isBlank()) {
            throw new ApiException(
                    "Facebook Page credentials are not configured on the server. Set FACEBOOK_PAGE_ID and FACEBOOK_PAGE_ACCESS_TOKEN environment variables.",
                    HttpStatus.BAD_REQUEST);
        }

        String cleanCaption = caption != null ? caption.trim() : "";
        if (cleanCaption.isEmpty()) {
            throw new ApiException("Facebook post caption cannot be empty.", HttpStatus.BAD_REQUEST);
        }

        boolean isJpeg = imageBase64 != null && imageBase64.startsWith("data:image/jpeg");
        byte[] imageBytes = decodeBase64Png(imageBase64);

        long nowEpoch = Instant.now().getEpochSecond();
        boolean scheduled = false;
        long scheduledEpochSeconds = 0L;
        if (scheduledPublishTimeEpoch != null && scheduledPublishTimeEpoch > 0) {
            long diffSeconds = scheduledPublishTimeEpoch - nowEpoch;
            if (diffSeconds < 600L) {
                throw new ApiException("Facebook requires scheduled posts to be at least 10 minutes in the future.", HttpStatus.BAD_REQUEST);
            }
            if (diffSeconds > 30L * 24L * 3600L) {
                throw new ApiException("Facebook allows scheduling posts up to 30 days ahead.", HttpStatus.BAD_REQUEST);
            }
            scheduled = true;
            scheduledEpochSeconds = scheduledPublishTimeEpoch;
        } else if (scheduleOffsetMinutes != null && scheduleOffsetMinutes >= 10) {
            if (scheduleOffsetMinutes > 30 * 24 * 60) {
                throw new ApiException("Facebook allows scheduling posts up to 30 days ahead.", HttpStatus.BAD_REQUEST);
            }
            scheduled = true;
            scheduledEpochSeconds = nowEpoch + (long) scheduleOffsetMinutes * 60L;
        }

        try {
            String effectivePageToken = resolveEffectivePageAccessToken(pageId, accessToken);
            String boundary = "----NoteLagbeBoundary" + UUID.randomUUID().toString().replace("-", "");
            byte[] bodyBytes = buildMultipartPhotoPayload(boundary, effectivePageToken, cleanCaption, imageBytes, isJpeg, scheduled, scheduledEpochSeconds);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(GRAPH_API_BASE + "/" + URLEncoder.encode(pageId, StandardCharsets.UTF_8) + "/photos"))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .timeout(Duration.ofSeconds(25))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(bodyBytes))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String fbErrorMsg = extractFacebookErrorMessage(response.body());
                log.warn("[Facebook Auto-Post] Graph API HTTP {}: {}", response.statusCode(), fbErrorMsg);
                if (fbErrorMsg.contains("200") || fbErrorMsg.toLowerCase(Locale.ROOT).contains("other users")) {
                    fbErrorMsg = fbErrorMsg
                            + " — Make sure FACEBOOK_PAGE_ACCESS_TOKEN is a Page Access Token for Page " + pageId
                            + " (in Meta Graph API Explorer, select 'NoteLagbe' under 'User or Page' with 'pages_manage_posts' & 'pages_read_engagement' permissions).";
                }
                throw new ApiException("Facebook Graph API error: " + fbErrorMsg, HttpStatus.BAD_GATEWAY);
            }

            JsonNode resJson = objectMapper.readTree(response.body());
            String postId = resJson.path("post_id").asText("");
            if (postId.isBlank()) {
                postId = resJson.path("id").asText("posted");
            }

            LocalDateTime postedAt = LocalDateTime.now();
            resource.setFbPostId(postId);
            resource.setFbPostedAt(postedAt);
            resourceRepository.save(resource);

            if (liveSyncService != null) {
                try {
                    liveSyncService.broadcast("resource", "updated", resource.getId());
                } catch (Exception ignored) {}
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("postId", postId);
            out.put("scheduled", scheduled);
            if (scheduled && scheduledEpochSeconds > 0) {
                out.put("scheduledPublishAt", Instant.ofEpochSecond(scheduledEpochSeconds).toString());
            }
            out.put("fbPostedAt", postedAt.toString());
            out.put("message", scheduled
                    ? "Post scheduled on NoteLagbe Facebook Page successfully!"
                    : "Published to NoteLagbe Facebook Page successfully!");
            return out;
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("[Facebook Auto-Post] Failed to publish resource {}: {}", resourceId, ex.getMessage());
            throw new ApiException("Could not reach Facebook Graph API: " + ex.getMessage(), HttpStatus.BAD_GATEWAY);
        }
    }

    protected String callGeminiForCaption(
            String apiKey,
            String tone,
            String language,
            boolean includeLinks,
            String courseCode,
            String courseTitle,
            String materialTitle,
            String typeLabel,
            String facultyLabel,
            String semester,
            String dept,
            String courseUrl,
            String[] errorOut) {
        String toneInstruction = switch (tone) {
            case "exam" -> "Write an energetic, exam-focused alert for Southeast University (SEU) students preparing for midterms/finals.";
            case "banglish", "friendly" -> "Write in a warm, engaging, student-friendly university community tone.";
            default -> "Write in a clean, authoritative, professional academic announcement tone suitable for an official university archive page.";
        };

        String langInstruction = "bn".equals(language)
                ? "LANGUAGE REQUIREMENT: Write the entire caption in natural, polished Bengali (বাংলা) script (keep course codes like " + courseCode + ", technical terms, and email in English)."
                : "LANGUAGE REQUIREMENT: Write the entire caption strictly in natural, polished English.";

        String linkRules = includeLinks
                ? "5. MUST include this exact Course Link: " + courseUrl + "\n"
                        + "6. MUST include Contact Email: " + CONTACT_EMAIL + "\n"
                        + "7. MUST include Facebook Page: " + DEFAULT_FB_PAGE_URL + "\n"
                : "5. DO NOT include ANY website URLs or http/https links (for maximum Facebook organic reach).\n"
                        + "6. MUST include ONLY Contact Email: " + CONTACT_EMAIL + "\n"
                        + "7. Keep the caption clean and professional above the contact email.\n";

        String prompt = "You are writing a Facebook Page post caption for 'NoteLagbe' (Southeast University academic archive).\n"
                + toneInstruction + "\n"
                + langInstruction + "\n"
                + "STRICT RULES:\n"
                + "1. Use ONLY the verified metadata below. Never invent topics, years, or claims.\n"
                + "2. NEVER mention any contributor, student, or uploader name anywhere in the caption.\n"
                + "3. Keep it crisp, scannable (4-7 short lines), with 2-4 tasteful emojis max.\n"
                + "4. Format Resource and Semester cleanly on separate lines (e.g. 'Resource: " + typeLabel + "' and 'Semester: " + semester + "') without duplicating the course code.\n"
                + linkRules
                + "8. End with hashtags: #NoteLagbe #SEU #" + courseCode + " #" + dept + " #SoutheastUniversity\n"
                + "Variation seed: " + UUID.randomUUID().toString().substring(0, 8) + "\n\n"
                + "Verified Metadata:\n"
                + "- Course: " + courseCode + " — " + courseTitle + "\n"
                + "- Resource Type: " + typeLabel + "\n"
                + "- Semester: " + semester + "\n"
                + "- Instructor: " + facultyLabel + "\n"
                + "- Department: " + dept;

        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", prompt)))));
            payload.put("generationConfig", Map.of(
                    "temperature", 0.72,
                    "maxOutputTokens", 1400,
                    "topP", 0.92
            ));
            String requestJson = objectMapper.writeValueAsString(payload);

            String[] candidateModels = {
                "gemini-2.0-flash",
                "gemini-2.5-flash",
                "gemini-flash-latest",
                "gemini-flash-lite-latest",
                "gemini-1.5-flash"
            };
            for (String model : candidateModels) {
                try {
                    String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
                    HttpRequest httpReq = HttpRequest.newBuilder()
                            .uri(URI.create(endpoint))
                            .header("Content-Type", "application/json")
                            .header("x-goog-api-key", apiKey.trim())
                            .timeout(Duration.ofSeconds(10))
                            .POST(HttpRequest.BodyPublishers.ofString(requestJson))
                            .build();

                    HttpResponse<String> httpRes = httpClient.send(httpReq, HttpResponse.BodyHandlers.ofString());
                    if (httpRes.statusCode() >= 200 && httpRes.statusCode() < 300) {
                        JsonNode root = objectMapper.readTree(httpRes.body());
                        JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
                        if (parts.isArray()) {
                            for (JsonNode part : parts) {
                                if (part.path("thought").asBoolean(false)) continue;
                                String text = part.path("text").asText("");
                                if (!text.isBlank()) {
                                    return text.trim();
                                }
                            }
                        }
                        if (errorOut != null && errorOut.length > 0) {
                            errorOut[0] = model + " returned empty text";
                        }
                    } else {
                        String errMsg = extractFacebookErrorMessage(httpRes.body());
                        log.warn("[Facebook Caption Gemini] Model {} returned HTTP {}: {}", model, httpRes.statusCode(), errMsg);
                        if (errorOut != null && errorOut.length > 0) {
                            errorOut[0] = model + " HTTP " + httpRes.statusCode() + ": " + errMsg;
                        }
                    }
                } catch (Exception ex) {
                    log.warn("[Facebook Caption Gemini] Model {} failed: {}", model, ex.getMessage());
                    if (errorOut != null && errorOut.length > 0) {
                        errorOut[0] = model + ": " + ex.getMessage();
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("[Facebook Caption Gemini] Fallback used: {}", ex.getMessage());
            if (errorOut != null && errorOut.length > 0) {
                errorOut[0] = ex.getMessage();
            }
        }
        return null;
    }

    private String buildFallbackCaption(
            String tone,
            String language,
            boolean includeLinks,
            String courseCode,
            String courseTitle,
            String materialTitle,
            String typeLabel,
            String facultyLabel,
            String semester,
            String dept,
            String courseUrl) {
        if ("bn".equals(language)) {
            String footerBn = includeLinks
                    ? "সরাসরি কোর্স দেখতে ভিজিট করুন:\n" + courseUrl + "\n\n"
                            + "যোগাযোগ: " + CONTACT_EMAIL + "\n"
                            + "ফেসবুক পেজ: " + DEFAULT_FB_PAGE_URL + "\n\n"
                    : "যোগাযোগ: " + CONTACT_EMAIL + "\n\n";
            if ("exam".equals(tone)) {
                return "পরীক্ষার সেরা প্রস্তুতি — " + courseCode + " (" + courseTitle + ")!\n\n"
                        + "কোর্স: " + courseCode + " — " + courseTitle + "\n"
                        + "রিসোর্স: " + typeLabel + "\n"
                        + "সেমিস্টার: " + semester + "\n"
                        + "শিক্ষক: " + facultyLabel + "\n\n"
                        + footerBn
                        + "#NoteLagbe #SEUExamPrep #" + courseCode + " #" + dept + " #SoutheastUniversity";
            }
            return "NoteLagbe-তে নতুন একাডেমিক রিসোর্স যুক্ত হয়েছে!\n\n"
                    + "কোর্স: " + courseCode + " — " + courseTitle + "\n"
                    + "রিসোর্স: " + typeLabel + "\n"
                    + "সেমিস্টার: " + semester + "\n"
                    + "শিক্ষক: " + facultyLabel + "\n\n"
                    + footerBn
                    + "#NoteLagbe #SEU #" + courseCode + " #" + dept + " #SoutheastUniversity";
        }

        String footerEn = includeLinks
                ? "Access directly:\n" + courseUrl + "\n\n"
                        + "Contact: " + CONTACT_EMAIL + "\n"
                        + "Facebook Page: " + DEFAULT_FB_PAGE_URL + "\n\n"
                : "Contact: " + CONTACT_EMAIL + "\n\n";
        if ("exam".equals(tone)) {
            return "Exam Prep Alert for " + courseCode + "!\n\n"
                    + "Course: " + courseCode + " — " + courseTitle + "\n"
                    + "Resource: " + typeLabel + "\n"
                    + "Semester: " + semester + "\n"
                    + "Instructor: " + facultyLabel + "\n\n"
                    + footerEn
                    + "#NoteLagbe #SEUExamPrep #" + courseCode + " #" + dept + " #SoutheastUniversity";
        }
        return "New Academic Resource Added on NoteLagbe\n\n"
                + "Course: " + courseCode + " — " + courseTitle + "\n"
                + "Resource: " + typeLabel + "\n"
                + "Semester: " + semester + "\n"
                + "Instructor: " + facultyLabel + "\n\n"
                + footerEn
                + "#NoteLagbe #SEU #" + courseCode + " #" + dept + " #SoutheastUniversity";
    }

    private String codeOrTitle(String courseCode, String courseTitle) {
        return courseCode + " (" + courseTitle + ")";
    }

    private String ensureMandatoryFooterLinks(String caption, String courseUrl, boolean includeLinks) {
        String cleaned = caption.trim();
        if (!includeLinks) {
            cleaned = cleaned
                    .replaceAll("(?im)^.*(access directly|open directly|direct link|facebook page|facebook:|সরাসরি .*ভিজিট|ফেসবুক পেজ).*\\R?", "")
                    .replaceAll("https?://\\S+", "")
                    .replaceAll("\\n{3,}", "\n\n")
                    .trim();
            if (!cleaned.contains(CONTACT_EMAIL)) {
                cleaned = cleaned + "\n\nContact: " + CONTACT_EMAIL;
            }
            return cleaned;
        }
        StringBuilder sb = new StringBuilder(cleaned);
        if (!cleaned.contains(courseUrl)) {
            sb.append("\n\nDirect Link: ").append(courseUrl);
        }
        if (!cleaned.contains(CONTACT_EMAIL)) {
            sb.append("\nContact: ").append(CONTACT_EMAIL);
        }
        return sb.toString();
    }

    private byte[] buildMultipartPhotoPayload(
            String boundary,
            String accessToken,
            String caption,
            byte[] imageBytes,
            boolean isJpeg,
            boolean scheduled,
            long scheduledEpochSeconds) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        writeFormField(out, boundary, "access_token", accessToken);
        writeFormField(out, boundary, "caption", caption);
        if (scheduled) {
            writeFormField(out, boundary, "published", "false");
            writeFormField(out, boundary, "scheduled_publish_time", String.valueOf(scheduledEpochSeconds));
        } else {
            writeFormField(out, boundary, "published", "true");
        }
        String fileName = isJpeg ? "notelagbe-thumbnail.jpg" : "notelagbe-thumbnail.png";
        String mimeType = isJpeg ? "image/jpeg" : "image/png";
        out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(("Content-Disposition: form-data; name=\"source\"; filename=\"" + fileName + "\"\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(("Content-Type: " + mimeType + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(imageBytes);
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
        out.write(("--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
        return out.toByteArray();
    }

    private void writeFormField(ByteArrayOutputStream out, String boundary, String name, String value) throws Exception {
        out.write(("--" + boundary + "\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(("Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.write(value.getBytes(StandardCharsets.UTF_8));
        out.write("\r\n".getBytes(StandardCharsets.UTF_8));
    }

    private byte[] decodeBase64Png(String imageBase64) {
        if (imageBase64 == null || imageBase64.isBlank()) {
            throw new ApiException("Thumbnail image payload is required.", HttpStatus.BAD_REQUEST);
        }
        String raw = imageBase64.trim();
        int commaIdx = raw.indexOf(',');
        if (commaIdx > 0 && raw.substring(0, commaIdx).contains("base64")) {
            raw = raw.substring(commaIdx + 1);
        }
        try {
            byte[] bytes = Base64.getDecoder().decode(raw);
            if (bytes.length == 0 || bytes.length > MAX_THUMBNAIL_BYTES) {
                throw new ApiException("Thumbnail image size must be between 1 byte and 8 MB.", HttpStatus.BAD_REQUEST);
            }
            return bytes;
        } catch (IllegalArgumentException ex) {
            throw new ApiException("Invalid Base64 thumbnail image format.", HttpStatus.BAD_REQUEST);
        }
    }

    private String resolveEffectivePageAccessToken(String pageId, String rawToken) {
        String cacheKey = pageId + ":" + rawToken.hashCode();
        CachedPageToken cached = pageTokenCache.get(cacheKey);
        long now = System.currentTimeMillis();
        if (cached != null && now < cached.expiresAtMs()) {
            return cached.token();
        }

        try {
            String url = GRAPH_API_BASE + "/" + URLEncoder.encode(pageId, StandardCharsets.UTF_8)
                    + "?fields=access_token&access_token=" + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                JsonNode json = objectMapper.readTree(res.body());
                String pageTok = json.path("access_token").asText("");
                if (!pageTok.isBlank()) {
                    String resolved = pageTok.trim();
                    pageTokenCache.put(cacheKey, new CachedPageToken(resolved, now + 6L * 3600_000L));
                    return resolved;
                }
            }
        } catch (Exception ignored) {}

        try {
            String accountsUrl = GRAPH_API_BASE + "/me/accounts?fields=id,name,access_token&access_token="
                    + URLEncoder.encode(rawToken, StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(accountsUrl))
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();
            HttpResponse<String> res = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                JsonNode data = objectMapper.readTree(res.body()).path("data");
                if (data.isArray()) {
                    for (JsonNode item : data) {
                        if (pageId.equals(item.path("id").asText(""))) {
                            String tok = item.path("access_token").asText("");
                            if (!tok.isBlank()) {
                                String resolved = tok.trim();
                                pageTokenCache.put(cacheKey, new CachedPageToken(resolved, now + 6L * 3600_000L));
                                return resolved;
                            }
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        return rawToken;
    }

    private String extractFacebookErrorMessage(String body) {
        try {
            JsonNode err = objectMapper.readTree(body).path("error");
            String msg = err.path("message").asText("");
            if (!msg.isBlank()) return msg;
        } catch (Exception ignored) {}
        return body != null && body.length() > 200 ? body.substring(0, 200) : (body != null ? body : "Unknown Graph API error");
    }

    private String formatResourceTypeLabel(ResourceType type) {
        if (type == null) return "Academic Material";
        return switch (type) {
            case NOTE -> "Lecture Handnote";
            case MID_QUESTION -> "Midterm Question";
            case FINAL_QUESTION -> "Final Question";
            case QUIZ_CT, LAB_QUIZ -> "Quiz / CT Question";
            case DOC_NOTE -> "Doc File Note";
            case LAB_HAND_NOTE -> "Lab Handnote";
            case LAB_REPORT -> "Lab Report";
            case LAB_MANUAL -> "Lab Manual";
            case LAB_FINAL -> "Lab Final Question";
            case PROJECT_LINK -> "Project Resource";
            default -> "Academic Resource";
        };
    }

    private String normalizeSiteUrl(String url) {
        if (url != null && url.startsWith("https://") && !url.contains("localhost")) {
            return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
        }
        return DEFAULT_SITE_URL;
    }

    private String stripQuotesAndTrim(String val) {
        if (val == null) return "";
        String t = val.trim();
        if ((t.startsWith("\"") && t.endsWith("\"")) || (t.startsWith("'") && t.endsWith("'"))) {
            if (t.length() >= 2) {
                t = t.substring(1, t.length() - 1).trim();
            }
        }
        return t;
    }

    private String resolvePageId() {
        String prop = stripQuotesAndTrim(facebookPageId);
        if (!prop.isBlank()) return prop;
        return stripQuotesAndTrim(System.getenv("FACEBOOK_PAGE_ID"));
    }

    private String resolvePageToken() {
        String prop = stripQuotesAndTrim(facebookPageAccessToken);
        if (!prop.isBlank()) return prop;
        return stripQuotesAndTrim(System.getenv("FACEBOOK_PAGE_ACCESS_TOKEN"));
    }

    private String resolveGeminiKey() {
        String prop = stripQuotesAndTrim(geminiApiKey);
        if (!prop.isBlank()) return prop;
        String env = stripQuotesAndTrim(System.getenv("GEMINI_API_KEY"));
        if (!env.isBlank()) return env;
        return stripQuotesAndTrim(System.getenv("GOOGLE_API_KEY"));
    }

    private String maskValue(String val) {
        if (val == null || val.isBlank()) return "";
        if (val.length() <= 6) return "***";
        return val.substring(0, 3) + "..." + val.substring(val.length() - 3);
    }
}
