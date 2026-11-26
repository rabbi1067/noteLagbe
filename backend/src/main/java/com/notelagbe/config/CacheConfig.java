package com.notelagbe.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCache;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Scheduled;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Configuration
@EnableCaching
public class CacheConfig {

    private static final Logger log = LoggerFactory.getLogger(CacheConfig.class);
    private static final int MAX_ENTRIES_PER_CACHE = 1000;

    public static final String CACHE_COURSES = "courses";
    public static final String CACHE_COURSE_CODES = "course_codes";
    public static final String CACHE_COURSE_DETAILS = "course_details";
    public static final String CACHE_TEACHERS = "teachers";
    public static final String CACHE_TEACHER_DETAILS = "teacher_details";
    public static final String CACHE_TEACHER_COURSES = "teacher_courses";
    public static final String CACHE_NOTICES = "active_notices";
    public static final String CACHE_ADMIN_ANALYTICS = "admin_analytics";
    public static final String CACHE_ADMIN_STATS = "admin_stats";
    public static final String CACHE_COURSE_RESOURCES = "course_resources";
    public static final String CACHE_TEACHER_RESOURCES = "teacher_resources";
    public static final String CACHE_COURSE_REVIEWS = "course_reviews";
    public static final String CACHE_TEACHER_REVIEWS = "teacher_reviews";
    public static final String CACHE_RECENT_REVIEWS = "recent_reviews";
    public static final String CACHE_DUPLICATE_SLOTS = "duplicate_slots";

    private CacheManager activeCacheManager;

    @Bean
    public CacheManager cacheManager() {
        // Bounded FIFO/LRU-capped in-memory cache manager to guard Render 512MB heap against cache bloat
        ConcurrentMapCacheManager manager = new ConcurrentMapCacheManager() {
            @Override
            protected Cache createConcurrentMapCache(String name) {
                ConcurrentMap<Object, Object> boundedStore = new ConcurrentHashMap<>(128);
                Map<Object, Object> lruTracker = new LinkedHashMap<>(128, 0.75f, true);
                return new ConcurrentMapCache(name, boundedStore, true) {
                    @Override
                    public void put(Object key, Object value) {
                        synchronized (lruTracker) {
                            lruTracker.put(key, Boolean.TRUE);
                            if (lruTracker.size() > MAX_ENTRIES_PER_CACHE) {
                                Object eldestKey = lruTracker.keySet().iterator().next();
                                lruTracker.remove(eldestKey);
                                boundedStore.remove(eldestKey);
                            }
                        }
                        super.put(key, value);
                    }

                    @Override
                    public ValueWrapper putIfAbsent(Object key, Object value) {
                        synchronized (lruTracker) {
                            if (!boundedStore.containsKey(key)) {
                                lruTracker.put(key, Boolean.TRUE);
                                if (lruTracker.size() > MAX_ENTRIES_PER_CACHE) {
                                    Object eldestKey = lruTracker.keySet().iterator().next();
                                    lruTracker.remove(eldestKey);
                                    boundedStore.remove(eldestKey);
                                }
                            }
                        }
                        return super.putIfAbsent(key, value);
                    }

                    @Override
                    public void evict(Object key) {
                        synchronized (lruTracker) {
                            lruTracker.remove(key);
                        }
                        super.evict(key);
                    }

                    @Override
                    public void clear() {
                        synchronized (lruTracker) {
                            lruTracker.clear();
                        }
                        super.clear();
                    }
                };
            }
        };
        manager.setCacheNames(Arrays.asList(
                CACHE_COURSES,
                CACHE_COURSE_CODES,
                CACHE_COURSE_DETAILS,
                CACHE_TEACHERS,
                CACHE_TEACHER_DETAILS,
                CACHE_TEACHER_COURSES,
                CACHE_NOTICES,
                CACHE_ADMIN_ANALYTICS,
                CACHE_ADMIN_STATS,
                CACHE_COURSE_RESOURCES,
                CACHE_TEACHER_RESOURCES,
                CACHE_COURSE_REVIEWS,
                CACHE_TEACHER_REVIEWS,
                CACHE_RECENT_REVIEWS,
                CACHE_DUPLICATE_SLOTS
        ));
        this.activeCacheManager = manager;
        log.info("[NoteLagbe Architecture] Enterprise In-Memory Cache Manager initialized for: {}", manager.getCacheNames());
        return manager;
    }

    /**
     * Periodic cache refresh every 30 minutes to ensure background sync freshness
     */
    @Scheduled(fixedRate = 1800000)
    public void evictAllCachesAtIntervals() {
        CacheManager manager = this.activeCacheManager;
        if (manager == null) {
            return;
        }
        for (String cacheName : manager.getCacheNames()) {
            var cache = manager.getCache(cacheName);
            if (cache != null) {
                cache.clear();
            }
        }
        log.debug("[NoteLagbe Cache] Cleared all {} caches on scheduled refresh interval.", manager.getCacheNames().size());
    }
}
