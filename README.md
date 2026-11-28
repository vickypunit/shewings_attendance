# SHEWings Employee Attendance Portal

Next.js portal connected to the Laravel WorkTrack-HRMS REST API (custom bearer-token auth).
The browser only talks to this portal's `/api/*` routes; the Laravel token lives in an encrypted HttpOnly cookie
and is never exposed to browser JavaScript. Time and all rules (late, duplicate check-in, holidays) come from Laravel.

## Run locally
    cp .env.example .env.local     # set NEXT_PUBLIC_API_BASE_URL, SESSION_SECRET, COOKIE_SECURE=false (http only)
    npm install
    npm run dev                    # http://localhost:3000

The portal sends Laravel requests from the Next.js server, so Laravel CORS is not needed for this setup. Laravel tokens stay in an encrypted HttpOnly cookie and are never returned to browser JavaScript.

## Laravel endpoints used
- POST   /api/v1/auth/token                           login (email, password)
- GET    /api/v1/auth/me                              profile
- DELETE /api/v1/auth/token                           logout
- GET    /api/v1/attendance/me                        history
- POST   /api/v1/employee/attendance/check-in|check-out
- GET    /api/v1/employee/attendance/summary?month=YYYY-MM
- GET    /api/v1/employee/attendance/policy
- GET/POST /api/v1/employee/leave and /api/v1/intern/leave (role-specific)
- GET    /api/v1/time

Leave uploads use the controller's `document` field (`pdf`, `jpg`, `png`, `webp`, max 10 MB).
