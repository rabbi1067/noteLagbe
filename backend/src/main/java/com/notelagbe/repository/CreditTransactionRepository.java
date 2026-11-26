package com.notelagbe.repository;

import com.notelagbe.entity.CreditTransaction;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface CreditTransactionRepository extends JpaRepository<CreditTransaction, Long> {

    List<CreditTransaction> findByUserIdOrderByCreatedAtDesc(Long userId);

    void deleteByUserId(Long userId);

    @Query("SELECT c FROM CreditTransaction c WHERE c.user.id = :userId AND c.remainingAmount > 0 AND (c.expiresAt IS NULL OR c.expiresAt > :now) ORDER BY c.expiresAt ASC, c.createdAt ASC")
    List<CreditTransaction> findActiveEarningBatches(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    @Query("SELECT COALESCE(SUM(c.remainingAmount), 0) FROM CreditTransaction c WHERE c.user.id = :userId AND c.remainingAmount > 0 AND (c.expiresAt IS NULL OR c.expiresAt > :now)")
    Integer calculateActiveBalance(@Param("userId") Long userId, @Param("now") LocalDateTime now);

    @Query("SELECT c.user.id, COALESCE(SUM(c.remainingAmount), 0) FROM CreditTransaction c WHERE c.remainingAmount > 0 AND (c.expiresAt IS NULL OR c.expiresAt > :now) GROUP BY c.user.id")
    List<Object[]> calculateAllActiveBalances(@Param("now") LocalDateTime now);

    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT c FROM CreditTransaction c WHERE c.remainingAmount > 0 AND c.expiresAt IS NOT NULL AND c.expiresAt <= :now")
    List<CreditTransaction> findExpiredBatches(@Param("now") LocalDateTime now);
}
