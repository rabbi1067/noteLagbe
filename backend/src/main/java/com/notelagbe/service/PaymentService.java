package com.notelagbe.service;

import java.util.Optional;
import java.util.Objects;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.dto.PaymentSubmitRequest;
import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.CourseRepository;
import com.notelagbe.repository.PaymentRequestRepository;
import com.notelagbe.repository.SubscriptionRepository;
import com.notelagbe.repository.UnlockedCourseRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    private final PaymentRequestRepository paymentRequestRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final UnlockedCourseRepository unlockedCourseRepository;
    private final CourseRepository courseRepository;
    private final ObjectMapper objectMapper;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final LiveSyncService liveSyncService;
    private final InputSanitizationService inputSanitizationService;
    private final PricingCampaignService pricingCampaignService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.transaction.support.TransactionTemplate transactionTemplate;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.cache.CacheManager cacheManager;

    private <T> T executeInTransaction(java.util.function.Supplier<T> action) {
        if (transactionTemplate != null) {
            return transactionTemplate.execute(status -> action.get());
        }
        return action.get();
    }

    private void evictPaymentCaches() {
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

    public PaymentService(PaymentRequestRepository paymentRequestRepository,
                          SubscriptionRepository subscriptionRepository,
                          UnlockedCourseRepository unlockedCourseRepository,
                          CourseRepository courseRepository,
                          ObjectMapper objectMapper,
                          NotificationService notificationService,
                          EmailService emailService,
                          LiveSyncService liveSyncService,
                          InputSanitizationService inputSanitizationService,
                          PricingCampaignService pricingCampaignService) {
        this.paymentRequestRepository = paymentRequestRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.unlockedCourseRepository = unlockedCourseRepository;
        this.courseRepository = courseRepository;
        this.objectMapper = objectMapper;
        this.notificationService = notificationService;
        this.emailService = emailService;
        this.liveSyncService = liveSyncService;
        this.inputSanitizationService = inputSanitizationService;
        this.pricingCampaignService = pricingCampaignService;
    }

    public PaymentRequest submitPayment(PaymentSubmitRequest request, User user) {
        // Enforce strict threat shield on payment inputs (Trx ID & BD Phone number)
        final String cleanTrx = inputSanitizationService.sanitizeAndValidateTransactionId(request.getTransactionId());
        final String cleanPhone = inputSanitizationService.sanitizeAndValidatePhoneNumber(request.getSenderPhone());
        final String cleanSlip = inputSanitizationService.sanitizePlainText(request.getSlipUrl());

        PaymentRequest saved = executeInTransaction(() -> {
            // Verify duplicate or existing transaction ID usage inside the transaction
            List<PaymentRequest> existingRequests = paymentRequestRepository.findByTransactionIdOrderByCreatedAtDesc(cleanTrx);
            PaymentRequest existingToReuse = null;
            for (PaymentRequest existing : existingRequests) {
                if (existing.getStatus() == PaymentStatus.APPROVED) {
                    throw new ApiException("This Transaction ID has already been verified and approved.");
                }
                if (existing.getStatus() == PaymentStatus.PENDING) {
                    throw new ApiException("A payment verification request with this Transaction ID is currently pending review.");
                }
                if (existing.getStatus() == PaymentStatus.REJECTED) {
                    if (!existing.getUser().getId().equals(user.getId())) {
                        throw new ApiException("This Transaction ID was previously submitted by another student account.");
                    }
                    if (existingToReuse == null) {
                        existingToReuse = existing;
                    }
                }
            }

            PaymentRequest pr = existingToReuse != null ? existingToReuse : new PaymentRequest();
            pr.setUser(user);
            pr.setPlanType(request.getPlanType());
            pr.setPaymentMethod(request.getPaymentMethod());
            pr.setSenderPhone(cleanPhone);
            pr.setTransactionId(cleanTrx);
            pr.setAmount(pricingCampaignService.calculatePriceFor(request.getPlanType()));
            pr.setSlipUrl(cleanSlip);
            pr.setSelectedCoursesJson(request.getSelectedCoursesJson());
            pr.setStatus(PaymentStatus.PENDING);
            pr.setAdminNotes(null);
            pr.setReviewedAt(null);
            pr.setCreatedAt(LocalDateTime.now());

            try {
                return paymentRequestRepository.saveAndFlush(pr);
            } catch (org.springframework.dao.DataIntegrityViolationException ex) {
                throw new ApiException("A payment verification request with this Transaction ID was just submitted. Please wait for admin review.", org.springframework.http.HttpStatus.CONFLICT);
            }
        });

        evictPaymentCaches();

        // Create in-app notification & async email strictly AFTER DB commit
        try {
            notificationService.createNotification(
                    user,
                    "Payment Under Review: " + saved.getPlanType().getDisplayName() + " ⏳",
                    "Your payment verification request (TrxID: " + cleanTrx + ") has been received. Please wait while an administrator checks and approves your payment.",
                    "PAYMENT_SUBMITTED",
                    "/pricing"
            );
        } catch (Exception ignored) {}

        try {
            emailService.notifySuperAdminNewPaymentSubmission(user, saved);
        } catch (Exception e) {
            log.warn("Failed to dispatch super admin payment notification: {}", e.getMessage());
        }

        liveSyncService.broadcast("payment", "created", saved.getId());
        return saved;
    }

    public List<PaymentRequest> getPayments(PaymentStatus status) {
        if (status != null) {
            return paymentRequestRepository.findByStatusOrderByCreatedAtDescIdDesc(status);
        }
        return paymentRequestRepository.findAllByOrderByCreatedAtDescIdDesc();
    }

    public List<PaymentRequest> getUserPayments(Long userId) {
        return paymentRequestRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<Subscription> getSubscriptions(Boolean activeOnly) {
        List<Subscription> filtered = Boolean.TRUE.equals(activeOnly)
                ? subscriptionRepository.findByActiveTrueOrderByStartDateDescIdDesc().stream()
                        .filter(s -> s.isActive() && !s.isExpired())
                        .toList()
                : subscriptionRepository.findAllByOrderByStartDateDescIdDesc();

        if (filtered.isEmpty()) {
            return filtered;
        }

        java.util.Set<Long> userIds = filtered.stream()
                .map(Subscription::getUser)
                .filter(Objects::nonNull)
                .map(User::getId)
                .filter(Objects::nonNull)
                .collect(java.util.stream.Collectors.toSet());

        Map<Long, List<UnlockedCourse>> unlocksByUser = userIds.isEmpty()
                ? Map.of()
                : unlockedCourseRepository.findByUserIdIn(userIds).stream()
                        .filter(u -> u.getUser() != null && u.getUser().getId() != null)
                        .collect(java.util.stream.Collectors.groupingBy(u -> u.getUser().getId()));

        Map<Long, PaymentRequest> latestApprovedPaymentByUser = new java.util.HashMap<>();
        if (!userIds.isEmpty()) {
            for (PaymentRequest pr : paymentRequestRepository.findByUserIdInAndStatusOrderByCreatedAtDesc(userIds, PaymentStatus.APPROVED)) {
                if (pr.getUser() != null && pr.getUser().getId() != null) {
                    latestApprovedPaymentByUser.putIfAbsent(pr.getUser().getId(), pr);
                }
            }
        }

        LocalDateTime now = LocalDateTime.now();
        for (Subscription s : filtered) {
            if (s.getUser() == null || s.getUser().getId() == null) continue;
            Long userId = s.getUser().getId();

            // Link payment request if missing (e.g. for existing records)
            if (s.getPaymentRequest() == null) {
                PaymentRequest matchedPr = latestApprovedPaymentByUser.get(userId);
                if (matchedPr != null) {
                    s.setPaymentRequest(matchedPr);
                }
            }

            // Enrich with active unlocked course codes and synchronize quota used count
            List<UnlockedCourse> userUnlocks = unlocksByUser.getOrDefault(userId, List.of());
            List<String> validCodes = userUnlocks.stream()
                    .filter(u -> u.getCourse() != null && (u.getExpiresAt() == null || u.getExpiresAt().isAfter(now)))
                    .map(u -> u.getCourse().getCode())
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();
            s.setUnlockedCourseCodes(validCodes);

            int actualQuotaUsed = (int) userUnlocks.stream()
                    .filter(u -> u.getCourse() != null && (u.getExpiresAt() == null || u.getExpiresAt().isAfter(now)))
                    .filter(u -> u.getSource() == UnlockSource.PURCHASED_QUOTA || u.getSource() == UnlockSource.YEAR_UNLIMITED)
                    .map(u -> u.getCourse().getId())
                    .distinct()
                    .count();
            if (actualQuotaUsed > s.getUsedCoursesCount()) {
                s.setUsedCoursesCount(actualQuotaUsed);
            }
        }
        return filtered;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats"}, allEntries = true)
    public Subscription toggleSubscriptionPause(Long subscriptionId, User actor) {
        Subscription saved = executeInTransaction(() -> {
            Subscription sub = subscriptionRepository.findById(subscriptionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Subscription not found: " + subscriptionId));

            boolean newPausedState = !sub.isPaused();
            sub.setPaused(newPausedState);
            if (newPausedState) {
                sub.setPausedAt(LocalDateTime.now());
                sub.setPausedBy(actor);
            } else {
                sub.setPausedAt(null);
                sub.setPausedBy(null);
            }
            return subscriptionRepository.save(sub);
        });

        evictPaymentCaches();

        try {
            if (saved.isPaused()) {
                notificationService.createNotification(
                        saved.getUser(),
                        "Premium Subscription Paused ⏸️",
                        "Your premium subscription has been paused by administrator. You cannot unlock new courses with premium quota while paused. (Note: You can still unlock courses by contributing lecture notes!)",
                        "SUBSCRIPTION_PAUSED",
                        "/courses"
                );
            } else {
                notificationService.createNotification(
                        saved.getUser(),
                        "Premium Subscription Resumed ▶️",
                        "Your premium subscription has been unpaused. Your course unlock quota and premium access have been restored!",
                        "SUBSCRIPTION_RESUMED",
                        "/courses"
                );
            }
        } catch (Exception e) {
            log.warn("Failed to send subscription pause/resume notification: {}", e.getMessage());
        }

        liveSyncService.broadcast("subscription", saved.isPaused() ? "paused" : "resumed", saved.getId());
        return saved;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats"}, allEntries = true)
    public PaymentRequest approvePayment(Long paymentId, String adminNotes) {
        PaymentRequest pr = executeInTransaction(() -> {
            PaymentRequest req = paymentRequestRepository.findByIdForUpdate(paymentId)
                    .or(() -> paymentRequestRepository.findById(paymentId))
                    .orElseThrow(() -> new ResourceNotFoundException("Payment request not found: " + paymentId));

            if (req.getStatus() == PaymentStatus.APPROVED) {
                throw new ApiException("Payment is already approved!");
            }
            if (req.getStatus() == PaymentStatus.REJECTED) {
                throw new ApiException("A rejected payment request cannot be approved. Student must submit a new payment transaction.");
            }

            req.setStatus(PaymentStatus.APPROVED);
            req.setAdminNotes(adminNotes);
            req.setReviewedAt(LocalDateTime.now());
            paymentRequestRepository.save(req);

            // Deactivate ALL old active subscriptions if any
            Long userId = req.getUser().getId();
            List<Subscription> activeSubs = subscriptionRepository.findByUserIdAndActiveTrueOrderByStartDateDesc(userId);
            if (activeSubs != null && !activeSubs.isEmpty()) {
                for (Subscription oldSub : activeSubs) {
                    oldSub.setActive(false);
                    subscriptionRepository.save(oldSub);
                }
            } else {
                subscriptionRepository.findFirstByUserIdAndActiveTrueOrderByStartDateDesc(userId)
                        .ifPresent(oldSub -> {
                            oldSub.setActive(false);
                            subscriptionRepository.save(oldSub);
                        });
            }

            // Create new Subscription for user
            Subscription sub = new Subscription(req.getUser(), req.getPlanType());
            sub.setPaymentRequest(req);
            subscriptionRepository.save(sub);

            // Auto-unlock selected courses if provided (legacy support)
            if (req.getSelectedCoursesJson() != null && !req.getSelectedCoursesJson().trim().isEmpty()) {
                try {
                    List<Map<String, Object>> items = objectMapper.readValue(
                            req.getSelectedCoursesJson(),
                            new TypeReference<List<Map<String, Object>>>() {}
                    );
                    int unlockedCount = 0;
                    for (Map<String, Object> item : items) {
                        if (!sub.isUnlimited() && unlockedCount >= sub.getMaxCoursesAllowed()) {
                            break;
                        }
                        String code = (String) item.get("courseCode");
                        if (code == null) code = (String) item.get("code");
                        if (code != null && !code.trim().isEmpty()) {
                            Optional<Course> courseOpt = courseRepository.findByCodeIgnoreCase(code.trim());
                            if (courseOpt.isPresent()) {
                                Course course = courseOpt.get();
                                if (!unlockedCourseRepository.existsByUserIdAndCourseIdAndTeacherIsNull(userId, course.getId())) {
                                    unlockedCourseRepository.save(new UnlockedCourse(req.getUser(), course, UnlockSource.PURCHASED_QUOTA, sub.getEndDate()));
                                    unlockedCount++;
                                }
                            }
                        }
                    }
                    sub.setUsedCoursesCount(unlockedCount);
                    subscriptionRepository.save(sub);
                } catch (Exception e) {
                    log.warn("Ignored malformed selectedCoursesJson on payment {}: {}", paymentId, e.getMessage());
                }
            }
            return req;
        });

        evictPaymentCaches();

        // Send In-App Notification & Async Email strictly AFTER DB commit
        String planTitle = pr.getPlanType().getDisplayName();
        String quotaMsg = pr.getPlanType().isUnlimited()
                ? "Unlimited access to all courses for 1 Year!"
                : "You can unlock up to " + pr.getPlanType().getCourseQuota() + " courses directly from any course page.";

        try {
            notificationService.createNotification(
                    pr.getUser(),
                    "Payment Approved: " + planTitle + " 🎉",
                    "Your payment (TrxID: " + pr.getTransactionId() + ") was approved by Admin. " + quotaMsg,
                    "PAYMENT_APPROVED",
                    "/courses"
            );
        } catch (Exception e) {
            log.warn("Failed to create payment approval notification: {}", e.getMessage());
        }

        try {
            emailService.sendPaymentApprovalEmail(
                    pr.getUser(),
                    pr.getPlanType(),
                    pr.getAmount(),
                    pr.getTransactionId(),
                    pr.getPlanType().getCourseQuota(),
                    pr.getPlanType().isUnlimited()
            );
        } catch (Exception e) {
            // Fail gracefully without interrupting flow
        }

        liveSyncService.broadcast("payment", "approved", pr.getId());
        liveSyncService.broadcast("subscription", "activated", pr.getUser().getId());

        return pr;
    }

    @CacheEvict(value = {"courses", "course_details", "admin_analytics", "admin_stats"}, allEntries = true)
    public PaymentRequest rejectPayment(Long paymentId, String adminNotes) {
        final String cleanNotes = adminNotes != null && !adminNotes.trim().isEmpty()
                ? adminNotes.trim()
                : "Unable to verify transaction details in official ledger.";

        PaymentRequest saved = executeInTransaction(() -> {
            PaymentRequest pr = paymentRequestRepository.findByIdForUpdate(paymentId)
                    .or(() -> paymentRequestRepository.findById(paymentId))
                    .orElseThrow(() -> new ResourceNotFoundException("Payment request not found: " + paymentId));

            if (pr.getStatus() == PaymentStatus.APPROVED) {
                throw new ApiException("An already approved payment cannot be rejected directly.");
            }
            if (pr.getStatus() == PaymentStatus.REJECTED) {
                throw new ApiException("Payment request is already rejected.");
            }

            pr.setStatus(PaymentStatus.REJECTED);
            pr.setAdminNotes(cleanNotes);
            pr.setReviewedAt(LocalDateTime.now());
            return paymentRequestRepository.save(pr);
        });

        evictPaymentCaches();

        try {
            notificationService.createNotification(
                    saved.getUser(),
                    "Payment Request Declined ⚠️",
                    "Your payment request (TrxID: " + saved.getTransactionId() + ") could not be verified. Note: " + cleanNotes,
                    "PAYMENT_REJECTED",
                    "/pricing"
            );
        } catch (Exception e) {
            log.warn("Failed to create payment rejection notification: {}", e.getMessage());
        }

        try {
            emailService.sendPaymentRejectionEmail(
                    saved.getUser(),
                    saved.getPlanType(),
                    saved.getAmount(),
                    saved.getTransactionId(),
                    saved.getPaymentMethod(),
                    cleanNotes
            );
        } catch (Exception e) {
            log.warn("Failed to dispatch payment rejection email: {}", e.getMessage());
        }

        liveSyncService.broadcast("payment", "rejected", saved.getId());
        return saved;
    }

    /**
     * Permanently deletes a payment request record (Super Admin action).
     * Unlinks any referencing Subscription FK first so approved or rejected payment history can be pruned cleanly.
     */
    @Transactional
    public PaymentRequest deletePaymentRequest(Long paymentId) {
        PaymentRequest payment = paymentRequestRepository.findByIdForUpdate(paymentId)
                .orElseThrow(() -> new ResourceNotFoundException("Payment request not found"));
        subscriptionRepository.clearPaymentRequestId(paymentId);
        paymentRequestRepository.delete(payment);
        evictPaymentCaches();
        liveSyncService.broadcast("payment", "deleted", paymentId);
        return payment;
    }

    /**
     * Permanently deletes a subscription record (Super Admin action).
     * If deleting a currently active subscription, cleans up quota-based course unlocks unless another active subscription covers the student.
     */
    @Transactional
    public Subscription deleteSubscription(Long subscriptionId) {
        Subscription sub = subscriptionRepository.findByIdForUpdate(subscriptionId)
                .orElseThrow(() -> new ResourceNotFoundException("Subscription not found"));
        if (sub.isActive() && !sub.isExpired() && sub.getUser() != null) {
            LocalDateTime now = LocalDateTime.now();
            boolean hasOtherActiveSub = subscriptionRepository
                    .findByUserIdAndActiveTrueAndEndDateAfter(sub.getUser().getId(), now)
                    .stream()
                    .anyMatch(other -> !other.getId().equals(subscriptionId));
            if (!hasOtherActiveSub) {
                unlockedCourseRepository.deleteByUserIdAndSourceIn(
                        sub.getUser().getId(),
                        List.of(UnlockSource.PURCHASED_QUOTA, UnlockSource.YEAR_UNLIMITED)
                );
            }
        }
        subscriptionRepository.delete(sub);
        evictPaymentCaches();
        liveSyncService.broadcast("subscription", "deleted", subscriptionId);
        return sub;
    }
}
