# Plan

Answer each of these, in your own words.

## How did you break the work into sessions?

I broke the build into 7 focused vertical slices, each ending with a working, testable milestone and incremental Git commits:

- **Session 1 — Database Schema, Spring Boot Scaffold & Core Entities:** Initialize the Maven backend, configure Neon PostgreSQL via environment variables, and model all 6 core entities (`User`, `StudioClass`, `ClassSession`, `Member`, `Booking`, `BookingHistory`) with optimistic locking (`@Version`) and append-only audit constraints.

- **Session 2 — Authentication, Role-Based Access Control & Demo Seeder:** Implement stateless JWT authentication, BCrypt password hashing, role enforcement (`STAFF` vs. `INSTRUCTOR`), and an idempotent startup seeder with realistic classes, sessions, members, and edge-case bookings.

- **Session 3 — Class Catalog & Session Scheduling APIs:** Build CRUD endpoints for `StudioClass` (including soft-archiving) and `ClassSession` (supporting co-instructors and capacity tracking), plus validation preventing instructors from modifying classes or schedules.

- **Session 4 — Booking Lifecycle, Concurrency, Waitlist & Audit Trail:** Implement transactional booking creation, automatic capacity-to-waitlist overflow, cancellation with automatic FIFO waitlist promotion, attendance/no-show marking, and immutable `BookingHistory` logging on every transition.

- **Session 5 — Search/Filters, Recurring Sessions & Smart Expiry Alerts:** Add multi-criteria schedule filtering (date range, instructor, discipline, availability), weekly recurring session generation with conflict/holiday skip reporting, and the 7-day membership expiry banner with `dismissed_for_expiry_date` persistence.

- **Session 6 — React Frontend, Product Landing Page & Initial Cloud Deployment:** Build the React UI (Staff vs. Instructor views, product landing page, light/dark themes, Today's Operations dashboard, booking & history modals, and Instructors Directory), configure CORS, and deploy to Render + Vercel + Neon.

- **Session 7 — Full-Stack Audit Closure, Analytics Dashboard & Production Polish:** Close all remaining functional and security gaps identified during end-to-end peer review: restrict `/api/members/**` strictly to `STAFF`, return structured `404` JSON on unknown API routes, add post-creation session edit/delete and co-instructor updates, add session CSV attendance export, build the cross-session Bookings List (`/bookings`) with search/filters/sorting/pagination and staff timeline notes, implement the Dashboard KPIs and 8-week attendance trend chart (`/dashboard`), and document Render free-tier cold-start behavior.

---

## What order did you build in, and why that order?

I built **bottom-up from data invariants to business transactions to UI, finishing with a full-stack audit pass**, rather than starting with screens:

1. **Schema & Entities First:** Core domain rules—such as preventing double-booking under concurrency (`@Version`), preserving historical records when classes are archived, and storing `dismissed_for_expiry_date` instead of a boolean flag—depend directly on table relationships and database constraints. Getting the schema right first prevents cascading rewrites later.

2. **Security & Seeder Second:** Putting JWT auth, role checks, and seeded test accounts (`STAFF` and `INSTRUCTOR`) in place early means every API endpoint built afterward can be tested immediately with real role permissions and realistic edge cases (full sessions, waitlists, expired/expiring memberships).

3. **Core Transactions Before Convenience Features:** Booking state transitions, waitlist promotion, and append-only `BookingHistory` are the highest-risk logic in the app. Completing and testing them before recurring session generation or search filters ensures bulk operations reuse proven single-session rules.

4. **Frontend & Initial Deployment Fourth:** Once the REST API contract and error responses were stable, the React frontend was wired directly to live endpoints without mock-data drift and deployed to Vercel and Render.

5. **Post-Deployment Audit & Analytics Closure Last (Session 7):** With the full system live, conducting a rubric-by-rubric peer review uncovered subtle gaps (instructor access to `/api/members`, generic `500`s on unknown routes, missing post-creation co-instructor editing, CSV export, cross-session bookings pagination, staff notes, and 8-week analytics). Fixing them in one cohesive final sweep ensured 100% requirement coverage before final submission.

---

## What did you estimate versus what it actually took?

| Session | Scope | Estimated | Actual | Notes / Variance |
| :--- | :--- | :---: | :---: | :--- |
| **Session 1** | Repo setup, Neon DB config, Spring Boot scaffold & JPA entities | 2.0 hrs | 2.5 hrs | Spent extra ~30 mins resolving Windows `mvn` PATH hang in agent terminal (switched to `mvnw.cmd`) and stripping `channelBinding` from Neon JDBC URL. |
| **Session 2** | Spring Security, JWT auth, RBAC & demo data seeder | 2.0 hrs | ~3.0 hrs | Built Spring Data repositories, JJWT 0.12.x stateless filter chain (`STAFF` vs. `INSTRUCTOR` RBAC), `/api/auth/login` & `/me`, `@RestControllerAdvice` error envelope, `JwtServiceTest`, and idempotent `DataSeeder` with edge-case bookings. |
| **Session 3** | StudioClass & ClassSession CRUD + soft-archive logic | 2.0 hrs | ~2.5 hrs | Built `StudioClass` & `ClassSession` CRUD, soft-archiving, room/instructor overlap checks, and capacity guards; caught and fixed missing `@EnableMethodSecurity` during Postman negative RBAC testing. |
| **Session 4** | Booking concurrency (`@Version`), waitlist promotion & `BookingHistory` | 3.0 hrs | ~2.5 hrs | Separated `BookingService` retry coordinator from `REQUIRES_NEW` `BookingTransactionExecutor`, wired capacity-to-waitlist overflow, atomic FIFO promotion + position re-indexing, instructor ownership checks on attendance, and immutable `BookingHistory` audit logging; verified via unit/concurrency tests and Postman. |
| **Session 5** | Schedule filters, recurring session generator & smart expiry alerts | 2.5 hrs | ~2.0 hrs | Built `Member` CRUD, renewal & `dismissed_for_expiry_date` alert dismissal endpoints, and weekly recurring session generator with holiday/conflict skip reporting. |
| **Session 6** | React UI, Landing Page, Today's Ops dashboard & initial Render/Vercel deploy | 3.5 hrs | ~3.0 hrs | Built React + Vite + Tailwind app, Landing Page (`/`), Light/Dark theme toggle, Instructors Directory, timestamp-aware upcoming filters, and resolved Render's `maven-wrapper.jar` Docker build issue via multi-stage Maven build. |
| **Session 7** | RBAC member lockdown, 404 routing, session edit/delete, CSV export, All Bookings, staff notes & 8-week analytics | — *(Added)* | ~2.5 hrs | Added during final review audit to close all remaining functional/security gaps: locked `GET /api/members/**` to `STAFF`, mapped unknown routes to `404`, added `PUT/DELETE /api/sessions/{id}`, CSV roster export, paginated `/bookings` view, `POST /api/bookings/{id}/notes`, Dashboard KPIs + 8-week chart, and cold-start docs. |
| **Total** | **End-to-End Delivery** | **15.0 hrs** | **~18.0 hrs** | Added ~4.0 hrs across Session 6 multi-stage Docker/CORS setup and Session 7 full-stack audit closure. |

---

## What did you cut when you ran short?

- **Cut from initial scope (intentional MVP boundaries):**

  - **Automated email/SMS notifications** on waitlist promotion or membership expiry (kept alerts in-app via the Today's Operations dashboard to focus on stateful dismissal logic).

  - **Member self-service portal & payment gateway integration** (the system is scoped specifically for internal studio `STAFF` and `INSTRUCTOR` operations).

  - **Complex recurrence rules** like "every 2nd Tuesday of the month" (focused on clean weekly recurrence across a date range with explicit conflict reporting).

- **Deferred from Session 6 and recovered in Session 7:**

  - **Cross-session bookings directory, CSV attendance export, staff timeline notes, and 8-week dashboard analytics** were initially trimmed during Session 6 to get the core deployment live quickly, then fully implemented and shipped in **Session 7** after end-to-end review.