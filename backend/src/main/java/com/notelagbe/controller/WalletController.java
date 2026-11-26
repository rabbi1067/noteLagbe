package com.notelagbe.controller;

import com.notelagbe.entity.Course;
import com.notelagbe.entity.Teacher;
import com.notelagbe.entity.User;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.CourseRepository;
import com.notelagbe.repository.TeacherRepository;
import com.notelagbe.repository.UserRepository;
import com.notelagbe.service.CreditWalletService;
import com.notelagbe.service.ActivityLogService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/wallet")
public class WalletController {

    private final CreditWalletService walletService;
    private final UserRepository userRepository;
    private final CourseRepository courseRepo;
    private final TeacherRepository teacherRepo;
    private final ActivityLogService activityLogService;
    private final HttpServletRequest httpRequest;

    public WalletController(CreditWalletService walletService,
                            UserRepository userRepository,
                            CourseRepository courseRepo,
                            TeacherRepository teacherRepo,
                            ActivityLogService activityLogService,
                            HttpServletRequest httpRequest) {
        this.walletService = walletService;
        this.userRepository = userRepository;
        this.courseRepo = courseRepo;
        this.teacherRepo = teacherRepo;
        this.activityLogService = activityLogService;
        this.httpRequest = httpRequest;
    }

    private User getAuthenticatedUser(UserDetails userDetails) {
        if (userDetails == null) {
            throw new ApiException("Authentication required", HttpStatus.UNAUTHORIZED);
        }
        return userRepository.findByEmail(userDetails.getUsername())
                .orElseThrow(() -> new ApiException("User not found", HttpStatus.UNAUTHORIZED));
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getWallet(@AuthenticationPrincipal UserDetails userDetails) {
        User user = getAuthenticatedUser(userDetails);
        return ResponseEntity.ok(walletService.getWalletOverview(user));
    }

    @PostMapping("/unlock")
    public ResponseEntity<Map<String, Object>> unlockCourseWithCredits(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestBody Map<String, Object> body) {
        User user = getAuthenticatedUser(userDetails);

        String courseCode = (String) body.get("courseCode");
        if (courseCode == null || courseCode.trim().isEmpty()) {
            throw new ApiException("Course code is required", HttpStatus.BAD_REQUEST);
        }

        Course course = courseRepo.findByCodeIgnoreCase(courseCode.trim())
                .orElseThrow(() -> new ApiException("Course not found: " + courseCode, HttpStatus.NOT_FOUND));

        Teacher teacher = null;
        Object teacherIdObj = body.get("teacherId");
        if (teacherIdObj != null && !teacherIdObj.toString().isBlank()) {
            long tId;
            try {
                tId = Long.parseLong(teacherIdObj.toString().trim());
            } catch (NumberFormatException ex) {
                throw new ApiException("Invalid faculty ID format", HttpStatus.BAD_REQUEST);
            }
            if (tId > 0) {
                teacher = teacherRepo.findById(tId)
                        .orElseThrow(() -> new ApiException("Selected faculty not found", HttpStatus.NOT_FOUND));
            } else if (tId < 0) {
                throw new ApiException("Invalid faculty ID", HttpStatus.BAD_REQUEST);
            }
        }

        Map<String, Object> result = walletService.unlockCourseWithCredits(user, course, teacher);

        try {
            String teacherName = teacher != null ? teacher.getName() : "All Faculty";
            Object remaining = result.get("remainingBalance");
            String detailMsg = String.format("Student %s (%s) spent %d Credits to unlock course %s (%s) for 6 Months. Remaining balance: %s credits",
                    user.getName() != null ? user.getName() : "Student",
                    user.getEmail(),
                    com.notelagbe.service.CreditWalletService.COURSE_UNLOCK_CREDIT_COST,
                    course.getCode(),
                    teacherName,
                    remaining != null ? remaining.toString() : "0");
            activityLogService.logActivity(
                    "COURSE_UNLOCK_CREDIT",
                    "CONTENT",
                    detailMsg,
                    user,
                    httpRequest
            );
        } catch (Exception ignored) {}

        return ResponseEntity.ok(result);
    }
}
