package com.notelagbe.controller;

import com.notelagbe.entity.ChatMessage;
import com.notelagbe.repository.ChatMessageRepository;
import com.notelagbe.security.CustomUserDetails;
import com.notelagbe.service.AuthService;
import com.notelagbe.service.NoticeService;
import com.notelagbe.service.NotificationService;
import com.notelagbe.service.PricingCampaignService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Single unified shell bootstrap endpoint to avoid waterfall calls for
 * profile, active notices, unread notifications, active campaign banner, and chat badge.
 */
@RestController
@RequestMapping("/api")
public class BootstrapController {

    private final AuthService authService;
    private final NoticeService noticeService;
    private final NotificationService notificationService;
    private final PricingCampaignService pricingCampaignService;
    private final ChatMessageRepository chatMessageRepository;

    public BootstrapController(AuthService authService,
                               NoticeService noticeService,
                               NotificationService notificationService,
                               PricingCampaignService pricingCampaignService,
                               ChatMessageRepository chatMessageRepository) {
        this.authService = authService;
        this.noticeService = noticeService;
        this.notificationService = notificationService;
        this.pricingCampaignService = pricingCampaignService;
        this.chatMessageRepository = chatMessageRepository;
    }

    @GetMapping("/bootstrap")
    public ResponseEntity<Map<String, Object>> getShellBootstrap(
            @AuthenticationPrincipal CustomUserDetails userDetails) {
        Map<String, Object> payload = new LinkedHashMap<>();

        if (userDetails != null && userDetails.getUser() != null) {
            try {
                payload.put("user", authService.getCurrentUserProfile(userDetails.getUser()));
            } catch (Exception ex) {
                payload.put("user", null);
            }
            try {
                payload.put("unreadNotificationsCount", notificationService.getUnreadCount(userDetails.getId()));
            } catch (Exception ex) {
                payload.put("unreadNotificationsCount", 0L);
            }
        } else {
            payload.put("user", null);
            payload.put("unreadNotificationsCount", 0L);
        }

        try {
            payload.put("notices", noticeService.getActiveNotices());
        } catch (Exception ex) {
            payload.put("notices", List.of());
        }

        try {
            payload.put("activeCampaign", pricingCampaignService.getPricingOverview());
        } catch (Exception ex) {
            payload.put("activeCampaign", null);
        }

        try {
            long latestChatId = chatMessageRepository.findTop1ByDeletedFalseOrderByIdDesc()
                    .map(ChatMessage::getId)
                    .orElse(0L);
            payload.put("latestChatId", latestChatId);
        } catch (Exception ex) {
            payload.put("latestChatId", 0L);
        }

        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(payload);
    }
}
