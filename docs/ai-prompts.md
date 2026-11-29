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