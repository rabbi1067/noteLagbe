package com.notelagbe.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AiExamChatSendRequest {

    @NotBlank(message = "Course code is required")
    @Size(max = 32, message = "Course code must be at most 32 characters")
    private String courseCode;

    @NotBlank(message = "Message content cannot be blank")
    @Size(max = 8000, message = "Message must be at most 8000 characters")
    private String message;

    private Long teacherId;

    @Size(max = 16)
    private String language = "en";

    @Size(max = 20000, message = "Assistant reply exceeds maximum length")
    private String assistantReply;

    public AiExamChatSendRequest() {}

    public AiExamChatSendRequest(String courseCode, String message, Long teacherId) {
        this.courseCode = courseCode;
        this.message = message;
        this.teacherId = teacherId;
    }

    public AiExamChatSendRequest(String courseCode, String message, Long teacherId, String language) {
        this.courseCode = courseCode;
        this.message = message;
        this.teacherId = teacherId;
        this.language = language;
    }

    public AiExamChatSendRequest(String courseCode, String message, Long teacherId, String language, String assistantReply) {
        this.courseCode = courseCode;
        this.message = message;
        this.teacherId = teacherId;
        this.language = language;
        this.assistantReply = assistantReply;
    }

    public String getCourseCode() {
        return courseCode;
    }

    public void setCourseCode(String courseCode) {
        this.courseCode = courseCode;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public Long getTeacherId() {
        return teacherId;
    }

    public void setTeacherId(Long teacherId) {
        this.teacherId = teacherId;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getAssistantReply() {
        return assistantReply;
    }

    public void setAssistantReply(String assistantReply) {
        this.assistantReply = assistantReply;
    }
}
