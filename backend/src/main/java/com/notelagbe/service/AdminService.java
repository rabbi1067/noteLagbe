package com.notelagbe.service;

import com.notelagbe.dto.AdminDashboardStats;
import com.notelagbe.dto.AdminAnalyticsDto;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.stream.Collectors;
import com.notelagbe.dto.GiftCourseRequest;
import com.notelagbe.dto.StaffCreateRequest;
import com.notelagbe.dto.StaffResponseDto;
import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.*;
import com.notelagbe.util.UserValidationHelper;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.IncorrectResultSizeDataAccessException;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class AdminService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(AdminService.class);

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final CourseRepository courseRepository;
    private final ResourceRepository resourceRepository;
    private final PaymentRequestRepository paymentRequestRepository;
    private final ContributionRequestRepository contributionRequestRepository;
    private final WaiverRequestRepository waiverRequestRepository;
    private final ReviewRepository reviewRepository;
    private final PasswordEncoder passwordEncoder;
    private final NotificationRepository notificationRepository;
    private final UnlockedCourseRepository unlockedCourseRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final UserCourseReviewRepository userCourseReviewRepository;
    private final LiveSyncService liveSyncService;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final ActivityLogRepository activityLogRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.security.UserDetailsServiceImpl userDetailsServiceImpl;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.repository.CreditTransactionRepository creditTransactionRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CreditWalletService creditWalletService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private PlatformTelemetryService platformTelemetryService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CacheManager cacheManager;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private TransactionTemplate transactionTemplate;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.security.JwtTokenProvider tokenProvider;

    private static final List<ResourceType> NOTE_RESOURCE_TYPES = List.of(
            ResourceType.NOTE,
            ResourceType.DOC_NOTE,
            ResourceType.PROJECT_LINK,
            ResourceType.LAB_HAND_NOTE,
            ResourceType.LAB_REPORT,
            ResourceType.OTHERS,
            ResourceType.SYLLABUS
    );

    private static final List<ResourceType> QUESTION_RESOURCE_TYPES = List.of(
            ResourceType.QUESTION_COURSE_IN,
            ResourceType.MID_QUESTION,
            ResourceType.FINAL_QUESTION,
            ResourceType.QUIZ_CT,
            ResourceType.LAB_QUIZ,
            ResourceType.LAB_FINAL,
            ResourceType.LAB_MANUAL
    );

    private void evictCachedUser(String email) {
        if (userDetailsServiceImpl != null && email != null) {
            userDetailsServiceImpl.evictUserCache(email);
        }
    }

    public AdminService(UserRepository userRepository,
                        TeacherRepository teacherRepository,
                        CourseRepository courseRepository,
                        ResourceRepository resourceRepository,
                        PaymentRequestRepository paymentRequestRepository,
                        ContributionRequestRepository contributionRequestRepository,
                        WaiverRequestRepository waiverRequestRepository,
                        ReviewRepository reviewRepository,
                        PasswordEncoder passwordEncoder,
                        NotificationRepository notificationRepository,
                        UnlockedCourseRepository unlockedCourseRepository,
                        SubscriptionRepository subscriptionRepository,
                        UserCourseReviewRepository userCourseReviewRepository,
                        LiveSyncService liveSyncService,
                        NotificationService notificationService,
                        EmailService emailService,
                        ActivityLogRepository activityLogRepository) {
        this.userRepository = userRepository;
        this.teacherRepository = teacherRepository;
        this.courseRepository = courseRepository;
        this.resourceRepository = resourceRepository;
        this.paymentRequestRepository = paymentRequestRepository;
        this.contributionRequestRepository = contributionRequestRepository;
        this.waiverRequestRepository = waiverRequestRepository;
        this.reviewRepository = reviewRepository;
        this.passwordEncoder = passwordEncoder;
        this.notificationRepository = notificationRepository;
        this.unlockedCourseRepository = unlockedCourseRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.userCourseReviewRepository = userCourseReviewRepository;
        this.liveSyncService = liveSyncService;
        this.notificationService = notificationService;
        this.emailService = emailService;
        this.activityLogRepository = activityLogRepository;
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

    @Transactional(readOnly = true)
    public AdminDashboardStats getDashboardStats() {
        AdminDashboardStats stats = new AdminDashboardStats();

        stats.setTotalUsers(userRepository.count());
        stats.setTotalStudents(userRepository.countByRole(Role.ROLE_STUDENT));
        stats.setTotalTeachers(teacherRepository.count());
        stats.setTotalCourses(courseRepository.count());
        stats.setTotalResources(resourceRepository.countByStatus(ResourceStatus.APPROVED));

        stats.setTotalApprovedNotes(resourceRepository.countByStatusAndTypeIn(ResourceStatus.APPROVED, NOTE_RESOURCE_TYPES));
        stats.setTotalApprovedQuestions(resourceRepository.countByStatusAndTypeIn(ResourceStatus.APPROVED, QUESTION_RESOURCE_TYPES));

        stats.setPendingPayments(paymentRequestRepository.countByStatus(PaymentStatus.PENDING));
        stats.setPendingContributions(contributionRequestRepository.countByStatus(ResourceStatus.PENDING));
        stats.setPendingWaivers(waiverRequestRepository.countByStatus(PaymentStatus.PENDING));
        stats.setPendingReviews(reviewRepository.countByStatus(ReviewStatus.PENDING));

        Double revenue = paymentRequestRepository.sumAmountByStatus(PaymentStatus.APPROVED);
        stats.setTotalRevenue(revenue != null ? revenue : 0.0);

        stats.setActivePremiumUsers(subscriptionRepository.countActiveSubscribers(LocalDateTime.now()));

        return stats;
    }

    public List<StaffResponseDto> getAllStaff(User currentUser) {
        boolean isSuperAdmin = currentUser != null && currentUser.getRole() == Role.ROLE_SUPER_ADMIN;
        List<User> visibleUsers = isSuperAdmin
                ? userRepository.findAll(Sort.by(Sort.Direction.DESC, "id"))
                : userRepository.findByRoleOrderByIdDesc(Role.ROLE_STUDENT);

        Map<Long, Integer> balanceMap = new HashMap<>();
        if (creditTransactionRepository != null) {
            try {
                List<Object[]> rows = creditTransactionRepository.calculateAllActiveBalances(LocalDateTime.now());
                if (rows != null) {
                    for (Object[] row : rows) {
                        if (row != null && row.length >= 2 && row[0] != null) {
                            Long uId = ((Number) row[0]).longValue();
                            int bal = row[1] != null ? ((Number) row[1]).intValue() : 0;
                            balanceMap.put(uId, bal);
                        }
                    }
                }
            } catch (Exception ex) {
                log.warn("[AdminService] Failed loading batch credit balances: {}", ex.getMessage());
            }
        }

        return visibleUsers.stream().map(u -> {
            StaffResponseDto dto = new StaffResponseDto(
                u.getId(),
                u.getName(),
                u.getEmail(),
                u.getStudentId(),
                u.getRole().name(),
                u.getCreatedAt(),
                u.isEnabled(),
                u.getPhone(),
                u.getAddress()
            );
            dto.setCreditBalance(balanceMap.getOrDefault(u.getId(), 0));
            return dto;
        }).toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getStudentWalletOverview(Long userId) {
        User student = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException("User not found with ID: " + userId, org.springframework.http.HttpStatus.NOT_FOUND));
        if (creditWalletService != null) {
            return creditWalletService.getWalletOverview(student);
        }
        return Map.of("balance", 0, "history", List.of());
    }

    @Transactional
    public StaffResponseDto createStaff(StaffCreateRequest req, User currentUser) {
        Role targetRole = req.getRole() != null ? req.getRole() : Role.ROLE_STUDENT;

        // Security: Only SUPER_ADMIN can create administrative accounts
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && targetRole != Role.ROLE_STUDENT) {
            throw new ApiException("Access Denied: Only Super Administrators can provision administrative accounts (Admin, Manager, Super Admin). Standard Admins can only register Student accounts.");
        }

        String email = UserValidationHelper.validateAndNormalizeEmail(req.getEmail());
        UserValidationHelper.assertUniqueEmail(email, null, userRepository);

        User u = new User();
        u.setName(req.getName().trim());
        u.setEmail(email);
        u.setPassword(passwordEncoder.encode(req.getPassword()));
        u.setRole(targetRole);
        if (req.getStudentId() != null && !req.getStudentId().trim().isEmpty()) {
            String sId = req.getStudentId().trim();
            if (userRepository.existsByStudentIdIgnoreCase(sId)) {
                throw new ApiException("This Student ID is already registered to another account: " + sId);
            }
            u.setStudentId(sId);
        }
        if (req.getPhone() != null && !req.getPhone().trim().isEmpty()) {
            String cleanPhone = UserValidationHelper.validateAndNormalizePhone(req.getPhone());
            UserValidationHelper.assertUniquePhone(cleanPhone, null, userRepository);
            u.setPhone(cleanPhone);
        }
        u.setAuthProvider(AuthProvider.LOCAL);
        u.setEnabled(true);
        u = userRepository.save(u);
        final Long createdId = u.getId();
        final String createdEmail = u.getEmail();
        runAfterCommit(() -> {
            evictCachedUser(createdEmail);
            liveSyncService.broadcast("user", "created", createdId);
            liveSyncService.broadcast("staff", "created", createdId);
        });

        return new StaffResponseDto(u.getId(), u.getName(), u.getEmail(), u.getStudentId(), u.getRole().name(), u.getCreatedAt(), u.isEnabled(), u.getPhone(), u.getAddress());
    }

    @Transactional
    public StaffResponseDto updateStaff(Long id, Map<String, Object> payload, User currentUser) {
        User u = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found: " + id));

        // Security: Standard admin can only edit Student accounts
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && u.getRole() != Role.ROLE_STUDENT) {
            throw new ApiException("Access Denied: Standard Administrators can only edit Student accounts. Super Admin clearance is required to modify administrative staff.");
        }

        if (payload.containsKey("name") && payload.get("name") != null) {
            String name = payload.get("name").toString().trim();
            if (!name.isEmpty()) {
                u.setName(name);
            }
        }

        final Long targetUserId = u.getId();
        String oldEmail = u.getEmail();

        // Administrator can update user/student email with strict domain & uniqueness validation
        if (payload.containsKey("email") && payload.get("email") != null) {
            String rawEmail = payload.get("email").toString().trim();
            if (!rawEmail.isEmpty() && !rawEmail.equalsIgnoreCase(oldEmail)) {
                String cleanEmail = UserValidationHelper.validateAndNormalizeEmail(rawEmail);
                UserValidationHelper.assertUniqueEmail(cleanEmail, targetUserId, userRepository);
                u.setEmail(cleanEmail);
                evictCachedUser(oldEmail);
                evictCachedUser(cleanEmail);
            }
        }

        if (payload.containsKey("studentId")) {
            String sId = payload.get("studentId") != null ? payload.get("studentId").toString().trim() : "";
            if (sId.isEmpty()) {
                u.setStudentId(null);
            } else {
                userRepository.findByStudentIdIgnoreCase(sId).ifPresent(existing -> {
                    if (!existing.getId().equals(targetUserId)) {
                        throw new ApiException("Student ID '" + sId + "' is already assigned to another account.");
                    }
                });
                u.setStudentId(sId);
            }
        }

        if (payload.containsKey("phone")) {
            String rawPhone = payload.get("phone") != null ? payload.get("phone").toString().trim() : "";
            if (rawPhone.isEmpty()) {
                u.setPhone(null);
            } else {
                String cleanPhone = UserValidationHelper.validateAndNormalizePhone(rawPhone);
                UserValidationHelper.assertUniquePhone(cleanPhone, targetUserId, userRepository);
                u.setPhone(cleanPhone);
            }
        }

        if (payload.containsKey("address")) {
            String address = payload.get("address") != null ? payload.get("address").toString().trim() : null;
            u.setAddress((address != null && !address.isEmpty()) ? address : null);
        }

        if (payload.containsKey("role") && payload.get("role") != null) {
            String roleStr = payload.get("role").toString().trim();
            try {
                Role newRole = Role.valueOf(roleStr);
                // Security: Only Super Admin can change someone to or from an administrative role
                if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && newRole != Role.ROLE_STUDENT) {
                    throw new ApiException("Access Denied: Only Super Administrators can grant administrative roles.");
                }
                if (currentUser.getId().equals(u.getId()) && newRole != u.getRole()) {
                    throw new ApiException("You cannot modify your own administrative role!");
                }
                if (u.getRole() == Role.ROLE_SUPER_ADMIN && newRole != Role.ROLE_SUPER_ADMIN && u.isEnabled()) {
                    long activeSuperAdmins = userRepository.findByRoleIn(List.of(Role.ROLE_SUPER_ADMIN))
                            .stream().filter(User::isEnabled).count();
                    if (activeSuperAdmins <= 1) {
                        throw new ApiException("Cannot demote the last active Super Admin account.");
                    }
                }
                if (newRole != u.getRole()) {
                    u.incrementTokenVersion();
                }
                u.setRole(newRole);
            } catch (IllegalArgumentException e) {
                throw new ApiException("Invalid role specified: " + roleStr);
            }
        }

        u = userRepository.save(u);
        final Long updatedId = u.getId();
        final String updatedEmail = u.getEmail();
        runAfterCommit(() -> {
            evictCachedUser(updatedEmail);
            liveSyncService.broadcast("user", "updated", updatedId);
            liveSyncService.broadcast("staff", "updated", updatedId);
        });
        return new StaffResponseDto(u.getId(), u.getName(), u.getEmail(), u.getStudentId(), u.getRole().name(), u.getCreatedAt(), u.isEnabled(), u.getPhone(), u.getAddress());
    }

    @Transactional
    public Map<String, Object> toggleStaffBlock(Long id, User currentUser) {
        if (currentUser.getId().equals(id)) {
            throw new ApiException("You cannot block your own admin account!");
        }
        User u = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found: " + id));
        if (u.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Root Super Admin account cannot be blocked!");
        }

        // Security: Standard admin can only block/unblock student accounts
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && u.getRole() != Role.ROLE_STUDENT) {
            throw new ApiException("Access Denied: Standard Administrators can only block/unblock Student accounts. Super Admin clearance is required to suspend administrative staff.");
        }

        u.setEnabled(!u.isEnabled());
        if (u.isEnabled()) {
            u.setLockoutUntil(null);
            u.setFailedLoginAttempts(0);
        } else {
            u.incrementTokenVersion();
        }
        userRepository.save(u);
        final Long toggledId = u.getId();
        final String toggledEmail = u.getEmail();
        final String syncAction = u.isEnabled() ? "unblocked" : "blocked";
        runAfterCommit(() -> {
            evictCachedUser(toggledEmail);
            liveSyncService.broadcast("user", syncAction, toggledId);
            liveSyncService.broadcast("staff", "updated", toggledId);
        });

        String message = u.isEnabled()
                ? "Account for '" + u.getName() + "' has been unblocked successfully."
                : "Account for '" + u.getName() + "' has been blocked from logging in.";

        return Map.of(
                "success", true,
                "id", u.getId(),
                "enabled", u.isEnabled(),
                "message", message
        );
    }

    @org.springframework.cache.annotation.CacheEvict(value = {"courses", "course_details", "admin_analytics", "admin_stats"}, allEntries = true)
    @Transactional
    public void deleteStaff(Long id, User currentUser) {
        if (currentUser.getId().equals(id)) {
            throw new ApiException("You cannot delete your own admin account!");
        }
        User u = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found: " + id));
        if (u.getRole() == Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Root Super Admin account cannot be removed!");
        }

        // Security: Standard admin can only delete student accounts
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && u.getRole() != Role.ROLE_STUDENT) {
            throw new ApiException("Access Denied: Standard Administrators can only delete Student accounts. Super Admin clearance is required to remove administrative staff.");
        }

        Long userId = u.getId();

        // 1. Delete notifications
        notificationRepository.deleteByUserId(userId);

        // 2. Delete unlocked courses
        unlockedCourseRepository.deleteByUserId(userId);

        // 3. Clear pausedBy references and delete user's subscriptions
        subscriptionRepository.clearPausedByUserId(userId);
        subscriptionRepository.deleteByUserId(userId);

        // 4. Delete waiver requests
        waiverRequestRepository.deleteByUserId(userId);

        // 5. Delete payment requests and wallet credit transactions
        paymentRequestRepository.deleteByUserId(userId);
        if (creditTransactionRepository != null) {
            creditTransactionRepository.deleteByUserId(userId);
        }

        // 6. Delete user course reviews & reviews
        userCourseReviewRepository.deleteByUserId(userId);
        reviewRepository.deleteByUserId(userId);

        // 7. Delete contributions
        List<ContributionRequest> userContribs = contributionRequestRepository.findByUserIdOrderByCreatedAtDesc(userId);
        contributionRequestRepository.deleteAll(userContribs);

        // 8. Disassociate resources uploaded by this user so academic materials remain safe
        List<Resource> userResources = resourceRepository.findByUploaderIdOrderByCreatedAtDesc(userId);
        for (Resource r : userResources) {
            r.setUploader(null);
            resourceRepository.save(r);
        }

        // 9. Clean up chat records and AI messages to prevent FK constraint failure
        if (jdbcTemplate != null) {
            try {
                jdbcTemplate.update("UPDATE chat_messages SET sender_id = NULL WHERE sender_id = ?", userId);
                jdbcTemplate.update("DELETE FROM chat_message_likes WHERE user_id = ?", userId);
                jdbcTemplate.update("DELETE FROM ai_exam_chat_messages WHERE user_id = ?", userId);
            } catch (Exception e) {
                log.warn("Secondary chat cleanup during user deletion: {}", e.getMessage());
            }
        }

        String deletedEmail = u.getEmail();
        userRepository.delete(u);
        runAfterCommit(() -> {
            evictCachedUser(deletedEmail);
            liveSyncService.broadcast("user", "deleted", userId);
            liveSyncService.broadcast("staff", "deleted", userId);
        });
    }

    private void evictCourseUnlockCaches() {
        if (cacheManager == null) {
            return;
        }
        for (String name : List.of("courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats")) {
            var cache = cacheManager.getCache(name);
            if (cache != null) {
                cache.clear();
            }
        }
    }

    private void runAfterCommitOrNow(Runnable task) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }

    private Map<String, Object> toUnlockedCourseDto(UnlockedCourse uc, Course course, Teacher teacher) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", uc.getId());
        item.put("courseId", course.getId());
        item.put("courseCode", course.getCode());
        item.put("courseTitle", course.getTitle());
        item.put("department", course.getDepartment());
        item.put("teacherId", teacher != null ? teacher.getId() : null);
        item.put("teacherName", teacher != null ? teacher.getName() : null);
        item.put("teacherInitial", teacher != null ? teacher.getInitial() : null);
        item.put("source", uc.getSource() != null ? uc.getSource().name() : UnlockSource.ADMIN_GIFT.name());
        item.put("unlockedAt", uc.getUnlockedAt());
        item.put("expiresAt", uc.getExpiresAt());
        item.put("isExpired", uc.getExpiresAt() != null && LocalDateTime.now().isAfter(uc.getExpiresAt()));
        return item;
    }

    private record GiftUpsertResult(UnlockedCourse uc, boolean isExtension) {}

    private GiftUpsertResult upsertGiftUnlockedCourse(User student, Course course, Teacher teacher, LocalDateTime expiresAt) {
        Long targetTeacherId = teacher != null ? teacher.getId() : null;
        Optional<UnlockedCourse> existingOpt;
        List<UnlockedCourse> legacyDuplicates = Collections.emptyList();
        try {
            existingOpt = targetTeacherId != null
                    ? unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherId(student.getId(), course.getId(), targetTeacherId)
                    : unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherIsNull(student.getId(), course.getId());
        } catch (IncorrectResultSizeDataAccessException ex) {
            List<UnlockedCourse> matches = unlockedCourseRepository.findAllByUserIdAndCourseId(student.getId(), course.getId())
                    .stream()
                    .filter(existing -> targetTeacherId == null
                            ? existing.getTeacher() == null
                            : (existing.getTeacher() != null && targetTeacherId.equals(existing.getTeacher().getId())))
                    .toList();
            if (!matches.isEmpty()) {
                existingOpt = Optional.of(matches.get(0));
                if (matches.size() > 1) {
                    legacyDuplicates = matches.subList(1, matches.size());
                }
            } else {
                existingOpt = Optional.empty();
            }
        }

        UnlockedCourse uc;
        boolean isExtension = existingOpt.isPresent();
        if (isExtension) {
            uc = existingOpt.get();
            uc.setSource(UnlockSource.ADMIN_GIFT);
            uc.setExpiresAt(expiresAt);
            uc.setUnlockedAt(LocalDateTime.now());
        } else {
            uc = new UnlockedCourse(student, course, teacher, UnlockSource.ADMIN_GIFT, expiresAt);
        }

        if (!legacyDuplicates.isEmpty()) {
            unlockedCourseRepository.deleteAll(legacyDuplicates);
        }
        UnlockedCourse saved = unlockedCourseRepository.save(uc);
        return new GiftUpsertResult(saved != null ? saved : uc, isExtension);
    }

    public Map<String, Object> giftCourseToStudent(Long studentId, GiftCourseRequest req, User currentUser) {
        // Security: Strictly restricted to Super Admin
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Access Denied: Only Super Administrators have authority to gift course access to students.");
        }

        if (req.getCourseCode() == null || req.getCourseCode().trim().isEmpty()) {
            throw new ApiException("Target course code is required.");
        }

        // Fast, tightly-scoped write transaction so DB connection & row locks release BEFORE REQUIRES_NEW notifications/email/SSE
        record GiftWriteResult(
                User student,
                Course course,
                Teacher teacher,
                UnlockedCourse savedUc,
                boolean isExtension
        ) {}

        GiftWriteResult writeResult;
        org.springframework.transaction.support.TransactionCallback<GiftWriteResult> writeAction = status -> {
            User student = userRepository.findById(studentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Student user not found with ID: " + studentId));

            if (student.getRole() != Role.ROLE_STUDENT) {
                throw new ApiException("Course gifts can only be granted to Student accounts.");
            }

            Course course = courseRepository.findByCodeIgnoreCase(req.getCourseCode().trim())
                    .orElseThrow(() -> new ResourceNotFoundException("Course not found with code: " + req.getCourseCode()));

            Teacher teacher = null;
            if (req.getTeacherId() != null && req.getTeacherId() > 0) {
                teacher = teacherRepository.findById(req.getTeacherId())
                        .orElseThrow(() -> new ResourceNotFoundException("Faculty member not found with ID: " + req.getTeacherId()));
            }

            LocalDateTime expiresAt = (req.getValidityMonths() != null && req.getValidityMonths() > 0)
                    ? LocalDateTime.now().plusMonths(req.getValidityMonths())
                    : null;

            GiftUpsertResult upsertResult;
            try {
                upsertResult = upsertGiftUnlockedCourse(student, course, teacher, expiresAt);
            } catch (DataIntegrityViolationException raceEx) {
                // Concurrent retry/double-submit raced on unique constraint: recover idempotently
                GiftUpsertResult recovered = upsertGiftUnlockedCourse(student, course, teacher, expiresAt);
                upsertResult = new GiftUpsertResult(recovered.uc(), true);
            }
            return new GiftWriteResult(student, course, teacher, upsertResult.uc(), upsertResult.isExtension());
        };

        writeResult = transactionTemplate != null
                ? transactionTemplate.execute(writeAction)
                : writeAction.doInTransaction(null);

        if (writeResult == null) {
            throw new ApiException("Failed to persist gifted course access.");
        }

        User student = writeResult.student();
        Course course = writeResult.course();
        Teacher teacher = writeResult.teacher();
        UnlockedCourse savedUc = writeResult.savedUc();
        LocalDateTime expiresAt = savedUc.getExpiresAt();
        boolean isExtension = writeResult.isExtension();

        evictCourseUnlockCaches();

        String teacherLabel = teacher != null
                ? teacher.getName() + (teacher.getInitial() != null && !teacher.getInitial().isBlank() ? " [" + teacher.getInitial() + "]" : "")
                : "All Faculty (Full Course)";

        // 1. In-App Bell Notification (now runs AFTER outer write transaction committed — zero HikariCP REQUIRES_NEW contention)
        boolean bellNotified = false;
        try {
            String validityText = expiresAt == null ? "permanent lifetime access" : "access for " + req.getValidityMonths() + " months";
            String noteText = (req.getNote() != null && !req.getNote().trim().isEmpty())
                    ? " Admin Message: \"" + req.getNote().trim() + "\""
                    : "";
            String scopeTitle = teacher != null ? "Faculty: " + teacherLabel : "All Faculty & Materials Unlocked";
            notificationService.createNotification(
                    student,
                    "Course Gift from Administration! 🎁",
                    "Super Admin has gifted you " + validityText + " to " + course.getCode() + " (" + course.getTitle() + ") — " + scopeTitle + "!" + noteText,
                    "COURSE_GIFT",
                    "/courses/" + course.getCode()
            );
            bellNotified = true;
        } catch (Exception ex) {
            log.warn("Non-fatal bell notification error during course gift for user {}: {}", student.getId(), ex.getMessage());
        }

        // 2. Async Email Notification to student (never blocks response)
        boolean emailQueued = false;
        try {
            if (student.getEmail() != null && !student.getEmail().isBlank()
                    && emailService.isEmailNotificationsEnabled()
                    && emailService.isSmtpConfigured()) {
                emailQueued = true;
            }
            emailService.sendCourseGiftEmail(
                    student,
                    course.getCode(),
                    course.getTitle(),
                    teacherLabel,
                    req.getValidityMonths(),
                    req.getNote()
            );
        } catch (Exception ex) {
            log.warn("Non-fatal email dispatch error during course gift for user {}: {}", student.getId(), ex.getMessage());
        }

        liveSyncService.broadcast("course_unlock", "gifted", student.getId());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", course.getCode() + " (" + teacherLabel + ") successfully gifted to " + student.getName() + "!");
        res.put("courseId", course.getId());
        res.put("courseCode", course.getCode());
        res.put("courseTitle", course.getTitle());
        res.put("teacherId", teacher != null ? teacher.getId() : null);
        res.put("teacherName", teacher != null ? teacher.getName() : "All Faculty (Full Course)");
        res.put("teacherInitial", teacher != null ? teacher.getInitial() : null);
        res.put("studentId", student.getId());
        res.put("studentName", student.getName());
        res.put("studentEmail", student.getEmail());
        res.put("expiresAt", expiresAt);
        res.put("isExtension", isExtension);
        res.put("bellNotified", bellNotified);
        res.put("emailQueued", emailQueued);
        res.put("unlockedCourse", toUnlockedCourseDto(savedUc, course, teacher));
        return res;
    }

    public List<Map<String, Object>> getStudentUnlockedCourses(Long studentId, User currentUser) {
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN && currentUser.getRole() != Role.ROLE_ADMIN) {
            throw new ApiException("Access Denied: Administrative clearance required.");
        }

        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student user not found with ID: " + studentId));

        List<UnlockedCourse> list = unlockedCourseRepository.findByUserId(student.getId());
        return list.stream().map(uc -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", uc.getId());
            item.put("courseId", uc.getCourse().getId());
            item.put("courseCode", uc.getCourse().getCode());
            item.put("courseTitle", uc.getCourse().getTitle());
            item.put("department", uc.getCourse().getDepartment());
            item.put("teacherId", uc.getTeacher() != null ? uc.getTeacher().getId() : null);
            item.put("teacherName", uc.getTeacher() != null ? uc.getTeacher().getName() : null);
            item.put("teacherInitial", uc.getTeacher() != null ? uc.getTeacher().getInitial() : null);
            item.put("source", uc.getSource().name());
            item.put("unlockedAt", uc.getUnlockedAt());
            item.put("expiresAt", uc.getExpiresAt());
            item.put("isExpired", uc.getExpiresAt() != null && LocalDateTime.now().isAfter(uc.getExpiresAt()));
            return item;
        }).toList();
    }

    private Map<String, Object> buildRevokeResponse(User student, Course course, Teacher teacher, UnlockSource source, String message) {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", message);
        res.put("studentId", student != null ? student.getId() : null);
        res.put("studentName", student != null ? student.getName() : null);
        res.put("studentEmail", student != null ? student.getEmail() : null);
        res.put("courseId", course != null ? course.getId() : null);
        res.put("courseCode", course != null ? course.getCode() : null);
        res.put("courseTitle", course != null ? course.getTitle() : null);
        res.put("teacherId", teacher != null ? teacher.getId() : null);
        res.put("teacherName", teacher != null ? teacher.getName() : null);
        res.put("teacherInitial", teacher != null ? teacher.getInitial() : null);
        res.put("source", source != null ? source.name() : null);
        return res;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats"}, allEntries = true)
    @Transactional
    public Map<String, Object> revokeStudentUnlockedCourse(Long studentId, Long courseId, Long unlockId, Long teacherId, User currentUser) {
        if (currentUser.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Access Denied: Only Super Administrators can revoke unlocked course access.");
        }

        if (unlockId != null) {
            UnlockedCourse uc = unlockedCourseRepository.findById(unlockId)
                    .orElseThrow(() -> new ResourceNotFoundException("Unlock record not found."));
            if (uc.getUser() == null || !uc.getUser().getId().equals(studentId)) {
                throw new ApiException("Unlock record does not belong to the specified student.");
            }
            User student = uc.getUser();
            Course course = uc.getCourse();
            Teacher teacher = uc.getTeacher();
            UnlockSource source = uc.getSource();
            unlockedCourseRepository.delete(uc);
            runAfterCommitOrNow(() -> liveSyncService.broadcast("course_unlock", "revoked", studentId));
            return buildRevokeResponse(student, course, teacher, source, "Access revoked successfully.");
        }

        if (teacherId != null) {
            List<UnlockedCourse> scopedMatches = unlockedCourseRepository.findAllByUserIdAndCourseId(studentId, courseId)
                    .stream()
                    .filter(uc -> uc.getTeacher() != null && teacherId.equals(uc.getTeacher().getId()))
                    .toList();
            if (!scopedMatches.isEmpty()) {
                UnlockedCourse first = scopedMatches.get(0);
                User student = first.getUser();
                Course course = first.getCourse();
                Teacher teacher = first.getTeacher();
                UnlockSource source = first.getSource();
                unlockedCourseRepository.deleteAll(scopedMatches);
                runAfterCommitOrNow(() -> liveSyncService.broadcast("course_unlock", "revoked", studentId));
                return buildRevokeResponse(student, course, teacher, source, "Gifted faculty access revoked successfully.");
            }
            throw new ResourceNotFoundException("Faculty gift record was not found for this student.");
        }

        List<UnlockedCourse> matches = unlockedCourseRepository.findAllByUserIdAndCourseId(studentId, courseId);
        if (!matches.isEmpty()) {
            UnlockedCourse first = matches.get(0);
            User student = first.getUser();
            Course course = first.getCourse();
            Teacher teacher = matches.size() == 1 ? first.getTeacher() : null;
            UnlockSource source = first.getSource();
            unlockedCourseRepository.deleteAll(matches);
            runAfterCommitOrNow(() -> liveSyncService.broadcast("course_unlock", "revoked", studentId));
            return buildRevokeResponse(student, course, teacher, source, "Course access revoked successfully.");
        } else {
            throw new ResourceNotFoundException("Course was not unlocked for this student.");
        }
    }

    @Transactional(readOnly = true)
    public User verifySuperAdminPassword(User currentUser, String rawPassword) {
        if (currentUser == null || currentUser.getId() == null) {
            throw new ApiException("Authentication required.", HttpStatus.UNAUTHORIZED);
        }
        User superAdmin = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Super Admin account not found: " + currentUser.getId()));

        if (superAdmin.getRole() != Role.ROLE_SUPER_ADMIN) {
            throw new ApiException("Access Denied: Only Super Administrators can clear activity logs.", HttpStatus.FORBIDDEN);
        }
        if (rawPassword == null || rawPassword.isBlank()) {
            throw new ApiException("Super Admin password is required to confirm clearing logs.", HttpStatus.BAD_REQUEST);
        }
        if (superAdmin.getPassword() == null || superAdmin.getPassword().isBlank()) {
            throw new ApiException("No local password is configured on this Super Admin account. Please set a password in Admin Profile Settings first.", HttpStatus.BAD_REQUEST);
        }
        if (!passwordEncoder.matches(rawPassword, superAdmin.getPassword())) {
            throw new ApiException("Incorrect Super Admin password! Logs were not cleared.", HttpStatus.UNAUTHORIZED);
        }
        return superAdmin;
    }

    public Map<String, Object> getAdminProfile(User currentUser) {
        User u = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + currentUser.getId()));
        Map<String, Object> map = new java.util.HashMap<>();
        map.put("id", u.getId());
        map.put("name", u.getName());
        map.put("email", u.getEmail());
        map.put("phone", u.getPhone() != null ? u.getPhone() : "");
        map.put("address", u.getAddress() != null ? u.getAddress() : "");
        map.put("studentId", u.getStudentId() != null ? u.getStudentId() : "");
        map.put("role", u.getRole().name());
        map.put("avatarUrl", u.getAvatarUrl() != null ? u.getAvatarUrl() : "");
        map.put("createdAt", u.getCreatedAt() != null ? u.getCreatedAt().toString() : "");
        map.put("enabled", u.isEnabled());
        return map;
    }

    @Transactional
    public Map<String, Object> updateAdminProfile(User currentUser, String name, String phone, String address, String avatarUrl) {
        User u = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + currentUser.getId()));

        if (name != null && !name.trim().isEmpty()) {
            u.setName(name.trim());
        }

        if (phone != null) {
            String trimmedPhone = phone.trim();
            if (trimmedPhone.isEmpty()) {
                u.setPhone(null);
            } else {
                String cleanPhone = UserValidationHelper.validateAndNormalizePhone(trimmedPhone);
                UserValidationHelper.assertUniquePhone(cleanPhone, u.getId(), userRepository);
                u.setPhone(cleanPhone);
            }
        }

        if (address != null) {
            u.setAddress(address.trim().isEmpty() ? null : address.trim());
        }

        if (avatarUrl != null) {
            String trimmed = avatarUrl.trim();
            if (trimmed.isEmpty() || trimmed.equalsIgnoreCase("null") || trimmed.equalsIgnoreCase("remove")) {
                if (u.getAvatarUrl() != null && u.getAvatarUrl().startsWith("/uploads/avatars/")) {
                    try {
                        java.nio.file.Path oldFilePath = com.notelagbe.security.UrlSecurityValidator.resolveSafeLocalPath(
                                java.nio.file.Paths.get("uploads", "avatars"), u.getAvatarUrl(), "/uploads/avatars/");
                        java.nio.file.Files.deleteIfExists(oldFilePath);
                    } catch (Exception ignored) {}
                }
                u.setAvatarUrl(null);
            } else {
                if (!trimmed.startsWith("/uploads/avatars/")) {
                    com.notelagbe.security.UrlSecurityValidator.validatePublicHttpUrl(trimmed);
                }
                u.setAvatarUrl(trimmed);
            }
        }

        // Email cannot be modified - registration email is fixed
        u = userRepository.save(u);
        evictCachedUser(u.getEmail());
        Map<String, Object> map = new java.util.HashMap<>();
        map.put("success", true);
        map.put("message", "Admin profile updated successfully");
        map.put("id", u.getId());
        map.put("name", u.getName());
        map.put("email", u.getEmail());
        map.put("phone", u.getPhone() != null ? u.getPhone() : "");
        map.put("address", u.getAddress() != null ? u.getAddress() : "");
        map.put("avatarUrl", u.getAvatarUrl() != null ? u.getAvatarUrl() : "");
        map.put("role", u.getRole().name());
        return map;
    }

    @Transactional
    public Map<String, Object> changeAdminPassword(User currentUser, String currentPassword, String newPassword) {
        User u = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + currentUser.getId()));

        if (currentPassword == null || currentPassword.isEmpty()) {
            throw new ApiException("Current password is required.");
        }
        if (!passwordEncoder.matches(currentPassword, u.getPassword())) {
            throw new ApiException("Incorrect current password! Please verify your existing password.");
        }
        if (newPassword == null || newPassword.trim().length() < 6) {
            throw new ApiException("New password must be at least 6 characters long.");
        }
        if (newPassword.trim().length() > 64) {
            throw new ApiException("New password cannot exceed 64 characters.");
        }

        u.setPassword(passwordEncoder.encode(newPassword.trim()));
        u.incrementTokenVersion();
        u = userRepository.save(u);
        evictCachedUser(u.getEmail());

        String freshToken = tokenProvider != null ? tokenProvider.generateTokenFromUser(u) : "";
        return Map.of(
                "success", true,
                "token", freshToken,
                "message", "Your password has been changed successfully!"
        );
    }

    public AdminAnalyticsDto getAnalyticsData() {
        AdminAnalyticsDto dto = new AdminAnalyticsDto();

        // 1. Payment status aggregates (avoids full-table entity hydration)
        long approvedPaymentsCount = 0L;
        long pendingPaymentsCount = 0L;
        long rejectedPaymentsCount = 0L;
        long totalPaymentsCount = 0L;
        double totalRev = 0.0;

        List<Object[]> paymentStatusRows = paymentRequestRepository.countAndSumGroupedByStatus();
        if (paymentStatusRows != null) {
            for (Object[] row : paymentStatusRows) {
                if (row == null || row.length < 3 || !(row[0] instanceof PaymentStatus status)) {
                    continue;
                }
                long cnt = row[1] instanceof Number n ? n.longValue() : 0L;
                double amt = row[2] instanceof Number n ? n.doubleValue() : 0.0;
                totalPaymentsCount += cnt;
                if (status == PaymentStatus.APPROVED) {
                    approvedPaymentsCount = cnt;
                    totalRev = amt;
                } else if (status == PaymentStatus.PENDING) {
                    pendingPaymentsCount = cnt;
                } else if (status == PaymentStatus.REJECTED) {
                    rejectedPaymentsCount = cnt;
                }
            }
        }

        // Scalar projection for approved payment KPIs & charts (amount, paymentMethod, planType, createdAt)
        List<Object[]> approvedPaymentRows = paymentRequestRepository.findAnalyticsRowsByStatus(PaymentStatus.APPROVED);
        if (approvedPaymentRows == null) {
            approvedPaymentRows = List.of();
        }

        LocalDate today = LocalDate.now();
        LocalDateTime startOfToday = today.atStartOfDay();
        LocalDateTime startOfMonth = today.withDayOfMonth(1).atStartOfDay();
        YearMonth currentYm = YearMonth.now();
        LocalDate earliestDay30 = today.minusDays(29);
        YearMonth earliestMonth6 = currentYm.minusMonths(5);

        double todayRev = 0.0;
        double monthlyRev = 0.0;
        Map<PaymentMethod, Long> methodCountEnum = new LinkedHashMap<>();
        Map<PaymentMethod, Double> methodRevEnum = new LinkedHashMap<>();
        for (PaymentMethod pm : PaymentMethod.values()) {
            methodCountEnum.put(pm, 0L);
            methodRevEnum.put(pm, 0.0);
        }
        Map<PlanType, Long> planCountEnum = new LinkedHashMap<>();
        for (PlanType pt : PlanType.values()) {
            planCountEnum.put(pt, 0L);
        }

        Map<LocalDate, Double> dailyRevSum = new HashMap<>();
        Map<LocalDate, Long> dailyRevCount = new HashMap<>();
        Map<YearMonth, Double> monthlyRevSum = new HashMap<>();
        Map<YearMonth, Long> monthlyRevCount = new HashMap<>();

        for (Object[] row : approvedPaymentRows) {
            if (row == null || row.length < 4) {
                continue;
            }
            double amount = row[0] instanceof Number n ? n.doubleValue() : 0.0;
            PaymentMethod pm = row[1] instanceof PaymentMethod method ? method : null;
            PlanType pt = row[2] instanceof PlanType plan ? plan : null;
            LocalDateTime createdAt = row[3] instanceof LocalDateTime dt ? dt : null;

            if (pm != null) {
                methodCountEnum.merge(pm, 1L, Long::sum);
                methodRevEnum.merge(pm, amount, Double::sum);
            }
            if (pt != null) {
                planCountEnum.merge(pt, 1L, Long::sum);
            }
            if (createdAt != null) {
                if (createdAt.isAfter(startOfToday)) {
                    todayRev += amount;
                }
                if (createdAt.isAfter(startOfMonth)) {
                    monthlyRev += amount;
                }
                LocalDate createdDate = createdAt.toLocalDate();
                if (!createdDate.isBefore(earliestDay30) && !createdDate.isAfter(today)) {
                    dailyRevSum.merge(createdDate, amount, Double::sum);
                    dailyRevCount.merge(createdDate, 1L, Long::sum);
                }
                YearMonth createdYm = YearMonth.from(createdDate);
                if (!createdYm.isBefore(earliestMonth6) && !createdYm.isAfter(currentYm)) {
                    monthlyRevSum.merge(createdYm, amount, Double::sum);
                    monthlyRevCount.merge(createdYm, 1L, Long::sum);
                }
            }
        }

        // 2. Financial KPIs
        dto.setTotalRevenue(totalRev);
        dto.setTodayRevenue(todayRev);
        dto.setMonthlyRevenue(monthlyRev);
        dto.setTotalPayments(totalPaymentsCount);
        dto.setApprovedPaymentsCount(approvedPaymentsCount);
        dto.setPendingPaymentsCount(pendingPaymentsCount);
        dto.setRejectedPaymentsCount(rejectedPaymentsCount);

        double approvalRate = totalPaymentsCount == 0
                ? 100.0
                : ((double) approvedPaymentsCount / totalPaymentsCount) * 100.0;
        dto.setPaymentApprovalRate(Math.round(approvalRate * 10.0) / 10.0);

        // 3. User Governance KPIs (role counts via SQL GROUP BY + enabled count)
        long studentsCount = 0L;
        long adminsCount = 0L;
        long managersCount = 0L;
        long superAdminsCount = 0L;
        long totalUsersCount = 0L;

        List<Object[]> roleRows = userRepository.countUsersGroupedByRole();
        if (roleRows != null) {
            for (Object[] row : roleRows) {
                if (row == null || row.length < 2 || !(row[0] instanceof Role role)) {
                    continue;
                }
                long cnt = row[1] instanceof Number n ? n.longValue() : 0L;
                totalUsersCount += cnt;
                switch (role) {
                    case ROLE_STUDENT -> studentsCount = cnt;
                    case ROLE_ADMIN -> adminsCount = cnt;
                    case ROLE_MANAGER -> managersCount = cnt;
                    case ROLE_SUPER_ADMIN -> superAdminsCount = cnt;
                }
            }
        }

        dto.setTotalUsers(totalUsersCount);
        dto.setTotalStudents(studentsCount);
        dto.setTotalAdmins(adminsCount);
        dto.setTotalManagers(managersCount);
        dto.setTotalSuperAdmins(superAdminsCount);
        dto.setActiveUsersCount(userRepository.countByEnabledTrue());

        long activeSubs = subscriptionRepository.countByActiveTrue();
        dto.setActiveSubscribersCount(activeSubs);
        double convRate = studentsCount > 0 ? ((double) activeSubs / studentsCount) * 100.0 : 0.0;
        dto.setSubscriberConversionRate(Math.round(convRate * 10.0) / 10.0);

        // 4. Academic Asset KPIs (via SQL GROUP BY resource type + status)
        long totalResourcesCount = 0L;
        long notesCount = 0L;
        long questionsCount = 0L;
        Map<ResourceType, Long> totalByType = new LinkedHashMap<>();

        List<Object[]> resRows = resourceRepository.countResourcesGroupedByTypeAndStatus();
        if (resRows != null) {
            for (Object[] row : resRows) {
                if (row == null || row.length < 3 || !(row[0] instanceof ResourceType type)) {
                    continue;
                }
                ResourceStatus status = row[1] instanceof ResourceStatus st ? st : null;
                long cnt = row[2] instanceof Number n ? n.longValue() : 0L;
                totalResourcesCount += cnt;
                totalByType.merge(type, cnt, Long::sum);
                if (status == ResourceStatus.APPROVED) {
                    if (type == ResourceType.NOTE
                            || type == ResourceType.DOC_NOTE
                            || type == ResourceType.PROJECT_LINK
                            || type == ResourceType.LAB_HAND_NOTE
                            || type == ResourceType.LAB_REPORT
                            || type == ResourceType.OTHERS
                            || type == ResourceType.SYLLABUS) {
                        notesCount += cnt;
                    } else if (type == ResourceType.QUESTION_COURSE_IN
                            || type == ResourceType.MID_QUESTION
                            || type == ResourceType.FINAL_QUESTION
                            || type == ResourceType.QUIZ_CT
                            || type == ResourceType.LAB_QUIZ
                            || type == ResourceType.LAB_FINAL
                            || type == ResourceType.LAB_MANUAL) {
                        questionsCount += cnt;
                    }
                }
            }
        }

        dto.setTotalResources(totalResourcesCount);
        dto.setTotalCourses(courseRepository.count());
        dto.setTotalTeachers(teacherRepository.count());
        dto.setTotalReviews(reviewRepository.count());
        dto.setTotalNotes(notesCount);
        dto.setTotalQuestions(questionsCount);

        // 5. Waiver Analytics
        dto.setTotalWaivers(waiverRequestRepository.count());
        long approvedWaivers = waiverRequestRepository.countByStatus(PaymentStatus.APPROVED);
        dto.setApprovedWaiversCount(approvedWaivers);
        dto.setTotalWaivedAmount(Math.round(approvedWaivers * PlanType.SEMESTER_1.getPrice()));

        // 6. Payment Methods & Plan Breakdown
        Map<String, Long> methodCount = new LinkedHashMap<>();
        Map<String, Double> methodRev = new LinkedHashMap<>();
        for (PaymentMethod pm : PaymentMethod.values()) {
            methodCount.put(pm.name(), methodCountEnum.getOrDefault(pm, 0L));
            methodRev.put(pm.name(), methodRevEnum.getOrDefault(pm, 0.0));
        }
        dto.setPaymentMethodBreakdown(methodCount);
        dto.setPaymentMethodRevenue(methodRev);

        Map<String, Long> planCount = new LinkedHashMap<>();
        for (PlanType pt : PlanType.values()) {
            planCount.put(pt.name(), planCountEnum.getOrDefault(pt, 0L));
        }
        dto.setPlanBreakdown(planCount);

        // 7. Role Distribution
        Map<String, Long> roleMap = new LinkedHashMap<>();
        roleMap.put("STUDENT", studentsCount);
        roleMap.put("MANAGER", managersCount);
        roleMap.put("ADMIN", adminsCount);
        roleMap.put("SUPER_ADMIN", superAdminsCount);
        dto.setRoleDistribution(roleMap);

        // 8. Resource Type Breakdown
        Map<String, Long> resTypeMap = new LinkedHashMap<>();
        for (ResourceType rt : ResourceType.values()) {
            long c = totalByType.getOrDefault(rt, 0L);
            if (c > 0) resTypeMap.put(rt.name(), c);
        }
        dto.setResourceTypeBreakdown(resTypeMap);

        // 9. Revenue Trend (Last 30 Days)
        DateTimeFormatter dayFmt = DateTimeFormatter.ofPattern("MMM dd");
        List<AdminAnalyticsDto.TimePointData> rev30 = new ArrayList<>();
        for (int i = 29; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            rev30.add(new AdminAnalyticsDto.TimePointData(
                    d.format(dayFmt),
                    d.toString(),
                    dailyRevSum.getOrDefault(d, 0.0),
                    dailyRevCount.getOrDefault(d, 0L)
            ));
        }
        dto.setRevenueTrend30Days(rev30);

        // 10. Revenue Trend (Last 6 Months)
        DateTimeFormatter monthFmt = DateTimeFormatter.ofPattern("MMM yyyy");
        List<AdminAnalyticsDto.TimePointData> rev6m = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = currentYm.minusMonths(i);
            rev6m.add(new AdminAnalyticsDto.TimePointData(
                    ym.format(monthFmt),
                    ym.toString(),
                    monthlyRevSum.getOrDefault(ym, 0.0),
                    monthlyRevCount.getOrDefault(ym, 0L)
            ));
        }
        dto.setRevenueTrend6Months(rev6m);

        // 11 & 12. User Growth Trends (timestamps within lookback window only)
        LocalDateTime earliestUserDateTime = earliestMonth6.atDay(1).atStartOfDay();
        if (earliestDay30.atStartOfDay().isBefore(earliestUserDateTime)) {
            earliestUserDateTime = earliestDay30.atStartOfDay();
        }
        List<LocalDateTime> userTimestamps = userRepository.findCreatedAtSince(earliestUserDateTime);
        Map<LocalDate, Long> dailyUserCount = new HashMap<>();
        Map<YearMonth, Long> monthlyUserCount = new HashMap<>();
        if (userTimestamps != null) {
            for (LocalDateTime ts : userTimestamps) {
                if (ts == null) continue;
                LocalDate d = ts.toLocalDate();
                if (!d.isBefore(earliestDay30) && !d.isAfter(today)) {
                    dailyUserCount.merge(d, 1L, Long::sum);
                }
                YearMonth ym = YearMonth.from(d);
                if (!ym.isBefore(earliestMonth6) && !ym.isAfter(currentYm)) {
                    monthlyUserCount.merge(ym, 1L, Long::sum);
                }
            }
        }

        List<AdminAnalyticsDto.TimePointData> user30 = new ArrayList<>();
        for (int i = 29; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            long newUsers = dailyUserCount.getOrDefault(d, 0L);
            user30.add(new AdminAnalyticsDto.TimePointData(d.format(dayFmt), d.toString(), (double) newUsers, newUsers));
        }
        dto.setUserGrowthTrend30Days(user30);

        List<AdminAnalyticsDto.TimePointData> user6m = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = currentYm.minusMonths(i);
            long mUsers = monthlyUserCount.getOrDefault(ym, 0L);
            user6m.add(new AdminAnalyticsDto.TimePointData(ym.format(monthFmt), ym.toString(), (double) mUsers, mUsers));
        }
        dto.setUserGrowthTrend6Months(user6m);

        // 13. Real HTTP Telemetry, 24h Hourly & 30d Daily Traffic, HTTP Statuses, Endpoint Latency & 30d SLA
        ZoneId dhakaZone = ZoneId.of("Asia/Dhaka");
        LocalDateTime cutoff30dUtc = LocalDateTime.now(ZoneOffset.UTC).minusDays(30);
        List<Object[]> trafficSamples30d = activityLogRepository != null
                ? activityLogRepository.findTrafficSamplesSince(cutoff30dUtc)
                : List.of();

        if (platformTelemetryService != null) {
            platformTelemetryService.populateTelemetry(dto, trafficSamples30d);
        } else {
            // Standalone unit-test fallback without Spring wiring
            dto.setHourlyTraffic24h(List.of());
            dto.setDailyTraffic30d(List.of());
            dto.setEndpointMetrics(List.of());
            dto.setSlaUptimePct30d(100.0);
        }

        // 14. Recent Transactions (Top 10 directly from DB) — convert timestamps explicitly to Asia/Dhaka (UTC+6)
        DateTimeFormatter txFmt = DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm a", Locale.ENGLISH);
        List<PaymentRequest> top10Payments = paymentRequestRepository.findTop10ByOrderByCreatedAtDesc();
        List<AdminAnalyticsDto.RecentTransactionDto> recentTx = (top10Payments != null ? top10Payments : List.<PaymentRequest>of()).stream()
                .map(p -> new AdminAnalyticsDto.RecentTransactionDto(
                        p.getId(),
                        p.getUser() != null ? p.getUser().getName() : "Unknown User",
                        p.getUser() != null ? p.getUser().getEmail() : "N/A",
                        p.getPlanType() != null ? p.getPlanType().name() : "N/A",
                        p.getPaymentMethod() != null ? p.getPaymentMethod().name() : "N/A",
                        p.getAmount(),
                        p.getStatus() != null ? p.getStatus().name() : "PENDING",
                        p.getTransactionId() != null ? p.getTransactionId() : "N/A",
                        p.getCreatedAt() != null
                                ? p.getCreatedAt().atZone(ZoneId.systemDefault()).withZoneSameInstant(dhakaZone).format(txFmt)
                                : ""
                ))
                .toList();
        dto.setRecentTransactions(recentTx);

        return dto;
    }
}
