package com.notelagbe.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.entity.Role;
import com.notelagbe.entity.SectionGroup;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.repository.SectionGroupRepository;
import com.notelagbe.repository.SystemSettingRepository;
import com.notelagbe.security.CustomUserDetails;
import com.notelagbe.service.LiveSyncService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;

@RestController
@RequestMapping("/api/section-groups")
public class SectionGroupController {

    private static final Logger log = LoggerFactory.getLogger(SectionGroupController.class);
    private static final String RETENTION_SETTING_KEY = "SECTION_GROUPS_RETENTION_CONFIG";

    private final SectionGroupRepository sectionGroupRepository;
    private final LiveSyncService liveSyncService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired(required = false)
    private SystemSettingRepository systemSettingRepository;

    public SectionGroupController(SectionGroupRepository sectionGroupRepository, LiveSyncService liveSyncService) {
        this.sectionGroupRepository = sectionGroupRepository;
        this.liveSyncService = liveSyncService;
    }

    private Map<String, Object> loadRetentionConfig() {
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("policy", "1_YEAR");
        if (systemSettingRepository == null) return fallback;
        try {
            Optional<SystemSetting> setting = systemSettingRepository.findBySettingKey(RETENTION_SETTING_KEY);
            if (setting.isPresent() && setting.get().getSettingValue() != null && !setting.get().getSettingValue().isBlank()) {
                @SuppressWarnings("unchecked")
                Map<String, Object> parsed = objectMapper.readValue(setting.get().getSettingValue(), Map.class);
                if (parsed != null && parsed.get("policy") != null) {
                    return parsed;
                }
            }
        } catch (Exception ignored) {}
        return fallback;
    }

    private void saveRetentionConfig(Map<String, Object> config) {
        if (systemSettingRepository == null) return;
        try {
            String json = objectMapper.writeValueAsString(config);
            SystemSetting setting = systemSettingRepository.findBySettingKey(RETENTION_SETTING_KEY)
                    .orElseGet(() -> new SystemSetting(RETENTION_SETTING_KEY, json));
            setting.setSettingValue(json);
            systemSettingRepository.save(setting);
        } catch (Exception e) {
            log.warn("[SectionGroupController] Failed to persist retention config: {}", e.getMessage());
        }
    }

    private boolean isGroupExpired(SectionGroup g, Map<String, Object> config) {
        String policy = config != null && config.get("policy") != null ? config.get("policy").toString().toUpperCase(Locale.ROOT) : "1_YEAR";
        if ("NEVER".equals(policy)) return false;

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime created = g.getCreatedAt() != null ? g.getCreatedAt() : now;
        long ageDays = ChronoUnit.DAYS.between(created, now);

        if ("1_SEMESTER".equals(policy)) {
            return ageDays > 125;
        }
        if ("6_MONTHS".equals(policy)) {
            return ageDays > 180;
        }
        if ("1_YEAR".equals(policy)) {
            return ageDays > 365;
        }
        if ("MANUAL".equals(policy)) {
            Object manualDate = config.get("manualExpiryDate");
            if (manualDate != null && !manualDate.toString().isBlank()) {
                try {
                    Instant exp = Instant.parse(manualDate.toString().trim());
                    return Instant.now().isAfter(exp);
                } catch (Exception ignored) {}
            }
            Object manualMonths = config.get("manualMonths");
            if (manualMonths != null) {
                try {
                    int m = Integer.parseInt(manualMonths.toString());
                    if (m > 0) return ageDays > (m * 30L);
                } catch (Exception ignored) {}
            }
        }

        if (g.getExpiresAt() != null && !g.getExpiresAt().isBlank()) {
            try {
                Instant exp = Instant.parse(g.getExpiresAt().trim());
                return Instant.now().isAfter(exp);
            } catch (Exception ignored) {}
        }
        return false;
    }

    private String calculateExpiresAt(Map<String, Object> config) {
        String policy = config != null && config.get("policy") != null ? config.get("policy").toString().toUpperCase(Locale.ROOT) : "1_YEAR";
        if ("NEVER".equals(policy)) return null;
        LocalDateTime now = LocalDateTime.now();
        if ("1_SEMESTER".equals(policy)) return now.plusMonths(4).toInstant(ZoneOffset.UTC).toString();
        if ("6_MONTHS".equals(policy)) return now.plusMonths(6).toInstant(ZoneOffset.UTC).toString();
        if ("1_YEAR".equals(policy)) return now.plusYears(1).toInstant(ZoneOffset.UTC).toString();
        if ("MANUAL".equals(policy)) {
            Object manualDate = config.get("manualExpiryDate");
            if (manualDate != null && !manualDate.toString().isBlank()) {
                return manualDate.toString().trim();
            }
            Object manualMonths = config.get("manualMonths");
            if (manualMonths != null) {
                try {
                    int m = Integer.parseInt(manualMonths.toString());
                    if (m > 0) return now.plusMonths(m).toInstant(ZoneOffset.UTC).toString();
                } catch (Exception ignored) {}
            }
        }
        return null;
    }

    private int purgeExpiredFromDb(Map<String, Object> config) {
        List<SectionGroup> all = sectionGroupRepository.findAll();
        List<SectionGroup> expired = all.stream().filter(g -> isGroupExpired(g, config)).toList();
        if (!expired.isEmpty()) {
            sectionGroupRepository.deleteAll(expired);
        }
        return expired.size();
    }

    // 1. GET: Fetch Section Groups with Live Filters from SQL Database
    @GetMapping
    public ResponseEntity<?> getSectionGroups(
            @RequestParam(required = false) String department,
            @RequestParam(required = false) String semester,
            @RequestParam(required = false) String query) {

        Map<String, Object> retentionConfig = loadRetentionConfig();
        purgeExpiredFromDb(retentionConfig);

        List<SectionGroup> list = sectionGroupRepository.findAllByOrderByCreatedAtDesc();

        if (department != null && !department.isBlank() && !department.equalsIgnoreCase("ALL")) {
            list = list.stream()
                    .filter(g -> g.getDepartment() != null && g.getDepartment().equalsIgnoreCase(department.trim()))
                    .toList();
        }

        if (semester != null && !semester.isBlank() && !semester.equalsIgnoreCase("ALL")) {
            list = list.stream()
                    .filter(g -> g.getSemester() != null && g.getSemester().equalsIgnoreCase(semester.trim()))
                    .toList();
        }

        if (query != null && !query.isBlank()) {
            final String q = query.trim().toLowerCase().replaceAll("^\\.+", "");
            list = list.stream().filter(g ->
                    (g.getFullSectionCode() != null && g.getFullSectionCode().toLowerCase().contains(q)) ||
                    (g.getCourseCode() != null && g.getCourseCode().toLowerCase().contains(q)) ||
                    (g.getSectionNumber() != null && g.getSectionNumber().equalsIgnoreCase(q)) ||
                    (g.getCourseTitle() != null && g.getCourseTitle().toLowerCase().contains(q)) ||
                    (g.getFacultyInitial() != null && g.getFacultyInitial().toLowerCase().contains(q)) ||
                    (g.getFacultyName() != null && g.getFacultyName().toLowerCase().contains(q))
            ).toList();
        }

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("count", list.size());
        response.put("groups", list);
        response.put("retentionPolicy", retentionConfig.getOrDefault("policy", "1_YEAR"));
        response.put("retentionConfig", retentionConfig);
        return ResponseEntity.ok(response);
    }

    // 2. POST: Add Section Group with Authentication & Strict Duplicate Protections
    @PostMapping
    public ResponseEntity<?> addSectionGroup(
            @RequestBody Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        if (userDetails == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "error", "UNAUTHORIZED", "message", "Please sign in to share a section group."));
        }
        try {
            String courseCode = Optional.ofNullable(body.get("courseCode")).map(Object::toString).orElse("").trim().toUpperCase().replaceAll("\\s+", "");
            String sectionNumber = Optional.ofNullable(body.get("sectionNumber")).map(Object::toString).orElse("").trim().replaceAll("^\\.+", "");
            String groupLink = Optional.ofNullable(body.get("groupLink")).map(Object::toString).orElse("").trim();
            if (!groupLink.toLowerCase(Locale.ROOT).startsWith("http://") && !groupLink.toLowerCase(Locale.ROOT).startsWith("https://")) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Group link must start with http:// or https://"));
            }
            if (groupLink.length() > 300) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Group link cannot exceed 300 characters."));
            }
            String semester = Optional.ofNullable(body.get("semester")).map(Object::toString).orElse("Fall 2026").trim();
            String department = Optional.ofNullable(body.get("department")).map(Object::toString).orElse("CSE").trim().toUpperCase();
            String facultyInitial = Optional.ofNullable(body.get("facultyInitial")).map(Object::toString).orElse("SEU").trim().toUpperCase();
            String facultyName = Optional.ofNullable(body.get("facultyName")).map(Object::toString).orElse("Faculty Member").trim();
            String courseTitle = Optional.ofNullable(body.get("courseTitle")).map(Object::toString).orElse(courseCode + " Academic Course").trim();
            String facultyEmail = Optional.ofNullable(body.get("facultyEmail")).map(Object::toString).orElse(null);
            String facultyAvatar = Optional.ofNullable(body.get("facultyAvatar")).map(Object::toString).map(String::trim).filter(s -> !s.isBlank()).orElse(null);
            if (facultyAvatar != null) {
                String lowerAvatar = facultyAvatar.toLowerCase(Locale.ROOT);
                boolean validRelative = facultyAvatar.startsWith("/") && !facultyAvatar.startsWith("//");
                boolean validHttp = lowerAvatar.startsWith("http://") || lowerAvatar.startsWith("https://");
                if (!validRelative && !validHttp) {
                    return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Faculty avatar URL must use http://, https://, or a safe relative path."));
                }
            }
            String description = Optional.ofNullable(body.get("description")).map(Object::toString).orElse(null);

            if (courseCode.isBlank() || sectionNumber.isBlank() || groupLink.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Course code, section number, and group link are required."));
            }

            // Rule 1: Same Course + Same Section + Same Faculty (Regardless of semester)
            if (!facultyInitial.isBlank()) {
                Optional<SectionGroup> facDup = sectionGroupRepository
                        .findByCourseCodeIgnoreCaseAndSectionNumberAndFacultyInitialIgnoreCase(courseCode, sectionNumber, facultyInitial);
                if (facDup.isPresent()) {
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                            "success", false,
                            "error", "DUPLICATE_SECTION",
                            "message", "Section " + courseCode + "." + sectionNumber + " already exists for faculty [" + facultyInitial + "] " + facultyName + "! Duplicate entry is not allowed.",
                            "messageBn", "[" + facultyInitial + "] " + facultyName + " শিক্ষকের জন্য " + courseCode + "." + sectionNumber + " সেকশনটি ইতিমধ্যে বিদ্যমান! একই কোর্স, শিক্ষক ও সেকশন ডুপ্লিকেট করা যাবে না।"
                    ));
                }
            }

            // Rule 2: Exact Same Group Link
            if (groupLink.length() > 15) {
                Optional<SectionGroup> linkDup = sectionGroupRepository.findByGroupLinkIgnoreCase(groupLink);
                if (linkDup.isPresent()) {
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                            "success", false,
                            "error", "DUPLICATE_LINK",
                            "message", "This group invite link is already registered for " + linkDup.get().getFullSectionCode() + "!",
                            "messageBn", "এই গ্রুপ ইনভাইট লিংকটি ইতিমধ্যে " + linkDup.get().getFullSectionCode() + " এর জন্য রেজিস্টার করা রয়েছে!"
                    ));
                }
            }

            // Detect Platform
            String platform = "whatsapp";
            if (body.get("groupPlatform") != null && !body.get("groupPlatform").toString().isBlank()) {
                platform = body.get("groupPlatform").toString().trim();
            } else if (body.get("platform") != null && !body.get("platform").toString().isBlank()) {
                platform = body.get("platform").toString().trim();
            } else {
                String lowerLink = groupLink.toLowerCase();
                if (lowerLink.contains("chat.whatsapp.com") || lowerLink.contains("wa.me")) platform = "whatsapp";
                else if (lowerLink.contains("m.me") || lowerLink.contains("messenger.com") || lowerLink.contains("facebook.com/messages")) platform = "messenger";
                else if (lowerLink.contains("t.me") || lowerLink.contains("telegram.me")) platform = "telegram";
                else if (lowerLink.contains("discord.gg") || lowerLink.contains("discord.com")) platform = "discord";
                else if (lowerLink.contains("classroom.google.com")) platform = "classroom";
            }

            String rawId = Optional.ofNullable(body.get("id")).map(Object::toString).map(String::trim).orElse("");
            String id = rawId.matches("^sec-[a-zA-Z0-9_-]{4,60}$")
                    ? rawId
                    : "sec-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8);

            // Prevent overwriting existing group IDs
            if (sectionGroupRepository.findById(id).isPresent()) {
                return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of(
                        "success", false,
                        "error", "DUPLICATE_ID",
                        "message", "A section group with this identifier already exists."
                ));
            }

            String fullSectionCode = Optional.ofNullable(body.get("fullSectionCode")).map(Object::toString).filter(s -> !s.isBlank())
                    .orElse(courseCode + "." + sectionNumber);
            String expiresAt = Optional.ofNullable(body.get("expiresAt")).map(Object::toString)
                    .filter(s -> !s.isBlank())
                    .orElseGet(() -> calculateExpiresAt(loadRetentionConfig()));

            SectionGroup group = new SectionGroup(
                    id, department, courseCode, sectionNumber,
                    fullSectionCode, courseTitle, semester,
                    facultyInitial, facultyName, facultyEmail, facultyAvatar,
                    platform, groupLink, description, expiresAt
            );

            boolean isCreatorStaff = userDetails.getUser() != null && (
                    userDetails.getUser().getRole() == Role.ROLE_ADMIN ||
                    userDetails.getUser().getRole() == Role.ROLE_SUPER_ADMIN ||
                    userDetails.getUser().getRole() == Role.ROLE_MANAGER
            );
            if (isCreatorStaff && body.get("memberCount") != null) {
                try {
                    group.setMemberCount(Math.max(0, Integer.parseInt(body.get("memberCount").toString())));
                } catch (Exception ignored) {}
            } else {
                group.setMemberCount(0);
            }

            SectionGroup saved = sectionGroupRepository.save(group);
            log.info("[SectionGroupController] Created new section group: {} by {}", saved.getFullSectionCode(), saved.getFacultyInitial());
            try {
                liveSyncService.broadcast("section_groups", "created", Map.of("id", saved.getId()));
            } catch (Exception ignored) {}

            return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                    "success", true,
                    "message", "Section group created successfully!",
                    "group", saved
            ));
        } catch (Exception ex) {
            log.error("[SectionGroupController] Failed to add section group: {}", ex.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "success", false,
                    "error", "INTERNAL_ERROR",
                    "message", "Failed to create section group."
            ));
        }
    }

    // 3. PATCH: Track Join Click (Public) or Admin Group Edit
    @PatchMapping
    public ResponseEntity<?> patchSectionGroup(
            @RequestParam(required = false) String action,
            @RequestParam(required = false) String id,
            @RequestBody(required = false) Map<String, Object> body,
            @AuthenticationPrincipal CustomUserDetails userDetails) {

        String targetId = id != null ? id : (body != null && body.get("id") != null ? body.get("id").toString() : null);

        // Click Tracking Action (Atomic DB increment)
        if ("click".equalsIgnoreCase(action) && targetId != null) {
            int updatedRows = sectionGroupRepository.incrementMemberCount(targetId, LocalDateTime.now());
            if (updatedRows > 0) {
                Integer updatedCount = sectionGroupRepository.findById(targetId)
                        .map(SectionGroup::getMemberCount)
                        .orElse(0);
                return ResponseEntity.ok(Map.of("success", true, "memberCount", updatedCount));
            }
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "error", "GROUP_NOT_FOUND"));
        }

        boolean isStaff = userDetails != null && userDetails.getUser() != null && (
                userDetails.getUser().getRole() == Role.ROLE_ADMIN ||
                userDetails.getUser().getRole() == Role.ROLE_SUPER_ADMIN ||
                userDetails.getUser().getRole() == Role.ROLE_MANAGER
        );
        if (!isStaff) {
            return ResponseEntity.status(userDetails == null ? HttpStatus.UNAUTHORIZED : HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "error", "FORBIDDEN", "message", "Administrator access required to modify section groups."));
        }

        // Update Retention Policy Configuration in SQL DB (Admin/Staff only)
        if ("retention".equalsIgnoreCase(action) && body != null) {
            String policy = Optional.ofNullable(body.get("policy")).map(Object::toString).map(String::trim).orElse("1_YEAR").toUpperCase(Locale.ROOT);
            if (!List.of("1_SEMESTER", "6_MONTHS", "1_YEAR", "MANUAL", "NEVER").contains(policy)) {
                return ResponseEntity.badRequest().body(Map.of("success", false, "error", "INVALID_POLICY"));
            }
            Map<String, Object> nextConfig = new LinkedHashMap<>();
            nextConfig.put("policy", policy);
            if ("MANUAL".equals(policy)) {
                if (body.get("manualMonths") != null) {
                    nextConfig.put("manualMonths", Integer.parseInt(body.get("manualMonths").toString()));
                }
                if (body.get("manualExpiryDate") != null) {
                    nextConfig.put("manualExpiryDate", body.get("manualExpiryDate").toString().trim());
                }
            }
            saveRetentionConfig(nextConfig);
            int purged = purgeExpiredFromDb(nextConfig);
            long remainingCount = sectionGroupRepository.count();
            try {
                liveSyncService.broadcast("section_groups", "retention_updated", Map.of("policy", policy));
            } catch (Exception ignored) {}
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "retentionConfig", nextConfig,
                    "purged", purged,
                    "remainingCount", remainingCount
            ));
        }

        // Edit Group Details
        if (targetId != null && body != null) {
            Optional<SectionGroup> opt = sectionGroupRepository.findById(targetId);
            if (opt.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "error", "GROUP_NOT_FOUND"));
            }
            SectionGroup current = opt.get();
            if (body.get("department") != null && !body.get("department").toString().isBlank()) {
                current.setDepartment(body.get("department").toString().trim().toUpperCase());
            }
            if (body.get("courseCode") != null && !body.get("courseCode").toString().isBlank()) {
                current.setCourseCode(body.get("courseCode").toString().trim().toUpperCase());
            }
            if (body.get("sectionNumber") != null && !body.get("sectionNumber").toString().isBlank()) {
                current.setSectionNumber(body.get("sectionNumber").toString().trim().replaceAll("^\\.+", ""));
            }
            if (current.getCourseCode() != null && current.getSectionNumber() != null) {
                current.setFullSectionCode(current.getCourseCode() + "." + current.getSectionNumber());
            }
            if (body.get("semester") != null && !body.get("semester").toString().isBlank()) {
                current.setSemester(body.get("semester").toString().trim());
            }
            if (body.get("courseTitle") != null) current.setCourseTitle(body.get("courseTitle").toString().trim());
            if (body.get("facultyName") != null) current.setFacultyName(body.get("facultyName").toString().trim());
            if (body.get("facultyInitial") != null) current.setFacultyInitial(body.get("facultyInitial").toString().trim().toUpperCase());
            if (body.get("facultyEmail") != null) current.setFacultyEmail(body.get("facultyEmail").toString().trim());
            if (body.get("groupLink") != null) {
                String cleanLink = body.get("groupLink").toString().trim();
                if (!cleanLink.toLowerCase(Locale.ROOT).startsWith("http://") && !cleanLink.toLowerCase(Locale.ROOT).startsWith("https://")) {
                    return ResponseEntity.badRequest().body(Map.of("success", false, "error", "Invalid group link URL"));
                }
                current.setGroupLink(cleanLink);
            }
            if (body.get("description") != null) current.setDescription(body.get("description").toString().trim());
            if (body.containsKey("expiresAt")) {
                current.setExpiresAt(body.get("expiresAt") != null ? body.get("expiresAt").toString() : null);
            }
            current.setUpdatedAt(LocalDateTime.now());

            SectionGroup updated = sectionGroupRepository.save(current);
            try {
                liveSyncService.broadcast("section_groups", "updated", Map.of("id", updated.getId()));
            } catch (Exception ignored) {}
            return ResponseEntity.ok(Map.of("success", true, "group", updated));
        }

        return ResponseEntity.ok(Map.of("success", true));
    }

    // 4. DELETE: Delete Group or Clean Expired Groups (Admin/Manager only)
    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN', 'MANAGER')")
    @DeleteMapping
    public ResponseEntity<?> deleteSectionGroup(
            @RequestParam(required = false) String id,
            @RequestParam(required = false) String action) {
        if ("clean_expired".equalsIgnoreCase(action)) {
            int deletedCount = purgeExpiredFromDb(loadRetentionConfig());
            long remainingCount = sectionGroupRepository.count();
            try {
                liveSyncService.broadcast("section_groups", "cleaned", Map.of("deletedCount", deletedCount));
            } catch (Exception ignored) {}
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "deletedCount", deletedCount,
                    "remainingCount", remainingCount
            ));
        }
        if (id == null || id.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "error", "ID_REQUIRED"));
        }
        if (!sectionGroupRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("success", false, "error", "GROUP_NOT_FOUND"));
        }
        sectionGroupRepository.deleteById(id);
        try {
            liveSyncService.broadcast("section_groups", "deleted", Map.of("id", id));
        } catch (Exception ignored) {}
        return ResponseEntity.ok(Map.of("success", true, "deletedId", id));
    }
}
