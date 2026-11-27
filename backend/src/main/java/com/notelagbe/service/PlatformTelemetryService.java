package com.notelagbe.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.dto.AdminAnalyticsDto;
import com.notelagbe.entity.TelemetryBucket;
import com.notelagbe.repository.TelemetryBucketRepository;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/**
 * High-throughput, non-blocking HTTP telemetry aggregator with periodic database persistence.
 * Computes real 24h hourly traffic, 30d daily traffic, HTTP status code distribution,
 * latency percentiles (p50/p95/p99), endpoint latencies, and 30-day SLA uptime from DB + live deltas.
 */
@Service
public class PlatformTelemetryService {

    private static final Logger log = LoggerFactory.getLogger(PlatformTelemetryService.class);
    private static final ZoneId DHAKA_ZONE = ZoneId.of("Asia/Dhaka");
    private static final DateTimeFormatter BUCKET_KEY_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH");
    private static final int LATENCY_SAMPLE_CAPACITY = 1024;
    private static final int MAX_IP_TRACKED_PER_HOUR = 10_000;

    private final TelemetryBucketRepository telemetryBucketRepository;
    private final ObjectMapper objectMapper;

    // Live pending deltas accumulated in memory and flushed every 20s to DB
    private final ConcurrentHashMap<String, InMemoryBucketDelta> pendingDeltas = new ConcurrentHashMap<>();
    // Per-hour distinct IPs tracked in memory so unique counts survive across flushes within the hour
    private final ConcurrentHashMap<String, Set<String>> hourlyUniqueIps = new ConcurrentHashMap<>();
    // Lock-free circular buffer of recent API latencies (ms) for real p50/p95/p99 calculation
    private final long[] latencySamples = new long[LATENCY_SAMPLE_CAPACITY];
    private final AtomicInteger latencyWriteIdx = new AtomicInteger(0);
    private final AtomicInteger latencySampleCount = new AtomicInteger(0);

    private final AtomicBoolean dirty = new AtomicBoolean(false);

    public PlatformTelemetryService(TelemetryBucketRepository telemetryBucketRepository, ObjectMapper objectMapper) {
        this.telemetryBucketRepository = telemetryBucketRepository;
        this.objectMapper = objectMapper;
    }

    public static class EndpointAccumulator {
        public long requests;
        public long totalLatencyMs;
        public long errors;

        public EndpointAccumulator() {}
        public EndpointAccumulator(long requests, long totalLatencyMs, long errors) {
            this.requests = requests;
            this.totalLatencyMs = totalLatencyMs;
            this.errors = errors;
        }
    }

    private static class InMemoryBucketDelta {
        final LocalDateTime bucketStartUtc;
        final AtomicLong totalRequests = new AtomicLong();
        final AtomicLong status2xx = new AtomicLong();
        final AtomicLong status3xx = new AtomicLong();
        final AtomicLong status4xx = new AtomicLong();
        final AtomicLong status5xx = new AtomicLong();
        final AtomicLong totalLatencyMs = new AtomicLong();
        final ConcurrentHashMap<String, EndpointAccumulator> endpoints = new ConcurrentHashMap<>();

        InMemoryBucketDelta(LocalDateTime bucketStartUtc) {
            this.bucketStartUtc = bucketStartUtc;
        }
    }

    public static String normalizeEndpointGroup(String uri) {
        if (uri == null || uri.isBlank()) return "/api/other";
        if (uri.startsWith("/api/courses")) return "/api/courses & materials";
        if (uri.startsWith("/api/section-groups")) return "/api/section-groups";
        if (uri.startsWith("/api/advising") || uri.startsWith("/api/academic-calendar")) return "/api/advising & calendar";
        if (uri.startsWith("/api/teachers")) return "/api/teachers & profiles";
        if (uri.startsWith("/api/ai")) return "/api/ai/* (Gemini Inference)";
        if (uri.startsWith("/api/resources")) return "/api/resources/* (Storage)";
        if (uri.startsWith("/api/auth")) return "/api/auth/* (Identity)";
        if (uri.startsWith("/api/chat")) return "/api/chat/* (Campus Live)";
        if (uri.startsWith("/api/admin")) return "/api/admin/* (Console)";
        return "/api/public & core";
    }

    /**
     * Records a single completed API request cleanly with O(1) memory operations.
     */
    public void recordRequest(String uri, int httpStatus, long latencyMs, String clientIp) {
        if (uri == null || !uri.startsWith("/api/")) return;
        // Skip long-lived SSE stream so persistent EventSource connections don't skew latency
        if (uri.startsWith("/api/sync/events")) return;

        LocalDateTime utcHourStart = LocalDateTime.now(ZoneOffset.UTC).withMinute(0).withSecond(0).withNano(0);
        String bucketKey = utcHourStart.format(BUCKET_KEY_FMT);

        InMemoryBucketDelta delta = pendingDeltas.computeIfAbsent(bucketKey, k -> new InMemoryBucketDelta(utcHourStart));
        delta.totalRequests.incrementAndGet();
        delta.totalLatencyMs.addAndGet(Math.max(1L, latencyMs));

        if (httpStatus >= 200 && httpStatus < 300) {
            delta.status2xx.incrementAndGet();
        } else if (httpStatus >= 300 && httpStatus < 400) {
            delta.status3xx.incrementAndGet();
        } else if (httpStatus >= 400 && httpStatus < 500) {
            delta.status4xx.incrementAndGet();
        } else if (httpStatus >= 500) {
            delta.status5xx.incrementAndGet();
        }

        if (clientIp != null && !clientIp.isBlank()) {
            Set<String> ipSet = hourlyUniqueIps.computeIfAbsent(bucketKey, k -> ConcurrentHashMap.newKeySet());
            if (ipSet.size() < MAX_IP_TRACKED_PER_HOUR) {
                ipSet.add(clientIp);
            }
        }

        String group = normalizeEndpointGroup(uri);
        delta.endpoints.compute(group, (k, acc) -> {
            if (acc == null) {
                return new EndpointAccumulator(1L, Math.max(1L, latencyMs), httpStatus >= 500 ? 1L : 0L);
            }
            synchronized (acc) {
                acc.requests++;
                acc.totalLatencyMs += Math.max(1L, latencyMs);
                if (httpStatus >= 500) acc.errors++;
            }
            return acc;
        });

        int idx = Math.abs(latencyWriteIdx.getAndIncrement() % LATENCY_SAMPLE_CAPACITY);
        latencySamples[idx] = Math.max(1L, latencyMs);
        if (latencySampleCount.get() < LATENCY_SAMPLE_CAPACITY) {
            latencySampleCount.incrementAndGet();
        }

        dirty.set(true);
    }

    /**
     * Periodically persists dirty in-memory bucket deltas to the database.
     */
    @Scheduled(fixedDelay = 20000, initialDelay = 15000)
    @PreDestroy
    @Transactional
    public void flushToDatabase() {
        if (!dirty.getAndSet(false) || pendingDeltas.isEmpty()) {
            return;
        }

        List<String> keys = new ArrayList<>(pendingDeltas.keySet());
        for (String key : keys) {
            InMemoryBucketDelta delta = pendingDeltas.remove(key);
            if (delta == null) continue;

            try {
                TelemetryBucket entity = telemetryBucketRepository.findById(key)
                        .orElseGet(() -> new TelemetryBucket(key, delta.bucketStartUtc));

                entity.setTotalRequests(entity.getTotalRequests() + delta.totalRequests.get());
                entity.setStatus2xx(entity.getStatus2xx() + delta.status2xx.get());
                entity.setStatus3xx(entity.getStatus3xx() + delta.status3xx.get());
                entity.setStatus4xx(entity.getStatus4xx() + delta.status4xx.get());
                entity.setStatus5xx(entity.getStatus5xx() + delta.status5xx.get());
                entity.setTotalLatencyMs(entity.getTotalLatencyMs() + delta.totalLatencyMs.get());

                Set<String> liveIps = hourlyUniqueIps.get(key);
                if (liveIps != null) {
                    entity.setUniqueIpsCount(Math.max(entity.getUniqueIpsCount(), liveIps.size()));
                }

                Map<String, EndpointAccumulator> mergedEndpoints = parseEndpointsJson(entity.getEndpointStatsJson());
                delta.endpoints.forEach((ep, acc) -> {
                    long reqs;
                    long lat;
                    long errs;
                    synchronized (acc) {
                        reqs = acc.requests;
                        lat = acc.totalLatencyMs;
                        errs = acc.errors;
                    }
                    mergedEndpoints.merge(ep, new EndpointAccumulator(reqs, lat, errs), (a, b) ->
                            new EndpointAccumulator(a.requests + b.requests, a.totalLatencyMs + b.totalLatencyMs, a.errors + b.errors));
                });

                String json = objectMapper.writeValueAsString(mergedEndpoints);
                if (json.length() <= 3950) {
                    entity.setEndpointStatsJson(json);
                }
                entity.setUpdatedAt(LocalDateTime.now(ZoneOffset.UTC));
                telemetryBucketRepository.save(entity);
            } catch (Exception ex) {
                log.debug("[Telemetry] Deferred flush error for bucket {}: {}", key, ex.getMessage());
            }
        }

        // Prune tracked unique-IP sets older than 2 hours in memory
        String currentHourKey = LocalDateTime.now(ZoneOffset.UTC).withMinute(0).withSecond(0).withNano(0).format(BUCKET_KEY_FMT);
        String prevHourKey = LocalDateTime.now(ZoneOffset.UTC).minusHours(1).withMinute(0).withSecond(0).withNano(0).format(BUCKET_KEY_FMT);
        hourlyUniqueIps.keySet().removeIf(k -> !k.equals(currentHourKey) && !k.equals(prevHourKey));
    }

    private Map<String, EndpointAccumulator> parseEndpointsJson(String json) {
        if (json == null || json.isBlank()) return new LinkedHashMap<>();
        try {
            return objectMapper.readValue(json, new TypeReference<LinkedHashMap<String, EndpointAccumulator>>() {});
        } catch (Exception ignored) {
            return new LinkedHashMap<>();
        }
    }

    /**
     * Populates real DB-backed 24h hourly traffic, 30d daily traffic, HTTP status breakdown,
     * latency percentiles, endpoint performance, and 30d SLA heartbeat into AdminAnalyticsDto.
     */
    public void populateTelemetry(AdminAnalyticsDto dto, List<Object[]> activityLogSamples30d) {
        LocalDateTime nowUtc = LocalDateTime.now(ZoneOffset.UTC);
        LocalDateTime cutoff30dUtc = nowUtc.minusDays(30).withMinute(0).withSecond(0).withNano(0);
        LocalDateTime cutoff24hUtc = nowUtc.minusHours(23).withMinute(0).withSecond(0).withNano(0);

        List<TelemetryBucket> dbBuckets = telemetryBucketRepository
                .findByBucketStartUtcGreaterThanEqualOrderByBucketStartUtcAsc(cutoff30dUtc);

        // Combine persisted DB buckets + in-memory unflushed deltas keyed by UTC bucketKey
        Map<String, TelemetryBucket> combinedByKey = new LinkedHashMap<>();
        if (dbBuckets != null) {
            for (TelemetryBucket b : dbBuckets) {
                TelemetryBucket copy = new TelemetryBucket(b.getBucketKey(), b.getBucketStartUtc());
                copy.setTotalRequests(b.getTotalRequests());
                copy.setStatus2xx(b.getStatus2xx());
                copy.setStatus3xx(b.getStatus3xx());
                copy.setStatus4xx(b.getStatus4xx());
                copy.setStatus5xx(b.getStatus5xx());
                copy.setTotalLatencyMs(b.getTotalLatencyMs());
                copy.setUniqueIpsCount(b.getUniqueIpsCount());
                copy.setEndpointStatsJson(b.getEndpointStatsJson());
                combinedByKey.put(b.getBucketKey(), copy);
            }
        }

        // Overlay live unflushed deltas
        pendingDeltas.forEach((key, delta) -> {
            TelemetryBucket b = combinedByKey.computeIfAbsent(key, k -> new TelemetryBucket(k, delta.bucketStartUtc));
            b.setTotalRequests(b.getTotalRequests() + delta.totalRequests.get());
            b.setStatus2xx(b.getStatus2xx() + delta.status2xx.get());
            b.setStatus3xx(b.getStatus3xx() + delta.status3xx.get());
            b.setStatus4xx(b.getStatus4xx() + delta.status4xx.get());
            b.setStatus5xx(b.getStatus5xx() + delta.status5xx.get());
            b.setTotalLatencyMs(b.getTotalLatencyMs() + delta.totalLatencyMs.get());
            Set<String> liveIps = hourlyUniqueIps.get(key);
            if (liveIps != null) {
                b.setUniqueIpsCount(Math.max(b.getUniqueIpsCount(), liveIps.size()));
            }
        });

        // Also aggregate real DB ActivityLog rows in Asia/Dhaka buckets (fallback for older days before TelemetryBucket capture)
        Map<String, Long> actCountByHourKey = new HashMap<>();
        Map<String, Set<String>> actIpsByHourKey = new HashMap<>();
        Map<LocalDate, Long> actCountByDhakaDate = new HashMap<>();
        Map<LocalDate, Set<String>> actIpsByDhakaDate = new HashMap<>();

        if (activityLogSamples30d != null) {
            for (Object[] row : activityLogSamples30d) {
                if (row == null || row.length < 2 || !(row[0] instanceof LocalDateTime ts)) continue;
                String ip = row[1] instanceof String s ? s : null;
                ZonedDateTime sysZdt = ts.atZone(ZoneId.systemDefault());
                ZonedDateTime dhakaZdt = sysZdt.withZoneSameInstant(DHAKA_ZONE);
                String hKey = sysZdt.withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime()
                        .withMinute(0).withSecond(0).withNano(0).format(BUCKET_KEY_FMT);
                actCountByHourKey.merge(hKey, 1L, Long::sum);
                if (ip != null && !ip.isBlank()) {
                    actIpsByHourKey.computeIfAbsent(hKey, k -> new HashSet<>()).add(ip);
                }
                LocalDate d = dhakaZdt.toLocalDate();
                actCountByDhakaDate.merge(d, 1L, Long::sum);
                if (ip != null && !ip.isBlank()) {
                    actIpsByDhakaDate.computeIfAbsent(d, k -> new HashSet<>()).add(ip);
                }
            }
        }

        // 1. Build 24h Hourly Series (ordered oldest -> newest in Dhaka time)
        List<AdminAnalyticsDto.HourlyTrafficPoint> hourly24h = new ArrayList<>();
        long totalReq24h = 0L;
        long peakUnique24h = 0L;
        long s2xx24h = 0L, s3xx24h = 0L, s4xx24h = 0L, s5xx24h = 0L, latSum24h = 0L, telemetryReq24h = 0L;
        Map<String, EndpointAccumulator> endpointAgg24h = new LinkedHashMap<>();

        LocalDateTime currentHourUtc = nowUtc.withMinute(0).withSecond(0).withNano(0);
        for (int i = 23; i >= 0; i--) {
            LocalDateTime hUtc = currentHourUtc.minusHours(i);
            String hKey = hUtc.format(BUCKET_KEY_FMT);
            ZonedDateTime hDhaka = hUtc.atZone(ZoneOffset.UTC).withZoneSameInstant(DHAKA_ZONE);
            String label = String.format("%02d:00", hDhaka.getHour());

            TelemetryBucket tb = combinedByKey.get(hKey);
            long tbReq = tb != null ? tb.getTotalRequests() : 0L;
            long tbIps = tb != null ? tb.getUniqueIpsCount() : 0L;
            long errCount = tb != null ? (tb.getStatus4xx() + tb.getStatus5xx()) : 0L;
            long avgMs = (tb != null && tbReq > 0) ? Math.round((double) tb.getTotalLatencyMs() / tbReq) : 0L;

            long actReq = actCountByHourKey.getOrDefault(hKey, 0L);
            long actIps = actIpsByHourKey.getOrDefault(hKey, Set.of()).size();

            long finalReq = Math.max(tbReq, actReq);
            long finalIps = Math.max(tbIps, actIps);

            totalReq24h += finalReq;
            if (finalIps > peakUnique24h) peakUnique24h = finalIps;

            if (tb != null) {
                telemetryReq24h += tb.getTotalRequests();
                s2xx24h += tb.getStatus2xx();
                s3xx24h += tb.getStatus3xx();
                s4xx24h += tb.getStatus4xx();
                s5xx24h += tb.getStatus5xx();
                latSum24h += tb.getTotalLatencyMs();
                parseEndpointsJson(tb.getEndpointStatsJson()).forEach((ep, acc) ->
                        endpointAgg24h.merge(ep, acc, (a, b) ->
                                new EndpointAccumulator(a.requests + b.requests, a.totalLatencyMs + b.totalLatencyMs, a.errors + b.errors)));
            }
            InMemoryBucketDelta pending = pendingDeltas.get(hKey);
            if (pending != null) {
                pending.endpoints.forEach((ep, acc) -> {
                    synchronized (acc) {
                        endpointAgg24h.merge(ep, new EndpointAccumulator(acc.requests, acc.totalLatencyMs, acc.errors), (a, b) ->
                                new EndpointAccumulator(a.requests + b.requests, a.totalLatencyMs + b.totalLatencyMs, a.errors + b.errors));
                    }
                });
            }

            hourly24h.add(new AdminAnalyticsDto.HourlyTrafficPoint(label, finalReq, finalIps, errCount, avgMs));
        }

        // If 24h has activity logs prior to telemetry buckets, treat clean ActivityLog events as 2xx
        if (telemetryReq24h == 0 && totalReq24h > 0) {
            s2xx24h = totalReq24h;
        }

        dto.setHourlyTraffic24h(hourly24h);
        dto.setTotalRequests24h(totalReq24h);
        dto.setPeakConcurrentUsers(peakUnique24h);
        dto.setStatus2xxCount(s2xx24h);
        dto.setStatus3xxCount(s3xx24h);
        dto.setStatus4xxCount(s4xx24h);
        dto.setStatus5xxCount(s5xx24h);

        // 2. Real Latency Percentiles
        long avgMs = telemetryReq24h > 0 ? Math.round((double) latSum24h / telemetryReq24h) : 0L;
        int sampleCount = Math.min(latencySampleCount.get(), LATENCY_SAMPLE_CAPACITY);
        long p50 = avgMs, p95 = avgMs, p99 = avgMs;
        if (sampleCount > 0) {
            long[] snapshot = new long[sampleCount];
            System.arraycopy(latencySamples, 0, snapshot, 0, sampleCount);
            Arrays.sort(snapshot);
            p50 = snapshot[Math.min(sampleCount - 1, (int) Math.floor(0.50 * (sampleCount - 1)))];
            p95 = snapshot[Math.min(sampleCount - 1, (int) Math.floor(0.95 * (sampleCount - 1)))];
            p99 = snapshot[Math.min(sampleCount - 1, (int) Math.floor(0.99 * (sampleCount - 1)))];
            if (avgMs == 0) {
                long sum = 0;
                for (long v : snapshot) sum += v;
                avgMs = Math.round((double) sum / sampleCount);
            }
        }
        dto.setAvgLatencyMs24h(avgMs);
        dto.setP50LatencyMs24h(p50);
        dto.setP95LatencyMs24h(p95);
        dto.setP99LatencyMs24h(p99);

        // 3. Build 30-Day Daily Series & SLA Uptime Heartbeat
        Map<LocalDate, long[]> bucketAggByDhakaDate = new HashMap<>(); // [requests, uniqueIpsSumOrMax, status5xx]
        combinedByKey.values().forEach(tb -> {
            if (tb.getBucketStartUtc() == null) return;
            LocalDate d = tb.getBucketStartUtc().atZone(ZoneOffset.UTC).withZoneSameInstant(DHAKA_ZONE).toLocalDate();
            bucketAggByDhakaDate.merge(d, new long[]{tb.getTotalRequests(), tb.getUniqueIpsCount(), tb.getStatus5xx()}, (a, b) ->
                    new long[]{a[0] + b[0], Math.max(a[1], b[1]), a[2] + b[2]});
        });

        LocalDate todayDhaka = LocalDate.now(DHAKA_ZONE);
        DateTimeFormatter dayFmt = DateTimeFormatter.ofPattern("MMM dd");
        List<AdminAnalyticsDto.DailyTrafficPoint> daily30d = new ArrayList<>();
        long totalReqs30d = 0L;
        long total5xx30d = 0L;

        for (int i = 29; i >= 0; i--) {
            LocalDate d = todayDhaka.minusDays(i);
            long[] bStats = bucketAggByDhakaDate.getOrDefault(d, new long[]{0L, 0L, 0L});
            long actReqs = actCountByDhakaDate.getOrDefault(d, 0L);
            long actIps = actIpsByDhakaDate.getOrDefault(d, Set.of()).size();

            long dayReqs = Math.max(bStats[0], actReqs);
            long dayIps = Math.max(bStats[1], actIps);
            long day5xx = bStats[2];

            totalReqs30d += dayReqs;
            total5xx30d += day5xx;

            double uptime = dayReqs > 0 ? Math.max(0.0, Math.min(100.0, ((dayReqs - day5xx) * 100.0) / dayReqs)) : 100.0;
            daily30d.add(new AdminAnalyticsDto.DailyTrafficPoint(
                    d.format(dayFmt),
                    d.toString(),
                    dayReqs,
                    dayIps,
                    day5xx,
                    Math.round(uptime * 100.0) / 100.0
            ));
        }

        dto.setDailyTraffic30d(daily30d);
        dto.setErrors5xxCount30d(total5xx30d);
        double sla30 = totalReqs30d > 0
                ? Math.max(0.0, Math.min(100.0, ((totalReqs30d - total5xx30d) * 100.0) / totalReqs30d))
                : 100.0;
        dto.setSlaUptimePct30d(Math.round(sla30 * 100.0) / 100.0);

        // 4. Endpoint Performance Table (Real data only)
        List<AdminAnalyticsDto.EndpointMetricDto> endpoints = endpointAgg24h.entrySet().stream()
                .filter(e -> e.getValue().requests > 0)
                .sorted((a, b) -> Long.compare(b.getValue().requests, a.getValue().requests))
                .limit(6)
                .map(e -> {
                    long epAvg = Math.round((double) e.getValue().totalLatencyMs / e.getValue().requests);
                    String statusLabel = epAvg <= 150 ? "Optimal" : (epAvg <= 500 ? "Normal" : "Elevated");
                    return new AdminAnalyticsDto.EndpointMetricDto(
                            e.getKey(), epAvg, e.getValue().requests, e.getValue().errors, statusLabel);
                })
                .toList();
        dto.setEndpointMetrics(endpoints);

        // Ensure cutoff24hUtc stays referenced cleanly
        if (log.isTraceEnabled()) {
            log.trace("Computed telemetry since {}", cutoff24hUtc);
        }
    }
}
