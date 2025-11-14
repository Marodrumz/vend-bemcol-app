
# Utility Token Purchase Monorepo

**Version snapshot (pinned, as of 2025‑11‑04):**
- Backend: express 5.1.0, prisma 6.18.0/6.18.0, zod 4.1.12, bcrypt 6.0.0, jsonwebtoken 9.0.2, helmet 8.0.0, cors 2.8.5, express-rate-limit 7.4.0, pino 9.5.0, pino-http 10.4.0, axios 1.7.9, nodemailer 6.9.16, pdfkit 0.15.0
- Tooling: typescript 5.8.3, ts-node-dev 2.0.0, jest 30.2.0, ts-jest 29.4.5
- Web: react 18.3.1, vite 6.1.0, react-router-dom 7.1.1, @tanstack/react-query 5.59.20, zustand 5.0.1, tailwindcss 4.1.16 (v4)
- Mobile (Expo SDK 54): expo 54.0.21 (React Native 0.81, React 19.1 per Expo matrix)

> Verified via official sources: express 5.1.0 (npm), prisma 6.18.0 (npm), zod 4.1.12 (npm), jsonwebtoken 9.0.2 (npm), axios 1.7.9 (npm), vite 6.1.0 (npm), react-router-dom 7.1.1 (npm), @tanstack/react-query 5.59.20 (site), zustand 5.0.1 (npm), tailwindcss 4.1.16 and @tailwindcss/vite 4.1.0 (docs), Expo SDK 54 (React Native 0.81, React 19.1) (Expo changelog).

## Monorepo Layout
```
backend/   # Node + Express + Prisma (PostgreSQL)
web/       # React 18 + Vite + Tailwind v4
mobile/    # Expo SDK 54 (React Native 0.81)
brands/    # brand palettes and prefix map
postman/   # Postman collection
.github/workflows/ci.yml  # CI
```

## Quick Start

### Requirements
- **Node.js 22 LTS** and npm 10+
- **PostgreSQL 14+** running locally with a database you can create
- Git (for Husky hooks)

### 1) Clone and install (all OS)

```sh
# Windows PowerShell
cd path\to\utility-token-monorepo
npm i

# macOS/Linux
cd /path/to/utility-token-monorepo
npm i
```

This installs Husky hooks automatically.

### 2) Backend: configure DB and run

Create DB:
```sh
# Windows PowerShell (psql)
psql -U postgres -c "CREATE DATABASE utility_tokens;"
# macOS/Linux
createdb utility_tokens
```

Copy env and set secrets:
```sh
cd backend
cp .env.example .env
# edit DATABASE_URL / secrets as needed
```

Migrate + generate + seed:
```sh
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

Run dev API:
```sh
npm run dev
# API on http://localhost:4000 ; health at /healthz
```

### 3) Web app (React 18 + Vite)

```sh
cd ../web
cp .env.example .env
# ensure VITE_API_BASE_URL=http://localhost:4000
npm run dev
# open http://localhost:5173
```

Steps:
- Register account, then login, then **Meter Lookup → Summary → Pay (Mock)**.
- You’ll be redirected to `/payment-return`, it confirms, vends, and shows **Token Result**.
- **Credit Meter** (mock) and **Receipt PDF** buttons are available.

### 4) Mobile (Expo)
```sh
cd ../mobile
# Set backend URL for device; use your machine IP if testing on real phone
# in app.json keep scheme: "myappscheme"
EXPO_PUBLIC_API_BASE_URL=http://<your-ip>:4000 npx expo start
```

Happy path:
- **Login** (use seeded admin account: admin@example.com / Admin123!).
- **Meter Lookup → Purchase → Pay**.
- Expo opens a web flow; it returns to `myappscheme://payment-return` and completes vend.

### Test Mode vs Paystack
- Local/offline: set `PAYMENT_PROVIDER=mock` (default). Works entirely offline.
- Paystack test: set `PAYMENT_PROVIDER=paystack` and add a test secret. Callback for web: `http://localhost:5173/payment-return`; for mobile we pass a deep link.

### Switch Vending to MMS
- Set `VENDING_PROVIDER=mms`, `MMS_BASE_URL`, `MMS_API_KEY`.
- Implement real mapping in `backend/src/adapters/vending/mms.ts` to match your MMS/MDMS/DisCo API.

## Security & Observability
- Helmet, CORS allowlist, rate-limits, Zod validation, centralized error shape: `{ error: { code, message, details? } }`.
- Pino HTTP logs, `/healthz` endpoint. Add Prometheus later (stub).
- JWT access (15m) & refresh (30d), refresh tokens stored hashed.

## Testing
- **Backend**: `cd backend && npm test`
- **Web unit**: `cd web && npm test`
- **Web e2e**: `cd web && npm run e2e` (requires running `npm run dev` in another terminal)

## CI/CD
- GitHub Actions runs lint → typecheck → test → build. See `.github/workflows/ci.yml`.

## Production (Ubuntu 22.04+)
1. Install Node 22 (nvm) and build essentials.
2. Install PostgreSQL and create DB user/db.
3. Clone repo and set envs.
4. `cd backend && npm ci && npm run prisma:deploy && pm2 start dist/index.js --name api`
5. `cd web && npm ci && npm run build && pm2 serve dist 5173 --name web --spa`
6. Nginx reverse proxy `your-domain` to web (5173) and `/api` to backend (4000).
7. Let’s Encrypt TLS with certbot.
8. Backups: `pg_dump` cron, pm2 logs rotation.
9. Zero-downtime: `pm2 reload api && pm2 reload web`.

## Branding System
- Edit `brands/brands.json` colors and logos. Place official logos in `web/public/brands/` and `mobile/assets/brands/`. Prefix detection is in `brands/prefix-map.json`.

## Release Notes
- All versions pinned exactly. To update, bump a package to a newer exact semver and verify locally, then in CI. Use conventional commits + tag.
