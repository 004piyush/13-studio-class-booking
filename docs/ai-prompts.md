# AI prompts

The prompts you actually used, in the order you used them, grouped by what you were trying to achieve. For each significant one: what you asked, what you got back, and what you had to correct.

Include at least one prompt that produced something wrong, and what you did about it.

If you did not use AI at all, say so here, and describe your process instead.

## 1. Building the starter code and setting up the main database tables

### Prompt
> Initialize the Spring Boot 3 (Java 17+) Maven project inside `backend/` with dependencies for Spring Web, Spring Data JPA, Spring Security, Bean Validation, PostgreSQL Driver, and JJWT (0.12.x), plus `application.properties` configured via environment variables (`DB_URL`, `DB_USER`, `DB_PASS`, `JWT_SECRET`).
>
> Then design and create the JPA entities and enums inside `backend/src/main/java/com/studio/booking/entity/` covering all 10 requirements:
> 1. `User` (id, name, email, passwordHash, role: STAFF vs INSTRUCTOR)
> 2. `StudioClass` (id, title, description, discipline, defaultDurationMinutes, defaultCapacity, archived)
> 3. `ClassSession` (id, studioClass, sessionDate, startTime, durationMinutes, capacity, room, primaryInstructor, coInstructors many-to-many, and `@Version` for concurrency control)
> 4. `Member` (id, name, email, membershipExpiryDate, dismissedForExpiryDate)
> 5. `Booking` (id, member, classSession, status: BOOKED, WAITLISTED, CANCELLED, ATTENDED, NO_SHOW, createdAt, updatedAt)
> 6. `BookingHistory` (id, booking, oldStatus, newStatus, changedByUser, note, createdAt — strictly append-only)

### What you got
- Initially, the agent ran a background shell check (`java -version; mvn -version`) that hung indefinitely on Windows because global `mvn` was not on PATH.

- After instructing it to skip the global Maven check and include the Maven Wrapper (`mvnw` / `mvnw.cmd`), it generated `pom.xml`, `application.properties`, `StudioBookingApplication.java`, two enums (`Role`, `BookingStatus`), and six JPA entities (`User`, `StudioClass`, `ClassSession`, `Member`, `Booking`, `BookingHistory`) with PostgreSQL indexes and `@Version` optimistic locking on `ClassSession`.

### What you corrected
- **Cancelled hung environment check & enforced Maven Wrapper:** Stopped the stuck `mvn -version` task and explicitly directed the agent to generate the standard Maven Wrapper (`mvnw.cmd`) instead of relying on a global Maven binary.

- **Bytecode target alignment (`pom.xml`):** Verified that `<java.version>` targets Java 17/21 LTS rather than local JDK 22 so builds remain compatible with Render's standard Java runtime.

- **JDBC URL cleanup (`.env`):** Stripped `&channelBinding=require` from Neon's default connection snippet (`?sslmode=require` only) because the PostgreSQL JDBC driver rejects channel binding parameters during HikariCP pool initialization.

- **IDE metadata hygiene (`.gitignore`):** Added `.idea/` and `*.iml` to `.gitignore` after IntelliJ indexed the new `backend/` module so IDE settings stay out of Git history.

---

## 2. Repositories, stateless JWT security, RBAC, and demo data seeder

### Prompt
> Build Session 2 inside `backend/src/main/java/com/studio/booking/`:
>
> 1. **Repositories (`repository/`):** Create Spring Data JPA repositories for `User`, `StudioClass`, `ClassSession`, `Member`, `Booking`, and `BookingHistory`, including lookup queries needed for authentication (`findByEmail`), schedule queries, and duplicate-check queries for seeding.
> 2. **Stateless JWT Security & RBAC (`security/` and `config/`):**
>    - Configure Spring Security 6 (filter chain, stateless `SessionCreationPolicy.STATELESS`, `BCryptPasswordEncoder`, CORS allowed for `http://localhost:5173` and configurable `FRONTEND_URL`).
>    - Implement a JJWT (0.12.x) `JwtService` and `JwtAuthenticationFilter` that embeds `userId` and `role` (`ROLE_STAFF` or `ROLE_INSTRUCTOR`) into the token.
>    - Secure `/api/auth/login` as public, allow `STAFF` and `INSTRUCTOR` to read schedules/bookings/members, and restrict mutating endpoints (creating/editing classes, sessions, members, and bookings) to `STAFF` while permitting `INSTRUCTOR` (or `STAFF`) to mark attendance/no-show on sessions they teach.
> 3. **Auth Controller & DTOs (`controller/AuthController.java`, `dto/auth/`):**
>    - Create `POST /api/auth/login` accepting `{ email, password }` and returning `{ token, user: { id, name, email, role } }`, plus `GET /api/auth/me` returning the authenticated user's profile.
>    - Add a clean global exception handler (`@RestControllerAdvice`) returning consistent JSON `{ timestamp, status, error, message }` for validation errors, bad credentials (`401`), and forbidden actions (`403`).
> 4. **Idempotent Startup Data Seeder (`config/DataSeeder.java`):**
>    - On application startup, seed realistic studio data only if the database is empty (`userRepository.count() == 0`):
>      - 2 `STAFF` users and 3 `INSTRUCTOR` users (use a shared password `Password123!` and log the demo credentials clearly on startup).
>      - 5 `StudioClass` definitions (including 1 archived class to test archive visibility rules).
>      - 8–10 `ClassSession` records spanning today and the next 7 days (including at least one session with co-instructors and one at full capacity).
>      - 10 `Member` records (including expired memberships, memberships expiring within 3–5 days, and active memberships).
>      - Pre-populated `Booking` and append-only `BookingHistory` records demonstrating `BOOKED`, `WAITLISTED`, `CANCELLED`, `ATTENDED`, and `NO_SHOW` states.

### What you got
- Generated 6 Spring Data JPA repositories (`UserRepository`, `StudioClassRepository`, `ClassSessionRepository`, `MemberRepository`, `BookingRepository`, `BookingHistoryRepository`).

- Implemented `JwtService` (JJWT 0.12.x), `JwtAuthenticationFilter`, `CustomUserDetailsService`, and `SecurityConfig` with stateless session management, BCrypt password encoding, CORS configuration, and role-based endpoint protection (`STAFF` vs. `INSTRUCTOR`).

- Created `AuthController` (`POST /api/auth/login`, `GET /api/auth/me`), auth request/response DTOs, `GlobalExceptionHandler` (`@RestControllerAdvice`), `DataSeeder` for idempotent demo dataset creation, and `JwtServiceTest` unit tests.

### What you corrected
- **Enforced `.env` import and non-empty `JWT_SECRET` binding:** Verified `spring.config.import=optional:file:.env[.properties]` and `${JWT_SECRET}` placeholder resolution in `application.properties` so `JwtService` and `DataSeeder` initialize cleanly in both IntelliJ and `mvnw.cmd` without startup placeholder exceptions.

- **Verified compilation and JWT unit tests:** Ran `.\mvnw.cmd test-compile` and `.\mvnw.cmd test -Dtest=JwtServiceTest` to verify JJWT 0.12.x token signing, claim extraction, and expiration validation before committing.

---

## 3. Studio class catalog, session scheduling APIs, and RBAC enforcement fix

### Prompt

> Build Session 3 inside `backend/src/main/java/com/studio/booking/` covering Studio Class Catalog and Session Scheduling APIs:
>
> 1. **DTOs (`dto/studio/` and `dto/session/`):**
>    - Create validated request/response records/classes for `StudioClass` (`CreateStudioClassRequest`, `UpdateStudioClassRequest`, `StudioClassResponse`) and `ClassSession` (`CreateSessionRequest`, `UpdateSessionRequest`, `SessionResponse`).
>    - Include computed occupancy metadata in `SessionResponse` (`bookedCount`, `waitlistedCount`, `availableSpots`, `isFull`) plus `primaryInstructor` and `coInstructors` summaries.
> 2. **StudioClass Service & Controller (`service/StudioClassService.java`, `controller/StudioClassController.java`):**
>    - `GET /api/classes`: Return active (`archived = false`) classes by default, with an optional `?includeArchived=true` query parameter accessible to authenticated `STAFF` and `INSTRUCTOR` users.
>    - `POST /api/classes` and `PUT /api/classes/{id}`: Restricted to `ROLE_STAFF` (`@PreAuthorize("hasRole('STAFF')")`). Validate positive duration and capacity.
>    - `PATCH /api/classes/{id}/archive` (and `unarchive` or toggle): Restricted to `ROLE_STAFF`. Soft-archive the class (`archived = true`) without deleting historical sessions or bookings. Prevent scheduling new sessions for archived classes.
> 3. **ClassSession Service & Controller (`service/ClassSessionService.java`, `controller/ClassSessionController.java`):**
>    - `GET /api/sessions`: List sessions sorted chronologically (`sessionDate ASC, startTime ASC`), supporting optional query filters (`date`, `from`, `to`, `classId`, `instructorId`, `discipline`, `onlyAvailable`).
>    - `GET /api/sessions/{id}`: Return full session details including booked and waitlisted roster summaries.
>    - `POST /api/sessions` and `PUT /api/sessions/{id}`: Restricted to `ROLE_STAFF`. Enforce:
>      - Target `StudioClass` exists and is not archived (for new sessions).
>      - `primaryInstructor` and all `coInstructors` exist and hold `Role.INSTRUCTOR` (and `primaryInstructor` is not duplicated inside `coInstructors`).
>      - No overlapping time conflict in the same `room` or for the same instructor (`primaryInstructor` or `coInstructors`) on the same date (`409 Conflict` with a clear message).
>      - When updating `capacity`, reject reducing capacity below the current number of active `BOOKED` reservations (`400 Bad Request`).
>    - `DELETE /api/sessions/{id}`: Restricted to `ROLE_STAFF`; block deletion if active `BOOKED` or `ATTENDED` bookings exist (`409 Conflict`) to preserve audit integrity.

### What you got

- Generated `StudioClassController`, `StudioClassService`, `ClassSessionController`, `ClassSessionService`, and validated request/response DTOs with computed occupancy counts (`bookedCount`, `waitlistedCount`, `availableSpots`, `isFull`).

- Implemented soft-archiving on `StudioClass`, self-co-instructor validation, room and instructor time-overlap detection (`409 Conflict`), and capacity-reduction guards.

- However, during Postman integration testing, sending `POST /api/classes` with a valid `ROLE_INSTRUCTOR` JWT token unexpectedly returned `201 Created` instead of `403 Forbidden` because `@EnableMethodSecurity` had not been activated on `SecurityConfig` and `SecurityFilterChain` only checked `.authenticated()` without HTTP-method role rules.

### What you corrected

- **Fixed missing RBAC enforcement (`SecurityConfig.java`):** Added `@EnableMethodSecurity` so `@PreAuthorize("hasRole('STAFF')")` annotations on controller endpoints are evaluated, and added explicit `HttpMethod` matcher rules (`POST`, `PUT`, `PATCH`, `DELETE` on `/api/classes/**` and `/api/sessions/**` requiring `hasRole("STAFF")`) as defense-in-depth.

- **Verified edge-case guardrails via Postman:** Tested `POST /api/classes` with an `INSTRUCTOR` token to confirm `403 Forbidden`, verified self-co-instructor rejection (`400 Bad Request`), room/instructor overlap conflicts (`409 Conflict`), and capacity-below-booked-count rejection (`400 Bad Request`).

---

## 4. Booking lifecycle, optimistic lock retry, FIFO waitlist promotion, and audit trail

### Prompt

> Build Session 4 inside `backend/src/main/java/com/studio/booking/` covering the Booking Lifecycle, Optimistic Locking Concurrency, Automatic Waitlist Promotion, Attendance Marking, and Immutable Audit Trail:
>
> 1. **DTOs (`dto/booking/`):**
>    - Create request/response records/classes: `CreateBookingRequest` (`sessionId`, `memberId`, optional `note`), `MarkAttendanceRequest` (`status`: `ATTENDED` or `NO_SHOW`, optional `note`), `CancelBookingRequest` (optional `note`), `BookingResponse` (including member summary, session summary, `status`, `waitlistPosition`, `bookedAt`), and `BookingHistoryResponse` (`id`, `bookingId`, `oldStatus`, `newStatus`, `changedByName`, `changedByRole`, `note`, `createdAt`).
> 2. **Transactional Booking Service with Optimistic Lock Retry (`service/BookingService.java` & `service/BookingTransactionExecutor.java`):**
>    - Separate the retry wrapper (`BookingService`) from the `@Transactional(propagation = Propagation.REQUIRES_NEW)` execution bean (`BookingTransactionExecutor`) so `ObjectOptimisticLockingFailureException` on `ClassSession` (`@Version`) triggers a clean reload and retry (up to 3 attempts) in a fresh transaction—preventing double-booking of the last spot without failing valid requests that can cleanly spill onto the waitlist.
>    - **Create Booking (`POST /api/bookings` — `ROLE_STAFF`):**
>      - Validate `ClassSession` exists and is not in the past, and `Member` exists with an active membership (`membershipExpiryDate >= session.sessionDate`; reject expired memberships with `400 Bad Request`).
>      - Reject duplicate active bookings (`BOOKED` or `WAITLISTED`) for the same member and session (`409 Conflict`).
>      - Count current `BOOKED` reservations for the session: if `bookedCount < session.capacity`, create with `BookingStatus.BOOKED` (`waitlistPosition = null`); otherwise create with `BookingStatus.WAITLISTED` and assign the next sequential `waitlistPosition` (`maxPosition + 1`).
>      - Increment/touch `ClassSession` version/timestamp so concurrent transactions detect contention via `@Version`.
>      - Append an immutable `BookingHistory` entry (`oldStatus = null`, `newStatus = BOOKED` or `WAITLISTED`, `changedByUser = currentUser`, `note`).
>    - **Cancel Booking (`POST /api/bookings/{id}/cancel` — `ROLE_STAFF`):**
>      - Reject cancelling already `CANCELLED`, `ATTENDED`, or `NO_SHOW` bookings (`400 Bad Request`).
>      - Transition target booking to `CANCELLED` (clearing `waitlistPosition` if waitlisted) and append a `BookingHistory` record.
>      - **Automatic FIFO Waitlist Promotion:** If the cancelled booking had status `BOOKED`, find the earliest `WAITLISTED` booking for that session (`ORDER BY waitlistPosition ASC, createdAt ASC`), promote it to `BOOKED` (`waitlistPosition = null`), re-index remaining `WAITLISTED` positions (`1, 2, ...`), and append a second `BookingHistory` record for the promoted booking (`oldStatus = WAITLISTED`, `newStatus = BOOKED`, note indicating automatic waitlist promotion).
>    - **Mark Attendance (`PATCH /api/bookings/{id}/attendance` — `ROLE_STAFF` or `ROLE_INSTRUCTOR`):**
>      - Allow only `ATTENDED` or `NO_SHOW` as target status, and require the booking to currently be `BOOKED` (`400 Bad Request` if `WAITLISTED` or `CANCELLED`).
>      - **Ownership Check:** If the caller has `ROLE_INSTRUCTOR`, verify they are either `primaryInstructor` or in `coInstructors` for that booking's `ClassSession`; otherwise throw `AccessDeniedException` (`403 Forbidden`).
>      - Update status and append a `BookingHistory` entry (`oldStatus = BOOKED`, `newStatus = ATTENDED/NO_SHOW`).
>    - **Read Endpoints:**
>      - `GET /api/sessions/{sessionId}/bookings` (`STAFF` or `INSTRUCTOR`): Return `BOOKED` and `WAITLISTED` (plus historical) bookings ordered cleanly.
>      - `GET /api/bookings/{id}/history` (`STAFF` or `INSTRUCTOR`): Return full chronological `BookingHistory` for a booking.
>      - `GET /api/bookings/audit-log` (`STAFF`): Return recent studio-wide `BookingHistory` entries across all sessions for operations review.
> 3. **Security & Controller (`controller/BookingController.java`, `SecurityConfig.java`):**
>    - Wire endpoints in `BookingController` and ensure `SecurityConfig` restricts `POST /api/bookings` and `POST /api/bookings/{id}/cancel` to `hasRole("STAFF")` while allowing `hasAnyRole("STAFF", "INSTRUCTOR")` on `PATCH /api/bookings/{id}/attendance` (with service-level instructor ownership enforcement).
> 4. **Integration & Concurrency Tests:**
>    - Add tests verifying: (a) capacity-to-waitlist overflow, (b) cancelling a `BOOKED` reservation automatically promotes waitlist position #1 and logs both `BookingHistory` entries, (c) an `INSTRUCTOR` who is *not* assigned to a session gets `403 Forbidden` when marking attendance, and (d) concurrent booking requests for the final seat never exceed `session.capacity`.

### What you got

- Generated `BookingController`, `BookingService`, `BookingTransactionExecutor` (using `Propagation.REQUIRES_NEW` to retry `ObjectOptimisticLockingFailureException` cleanly up to 3 times), booking/history DTOs, and automated integration/concurrency tests.

- Implemented capacity-to-waitlist overflow, automatic FIFO waitlist promotion with position re-indexing on cancellation, instructor session-ownership checks on attendance marking, and append-only `BookingHistory` audit logging.

### What you corrected

- **Backend code refinements & edge-case cleanup:** Reviewed the generated booking service, controller, and security mappings, refining validation/response handling and verifying clean compilation and test execution.

- **Adjusted Postman verification workflow for past-session validation & seed date rollover:** During Postman testing, attempting to book into an earlier seeded full session (`sessionId: 2`) returned `400 Bad Request` (`"Cannot book a session that has already started or taken place in the past"`) after the system clock crossed midnight into December 1. Confirmed the past-session guard was working as intended, then created a dedicated future `capacity: 1` test session via `POST /api/sessions` to deterministically verify full-capacity waitlist overflow (`waitlistPosition: 1`), automatic FIFO promotion upon cancellation, two-entry `BookingHistory` audit logs, and `403 Forbidden` instructor ownership enforcement.

---

## 5. Member management, smart expiry alert dismissal, and weekly recurring session generation

### Prompt

> Build Session 5 inside `backend/src/main/java/com/studio/booking/` covering Member Management, Smart Expiry Alerts, and Weekly Recurring Session Generation:
>
> 1. **Member DTOs, Service & Controller (`dto/member/`, `service/MemberService.java`, `controller/MemberController.java`):**
>    - Create `CreateMemberRequest`, `UpdateMemberRequest`, `RenewMembershipRequest` (`newExpiryDate` or `monthsToAdd`), and `MemberResponse` (including computed `membershipStatus`: `ACTIVE`, `EXPIRING_SOON` within 7 days, or `EXPIRED`, plus `isAlertVisible`).
>    - `GET /api/members`: Accessible to `ROLE_STAFF` and `ROLE_INSTRUCTOR`; support optional `?search=` (name/email/phone) and `?status=` (`ACTIVE`, `EXPIRING_SOON`, `EXPIRED`) filters.
>    - `POST /api/members`, `PUT /api/members/{id}`, and `PATCH /api/members/{id}/renew`: Restricted to `ROLE_STAFF`. Validate unique email (`409 Conflict`) and valid expiry date.
>    - **Smart Expiry Banner & Dismissal (`GET /api/members/expiring-alerts` & `PATCH /api/members/{id}/dismiss-expiry-alert` — `ROLE_STAFF`):**
>      - `GET /api/members/expiring-alerts`: Return members where `membershipExpiryDate` is between `CURRENT_DATE` and `CURRENT_DATE + 7 days` AND `(dismissedForExpiryDate IS NULL OR dismissedForExpiryDate != membershipExpiryDate)`.
>      - `PATCH /api/members/{id}/dismiss-expiry-alert`: Set `member.dismissedForExpiryDate = member.membershipExpiryDate` so the alert stays dismissed for this specific expiration date, but automatically reappears if the member later renews to a new future expiry date.
> 2. **Weekly Recurring Session Generator (`dto/session/RecurringSessionRequest.java`, `dto/session/RecurringSessionResult.java`, `service/ClassSessionService.java`, `controller/ClassSessionController.java`):**
>    - `POST /api/sessions/recurring` (`ROLE_STAFF`): Accept `classId`, `startDate`, `endDate`, `daysOfWeek` (list of `DayOfWeek`), `startTime`, `durationMinutes`, `capacity`, `room`, `primaryInstructorId`, `coInstructorIds`, and optional `skipDates` (list of `LocalDate` holidays/studio closures).
>    - Validate `endDate >= startDate` (cap range to 12 weeks / 84 days with `400 Bad Request` if exceeded), non-empty `daysOfWeek`, active `StudioClass`, and valid `INSTRUCTOR` roles.
>    - Iterate date-by-date from `startDate` to `endDate` for matching `daysOfWeek`:
>      - If the date is in `skipDates`, record it in `skippedDates` with reason `"Excluded holiday/closure date"`.
>      - If the date has a room or instructor time-overlap conflict with existing sessions, skip it without aborting the batch and record it in `skippedDates` with the specific conflict reason.
>      - Otherwise persist the new `ClassSession` and add it to `createdSessions`.
>    - Return `201 Created` with `{ createdCount, skippedCount, createdSessions, skippedDates }`.
> 3. **Security & Tests:**
>    - Ensure `SecurityConfig.java` enforces `ROLE_STAFF` on member creation/updates/renewals/alert-dismissal and `POST /api/sessions/recurring` alongside `@PreAuthorize("hasRole('STAFF')")`.
>    - Add unit/integration tests verifying: (a) dismissing an expiry alert hides it for the current `membershipExpiryDate` and automatically resurfaces it after renewing `membershipExpiryDate`, and (b) recurring session generation skips conflicting dates and `skipDates` while creating valid occurrences.

### What you got

- Generated `MemberController`, `MemberService`, member DTOs (`CreateMemberRequest`, `UpdateMemberRequest`, `RenewMembershipRequest`, `MemberResponse` with computed `membershipStatus` and `isAlertVisible`), and smart expiry alert endpoints (`GET /api/members/expiring-alerts`, `PATCH /api/members/{id}/dismiss-expiry-alert`).

- Added weekly recurring session generation (`POST /api/sessions/recurring`, `RecurringSessionRequest`, `RecurringSessionResult`) with 84-day max window validation, holiday `skipDates` exclusions, and partial-success room/instructor conflict skipping.

- Updated `SecurityConfig.java` with defense-in-depth `ROLE_STAFF` matchers and added unit/integration tests covering date-keyed alert dismissal resurfacing and recurring batch skips.

### What you corrected

- **Hardened renewal payload validation & base-date calculation (`MemberService.java` / `RenewMembershipRequest.java`):** Ensured `renewMembership()` rejects ambiguous payloads where both `newExpiryDate` and `monthsToAdd` are null or non-positive (`400 Bad Request`), and anchored `monthsToAdd` extensions to `max(member.getMembershipExpiryDate(), LocalDate.now())` so renewing an already-expired member grants full forward coverage rather than extending a past date.

- **Checked intra-batch instructor/room conflicts during recurring generation (`ClassSessionService.java`):** Verified that each newly persisted `ClassSession` inside the `POST /api/sessions/recurring` loop is immediately visible to subsequent date iterations and guarded against duplicate `daysOfWeek` entries (converting to a `Set<DayOfWeek>`), preventing duplicate or overlapping sessions within the same batch request.

- **Aligned `SecurityConfig.java` HTTP matchers with member & recurring routes:** Confirmed `POST /api/sessions/recurring` and `PATCH /api/members/*/dismiss-expiry-alert` are explicitly restricted to `hasRole("STAFF")` in `SecurityFilterChain` alongside `@PreAuthorize` annotations.

---

## 6. React frontend scaffold, role-based views, and full-stack gap closure

### Prompt

> Build Session 6: the complete React frontend inside `frontend/` (Vite + React + Tailwind CSS) connected to our Spring Boot REST API (`VITE_API_BASE_URL`, defaulting to `http://localhost:8080`), plus CORS configuration on the backend:
>
> 1. **Backend CORS Configuration (`backend/.../config/CorsConfig.java` or `SecurityConfig.java`):**
>    - Configure CORS to allow `http://localhost:5173` and a configurable `FRONTEND_URL` environment variable (`ALLOWED_ORIGINS`), allowing `GET, POST, PUT, PATCH, DELETE, OPTIONS` and `Authorization, Content-Type` headers.
>
> 2. **Authentication & Role-Aware Shell (`frontend/src/`):**
>    - **Login Screen (`/login`):** Clean, structured studio login form (`POST /api/auth/login`) with one-click demo credential autofill buttons for `STAFF` and `INSTRUCTOR` accounts so reviewers can test both roles immediately. Store JWT + user profile in auth context/localStorage and attach `Authorization: Bearer <token>` via an Axios/fetch API client that auto-redirects to `/login` on `401`.
>    - **Role-Based Navigation:**
>      - `STAFF` sees: **Today's Ops** (`/`), **Schedule** (`/schedule`), **Classes** (`/classes`), **Members** (`/members`), and **Audit Log** (`/audit-log`).
>      - `INSTRUCTOR` sees: **My Sessions & Today's Ops** (`/`) and **Schedule** (`/schedule`) — hiding staff-only creation/archive/member-management controls cleanly.
>
> 3. **Core Views & Interactive Modals:**
>    - **Today's Operations Dashboard (`/`):**
>      - **Smart 7-Day Membership Expiry Banner (Staff only):** Fetches `GET /api/members/expiring-alerts`, lists members expiring within 7 days with one-click **Dismiss** (`PATCH /api/members/{id}/dismiss-expiry-alert`) and **Quick Renew** buttons.
>      - **Today's Sessions Grid:** Shows today's sessions (with a quick date switcher to view upcoming seeded dates) displaying time, room, discipline badge, instructors, live capacity bar (`bookedCount / capacity`), waitlist count, and a **Roster & Attendance** drawer/modal.
>    - **Session Roster, Booking & Audit Modal:**
>      - View `BOOKED` and `WAITLISTED` members (`GET /api/sessions/{id}/bookings`).
>      - **Book Member (Staff):** Dropdown/search of active members → `POST /api/bookings` (shows immediate confirmation whether `BOOKED` or placed at `WAITLISTED #N`).
>      - **Cancel Booking (Staff):** `POST /api/bookings/{id}/cancel` with optional note, immediately refreshing the promoted #1 waitlisted member.
>      - **Mark Attendance (Staff & Assigned Instructor):** One-click **Attended** / **No-Show** buttons (`PATCH /api/bookings/{id}/attendance`) for `BOOKED` rows.
>      - **Booking History Drawer:** Clicking any booking's history icon calls `GET /api/bookings/{id}/history` and displays the immutable timeline (`oldStatus -> newStatus`, actor, role, note, timestamp).
>    - **Schedule & Recurring Generator (`/schedule`):**
>      - Filter bar (`date`, `from`/`to`, `discipline`, `instructorId`, `onlyAvailable`) wired to `GET /api/sessions`.
>      - Staff modals for **New Single Session** (`POST /api/sessions`) and **Generate Recurring Sessions** (`POST /api/sessions/recurring`) displaying the `createdCount` vs. `skippedDates` report clearly.
>    - **Class Catalog (`/classes` — Staff):**
>      - Active/Archived toggle (`?includeArchived=true`), create/edit class modal, and **Archive / Unarchive** toggle (`PATCH /api/classes/{id}/archive`).
>    - **Members Directory (`/members` — Staff):**
>      - Search and status filter (`ACTIVE`, `EXPIRING_SOON`, `EXPIRED`), add/edit member modal, and quick renewal modal (`PATCH /api/members/{id}/renew`).
>    - **Studio Audit Log (`/audit-log` — Staff):**
>      - Table view of `GET /api/bookings/audit-log` showing recent studio-wide booking state transitions.
>
> 4. **Deployment Config & Documentation:**
>    - Ensure `frontend/` builds cleanly with `npm run build` and includes `vercel.json` SPA rewrite rules (`"source": "/(.*)", "destination": "/index.html"`).
>    - Update `README.md` with clear local setup instructions for both `backend/` and `frontend/`.

### What you got

- Scaffolded the React + Vite + Tailwind CSS application inside `frontend/` with `AuthContext`, JWT API client with `401` redirect handling, one-click demo credential autofill on `/login`, role-scoped sidebar navigation (`STAFF` vs. `INSTRUCTOR`), the **Today's Ops** dashboard with the 7-day expiry alert banner, session roster/waitlist/attendance/history modals, schedule filter & recurring session generator modals, class catalog archive toggles, members directory, studio audit log, and `vercel.json` SPA rewrites.

### What you corrected

- **Added a customer-facing responsive Product Landing Page (`/`) & moved workspace to `/dashboard`:** Built a dedicated mobile-first product homepage (`LandingPage`) with interactive preview cards and moved authenticated views under `/dashboard`, `/schedule`, `/classes`, `/instructors`, `/members`, `/bookings`, and `/audit-log` so unauthenticated visitors experience a complete product front door before signing in at `/login`.

- **Implemented persistent Light & Dark Theme support (`ThemeContext`):** Wired Tailwind's `darkMode: 'class'` with `localStorage` persistence (`atelier-theme`) and theme toggles across the public landing page header, login screen, and authenticated sidebar footer.

- **Built the Instructors Directory (`/instructors`) & Instructor Onboarding (`POST /api/users/instructors`):** Added a `STAFF`-only directory displaying instructor disciplines, primary/co-taught session breakdowns, schedule quick-filters, and an **Add Instructor** modal backed by a new `ROLE_STAFF` instructor creation endpoint.

- **Hardened RBAC & 404 API routing (`SecurityConfig.java`, `GlobalExceptionHandler.java`):** Restricted `GET /api/members/**` to `hasRole("STAFF")` so instructors cannot access the full studio member list, and mapped `NoResourceFoundException` / `NoHandlerFoundException` (`spring.web.resources.add-mappings=false`) to return `404 Not Found` JSON instead of `500`.

- **Completed session edit/delete, post-creation co-instructors, and CSV attendance export:** Added `PUT /api/sessions/{id}`, `DELETE /api/sessions/{id}`, and `GET /api/sessions/{id}/attendance/export` on the backend alongside **Edit Session** (with co-instructor multi-select), **Delete Session**, and **Export Attendance CSV** controls in the Schedule/Roster UI.

- **Added Cross-Session Bookings List (`/bookings`), Staff Timeline Notes, and Dashboard Analytics (`/dashboard`):** Built `GET /api/bookings` (search, filters, sorting, pagination), `POST /api/bookings/{id}/notes` (staff notes on booking history), and `GET /api/dashboard/summary` powering 4 headline KPI cards, status/class breakdowns, and an 8-week attendance chart.

- **Fixed timestamp-aware "Upcoming" filtering, Docker build, and deployment docs:** Replaced date-only checks with full date-and-time comparisons, updated Stage 1 of `backend/Dockerfile` to `maven:3.9-eclipse-temurin-17` to resolve Render's `maven-wrapper.jar` build failure, aligned landing page claims with implemented features, and documented Render's free-tier cold-start behavior in the UI, `README.md`, and `SUBMISSION.md`.