package com.notelagbe.security;

import com.notelagbe.config.RateLimitFilter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RateLimitAndAdminBypassTest {

    @Mock
    private JwtTokenProvider tokenProvider;

    @InjectMocks
    private RateLimitFilter rateLimitFilter;

    @BeforeEach
    void setUp() {
        rateLimitFilter.cleanupIdleBuckets();
    }

    @Test
    void studentBurstClicksBlockedByRapidMutationGuard() throws Exception {
        MockHttpServletRequest request1 = new MockHttpServletRequest("POST", "/api/reviews");
        request1.setRemoteAddr("198.51.100.12");
        MockHttpServletResponse response1 = new MockHttpServletResponse();
        MockFilterChain filterChain1 = new MockFilterChain();

        rateLimitFilter.doFilter(request1, response1, filterChain1);
        assertEquals(200, response1.getStatus());

        // Immediate rapid follow-up click (within < 350ms)
        MockHttpServletRequest request2 = new MockHttpServletRequest("POST", "/api/reviews");
        request2.setRemoteAddr("198.51.100.12");
        MockHttpServletResponse response2 = new MockHttpServletResponse();
        MockFilterChain filterChain2 = new MockFilterChain();

        rateLimitFilter.doFilter(request2, response2, filterChain2);
        assertEquals(429, response2.getStatus());
        assertTrue(response2.getContentAsString().contains("Too Many Requests"));
        assertTrue(response2.getContentAsString().contains("খুব দ্রুত ক্লিক করছেন"));
    }

    @Test
    void adminRapidClicksBypassRapidMutationGuardAndRateLimits() throws Exception {
        String adminToken = "valid.admin.jwt.token";
        when(tokenProvider.validateToken(adminToken)).thenReturn(true);
        when(tokenProvider.getRolesFromToken(adminToken)).thenReturn("ROLE_ADMIN");

        // 10 consecutive rapid POST uploads (like bulk uploading lecture notes or question papers)
        for (int i = 0; i < 10; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/admin/resources");
            request.setRemoteAddr("203.0.113.88");
            request.addHeader("Authorization", "Bearer " + adminToken);
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockFilterChain filterChain = new MockFilterChain();

            rateLimitFilter.doFilter(request, response, filterChain);
            assertEquals(200, response.getStatus(), "Admin upload #" + (i + 1) + " must not be blocked!");
        }
    }

    @Test
    void superAdminBypassesRateLimits() throws Exception {
        String superAdminToken = "valid.superadmin.jwt.token";
        when(tokenProvider.validateToken(superAdminToken)).thenReturn(true);
        when(tokenProvider.getRolesFromToken(superAdminToken)).thenReturn("ROLE_SUPER_ADMIN");

        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/admin/teachers");
        request.setRemoteAddr("198.51.100.99");
        request.addHeader("Authorization", "Bearer " + superAdminToken);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        rateLimitFilter.doFilter(request, response, filterChain);
        assertEquals(200, response.getStatus());
    }

    @Test
    void xForwardedForLeftmostSpoofingCannotBypassRapidMutationGuard() throws Exception {
        MockHttpServletRequest req1 = new MockHttpServletRequest("POST", "/api/reviews");
        req1.addHeader("X-Forwarded-For", "1.1.1.1, 203.0.113.77");
        MockHttpServletResponse res1 = new MockHttpServletResponse();
        rateLimitFilter.doFilter(req1, res1, new MockFilterChain());
        assertEquals(200, res1.getStatus());

        MockHttpServletRequest req2 = new MockHttpServletRequest("POST", "/api/reviews");
        req2.addHeader("X-Forwarded-For", "8.8.8.8, 203.0.113.77");
        MockHttpServletResponse res2 = new MockHttpServletResponse();
        rateLimitFilter.doFilter(req2, res2, new MockFilterChain());
        assertEquals(429, res2.getStatus(), "Spoofing leftmost X-Forwarded-For must not bypass rate limits");
    }

    @Test
    void concurrentMobileCarrierLoginsOnSameIpNotBlockedByBurstGuard() throws Exception {
        for (int i = 0; i < 5; i++) {
            MockHttpServletRequest loginReq = new MockHttpServletRequest("POST", "/api/auth/login");
            loginReq.setRemoteAddr("103.248.12.10");
            MockHttpServletResponse loginRes = new MockHttpServletResponse();
            rateLimitFilter.doFilter(loginReq, loginRes, new MockFilterChain());
            assertEquals(200, loginRes.getStatus(), "Concurrent mobile CG-NAT login #" + (i + 1) + " should not be burst-dropped");

            MockHttpServletRequest googleReq = new MockHttpServletRequest("POST", "/api/auth/google");
            googleReq.setRemoteAddr("103.248.12.10");
            MockHttpServletResponse googleRes = new MockHttpServletResponse();
            rateLimitFilter.doFilter(googleReq, googleRes, new MockFilterChain());
            assertEquals(200, googleRes.getStatus(), "Concurrent mobile CG-NAT Google SSO #" + (i + 1) + " should not be burst-dropped");
        }
    }

    @Test
    void publicRemoteIpCannotSpoofForwardedHeaders() throws Exception {
        MockHttpServletRequest req1 = new MockHttpServletRequest("POST", "/api/reviews");
        req1.setRemoteAddr("198.51.100.55");
        req1.addHeader("CF-Ray", "fake-ray");
        req1.addHeader("CF-Connecting-IP", "1.2.3.4");
        req1.addHeader("X-Forwarded-For", "1.2.3.4");
        MockHttpServletResponse res1 = new MockHttpServletResponse();
        rateLimitFilter.doFilter(req1, res1, new MockFilterChain());
        assertEquals(200, res1.getStatus());

        MockHttpServletRequest req2 = new MockHttpServletRequest("POST", "/api/reviews");
        req2.setRemoteAddr("198.51.100.55");
        req2.addHeader("CF-Ray", "fake-ray-2");
        req2.addHeader("CF-Connecting-IP", "5.6.7.8");
        req2.addHeader("X-Forwarded-For", "5.6.7.8");
        MockHttpServletResponse res2 = new MockHttpServletResponse();
        rateLimitFilter.doFilter(req2, res2, new MockFilterChain());
        assertEquals(429, res2.getStatus(), "Direct public IP must not bypass rate limits using spoofed proxy headers");
    }
}
