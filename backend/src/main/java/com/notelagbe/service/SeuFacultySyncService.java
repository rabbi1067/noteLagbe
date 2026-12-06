package com.notelagbe.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.entity.*;
import com.notelagbe.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SeuFacultySyncService {

    private static final Logger log = LoggerFactory.getLogger(SeuFacultySyncService.class);
    private static final String SEU_PROFILE_PIC_PREFIX = "https://ums-local.seu.edu.bd/file-server/v/2.0.0/profile-picture/";

    private final TeacherRepository teacherRepository;
    private final LiveSyncService liveSyncService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    @Autowired(required = false)
    private DepartmentRepository departmentRepository;

    @Autowired(required = false)
    private TeacherCourseRepository teacherCourseRepository;

    @Autowired(required = false)
    private ResourceRepository resourceRepository;

    @Autowired(required = false)
    private ReviewRepository reviewRepository;

    @Autowired(required = false)
    private UnlockedCourseRepository unlockedCourseRepository;

    @Autowired(required = false)
    private ContributionRequestRepository contributionRequestRepository;

    public SeuFacultySyncService(TeacherRepository teacherRepository,
                                 LiveSyncService liveSyncService,
                                 ObjectMapper objectMapper) {
        this.teacherRepository = teacherRepository;
        this.liveSyncService = liveSyncService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(12))
                .followRedirects(HttpClient.Redirect.ALWAYS)
                .build();
    }

    public static class LiveFacultyRecord {
        public String name;
        public String initial;
        public String designation;
        public String room;
        public String phone;
        public String ext;
        public String email;
        public String image;
        public boolean onLeave;
        public FacultyCategory category;
        public String department;
    }

    /**
     * Backward-compatible entrypoint used by AcademicCatalogInitializer and /api/teachers/sync-cse.
     * Prefers live scraping from cse.seu.edu.bd/cse-faculties-staff, with safe fallback to bundled snapshot if offline.
     */
    @CacheEvict(value = {"teachers", "teacher_details", "teacher_courses", "courses", "course_details", "admin_analytics", "admin_stats"}, allEntries = true)
    @Transactional
    public Map<String, Object> syncCseFaculties() {
        log.info("Starting SEU CSE Faculty Sync (Live -> https://cse.seu.edu.bd/cse-faculties-staff)...");
        try {
            List<LiveFacultyRecord> live = fetchLiveDepartmentFaculty("CSE", "https://cse.seu.edu.bd/cse-faculties-staff");
            if (!live.isEmpty()) {
                return reconcileTeachers(Map.of("CSE", live), true, "https://cse.seu.edu.bd/cse-faculties-staff");
            }
        } catch (Exception liveEx) {
            log.warn("Live CSE faculty fetch unavailable ({}), falling back to bundled official snapshot.", liveEx.getMessage());
        }

        // Offline bootstrap fallback from bundled official SEU CSE snapshot (no removal in fallback mode)
        try {
            ClassPathResource resource = new ClassPathResource("data/seu_cse_official_scraped.json");
            if (!resource.exists()) {
                throw new IllegalStateException("SEU CSE scraped data file not found in resources");
            }
            List<Map<String, Object>> scrapedList;
            try (InputStream is = resource.getInputStream()) {
                scrapedList = objectMapper.readValue(is, new TypeReference<>() {});
            }
            List<LiveFacultyRecord> fallbackRecords = new ArrayList<>();
            for (Map<String, Object> m : scrapedList) {
                LiveFacultyRecord rec = new LiveFacultyRecord();
                rec.name = asTrimmedString(m.get("name"));
                if (rec.name.isEmpty()) continue;
                rec.designation = asTrimmedString(m.get("designation"));
                rec.room = asTrimmedString(m.get("room"));
                rec.phone = asTrimmedString(m.get("phone"));
                rec.ext = asTrimmedString(m.get("ext"));
                rec.email = asTrimmedString(m.get("email"));
                rec.image = normalizeFacultyImage(asTrimmedString(m.get("image")));
                rec.category = FacultyCategory.FULL_TIME_FACULTY;
                rec.department = "CSE";
                fallbackRecords.add(rec);
            }
            return reconcileTeachers(Map.of("CSE", fallbackRecords), false, "classpath:data/seu_cse_official_scraped.json");
        } catch (Exception e) {
            log.error("Failed to sync CSE faculties: {}", e.getMessage(), e);
            throw new RuntimeException("CSE Faculty sync failed: " + e.getMessage(), e);
        }
    }

    /**
     * Live-scrapes faculty rosters across official SEU department websites stored in DB,
     * adds new faculty, updates existing profiles, and safely removes departed faculty.
     */
    @CacheEvict(value = {"teachers", "teacher_details", "teacher_courses", "courses", "course_details", "admin_analytics", "admin_stats"}, allEntries = true)
    @Transactional
    public Map<String, Object> syncAllOfficialDepartments(boolean pruneRemoved) {
        Map<String, String> deptFacultyUrls = resolveOfficialFacultyPageUrls();
        Map<String, List<LiveFacultyRecord>> perDeptScraped = new LinkedHashMap<>();

        for (Map.Entry<String, String> entry : deptFacultyUrls.entrySet()) {
            String deptCode = entry.getKey();
            String url = entry.getValue();
            try {
                List<LiveFacultyRecord> items = fetchLiveDepartmentFaculty(deptCode, url);
                if (!items.isEmpty()) {
                    perDeptScraped.put(deptCode, items);
                    log.info("[SEU Faculty Sync] Scraped {} live records for {} from {}", items.size(), deptCode, url);
                }
            } catch (Exception ex) {
                log.debug("[SEU Faculty Sync] Skipping {} ({}): {}", deptCode, url, ex.getMessage());
            }
        }

        if (perDeptScraped.isEmpty()) {
            return Map.of(
                    "status", "SKIPPED_OFFLINE",
                    "added", 0,
                    "updated", 0,
                    "removed", 0,
                    "unchanged", 0,
                    "syncedDepartments", Collections.emptyList(),
                    "timestamp", LocalDateTime.now().toString()
            );
        }

        return reconcileTeachers(perDeptScraped, pruneRemoved, "https://seu.edu.bd/programs");
    }

    protected Map<String, String> resolveOfficialFacultyPageUrls() {
        Map<String, String> map = new LinkedHashMap<>();
        // Prioritize CSE first so shared SE faculty stay mapped primarily to CSE
        map.put("CSE", "https://cse.seu.edu.bd/cse-faculties-staff");

        if (departmentRepository != null) {
            for (Department d : departmentRepository.findAllByOrderByDisplayOrderAscIdAsc()) {
                if (d.getCode() == null || d.getCode().isBlank()) continue;
                String code = d.getCode().trim().toUpperCase(Locale.ROOT);
                // Strictly only sync faculty for Active departments (CSE by default; others once activated by Admin)
                if (!d.isActive() && !"CSE".equals(code)) continue;
                if (map.containsKey(code)) continue;

                String portal = d.getWebsiteUrl();
                if ((portal == null || portal.isBlank()) && "SWE".equals(code)) {
                    portal = "https://swe.seu.edu.bd";
                }
                if (portal == null || portal.isBlank()) continue;
                String facultyUrl = discoverFacultyLinkFromPortal(portal, code);
                if (facultyUrl != null) {
                    map.put(code, facultyUrl);
                }
            }
        }
        return map;
    }

    private String discoverFacultyLinkFromPortal(String portalUrl, String deptCode) {
        try {
            String html = fetchOfficialSeuHtml(portalUrl);
            JsonNode props = extractInertiaPageProps(html);
            for (JsonNode sec : props.path("sections")) {
                JsonNode items = sec.path("contents").path("module_contents").path("navmenu_items");
                if (!items.isArray()) continue;
                for (JsonNode ni : items) {
                    String name = ni.path("name").asText("").toLowerCase(Locale.ROOT);
                    String url = ni.path("url").asText("").trim();
                    if ((name.contains("facult") || name.contains("officer")) && !url.isBlank()) {
                        return resolveRelativeSeuUrl(portalUrl, url);
                    }
                }
            }
        } catch (Exception ignored) {}
        String cleanPortal = portalUrl.endsWith("/") ? portalUrl.substring(0, portalUrl.length() - 1) : portalUrl;
        return cleanPortal + "/" + deptCode.toLowerCase(Locale.ROOT) + "-faculties-staff";
    }

    private String resolveRelativeSeuUrl(String baseUrl, String target) {
        if (target == null || target.isBlank()) return baseUrl;
        if (target.startsWith("https://") || target.startsWith("http://")) {
            return target.replaceFirst("^http://", "https://");
        }
        URI base = URI.create(baseUrl);
        String origin = base.getScheme() + "://" + base.getHost();
        return origin + (target.startsWith("/") ? target : "/" + target);
    }

    protected List<LiveFacultyRecord> fetchLiveDepartmentFaculty(String deptCode, String targetUrl) throws Exception {
        String html = fetchOfficialSeuHtml(targetUrl);
        JsonNode props = extractInertiaPageProps(html);
        List<LiveFacultyRecord> out = new ArrayList<>();
        Set<String> seenKeys = new HashSet<>();

        for (JsonNode sec : props.path("sections")) {
            extractFacultyFromSection(sec, deptCode, FacultyCategory.FULL_TIME_FACULTY, out, seenKeys);
            JsonNode pages = sec.path("contents").path("module_contents").path("pages");
            if (pages.isArray()) {
                for (JsonNode page : pages) {
                    String slug = page.path("slug").asText("").toLowerCase(Locale.ROOT);
                    for (JsonNode pSec : page.path("sections")) {
                        FacultyCategory inferred = inferCategory(slug, pSec.path("contents").path("static_contents").asText(""));
                        extractFacultyFromSection(pSec, deptCode, inferred, out, seenKeys);
                    }
                }
            }
        }
        return out;
    }

    private FacultyCategory inferCategory(String slug, String staticContents) {
        String combined = (slug + " " + staticContents).toLowerCase(Locale.ROOT);
        if (combined.contains("part-time") || combined.contains("adjunct") || combined.contains("adjacent")) {
            return FacultyCategory.ADJUNCT_FACULTY;
        }
        if (combined.contains("staff") || combined.contains("officer")) {
            return FacultyCategory.OFFICERS_AND_STAFF;
        }
        return FacultyCategory.FULL_TIME_FACULTY;
    }

    private void extractFacultyFromSection(JsonNode sec,
                                           String deptCode,
                                           FacultyCategory fallbackCategory,
                                           List<LiveFacultyRecord> out,
                                           Set<String> seenKeys) {
        JsonNode list = sec.path("contents").path("initial_faculty_list");
        if (!list.isArray()) return;

        FacultyCategory cat = inferCategory("", sec.path("contents").path("static_contents").asText(""));
        if (cat == FacultyCategory.FULL_TIME_FACULTY) {
            cat = fallbackCategory;
        }

        for (JsonNode item : list) {
            String name = asTrimmedString(item.path("name").asText(""));
            if (name.isEmpty()) continue;

            LiveFacultyRecord rec = new LiveFacultyRecord();
            rec.name = name.replaceAll("\\s+", " ");
            rec.designation = asTrimmedString(item.path("designation").asText(""));
            rec.initial = asTrimmedString(item.path("facultyInitial").asText("")).toUpperCase(Locale.ROOT);
            rec.room = asTrimmedString(item.path("room").asText(""));
            rec.email = asTrimmedString(item.path("email").asText(""));
            rec.onLeave = item.path("onLeave").asBoolean(false);
            rec.image = normalizeFacultyImage(asTrimmedString(item.path("picture").asText("")));
            rec.category = cat;
            rec.department = deptCode;

            JsonNode phones = item.path("officePhoneList");
            if (phones.isArray() && !phones.isEmpty()) {
                JsonNode p0 = phones.get(0);
                if (p0.isObject()) {
                    rec.phone = asTrimmedString(p0.path("phone").asText(""));
                    rec.ext = asTrimmedString(p0.path("ext").asText(""));
                } else {
                    rec.phone = asTrimmedString(p0.asText(""));
                }
            }

            String dedupKey = normalizeName(rec.name) + "|" + (rec.email != null ? rec.email.toLowerCase(Locale.ROOT) : "");
            if (seenKeys.add(dedupKey)) {
                out.add(rec);
            }
        }
    }

    protected Map<String, Object> reconcileTeachers(Map<String, List<LiveFacultyRecord>> perDeptScraped,
                                                     boolean pruneRemoved,
                                                     String sourceUrl) {
        int added = 0;
        int updated = 0;
        int unchanged = 0;
        int removed = 0;

        List<Teacher> existingTeachers = teacherRepository.findAll();
        Map<String, Teacher> nameMap = new HashMap<>();
        Map<String, Teacher> emailMap = new HashMap<>();

        for (Teacher t : existingTeachers) {
            if (t.getName() != null) {
                nameMap.putIfAbsent(normalizeName(t.getName()), t);
            }
            if (t.getEmail() != null) {
                for (String e : t.getEmail().split(",")) {
                    String clean = e.trim().toLowerCase(Locale.ROOT);
                    if (!clean.isEmpty()) emailMap.putIfAbsent(clean, t);
                }
            }
        }

        Set<Long> matchedTeacherIdsGlobal = new HashSet<>();
        Set<String> syncedDeptsWithValidData = new HashSet<>();
        int totalScrapedCount = 0;

        for (Map.Entry<String, List<LiveFacultyRecord>> entry : perDeptScraped.entrySet()) {
            String deptCode = entry.getKey();
            List<LiveFacultyRecord> liveList = entry.getValue();
            if (liveList == null || liveList.isEmpty()) continue;

            totalScrapedCount += liveList.size();
            if (liveList.size() >= 5) {
                syncedDeptsWithValidData.add(deptCode.toUpperCase(Locale.ROOT));
            }

            for (LiveFacultyRecord rec : liveList) {
                Teacher target = findExistingTeacher(rec, emailMap, nameMap);
                if (target != null) {
                    matchedTeacherIdsGlobal.add(target.getId());
                    boolean changed = applyUpdates(target, rec);
                    if (changed) {
                        teacherRepository.save(target);
                        updated++;
                    } else {
                        unchanged++;
                    }
                } else {
                    Teacher newTeacher = new Teacher();
                    newTeacher.setName(rec.name);
                    newTeacher.setInitial(rec.initial != null && !rec.initial.isBlank() ? rec.initial : deriveInitial(rec.name));
                    newTeacher.setDesignation(rec.designation != null && !rec.designation.isBlank() ? rec.designation : "Lecturer");
                    newTeacher.setDepartment(deptCode);
                    newTeacher.setCategory(rec.category != null ? rec.category : FacultyCategory.FULL_TIME_FACULTY);
                    newTeacher.setRoom(rec.room != null && !rec.room.isBlank() && !"N/A".equalsIgnoreCase(rec.room) ? rec.room : "Main Campus");
                    newTeacher.setPhone(rec.phone != null ? rec.phone : "");
                    newTeacher.setExt(rec.ext != null ? rec.ext : "");
                    newTeacher.setEmail(rec.email != null ? rec.email : "");
                    newTeacher.setImage(rec.image);
                    newTeacher.setOnLeave(rec.onLeave);

                    Teacher saved = teacherRepository.save(newTeacher);
                    matchedTeacherIdsGlobal.add(saved.getId());
                    nameMap.put(normalizeName(saved.getName()), saved);
                    if (saved.getEmail() != null) {
                        for (String e : saved.getEmail().split(",")) {
                            String clean = e.trim().toLowerCase(Locale.ROOT);
                            if (!clean.isEmpty()) emailMap.putIfAbsent(clean, saved);
                        }
                    }
                    added++;
                }
            }
        }

        // Safely remove departed teachers ONLY for departments whose live SEU roster succeeded cleanly (>= 5 records)
        if (pruneRemoved && !syncedDeptsWithValidData.isEmpty()) {
            for (Teacher t : existingTeachers) {
                if (t.getId() == null || matchedTeacherIdsGlobal.contains(t.getId())) continue;
                String tDept = t.getDepartment() != null ? t.getDepartment().trim().toUpperCase(Locale.ROOT) : "CSE";
                if (!syncedDeptsWithValidData.contains(tDept)) continue;

                // Preserve study materials & contributions: only delete removed SEU faculty cleanly with FK unlinking
                safeRemoveDepartedTeacher(t);
                removed++;
            }
        }

        if (liveSyncService != null) {
            try {
                liveSyncService.broadcast("teacher", "updated", "SEU_OFFICIAL_SYNC");
            } catch (Exception ignored) {}
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "SUCCESS");
        response.put("sourceUrl", sourceUrl);
        response.put("syncedDepartments", new ArrayList<>(perDeptScraped.keySet()));
        response.put("totalOfficialScraped", totalScrapedCount);
        response.put("updated", updated);
        response.put("added", added);
        response.put("removed", removed);
        response.put("unchanged", unchanged);
        response.put("timestamp", LocalDateTime.now().toString());
        return response;
    }

    private Teacher findExistingTeacher(LiveFacultyRecord rec, Map<String, Teacher> emailMap, Map<String, Teacher> nameMap) {
        if (rec.email != null && !rec.email.isBlank()) {
            for (String em : rec.email.split(",")) {
                String cleanEm = em.trim().toLowerCase(Locale.ROOT);
                if (emailMap.containsKey(cleanEm)) {
                    return emailMap.get(cleanEm);
                }
            }
        }
        return nameMap.get(normalizeName(rec.name));
    }

    private boolean applyUpdates(Teacher target, LiveFacultyRecord rec) {
        boolean changed = false;
        if (rec.image != null && !rec.image.isBlank()) {
            if (target.getImage() == null || !target.getImage().contains("ums-local.seu.edu.bd")
                    || target.getImage().startsWith("./") || target.getImage().contains("avatar_blue")) {
                if (!Objects.equals(target.getImage(), rec.image)) {
                    target.setImage(rec.image);
                    changed = true;
                }
            }
        }
        if (rec.initial != null && !rec.initial.isBlank() && (target.getInitial() == null || target.getInitial().isBlank() || target.getInitial().equalsIgnoreCase("N/A"))) {
            target.setInitial(rec.initial);
            changed = true;
        }
        if (rec.room != null && !rec.room.isBlank() && !"N/A".equalsIgnoreCase(rec.room) && !"Main Campus".equalsIgnoreCase(rec.room) && !Objects.equals(target.getRoom(), rec.room)) {
            target.setRoom(rec.room);
            changed = true;
        }
        if (rec.designation != null && !rec.designation.isBlank() && !Objects.equals(target.getDesignation(), rec.designation)) {
            target.setDesignation(rec.designation);
            changed = true;
        }
        if (rec.phone != null && !rec.phone.isBlank() && !"N/A".equalsIgnoreCase(rec.phone) && !Objects.equals(target.getPhone(), rec.phone)) {
            target.setPhone(rec.phone);
            changed = true;
        }
        if (rec.ext != null && !rec.ext.isBlank() && !"N/A".equalsIgnoreCase(rec.ext) && !Objects.equals(target.getExt(), rec.ext)) {
            target.setExt(rec.ext);
            changed = true;
        }
        if (rec.email != null && !rec.email.isBlank() && (target.getEmail() == null || target.getEmail().isBlank())) {
            target.setEmail(rec.email);
            changed = true;
        }
        if (target.isOnLeave() != rec.onLeave) {
            target.setOnLeave(rec.onLeave);
            changed = true;
        }
        if (rec.category != null && target.getCategory() != rec.category) {
            target.setCategory(rec.category);
            changed = true;
        }
        return changed;
    }

    private void safeRemoveDepartedTeacher(Teacher teacher) {
        Long id = teacher.getId();
        if (teacherCourseRepository != null) {
            List<TeacherCourse> tcs = teacherCourseRepository.findByTeacherId(id);
            if (tcs != null && !tcs.isEmpty()) teacherCourseRepository.deleteAll(tcs);
        }
        if (resourceRepository != null) {
            List<Resource> resources = resourceRepository.findByTeacherId(id);
            for (Resource r : resources) {
                r.setTeacher(null);
            }
            if (!resources.isEmpty()) resourceRepository.saveAll(resources);
        }
        if (reviewRepository != null) {
            List<Review> reviews = reviewRepository.findByTeacherId(id);
            for (Review rev : reviews) {
                rev.setTeacher(null);
            }
            if (!reviews.isEmpty()) reviewRepository.saveAll(reviews);
        }
        if (contributionRequestRepository != null) {
            List<ContributionRequest> crs = contributionRequestRepository.findByRequestedTeacher1IdOrRequestedTeacher2Id(id, id);
            for (ContributionRequest cr : crs) {
                if (cr.getRequestedTeacher1() != null && id.equals(cr.getRequestedTeacher1().getId())) {
                    cr.setRequestedTeacher1(null);
                }
                if (cr.getRequestedTeacher2() != null && id.equals(cr.getRequestedTeacher2().getId())) {
                    cr.setRequestedTeacher2(null);
                }
            }
            if (!crs.isEmpty()) contributionRequestRepository.saveAll(crs);
        }
        if (unlockedCourseRepository != null) {
            unlockedCourseRepository.deleteByTeacherId(id);
        }
        teacherRepository.delete(teacher);
    }

    protected String fetchOfficialSeuHtml(String targetUrl) throws Exception {
        URI uri = URI.create(targetUrl);
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (!"https".equals(scheme) || !(host.equals("seu.edu.bd") || host.endsWith(".seu.edu.bd"))) {
            throw new SecurityException("Blocked non-official SEU URL during faculty sync: " + targetUrl);
        }
        HttpRequest request = HttpRequest.newBuilder()
                .uri(uri)
                .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")
                .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                .timeout(Duration.ofSeconds(15))
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("SEU returned HTTP status " + response.statusCode() + " for " + targetUrl);
        }
        return response.body();
    }

    private JsonNode extractInertiaPageProps(String html) throws Exception {
        Pattern pattern = Pattern.compile("data-page=([\"'])(.*?)\\1", Pattern.DOTALL);
        Matcher matcher = pattern.matcher(html);
        if (!matcher.find()) {
            throw new IllegalStateException("data-page attribute not found");
        }
        String rawJson = matcher.group(2)
                .replace("&quot;", "\"")
                .replace("&amp;", "&")
                .replace("&lt;", "<")
                .replace("&gt;", ">")
                .replace("&#039;", "'")
                .replace("&#39;", "'");
        return objectMapper.readTree(rawJson).path("props");
    }

    private String normalizeFacultyImage(String raw) {
        if (raw == null || raw.isBlank()) return null;
        if (raw.contains("avatar_blue")) return null;
        if (raw.startsWith("http://") || raw.startsWith("https://")) {
            return raw.replaceFirst("^http://", "https://");
        }
        if (raw.startsWith("/")) {
            return "https://seu.edu.bd" + raw;
        }
        return SEU_PROFILE_PIC_PREFIX + raw;
    }

    private String asTrimmedString(Object val) {
        if (val == null) return "";
        String s = val.toString().trim();
        return "null".equalsIgnoreCase(s) ? "" : s;
    }

    private String normalizeName(String name) {
        if (name == null) return "";
        return name.toLowerCase(Locale.ROOT)
                .replaceAll("(?i)\\b(prof\\.?|dr\\.?|engr\\.?|phd|m\\.sc\\.?|b\\.sc\\.?|md\\.?|muhammad|mohammad)\\b", "")
                .replaceAll("[^a-z0-9]", "")
                .trim();
    }

    private String deriveInitial(String name) {
        if (name == null || name.trim().isEmpty()) return "SEU";
        String clean = name.replaceAll("(?i)\\b(Prof\\.?|Dr\\.?|Engr\\.?|PhD)\\b", "").trim();
        String[] parts = clean.split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (!p.isEmpty() && Character.isLetter(p.charAt(0))) {
                sb.append(Character.toUpperCase(p.charAt(0)));
            }
        }
        return sb.length() >= 2 ? sb.substring(0, Math.min(sb.length(), 4)) : "FAC";
    }
}
