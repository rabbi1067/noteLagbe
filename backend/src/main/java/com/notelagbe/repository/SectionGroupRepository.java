package com.notelagbe.repository;

import com.notelagbe.entity.SectionGroup;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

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
}
