package com.notelagbe.service;

import com.notelagbe.dto.ResourceCreateRequest;
import com.notelagbe.entity.*;
import com.notelagbe.repository.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.lang.reflect.Method;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ContributionAndResourcePersistenceTest {

    @Mock private ContributionRequestRepository contributionRequestRepository;
    @Mock private ResourceRepository resourceRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private TeacherRepository teacherRepository;
    @Mock private TeacherCourseRepository teacherCourseRepository;
    @Mock private UnlockedCourseRepository unlockedCourseRepository;
    @Mock private UnlockedCourseRepository unusedUnlocked;
    @Mock private SubscriptionRepository subscriptionRepository;
    @Mock private SubscriptionService subscriptionService;
    @Mock private LiveSyncService liveSyncService;
    @Mock private InputSanitizationService inputSanitizationService;
    @Mock private NotificationService notificationService;
    @Mock private ResourceDuplicateService resourceDuplicateService;
    @Mock private CloudflareR2Service r2Service;
    @Mock private CloudinaryService cloudinaryService;
    @Mock private EmailService emailService;
    @Mock private CacheManager cacheManager;
    @Mock private Cache adminStatsCache;
    @Mock private Cache adminAnalyticsCache;
    @Mock private Cache coursesCache;

    @Test
    void approveContributionCommitsTransactionBeforeNotificationsCachesAndBroadcasts() {
        ContributionService service = new ContributionService(
                contributionRequestRepository,
                resourceRepository,
                courseRepository,
                teacherRepository,
                teacherCourseRepository,
                unlockedCourseRepository,
                liveSyncService,
                inputSanitizationService,
                notificationService,
                resourceDuplicateService,
                r2Service,
                cloudinaryService
        );
        service.setEmailService(emailService);
        service.setCacheManager(cacheManager);

        TransactionTemplate txTemplate = spy(new TransactionTemplate());
        doAnswer(invocation -> {
            TransactionCallback<?> cb = invocation.getArgument(0);
            return cb.doInTransaction(new SimpleTransactionStatus());
        }).when(txTemplate).execute(any());
        service.setTransactionTemplate(txTemplate);

        User contributor = new User();
        contributor.setId(7L);
        contributor.setName("Student Contributor");
        contributor.setEmail("student7@seu.edu.bd");

        Course uploadedCourse = new Course();
        uploadedCourse.setId(11L);
        uploadedCourse.setCode("CSE241");
        uploadedCourse.setDepartment("CSE");

        Course rewardCourse = new Course();
        rewardCourse.setId(22L);
        rewardCourse.setCode("CSE265");
        rewardCourse.setDepartment("CSE");

        Teacher rewardTeacher = new Teacher();
        rewardTeacher.setId(33L);
        rewardTeacher.setName("Md. Teacher");
        rewardTeacher.setInitial("MDT");

        Resource uploaded = new Resource();
        uploaded.setId(99L);
        uploaded.setTitle("CSE241 Final Question");
        uploaded.setType(ResourceType.FINAL_QUESTION);
        uploaded.setSemesterName("Summer 2026");
        uploaded.setAcademicYear(2026);
        uploaded.setCourse(uploadedCourse);
        uploaded.setStatus(ResourceStatus.PENDING);

        ContributionRequest cr = new ContributionRequest();
        cr.setId(55L);
        cr.setUser(contributor);
        cr.setUploadedResource(uploaded);
        cr.setRequestedCourse1(rewardCourse);
        cr.setRequestedTeacher1(rewardTeacher);
        cr.setRequestedCourse2(rewardCourse);
        cr.setRequestedTeacher2(rewardTeacher);
        cr.setStatus(ResourceStatus.PENDING);

        when(contributionRequestRepository.findByIdForUpdate(55L)).thenReturn(Optional.of(cr));
        when(resourceDuplicateService.normalizeSemesterName(any())).thenReturn("Summer 2026");
        when(resourceDuplicateService.resolveAcademicYear(any(), anyInt())).thenReturn(2026);
        when(contributionRequestRepository.save(any(ContributionRequest.class))).thenAnswer(inv -> inv.getArgument(0));
        when(resourceRepository.save(any(Resource.class))).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(cacheManager.getCache("admin_stats")).thenReturn(adminStatsCache);
        lenient().when(cacheManager.getCache("admin_analytics")).thenReturn(adminAnalyticsCache);
        lenient().when(cacheManager.getCache("courses")).thenReturn(coursesCache);

        ContributionRequest result = service.approveContribution(55L, "Approved!", null, null, null, null, null, null);

        assertEquals(ResourceStatus.APPROVED, result.getStatus());
        assertEquals(ResourceStatus.APPROVED, result.getUploadedResource().getStatus());
        verify(unlockedCourseRepository, times(1)).flush();

        InOrder order = inOrder(txTemplate, adminStatsCache, notificationService, emailService, liveSyncService);
        order.verify(txTemplate).execute(any());
        order.verify(adminStatsCache).clear();
        order.verify(notificationService).createNotification(eq(contributor), anyString(), anyString(), eq("CONTRIBUTION_APPROVED"), eq("/courses"));
        order.verify(emailService).sendContributionApprovalEmail(eq(contributor), eq("CSE241 Final Question"), eq("CSE241"), anyString(), anyString(), eq("Approved!"));
        order.verify(liveSyncService).broadcast("contribution", "approved", 55L);
    }

    @Test
    void createResourceAssignsCourseDepartmentAndEvictsAdminCaches() {
        ResourceService resourceService = new ResourceService(
                resourceRepository,
                courseRepository,
                teacherRepository,
                unusedUnlocked,
                subscriptionRepository,
                subscriptionService,
                liveSyncService,
                contributionRequestRepository,
                cloudinaryService,
                r2Service,
                teacherCourseRepository,
                cacheManager,
                resourceDuplicateService
        );

        Course eeeCourse = new Course();
        eeeCourse.setId(301L);
        eeeCourse.setCode("EEE101");
        eeeCourse.setDepartment("EEE");

        Teacher teacher = new Teacher();
        teacher.setId(401L);
        teacher.setName("Prof. EEE");

        User admin = new User();
        admin.setId(1L);
        admin.setName("Super Admin");
        admin.setRole(Role.ROLE_SUPER_ADMIN);

        ResourceCreateRequest req = new ResourceCreateRequest();
        req.setCourseCode("EEE101");
        req.setTeacherId(401L);
        req.setTitle("EEE101 Midterm Paper");
        req.setType(ResourceType.MID_QUESTION);
        req.setFileUrl("https://res.cloudinary.com/demo/raw/upload/eee101.pdf");
        req.setPreviewUrl("https://res.cloudinary.com/demo/raw/upload/eee101.pdf");
        req.setSemesterName("Fall 2026");
        req.setAcademicYear(2026);

        when(courseRepository.findByCodeIgnoreCase("EEE101")).thenReturn(Optional.of(eeeCourse));
        when(teacherRepository.findById(401L)).thenReturn(Optional.of(teacher));
        when(resourceDuplicateService.normalizeSemesterName("Fall 2026")).thenReturn("Fall 2026");
        when(resourceDuplicateService.resolveAcademicYear("Fall 2026", 2026)).thenReturn(2026);
        when(resourceRepository.save(any(Resource.class))).thenAnswer(inv -> {
            Resource r = inv.getArgument(0);
            r.setId(888L);
            return r;
        });
        when(teacherCourseRepository.existsByCourseIdAndTeacherId(301L, 401L)).thenReturn(false);
        lenient().when(cacheManager.getCache("admin_stats")).thenReturn(adminStatsCache);
        lenient().when(cacheManager.getCache("admin_analytics")).thenReturn(adminAnalyticsCache);
        lenient().when(cacheManager.getCache("courses")).thenReturn(coursesCache);

        Resource created = resourceService.createResource(req, admin);

        assertEquals(888L, created.getId());
        assertEquals("EEE", created.getDepartment());
        assertEquals(ResourceStatus.APPROVED, created.getStatus());
        verify(teacherCourseRepository, times(1)).save(any(TeacherCourse.class));
        verify(adminStatsCache, times(1)).clear();
        verify(adminAnalyticsCache, times(1)).clear();
        verify(coursesCache, times(1)).clear();
        verify(liveSyncService, times(1)).broadcast("resource", "created", 888L);
    }

    @Test
    void contributionFindByIdForUpdateDoesNotUseOuterJoinPessimisticLock() throws Exception {
        Method method = ContributionRequestRepository.class.getMethod("findByIdForUpdate", Long.class);
        assertNull(method.getAnnotation(Lock.class), "findByIdForUpdate must not put @Lock(PESSIMISTIC_WRITE) over EAGER outer joins");
    }

    @Test
    void submitContributionEvictsAdminCachesAndBroadcastsCreation() {
        ContributionService service = new ContributionService(
                contributionRequestRepository,
                resourceRepository,
                courseRepository,
                teacherRepository,
                teacherCourseRepository,
                unlockedCourseRepository,
                liveSyncService,
                inputSanitizationService,
                notificationService,
                resourceDuplicateService,
                r2Service,
                cloudinaryService
        );
        service.setCacheManager(cacheManager);

        User student = new User();
        student.setId(9L);
        student.setName("Student");
        student.setEmail("student9@seu.edu.bd");

        Course cse263 = new Course();
        cse263.setId(61L);
        cse263.setCode("CSE263");
        cse263.setDepartment("CSE");

        Course r1 = new Course();
        r1.setId(62L);
        r1.setCode("CSE265");

        Course r2 = new Course();
        r2.setId(63L);
        r2.setCode("CSE281");

        com.notelagbe.dto.ContributionSubmitRequest req = new com.notelagbe.dto.ContributionSubmitRequest();
        req.setTitle("CSE263 Final Question");
        req.setCourseCode("CSE263");
        req.setDepartment("CSE");
        req.setResourceType(ResourceType.FINAL_QUESTION);
        req.setSemesterName("Fall 2026");
        req.setYear(2026);
        req.setFileUrl("https://res.cloudinary.com/demo/raw/upload/cse263.pdf");
        req.setRewardType("INSTANT_2_COURSES");
        req.setRequestedCourseCode1("CSE265");
        req.setRequestedCourseCode2("CSE281");

        when(inputSanitizationService.validateGenuineText(anyString(), anyString(), anyInt(), anyInt(), anyBoolean()))
                .thenReturn("CSE263 Final Question");
        when(inputSanitizationService.sanitizePlainText(anyString())).thenReturn("Fall 2026");
        when(resourceDuplicateService.normalizeSemesterName("Fall 2026")).thenReturn("Fall 2026");
        when(resourceDuplicateService.resolveAcademicYear("Fall 2026", 2026)).thenReturn(2026);
        when(courseRepository.findByCodeIgnoreCase("CSE263")).thenReturn(Optional.of(cse263));
        when(courseRepository.findByCodeIgnoreCase("CSE265")).thenReturn(Optional.of(r1));
        when(courseRepository.findByCodeIgnoreCase("CSE281")).thenReturn(Optional.of(r2));
        when(resourceRepository.save(any(Resource.class))).thenAnswer(inv -> {
            Resource res = inv.getArgument(0);
            res.setId(701L);
            return res;
        });
        when(contributionRequestRepository.save(any(ContributionRequest.class))).thenAnswer(inv -> {
            ContributionRequest cr = inv.getArgument(0);
            cr.setId(801L);
            return cr;
        });
        lenient().when(cacheManager.getCache("admin_stats")).thenReturn(adminStatsCache);
        lenient().when(cacheManager.getCache("admin_analytics")).thenReturn(adminAnalyticsCache);

        ContributionRequest saved = service.submitContribution(req, student);

        assertEquals(801L, saved.getId());
        assertEquals(ResourceStatus.PENDING, saved.getStatus());
        verify(adminStatsCache, times(1)).clear();
        verify(adminAnalyticsCache, times(1)).clear();
        verify(liveSyncService, times(1)).broadcast("contribution", "created", 801L);
        verify(liveSyncService, times(1)).broadcast("resource", "created", 701L);
    }

    @Test
    void dashboardStatsCountsOnlyApprovedResourcesNotRejectedOrPending() {
        UserRepository userRepo = mock(UserRepository.class);
        PaymentRequestRepository paymentRepo = mock(PaymentRequestRepository.class);
        WaiverRequestRepository waiverRepo = mock(WaiverRequestRepository.class);
        ReviewRepository reviewRepo = mock(ReviewRepository.class);
        NotificationRepository notificationRepo = mock(NotificationRepository.class);
        UserCourseReviewRepository courseReviewRepo = mock(UserCourseReviewRepository.class);
        ActivityLogRepository activityLogRepo = mock(ActivityLogRepository.class);

        AdminService adminService = new AdminService(
                userRepo,
                teacherRepository,
                courseRepository,
                resourceRepository,
                paymentRepo,
                contributionRequestRepository,
                waiverRepo,
                reviewRepo,
                mock(org.springframework.security.crypto.password.PasswordEncoder.class),
                notificationRepo,
                unlockedCourseRepository,
                subscriptionRepository,
                courseReviewRepo,
                liveSyncService,
                notificationService,
                emailService,
                activityLogRepo
        );

        when(resourceRepository.countByStatus(ResourceStatus.APPROVED)).thenReturn(387L);
        lenient().when(resourceRepository.count()).thenReturn(400L);

        com.notelagbe.dto.AdminDashboardStats stats = adminService.getDashboardStats();

        assertEquals(387L, stats.getTotalResources());
        verify(resourceRepository, times(1)).countByStatus(ResourceStatus.APPROVED);
        verify(resourceRepository, never()).count();
    }
}
