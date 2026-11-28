# Deployment: attendance.shewings.com

## Hosting recommendation

GoDaddy **shared** hosting (cPanel/PHP) cannot run a Next.js server. Use one of:

1. **Vercel** (easiest): import the project, set env vars, add domain `attendance.shewings.com`. HTTPS automatic.
2. **VPS** (DigitalOcean / Hetzner / GoDaddy VPS) with Node 20+ and Nginx.
3. **GoDaddy cPanel "Setup Node.js App"**, only if your plan shows that option (check first).

Your Laravel API must be reachable from the Vercel server. The current backend is `http://crm.shewings.com`;
because the portal runs on HTTPS, browser API-helper requests must use the same-origin rewrite rather than call it
directly. Server-side Laravel requests can reach it, but HTTP does not encrypt that server-to-server traffic; enabling
HTTPS on the backend is recommended when available. A backend left on `localhost`/XAMPP cannot be reached from Vercel.

## Environment variables (set on the host, not in git)

```
NEXT_PUBLIC_API_URL=http://crm.shewings.com/api
BACKEND_API_URL=http://crm.shewings.com/api
NEXT_PUBLIC_USE_PROXY=true
SESSION_SECRET=<unique random value, at least 32 characters>
APP_TIMEZONE=Asia/Kolkata
COOKIE_SECURE=true
```

Generate `SESSION_SECRET` locally with
`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` and add it only to Vercel's
Environment Variables. The deployed portal uses the Laravel Bearer token stored in its own encrypted HttpOnly cookie;
it does not use Laravel Sanctum cookies or require Axios `withCredentials`.

## DNS

Add a record for `attendance` pointing to your host (Vercel gives the exact CNAME; for a VPS add an A record to its IP).

## VPS + Nginx example

```bash
npm ci && npm run build
# standalone output:
cp -r public .next/standalone/public && cp -r .next/static .next/standalone/.next/static
cd .next/standalone && PORT=3000 node server.js     # run under pm2 or systemd
```

Nginx server block proxying `attendance.shewings.com` to `127.0.0.1:3000`, then `sudo certbot --nginx -d attendance.shewings.com` for HTTPS.

## CORS and cookies

- The browser only talks to the portal's own domain. The **server** calls Laravel, so **no CORS change is needed on Laravel** for this implementation.
- If you later change the app to call Laravel directly from browser JavaScript, set `config/cors.php` to cover `api/*`, allow only your frontend origin (for example `https://attendance.shewings.com`), allow `GET`, `POST`, `DELETE`, and `OPTIONS`, and allow the `Accept`, `Content-Type`, and `Authorization` headers. No wildcard origin is needed.
- An HTTPS frontend cannot call an HTTP API directly from a browser: mixed-content rules block it. `NEXT_PUBLIC_USE_PROXY=true` routes browser API helper calls through `/api-proxy/*`; the rewrite destination is `BACKEND_API_URL`. Existing login and data calls already run server-side, so they do not trigger browser mixed-content restrictions. Prefer HTTPS for `crm.shewings.com` to encrypt server-to-server API traffic.
- The session cookie is set by the portal on `attendance.shewings.com` (HttpOnly, Secure, SameSite=Lax). No cookie configuration is needed in Laravel.
- Make sure Laravel allows requests from the portal server's IP (firewall / WAF) if you restrict access.

## Connectivity check after deploy

```bash
curl -i -X POST http://crm.shewings.com/api/v1/auth/token -H "Accept: application/json"   # expect 422/401 JSON, not HTML/timeout
```
Then log in with a real employee, check in, and confirm the record appears in the CRM Attendance screen.
