# Submission

## Links

- **GitHub repository:** https://github.com/004piyush/13-studio-class-booking
- **Live application (Frontend):** https://atelier-studio-bookings.vercel.app/
## Notes for the reviewer

- **Render Free-Tier Cold Start:** The Spring Boot API is hosted on Render's free tier—the first API request after 15 minutes of inactivity may take 30–50 seconds while the server wakes up. Subsequent requests are fast.
- **Seeded Edge-Case Fixtures:**
  - **Expired Members:** **Frank Castle** (`frank.castle@example.com`, expired 15 days ago) and **Grace Hopper** (`grace.hopper@example.com`, expired 2 days ago) are seeded to test expired-membership booking rejection (`400 Bad Request`).
  - **Full + Waitlisted Session:** *Power Pilates Reformer* today at `14:00` (3/3 booked, 2 waitlisted, primary Marcus + co-instructor Sarah) demonstrates automatic FIFO waitlist promotion on cancellation.
  - **Settled Past Session:** *Vinyasa Flow Yoga* today at `07:00` demonstrates `ATTENDED` and `NO_SHOW` outcomes.
  - **7-Day Expiry Alert & Smart Dismissal:** Hannah Abbott (+3d) and Ian Malcolm (+5d) appear in the expiry alert banner, while Julia Roberts (+4d) has `dismissed_for_expiry_date` set until renewed.

## Demo credentials

All seeded accounts share the password **`Password123!`**:

| Role | Name | Email | Password |
|------|------|-------|----------|
| STAFF | Alice Jenkins | `staff.alice@studio.com` | `Password123!` |
| STAFF | Bob Miller | `staff.bob@studio.com` | `Password123!` |
| INSTRUCTOR | Sarah Connor | `sarah.instructor@studio.com` | `Password123!` |
| INSTRUCTOR | Marcus Aurelius | `marcus.instructor@studio.com` | `Password123!` |
| INSTRUCTOR | Elena Rostova | `elena.instructor@studio.com` | `Password123!` |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Axios | Fast SPA builds, strict API typing, responsive operations console with zero external chart bloat |
| Backend | Java 17, Spring Boot 3, Spring Security (Stateless JWT), Spring Data JPA | Strong transactional boundaries, method + HTTP RBAC enforcement, and SQL `Specification` pagination |
| Database | PostgreSQL (Neon) & H2 (PostgreSQL mode for tests) | Relational integrity, indexed foreign keys, append-only history constraints, and fast isolated integration tests |
| Hosting | Vercel (Frontend), Render (Backend), Neon (Database) | Simple Git-connected deployments across separate origins with CORS and environment-driven config |

## Goal checklist

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Authentication & Server-Side RBAC | Done | Stateless JWT (`STAFF` vs `INSTRUCTOR`) enforced in `SecurityConfig`, `@PreAuthorize`, and service-level instructor ownership checks |
| 2 | Class Catalog & Soft Archiving | Done | `StudioClass` CRUD + `/archive` and `/unarchive`, blocking new sessions on archived classes while preserving history |
| 3 | Session Scheduling, Edit, Delete & Co-Instructors | Done | Single & weekly recurring scheduling with overlap checks, `PUT /api/sessions/{id}` (clean co-instructor replacement & capacity guard), and `DELETE /api/sessions/{id}` (blocks settled attendance with 400, cancels active bookings with history) |
| 4 | Concurrency-Safe Bookings, FIFO Waitlist & Attendance Settlement | Done | `@Version` optimistic retry loop, expired membership rejection, automatic waitlist overflow & FIFO promotion, and post-start attendance settlement (`ATTENDED` / `NO_SHOW`) |
| 5 | Post-Creation Co-Instructors & Instructor Scoping | Done | Multi-select co-instructors on create and edit; instructors only see/settle/export sessions where they are primary or co-instructor |
| 6 | Global Bookings Search, Filters, Sorting & Pagination | Done | `GET /api/bookings` using `JpaSpecificationExecutor` + `Pageable` in SQL with search, status, class filter, sorting, and pagination UI |
| 7 | CSV Attendance Export | Done | `GET /api/sessions/{id}/attendance/export` returning UTF-8 CSV ordered by status & waitlist position, accessible to `STAFF` and assigned `INSTRUCTOR`s |
| 8 | Operations & Analytics Dashboard | Done | `GET /api/dashboard/summary` with 4 KPI cards, Bookings by Status, Performance by Class, and 8-Week Attendance Trend bar chart |
| 9 | Immutable Audit Trail & Staff Timeline Notes | Done | Strictly append-only `BookingHistory` (`updatable=false`, `Repository` without delete/update) + `POST /api/bookings/{id}/notes` in the Booking History drawer |
| 10 | Member Lifecycle & Smart 7-Day Expiry Alert Dismissal | Done | Member CRUD, renewal, and `dismissed_for_expiry_date` (`DATE`) suppression that automatically resurfaces after renewal enters the next 7-day window |

## How much time did you actually spend?

~16 hours across schema/security setup, transactional booking & waitlist engine, analytics & search APIs, React UI, and deployment configuration.

## What would you do next, with another 12 hours?

- Add Flyway or Liquibase versioned database migrations instead of relying on Hibernate `ddl-auto=update`.
- Add Playwright end-to-end tests covering full UI flows against a running backend and PostgreSQL container.
- Add background email/webhook notifications when a waitlisted member is promoted to `BOOKED`.

## What are you least happy with in this codebase, and why?

- `ClassSessionService` and `SchedulePage.tsx` carry several modal/scheduling responsibilities in single files; splitting `SchedulePage` modals into dedicated components (as done for `EditSessionModal` and `DeleteSessionModal`) would keep them even smaller.
- Using Hibernate `ddl-auto=update` in production is convenient for rapid iteration, but explicit Flyway migrations would make schema evolution and partial unique indexes safer across deployments.
