package com.notelagbe.repository;

import com.notelagbe.entity.SectionGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface SectionGroupRepository extends JpaRepository<SectionGroup, String> {
    List<SectionGroup> findAllByOrderByCreatedAtDesc();
    List<SectionGroup> findByDepartmentIgnoreCaseOrderByCreatedAtDesc(String department);
    List<SectionGroup> findBySemesterIgnoreCaseOrderByCreatedAtDesc(String semester);
    List<SectionGroup> findByDepartmentIgnoreCaseAndSemesterIgnoreCaseOrderByCreatedAtDesc(String department, String semester);
    Optional<SectionGroup> findByCourseCodeIgnoreCaseAndSectionNumberAndFacultyInitialIgnoreCase(String courseCode, String sectionNumber, String facultyInitial);
    Optional<SectionGroup> findByCourseCodeIgnoreCaseAndSectionNumberAndSemesterIgnoreCase(String courseCode, String sectionNumber, String semester);
    Optional<SectionGroup> findByGroupLinkIgnoreCase(String groupLink);

    @Transactional
    @Modifying
    @Query("UPDATE SectionGroup s SET s.memberCount = COALESCE(s.memberCount, 0) + 1, s.updatedAt = :now WHERE s.id = :id")
    int incrementMemberCount(@Param("id") String id, @Param("now") LocalDateTime now);
}
