# MediSlot – Clinic Appointment Booking System

ITUE301 (Advanced Web Development Frameworks) — Set B Practical Examination Implementation.  
Built with React (Vite), Express.js, MongoDB/Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `node-cache` (60s TTL), and Node.js `EventEmitter`.

## Requirements
- Node.js 18+ (tested on Node v25.7.0)
- MongoDB running locally on `mongodb://127.0.0.1:27017/medislot`
- npm

## Setup & Run Instructions

### 1. MongoDB Setup
Ensure the MongoDB server (`mongod`) is running locally on port `27017` (`mongodb://127.0.0.1:27017/medislot`).

### 2. Backend
```bash
cd backend
cp .env.example .env
# Edit .env and set MONGO_URI, JWT_SECRET, and PORT
npm install
npm run seed
npm start
# Or: node server.js
```
Backend runs at `http://localhost:5000`.  
To run the automated backend verification suite:
```bash
cd backend
npm test
```

### 3. Frontend
In another terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.  
To build the production bundle:
```bash
cd frontend
npm run build
```

## Default Seeded Data
`npm run seed` seeds 3 doctors (with one unavailable: `Dr. Meera Desai`) and a demo doctor user:
- **Doctor login:** `doctor@medislot.test` / `Doctor@123` (role: `doctor`)
- **Patient registration:** Available on the `/` login page (always assigns role `patient`).

## REST API Endpoints (`/api/v1`)
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | Public | Register a patient (`bcrypt` hash, role always `patient`) |
| POST | `/api/v1/auth/login` | Public | Verify password, issue 1h JWT containing `id` and `role` |
| GET | `/api/v1/doctors` | Public | List doctors with fees (`node-cache` 60s TTL, `X-Cache` header) |
| PATCH | `/api/v1/doctors/:id` | Doctor | Toggle `isAvailable` and invalidate `doctors:all` cache |
| POST | `/api/v1/appointments` | Patient | Book appointment, compute fee, emit `appointment-booked` |
| GET | `/api/v1/appointments` | Doctor | List all appointments with populated patient & doctor names |
| GET | `/api/v1/appointments/my` | Patient | List logged-in patient's appointments (newest first, populated doctor) |
| PATCH | `/api/v1/appointments/:id/cancel` | Owner only | Cancel `booked` appointment (`403` if not owner) |
| PATCH | `/api/v1/appointments/:id/status` | Doctor | Advance status: `booked → checked-in → in-consultation → completed` |

All protected endpoints require `Authorization: Bearer <token>`.

## Task 2: Lazy Loading & Bundle-Size Comparison
`DoctorPanel` is code-split using `React.lazy(() => import('./pages/DoctorPanel'))` and `<Suspense fallback={<main className="page">Loading doctor tools…</main>}>`.

| Build Variant | Main JS Bundle | Gzip Size | Lazy Chunk (`DoctorPanel`) |
| --- | --- | --- | --- |
| Before lazy loading | `dist/assets/index-wTVOHUTZ.js` — `252.51 kB` | `79.40 kB` | None (`0 kB`) |
| After lazy loading (`React.lazy` + `Suspense`) | `dist/assets/index-Dc2t50to.js` — `251.64 kB` | `79.67 kB` | `dist/assets/DoctorPanel-BTFLyg3E.js` — `3.32 kB` (`1.19 kB` gzip) |

## Task 3: Richardson Maturity Model
MediSlot reaches **Level 2** of the Richardson Maturity Model because it exposes distinct resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments/:id/cancel`) using proper HTTP verbs (`GET`, `POST`, `PATCH`) and semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not reach Level 3 because responses return plain JSON without HATEOAS hypermedia links/controls for state transitions.

## Task 5(b): `GET /api/v1/doctors` Cache Response-Time Evidence
Measured against local Express + MongoDB with `node-cache` (`stdTTL: 60`s) and cache invalidation on `PATCH /api/v1/doctors/:id`:

| Run # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| --- | --- | --- |
| 1 | `6.32 ms` | `3.20 ms` |
| 2 | `4.33 ms` | `1.44 ms` |
| 3 | `5.61 ms` | `1.75 ms` |
| **Average** | **`5.42 ms`** | **`2.13 ms`** |

**Interpretation:** Cache hits are ~2.54x faster than cache misses (`2.13 ms` vs `5.42 ms`) because `node-cache` serves the serialized doctor list directly from process RAM instead of executing a MongoDB query and network round-trip.

## Task 5(c): Event-Driven Asynchronous Reminder Logs
Observed server console output showing `POST /api/v1/appointments` returning `201` in `15 ms` before the 2-second simulated SMS reminder finishes:
```text
[REMINDER] start 2026-12-08T08:59:21.477Z appointment=MS1796720361473672
[POST] [/api/v1/appointments] [201] [15 ms]
[REMINDER] done 2026-12-08T08:59:23.492Z appointment=MS1796720361473672 doctor=Dr. Asha Patel date=2026-12-10 slot=12:00
```

## Task 5(d): Scaling Analysis (3 Backend Instances Behind a Load Balancer)
With 3 backend instances behind a load balancer, in-process `node-cache` becomes inconsistent across instances (one instance invalidating on `PATCH` leaves stale caches on the other two), and the in-process `EventEmitter` only triggers listeners inside the instance that handled the request (losing or duplicating background reminders if that process restarts). Furthermore, a read-then-write slot-clash check (`findOne` then `create`) creates a race condition where two concurrent requests on different instances both pass the clash check and double-book the same slot. To preserve **stateless service design**, replace `node-cache` with a shared distributed cache like **Redis**, replace `EventEmitter` with a durable message broker/queue (e.g., **RabbitMQ**, **BullMQ/Redis**, or **Kafka**), and enforce slot uniqueness atomically in MongoDB using a **partial unique index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` with `partialFilterExpression: { status: { $ne: 'cancelled' } }` (or a MongoDB transaction).

## Security
- Never commit `.env` (`.gitignore` excludes `.env` and `.env.*`, keeping `.env.example`).
- Passwords are hashed with `bcryptjs` and excluded by default (`select: false`).
