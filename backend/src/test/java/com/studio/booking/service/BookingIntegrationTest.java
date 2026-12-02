package com.studio.booking.service;

import com.studio.booking.dto.booking.BookingHistoryResponse;
import com.studio.booking.dto.booking.BookingResponse;
import com.studio.booking.dto.booking.CancelBookingRequest;
import com.studio.booking.dto.booking.CreateBookingRequest;
import com.studio.booking.dto.booking.MarkAttendanceRequest;
import com.studio.booking.entity.*;
import com.studio.booking.repository.*;
import com.studio.booking.security.CustomUserDetails;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
public class BookingIntegrationTest {

    @Autowired
    private BookingService bookingService;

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
    private User otherInstructor;
    private StudioClass studioClass;
    private CustomUserDetails staffDetails;
    private CustomUserDetails otherInstructorDetails;
    private CustomUserDetails primaryInstructorDetails;

    @BeforeEach
    void setupTestData() {
        // Look up seeded users or create if missing
        staffUser = userRepository.findByEmail("staff.alice@studio.com").orElseGet(() ->
                userRepository.save(new User("Staff Alice", "staff.alice@studio.com", "hash", Role.STAFF))
        );
        primaryInstructor = userRepository.findByEmail("sarah.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Sarah Instructor", "sarah.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );
        otherInstructor = userRepository.findByEmail("marcus.instructor@studio.com").orElseGet(() ->
                userRepository.save(new User("Marcus Instructor", "marcus.instructor@studio.com", "hash", Role.INSTRUCTOR))
        );

        studioClass = studioClassRepository.findAll().stream().findFirst().orElseGet(() ->
                studioClassRepository.save(new StudioClass("Test Class", "Description", "Yoga", 60, 10))
        );

        staffDetails = new CustomUserDetails(staffUser);
        otherInstructorDetails = new CustomUserDetails(otherInstructor);
        primaryInstructorDetails = new CustomUserDetails(primaryInstructor);
    }

    private Member createTestMember(String name, String email, LocalDate expiryDate) {
        return memberRepository.save(new Member(name, email, expiryDate));
    }

    private ClassSession createTestSession(int capacity, LocalDate sessionDate, LocalTime startTime) {
        ClassSession session = new ClassSession(studioClass, sessionDate, startTime, 60, capacity, "Studio Test Room", primaryInstructor);
        return classSessionRepository.save(session);
    }

    @Test
    @DisplayName("Capacity-to-waitlist overflow: bookings beyond capacity automatically transition to WAITLISTED with sequential positions")
    void testCapacityToWaitlistOverflow() {
        LocalDate futureDate = LocalDate.now().plusDays(10);
        ClassSession session = createTestSession(2, futureDate, LocalTime.of(10, 0));

        Member m1 = createTestMember("Overflow M1", "m1.overflow@test.com", futureDate.plusMonths(1));
        Member m2 = createTestMember("Overflow M2", "m2.overflow@test.com", futureDate.plusMonths(1));
        Member m3 = createTestMember("Overflow M3", "m3.overflow@test.com", futureDate.plusMonths(1));
        Member m4 = createTestMember("Overflow M4", "m4.overflow@test.com", futureDate.plusMonths(1));

        BookingResponse b1 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m1.getId(), "First spot"), staffDetails);
        BookingResponse b2 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m2.getId(), "Second spot"), staffDetails);
        BookingResponse b3 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m3.getId(), "Third spot"), staffDetails);
        BookingResponse b4 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m4.getId(), "Fourth spot"), staffDetails);

        assertEquals(BookingStatus.BOOKED, b1.status());
        assertNull(b1.waitlistPosition());

        assertEquals(BookingStatus.BOOKED, b2.status());
        assertNull(b2.waitlistPosition());

        assertEquals(BookingStatus.WAITLISTED, b3.status());
        assertEquals(1, b3.waitlistPosition());

        assertEquals(BookingStatus.WAITLISTED, b4.status());
        assertEquals(2, b4.waitlistPosition());
    }

    @Test
    @DisplayName("Cancellation with automatic FIFO waitlist promotion: cancelling BOOKED spot promotes #1 to BOOKED and re-indexes remaining")
    void testCancellationAutomaticWaitlistPromotion() {
        LocalDate futureDate = LocalDate.now().plusDays(12);
        ClassSession session = createTestSession(1, futureDate, LocalTime.of(14, 0));

        Member m1 = createTestMember("Cancel M1", "m1.cancel@test.com", futureDate.plusMonths(2));
        Member m2 = createTestMember("Waitlist M2", "m2.waitlist@test.com", futureDate.plusMonths(2));
        Member m3 = createTestMember("Waitlist M3", "m3.waitlist@test.com", futureDate.plusMonths(2));

        BookingResponse b1 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m1.getId(), "Spot 1"), staffDetails);
        BookingResponse b2 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m2.getId(), "Waitlist 1"), staffDetails);
        BookingResponse b3 = bookingService.createBooking(new CreateBookingRequest(session.getId(), m3.getId(), "Waitlist 2"), staffDetails);

        assertEquals(BookingStatus.BOOKED, b1.status());
        assertEquals(BookingStatus.WAITLISTED, b2.status());
        assertEquals(1, b2.waitlistPosition());
        assertEquals(BookingStatus.WAITLISTED, b3.status());
        assertEquals(2, b3.waitlistPosition());

        // Cancel booking 1
        BookingResponse cancelResponse = bookingService.cancelBooking(b1.id(), new CancelBookingRequest("Member cancelled"), staffDetails);
        assertEquals(BookingStatus.CANCELLED, cancelResponse.status());
        assertNull(cancelResponse.waitlistPosition());

        // Verify b2 was automatically promoted to BOOKED
        Booking updatedB2 = bookingRepository.findById(b2.id()).orElseThrow();
        assertEquals(BookingStatus.BOOKED, updatedB2.getStatus());
        assertNull(updatedB2.getWaitlistPosition());

        // Verify b3 was re-indexed to position 1
        Booking updatedB3 = bookingRepository.findById(b3.id()).orElseThrow();
        assertEquals(BookingStatus.WAITLISTED, updatedB3.getStatus());
        assertEquals(1, updatedB3.getWaitlistPosition());

        // Verify audit histories
        List<BookingHistoryResponse> h1 = bookingService.getBookingHistory(b1.id(), staffDetails);
        assertTrue(h1.stream().anyMatch(h -> h.newStatus() == BookingStatus.CANCELLED));

        List<BookingHistoryResponse> h2 = bookingService.getBookingHistory(b2.id(), staffDetails);
        assertTrue(h2.stream().anyMatch(h -> h.oldStatus() == BookingStatus.WAITLISTED && h.newStatus() == BookingStatus.BOOKED));
    }

    @Test
    @DisplayName("Instructor ownership: unassigned instructor gets 403 Forbidden when marking attendance")
    void testInstructorOwnershipEnforcement() {
        // Past session so settlement window is open
        LocalDate pastDate = LocalDate.now().minusDays(1);
        ClassSession session = createTestSession(5, pastDate, LocalTime.of(8, 0));

        Member member = createTestMember("Attendance Member", "member.attend@test.com", LocalDate.now().plusMonths(6));
        Booking booking = bookingRepository.save(new Booking(member, session, BookingStatus.BOOKED));

        // Other instructor (Marcus) is NOT assigned to session -> 403 Forbidden
        assertThrows(AccessDeniedException.class, () ->
                bookingService.markAttendance(
                        booking.getId(),
                        new MarkAttendanceRequest(BookingStatus.ATTENDED, "Check-in attempt"),
                        otherInstructorDetails
                )
        );

        // Primary instructor (Sarah) IS assigned -> Success
        BookingResponse attendanceResponse = bookingService.markAttendance(
                booking.getId(),
                new MarkAttendanceRequest(BookingStatus.ATTENDED, "Instructor check-in"),
                primaryInstructorDetails
        );

        assertEquals(BookingStatus.ATTENDED, attendanceResponse.status());
    }

    @Test
    @DisplayName("Settlement window check: marking attendance before scheduled session time is rejected")
    void testSettlementWindowGuards() {
        LocalDate futureDate = LocalDate.now().plusDays(5);
        ClassSession session = createTestSession(5, futureDate, LocalTime.of(16, 0));

        Member member = createTestMember("Future Member", "member.future@test.com", LocalDate.now().plusMonths(6));
        Booking booking = bookingRepository.save(new Booking(member, session, BookingStatus.BOOKED));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                bookingService.markAttendance(
                        booking.getId(),
                        new MarkAttendanceRequest(BookingStatus.ATTENDED, "Early check-in"),
                        staffDetails
                )
        );

        assertEquals(400, ex.getStatusCode().value());
        assertTrue(ex.getReason().contains("Cannot mark attendance before the session's scheduled start time"));
    }

    @Test
    @DisplayName("Expired membership rejection: booking with expired membership throws 400 Bad Request")
    void testExpiredMembershipRejection() {
        LocalDate futureDate = LocalDate.now().plusDays(5);
        ClassSession session = createTestSession(5, futureDate, LocalTime.of(10, 0));

        Member expiredMember = createTestMember("Expired Member", "member.expired@test.com", futureDate.minusDays(1));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                bookingService.createBooking(
                        new CreateBookingRequest(session.getId(), expiredMember.getId(), "Booking for expired member"),
                        staffDetails
                )
        );

        assertEquals(400, ex.getStatusCode().value());
        assertTrue(ex.getReason().contains("Member membership has expired or expires before the session date"));
    }

    @Test
    @DisplayName("Seeded expired members (Frank Castle & Grace Hopper) have past expiry dates and are rejected on booking")
    void testSeededExpiredMembersRejectedOnBooking() {
        Member frank = memberRepository.findByEmail("frank.castle@example.com")
                .orElseThrow(() -> new AssertionError("Expected DataSeeder to seed Frank Castle"));
        Member grace = memberRepository.findByEmail("grace.hopper@example.com")
                .orElseThrow(() -> new AssertionError("Expected DataSeeder to seed Grace Hopper"));

        LocalDate today = LocalDate.now();
        assertTrue(frank.getMembershipExpiryDate().isBefore(today), "Frank Castle should have a past expiryDate");
        assertTrue(grace.getMembershipExpiryDate().isBefore(today), "Grace Hopper should have a past expiryDate");

        ClassSession session = createTestSession(5, today.plusDays(3), LocalTime.of(10, 0));

        for (Member expiredSeed : List.of(frank, grace)) {
            ResponseStatusException ex = assertThrows(ResponseStatusException.class, () ->
                    bookingService.createBooking(
                            new CreateBookingRequest(session.getId(), expiredSeed.getId(), "Attempt booking for expired seed"),
                            staffDetails
                    )
            );
            assertEquals(400, ex.getStatusCode().value());
            assertNotNull(ex.getReason());
            assertTrue(ex.getReason().toLowerCase().contains("expired"));
        }
    }

    @Test
    @DisplayName("Concurrency safety: concurrent requests for the final seat never exceed session capacity")
    void testConcurrentBookingRequestsNeverExceedCapacity() throws InterruptedException {
        int capacity = 1;
        int threadCount = 6;
        LocalDate futureDate = LocalDate.now().plusDays(20);
        ClassSession session = createTestSession(capacity, futureDate, LocalTime.of(11, 0));

        List<Member> members = new ArrayList<>();
        for (int i = 0; i < threadCount; i++) {
            members.add(createTestMember("Concurrent Member " + i, "concurrent." + i + "@test.com", futureDate.plusMonths(3)));
        }

        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyLatch = new CountDownLatch(threadCount);
        CountDownLatch startLatch = new CountDownLatch(1);
        CountDownLatch doneLatch = new CountDownLatch(threadCount);

        AtomicInteger successCount = new AtomicInteger(0);
        ConcurrentLinkedQueue<BookingResponse> responses = new ConcurrentLinkedQueue<>();
        List<Throwable> exceptions = new CopyOnWriteArrayList<>();

        for (int i = 0; i < threadCount; i++) {
            final Member member = members.get(i);
            executor.submit(() -> {
                readyLatch.countDown();
                try {
                    startLatch.await();
                    BookingResponse resp = bookingService.createBooking(
                            new CreateBookingRequest(session.getId(), member.getId(), "Concurrent contention"),
                            staffDetails
                    );
                    responses.add(resp);
                    successCount.incrementAndGet();
                } catch (Throwable e) {
                    exceptions.add(e);
                } finally {
                    doneLatch.countDown();
                }
            });
        }

        readyLatch.await(5, TimeUnit.SECONDS);
        startLatch.countDown(); // fire all requests simultaneously
        doneLatch.await(15, TimeUnit.SECONDS);
        executor.shutdown();

        // Exactly threadCount responses
        assertTrue(exceptions.isEmpty(), "No thread should fail: " + exceptions);
        assertEquals(threadCount, successCount.get());

        // Count how many are BOOKED vs WAITLISTED
        long bookedCount = responses.stream().filter(r -> r.status() == BookingStatus.BOOKED).count();
        long waitlistedCount = responses.stream().filter(r -> r.status() == BookingStatus.WAITLISTED).count();

        assertEquals(capacity, bookedCount, "Exactly capacity spots should be BOOKED");
        assertEquals(threadCount - capacity, waitlistedCount, "Remaining should be WAITLISTED");

        // Verify sequential waitlist positions: 1, 2, ..., (threadCount - capacity)
        List<Integer> waitlistPositions = responses.stream()
                .filter(r -> r.status() == BookingStatus.WAITLISTED)
                .map(BookingResponse::waitlistPosition)
                .sorted()
                .toList();

        for (int i = 0; i < waitlistPositions.size(); i++) {
            assertEquals(i + 1, waitlistPositions.get(i), "Waitlist positions must be 1-based sequential");
        }
    }
}
