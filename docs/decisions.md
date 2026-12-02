# Decisions

Log the decisions that actually shaped this codebase — the ones where a real alternative existed and
you picked one. At least five entries. For each: what you chose, what you rejected, and why. At least
one entry must be a decision you later reversed — say what changed your mind. It can be any entry
below, not necessarily the last one; add a **Later reversed:** line to whichever one it is.

## Decision 1

- **Chose:** Storing `dismissed_for_expiry_date` as a `DATE` column on `Member` instead of a boolean `alert_dismissed` flag.

- **Rejected:** A mutable boolean `alert_dismissed` flag coupled with manual reset logic on membership renewal.

- **Why:** When a membership enters its 7-day expiration window, staff can dismiss the alert banner. If a boolean were used, dismissing sets `alert_dismissed = true`. When the member later renews their membership (extending `membership_expiry_date` by months or years), the boolean would either need to be manually cleared upon renewal. By tracking the specific expiry date that was dismissed (`dismissed_for_expiry_date`), the query condition `WHERE membership_expiry_date <= CURRENT_DATE + 7 AND (dismissed_for_expiry_date IS NULL OR dismissed_for_expiry_date != membership_expiry_date)` naturally suppresses the alert for that specific expiry date, but cleanly and automatically reactivates the alert when the renewed membership approaches its future expiration date.

## Decision 2

- **Chose:** Optimistic locking (`@Version` on `ClassSession`) paired with an append-only `BookingHistory` audit table.

- **Rejected:** Pessimistic database row locks (`SELECT ... FOR UPDATE`) and storing only the latest mutable `status` column on `Booking`.

- **Why:** Pessimistic locks hold database connections open during concurrent booking bursts and risk deadlocks under Neon's serverless connection pooler. Adding `@Version` to `ClassSession` lets concurrent booking transactions proceed lock-free while detecting last-spot race conditions cleanly at commit time (`OptimisticLockingFailureException`) so a second concurrent request can be safely routed to `WAITLISTED` or retried without overselling capacity. Pairing this with an immutable `BookingHistory` table preserves a complete audit trail (`oldStatus`, `newStatus`, `changedByUser`, `note`, `createdAt`) across every booking, cancellation, waitlist promotion, and attendance check.

## Decision 3

- **Chose:** Using `application.yml` with environment variable placeholders (`${DB_URL}`, `${JWT_SECRET}`) relying on OS-level shell exports for local development.

- **Rejected:** Standard `application.properties` with Spring Boot's native `.env` file import (`spring.config.import=optional:file:.env[.properties]`).

- **Why:** YAML initially looked cleaner for nested `spring.datasource` and `spring.jpa` keys, and relying purely on OS environment variables mirrored production container deployment on Render.

- **Later reversed:** Replaced `application.yml` with `application.properties` using `spring.config.import=optional:file:.env[.properties]`. Relying on manual terminal exports caused missing environment variable errors when launching `StudioBookingApplication` directly from IntelliJ IDEA run configurations, whereas `spring.config.import` loads `backend/.env` seamlessly in both IntelliJ and `mvnw.cmd spring-boot:run` while remaining safely optional in cloud environments.

## Decision 4

- **Chose:** Stateless Bearer JWT authentication (`userId` and `role` claims via JJWT 0.12.x) with `SessionCreationPolicy.STATELESS`, combined with defense-in-depth RBAC (`@EnableMethodSecurity` + HTTP filter rules + service-level ownership checks).

- **Rejected:** Stateful HTTP sessions (`JSESSIONID`) or relying solely on controller annotations without `@EnableMethodSecurity` and URL-level method rules.

- **Why:** Stateless JWTs cleanly decouple the Spring Boot API from the React SPA across separate cloud origins (Render and Vercel) without server-side session storage, and embedding `userId` and `role` in the signed token avoids an extra `users` lookup on every request. During Session 3 Postman testing, sending `POST /api/classes` with an `INSTRUCTOR` JWT initially succeeded because `@EnableMethodSecurity` was missing from `SecurityConfig`; enabling `@EnableMethodSecurity` alongside explicit `HttpMethod` rules in `SecurityFilterChain` guarantees `403 Forbidden` enforcement while allowing instructors to mark attendance (`ATTENDED` / `NO_SHOW`) on sessions they teach.

## Decision 5

- **Chose:** Programmatic, idempotent startup seeding (`DataSeeder` guarded by `userRepository.count() == 0`) using `BCryptPasswordEncoder` and JPA repositories, plus a centralized `@RestControllerAdvice` JSON error envelope.

- **Rejected:** Raw SQL `data.sql` seed scripts and Spring Boot's default Whitelabel/problem-detail error responses.

- **Why:** Raw SQL scripts either require hardcoding pre-computed BCrypt hashes or break across restarts when `ddl-auto=update` runs against an existing Neon PostgreSQL database. Guarding `DataSeeder` with `userRepository.count() == 0` guarantees valid BCrypt hashes and relational integrity for edge-case demo data (full sessions, waitlists, archived classes, and expiring memberships) on first boot while remaining a safe no-op on subsequent restarts. Standardizing `{ timestamp, status, error, message }` across `400`, `401`, `403`, and `409` responses gives the React client a single predictable error contract.

## Decision 6

- **Chose:** Soft-archiving `StudioClass` (`archived = true`) with active-only default filtering (`?includeArchived=true` opt-in), and blocking `DELETE /api/sessions/{id}` whenever active `BOOKED` or `ATTENDED` records exist.

- **Rejected:** Hard-deleting retired `StudioClass` rows or cascading deletions down to past `ClassSession`, `Booking`, and `BookingHistory` records.

- **Why:** Hard-deleting a retired class would either fail foreign-key constraints or erase historical attendance and audit trails required for studio reporting. Soft-archiving hides retired classes from new session scheduling (`400 Bad Request` if staff attempt to schedule an archived class) while keeping past schedules and `BookingHistory` intact, and blocking deletion of sessions with active bookings prevents accidental destruction of member reservations.

## Decision 7

- **Chose:** Half-open time-interval overlap validation (`existingStart < newEnd && existingEnd > newStart`) across both rooms and instructor sets (`primaryInstructor` ∪ `coInstructors`), plus guarding session `capacity` updates against dropping below current `BOOKED` count.

- **Rejected:** Exact `startTime` equality checks or allowing staff to lower session capacity below already-confirmed bookings.

- **Why:** Two classes in the same room or taught by the same instructor can collide even when their start times differ (e.g., a 60-minute class at `09:00` overlaps a class starting at `09:30`), while back-to-back classes (`09:00–10:00` and `10:00–11:00`) are valid and must not trigger false conflicts. Similarly, preventing `capacity < bookedCount` on `PUT /api/sessions/{id}` avoids leaving confirmed members in an overbooked state without explicit cancellations.

## Decision 8

- **Chose:** Separating a non-transactional retry coordinator (`BookingService`) from a `@Transactional(propagation = Propagation.REQUIRES_NEW)` execution bean (`BookingTransactionExecutor`) to handle `ObjectOptimisticLockingFailureException` retries.

- **Rejected:** Retrying inside the same `@Transactional` method or bubbling raw `500` optimistic-lock exceptions directly to the client.

- **Why:** Once a Spring transaction hits an optimistic lock conflict at commit time, its Hibernate persistence context is marked rollback-only and holds stale entity versions; retrying inside that same transaction will fail again. Isolating each attempt in `Propagation.REQUIRES_NEW` ensures every retry reloads a fresh `ClassSession` snapshot and re-evaluates capacity cleanly, automatically routing the second concurrent request onto `WAITLISTED` instead of overselling seats or failing the user's request.

## Decision 9

- **Chose:** Performing cancellation, FIFO waitlist promotion (`ORDER BY waitlistPosition ASC, createdAt ASC`), sequential position re-indexing (`1, 2, ...`), and dual `BookingHistory` inserts within a single atomic transaction.

- **Rejected:** Asynchronous background promotion jobs or leaving gaps in `waitlistPosition` numbers after a promotion.

- **Why:** Promoting the #1 waitlisted member atomically inside the cancellation transaction eliminates any window where a new incoming booking could jump ahead of the waitlist for the newly freed spot. Re-indexing remaining waitlisted positions immediately keeps queue numbers contiguous (`1, 2, 3`) for the UI, and writing separate `BookingHistory` rows for both the cancelled booking (`BOOKED -> CANCELLED`) and the promoted booking (`WAITLISTED -> BOOKED`) ensures complete accountability for every state change.

## Decision 10

- **Chose:** Partial-success batch scheduling for `POST /api/sessions/recurring` (persisting valid dates while returning structured `skippedDates` with reasons) capped at an 84-day (12-week) window.

- **Rejected:** All-or-nothing batch rollback on the first conflict/holiday or unbounded recurrence ranges.

- **Why:** When staff generate a 6-to-12-week class series, hitting a single studio holiday (`skipDates`) or one existing room/instructor conflict should not force them to abort and recreate the entire schedule manually; returning `{ createdCount, skippedCount, createdSessions, skippedDates }` lets valid sessions publish immediately while giving staff exact visibility into which dates need manual adjustment, and capping the horizon at 84 days prevents accidental multi-year row floods.

## Decision 11

- **Chose:** Treating `NO_SHOW` as a terminal post-session attendance status that retains the held spot without triggering automatic waitlist promotion, reserving auto-promotion strictly for pre-session `CANCELLED` transitions.

- **Rejected:** Auto-promoting the #1 waitlisted member when an instructor marks a booked member as `NO_SHOW` during or after class start.

- **Why:** A cancellation releases a seat in advance so a waitlisted member can be notified and attend, whereas a `NO_SHOW` occurs at check-in after the reservation window has closed and the spot was already held. Auto-promoting remote waitlisted members mid-class would create phantom bookings for members not present at the studio and corrupt post-session attendance counts (`BOOKED`, `ATTENDED`, and `NO_SHOW` collectively account for held capacity; staff can explicitly `CANCEL` an absent member's booking if a waitlisted walk-in is physically at the desk).

## Decision 12

- **Chose:** Computing instructor upcoming session counts and `Next` session previews using full end-of-session timestamps (`sessionDate > today || (sessionDate == today && startTime.plusMinutes(durationMinutes).isAfter(now))`).

- **Rejected:** Date-only comparisons (`sessionDate >= today`).

- **Why:** Date-only filtering kept morning classes (such as a `10:00 AM` session) labeled as `Upcoming` and `Next` on the Instructors Directory throughout the afternoon and evening after the class had already finished. Comparing the session's computed end time against current wall-clock time ensures completed same-day sessions roll off the upcoming queue automatically while preserving later-today and future-date assignments.