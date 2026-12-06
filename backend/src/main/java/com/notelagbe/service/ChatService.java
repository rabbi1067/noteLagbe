package com.notelagbe.service;

import com.notelagbe.dto.ChatMessageDto;
import com.notelagbe.dto.ChatMessageRequest;
import com.notelagbe.entity.ChatMessage;
import com.notelagbe.entity.Role;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.entity.User;
import com.notelagbe.exception.ApiException;
import com.notelagbe.exception.ResourceNotFoundException;
import com.notelagbe.repository.ChatMessageRepository;
import com.notelagbe.repository.SystemSettingRepository;
import com.notelagbe.repository.UserRepository;
import com.notelagbe.security.FileUploadSecurityValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ChatService {

    private static final Logger log = LoggerFactory.getLogger(ChatService.class);

    public static final String SETTING_KEY_CHAT_RETENTION_DAYS = "CHAT_RETENTION_DAYS";
    public static final int DEFAULT_RETENTION_DAYS = 30;
    public static final int MIN_RETENTION_DAYS = 7;
    public static final int MAX_RETENTION_DAYS = 365;
    public static final List<Integer> ALLOWED_RETENTION_PRESETS = List.of(7, 15, 30, 60, 90);

    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final ProfanityFilterService profanityFilterService;
    private final LiveSyncService liveSyncService;
    private final InputSanitizationService inputSanitizationService;
    private final SystemSettingRepository systemSettingRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private CloudinaryService cloudinaryService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.notelagbe.security.UserDetailsServiceImpl userDetailsServiceImpl;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public void setCloudinaryService(CloudinaryService cloudinaryService) {
        this.cloudinaryService = cloudinaryService;
    }

    public ChatService(ChatMessageRepository chatMessageRepository,
                       UserRepository userRepository,
                       ProfanityFilterService profanityFilterService,
                       LiveSyncService liveSyncService,
                       InputSanitizationService inputSanitizationService,
                       SystemSettingRepository systemSettingRepository) {
        this.chatMessageRepository = chatMessageRepository;
        this.userRepository = userRepository;
        this.profanityFilterService = profanityFilterService;
        this.liveSyncService = liveSyncService;
        this.inputSanitizationService = inputSanitizationService;
        this.systemSettingRepository = systemSettingRepository;
    }

    @jakarta.annotation.PostConstruct
    @Transactional
    public void sanitizeHistoricalAdminMessages() {
        // Ensure legacy TiDB/MySQL/PostgreSQL NOT NULL constraint on sender_email is dropped cleanly
        if (jdbcTemplate != null) {
            for (String ddl : List.of(
                    "ALTER TABLE chat_messages MODIFY COLUMN sender_email VARCHAR(255) NULL",
                    "ALTER TABLE chat_messages ALTER COLUMN sender_email DROP NOT NULL",
                    "ALTER TABLE chat_messages ALTER COLUMN sender_email SET NULL"
            )) {
                try {
                    jdbcTemplate.execute(ddl);
                    break;
                } catch (Exception ignored) {}
            }
        }
        try {
            int updated = chatMessageRepository.maskHistoricalStaffMessages(
                    List.of(Role.ROLE_ADMIN, Role.ROLE_SUPER_ADMIN, Role.ROLE_MANAGER));
            if (updated > 0) {
                log.info("Sanitized {} historical staff chat messages: masked name to NoteLagbe Admin and stripped emails & avatars", updated);
            }
        } catch (Exception e) {
            log.warn("Failed to sanitize historical staff chat messages: {}", e.getMessage());
        }
    }

    // High-performance thread-safe memory cache to eliminate database load on repeated polls
    private final Object cacheLock = new Object();
    private volatile List<ChatMessage> cachedMessages = null;
    private volatile long cachedMessagesTimestamp = 0L;
    private volatile ChatMessage cachedPinned = null;
    private volatile long cachedPinnedTimestamp = 0L;
    private static final long CACHE_TTL_MS = 20000L; // 20 seconds TTL

    private void invalidateCache() {
        Runnable evictTask = () -> {
            synchronized (cacheLock) {
                cachedMessages = null;
                cachedPinned = null;
                cachedMessagesTimestamp = 0L;
                cachedPinnedTimestamp = 0L;
            }
        };
        evictTask.run();
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    evictTask.run();
                }
            });
        }
    }

    @Transactional(readOnly = true)
    public List<ChatMessageDto> getRecentMessages(Long currentUserId) {
        return getRecentMessages(currentUserId, false);
    }

    @Transactional(readOnly = true)
    public List<ChatMessageDto> getRecentMessages(Long currentUserId, boolean includeStudentEmail) {
        long now = System.currentTimeMillis();
        List<ChatMessage> list = cachedMessages;
        if (list == null || (now - cachedMessagesTimestamp) > CACHE_TTL_MS) {
            synchronized (cacheLock) {
                if (cachedMessages == null || (now - cachedMessagesTimestamp) > CACHE_TTL_MS) {
                    List<ChatMessage> latestDesc = chatMessageRepository.findTop150ByDeletedFalseOrderByCreatedAtDesc();
                    List<ChatMessage> chronological = new ArrayList<>(latestDesc);
                    Collections.reverse(chronological);
                    cachedMessages = chronological;
                    cachedMessagesTimestamp = System.currentTimeMillis();
                }
                list = cachedMessages;
            }
        }
        return list.stream()
                .map(m -> ChatMessageDto.fromEntity(m, currentUserId, includeStudentEmail))
                .collect(Collectors.toList());
    }

    private void markSenderReadUpTo(User user, Long messageId) {
        if (user == null || user.getId() == null || messageId == null || messageId <= 0) {
            return;
        }
        try {
            User fresh = userRepository.findById(user.getId()).orElse(null);
            if (fresh != null) {
                long existing = fresh.getChatLastReadMessageId() != null ? fresh.getChatLastReadMessageId() : 0L;
                if (messageId > existing) {
                    fresh.setChatLastReadMessageId(messageId);
                    userRepository.save(fresh);
                    if (userDetailsServiceImpl != null && fresh.getEmail() != null) {
                        userDetailsServiceImpl.evictUserCache(fresh.getEmail());
                    }
                }
            }
        } catch (Exception e) {
            log.warn("Failed to update sender chatLastReadMessageId: {}", e.getMessage());
        }
    }

    @Transactional
    public long markMessagesAsRead(User actor, Long lastMessageId) {
        if (actor == null || actor.getId() == null) {
            return 0L;
        }
        User freshUser = userRepository.findById(actor.getId()).orElse(actor);
        long targetId = (lastMessageId != null && lastMessageId > 0)
                ? lastMessageId
                : chatMessageRepository.findTop1ByDeletedFalseOrderByIdDesc()
                        .map(ChatMessage::getId)
                        .orElse(0L);
        long existing = freshUser.getChatLastReadMessageId() != null ? freshUser.getChatLastReadMessageId() : 0L;
        if (targetId > existing) {
            freshUser.setChatLastReadMessageId(targetId);
            userRepository.save(freshUser);
            if (userDetailsServiceImpl != null && freshUser.getEmail() != null) {
                userDetailsServiceImpl.evictUserCache(freshUser.getEmail());
            }
            return targetId;
        }
        return existing;
    }

    @Transactional(readOnly = true)
    public ChatMessageDto getActivePinnedMessage(Long currentUserId) {
        return getActivePinnedMessage(currentUserId, false);
    }

    @Transactional(readOnly = true)
    public ChatMessageDto getActivePinnedMessage(Long currentUserId, boolean includeStudentEmail) {
        long now = System.currentTimeMillis();
        ChatMessage pin = cachedPinned;
        if (cachedPinnedTimestamp == 0L || (now - cachedPinnedTimestamp) > CACHE_TTL_MS) {
            synchronized (cacheLock) {
                if (cachedPinnedTimestamp == 0L || (now - cachedPinnedTimestamp) > CACHE_TTL_MS) {
                    List<ChatMessage> pinned = chatMessageRepository
                            .findByPinnedTrueAndDeletedFalseAndPinExpiresAtAfterOrderByPinnedAtDesc(LocalDateTime.now());
                    cachedPinned = pinned.isEmpty() ? null : pinned.get(0);
                    cachedPinnedTimestamp = System.currentTimeMillis();
                }
                pin = cachedPinned;
            }
        }
        if (pin == null) {
            return null;
        }
        return ChatMessageDto.fromEntity(pin, currentUserId, includeStudentEmail);
    }

    @Transactional
    public ChatMessageDto sendTextMessage(User sender, ChatMessageRequest req) {
        boolean isStaff = sender.getRole() == Role.ROLE_ADMIN ||
                          sender.getRole() == Role.ROLE_SUPER_ADMIN ||
                          sender.getRole() == Role.ROLE_MANAGER;

        if (!isStaff && sender.isChatBlocked()) {
            throw new ApiException("Your chat privileges have been suspended by an administrator due to policy violations.");
        }

        if (req.getText() == null || req.getText().trim().isEmpty()) {
            throw new ApiException("Message text cannot be empty.");
        }

        String rawText = req.getText().trim();
        if (!isStaff) {
            String[] words = rawText.split("\\s+");
            if (rawText.length() > 500) {
                throw new ApiException("Message is too long. Student messages are limited to 500 characters (approx. 100 words) to prevent database overload.");
            }
            if (words.length > 100) {
                throw new ApiException("Message cannot exceed 100 words for students. Please send concise messages.");
            }
        }

        // Apply enterprise input threat shield & automated profanity filter
        String cleanText = inputSanitizationService.sanitizeAndValidateChatMessage(rawText);

        ChatMessage msg = new ChatMessage();
        msg.setSender(sender);
        if (isStaff) {
            // Mask personal admin details completely (use non-personal system marker in DB to satisfy legacy NOT NULL columns cleanly;
            // ChatMessageDto always masks senderEmail to null in API responses)
            msg.setSenderName("NoteLagbe Admin");
            msg.setSenderEmail("admin@notelagbe.system");
            msg.setSenderAvatarUrl(null);
        } else {
            msg.setSenderName(sender.getName());
            msg.setSenderEmail(sender.getEmail());
            msg.setSenderAvatarUrl(sender.getAvatarUrl());
        }
        msg.setSenderRole(sender.getRole() != null ? sender.getRole() : Role.ROLE_STUDENT);
        msg.setMessageType("TEXT");
        msg.setText(cleanText);
        msg.setCreatedAt(LocalDateTime.now());

        if (req.getReplyToId() != null) {
            chatMessageRepository.findById(req.getReplyToId()).ifPresent(parentMsg -> {
                msg.setReplyToId(parentMsg.getId());
                boolean parentIsStaff = parentMsg.getSenderRole() == Role.ROLE_ADMIN ||
                                        parentMsg.getSenderRole() == Role.ROLE_SUPER_ADMIN ||
                                        parentMsg.getSenderRole() == Role.ROLE_MANAGER;
                msg.setReplyToSender(parentIsStaff ? "NoteLagbe Admin" : (parentMsg.getSenderName() != null ? parentMsg.getSenderName() : "Community Member"));
                String snippet = parentMsg.getText();
                if (snippet == null || snippet.isBlank()) {
                    snippet = "VOICE".equalsIgnoreCase(parentMsg.getMessageType()) ? "Voice Message" : "Shared Media";
                } else if (snippet.length() > 100) {
                    snippet = snippet.substring(0, 97) + "...";
                }
                msg.setReplyToText(snippet);
            });
        }

        ChatMessage saved = saveChatMessageSafely(msg, isStaff);
        markSenderReadUpTo(sender, saved.getId());
        invalidateCache();
        liveSyncService.broadcast("chat", "message_created", saved.getId());
        return ChatMessageDto.fromEntity(saved, sender.getId());
    }

    private ChatMessage saveChatMessageSafely(ChatMessage msg, boolean isStaff) {
        try {
            return chatMessageRepository.saveAndFlush(msg);
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            if (isStaff && msg.getSenderEmail() == null) {
                msg.setSenderEmail("admin@notelagbe.system");
                return chatMessageRepository.save(msg);
            }
            throw ex;
        }
    }

    private void applyVerifiedReplyMetadata(ChatMessage msg, Long replyToId) {
        if (replyToId == null) {
            return;
        }
        chatMessageRepository.findById(replyToId).ifPresent(parentMsg -> {
            msg.setReplyToId(parentMsg.getId());
            boolean parentIsStaff = parentMsg.getSenderRole() == Role.ROLE_ADMIN ||
                                    parentMsg.getSenderRole() == Role.ROLE_SUPER_ADMIN ||
                                    parentMsg.getSenderRole() == Role.ROLE_MANAGER;
            msg.setReplyToSender(parentIsStaff ? "NoteLagbe Admin" : (parentMsg.getSenderName() != null ? parentMsg.getSenderName() : "Community Member"));
            String snippet = parentMsg.getText();
            if (snippet == null || snippet.isBlank()) {
                snippet = "VOICE".equalsIgnoreCase(parentMsg.getMessageType()) ? "Voice Message" : "Shared Media";
            } else if (snippet.length() > 100) {
                snippet = snippet.substring(0, 97) + "...";
            }
            msg.setReplyToText(snippet);
        });
    }

    @Transactional
    public ChatMessageDto sendVoiceMessage(User sender,
                                          MultipartFile audioFile,
                                          Integer duration,
                                          Long replyToId,
                                          String replyToSender,
                                          String replyToText) throws IOException {
        boolean isStaff = sender.getRole() == Role.ROLE_ADMIN ||
                          sender.getRole() == Role.ROLE_SUPER_ADMIN ||
                          sender.getRole() == Role.ROLE_MANAGER;

        if (!isStaff && sender.isChatBlocked()) {
            throw new ApiException("Your chat privileges have been suspended by an administrator.");
        }

        String extDot = FileUploadSecurityValidator.validateAudio(audioFile, FileUploadSecurityValidator.MAX_AUDIO_BYTES);

        String voiceUrl;
        if (cloudinaryService != null && cloudinaryService.isConfigured()) {
            voiceUrl = cloudinaryService.uploadFile(audioFile, "notelagbe/voice", false);
        } else {
            Path uploadDir = Paths.get("uploads", "voice").toAbsolutePath().normalize();
            if (!Files.exists(uploadDir)) {
                Files.createDirectories(uploadDir);
            }

            String fileName = "voice_" + sender.getId() + "_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 8) + extDot;
            Path targetPath = uploadDir.resolve(fileName).normalize();
            if (!targetPath.startsWith(uploadDir)) {
                throw new ApiException("Invalid audio upload destination.");
            }
            Files.copy(audioFile.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
            voiceUrl = "/uploads/voice/" + fileName;
        }

        ChatMessage msg = new ChatMessage();
        msg.setSender(sender);
        if (isStaff) {
            msg.setSenderName("NoteLagbe Admin");
            msg.setSenderEmail("admin@notelagbe.system");
            msg.setSenderAvatarUrl(null);
        } else {
            msg.setSenderName(sender.getName());
            msg.setSenderEmail(sender.getEmail());
            msg.setSenderAvatarUrl(sender.getAvatarUrl());
        }
        msg.setSenderRole(sender.getRole() != null ? sender.getRole() : Role.ROLE_STUDENT);
        msg.setMessageType("VOICE");
        msg.setVoiceUrl(voiceUrl);
        msg.setVoiceDuration(duration != null ? duration : 0);
        msg.setCreatedAt(LocalDateTime.now());

        applyVerifiedReplyMetadata(msg, replyToId);

        ChatMessage saved = saveChatMessageSafely(msg, isStaff);
        markSenderReadUpTo(sender, saved.getId());
        invalidateCache();
        liveSyncService.broadcast("chat", "message_created", saved.getId());
        return ChatMessageDto.fromEntity(saved, sender.getId());
    }

    @Transactional
    public ChatMessageDto sendImageMessage(User sender,
                                          MultipartFile imageFile,
                                          String caption,
                                          Long replyToId,
                                          String replyToSender,
                                          String replyToText) throws IOException {
        boolean isStaff = sender.getRole() == Role.ROLE_ADMIN ||
                          sender.getRole() == Role.ROLE_SUPER_ADMIN ||
                          sender.getRole() == Role.ROLE_MANAGER;

        if (!isStaff && sender.isChatBlocked()) {
            throw new ApiException("Your chat privileges have been suspended by an administrator.");
        }

        if (caption != null && !caption.isBlank() && !isStaff) {
            String cleanCaption = caption.trim();
            String[] words = cleanCaption.split("\\s+");
            if (cleanCaption.length() > 500) {
                throw new ApiException("Image caption cannot exceed 500 characters.");
            }
            if (words.length > 100) {
                throw new ApiException("Image caption cannot exceed 100 words.");
            }
        }

        String extDot = FileUploadSecurityValidator.validateImage(imageFile, 15L * 1024 * 1024);

        String imageUrl;
        if (cloudinaryService != null && cloudinaryService.isConfigured()) {
            imageUrl = cloudinaryService.uploadFile(imageFile, "notelagbe/chat_images", true);
        } else {
            Path uploadDir = Paths.get("uploads", "chat_images").toAbsolutePath().normalize();
            if (!Files.exists(uploadDir)) {
                Files.createDirectories(uploadDir);
            }

            String fileName = "chat_img_" + sender.getId() + "_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 8) + extDot;
            Path targetPath = uploadDir.resolve(fileName).normalize();
            if (!targetPath.startsWith(uploadDir)) {
                throw new ApiException("Invalid image upload destination.");
            }
            Files.copy(imageFile.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
            imageUrl = "/uploads/chat_images/" + fileName;
        }

        ChatMessage msg = new ChatMessage();
        msg.setSender(sender);
        if (isStaff) {
            msg.setSenderName("NoteLagbe Admin");
            msg.setSenderEmail("admin@notelagbe.system");
            msg.setSenderAvatarUrl(null);
        } else {
            msg.setSenderName(sender.getName());
            msg.setSenderEmail(sender.getEmail());
            msg.setSenderAvatarUrl(sender.getAvatarUrl());
        }
        msg.setSenderRole(sender.getRole() != null ? sender.getRole() : Role.ROLE_STUDENT);
        msg.setMessageType("IMAGE");
        msg.setImageUrl(imageUrl);
        String cleanCaption = caption != null ? inputSanitizationService.sanitizePlainText(caption) : "";
        msg.setText(!cleanCaption.isEmpty() ? profanityFilterService.filterProfanity(cleanCaption) : null);
        msg.setCreatedAt(LocalDateTime.now());

        applyVerifiedReplyMetadata(msg, replyToId);

        ChatMessage saved = saveChatMessageSafely(msg, isStaff);
        markSenderReadUpTo(sender, saved.getId());
        invalidateCache();
        liveSyncService.broadcast("chat", "message_created", saved.getId());
        return ChatMessageDto.fromEntity(saved, sender.getId());
    }

    @Transactional
    public ChatMessageDto toggleLike(Long messageId, User user) {
        ChatMessage msg = chatMessageRepository.findByIdForUpdate(messageId)
                .or(() -> chatMessageRepository.findById(messageId))
                .orElseThrow(() -> new ResourceNotFoundException("Message not found with ID: " + messageId));

        if (msg.isDeleted()) {
            throw new ApiException("Cannot react to a deleted message.");
        }

        Set<Long> liked = msg.getLikedUserIds();
        Set<Long> disliked = msg.getDislikedUserIds();
        if (liked.contains(user.getId())) {
            liked.remove(user.getId());
        } else {
            liked.add(user.getId());
            disliked.remove(user.getId());
        }
        msg.setLikesCount(liked.size());
        msg.setDislikesCount(disliked.size());
        ChatMessage saved = chatMessageRepository.save(msg);

        invalidateCache();
        liveSyncService.broadcast("chat", "message_reaction", messageId);
        return ChatMessageDto.fromEntity(saved, user.getId());
    }

    @Transactional
    public ChatMessageDto toggleDislike(Long messageId, User user) {
        ChatMessage msg = chatMessageRepository.findByIdForUpdate(messageId)
                .or(() -> chatMessageRepository.findById(messageId))
                .orElseThrow(() -> new ResourceNotFoundException("Message not found with ID: " + messageId));

        if (msg.isDeleted()) {
            throw new ApiException("Cannot react to a deleted message.");
        }

        Set<Long> liked = msg.getLikedUserIds();
        Set<Long> disliked = msg.getDislikedUserIds();
        if (disliked.contains(user.getId())) {
            disliked.remove(user.getId());
        } else {
            disliked.add(user.getId());
            liked.remove(user.getId());
        }
        msg.setLikesCount(liked.size());
        msg.setDislikesCount(disliked.size());
        ChatMessage saved = chatMessageRepository.save(msg);

        invalidateCache();
        liveSyncService.broadcast("chat", "message_reaction", messageId);
        return ChatMessageDto.fromEntity(saved, user.getId());
    }

    @Transactional
    public ChatMessageDto pinMessage(Long messageId, User admin) {
        // Unpin any previous pinned messages
        List<ChatMessage> existing = chatMessageRepository
                .findByPinnedTrueAndDeletedFalseAndPinExpiresAtAfterOrderByPinnedAtDesc(LocalDateTime.now());
        for (ChatMessage prev : existing) {
            prev.setPinned(false);
            chatMessageRepository.save(prev);
        }

        ChatMessage msg = chatMessageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found with ID: " + messageId));

        msg.setPinned(true);
        msg.setPinnedAt(LocalDateTime.now());
        // Stays pinned for exactly 24 hours, then automatically unpins
        msg.setPinExpiresAt(LocalDateTime.now().plusHours(24));

        ChatMessage saved = chatMessageRepository.save(msg);
        invalidateCache();
        liveSyncService.broadcast("chat", "message_pinned", messageId);
        return ChatMessageDto.fromEntity(saved, admin.getId());
    }

    @Transactional
    public void unpinMessage(Long messageId) {
        ChatMessage msg = chatMessageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found with ID: " + messageId));
        msg.setPinned(false);
        chatMessageRepository.save(msg);
        invalidateCache();
        liveSyncService.broadcast("chat", "message_unpinned", messageId);
    }

    @Transactional
    public void deleteMessage(Long messageId) {
        ChatMessage msg = chatMessageRepository.findById(messageId)
                .orElseThrow(() -> new ResourceNotFoundException("Message not found with ID: " + messageId));
        msg.setDeleted(true);
        msg.setPinned(false);
        chatMessageRepository.save(msg);
        invalidateCache();
        liveSyncService.broadcast("chat", "message_deleted", messageId);
    }

    @Transactional
    public Map<String, Object> setUserChatBlocked(Long userId, boolean blocked) {
        User u = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with ID: " + userId));

        u.setChatBlocked(blocked);
        userRepository.save(u);
        if (userDetailsServiceImpl != null) {
            userDetailsServiceImpl.evictUserCache(u.getEmail());
        }

        liveSyncService.broadcast("user", blocked ? "chat_blocked" : "chat_unblocked", userId);
        return Map.of(
                "success", true,
                "userId", userId,
                "name", u.getName(),
                "email", u.getEmail(),
                "chatBlocked", blocked,
                "message", blocked
                        ? "User has been blocked from sending messages in community chat."
                        : "User chat privileges have been restored."
        );
    }

    /**
     * Auto-unpin scheduler: Runs every 60 seconds.
     * Checks if pinned message has exceeded its 24-hour expiration window.
     */
    @Scheduled(fixedRate = 60000)
    @Transactional
    public void autoUnpinExpiredMessages() {
        int unpinnedCount = chatMessageRepository.unpinExpiredMessages(LocalDateTime.now());
        if (unpinnedCount > 0) {
            log.info("[Chat Auto-Unpin] Unpinned {} expired message(s) after 24 hours.", unpinnedCount);
            invalidateCache();
            liveSyncService.broadcast("chat", "auto_unpinned", null);
        }
    }

    public int getActiveUsersCount() {
        return liveSyncService.getActiveClientsCount();
    }

    public int getRetentionDays() {
        return systemSettingRepository.findBySettingKey(SETTING_KEY_CHAT_RETENTION_DAYS)
                .map(SystemSetting::getSettingValue)
                .map(val -> {
                    try {
                        int parsed = Integer.parseInt(val.trim());
                        if (parsed >= MIN_RETENTION_DAYS && parsed <= MAX_RETENTION_DAYS) {
                            return parsed;
                        }
                    } catch (NumberFormatException ignored) {
                    }
                    return DEFAULT_RETENTION_DAYS;
                })
                .orElse(DEFAULT_RETENTION_DAYS);
    }

    @Transactional
    public Map<String, Object> updateRetentionDays(int days) {
        if (days < MIN_RETENTION_DAYS || days > MAX_RETENTION_DAYS) {
            throw new ApiException("Chat retention window must be between " + MIN_RETENTION_DAYS + " and " + MAX_RETENTION_DAYS + " days.");
        }
        SystemSetting setting = systemSettingRepository.findBySettingKey(SETTING_KEY_CHAT_RETENTION_DAYS)
                .orElse(new SystemSetting(SETTING_KEY_CHAT_RETENTION_DAYS, String.valueOf(days)));
        setting.setSettingValue(String.valueOf(days));
        systemSettingRepository.save(setting);
        liveSyncService.broadcast("chat", "retention_updated", days);
        log.info("[Chat Retention] Super Admin updated rolling chat retention policy to {} days.", days);
        return getRetentionStatus();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getRetentionStatus() {
        int retentionDays = getRetentionDays();
        LocalDateTime cutoff = LocalDateTime.now().minusDays(retentionDays);
        long totalActiveMessages = chatMessageRepository.countActiveMessages();
        long softDeletedMessages = chatMessageRepository.countSoftDeletedMessages();
        long messagesDueForPurge = chatMessageRepository.countPurgeableMessages(cutoff);
        String oldestMessageAt = chatMessageRepository.findTop1ByDeletedFalseOrderByCreatedAtAsc()
                .map(m -> m.getCreatedAt() != null ? m.getCreatedAt().toString() : null)
                .orElse(null);

        Map<String, Object> status = new LinkedHashMap<>();
        status.put("retentionDays", retentionDays);
        status.put("defaultRetentionDays", DEFAULT_RETENTION_DAYS);
        status.put("minRetentionDays", MIN_RETENTION_DAYS);
        status.put("maxRetentionDays", MAX_RETENTION_DAYS);
        status.put("allowedOptions", ALLOWED_RETENTION_PRESETS);
        status.put("totalActiveMessages", totalActiveMessages);
        status.put("softDeletedMessages", softDeletedMessages);
        status.put("messagesDueForPurge", messagesDueForPurge);
        status.put("oldestMessageAt", oldestMessageAt);
        return status;
    }

    @Transactional
    public Map<String, Object> purgeMessagesOlderThanDays(Integer olderThanDays) {
        int targetDays = (olderThanDays != null) ? olderThanDays : getRetentionDays();
        if (targetDays < MIN_RETENTION_DAYS || targetDays > MAX_RETENTION_DAYS) {
            throw new ApiException("Purge retention window must be between " + MIN_RETENTION_DAYS + " and " + MAX_RETENTION_DAYS + " days.");
        }

        LocalDateTime cutoff = LocalDateTime.now().minusDays(targetDays);
        List<ChatMessage> expired = chatMessageRepository.findPurgeableMessages(cutoff);
        List<String> mediaUrlsToDelete = new ArrayList<>();
        int filesDeleted = 0;

        if (!expired.isEmpty()) {
            for (ChatMessage msg : expired) {
                if (msg.getVoiceUrl() != null && !msg.getVoiceUrl().isBlank()) {
                    mediaUrlsToDelete.add(msg.getVoiceUrl().trim());
                }
                if (msg.getImageUrl() != null && !msg.getImageUrl().isBlank()) {
                    mediaUrlsToDelete.add(msg.getImageUrl().trim());
                }
                if (msg.getLikedUserIds() != null) {
                    msg.getLikedUserIds().clear();
                }
                if (msg.getDislikedUserIds() != null) {
                    msg.getDislikedUserIds().clear();
                }
            }
            chatMessageRepository.deleteAll(expired);
            invalidateCache();
            liveSyncService.broadcast("chat", "messages_purged", expired.size());

            if (!mediaUrlsToDelete.isEmpty()) {
                if (TransactionSynchronizationManager.isSynchronizationActive()) {
                    filesDeleted = (int) mediaUrlsToDelete.stream()
                            .filter(u -> (u.contains("cloudinary.com") && cloudinaryService != null && cloudinaryService.isConfigured())
                                    || (u.startsWith("/uploads/") && !u.contains("..")))
                            .count();
                    TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            java.util.concurrent.CompletableFuture.runAsync(() -> {
                                int deleted = deleteChatMediaUrls(mediaUrlsToDelete);
                                log.info("[Chat Auto-Purge] Deleted {} expired chat media files post-commit.", deleted);
                            });
                        }
                    });
                } else {
                    filesDeleted = deleteChatMediaUrls(mediaUrlsToDelete);
                }
            }
            log.info("[Chat Auto-Purge] Permanently removed {} chat messages older than {} days ({} expired media files handled).",
                    expired.size(), targetDays, filesDeleted);
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("success", true);
        result.put("purgedCount", expired.size());
        result.put("filesDeleted", filesDeleted);
        result.put("olderThanDays", targetDays);
        result.put("cutoff", cutoff.toString());
        result.put("message", expired.isEmpty()
                ? "No chat messages exceeded the " + targetDays + "-day retention window."
                : "Permanently purged " + expired.size() + " expired chat message(s) older than " + targetDays + " days.");
        return result;
    }

    /**
     * Rolling FIFO Chat Retention Engine: Runs daily at 2:00 AM server time.
     * Permanently deletes expired messages day-by-day (default > 30 days) without wiping recent conversations.
     */
    @Scheduled(cron = "0 0 2 * * ?")
    @Transactional
    public void purgeExpiredChatMessages() {
        try {
            int retentionDays = getRetentionDays();
            purgeMessagesOlderThanDays(retentionDays);
        } catch (Exception ex) {
            log.error("[Chat Auto-Purge] Scheduled retention sweep failed: {}", ex.getMessage(), ex);
        }
    }

    private int deleteChatMediaUrls(List<String> urls) {
        int removed = 0;
        Path uploadsRoot = Paths.get("uploads").toAbsolutePath().normalize();
        for (String url : urls) {
            if (url == null || url.isBlank()) {
                continue;
            }
            if (url.contains("cloudinary.com") && cloudinaryService != null && cloudinaryService.isConfigured()) {
                try {
                    cloudinaryService.deleteFileByUrl(url);
                    removed++;
                } catch (Exception ex) {
                    log.warn("[Chat Retention] Could not delete expired Cloudinary media {}: {}", url, ex.getMessage());
                }
                continue;
            }
            if (!url.startsWith("/uploads/")) {
                continue;
            }
            String relative = url.substring("/uploads/".length()).replace('\\', '/');
            if (relative.isBlank() || relative.contains("..")) {
                continue;
            }
            try {
                Path target = uploadsRoot.resolve(relative).normalize();
                if (target.startsWith(uploadsRoot) && Files.deleteIfExists(target)) {
                    removed++;
                }
            } catch (Exception ex) {
                log.warn("[Chat Retention] Could not delete expired chat media {}: {}", url, ex.getMessage());
            }
        }
        return removed;
    }
}
