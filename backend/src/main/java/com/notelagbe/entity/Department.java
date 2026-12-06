package com.notelagbe.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "departments", indexes = {
    @Index(name = "idx_departments_code", columnList = "code", unique = true)
})
public class Department {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String code;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 255)
    private String nameBn;

    @Column(length = 255)
    private String degreeName;

    @Column(length = 160)
    private String faculty;

    @Column(length = 200)
    private String facultyBn;

    private boolean active = false;

    private boolean notesActive = false;

    private boolean teachersActive = false;

    @Column(length = 255)
    private String websiteUrl;

    @Column(columnDefinition = "TEXT")
    private String programsJson;

    private int displayOrder = 100;

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt = LocalDateTime.now();

    public Department() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCode() { return code; }
    public void setCode(String code) {
        this.code = code != null ? code.trim().toUpperCase() : null;
    }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getNameBn() { return nameBn; }
    public void setNameBn(String nameBn) { this.nameBn = nameBn; }

    public String getDegreeName() { return degreeName; }
    public void setDegreeName(String degreeName) { this.degreeName = degreeName; }

    public String getFaculty() { return faculty; }
    public void setFaculty(String faculty) { this.faculty = faculty; }

    public String getFacultyBn() { return facultyBn; }
    public void setFacultyBn(String facultyBn) { this.facultyBn = facultyBn; }

    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }

    public boolean isNotesActive() { return notesActive; }
    public void setNotesActive(boolean notesActive) { this.notesActive = notesActive; }

    public boolean isTeachersActive() { return teachersActive; }
    public void setTeachersActive(boolean teachersActive) { this.teachersActive = teachersActive; }

    public String getProgramsJson() { return programsJson; }
    public void setProgramsJson(String programsJson) { this.programsJson = programsJson; }

    public String getWebsiteUrl() { return websiteUrl; }
    public void setWebsiteUrl(String websiteUrl) { this.websiteUrl = websiteUrl; }

    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
