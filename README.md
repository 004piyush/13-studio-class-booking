# Atelier Studio — Class & Booking System

Full-stack studio operations and class booking management system built with **Spring Boot 3 (Java 17+)**, **PostgreSQL**, and **React + Vite + Tailwind CSS**.

---

## Live Deployment

- **Frontend (Vercel):** [https://atelier-studio-bookings.vercel.app/](https://atelier-studio-bookings.vercel.app/)

> **Cold-Start Notice:** Hosted on Render's free tier—the first API request after 15 minutes of inactivity may take 30–50 seconds while the server wakes up.

---

## Repository Layout

- `backend/` — Spring Boot REST API, Spring Security (stateless JWT), Spring Data JPA, and startup demo data seeder.
- `frontend/` — React + TypeScript + Vite + Tailwind CSS operations console (`STAFF` & `INSTRUCTOR` views).
- `docs/` — Architecture, database schema, session plan, and design decisions.

---

## Prerequisites

- **Java 17+**
- **Maven** (or the included `./mvnw` / `mvnw.cmd` wrapper inside `backend/`)
- **PostgreSQL** (local instance or hosted, e.g., Neon)
- **Node.js 20+** and **npm**

---

## Local Setup

### 1. Backend (`backend/`)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a `.env` file inside `backend/` (Spring Boot loads `optional:file:.env[.properties]` automatically):
   ```env
   DB_URL=jdbc:postgresql://localhost:5432/studio_booking
   DB_USER=postgres
   DB_PASS=postgres
   JWT_SECRET=<your-256-bit-hex-or-base64-secret>
   FRONTEND_URL=http://localhost:5173
   # Optional comma-separated extra origins:
   # ALLOWED_ORIGINS=https://your-app.vercel.app
   ```

3. Start the Spring Boot server:
   - **Windows (PowerShell):**
     ```powershell
     .\mvnw.cmd spring-boot:run
     ```
   - **macOS / Linux:**
     ```bash
     ./mvnw spring-boot:run
     ```

   The API starts on `http://localhost:8080`. On an empty database, `DataSeeder` automatically creates demo users, classes, sessions, members, and edge-case bookings.

4. Run backend tests (uses in-memory H2 in PostgreSQL compatibility mode):
   ```powershell
   .\mvnw.cmd test
   ```

---

### 2. Frontend (`frontend/`)

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables (optional locally, defaults to `http://localhost:8080`):
   ```bash
   cp .env.example .env
   ```
   ```env
   VITE_API_BASE_URL=http://localhost:8080
   ```

4. Start the Vite development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173).

5. Build for production:
   ```bash
   npm run build
   ```
   `frontend/vercel.json` is included with SPA rewrite rules (`/(.*) -> /index.html`) for Vercel deployment.

---

## Demo Accounts & Seeded Fixtures

All seeded demo accounts share the password **`Password123!`** (with one-click autofill buttons for key roles on `/login`):

| Role | Name | Email | Password | Scope |
| :--- | :--- | :--- | :--- | :--- |
| **STAFF** | Alice Jenkins | `staff.alice@studio.com` | `Password123!` | Full studio operations, analytics dashboard, bookings, waitlists, members, classes, recurring generator, CSV export, and audit log |
| **STAFF** | Bob Miller | `staff.bob@studio.com` | `Password123!` | Full studio operations |
| **INSTRUCTOR** | Sarah Connor | `sarah.instructor@studio.com` | `Password123!` | Scoped to assigned sessions (primary & co-instructed), CSV attendance export, and attendance settlement |
| **INSTRUCTOR** | Marcus Aurelius | `marcus.instructor@studio.com` | `Password123!` | Scoped to assigned sessions, CSV attendance export, and attendance settlement |
| **INSTRUCTOR** | Elena Rostova | `elena.instructor@studio.com` | `Password123!` | Scoped to assigned sessions, CSV attendance export, and attendance settlement |

### Seeded Member Edge-Case Fixtures

- **Expired Members (for testing booking rejection):**
  - **Frank Castle** (`frank.castle@example.com`) — membership expired 15 days ago
  - **Grace Hopper** (`grace.hopper@example.com`) — membership expired 2 days ago
- **Expiring Soon (7-day alert window):**
  - **Hannah Abbott** (`hannah.abbott@example.com`, +3 days) & **Ian Malcolm** (`ian.malcolm@example.com`, +5 days)
- **Smart Alert Dismissal Fixture:**
  - **Julia Roberts** (`julia.roberts@example.com`, +4 days, `dismissed_for_expiry_date` already set to current expiry date)
