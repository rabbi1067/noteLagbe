package com.notelagbe.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class RegisterRequest {
    @NotBlank(message = "Name is required")
    @Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters")
    private String name;

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @jakarta.validation.constraints.Pattern(
            regexp = "^(?i)[a-zA-Z0-9._%+-]+@([a-zA-Z0-9-]+\\.)*(gmail\\.com|seu\\.edu\\.bd)$",
            message = "Only Southeast University (@seu.edu.bd) or Google (@gmail.com) email addresses are allowed."
    )
    private String email;

    @NotBlank(message = "Password is required")
    @Size(min = 6, max = 64, message = "Password must be between 6 and 64 characters")
    private String password;

    @NotBlank(message = "Student ID is required")
    @Size(min = 5, max = 20, message = "Student ID must be between 5 and 20 characters")
    @jakarta.validation.constraints.Pattern(
            regexp = "^[A-Za-z0-9\\-]+$",
            message = "Student ID can only contain letters, numbers, and hyphens"
    )
    private String studentId;

    @NotBlank(message = "Mobile number is required")
    private String phone;

    public RegisterRequest() {}

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
}
