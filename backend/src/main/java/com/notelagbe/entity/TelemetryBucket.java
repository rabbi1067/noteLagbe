package com.notelagbe.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * Hourly persisted HTTP traffic & latency telemetry bucket (stored in UTC hour buckets).
 * Aggregated asynchronously from live API requests so request latency stays unaffected.
 */
@Entity
@Table(name = "telemetry_buckets", indexes = {
    @Index(name = "idx_telemetry_bucket_start", columnList = "bucketStartUtc")
})
public class TelemetryBucket {

    @Id
    @Column(length = 24, nullable = false, unique = true)
    private String bucketKey; // e.g. "2026-11-27T04" (UTC)

    @Column(nullable = false)
    private LocalDateTime bucketStartUtc;

    @Column(nullable = false)
    private long totalRequests = 0L;

    @Column(nullable = false)
    private long status2xx = 0L;

    @Column(nullable = false)
    private long status3xx = 0L;

    @Column(nullable = false)
    private long status4xx = 0L;

    @Column(nullable = false)
    private long status5xx = 0L;

    @Column(nullable = false)
    private long totalLatencyMs = 0L;

    @Column(nullable = false)
    private long uniqueIpsCount = 0L;

    @Column(length = 4000)
    private String endpointStatsJson;

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public TelemetryBucket() {}

    public TelemetryBucket(String bucketKey, LocalDateTime bucketStartUtc) {
        this.bucketKey = bucketKey;
        this.bucketStartUtc = bucketStartUtc;
    }

    public String getBucketKey() { return bucketKey; }
    public void setBucketKey(String bucketKey) { this.bucketKey = bucketKey; }

    public LocalDateTime getBucketStartUtc() { return bucketStartUtc; }
    public void setBucketStartUtc(LocalDateTime bucketStartUtc) { this.bucketStartUtc = bucketStartUtc; }

    public long getTotalRequests() { return totalRequests; }
    public void setTotalRequests(long totalRequests) { this.totalRequests = totalRequests; }

    public long getStatus2xx() { return status2xx; }
    public void setStatus2xx(long status2xx) { this.status2xx = status2xx; }

    public long getStatus3xx() { return status3xx; }
    public void setStatus3xx(long status3xx) { this.status3xx = status3xx; }

    public long getStatus4xx() { return status4xx; }
    public void setStatus4xx(long status4xx) { this.status4xx = status4xx; }

    public long getStatus5xx() { return status5xx; }
    public void setStatus5xx(long status5xx) { this.status5xx = status5xx; }

    public long getTotalLatencyMs() { return totalLatencyMs; }
    public void setTotalLatencyMs(long totalLatencyMs) { this.totalLatencyMs = totalLatencyMs; }

    public long getUniqueIpsCount() { return uniqueIpsCount; }
    public void setUniqueIpsCount(long uniqueIpsCount) { this.uniqueIpsCount = uniqueIpsCount; }

    public String getEndpointStatsJson() { return endpointStatsJson; }
    public void setEndpointStatsJson(String endpointStatsJson) { this.endpointStatsJson = endpointStatsJson; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
