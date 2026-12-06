package com.notelagbe.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "resources",
    indexes = {
        @Index(name = "idx_resources_course_status", columnList = "course_id,status"),
        @Index(name = "idx_resources_teacher_status", columnList = "teacher_id,status"),
        @Index(name = "idx_resources_status_created", columnList = "status,createdAt"),
        @Index(name = "idx_resources_uploader", columnList = "uploader_id")
    }
)
public class Resource {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ResourceType type = ResourceType.NOTE;

    @Column(length = 1000)
    private String fileUrl;

    @Column(length = 1000)
    private String previewUrl; // 1st page or thumbnail image

    @Column(length = 1000)
    private String videoUrl; // Optional YouTube / lecture video walkthrough link

    private String semesterName; // e.g. "Fall 2024", "Spring 2025"

    @Column(name = "academic_year")
    private int academicYear = 2025;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(length = 50)
    private String department = "CSE";

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher; // null if general/community

    @com.fasterxml.jackson.annotation.JsonIgnore
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "uploader_id")
    private User uploader;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private ResourceStatus status = ResourceStatus.APPROVED;

    private int downloadsCount = 0;

    private LocalDateTime createdAt = LocalDateTime.now();

    @com.fasterxml.jackson.annotation.JsonIgnore
    @Column(length = 128)
    private String fbPostId;

    @com.fasterxml.jackson.annotation.JsonIgnore
    private LocalDateTime fbPostedAt;

    public Resource() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public ResourceType getType() { return type; }
    public void setType(ResourceType type) { this.type = type; }

    public String getFileUrl() { return fileUrl; }
    public void setFileUrl(String fileUrl) { this.fileUrl = fileUrl; }

    public String getPreviewUrl() { return previewUrl; }
    public void setPreviewUrl(String previewUrl) { this.previewUrl = previewUrl; }

    public String getVideoUrl() { return videoUrl; }
    public void setVideoUrl(String videoUrl) { this.videoUrl = videoUrl; }

    public String getSemesterName() { return semesterName; }
    public void setSemesterName(String semesterName) { this.semesterName = semesterName; }

    public int getAcademicYear() { return academicYear; }
    public void setAcademicYear(int academicYear) { this.academicYear = academicYear; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }

    public Teacher getTeacher() { return teacher; }
    public void setTeacher(Teacher teacher) { this.teacher = teacher; }

    @com.fasterxml.jackson.annotation.JsonIgnore
    public User getUploader() { return uploader; }
    public void setUploader(User uploader) { this.uploader = uploader; }

    /**
     * Safe minimal uploader projection for public JSON serialization.
     * Prevents leaking contributor/staff email, phone, address, studentId, or security flags.
     */
    @com.fasterxml.jackson.annotation.JsonProperty("uploader")
    public java.util.Map<String, Object> getPublicUploaderSummary() {
        if (uploader == null) {
            return null;
        }
        Role safeRole = uploader.getRole() != null ? uploader.getRole() : Role.ROLE_STUDENT;
        boolean isStaff = safeRole == Role.ROLE_ADMIN || safeRole == Role.ROLE_SUPER_ADMIN || safeRole == Role.ROLE_MANAGER;
        java.util.Map<String, Object> summary = new java.util.LinkedHashMap<>();
        summary.put("id", uploader.getId());
        summary.put("name", isStaff ? "NoteLagbe Staff" : uploader.getName());
        summary.put("role", safeRole.name());
        return summary;
    }

    public ResourceStatus getStatus() { return status; }
    public void setStatus(ResourceStatus status) { this.status = status; }

    public int getDownloadsCount() { return downloadsCount; }
    public void setDownloadsCount(int downloadsCount) { this.downloadsCount = downloadsCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    @com.fasterxml.jackson.annotation.JsonIgnore
    public String getFbPostId() { return fbPostId; }
    public void setFbPostId(String fbPostId) { this.fbPostId = fbPostId; }

    @com.fasterxml.jackson.annotation.JsonIgnore
    public LocalDateTime getFbPostedAt() { return fbPostedAt; }
    public void setFbPostedAt(LocalDateTime fbPostedAt) { this.fbPostedAt = fbPostedAt; }

    private static boolean isCurrentUserSuperAdmin() {
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth.getAuthorities() == null) return false;
        return auth.getAuthorities().stream().anyMatch(a -> "ROLE_SUPER_ADMIN".equals(a.getAuthority()));
    }

    @com.fasterxml.jackson.annotation.JsonProperty("fbPostId")
    public String getVisibleFbPostId() {
        return isCurrentUserSuperAdmin() ? fbPostId : null;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("fbPostedAt")
    public LocalDateTime getVisibleFbPostedAt() {
        return isCurrentUserSuperAdmin() ? fbPostedAt : null;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("contributorName")
    public String getContributorName() {
        if (uploader != null && uploader.getRole() == Role.ROLE_STUDENT) {
            return uploader.getName();
        }
        return null;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("contributorStudentId")
    public String getContributorStudentId() {
        // Masked publicly to protect student university IDs from scraping; ownership uses uploader.id.
        return null;
    }

    @com.fasterxml.jackson.annotation.JsonProperty("isStudentContributed")
    public boolean isStudentContributed() {
        return uploader != null && uploader.getRole() == Role.ROLE_STUDENT;
    }
}
