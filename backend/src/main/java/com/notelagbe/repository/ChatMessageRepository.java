package com.notelagbe.repository;

import com.notelagbe.entity.ChatMessage;
import com.notelagbe.entity.Role;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT m FROM ChatMessage m WHERE m.id = :id")
    Optional<ChatMessage> findByIdForUpdate(@Param("id") Long id);

    List<ChatMessage> findTop150ByDeletedFalseOrderByCreatedAtDesc();

    List<ChatMessage> findByPinnedTrueAndDeletedFalseAndPinExpiresAtAfterOrderByPinnedAtDesc(LocalDateTime now);

    List<ChatMessage> findByPinnedTrueAndPinExpiresAtBefore(LocalDateTime now);

    @Modifying
    @Query("UPDATE ChatMessage m SET m.pinned = false WHERE m.pinned = true AND m.pinExpiresAt < :now")
    int unpinExpiredMessages(@Param("now") LocalDateTime now);

    @Modifying
    @Query("UPDATE ChatMessage m SET m.senderName = 'NoteLagbe Admin', m.senderEmail = NULL, m.senderAvatarUrl = NULL WHERE m.senderRole IN :roles AND (m.senderName <> 'NoteLagbe Admin' OR m.senderEmail IS NOT NULL OR m.senderAvatarUrl IS NOT NULL)")
    int maskHistoricalStaffMessages(@Param("roles") Collection<Role> roles);

    @Query("SELECT COUNT(m) FROM ChatMessage m WHERE m.deleted = false")
    long countActiveMessages();

    @Query("SELECT COUNT(m) FROM ChatMessage m WHERE m.deleted = true")
    long countSoftDeletedMessages();

    @Query("SELECT m FROM ChatMessage m WHERE m.createdAt < :cutoff AND (m.pinned = false OR m.deleted = true)")
    List<ChatMessage> findPurgeableMessages(@Param("cutoff") LocalDateTime cutoff);

    @Query("SELECT COUNT(m) FROM ChatMessage m WHERE m.createdAt < :cutoff AND (m.pinned = false OR m.deleted = true)")
    long countPurgeableMessages(@Param("cutoff") LocalDateTime cutoff);

    Optional<ChatMessage> findTop1ByDeletedFalseOrderByCreatedAtAsc();

    Optional<ChatMessage> findTop1ByDeletedFalseOrderByIdDesc();

    List<ChatMessage> findAllByOrderByCreatedAtDesc();
}
