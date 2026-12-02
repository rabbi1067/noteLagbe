package com.notelagbe.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Enterprise Rate Limiting & Rapid-Click Shield Filter
 * 1. Rapid Mutation Burst Guard: Drops duplicate mutating requests (POST, PUT, DELETE, PATCH)
 *    within < 350ms per client IP + endpoint to prevent double-clicks and button spamming.
 * 2. Multi-Tier Token Bucket Algorithm (Bucket4j):
 *    - Auth Tier (Login / Register): 15 attempts / min
 *    - Review Tier (/api/reviews): 10 evaluations / min
 *    - Payment Tier (/api/payments): 8 submissions / min
 *    - Financial Waiver Tier (/api/waivers): 10 submissions / min
 *    - Contribution Tier (/api/contributions): 15 submissions / min
 *    - Live Chat Tier (/api/chat): 30 messages / min
 *    - Sync Tier (/api/teachers/sync-cse): 5 requests / min
 *    - General High-Throughput API: 240 requests / min
 * 3. Returns HTTP 429 Too Many Requests with informative English & Bengali messages.
 */
@Component
@Order(1)
public class RateLimitFilter implements Filter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.security.JwtTokenProvider tokenProvider;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.security.UserDetailsServiceImpl userDetailsService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.service.SecurityAnomalyDetectionService securityAnomalyDetectionService;

    // Multi-tier bucket maps with endpoint classification
    private final Map<String, BucketEntry> buckets = new ConcurrentHashMap<>();
    
    // Rapid mutation cooldown map to shield against double-clicking and spam clicking
    private final Map<String, Long> lastMutationTimes = new ConcurrentHashMap<>();

    private static class BucketEntry {
        final Bucket bucket;
        long lastAccessTime;

        BucketEntry(Bucket bucket) {
            this.bucket = bucket;
            this.lastAccessTime = System.currentTimeMillis();
        }
    }

    private Bucket createBucketForTier(String tierKey) {
        Bandwidth limit;

        switch (tierKey) {
            case "auth_reset":
                // Strict recovery tier: 8 attempts / min (prevents email enumeration & OTP brute force)
                limit = Bandwidth.builder().capacity(8).refillGreedy(8, Duration.ofMinutes(1)).build();
                break;
            case "auth_login":
                // Login tier: 40 attempts / min per IP/user (protects brute force while supporting shared campus WiFi & mobile carrier CG-NAT)
                limit = Bandwidth.builder().capacity(40).refillGreedy(40, Duration.ofMinutes(1)).build();
                break;
            case "auth_google":
                // Google SSO tier: 40 attempts / min per IP/user
                limit = Bandwidth.builder().capacity(40).refillGreedy(40, Duration.ofMinutes(1)).build();
                break;
            case "auth_register":
                // Registration tier: 15 attempts / min
                limit = Bandwidth.builder().capacity(15).refillGreedy(15, Duration.ofMinutes(1)).build();
                break;
            case "reviews":
                // Review tier: 15 evaluations / min (anti-spam protection)
                limit = Bandwidth.builder().capacity(15).refillGreedy(15, Duration.ofMinutes(1)).build();
                break;
            case "payments":
                // Payment tier: 12 submissions / min (anti-fraud protection)
                limit = Bandwidth.builder().capacity(12).refillGreedy(12, Duration.ofMinutes(1)).build();
                break;
            case "waivers":
                // Financial waiver tier: 15 submissions / min
                limit = Bandwidth.builder().capacity(15).refillGreedy(15, Duration.ofMinutes(1)).build();
                break;
            case "chat_post":
                // Chat posting tier: 30 messages / min (anti-spam protection)
                limit = Bandwidth.builder().capacity(30).refillGreedy(30, Duration.ofMinutes(1)).build();
                break;
            case "ai":
                // AI Exam Chat tier: 30 requests / min
                limit = Bandwidth.builder().capacity(30).refillGreedy(30, Duration.ofMinutes(1)).build();
                break;
            case "contrib":
                // Mutation tier: 20 submissions / min
                limit = Bandwidth.builder().capacity(20).refillGreedy(20, Duration.ofMinutes(1)).build();
                break;
            case "sync":
                // Intensive sync tier: 5 requests / min
                limit = Bandwidth.builder().capacity(5).refillGreedy(5, Duration.ofMinutes(1)).build();
                break;
            default:
                // General high-throughput API tier: 300 requests / min
                limit = Bandwidth.builder().capacity(300).refillGreedy(300, Duration.ofMinutes(1)).build();
                break;
        }

        return Bucket.builder().addLimit(limit).build();
    }

    @Override
    public void doFilter(ServletRequest servletRequest, ServletResponse servletResponse, FilterChain filterChain)
            throws IOException, ServletException {
        HttpServletRequest request = (HttpServletRequest) servletRequest;
        HttpServletResponse response = (HttpServletResponse) servletResponse;

        String path = request.getRequestURI();
        String method = request.getMethod();

        // CORS Preflight requests must never be rate limited
        if ("OPTIONS".equalsIgnoreCase(method)) {
            filterChain.doFilter(servletRequest, servletResponse);
            return;
        }

        // Whitelist static files, h2 console, uploads, SSE sync streams, chat read polling, and admin read analytics
        if (path.startsWith("/h2-console") ||
            path.startsWith("/static") ||
            path.startsWith("/uploads") ||
            path.startsWith("/api/sync") ||
            (path.startsWith("/api/chat") && "GET".equalsIgnoreCase(method)) ||
            (path.startsWith("/api/admin") && "GET".equalsIgnoreCase(method))) {
            filterChain.doFilter(servletRequest, servletResponse);
            return;
        }

        // Role-based Rate Limit Exemption for Administrative Staff
        // Admins and Managers uploading multiple notes, questions, or performing bulk administrative tasks
        // are completely exempt from rapid mutation shields and rate limiting throttles.
        if (isAdminOrStaff(request)) {
            filterChain.doFilter(servletRequest, servletResponse);
            return;
        }

        String clientIp = getClientIP(request);
        String clientIdentifier = getClientIdentifier(request, clientIp);

        // 1. Rapid Mutation Burst Guard (< 350ms anti-rapid-click shield)
        // Protects against user spam-clicking submit buttons or double-clicking forms.
        // Note: Unauthenticated /api/auth/login and /api/auth/google share CG-NAT/campus WiFi IPs;
        // their client-side 350ms guard + account lockout + Token Bucket protect them without dropping concurrent students on shared WiFi.
        boolean isMutation = "POST".equalsIgnoreCase(method) || "PUT".equalsIgnoreCase(method) ||
                             "DELETE".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method);
        boolean bypassSharedIpBurst = path.equals("/api/auth/login") || path.equals("/api/auth/google");

        if (isMutation && !bypassSharedIpBurst) {
            if (lastMutationTimes.size() > 25_000) {
                long expiry = System.currentTimeMillis() - 60_000L;
                lastMutationTimes.entrySet().removeIf(e -> e.getValue() < expiry);
                if (lastMutationTimes.size() > 25_000) {
                    lastMutationTimes.clear();
                }
            }
            String burstKey = clientIdentifier + ":" + method + ":" + path;
            long now = System.currentTimeMillis();
            Long lastTime = lastMutationTimes.put(burstKey, now);
            if (lastTime != null && (now - lastTime) < 350) {
                if (securityAnomalyDetectionService != null) {
                    securityAnomalyDetectionService.recordRequest(request, clientIp, clientIdentifier, true);
                }
                response.setStatus(429);
                response.setHeader("Retry-After", "1");
                response.setHeader("X-RateLimit-Remaining", "0");
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write(
                        "{\"status\": 429, \"error\": \"Too Many Requests\", \"message\": \"You are clicking too fast! Please slow down and wait a moment before trying again.\", \"bengaliMessage\": \"আপনি খুব দ্রুত ক্লিক করছেন! দয়া করে কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।\", \"retryAfterSeconds\": 1}"
                );
                log.warn("[RateLimit-Burst] Blocked rapid burst clicks: id={}, method={}, path={}, deltaMs={}", clientIdentifier, method, path, (now - lastTime));
                return;
            }
        }

        // 2. Direct loopback GET exemption to keep local Next.js HMR & SSR fast in development
        // Uses actual socket remoteAddr (never spoofable X-Forwarded-For)
        String remoteAddr = request.getRemoteAddr();
        boolean isLocal = "127.0.0.1".equals(remoteAddr)
                || "0:0:0:0:0:0:0:1".equals(remoteAddr)
                || "::1".equals(remoteAddr);
        if (isLocal && !isMutation) {
            filterChain.doFilter(servletRequest, servletResponse);
            return;
        }

        // 3. Multi-tier Token Bucket Enforcement
        if (buckets.size() > 25_000) {
            cleanupIdleBuckets();
            if (buckets.size() > 25_000) {
                // Hard cap against unique-IP flood inside idle window: trim ~20% oldest entries
                int removed = 0;
                int targetRemove = 5_000;
                for (String key : buckets.keySet()) {
                    buckets.remove(key);
                    if (++removed >= targetRemove) break;
                }
            }
        }
        String tierKey = getTierKey(path, method);
        String bucketKey = clientIdentifier + ":" + tierKey;

        BucketEntry entry = buckets.compute(bucketKey, (k, old) -> {
            if (old == null) {
                return new BucketEntry(createBucketForTier(tierKey));
            }
            old.lastAccessTime = System.currentTimeMillis();
            return old;
        });

        ConsumptionProbe probe = entry.bucket.tryConsumeAndReturnRemaining(1);

        if (probe.isConsumed()) {
            if (securityAnomalyDetectionService != null) {
                securityAnomalyDetectionService.recordRequest(request, clientIp, clientIdentifier, false);
            }
            response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));
            filterChain.doFilter(servletRequest, servletResponse);
        } else {
            if (securityAnomalyDetectionService != null) {
                securityAnomalyDetectionService.recordRequest(request, clientIp, clientIdentifier, true);
            }
            long waitForRefillNanos = probe.getNanosToWaitForRefill();
            long waitForRefillSeconds = Math.max(1, waitForRefillNanos / 1_000_000_000L);

            response.setStatus(429);
            response.setHeader("Retry-After", String.valueOf(waitForRefillSeconds));
            response.setHeader("X-RateLimit-Remaining", "0");
            response.setContentType("application/json;charset=UTF-8");
            response.getWriter().write(String.format(
                    "{\"status\": 429, \"error\": \"Too Many Requests\", \"message\": \"Rate limit exceeded. Please wait %d seconds before trying again.\", \"bengaliMessage\": \"অনুরোধের সীমা অতিক্রম করেছে। দয়া করে %d সেকেন্ড অপেক্ষা করে আবার চেষ্টা করুন।\", \"retryAfterSeconds\": %d}",
                    waitForRefillSeconds, waitForRefillSeconds, waitForRefillSeconds
            ));
            log.warn("[RateLimit] Throttled client: ip={}, path={}, tier={}, wait={}s", clientIp, path, tierKey, waitForRefillSeconds);
        }
    }

    private String getTierKey(String path, String method) {
        if (path.startsWith("/api/auth/forgot-password") ||
            path.startsWith("/api/auth/verify-reset-code") ||
            path.startsWith("/api/auth/reset-password")) {
            return "auth_reset";
        }
        if (path.startsWith("/api/auth/login")) return "auth_login";
        if (path.startsWith("/api/auth/google")) return "auth_google";
        if (path.startsWith("/api/auth/register")) return "auth_register";
        if (path.startsWith("/api/auth/me") || path.startsWith("/api/auth/profile") || path.startsWith("/api/auth/student-id/verify")) {
            return "general"; // Reading session profile must not share or deplete the brute-force login bucket!
        }
        if (path.startsWith("/api/auth")) return "auth_general";
        if (path.startsWith("/api/reviews")) return "reviews";
        if (path.startsWith("/api/payments")) return "payments";
        if (path.startsWith("/api/waivers")) return "waivers";
        // ONLY throttles posting of new chat messages:
        if (path.startsWith("/api/chat/messages") && "POST".equalsIgnoreCase(method)) return "chat_post";
        // Reading chat messages, active count, pinned notices gets general capacity:
        if (path.startsWith("/api/chat")) return "general";
        if (path.startsWith("/api/ai")) return "ai";
        if (path.startsWith("/api/contributions")) return "contrib";
        if (path.startsWith("/api/teachers/sync-cse")) return "sync";
        return "general";
    }

    private boolean isAdminOrStaff(HttpServletRequest request) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ") && tokenProvider != null) {
            String token = authHeader.substring(7).trim();
            if (!token.isEmpty() && tokenProvider.validateToken(token)) {
                if (userDetailsService != null) {
                    try {
                        String username = tokenProvider.getUsernameFromToken(token);
                        if (username == null || username.isBlank()) {
                            return false;
                        }
                        var details = userDetailsService.loadUserByUsername(username.trim().toLowerCase());
                        if (!details.isEnabled()) {
                            return false;
                        }
                        if (details instanceof com.notelagbe.security.CustomUserDetails cud && cud.getUser() != null
                                && tokenProvider.getTokenVersionFromToken(token) != cud.getUser().getTokenVersion()) {
                            return false;
                        }
                        return details.getAuthorities().stream().anyMatch(a ->
                                "ROLE_ADMIN".equals(a.getAuthority())
                                        || "ROLE_SUPER_ADMIN".equals(a.getAuthority())
                                        || "ROLE_MANAGER".equals(a.getAuthority()));
                    } catch (Exception ignored) {
                        return false;
                    }
                }
                String roles = tokenProvider.getRolesFromToken(token);
                if (roles != null && (roles.contains("ROLE_ADMIN") || roles.contains("ROLE_SUPER_ADMIN") || roles.contains("ROLE_MANAGER"))) {
                    return true;
                }
            }
        }
        return false;
    }

    private String getClientIdentifier(HttpServletRequest request, String clientIp) {
        String authHeader = request.getHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ") && tokenProvider != null) {
            String token = authHeader.substring(7).trim();
            if (!token.isEmpty() && tokenProvider.validateToken(token)) {
                try {
                    String username = tokenProvider.getUsernameFromToken(token);
                    if (username != null && !username.isBlank()) {
                        return "u:" + username.trim().toLowerCase();
                    }
                } catch (Exception ignored) {}
            }
        }
        return "ip:" + clientIp;
    }

    private String getClientIP(HttpServletRequest request) {
        String remote = sanitizeIpCandidate(request.getRemoteAddr());
        boolean trustedProxy = remote != null && (isLoopbackLiteral(remote) || isInternalSubnet(remote));
        if (!trustedProxy) {
            return remote != null ? remote : "unknown";
        }

        // Priority 1: Cloudflare tunnel (only trust if verified via CF-Ray & trusted local proxy hop)
        String cfRay = request.getHeader("CF-Ray");
        if (cfRay != null && !cfRay.isBlank()) {
            String cfIp = sanitizeIpCandidate(request.getHeader("CF-Connecting-IP"));
            if (cfIp != null && !isLoopbackLiteral(cfIp)) {
                return cfIp;
            }
        }

        // Priority 2: X-Real-IP (Vercel / Nginx reverse proxy forwards true client IP)
        String realIp = sanitizeIpCandidate(request.getHeader("X-Real-IP"));
        if (realIp != null && !isLoopbackLiteral(realIp) && !isInternalSubnet(realIp)) {
            return realIp;
        }

        // Priority 3: X-Forwarded-For (Parse right-to-left: closest untrusted client hop before proxy, preventing header spoofing)
        String xfHeader = request.getHeader("X-Forwarded-For");
        if (xfHeader != null && !xfHeader.isEmpty()) {
            String[] parts = xfHeader.split(",");
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = sanitizeIpCandidate(parts[i]);
                if (candidate != null && !isLoopbackLiteral(candidate) && !isInternalSubnet(candidate)) {
                    return candidate;
                }
            }
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = sanitizeIpCandidate(parts[i]);
                if (candidate != null && !isLoopbackLiteral(candidate)) {
                    return candidate;
                }
            }
        }

        return remote;
    }

    private boolean isInternalSubnet(String ip) {
        if (ip == null) return false;
        return ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("172.16.")
                || ip.startsWith("172.17.") || ip.startsWith("172.18.") || ip.startsWith("172.19.")
                || ip.startsWith("172.2") || ip.startsWith("172.3") || ip.startsWith("169.254.")
                || ip.startsWith("fc00:") || ip.startsWith("fe80:");
    }

    private String sanitizeIpCandidate(String raw) {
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

    private boolean isLoopbackLiteral(String ip) {
        return "127.0.0.1".equals(ip) || "0:0:0:0:0:0:0:1".equals(ip) || "::1".equals(ip);
    }

    /**
     * Scheduled memory purge: Evicts buckets idle for more than 15 minutes and expired mutation timers
     */
    @Scheduled(fixedRate = 600000) // Every 10 minutes
    public void cleanupIdleBuckets() {
        long now = System.currentTimeMillis();
        long maxIdleMs = Duration.ofMinutes(15).toMillis();
        int initialSize = buckets.size();
        buckets.entrySet().removeIf(entry -> (now - entry.getValue().lastAccessTime) > maxIdleMs);
        lastMutationTimes.entrySet().removeIf(entry -> (now - entry.getValue()) > 60000); // 1 minute
        int purged = initialSize - buckets.size();
        if (purged > 0) {
            log.debug("[RateLimit] Cleaned up {} idle rate-limit buckets. Active: {}", purged, buckets.size());
        }
    }
}
