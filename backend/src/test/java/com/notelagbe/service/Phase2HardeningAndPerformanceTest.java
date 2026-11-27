package com.notelagbe.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.controller.AdminController;
import com.notelagbe.dto.AdminAnalyticsDto;
import com.notelagbe.dto.DepartmentResponseDto;
import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.*;
import com.notelagbe.service.review.ReviewModerationService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.cache.CacheManager;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class Phase2HardeningAndPerformanceTest {

    @Mock private UserRepository userRepository;
    @Mock private TeacherRepository teacherRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private ResourceRepository resourceRepository;
    @Mock private PaymentRequestRepository paymentRequestRepository;
    @Mock private ContributionRequestRepository contributionRequestRepository;
    @Mock private WaiverRequestRepository waiverRequestRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private NotificationRepository notificationRepository;
    @Mock private UnlockedCourseRepository unlockedCourseRepository;
    @Mock private SubscriptionRepository subscriptionRepository;
    @Mock private UserCourseReviewRepository userCourseReviewRepository;
    @Mock private LiveSyncService liveSyncService;
    @Mock private NotificationService notificationService;
    @Mock private EmailService emailService;

    @Mock private AdminService adminServiceMock;
    @Mock private PaymentService paymentService;
    @Mock private ContributionService contributionService;
    @Mock private WaiverService waiverService;
    @Mock private ResourceService resourceService;
    @Mock private CourseService courseService;
    @Mock private TeacherService teacherService;
    @Mock private ReviewModerationService reviewModerationService;
    @Mock private AuthService authService;
    @Mock private NoticeService noticeService;
    @Mock private ChatService chatService;
    @Mock private ActivityLogService activityLogService;
    @Mock private SeuFacultySyncService seuFacultySyncService;
    @Mock private CacheManager cacheManager;
    @Mock private HttpServletRequest httpRequest;
    @Mock private PricingCampaignService pricingCampaignService;

    private AdminController buildController() {
        return new AdminController(
                adminServiceMock,
                paymentService,
                contributionService,
                waiverService,
                resourceService,
                courseService,
                teacherService,
                emailService,
                reviewModerationService,
                authService,
                noticeService,
                chatService,
                activityLogService,
                seuFacultySyncService,
                userRepository,
                cacheManager,
                httpRequest,
                pricingCampaignService
        );
    }

    @Test
    void departmentServiceNonBlockingReadReturnsImmediatelyFromSeed() {
        DepartmentService service = new DepartmentService(new ObjectMapper());
        long startNs = System.nanoTime();
        List<DepartmentResponseDto> departments = service.getDepartments(false);
        long elapsedMs = (System.nanoTime() - startNs) / 1_000_000L;

        assertNotNull(departments);
        assertEquals(11, departments.size());
        assertEquals("CSE", departments.get(0).getCode());
        assertTrue(elapsedMs < 500, "Non-forced department read must return immediately without blocking on HTTP");
    }

    @Test
    void adminAnalyticsUsesAggregateAndScalarQueriesInsteadOfFullTableFindAll() {
        AdminService adminService = new AdminService(
                userRepository,
                teacherRepository,
                courseRepository,
                resourceRepository,
                paymentRequestRepository,
                contributionRequestRepository,
                waiverRequestRepository,
                reviewRepository,
                passwordEncoder,
                notificationRepository,
                unlockedCourseRepository,
                subscriptionRepository,
                userCourseReviewRepository,
                liveSyncService,
                notificationService,
                emailService,
                org.mockito.Mockito.mock(ActivityLogRepository.class)
        );

        when(paymentRequestRepository.countAndSumGroupedByStatus()).thenReturn(List.of(
                new Object[]{PaymentStatus.APPROVED, 2L, 400.0},
                new Object[]{PaymentStatus.PENDING, 1L, 200.0},
                new Object[]{PaymentStatus.REJECTED, 1L, 150.0}
        ));
        LocalDateTime now = LocalDateTime.now();
        when(paymentRequestRepository.findAnalyticsRowsByStatus(PaymentStatus.APPROVED)).thenReturn(List.of(
                new Object[]{200.0, PaymentMethod.BKASH, PlanType.SEMESTER_1, now.minusMinutes(10)},
                new Object[]{200.0, PaymentMethod.NAGAD, PlanType.YEAR_1_UNLIMITED, now.minusDays(2)}
        ));
        when(paymentRequestRepository.findTop10ByOrderByCreatedAtDesc()).thenReturn(List.of());

        when(userRepository.countUsersGroupedByRole()).thenReturn(List.of(
                new Object[]{Role.ROLE_STUDENT, 10L},
                new Object[]{Role.ROLE_ADMIN, 2L},
                new Object[]{Role.ROLE_SUPER_ADMIN, 1L}
        ));
        when(userRepository.countByEnabledTrue()).thenReturn(12L);
        when(userRepository.findCreatedAtSince(any())).thenReturn(List.of(now.minusHours(1), now.minusDays(3)));

        when(subscriptionRepository.countByActiveTrue()).thenReturn(3L);
        when(resourceRepository.countResourcesGroupedByTypeAndStatus()).thenReturn(List.of(
                new Object[]{ResourceType.NOTE, ResourceStatus.APPROVED, 5L},
                new Object[]{ResourceType.MID_QUESTION, ResourceStatus.APPROVED, 3L},
                new Object[]{ResourceType.NOTE, ResourceStatus.PENDING, 1L}
        ));
        when(courseRepository.count()).thenReturn(86L);
        when(teacherRepository.count()).thenReturn(40L);
        when(reviewRepository.count()).thenReturn(120L);
        when(waiverRequestRepository.count()).thenReturn(4L);
        when(waiverRequestRepository.countByStatus(PaymentStatus.APPROVED)).thenReturn(2L);

        AdminAnalyticsDto dto = adminService.getAnalyticsData();

        assertEquals(400.0, dto.getTotalRevenue(), 0.001);
        assertEquals(4L, dto.getTotalPayments());
        assertEquals(2L, dto.getApprovedPaymentsCount());
        assertEquals(13L, dto.getTotalUsers());
        assertEquals(12L, dto.getActiveUsersCount());
        assertEquals(3L, dto.getActiveSubscribersCount());
        assertEquals(9L, dto.getTotalResources());
        assertEquals(5L, dto.getTotalNotes());
        assertEquals(3L, dto.getTotalQuestions());
        assertEquals(2L, dto.getApprovedWaiversCount());
        assertEquals(6, dto.getRevenueTrend6Months().size());
        assertEquals(30, dto.getRevenueTrend30Days().size());

        verify(paymentRequestRepository, never()).findAll();
        verify(userRepository, never()).findAll();
        verify(resourceRepository, never()).findAll();
        verify(waiverRequestRepository, never()).findAll();
        verify(subscriptionRepository, never()).findAll();
    }

    @Test
    void adminControllerRejectsMalformedNumbersAndUnsafeUrlsWithBadRequest() {
        AdminController controller = buildController();

        ApiException badCredits = assertThrows(ApiException.class, () ->
                controller.createCourse(Map.of("code", "CSE999", "title", "Test", "credits", "not-a-number")));
        assertEquals(HttpStatus.BAD_REQUEST, badCredits.getStatus());

        ApiException outOfRangeSemester = assertThrows(ApiException.class, () ->
                controller.createCourse(Map.of("code", "CSE999", "title", "Test", "credits", 3.0, "semester", 99)));
        assertEquals(HttpStatus.BAD_REQUEST, outOfRangeSemester.getStatus());

        ApiException ssrfCourseVideo = assertThrows(ApiException.class, () ->
                controller.createCourse(Map.of("code", "CSE999", "title", "Test", "credits", 3.0, "videoUrl", "http://127.0.0.1/internal")));
        assertEquals(HttpStatus.BAD_REQUEST, ssrfCourseVideo.getStatus());

        ApiException jsSchemeVideo = assertThrows(ApiException.class, () ->
                controller.updateTeacherCourseVideo(1L, "CSE141", Map.of("videoUrl", "javascript:alert(1)")));
        assertEquals(HttpStatus.BAD_REQUEST, jsSchemeVideo.getStatus());

        ApiException metadataSsrfVideo = assertThrows(ApiException.class, () ->
                controller.updateTeacherCourseVideo(1L, "CSE141", Map.of("videoUrl", "http://169.254.169.254/latest/meta-data/")));
        assertEquals(HttpStatus.BAD_REQUEST, metadataSsrfVideo.getStatus());
    }

    @Test
    void curriculumAndCatalogJsonFilesKeepAllCseCoursesUnderCseDepartment() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        Path backendJson = Path.of("src/main/resources/data/courses_curriculum.json");
        Path frontendJson = Path.of("../frontend/src/data/courses_catalog.json");

        assertTrue(Files.exists(backendJson), "courses_curriculum.json must exist");
        assertTrue(Files.exists(frontendJson), "courses_catalog.json must exist");

        Set<String> migratedCodes = Set.of("EEE1101", "EEE1102", "EEE2305", "EEE2306");
        List<Map<String, Object>> curriculum = mapper.readValue(backendJson.toFile(), new TypeReference<>() {});
        List<Map<String, Object>> catalog = mapper.readValue(frontendJson.toFile(), new TypeReference<>() {});

        Set<String> seenInCurriculum = new HashSet<>();
        for (Map<String, Object> item : curriculum) {
            String code = String.valueOf(item.get("code"));
            assertEquals("CSE", item.get("department"), "Backend curriculum course " + code + " must belong to CSE");
            if (migratedCodes.contains(code)) seenInCurriculum.add(code);
        }
        assertEquals(migratedCodes, seenInCurriculum);

        Set<String> seenInCatalog = new HashSet<>();
        for (Map<String, Object> item : catalog) {
            String code = String.valueOf(item.get("code"));
            assertEquals("CSE", item.get("department"), "Frontend catalog course " + code + " must belong to CSE");
            if (migratedCodes.contains(code)) seenInCatalog.add(code);
        }
        assertEquals(migratedCodes, seenInCatalog);
        assertTrue(CourseService.compareCoursesNaturally("CSE141", "CSE4XXX") < 0,
                "CSE141 must sort before Batch 72+ placeholder CSE4XXX");
        assertTrue(CourseService.compareCoursesNaturally("CSE4499", "CSE4XXX") < 0,
                "Concrete 4000-level courses must sort before CSE4XXX");
    }

    @Test
    void academicCatalogInitializerReconcilesStaleEeeNonMajorCoursesIntoCse() {
        TeacherCourseRepository teacherCourseRepository = mock(TeacherCourseRepository.class);
        Course eee1101 = new Course();
        eee1101.setCode("EEE1101");
        eee1101.setTitle("Electrical Circuits I");
        eee1101.setDepartment("EEE");

        Course eee1102 = new Course();
        eee1102.setCode("EEE1102");
        eee1102.setTitle("Electrical Circuits I Lab");
        eee1102.setDepartment("EEE");

        Course eee2305 = new Course();
        eee2305.setCode("EEE2305");
        eee2305.setTitle("Electronic Devices and Circuits");
        eee2305.setDepartment("EEE");

        Course eee2306 = new Course();
        eee2306.setCode("EEE2306");
        eee2306.setTitle("Electronic Devices and Circuits Lab");
        eee2306.setDepartment("EEE");

        when(courseRepository.findAll()).thenReturn(List.of(eee1101, eee1102, eee2305, eee2306));
        when(courseRepository.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));

        AcademicCatalogInitializer initializer = new AcademicCatalogInitializer(
                courseRepository,
                teacherRepository,
                teacherCourseRepository,
                resourceRepository,
                seuFacultySyncService,
                new ObjectMapper(),
                cacheManager,
                userRepository,
                passwordEncoder
        );

        initializer.syncCoursesToDatabase();

        assertEquals("CSE", eee1101.getDepartment());
        assertEquals("CSE", eee1102.getDepartment());
        assertEquals("CSE", eee2305.getDepartment());
        assertEquals("CSE", eee2306.getDepartment());
        verify(courseRepository, atLeastOnce()).saveAll(anyList());
    }
}
