package com.notelagbe.repository;

import com.notelagbe.entity.TelemetryBucket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface TelemetryBucketRepository extends JpaRepository<TelemetryBucket, String> {
    List<TelemetryBucket> findByBucketStartUtcGreaterThanEqualOrderByBucketStartUtcAsc(LocalDateTime cutoffUtc);
}
