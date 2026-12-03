package com.studio.booking.config;

import com.studio.booking.entity.*;
import com.studio.booking.repository.*;
import com.studio.booking.service.StudioClockService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String SHARED_PASSWORD = "Password123!";

    private final UserRepository userRepository;
    private final StudioClassRepository studioClassRepository;
    private final ClassSessionRepository classSessionRepository;
    private final MemberRepository memberRepository;
    private final BookingRepository bookingRepository;
    private final BookingHistoryRepository bookingHistoryRepository;
    private final PasswordEncoder passwordEncoder;
    private final StudioClockService studioClockService;

    public DataSeeder(
            UserRepository userRepository,
            StudioClassRepository studioClassRepository,
            ClassSessionRepository classSessionRepository,
            MemberRepository memberRepository,
            BookingRepository bookingRepository,
            BookingHistoryRepository bookingHistoryRepository,
            PasswordEncoder passwordEncoder,
            StudioClockService studioClockService
    ) {
        this.userRepository = userRepository;
        this.studioClassRepository = studioClassRepository;
        this.classSessionRepository = classSessionRepository;
        this.memberRepository = memberRepository;
        this.bookingRepository = bookingRepository;
        this.bookingHistoryRepository = bookingHistoryRepository;
        this.passwordEncoder = passwordEncoder;
        this.studioClockService = studioClockService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            log.info("Database already seeded (user count: {}). Skipping startup data seeding.", userRepository.count());
            return;
        }

        log.info("Database is empty. Initializing comprehensive demo dataset...");

        // 1. Seed Users (2 STAFF, 3 INSTRUCTOR)
        String encodedPassword = passwordEncoder.encode(SHARED_PASSWORD);

        User staffAlice = userRepository.save(new User(
                "Alice Jenkins",
                "staff.alice@studio.com",
                encodedPassword,
                Role.STAFF
        ));

        User staffBob = userRepository.save(new User(
                "Bob Miller",
                "staff.bob@studio.com",
                encodedPassword,
                Role.STAFF
        ));

        User instructorSarah = userRepository.save(new User(
                "Sarah Connor",
                "sarah.instructor@studio.com",
                encodedPassword,
                Role.INSTRUCTOR
        ));

        User instructorMarcus = userRepository.save(new User(
                "Marcus Aurelius",
                "marcus.instructor@studio.com",
                encodedPassword,
                Role.INSTRUCTOR
        ));

        User instructorElena = userRepository.save(new User(
                "Elena Rostova",
                "elena.instructor@studio.com",
                encodedPassword,
                Role.INSTRUCTOR
        ));

        // 2. Seed Studio Classes (5 total, 1 archived)
        StudioClass vinyasa = studioClassRepository.save(new StudioClass(
                "Vinyasa Flow Yoga",
                "Dynamic, breath-synchronized sequence designed to build heat, balance, and flexibility.",
                "Yoga",
                60,
                15
        ));

        StudioClass pilates = studioClassRepository.save(new StudioClass(
                "Power Pilates Reformer",
                "Intense core conditioning and whole-body sculpting utilizing balanced spring resistance.",
                "Pilates",
                50,
                3 // Intentionally small capacity to easily demonstrate full-capacity & waitlist behavior
        ));

        StudioClass hiit = studioClassRepository.save(new StudioClass(
                "HIIT Circuit Blaze",
                "High-intensity functional intervals alternating between cardio sprints and strength drills.",
                "HIIT",
                45,
                20
        ));

        StudioClass cycling = studioClassRepository.save(new StudioClass(
                "Rhythm Spin Symphony",
                "High-energy indoor cycling choreographed to motivating basslines and climbs.",
                "Cycling",
                45,
                18
        ));

        StudioClass soundBath = new StudioClass(
                "Restorative Sound Bath",
                "Deep meditative relaxation and ambient crystal bowl vibrations for active recovery.",
                "Meditation",
                60,
                12
        );
        soundBath.setArchived(true); // Archived class to test archive visibility rules
        studioClassRepository.save(soundBath);

        // 3. Seed Members (10 total: active, expired, expiring soon, dismissed alert)
        LocalDate today = studioClockService.today();

        Member memberDavid = memberRepository.save(new Member("David Chen", "david.chen@example.com", today.plusMonths(6)));
        Member memberEmma = memberRepository.save(new Member("Emma Watson", "emma.watson@example.com", today.plusMonths(12)));
        Member memberKevin = memberRepository.save(new Member("Kevin Flynn", "kevin.flynn@example.com", today.plusMonths(3)));
        Member memberLaura = memberRepository.save(new Member("Laura Croft", "laura.croft@example.com", today.plusMonths(9)));
        Member memberMichael = memberRepository.save(new Member("Michael Scott", "michael.scott@example.com", today.plusDays(30)));

        // Expired members (to test booking rejection invariant)
        Member memberFrankExpired = memberRepository.save(new Member("Frank Castle", "frank.castle@example.com", today.minusDays(15)));
        Member memberGraceExpired = memberRepository.save(new Member("Grace Hopper", "grace.hopper@example.com", today.minusDays(2)));

        // Expiring in 3 to 5 days (triggers 7-day warning banner in Today's Ops)
        Member memberHannahExpiring = memberRepository.save(new Member("Hannah Abbott", "hannah.abbott@example.com", today.plusDays(3)));
        Member memberIanExpiring = memberRepository.save(new Member("Ian Malcolm", "ian.malcolm@example.com", today.plusDays(5)));

        // Expiring in 4 days with active dismissal (to test smart alert dismissal suppression)
        Member memberJuliaDismissed = new Member("Julia Roberts", "julia.roberts@example.com", today.plusDays(4));
        memberJuliaDismissed.setDismissedForExpiryDate(today.plusDays(4));
        memberRepository.save(memberJuliaDismissed);

        // 4. Seed Class Sessions (10 sessions spanning today and next 7 days)
        // Session 1: Completed earlier today (enables ATTENDED and NO_SHOW settlement demonstration)
        ClassSession sessionPastToday = new ClassSession(
                vinyasa,
                today,
                LocalTime.of(7, 0),
                60,
                15,
                "Studio A - Lotus Room",
                instructorSarah
        );
        sessionPastToday = classSessionRepository.save(sessionPastToday);

        // Session 2: Today afternoon, Power Pilates with Co-Instructor and FULL capacity (3/3 booked + 2 waitlisted)
        ClassSession sessionPilatesToday = new ClassSession(
                pilates,
                today,
                LocalTime.of(14, 0),
                50,
                3,
                "Reformer Lab 1",
                instructorMarcus
        );
        sessionPilatesToday.addCoInstructor(instructorSarah);
        sessionPilatesToday = classSessionRepository.save(sessionPilatesToday);

        // Session 3: Today evening HIIT session with a CANCELLED booking
        ClassSession sessionHiitToday = new ClassSession(
                hiit,
                today,
                LocalTime.of(18, 0),
                45,
                20,
                "Main Arena",
                instructorElena
        );
        sessionHiitToday = classSessionRepository.save(sessionHiitToday);

        // Session 4: Tomorrow morning Cycling
        ClassSession sessionCyclingTomorrow = new ClassSession(
                cycling,
                today.plusDays(1),
                LocalTime.of(8, 0),
                45,
                18,
                "Cycling Dome",
                instructorSarah
        );
        sessionCyclingTomorrow = classSessionRepository.save(sessionCyclingTomorrow);

        // Session 5: Tomorrow evening Vinyasa Flow
        ClassSession sessionVinyasaTomorrow = new ClassSession(
                vinyasa,
                today.plusDays(1),
                LocalTime.of(17, 30),
                60,
                15,
                "Studio A - Lotus Room",
                instructorMarcus
        );
        sessionVinyasaTomorrow = classSessionRepository.save(sessionVinyasaTomorrow);

        // Session 6: Day 2 - Pilates with Co-Instructor Elena
        ClassSession sessionPilatesDay2 = new ClassSession(
                pilates,
                today.plusDays(2),
                LocalTime.of(9, 0),
                50,
                3,
                "Reformer Lab 1",
                instructorMarcus
        );
        sessionPilatesDay2.addCoInstructor(instructorElena);
        sessionPilatesDay2 = classSessionRepository.save(sessionPilatesDay2);

        // Session 7: Day 3 - HIIT Circuit
        ClassSession sessionHiitDay3 = new ClassSession(
                hiit,
                today.plusDays(3),
                LocalTime.of(10, 0),
                45,
                20,
                "Main Arena",
                instructorElena
        );
        sessionHiitDay3 = classSessionRepository.save(sessionHiitDay3);

        // Session 8: Day 4 - Rhythm Spin
        ClassSession sessionCyclingDay4 = new ClassSession(
                cycling,
                today.plusDays(4),
                LocalTime.of(8, 30),
                45,
                18,
                "Cycling Dome",
                instructorSarah
        );
        sessionCyclingDay4 = classSessionRepository.save(sessionCyclingDay4);

        // Session 9: Day 5 - Midday Yoga
        ClassSession sessionYogaDay5 = new ClassSession(
                vinyasa,
                today.plusDays(5),
                LocalTime.of(12, 0),
                60,
                15,
                "Studio A - Lotus Room",
                instructorSarah
        );
        sessionYogaDay5 = classSessionRepository.save(sessionYogaDay5);

        // Session 10: Day 7 - Evening Pilates
        ClassSession sessionPilatesDay7 = new ClassSession(
                pilates,
                today.plusDays(7),
                LocalTime.of(18, 0),
                50,
                3,
                "Reformer Lab 1",
                instructorMarcus
        );
        sessionPilatesDay7 = classSessionRepository.save(sessionPilatesDay7);

        // 5. Seed Bookings and Append-Only BookingHistory entries
        // A. Past session: 2 ATTENDED, 1 NO_SHOW
        Booking bookingAttended1 = createBookingWithAudit(
                memberDavid,
                sessionPastToday,
                BookingStatus.ATTENDED,
                staffAlice,
                "Initial booking created by staff",
                instructorSarah,
                "Attended session; checked in by primary instructor"
        );

        Booking bookingNoShow = createBookingWithAudit(
                memberEmma,
                sessionPastToday,
                BookingStatus.NO_SHOW,
                staffAlice,
                "Initial booking created by staff",
                instructorSarah,
                "Marked as no-show after grace period passed"
        );

        Booking bookingAttended2 = createBookingWithAudit(
                memberKevin,
                sessionPastToday,
                BookingStatus.ATTENDED,
                staffBob,
                "Initial booking created by staff",
                instructorSarah,
                "Attended session; checked in by primary instructor"
        );

        // B. Today Pilates: 3 BOOKED (Full Capacity) + 2 WAITLISTED
        Booking bookingPilates1 = createInitialBookingWithAudit(
                memberDavid,
                sessionPilatesToday,
                BookingStatus.BOOKED,
                staffAlice,
                "Booked spot 1/3"
        );

        Booking bookingPilates2 = createInitialBookingWithAudit(
                memberEmma,
                sessionPilatesToday,
                BookingStatus.BOOKED,
                staffAlice,
                "Booked spot 2/3"
        );

        Booking bookingPilates3 = createInitialBookingWithAudit(
                memberKevin,
                sessionPilatesToday,
                BookingStatus.BOOKED,
                staffBob,
                "Booked spot 3/3 (session now at full capacity)"
        );

        Booking bookingWaitlist1 = createInitialBookingWithAudit(
                memberLaura,
                sessionPilatesToday,
                BookingStatus.WAITLISTED,
                staffAlice,
                "Capacity reached; placed at waitlist position 1"
        );
        bookingWaitlist1.setWaitlistPosition(1);
        bookingRepository.save(bookingWaitlist1);

        Booking bookingWaitlist2 = createInitialBookingWithAudit(
                memberMichael,
                sessionPilatesToday,
                BookingStatus.WAITLISTED,
                staffBob,
                "Capacity reached; placed at waitlist position 2"
        );
        bookingWaitlist2.setWaitlistPosition(2);
        bookingRepository.save(bookingWaitlist2);

        // C. Today HIIT: 2 BOOKED + 1 CANCELLED
        Booking bookingHiit1 = createInitialBookingWithAudit(
                memberDavid,
                sessionHiitToday,
                BookingStatus.BOOKED,
                staffAlice,
                "Regular session booking"
        );

        Booking bookingHiit2 = createInitialBookingWithAudit(
                memberLaura,
                sessionHiitToday,
                BookingStatus.BOOKED,
                staffAlice,
                "Regular session booking"
        );

        Booking bookingCancelled = createBookingWithAudit(
                memberHannahExpiring,
                sessionHiitToday,
                BookingStatus.CANCELLED,
                staffAlice,
                "Initial booking created by staff",
                staffBob,
                "Cancelled by member due to schedule conflict"
        );

        // D. Tomorrow & future sessions
        createInitialBookingWithAudit(memberMichael, sessionCyclingTomorrow, BookingStatus.BOOKED, staffAlice, "Booked morning spin");
        createInitialBookingWithAudit(memberKevin, sessionCyclingTomorrow, BookingStatus.BOOKED, staffBob, "Booked morning spin");
        createInitialBookingWithAudit(memberEmma, sessionVinyasaTomorrow, BookingStatus.BOOKED, staffAlice, "Booked evening yoga");
        createInitialBookingWithAudit(memberLaura, sessionVinyasaTomorrow, BookingStatus.BOOKED, staffBob, "Booked evening yoga");

        logDemoCredentialsSummary();
    }

    private Booking createInitialBookingWithAudit(
            Member member,
            ClassSession session,
            BookingStatus status,
            User changedBy,
            String note
    ) {
        Booking booking = bookingRepository.save(new Booking(member, session, status));
        bookingHistoryRepository.save(new BookingHistory(
                booking,
                null,
                status,
                changedBy,
                note
        ));
        return booking;
    }

    private Booking createBookingWithAudit(
            Member member,
            ClassSession session,
            BookingStatus finalStatus,
            User createdBy,
            String initialNote,
            User updatedBy,
            String transitionNote
    ) {
        // First record initial creation as BOOKED
        Booking booking = bookingRepository.save(new Booking(member, session, BookingStatus.BOOKED));
        bookingHistoryRepository.save(new BookingHistory(
                booking,
                null,
                BookingStatus.BOOKED,
                createdBy,
                initialNote
        ));

        // Then record transition to final status (CANCELLED, ATTENDED, or NO_SHOW)
        booking.setStatus(finalStatus);
        booking = bookingRepository.save(booking);

        bookingHistoryRepository.save(new BookingHistory(
                booking,
                BookingStatus.BOOKED,
                finalStatus,
                updatedBy,
                transitionNote
        ));

        return booking;
    }

    private void logDemoCredentialsSummary() {
        log.info("""
                
                ========================================================================================
                STUDIO BOOKING DEMO DATA SEEDING COMPLETE
                ========================================================================================
                Shared Password for all seeded accounts: {}
                
                STAFF ACCOUNTS:
                  - staff.alice@studio.com  | Alice Jenkins   (Role: ROLE_STAFF)
                  - staff.bob@studio.com    | Bob Miller      (Role: ROLE_STAFF)
                
                INSTRUCTOR ACCOUNTS:
                  - sarah.instructor@studio.com   | Sarah Connor    (Role: ROLE_INSTRUCTOR)
                  - marcus.instructor@studio.com  | Marcus Aurelius (Role: ROLE_INSTRUCTOR)
                  - elena.instructor@studio.com   | Elena Rostova   (Role: ROLE_INSTRUCTOR)
                
                SPECIAL TEST FIXTURES:
                  - Archived Class: 'Restorative Sound Bath' (tests soft-archive visibility)
                  - Full Session: 'Power Pilates Reformer' today at 14:00 (3 booked, 2 waitlisted, co-instructed)
                  - Settled Session: 'Vinyasa Flow Yoga' today at 07:00 (demonstrates ATTENDED and NO_SHOW)
                  - Expired Members: Frank Castle (expired 15d ago), Grace Hopper (expired 2d ago)
                  - Expiring Members (3-5d): Hannah Abbott (+3d), Ian Malcolm (+5d)
                  - Dismissed Alert Member: Julia Roberts (+4d, dismissed_for_expiry_date set)
                ========================================================================================
                """, SHARED_PASSWORD);
    }
}
