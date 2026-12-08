package com.notelagbe.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.notelagbe.entity.PaymentMethod;
import com.notelagbe.entity.PaymentRequest;
import com.notelagbe.entity.PlanType;
import com.notelagbe.entity.Role;
import com.notelagbe.entity.SystemSetting;
import com.notelagbe.entity.User;
import com.notelagbe.entity.WaiverRequest;
import com.notelagbe.exception.ApiException;
import com.notelagbe.repository.SystemSettingRepository;
import com.notelagbe.repository.UserRepository;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    public static final String SETTING_KEY_EMAIL_ENABLED = "EMAIL_NOTIFICATIONS_ENABLED";
    public static final String SETTING_KEY_SUPER_ADMIN_ALERT_EMAIL = "SUPER_ADMIN_ALERT_EMAIL";

    public static final String EVENT_STUDENT_WELCOME = "STUDENT_WELCOME";
    public static final String EVENT_PASSWORD_RESET_OTP = "PASSWORD_RESET_OTP";
    public static final String EVENT_PAYMENT_APPROVAL = "PAYMENT_APPROVAL";
    public static final String EVENT_PAYMENT_PENDING = "PAYMENT_PENDING";
    public static final String EVENT_PAYMENT_REJECTION = "PAYMENT_REJECTION";
    public static final String EVENT_WAIVER_APPROVAL = "WAIVER_APPROVAL";
    public static final String EVENT_COURSE_GIFT = "COURSE_GIFT";
    public static final String EVENT_CONTRIBUTION_APPROVAL = "CONTRIBUTION_APPROVAL";
    public static final String EVENT_ADMIN_PAYMENT_ALERT = "ADMIN_PAYMENT_ALERT";
    public static final String EVENT_ADMIN_WAIVER_ALERT = "ADMIN_WAIVER_ALERT";
    public static final String EVENT_ADMIN_SECURITY_ALERT = "ADMIN_SECURITY_ALERT";

    public static final List<String> ALL_EMAIL_EVENTS = List.of(
            EVENT_STUDENT_WELCOME,
            EVENT_PASSWORD_RESET_OTP,
            EVENT_PAYMENT_APPROVAL,
            EVENT_PAYMENT_PENDING,
            EVENT_PAYMENT_REJECTION,
            EVENT_WAIVER_APPROVAL,
            EVENT_COURSE_GIFT,
            EVENT_CONTRIBUTION_APPROVAL,
            EVENT_ADMIN_PAYMENT_ALERT,
            EVENT_ADMIN_WAIVER_ALERT,
            EVENT_ADMIN_SECURITY_ALERT
    );
    public static final String SETTING_KEY_PROVIDER = "EMAIL_PROVIDER";
    public static final String SETTING_KEY_SENDER_EMAIL = "EMAIL_SENDER_ADDRESS";
    public static final String SETTING_KEY_SENDER_NAME = "EMAIL_SENDER_NAME";
    public static final String SETTING_KEY_SMTP_HOST = "EMAIL_SMTP_HOST";
    public static final String SETTING_KEY_SMTP_PORT = "EMAIL_SMTP_PORT";
    public static final String SETTING_KEY_SMTP_PASSWORD = "EMAIL_SMTP_PASSWORD";
    public static final String SETTING_KEY_API_KEY = "EMAIL_API_KEY";
    public static final String SETTING_KEY_WEBHOOK_URL = "EMAIL_WEBHOOK_URL";

    public static final String PROVIDER_VERCEL_RELAY = "VERCEL_RELAY";
    public static final String PROVIDER_SMTP = "SMTP";
    public static final String PROVIDER_BREVO = "BREVO";
    public static final String PROVIDER_RESEND = "RESEND";
    public static final String PROVIDER_APPS_SCRIPT = "APPS_SCRIPT";

    private static final String BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
    private static final String RESEND_ENDPOINT = "https://api.resend.com/emails";
    private static final String APPS_SCRIPT_PREFIX = "https://script.google.com/macros/s/";
    private static final int MAX_PENDING_RELAY_NONCES = 500;
    private static final long RELAY_NONCE_TTL_SECONDS = 90L;

    private final SystemSettingRepository systemSettingRepository;
    private final JavaMailSender injectedMailSender;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final SecureRandom secureRandom = new SecureRandom();
    private final Map<String, RelayAuthorization> pendingRelayNonces = new ConcurrentHashMap<>();
    private volatile boolean directSmtpBlockedDetected = false;
    private volatile CachedEffectiveConfig cachedEffectiveConfig;
    private volatile CachedBoolean cachedNotificationsEnabled;

    private static final long EMAIL_SETTINGS_CACHE_TTL_MS = 30_000L;

    private record CachedEffectiveConfig(EffectiveEmailConfig config, long expiresAtMs) {}
    private record CachedBoolean(boolean value, long expiresAtMs) {}
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    @Value("${email.provider:}")
    private String envProvider = "";

    @Value("${email.from:}")
    private String envFromEmail = "";

    @Value("${email.from-name:NoteLagbe \u2022 Southeast University}")
    private String envFromName = "NoteLagbe \u2022 Southeast University";

    @Value("${email.brevo.api-key:}")
    private String envBrevoApiKey = "";

    @Value("${email.resend.api-key:}")
    private String envResendApiKey = "";

    @Value("${email.apps-script.url:}")
    private String envAppsScriptUrl = "";

    @Value("${email.apps-script.secret:}")
    private String envAppsScriptSecret = "";

    @Value("${email.vercel-relay.auto-fallback:true}")
    private boolean autoVercelRelayFallback = true;

    @Value("${spring.mail.username:}")
    private String envMailUsername = "";

    @Value("${spring.mail.password:}")
    private String envMailPassword = "";

    @Value("${spring.mail.host:smtp.gmail.com}")
    private String envMailHost = "smtp.gmail.com";

    @Value("${spring.mail.port:587}")
    private int envMailPort = 587;

    @Value("${app.frontend-url:https://note-lagbe-sandy.vercel.app}")
    private String frontendUrl = "https://note-lagbe-sandy.vercel.app";

    @Autowired(required = false)
    private UserRepository userRepository;

    @Value("${app.admin.owner-email:}")
    private String ownerEmail = "";

    @Value("${app.admin.initial-email:}")
    private String initialAdminEmail = "";

    public EmailService(SystemSettingRepository systemSettingRepository,
                        JavaMailSender mailSender) {
        this(systemSettingRepository, mailSender, null);
    }

    @Autowired
    public EmailService(SystemSettingRepository systemSettingRepository,
                        @Autowired(required = false) JavaMailSender mailSender,
                        @Autowired(required = false) UserRepository userRepository) {
        this.systemSettingRepository = systemSettingRepository;
        this.injectedMailSender = mailSender;
        this.userRepository = userRepository;
    }

    public void setUserRepository(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public List<String> getSuperAdminEmails() {
        Set<String> emails = new LinkedHashSet<>();

        // 1. Query all active Super Admins from database (both enum-mapped and legacy role strings)
        if (userRepository != null) {
            try {
                List<User> superAdmins = userRepository.findByRoleOrderByIdDesc(Role.ROLE_SUPER_ADMIN);
                if (superAdmins != null) {
                    for (User admin : superAdmins) {
                        if (admin != null && admin.isEnabled() && hasText(admin.getEmail())) {
                            emails.add(admin.getEmail().trim().toLowerCase());
                        }
                    }
                }
            } catch (Exception e) {
                log.warn("Failed to fetch super admins by role enum for email alert: {}", e.getMessage());
            }
            try {
                List<User> legacySuperAdmins = userRepository.findActiveSuperAdmins();
                if (legacySuperAdmins != null) {
                    for (User admin : legacySuperAdmins) {
                        if (admin != null && admin.isEnabled() && hasText(admin.getEmail())) {
                            emails.add(admin.getEmail().trim().toLowerCase());
                        }
                    }
                }
            } catch (Exception e) {
                log.debug("Native super admin lookup skipped or failed: {}", e.getMessage());
            }
        }

        // 2. Check explicitly configured Super Admin alert override, owner-email, and initial-email
        getDbSetting(SETTING_KEY_SUPER_ADMIN_ALERT_EMAIL).ifPresent(val -> {
            for (String part : val.split("[,;\\s]+")) {
                if (hasText(part) && part.contains("@")) {
                    emails.add(part.trim().toLowerCase());
                }
            }
        });
        if (hasText(ownerEmail)) {
            emails.add(ownerEmail.trim().toLowerCase());
        }
        if (hasText(initialAdminEmail)) {
            emails.add(initialAdminEmail.trim().toLowerCase());
        }

        // 3. Safeguard if no super-admin/owner recipients exist yet
        if (emails.isEmpty()) {
            log.error("[EmailService] CRITICAL: No Super Admin, owner-email, or initial-admin-email configured for admin alert delivery.");
        }

        return new ArrayList<>(emails);
    }

    private record RelayAuthorization(String payloadHash, Instant expiresAt) {}

    protected record EffectiveEmailConfig(
            String provider,
            String senderEmail,
            String senderName,
            String smtpHost,
            int smtpPort,
            String webhookUrl,
            String secret,
            boolean fromAdminPanel,
            boolean ready
    ) {}

    private Optional<String> getDbSetting(String key) {
        return systemSettingRepository.findBySettingKey(key)
                .map(SystemSetting::getSettingValue)
                .map(String::trim)
                .filter(s -> !s.isEmpty());
    }

    private void invalidateEmailSettingsCache() {
        cachedEffectiveConfig = null;
        cachedNotificationsEnabled = null;
    }

    private void saveOrDeleteDbSetting(String key, String value) {
        invalidateEmailSettingsCache();
        Optional<SystemSetting> existing = systemSettingRepository.findBySettingKey(key);
        if (value == null || value.trim().isEmpty()) {
            existing.ifPresent(systemSettingRepository::delete);
            return;
        }
        SystemSetting setting = existing.orElse(new SystemSetting(key, value.trim()));
        setting.setSettingValue(value.trim());
        systemSettingRepository.save(setting);
    }

    private static String normalizeProvider(String raw) {
        if (raw == null || raw.isBlank()) {
            return PROVIDER_SMTP;
        }
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        if (PROVIDER_VERCEL_RELAY.equals(upper)
                || PROVIDER_BREVO.equals(upper)
                || PROVIDER_RESEND.equals(upper)
                || PROVIDER_APPS_SCRIPT.equals(upper)
                || PROVIDER_SMTP.equals(upper)) {
            return upper;
        }
        throw new ApiException("Unsupported email provider: " + raw + ". Choose VERCEL_RELAY, APPS_SCRIPT, BREVO, RESEND, or SMTP.");
    }

    private static boolean isValidAppsScriptUrl(String url) {
        if (!hasText(url)) {
            return false;
        }
        String trimmed = url.trim();
        return trimmed.startsWith(APPS_SCRIPT_PREFIX) && !trimmed.contains("..") && trimmed.length() <= 500;
    }

    private static boolean isValidRelayUrl(String url) {
        if (!hasText(url)) {
            return false;
        }
        String trimmed = url.trim();
        if (trimmed.contains("..") || trimmed.contains(" ") || trimmed.length() > 500) {
            return false;
        }
        if (trimmed.startsWith("http://localhost:") || trimmed.startsWith("http://127.0.0.1:")) {
            return true;
        }
        if (!trimmed.startsWith("https://")) {
            return false;
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("https://localhost")
                || lower.startsWith("https://127.")
                || lower.startsWith("https://10.")
                || lower.startsWith("https://192.168.")
                || lower.startsWith("https://169.254.")
                || lower.startsWith("https://[::1]")
                || lower.startsWith("https://0.")) {
            return false;
        }
        return true;
    }

    private String resolveVercelRelayUrl(EffectiveEmailConfig cfg) {
        if (hasText(cfg.webhookUrl())) {
            return cfg.webhookUrl().trim();
        }
        return resolveFrontendBaseUrl() + "/api/mail-relay";
    }

    private String issueRelayNonce(String toEmail, String subject, String html) {
        Instant now = Instant.now();
        pendingRelayNonces.entrySet().removeIf(e -> now.isAfter(e.getValue().expiresAt()));
        if (pendingRelayNonces.size() >= MAX_PENDING_RELAY_NONCES) {
            throw new ApiException("Mail relay queue is temporarily full. Please try again in a moment.");
        }
        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);
        String nonce = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);
        String payloadHash = computeRelayPayloadHash(toEmail, subject, html);
        pendingRelayNonces.put(nonce, new RelayAuthorization(payloadHash, now.plusSeconds(RELAY_NONCE_TTL_SECONDS)));
        return nonce;
    }

    /**
     * Verifies and atomically consumes a single-use challenge nonce issued right before calling
     * NoteLagbe's Next.js Vercel relay endpoint, proving the request originated from this backend.
     */
    public boolean verifyAndConsumeRelayNonce(String relayNonce, String payloadHash) {
        if (!hasText(relayNonce) || !hasText(payloadHash)) {
            return false;
        }
        RelayAuthorization auth = pendingRelayNonces.remove(relayNonce.trim());
        if (auth == null || Instant.now().isAfter(auth.expiresAt())) {
            return false;
        }
        byte[] expected = auth.payloadHash().getBytes(StandardCharsets.UTF_8);
        byte[] actual = payloadHash.trim().toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8);
        return MessageDigest.isEqual(expected, actual);
    }

    static String computeRelayPayloadHash(String toEmail, String subject, String html) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            String canonical = (toEmail != null ? toEmail : "") + "\n"
                    + (subject != null ? subject : "") + "\n"
                    + (html != null ? html : "");
            byte[] digest = md.digest(canonical.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    private static boolean hasText(String s) {
        return s != null && !s.trim().isEmpty();
    }

    private static String sanitizeSmtpPassword(String host, String password) {
        if (password == null) {
            return "";
        }
        String trimmed = password.trim();
        if (host != null && host.toLowerCase(Locale.ROOT).contains("gmail.com")) {
            return trimmed.replaceAll("\\s+", "");
        }
        return trimmed;
    }

    /**
     * Repairs UTF-8 punctuation corrupted by ISO-8859-1 or Windows-1252 decoding
     * (for example, {@code \u2022} read as {@code â€¢} or {@code \u00e2\u0080\u00a2}).
     */
    static String sanitizeSenderDisplayName(String name) {
        if (!hasText(name)) {
            return "NoteLagbe \u2022 Southeast University";
        }
        return name.trim()
                .replace("\u00e2\u20ac\u00a2", "\u2022")
                .replace("\u00e2\u0080\u00a2", "\u2022")
                .replace("\u00e2\u20ac\u201d", "\u2014")
                .replace("\u00e2\u0080\u0094", "\u2014")
                .replace("\u00e2\u20ac\u201c", "\u2013")
                .replace("\u00e2\u0080\u0093", "\u2013");
    }

    private EffectiveEmailConfig resolveConfig() {
        long now = System.currentTimeMillis();
        CachedEffectiveConfig cached = cachedEffectiveConfig;
        if (cached != null && now < cached.expiresAtMs()) {
            return cached.config();
        }
        EffectiveEmailConfig computed = computeEffectiveConfig();
        cachedEffectiveConfig = new CachedEffectiveConfig(computed, now + EMAIL_SETTINGS_CACHE_TTL_MS);
        return computed;
    }

    private EffectiveEmailConfig computeEffectiveConfig() {
        Optional<String> dbProvider = getDbSetting(SETTING_KEY_PROVIDER);
        Optional<String> dbSender = getDbSetting(SETTING_KEY_SENDER_EMAIL);
        Optional<String> dbSenderName = getDbSetting(SETTING_KEY_SENDER_NAME);
        Optional<String> dbHost = getDbSetting(SETTING_KEY_SMTP_HOST);
        Optional<String> dbPort = getDbSetting(SETTING_KEY_SMTP_PORT);
        Optional<String> dbSmtpPass = getDbSetting(SETTING_KEY_SMTP_PASSWORD);
        Optional<String> dbApiKey = getDbSetting(SETTING_KEY_API_KEY);
        Optional<String> dbWebhookUrl = getDbSetting(SETTING_KEY_WEBHOOK_URL);

        String provider;
        if (dbProvider.isPresent()) {
            provider = normalizeProvider(dbProvider.get());
        } else if (hasText(envProvider)) {
            provider = normalizeProvider(envProvider);
        } else if (hasText(envAppsScriptUrl)) {
            provider = PROVIDER_APPS_SCRIPT;
        } else if (hasText(envBrevoApiKey)) {
            provider = PROVIDER_BREVO;
        } else if (hasText(envResendApiKey)) {
            provider = PROVIDER_RESEND;
        } else {
            provider = PROVIDER_SMTP;
        }

        String senderEmail = dbSender.orElseGet(() ->
                hasText(envFromEmail) ? envFromEmail.trim() : (hasText(envMailUsername) ? envMailUsername.trim() : "")
        );
        String senderName = sanitizeSenderDisplayName(dbSenderName.orElseGet(() ->
                hasText(envFromName) ? envFromName.trim() : "NoteLagbe \u2022 Southeast University"
        ));
        String smtpHost = dbHost.orElseGet(() -> hasText(envMailHost) ? envMailHost.trim() : "smtp.gmail.com");
        String webhookUrl = dbWebhookUrl.orElseGet(() -> hasText(envAppsScriptUrl) ? envAppsScriptUrl.trim() : "");

        int smtpPort = envMailPort > 0 ? envMailPort : 587;
        if (dbPort.isPresent()) {
            try {
                int parsed = Integer.parseInt(dbPort.get());
                if (parsed >= 1 && parsed <= 65535) {
                    smtpPort = parsed;
                }
            } catch (NumberFormatException ignored) {
            }
        }

        boolean usingDbOverride = dbProvider.isPresent()
                || dbSender.isPresent()
                || dbSmtpPass.isPresent()
                || dbApiKey.isPresent()
                || dbWebhookUrl.isPresent();

        String secret;
        boolean ready;
        if (PROVIDER_VERCEL_RELAY.equals(provider)) {
            String rawPass = dbSmtpPass.orElse(hasText(envMailPassword) ? envMailPassword : "");
            secret = sanitizeSmtpPassword(smtpHost, rawPass);
            String targetRelayUrl = resolveVercelRelayUrl(new EffectiveEmailConfig(
                    provider, senderEmail, senderName, smtpHost, smtpPort, webhookUrl, secret, false, false
            ));
            ready = hasText(smtpHost) && smtpPort > 0 && hasText(senderEmail) && hasText(secret) && isValidRelayUrl(targetRelayUrl);
        } else if (PROVIDER_APPS_SCRIPT.equals(provider)) {
            secret = dbApiKey.orElse(hasText(envAppsScriptSecret) ? envAppsScriptSecret.trim() : "");
            ready = isValidAppsScriptUrl(webhookUrl) && hasText(senderEmail) && hasText(secret);
        } else if (PROVIDER_BREVO.equals(provider)) {
            secret = dbApiKey.orElse(hasText(envBrevoApiKey) ? envBrevoApiKey.trim() : "");
            ready = hasText(secret) && hasText(senderEmail);
        } else if (PROVIDER_RESEND.equals(provider)) {
            secret = dbApiKey.orElse(hasText(envResendApiKey) ? envResendApiKey.trim() : "");
            ready = hasText(secret) && hasText(senderEmail);
        } else {
            String rawPass = dbSmtpPass.orElse(hasText(envMailPassword) ? envMailPassword : "");
            secret = sanitizeSmtpPassword(smtpHost, rawPass);
            ready = hasText(smtpHost) && smtpPort > 0 && hasText(senderEmail) && hasText(secret);
        }

        return new EffectiveEmailConfig(provider, senderEmail, senderName, smtpHost, smtpPort, webhookUrl, secret, usingDbOverride, ready);
    }

    public boolean isSmtpConfigured() {
        return resolveConfig().ready();
    }

    public String getSmtpSender() {
        EffectiveEmailConfig cfg = resolveConfig();
        if (!cfg.ready()) {
            return hasText(cfg.senderEmail()) ? cfg.senderEmail() + " (Missing Credentials)" : "Not Configured";
        }
        return cfg.senderEmail();
    }

    public String getSmtpHost() {
        EffectiveEmailConfig cfg = resolveConfig();
        if (PROVIDER_VERCEL_RELAY.equals(cfg.provider())) {
            return "Vercel Relay → " + cfg.smtpHost() + ":" + cfg.smtpPort() + " (HTTPS 443)";
        }
        if (PROVIDER_APPS_SCRIPT.equals(cfg.provider())) {
            return "script.google.com (Gmail HTTPS 443)";
        }
        if (PROVIDER_BREVO.equals(cfg.provider())) {
            return "api.brevo.com (HTTPS 443)";
        }
        if (PROVIDER_RESEND.equals(cfg.provider())) {
            return "api.resend.com (HTTPS 443)";
        }
        String mode = cfg.smtpPort() == 465 ? "SSL" : "TLS";
        return cfg.smtpHost() + ":" + cfg.smtpPort() + " (" + mode + ")";
    }

    public Map<String, Object> getSettingsSummary() {
        EffectiveEmailConfig cfg = resolveConfig();
        boolean hasSecret = hasText(cfg.secret());
        String maskedHint = "";
        if (hasSecret) {
            String s = cfg.secret();
            maskedHint = s.length() > 4 ? "••••" + s.substring(s.length() - 4) : "••••";
        }

        String source = !cfg.ready() && !hasSecret && !hasText(cfg.senderEmail()) && !hasText(cfg.webhookUrl())
                ? "NOT_CONFIGURED"
                : (cfg.fromAdminPanel() ? "ADMIN_PANEL" : "ENVIRONMENT");

        String statusMessage;
        if (!cfg.ready()) {
            statusMessage = PROVIDER_SMTP.equals(cfg.provider())
                    ? "Email delivery not configured (enter Vercel Relay, Brevo, Resend, or SMTP credentials)"
                    : cfg.provider() + " HTTPS gateway selected, but required URL, sender email, or secret is missing";
        } else if (PROVIDER_VERCEL_RELAY.equals(cfg.provider())) {
            statusMessage = "Vercel Gmail Relay Ready (" + resolveVercelRelayUrl(cfg) + ")";
        } else if (PROVIDER_SMTP.equals(cfg.provider())) {
            statusMessage = "SMTP Authenticated (" + cfg.smtpHost() + ":" + cfg.smtpPort()
                    + (autoVercelRelayFallback ? " + Vercel Auto-Relay" : "") + ")";
        } else {
            statusMessage = cfg.provider() + " HTTPS API Ready (Port 443)";
        }

        Map<String, Object> map = new LinkedHashMap<>();
        map.put("emailNotificationsEnabled", isEmailNotificationsEnabled());
        map.put("smtpConfigured", cfg.ready());
        map.put("provider", cfg.provider());
        map.put("smtpSender", getSmtpSender());
        map.put("senderEmail", cfg.senderEmail());
        map.put("senderName", cfg.senderName());
        map.put("smtpHost", getSmtpHost());
        map.put("rawSmtpHost", cfg.smtpHost());
        map.put("smtpPort", cfg.smtpPort());
        map.put("webhookUrl", cfg.webhookUrl());
        map.put("hasSecret", hasSecret);
        map.put("secretPreview", maskedHint);
        map.put("credentialSource", source);
        map.put("statusMessage", statusMessage);
        map.put("emailEvents", getEmailEventsMap());
        return map;
    }

    public Map<String, Object> saveEmailConfig(
            String rawProvider,
            String senderEmail,
            String senderName,
            String smtpHost,
            Integer smtpPort,
            String secret,
            boolean clearSavedConfig
    ) {
        return saveEmailConfig(rawProvider, senderEmail, senderName, smtpHost, smtpPort, null, secret, clearSavedConfig);
    }

    public Map<String, Object> saveEmailConfig(
            String rawProvider,
            String senderEmail,
            String senderName,
            String smtpHost,
            Integer smtpPort,
            String webhookUrl,
            String secret,
            boolean clearSavedConfig
    ) {
        directSmtpBlockedDetected = false;
        if (clearSavedConfig) {
            for (String key : List.of(
                    SETTING_KEY_PROVIDER,
                    SETTING_KEY_SENDER_EMAIL,
                    SETTING_KEY_SENDER_NAME,
                    SETTING_KEY_SMTP_HOST,
                    SETTING_KEY_SMTP_PORT,
                    SETTING_KEY_SMTP_PASSWORD,
                    SETTING_KEY_API_KEY,
                    SETTING_KEY_WEBHOOK_URL
            )) {
                saveOrDeleteDbSetting(key, null);
            }
            log.info("Super Admin cleared custom email settings; reverted to environment configuration.");
            return getSettingsSummary();
        }

        String provider = normalizeProvider(rawProvider);
        String cleanEmail = senderEmail != null ? senderEmail.trim() : "";
        if (cleanEmail.isEmpty() || !cleanEmail.contains("@") || cleanEmail.length() > 200) {
            throw new ApiException("Please enter a valid sender email address.");
        }
        String cleanName = sanitizeSenderDisplayName(senderName);
        if (cleanName.length() > 120) {
            throw new ApiException("Sender display name cannot exceed 120 characters.");
        }

        EffectiveEmailConfig current = resolveConfig();
        String incomingSecret = secret != null ? secret.trim() : "";
        if (incomingSecret.length() > 450) {
            throw new ApiException("Provided password or API key exceeds maximum allowed length.");
        }

        if (PROVIDER_SMTP.equals(provider) || PROVIDER_VERCEL_RELAY.equals(provider)) {
            boolean isVercelRelay = PROVIDER_VERCEL_RELAY.equals(provider);
            String cleanHost = hasText(smtpHost) ? smtpHost.trim() : "smtp.gmail.com";
            if (cleanHost.contains(" ") || cleanHost.contains("://") || cleanHost.length() > 180) {
                throw new ApiException("Please enter a valid SMTP host (for example: smtp.gmail.com).");
            }
            int cleanPort = smtpPort != null ? smtpPort : 587;
            if (cleanPort < 1 || cleanPort > 65535) {
                throw new ApiException("SMTP port must be between 1 and 65535.");
            }
            String cleanRelayUrl = null;
            if (isVercelRelay && hasText(webhookUrl)) {
                cleanRelayUrl = webhookUrl.trim();
                if (!isValidRelayUrl(cleanRelayUrl)) {
                    throw new ApiException("Optional custom Vercel relay URL must start with https:// (leave blank to auto-use " + resolveFrontendBaseUrl() + "/api/mail-relay).");
                }
            }

            boolean previousSmtpCompatible = PROVIDER_SMTP.equals(current.provider()) || PROVIDER_VERCEL_RELAY.equals(current.provider());
            String effectivePass = hasText(incomingSecret)
                    ? sanitizeSmtpPassword(cleanHost, incomingSecret)
                    : (previousSmtpCompatible ? current.secret() : "");
            if (!hasText(effectivePass)) {
                throw new ApiException("SMTP password / Google App Password is required.");
            }

            saveOrDeleteDbSetting(SETTING_KEY_PROVIDER, provider);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_EMAIL, cleanEmail);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_NAME, cleanName);
            saveOrDeleteDbSetting(SETTING_KEY_SMTP_HOST, cleanHost);
            saveOrDeleteDbSetting(SETTING_KEY_SMTP_PORT, String.valueOf(cleanPort));
            saveOrDeleteDbSetting(SETTING_KEY_SMTP_PASSWORD, effectivePass);
            saveOrDeleteDbSetting(SETTING_KEY_API_KEY, null);
            saveOrDeleteDbSetting(SETTING_KEY_WEBHOOK_URL, cleanRelayUrl);
        } else if (PROVIDER_APPS_SCRIPT.equals(provider)) {
            String cleanUrl = webhookUrl != null ? webhookUrl.trim() : "";
            if (!isValidAppsScriptUrl(cleanUrl)) {
                throw new ApiException("Please enter a valid Google Apps Script Web App URL starting with https://script.google.com/macros/s/");
            }
            String effectiveSecret = hasText(incomingSecret)
                    ? incomingSecret
                    : (PROVIDER_APPS_SCRIPT.equals(current.provider()) ? current.secret() : "");
            if (!hasText(effectiveSecret) || effectiveSecret.length() < 8) {
                throw new ApiException("A shared Apps Script secret token (at least 8 characters) is required to protect your Gmail relay.");
            }

            saveOrDeleteDbSetting(SETTING_KEY_PROVIDER, PROVIDER_APPS_SCRIPT);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_EMAIL, cleanEmail);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_NAME, cleanName);
            saveOrDeleteDbSetting(SETTING_KEY_WEBHOOK_URL, cleanUrl);
            saveOrDeleteDbSetting(SETTING_KEY_API_KEY, effectiveSecret);
            saveOrDeleteDbSetting(SETTING_KEY_SMTP_PASSWORD, null);
        } else {
            String effectiveApiKey = hasText(incomingSecret)
                    ? incomingSecret
                    : (provider.equals(current.provider()) ? current.secret() : "");
            if (!hasText(effectiveApiKey)) {
                throw new ApiException(provider + " API key is required.");
            }

            saveOrDeleteDbSetting(SETTING_KEY_PROVIDER, provider);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_EMAIL, cleanEmail);
            saveOrDeleteDbSetting(SETTING_KEY_SENDER_NAME, cleanName);
            saveOrDeleteDbSetting(SETTING_KEY_API_KEY, effectiveApiKey);
            saveOrDeleteDbSetting(SETTING_KEY_SMTP_PASSWORD, null);
            saveOrDeleteDbSetting(SETTING_KEY_WEBHOOK_URL, null);
        }

        log.info("Email delivery configuration updated in Admin Settings: provider={}, sender={}", provider, cleanEmail);
        return getSettingsSummary();
    }

    public boolean isEmailNotificationsEnabled() {
        long now = System.currentTimeMillis();
        CachedBoolean cached = cachedNotificationsEnabled;
        if (cached != null && now < cached.expiresAtMs()) {
            return cached.value();
        }
        boolean enabled = systemSettingRepository.findBySettingKey(SETTING_KEY_EMAIL_ENABLED)
                .map(s -> "true".equalsIgnoreCase(s.getSettingValue()))
                .orElse(true); // Default enabled
        cachedNotificationsEnabled = new CachedBoolean(enabled, now + EMAIL_SETTINGS_CACHE_TTL_MS);
        return enabled;
    }

    public void setEmailNotificationsEnabled(boolean enabled) {
        cachedNotificationsEnabled = null;
        SystemSetting setting = systemSettingRepository.findBySettingKey(SETTING_KEY_EMAIL_ENABLED)
                .orElse(new SystemSetting(SETTING_KEY_EMAIL_ENABLED, String.valueOf(enabled)));
        setting.setSettingValue(String.valueOf(enabled));
        systemSettingRepository.save(setting);
        cachedNotificationsEnabled = new CachedBoolean(enabled, System.currentTimeMillis() + EMAIL_SETTINGS_CACHE_TTL_MS);
        log.info("Email notification setting updated to: {}", enabled);
    }

    private final java.util.concurrent.ConcurrentHashMap<String, CachedBoolean> cachedEventFlags = new java.util.concurrent.ConcurrentHashMap<>();

    public boolean isEmailEventEnabled(String eventKey) {
        if (!isEmailNotificationsEnabled()) {
            return false;
        }
        String normalized = normalizeEventKey(eventKey);
        if (normalized == null) {
            return true;
        }
        long now = System.currentTimeMillis();
        CachedBoolean cached = cachedEventFlags.get(normalized);
        if (cached != null && now < cached.expiresAtMs()) {
            return cached.value();
        }
        boolean enabled = systemSettingRepository.findBySettingKey("EMAIL_EVENT_" + normalized)
                .map(s -> !"false".equalsIgnoreCase(s.getSettingValue()))
                .orElse(true);
        cachedEventFlags.put(normalized, new CachedBoolean(enabled, now + EMAIL_SETTINGS_CACHE_TTL_MS));
        return enabled;
    }

    public void setEmailEventEnabled(String eventKey, boolean enabled) {
        String normalized = normalizeEventKey(eventKey);
        if (normalized == null || !ALL_EMAIL_EVENTS.contains(normalized)) {
            throw new ApiException("Unknown email event key: " + eventKey);
        }
        String settingKey = "EMAIL_EVENT_" + normalized;
        SystemSetting setting = systemSettingRepository.findBySettingKey(settingKey)
                .orElse(new SystemSetting(settingKey, String.valueOf(enabled)));
        setting.setSettingValue(String.valueOf(enabled));
        systemSettingRepository.save(setting);
        cachedEventFlags.put(normalized, new CachedBoolean(enabled, System.currentTimeMillis() + EMAIL_SETTINGS_CACHE_TTL_MS));
        log.info("Email event '{}' updated to: {}", normalized, enabled);
    }

    public Map<String, Boolean> getEmailEventsMap() {
        Map<String, Boolean> events = new LinkedHashMap<>();
        for (String key : ALL_EMAIL_EVENTS) {
            boolean enabled = systemSettingRepository.findBySettingKey("EMAIL_EVENT_" + key)
                    .map(s -> !"false".equalsIgnoreCase(s.getSettingValue()))
                    .orElse(true);
            events.put(key, enabled);
        }
        return events;
    }

    private static String normalizeEventKey(String eventKey) {
        if (eventKey == null || eventKey.isBlank()) {
            return null;
        }
        return eventKey.trim().toUpperCase(Locale.ROOT);
    }

    private String resolveFrontendBaseUrl() {
        return (frontendUrl != null && !frontendUrl.isBlank())
                ? frontendUrl.replaceAll("/+$", "")
                : "https://note-lagbe-sandy.vercel.app";
    }

    private String buildEmailSocialFooterHtml(boolean darkTheme) {
        String borderColor = darkTheme ? "rgba(255, 255, 255, 0.14)" : "#e2e8f0";
        String headingColor = darkTheme ? "#cbd5e1" : "#475569";
        String subColor = darkTheme ? "#94a3b8" : "#64748b";
        String linkColor = darkTheme ? "#93c5fd" : "#2563eb";
        String portalUrl = HtmlUtils.htmlEscape(resolveFrontendBaseUrl());

        return """
            <div style="margin-top: 28px; padding-top: 18px; border-top: 1px solid %s; text-align: left; font-size: 12px; color: %s; line-height: 1.65;">
                <div style="font-weight: 700; color: %s; margin-bottom: 4px;">
                    NoteLagbe Support
                </div>
                <div>
                    Support email: <a href="mailto:info.notelagbe@gmail.com" style="color: %s; text-decoration: none;">info.notelagbe@gmail.com</a>
                    &middot; Portal: <a href="%s" target="_blank" rel="noopener noreferrer" style="color: %s; text-decoration: none;">%s</a>
                </div>
                <div style="margin-top: 4px;">
                    Southeast University Academic Resource Archive &middot; 251/A &amp; 252, Tejgaon I/A, Dhaka-1208
                </div>
            </div>
            """.formatted(borderColor, subColor, headingColor, linkColor, portalUrl, linkColor, portalUrl);
    }

    private String buildEmailSocialFooterHtml() {
        return buildEmailSocialFooterHtml(false);
    }

    @Async
    public void sendPaymentApprovalEmail(User user, PlanType planType, double amount, String trxId, int quota, boolean unlimited) {
        if (!isEmailEventEnabled(EVENT_PAYMENT_APPROVAL)) {
            log.info("Skipping payment approval email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping live payment email dispatch to {} ({}) - simulation mode.",
                    user.getEmail(), planType != null ? planType.getDisplayName() : "Plan");
            return;
        }

        String quotaText = unlimited ? "Unlimited All Courses for 1 Year" : quota + " Course Unlocks Quota";
        String dashboardUrl = resolveFrontendBaseUrl() + "/dashboard";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background: #e0f2fe; color: #0369a1; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #bae6fd; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #e0f2fe; color: #0369a1; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #bae6fd;">Southeast University • NoteLagbe</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Payment Approved &amp; Plan Active</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        Your payment has been verified by the NoteLagbe administration. Your student access pass and course unlocks are now ready to use!
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Plan Purchased:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Amount Paid:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #059669; font-size: 15px; font-weight: 800; text-align: right; vertical-align: middle;">BDT %.0f</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Transaction ID:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 10px; background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; font-weight: 800; font-family: 'Courier New', Courier, monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Unlock Access:</td>
                            <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 6px; font-weight: 800; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                    </table>

                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                        You can now browse any course and unlock full lecture notes and past midterm/final examination papers.
                    </p>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #1d4ed8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Go to NoteLagbe Dashboard &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(planType.getDisplayName()),
                amount,
                HtmlUtils.htmlEscape(trxId),
                HtmlUtils.htmlEscape(quotaText),
                HtmlUtils.htmlEscape(dashboardUrl),
                buildEmailSocialFooterHtml()
        );

        try {
            dispatchHtmlEmail(user.getEmail(), "NoteLagbe: " + planType.getDisplayName() + " Activated", html);
            log.info("Payment approval email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send payment approval email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void sendWaiverApprovalEmail(User user, int quota) {
        if (!isEmailEventEnabled(EVENT_WAIVER_APPROVAL)) {
            log.info("Skipping waiver approval email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping live waiver email dispatch for {} - simulation mode.", user.getEmail());
            return;
        }

        String coursesUrl = resolveFrontendBaseUrl() + "/courses";
        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background: #f3e8ff; color: #6b21a8; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #e9d5ff; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #f3e8ff; color: #6b21a8; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #e9d5ff;">Southeast University • Financial Aid Waiver</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Waiver Approved &amp; 1-Semester Access Granted</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        Your financial aid application has been approved by NoteLagbe administration. You have received the <strong>1-Semester Student Plan</strong> with <strong>%d course unlocks</strong> valid for 3 months.
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Granted Package:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">1-Semester Plan (6 Courses)</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Course Unlock Quota:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 6px; font-weight: 800; font-size: 13px;">%d Courses</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Validity:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">3 Months</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Fee Status:</td>
                            <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #f3e8ff; color: #6b21a8; border: 1px solid #e9d5ff; border-radius: 6px; font-weight: 700; font-size: 13px;">Full Academic Fee Waiver</span>
                            </td>
                        </tr>
                    </table>

                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                        You can immediately browse any Southeast University CSE course and click <strong>"Unlock Course Using Quota"</strong> to view handwritten lecture notes, midterm questionnaires, and final exam papers.
                    </p>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #7e22ce;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #7e22ce; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #6b21a8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Browse &amp; Unlock Courses &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(HtmlUtils.htmlEscape(user.getName()), quota, quota, HtmlUtils.htmlEscape(coursesUrl), buildEmailSocialFooterHtml());

        try {
            dispatchHtmlEmail(user.getEmail(), "NoteLagbe: Financial Aid Waiver Approved", html);
            log.info("Waiver approval email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send waiver approval email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void sendCourseGiftEmail(User user,
                                    String courseCode,
                                    String courseTitle,
                                    String teacherLabel,
                                    Integer validityMonths,
                                    String adminNote) {
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isEmailEventEnabled(EVENT_COURSE_GIFT)) {
            log.info("Skipping gift email notification: disabled in Super Admin settings.");
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping live gift email dispatch to {} ({} - {}).",
                    user.getEmail(), courseCode, teacherLabel);
            return;
        }

        String safeCode = HtmlUtils.htmlEscape(courseCode != null ? courseCode : "Course");
        String safeTitle = HtmlUtils.htmlEscape(courseTitle != null ? courseTitle : "");
        String safeFaculty = HtmlUtils.htmlEscape(teacherLabel != null ? teacherLabel : "Assigned Faculty");
        String safeName = HtmlUtils.htmlEscape(user.getName() != null ? user.getName() : "Student");
        String validityStr = (validityMonths != null && validityMonths > 0)
                ? validityMonths + (validityMonths == 1 ? " Month" : " Months")
                : "Permanent Lifetime Access";
        String noteBlock = hasText(adminNote)
                ? "<div style=\"margin-top: 14px; padding: 12px 14px; background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 8px; font-size: 13px; color: #92400e;\"><strong>Admin Note:</strong> " + HtmlUtils.htmlEscape(adminNote.trim()) + "</div>"
                : "";

        String targetUrl = resolveFrontendBaseUrl() + "/courses/"
                + URLEncoder.encode(courseCode != null ? courseCode.trim() : "", StandardCharsets.UTF_8);

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #0b1120; color: #e2e8f0; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #111a2e; border-radius: 20px; padding: 32px; border: 1px solid #1e293b; box-shadow: 0 12px 32px rgba(0,0,0,0.35); }
                    .badge { display: inline-block; padding: 6px 14px; background: rgba(245, 158, 11, 0.16); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.35); border-radius: 999px; font-size: 12px; font-weight: bold; }
                    .title { font-size: 24px; font-weight: 900; color: #ffffff; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0;">
                    <div style="margin-bottom: 8px;">
                        <span style="display: inline-block; padding: 5px 12px; background-color: #fef3c7; color: #92400e; border: 1px solid #fde68a; border-radius: 999px; font-size: 12px; font-weight: 700;">NoteLagbe &bull; Complimentary Course Access</span>
                    </div>
                    <div style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Faculty Course Access Granted</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        NoteLagbe Administration has granted you complimentary course access to materials for the following course and faculty member:
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Course Code:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #1d4ed8; font-size: 14px; font-weight: 800; font-family: monospace; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Course Title:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Unlocked Faculty:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #b45309; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Validity Period:</td>
                            <td style="padding: 12px 16px; color: #047857; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                    </table>

                    %s

                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                        You can now open NoteLagbe to preview and study all handwritten notes and past exam questions uploaded under <strong>%s</strong> for <strong>%s</strong>.
                    </p>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 24px auto 14px auto;">
                        <tr>
                            <td align="center" style="border-radius: 10px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 13px 28px; border-radius: 10px; font-weight: 700; font-size: 14px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; border: 1px solid #1d4ed8; text-align: center;">
                                    Open %s Materials
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(safeName, safeCode, safeTitle, safeFaculty, HtmlUtils.htmlEscape(validityStr), noteBlock, safeFaculty, safeCode, targetUrl, safeCode, buildEmailSocialFooterHtml(false));

        try {
            dispatchHtmlEmail(user.getEmail(), "NoteLagbe: Course Access Granted for " + courseCode + " (" + teacherLabel + ")", html);
            log.info("Course gift email sent successfully to {} ({} - {})", user.getEmail(), courseCode, teacherLabel);
        } catch (Exception e) {
            log.warn("Failed to send course gift email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void sendStudentWelcomeEmail(User user) {
        if (!isEmailEventEnabled(EVENT_STUDENT_WELCOME)) {
            log.info("Skipping welcome email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping welcome email dispatch for {} - simulation mode.", user.getEmail());
            return;
        }

        String coursesUrl = resolveFrontendBaseUrl() + "/courses";
        String sId = hasText(user.getStudentId()) ? user.getStudentId() : "Not Provided";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background: #e0f2fe; color: #0369a1; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #bae6fd; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #e0f2fe; color: #0369a1; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #bae6fd;">Southeast University • Official Academic Platform</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Welcome to NoteLagbe</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        Welcome to NoteLagbe, the comprehensive academic resource, lecture hand note archive, and exam question bank for Southeast University. Your student profile is active and ready to use!
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Full Name:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Registered Email:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student ID:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 10px; background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; font-weight: 800; font-family: 'Courier New', Courier, monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Account Status:</td>
                            <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 6px; font-weight: 800; font-size: 13px;">Active Student</span>
                            </td>
                        </tr>
                    </table>

                    <div style="font-size: 15px; font-weight: 800; color: #0f172a; margin: 24px 0 12px 0;">What You Can Do on NoteLagbe:</div>
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                        <tr>
                            <td style="padding: 6px 0; color: #334155; font-size: 14px; line-height: 1.5;">
                                &bull; <strong>Course Archive:</strong> Access lecture hand notes, midterm and final question papers, and lab manuals.
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; color: #334155; font-size: 14px; line-height: 1.5;">
                                &bull; <strong>Exam Revision Assistant:</strong> Review concise exam summaries and topic outlines tailored to your courses.
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 6px 0; color: #334155; font-size: 14px; line-height: 1.5;">
                                &bull; <strong>Contribute &amp; Earn Credits:</strong> Upload class notes or past question papers to unlock course access credits.
                            </td>
                        </tr>
                    </table>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #1d4ed8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Explore Courses &amp; Notes &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(user.getEmail()),
                HtmlUtils.htmlEscape(sId),
                HtmlUtils.htmlEscape(coursesUrl),
                buildEmailSocialFooterHtml()
        );

        try {
            dispatchHtmlEmail(user.getEmail(), "Welcome to NoteLagbe — Account Activated", html);
            log.info("Student welcome email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send student welcome email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void sendContributionApprovalEmail(User user, String materialTitle, String courseCode, String course1Code, String course2Code, String adminFeedback) {
        if (!isEmailEventEnabled(EVENT_CONTRIBUTION_APPROVAL)) {
            log.info("Skipping contribution approval email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping live contribution approval email dispatch for {} - simulation mode.", user.getEmail());
            return;
        }

        boolean isCreditReward = "10_CREDITS".equalsIgnoreCase(course1Code) || "WALLET".equalsIgnoreCase(course2Code);
        String dashboardUrl = resolveFrontendBaseUrl() + (isCreditReward ? "/dashboard?tab=wallet" : "/dashboard");
        String defaultFeedback = isCreditReward
                ? "Approved by Administrator. 10 Credits added to your NoteLagbe Wallet (valid for 6 months)!"
                : "Approved by Administrator. 2 courses unlocked for 90 days free!";
        String cleanFeedback = hasText(adminFeedback) ? adminFeedback : defaultFeedback;

        String rewardRowHtml = isCreditReward
                ? """
                  <tr>
                      <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">
                          Wallet Reward:
                      </td>
                      <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                          <span style="display: inline-block; padding: 4px 10px; background-color: #fef3c7; color: #92400e; border: 1px solid #fcd34d; border-radius: 6px; font-weight: 800; font-size: 13px;">+10 Academic Credits</span>
                      </td>
                  </tr>
                  <tr>
                      <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">
                          Reward Validity:
                      </td>
                      <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                          <span style="display: inline-block; padding: 4px 10px; background-color: #fef3c7; color: #78350f; border: 1px solid #fde68a; border-radius: 6px; font-weight: 800; font-size: 13px;">6 Months (180 Days) Full Validity</span>
                      </td>
                  </tr>
                  """
                : """
                  <tr>
                      <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">
                          Reward Courses:
                      </td>
                      <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                          <span style="display: inline-block; padding: 4px 10px; background-color: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; border-radius: 6px; font-weight: 800; font-size: 13px; font-family: 'Courier New', Courier, monospace;">%s &amp; %s</span>
                      </td>
                  </tr>
                  <tr>
                      <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">
                          Reward Access:
                      </td>
                      <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                          <span style="display: inline-block; padding: 4px 10px; background-color: #dcfce7; color: #14532d; border: 1px solid #86efac; border-radius: 6px; font-weight: 800; font-size: 13px;">3 Months (90 Days) Free Access</span>
                      </td>
                  </tr>
                  """.formatted(HtmlUtils.htmlEscape(course1Code), HtmlUtils.htmlEscape(course2Code));

        String explanationHtml = isCreditReward
                ? """
                  <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                      10 Academic Credits have been deposited to your NoteLagbe Credit Wallet! You can use these credits to unlock any course across all faculties for 6 full months at your own convenience.
                  </p>
                  """
                : """
                  <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                      Your requested reward courses (<strong>%s</strong> and <strong>%s</strong>) have been automatically unlocked on your account with full access to all lecture notes and exam archives.
                  </p>
                  """.formatted(HtmlUtils.htmlEscape(course1Code), HtmlUtils.htmlEscape(course2Code));

        String ctaText = isCreditReward ? "View Credit Wallet & Unlock Courses &rarr;" : "View Unlocked Courses on Dashboard &rarr;";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background-color: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 999px; font-size: 12px; font-weight: 800; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 999px; font-size: 12px; font-weight: 800;">Academic Contribution Verified &amp; Approved</span>
                    </div>
                    <div class="title" style="font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Your Contribution is Approved! %s</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        Thank you for contributing to the Southeast University student community! Your uploaded academic material has been verified by the administration and is now live on NoteLagbe.
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">
                                Material Title:
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">
                                %s
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">
                                Course Code:
                            </td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 10px; background-color: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 6px; font-weight: 800; font-family: 'Courier New', Courier, monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        %s
                    </table>

                    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 5px solid #16a34a; padding: 14px 18px; border-radius: 8px; margin: 18px 0; font-size: 14px; line-height: 1.6;">
                        <strong style="color: #14532d;">Admin Feedback:</strong> <span style="color: #166534; font-weight: 600;">%s</span>
                    </div>

                    %s

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #16a34a;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #16a34a; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #15803d; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">%s</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                "",
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(materialTitle),
                HtmlUtils.htmlEscape(courseCode),
                rewardRowHtml,
                HtmlUtils.htmlEscape(cleanFeedback),
                explanationHtml,
                HtmlUtils.htmlEscape(dashboardUrl),
                ctaText,
                buildEmailSocialFooterHtml()
        );

        try {
            String subject = isCreditReward
                    ? "NoteLagbe: Contribution Approved — 10 Credits Added (" + courseCode + ")"
                    : "NoteLagbe: Contribution Approved — Course Access Added (" + courseCode + ")";
            dispatchHtmlEmail(user.getEmail(), subject, html);
            log.info("Contribution approval email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send contribution approval email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void notifySuperAdminNewPaymentSubmission(User student, PaymentRequest payment) {
        if (!isEmailEventEnabled(EVENT_ADMIN_PAYMENT_ALERT)) {
            log.info("Skipping super admin payment notification: disabled in Super Admin settings.");
            return;
        }
        if (payment == null || student == null) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping super admin payment notification for TrxID {} - simulation mode.", payment.getTransactionId());
            return;
        }

        List<String> adminEmails = getSuperAdminEmails();
        if (adminEmails.isEmpty()) {
            log.warn("No Super Admin email address found to deliver payment notification.");
            return;
        }

        String adminDashboardUrl = resolveFrontendBaseUrl() + "/admin";
        String methodLabel = payment.getPaymentMethod() != null ? payment.getPaymentMethod().name() : "Mobile Banking";
        String planName = payment.getPlanType() != null ? payment.getPlanType().getDisplayName() : "Subscription Plan";
        String amountFormatted = String.format("%.0f", payment.getAmount());
        String trxId = hasText(payment.getTransactionId()) ? payment.getTransactionId().trim() : "N/A";
        String senderPhone = hasText(payment.getSenderPhone()) ? payment.getSenderPhone().trim() : "N/A";
        String studentName = hasText(student.getName()) ? student.getName().trim() : "Student";
        String studentEmail = hasText(student.getEmail()) ? student.getEmail().trim() : "N/A";
        String studentId = hasText(student.getStudentId()) ? student.getStudentId().trim() : "N/A";
        String submittedTime = payment.getCreatedAt() != null
                ? payment.getCreatedAt()
                        .atZone(ZoneId.systemDefault())
                        .withZoneSameInstant(ZoneId.of("Asia/Dhaka"))
                        .format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH)) + " (BST)"
                : "Just now";

        String subject = "NoteLagbe Payment Alert: " + studentName + " - " + planName + " (BDT " + amountFormatted + ", TrxID: " + trxId + ")";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; }
                    .badge { display: inline-block; padding: 5px 12px; background: #dbeafe; color: #1e40af; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; border: 1px solid #bfdbfe; }
                    .title { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 6px; line-height: 1.3; }
                    .subtitle { font-size: 14px; color: #475569; margin-bottom: 20px; line-height: 1.5; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0;">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 5px 12px; background-color: #dbeafe; color: #1e40af; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; border: 1px solid #bfdbfe;">Admin Notification &bull; Payment Verification</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 6px; line-height: 1.3;">New Payment Submission</div>
                    <div class="subtitle" style="font-size: 14px; color: #475569; margin-bottom: 20px; line-height: 1.5;">A student has submitted a payment verification request on NoteLagbe.</div>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Plan Purchased:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Amount Paid:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #059669; font-size: 16px; font-weight: 900; text-align: right; vertical-align: middle;">BDT %s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Payment Method:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Sender Phone:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; font-family: monospace; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Transaction ID:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; font-weight: 900; font-family: 'Courier New', Courier, monospace; font-size: 14px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student Name:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student Email:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student ID:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 8px; background-color: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 6px; font-weight: 800; font-family: monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Submitted Time:</td>
                            <td style="padding: 11px 16px; color: #64748b; font-size: 13px; font-weight: 600; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                    </table>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #1d4ed8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Go to Admin Console &amp; Approve &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>
                    
                    <p style="font-size: 13px; color: #64748b; text-align: center; margin-top: 16px; line-height: 1.5;">
                        Note: Verify the Transaction ID above against your %s account statement before approving.
                    </p>
                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(planName),
                amountFormatted,
                HtmlUtils.htmlEscape(methodLabel),
                HtmlUtils.htmlEscape(senderPhone),
                HtmlUtils.htmlEscape(trxId),
                HtmlUtils.htmlEscape(studentName),
                HtmlUtils.htmlEscape(studentEmail),
                HtmlUtils.htmlEscape(studentId),
                HtmlUtils.htmlEscape(submittedTime),
                HtmlUtils.htmlEscape(adminDashboardUrl),
                HtmlUtils.htmlEscape(methodLabel),
                buildEmailSocialFooterHtml()
        );

        log.info("Dispatching Super Admin payment alert for TrxID {} to {} Super Admin recipient(s)", trxId, adminEmails.size());
        EffectiveEmailConfig cfg = resolveConfig();
        for (String adminEmail : adminEmails) {
            boolean sent = false;
            Exception lastError = null;
            for (int attempt = 1; attempt <= 2 && !sent; attempt++) {
                try {
                    dispatchHtmlEmail(cfg, adminEmail, subject, html);
                    log.info("Super Admin payment submission notification sent successfully to: {} (attempt {})", adminEmail, attempt);
                    sent = true;
                } catch (Exception e) {
                    lastError = e;
                    log.warn("Attempt {} failed sending Super Admin payment notification to {}: {}", attempt, adminEmail, e.getMessage());
                    if (attempt == 1) {
                        try {
                            Thread.sleep(1200L);
                        } catch (InterruptedException ie) {
                            Thread.currentThread().interrupt();
                            break;
                        }
                    }
                }
            }
            if (!sent && lastError != null) {
                log.error("CRITICAL: Exhausted retries sending Super Admin payment notification to {} for TrxID {}: {}",
                        adminEmail, trxId, lastError.getMessage(), lastError);
            }
        }
    }

    @Async
    public void notifySuperAdminNewWaiverSubmission(User student, WaiverRequest waiver) {
        if (!isEmailEventEnabled(EVENT_ADMIN_WAIVER_ALERT)) return;
        if (waiver == null || student == null) return;
        if (!isSmtpConfigured()) return;

        List<String> adminEmails = getSuperAdminEmails();
        if (adminEmails.isEmpty()) return;

        String adminDashboardUrl = resolveFrontendBaseUrl() + "/admin";
        String studentId = waiver.getStudentId() != null ? waiver.getStudentId() : (student.getStudentId() != null ? student.getStudentId() : "N/A");
        String cgpa = String.format("%.2f", waiver.getCgpa());
        String reason = waiver.getReason() != null ? waiver.getReason() : "No reason provided";

        String subject = "NoteLagbe Waiver Alert: " + student.getName() + " (" + studentId + ") - CGPA " + cgpa;

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; }
                    .badge { display: inline-block; padding: 5px 12px; background: #fef3c7; color: #92400e; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; border: 1px solid #fde68a; }
                    .title { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 6px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0;">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 5px 12px; background-color: #fef3c7; color: #92400e; border-radius: 999px; font-size: 12px; font-weight: 700; text-transform: uppercase; border: 1px solid #fde68a;">Admin Notification &bull; Financial Aid</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 6px; line-height: 1.3;">New Waiver Application</div>
                    <div style="font-size: 14px; color: #475569; margin-bottom: 20px; line-height: 1.5;">A student has submitted an application for a fee waiver on NoteLagbe.</div>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Student Name:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student Email:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Student ID:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 8px; background-color: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 6px; font-weight: 800; font-family: monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">CGPA:</td>
                            <td style="padding: 11px 16px; color: #059669; font-size: 15px; font-weight: 900; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                    </table>

                    <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 14px 18px; margin: 18px 0; font-size: 13px; color: #92400e; line-height: 1.6;">
                        <strong style="font-size: 13px;">Reason / Hardship Explanation:</strong><br>
                        <span style="font-size: 14px; font-weight: 500;">%s</span>
                    </div>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #1d4ed8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Review Waiver in Admin Console &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>
                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(student.getName()),
                HtmlUtils.htmlEscape(student.getEmail()),
                HtmlUtils.htmlEscape(studentId),
                cgpa,
                HtmlUtils.htmlEscape(reason),
                HtmlUtils.htmlEscape(adminDashboardUrl),
                buildEmailSocialFooterHtml()
        );

        for (String adminEmail : adminEmails) {
            try {
                dispatchHtmlEmail(adminEmail, subject, html);
                log.info("Super Admin waiver notification sent successfully to: {}", adminEmail);
            } catch (Exception e) {
                log.warn("Failed to send Super Admin waiver notification to {}: {}", adminEmail, e.getMessage());
            }
        }
    }

    @Async
    public void notifySuperAdminSecurityAnomaly(
            String anomalyType,
            String actorLabel,
            String clientIp,
            String deviceInfo,
            String endpointPath,
            int hitCount,
            int windowSeconds,
            String actionTaken,
            String details
    ) {
        if (!isEmailEventEnabled(EVENT_ADMIN_SECURITY_ALERT)) return;
        if (!isSmtpConfigured()) return;

        List<String> adminEmails = getSuperAdminEmails();
        if (adminEmails.isEmpty()) return;

        String adminDashboardUrl = resolveFrontendBaseUrl() + "/admin";
        String safeAnomaly = anomalyType != null ? anomalyType : "High Traffic Spike";
        String safeIp = clientIp != null ? clientIp : "127.0.0.1";
        String subject = String.format("NoteLagbe Security Notice: %s from %s (%d hits in %ds)",
                safeAnomaly, safeIp, hitCount, windowSeconds);

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #fecaca; }
                    .badge { display: inline-block; padding: 5px 12px; background: #fee2e2; color: #b91c1c; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; border: 1px solid #fca5a5; }
                    .title { font-size: 22px; font-weight: 800; color: #991b1b; margin-top: 12px; margin-bottom: 6px; line-height: 1.3; }
                    .subtitle { font-size: 13px; color: #475569; margin-bottom: 20px; line-height: 1.5; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #fecaca;">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 5px 12px; background-color: #fee2e2; color: #b91c1c; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; border: 1px solid #fca5a5;">Security Telemetry &bull; Anomaly Shield</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #991b1b; margin-top: 12px; margin-bottom: 6px; line-height: 1.3;">Security Anomaly: %s</div>
                    <div class="subtitle" style="font-size: 13px; color: #475569; margin-bottom: 20px; line-height: 1.5;">The NoteLagbe enterprise rate-shield and anomaly engine identified an abnormal surge of traffic matching automated scraping, bot attacks, or brute-force behavior.</div>

                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #7f1d1d; font-size: 13px; font-weight: 700; width: 38%%; vertical-align: middle;">Incident Type:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #991b1b; font-size: 13px; font-weight: 800; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Originating Entity:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #0f172a; font-size: 13px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Client IP Address:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; border-radius: 6px; font-weight: 900; font-family: monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Traffic Velocity:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #dc2626; font-size: 14px; font-weight: 900; text-align: right; vertical-align: middle;">%d hits in %d seconds</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Target Endpoint:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #0f172a; font-size: 13px; font-weight: 700; font-family: monospace; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Device / Client:</td>
                            <td style="padding: 11px 16px; border-bottom: 1px solid #fecaca; color: #475569; font-size: 12px; font-weight: 600; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 11px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Protective Action:</td>
                            <td style="padding: 11px 16px; color: #15803d; font-size: 13px; font-weight: 800; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                    </table>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #dc2626;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #dc2626; color: #ffffff !important; text-decoration: none !important; padding: 14px 28px; border-radius: 12px; font-weight: 800; font-size: 14px; letter-spacing: 0.3px; border: 1px solid #b91c1c; text-align: center;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 14px; line-height: 1;">Open Security &amp; Activity Logs &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    <div style="padding: 12px 16px; background-color: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 10px; margin-top: 18px; text-align: center;">
                        <p style="font-size: 11px; color: #64748b; margin: 0; line-height: 1.5;">
                            <strong>Anti-Fatigue Cooldown Active:</strong> To avoid inbox flooding, you will not receive another security email for this specific entity for the next <strong>30 minutes</strong>. The server continues to throttle offending requests with HTTP 429 automatically.
                        </p>
                    </div>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(safeAnomaly),
                HtmlUtils.htmlEscape(safeAnomaly),
                HtmlUtils.htmlEscape(actorLabel != null ? actorLabel : "Guest Client"),
                HtmlUtils.htmlEscape(safeIp),
                hitCount,
                windowSeconds,
                HtmlUtils.htmlEscape(endpointPath != null ? endpointPath : "/api/*"),
                HtmlUtils.htmlEscape(deviceInfo != null ? deviceInfo : "Web Client"),
                HtmlUtils.htmlEscape(actionTaken != null ? actionTaken : "Auto-Throttled with HTTP 429"),
                HtmlUtils.htmlEscape(adminDashboardUrl),
                buildEmailSocialFooterHtml()
        );

        for (String adminEmail : adminEmails) {
            try {
                dispatchHtmlEmail(adminEmail, subject, html);
                log.info("[Security Anomaly Alert] Dispatched security incident notification to Super Admin: {}", adminEmail);
            } catch (Exception e) {
                log.warn("[Security Anomaly Alert] Failed to send security email to {}: {}", adminEmail, e.getMessage());
            }
        }
    }

    @Async
    public void sendPaymentSubmissionPendingEmail(User user, PlanType planType, double amount, String trxId, PaymentMethod method, String senderPhone) {
        if (!isEmailEventEnabled(EVENT_PAYMENT_PENDING)) {
            log.info("Skipping payment pending email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping payment submission pending email for {} - simulation mode.", user.getEmail());
            return;
        }

        String pricingUrl = resolveFrontendBaseUrl() + "/pricing";
        String methodLabel = method != null ? method.name() : "Mobile Banking";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background: #fef3c7; color: #92400e; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #fde68a; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #fef3c7; color: #92400e; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #fde68a;">NoteLagbe • Payment Verification Pending</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Payment Submission Received</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        We have successfully received your payment verification request on NoteLagbe. Your transaction has been logged and queued for administrative review.
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Plan Selected:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Amount Paid:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #059669; font-size: 15px; font-weight: 800; text-align: right; vertical-align: middle;">BDT %.0f</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Payment Method:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Sender Number:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; font-family: monospace; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Transaction ID:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 10px; background-color: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 6px; font-weight: 800; font-family: 'Courier New', Courier, monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Verification Status:</td>
                            <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #fef3c7; color: #92400e; border: 1px solid #fde68a; border-radius: 6px; font-weight: 800; font-size: 13px;">Under Administrative Review</span>
                            </td>
                        </tr>
                    </table>

                    <div style="background-color: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 14px 18px; margin: 18px 0; font-size: 13px; color: #92400e; line-height: 1.6;">
                        <strong style="font-size: 13px;">Next Steps / Verification Process:</strong><br>
                        Our administration team is currently verifying your Transaction ID with our official mobile banking ledger. Verification is typically completed within <strong>15 to 30 minutes</strong>. As soon as your payment is verified and accepted, your course unlock quota will be automatically activated, and you will receive an immediate confirmation email.
                    </div>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #2563eb;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #1d4ed8; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Check Verification Status on NoteLagbe &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(planType.getDisplayName()),
                amount,
                HtmlUtils.htmlEscape(methodLabel),
                HtmlUtils.htmlEscape(senderPhone != null ? senderPhone : "N/A"),
                HtmlUtils.htmlEscape(trxId),
                HtmlUtils.htmlEscape(pricingUrl),
                buildEmailSocialFooterHtml()
        );

        try {
            dispatchHtmlEmail(user.getEmail(), "NoteLagbe: Payment Verification Received (" + trxId + ")", html);
            log.info("Payment submission pending email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send payment submission pending email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    @Async
    public void sendPaymentRejectionEmail(User user, PlanType planType, double amount, String trxId, PaymentMethod method, String adminNotes) {
        if (!isEmailEventEnabled(EVENT_PAYMENT_REJECTION)) {
            log.info("Skipping payment rejection email: disabled in Super Admin settings.");
            return;
        }
        if (user == null || !hasText(user.getEmail())) {
            return;
        }
        if (!isSmtpConfigured()) {
            log.info("Email delivery not configured. Skipping payment rejection email for {} - simulation mode.", user.getEmail());
            return;
        }

        String pricingUrl = resolveFrontendBaseUrl() + "/pricing";
        String methodLabel = method != null ? method.name() : "Mobile Banking";
        String safeNotes = hasText(adminNotes) ? adminNotes.trim() : "Unable to verify transaction details against our official payment ledger.";

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06); }
                    .badge { display: inline-block; padding: 6px 14px; background: #fee2e2; color: #991b1b; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #fecaca; }
                    .title { font-size: 24px; font-weight: 900; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 580px; margin: 0 auto; background-color: #ffffff; border-radius: 20px; padding: 32px; border: 1px solid #e2e8f0; box-shadow: 0 4px 14px rgba(0,0,0,0.06);">
                    <div style="margin-bottom: 8px;">
                        <span class="badge" style="display: inline-block; padding: 6px 14px; background-color: #fee2e2; color: #991b1b; border-radius: 999px; font-size: 12px; font-weight: 800; border: 1px solid #fecaca;">NoteLagbe • Payment Verification Declined</span>
                    </div>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 12px; margin-bottom: 8px; line-height: 1.3;">Payment Verification Update</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6; margin: 12px 0 20px 0;">
                        Dear <strong>%s</strong>,<br>
                        We have reviewed your recent payment verification request on NoteLagbe. Unfortunately, our administration team was unable to verify this transaction with our mobile banking records.
                    </p>
                    
                    <table width="100%%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; border-collapse: separate; overflow: hidden; width: 100%%;">
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; width: 38%%; vertical-align: middle;">Plan Selected:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Amount Paid:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #059669; font-size: 15px; font-weight: 800; text-align: right; vertical-align: middle;">BDT %.0f</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Payment Method:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #0f172a; font-size: 14px; font-weight: 700; text-align: right; vertical-align: middle;">%s</td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Transaction ID:</td>
                            <td style="padding: 12px 16px; border-bottom: 1px solid #e2e8f0; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 3px 10px; background-color: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; border-radius: 6px; font-weight: 800; font-family: 'Courier New', Courier, monospace; font-size: 13px;">%s</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 12px 16px; color: #475569; font-size: 13px; font-weight: 600; vertical-align: middle;">Verification Status:</td>
                            <td style="padding: 12px 16px; text-align: right; vertical-align: middle;">
                                <span style="display: inline-block; padding: 4px 10px; background-color: #fee2e2; color: #991b1b; border: 1px solid #fecaca; border-radius: 6px; font-weight: 800; font-size: 13px;">Declined / Unverified</span>
                            </td>
                        </tr>
                    </table>

                    <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-left: 4px solid #dc2626; border-radius: 8px; padding: 14px 18px; margin: 18px 0; font-size: 13px; color: #991b1b; line-height: 1.6;">
                        <strong style="font-size: 13px;">Reason / Admin Note:</strong><br>
                        <span style="font-size: 14px; font-weight: 500;">%s</span>
                    </div>

                    <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 16px 0;">
                        If you made a typographical error in your Transaction ID or sender phone number, please review your bKash/Nagad SMS receipt and re-submit your verification on the Pricing page.
                    </p>

                    <table border="0" cellspacing="0" cellpadding="0" align="center" style="margin: 26px auto 16px auto;">
                        <tr>
                            <td align="center" style="border-radius: 12px; background-color: #dc2626;">
                                <a href="%s" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #dc2626; color: #ffffff !important; text-decoration: none !important; padding: 15px 32px; border-radius: 12px; font-weight: 800; font-size: 15px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; letter-spacing: 0.3px; border: 1px solid #b91c1c; text-align: center; mso-padding-alt: 0;">
                                    <span style="color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 15px; line-height: 1;">Re-submit Payment Verification &rarr;</span>
                                </a>
                            </td>
                        </tr>
                    </table>

                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(user.getName()),
                HtmlUtils.htmlEscape(planType != null ? planType.getDisplayName() : "Subscription Plan"),
                amount,
                HtmlUtils.htmlEscape(methodLabel),
                HtmlUtils.htmlEscape(trxId),
                HtmlUtils.htmlEscape(safeNotes),
                HtmlUtils.htmlEscape(pricingUrl),
                buildEmailSocialFooterHtml()
        );

        try {
            dispatchHtmlEmail(user.getEmail(), "NoteLagbe: Payment Verification Update (" + trxId + ")", html);
            log.info("Payment rejection email sent successfully to: {}", user.getEmail());
        } catch (Exception e) {
            log.warn("Failed to send payment rejection email to {}: {}", user.getEmail(), e.getMessage());
        }
    }

    /**
     * Synchronously sends a 6-digit password reset OTP email.
     * Bypasses promotional notification opt-outs because account security verification is mandatory.
     */
    public void sendPasswordResetCodeEmail(User user, String securityCode, int expiryMinutes) {
        if (user == null || !hasText(user.getEmail())) {
            throw new ApiException("Registered email address is required to send security code.");
        }
        if (!isEmailEventEnabled(EVENT_PASSWORD_RESET_OTP)) {
            log.info("Skipping password reset OTP email to {}: disabled in Super Admin settings.", user.getEmail());
            return;
        }
        EffectiveEmailConfig cfg = resolveConfig();
        if (!cfg.ready()) {
            log.error("Cannot dispatch password reset OTP to {}: Email delivery credentials are missing.", user.getEmail());
            throw new ApiException("Email delivery service is not configured right now. Please contact support.");
        }

        String safeName = HtmlUtils.htmlEscape(user.getName() != null ? user.getName() : "Student");
        String safeCode = HtmlUtils.htmlEscape(securityCode);
        String baseUrl = resolveFrontendBaseUrl();

        String html = """
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px; -webkit-font-smoothing: antialiased; }
                    .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0; }
                    .badge { display: inline-block; padding: 5px 12px; background: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 999px; font-size: 12px; font-weight: 700; }
                    .title { font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 14px; margin-bottom: 8px; }
                    .code-box { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center; }
                    .code { font-family: 'Courier New', Consolas, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a; }
                    .meta { font-size: 12px; color: #475569; margin-top: 8px; }
                    .warn { background: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 12px 14px; font-size: 12px; color: #78350f; line-height: 1.5; margin-top: 16px; }
                </style>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 20px;">
                <div class="card" style="max-width: 540px; margin: 0 auto; background-color: #ffffff; border-radius: 16px; padding: 32px; border: 1px solid #e2e8f0;">
                    <span class="badge" style="display: inline-block; padding: 5px 12px; background-color: #e0f2fe; color: #0369a1; border: 1px solid #bae6fd; border-radius: 999px; font-size: 12px; font-weight: 700;">NoteLagbe &bull; Account Verification</span>
                    <div class="title" style="font-size: 22px; font-weight: 800; color: #0f172a; margin-top: 14px; margin-bottom: 8px;">Password Reset Verification Code</div>
                    <p style="font-size: 14px; color: #334155; line-height: 1.6;">
                        Hello <strong>%s</strong>,<br>
                        We received a request to reset the password for your NoteLagbe account. Enter the 6-digit verification code below to continue:
                    </p>
                    <div class="code-box" style="background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin: 20px 0; text-align: center;">
                        <div class="code" style="font-family: 'Courier New', Consolas, monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a;">%s</div>
                        <div class="meta" style="font-size: 12px; color: #475569; margin-top: 8px;">Valid for <strong>%d minutes</strong> &middot; Do not share this code with anyone</div>
                    </div>
                    <div class="warn" style="background-color: #fffbeb; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 12px 14px; font-size: 12px; color: #78350f; line-height: 1.5; margin-top: 16px;">
                        <strong>Did not request this?</strong> You can safely ignore this email. No changes will be made to your account unless this code is entered and verified.
                    </div>
                    %s
                </div>
            </body>
            </html>
            """.formatted(safeName, safeCode, expiryMinutes, buildEmailSocialFooterHtml(false));

        try {
            dispatchHtmlEmail(cfg, user.getEmail(), "NoteLagbe: Password Reset Verification Code", html);
            log.info("Password reset security code sent to {} via {}", user.getEmail(), cfg.provider());
        } catch (ApiException ae) {
            throw ae;
        } catch (Exception e) {
            log.error("Failed to send password reset security code to {} via {}: {}", user.getEmail(), cfg.provider(), e.getMessage());
            if (isSmtpPortBlockedTimeout(e)) {
                throw new ApiException("SMTP connection timed out (cloud hosts like Render Free block SMTP ports 465/587). Ask Super Admin to select Vercel Gmail Relay or Brevo/Resend HTTPS API in System Settings.");
            }
            throw new ApiException("Failed to send verification code to your email. Please try again later.");
        }
    }

    public Map<String, Object> sendTestEmail(String targetEmail) {
        if (!isEmailNotificationsEnabled()) {
            return Map.of("success", false, "message", "Email notifications are currently turned OFF in System Settings.");
        }
        EffectiveEmailConfig cfg = resolveConfig();
        if (!cfg.ready()) {
            return Map.of("success", false, "message", "Email delivery credentials are not configured yet. Configure Vercel Gmail Relay or SMTP / API credentials below first.");
        }
        if (!hasText(targetEmail)) {
            return Map.of("success", false, "message", "Target email address is required.");
        }

        String html = """
            <!DOCTYPE html>
            <html>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; padding: 24px; color: #1e293b;">
                <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border-radius: 16px; padding: 28px; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
                    <h2 style="color: #0284c7; margin-top: 0;">NoteLagbe Email Delivery Verified</h2>
                    <p style="font-size: 14px; line-height: 1.6; color: #475569;">
                        This test email confirms that your active email delivery gateway is authenticated and operational.
                    </p>
                    <div style="background: #f1f5f9; padding: 14px; border-radius: 10px; font-size: 13px; font-family: monospace; line-height: 1.6;">
                        Provider: %s<br>
                        Sender: %s<br>
                        Recipient: %s<br>
                        Status: Authenticated &amp; Delivered
                    </div>
                    %s
                </div>
            </body>
            </html>
            """.formatted(
                HtmlUtils.htmlEscape(cfg.provider()),
                HtmlUtils.htmlEscape(cfg.senderEmail()),
                HtmlUtils.htmlEscape(targetEmail.trim()),
                buildEmailSocialFooterHtml()
        );

        try {
            dispatchHtmlEmail(cfg, targetEmail.trim(), "NoteLagbe: Email Delivery Test (" + cfg.provider() + ")", html);
            log.info("Test email sent successfully to {} via {}", targetEmail, cfg.provider());
            return Map.of(
                    "success", true,
                    "message", "Test email successfully sent to " + targetEmail.trim() + " via " + cfg.provider() + "."
            );
        } catch (Exception e) {
            log.error("Failed to send test email to {} via {}: {}", targetEmail, cfg.provider(), e.getMessage());
            String detail = isSmtpPortBlockedTimeout(e)
                    ? "SMTP connection timed out — Render Free tier blocks outbound SMTP ports (465/587). Switch provider to Vercel Gmail Relay (Port 443) right here in System Settings!"
                    : "Delivery failed (" + cfg.provider() + "): " + e.getMessage();
            return Map.of("success", false, "message", detail);
        }
    }

    private void dispatchHtmlEmail(String toEmail, String subject, String html) throws Exception {
        dispatchHtmlEmail(resolveConfig(), toEmail, subject, html);
    }

    private void dispatchHtmlEmail(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        if (!cfg.ready()) {
            throw new ApiException("Email delivery service is not configured right now.");
        }
        if (PROVIDER_VERCEL_RELAY.equals(cfg.provider())) {
            sendViaVercelRelay(cfg, toEmail, subject, html);
            return;
        }
        if (PROVIDER_APPS_SCRIPT.equals(cfg.provider())) {
            sendViaAppsScript(cfg, toEmail, subject, html);
            return;
        }
        if (PROVIDER_BREVO.equals(cfg.provider())) {
            sendViaBrevoApi(cfg, toEmail, subject, html);
            return;
        }
        if (PROVIDER_RESEND.equals(cfg.provider())) {
            sendViaResendApi(cfg, toEmail, subject, html);
            return;
        }
        if (autoVercelRelayFallback && directSmtpBlockedDetected && isValidRelayUrl(resolveVercelRelayUrl(cfg))) {
            sendViaVercelRelay(cfg, toEmail, subject, html);
            return;
        }
        try {
            sendViaSmtp(cfg, toEmail, subject, html);
        } catch (Exception e) {
            if (autoVercelRelayFallback
                    && isSmtpPortBlockedTimeout(e)
                    && isValidRelayUrl(resolveVercelRelayUrl(cfg))) {
                directSmtpBlockedDetected = true;
                log.warn("Direct SMTP unreachable ({}). Automatically falling back via Vercel Gmail Relay...", e.getMessage());
                sendViaVercelRelay(cfg, toEmail, subject, html);
                return;
            }
            throw e;
        }
    }

    protected JavaMailSender createMailSenderForConfig(EffectiveEmailConfig cfg) {
        if (!cfg.fromAdminPanel() && injectedMailSender != null) {
            return injectedMailSender;
        }
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(cfg.smtpHost());
        sender.setPort(cfg.smtpPort());
        sender.setUsername(cfg.senderEmail());
        sender.setPassword(cfg.secret());
        sender.setDefaultEncoding("UTF-8");

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        if (cfg.smtpPort() == 465) {
            props.put("mail.smtp.ssl.enable", "true");
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        }
        props.put("mail.smtp.connectiontimeout", "5000");
        props.put("mail.smtp.timeout", "5000");
        props.put("mail.smtp.writetimeout", "5000");
        return sender;
    }

    static String convertHtmlToPlainText(String html) {
        if (html == null || html.isBlank()) {
            return "";
        }
        String text = html
                .replaceAll("(?is)<style[^>]*>.*?</style>", " ")
                .replaceAll("(?is)<script[^>]*>.*?</script>", " ")
                .replaceAll("(?i)<br\\s*/?>", "\n")
                .replaceAll("(?i)</(p|div|tr|h[1-6]|li)>", "\n")
                .replaceAll("(?i)</td>", " ")
                .replaceAll("(?is)<a[^>]*href=[\"']([^\"']+)[\"'][^>]*>([\\s\\S]*?)</a>", "$2 ($1)")
                .replaceAll("<[^>]+>", " ");
        text = HtmlUtils.htmlUnescape(text);
        return text
                .replaceAll("[ \\t]+", " ")
                .replaceAll("\\n[ \\t]+", "\n")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }

    private void sendViaSmtp(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        JavaMailSender sender = createMailSenderForConfig(cfg);
        if (sender == null) {
            throw new ApiException("SMTP mail sender unavailable.");
        }
        MimeMessage message = sender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
        if (hasText(cfg.senderEmail())) {
            helper.setFrom(cfg.senderEmail(), cfg.senderName());
            helper.setReplyTo(cfg.senderEmail());
        }
        helper.setTo(toEmail);
        helper.setSubject(subject);
        String plainText = convertHtmlToPlainText(html);
        helper.setText(plainText, html);
        message.setHeader("Auto-Submitted", "auto-generated");
        message.setHeader("X-Auto-Response-Suppress", "OOF, AutoReply");
        message.setHeader("X-Entity-Ref-ID", UUID.randomUUID().toString());
        sender.send(message);
    }

    private void sendViaBrevoApi(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sender", Map.of("name", cfg.senderName(), "email", cfg.senderEmail()));
        body.put("replyTo", Map.of("name", cfg.senderName(), "email", cfg.senderEmail()));
        body.put("to", List.of(Map.of("email", toEmail)));
        body.put("subject", subject);
        body.put("textContent", convertHtmlToPlainText(html));
        body.put("htmlContent", html);
        body.put("headers", Map.of(
                "Auto-Submitted", "auto-generated",
                "X-Auto-Response-Suppress", "OOF, AutoReply",
                "X-Entity-Ref-ID", UUID.randomUUID().toString()
        ));

        HttpResponse<String> response = postJson(
                BREVO_ENDPOINT,
                Map.of("api-key", cfg.secret(), "accept", "application/json"),
                body
        );
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new ApiException("Brevo API rejected email dispatch (HTTP " + response.statusCode() + "): " + summarizeHttpError(response.body()));
        }
    }

    private void sendViaResendApi(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        String formattedFrom = hasText(cfg.senderName())
                ? cfg.senderName() + " <" + cfg.senderEmail() + ">"
                : cfg.senderEmail();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("from", formattedFrom);
        body.put("reply_to", cfg.senderEmail());
        body.put("to", List.of(toEmail));
        body.put("subject", subject);
        body.put("text", convertHtmlToPlainText(html));
        body.put("html", html);
        body.put("headers", Map.of(
                "Auto-Submitted", "auto-generated",
                "X-Auto-Response-Suppress", "OOF, AutoReply",
                "X-Entity-Ref-ID", UUID.randomUUID().toString()
        ));

        HttpResponse<String> response = postJson(
                RESEND_ENDPOINT,
                Map.of("Authorization", "Bearer " + cfg.secret()),
                body
        );
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new ApiException("Resend API rejected email dispatch (HTTP " + response.statusCode() + "): " + summarizeHttpError(response.body()));
        }
    }

    private void sendViaAppsScript(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        if (!isValidAppsScriptUrl(cfg.webhookUrl())) {
            throw new ApiException("Invalid Google Apps Script Web App URL.");
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("secret", cfg.secret());
        body.put("to", toEmail);
        body.put("senderName", cfg.senderName());
        body.put("replyTo", cfg.senderEmail());
        body.put("subject", subject);
        body.put("text", convertHtmlToPlainText(html));
        body.put("html", html);

        HttpResponse<String> response = postJson(cfg.webhookUrl().trim(), Map.of(), body);
        parseJsonBridgeResponse(
                "Google Apps Script",
                response,
                "Google Apps Script returned non-JSON output. Set 'Who has access' to 'Anyone' and create a New deployment."
        );
    }

    private void sendViaVercelRelay(EffectiveEmailConfig cfg, String toEmail, String subject, String html) throws Exception {
        String relayUrl = resolveVercelRelayUrl(cfg);
        if (!isValidRelayUrl(relayUrl)) {
            throw new ApiException("Invalid Vercel Mail Relay URL.");
        }
        String relayNonce = issueRelayNonce(toEmail, subject, html);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("relayNonce", relayNonce);
        body.put("smtpHost", cfg.smtpHost());
        body.put("smtpPort", cfg.smtpPort());
        body.put("username", cfg.senderEmail());
        body.put("password", cfg.secret());
        body.put("senderEmail", cfg.senderEmail());
        body.put("senderName", cfg.senderName());
        body.put("to", toEmail);
        body.put("subject", subject);
        body.put("text", convertHtmlToPlainText(html));
        body.put("html", html);

        try {
            HttpResponse<String> response = postJson(relayUrl, Map.of(), body);
            parseJsonBridgeResponse(
                    "Vercel Gmail Relay",
                    response,
                    "Vercel Mail Relay returned an unexpected non-JSON response. Make sure the latest frontend deployment is live on Vercel."
            );
        } finally {
            pendingRelayNonces.remove(relayNonce);
        }
    }

    private void parseJsonBridgeResponse(String providerLabel, HttpResponse<String> response, String nonJsonHint) throws Exception {
        String respBody = response.body() != null ? response.body().trim() : "";
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            if (respBody.startsWith("{")) {
                Map<?, ?> parsedErr = objectMapper.readValue(respBody, Map.class);
                Object errObj = parsedErr.get("error");
                if (errObj != null && !errObj.toString().isBlank()) {
                    throw new ApiException(providerLabel + " failed: " + errObj);
                }
            }
            throw new ApiException(providerLabel + " returned HTTP " + response.statusCode() + ": " + summarizeHttpError(respBody));
        }
        if (!respBody.startsWith("{")) {
            throw new ApiException(nonJsonHint);
        }
        Map<?, ?> parsed = objectMapper.readValue(respBody, Map.class);
        Object okVal = parsed.get("ok");
        if (!(okVal instanceof Boolean b && b)) {
            Object errObj = parsed.get("error");
            throw new ApiException(providerLabel + " email failed: " + (errObj != null ? errObj.toString() : summarizeHttpError(respBody)));
        }
    }

    protected HttpResponse<String> postJson(String url, Map<String, String> headers, Map<String, Object> payload) throws Exception {
        String json = objectMapper.writeValueAsString(payload);
        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(20))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8));
        headers.forEach(builder::header);
        return httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
    }

    private static String summarizeHttpError(String body) {
        if (body == null || body.isBlank()) {
            return "Empty response";
        }
        String singleLine = body.replaceAll("\\s+", " ").trim();
        return singleLine.length() > 180 ? singleLine.substring(0, 180) + "..." : singleLine;
    }

    private static boolean isSmtpPortBlockedTimeout(Throwable error) {
        Throwable cursor = error;
        while (cursor != null) {
            if (cursor instanceof SocketTimeoutException || cursor instanceof ConnectException) {
                return true;
            }
            String msg = cursor.getMessage();
            if (msg != null) {
                String lower = msg.toLowerCase(Locale.ROOT);
                if (lower.contains("timed out")
                        || lower.contains("connect timeout")
                        || lower.contains("couldn't connect")
                        || lower.contains("connection refused")
                        || lower.contains("network is unreachable")) {
                    return true;
                }
            }
            cursor = cursor.getCause();
        }
        return false;
    }
}
