package com.notelagbe.controller;

import com.notelagbe.dto.WaiverSubmitRequest;
import com.notelagbe.entity.WaiverRequest;
import com.notelagbe.exception.ApiException;
import com.notelagbe.security.CustomUserDetails;
import com.notelagbe.service.ActivityLogService;
import com.notelagbe.service.WaiverService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/waivers")
public class WaiverController {

    private final WaiverService waiverService;
    private final ActivityLogService activityLogService;

    public WaiverController(WaiverService waiverService, ActivityLogService activityLogService) {
        this.waiverService = waiverService;
        this.activityLogService = activityLogService;
    }

    @PostMapping("/submit")
    public ResponseEntity<WaiverRequest> submitWaiver(
            @Valid @RequestBody WaiverSubmitRequest request,
            @AuthenticationPrincipal CustomUserDetails userDetails,
            HttpServletRequest httpRequest) {
        if (userDetails == null || userDetails.getUser() == null) {
            throw new ApiException("Authentication required to submit waiver request.", HttpStatus.UNAUTHORIZED);
        }
        WaiverRequest w = waiverService.submitWaiver(request, userDetails.getUser());
        try {
            activityLogService.logActivity(
                    "WAIVER_SUBMIT",
                    "BILLING",
                    "Student submitted financial waiver application [Student ID: " + w.getStudentId() + ", CGPA: " + String.format("%.2f", w.getCgpa()) + "]",
                    userDetails.getUser(),
                    httpRequest
            );
        } catch (Exception ignored) {}
        return ResponseEntity.ok(w);
    }

    @GetMapping("/my")
    public ResponseEntity<List<WaiverRequest>> getMyWaivers(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        if (userDetails == null || userDetails.getId() == null) {
            throw new ApiException("Authentication required to view waiver requests.", HttpStatus.UNAUTHORIZED);
        }
        return ResponseEntity.ok(waiverService.getUserWaivers(userDetails.getId()));
    }
}
