package com.notelagbe.service;

import org.springframework.cache.annotation.CacheEvict;

import com.notelagbe.dto.WaiverSubmitRequest;
import com.notelagbe.entity.PaymentStatus;
import com.notelagbe.entity.PlanType;
import com.notelagbe.entity.Subscription;
import com.notelagbe.entity.User;
import com.notelagbe.entity.WaiverRequest;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.SubscriptionRepository;
import com.notelagbe.repository.WaiverRequestRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WaiverService {

    private static final Logger log = LoggerFactory.getLogger(WaiverService.class);

    private final WaiverRequestRepository waiverRequestRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final NotificationService notificationService;
    private final EmailService emailService;
    private final LiveSyncService liveSyncService;
    private final InputSanitizationService inputSanitizationService;

    @Autowired(required = false)
    private com.notelagbe.repository.UserRepository userRepository;

    @Autowired(required = false)
    private org.springframework.transaction.support.TransactionTemplate transactionTemplate;

    @Autowired(required = false)
    private org.springframework.cache.CacheManager cacheManager;

    private <T> T executeInTransaction(java.util.function.Supplier<T> action) {
        if (transactionTemplate != null) {
            return transactionTemplate.execute(status -> action.get());
        }
        return action.get();
    }

    private void evictWaiverCaches() {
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

    public WaiverService(WaiverRequestRepository waiverRequestRepository,
                         SubscriptionRepository subscriptionRepository,
                         NotificationService notificationService,
                         @Autowired(required = false) EmailService emailService,
                         LiveSyncService liveSyncService,
                         InputSanitizationService inputSanitizationService) {
        this.waiverRequestRepository = waiverRequestRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.notificationService = notificationService;
        this.emailService = emailService;
        this.liveSyncService = liveSyncService;
        this.inputSanitizationService = inputSanitizationService;
    }

    public WaiverRequest submitWaiver(WaiverSubmitRequest request, User user) {
        if (user == null) {
            throw new ApiException("Authentication required to submit a waiver request.", org.springframework.http.HttpStatus.UNAUTHORIZED);
        }
        final String cleanStudentId = inputSanitizationService.sanitizeAndValidateStudentId(request.getStudentId());
        final String cleanReason = inputSanitizationService.sanitizeAndValidateWaiverReason(request.getReason());
        final String cleanCardUrl = inputSanitizationService.sanitizePlainText(request.getIdCardUrl());

        WaiverRequest saved = executeInTransaction(() -> {
            if (userRepository != null && user.getId() != null) {
                userRepository.findByIdForUpdate(user.getId());
            }
            if (waiverRequestRepository.existsByUserIdAndStatus(user.getId(), PaymentStatus.PENDING)) {
                throw new ApiException("You already have an active waiver request currently pending review. Please wait for administrator verification.", org.springframework.http.HttpStatus.CONFLICT);
            }

            WaiverRequest wr = new WaiverRequest();
            wr.setUser(user);
            wr.setStudentId(cleanStudentId);
            wr.setCgpa(request.getCgpa() != null ? request.getCgpa() : 0.0);
            wr.setReason(cleanReason);
            wr.setIdCardUrl(cleanCardUrl);
            wr.setStatus(PaymentStatus.PENDING);
            wr.setGrantedCoursesCount(6);
            return waiverRequestRepository.save(wr);
        });

        evictWaiverCaches();

        // Trigger Async Email Notification strictly AFTER DB commit
        try {
            if (emailService != null) {
                emailService.notifySuperAdminNewWaiverSubmission(user, saved);
            }
        } catch (Exception e) {
            log.warn("Failed to dispatch super admin waiver notification: {}", e.getMessage());
        }

        liveSyncService.broadcast("waiver", "created", saved.getId());
        return saved;
    }

    public List<WaiverRequest> getWaivers(PaymentStatus status) {
        List<WaiverRequest> list = status != null
                ? waiverRequestRepository.findByStatusOrderByCreatedAtDescIdDesc(status)
                : waiverRequestRepository.findAllByOrderByCreatedAtDescIdDesc();
        return enrichWaiverStates(list);
    }

    public List<WaiverRequest> getUserWaivers(Long userId) {
        return enrichWaiverStates(waiverRequestRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    private List<WaiverRequest> enrichWaiverStates(List<WaiverRequest> waivers) {
        if (waivers == null || waivers.isEmpty()) {
            return waivers;
        }
        Set<Long> userIds = waivers.stream()
                .map(WaiverRequest::getUser)
                .filter(Objects::nonNull)
                .map(User::getId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Long, List<Subscription>> subsByUser = userIds.isEmpty()
                ? Map.of()
                : subscriptionRepository.findByUserIdInOrderByStartDateDesc(userIds).stream()
                        .filter(s -> s.getUser() != null && s.getUser().getId() != null)
                        .collect(Collectors.groupingBy(s -> s.getUser().getId()));

        LocalDateTime now = LocalDateTime.now();
        for (WaiverRequest w : waivers) {
            if (w.getStatus() != PaymentStatus.APPROVED) {
                w.setWaiverActive(false);
                w.setGrantExpiresAt(null);
                continue;
            }
            Long uid = w.getUser() != null ? w.getUser().getId() : null;
            List<Subscription> userSubs = uid != null
                    ? subsByUser.getOrDefault(uid, Collections.emptyList())
                    : Collections.emptyList();

            LocalDateTime grantStart = w.getReviewedAt() != null ? w.getReviewedAt() : w.getCreatedAt();
            Subscription matchedSub = findMatchingWaiverSubscription(grantStart, userSubs);
            if (matchedSub != null) {
                w.setGrantExpiresAt(matchedSub.getEndDate());
                w.setWaiverActive(matchedSub.isActive() && !matchedSub.isExpired());
            } else {
                LocalDateTime defaultEnd = grantStart != null ? grantStart.plusMonths(3) : null;
                w.setGrantExpiresAt(defaultEnd);
                w.setWaiverActive(defaultEnd != null && now.isBefore(defaultEnd));
            }
        }
        return waivers;
    }

    private Subscription findMatchingWaiverSubscription(LocalDateTime grantStart, List<Subscription> userSubs) {
        if (userSubs == null || userSubs.isEmpty()) {
            return null;
        }
        List<Subscription> unlinkedSubs = userSubs.stream()
                .filter(s -> s.getPaymentRequest() == null && s.getPlanType() == PlanType.SEMESTER_1)
                .toList();
        if (unlinkedSubs.isEmpty()) {
            return null;
        }
        if (grantStart != null) {
            Subscription closest = null;
            long bestDiffSeconds = Long.MAX_VALUE;
            for (Subscription s : unlinkedSubs) {
                if (s.getStartDate() == null) continue;
                long diffSeconds = Math.abs(ChronoUnit.SECONDS.between(grantStart, s.getStartDate()));
                if (diffSeconds <= 900 && diffSeconds < bestDiffSeconds) {
                    bestDiffSeconds = diffSeconds;
                    closest = s;
                }
            }
            if (closest != null) {
                return closest;
            }
        }
        return unlinkedSubs.size() == 1 ? unlinkedSubs.get(0) : null;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats"}, allEntries = true)
    public WaiverRequest approveWaiver(Long waiverId, int grantedCoursesCount, String notes) {
        final int quota = grantedCoursesCount > 0 ? grantedCoursesCount : 6;
        WaiverRequest wr = executeInTransaction(() -> {
            WaiverRequest target = waiverRequestRepository.findByIdForUpdate(waiverId)
                    .or(() -> waiverRequestRepository.findById(waiverId))
                    .orElseThrow(() -> new ResourceNotFoundException("Waiver request not found: " + waiverId));

            if (target.getStatus() == PaymentStatus.APPROVED) {
                throw new ApiException("Waiver request is already approved!");
            }
            if (target.getStatus() == PaymentStatus.REJECTED) {
                throw new ApiException("A rejected waiver request cannot be approved. Student must submit a new application.");
            }
            if (grantedCoursesCount < 0 || grantedCoursesCount > 200) {
                throw new ApiException("Granted courses quota must be between 1 and 200.");
            }

            target.setStatus(PaymentStatus.APPROVED);
            target.setGrantedCoursesCount(quota);
            target.setAdminNotes(notes != null ? notes : "Approved for ৳99 package (" + quota + " course unlocks quota).");
            target.setReviewedAt(LocalDateTime.now());
            waiverRequestRepository.save(target);

            // Deactivate ALL old active subscriptions if any
            Long userId = target.getUser().getId();
            List<Subscription> activeSubs = subscriptionRepository.findByUserIdAndActiveTrueOrderByStartDateDesc(userId);
            if (activeSubs != null && !activeSubs.isEmpty()) {
                for (Subscription sub : activeSubs) {
                    sub.setActive(false);
                    subscriptionRepository.save(sub);
                }
            } else {
                subscriptionRepository.findFirstByUserIdAndActiveTrueOrderByStartDateDesc(userId)
                        .ifPresent(sub -> {
                            sub.setActive(false);
                            subscriptionRepository.save(sub);
                        });
            }

            // Create ৳99 Package (1-Semester Plan, 3 Months, granted quota)
            Subscription waiverSub = new Subscription();
            waiverSub.setUser(target.getUser());
            waiverSub.setPlanType(PlanType.SEMESTER_1);
            waiverSub.setMaxCoursesAllowed(quota);
            waiverSub.setUsedCoursesCount(0);
            waiverSub.setUnlimited(false);
            waiverSub.setActive(true);
            waiverSub.setStartDate(LocalDateTime.now());
            waiverSub.setEndDate(LocalDateTime.now().plusMonths(3));
            subscriptionRepository.save(waiverSub);
            return target;
        });

        evictWaiverCaches();

        try {
            notificationService.createNotification(
                    wr.getUser(),
                    "Financial Aid / Waiver Approved! 🎉",
                    "Your financial aid / waiver application has been approved by Admin! The ৳99 package (1-Semester Plan) is active on your profile with " + quota + " course unlocks quota for 3 months.",
                    "WAIVER_APPROVED",
                    "/courses"
            );
        } catch (Exception e) {
            log.warn("Failed to create in-app notification for waiver: {}", e.getMessage());
        }

        if (emailService != null) {
            try {
                emailService.sendWaiverApprovalEmail(wr.getUser(), quota);
            } catch (Exception e) {
                log.warn("Failed to send waiver approval email: {}", e.getMessage());
            }
        }

        liveSyncService.broadcast("waiver", "approved", wr.getId());
        liveSyncService.broadcast("subscription", "activated", wr.getUser().getId());

        enrichWaiverStates(List.of(wr));
        return wr;
    }

    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources", "admin_analytics", "admin_stats"}, allEntries = true)
    public WaiverRequest rejectWaiver(Long waiverId, String notes) {
        WaiverRequest saved = executeInTransaction(() -> {
            WaiverRequest wr = waiverRequestRepository.findByIdForUpdate(waiverId)
                    .or(() -> waiverRequestRepository.findById(waiverId))
                    .orElseThrow(() -> new ResourceNotFoundException("Waiver request not found: " + waiverId));

            if (wr.getStatus() == PaymentStatus.APPROVED) {
                throw new ApiException("An already approved waiver cannot be rejected directly.");
            }
            if (wr.getStatus() == PaymentStatus.REJECTED) {
                throw new ApiException("Waiver request is already rejected.");
            }

            wr.setStatus(PaymentStatus.REJECTED);
            wr.setAdminNotes(notes);
            wr.setReviewedAt(LocalDateTime.now());
            return waiverRequestRepository.save(wr);
        });

        evictWaiverCaches();

        try {
            notificationService.createNotification(
                    saved.getUser(),
                    "Financial Aid Application Update",
                    "Your financial aid / waiver request was reviewed: " + (notes != null ? notes : "Application declined by administrator."),
                    "WAIVER_DECLINED",
                    "/pricing"
            );
        } catch (Exception e) {
            log.warn("Failed to create notification for waiver rejection: {}", e.getMessage());
        }

        liveSyncService.broadcast("waiver", "rejected", saved.getId());
        enrichWaiverStates(List.of(saved));
        return saved;
    }

    /**
     * Permanently deletes a completed (expired or declined) Financial Waiver history record (Super Admin only).
     * Blocks deletion of pending or currently active waivers so active student access is never orphaned.
     */
    @Transactional
    public WaiverRequest deleteWaiver(Long waiverId) {
        WaiverRequest target = waiverRequestRepository.findByIdForUpdate(waiverId)
                .or(() -> waiverRequestRepository.findById(waiverId))
                .orElseThrow(() -> new ResourceNotFoundException("Waiver request not found: " + waiverId));

        if (target.getStatus() == PaymentStatus.PENDING) {
            throw new ApiException(
                    "Pending waiver applications cannot be deleted. Accept or decline the request first.",
                    org.springframework.http.HttpStatus.CONFLICT
            );
        }

        enrichWaiverStates(List.of(target));
        if (target.isWaiverActive()) {
            throw new ApiException(
                    "Active financial waiver cannot be deleted while the student's waiver validity is still active.",
                    org.springframework.http.HttpStatus.CONFLICT
            );
        }

        waiverRequestRepository.delete(target);
        evictWaiverCaches();
        liveSyncService.broadcast("waiver", "deleted", waiverId);
        return target;
    }
}
