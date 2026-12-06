package com.notelagbe.repository;

import com.notelagbe.entity.PaymentRequest;
import com.notelagbe.entity.PaymentStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PaymentRequestRepository extends JpaRepository<PaymentRequest, Long> {
    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT p FROM PaymentRequest p WHERE p.id = :id")
    Optional<PaymentRequest> findByIdForUpdate(@Param("id") Long id);
    long countByStatus(PaymentStatus status);
    @Query("SELECT COALESCE(SUM(p.amount), 0.0) FROM PaymentRequest p WHERE p.status = :status")
    Double sumAmountByStatus(@Param("status") PaymentStatus status);

    @Query("SELECT p.status, COUNT(p), COALESCE(SUM(p.amount), 0.0) FROM PaymentRequest p GROUP BY p.status")
    List<Object[]> countAndSumGroupedByStatus();

    @Query("SELECT p.amount, p.paymentMethod, p.planType, p.createdAt FROM PaymentRequest p WHERE p.status = :status")
    List<Object[]> findAnalyticsRowsByStatus(@Param("status") PaymentStatus status);

    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findTop10ByOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findAllByOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findAllByOrderByCreatedAtDescIdDesc();
    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findByStatusOrderByCreatedAtDesc(PaymentStatus status);
    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findByStatusOrderByCreatedAtDescIdDesc(PaymentStatus status);
    @EntityGraph(attributePaths = {"user"})
    List<PaymentRequest> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<PaymentRequest> findByUserIdInAndStatusOrderByCreatedAtDesc(Collection<Long> userIds, PaymentStatus status);
    List<PaymentRequest> findByTransactionIdOrderByCreatedAtDesc(String transactionId);
    boolean existsByTransactionId(String transactionId);
    boolean existsByTransactionIdAndStatusNot(String transactionId, PaymentStatus status);
    void deleteByUserId(Long userId);
}
