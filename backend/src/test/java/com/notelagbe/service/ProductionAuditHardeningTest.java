package com.notelagbe.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.dto.AdminAnalyticsDto;
import com.notelagbe.dto.CourseSearchResponse;
import com.notelagbe.entity.*;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.cache.CacheManager;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ProductionAuditHardeningTest {

    @Mock private JavaMailSender mailSender;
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
    @Mock private TeacherCourseRepository teacherCourseRepository;
    @Mock private OfferedSectionRepository offeredSectionRepository;
    @Mock private CreditTransactionRepository creditTransactionRepository;
    @Mock private LiveSyncService liveSyncService;
    @Mock private NotificationService notificationService;
    @Mock private CloudinaryService cloudinaryService;
    @Mock private CloudflareR2Service r2Service;
    @Mock private ResourceDuplicateService resourceDuplicateService;
    @Mock private SubscriptionService subscriptionService;
    @Mock private InputSanitizationService inputSanitizationService;
    @Mock private PricingCampaignService pricingCampaignService;
    @Mock private CacheManager cacheManager;
    @Mock private FileOptimizationService fileOptimizationService;
    @Mock private DepartmentRepository departmentRepository;
    @Mock private SystemSettingRepository systemSettingRepository;

    static class CapturingEmailService extends EmailService {
        final List<Map<String, Object>> payloads = new ArrayList<>();

        CapturingEmailService(SystemSettingRepository repo, JavaMailSender sender) {
            super(repo, sender);
        }

        @Override
        @SuppressWarnings("unchecked")
        protected HttpResponse<String> postJson(String url, Map<String, String> headers, Map<String, Object> payload) {
            payloads.add(payload);
            HttpResponse<String> resp = mock(HttpResponse.class);
            when(resp.statusCode()).thenReturn(201);
            lenient().when(resp.body()).thenReturn("{\"messageId\":\"<ok>\"}");
            return resp;
        }
    }

    private CapturingEmailService createConfiguredEmailService() {
        Map<String, SystemSetting> store = new HashMap<>();
        SystemSettingRepository repo = mock(SystemSettingRepository.class);
        lenient().when(repo.findBySettingKey(anyString())).thenAnswer(inv -> Optional.ofNullable(store.get(inv.<String>getArgument(0))));
        lenient().when(repo.save(any(SystemSetting.class))).thenAnswer(inv -> {
            SystemSetting s = inv.getArgument(0);
            store.put(s.getSettingKey(), s);
            return s;
        });

        CapturingEmailService svc = new CapturingEmailService(repo, mailSender);
        svc.saveEmailConfig("BREVO", "notelagbe.seu@gmail.com", "NoteLagbe SEU", null, null, "xkeysib-test-secret", false);
        return svc;
    }

    @Test
    void allSevenStudentEmailTemplatesFormatAndRenderHtmlWithoutFormatExceptions() {
        CapturingEmailService emailService = createConfiguredEmailService();

        User student = new User();
        student.setId(10L);
        student.setName("Tasnim Akter");
        student.setEmail("tasnim@seu.edu.bd");

        emailService.sendPaymentApprovalEmail(student, PlanType.SEMESTER_2, 149.0, "TRX8899", 12, false);
        emailService.sendWaiverApprovalEmail(student, 6);
        emailService.sendCourseGiftEmail(student, "CSE347", "Software Engineering", "AMS", 6, "Outstanding note!");
        emailService.sendStudentWelcomeEmail(student);
        emailService.sendContributionApprovalEmail(student, "CSE241 Midterm Solution", "CSE241", "CSE341", "CSE347", "Verified clean PDF");
        emailService.sendPaymentSubmissionPendingEmail(student, PlanType.SEMESTER_1, 99.0, "TRX1001", PaymentMethod.BKASH, "01712345678");
        emailService.sendPaymentRejectionEmail(student, PlanType.SEMESTER_1, 99.0, "TRX1002", PaymentMethod.NAGAD, "Transaction ID mismatch");

        assertEquals(7, emailService.payloads.size(), "All 7 student email flows must format and dispatch HTML without throwing");
        for (Map<String, Object> payload : emailService.payloads) {
            Object html = payload.get("htmlContent");
            assertNotNull(html);
            String rendered = html.toString();
            assertTrue(rendered.contains("width=\"100%\""), "Rendered CSS percentage must remain intact in HTML");
            assertTrue(rendered.contains("https://www.facebook.com/profile.php?id=61596670302773"),
                    "Email footer must include official NoteLagbe Facebook Page");
            assertTrue(rendered.contains("info.notelagbe@gmail.com"),
                    "Email footer must include official NoteLagbe support email");
            String lower = rendered.toLowerCase();
            assertFalse(lower.contains("fazleyrabbi") || lower.contains("rabbi1067") || lower.contains("founder"),
                    "Email footer must not expose personal founder name or social links");
        }
    }

    @Test
    void emailServiceBlocksSsrfRelayHostLiterals() {
        CapturingEmailService emailService = createConfiguredEmailService();

        assertThrows(ApiException.class, () ->
                emailService.saveEmailConfig("VERCEL_RELAY", "n@seu.edu.bd", "NoteLagbe", "https://localhost:3000/api/mail", null, "secret", false));
        assertThrows(ApiException.class, () ->
                emailService.saveEmailConfig("VERCEL_RELAY", "n@seu.edu.bd", "NoteLagbe", "https://169.254.169.254/latest/meta-data", null, "secret", false));
        assertThrows(ApiException.class, () ->
                emailService.saveEmailConfig("VERCEL_RELAY", "n@seu.edu.bd", "NoteLagbe", "https://10.0.0.5/relay", null, "secret", false));
    }

    @Test
    void deleteStaffRemovesCreditTransactionsBeforeDeletingUser() {
        AdminService adminService = new AdminService(
                userRepository, teacherRepository, courseRepository, resourceRepository,
                paymentRequestRepository, contributionRequestRepository, waiverRequestRepository,
                reviewRepository, passwordEncoder, notificationRepository, unlockedCourseRepository,
                subscriptionRepository, userCourseReviewRepository, liveSyncService, notificationService,
                createConfiguredEmailService(),
                org.mockito.Mockito.mock(ActivityLogRepository.class)
        );
        ReflectionTestUtils.setField(adminService, "creditTransactionRepository", creditTransactionRepository);

        User superAdmin = new User();
        superAdmin.setId(1L);
        superAdmin.setRole(Role.ROLE_SUPER_ADMIN);

        User targetStudent = new User();
        targetStudent.setId(25L);
        targetStudent.setEmail("student25@seu.edu.bd");
        targetStudent.setRole(Role.ROLE_STUDENT);

        when(userRepository.findById(25L)).thenReturn(Optional.of(targetStudent));
        when(contributionRequestRepository.findByUserIdOrderByCreatedAtDesc(25L)).thenReturn(Collections.emptyList());
        when(resourceRepository.findByUploaderIdOrderByCreatedAtDesc(25L)).thenReturn(Collections.emptyList());

        adminService.deleteStaff(25L, superAdmin);

        InOrder inOrder = inOrder(creditTransactionRepository, userRepository);
        inOrder.verify(creditTransactionRepository).deleteByUserId(25L);
        inOrder.verify(userRepository).delete(targetStudent);
    }

    @Test
    void advisingParserHandlesMissingFacultySafelyAndRejectsOver10Courses() {
        AdvisingScheduleService service = new AdvisingScheduleService(offeredSectionRepository, new ObjectMapper());

        String htmlWithoutFaculty = """
                <div class="ums-grid-offered-section">
                    <span class="mat-mdc-tooltip-trigger">CSE162.1</span>
                    <div class="hidden md:block"><div>Programming Lab</div></div>
                    <span class="ml-3">1.5</span>
                    <div>MON # 10:00 ~ 11:20 @ SEU501</div>
                </div>
                """;

        Map<String, Object> parsedResult = service.parseAndSaveHtml(htmlWithoutFaculty, null, "Spring 2026");
        assertEquals(true, parsedResult.get("success"));
        assertEquals(1, parsedResult.get("totalParsed"));

        List<String> tooManyCourses = List.of("C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11");
        assertThrows(IllegalArgumentException.class, () ->
                service.generateRoutines(tooManyCourses, "ANY", "ANY", List.of(), Map.of(), "Spring 2026"));
    }

    @Test
    void courseSearchDeniesFullUnlockWhenUnlimitedSubscriptionIsPaused() {
        Course course = new Course();
        course.setId(101L);
        course.setCode("CSE347");
        course.setTitle("Software Engineering");
        course.setDepartment("CSE");

        User student = new User();
        student.setId(7L);
        student.setRole(Role.ROLE_STUDENT);

        Subscription pausedUnlimited = new Subscription(student, PlanType.YEAR_1_UNLIMITED);
        pausedUnlimited.setActive(true);
        pausedUnlimited.setPaused(true);

        when(courseRepository.findAll()).thenReturn(List.of(course));
        when(resourceRepository.findByStatusOrderByCreatedAtDesc(ResourceStatus.APPROVED)).thenReturn(Collections.emptyList());
        when(teacherCourseRepository.findAll()).thenReturn(Collections.emptyList());
        when(unlockedCourseRepository.countUnlocksGroupedByCourse()).thenReturn(Collections.emptyList());
        when(subscriptionService.getValidActiveSubscription(7L)).thenReturn(Optional.of(pausedUnlimited));
        when(unlockedCourseRepository.findByUserId(7L)).thenReturn(Collections.emptyList());

        CourseService courseService = new CourseService(
                courseRepository, teacherCourseRepository, teacherRepository, resourceRepository,
                subscriptionRepository, unlockedCourseRepository, subscriptionService,
                liveSyncService, reviewRepository, userCourseReviewRepository, contributionRequestRepository
        );

        List<CourseSearchResponse> results = courseService.searchCourses(null, null, null, null, student);
        assertEquals(1, results.size());
        assertFalse(results.get(0).isUnlocked(), "Paused YEAR_1_UNLIMITED subscription must NOT unlock courses");
    }

    @Test
    void paymentAndWaiverStateTransitionsAndQuotasAreStrictlyGuarded() {
        PaymentService paymentService = new PaymentService(
                paymentRequestRepository, subscriptionRepository, unlockedCourseRepository,
                courseRepository, new ObjectMapper(), notificationService,
                createConfiguredEmailService(), liveSyncService, inputSanitizationService, pricingCampaignService
        );

        PaymentRequest rejectedPayment = new PaymentRequest();
        rejectedPayment.setId(50L);
        rejectedPayment.setStatus(PaymentStatus.REJECTED);
        when(paymentRequestRepository.findByIdForUpdate(50L)).thenReturn(Optional.of(rejectedPayment));

        assertThrows(ApiException.class, () -> paymentService.approvePayment(50L, "Retrying rejected"));

        WaiverService waiverService = new WaiverService(
                waiverRequestRepository, subscriptionRepository, notificationService,
                createConfiguredEmailService(), liveSyncService, inputSanitizationService
        );

        WaiverRequest pendingWaiver = new WaiverRequest();
        pendingWaiver.setId(60L);
        pendingWaiver.setStatus(PaymentStatus.PENDING);
        when(waiverRequestRepository.findByIdForUpdate(60L)).thenReturn(Optional.of(pendingWaiver));

        assertThrows(ApiException.class, () -> waiverService.approveWaiver(60L, 500, "Too large"));
    }

    @Test
    void resourceStreamFailsClosedOnSsrfAndUploadValidatesBeforeOptimizing() throws Exception {
        ResourceService resourceService = new ResourceService(
                resourceRepository, courseRepository, teacherRepository, unlockedCourseRepository,
                subscriptionRepository, subscriptionService, liveSyncService,
                contributionRequestRepository, cloudinaryService, r2Service,
                teacherCourseRepository, cacheManager, resourceDuplicateService
        );
        resourceService.setFileOptimizationService(fileOptimizationService);

        User admin = new User();
        admin.setId(1L);
        admin.setRole(Role.ROLE_ADMIN);

        Course course = new Course();
        course.setId(10L);
        course.setCode("CSE141");

        Resource ssrfResource = new Resource();
        ssrfResource.setId(77L);
        ssrfResource.setTitle("Malicious Internal Probe");
        ssrfResource.setStatus(ResourceStatus.APPROVED);
        ssrfResource.setCourse(course);
        ssrfResource.setFileUrl("http://127.0.0.1:8080/internal/secret.pdf");

        when(resourceRepository.findById(77L)).thenReturn(Optional.of(ssrfResource));

        assertThrows(ApiException.class, () -> resourceService.streamResourceFile(77L, false, admin));

        MockMultipartFile svgUpload = new MockMultipartFile(
                "file",
                "exploit.svg",
                "image/svg+xml",
                "<svg xmlns=\"http://www.w3.org/2000/svg\"/>".getBytes(StandardCharsets.UTF_8)
        );
        assertThrows(ApiException.class, () -> resourceService.uploadMaterialFile(svgUpload));
        verify(fileOptimizationService, never()).optimizeMaterialFile(any());
    }

    @Test
    void privateR2StreamsDirectlyWithCacheHeadersWithoutCorsRedirect() throws Exception {
        ResourceService resourceService = new ResourceService(
                resourceRepository, courseRepository, teacherRepository, unlockedCourseRepository,
                subscriptionRepository, subscriptionService, liveSyncService,
                contributionRequestRepository, cloudinaryService, r2Service,
                teacherCourseRepository, cacheManager, resourceDuplicateService
        );

        User student = new User();
        student.setId(55L);
        student.setRole(Role.ROLE_STUDENT);

        Course course = new Course();
        course.setId(12L);
        course.setCode("CSE443");

        Resource r2Resource = new Resource();
        r2Resource.setId(88L);
        r2Resource.setTitle("CSE443 Lecture Handnote");
        r2Resource.setSemesterName("Fall 2026");
        r2Resource.setStatus(ResourceStatus.APPROVED);
        r2Resource.setCourse(course);
        r2Resource.setFileUrl("https://acct123.r2.cloudflarestorage.com/bucket/notelagbe/materials/r2_note.pdf");

        byte[] fakePdf = "%PDF-1.4\n%fake-content".getBytes(StandardCharsets.US_ASCII);

        when(resourceRepository.findById(88L)).thenReturn(Optional.of(r2Resource));
        when(subscriptionService.isResourceUnlocked(student, r2Resource)).thenReturn(true);
        when(r2Service.isConfigured()).thenReturn(true);
        when(r2Service.hasPublicCdnUrl()).thenReturn(false);
        when(r2Service.fetchBytes(r2Resource.getFileUrl())).thenReturn(fakePdf);

        var resp = resourceService.streamResourceFile(88L, false, student);

        assertEquals(200, resp.getStatusCode().value(), "Private R2 URL must stream 200 directly without CORS-failing 302 redirect");
        assertArrayEquals(fakePdf, resp.getBody());
        String cacheControl = resp.getHeaders().getCacheControl();
        assertNotNull(cacheControl);
        assertTrue(cacheControl.contains("max-age=86400"), "Approved preview PDF must enable client caching");
        assertNotNull(resp.getHeaders().getETag(), "Approved preview PDF must emit ETag");
        verify(r2Service, never()).getPresignedDownloadUrl(anyString(), anyInt());
    }

    @Test
    void rejectContributionClearsFileUrlCleanly() {
        ContributionService contributionService = new ContributionService(
                contributionRequestRepository, resourceRepository, courseRepository,
                teacherRepository, teacherCourseRepository, unlockedCourseRepository,
                liveSyncService, inputSanitizationService, notificationService,
                resourceDuplicateService, r2Service, cloudinaryService
        );

        Resource res = new Resource();
        res.setId(88L);
        res.setTitle("Low Quality Scan");
        res.setStatus(ResourceStatus.PENDING);
        res.setFileUrl("/uploads/materials/scan_88.pdf");

        ContributionRequest req = new ContributionRequest();
        req.setId(88L);
        req.setStatus(ResourceStatus.PENDING);
        req.setUploadedResource(res);

        when(contributionRequestRepository.findByIdForUpdate(88L)).thenReturn(Optional.of(req));
        when(contributionRequestRepository.save(any(ContributionRequest.class))).thenAnswer(inv -> inv.getArgument(0));

        ContributionRequest rejected = contributionService.rejectContribution(88L, "Blurry photo");
        assertEquals(ResourceStatus.REJECTED, rejected.getStatus());
        assertNull(res.getFileUrl(), "Rejected resource must clear fileUrl cleanly instead of storing a magic placeholder");
    }

    @Test
    void platformTelemetryServiceTracksRealRequestsAndFlushesToDatabase() {
        TelemetryBucketRepository telemetryRepo = mock(TelemetryBucketRepository.class);
        when(telemetryRepo.findById(anyString())).thenReturn(Optional.empty());
        when(telemetryRepo.findByBucketStartUtcGreaterThanEqualOrderByBucketStartUtcAsc(any()))
                .thenReturn(Collections.emptyList());

        PlatformTelemetryService telemetryService = new PlatformTelemetryService(
                telemetryRepo, new com.fasterxml.jackson.databind.ObjectMapper()
        );

        telemetryService.recordRequest("/api/courses", 200, 24, "103.10.20.1");
        telemetryService.recordRequest("/api/courses/CSE141", 200, 36, "103.10.20.2");
        telemetryService.recordRequest("/api/ai/exam-chat/send", 500, 120, "103.10.20.1");

        AdminAnalyticsDto dto = new AdminAnalyticsDto();
        telemetryService.populateTelemetry(dto, Collections.emptyList());

        assertEquals(3L, dto.getTotalRequests24h());
        assertEquals(2L, dto.getPeakConcurrentUsers());
        assertEquals(2L, dto.getStatus2xxCount());
        assertEquals(1L, dto.getStatus5xxCount());
        assertEquals(24, dto.getHourlyTraffic24h().size());
        assertEquals(30, dto.getDailyTraffic30d().size());
        assertTrue(dto.getEndpointMetrics().stream().anyMatch(e -> e.getEndpoint().contains("/api/courses")));

        telemetryService.flushToDatabase();
        verify(telemetryRepo, times(1)).save(any(TelemetryBucket.class));
    }

    @Test
    void giftCourseRecoversFromLegacyDuplicateNullTeacherRowsAndReturnsUnlockedCourseDto() {
        AdminService adminService = new AdminService(
                userRepository, teacherRepository, courseRepository, resourceRepository,
                paymentRequestRepository, contributionRequestRepository, waiverRequestRepository,
                reviewRepository, passwordEncoder, notificationRepository, unlockedCourseRepository,
                subscriptionRepository, userCourseReviewRepository, liveSyncService, notificationService,
                createConfiguredEmailService(),
                org.mockito.Mockito.mock(ActivityLogRepository.class)
        );

        User superAdmin = new User();
        superAdmin.setId(1L);
        superAdmin.setRole(Role.ROLE_SUPER_ADMIN);

        User student = new User();
        student.setId(22L);
        student.setName("Nabil Hasan");
        student.setEmail("nabil@seu.edu.bd");
        student.setRole(Role.ROLE_STUDENT);

        Course course = new Course();
        course.setId(55L);
        course.setCode("CSE261");
        course.setTitle("Numerical Methods");
        course.setDepartment("CSE");

        UnlockedCourse dup1 = new UnlockedCourse(student, course, null, UnlockSource.ADMIN_GIFT, null);
        dup1.setId(101L);
        UnlockedCourse dup2 = new UnlockedCourse(student, course, null, UnlockSource.ADMIN_GIFT, null);
        dup2.setId(102L);

        when(userRepository.findById(22L)).thenReturn(Optional.of(student));
        when(courseRepository.findByCodeIgnoreCase("CSE261")).thenReturn(Optional.of(course));
        when(unlockedCourseRepository.findByUserIdAndCourseIdAndTeacherIsNull(22L, 55L))
                .thenThrow(new org.springframework.dao.IncorrectResultSizeDataAccessException(2, 1));
        when(unlockedCourseRepository.findAllByUserIdAndCourseId(22L, 55L))
                .thenReturn(List.of(dup1, dup2));
        when(unlockedCourseRepository.save(any(UnlockedCourse.class))).thenAnswer(inv -> inv.getArgument(0));

        com.notelagbe.dto.GiftCourseRequest giftReq = new com.notelagbe.dto.GiftCourseRequest("CSE261", null, 4, "Merit");
        Map<String, Object> res = adminService.giftCourseToStudent(22L, giftReq, superAdmin);

        assertEquals(true, res.get("success"));
        assertEquals(true, res.get("isExtension"));
        assertNotNull(res.get("unlockedCourse"));
        verify(unlockedCourseRepository).deleteAll(List.of(dup2));
        verify(liveSyncService).broadcast("course_unlock", "gifted", 22L);
    }

    @Test
    void deleteStaffClearsSubscriptionPausedByBeforeDeletingSubscriptions() {
        AdminService adminService = new AdminService(
                userRepository, teacherRepository, courseRepository, resourceRepository,
                paymentRequestRepository, contributionRequestRepository, waiverRequestRepository,
                reviewRepository, passwordEncoder, notificationRepository, unlockedCourseRepository,
                subscriptionRepository, userCourseReviewRepository, liveSyncService, notificationService,
                createConfiguredEmailService(),
                org.mockito.Mockito.mock(ActivityLogRepository.class)
        );
        ReflectionTestUtils.setField(adminService, "creditTransactionRepository", creditTransactionRepository);

        User superAdmin = new User();
        superAdmin.setId(1L);
        superAdmin.setRole(Role.ROLE_SUPER_ADMIN);

        User targetAdmin = new User();
        targetAdmin.setId(30L);
        targetAdmin.setEmail("staff30@seu.edu.bd");
        targetAdmin.setRole(Role.ROLE_ADMIN);

        when(userRepository.findById(30L)).thenReturn(Optional.of(targetAdmin));
        when(contributionRequestRepository.findByUserIdOrderByCreatedAtDesc(30L)).thenReturn(Collections.emptyList());
        when(resourceRepository.findByUploaderIdOrderByCreatedAtDesc(30L)).thenReturn(Collections.emptyList());

        adminService.deleteStaff(30L, superAdmin);

        InOrder inOrder = inOrder(subscriptionRepository, userRepository);
        inOrder.verify(subscriptionRepository).clearPausedByUserId(30L);
        inOrder.verify(subscriptionRepository).deleteByUserId(30L);
        inOrder.verify(userRepository).delete(targetAdmin);
    }

    @Test
    void superAdminDeletePaymentAndSubscriptionPreserveHistoryAndEnforceSecurity() throws Exception {
        PaymentService paymentService = new PaymentService(
                paymentRequestRepository,
                subscriptionRepository,
                unlockedCourseRepository,
                courseRepository,
                new ObjectMapper(),
                notificationService,
                createConfiguredEmailService(),
                liveSyncService,
                inputSanitizationService,
                pricingCampaignService
        );
        ReflectionTestUtils.setField(paymentService, "cacheManager", cacheManager);

        // 1. Delete rejected/approved payment clears subscription FK first then deletes
        User student = new User();
        student.setId(99L);
        student.setEmail("student99@seu.edu.bd");
        PaymentRequest rejectedPayment = new PaymentRequest();
        rejectedPayment.setId(501L);
        rejectedPayment.setUser(student);
        rejectedPayment.setStatus(PaymentStatus.REJECTED);
        rejectedPayment.setPlanType(PlanType.SEMESTER_1);
        rejectedPayment.setAmount(99.0);
        when(paymentRequestRepository.findByIdForUpdate(501L)).thenReturn(Optional.of(rejectedPayment));

        PaymentRequest deletedPayment = paymentService.deletePaymentRequest(501L);
        assertEquals(501L, deletedPayment.getId());
        InOrder paymentDeleteOrder = inOrder(subscriptionRepository, paymentRequestRepository);
        paymentDeleteOrder.verify(subscriptionRepository).clearPaymentRequestId(501L);
        paymentDeleteOrder.verify(paymentRequestRepository).delete(rejectedPayment);
        verify(liveSyncService).broadcast("payment", "deleted", 501L);

        // 2. Deleting an inactive/expired subscription does not revoke active unlocks
        Subscription expiredSub = new Subscription(student, PlanType.SEMESTER_1);
        expiredSub.setId(701L);
        expiredSub.setActive(false);
        expiredSub.setEndDate(LocalDateTime.now().minusDays(2));
        when(subscriptionRepository.findByIdForUpdate(701L)).thenReturn(Optional.of(expiredSub));

        paymentService.deleteSubscription(701L);
        verify(subscriptionRepository).delete(expiredSub);
        verify(unlockedCourseRepository, never()).deleteByUserIdAndSourceIn(anyLong(), anyCollection());
        verify(liveSyncService).broadcast("subscription", "deleted", 701L);

        // 3. Deleting an active subscription revokes quota unlocks when no other active sub exists
        Subscription activeSub = new Subscription(student, PlanType.SEMESTER_1);
        activeSub.setId(702L);
        activeSub.setActive(true);
        activeSub.setEndDate(LocalDateTime.now().plusDays(45));
        when(subscriptionRepository.findByIdForUpdate(702L)).thenReturn(Optional.of(activeSub));
        when(subscriptionRepository.findByUserIdAndActiveTrueAndEndDateAfter(eq(99L), any(LocalDateTime.class)))
                .thenReturn(List.of(activeSub));

        paymentService.deleteSubscription(702L);
        verify(unlockedCourseRepository).deleteByUserIdAndSourceIn(
                eq(99L),
                argThat(sources -> sources.contains(UnlockSource.PURCHASED_QUOTA)
                        && sources.contains(UnlockSource.YEAR_UNLIMITED))
        );
        verify(subscriptionRepository).delete(activeSub);
        verify(liveSyncService).broadcast("subscription", "deleted", 702L);

        // 4. All subscriptions query preserves inactive + active in strict DESC order
        when(subscriptionRepository.findAllByOrderByStartDateDescIdDesc()).thenReturn(List.of(activeSub, expiredSub));
        when(unlockedCourseRepository.findByUserIdIn(anyCollection())).thenReturn(Collections.emptyList());
        List<Subscription> allSubs = paymentService.getSubscriptions(false);
        assertEquals(2, allSubs.size());
        verify(subscriptionRepository).findAllByOrderByStartDateDescIdDesc();

        // 5. Controller endpoints strictly enforce ROLE_SUPER_ADMIN
        var delPayMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "deletePaymentRequest",
                Long.class,
                com.notelagbe.security.CustomUserDetails.class
        );
        var delSubMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "deleteSubscription",
                Long.class,
                com.notelagbe.security.CustomUserDetails.class
        );
        var payAuth = delPayMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class);
        var subAuth = delSubMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class);
        assertNotNull(payAuth);
        assertNotNull(subAuth);
        assertEquals("hasRole('SUPER_ADMIN')", payAuth.value());
        assertEquals("hasRole('SUPER_ADMIN')", subAuth.value());
    }

    @Test
    void superAdminWaiverDeleteBlocksActiveOrPendingAndAllowsExpiredOrRejected() throws Exception {
        WaiverService waiverService = new WaiverService(
                waiverRequestRepository,
                subscriptionRepository,
                notificationService,
                createConfiguredEmailService(),
                liveSyncService,
                inputSanitizationService
        );
        ReflectionTestUtils.setField(waiverService, "cacheManager", cacheManager);

        User student = new User();
        student.setId(88L);
        student.setEmail("student88@seu.edu.bd");

        // 1. Pending waiver cannot be deleted
        WaiverRequest pending = new WaiverRequest();
        pending.setId(901L);
        pending.setUser(student);
        pending.setStatus(PaymentStatus.PENDING);
        when(waiverRequestRepository.findByIdForUpdate(901L)).thenReturn(Optional.of(pending));
        ApiException pendingErr = assertThrows(ApiException.class, () -> waiverService.deleteWaiver(901L));
        assertEquals(org.springframework.http.HttpStatus.CONFLICT, pendingErr.getStatus());
        verify(waiverRequestRepository, never()).delete(pending);

        // 2. Active granted waiver cannot be deleted
        LocalDateTime now = LocalDateTime.now();
        WaiverRequest activeWaiver = new WaiverRequest();
        activeWaiver.setId(902L);
        activeWaiver.setUser(student);
        activeWaiver.setStatus(PaymentStatus.APPROVED);
        activeWaiver.setReviewedAt(now.minusDays(5));

        Subscription activeSub = new Subscription(student, PlanType.SEMESTER_1);
        activeSub.setId(801L);
        activeSub.setStartDate(now.minusDays(5));
        activeSub.setEndDate(now.plusMonths(3).minusDays(5));
        activeSub.setActive(true);
        activeSub.setPaymentRequest(null);

        when(waiverRequestRepository.findByIdForUpdate(902L)).thenReturn(Optional.of(activeWaiver));
        when(subscriptionRepository.findByUserIdInOrderByStartDateDesc(anyCollection()))
                .thenReturn(List.of(activeSub));

        ApiException activeErr = assertThrows(ApiException.class, () -> waiverService.deleteWaiver(902L));
        assertEquals(org.springframework.http.HttpStatus.CONFLICT, activeErr.getStatus());
        verify(waiverRequestRepository, never()).delete(activeWaiver);

        // 3. Expired granted waiver can be deleted cleanly
        WaiverRequest expiredWaiver = new WaiverRequest();
        expiredWaiver.setId(903L);
        expiredWaiver.setUser(student);
        expiredWaiver.setStatus(PaymentStatus.APPROVED);
        expiredWaiver.setReviewedAt(now.minusMonths(4));

        Subscription expiredSub = new Subscription(student, PlanType.SEMESTER_1);
        expiredSub.setId(802L);
        expiredSub.setStartDate(now.minusMonths(4));
        expiredSub.setEndDate(now.minusMonths(1));
        expiredSub.setActive(false);
        expiredSub.setPaymentRequest(null);

        when(waiverRequestRepository.findByIdForUpdate(903L)).thenReturn(Optional.of(expiredWaiver));
        when(subscriptionRepository.findByUserIdInOrderByStartDateDesc(anyCollection()))
                .thenReturn(List.of(expiredSub));

        WaiverRequest deletedExpired = waiverService.deleteWaiver(903L);
        assertEquals(903L, deletedExpired.getId());
        verify(waiverRequestRepository).delete(expiredWaiver);
        verify(liveSyncService).broadcast("waiver", "deleted", 903L);

        // 4. Declined waiver can be deleted cleanly
        WaiverRequest declined = new WaiverRequest();
        declined.setId(904L);
        declined.setUser(student);
        declined.setStatus(PaymentStatus.REJECTED);
        when(waiverRequestRepository.findByIdForUpdate(904L)).thenReturn(Optional.of(declined));

        waiverService.deleteWaiver(904L);
        verify(waiverRequestRepository).delete(declined);
        verify(liveSyncService).broadcast("waiver", "deleted", 904L);

        // 5. Controller endpoint strictly enforces ROLE_SUPER_ADMIN
        var delWaiverMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "deleteWaiver",
                Long.class,
                com.notelagbe.security.CustomUserDetails.class
        );
        var waiverAuth = delWaiverMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class);
        assertNotNull(waiverAuth);
        assertEquals("hasRole('SUPER_ADMIN')", waiverAuth.value());
    }

    @Test
    void departmentServicePersistsAndCascadesDepartmentCrudInSqlDatabase() {
        DepartmentRepository deptRepo = mock(DepartmentRepository.class);
        when(deptRepo.count()).thenReturn(0L);
        when(deptRepo.saveAll(anyList())).thenAnswer(inv -> inv.getArgument(0));
        when(deptRepo.existsByCodeIgnoreCase("ARCX")).thenReturn(false);
        when(deptRepo.save(any(Department.class))).thenAnswer(inv -> inv.getArgument(0));

        Department existing = new Department();
        existing.setId(1L);
        existing.setCode("ARCX");
        existing.setName("Architecture Experimental");
        existing.setActive(true);
        existing.setNotesActive(true);
        existing.setTeachersActive(true);

        Department cse = new Department();
        cse.setId(2L);
        cse.setCode("CSE");
        cse.setName("Computer Science & Engineering");

        when(deptRepo.findByCodeIgnoreCase("ARCX")).thenReturn(Optional.of(existing));
        when(deptRepo.findByCodeIgnoreCase("CSE")).thenReturn(Optional.of(cse));
        when(deptRepo.existsByCodeIgnoreCase("DS")).thenReturn(false);

        Course affectedCourse = new Course();
        affectedCourse.setCode("ARCX101");
        affectedCourse.setDepartment("ARCX");
        when(courseRepository.findByDepartmentIgnoreCase("ARCX")).thenReturn(List.of(affectedCourse));

        Teacher affectedTeacher = new Teacher();
        affectedTeacher.setId(91L);
        affectedTeacher.setDepartment("ARCX");
        when(teacherRepository.findByDepartmentIgnoreCase("ARCX")).thenReturn(List.of(affectedTeacher));

        DepartmentService service = new DepartmentService(new ObjectMapper());
        ReflectionTestUtils.setField(service, "departmentRepository", deptRepo);
        ReflectionTestUtils.setField(service, "courseRepository", courseRepository);
        ReflectionTestUtils.setField(service, "teacherRepository", teacherRepository);
        ReflectionTestUtils.setField(service, "liveSyncService", liveSyncService);

        var created = service.createDepartment(Map.of(
                "code", "arcx",
                "name", "Architecture Experimental",
                "active", true
        ));
        assertEquals("ARCX", created.getCode());
        assertTrue(created.isLive());

        when(deptRepo.count()).thenReturn(2L);
        var updated = service.updateDepartment("ARCX", Map.of("code", "DS", "name", "Data Science", "active", true));
        assertEquals("DS", updated.getCode());
        assertEquals("DS", affectedCourse.getDepartment());
        assertEquals("DS", affectedTeacher.getDepartment());
        verify(courseRepository).saveAll(List.of(affectedCourse));
        verify(teacherRepository).saveAll(List.of(affectedTeacher));

        ApiException cseDeleteErr = assertThrows(ApiException.class, () -> service.deleteDepartment("CSE"));
        assertEquals(org.springframework.http.HttpStatus.BAD_REQUEST, cseDeleteErr.getStatus());

        service.deleteDepartment("ARCX");
        verify(deptRepo).delete(existing);
    }

    @Test
    void publicControllerReportsAuthenticDatabaseViewsAndRealActiveSessionCountWithoutFakeFloors() {
        SystemSettingRepository settingRepo = mock(SystemSettingRepository.class);
        when(settingRepo.findBySettingKey("PLATFORM_TOTAL_VIEWS")).thenReturn(Optional.empty());
        when(settingRepo.save(any(SystemSetting.class))).thenAnswer(inv -> inv.getArgument(0));

        com.notelagbe.controller.PublicController controller =
                new com.notelagbe.controller.PublicController(settingRepo, pricingCampaignService);
        controller.initPersistentViews();

        var statsResp = controller.getPublicPlatformStats();
        assertNotNull(statsResp.getBody());
        assertEquals(0L, statsResp.getBody().get("totalViews"), "Fresh DB must start at 0 real views without 1580 floor");
        assertEquals(0, statsResp.getBody().get("activeNow"), "Fresh server must report real active session count 0 without floor");
    }

    @Test
    void sectionGroupControllerPersistsRetentionPolicyAndCleansExpiredGroups() {
        SectionGroupRepository groupRepo = mock(SectionGroupRepository.class);
        SystemSettingRepository settingRepo = mock(SystemSettingRepository.class);
        when(settingRepo.findBySettingKey("SECTION_GROUPS_RETENTION_CONFIG")).thenReturn(Optional.empty());
        when(settingRepo.save(any(SystemSetting.class))).thenAnswer(inv -> inv.getArgument(0));

        SectionGroup expiredGroup = new SectionGroup();
        expiredGroup.setId("grp_expired_1");
        expiredGroup.setCreatedAt(LocalDateTime.now().minusDays(200));

        SectionGroup freshGroup = new SectionGroup();
        freshGroup.setId("grp_fresh_2");
        freshGroup.setCreatedAt(LocalDateTime.now().minusDays(5));

        when(groupRepo.findAll()).thenReturn(List.of(expiredGroup, freshGroup));
        when(groupRepo.count()).thenReturn(1L);

        com.notelagbe.controller.SectionGroupController controller =
                new com.notelagbe.controller.SectionGroupController(groupRepo, liveSyncService);
        ReflectionTestUtils.setField(controller, "systemSettingRepository", settingRepo);

        User admin = new User();
        admin.setId(1L);
        admin.setRole(Role.ROLE_SUPER_ADMIN);
        com.notelagbe.security.CustomUserDetails principal = new com.notelagbe.security.CustomUserDetails(admin);

        var resp = controller.patchSectionGroup("retention", null, Map.of("policy", "6_MONTHS"), principal);
        assertEquals(200, resp.getStatusCode().value());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) resp.getBody();
        assertNotNull(body);
        assertEquals(1, body.get("purged"));
        verify(settingRepo).save(any(SystemSetting.class));
        verify(groupRepo).deleteAll(List.of(expiredGroup));
    }

    @Test
    void aiExamChatServiceRejectsWithServiceUnavailableWhenGeminiKeyMissingInsteadOfFakeAnswers() {
        AiExamChatMessageRepository chatRepo = mock(AiExamChatMessageRepository.class);
        AiExamChatService chatService = new AiExamChatService(
                chatRepo,
                courseRepository,
                teacherRepository,
                teacherCourseRepository,
                resourceRepository,
                subscriptionService,
                new ObjectMapper()
        );
        ReflectionTestUtils.setField(chatService, "geminiApiKey", "");

        User admin = new User();
        admin.setId(1L);
        admin.setRole(Role.ROLE_SUPER_ADMIN);

        Course course = new Course();
        course.setId(5L);
        course.setCode("CSE241");
        course.setTitle("Data Structures");

        when(courseRepository.findByCodeIgnoreCase("CSE241")).thenReturn(Optional.of(course));
        when(chatRepo.save(any(AiExamChatMessage.class))).thenAnswer(inv -> {
            AiExamChatMessage m = inv.getArgument(0);
            if (m.getId() == null) m.setId(100L);
            return m;
        });
        when(chatRepo.findByUserIdAndCourseCodeIgnoreCaseAndCreatedAtAfterOrderByCreatedAtAsc(
                eq(1L), eq("CSE241"), any(LocalDateTime.class)))
                .thenReturn(Collections.emptyList());
        when(resourceRepository.findByCourseIdAndStatus(5L, ResourceStatus.APPROVED))
                .thenReturn(Collections.emptyList());
        when(teacherCourseRepository.findByCourseId(5L)).thenReturn(Collections.emptyList());

        com.notelagbe.dto.AiExamChatSendRequest req = new com.notelagbe.dto.AiExamChatSendRequest();
        req.setCourseCode("CSE241");
        req.setMessage("Explain AVL tree rotation");

        ApiException err = assertThrows(ApiException.class, () -> chatService.sendMessage(admin, req));
        assertEquals(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, err.getStatus());
    }

    @Test
    void contributionRetentionAndDeletionPreserveContributorsWhilePruningOldQueueRecords() throws Exception {
        Map<String, SystemSetting> store = new HashMap<>();
        SystemSettingRepository settingRepo = mock(SystemSettingRepository.class);
        when(settingRepo.findBySettingKey(ContributionService.CONTRIBUTION_RETENTION_KEY))
                .thenAnswer(inv -> Optional.ofNullable(store.get(inv.<String>getArgument(0))));
        when(settingRepo.save(any(SystemSetting.class))).thenAnswer(inv -> {
            SystemSetting s = inv.getArgument(0);
            store.put(s.getSettingKey(), s);
            return s;
        });

        ContributionService service = new ContributionService(
                contributionRequestRepository, resourceRepository, courseRepository,
                teacherRepository, teacherCourseRepository, unlockedCourseRepository,
                liveSyncService, inputSanitizationService, notificationService,
                resourceDuplicateService, r2Service, cloudinaryService
        );
        service.setSystemSettingRepository(settingRepo);

        // Default retention policy must be 6_MONTHS
        assertEquals("6_MONTHS", service.getRetentionPolicy());
        assertEquals(6, service.resolveRetentionMonths(service.getRetentionPolicy()));

        User student = new User();
        student.setId(44L);
        student.setName("Sadia Afrin");
        student.setEmail("sadia44@seu.edu.bd");
        student.setStudentId("2023100000044");
        student.setRole(Role.ROLE_STUDENT);

        Course cse241 = new Course();
        cse241.setId(12L);
        cse241.setCode("CSE241");
        cse241.setDepartment("CSE");

        Resource approvedRes = new Resource();
        approvedRes.setId(501L);
        approvedRes.setTitle("CSE241 Midterm Solution");
        approvedRes.setCourse(cse241);
        approvedRes.setUploader(student);
        approvedRes.setStatus(ResourceStatus.APPROVED);
        approvedRes.setCreatedAt(LocalDateTime.now().minusMonths(8));

        Resource rejectedRes = new Resource();
        rejectedRes.setId(502L);
        rejectedRes.setTitle("Blurry Photo");
        rejectedRes.setCourse(cse241);
        rejectedRes.setUploader(student);
        rejectedRes.setStatus(ResourceStatus.REJECTED);
        rejectedRes.setFileUrl("/uploads/materials/blurry_502.jpg");
        rejectedRes.setCreatedAt(LocalDateTime.now().minusMonths(8));

        ContributionRequest pending = new ContributionRequest();
        pending.setId(700L);
        pending.setUser(student);
        pending.setUploadedResource(approvedRes);
        pending.setStatus(ResourceStatus.PENDING);
        pending.setCreatedAt(LocalDateTime.now().minusMonths(9));

        ContributionRequest oldApproved = new ContributionRequest();
        oldApproved.setId(701L);
        oldApproved.setUser(student);
        oldApproved.setUploadedResource(approvedRes);
        oldApproved.setStatus(ResourceStatus.APPROVED);
        oldApproved.setCreatedAt(LocalDateTime.now().minusMonths(8));
        oldApproved.setReviewedAt(LocalDateTime.now().minusMonths(8));

        ContributionRequest oldRejected = new ContributionRequest();
        oldRejected.setId(702L);
        oldRejected.setUser(student);
        oldRejected.setUploadedResource(rejectedRes);
        oldRejected.setStatus(ResourceStatus.REJECTED);
        oldRejected.setCreatedAt(LocalDateTime.now().minusMonths(8));
        oldRejected.setReviewedAt(LocalDateTime.now().minusMonths(8));

        // 1. Pending submissions cannot be manually deleted before review
        when(contributionRequestRepository.findByIdForUpdate(700L)).thenReturn(Optional.of(pending));
        ApiException pendingDelErr = assertThrows(ApiException.class, () -> service.deleteContributionWithDetails(700L));
        assertEquals(org.springframework.http.HttpStatus.CONFLICT, pendingDelErr.getStatus());

        // 2. Updating retention policy persists in SQL settings and auto-purges only reviewed > window records
        when(contributionRequestRepository.findAllByOrderByCreatedAtDesc())
                .thenReturn(List.of(pending, oldApproved, oldRejected));
        Map<String, Object> updateRes = service.updateRetentionPolicy("6_MONTHS");
        assertEquals("6_MONTHS", updateRes.get("policy"));
        assertEquals(2, updateRes.get("purgedCount"));
        assertEquals(1, updateRes.get("purgedApprovedCount"));
        assertEquals(1, updateRes.get("purgedRejectedCount"));
        verify(contributionRequestRepository).deleteAll(List.of(oldApproved, oldRejected));
        // Only the rejected unapproved resource is deleted; approvedRes remains untouched!
        verify(resourceRepository).deleteAll(List.of(rejectedRes));

        // 3. Even after oldApproved is purged from contribution_requests, Leaderboard & Student Uploader credit still show!
        when(contributionRequestRepository.findByStatusOrderByCreatedAtDesc(ResourceStatus.APPROVED))
                .thenReturn(Collections.emptyList());
        when(resourceRepository.findByStatusOrderByCreatedAtDesc(ResourceStatus.APPROVED))
                .thenReturn(List.of(approvedRes));
        var leaderboard = service.getLeaderboard();
        assertEquals(1, leaderboard.size());
        assertEquals("Sadia Afrin", leaderboard.get(0).getName());
        assertEquals(1, leaderboard.get(0).getApprovedContributions());

        when(contributionRequestRepository.findByUserIdOrderByCreatedAtDesc(44L)).thenReturn(Collections.emptyList());
        when(resourceRepository.findByUploaderIdOrderByCreatedAtDesc(44L)).thenReturn(List.of(approvedRes));
        var myContribs = service.getUserContributions(44L);
        assertEquals(1, myContribs.size());
        assertEquals(ResourceStatus.APPROVED, myContribs.get(0).getStatus());

        // 4. All mutating AdminController contribution retention & delete endpoints require ROLE_SUPER_ADMIN
        var delContribMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "deleteContribution", Long.class, com.notelagbe.security.CustomUserDetails.class);
        assertEquals("hasRole('SUPER_ADMIN')",
                delContribMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());

        var updRetMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "updateContributionRetention", Map.class, com.notelagbe.security.CustomUserDetails.class);
        assertEquals("hasRole('SUPER_ADMIN')",
                updRetMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());

        var purgeMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "purgeExpiredContributions", String.class, com.notelagbe.security.CustomUserDetails.class);
        assertEquals("hasRole('SUPER_ADMIN')",
                purgeMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());
    }

    private static String wrapInertiaPropsHtml(String propsJson) {
        String payload = "{\"component\":\"Welcome\",\"props\":" + propsJson + "}";
        String escaped = payload
                .replace("&", "&amp;")
                .replace("\"", "&quot;");
        return "<!DOCTYPE html><html><body><div id=\"app\" data-page=\"" + escaped + "\"></div></body></html>";
    }

    @Test
    void seuDepartmentDiscoveryFindsSweAndFutureDepartmentsAsComingSoonWithoutFakeCoursesAndEnforcesSsrf() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        String programsProps = """
            {
              "sections": [
                {
                  "contents": {
                    "module_contents": {
                      "module_items": [
                        {
                          "content": {
                            "title": "BSc in CSE",
                            "description": "The Department of Computer Science and Engineering offers BSc in CSE."
                          },
                          "category": { "name": "School of Engineering (SE)" }
                        },
                        {
                          "content": {
                            "title": "BSc in Software Engineering",
                            "description": "The Department of Software Engineering offers B.Sc. in Software Engineering (SWE), a four year bachelor's program."
                          },
                          "category": { "name": "School of Engineering (SE)" }
                        },
                        {
                          "content": {
                            "title": "BSc in Robotics",
                            "description": "The Department of Robotics (RBT) under the School of Engineering (SE)."
                          },
                          "category": { "name": "School of Engineering (SE)" }
                        }
                      ]
                    }
                  }
                }
              ]
            }
            """;

        String homeProps = """
            {
              "navbar": {
                "navbarMenu": [
                  { "id": 10, "name": "School of Engineering (SE)", "url": "", "parent_id": 0 },
                  { "id": 11, "name": "Department of Software Engineering", "url": "https://swe.seu.edu.bd", "parent_id": 10 },
                  { "id": 12, "name": "Department of Robotics", "url": "https://rbt.seu.edu.bd", "parent_id": 10 }
                ]
              }
            }
            """;

        DepartmentService service = new DepartmentService(mapper) {
            @Override
            protected String fetchOfficialSeuHtml(String targetUrl) throws Exception {
                if ("https://seu.edu.bd/programs".equals(targetUrl)) {
                    return wrapInertiaPropsHtml(programsProps);
                }
                if ("https://seu.edu.bd".equals(targetUrl)) {
                    return wrapInertiaPropsHtml(homeProps);
                }
                // Exercise actual SSRF validation when calling outside seu.edu.bd
                return super.fetchOfficialSeuHtml(targetUrl);
            }
        };
        ReflectionTestUtils.setField(service, "departmentRepository", departmentRepository);
        ReflectionTestUtils.setField(service, "courseRepository", courseRepository);
        ReflectionTestUtils.setField(service, "teacherRepository", teacherRepository);
        ReflectionTestUtils.setField(service, "liveSyncService", liveSyncService);

        Department cseDept = new Department();
        cseDept.setId(1L);
        cseDept.setCode("CSE");
        cseDept.setName("Department of Computer Science & Engineering");
        cseDept.setFaculty("School of Engineering (SE)");
        cseDept.setActive(true);
        cseDept.setDisplayOrder(1);

        List<Department> dbState = new ArrayList<>(List.of(cseDept));
        when(departmentRepository.findAllByOrderByDisplayOrderAscIdAsc()).thenAnswer(inv -> new ArrayList<>(dbState));
        when(departmentRepository.findByCodeIgnoreCase("CSE")).thenReturn(Optional.of(cseDept));
        when(departmentRepository.findByCodeIgnoreCase("SWE")).thenReturn(Optional.empty());
        when(departmentRepository.findByCodeIgnoreCase("RBT")).thenReturn(Optional.empty());
        when(courseRepository.findByDepartmentIgnoreCase(anyString())).thenReturn(Collections.emptyList());
        when(departmentRepository.save(any(Department.class))).thenAnswer(inv -> {
            Department d = inv.getArgument(0);
            dbState.removeIf(x -> x.getCode().equalsIgnoreCase(d.getCode()));
            dbState.add(d);
            return d;
        });

        Map<String, Object> report = service.syncSeuWebsiteProgramsIntoDb();

        assertEquals(2, report.get("addedCount"));
        @SuppressWarnings("unchecked")
        List<String> addedCodes = (List<String>) report.get("addedCodes");
        assertTrue(addedCodes.contains("SWE"));
        assertTrue(addedCodes.contains("RBT"));

        Department savedSwe = dbState.stream().filter(d -> "SWE".equals(d.getCode())).findFirst().orElseThrow();
        assertFalse(savedSwe.isActive(), "Newly discovered SWE must remain Coming Soon until CSE-only constraint is lifted");
        assertEquals("https://swe.seu.edu.bd", savedSwe.getWebsiteUrl());

        Department savedRbt = dbState.stream().filter(d -> "RBT".equals(d.getCode())).findFirst().orElseThrow();
        assertFalse(savedRbt.isActive(), "Hypothetical future department RBT must also stay Coming Soon cleanly");
        assertEquals("https://rbt.seu.edu.bd", savedRbt.getWebsiteUrl());

        // Zero fake courses or faculty created by department discovery
        verify(courseRepository, never()).save(any());
        verify(courseRepository, never()).saveAll(any());
        verify(teacherRepository, never()).save(any());

        // Strict SSRF check rejects external domains
        assertThrows(SecurityException.class, () ->
                new DepartmentService(mapper).fetchOfficialSeuHtml("https://evil.example.com/programs"));
    }

    @Test
    void seuFacultySyncAddsUpdatesAndSafelyRemovesDepartedTeachersOnlyForActiveDepartments() throws Exception {
        ObjectMapper mapper = new ObjectMapper();
        Department cse = new Department();
        cse.setCode("CSE");
        cse.setActive(true);
        cse.setWebsiteUrl("https://cse.seu.edu.bd");

        Department swe = new Department();
        swe.setCode("SWE");
        swe.setActive(false);
        swe.setWebsiteUrl("https://swe.seu.edu.bd");

        String cseFacultyProps = """
            {
              "sections": [
                {
                  "contents": {
                    "initial_faculty_list": [
                      { "name": "Dr. Ahsan Habib", "designation": "Professor", "facultyInitial": "AHB", "room": "501", "email": "ahb@seu.edu.bd", "picture": "ahb.jpg", "onLeave": false },
                      { "name": "Md. Tariqul Islam", "designation": "Senior Lecturer", "facultyInitial": "MTI", "room": "502", "email": "mti@seu.edu.bd", "picture": "mti.jpg", "onLeave": false },
                      { "name": "Nusrat Jahan", "designation": "Lecturer", "facultyInitial": "NRJ", "room": "503", "email": "nrj@seu.edu.bd", "picture": "nrj.jpg", "onLeave": false },
                      { "name": "Farhan Ahmed", "designation": "Lecturer", "facultyInitial": "FHA", "room": "504", "email": "fha@seu.edu.bd", "picture": "fha.jpg", "onLeave": false },
                      { "name": "Tanjim Mahmud", "designation": "Assistant Professor", "facultyInitial": "TJM", "room": "505", "email": "tjm@seu.edu.bd", "picture": "tjm.jpg", "onLeave": false },
                      { "name": "Sadia Yasmin", "designation": "Lecturer", "facultyInitial": "SDY", "room": "506", "email": "sdy@seu.edu.bd", "picture": "sdy.jpg", "onLeave": false }
                    ]
                  }
                }
              ]
            }
            """;

        SeuFacultySyncService facultyService = new SeuFacultySyncService(teacherRepository, liveSyncService, mapper) {
            @Override
            protected String fetchOfficialSeuHtml(String targetUrl) throws Exception {
                if (targetUrl.startsWith("https://cse.seu.edu.bd")) {
                    return wrapInertiaPropsHtml(cseFacultyProps);
                }
                throw new IllegalArgumentException("Unexpected URL for inactive department: " + targetUrl);
            }
        };
        ReflectionTestUtils.setField(facultyService, "departmentRepository", departmentRepository);
        ReflectionTestUtils.setField(facultyService, "resourceRepository", resourceRepository);
        ReflectionTestUtils.setField(facultyService, "reviewRepository", reviewRepository);
        ReflectionTestUtils.setField(facultyService, "unlockedCourseRepository", unlockedCourseRepository);
        ReflectionTestUtils.setField(facultyService, "contributionRequestRepository", contributionRequestRepository);
        ReflectionTestUtils.setField(facultyService, "teacherCourseRepository", teacherCourseRepository);

        when(departmentRepository.findAllByOrderByDisplayOrderAscIdAsc()).thenReturn(List.of(cse, swe));

        // 1. Inactive SWE is skipped completely; only CSE is included
        Map<String, String> activeUrls = facultyService.resolveOfficialFacultyPageUrls();
        assertTrue(activeUrls.containsKey("CSE"));
        assertFalse(activeUrls.containsKey("SWE"), "Inactive Coming Soon department SWE must not be synced");

        // 2. Existing DB teachers: 1 outdated designation ("Lecturer" -> "Senior Lecturer"), 1 departed ("OLD")
        Teacher existingTariq = new Teacher();
        existingTariq.setId(10L);
        existingTariq.setName("Md. Tariqul Islam");
        existingTariq.setInitial("MTI");
        existingTariq.setDesignation("Lecturer");
        existingTariq.setDepartment("CSE");
        existingTariq.setCategory(FacultyCategory.FULL_TIME_FACULTY);

        Teacher departed = new Teacher();
        departed.setId(99L);
        departed.setName("Former Faculty Member");
        departed.setInitial("OLD");
        departed.setDesignation("Lecturer");
        departed.setDepartment("CSE");
        departed.setCategory(FacultyCategory.FULL_TIME_FACULTY);

        when(teacherRepository.findAll()).thenReturn(List.of(existingTariq, departed));
        when(teacherRepository.save(any(Teacher.class))).thenAnswer(inv -> {
            Teacher t = inv.getArgument(0);
            if (t.getId() == null) t.setId(500L + Math.abs((t.getInitial() != null ? t.getInitial().hashCode() : 1) % 100));
            return t;
        });

        Resource linkedRes = new Resource();
        linkedRes.setId(301L);
        linkedRes.setTeacher(departed);
        when(resourceRepository.findByTeacherId(99L)).thenReturn(List.of(linkedRes));

        Review linkedReview = new Review();
        linkedReview.setId(401L);
        linkedReview.setTeacher(departed);
        when(reviewRepository.findByTeacherId(99L)).thenReturn(List.of(linkedReview));

        when(teacherCourseRepository.findByTeacherId(99L)).thenReturn(Collections.emptyList());
        when(contributionRequestRepository.findByRequestedTeacher1IdOrRequestedTeacher2Id(99L, 99L))
                .thenReturn(Collections.emptyList());

        Map<String, Object> syncReport = facultyService.syncAllOfficialDepartments(true);

        assertEquals(5, syncReport.get("added"));
        assertEquals(1, syncReport.get("updated"));
        assertEquals(1, syncReport.get("removed"));
        assertEquals("Senior Lecturer", existingTariq.getDesignation());

        // Departed teacher's linked student materials & reviews were safely unlinked (not deleted)
        assertNull(linkedRes.getTeacher());
        assertNull(linkedReview.getTeacher());
        verify(resourceRepository).saveAll(List.of(linkedRes));
        verify(reviewRepository).saveAll(List.of(linkedReview));
        verify(unlockedCourseRepository).deleteByTeacherId(99L);
        verify(teacherRepository).delete(departed);

        // 3. Flipping SWE to active=true immediately unlocks automatic faculty sync for SWE
        swe.setActive(true);
        Map<String, String> activatedUrls = facultyService.resolveOfficialFacultyPageUrls();
        assertTrue(activatedUrls.containsKey("SWE"));
    }

    @Test
    void seuOfficial30DaySchedulerChecksIntervalSkipsComingSoonCurriculumAndProtectsAdminEndpoint() throws Exception {
        ObjectMapper mapper = new ObjectMapper();

        Department cse = new Department();
        cse.setCode("CSE");
        cse.setActive(true);
        cse.setWebsiteUrl("https://cse.seu.edu.bd");

        Department swe = new Department();
        swe.setCode("SWE");
        swe.setActive(false);
        swe.setWebsiteUrl("https://swe.seu.edu.bd");

        String csePortalProps = """
            {
              "sections": [
                {
                  "contents": {
                    "module_contents": {
                      "navmenu_items": [
                        { "name": "Curriculum", "url": "/bachelor-curriculum" }
                      ]
                    }
                  }
                }
              ]
            }
            """;

        String cseCurriculumProps = """
            {
              "sections": [
                {
                  "contents": {
                    "static_contents": "<h3>1st Semester</h3><table><tr><td>CSE141</td><td>Computer Fundamentals</td><td>Nil</td><td>3</td></tr><tr><td>CSE142</td><td>Computer Fundamentals Lab</td><td>Nil</td><td>1.5</td></tr></table>"
                  }
                }
              ]
            }
            """;

        DepartmentService mockDeptSvc = mock(DepartmentService.class);
        when(mockDeptSvc.syncSeuWebsiteProgramsIntoDb()).thenReturn(Map.of("addedCount", 1, "updatedCount", 0));

        SeuFacultySyncService mockFacSvc = mock(SeuFacultySyncService.class);
        when(mockFacSvc.syncAllOfficialDepartments(true)).thenReturn(Map.of("added", 2, "updated", 1, "removed", 0));

        SeuOfficialSyncService officialSync = new SeuOfficialSyncService(
                mockDeptSvc,
                mockFacSvc,
                departmentRepository,
                courseRepository,
                systemSettingRepository,
                liveSyncService,
                mapper
        ) {
            @Override
            protected String fetchOfficialSeuHtml(String targetUrl) throws Exception {
                if ("https://cse.seu.edu.bd".equals(targetUrl)) {
                    return wrapInertiaPropsHtml(csePortalProps);
                }
                if ("https://cse.seu.edu.bd/bachelor-curriculum".equals(targetUrl)) {
                    return wrapInertiaPropsHtml(cseCurriculumProps);
                }
                if ("https://seu.edu.bd/academic-calendar".equals(targetUrl)) {
                    return wrapInertiaPropsHtml("{}");
                }
                throw new IllegalArgumentException("Unexpected URL: " + targetUrl);
            }
        };

        // 1. 30-day cadence checks
        when(systemSettingRepository.findBySettingKey(SeuOfficialSyncService.LAST_SYNC_AT_KEY))
                .thenReturn(Optional.empty());
        assertTrue(officialSync.isMonthlySyncDue(), "Missing timestamp must require sync");

        when(systemSettingRepository.findBySettingKey(SeuOfficialSyncService.LAST_SYNC_AT_KEY))
                .thenReturn(Optional.of(new SystemSetting(
                        SeuOfficialSyncService.LAST_SYNC_AT_KEY,
                        LocalDateTime.now().minusDays(10).toString())));
        assertFalse(officialSync.isMonthlySyncDue(), "10 days old must not trigger 30-day sync");

        when(systemSettingRepository.findBySettingKey(SeuOfficialSyncService.LAST_SYNC_AT_KEY))
                .thenReturn(Optional.of(new SystemSetting(
                        SeuOfficialSyncService.LAST_SYNC_AT_KEY,
                        LocalDateTime.now().minusDays(31).toString())));
        assertTrue(officialSync.isMonthlySyncDue(), "31 days old must trigger 30-day sync");

        // 2. Active CSE curriculum syncs while inactive SWE is skipped
        when(departmentRepository.findAllByOrderByDisplayOrderAscIdAsc()).thenReturn(List.of(cse, swe));
        when(courseRepository.findAll()).thenReturn(Collections.emptyList());

        Map<String, Object> fullReport = officialSync.syncAllFromSeuOfficial(true);
        assertEquals(Boolean.TRUE, fullReport.get("success"));

        @SuppressWarnings("unchecked")
        Map<String, Object> courseReport = (Map<String, Object>) fullReport.get("courses");
        assertEquals(2, courseReport.get("added"));
        @SuppressWarnings("unchecked")
        List<String> syncedDepts = (List<String>) courseReport.get("syncedDepartments");
        assertEquals(List.of("CSE"), syncedDepts, "Only active CSE curriculum should be synced while SWE is Coming Soon");

        verify(systemSettingRepository, atLeastOnce()).save(argThat(
                s -> SeuOfficialSyncService.LAST_SYNC_AT_KEY.equals(s.getSettingKey())));
        verify(liveSyncService).broadcast("department", "synced", "ALL");

        // 3. AdminController POST /api/admin/seu-sync/run requires ADMIN or SUPER_ADMIN
        var syncRunMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "runSeuOfficialSync", com.notelagbe.security.CustomUserDetails.class);
        assertEquals("hasAnyRole('ADMIN', 'SUPER_ADMIN')",
                syncRunMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());
    }

    @Test
    void facebookAutoPostRespectsSuperAdminSecurityGeneratesCaptionAndMasksSecrets() throws Exception {
        Course course = new Course();
        course.setCode("CSE241");
        course.setTitle("Data Structures");
        course.setDepartment("CSE");

        Teacher teacher = new Teacher();
        teacher.setId(55L);
        teacher.setName("Md. Robiul Islam");
        teacher.setInitial("RI");

        Resource res = new Resource();
        res.setId(88L);
        res.setTitle("CSE241 Final Question");
        res.setType(ResourceType.FINAL_QUESTION);
        res.setSemesterName("Spring 2026");
        res.setDepartment("CSE");
        res.setCourse(course);
        res.setTeacher(teacher);

        when(resourceRepository.findById(88L)).thenReturn(Optional.of(res));

        FacebookPostService fbService = new FacebookPostService(resourceRepository, new ObjectMapper());

        // 1. Without env vars, getConfigStatus masks safely and reports unconfigured
        Map<String, Object> unconfiguredStatus = fbService.getConfigStatus();
        assertEquals(Boolean.FALSE, unconfiguredStatus.get("configured"));
        assertEquals("info.notelagbe@gmail.com", unconfiguredStatus.get("contactEmail"));

        // 2. Fallback AI-ready caption supports EN/BN and Links ON/OFF (organic reach mode)
        Map<String, Object> cap = fbService.generateAiCaption(88L, "professional", "en", true, "https://note-lagbe-sandy.vercel.app");
        String captionText = String.valueOf(cap.get("caption"));
        assertTrue(captionText.contains("https://note-lagbe-sandy.vercel.app/courses/CSE241"));
        assertTrue(captionText.contains("info.notelagbe@gmail.com"));
        assertTrue(captionText.contains("https://www.facebook.com/profile.php?id=61596670302773"));

        Map<String, Object> capBn = fbService.generateAiCaption(88L, "exam", "bn", true, "https://note-lagbe-sandy.vercel.app");
        assertEquals("bn", capBn.get("language"));
        assertTrue(String.valueOf(capBn.get("caption")).contains("https://note-lagbe-sandy.vercel.app/courses/CSE241"));

        Map<String, Object> capNoLinks = fbService.generateAiCaption(88L, "professional", "en", false, "https://note-lagbe-sandy.vercel.app");
        String noLinkText = String.valueOf(capNoLinks.get("caption"));
        assertFalse(noLinkText.contains("https://"), "Links OFF mode must strip all external URLs");
        assertTrue(noLinkText.contains("info.notelagbe@gmail.com"), "Links OFF mode must keep contact email");

        // 3. Publish rejects cleanly with BAD_REQUEST if FACEBOOK_PAGE_ID / TOKEN env vars are missing
        ApiException missingCredsErr = assertThrows(ApiException.class,
                () -> fbService.publishResourceToFacebook(88L, captionText, "data:image/png;base64,iVBORw0KGgo=", null));
        assertEquals(org.springframework.http.HttpStatus.BAD_REQUEST, missingCredsErr.getStatus());

        // 4. All Facebook AdminController endpoints enforce strict ROLE_SUPER_ADMIN
        var fbStatusMethod = com.notelagbe.controller.AdminController.class.getMethod("getFacebookConfigStatus");
        assertEquals("hasRole('SUPER_ADMIN')",
                fbStatusMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());

        var fbCapMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "generateFacebookCaption", Long.class, Map.class);
        assertEquals("hasRole('SUPER_ADMIN')",
                fbCapMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());

        var fbPubMethod = com.notelagbe.controller.AdminController.class.getMethod(
                "publishResourceToFacebook", Long.class, Map.class, com.notelagbe.security.CustomUserDetails.class);
        assertEquals("hasRole('SUPER_ADMIN')",
                fbPubMethod.getAnnotation(org.springframework.security.access.prepost.PreAuthorize.class).value());
    }

    @Test
    void advisingCatalogDefaultsToActiveAcademicSemesterAndStaysEmptyWithoutAutoSeedingSpringData() {
        String activeSem = AdvisingScheduleService.getCurrentAcademicSemester();
        assertNotNull(activeSem);
        assertTrue(activeSem.matches("^(Spring|Summer|Fall)\\s+20\\d{2}$"));

        AdvisingScheduleService svc = new AdvisingScheduleService(offeredSectionRepository, new ObjectMapper());

        // Startup init must NOT seed past Spring 2026 sections
        svc.initDefaultAdvisingData();
        verify(offeredSectionRepository, never()).save(any());
        verify(offeredSectionRepository, never()).saveAll(any());

        // When no sections are uploaded for active semester, catalog returns 0 sections / 0 courses
        when(offeredSectionRepository.findBySemesterOrderByCourseCodeAscSectionNumberAsc(activeSem))
                .thenReturn(Collections.emptyList());
        when(offeredSectionRepository.findDistinctSemesters()).thenReturn(List.of("Spring 2026"));

        Map<String, Object> adminCatalog = svc.getAdminMasterCatalog(null);
        assertEquals(activeSem, adminCatalog.get("semester"));
        assertEquals(0, adminCatalog.get("totalSections"));
        assertEquals(0, adminCatalog.get("totalCourses"));

        // Legacy Spring 2026 seed reset cannot pollute Fall 2026 or future semesters
        assertThrows(IllegalArgumentException.class, () -> svc.resetToDefaultCatalog("Fall 2026"));
    }
}
