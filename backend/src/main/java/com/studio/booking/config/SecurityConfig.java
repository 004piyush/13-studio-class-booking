package com.studio.booking.config;

import com.studio.booking.security.CustomUserDetailsService;
import com.studio.booking.security.JwtAuthenticationFilter;
import com.studio.booking.security.RestAccessDeniedHandler;
import com.studio.booking.security.RestAuthenticationEntryPoint;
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
import org.springframework.web.cors.CorsConfigurationSource;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    private final CustomUserDetailsService customUserDetailsService;
    private final RestAuthenticationEntryPoint restAuthenticationEntryPoint;
    private final RestAccessDeniedHandler restAccessDeniedHandler;
    private final CorsConfigurationSource corsConfigurationSource;

    public SecurityConfig(
            JwtAuthenticationFilter jwtAuthenticationFilter,
            CustomUserDetailsService customUserDetailsService,
            RestAuthenticationEntryPoint restAuthenticationEntryPoint,
            RestAccessDeniedHandler restAccessDeniedHandler,
            CorsConfigurationSource corsConfigurationSource
    ) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
        this.customUserDetailsService = customUserDetailsService;
        this.restAuthenticationEntryPoint = restAuthenticationEntryPoint;
        this.restAccessDeniedHandler = restAccessDeniedHandler;
        this.corsConfigurationSource = corsConfigurationSource;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(restAuthenticationEntryPoint)
                        .accessDeniedHandler(restAccessDeniedHandler)
                )
                .authorizeHttpRequests(auth -> auth
                        // Public authentication endpoints
                        .requestMatchers("/api/auth/login").permitAll()
                        // for unauthenticated pings from UptimeRobot
                        .requestMatchers(HttpMethod.GET, "/health").permitAll()
                        .requestMatchers("/api/auth/me").authenticated()


                        // Attendance / No-Show settlement endpoints: allowed for both STAFF and INSTRUCTOR
                        // (Specific instructor assignment is checked via @PreAuthorize or SessionSecurityService)
                        .requestMatchers(HttpMethod.PATCH, "/api/sessions/*/attendance/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/sessions/*/bookings/*/attendance").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.PATCH, "/api/bookings/*/attendance").hasAnyRole("STAFF", "INSTRUCTOR")

                        // Studio-wide bookings list, audit log & dashboard analytics: STAFF only
                        .requestMatchers(HttpMethod.GET, "/api/bookings").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/bookings/audit-log").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/dashboard/**").hasRole("STAFF")

                        // Expiring membership alert banner: STAFF only
                        .requestMatchers(HttpMethod.GET, "/api/members/expiring-alerts").hasRole("STAFF")

                        // Read access to schedules, classes, sessions, and bookings: STAFF and INSTRUCTOR
                        // Full member directory is restricted to STAFF only (instructors view rosters via session/booking endpoints)
                        .requestMatchers(HttpMethod.GET, "/api/classes/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/sessions/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/members/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.GET, "/api/bookings/**").hasAnyRole("STAFF", "INSTRUCTOR")
                        .requestMatchers(HttpMethod.GET, "/api/users/**").hasAnyRole("STAFF", "INSTRUCTOR")

                        // All mutating operations (creating/editing classes, sessions, members, bookings, users): STAFF only
                        .requestMatchers(HttpMethod.POST, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**", "/api/users/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.PUT, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**", "/api/users/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.PATCH, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**", "/api/users/**").hasRole("STAFF")
                        .requestMatchers(HttpMethod.DELETE, "/api/classes/**", "/api/sessions/**", "/api/members/**", "/api/bookings/**", "/api/users/**").hasRole("STAFF")

                        // Any other request requires authentication
                        .anyRequest().authenticated()
                )
                .authenticationProvider(authenticationProvider())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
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
