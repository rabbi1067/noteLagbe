package com.notelagbe.repository;

import com.notelagbe.entity.Subscription;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SubscriptionRepository extends JpaRepository<Subscription, Long> {
    Optional<Subscription> findFirstByUserIdAndActiveTrueOrderByStartDateDesc(Long userId);
    List<Subscription> findByUserIdAndActiveTrueOrderByStartDateDesc(Long userId);

    @EntityGraph(attributePaths = {"user", "pausedBy", "paymentRequest"})
    @Query("SELECT s FROM Subscription s WHERE s.id = :id")
    Optional<Subscription> findByIdForUpdate(@Param("id") Long id);

    @Modifying
    @Query("UPDATE Subscription s SET s.pausedBy = null WHERE s.pausedBy.id = :userId")
    int clearPausedByUserId(@Param("userId") Long userId);

    @Modifying
    @Query("UPDATE Subscription s SET s.paymentRequest = null WHERE s.paymentRequest.id = :paymentRequestId")
    int clearPaymentRequestId(@Param("paymentRequestId") Long paymentRequestId);

    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findAllByOrderByStartDateDesc();
    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findAllByOrderByStartDateDescIdDesc();
    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findByActiveTrueOrderByStartDateDesc();
    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findByActiveTrueOrderByStartDateDescIdDesc();
    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findByUserIdOrderByStartDateDesc(Long userId);
    @EntityGraph(attributePaths = {"user", "paymentRequest"})
    List<Subscription> findByUserIdInOrderByStartDateDesc(java.util.Collection<Long> userIds);
    @EntityGraph(attributePaths = {"user"})
    List<Subscription> findByActiveTrueAndEndDateBefore(LocalDateTime dateTime);
    List<Subscription> findByUserIdAndActiveTrueAndEndDateAfter(Long userId, LocalDateTime dateTime);
    @Query("SELECT COUNT(DISTINCT s.user.id) FROM Subscription s WHERE s.active = true AND (s.endDate IS NULL OR s.endDate >= :now)")
    long countActiveSubscribers(@Param("now") LocalDateTime now);
    long countByActiveTrue();
    void deleteByUserId(Long userId);
}
