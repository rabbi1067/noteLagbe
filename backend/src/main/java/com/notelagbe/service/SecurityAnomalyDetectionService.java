package com.notelagbe.service;

import com.notelagbe.entity.ActivityLog;
import com.notelagbe.entity.User;
import com.notelagbe.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Real-time Security Anomaly Detection & Incident Alerting Engine
 *
 * Capabilities:
 * 1. Sliding Window Velocity Tracker: Tracks request frequencies per Client IP or Authenticated User
 *    within a rolling 60-second window.
 * 2. Automated Anomaly Rules:
 *    - Rule A (Traffic Spike): >= 80 requests within 60s from a single client.
 *    - Rule B (Persistent Abuse): >= 6 HTTP 429 rate-limit violations within 60s.
 *    - Rule C (Suspicious Bot Scraper): Automated CLI/Script User-Agents (python, curl, postman, etc.) >= 20 requests in 60s.
 *    - Rule D (Auth Brute-Force): Account lockout trigger on 5 consecutive failed logins.
 * 3. Strict 30-Minute Anti-Fatigue Cooldown Buffer:
 *    Prevents email flooding / alert fatigue by limiting notification delivery to at most 1 email
 *    per offending entity every 30 minutes, while continuous requests are throttled with HTTP 429.
 * 4. Multi-Channel Security Telemetry:
 *    Dispatches asynchronous HTML security alert email to all active Super Admins,
 *    logs a WARNING record into ActivityLog, and broadcasts live telemetry to the Admin Console via LiveSync.
 */
@Service
public class SecurityAnomalyDetectionService {

    private static final Logger log = LoggerFactory.getLogger(SecurityAnomalyDetectionService.class);

    private static final long WINDOW_DURATION_MS = 60_000L; // 60 Seconds
    private static final long COOLDOWN_DURATION_MS = 60 * 60_000L; // 60 Minutes per offending client
    private static final long GLOBAL_EMAIL_COOLDOWN_MS = 15 * 60_000L; // At most 1 security alert email every 15 minutes globally

    private static final int TRAFFIC_SPIKE_THRESHOLD = 250; // 250 non-polling requests / minute (was 80)
    private static final int THROTTLE_ABUSE_THRESHOLD = 15; // 15 rate limit 429 hits / minute (was 6)
    private static final int BOT_SCRIPT_THRESHOLD = 30; // 30 requests / minute for script UAs (was 20)

    private static final java.util.concurrent.atomic.AtomicLong lastGlobalEmailSentMs = new java.util.concurrent.atomic.AtomicLong(0);

    private final EmailService emailService;
    private final ActivityLogService activityLogService;
    private final LiveSyncService liveSyncService;
    private final UserRepository userRepository;

    // In-memory sliding window traffic counters per client identifier
    private final Map<String, TrafficWindow> trafficWindows = new ConcurrentHashMap<>();

    // Alert timestamp cooldown map to prevent duplicate emails within 60 minutes
    private final Map<String, Long> alertCooldowns = new ConcurrentHashMap<>();

    @Autowired
    public SecurityAnomalyDetectionService(
            EmailService emailService,
            ActivityLogService activityLogService,
            LiveSyncService liveSyncService,
            UserRepository userRepository) {
        this.emailService = emailService;
        this.activityLogService = activityLogService;
        this.liveSyncService = liveSyncService;
        this.userRepository = userRepository;
    }

    private static class TrafficWindow {
        final long windowStartMs;
        final AtomicInteger totalHits = new AtomicInteger(0);
        final AtomicInteger activeHits = new AtomicInteger(0);
        final AtomicInteger throttledHits = new AtomicInteger(0);
        final Set<String> samplePaths = ConcurrentHashMap.newKeySet();
        volatile String lastPath = "";
        volatile String deviceInfo = "Web Client";
        volatile String rawUserAgent = "";
        volatile String clientIp = "127.0.0.1";
        volatile String clientIdentifier = "";

        TrafficWindow(long startMs) {
            this.windowStartMs = startMs;
        }
    }

    /**
     * Checks if a request is a lightweight background polling/telemetry read that should not trigger traffic spike alerts.
     */
    public static boolean isLightweightPollingPath(HttpServletRequest request) {
        if (request == null || !"GET".equalsIgnoreCase(request.getMethod())) return false;
        String uri = request.getRequestURI();
        if (uri == null) return false;
        return uri.startsWith("/api/chat")
                || uri.startsWith("/api/sync")
                || uri.startsWith("/api/notices")
                || uri.startsWith("/api/auth/me")
                || uri.startsWith("/api/auth/profile")
                || uri.startsWith("/api/section-groups");
    }

    /**
     * Records an incoming HTTP request and evaluates anomaly detection rules.
     */
    public void recordRequest(HttpServletRequest request, String clientIp, String clientIdentifier, boolean wasThrottled) {
        if (request == null || clientIdentifier == null || clientIdentifier.isBlank()) return;

        // Skip internal loopback hits to avoid false positives during local SSR or build runs
        if ("127.0.0.1".equals(clientIp) || "::1".equals(clientIp) || "0:0:0:0:0:0:0:1".equals(clientIp)) {
            return;
        }

        long now = System.currentTimeMillis();
        TrafficWindow window = trafficWindows.compute(clientIdentifier, (k, existing) -> {
            if (existing == null || (now - existing.windowStartMs) > WINDOW_DURATION_MS) {
                TrafficWindow fresh = new TrafficWindow(now);
                fresh.clientIp = clientIp != null ? clientIp : "127.0.0.1";
                fresh.clientIdentifier = clientIdentifier;
                return fresh;
            }
            return existing;
        });

        int hits = window.totalHits.incrementAndGet();
        int throttled = wasThrottled ? window.throttledHits.incrementAndGet() : window.throttledHits.get();

        boolean isPolling = isLightweightPollingPath(request);
        // Polling requests never increment activeHits
        int activeHits = isPolling ? window.activeHits.get() : window.activeHits.incrementAndGet();

        String uri = request.getRequestURI();
        window.lastPath = uri != null ? uri : "/";
        if (window.samplePaths.size() < 5) {
            window.samplePaths.add(request.getMethod() + " " + window.lastPath);
        }

        String rawUa = request.getHeader("User-Agent");
        if (rawUa != null && !rawUa.isBlank()) {
            window.rawUserAgent = rawUa;
        }
        window.deviceInfo = ActivityLogService.getDeviceInfo(request);

        // Check Anomaly Detection Rules
        boolean isBot = isKnownAutomationUserAgent(window.rawUserAgent);

        String triggeredRule = null;
        String incidentType = null;

        if (isBot && hits >= BOT_SCRIPT_THRESHOLD) {
            triggeredRule = "SUSPICIOUS_BOT_AUTOMATION";
            incidentType = "Automated Bot / Scraping Tool Detected (" + window.deviceInfo + ")";
        } else if (!isPolling && throttled >= THROTTLE_ABUSE_THRESHOLD) {
            triggeredRule = "PERSISTENT_RATE_LIMIT_ABUSE";
            incidentType = "Persistent Rate-Limit 429 Violation (" + throttled + " blocked in 60s)";
        } else if (!isPolling && activeHits >= TRAFFIC_SPIKE_THRESHOLD && (throttled >= 5 || activeHits >= 400)) {
            triggeredRule = "HIGH_FREQUENCY_TRAFFIC_SPIKE";
            incidentType = "Excessive Traffic Spike (" + activeHits + " hits / 60s)";
        }

        if (triggeredRule != null) {
            handleAnomalyTrigger(triggeredRule, incidentType, window, hits, throttled, request);
        }
    }

    /**
     * Records authentication brute-force attempt lockout (e.g. 5 consecutive failed passwords).
     */
    public void recordAuthBruteForce(User user, String attemptedEmail, HttpServletRequest request) {
        String clientIp = ActivityLogService.getClientIp(request);
        String deviceInfo = ActivityLogService.getDeviceInfo(request);
        String cooldownKey = "auth_bf:" + (attemptedEmail != null ? attemptedEmail.trim().toLowerCase() : clientIp);

        long now = System.currentTimeMillis();
        Long lastAlert = alertCooldowns.get(cooldownKey);
        if (lastAlert != null && (now - lastAlert) < COOLDOWN_DURATION_MS) {
            log.debug("[Security Shield] Auth brute-force alert for {} suppressed by active 30m cooldown.", attemptedEmail);
            return;
        }
        alertCooldowns.put(cooldownKey, now);

        String studentInfo = user != null
                ? String.format("Student: %s (%s • %s)", user.getName(), user.getEmail(), user.getStudentId() != null ? user.getStudentId() : "N/A")
                : "Target Account: " + attemptedEmail;

        String description = String.format(Locale.US,
                "[SECURITY SHIELD] 5 consecutive failed login attempts detected on %s from IP %s (%s). Account locked for 30 minutes.",
                attemptedEmail, clientIp, deviceInfo);

        // 1. Log to ActivityLog
        try {
            String email = user != null ? user.getEmail() : (attemptedEmail != null ? attemptedEmail : "unknown@seu.edu.bd");
            String name = user != null ? user.getName() : "Student";
            String role = user != null && user.getRole() != null ? user.getRole().name() : "STUDENT";
            activityLogService.logActivity(
                    "SECURITY_BRUTE_FORCE",
                    "AUTH",
                    description,
                    email,
                    name,
                    role,
                    clientIp,
                    deviceInfo,
                    "WARNING"
            );
        } catch (Exception ignored) {}

        // 2. Broadcast anonymized telemetry (never expose target email/IP on public SSE)
        liveSyncService.broadcast("security_alert", "auth_brute_force", "ACCOUNT_LOCKED");

        long lastGlobal = lastGlobalEmailSentMs.get();
        boolean allowEmail = (now - lastGlobal) >= GLOBAL_EMAIL_COOLDOWN_MS
                && lastGlobalEmailSentMs.compareAndSet(lastGlobal, now);
        if (allowEmail) {
            // 3. Dispatch Async Security Email to Super Admin
            emailService.notifySuperAdminSecurityAnomaly(
                    "Auth Brute-Force Lockout (5 Failed Attempts)",
                    studentInfo,
                    clientIp,
                    deviceInfo,
                    "/api/auth/login",
                    5,
                    120,
                    "Account Temporarily Locked for 30 Minutes",
                    description
            );
            log.warn("[Security Shield] Dispatched Super Admin security alert for brute-force attack.");
        }
    }

    private void handleAnomalyTrigger(
            String ruleCode,
            String incidentType,
            TrafficWindow window,
            int hits,
            int throttled,
            HttpServletRequest request
    ) {
        long now = System.currentTimeMillis();
        Long lastAlert = alertCooldowns.get(window.clientIdentifier);
        if (lastAlert != null && (now - lastAlert) < COOLDOWN_DURATION_MS) {
            // Under 60-minute cooldown buffer - skip duplicate email to avoid alert fatigue
            log.debug("[Security Shield] Anomaly rule {} for {} suppressed by active 60m cooldown. (Hits: {})",
                    ruleCode, window.clientIdentifier, hits);
            return;
        }

        // Global anti-fatigue cooldown for email delivery (atomic CAS, at most 1 email every 15 minutes)
        long lastGlobal = lastGlobalEmailSentMs.get();
        boolean allowEmail = (now - lastGlobal) >= GLOBAL_EMAIL_COOLDOWN_MS
                && lastGlobalEmailSentMs.compareAndSet(lastGlobal, now);

        // Engage cooldowns (bounded)
        if (alertCooldowns.size() > 2000) {
            long expiry = now - COOLDOWN_DURATION_MS;
            alertCooldowns.entrySet().removeIf(e -> e.getValue() < expiry);
        }
        alertCooldowns.put(window.clientIdentifier, now);

        String actorLabel = resolveActorLabel(window.clientIdentifier);
        String actionTaken = throttled > 0
                ? "Auto-Throttled with HTTP 429 Too Many Requests (" + throttled + " calls blocked)"
                : "Monitored & Rate-Shield Active (HTTP 429 Enforced)";

        String samplePathsStr = String.join(", ", window.samplePaths);
        String details = String.format(Locale.US,
                "[SECURITY SHIELD] %s from %s (%s). %d requests in 60s on endpoints [%s]. Device: %s. Action: %s.",
                incidentType, window.clientIp, actorLabel, hits, samplePathsStr, window.deviceInfo, actionTaken);

        // 1. Log to ActivityLog for immediate Admin Console display
        ActivityLog logEntry = null;
        try {
            String email = window.clientIdentifier.startsWith("u:") ? window.clientIdentifier.substring(2) : "guest@notelagbe";
            logEntry = activityLogService.logActivity(
                    "SECURITY_SPIKE_DETECTED",
                    "SYSTEM",
                    details,
                    email,
                    actorLabel,
                    "CLIENT",
                    window.clientIp,
                    window.deviceInfo,
                    "WARNING"
            );
        } catch (Exception ignored) {}

        // 2. Real-time anonymized LiveSync to Admin Console (no raw IP on SSE stream)
        liveSyncService.broadcast("security_alert", "traffic_spike", "TRAFFIC_SPIKE");

        // 3. Dispatch Asynchronous Security Email to Super Admins (only if global cooldown allows)
        if (allowEmail) {
            emailService.notifySuperAdminSecurityAnomaly(
                    incidentType,
                    actorLabel,
                    window.clientIp,
                    window.deviceInfo,
                    window.lastPath,
                    hits,
                    60,
                    actionTaken,
                    details
            );

            log.warn("[Security Shield] 🚨 Triggered security alert: {} for id={} (ip={}). Super Admin notified.",
                    incidentType, window.clientIdentifier, window.clientIp);
        } else {
            log.info("[Security Shield] Anomaly logged to ActivityLog; email suppressed by global 15m cooldown.");
        }
    }

    private String resolveActorLabel(String identifier) {
        if (identifier != null && identifier.startsWith("u:")) {
            String email = identifier.substring(2).trim();
            if (userRepository != null) {
                try {
                    User u = userRepository.findByEmail(email).orElse(null);
                    if (u != null) {
                        return String.format("%s (%s • ID: %s • %s)",
                                u.getName() != null ? u.getName() : "Student",
                                u.getEmail(),
                                u.getStudentId() != null ? u.getStudentId() : "N/A",
                                u.getRole() != null ? u.getRole().name() : "STUDENT");
                    }
                } catch (Exception ignored) {}
            }
            return "Authenticated User: " + email;
        }
        return "Guest / Unauthenticated Client";
    }

    private boolean isKnownAutomationUserAgent(String rawUa) {
        if (rawUa == null || rawUa.isBlank()) return false;
        String lower = rawUa.toLowerCase(Locale.ROOT);
        return lower.contains("python")
                || lower.contains("curl")
                || lower.contains("postman")
                || lower.contains("sqlmap")
                || lower.contains("nikto")
                || lower.contains("go-http-client")
                || lower.contains("scrapy")
                || lower.contains("wget")
                || lower.contains("apache-httpclient")
                || lower.contains("httpx")
                || lower.contains("aiohttp");
    }

    /**
     * Scheduled memory hygiene: Cleans up idle windows (> 5 mins) and expired cooldowns (> 60 mins).
     * Runs automatically every 5 minutes.
     */
    @Scheduled(fixedRate = 300_000)
    public void cleanupExpiredState() {
        long now = System.currentTimeMillis();
        trafficWindows.entrySet().removeIf(entry -> (now - entry.getValue().windowStartMs) > 300_000L);
        alertCooldowns.entrySet().removeIf(entry -> (now - entry.getValue()) > 3_600_000L); // 1 Hour
    }
}
