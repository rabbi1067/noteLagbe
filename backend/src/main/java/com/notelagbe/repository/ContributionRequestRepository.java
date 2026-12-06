package com.notelagbe.repository;

import com.notelagbe.entity.ContributionRequest;
import com.notelagbe.entity.ResourceStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ContributionRequestRepository extends JpaRepository<ContributionRequest, Long> {
    /**
     * Fetches the contribution with all needed associations via EntityGraph without issuing
     * multi-table LEFT OUTER JOIN ... FOR UPDATE locks (which fail on PostgreSQL and cause lock contention on MySQL/TiDB).
     */
    @EntityGraph(attributePaths = {"user", "uploadedResource", "uploadedResource.course", "uploadedResource.teacher", "requestedCourse1", "requestedTeacher1", "requestedCourse2", "requestedTeacher2"})
    @Query("SELECT c FROM ContributionRequest c WHERE c.id = :id")
    Optional<ContributionRequest> findByIdForUpdate(@Param("id") Long id);
    long countByStatus(ResourceStatus status);
    @EntityGraph(attributePaths = {"user", "uploadedResource", "uploadedResource.course", "uploadedResource.teacher", "requestedCourse1", "requestedTeacher1", "requestedCourse2", "requestedTeacher2"})
    List<ContributionRequest> findAllByOrderByCreatedAtDesc();
    @EntityGraph(attributePaths = {"user", "uploadedResource", "uploadedResource.course", "uploadedResource.teacher", "requestedCourse1", "requestedTeacher1", "requestedCourse2", "requestedTeacher2"})
    List<ContributionRequest> findByStatusOrderByCreatedAtDesc(ResourceStatus status);
    @EntityGraph(attributePaths = {"user", "uploadedResource", "uploadedResource.course", "uploadedResource.teacher", "requestedCourse1", "requestedTeacher1", "requestedCourse2", "requestedTeacher2"})
    List<ContributionRequest> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<ContributionRequest> findByUploadedResourceId(Long resourceId);
    List<ContributionRequest> findByRequestedCourse1IdOrRequestedCourse2Id(Long courseId1, Long courseId2);
    List<ContributionRequest> findByRequestedTeacher1IdOrRequestedTeacher2Id(Long teacherId1, Long teacherId2);
    void deleteByUploadedResourceId(Long resourceId);
    void deleteByUserId(Long userId);
}
