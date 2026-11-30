# SHEWings Employee Attendance Portal

Next.js portal connected to the Laravel WorkTrack-HRMS REST API (custom bearer-token auth).
The browser only talks to this portal's `/api/*` routes; the Laravel token lives in an encrypted HttpOnly cookie
and is never exposed to browser JavaScript. Time and all rules (late, duplicate check-in, holidays) come from Laravel.

## Run locally
1. Copy `.env.example` to `.env.local` if you do not already have a local env file.
2. Set `NEXT_PUBLIC_API_URL` and `BACKEND_API_URL` to
   `http://localhost:81/WorkTrack-HRMS/public/api`.
3. Keep `NEXT_PUBLIC_USE_PROXY=false`, set `COOKIE_SECURE=false` for local HTTP, and set
   `SESSION_SECRET` to a random value of at least 32 characters.

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

The portal sends Laravel requests from the Next.js server, so Laravel CORS is not needed for this setup. The Laravel
Bearer token is stored inside the portal's encrypted, HttpOnly session cookie; this is not Laravel Sanctum-cookie auth.
Do not replace the existing `SESSION_SECRET` in `.env.local` when updating the API URL.

## Vercel environment variables

Set these in **Project Settings → Environment Variables** for Production (and Preview if needed):

- `NEXT_PUBLIC_API_URL=http://crm.shewings.com/api`
- `BACKEND_API_URL=http://crm.shewings.com/api`
- `NEXT_PUBLIC_USE_PROXY=true` (HTTP backend must be reached through the same-origin `/api-proxy/*` rewrite from browsers)
- `SESSION_SECRET` — generate a unique random value of at least 32 characters; do not commit it
- `COOKIE_SECURE=true`
- `APP_TIMEZONE=Asia/Kolkata`

Redeploy after changing variables. The Vercel portal is HTTPS while Laravel is HTTP, so browser API-helper requests
must use the rewrite to avoid mixed content; the rewrite target is `BACKEND_API_URL`. Existing login and data routes
call Laravel server-side and do not make direct browser-to-HTTP requests.
Keep Laravel bearer-token authentication enabled. No `withCredentials`/Axios setting or Laravel Sanctum cookie is used
by the current flow.

For a future direct browser-to-Sanctum setup, Laravel must allow the exact portal origin with credentialed CORS
(`supports_credentials=true`, no wildcard origin), mark the frontend domain as stateful, and configure its session
cookie domain/HTTPS/SameSite settings. That is not required for this server-side proxy design.

## Laravel endpoints used
- POST   /api/v1/auth/token                           login (email, password)
- GET    /api/v1/auth/me                              profile
- DELETE /api/v1/auth/token                           logout
- GET    /api/v1/attendance/me                        history
- POST   /api/v1/employee/attendance/check-in|check-out
- GET    /api/v1/employee/attendance/summary?month=YYYY-MM
- GET    /api/v1/employee/attendance/policy
- GET/POST /api/v1/my-overtime-requests
- GET    /api/v1/overtime (admin dashboard)
- POST   /api/v1/overtime/credits (manual credit)
- PATCH  /api/v1/overtime/requests/{id}/approve|reject
- GET/POST /api/v1/employee/leave and /api/v1/intern/leave (role-specific)
- GET    /api/v1/time

Leave uploads use the controller's `document` field (`pdf`, `jpg`, `png`, `webp`, max 10 MB).
