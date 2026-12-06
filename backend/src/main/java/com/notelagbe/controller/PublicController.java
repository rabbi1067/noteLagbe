package com.notelagbe.controller;

import com.notelagbe.entity.PlanType;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.repository.SystemSettingRepository;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequestMapping("/api")
public class PublicController {

    private static final Logger log = LoggerFactory.getLogger(PublicController.class);
    private static final String SETTING_VIEWS_KEY = "PLATFORM_TOTAL_VIEWS";
    private static final long ACTIVE_WINDOW_MS = 5 * 60 * 1000L;
    private static final AtomicLong totalViews = new AtomicLong(0L);
    private static final ConcurrentHashMap<String, Long> activeVisitorSessions = new ConcurrentHashMap<>();

    private final SystemSettingRepository systemSettingRepository;
    private final com.notelagbe.service.PricingCampaignService pricingCampaignService;

    public PublicController(SystemSettingRepository systemSettingRepository,
                            com.notelagbe.service.PricingCampaignService pricingCampaignService) {
        this.systemSettingRepository = systemSettingRepository;
        this.pricingCampaignService = pricingCampaignService;
    }

    @PostConstruct
    public void initPersistentViews() {
        try {
            Optional<SystemSetting> setting = systemSettingRepository.findBySettingKey(SETTING_VIEWS_KEY);
            if (setting.isPresent()) {
                long val = Math.max(0L, Long.parseLong(setting.get().getSettingValue().trim()));
                totalViews.set(val);
            } else {
                totalViews.set(0L);
                systemSettingRepository.save(new SystemSetting(SETTING_VIEWS_KEY, "0"));
            }
            log.info("[PublicController] Persistent platform views loaded from database: {}", totalViews.get());
        } catch (Exception ex) {
            log.warn("[PublicController] Failed initializing views from database: {}", ex.getMessage());
            totalViews.set(0L);
        }
    }

    private int pruneAndCountActive() {
        long cutoff = System.currentTimeMillis() - ACTIVE_WINDOW_MS;
        activeVisitorSessions.entrySet().removeIf(entry -> entry.getValue() < cutoff);
        return activeVisitorSessions.size();
    }

    @GetMapping("/ping")
    public ResponseEntity<Map<String, Object>> ping() {
        return ResponseEntity.ok(Map.of(
                "status", "UP",
                "app", "NoteLagbe API",
                "university", "Southeast University",
                "department", "Computer Science & Engineering",
                "time", LocalDateTime.now()
        ));
    }

    @GetMapping("/stats/public")
    public ResponseEntity<Map<String, Object>> getPublicPlatformStats() {
        return ResponseEntity.ok(Map.of(
                "totalViews", totalViews.get(),
                "activeNow", pruneAndCountActive(),
                "status", "OK"
        ));
    }

    @PostMapping("/stats/visit")
    public ResponseEntity<Map<String, Object>> recordVisit(HttpServletRequest request) {
        long updatedViews = totalViews.incrementAndGet();
        String clientKey = request != null ? request.getRemoteAddr() : "anonymous";
        if (request != null) {
            String xff = request.getHeader("X-Forwarded-For");
            if (xff != null && !xff.isBlank()) {
                clientKey = xff.split(",")[0].trim();
            }
        }
        if (activeVisitorSessions.size() > 10_000) {
            pruneAndCountActive();
        }
        activeVisitorSessions.put(clientKey, System.currentTimeMillis());

        // Asynchronously persist updated views to MySQL system_settings table
        try {
            systemSettingRepository.save(new SystemSetting(SETTING_VIEWS_KEY, String.valueOf(updatedViews)));
        } catch (Exception ex) {
            log.debug("[PublicController] Could not persist view count to DB: {}", ex.getMessage());
        }

        return ResponseEntity.ok(Map.of(
                "totalViews", updatedViews,
                "activeNow", pruneAndCountActive(),
                "status", "OK"
        ));
    }

    @GetMapping("/plans")
    public ResponseEntity<Map<String, Object>> getPlans() {
        return ResponseEntity.ok(pricingCampaignService.getPricingOverview());
    }

    @GetMapping("/pricing/campaign")
    public ResponseEntity<Map<String, Object>> getPricingCampaign() {
        return ResponseEntity.ok(pricingCampaignService.getPricingOverview());
    }
}
