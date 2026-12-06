package com.notelagbe.service;

import com.notelagbe.dto.ContributionSubmitRequest;
import com.notelagbe.dto.ContributorLeaderboardItem;
import com.notelagbe.dto.LinkVerificationResponse;
import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.*;
import com.notelagbe.security.UrlSecurityValidator;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ContributionService {

    private final ContributionRequestRepository contributionRequestRepository;
    private final ResourceRepository resourceRepository;
    private final CourseRepository courseRepository;
    private final TeacherRepository teacherRepository;
    private final TeacherCourseRepository teacherCourseRepository;
    private final UnlockedCourseRepository unlockedCourseRepository;
    private final LiveSyncService liveSyncService;
    private static final Logger log = LoggerFactory.getLogger(ContributionService.class);
    public static final String CONTRIBUTION_RETENTION_KEY = "CONTRIBUTION_RETENTION_POLICY";
    public static final String DEFAULT_RETENTION_POLICY = "6_MONTHS";
    private static final Map<String, Integer> RETENTION_MONTHS_MAP = Map.of(
            "3_MONTHS", 3,
            "6_MONTHS", 6,
            "1_YEAR", 12
    );

    private final InputSanitizationService inputSanitizationService;
    private final NotificationService notificationService;
    private final ResourceDuplicateService resourceDuplicateService;
    private final CloudflareR2Service r2Service;
    private final CloudinaryService cloudinaryService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private SystemSettingRepository systemSettingRepository;

    public void setSystemSettingRepository(SystemSettingRepository systemSettingRepository) {
        this.systemSettingRepository = systemSettingRepository;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CreditWalletService creditWalletService;

    public void setCreditWalletService(CreditWalletService creditWalletService) {
        this.creditWalletService = creditWalletService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private UserRepository userRepository;

    public void setUserRepository(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private EmailService emailService;

    public void setEmailService(EmailService emailService) {
        this.emailService = emailService;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private TransactionTemplate transactionTemplate;

    public void setTransactionTemplate(TransactionTemplate transactionTemplate) {
        this.transactionTemplate = transactionTemplate;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CacheManager cacheManager;

    public void setCacheManager(CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    public ContributionService(ContributionRequestRepository contributionRequestRepository,
                               ResourceRepository resourceRepository,
                               CourseRepository courseRepository,
                               TeacherRepository teacherRepository,
                               TeacherCourseRepository teacherCourseRepository,
                               UnlockedCourseRepository unlockedCourseRepository,
                               LiveSyncService liveSyncService,
                               InputSanitizationService inputSanitizationService,
                               NotificationService notificationService,
                               ResourceDuplicateService resourceDuplicateService) {
        this(contributionRequestRepository, resourceRepository, courseRepository, teacherRepository,
                teacherCourseRepository, unlockedCourseRepository, liveSyncService, inputSanitizationService,
                notificationService, resourceDuplicateService, new CloudflareR2Service(), new CloudinaryService());
    }

    public ContributionService(ContributionRequestRepository contributionRequestRepository,
                               ResourceRepository resourceRepository,
                               CourseRepository courseRepository,
                               TeacherRepository teacherRepository,
                               TeacherCourseRepository teacherCourseRepository,
                               UnlockedCourseRepository unlockedCourseRepository,
                               LiveSyncService liveSyncService,
                               InputSanitizationService inputSanitizationService,
                               NotificationService notificationService,
                               ResourceDuplicateService resourceDuplicateService,
                               CloudflareR2Service r2Service) {
        this(contributionRequestRepository, resourceRepository, courseRepository, teacherRepository,
                teacherCourseRepository, unlockedCourseRepository, liveSyncService, inputSanitizationService,
                notificationService, resourceDuplicateService, r2Service, new CloudinaryService());
    }

    @org.springframework.beans.factory.annotation.Autowired
    public ContributionService(ContributionRequestRepository contributionRequestRepository,
                               ResourceRepository resourceRepository,
                               CourseRepository courseRepository,
                               TeacherRepository teacherRepository,
                               TeacherCourseRepository teacherCourseRepository,
                               UnlockedCourseRepository unlockedCourseRepository,
                               LiveSyncService liveSyncService,
                               InputSanitizationService inputSanitizationService,
                               NotificationService notificationService,
                               ResourceDuplicateService resourceDuplicateService,
                               CloudflareR2Service r2Service,
                               CloudinaryService cloudinaryService) {
        this.contributionRequestRepository = contributionRequestRepository;
        this.resourceRepository = resourceRepository;
        this.courseRepository = courseRepository;
        this.teacherRepository = teacherRepository;
        this.teacherCourseRepository = teacherCourseRepository;
        this.unlockedCourseRepository = unlockedCourseRepository;
        this.liveSyncService = liveSyncService;
        this.inputSanitizationService = inputSanitizationService;
        this.notificationService = notificationService;
        this.resourceDuplicateService = resourceDuplicateService;
        this.r2Service = r2Service != null ? r2Service : new CloudflareR2Service();
        this.cloudinaryService = cloudinaryService != null ? cloudinaryService : new CloudinaryService();
    }

    @CacheEvict(value = {"duplicate_slots", "admin_stats", "admin_analytics"}, allEntries = true)
    @Transactional
    public ContributionRequest submitContribution(ContributionSubmitRequest request, User user) {
        if (user == null || user.getId() == null) {
            throw new ApiException("Authentication required to submit contribution", org.springframework.http.HttpStatus.UNAUTHORIZED);
        }
        User activeUser = (userRepository != null)
                ? userRepository.findById(user.getId()).orElse(user)
                : user;

        // Sanitize and validate title against XSS, spam, and profanity
        String cleanTitle = inputSanitizationService.validateGenuineText(request.getTitle(), "Material title", 5, 80, true);

        // Sanitize and validate semester
        String cleanSemester = inputSanitizationService.sanitizePlainText(request.getSemesterName());
        if (cleanSemester.length() < 3 || cleanSemester.length() > 25) {
            throw new ApiException("Semester must be between 3 and 25 characters");
        }
        if (cleanSemester.matches(".*(.)\\1{3,}.*")) {
            throw new ApiException("Invalid semester: repetitive spam characters are not allowed");
        }
        String canonicalSemester = resourceDuplicateService.normalizeSemesterName(cleanSemester);
        if (!canonicalSemester.isEmpty()) {
            cleanSemester = canonicalSemester;
        }

        // Sanitize and validate file URL (allow public http(s) URLs or server-issued local material paths)
        String cleanUrl = request.getFileUrl() != null ? request.getFileUrl().trim() : "";
        boolean isSafeLocalMaterial = cleanUrl.startsWith("/uploads/materials/") && !cleanUrl.contains("..") && !cleanUrl.contains("\\");
        if (!isSafeLocalMaterial && !cleanUrl.startsWith("http://") && !cleanUrl.startsWith("https://")) {
            throw new ApiException("File URL must start with http:// or https://");
        }
        if (cleanUrl.length() > 1000) {
            throw new ApiException("File URL cannot exceed 1000 characters");
        }
        if (resourceRepository.existsByFileUrl(cleanUrl)) {
            throw new ApiException("This file path or URL is already registered to an existing material. Please upload a fresh file.");
        }

        request.setTitle(cleanTitle);
        request.setSemesterName(cleanSemester);
        request.setFileUrl(cleanUrl);

        String uploadCode = request.getCourseCode().trim();
        Teacher resolvedTeacher = (request.getTeacherId() != null && request.getTeacherId() > 0)
                ? teacherRepository.findById(request.getTeacherId()).orElse(null)
                : null;
        resourceDuplicateService.assertNoDuplicate(
                uploadCode,
                resolvedTeacher != null ? resolvedTeacher.getId() : null,
                request.getResourceType(),
                cleanSemester,
                cleanTitle,
                null
        );

        String targetDept = (request.getDepartment() != null && !request.getDepartment().trim().isEmpty())
                ? request.getDepartment().trim().toUpperCase()
                : "CSE";

        Course uploadCourse = courseRepository.findByCodeIgnoreCase(uploadCode)
                .orElseThrow(() -> new ApiException("Upload target course not found in official catalog: " + uploadCode));

        boolean isCreditReward = "WALLET_10_CREDITS".equalsIgnoreCase(request.getRewardType());
        Course rewardCourse1 = null;
        Course rewardCourse2 = null;

        if (!isCreditReward) {
            String rCode1 = request.getRequestedCourseCode1() != null ? request.getRequestedCourseCode1().trim() : "";
            if (rCode1.isEmpty()) {
                throw new ApiException("Reward course 1 code is required for instant 2-course unlock");
            }
            rewardCourse1 = courseRepository.findByCodeIgnoreCase(rCode1)
                    .orElseThrow(() -> new ApiException("Reward course 1 not found in official catalog: " + rCode1));

            String rCode2 = request.getRequestedCourseCode2() != null ? request.getRequestedCourseCode2().trim() : "";
            if (rCode2.isEmpty()) {
                throw new ApiException("Reward course 2 code is required for instant 2-course unlock");
            }
            rewardCourse2 = courseRepository.findByCodeIgnoreCase(rCode2)
                    .orElseThrow(() -> new ApiException("Reward course 2 not found in official catalog: " + rCode2));
        }

        // Ensure upload course department is recorded
        if (uploadCourse.getDepartment() == null || uploadCourse.getDepartment().trim().isEmpty()) {
            uploadCourse.setDepartment(targetDept);
            courseRepository.save(uploadCourse);
        }

        Teacher teacher = null;
        if (request.getTeacherId() != null) {
            teacher = teacherRepository.findById(request.getTeacherId()).orElse(null);
        }

        // 1. Create Pending Resource
        Resource resource = new Resource();
        resource.setTitle(request.getTitle());
        resource.setType(request.getResourceType());
        resource.setFileUrl(request.getFileUrl());
        resource.setPreviewUrl(request.getPreviewUrl());
        resource.setSemesterName(request.getSemesterName());
        resource.setAcademicYear(resourceDuplicateService.resolveAcademicYear(request.getSemesterName(), request.getYear()));
        resource.setCourse(uploadCourse);
        resource.setTeacher(teacher);
        resource.setDepartment(targetDept);
        resource.setUploader(activeUser);
        resource.setStatus(ResourceStatus.PENDING);
        resource = resourceRepository.save(resource);

        Teacher reqTeacher1 = null;
        if (!isCreditReward && request.getRequestedTeacherId1() != null && request.getRequestedTeacherId1() > 0) {
            reqTeacher1 = teacherRepository.findById(request.getRequestedTeacherId1()).orElse(null);
        }

        Teacher reqTeacher2 = null;
        if (!isCreditReward && request.getRequestedTeacherId2() != null && request.getRequestedTeacherId2() > 0) {
            reqTeacher2 = teacherRepository.findById(request.getRequestedTeacherId2()).orElse(null);
        }

        if (!isCreditReward && rewardCourse1 != null && rewardCourse2 != null
                && rewardCourse1.getId() != null && rewardCourse1.getId().equals(rewardCourse2.getId())) {
            Long t1Id = reqTeacher1 != null ? reqTeacher1.getId() : null;
            Long t2Id = reqTeacher2 != null ? reqTeacher2.getId() : null;
            if ((t1Id == null && t2Id == null) || (t1Id != null && t1Id.equals(t2Id))) {
                throw new ApiException(
                        "Please select two distinct courses or two different instructors for your reward unlocks.",
                        "পুরস্কারের জন্য অনুগ্রহ করে দুটি ভিন্ন কোর্স অথবা একই কোর্সের দুজন ভিন্ন শিক্ষক নির্বাচন করুন।",
                        org.springframework.http.HttpStatus.BAD_REQUEST
                );
            }
        }

        // 2. Create Contribution Request
        ContributionRequest cr = new ContributionRequest();
        cr.setUser(activeUser);
        cr.setUploadedResource(resource);
        cr.setRewardType(isCreditReward ? ContributionRewardType.WALLET_10_CREDITS : ContributionRewardType.INSTANT_2_COURSES);
        cr.setRequestedCourse1(rewardCourse1);
        cr.setRequestedTeacher1(reqTeacher1);
        cr.setRequestedCourse2(rewardCourse2);
        cr.setRequestedTeacher2(reqTeacher2);
        cr.setStatus(ResourceStatus.PENDING);

        ContributionRequest saved = contributionRequestRepository.save(cr);
        final String uploadCourseCode = uploadCourse.getCode();
        final Long savedId = saved.getId();
        final Long savedResourceId = resource.getId();
        runAfterCommit(() -> {
            evictContributionCaches(uploadCourseCode);
            liveSyncService.broadcast("contribution", "created", savedId);
            if (savedResourceId != null) {
                liveSyncService.broadcast("resource", "created", savedResourceId);
            }
        });
        return saved;
    }

    public String getRetentionPolicy() {
        if (systemSettingRepository == null) {
            return DEFAULT_RETENTION_POLICY;
        }
        try {
            Optional<SystemSetting> setting = systemSettingRepository.findBySettingKey(CONTRIBUTION_RETENTION_KEY);
            if (setting.isPresent() && setting.get().getSettingValue() != null) {
                String val = setting.get().getSettingValue().trim().toUpperCase();
                if (RETENTION_MONTHS_MAP.containsKey(val)) {
                    return val;
                }
            }
        } catch (Exception ex) {
            log.warn("Failed reading contribution retention policy from SQL settings: {}", ex.getMessage());
        }
        return DEFAULT_RETENTION_POLICY;
    }

    public int resolveRetentionMonths(String policy) {
        if (policy == null) return 6;
        return RETENTION_MONTHS_MAP.getOrDefault(policy.trim().toUpperCase(), 6);
    }

    private LocalDateTime resolveReferenceTimestamp(ContributionRequest cr) {
        if (cr == null) return LocalDateTime.now();
        if (cr.getReviewedAt() != null) return cr.getReviewedAt();
        if (cr.getCreatedAt() != null) return cr.getCreatedAt();
        return LocalDateTime.now();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getRetentionConfig() {
        String policy = getRetentionPolicy();
        int months = resolveRetentionMonths(policy);
        LocalDateTime cutoff = LocalDateTime.now().minusMonths(months);

        List<ContributionRequest> all = contributionRequestRepository.findAllByOrderByCreatedAtDesc();
        int expiredApproved = 0;
        int expiredRejected = 0;
        if (all != null) {
            for (ContributionRequest cr : all) {
                if (cr == null || cr.getStatus() == ResourceStatus.PENDING) continue;
                if (resolveReferenceTimestamp(cr).isBefore(cutoff)) {
                    if (cr.getStatus() == ResourceStatus.APPROVED) expiredApproved++;
                    else if (cr.getStatus() == ResourceStatus.REJECTED) expiredRejected++;
                }
            }
        }

        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("policy", policy);
        resp.put("months", months);
        resp.put("defaultPolicy", DEFAULT_RETENTION_POLICY);
        resp.put("cutoffDate", cutoff.toString());
        resp.put("expiredCount", expiredApproved + expiredRejected);
        resp.put("expiredApprovedCount", expiredApproved);
        resp.put("expiredRejectedCount", expiredRejected);
        return resp;
    }

    @Transactional
    public Map<String, Object> updateRetentionPolicy(String rawPolicy) {
        if (rawPolicy == null || rawPolicy.isBlank()) {
            throw new ApiException("Retention policy is required (3_MONTHS, 6_MONTHS, or 1_YEAR).", HttpStatus.BAD_REQUEST);
        }
        String normalized = rawPolicy.trim().toUpperCase();
        if (!RETENTION_MONTHS_MAP.containsKey(normalized)) {
            throw new ApiException("Invalid retention policy. Allowed values: 3_MONTHS, 6_MONTHS, 1_YEAR.", HttpStatus.BAD_REQUEST);
        }
        if (systemSettingRepository != null) {
            SystemSetting setting = systemSettingRepository.findBySettingKey(CONTRIBUTION_RETENTION_KEY)
                    .orElseGet(() -> new SystemSetting(CONTRIBUTION_RETENTION_KEY, normalized));
            setting.setSettingValue(normalized);
            systemSettingRepository.save(setting);
        }

        Map<String, Object> purgeResult = purgeExpiredContributionsInternal("ALL", normalized);
        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("policy", normalized);
        resp.put("months", resolveRetentionMonths(normalized));
        resp.put("defaultPolicy", DEFAULT_RETENTION_POLICY);
        resp.put("purgedCount", purgeResult.get("purgedCount"));
        resp.put("purgedApprovedCount", purgeResult.get("purgedApprovedCount"));
        resp.put("purgedRejectedCount", purgeResult.get("purgedRejectedCount"));
        return resp;
    }

    @Transactional
    public Map<String, Object> purgeExpiredContributions(String statusFilter) {
        return purgeExpiredContributionsInternal(statusFilter, getRetentionPolicy());
    }

    @Scheduled(cron = "0 15 2 * * *", zone = "Asia/Dhaka")
    @Transactional
    public void scheduledPurgeExpiredContributions() {
        try {
            Map<String, Object> res = purgeExpiredContributionsInternal("ALL", getRetentionPolicy());
            int count = ((Number) res.getOrDefault("purgedCount", 0)).intValue();
            if (count > 0) {
                log.info("[ContributionService] Daily auto-purge cleaned {} expired student submission records (policy={}).",
                        count, res.get("policy"));
            }
        } catch (Exception ex) {
            log.warn("[ContributionService] Scheduled submission auto-purge failed: {}", ex.getMessage());
        }
    }

    private Map<String, Object> purgeExpiredContributionsInternal(String statusFilter, String activePolicy) {
        int months = resolveRetentionMonths(activePolicy);
        LocalDateTime cutoff = LocalDateTime.now().minusMonths(months);
        String filter = statusFilter != null ? statusFilter.trim().toUpperCase() : "ALL";

        List<ContributionRequest> candidates = contributionRequestRepository.findAllByOrderByCreatedAtDesc();
        List<ContributionRequest> toDelete = new java.util.ArrayList<>();
        List<Resource> resourcesToDelete = new java.util.ArrayList<>();
        int purgedApproved = 0;
        int purgedRejected = 0;

        if (candidates != null) {
            for (ContributionRequest cr : candidates) {
                if (cr == null || cr.getStatus() == null || cr.getStatus() == ResourceStatus.PENDING) continue;
                if ("APPROVED".equals(filter) && cr.getStatus() != ResourceStatus.APPROVED) continue;
                if ("REJECTED".equals(filter) && cr.getStatus() != ResourceStatus.REJECTED) continue;

                if (resolveReferenceTimestamp(cr).isBefore(cutoff)) {
                    toDelete.add(cr);
                    Resource res = cr.getUploadedResource();
                    if (cr.getStatus() == ResourceStatus.APPROVED) {
                        // Never delete approved resources or contributor attribution; only prune queue bloat
                        purgedApproved++;
                    } else {
                        purgedRejected++;
                        if (res != null && res.getStatus() != ResourceStatus.APPROVED) {
                            if (res.getFileUrl() != null && !res.getFileUrl().trim().isEmpty()) {
                                schedulePhysicalFileDeletionAfterCommit(res.getFileUrl());
                            }
                            resourcesToDelete.add(res);
                        }
                    }
                }
            }
        }

        if (!toDelete.isEmpty()) {
            contributionRequestRepository.deleteAll(toDelete);
            if (!resourcesToDelete.isEmpty()) {
                resourceRepository.deleteAll(resourcesToDelete);
            }
            int totalPurged = toDelete.size();
            runAfterCommit(() -> {
                evictContributionCaches(null);
                liveSyncService.broadcast("contribution", "purged", totalPurged);
                if (!resourcesToDelete.isEmpty()) {
                    liveSyncService.broadcast("resource", "purged", resourcesToDelete.size());
                }
            });
        }

        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("policy", activePolicy);
        resp.put("months", months);
        resp.put("purgedCount", purgedApproved + purgedRejected);
        resp.put("purgedApprovedCount", purgedApproved);
        resp.put("purgedRejectedCount", purgedRejected);
        return resp;
    }

    @Transactional
    public List<ContributionRequest> getContributions(ResourceStatus status) {
        List<ContributionRequest> list = status != null
                ? contributionRequestRepository.findByStatusOrderByCreatedAtDesc(status)
                : contributionRequestRepository.findAllByOrderByCreatedAtDesc();
        // Auto-prune reviewed queue entries older than the active retention window (default 6 months)
        if (systemSettingRepository != null && list != null && !list.isEmpty()) {
            String activePolicy = getRetentionPolicy();
            LocalDateTime cutoff = LocalDateTime.now().minusMonths(resolveRetentionMonths(activePolicy));
            List<ContributionRequest> expired = new java.util.ArrayList<>();
            List<Resource> resourcesToDelete = new java.util.ArrayList<>();
            for (ContributionRequest cr : list) {
                if (cr != null && cr.getStatus() != null && cr.getStatus() != ResourceStatus.PENDING
                        && resolveReferenceTimestamp(cr).isBefore(cutoff)) {
                    expired.add(cr);
                    Resource res = cr.getUploadedResource();
                    if (res != null && res.getStatus() != ResourceStatus.APPROVED) {
                        if (res.getFileUrl() != null && !res.getFileUrl().trim().isEmpty()) {
                            schedulePhysicalFileDeletionAfterCommit(res.getFileUrl());
                        }
                        resourcesToDelete.add(res);
                    }
                }
            }
            if (!expired.isEmpty()) {
                contributionRequestRepository.deleteAll(expired);
                if (!resourcesToDelete.isEmpty()) {
                    resourceRepository.deleteAll(resourcesToDelete);
                }
                list = new java.util.ArrayList<>(list);
                list.removeAll(expired);
                evictContributionCaches(null);
            }
        }
        presignContributionResources(list);
        return list;
    }

    @Transactional(readOnly = true)
    public List<ContributionRequest> getUserContributions(Long userId) {
        List<ContributionRequest> activeList = contributionRequestRepository.findByUserIdOrderByCreatedAtDesc(userId);
        java.util.Set<Long> seenResIds = new java.util.HashSet<>();
        java.util.List<ContributionRequest> merged = new java.util.ArrayList<>();
        if (activeList != null) {
            for (ContributionRequest cr : activeList) {
                merged.add(cr);
                if (cr != null && cr.getUploadedResource() != null && cr.getUploadedResource().getId() != null) {
                    seenResIds.add(cr.getUploadedResource().getId());
                }
            }
        }

        // Preserve contributor credit history on student's own dashboard even after old queue records are pruned
        List<Resource> uploaded = resourceRepository.findByUploaderIdOrderByCreatedAtDesc(userId);
        if (uploaded != null) {
            for (Resource r : uploaded) {
                if (r == null || r.getId() == null || seenResIds.contains(r.getId())) continue;
                if (r.getStatus() != ResourceStatus.APPROVED) continue;
                ContributionRequest archivedView = new ContributionRequest();
                archivedView.setId(-r.getId());
                archivedView.setUser(r.getUploader());
                archivedView.setUploadedResource(r);
                archivedView.setStatus(ResourceStatus.APPROVED);
                archivedView.setAdminFeedback("Approved & Published in Archive (Queue record archived)");
                archivedView.setCreatedAt(r.getCreatedAt() != null ? r.getCreatedAt() : LocalDateTime.now());
                archivedView.setReviewedAt(r.getCreatedAt() != null ? r.getCreatedAt() : LocalDateTime.now());
                merged.add(archivedView);
            }
        }

        merged.sort((a, b) -> {
            LocalDateTime ta = a != null && a.getCreatedAt() != null ? a.getCreatedAt() : LocalDateTime.MIN;
            LocalDateTime tb = b != null && b.getCreatedAt() != null ? b.getCreatedAt() : LocalDateTime.MIN;
            return tb.compareTo(ta);
        });
        presignContributionResources(merged);
        return merged;
    }

    private void presignContributionResources(List<ContributionRequest> list) {
        if (r2Service == null || !r2Service.isConfigured() || list == null) return;
        for (ContributionRequest cr : list) {
            if (cr == null) continue;
            try {
                Resource r = cr.getUploadedResource();
                if (r != null && r.getFileUrl() != null && (r.getFileUrl().contains(".r2.") || r.getFileUrl().contains("r2.dev") || r.getFileUrl().contains("r2_"))) {
                    r.setFileUrl(r2Service.getPresignedDownloadUrl(r.getFileUrl(), 1));
                }
            } catch (Exception ex) {
                log.warn("Skipping R2 presign for contribution id={}: {}", cr.getId(), ex.getMessage());
            }
        }
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "teachers", "teacher_details", "teacher_courses", "duplicate_slots"}, allEntries = true)
    @Transactional
    public ContributionRequest approveContribution(Long contributionId, String feedback) {
        return approveContribution(contributionId, feedback, null, null, null, null, null, null);
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "teachers", "teacher_details", "teacher_courses", "duplicate_slots"}, allEntries = true)
    @Transactional
    public ContributionRequest approveContribution(Long contributionId, String feedback, String editedTitle, Long teacherId, String resourceType, String semesterName, String courseCode) {
        return approveContribution(contributionId, feedback, editedTitle, teacherId, resourceType, semesterName, courseCode, null);
    }

    private void evictContributionCaches(String courseCode) {
        if (courseCode != null && !courseCode.isBlank()) {
            resourceDuplicateService.evictCourse(courseCode);
        }
        if (cacheManager != null) {
            for (String cacheName : List.of(
                    "courses", "course_details", "course_resources",
                    "teacher_resources", "teachers", "teacher_details",
                    "teacher_courses", "duplicate_slots",
                    "admin_analytics", "admin_stats")) {
                var cache = cacheManager.getCache(cacheName);
                if (cache != null) {
                    cache.clear();
                }
            }
        }
    }

    private void runAfterCommit(Runnable action) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }

    private void upsertRewardCourseUnlock(
            User contributor,
            Course targetCourse,
            Teacher targetTeacher,
            LocalDateTime rewardExpiresAt
    ) {
        if (contributor == null || targetCourse == null) {
            return;
        }
        try {
            Optional<UnlockedCourse> existingOpt = targetTeacher != null
                    ? unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherId(contributor.getId(), targetCourse.getId(), targetTeacher.getId())
                    : unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherIsNull(contributor.getId(), targetCourse.getId());

            if (existingOpt.isPresent()) {
                UnlockedCourse uc = existingOpt.get();
                LocalDateTime base = (uc.getExpiresAt() != null && uc.getExpiresAt().isAfter(LocalDateTime.now()))
                        ? uc.getExpiresAt()
                        : LocalDateTime.now();
                uc.setExpiresAt(base.plusMonths(3));
                uc.setSource(UnlockSource.CONTRIBUTION_REWARD);
                unlockedCourseRepository.save(uc);
            } else {
                UnlockedCourse created = targetTeacher != null
                        ? new UnlockedCourse(contributor, targetCourse, targetTeacher, UnlockSource.CONTRIBUTION_REWARD, rewardExpiresAt)
                        : new UnlockedCourse(contributor, targetCourse, UnlockSource.CONTRIBUTION_REWARD, rewardExpiresAt);
                unlockedCourseRepository.save(created);
            }
        } catch (DataIntegrityViolationException raceEx) {
            // Recover idempotently if two reward slots or concurrent approvals race on unique_user_course_teacher
            Optional<UnlockedCourse> recoveredOpt = targetTeacher != null
                    ? unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherId(contributor.getId(), targetCourse.getId(), targetTeacher.getId())
                    : unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherIsNull(contributor.getId(), targetCourse.getId());
            recoveredOpt.ifPresent(uc -> {
                LocalDateTime base = (uc.getExpiresAt() != null && uc.getExpiresAt().isAfter(LocalDateTime.now()))
                        ? uc.getExpiresAt()
                        : LocalDateTime.now();
                uc.setExpiresAt(base.plusMonths(3));
                uc.setSource(UnlockSource.CONTRIBUTION_REWARD);
                unlockedCourseRepository.save(uc);
            });
        }
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "teachers", "teacher_details", "teacher_courses", "duplicate_slots", "admin_analytics", "admin_stats"}, allEntries = true)
    public ContributionRequest approveContribution(Long contributionId, String feedback, String editedTitle, Long teacherId, String resourceType, String semesterName, String courseCode, String department) {
        record ApprovalTxResult(
                ContributionRequest saved,
                Resource res,
                User contributor,
                boolean isCreditReward,
                String finalCourseCode,
                String c1Code,
                String c2Code,
                String feedbackText,
                Long courseId,
                Long teacherId
        ) {}

        // Execute ONLY fast, tightly-scoped DB writes inside transaction so locks & connection release BEFORE REQUIRES_NEW notifications/email/SSE
        TransactionCallback<ApprovalTxResult> writeAction = status -> {
            ContributionRequest cr = contributionRequestRepository.findByIdForUpdate(contributionId)
                    .or(() -> contributionRequestRepository.findById(contributionId))
                    .orElseThrow(() -> new ResourceNotFoundException("Contribution request not found: " + contributionId));

            if (cr.getStatus() == ResourceStatus.APPROVED) {
                throw new ApiException("Contribution is already approved!");
            }

            // 1. Update and approve resource with admin edits
            Resource res = cr.getUploadedResource();
            if (editedTitle != null && !editedTitle.trim().isEmpty()) {
                res.setTitle(editedTitle.trim());
            }
            if (teacherId != null) {
                if (teacherId <= 0) {
                    res.setTeacher(null); // Central / All Faculty
                } else {
                    teacherRepository.findById(teacherId).ifPresent(res::setTeacher);
                }
            }
            if (resourceType != null && !resourceType.trim().isEmpty()) {
                try {
                    res.setType(ResourceType.valueOf(resourceType.trim().toUpperCase()));
                } catch (Exception ignored) {}
            }
            if (semesterName != null && !semesterName.trim().isEmpty()) {
                res.setSemesterName(resourceDuplicateService.normalizeSemesterName(semesterName));
            } else {
                String normalizedExisting = resourceDuplicateService.normalizeSemesterName(res.getSemesterName());
                if (!normalizedExisting.isEmpty()) {
                    res.setSemesterName(normalizedExisting);
                }
            }
            res.setAcademicYear(resourceDuplicateService.resolveAcademicYear(res.getSemesterName(), res.getAcademicYear()));
            if (courseCode != null && !courseCode.trim().isEmpty()) {
                courseRepository.findByCodeIgnoreCase(courseCode.trim()).ifPresent(res::setCourse);
            }

            // Department handling: set on both resource and course
            if (department != null && !department.trim().isEmpty()) {
                String cleanDept = department.trim().toUpperCase();
                res.setDepartment(cleanDept);
                if (res.getCourse() != null) {
                    res.getCourse().setDepartment(cleanDept);
                    courseRepository.save(res.getCourse());
                }
            } else if (res.getCourse() != null && (res.getDepartment() == null || res.getDepartment().trim().isEmpty())) {
                res.setDepartment(res.getCourse().getDepartment() != null ? res.getCourse().getDepartment() : "CSE");
            }

            resourceDuplicateService.assertNoDuplicate(
                    res.getCourse() != null ? res.getCourse().getCode() : null,
                    res.getTeacher() != null ? res.getTeacher().getId() : null,
                    res.getType(),
                    res.getSemesterName(),
                    res.getTitle(),
                    res.getId()
            );

            res.setStatus(ResourceStatus.APPROVED);
            resourceRepository.save(res);

            // Ensure teacher is officially linked to this course in teacher_courses
            if (res.getTeacher() != null && res.getCourse() != null) {
                if (!teacherCourseRepository.existsByCourseIdAndTeacherId(res.getCourse().getId(), res.getTeacher().getId())) {
                    TeacherCourse tc = new TeacherCourse(res.getTeacher(), res.getCourse(), "General", "ADMIN_ASSIGNED");
                    teacherCourseRepository.save(tc);
                }
            }

            // 2. Reward the contributor
            User contributor = cr.getUser();
            boolean isCreditReward = cr.getRewardType() == ContributionRewardType.WALLET_10_CREDITS;

            if (isCreditReward) {
                if (creditWalletService != null) {
                    creditWalletService.awardContributionCredits(
                            contributor,
                            cr.getId(),
                            res.getCourse() != null ? res.getCourse().getCode() : "SEU"
                    );
                }
            } else {
                // Auto-unlock the 2 requested reward courses for the contributor for 3 Months (1 Full Semester / 90 Days)!
                LocalDateTime rewardExpiresAt = LocalDateTime.now().plusMonths(3);

                if (cr.getRequestedCourse1() != null) {
                    upsertRewardCourseUnlock(contributor, cr.getRequestedCourse1(), cr.getRequestedTeacher1(), rewardExpiresAt);
                }
                if (cr.getRequestedCourse2() != null) {
                    boolean sameCourse = cr.getRequestedCourse1() != null
                            && cr.getRequestedCourse1().getId() != null
                            && cr.getRequestedCourse1().getId().equals(cr.getRequestedCourse2().getId());
                    Long t1Id = cr.getRequestedTeacher1() != null ? cr.getRequestedTeacher1().getId() : null;
                    Long t2Id = cr.getRequestedTeacher2() != null ? cr.getRequestedTeacher2().getId() : null;
                    boolean sameTarget = sameCourse && java.util.Objects.equals(t1Id, t2Id);
                    if (sameTarget) {
                        unlockedCourseRepository.flush();
                    }
                    upsertRewardCourseUnlock(contributor, cr.getRequestedCourse2(), cr.getRequestedTeacher2(), rewardExpiresAt);
                }
            }

            // 3. Update contribution request
            String c1Code = cr.getRequestedCourse1() != null ? cr.getRequestedCourse1().getCode() : "Course 1";
            if (cr.getRequestedTeacher1() != null) {
                c1Code += " (" + (cr.getRequestedTeacher1().getInitial() != null ? cr.getRequestedTeacher1().getInitial() : cr.getRequestedTeacher1().getName()) + ")";
            }
            String c2Code = cr.getRequestedCourse2() != null ? cr.getRequestedCourse2().getCode() : "Course 2";
            if (cr.getRequestedTeacher2() != null) {
                c2Code += " (" + (cr.getRequestedTeacher2().getInitial() != null ? cr.getRequestedTeacher2().getInitial() : cr.getRequestedTeacher2().getName()) + ")";
            }
            cr.setStatus(ResourceStatus.APPROVED);

            String resolvedFeedback;
            if (isCreditReward) {
                resolvedFeedback = feedback != null && !feedback.trim().isEmpty()
                        ? feedback.trim()
                        : "Verified and approved! 10 Credits added to your NoteLagbe Wallet (valid for 6 months). You can unlock any course anytime!";
            } else {
                resolvedFeedback = feedback != null && !feedback.trim().isEmpty()
                        ? feedback.trim()
                        : "Verified and approved! Your 2 requested reward courses (" + c1Code + ", " + c2Code + ") have been unlocked for 3 months (1 Full Semester) free.";
            }
            cr.setAdminFeedback(resolvedFeedback);
            cr.setReviewedAt(LocalDateTime.now());

            ContributionRequest saved = contributionRequestRepository.save(cr);
            String finalCourseCode = (res.getCourse() != null && res.getCourse().getCode() != null) ? res.getCourse().getCode() : "SEU";
            Long resolvedCourseId = res.getCourse() != null ? res.getCourse().getId() : null;
            Long resolvedTeacherId = res.getTeacher() != null ? res.getTeacher().getId() : null;

            return new ApprovalTxResult(
                    saved,
                    res,
                    contributor,
                    isCreditReward,
                    finalCourseCode,
                    c1Code,
                    c2Code,
                    resolvedFeedback,
                    resolvedCourseId,
                    resolvedTeacherId
            );
        };

        ApprovalTxResult result = transactionTemplate != null
                ? transactionTemplate.execute(writeAction)
                : writeAction.doInTransaction(null);

        if (result == null || result.saved() == null) {
            throw new ApiException("Failed to persist contribution approval.");
        }

        ContributionRequest saved = result.saved();
        Resource res = result.res();
        User contributor = result.contributor();
        boolean isCreditReward = result.isCreditReward();
        String finalCourseCode = result.finalCourseCode();

        // Execute post-commit cache invalidation, REQUIRES_NEW notification, async email, and SSE sync outside DB lock
        evictContributionCaches(finalCourseCode);

        try {
            if (contributor != null) {
                if (isCreditReward) {
                    notificationService.createNotification(
                            contributor,
                            "Academic Contribution Approved! 🪙",
                            "Your uploaded material for " + finalCourseCode + " is verified. 10 Credits added to your NoteLagbe Wallet (valid for 6 months / 1 Course Unlock)!",
                            "CONTRIBUTION_APPROVED",
                            "/courses"
                    );
                } else {
                    notificationService.createNotification(
                            contributor,
                            "Academic Contribution Approved! 🎉",
                            "Your uploaded material for " + finalCourseCode + " is verified. " + result.c1Code() + " & " + result.c2Code() + " are now unlocked for 3 months (90 days) free!",
                            "CONTRIBUTION_APPROVED",
                            "/courses"
                    );
                }
            }
        } catch (Exception e) {
            log.warn("Failed to dispatch contribution approval notification: {}", e.getMessage());
        }

        if (emailService != null) {
            try {
                emailService.sendContributionApprovalEmail(
                        contributor,
                        res.getTitle(),
                        res.getCourse() != null ? res.getCourse().getCode() : "SEU Course",
                        isCreditReward ? "10_CREDITS" : result.c1Code(),
                        isCreditReward ? "WALLET" : result.c2Code(),
                        result.feedbackText()
                );
            } catch (Exception e) {
                log.warn("Failed to dispatch contribution approval email: {}", e.getMessage());
            }
        }

        liveSyncService.broadcast("contribution", "approved", saved.getId());
        if (res != null && res.getId() != null) {
            liveSyncService.broadcast("resource", "approved", res.getId());
        }
        if (result.courseId() != null) {
            liveSyncService.broadcast("course", "updated", result.courseId());
        }
        if (result.teacherId() != null) {
            liveSyncService.broadcast("teacher", "updated", result.teacherId());
        }
        if (contributor != null && contributor.getId() != null) {
            liveSyncService.broadcast("subscription", "unlocked", contributor.getId());
        }
        return saved;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "teachers", "teacher_details", "teacher_courses", "duplicate_slots", "admin_analytics", "admin_stats"}, allEntries = true)
    public ContributionRequest rejectContribution(Long contributionId, String feedback) {
        record RejectionTxResult(
                ContributionRequest saved,
                User contributor,
                String fileUrl,
                String courseCode,
                String resourceTitle,
                String safeFeedback,
                Long resourceId
        ) {}

        TransactionCallback<RejectionTxResult> writeAction = status -> {
            ContributionRequest cr = contributionRequestRepository.findByIdForUpdate(contributionId)
                    .or(() -> contributionRequestRepository.findById(contributionId))
                    .orElseThrow(() -> new ResourceNotFoundException("Contribution request not found: " + contributionId));

            if (cr.getStatus() == ResourceStatus.APPROVED) {
                throw new ApiException("Contribution is already approved and cannot be rejected.");
            }

            Resource res = cr.getUploadedResource();
            String fileUrl = res != null ? res.getFileUrl() : null;
            String courseCode = (res != null && res.getCourse() != null) ? res.getCourse().getCode() : "SEU";
            String resourceTitle = res != null ? res.getTitle() : "Study Material";
            Long resourceId = res != null ? res.getId() : null;

            if (res != null) {
                res.setStatus(ResourceStatus.REJECTED);
                res.setFileUrl(null);
                res.setPreviewUrl(null);
                resourceRepository.save(res);
            }

            cr.setStatus(ResourceStatus.REJECTED);
            String safeFeedback = feedback != null ? feedback.trim() : "";
            cr.setAdminFeedback(safeFeedback.length() > 240 ? safeFeedback.substring(0, 237) + "..." : safeFeedback);
            cr.setReviewedAt(LocalDateTime.now());

            ContributionRequest saved = contributionRequestRepository.save(cr);
            return new RejectionTxResult(saved, cr.getUser(), fileUrl, courseCode, resourceTitle, safeFeedback, resourceId);
        };

        RejectionTxResult result = transactionTemplate != null
                ? transactionTemplate.execute(writeAction)
                : writeAction.doInTransaction(null);

        if (result == null || result.saved() == null) {
            throw new ApiException("Failed to persist contribution rejection.");
        }

        evictContributionCaches(result.courseCode());

        if (result.fileUrl() != null && !result.fileUrl().trim().isEmpty()) {
            schedulePhysicalFileDeletionAfterCommit(result.fileUrl());
        }

        try {
            User contributor = result.contributor();
            if (contributor != null) {
                String safeFeedback = result.safeFeedback();
                String reason = !safeFeedback.isEmpty()
                        ? safeFeedback
                        : "Submission does not meet curriculum or quality standards.";
                String clippedReason = reason.length() > 180 ? reason.substring(0, 177) + "..." : reason;
                String resourceTitle = result.resourceTitle();
                String safeResTitle = resourceTitle != null && resourceTitle.length() > 60
                        ? resourceTitle.substring(0, 57) + "..." : (resourceTitle != null ? resourceTitle : "Material");
                notificationService.createNotification(
                        contributor,
                        "Submission Declined: " + safeResTitle,
                        "Your contribution for " + result.courseCode() + " was declined. Reason: " + clippedReason,
                        "CONTRIBUTION_REJECTED",
                        "/contribute"
                );
            }
        } catch (Exception e) {
            log.warn("Failed to dispatch contribution rejection notification: {}", e.getMessage());
        }

        ContributionRequest saved = result.saved();
        liveSyncService.broadcast("contribution", "rejected", saved.getId());
        if (result.resourceId() != null) {
            liveSyncService.broadcast("resource", "deleted", result.resourceId());
        }
        return saved;
    }

    private void schedulePhysicalFileDeletionAfterCommit(String fileUrl) {
        if (fileUrl == null || fileUrl.trim().isEmpty()) return;
        String target = fileUrl.trim();
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    CompletableFuture.runAsync(() -> deletePhysicalFile(target));
                }
            });
        } else {
            CompletableFuture.runAsync(() -> deletePhysicalFile(target));
        }
    }

    private void deletePhysicalFile(String fileUrl) {
        if (fileUrl == null || fileUrl.trim().isEmpty()) return;
        try {
            String cleanUrl = fileUrl.trim();
            if (r2Service != null && r2Service.isConfigured() && (cleanUrl.contains(".r2.") || cleanUrl.contains("r2.dev") || cleanUrl.contains("r2_"))) {
                r2Service.deleteFileByKeyOrUrl(cleanUrl);
                log.info("Deleted rejected contribution file from Cloudflare R2: {}", cleanUrl);
            } else if (cloudinaryService != null && cleanUrl.contains("cloudinary.com")) {
                cloudinaryService.deleteFileByUrl(cleanUrl);
                log.info("Deleted rejected contribution file from Cloudinary: {}", cleanUrl);
            } else if (cleanUrl.startsWith("/uploads/") || cleanUrl.contains("/uploads/materials/")) {
                String localFilename = cleanUrl.substring(cleanUrl.lastIndexOf('/') + 1);
                Path localPath = Paths.get("uploads", "materials", localFilename).toAbsolutePath().normalize();
                Files.deleteIfExists(localPath);
                log.info("Deleted rejected contribution file from local disk: {}", localPath);
            }
        } catch (Exception ex) {
            log.warn("Failed to delete physical file from storage: {}", ex.getMessage());
        }
    }

    @Transactional
    public void deleteContribution(Long contributionId) {
        deleteContributionWithDetails(contributionId);
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "teachers", "teacher_details", "teacher_courses", "duplicate_slots", "admin_analytics", "admin_stats"}, allEntries = true)
    @Transactional
    public Map<String, Object> deleteContributionWithDetails(Long contributionId) {
        ContributionRequest cr = contributionRequestRepository.findByIdForUpdate(contributionId)
                .or(() -> contributionRequestRepository.findById(contributionId))
                .orElseThrow(() -> new ResourceNotFoundException("Contribution request not found: " + contributionId));
        if (cr.getStatus() == ResourceStatus.PENDING) {
            throw new ApiException(
                    "Pending student submissions must be reviewed (approved or declined) before deleting from history.",
                    HttpStatus.CONFLICT
            );
        }
        Resource res = cr.getUploadedResource();
        String studentName = cr.getUser() != null ? cr.getUser().getName() : "Unknown Student";
        String studentEmail = cr.getUser() != null ? cr.getUser().getEmail() : "";
        String title = res != null ? res.getTitle() : "Material";
        String courseCode = (res != null && res.getCourse() != null) ? res.getCourse().getCode() : "N/A";
        Long resourceId = res != null ? res.getId() : null;
        String statusLabel = cr.getStatus() != null ? cr.getStatus().name() : "UNKNOWN";

        boolean shouldDeleteResource = res != null && res.getStatus() != ResourceStatus.APPROVED;
        if (shouldDeleteResource && res.getFileUrl() != null && !res.getFileUrl().trim().isEmpty()) {
            schedulePhysicalFileDeletionAfterCommit(res.getFileUrl());
        }

        contributionRequestRepository.delete(cr);
        if (shouldDeleteResource) {
            resourceRepository.delete(res);
        }
        runAfterCommit(() -> {
            evictContributionCaches(courseCode);
            liveSyncService.broadcast("contribution", "deleted", contributionId);
            if (shouldDeleteResource && resourceId != null) {
                liveSyncService.broadcast("resource", "deleted", resourceId);
            }
        });
        return Map.of(
                "id", contributionId,
                "status", statusLabel,
                "preservedPublishedResource", !shouldDeleteResource,
                "studentName", studentName,
                "studentEmail", studentEmail,
                "title", title,
                "courseCode", courseCode
        );
    }

    public LinkVerificationResponse verifyPublicLink(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) {
            return LinkVerificationResponse.invalidUrl("URL cannot be empty");
        }
        URI validatedUri = UrlSecurityValidator.validatePublicHttpUrl(rawUrl);
        String url = validatedUri.toString();

        try {
            String host = validatedUri.getHost() != null ? validatedUri.getHost().toLowerCase() : "";

            boolean isGdrive = host.contains("drive.google.com") || host.contains("docs.google.com");
            String fileId = null;

            if (isGdrive) {
                // Extract file ID if available
                Pattern p1 = Pattern.compile("/d/([a-zA-Z0-9_-]+)");
                Matcher m1 = p1.matcher(url);
                if (m1.find()) {
                    fileId = m1.group(1);
                } else {
                    Pattern p2 = Pattern.compile("[?&]id=([a-zA-Z0-9_-]+)");
                    Matcher m2 = p2.matcher(url);
                    if (m2.find()) {
                        fileId = m2.group(1);
                    }
                }

                // Probe Google Drive
                String checkTarget = fileId != null
                        ? "https://drive.google.com/file/d/" + fileId + "/view"
                        : url;
                URI targetUri = UrlSecurityValidator.validatePublicHttpUrl(checkTarget);

                HttpRequest req = HttpRequest.newBuilder()
                        .uri(targetUri)
                        .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
                        .timeout(Duration.ofSeconds(5))
                        .GET()
                        .build();

                HttpResponse<InputStream> resp = UrlSecurityValidator.getSharedHttpClient()
                        .send(req, HttpResponse.BodyHandlers.ofInputStream());
                try (InputStream bodyStream = resp.body()) {
                    int status = resp.statusCode();
                    Optional<String> location = resp.headers().firstValue("Location");

                    // Check redirection to Google Signin / Accounts
                    if (location.isPresent()) {
                        String loc = location.get();
                        if (loc.contains("accounts.google.com") || loc.contains("ServiceLogin") || loc.contains("signin")) {
                            return LinkVerificationResponse.restrictedGoogleDrive(fileId, "Google Drive link is restricted (Private). Please set General Access to 'Anyone with the link' (Viewer).");
                        }
                    }

                    if (status == 401 || status == 403) {
                        return LinkVerificationResponse.restrictedGoogleDrive(fileId, "Access denied (401/403). Google Drive file is private or restricted.");
                    }

                    if (status == 200) {
                        byte[] bodyBytes = UrlSecurityValidator.readBoundedBytes(bodyStream, 256 * 1024);
                        String body = new String(bodyBytes, StandardCharsets.UTF_8);
                        if (body.contains("You need access") || body.contains("Request access") || body.contains("You need permission")) {
                            return LinkVerificationResponse.restrictedGoogleDrive(fileId, "Sign-in required to view this file. Please change General Access to 'Anyone with the link'.");
                        }
                        String previewUrl = fileId != null ? "https://drive.google.com/file/d/" + fileId + "/preview" : url;
                        return LinkVerificationResponse.publicLink(true, fileId, "Google Drive link is public and accessible! ✓", previewUrl);
                    }

                    if (status >= 300 && status < 400 && location.isPresent()) {
                        String previewUrl = fileId != null ? "https://drive.google.com/file/d/" + fileId + "/preview" : url;
                        return LinkVerificationResponse.publicLink(true, fileId, "Google Drive link is accessible! ✓", previewUrl);
                    }

                    return LinkVerificationResponse.restrictedGoogleDrive(fileId, "Could not verify public access (Status " + status + "). Please verify link permissions.");
                }
            } else {
                // Non-Google link: SSRF-safe bounded HEAD/GET reachability check
                int statusCode = UrlSecurityValidator.checkPublicUrlReachability(url, "Mozilla/5.0", Duration.ofSeconds(5));
                if (statusCode < 400) {
                    return LinkVerificationResponse.publicLink(false, null, "File link is reachable and public! ✓", url);
                }
                return LinkVerificationResponse.publicLink(false, null, "Link registered.", url);
            }
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception e) {
            return LinkVerificationResponse.unreachable("Could not verify link: " + e.getMessage());
        }
    }

    public List<ContributorLeaderboardItem> getLeaderboard() {
        List<ContributionRequest> approvedRequests = contributionRequestRepository.findByStatusOrderByCreatedAtDesc(ResourceStatus.APPROVED);
        List<Resource> approvedResources = resourceRepository.findByStatusOrderByCreatedAtDesc(ResourceStatus.APPROVED);

        java.util.Map<Long, User> userMap = new java.util.LinkedHashMap<>();
        java.util.Map<Long, Integer> userCounts = new java.util.HashMap<>();
        java.util.Map<Long, LocalDateTime> userLatestSubmission = new java.util.HashMap<>();
        java.util.Map<Long, String> userDeptMap = new java.util.HashMap<>();
        java.util.Set<Long> countedResourceIds = new java.util.HashSet<>();

        // 1. Count active approved ContributionRequest entries
        if (approvedRequests != null) {
            for (ContributionRequest cr : approvedRequests) {
                if (cr == null || cr.getUser() == null || cr.getUser().getId() == null) continue;
                Long uid = cr.getUser().getId();
                userMap.putIfAbsent(uid, cr.getUser());
                userCounts.put(uid, userCounts.getOrDefault(uid, 0) + 1);
                if (cr.getUploadedResource() != null && cr.getUploadedResource().getId() != null) {
                    countedResourceIds.add(cr.getUploadedResource().getId());
                }

                LocalDateTime submissionTime = cr.getCreatedAt() != null ? cr.getCreatedAt() : LocalDateTime.MIN;
                LocalDateTime currentLatest = userLatestSubmission.get(uid);
                if (currentLatest == null || submissionTime.isAfter(currentLatest)) {
                    userLatestSubmission.put(uid, submissionTime);
                }

                if (!userDeptMap.containsKey(uid) && cr.getUploadedResource() != null && cr.getUploadedResource().getCourse() != null) {
                    String dept = cr.getUploadedResource().getCourse().getDepartment();
                    if (dept != null && !dept.trim().isEmpty()) {
                        userDeptMap.put(uid, dept.trim());
                    }
                }
            }
        }

        // 2. Preserve contributor credits from published student Resources whose ContributionRequest row was pruned/deleted
        if (approvedResources != null) {
            for (Resource r : approvedResources) {
                if (r == null || r.getId() == null || countedResourceIds.contains(r.getId())) continue;
                User uploader = r.getUploader();
                if (uploader == null || uploader.getId() == null) continue;
                Role role = uploader.getRole();
                if (role != null && role != Role.ROLE_STUDENT) continue;

                Long uid = uploader.getId();
                countedResourceIds.add(r.getId());
                userMap.putIfAbsent(uid, uploader);
                userCounts.put(uid, userCounts.getOrDefault(uid, 0) + 1);

                LocalDateTime submissionTime = r.getCreatedAt() != null ? r.getCreatedAt() : LocalDateTime.MIN;
                LocalDateTime currentLatest = userLatestSubmission.get(uid);
                if (currentLatest == null || submissionTime.isAfter(currentLatest)) {
                    userLatestSubmission.put(uid, submissionTime);
                }

                if (!userDeptMap.containsKey(uid) && r.getCourse() != null && r.getCourse().getDepartment() != null && !r.getCourse().getDepartment().isBlank()) {
                    userDeptMap.put(uid, r.getCourse().getDepartment().trim());
                }
            }
        }

        if (userMap.isEmpty()) {
            return java.util.Collections.emptyList();
        }

        List<ContributorLeaderboardItem> list = new java.util.ArrayList<>();

        for (java.util.Map.Entry<Long, User> entry : userMap.entrySet()) {
            Long uid = entry.getKey();
            User u = entry.getValue();
            int count = userCounts.getOrDefault(uid, 0);
            String userDept = userDeptMap.getOrDefault(uid, "CSE");

            list.add(new ContributorLeaderboardItem(
                    0,
                    u.getId(),
                    u.getName(),
                    u.getStudentId() != null ? u.getStudentId() : "",
                    userDept,
                    count,
                    "",
                    "",
                    u.getAvatarUrl()
            ));
        }

        // Sorting rule:
        // 1. Highest approvedContributions first
        // 2. Tie-breaker: Latest submission (newest contribution) first
        // 3. Tie-breaker: Highest User ID first (deterministic)
        list.sort((a, b) -> {
            int scoreCompare = Integer.compare(b.getApprovedContributions(), a.getApprovedContributions());
            if (scoreCompare != 0) {
                return scoreCompare;
            }
            LocalDateTime aLatest = userLatestSubmission.getOrDefault(a.getUserId(), LocalDateTime.MIN);
            LocalDateTime bLatest = userLatestSubmission.getOrDefault(b.getUserId(), LocalDateTime.MIN);
            int dateCompare = bLatest.compareTo(aLatest);
            if (dateCompare != 0) {
                return dateCompare;
            }
            if (a.getUserId() != null && b.getUserId() != null) {
                return b.getUserId().compareTo(a.getUserId());
            }
            return 0;
        });

        List<ContributorLeaderboardItem> result = new java.util.ArrayList<>();
        int rank = 1;
        for (ContributorLeaderboardItem item : list) {
            if (rank > 50) break;
            item.setRank(rank);

            if (rank == 1) {
                item.setBadge("Rank #1");
                item.setTitle("Lead Academic Contributor");
            } else if (rank == 2) {
                item.setBadge("Rank #2");
                item.setTitle("Senior Contributor");
            } else if (rank == 3) {
                item.setBadge("Rank #3");
                item.setTitle("Distinguished Contributor");
            } else if (rank <= 10) {
                item.setBadge("Rank #" + rank);
                item.setTitle("Elite Contributor");
            } else {
                item.setBadge("Rank #" + rank);
                item.setTitle("Academic Contributor");
            }

            result.add(item);
            rank++;
        }

        return result;
    }
}