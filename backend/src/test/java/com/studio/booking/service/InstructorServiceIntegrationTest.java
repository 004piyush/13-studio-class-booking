package com.studio.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studio.booking.dto.auth.CreateInstructorRequest;
import com.studio.booking.dto.auth.InstructorSummaryDto;
import com.studio.booking.dto.auth.LoginRequest;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.Role;
import com.studio.booking.entity.StudioClass;
import com.studio.booking.entity.User;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.StudioClassRepository;
import com.studio.booking.repository.UserRepository;
import com.studio.booking.security.JwtService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class InstructorServiceIntegrationTest {

    @Autowired
    private InstructorService instructorService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private StudioClassRepository studioClassRepository;

    @Autowired
    private ClassSessionRepository classSessionRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    @DisplayName("Excludes finished sessions earlier today while including ongoing/later today and future dates")
    void excludesFinishedSessionsEarlierTodayAndIncludesFutureDates() {
        User leadInstructor = userRepository.save(new User(
                "Zoe TimeCheck",
                "zoe.timecheck@studio.com",
                "hash",
                Role.INSTRUCTOR
        ));
        User coInstructor = userRepository.save(new User(
                "Liam CoLead",
                "liam.colead@studio.com",
                "hash",
                Role.INSTRUCTOR
        ));

        StudioClass yoga = studioClassRepository.save(new StudioClass(
                "Precision Flow",
                "Test yoga",
                "Yoga",
                60,
                12
        ));
        StudioClass pilates = studioClassRepository.save(new StudioClass(
                "Reformer Core",
                "Test pilates",
                "Pilates",
                50,
                8
        ));

        LocalDate testDay = LocalDate.of(2030, 6, 15);
        LocalDateTime referenceNow = LocalDateTime.of(testDay, LocalTime.of(12, 0));

        // 1. Earlier same day that already ended (10:00 + 60m = 11:00 < 12:00) -> excluded
        classSessionRepository.save(new ClassSession(
                yoga,
                testDay,
                LocalTime.of(10, 0),
                60,
                12,
                "Lotus Room",
                leadInstructor
        ));

        // 2. Ongoing same day (11:30 + 50m = 12:20 > 12:00) -> included & earliest nextSession
        ClassSession ongoingCo = new ClassSession(
                pilates,
                testDay,
                LocalTime.of(11, 30),
                50,
                8,
                "Reformer Lab",
                coInstructor
        );
        ongoingCo.addCoInstructor(leadInstructor);
        classSessionRepository.save(ongoingCo);

        // 3. Future date (+2 days) -> included
        classSessionRepository.save(new ClassSession(
                yoga,
                testDay.plusDays(2),
                LocalTime.of(9, 0),
                60,
                12,
                "Lotus Room",
                leadInstructor
        ));

        List<InstructorSummaryDto> summaries = instructorService.getInstructorSummaries(referenceNow);

        InstructorSummaryDto zoe = summaries.stream()
                .filter(s -> s.email().equals("zoe.timecheck@studio.com"))
                .findFirst()
                .orElseThrow();

        assertEquals(2, zoe.upcomingCount());
        assertEquals(1, zoe.primaryCount());
        assertEquals(1, zoe.coTaughtCount());
        assertEquals(List.of("Pilates", "Yoga"), zoe.disciplines());
        assertNotNull(zoe.nextSession());
        assertEquals("Reformer Core", zoe.nextSession().classTitle());
        assertEquals(testDay, zoe.nextSession().sessionDate());
        assertEquals(LocalTime.of(11, 30), zoe.nextSession().startTime());
        assertEquals(50, zoe.nextSession().durationMinutes());
        assertEquals("CO_INSTRUCTOR", zoe.nextSession().assignmentRole());
    }

    @Test
    @DisplayName("GET /api/users/instructors returns enriched instructor summaries for STAFF")
    void endpointReturnsEnrichedInstructorSummaries() throws Exception {
        User staffUser = userRepository.findByEmail("staff.alice@studio.com").orElseGet(() ->
                userRepository.save(new User("Alice Jenkins", "staff.alice@studio.com", "hash", Role.STAFF))
        );
        String staffToken = jwtService.generateToken(staffUser);

        mockMvc.perform(get("/api/users/instructors")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", not(empty())))
                .andExpect(jsonPath("$[0].id", notNullValue()))
                .andExpect(jsonPath("$[0].name", notNullValue()))
                .andExpect(jsonPath("$[0].fullName", notNullValue()))
                .andExpect(jsonPath("$[0].upcomingCount", greaterThanOrEqualTo(0)));
    }

    @Test
    @DisplayName("POST /api/users/instructors allows STAFF, returns 201 + allows login, and rejects duplicates/INSTRUCTOR/invalid payloads")
    void createInstructorRbacAndValidation() throws Exception {
        User staffUser = userRepository.findByEmail("staff.alice@studio.com").orElseGet(() ->
                userRepository.save(new User("Alice Jenkins", "staff.alice@studio.com", "hash", Role.STAFF))
        );
        User instructorUser = userRepository.findByEmail("sarah.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Sarah Connor", "sarah.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );

        String staffToken = jwtService.generateToken(staffUser);
        String instructorToken = jwtService.generateToken(instructorUser);

        CreateInstructorRequest validReq = new CreateInstructorRequest(
                "  Nora Lindqvist  ",
                "Nora.Instructor@Studio.com",
                "TempPass123!"
        );

        // 1. STAFF creates new instructor -> 201 Created
        mockMvc.perform(post("/api/users/instructors")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id", notNullValue()))
                .andExpect(jsonPath("$.fullName", is("Nora Lindqvist")))
                .andExpect(jsonPath("$.email", is("nora.instructor@studio.com")))
                .andExpect(jsonPath("$.role", is("INSTRUCTOR")))
                .andExpect(jsonPath("$.upcomingCount", is(0)))
                .andExpect(jsonPath("$.primaryCount", is(0)))
                .andExpect(jsonPath("$.coTaughtCount", is(0)))
                .andExpect(jsonPath("$.nextSession").doesNotExist());

        // 2. Newly created instructor can log in with the temporary password
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                new LoginRequest("nora.instructor@studio.com", "TempPass123!")
                        )))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token", not(emptyString())))
                .andExpect(jsonPath("$.user.role", is("INSTRUCTOR")));

        // 3. Duplicate email (case-insensitive) -> 409 Conflict
        mockMvc.perform(post("/api/users/instructors")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", containsString("nora.instructor@studio.com")));

        // 4. INSTRUCTOR role cannot create instructors -> 403 Forbidden
        mockMvc.perform(post("/api/users/instructors")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateInstructorRequest(
                                "Blocked User",
                                "blocked@studio.com",
                                "Password123!"
                        ))))
                .andExpect(status().isForbidden());

        // 5. Validation error on short password -> 400 Bad Request
        mockMvc.perform(post("/api/users/instructors")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateInstructorRequest(
                                "Short Pass",
                                "short@studio.com",
                                "123"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("6")));
    }
}
