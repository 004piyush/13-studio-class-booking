# Architecture

Answer each of these, in your own words, once the system has taken real shape.

- What are the moving pieces, and how do they talk to each other?
- Where does each piece run?
- What is the request path for one representative user action, end to end?
- What did you decide *not* to build, and why?

---

## 1. What are the moving pieces, and how do they talk to each other?

The system is a three-tier web application composed of a **React Single-Page Application (SPA)**, a **stateless Spring Boot 3 REST API**, and a **serverless PostgreSQL database**:

- **Frontend Client (`frontend/` — React 18, TypeScript, Vite, Tailwind CSS):**
  - Renders the public editorial landing page (`/`), authentication view (`/login`), and role-scoped studio operations workspace (`/dashboard`, `/schedule`, `/classes`, `/instructors`, `/members`, `/bookings`, and `/audit-log`).
  - Manages JWT session state (`AuthContext`) and persistent light/dark theme preferences (`ThemeContext` via `localStorage`).
  - Communicates exclusively with the backend over HTTPS JSON REST endpoints (plus `text/csv` blob downloads for session attendance exports) via a centralized Axios client that attaches `Authorization: Bearer <token>` on every request and redirects to `/login` on `401 Unauthorized` responses.

- **Backend API (`backend/` — Java 17+, Spring Boot 3, Spring Security 6, Spring Data JPA/Hibernate):**
  - **Security & Filter Layer (`SecurityConfig`, `JwtAuthenticationFilter`, `JwtService`):** Validates JJWT `0.12.x` bearer tokens on every incoming request, enforces CORS for `FRONTEND_URL` (`https://atelier-studio-bookings.vercel.app`) and local dev origins, and applies defense-in-depth RBAC (`ROLE_STAFF` vs. `ROLE_INSTRUCTOR`) via URL matchers, `@EnableMethodSecurity` (`@PreAuthorize`), and service-level session ownership checks.
  - **REST Controllers & Global Error Envelope:** Exposes domain controllers (`AuthController`, `StudioClassController`, `ClassSessionController`, `BookingController`, `MemberController`, `UserController`, `DashboardController`) alongside a centralized `@RestControllerAdvice` (`GlobalExceptionHandler`) that normalizes validation failures (`400`), auth errors (`401`/`403`), missing routes (`404` via `NoResourceFoundException`), conflicts (`409`), and optimistic-lock contention into a consistent `{ timestamp, status, error, message }` JSON contract.
  - **Service & Concurrency Layer:** Separates non-transactional optimistic-lock retry coordination (`BookingService`) from isolated `@Transactional(propagation = Propagation.REQUIRES_NEW)` execution (`BookingTransactionExecutor`), using `@Version` on `ClassSession` to prevent last-spot overbooking and dynamically compose JPA `Specification` queries for paginated cross-session booking searches.
  - **Startup Seeder (`DataSeeder`):** Runs idempotently at boot (`userRepository.count() == 0`) to populate demo staff/instructor accounts, active and archived classes, upcoming sessions with co-instructors, active/expiring/expired members, and sample bookings with append-only `BookingHistory` records.

- **Relational Database (PostgreSQL 16):**
  - Persists six core tables (`users`, `studio_classes`, `class_sessions`, `class_session_co_instructors`, `members`, `bookings`, and `booking_history`) over a pooled TLS JDBC connection (`HikariCP` with `?sslmode=require`).

---

## 2. Where does each piece run?

- **Frontend Hosting — Vercel (`https://atelier-studio-bookings.vercel.app`):**
  - Built from `frontend/` via `npm run build` (`vite build`) into static HTML, CSS, and JS assets served from Vercel's global CDN.
  - Uses `vercel.json` SPA rewrites (`/(.*) -> /index.html`) so client-side React Router routes reload cleanly without server `404` errors, and injects `VITE_API_BASE_URL` at build time.

- **Backend Runtime — Render (`https://atelier-studio-api-uxp1.onrender.com`):**
  - Packaged via a multi-stage `backend/Dockerfile`: Stage 1 compiles the Spring Boot fat JAR using `maven:3.9-eclipse-temurin-17`, and Stage 2 runs the JAR inside a lightweight `eclipse-temurin:17-jre-alpine` container.
  - Configured via Render environment variables (`DB_URL`, `DB_USER`, `DB_PASS`, `JWT_SECRET`, `FRONTEND_URL`). Because it runs on Render's free tier, the container sleeps after 15 minutes of inactivity and wakes on demand (~30–50 seconds for the first request).

- **Database — Neon Serverless PostgreSQL (`ap-southeast-1`):**
  - Managed cloud PostgreSQL instance storing all relational data with automated TLS encryption, accessed solely by the Render backend over JDBC.

---

## 3. What is the request path for one representative user action, end to end?

**Representative Action:** A staff coordinator cancels a confirmed (`BOOKED`) reservation on a full session, triggering automatic FIFO promotion of the #1 waitlisted member and recording immutable audit history.

1. **User Interaction (React Frontend):**
   - On `/dashboard` or `/schedule`, the staff user opens a full session's **Roster & Attendance** drawer, clicks **Cancel** next to a `BOOKED` member, enters an optional reason note, and confirms.
   - The frontend dispatches `POST https://atelier-studio-api-uxp1.onrender.com/api/bookings/{bookingId}/cancel` with `{ "note": "Member called ahead" }` and header `Authorization: Bearer <staff_jwt>`.

2. **Edge, CORS & Security Verification (Spring Security):**
   - Render routes the HTTPS request into the Spring Boot container.
   - `CorsFilter` validates the `Origin: https://atelier-studio-bookings.vercel.app` header against `FRONTEND_URL`.
   - `JwtAuthenticationFilter` parses and verifies the JJWT signature, extracts `userId` and `ROLE_STAFF`, and populates `SecurityContextHolder`.
   - `SecurityFilterChain` and `@PreAuthorize("hasRole('STAFF')")` confirm the caller holds `ROLE_STAFF`.

3. **Transactional Execution & FIFO Waitlist Promotion (Service & JPA Layer):**
   - `BookingController` delegates to `BookingService.cancelBooking(bookingId, note, staffUserId)`, which invokes `BookingTransactionExecutor` inside a `REQUIRES_NEW` database transaction (retrying up to 3 times if `ObjectOptimisticLockingFailureException` occurs).
   - Inside PostgreSQL, Hibernate loads the target `Booking` and its parent `ClassSession` (`@Version`), verifies the booking is currently `BOOKED`, transitions it to `CANCELLED`, and inserts an immutable `BookingHistory` row (`oldStatus = BOOKED`, `newStatus = CANCELLED`, `changedByUser = staffUser`, `note`).
   - Because a confirmed seat was freed, the executor queries the earliest `WAITLISTED` booking for that session (`ORDER BY waitlist_position ASC, created_at ASC`), promotes it to `BOOKED` (`waitlistPosition = null`), re-indexes any remaining waitlisted rows (`1, 2, ...`), inserts a second `BookingHistory` row (`oldStatus = WAITLISTED`, `newStatus = BOOKED`, note indicating automatic waitlist promotion), and increments `ClassSession.version` on commit.

4. **Response & UI Reconciliation:**
   - The controller returns `200 OK` with the updated booking payload.
   - The React modal immediately re-fetches `GET /api/sessions/{sessionId}/bookings`, updates the live capacity bar (`bookedCount / capacity`), shows the promoted member under **Confirmed**, and updates the booking's **History** drawer with both chronological audit entries.

---

## 4. What did you decide *not* to build, and why?

- **Member Self-Service Portal & Online Payment Checkout:**
  - The domain is scoped specifically to internal studio operations (`STAFF` front-desk coordinators and `INSTRUCTOR` teachers). Adding public member sign-ups, password resets, or Stripe billing webhooks would introduce unnecessary surface area without improving core roster, waitlist, or attendance workflows.

- **Automated Email / SMS / Push Notifications:**
  - When a waitlisted member is promoted or a membership enters its 7-day expiry window, the system surfaces the state change immediately in the UI and audit log rather than integrating external SMTP/Twilio providers, keeping deployment self-contained and deterministic for reviewers.

- **Complex Calendar Recurrence Rules (RFC 5545 / "Every 2nd Tuesday"):**
  - `POST /api/sessions/recurring` intentionally supports clean weekly day-of-week recurrence (`daysOfWeek`) over a bounded 12-week (84-day) horizon with explicit `skipDates` and conflict reporting, avoiding complex RRULE parsing edge cases while covering real studio scheduling needs.

- **Heavy Third-Party Charting & UI Component Libraries:**
  - The dashboard's 8-week attendance trend chart and status/class breakdown bars are built with lightweight, responsive Tailwind/SVG components rather than bundling Chart.js or Recharts, keeping the Vite production bundle small and fast to load.