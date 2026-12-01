package com.studio.booking.config;

import com.studio.booking.security.CustomUserDetailsService;
import com.studio.booking.security.JwtAuthenticationFilter;
import com.studio.booking.security.RestAccessDeniedHandler;
import com.studio.booking.security.RestAuthenticationEntryPoint;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.ArrayList;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CustomUserDetailsService customUserDetailsService;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;

    @Value("${FRONTEND_URL:http://localhost:5173}")
    private String frontendUrl;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            CustomUserDetailsService customUserDetailsService,
            RestAuthenticationEntryPoint restAuthenticationEntryPoint,
            RestAccessDeniedHandler restAccessDeniedHandler
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.customUserDetailsService = customUserDetailsService;
        this.restAuthenticationEntryPoint = restAuthenticationEntryPoint;
        this.restAccessDeniedHandler = restAccessDeniedHandler;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(restAuthenticationEntryPoint)
                        .accessDeniedHandler(restAccessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth
                        // Public authentication endpoints
                        .requestMatchers("/api/auth/login").permitAll()
                        .requestMatchers("/api/auth/me").authenticated()

                        // Attendance / No-Show settlement endpoints: allowed for both STAFF and INSTRUCTOR
                        // (Specific instructor assignment is checked via @PreAuthorize or SessionSecurityService)
                        .requestMatchers(HttpMethod.PATCH, "/api/sessions/*/attendance/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/sessions/*/bookings/*/attendance").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/bookings/*/attendance").hasAnyRole("STAFF", "INSTRUCTOR")

                        // Studio-wide booking audit log: STAFF only
                        .requestMatchers(HttpMethod.GET, "/api/bookings/audit-log").hasRole("STAFF")

                        // Expiring membership alert banner: STAFF only
                        .requestMatchers(HttpMethod.GET, "/api/members/expiring-alerts").hasRole("STAFF")

                        // Read access to schedules, classes, sessions, members, and bookings: STAFF and INSTRUCTOR
                        .requestMatchers(HttpMethod.GET, "/api/classes/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/sessions/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/members/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/bookings/**").hasAnyRole("STAFF", "INSTRUCTOR")

                        // All mutating operations (creating/editing classes, sessions, members, bookings): STAFF only
                        .requestMatchers(HttpMethod.POST, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.PUT, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.DELETE, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**").hasRole("STAFF")

                        // Any other request requires authentication
                        .anyRequest().authenticated()
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();

        List<String> allowedOrigins = new ArrayList<>();
        allowedOrigins.add("http://localhost:5173");
        if (frontendUrl != null && !frontendUrl.isBlank() && !allowedOrigins.contains(frontendUrl)) {
            allowedOrigins.add(frontendUrl);
        }

        config.setAllowedOrigins(allowedOrigins);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"));
        config.setExposedHeaders(List.of("Authorization"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    @Bean
    public AuthenticationProvider authenticationProvider() {
        DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();
        authProvider.setUserDetailsService(customUserDetailsService);
        authProvider.setPasswordEncoder(passwordEncoder());
        return authProvider;
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
