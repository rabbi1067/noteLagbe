package com.notelagbe.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.entity.Course;
import com.notelagbe.entity.Department;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.repository.CourseRepository;
import com.notelagbe.repository.DepartmentRepository;
import com.notelagbe.repository.SystemSettingRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.cache.CacheManager;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SeuOfficialSyncService {

    private static final Logger log = LoggerFactory.getLogger(SeuOfficialSyncService.class);
    public static final String LAST_SYNC_AT_KEY = "SEU_LAST_MONTHLY_SYNC_AT";
    public static final String LAST_SYNC_SUMMARY_KEY = "SEU_LAST_SYNC_SUMMARY_JSON";
    public static final int SYNC_INTERVAL_DAYS = 30;

    private static final Pattern TR_PATTERN = Pattern.compile("(?is)<tr[^>]*>(.*?)</tr>");
    private static final Pattern TD_PATTERN = Pattern.compile("(?is)<t[dh][^>]*>(.*?)</t[dh]>");
    private static final Pattern SEMESTER_PATTERN = Pattern.compile("(?is)(\\d+)(?:st|nd|rd|th)?\\s+Semester");
    private static final Pattern COURSE_CODE_PATTERN = Pattern.compile("^[A-Z]{2,5}\\d[A-Z0-9]{2,4}$");

    private final DepartmentService departmentService;
    private final SeuFacultySyncService seuFacultySyncService;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;
    private final SystemSettingRepository systemSettingRepository;
    private final LiveSyncService liveSyncService;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final AtomicBoolean syncRunning = new AtomicBoolean(false);

    @Value("${app.catalog.init-enabled:true}")
    private boolean autoStartupSyncEnabled = true;

    @Autowired(required = false)
    private CacheManager cacheManager;

    public SeuOfficialSyncService(DepartmentService departmentService,
                                  SeuFacultySyncService seuFacultySyncService,
                                  DepartmentRepository departmentRepository,
                                  CourseRepository courseRepository,
                                  SystemSettingRepository systemSettingRepository,
                                  LiveSyncService liveSyncService,
                                  ObjectMapper objectMapper) {
        this.departmentService = departmentService;
        this.seuFacultySyncService = seuFacultySyncService;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.systemSettingRepository = systemSettingRepository;
        this.liveSyncService = liveSyncService;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .followRedirects(HttpClient.Redirect.ALWAYS)
                .build();
    }

    @EventListener(ApplicationReadyEvent.class)
    public void triggerMonthlySyncCatchupOnStartup() {
        if (!autoStartupSyncEnabled) return;
        CompletableFuture.runAsync(() -> {
            try {
                Thread.sleep(15_000L);
                if (isMonthlySyncDue()) {
                    log.info("[SEU Monthly Sync] Initial/Monthly SEU official sync due — running background sync now.");
                    syncAllFromSeuOfficial(false);
                }
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            } catch (Exception ex) {
                log.warn("[SEU Monthly Sync] Startup catch-up check skipped: {}", ex.getMessage());
            }
        });
    }

    /**
     * Checks daily at 03:30 AM Asia/Dhaka whether 30 days have elapsed since the last official SEU sync.
     * Ensures 1-month periodic synchronization even across server restarts on managed platforms.
     */
    @Scheduled(cron = "0 30 3 * * *", zone = "Asia/Dhaka")
    public void scheduledMonthlyCheck() {
        if (isMonthlySyncDue()) {
            log.info("[SEU Monthly Sync] 30-day cycle reached — synchronizing official departments, courses, faculty & calendar from seu.edu.bd.");
            syncAllFromSeuOfficial(false);
        }
    }

    public boolean isMonthlySyncDue() {
        if (systemSettingRepository == null) return false;
        Optional<SystemSetting> lastOpt = systemSettingRepository.findBySettingKey(LAST_SYNC_AT_KEY);
        if (lastOpt.isEmpty() || lastOpt.get().getSettingValue() == null || lastOpt.get().getSettingValue().isBlank()) {
            return true;
        }
        try {
            LocalDateTime lastSync = LocalDateTime.parse(lastOpt.get().getSettingValue().trim(), DateTimeFormatter.ISO_LOCAL_DATE_TIME);
            return lastSync.isBefore(LocalDateTime.now().minusDays(SYNC_INTERVAL_DAYS));
        } catch (Exception e) {
            return true;
        }
    }

    public Map<String, Object> getSyncStatus() {
        Map<String, Object> status = new LinkedHashMap<>();
        status.put("intervalDays", SYNC_INTERVAL_DAYS);
        status.put("syncInProgress", syncRunning.get());

        String lastSyncAt = null;
        if (systemSettingRepository != null) {
            lastSyncAt = systemSettingRepository.findBySettingKey(LAST_SYNC_AT_KEY)
                    .map(SystemSetting::getSettingValue)
                    .orElse(null);
        }
        status.put("lastSyncAt", lastSyncAt);
        if (lastSyncAt != null && !lastSyncAt.isBlank()) {
            try {
                LocalDateTime parsed = LocalDateTime.parse(lastSyncAt.trim(), DateTimeFormatter.ISO_LOCAL_DATE_TIME);
                status.put("nextSyncAt", parsed.plusDays(SYNC_INTERVAL_DAYS).toString());
                status.put("dueNow", parsed.isBefore(LocalDateTime.now().minusDays(SYNC_INTERVAL_DAYS)));
            } catch (Exception ignored) {}
        } else {
            status.put("nextSyncAt", null);
            status.put("dueNow", true);
        }

        if (systemSettingRepository != null) {
            systemSettingRepository.findBySettingKey(LAST_SYNC_SUMMARY_KEY).ifPresent(s -> {
                try {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> summary = objectMapper.readValue(s.getSettingValue(), Map.class);
                    status.put("lastSummary", summary);
                } catch (Exception ignored) {}
            });
        }
        return status;
    }

    public Map<String, Object> syncAllFromSeuOfficial(boolean manualTrigger) {
        if (!syncRunning.compareAndSet(false, true)) {
            return Map.of(
                    "success", false,
                    "message", "An official SEU synchronization pass is already running. Please wait a moment."
            );
        }

        try {
            // 1. Departments & Programs sync (seu.edu.bd/programs + navbar portals)
            Map<String, Object> deptReport = departmentService.syncSeuWebsiteProgramsIntoDb();

            // 2. Live Curriculum & Courses sync across active/official portals (e.g., CSE, SWE, etc.)
            Map<String, Object> courseReport = syncOfficialCurriculaFromSeu();

            // 3. Live Faculty Directory sync across official portals (adds new, updates changed, removes departed)
            Map<String, Object> facultyReport = seuFacultySyncService.syncAllOfficialDepartments(true);

            // 4. Official Academic Calendar reachability & freshness verification
            Map<String, Object> calendarReport = verifyOfficialAcademicCalendar();

            clearAllPlatformCaches();
            broadcastSyncEvents();

            LocalDateTime now = LocalDateTime.now();
            Map<String, Object> fullReport = new LinkedHashMap<>();
            fullReport.put("success", true);
            fullReport.put("trigger", manualTrigger ? "MANUAL_ADMIN" : "AUTO_MONTHLY_30D");
            fullReport.put("syncedAt", now.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
            fullReport.put("nextScheduledAt", now.plusDays(SYNC_INTERVAL_DAYS).format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
            fullReport.put("departments", deptReport);
            fullReport.put("courses", courseReport);
            fullReport.put("faculty", facultyReport);
            fullReport.put("calendar", calendarReport);

            persistSyncMetadata(now, fullReport);
            log.info("[SEU Official Sync] Completed successfully (trigger={}): depts={}, courses={}, faculty={}",
                    manualTrigger ? "MANUAL" : "AUTO", deptReport, courseReport, facultyReport);
            return fullReport;
        } finally {
            syncRunning.set(false);
        }
    }

    public Map<String, Object> syncOfficialCurriculaFromSeu() {
        int added = 0;
        int updated = 0;
        List<String> syncedDepartments = new ArrayList<>();

        if (departmentRepository == null || courseRepository == null) {
            return Map.of("added", 0, "updated", 0, "syncedDepartments", syncedDepartments);
        }

        List<Department> allDepts = new ArrayList<>(departmentRepository.findAllByOrderByDisplayOrderAscIdAsc());
        // Sync CSE first so shared general courses keep CSE primary affiliation cleanly
        allDepts.sort(Comparator.comparingInt(d ->
                "CSE".equalsIgnoreCase(d.getCode()) ? 0 : ("SWE".equalsIgnoreCase(d.getCode()) ? 1 : 2)));

        Map<String, Course> existingByCode = new HashMap<>();
        for (Course c : courseRepository.findAll()) {
            if (c.getCode() != null && !c.getCode().isBlank()) {
                existingByCode.putIfAbsent(c.getCode().trim().toUpperCase(Locale.ROOT), c);
            }
        }

        for (Department dept : allDepts) {
            String code = dept.getCode() != null ? dept.getCode().trim().toUpperCase(Locale.ROOT) : "";
            if (code.isEmpty()) continue;

            // Only sync courses/curriculum for departments that are Active in SQL (strictly CSE until admin activates others)
            boolean shouldSyncCurriculum = dept.isActive() || "CSE".equals(code);
            if (!shouldSyncCurriculum) continue;

            String curriculumUrl = resolveCurriculumUrl(dept);
            if (curriculumUrl == null) continue;

            try {
                List<ParsedCurriculumCourse> parsed = fetchAndParseCurriculumCourses(code, curriculumUrl);
                if (parsed.isEmpty()) continue;

                syncedDepartments.add(code);
                List<Course> toSave = new ArrayList<>();
                for (ParsedCurriculumCourse item : parsed) {
                    Course existing = existingByCode.get(item.code);
                    if (existing == null) {
                        Course c = new Course();
                        c.setCode(item.code);
                        c.setTitle(item.title);
                        c.setCredits(item.credits);
                        c.setSemester(item.semester);
                        c.setLab(item.isLab);
                        c.setPrerequisite(item.prerequisite);
                        c.setDepartment(code);
                        existingByCode.put(item.code, c);
                        toSave.add(c);
                        added++;
                    } else {
                        boolean changed = false;
                        // Only take department ownership if code literally matches this department or was unassigned
                        if ((existing.getDepartment() == null || existing.getDepartment().isBlank())
                                || item.code.startsWith(code)) {
                            if (!code.equalsIgnoreCase(existing.getDepartment())) {
                                existing.setDepartment(code);
                                changed = true;
                            }
                        }
                        if (item.title != null && !item.title.isBlank() && (existing.getTitle() == null || existing.getTitle().isBlank())) {
                            existing.setTitle(item.title);
                            changed = true;
                        }
                        if (item.credits > 0 && existing.getCredits() <= 0) {
                            existing.setCredits(item.credits);
                            changed = true;
                        }
                        if (item.prerequisite != null && !item.prerequisite.isBlank() && !"Nil".equalsIgnoreCase(item.prerequisite)
                                && (existing.getPrerequisite() == null || existing.getPrerequisite().isBlank() || "Nil".equalsIgnoreCase(existing.getPrerequisite()))) {
                            existing.setPrerequisite(item.prerequisite);
                            changed = true;
                        }
                        if (changed) {
                            toSave.add(existing);
                            updated++;
                        }
                    }
                }

                if (!toSave.isEmpty()) {
                    courseRepository.saveAll(toSave);
                }
                if (!dept.isActive() && !parsed.isEmpty()) {
                    dept.setActive(true);
                    dept.setNotesActive(true);
                    dept.setTeachersActive(true);
                    dept.setUpdatedAt(LocalDateTime.now());
                    departmentRepository.save(dept);
                }
            } catch (Exception ex) {
                log.debug("[SEU Curriculum Sync] Skipped {} ({}): {}", code, curriculumUrl, ex.getMessage());
            }
        }

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("added", added);
        report.put("updated", updated);
        report.put("syncedDepartments", syncedDepartments);
        return report;
    }

    private String resolveCurriculumUrl(Department dept) {
        String code = dept.getCode().trim().toLowerCase(Locale.ROOT);
        String portal = dept.getWebsiteUrl();
        if (portal != null && !portal.isBlank()) {
            try {
                String html = fetchOfficialSeuHtml(portal);
                JsonNode props = extractInertiaPageProps(html);
                for (JsonNode sec : props.path("sections")) {
                    JsonNode items = sec.path("contents").path("module_contents").path("navmenu_items");
                    if (!items.isArray()) continue;
                    for (JsonNode ni : items) {
                        String name = ni.path("name").asText("").toLowerCase(Locale.ROOT);
                        String url = ni.path("url").asText("").trim();
                        if (name.contains("curriculum") && !url.isBlank()) {
                            return resolveRelativeSeuUrl(portal, url);
                        }
                    }
                }
            } catch (Exception ignored) {}
            String cleanPortal = portal.endsWith("/") ? portal.substring(0, portal.length() - 1) : portal;
            return cleanPortal + "/" + code + "-curriculum";
        }
        if ("cse".equals(code)) return "https://cse.seu.edu.bd/cse-curriculum";
        if ("swe".equals(code)) return "https://swe.seu.edu.bd/swe-curriculum";
        return null;
    }

    private String resolveRelativeSeuUrl(String baseUrl, String target) {
        if (target == null || target.isBlank()) return baseUrl;
        if (target.startsWith("https://") || target.startsWith("http://")) {
            return target.replaceFirst("^http://", "https://");
        }
        URI base = URI.create(baseUrl);
        return base.getScheme() + "://" + base.getHost() + (target.startsWith("/") ? target : "/" + target);
    }

    public static class ParsedCurriculumCourse {
        public String code;
        public String title;
        public String prerequisite;
        public double credits;
        public int semester;
        public boolean isLab;
    }

    protected List<ParsedCurriculumCourse> fetchAndParseCurriculumCourses(String deptCode, String url) throws Exception {
        String html = fetchOfficialSeuHtml(url);
        JsonNode props = extractInertiaPageProps(html);
        List<ParsedCurriculumCourse> results = new ArrayList<>();
        Set<String> seenCodes = new HashSet<>();

        int currentSemester = 1;
        for (JsonNode sec : props.path("sections")) {
            String rawStatic = sec.path("contents").path("static_contents").asText("");
            if (rawStatic.isBlank()) continue;

            String htmlContent = rawStatic;
            try {
                JsonNode scJson = objectMapper.readTree(rawStatic);
                String inner = scJson.path("content").path("content").asText("");
                if (!inner.isBlank()) htmlContent = inner;
            } catch (Exception ignored) {}

            Matcher semMatcher = SEMESTER_PATTERN.matcher(htmlContent.replaceAll("<[^>]+>", " "));
            int sectionSemester = currentSemester;
            if (semMatcher.find()) {
                try {
                    int parsedSem = Integer.parseInt(semMatcher.group(1));
                    if (parsedSem >= 1 && parsedSem <= 12) sectionSemester = parsedSem;
                } catch (Exception ignored) {}
            }

            Matcher rowMatcher = TR_PATTERN.matcher(htmlContent);
            while (rowMatcher.find()) {
                String rowHtml = rowMatcher.group(1);
                List<String> cells = new ArrayList<>();
                Matcher cellMatcher = TD_PATTERN.matcher(rowHtml);
                while (cellMatcher.find()) {
                    cells.add(cleanHtml(cellMatcher.group(1)));
                }
                if (cells.size() < 2) continue;

                String potentialCode = cells.get(0).replaceAll("\\s+", "").toUpperCase(Locale.ROOT);
                if (!COURSE_CODE_PATTERN.matcher(potentialCode).matches()) {
                    // Check if previous header updated semester inside same table
                    Matcher rowSem = SEMESTER_PATTERN.matcher(String.join(" ", cells));
                    if (rowSem.find()) {
                        try {
                            int parsedSem = Integer.parseInt(rowSem.group(1));
                            if (parsedSem >= 1 && parsedSem <= 12) sectionSemester = parsedSem;
                        } catch (Exception ignored) {}
                    }
                    continue;
                }

                if (!seenCodes.add(potentialCode)) continue;

                String title = cells.get(1);
                if (title.isBlank() || "Course Title".equalsIgnoreCase(title)) continue;

                String category = cells.size() > 2 ? cells.get(2) : "";
                String prereq = cells.size() > 3 && !cells.get(3).isBlank() ? cells.get(3) : "Nil";
                double credits = 3.0;
                if (cells.size() > 4) {
                    try {
                        String credStr = cells.get(cells.size() - 1).replaceAll("[^0-9.]", "");
                        if (!credStr.isBlank()) credits = Double.parseDouble(credStr);
                    } catch (Exception ignored) {}
                } else {
                    try {
                        String lastCell = cells.get(cells.size() - 1).replaceAll("[^0-9.]", "");
                        if (!lastCell.isBlank()) credits = Double.parseDouble(lastCell);
                    } catch (Exception ignored) {}
                }

                ParsedCurriculumCourse pc = new ParsedCurriculumCourse();
                pc.code = potentialCode;
                pc.title = title;
                pc.prerequisite = prereq;
                pc.credits = credits > 0 ? credits : 3.0;
                pc.semester = sectionSemester;
                pc.isLab = title.toLowerCase(Locale.ROOT).contains("lab")
                        || category.toLowerCase(Locale.ROOT).contains("lab")
                        || credits == 1.0 || credits == 1.5;
                results.add(pc);
            }
            currentSemester = Math.min(12, sectionSemester + 1);
        }
        return results;
    }

    protected Map<String, Object> verifyOfficialAcademicCalendar() {
        Map<String, Object> res = new LinkedHashMap<>();
        try {
            String html = fetchOfficialSeuHtml("https://seu.edu.bd/academic-calendar");
            res.put("reachable", html != null && !html.isBlank());
            res.put("checkedAt", LocalDateTime.now().toString());
        } catch (Exception ex) {
            res.put("reachable", false);
            res.put("error", ex.getMessage());
        }
        return res;
    }

    protected String fetchOfficialSeuHtml(String targetUrl) throws Exception {
        URI uri = URI.create(targetUrl);
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase(Locale.ROOT) : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase(Locale.ROOT) : "";
        if (!"https".equals(scheme) || !(host.equals("seu.edu.bd") || host.endsWith(".seu.edu.bd"))) {
            throw new SecurityException("Blocked non-official SEU URL during sync: " + targetUrl);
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

    private String cleanHtml(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("<[^>]+>", " ")
                .replace("&amp;", "&")
                .replace("&nbsp;", " ")
                .replace("&quot;", "\"")
                .replace("&#039;", "'")
                .replaceAll("\\s+", " ")
                .trim();
    }

    private void persistSyncMetadata(LocalDateTime syncTime, Map<String, Object> report) {
        if (systemSettingRepository == null) return;
        try {
            SystemSetting timeSetting = systemSettingRepository.findBySettingKey(LAST_SYNC_AT_KEY)
                    .orElseGet(() -> new SystemSetting(LAST_SYNC_AT_KEY, ""));
            timeSetting.setSettingValue(syncTime.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME));
            systemSettingRepository.save(timeSetting);

            SystemSetting summarySetting = systemSettingRepository.findBySettingKey(LAST_SYNC_SUMMARY_KEY)
                    .orElseGet(() -> new SystemSetting(LAST_SYNC_SUMMARY_KEY, "{}"));
            summarySetting.setSettingValue(objectMapper.writeValueAsString(report));
            systemSettingRepository.save(summarySetting);
        } catch (Exception ex) {
            log.warn("[SEU Official Sync] Failed saving sync metadata: {}", ex.getMessage());
        }
    }

    private void clearAllPlatformCaches() {
        if (cacheManager == null) return;
        for (String cacheName : cacheManager.getCacheNames()) {
            var cache = cacheManager.getCache(cacheName);
            if (cache != null) cache.clear();
        }
    }

    private void broadcastSyncEvents() {
        if (liveSyncService == null) return;
        try {
            liveSyncService.broadcast("department", "synced", "ALL");
            liveSyncService.broadcast("course", "updated", "ALL");
            liveSyncService.broadcast("teacher", "updated", "ALL");
        } catch (Exception ignored) {}
    }
}
