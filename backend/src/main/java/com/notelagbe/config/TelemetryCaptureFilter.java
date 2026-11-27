package com.notelagbe.config;

import com.notelagbe.service.PlatformTelemetryService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Non-blocking API telemetry filter capturing response status codes, latency, and unique IPs.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 2)
public class TelemetryCaptureFilter extends OncePerRequestFilter {

    @Autowired(required = false)
    private PlatformTelemetryService telemetryService;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri == null || !uri.startsWith("/api/") || uri.startsWith("/api/sync/events");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        long startNs = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            if (telemetryService != null && !"OPTIONS".equalsIgnoreCase(request.getMethod())) {
                long durationMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
                String ip = resolveIp(request);
                telemetryService.recordRequest(request.getRequestURI(), response.getStatus(), durationMs, ip);
            }
        }
    }

    private String resolveIp(HttpServletRequest request) {
        String cfIp = request.getHeader("CF-Connecting-IP");
        if (cfIp != null && !cfIp.isBlank()) return cfIp.trim();
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) return realIp.trim();
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
