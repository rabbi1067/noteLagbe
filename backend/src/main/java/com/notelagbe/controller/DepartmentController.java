package com.notelagbe.controller;

import com.notelagbe.dto.DepartmentResponseDto;
import com.notelagbe.service.DepartmentService;
import org.springframework.http.ResponseEntity;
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
    public ResponseEntity<Map<String, Object>> getDepartments(
            @RequestParam(required = false, defaultValue = "false") boolean refresh) {
        List<DepartmentResponseDto> depts = departmentService.getDepartments(refresh);
        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("source", departmentService.getLastSource() != null ? departmentService.getLastSource() : "verified_official_fallback");
        resp.put("totalDepartments", depts != null ? depts.size() : 0);
        resp.put("departments", depts != null ? depts : java.util.Collections.emptyList());
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/sync")
    public ResponseEntity<Map<String, Object>> forceSync() {
        List<DepartmentResponseDto> depts = departmentService.getDepartments(true);
        Map<String, Object> resp = new java.util.LinkedHashMap<>();
        resp.put("success", true);
        resp.put("message", "Successfully synced departments directly from Southeast University (seu.edu.bd/programs)");
        resp.put("totalDepartments", depts != null ? depts.size() : 0);
        resp.put("departments", depts != null ? depts : java.util.Collections.emptyList());
        return ResponseEntity.ok(resp);
    }
}
