package com.notelagbe.controller;

import com.notelagbe.dto.DepartmentResponseDto;
import com.notelagbe.service.DepartmentService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/departments")
public class DepartmentController {

    private final DepartmentService departmentService;

    public DepartmentController(DepartmentService departmentService) {
        this.departmentService = departmentService;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getDepartments() {
        List<DepartmentResponseDto> depts = departmentService.getDepartments(false);
        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("source", departmentService.getLastSource() != null ? departmentService.getLastSource() : "verified_official_fallback");
        resp.put("totalDepartments", depts != null ? depts.size() : 0);
        resp.put("departments", depts != null ? depts : java.util.Collections.emptyList());
        return ResponseEntity.ok(resp);
    }

    @PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN', 'MANAGER')")
    @PostMapping("/sync")
    public ResponseEntity<Map<String, Object>> forceSync() {
        List<DepartmentResponseDto> depts = departmentService.getDepartments(true);
        String source = departmentService.getLastSource() != null ? departmentService.getLastSource() : "verified_official_fallback";
        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("source", source);
        resp.put("message", "live_seu".equalsIgnoreCase(source)
                ? "Successfully synced departments directly from Southeast University (seu.edu.bd/programs)"
                : "Refreshed departments from verified official Southeast University metadata fallback");
        resp.put("totalDepartments", depts != null ? depts.size() : 0);
        resp.put("departments", depts != null ? depts : java.util.Collections.emptyList());
        return ResponseEntity.ok(resp);
    }
}
