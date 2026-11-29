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

- **Chose:** Stateless Bearer JWT authentication (`userId` and `role` claims via JJWT 0.12.x) with `SessionCreationPolicy.STATELESS`, combined with defense-in-depth RBAC (HTTP filter rules + service-level ownership checks).

- **Rejected:** Stateful HTTP sessions (`JSESSIONID`) or relying solely on URL-level antMatchers for role authorization.

- **Why:** Stateless JWTs cleanly decouple the Spring Boot API from the React SPA across separate cloud origins (Render and Vercel) without server-side session storage, and embedding `userId` and `role` in the signed token avoids an extra `users` lookup on every request. Enforcing RBAC at both the security filter chain (`STAFF` vs. `INSTRUCTOR`) and the service layer ensures instructors can mark attendance (`ATTENDED` / `NO_SHOW`) on sessions they actually teach while being blocked (`403 Forbidden`) from modifying studio classes, schedules, or other instructors' rosters.

## Decision 5

- **Chose:** Programmatic, idempotent startup seeding (`DataSeeder` guarded by `userRepository.count() == 0`) using `BCryptPasswordEncoder` and JPA repositories, plus a centralized `@RestControllerAdvice` JSON error envelope.

- **Rejected:** Raw SQL `data.sql` seed scripts and Spring Boot's default Whitelabel/problem-detail error responses.

- **Why:** Raw SQL scripts either require hardcoding pre-computed BCrypt hashes or break across restarts when `ddl-auto=update` runs against an existing Neon PostgreSQL database. Guarding `DataSeeder` with `userRepository.count() == 0` guarantees valid BCrypt hashes and relational integrity for edge-case demo data (full sessions, waitlists, archived classes, and expiring memberships) on first boot while remaining a safe no-op on subsequent restarts. Standardizing `{ timestamp, status, error, message }` across `400`, `401`, `403`, and `409` responses gives the React client a single predictable error contract.