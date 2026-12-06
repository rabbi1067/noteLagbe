package com.notelagbe.config;

import com.notelagbe.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthFilter) {
        this.jwtAuthFilter = jwtAuthFilter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(AbstractHttpConfigurer::disable)
            .headers(headers -> headers.frameOptions(HeadersConfigurer.FrameOptionsConfig::sameOrigin))
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // Public Endpoints
                .requestMatchers(
                    "/",
                    "/uploads/**",
                    "/api/auth/**",
                    "/api/resources/public/**",
                    "/api/resources/check-availability",
                    "/api/resources/check-duplicate",
                    "/api/resources/duplicate-slots",
                    "/api/reviews/public/**",
                    "/api/plans",
                    "/api/pricing/**",
                    "/api/ping",
                    "/api/bootstrap",
                    "/api/sync/**",
                    "/api/stats/**",
                    "/api/notices/**",
                    "/api/contributions/leaderboard",
                    "/error"
                ).permitAll()

                // Admin & Staff endpoints matched BEFORE wildcard public GET rules
                .requestMatchers("/api/advising/admin/**").hasAnyRole("ADMIN", "SUPER_ADMIN", "MANAGER")
                .requestMatchers("/api/courses/*/download-zip", "/api/courses/*/super-admin/**").hasRole("SUPER_ADMIN")

                // Public read-only academic catalog, advising schedule, section groups, and community feeds
                .requestMatchers(HttpMethod.GET,
                    "/api/advising/**",
                    "/api/section-groups/**",
                    "/api/departments/**",
                    "/api/teachers/**",
                    "/api/courses/**",
                    "/api/resources/**",
                    "/api/reviews/**",
                    "/api/chat/**"
                ).permitAll()

                // Advising routine generator & isolated student HTML parser (admin uploads are protected under /api/advising/admin/**)
                .requestMatchers(HttpMethod.POST, "/api/advising/generate-routine", "/api/advising/upload").permitAll()
                // Section group click tracking (PATCH edit/retention requires staff role inside SectionGroupController)
                .requestMatchers(HttpMethod.PATCH, "/api/section-groups").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/section-groups/**").hasAnyRole("ADMIN", "SUPER_ADMIN", "MANAGER")

                // Activity & Security Audit Logs (Strictly Super Admin Only)
                .requestMatchers("/api/admin/activity-logs/**", "/api/admin/activity-logs").hasRole("SUPER_ADMIN")

                // Flash Pricing Campaigns Management (Strictly Super Admin Only)
                .requestMatchers("/api/admin/pricing/campaigns/**", "/api/admin/pricing/campaigns").hasRole("SUPER_ADMIN")

                // Facebook Page Auto-Post & AI Caption Studio (Strictly Super Admin Only)
                .requestMatchers("/api/admin/facebook/**", "/api/admin/resources/*/facebook-caption", "/api/admin/resources/*/facebook-publish").hasRole("SUPER_ADMIN")

                // Admin & Staff Sync and Management Endpoints
                .requestMatchers(HttpMethod.POST, "/api/departments/sync", "/api/teachers/sync-cse").hasAnyRole("ADMIN", "SUPER_ADMIN", "MANAGER")
                .requestMatchers("/api/admin/**").hasAnyRole("ADMIN", "SUPER_ADMIN", "MANAGER")
                .requestMatchers("/h2-console/**").hasRole("SUPER_ADMIN")

                // Authenticated Endpoints for Students & Admins
                .requestMatchers("/api/courses/**", "/api/student/**", "/api/reviews/**", "/api/contributions/**", "/api/payments/**", "/api/waivers/**", "/api/notifications/**", "/api/chat/**", "/api/ai/**").authenticated()

                .anyRequest().authenticated()
            );

        http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(List.of(
            "http://localhost:*",
            "http://127.0.0.1:*",
            "https://note-lagbe-sandy.vercel.app",
            "https://notelagbe.vercel.app",
            "https://notelagbe-backend.onrender.com"
        ));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setExposedHeaders(Arrays.asList("Authorization", "Content-Disposition", "Content-Type"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(86400L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
