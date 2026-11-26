package com.notelagbe.service;

import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.CreditTransactionRepository;
import com.notelagbe.repository.UnlockedCourseRepository;
import com.notelagbe.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CreditWalletService {

    private static final Logger log = LoggerFactory.getLogger(CreditWalletService.class);
    public static final int COURSE_UNLOCK_CREDIT_COST = 10;
    public static final int CONTRIBUTION_CREDIT_REWARD = 10;
    public static final int DEFAULT_CREDIT_VALIDITY_MONTHS = 6;

    private final Map<Long, Object> inJvmUserLocks = new ConcurrentHashMap<>();
    private final CreditTransactionRepository creditRepo;
    private final UnlockedCourseRepository unlockedCourseRepo;

    @Autowired(required = false)
    private UserRepository userRepository;

    public CreditWalletService(CreditTransactionRepository creditRepo, UnlockedCourseRepository unlockedCourseRepo) {
        this.creditRepo = creditRepo;
        this.unlockedCourseRepo = unlockedCourseRepo;
    }

    @Transactional(readOnly = true)
    public int getActiveBalance(Long userId) {
        if (userId == null) return 0;
        Integer bal = creditRepo.calculateActiveBalance(userId, LocalDateTime.now());
        return bal != null ? bal : 0;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getWalletOverview(User user) {
        if (user == null) {
            throw new ApiException("User not authenticated", HttpStatus.UNAUTHORIZED);
        }

        LocalDateTime now = LocalDateTime.now();
        int balance = getActiveBalance(user.getId());
        int unlockableCourses = balance / COURSE_UNLOCK_CREDIT_COST;

        List<CreditTransaction> history = creditRepo.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<CreditTransaction> activeBatches = creditRepo.findActiveEarningBatches(user.getId(), now);

        LocalDateTime nextExpiringAt = null;
        int nextExpiringAmount = 0;
        if (!activeBatches.isEmpty()) {
            CreditTransaction earliest = activeBatches.get(0);
            nextExpiringAt = earliest.getExpiresAt();
            nextExpiringAmount = earliest.getRemainingAmount();
        }

        Map<String, Object> res = new HashMap<>();
        res.put("balance", balance);
        res.put("unlockableCourses", unlockableCourses);
        long coursesUnlockedWithCredits = history != null
                ? history.stream().filter(tx -> tx.getType() == CreditTransactionType.COURSE_UNLOCK).count()
                : 0L;
        res.put("coursesUnlockedWithCredits", coursesUnlockedWithCredits);
        int totalEarnedCredits = history != null
                ? history.stream().filter(tx -> tx.getAmount() > 0).mapToInt(CreditTransaction::getAmount).sum()
                : 0;
        res.put("totalEarnedCredits", totalEarnedCredits);
        res.put("nextExpiringAt", nextExpiringAt);
        res.put("nextExpiringAmount", nextExpiringAmount);
        res.put("history", history);
        return res;
    }

    @Transactional
    public CreditTransaction awardContributionCredits(User user, Long contributionId, String courseCode) {
        if (user == null) {
            throw new ApiException("Invalid user for credit award", HttpStatus.BAD_REQUEST);
        }

        String description = String.format(Locale.US, "Earned from %s academic contribution (Approved)", courseCode != null ? courseCode : "study material");
        LocalDateTime expiresAt = LocalDateTime.now().plusMonths(DEFAULT_CREDIT_VALIDITY_MONTHS);

        CreditTransaction tx = new CreditTransaction(
                user,
                CONTRIBUTION_CREDIT_REWARD,
                CONTRIBUTION_CREDIT_REWARD,
                CreditTransactionType.CONTRIBUTION_EARNED,
                description,
                contributionId,
                expiresAt
        );

        CreditTransaction saved = creditRepo.save(tx);
        log.info("Awarded {} credits to user {} (expiresAt: {}) for contribution {}",
                CONTRIBUTION_CREDIT_REWARD, user.getEmail(), expiresAt, contributionId);
        return saved;
    }

    @Transactional
    @CacheEvict(value = {"courses", "course_details", "course_resources", "teacher_resources"}, allEntries = true)
    public Map<String, Object> unlockCourseWithCredits(User user, Course course, Teacher teacher) {
        if (user == null) {
            throw new ApiException("User not authenticated", HttpStatus.UNAUTHORIZED);
        }
        if (course == null) {
            throw new ApiException("Target course is required", HttpStatus.BAD_REQUEST);
        }

        // Acquire DB row-level pessimistic write lock inside @Transactional to prevent concurrent double-spend race conditions
        if (userRepository != null && user.getId() != null) {
            userRepository.findByIdForUpdate(user.getId());
        }

        // In-JVM lock fallback without pooling user strings in StringTable
        if (inJvmUserLocks.size() > 5000) {
            inJvmUserLocks.clear();
        }
        Object userLock = inJvmUserLocks.computeIfAbsent(user.getId(), k -> new Object());
        synchronized (userLock) {
            LocalDateTime now = LocalDateTime.now();
            int activeBalance = getActiveBalance(user.getId());
            if (activeBalance < COURSE_UNLOCK_CREDIT_COST) {
                throw new ApiException(
                        String.format(Locale.US, "Insufficient credits. You have %d credits, but %d credits are required to unlock a course.",
                                activeBalance, COURSE_UNLOCK_CREDIT_COST),
                        HttpStatus.BAD_REQUEST
                );
            }

            // 1. Deduct 10 credits using FIFO (First-In, First-Out on batches expiring soonest)
            List<CreditTransaction> activeBatches = creditRepo.findActiveEarningBatches(user.getId(), now);
            int needed = COURSE_UNLOCK_CREDIT_COST;

            for (CreditTransaction batch : activeBatches) {
                if (needed <= 0) break;
                int availableInBatch = batch.getRemainingAmount();
                if (availableInBatch <= 0) continue;
                if (availableInBatch <= needed) {
                    needed -= availableInBatch;
                    batch.setRemainingAmount(0);
                } else {
                    batch.setRemainingAmount(availableInBatch - needed);
                    needed = 0;
                }
                creditRepo.save(batch);
            }

            if (needed > 0) {
                throw new ApiException("Insufficient active unspent credits available in your wallet.", HttpStatus.BAD_REQUEST);
            }

            // 2. Record the debit transaction
            String desc = String.format(Locale.US, "Unlocked %s (%s) for 6 Months",
                    course.getCode(),
                    teacher != null ? teacher.getName() : "All Faculty");

            CreditTransaction debitTx = new CreditTransaction(
                    user,
                    -COURSE_UNLOCK_CREDIT_COST,
                    0,
                    CreditTransactionType.COURSE_UNLOCK,
                    desc,
                    course.getId(),
                    null
            );
            creditRepo.save(debitTx);

            // 3. Unlock the course for 6 months (180 days / Full Semester)
            LocalDateTime effectiveExpiresAt = LocalDateTime.now().plusMonths(DEFAULT_CREDIT_VALIDITY_MONTHS);

            if (teacher != null) {
                Optional<UnlockedCourse> existing = unlockedCourseRepo.findByUserIdAndCourseIdAndTeacherId(user.getId(), course.getId(), teacher.getId());
                if (existing.isPresent()) {
                    UnlockedCourse uc = existing.get();
                    LocalDateTime base = (uc.getExpiresAt() != null && uc.getExpiresAt().isAfter(now)) ? uc.getExpiresAt() : now;
                    effectiveExpiresAt = base.plusMonths(DEFAULT_CREDIT_VALIDITY_MONTHS);
                    uc.setExpiresAt(effectiveExpiresAt);
                    uc.setSource(UnlockSource.CONTRIBUTION_REWARD);
                    unlockedCourseRepo.save(uc);
                } else {
                    unlockedCourseRepo.save(new UnlockedCourse(user, course, teacher, UnlockSource.CONTRIBUTION_REWARD, effectiveExpiresAt));
                }
            } else {
                Optional<UnlockedCourse> existing = unlockedCourseRepo.findByUserIdAndCourseIdAndTeacherIsNull(user.getId(), course.getId());
                if (existing.isPresent()) {
                    UnlockedCourse uc = existing.get();
                    LocalDateTime base = (uc.getExpiresAt() != null && uc.getExpiresAt().isAfter(now)) ? uc.getExpiresAt() : now;
                    effectiveExpiresAt = base.plusMonths(DEFAULT_CREDIT_VALIDITY_MONTHS);
                    uc.setExpiresAt(effectiveExpiresAt);
                    uc.setSource(UnlockSource.CONTRIBUTION_REWARD);
                    unlockedCourseRepo.save(uc);
                } else {
                    unlockedCourseRepo.save(new UnlockedCourse(user, course, UnlockSource.CONTRIBUTION_REWARD, effectiveExpiresAt));
                }
            }

            int remainingBalance = getActiveBalance(user.getId());
            log.info("User {} unlocked course {} with credits. Remaining balance: {}", user.getEmail(), course.getCode(), remainingBalance);

            Map<String, Object> result = new HashMap<>();
            result.put("success", true);
            result.put("courseCode", course.getCode());
            result.put("expiresAt", effectiveExpiresAt);
            result.put("remainingBalance", remainingBalance);
            if (teacher != null) {
                result.put("teacherId", teacher.getId());
                result.put("teacherName", teacher.getName());
                result.put("teacherInitial", teacher.getInitial());
                result.put("message", "All materials by " + (teacher.getInitial() != null ? teacher.getInitial() : teacher.getName()) + " unlocked for 6 months!");
            } else {
                result.put("message", "Course successfully unlocked for 6 months!");
            }
            return result;
        }
    }

    /**
     * Nightly scheduled background cleanup for expired credits.
     */
    @Scheduled(cron = "0 0 2 * * *")
    @Transactional
    public void expireStaleCredits() {
        LocalDateTime now = LocalDateTime.now();
        List<CreditTransaction> expiredList = creditRepo.findExpiredBatches(now);
        if (expiredList.isEmpty()) return;

        for (CreditTransaction batch : expiredList) {
            User u = batch.getUser();
            if (userRepository != null && u != null && u.getId() != null) {
                userRepository.findByIdForUpdate(u.getId());
            }
            int unspent = batch.getRemainingAmount();
            if (unspent > 0) {
                batch.setRemainingAmount(0);
                creditRepo.save(batch);

                CreditTransaction expiredTx = new CreditTransaction(
                        u,
                        -unspent,
                        0,
                        CreditTransactionType.EXPIRED,
                        String.format(Locale.US, "Expired %d unused credits after %d months", unspent, DEFAULT_CREDIT_VALIDITY_MONTHS),
                        batch.getId(),
                        null
                );
                creditRepo.save(expiredTx);
                log.info("Expired {} unused credits for user {}", unspent, u != null ? u.getEmail() : "unknown");
            }
        }
    }
}
