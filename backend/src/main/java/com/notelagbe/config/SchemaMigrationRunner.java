package com.notelagbe.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.util.List;
import java.util.Map;

/**
 * Ensures legacy database constraints match updated entity mappings cleanly.
 * Specifically, Hibernate's ddl-auto=update does not drop the old 2-column unique index
 * (user_id, course_id) on unlocked_courses when transitioning to faculty-scoped gifts.
 */
@Component
@Order(0)
public class SchemaMigrationRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationRunner.class);

    private final DataSource dataSource;
    private final JdbcTemplate jdbcTemplate;

    public SchemaMigrationRunner(DataSource dataSource, JdbcTemplate jdbcTemplate) {
        this.dataSource = dataSource;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        try (Connection conn = dataSource.getConnection()) {
            String product = conn.getMetaData().getDatabaseProductName().toLowerCase();
            if (product.contains("mysql") || product.contains("tidb") || product.contains("mariadb")) {
                migrateMySqlUnlockedCoursesIndexes();
            } else if (product.contains("h2")) {
                migrateH2UnlockedCoursesConstraints();
            }
            migrateEntityColumnsAndDefaults();
            linkMissingContributionUploaders();
            migrateFeedbackAndNotesColumns();
            migrateSectionGroupsTable();
        } catch (Exception e) {
            log.debug("Schema migration check skipped/completed: {}", e.getMessage());
        }
    }

    private void executeSafeDDL(String sql) {
        try {
            jdbcTemplate.execute(sql);
        } catch (Exception e) {
            log.debug("Safe DDL note: {} ({})", sql, e.getMessage());
        }
    }

    private void migrateEntityColumnsAndDefaults() {
        // 1. Teachers columns and default data
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS youtube_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS on_leave BOOLEAN NOT NULL DEFAULT FALSE");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS category VARCHAR(32) NOT NULL DEFAULT 'FULL_TIME_FACULTY'");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS department VARCHAR(64) NOT NULL DEFAULT 'CSE'");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS image VARCHAR(500) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS initial VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS designation VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS room VARCHAR(100) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS phone VARCHAR(100) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS ext VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS email VARCHAR(255) NULL");

        // Fallbacks for standard MySQL / TiDB variants that don't support IF NOT EXISTS on ADD COLUMN
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN youtube_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN on_leave BOOLEAN NOT NULL DEFAULT FALSE");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN category VARCHAR(32) NOT NULL DEFAULT 'FULL_TIME_FACULTY'");
        executeSafeDDL("ALTER TABLE teachers ADD COLUMN department VARCHAR(64) NOT NULL DEFAULT 'CSE'");

        executeSafeDDL("UPDATE teachers SET on_leave = FALSE WHERE on_leave IS NULL");
        executeSafeDDL("UPDATE teachers SET category = 'FULL_TIME_FACULTY' WHERE category IS NULL OR category = ''");
        executeSafeDDL("UPDATE teachers SET department = 'CSE' WHERE department IS NULL OR department = ''");

        // 2. Users columns and default data
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS lockout_until DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_otp_hash VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_otp_expiry DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_otp_attempts INT DEFAULT 0");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_otp_last_sent_at DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS chat_blocked BOOLEAN NOT NULL DEFAULT FALSE");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS enabled BOOLEAN NOT NULL DEFAULT TRUE");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS student_id VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expiry DATETIME NULL");

        // Fallbacks for standard MySQL / TiDB variants
        executeSafeDDL("ALTER TABLE users ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0");
        executeSafeDDL("ALTER TABLE users ADD COLUMN lockout_until DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN reset_otp_hash VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN reset_otp_expiry DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN reset_otp_attempts INT DEFAULT 0");
        executeSafeDDL("ALTER TABLE users ADD COLUMN reset_otp_last_sent_at DATETIME NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN chat_blocked BOOLEAN NOT NULL DEFAULT FALSE");
        executeSafeDDL("ALTER TABLE users ADD COLUMN phone VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN address TEXT NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN avatar_url TEXT NULL");
        executeSafeDDL("ALTER TABLE users ADD COLUMN enabled BOOLEAN NOT NULL DEFAULT TRUE");
        executeSafeDDL("ALTER TABLE users ADD COLUMN student_id VARCHAR(50) NULL");

        executeSafeDDL("UPDATE users SET failed_login_attempts = 0 WHERE failed_login_attempts IS NULL");
        executeSafeDDL("UPDATE users SET enabled = TRUE WHERE enabled IS NULL");
        executeSafeDDL("UPDATE users SET chat_blocked = FALSE WHERE chat_blocked IS NULL");
        executeSafeDDL("UPDATE users SET role = 'ROLE_STUDENT' WHERE role IS NULL OR role = ''");

        // 3. Courses columns and default data
        executeSafeDDL("ALTER TABLE courses ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE courses ADD COLUMN IF NOT EXISTS department VARCHAR(50) DEFAULT 'CSE'");
        executeSafeDDL("ALTER TABLE courses ADD COLUMN IF NOT EXISTS elective_group VARCHAR(10) NULL");
        executeSafeDDL("ALTER TABLE courses ADD COLUMN IF NOT EXISTS prerequisite VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE courses ADD COLUMN IF NOT EXISTS is_lab BOOLEAN DEFAULT FALSE");

        executeSafeDDL("ALTER TABLE courses ADD COLUMN video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE courses ADD COLUMN department VARCHAR(50) DEFAULT 'CSE'");

        executeSafeDDL("UPDATE courses SET department = 'CSE' WHERE department IS NULL OR department = ''");

        // 4. Resources columns and default data
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS preview_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS file_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS semester_name VARCHAR(100) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS academic_year INT DEFAULT 2025");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS department VARCHAR(50) DEFAULT 'CSE'");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'APPROVED'");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN IF NOT EXISTS type VARCHAR(32) DEFAULT 'NOTE'");

        executeSafeDDL("ALTER TABLE resources ADD COLUMN video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN preview_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN semester_name VARCHAR(100) NULL");
        executeSafeDDL("ALTER TABLE resources ADD COLUMN department VARCHAR(50) DEFAULT 'CSE'");

        executeSafeDDL("UPDATE resources SET status = 'APPROVED' WHERE status IS NULL OR status = ''");
        executeSafeDDL("UPDATE resources SET type = 'NOTE' WHERE type IS NULL OR type = ''");
        executeSafeDDL("UPDATE resources SET department = 'CSE' WHERE department IS NULL OR department = ''");

        // 5. Teacher Courses columns
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN IF NOT EXISTS section VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN IF NOT EXISTS schedule_info VARCHAR(255) NULL");
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN video_url VARCHAR(1000) NULL");
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN section VARCHAR(50) NULL");
        executeSafeDDL("ALTER TABLE teacher_courses ADD COLUMN schedule_info VARCHAR(255) NULL");
    }

    private void linkMissingContributionUploaders() {
        try {
            jdbcTemplate.execute(
                "UPDATE resources r " +
                "INNER JOIN contribution_requests cr ON cr.resource_id = r.id " +
                "SET r.uploader_id = cr.user_id " +
                "WHERE r.uploader_id IS NULL AND cr.user_id IS NOT NULL"
            );
        } catch (Exception e) {
            try {
                jdbcTemplate.execute(
                    "UPDATE resources SET uploader_id = " +
                    "(SELECT user_id FROM contribution_requests WHERE contribution_requests.resource_id = resources.id) " +
                    "WHERE uploader_id IS NULL AND id IN (SELECT resource_id FROM contribution_requests WHERE resource_id IS NOT NULL)"
                );
            } catch (Exception ignored) {}
        }
    }

    private void migrateFeedbackAndNotesColumns() {
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests MODIFY COLUMN admin_feedback TEXT");
            log.info("Migrated contribution_requests.admin_feedback to TEXT");
        } catch (Exception e) {
            log.debug("admin_feedback TEXT migration skipped/completed: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests MODIFY COLUMN requested_course1_id BIGINT NULL");
            log.info("Migrated contribution_requests.requested_course1_id to NULLABLE");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE contribution_requests ALTER COLUMN requested_course1_id SET NULL");
            } catch (Exception ignored) {}
            log.debug("requested_course1_id NULL migration: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests MODIFY COLUMN requested_course2_id BIGINT NULL");
            log.info("Migrated contribution_requests.requested_course2_id to NULLABLE");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE contribution_requests ALTER COLUMN requested_course2_id SET NULL");
            } catch (Exception ignored) {}
            log.debug("requested_course2_id NULL migration: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests MODIFY COLUMN requested_teacher1_id BIGINT NULL");
        } catch (Exception ignored) {}
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests MODIFY COLUMN requested_teacher2_id BIGINT NULL");
        } catch (Exception ignored) {}
        try {
            jdbcTemplate.execute("ALTER TABLE contribution_requests ADD COLUMN IF NOT EXISTS reward_type VARCHAR(32) DEFAULT 'INSTANT_2_COURSES'");
            log.info("Ensured contribution_requests.reward_type column exists");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE contribution_requests ADD COLUMN reward_type VARCHAR(32) DEFAULT 'INSTANT_2_COURSES'");
            } catch (Exception ignored) {}
        }
        try {
            jdbcTemplate.execute(
                "CREATE TABLE IF NOT EXISTS credit_transactions (" +
                "id BIGINT AUTO_INCREMENT PRIMARY KEY, " +
                "user_id BIGINT NOT NULL, " +
                "amount INT NOT NULL, " +
                "remaining_amount INT NOT NULL DEFAULT 0, " +
                "type VARCHAR(32) NOT NULL, " +
                "description TEXT, " +
                "reference_id BIGINT, " +
                "expires_at DATETIME NULL, " +
                "created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                "INDEX idx_credit_user_id (user_id), " +
                "INDEX idx_credit_expires_at (expires_at)" +
                ")"
            );
            log.info("Verified credit_transactions table structure");
        } catch (Exception e) {
            log.debug("credit_transactions table creation skipped: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE waiver_requests MODIFY COLUMN admin_notes TEXT");
            log.info("Migrated waiver_requests.admin_notes to TEXT");
        } catch (Exception e) {
            log.debug("admin_notes TEXT migration skipped/completed: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE payment_requests MODIFY COLUMN admin_notes TEXT");
            log.info("Migrated payment_requests.admin_notes to TEXT");
        } catch (Exception e) {
            log.debug("payment admin_notes TEXT migration skipped/completed: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE resources MODIFY COLUMN file_url VARCHAR(1000) NULL");
            log.info("Migrated resources.file_url to NULLABLE");
        } catch (Exception e) {
            log.debug("file_url NULL migration skipped/completed: {}", e.getMessage());
        }
        try {
            jdbcTemplate.execute("ALTER TABLE resources ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
            log.info("Ensured resources.video_url column exists");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE resources ADD COLUMN video_url VARCHAR(1000) NULL");
            } catch (Exception ignored) {}
        }
        try {
            jdbcTemplate.execute("ALTER TABLE teachers ADD COLUMN IF NOT EXISTS youtube_url VARCHAR(1000) NULL");
            log.info("Ensured teachers.youtube_url column exists");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE teachers ADD COLUMN youtube_url VARCHAR(1000) NULL");
            } catch (Exception ignored) {}
        }
        try {
            jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
            log.info("Ensured courses.video_url column exists");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN video_url VARCHAR(1000) NULL");
            } catch (Exception ignored) {}
        }
        try {
            jdbcTemplate.execute("ALTER TABLE teacher_courses ADD COLUMN IF NOT EXISTS video_url VARCHAR(1000) NULL");
            log.info("Ensured teacher_courses.video_url column exists");
        } catch (Exception e) {
            try {
                jdbcTemplate.execute("ALTER TABLE teacher_courses ADD COLUMN video_url VARCHAR(1000) NULL");
            } catch (Exception ignored) {}
        }
        try {
            jdbcTemplate.execute(
                "CREATE TABLE IF NOT EXISTS offered_sections (" +
                "id BIGINT AUTO_INCREMENT PRIMARY KEY, " +
                "course_code VARCHAR(30) NOT NULL, " +
                "section_number VARCHAR(20) NOT NULL, " +
                "course_title VARCHAR(200), " +
                "credits DOUBLE DEFAULT 3.0, " +
                "faculty_initial VARCHAR(30), " +
                "faculty_name VARCHAR(150), " +
                "available_seats INT DEFAULT 40, " +
                "schedule_text VARCHAR(500), " +
                "schedule_json TEXT, " +
                "semester VARCHAR(50) NOT NULL DEFAULT 'Spring 2026', " +
                "uploaded_by_user_id BIGINT, " +
                "uploader_role VARCHAR(30) DEFAULT 'SYSTEM', " +
                "expires_at DATETIME NULL, " +
                "created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                "updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                "INDEX idx_offered_sections_course (course_code), " +
                "INDEX idx_offered_sections_semester (semester), " +
                "UNIQUE KEY idx_offered_sections_unique (course_code, section_number, semester)" +
                ")"
            );
            log.info("Verified offered_sections table structure");
        } catch (Exception e) {
            log.debug("offered_sections table creation skipped: {}", e.getMessage());
        }
    }

    private void migrateMySqlUnlockedCoursesIndexes() {
        try {
            // Ensure supporting non-unique indexes exist so FK constraints remain valid when dropping legacy unique index
            try {
                jdbcTemplate.execute("CREATE INDEX idx_unlocked_courses_user ON unlocked_courses (user_id)");
            } catch (Exception ignored) {}
            try {
                jdbcTemplate.execute("CREATE INDEX idx_unlocked_courses_course ON unlocked_courses (course_id)");
            } catch (Exception ignored) {}

            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT INDEX_NAME, GROUP_CONCAT(LOWER(COLUMN_NAME) ORDER BY SEQ_IN_INDEX SEPARATOR ',') AS cols " +
                    "FROM INFORMATION_SCHEMA.STATISTICS " +
                    "WHERE TABLE_SCHEMA = DATABASE() AND LOWER(TABLE_NAME) = 'unlocked_courses' AND NON_UNIQUE = 0 AND INDEX_NAME <> 'PRIMARY' " +
                    "GROUP BY INDEX_NAME"
            );
            for (Map<String, Object> row : rows) {
                String indexName = String.valueOf(row.get("INDEX_NAME"));
                String cols = String.valueOf(row.get("cols"));
                if ("user_id,course_id".equals(cols) || "course_id,user_id".equals(cols)) {
                    jdbcTemplate.execute("ALTER TABLE unlocked_courses DROP INDEX `" + indexName.replace("`", "") + "`");
                    log.info("Dropped legacy unique index '{}' on unlocked_courses(user_id, course_id)", indexName);
                }
            }
        } catch (Exception e) {
            log.warn("Could not inspect/drop legacy MySQL unique index on unlocked_courses: {}", e.getMessage());
        }
    }

    private void migrateH2UnlockedCoursesConstraints() {
        try {
            List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                    "SELECT tc.CONSTRAINT_NAME, LISTAGG(LOWER(kcu.COLUMN_NAME), ',') WITHIN GROUP (ORDER BY kcu.ORDINAL_POSITION) AS cols " +
                    "FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc " +
                    "JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME AND tc.TABLE_NAME = kcu.TABLE_NAME " +
                    "WHERE LOWER(tc.TABLE_NAME) = 'unlocked_courses' AND tc.CONSTRAINT_TYPE = 'UNIQUE' " +
                    "GROUP BY tc.CONSTRAINT_NAME"
            );
            for (Map<String, Object> row : rows) {
                String constraintName = String.valueOf(row.get("CONSTRAINT_NAME"));
                String cols = String.valueOf(row.get("cols"));
                if ("user_id,course_id".equals(cols) || "course_id,user_id".equals(cols)) {
                    jdbcTemplate.execute("ALTER TABLE unlocked_courses DROP CONSTRAINT \"" + constraintName.replace("\"", "") + "\"");
                    log.info("Dropped legacy H2 unique constraint '{}' on unlocked_courses", constraintName);
                }
            }
        } catch (Exception e) {
            log.debug("H2 unique constraint check skipped: {}", e.getMessage());
        }
    }

    private void migrateSectionGroupsTable() {
        try {
            executeSafeDDL(
                "CREATE TABLE IF NOT EXISTS section_groups (" +
                "id VARCHAR(64) NOT NULL PRIMARY KEY, " +
                "department VARCHAR(30) NOT NULL DEFAULT 'CSE', " +
                "course_code VARCHAR(30) NOT NULL, " +
                "section_number VARCHAR(20) NOT NULL, " +
                "full_section_code VARCHAR(60) NOT NULL, " +
                "course_title VARCHAR(200) NULL, " +
                "semester VARCHAR(50) NOT NULL DEFAULT 'Fall 2026', " +
                "faculty_initial VARCHAR(30) NULL, " +
                "faculty_name VARCHAR(150) NULL, " +
                "faculty_email VARCHAR(150) NULL, " +
                "faculty_avatar VARCHAR(300) NULL, " +
                "group_platform VARCHAR(30) NOT NULL DEFAULT 'whatsapp', " +
                "group_link VARCHAR(500) NOT NULL, " +
                "description VARCHAR(500) NULL, " +
                "member_count INT DEFAULT 0, " +
                "is_verified BOOLEAN DEFAULT TRUE, " +
                "expires_at VARCHAR(100) NULL, " +
                "created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                "updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, " +
                "INDEX idx_section_groups_course (course_code), " +
                "INDEX idx_section_groups_semester (semester), " +
                "INDEX idx_section_groups_dept (department), " +
                "INDEX idx_section_groups_faculty (faculty_initial)" +
                ")"
            );
            log.info("Verified section_groups table structure on TiDB Cloud database");
        } catch (Exception e) {
            log.debug("section_groups table migration note: {}", e.getMessage());
        }
    }
}
