package com.notelagbe.repository;

import com.notelagbe.entity.PaymentStatus;
import com.notelagbe.entity.WaiverRequest;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface WaiverRequestRepository extends JpaRepository<WaiverRequest, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT w FROM WaiverRequest w WHERE w.id = :id")
    Optional<WaiverRequest> findByIdForUpdate(@Param("id") Long id);
    long countByStatus(PaymentStatus status);
    @EntityGraph(attributePaths = {"user"})
    List<WaiverRequest> findAllByOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = {"user"})
    List<WaiverRequest> findByStatusOrderByCreatedAtDesc(PaymentStatus status);
    @EntityGraph(attributePaths = {"user"})
    List<WaiverRequest> findByUserIdOrderByCreatedAtDesc(Long userId);
    boolean existsByUserIdAndStatus(Long userId, PaymentStatus status);
    void deleteByUserId(Long userId);
}
