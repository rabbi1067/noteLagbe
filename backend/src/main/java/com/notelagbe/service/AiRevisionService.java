package com.notelagbe.service;

import com.notelagbe.entity.Course;
import com.notelagbe.entity.Resource;
import com.notelagbe.entity.ResourceStatus;
import com.notelagbe.entity.ResourceType;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.CourseRepository;
import com.notelagbe.repository.ResourceRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class AiRevisionService {

    private final CourseRepository courseRepository;
    private final ResourceRepository resourceRepository;

    public AiRevisionService(CourseRepository courseRepository,
                             ResourceRepository resourceRepository) {
        this.courseRepository = courseRepository;
        this.resourceRepository = resourceRepository;
    }

    public Map<String, Object> generateExamCheatSheet(String courseCode) {
        Course course = courseRepository.findByCodeIgnoreCase(courseCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + courseCode));

        List<Resource> approvedResources = resourceRepository.findByCourseIdAndStatus(
                course.getId(), ResourceStatus.APPROVED);

        long notesCount = approvedResources.stream()
                .filter(r -> r.getType() == ResourceType.NOTE || r.getType() == ResourceType.LAB_HAND_NOTE)
                .count();
        long midtermCount = approvedResources.stream()
                .filter(r -> r.getType() == ResourceType.MID_QUESTION)
                .count();
        long finalCount = approvedResources.stream()
                .filter(r -> r.getType() == ResourceType.FINAL_QUESTION)
                .count();
        long quizCount = approvedResources.stream()
                .filter(r -> r.getType() == ResourceType.QUIZ_CT || r.getType() == ResourceType.LAB_QUIZ)
                .count();
        long labCount = approvedResources.stream()
                .filter(r -> r.getType() == ResourceType.LAB_MANUAL || r.getType() == ResourceType.LAB_FINAL || r.getType() == ResourceType.LAB_REPORT)
                .count();

        Map<String, Object> cheatSheet = new HashMap<>();
        cheatSheet.put("courseCode", course.getCode());
        cheatSheet.put("courseTitle", course.getTitle());
        cheatSheet.put("credits", course.getCredits());
        cheatSheet.put("semester", course.getSemester());
        cheatSheet.put("approvedMaterialsCount", approvedResources.size());
        cheatSheet.put("materialBreakdown", Map.of(
                "notes", notesCount,
                "midterms", midtermCount,
                "finals", finalCount,
                "quizzes", quizCount,
                "labs", labCount
        ));

        List<String> focusTopics = new ArrayList<>();
        if (course.getDescription() != null && !course.getDescription().isBlank()) {
            focusTopics.add(course.getDescription().trim());
        }
        for (Resource r : approvedResources.stream().limit(6).toList()) {
            String sem = r.getSemesterName() != null && !r.getSemesterName().isBlank() ? " (" + r.getSemesterName().trim() + ")" : "";
            focusTopics.add(r.getTitle() + sem);
        }
        cheatSheet.put("highYieldTopics", focusTopics);

        cheatSheet.put("lastNightSummary", String.format(
                "%s (%s) has %d approved database resource(s): %d notes, %d midterms, %d finals, %d quizzes, %d lab assets.",
                course.getCode(), course.getTitle(), approvedResources.size(), notesCount, midtermCount, finalCount, quizCount, labCount));

        List<String> tips = new ArrayList<>();
        if (approvedResources.isEmpty()) {
            tips.add("No approved study materials have been uploaded to the database for " + course.getCode() + " yet.");
        } else {
            if (midtermCount + finalCount > 0) {
                tips.add((midtermCount + finalCount) + " past Midterm/Final paper(s) archived in database.");
            }
            if (notesCount > 0) {
                tips.add(notesCount + " lecture note(s) available in database.");
            }
            if (quizCount > 0) {
                tips.add(quizCount + " Quiz/CT archive(s) available in database.");
            }
        }
        cheatSheet.put("examTips", tips);

        return cheatSheet;
    }
}
