# OAP — Occupancy Analytics Platform (MSUN Girls Dormitory)

Frontend web application for the Management of the Student Dormitory at Mindanao State University at Naawan (BSIT 3-A — Jonas M. Daligdig, Shaun Armand E. Porras, Ruby Jean E. Gabilan).

> **Note:** This is a frontend-only TypeScript + React prototype built for CCC 181 using SRS-aligned mock data persisted in browser `localStorage`—no external backend server or database is required.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Styling & UI:** Tailwind CSS v4, Lucide React
- **Routing & Charts:** React Router, Recharts
- **Quality & Tooling:** ESLint
- **Containerization & CI/CD:** Docker (`node:24-alpine` + `nginx:alpine`), GitHub Actions CI, Vercel CD

## Implemented Modules

- **Public Applicant Portal**
  - Live Dormitory Availability (`/`)
  - About & Facilities (`/about`)
  - Official 5-Section Application Form (`/apply`)
  - Application Confirmation (`/apply/confirmation`)
- **Authentication & Provisioning**
  - Role-based Login & First-Time Account Activation (`/login`)
- **Dormitory Management Dashboard (11 Modules)**
  1. Dashboard
  2. Student Management
  3. Applicant Management (with Scholars + Distance km prioritization & 5-section Review)
  4. Room & Bed Management (max 4 beds/room, 1st floor)
  5. Occupancy Monitoring
  6. Attendance Monitoring (Fingerprint/PIN logs + maintenance-only manual entry)
  7. Pass Slip Management
  8. Resident Monitoring
  9. Renewal Management (with consolidated Resident History decision support & editable renewal period)
  10. Analytics & Reports
  11. User Management
- **Student Dormer Portal**
  - Pass Slip Requests & Digital Pass Slip
  - Renewal Submission & Status
  - My Profile
  - Live Notifications

## Demo Accounts

Test credentials from `src/data/mockData.ts`:

| Role / Status | Email | Password | Notes |
| --- | --- | --- | --- |
| **Administrator** | `admin@msunaawan.edu.ph` | `demo-admin-123` | Full staff portal access including User Management |
| **Dormitory Personnel (Houseparent)** | `houseparent@msunaawan.edu.ph` | `demo-houseparent-123` | Operational portal access (no User Management) |
| **Dormer (Active)** | `juana.delacruz@msunaawan.edu.ph` | `demo-dormer-123` | Active resident account |
| **Dormer (Active — Ready for Renewal Demo)** | `leah.cruz@msunaawan.edu.ph` | `demo-dormer-123` | Active resident with no 2nd Sem renewal submitted yet |
| **Dormer (First-Time Activation)** | `patricia.reyes@msunaawan.edu.ph` | `MSUN-TEMP-2026` | Temporary password — use via "Activate your account" |

## Run Locally

Install dependencies and start the development server:

```bash
npm ci
npm run dev
```

The application will be available at `http://localhost:5173`.

Run linting and create a production build:

```bash
npm run lint
npm run build
```

## Run with Docker

- **Prerequisites:** Docker Desktop running.
- **Start the container:**

```bash
docker compose up --build -d
```

Access the app at `http://localhost:8080` (uses a multi-stage `Dockerfile` with `node:24-alpine` for building and `nginx:alpine` with `nginx.conf` for SPA routing).

- **Stop the container:**

```bash
docker compose down
```

## Deployment

- **Live Production URL:** `https://ccc181-oap-system-frontend.vercel.app`
- **CI/CD Pipeline:** GitHub Actions (`.github/workflows/ci.yml`) runs `npm ci`, `npm run lint`, and `npm run build` on Node 24 for every push and Pull Request; Vercel automatically generates Preview Deployments on PRs and deploys production on merges to `main`, with `vercel.json` handling SPA inner-page refreshes.
