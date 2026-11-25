package com.notelagbe.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "section_groups", indexes = {
    @Index(name = "idx_section_groups_course", columnList = "courseCode"),
    @Index(name = "idx_section_groups_semester", columnList = "semester"),
    @Index(name = "idx_section_groups_dept", columnList = "department"),
    @Index(name = "idx_section_groups_faculty", columnList = "facultyInitial")
})
public class SectionGroup {

    @Id
    @Column(length = 64, nullable = false, unique = true)
    private String id; // sec-timestamp-random

    @Column(length = 30, nullable = false)
    private String department = "CSE";

    @Column(length = 30, nullable = false)
    private String courseCode;

    @Column(length = 20, nullable = false)
    private String sectionNumber;

    @Column(length = 60, nullable = false)
    private String fullSectionCode;

    @Column(length = 200)
    private String courseTitle;

    @Column(length = 50, nullable = false)
    private String semester;

    @Column(length = 30)
    private String facultyInitial;

    @Column(length = 150)
    private String facultyName;

    @Column(length = 150)
    private String facultyEmail;

    @Column(length = 300)
    private String facultyAvatar;

    @Column(length = 30, nullable = false)
    private String groupPlatform = "whatsapp";

    @Column(length = 500, nullable = false)
    private String groupLink;

    @Column(length = 500)
    private String description;

    private Integer memberCount = 0;

    private Boolean isVerified = true;

    private String expiresAt;

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt = LocalDateTime.now();

    public SectionGroup() {}

    public SectionGroup(String id, String department, String courseCode, String sectionNumber,
                        String fullSectionCode, String courseTitle, String semester,
                        String facultyInitial, String facultyName, String facultyEmail,
                        String facultyAvatar, String groupPlatform, String groupLink,
                        String description, String expiresAt) {
        this.id = id;
        this.department = department != null ? department.trim().toUpperCase() : "CSE";
        this.courseCode = courseCode != null ? courseCode.trim().toUpperCase() : "";
        this.sectionNumber = sectionNumber != null ? sectionNumber.trim() : "";
        this.fullSectionCode = fullSectionCode != null ? fullSectionCode : (this.courseCode + "." + this.sectionNumber);
        this.courseTitle = courseTitle;
        this.semester = semester != null ? semester.trim() : "";
        this.facultyInitial = facultyInitial != null ? facultyInitial.trim().toUpperCase() : "";
        this.facultyName = facultyName;
        this.facultyEmail = facultyEmail;
        this.facultyAvatar = facultyAvatar;
        this.groupPlatform = groupPlatform != null ? groupPlatform : "whatsapp";
        this.groupLink = groupLink;
        this.description = description;
        this.memberCount = 0;
        this.isVerified = true;
        this.expiresAt = expiresAt;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department != null ? department.trim().toUpperCase() : "CSE"; }

    public String getCourseCode() { return courseCode; }
    public void setCourseCode(String courseCode) { this.courseCode = courseCode != null ? courseCode.trim().toUpperCase() : ""; }

    public String getSectionNumber() { return sectionNumber; }
    public void setSectionNumber(String sectionNumber) { this.sectionNumber = sectionNumber != null ? sectionNumber.trim() : ""; }

    public String getFullSectionCode() { return fullSectionCode; }
    public void setFullSectionCode(String fullSectionCode) { this.fullSectionCode = fullSectionCode; }

    public String getCourseTitle() { return courseTitle; }
    public void setCourseTitle(String courseTitle) { this.courseTitle = courseTitle; }

    public String getSemester() { return semester; }
    public void setSemester(String semester) { this.semester = semester != null ? semester.trim() : ""; }

    public String getFacultyInitial() { return facultyInitial; }
    public void setFacultyInitial(String facultyInitial) { this.facultyInitial = facultyInitial != null ? facultyInitial.trim().toUpperCase() : ""; }

    public String getFacultyName() { return facultyName; }
    public void setFacultyName(String facultyName) { this.facultyName = facultyName; }

    public String getFacultyEmail() { return facultyEmail; }
    public void setFacultyEmail(String facultyEmail) { this.facultyEmail = facultyEmail; }

    public String getFacultyAvatar() { return facultyAvatar; }
    public void setFacultyAvatar(String facultyAvatar) { this.facultyAvatar = facultyAvatar; }

    public String getGroupPlatform() { return groupPlatform; }
    public void setGroupPlatform(String groupPlatform) { this.groupPlatform = groupPlatform; }

    public String getGroupLink() { return groupLink; }
    public void setGroupLink(String groupLink) { this.groupLink = groupLink; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Integer getMemberCount() { return memberCount; }
    public void setMemberCount(Integer memberCount) { this.memberCount = memberCount; }

    public Boolean getIsVerified() { return isVerified; }
    public void setIsVerified(Boolean isVerified) { this.isVerified = isVerified; }

    public String getExpiresAt() { return expiresAt; }
    public void setExpiresAt(String expiresAt) { this.expiresAt = expiresAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
