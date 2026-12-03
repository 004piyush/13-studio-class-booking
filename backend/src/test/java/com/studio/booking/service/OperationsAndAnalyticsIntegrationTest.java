package com.studio.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.studio.booking.dto.booking.AddBookingNoteRequest;
import com.studio.booking.dto.booking.MarkAttendanceRequest;
import com.studio.booking.dto.session.UpdateSessionRequest;
import com.studio.booking.entity.*;
import com.studio.booking.repository.*;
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
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Set;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class OperationsAndAnalyticsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private StudioClassRepository studioClassRepository;

    @Autowired
    private ClassSessionRepository classSessionRepository;

    @Autowired
    private MemberRepository memberRepository;

    @Autowired
    private BookingRepository bookingRepository;

    @Autowired
    private BookingHistoryRepository bookingHistoryRepository;

    private User staffUser;
    private User primaryInstructor;
    private User coInstructorA;
    private User coInstructorB;
    private StudioClass studioClass;
    private String staffToken;
    private String primaryInstructorToken;
    private String coInstructorAToken;
    private String coInstructorBToken;

    @BeforeEach
    void setUp() {
        staffUser = userRepository.findByEmail("staff.alice@studio.com").orElseGet(() ->
                userRepository.save(new User("Staff Alice", "staff.alice@studio.com", "hash", Role.STAFF))
        );
        primaryInstructor = userRepository.findByEmail("sarah.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Sarah Connor", "sarah.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );
        coInstructorA = userRepository.findByEmail("marcus.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Marcus Aurelius", "marcus.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );
        coInstructorB = userRepository.findByEmail("elena.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Elena Rostova", "elena.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );

        studioClass = studioClassRepository.save(new StudioClass(
                "Precision Reformer " + System.nanoTime(),
                "Core apparatus class",
                "Pilates",
                50,
                10
        ));

        staffToken = jwtService.generateToken(staffUser);
        primaryInstructorToken = jwtService.generateToken(primaryInstructor);
        coInstructorAToken = jwtService.generateToken(coInstructorA);
        coInstructorBToken = jwtService.generateToken(coInstructorB);
    }

    @Test
    @DisplayName("PUT /api/sessions/{id} updates fields & replaces co-instructors, enforces capacity and RBAC")
    void testUpdateSessionAndCoInstructors() throws Exception {
        LocalDate targetDate = LocalDate.now().plusDays(15);
        ClassSession session = new ClassSession(
                studioClass,
                targetDate,
                LocalTime.of(9, 0),
                50,
                5,
                "Lab Alpha",
                primaryInstructor
        );
        session.addCoInstructor(coInstructorA);
        session = classSessionRepository.save(session);

        // Add 2 BOOKED reservations
        Member m1 = memberRepository.save(new Member("Edit M1", "edit.m1." + System.nanoTime() + "@test.com", targetDate.plusMonths(1)));
        Member m2 = memberRepository.save(new Member("Edit M2", "edit.m2." + System.nanoTime() + "@test.com", targetDate.plusMonths(1)));
        bookingRepository.save(new Booking(m1, session, BookingStatus.BOOKED));
        bookingRepository.save(new Booking(m2, session, BookingStatus.BOOKED));

        // 1. Lowering capacity below active BOOKED count (2) -> 400 Bad Request
        UpdateSessionRequest tooSmallCapacity = new UpdateSessionRequest(
                targetDate, LocalTime.of(9, 0), 50, 1, "Lab Alpha",
                primaryInstructor.getId(), Set.of(coInstructorA.getId())
        );
        mockMvc.perform(put("/api/sessions/{id}", session.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tooSmallCapacity)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("2 active booked")));

        // 2. Primary instructor duplicated in coInstructorIds -> 400 Bad Request
        UpdateSessionRequest duplicateInstructor = new UpdateSessionRequest(
                targetDate, LocalTime.of(9, 0), 50, 6, "Lab Alpha",
                primaryInstructor.getId(), Set.of(primaryInstructor.getId())
        );
        mockMvc.perform(put("/api/sessions/{id}", session.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(duplicateInstructor)))
                .andExpect(status().isBadRequest());

        // 3. Replace co-instructor A with B and update room/time/capacity -> 200 OK
        UpdateSessionRequest validUpdate = new UpdateSessionRequest(
                targetDate.plusDays(1), LocalTime.of(11, 30), 60, 8, "Lab Beta",
                primaryInstructor.getId(), Set.of(coInstructorB.getId())
        );
        mockMvc.perform(put("/api/sessions/{id}", session.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(validUpdate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.room").value("Lab Beta"))
                .andExpect(jsonPath("$.capacity").value(8))
                .andExpect(jsonPath("$.durationMinutes").value(60))
                .andExpect(jsonPath("$.coInstructors", hasSize(1)))
                .andExpect(jsonPath("$.coInstructors[0].id").value(coInstructorB.getId()));

        // 4. Remove all co-instructors cleanly -> 200 OK with empty coInstructors
        UpdateSessionRequest clearCoInstructors = new UpdateSessionRequest(
                targetDate.plusDays(1), LocalTime.of(11, 30), 60, 8, "Lab Beta",
                primaryInstructor.getId(), Set.of()
        );
        mockMvc.perform(put("/api/sessions/{id}", session.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(clearCoInstructors)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.coInstructors", hasSize(0)));

        // 5. INSTRUCTOR caller -> 403 Forbidden
        mockMvc.perform(put("/api/sessions/{id}", session.getId())
                        .header("Authorization", "Bearer " + primaryInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(clearCoInstructors)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("DELETE /api/sessions/{id} cancels active bookings with audit history, blocks settled attendance with 400")
    void testDeleteSessionRules() throws Exception {
        LocalDate futureDate = LocalDate.now().plusDays(18);
        ClassSession deletableSession = classSessionRepository.save(new ClassSession(
                studioClass, futureDate, LocalTime.of(13, 0), 45, 2, "Room Deletable", primaryInstructor
        ));
        Member m1 = memberRepository.save(new Member("Del M1", "del.m1." + System.nanoTime() + "@test.com", futureDate.plusMonths(1)));
        Member m2 = memberRepository.save(new Member("Del M2", "del.m2." + System.nanoTime() + "@test.com", futureDate.plusMonths(1)));
        Booking booked = bookingRepository.save(new Booking(m1, deletableSession, BookingStatus.BOOKED));
        Booking waitlisted = bookingRepository.save(new Booking(m2, deletableSession, BookingStatus.WAITLISTED, 1));

        // INSTRUCTOR cannot delete -> 403
        mockMvc.perform(delete("/api/sessions/{id}", deletableSession.getId())
                        .header("Authorization", "Bearer " + primaryInstructorToken))
                .andExpect(status().isForbidden());

        // STAFF deletes session -> 204, active bookings cancelled & BookingHistory recorded
        mockMvc.perform(delete("/api/sessions/{id}", deletableSession.getId())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isNoContent());

        assertEquals(BookingStatus.CANCELLED, bookingRepository.findById(booked.getId()).orElseThrow().getStatus());
        Booking updatedWaitlisted = bookingRepository.findById(waitlisted.getId()).orElseThrow();
        assertEquals(BookingStatus.CANCELLED, updatedWaitlisted.getStatus());
        assertNull(updatedWaitlisted.getWaitlistPosition());

        List<BookingHistory> bookedHistories = bookingHistoryRepository.findByBookingIdOrderByCreatedAtAsc(booked.getId());
        assertTrue(bookedHistories.stream().anyMatch(h ->
                h.getOldStatus() == BookingStatus.BOOKED && h.getNewStatus() == BookingStatus.CANCELLED));

        // Deleted session returns 404 on GET /api/sessions/{id}
        mockMvc.perform(get("/api/sessions/{id}", deletableSession.getId())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isNotFound());

        // Settled session (with ATTENDED or NO_SHOW) returns 400 Bad Request
        ClassSession settledSession = classSessionRepository.save(new ClassSession(
                studioClass, LocalDate.now().minusDays(1), LocalTime.of(8, 0), 45, 5, "Room Settled", primaryInstructor
        ));
        bookingRepository.save(new Booking(m1, settledSession, BookingStatus.NO_SHOW));

        mockMvc.perform(delete("/api/sessions/{id}", settledSession.getId())
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("settled attendance")));
    }

    @Test
    @DisplayName("GET /api/sessions/{id}/attendance/export exports escaped CSV for STAFF and assigned instructors, 403 for unassigned")
    void testExportAttendanceCsv() throws Exception {
        LocalDate sessionDate = LocalDate.now().plusDays(14);
        ClassSession session = new ClassSession(
                studioClass, sessionDate, LocalTime.of(10, 15), 50, 2, "CSV Room", primaryInstructor
        );
        session.addCoInstructor(coInstructorA);
        session = classSessionRepository.save(session);

        Member quotedMember = memberRepository.save(new Member("Doe, \"Jane\"", "jane.csv." + System.nanoTime() + "@test.com", sessionDate.plusMonths(2)));
        Member waitlistMember = memberRepository.save(new Member("Waitlist Guest", "wl.csv." + System.nanoTime() + "@test.com", sessionDate.plusMonths(2)));

        bookingRepository.save(new Booking(waitlistMember, session, BookingStatus.WAITLISTED, 1));
        bookingRepository.save(new Booking(quotedMember, session, BookingStatus.BOOKED));

        // Unassigned coInstructorB -> 403 Forbidden
        mockMvc.perform(get("/api/sessions/{id}/attendance/export", session.getId())
                        .header("Authorization", "Bearer " + coInstructorBToken))
                .andExpect(status().isForbidden());

        // Assigned co-instructor A -> 200 OK with CSV headers and properly escaped rows
        MvcResult result = mockMvc.perform(get("/api/sessions/{id}/attendance/export", session.getId())
                        .header("Authorization", "Bearer " + coInstructorAToken))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", containsString("text/csv")))
                .andExpect(header().string("Content-Disposition", containsString("session-" + session.getId() + "-attendance.csv")))
                .andReturn();

        String csv = result.getResponse().getContentAsString();
        String[] lines = csv.trim().split("\\r?\\n");
        assertEquals("Booking ID,Class Title,Session Date,Start Time,Member Name,Member Email,Status,Waitlist Position,Updated At", lines[0]);
        assertEquals(3, lines.length);
        // BOOKED comes before WAITLISTED
        assertTrue(lines[1].contains("\"Doe, \"\"Jane\"\"\""));
        assertTrue(lines[1].contains(",BOOKED,"));
        assertTrue(lines[2].contains("Waitlist Guest"));
        assertTrue(lines[2].contains(",WAITLISTED,1,"));
    }

    @Test
    @DisplayName("GET /api/bookings filters/paginates in SQL and POST /api/bookings/{id}/notes appends note without changing status")
    void testGlobalBookingsListAndStaffNotes() throws Exception {
        LocalDate futureDate = LocalDate.now().plusDays(16);
        ClassSession session = classSessionRepository.save(new ClassSession(
                studioClass, futureDate, LocalTime.of(15, 0), 50, 10, "Notes Room", primaryInstructor
        ));
        String uniqueToken = "UniqueNote" + System.nanoTime();
        Member member = memberRepository.save(new Member(uniqueToken + " Member", uniqueToken.toLowerCase() + "@test.com", futureDate.plusMonths(1)));
        Booking booking = bookingRepository.save(new Booking(member, session, BookingStatus.BOOKED));

        // INSTRUCTOR cannot list global bookings -> 403
        mockMvc.perform(get("/api/bookings")
                        .header("Authorization", "Bearer " + primaryInstructorToken))
                .andExpect(status().isForbidden());

        // STAFF searches by member name, status, classId -> 200 Page DTO
        mockMvc.perform(get("/api/bookings")
                        .param("search", uniqueToken)
                        .param("status", "BOOKED")
                        .param("classId", String.valueOf(studioClass.getId()))
                        .param("sort", "memberName,asc")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].bookingId").value(booking.getId()))
                .andExpect(jsonPath("$.content[0].memberName").value(uniqueToken + " Member"))
                .andExpect(jsonPath("$.content[0].classTitle").value(studioClass.getTitle()))
                .andExpect(jsonPath("$.content[0].status").value("BOOKED"));

        // INSTRUCTOR cannot post staff note -> 403
        mockMvc.perform(post("/api/bookings/{id}/notes", booking.getId())
                        .header("Authorization", "Bearer " + primaryInstructorToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddBookingNoteRequest("Instructor note"))))
                .andExpect(status().isForbidden());

        // STAFF adds note -> 201 Created, status remains BOOKED
        mockMvc.perform(post("/api/bookings/{id}/notes", booking.getId())
                        .header("Authorization", "Bearer " + staffToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new AddBookingNoteRequest("Requested reformer #2 near window"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.oldStatus").value("BOOKED"))
                .andExpect(jsonPath("$.newStatus").value("BOOKED"))
                .andExpect(jsonPath("$.note").value("Requested reformer #2 near window"))
                .andExpect(jsonPath("$.changedByName").value(staffUser.getName()));

        assertEquals(BookingStatus.BOOKED, bookingRepository.findById(booking.getId()).orElseThrow().getStatus());
    }

    @Test
    @DisplayName("GET /api/dashboard/summary returns headline KPIs, status/class breakdowns, 8 weekly buckets, and blocks INSTRUCTOR")
    void testDashboardSummaryEndpoint() throws Exception {
        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + primaryInstructorToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.headline.activeMembersCount", greaterThanOrEqualTo(0)))
                .andExpect(jsonPath("$.headline.sessionsThisWeekCount", greaterThanOrEqualTo(0)))
                .andExpect(jsonPath("$.headline.overallAttendanceRate", greaterThanOrEqualTo(0.0)))
                .andExpect(jsonPath("$.headline.activeWaitlistedCount", greaterThanOrEqualTo(0)))
                .andExpect(jsonPath("$.byStatus", hasSize(5)))
                .andExpect(jsonPath("$.byClass", notNullValue()))
                .andExpect(jsonPath("$.weeklyAttendance", hasSize(8)));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    @DisplayName("PATCH /api/bookings/{id}/attendance honors X-Timezone header so local sessions started 2 mins ago can be settled even on a UTC server")
    void testAttendanceSettlementHonorsClientTimezoneHeader() throws Exception {
        User staff = userRepository.findByEmail("staff.alice@studio.com").orElseThrow();
        User instructor = userRepository.findByEmail("sarah.instructor@studio.com").orElseThrow();
        String token = jwtService.generateToken(staff);
        StudioClass sc = studioClassRepository.save(new StudioClass(
                "TZ Cycle " + System.nanoTime(),
                "Indoor cycling",
                "Cycling",
                45,
                10
        ));

        LocalDateTime istTwoMinsAgo = LocalDateTime.now(ZoneId.of("Asia/Kolkata")).minusMinutes(2);
        ClassSession session = classSessionRepository.save(new ClassSession(
                sc,
                istTwoMinsAgo.toLocalDate(),
                istTwoMinsAgo.toLocalTime().withSecond(0).withNano(0),
                45,
                10,
                "Cycling Dome",
                instructor
        ));
        Member member = memberRepository.save(new Member(
                "TZ Member",
                "tz.member." + System.nanoTime() + "@test.com",
                istTwoMinsAgo.toLocalDate().plusMonths(3)
        ));
        Booking booking = bookingRepository.save(new Booking(member, session, BookingStatus.BOOKED));

        MarkAttendanceRequest attendReq = new MarkAttendanceRequest(BookingStatus.ATTENDED, "Checked in");

        // In UTC, IST now - 2m is still ~5.5h in the future -> 400 Bad Request
        mockMvc.perform(patch("/api/bookings/{id}/attendance", booking.getId())
                        .header("Authorization", "Bearer " + token)
                        .header("X-Timezone", "UTC")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attendReq)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("Cannot mark attendance before")));

        // With X-Timezone: Asia/Kolkata, session already started 2 mins ago -> 200 OK
        mockMvc.perform(patch("/api/bookings/{id}/attendance", booking.getId())
                        .header("Authorization", "Bearer " + token)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(attendReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ATTENDED"));
    }

    @Test
    @Transactional(propagation = Propagation.NOT_SUPPORTED)
    @DisplayName("Bookings remain open for 10m grace window, close after 10m or when attendance is done, and NO_SHOW can transition to ATTENDED")
    void testBookingGraceWindowClosureAndAttendanceCorrection() throws Exception {
        User staff = userRepository.findByEmail("staff.alice@studio.com").orElseThrow();
        User instructor = userRepository.findByEmail("sarah.instructor@studio.com").orElseThrow();
        String staffJwt = jwtService.generateToken(staff);
        String instructorJwt = jwtService.generateToken(instructor);

        StudioClass sc = studioClassRepository.save(new StudioClass(
                "Grace Spin " + System.nanoTime(),
                "Spin",
                "Cycling",
                45,
                5
        ));

        ZoneId ist = ZoneId.of("Asia/Kolkata");
        LocalDateTime fiveMinsAgo = LocalDateTime.now(ist).minusMinutes(5);
        LocalDateTime elevenMinsAgo = LocalDateTime.now(ist).minusMinutes(11);

        // 1. Session started 5 mins ago (within 10m grace window) with no settled attendance -> booking succeeds
        ClassSession graceSession = classSessionRepository.save(new ClassSession(
                sc, fiveMinsAgo.toLocalDate(), fiveMinsAgo.toLocalTime().withSecond(0).withNano(0),
                45, 5, "Spin Room 1", instructor
        ));
        Member m1 = memberRepository.save(new Member(
                "Grace M1", "grace.m1." + System.nanoTime() + "@test.com", fiveMinsAgo.toLocalDate().plusMonths(2)
        ));
        Member m2 = memberRepository.save(new Member(
                "Grace M2", "grace.m2." + System.nanoTime() + "@test.com", fiveMinsAgo.toLocalDate().plusMonths(2)
        ));

        MvcResult createdBookingRes = mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + staffJwt)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + graceSession.getId() + ",\"memberId\":" + m1.getId() + "}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("BOOKED"))
                .andReturn();
        Long bookingId = objectMapper.readTree(createdBookingRes.getResponse().getContentAsString()).get("id").asLong();

        // 2. Mark m1 as NO_SHOW, so bookedCount==0 and settledCount==1 (attendance is done) -> new booking is rejected
        mockMvc.perform(patch("/api/bookings/{id}/attendance", bookingId)
                        .header("Authorization", "Bearer " + instructorJwt)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new MarkAttendanceRequest(BookingStatus.NO_SHOW, "Not here yet"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("NO_SHOW"));

        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + staffJwt)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + graceSession.getId() + ",\"memberId\":" + m2.getId() + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("attendance for this session has already been completed")));

        // 3. Late arrival: instructor updates NO_SHOW -> ATTENDED and history records NO_SHOW -> ATTENDED
        mockMvc.perform(patch("/api/bookings/{id}/attendance", bookingId)
                        .header("Authorization", "Bearer " + instructorJwt)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new MarkAttendanceRequest(BookingStatus.ATTENDED, "Arrived 8 mins late"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ATTENDED"));

        List<BookingHistory> history = bookingHistoryRepository.findByBookingIdOrderByCreatedAtAsc(bookingId);
        assertTrue(history.stream().anyMatch(h ->
                h.getOldStatus() == BookingStatus.NO_SHOW && h.getNewStatus() == BookingStatus.ATTENDED));

        // 4. Session started 11 mins ago (past 10m grace window) -> booking rejected with 400
        ClassSession expiredGraceSession = classSessionRepository.save(new ClassSession(
                sc, elevenMinsAgo.toLocalDate(), elevenMinsAgo.toLocalTime().withSecond(0).withNano(0),
                45, 5, "Spin Room 2", instructor
        ));
        mockMvc.perform(post("/api/bookings")
                        .header("Authorization", "Bearer " + staffJwt)
                        .header("X-Timezone", "Asia/Kolkata")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":" + expiredGraceSession.getId() + ",\"memberId\":" + m2.getId() + "}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("10 minutes after session start")));
    }
}
