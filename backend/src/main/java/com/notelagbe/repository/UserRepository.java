package com.notelagbe.repository;

import com.notelagbe.entity.Role;
import com.notelagbe.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.id = :id")
    Optional<User> findByIdForUpdate(@Param("id") Long id);
    Optional<User> findByEmail(String email);
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmail(String email);
    boolean existsByEmailIgnoreCase(String email);

    Optional<User> findByPhone(String phone);
    boolean existsByPhone(String phone);

    @Query("SELECT u FROM User u WHERE u.phone IS NOT NULL AND (u.phone = :p1 OR u.phone = :p2 OR u.phone = :p3)")
    List<User> findMatchingPhoneUsers(@Param("p1") String p1, @Param("p2") String p2, @Param("p3") String p3);

    Optional<User> findByStudentId(String studentId);
    Optional<User> findByStudentIdIgnoreCase(String studentId);
    boolean existsByStudentId(String studentId);
    boolean existsByStudentIdIgnoreCase(String studentId);

    List<User> findByRoleIn(List<Role> roles);
    List<User> findByRoleOrderByIdDesc(Role role);

    @Query(value = "SELECT * FROM users WHERE enabled = true AND UPPER(TRIM(role)) IN ('ROLE_SUPER_ADMIN', 'SUPER_ADMIN', 'SUPERADMIN') ORDER BY id DESC", nativeQuery = true)
    List<User> findActiveSuperAdmins();
    long countByRole(Role role);
    long countByEnabledTrue();

    @Query("SELECT u.role, COUNT(u) FROM User u GROUP BY u.role")
    List<Object[]> countUsersGroupedByRole();

    @Query("SELECT u.createdAt FROM User u WHERE u.createdAt >= :since")
    List<LocalDateTime> findCreatedAtSince(@Param("since") LocalDateTime since);
}
