package com.studio.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studio.booking.dto.member.CreateMemberRequest;
import com.studio.booking.dto.member.MemberResponse;
import com.studio.booking.dto.member.MembershipStatus;
import com.studio.booking.dto.member.RenewMembershipRequest;
import com.studio.booking.dto.member.UpdateMemberRequest;
import com.studio.booking.dto.session.RecurringSessionRequest;
import com.studio.booking.dto.session.RecurringSessionResult;
import com.studio.booking.entity.ClassSession;
import com.studio.booking.entity.Member;
import com.studio.booking.entity.Role;
import com.studio.booking.entity.StudioClass;
import com.studio.booking.entity.User;
import com.studio.booking.repository.ClassSessionRepository;
import com.studio.booking.repository.MemberRepository;
import com.studio.booking.repository.StudioClassRepository;
import com.studio.booking.repository.UserRepository;
import com.studio.booking.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Set;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class MemberAndRecurringSessionIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private MemberService memberService;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private StudioClassRepository studioClassRepository;

    @Autowired
    private ClassSessionRepository classSessionRepository;

    private String staffToken;
    private String instructorToken;
    private User staffUser;
    private User primaryInstructor;
    private StudioClass activeClass;
    private StudioClass archivedClass;

    @BeforeEach
    void setUp() {
        staffUser = userRepository.findByEmail("staff.alice@studio.com").orElseGet(() ->
                userRepository.save(new User("Staff Alice", "staff.alice@studio.com", "hash", Role.STAFF))
        );
        primaryInstructor = userRepository.findByEmail("sarah.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Sarah Instructor", "sarah.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );

        staffToken = jwtService.generateToken(staffUser);
        instructorToken = jwtService.generateToken(primaryInstructor);

        activeClass = studioClassRepository.findByTitle("Recurring Test Yoga").orElseGet(() ->
                studioClassRepository.save(new StudioClass("Recurring Test Yoga", "Flow", "Yoga", 60, 12))
        );

        archivedClass = studioClassRepository.findByTitle("Archived Test Class").orElseGet(() -> {
            StudioClass sc = new StudioClass("Archived Test Class", "Retired", "Meditation", 45, 10);
            sc.setArchived(true);
            return studioClassRepository.save(sc);
        });
    }

    @Test
    @DisplayName("Smart expiry alert dismissal hides alert for current expiry date and automatically resurfaces after renewal")
    void testSmartAlertDismissalAndResurfacingOnRenewal() throws Exception {
        LocalDate today = LocalDate.now();
        LocalDate initialExpiry = today.plusDays(4);

        CreateMemberRequest createReq = new CreateMemberRequest(
                "Alert Lifecycle Member",
                "alert.lifecycle." + System.nanoTime() + "@test.com",
                "555-0199",
                initialExpiry
        );

        MvcResult createResult = mockMvc.perform(post("/api/members")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createReq)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.membershipStatus").value("EXPIRING_SOON"))
                .andExpect(jsonPath("$.isAlertVisible").value(true))
                .andReturn();

        MemberResponse created = objectMapper.readValue(createResult.getResponse().getContentAsString(), MemberResponse.class);

        // Verify member appears in expiring-alerts endpoint
        mockMvc.perform(get("/api/members/expiring-alerts")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(created.id().intValue())));

        // Dismiss the alert for initialExpiry
        mockMvc.perform(patch("/api/members/{id}/dismiss-expiry-alert", created.id())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dismissedForExpiryDate").value(initialExpiry.toString()))
                .andExpect(jsonPath("$.isAlertVisible").value(false));

        // Verify member is now hidden from expiring-alerts
        mockMvc.perform(get("/api/members/expiring-alerts")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(created.id().intValue()))));

        // Renew membership via monthsToAdd=1 -> moves expiry outside 7-day window (ACTIVE)
        RenewMembershipRequest renewReq = new RenewMembershipRequest(null, 1);
        mockMvc.perform(patch("/api/members/{id}/renew", created.id())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(renewReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.membershipStatus").value("ACTIVE"))
                .andExpect(jsonPath("$.membershipExpiryDate").value(initialExpiry.plusMonths(1).toString()))
                .andExpect(jsonPath("$.dismissedForExpiryDate").value(initialExpiry.toString()))
                .andExpect(jsonPath("$.isAlertVisible").value(false));

        // Simulate time passing / renewed expiry entering a new 7-day window (different from initialExpiry)
        LocalDate nextExpiringDate = today.plusDays(6);
        Member renewedMember = memberRepository.findById(created.id()).orElseThrow();
        renewedMember.setMembershipExpiryDate(nextExpiringDate);
        memberRepository.save(renewedMember);

        // Alert automatically resurfaces because dismissedForExpiryDate (initialExpiry) != membershipExpiryDate (nextExpiringDate)
        mockMvc.perform(get("/api/members/expiring-alerts")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(created.id().intValue())));
    }

    @Test
    @DisplayName("Member search, status filtering, duplicate email 409, and RBAC enforcement")
    void testMemberSearchFiltersValidationAndRbac() throws Exception {
        LocalDate today = LocalDate.now();
        String uniqueSuffix = String.valueOf(System.nanoTime());

        Member active = memberRepository.save(new Member(
                "Zoe Active-" + uniqueSuffix,
                "zoe." + uniqueSuffix + "@test.com",
                "555-7788",
                today.plusDays(20)
        ));
        Member expired = memberRepository.save(new Member(
                "Zack Expired-" + uniqueSuffix,
                "zack." + uniqueSuffix + "@test.com",
                "555-9900",
                today.minusDays(3)
        ));

        // Search by phone and filter by ACTIVE (STAFF only)
        mockMvc.perform(get("/api/members")
                        .param("search", "555-7788")
                        .param("status", MembershipStatus.ACTIVE.name())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(active.getId()))
                .andExpect(jsonPath("$[0].membershipStatus").value("ACTIVE"));

        // Filter by EXPIRED + search by name
        mockMvc.perform(get("/api/members")
                        .param("search", "Zack Expired-" + uniqueSuffix)
                        .param("status", MembershipStatus.EXPIRED.name())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(expired.getId()))
                .andExpect(jsonPath("$[0].membershipStatus").value("EXPIRED"));

        // Duplicate email returns 409 Conflict
        CreateMemberRequest duplicateEmail = new CreateMemberRequest(
                "Duplicate Zoe",
                active.getEmail().toUpperCase(),
                null,
                today.plusMonths(2)
        );
        mockMvc.perform(post("/api/members")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicateEmail)))
                .andExpect(status().isConflict());

        // Past expiry date on create returns 400 Bad Request
        CreateMemberRequest pastExpiry = new CreateMemberRequest(
                "Past Expiry",
                "past." + uniqueSuffix + "@test.com",
                null,
                today.minusDays(1)
        );
        mockMvc.perform(post("/api/members")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(pastExpiry)))
                .andExpect(status().isBadRequest());

        // Update member profile successfully
        UpdateMemberRequest updateReq = new UpdateMemberRequest(
                "Zoe Updated-" + uniqueSuffix,
                active.getEmail(),
                "555-1234",
                today.plusDays(45)
        );
        mockMvc.perform(put("/api/members/{id}", active.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(updateReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Zoe Updated-" + uniqueSuffix))
                .andExpect(jsonPath("$.phone").value("555-1234"));

        // RBAC: INSTRUCTOR cannot access staff-only member endpoints (including GET /api/members/**)
        mockMvc.perform(get("/api/members")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/members/{id}", active.getId())
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/members/expiring-alerts")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/members")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicateEmail)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/members/{id}/dismiss-expiry-alert", active.getId())
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isForbidden());

        // RBAC: INSTRUCTOR can still access sessions and session bookings for their assigned sessions
        mockMvc.perform(get("/api/sessions")
                        .header("Authorization", "Bearer " + instructorToken))
                .andExpect(status().isOk());

        // Unknown API route returns 404 Not Found using ErrorResponse instead of 500
        mockMvc.perform(get("/api/does-not-exist/unknown-route")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.message").value("Requested API endpoint was not found"));
    }

    @Test
    @DisplayName("Recurring session generator creates valid occurrences while skipping skipDates and room/instructor conflicts")
    void testRecurringSessionGenerationSkipsHolidaysAndConflicts() throws Exception {
        // Choose a clean 3-week Monday/Wednesday window far enough in the future to avoid seeded collisions
        LocalDate firstMonday = LocalDate.now().plusWeeks(6).with(TemporalAdjusters.nextOrSame(DayOfWeek.MONDAY));
        LocalDate endDate = firstMonday.plusDays(16); // Covers 3 Mondays and 3 Wednesdays = 6 matching dates

        LocalDate holidayWednesday = firstMonday.plusDays(2);
        LocalDate roomConflictMonday = firstMonday.plusWeeks(1);
        LocalDate instructorConflictWednesday = firstMonday.plusWeeks(1).plusDays(2);

        User otherInstructor = userRepository.findByEmail("marcus.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Marcus Instructor", "marcus.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );

        // Pre-create a room conflict on Week 2 Monday (same room, overlapping time, different instructor)
        classSessionRepository.save(new ClassSession(
                activeClass,
                roomConflictMonday,
                LocalTime.of(9, 30),
                60,
                10,
                "Lotus Studio",
                otherInstructor
        ));

        // Pre-create an instructor conflict on Week 2 Wednesday (different room, overlapping time, same primary instructor)
        classSessionRepository.save(new ClassSession(
                activeClass,
                instructorConflictWednesday,
                LocalTime.of(9, 15),
                45,
                10,
                "Zen Loft",
                primaryInstructor
        ));

        RecurringSessionRequest request = new RecurringSessionRequest(
                activeClass.getId(),
                firstMonday,
                endDate,
                List.of(DayOfWeek.MONDAY, DayOfWeek.WEDNESDAY),
                LocalTime.of(9, 0),
                60,
                14,
                "Lotus Studio",
                primaryInstructor.getId(),
                Set.of(),
                List.of(holidayWednesday)
        );

        MvcResult mvcResult = mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.createdCount").value(3))
                .andExpect(jsonPath("$.skippedCount").value(3))
                .andReturn();

        RecurringSessionResult result = objectMapper.readValue(
                mvcResult.getResponse().getContentAsString(),
                RecurringSessionResult.class
        );

        assertEquals(3, result.createdSessions().size());
        assertEquals(3, result.skippedDates().size());

        assertTrue(result.skippedDates().stream().anyMatch(s ->
                s.date().equals(holidayWednesday) && s.reason().equals("Excluded holiday/closure date")));
        assertTrue(result.skippedDates().stream().anyMatch(s ->
                s.date().equals(roomConflictMonday) && s.reason().contains("Room 'Lotus Studio' has a scheduling conflict")));
        assertTrue(result.skippedDates().stream().anyMatch(s ->
                s.date().equals(instructorConflictWednesday) && s.reason().contains("has a scheduling conflict")));

        List<LocalDate> createdDates = result.createdSessions().stream()
                .map(s -> s.sessionDate())
                .toList();
        assertEquals(
                List.of(firstMonday, firstMonday.plusWeeks(2), firstMonday.plusWeeks(2).plusDays(2)),
                createdDates
        );
    }

    @Test
    @DisplayName("Recurring session generator rejects >84 day range, inverted dates, archived class, and INSTRUCTOR caller")
    void testRecurringSessionValidationAndRbac() throws Exception {
        LocalDate start = LocalDate.now().plusWeeks(10);

        // 85-day range exceeds 12-week (84-day) cap
        RecurringSessionRequest tooLong = new RecurringSessionRequest(
                activeClass.getId(),
                start,
                start.plusDays(85),
                List.of(DayOfWeek.MONDAY),
                LocalTime.of(10, 0),
                60,
                10,
                "Main Room",
                primaryInstructor.getId(),
                Set.of(),
                List.of()
        );
        mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tooLong)))
                .andExpect(status().isBadRequest());

        // endDate < startDate
        RecurringSessionRequest inverted = new RecurringSessionRequest(
                activeClass.getId(),
                start,
                start.minusDays(1),
                List.of(DayOfWeek.MONDAY),
                LocalTime.of(10, 0),
                60,
                10,
                "Main Room",
                primaryInstructor.getId(),
                Set.of(),
                List.of()
        );
        mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(inverted)))
                .andExpect(status().isBadRequest());

        // Archived StudioClass
        RecurringSessionRequest archived = new RecurringSessionRequest(
                archivedClass.getId(),
                start,
                start.plusDays(7),
                List.of(DayOfWeek.MONDAY),
                LocalTime.of(10, 0),
                60,
                10,
                "Main Room",
                primaryInstructor.getId(),
                Set.of(),
                List.of()
        );
        mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(archived)))
                .andExpect(status().isBadRequest());

        // Non-instructor user assigned as instructor
        RecurringSessionRequest invalidRole = new RecurringSessionRequest(
                activeClass.getId(),
                start,
                start.plusDays(7),
                List.of(DayOfWeek.MONDAY),
                LocalTime.of(10, 0),
                60,
                10,
                "Main Room",
                staffUser.getId(),
                Set.of(),
                List.of()
        );
        mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalidRole)))
                .andExpect(status().isBadRequest());

        // RBAC: INSTRUCTOR cannot call POST /api/sessions/recurring
        RecurringSessionRequest validReq = new RecurringSessionRequest(
                activeClass.getId(),
                start,
                start.plusDays(7),
                List.of(DayOfWeek.MONDAY),
                LocalTime.of(10, 0),
                60,
                10,
                "Main Room",
                primaryInstructor.getId(),
                Set.of(),
                List.of()
        );
        mockMvc.perform(post("/api/sessions/recurring")
                        .header("Authorization", "Bearer " + instructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validReq)))
                .andExpect(status().isForbidden());
    }
}
