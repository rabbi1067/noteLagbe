package com.notelagbe.service;

import com.notelagbe.dto.ActivityLogPageResponse;
import com.notelagbe.dto.ActivityLogResponseDto;
import com.notelagbe.entity.ActivityLog;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.entity.User;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.ActivityLogRepository;
import com.notelagbe.repository.SystemSettingRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;

@Service
public class ActivityLogService {

    private static final Logger log = LoggerFactory.getLogger(ActivityLogService.class);

    public static final String SETTING_KEY_ACTIVITY_LOG_RETENTION_DAYS = "activity_log_retention_days";
    public static final int DEFAULT_RETENTION_DAYS = 365;
    public static final int MIN_RETENTION_DAYS = 30; // 1 Month
    public static final int MAX_RETENTION_DAYS = 365; // 12 Months

    private final ActivityLogRepository activityLogRepository;
    private final LiveSyncService liveSyncService;
    private final SystemSettingRepository systemSettingRepository;

    @Autowired
    public ActivityLogService(ActivityLogRepository activityLogRepository, LiveSyncService liveSyncService, SystemSettingRepository systemSettingRepository) {
        this.activityLogRepository = activityLogRepository;
        this.liveSyncService = liveSyncService;
        this.systemSettingRepository = systemSettingRepository;
    }

    public ActivityLogService(ActivityLogRepository activityLogRepository, LiveSyncService liveSyncService) {
        this(activityLogRepository, liveSyncService, null);
    }

    private static String clip(String val, int maxLen) {
        if (val == null) return null;
        return val.length() <= maxLen ? val : val.substring(0, maxLen - 3) + "...";
    }

    /**
     * Log an action with detailed metadata, client IP, and device info.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ActivityLog logActivity(String action, String actionType, String details, String userEmail, String userName, String userRole, String ipAddress, String deviceInfo, String status) {
        try {
            String safeIp = clip(sanitizeIpOrDefault(ipAddress), 58);
            String safeDevice = clip((deviceInfo != null && !deviceInfo.isBlank()) ? deviceInfo : "Web Client", 145);
            ActivityLog entry = new ActivityLog(
                    clip(action != null ? action : "UNKNOWN", 100),
                    clip(actionType != null ? actionType : "SYSTEM", 50),
                    clip(details != null ? details : "", 1950),
                    clip(userEmail, 145),
                    clip(userName, 145),
                    clip(userRole, 50),
                    safeIp,
                    safeDevice,
                    clip(status != null ? status : "SUCCESS", 30)
            );
            entry = activityLogRepository.save(entry);
            liveSyncService.broadcast("activity_log", "created", entry.getId());
            return entry;
        } catch (Exception e) {
            log.error("Failed to persist activity log: {}", e.getMessage());
            return null;
        }
    }

    /**
     * Legacy Overload without deviceInfo.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ActivityLog logActivity(String action, String actionType, String details, String userEmail, String userName, String userRole, String ipAddress, String status) {
        return logActivity(action, actionType, details, userEmail, userName, userRole, ipAddress, "Web Client", status);
    }

    /**
     * Overload accepting User object and IP.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ActivityLog logActivity(String action, String actionType, String details, User user, String ipAddress, String status) {
        String email = user != null ? user.getEmail() : "system@seu.edu.bd";
        String name = user != null ? user.getName() : "System Automated";
        String role = user != null && user.getRole() != null ? user.getRole().name() : "SYSTEM";
        return logActivity(action, actionType, details, email, name, role, ipAddress, "Web Client", status);
    }

    /**
     * Overload extracting IP, User-Agent device, and user from HttpServletRequest.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ActivityLog logActivity(String action, String actionType, String details, User user, HttpServletRequest request) {
        String clientIp = getClientIp(request);
        String deviceInfo = getDeviceInfo(request);
        String email = user != null ? user.getEmail() : "system@seu.edu.bd";
        String name = user != null ? user.getName() : "System Automated";
        String role = user != null && user.getRole() != null ? user.getRole().name() : "SYSTEM";
        return logActivity(action, actionType, details, email, name, role, clientIp, deviceInfo, "SUCCESS");
    }

    /**
     * Helper specifically for Authentication actions (Logins, SSO, Register).
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public ActivityLog logAuth(String action, String details, String email, String name, String role, HttpServletRequest request, String status) {
        String clientIp = getClientIp(request);
        String deviceInfo = getDeviceInfo(request);
        return logActivity(action, "AUTH", details, email, name, role, clientIp, deviceInfo, status != null ? status : "SUCCESS");
    }

    private static String sanitizeIpCandidate(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (trimmed.isEmpty() || trimmed.length() > 45) return null;
        for (int i = 0; i < trimmed.length(); i++) {
            char ch = trimmed.charAt(i);
            boolean allowed = (ch >= '0' && ch <= '9')
                    || (ch >= 'a' && ch <= 'f')
                    || (ch >= 'A' && ch <= 'F')
                    || ch == '.' || ch == ':';
            if (!allowed) return null;
        }
        return trimmed;
    }

    private static String sanitizeIpOrDefault(String raw) {
        String clean = sanitizeIpCandidate(raw);
        if (clean == null) return "127.0.0.1";
        if ("0:0:0:0:0:0:0:1".equals(clean) || "::1".equals(clean)) return "127.0.0.1";
        return clean;
    }

    /**
     * Resolves the real client IP, considering proxies, Cloudflare tunnels, and load balancers.
     */
    public static String getClientIp(HttpServletRequest request) {
        if (request == null) return "127.0.0.1";

        String remote = sanitizeIpOrDefault(request.getRemoteAddr());
        if (!isInternalIp(remote)) {
            return remote;
        }

        // Priority 1: Verified Cloudflare tunnel (only trust if CF-Ray is present & via internal/loopback proxy)
        String cfRay = request.getHeader("CF-Ray");
        if (cfRay != null && !cfRay.isBlank()) {
            String cfIp = sanitizeIpCandidate(request.getHeader("CF-Connecting-IP"));
            if (cfIp != null) {
                return cfIp;
            }
        }

        // Priority 2: Reverse Proxy (Render / Vercel):
        // Parse right-to-left to pick the closest untrusted hop and reject non-IP header spoofing
        String xf = request.getHeader("X-Forwarded-For");
        if (xf != null && !xf.isBlank()) {
            String[] ips = xf.split(",");
            for (int i = ips.length - 1; i >= 0; i--) {
                String clean = sanitizeIpCandidate(ips[i]);
                if (clean != null && !isInternalIp(clean)) {
                    return clean;
                }
            }
            for (int i = ips.length - 1; i >= 0; i--) {
                String clean = sanitizeIpCandidate(ips[i]);
                if (clean != null) {
                    return clean;
                }
            }
        }

        String realIp = sanitizeIpCandidate(request.getHeader("X-Real-IP"));
        if (realIp != null) {
            return realIp;
        }

        return remote;
    }

    private static boolean isInternalIp(String ip) {
        if (ip == null) return false;
        return ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("172.16.")
                || ip.startsWith("172.17.") || ip.startsWith("172.18.") || ip.startsWith("172.19.")
                || ip.startsWith("172.2") || ip.startsWith("172.3") || ip.startsWith("169.254.")
                || ip.startsWith("fc00:") || ip.startsWith("fe80:") || "127.0.0.1".equals(ip);
    }

    /**
     * Parses browser and operating system details from the User-Agent header.
     */
    public static String getDeviceInfo(HttpServletRequest request) {
        if (request == null) return "Web Browser";
        String ua = request.getHeader("User-Agent");
        if (ua == null || ua.isBlank()) return "Web Client";

        String browser = "Browser";
        if (ua.contains("Edg/")) browser = "Edge";
        else if (ua.contains("Chrome/")) browser = "Chrome";
        else if (ua.contains("Firefox/")) browser = "Firefox";
        else if (ua.contains("Safari/") && !ua.contains("Chrome/")) browser = "Safari";
        else if (ua.contains("Postman")) browser = "Postman";
        else if (ua.contains("curl")) browser = "cURL";

        String os = "Unknown OS";
        if (ua.contains("Windows")) os = "Windows";
        else if (ua.contains("Macintosh") || ua.contains("Mac OS")) os = "macOS";
        else if (ua.contains("Android")) os = "Android";
        else if (ua.contains("iPhone") || ua.contains("iPad")) os = "iOS";
        else if (ua.contains("Linux")) os = "Linux";

        return browser + " on " + os;
    }

    public int getRetentionDays() {
        if (systemSettingRepository == null) return DEFAULT_RETENTION_DAYS;
        return systemSettingRepository.findBySettingKey(SETTING_KEY_ACTIVITY_LOG_RETENTION_DAYS)
                .map(SystemSetting::getSettingValue)
                .map(val -> {
                    try {
                        int parsed = Integer.parseInt(val.trim());
                        if (parsed >= MIN_RETENTION_DAYS && parsed <= MAX_RETENTION_DAYS) {
                            return parsed;
                        }
                    } catch (NumberFormatException ignored) {}
                    return DEFAULT_RETENTION_DAYS;
                })
                .orElse(DEFAULT_RETENTION_DAYS);
    }

    @Transactional
    public Map<String, Object> updateRetentionDays(int days) {
        if (days < MIN_RETENTION_DAYS || days > MAX_RETENTION_DAYS) {
            throw new ApiException("Activity log retention window must be between " + MIN_RETENTION_DAYS + " and " + MAX_RETENTION_DAYS + " days.");
        }
        if (systemSettingRepository != null) {
            SystemSetting setting = systemSettingRepository.findBySettingKey(SETTING_KEY_ACTIVITY_LOG_RETENTION_DAYS)
                    .orElse(new SystemSetting(SETTING_KEY_ACTIVITY_LOG_RETENTION_DAYS, String.valueOf(days)));
            setting.setSettingValue(String.valueOf(days));
            systemSettingRepository.save(setting);
        }
        liveSyncService.broadcast("activity_log", "retention_updated", days);
        log.info("[ActivityLog Retention] Super Admin updated rolling activity log retention policy to {} days.", days);
        return getRetentionStatus();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getRetentionStatus() {
        int retentionDays = getRetentionDays();
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        return Map.of(
                "retentionDays", retentionDays,
                "windowLabel", formatRetentionLabel(retentionDays),
                "cutoffDate", cutoff.toString(),
                "autoPurgeSchedule", "Every Night @ 2:00 AM"
        );
    }

    public static String formatRetentionLabel(int days) {
        if (days <= 30) return "30 Days (1 Month)";
        if (days <= 90) return "90 Days (3 Months / 1 Semester)";
        if (days <= 180) return "180 Days (6 Months)";
        return "365 Days (12 Months / 1 Year)";
    }

    /**
     * Query activity logs with dynamic rolling retention and server-side pagination.
     */
    @Transactional(readOnly = true)
    public ActivityLogPageResponse getActivityLogs(int page, int size, String search, String actionType) {
        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));
        Pageable pageable = PageRequest.of(safePage, safeSize);

        // Dynamic rolling retention cutoff
        int retentionDays = getRetentionDays();
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        String safeSearch = search != null ? search.trim() : "";
        String safeActionType = (actionType != null && !actionType.isBlank() && !"ALL".equalsIgnoreCase(actionType))
                ? actionType.trim().toUpperCase()
                : null;

        Page<ActivityLog> paged = activityLogRepository.searchLogs(cutoff, safeActionType, safeSearch, pageable);

        List<ActivityLogResponseDto> dtoList = paged.getContent().stream()
                .map(ActivityLogResponseDto::new)
                .toList();

        LocalDateTime startOfToday = LocalDate.now().atStartOfDay();
        LocalDateTime endOfToday = LocalDate.now().atTime(LocalTime.MAX);
        long todayCount = activityLogRepository.countByCreatedAtBetween(startOfToday, endOfToday);
        long uniqueIpCount = activityLogRepository.countDistinctIpAddressesAfter(cutoff);

        return new ActivityLogPageResponse(
                dtoList,
                paged.getNumber() + 1, // 1-based page number for frontend
                Math.max(1, paged.getTotalPages()),
                paged.getTotalElements(),
                safeSize,
                "Rolling " + formatRetentionLabel(retentionDays) + " (Auto-Purges Daily @ 2:00 AM)",
                todayCount,
                uniqueIpCount,
                retentionDays
        );
    }

    /**
     * Automatic Rolling Purge: Runs every day at 2:00 AM.
     * Deletes any activity log records older than the selected retention days.
     */
    @Scheduled(cron = "0 0 2 * * ?")
    @Transactional
    public void purgeExpiredLogs() {
        int retentionDays = getRetentionDays();
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        int deleted = activityLogRepository.deleteOlderThan(cutoff);
        if (deleted > 0) {
            log.info("ActivityLog Retention Purge: Cleaned up {} records older than {} days (before {})", deleted, retentionDays, cutoff);
        }
    }

    /**
     * Super Admin manual log purge: clears all activity logs.
     */
    @Transactional
    public void clearAllLogs() {
        activityLogRepository.deleteAll();
        liveSyncService.broadcast("activity_log", "cleared", 0L);
        log.info("Super Admin cleared all activity logs.");
    }
}
