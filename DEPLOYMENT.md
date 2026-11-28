# Deployment: attendance.shewings.com

## Hosting recommendation

GoDaddy **shared** hosting (cPanel/PHP) cannot run a Next.js server. Use one of:

1. **Vercel** (easiest): import the project, set env vars, add domain `attendance.shewings.com`. HTTPS automatic.
2. **VPS** (DigitalOcean / Hetzner / GoDaddy VPS) with Node 20+ and Nginx.
3. **GoDaddy cPanel "Setup Node.js App"**, only if your plan shows that option (check first).

Your Laravel API must be reachable over **HTTPS** from wherever the portal runs (e.g. `https://crm.shewings.com`).
If Laravel stays on `localhost`/XAMPP, the portal cannot reach it from the internet.

## Environment variables (set on the host, not in git)

```
NEXT_PUBLIC_API_BASE_URL=https://crm.shewings.com/api/v1
SESSION_SECRET=<48+ random chars>                    # node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
APP_TIMEZONE=Asia/Kolkata
COOKIE_SECURE=true

```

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
- An HTTPS frontend cannot call the current HTTP API from a browser: mixed-content rules block it. Enable HTTPS for `crm.shewings.com` before using direct browser requests; with the current server-to-server proxy, the browser mixed-content rule does not apply, but production API traffic should still use HTTPS.
- The session cookie is set by the portal on `attendance.shewings.com` (HttpOnly, Secure, SameSite=Lax). No cookie configuration is needed in Laravel.
- Make sure Laravel allows requests from the portal server's IP (firewall / WAF) if you restrict access.

## Connectivity check after deploy

```bash
curl -i -X POST https://crm.shewings.com/api/v1/auth/token -H "Accept: application/json"   # expect 422/401 JSON, not HTML/timeout
```
Then log in with a real employee, check in, and confirm the record appears in the CRM Attendance screen.
