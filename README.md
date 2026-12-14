# Auth Program: sign up / sign in module

A full-stack authentication module with a **NestJS + MongoDB** API and a **React + TypeScript** client.

|              |                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| **Backend**  | NestJS 12 (ESM), Mongoose 9, argon2id, JWT, class-validator, nestjs-pino, @nestjs/throttler, helmet, Swagger |
| **Frontend** | React 19, Vite 8, TypeScript, React Router 7, react-hook-form + zod, Tailwind CSS 4                          |
| **Tests**    | Vitest everywhere: unit, Testing Library and Supertest e2e against an in-memory MongoDB                      |
| **CI**       | GitHub Actions: lint → typecheck → unit tests → e2e → build, for both apps                                   |

---

## Quick start

**Prerequisites:** Node.js 22+. For a database, any of these works:

- **No setup at all:** `npm run dev:memory` starts an in-memory MongoDB (data is lost on exit)
- a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster (copy its connection string)
- Docker: `docker compose up -d mongo`
- a local MongoDB installation

**Fastest path (no database, no .env):**

```bash
npm install && npm run install:all
npm run dev:memory     # in-memory MongoDB + API + web app
```

**With a real database:**

```bash
# 1. Install dependencies (backend and frontend are independent packages)
npm install            # root: dev runner + prettier
npm run install:all    # backend + frontend

# 2. Configure the API
cp backend/.env.example backend/.env
#    then edit backend/.env:
#    - MONGODB_URI        → your Atlas URI, or mongodb://localhost:27017/auth-app
#    - JWT_ACCESS_SECRET  → node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

# 3. Run both apps
npm run dev
```

- App: http://localhost:5173
- API: http://localhost:3000/api
- API docs (Swagger): http://localhost:3000/api/docs

> **npm version note:** the lockfiles were generated with npm 11. npm 10.9 has a resolver bug with this dependency graph (`Cannot read properties of null (reading 'edgesOut')`). If you hit it, use `npx npm@11 install` or upgrade with `npm i -g npm@11`.

## Scripts

Run from the repo root (or inside `backend/` / `frontend/` without the prefix):

| Command              | What it does                                                                         |
| -------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`        | API (watch mode) and web app together, using `MONGODB_URI` from `backend/.env`       |
| `npm run dev:memory` | Same, but against an in-memory MongoDB; a dev JWT secret is generated if none is set |
| `npm test`           | Unit tests for both apps                                                             |
| `npm run test:e2e`   | Backend e2e suite (downloads a MongoDB binary on first run, then needs no DB)        |

> The in-memory test database is pinned to **MongoDB 7.0** (`backend/package.json` → `config.mongodbMemoryServer`). MongoDB 8.x binaries don't start on Windows 10, and 7.0 matches the `mongo:7` image in `docker-compose.yml`. The binary is downloaded once and cached.
> | `npm run lint` / `npm run typecheck` | oxlint / `tsc --noEmit` for both apps |
> | `npm run build` | Production builds (`backend/dist`, `frontend/dist`) |

## API

All routes are prefixed with `/api`. Interactive docs are at `/api/docs`.

| Method | Path            | Auth             | Description                                                                                                                                     |
| ------ | --------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/auth/signup`  | none             | Create an account. Returns `{ accessToken, expiresIn, user }` and sets the refresh cookie. `400` on invalid input, `409` if the email is taken. |
| `POST` | `/auth/signin`  | none             | Sign in. Returns the same shape as signup. Any wrong credential gives a generic `401`.                                                          |
| `POST` | `/auth/refresh` | refresh cookie   | Rotates the refresh cookie and returns a new access token.                                                                                      |
| `POST` | `/auth/logout`  | refresh cookie   | Revokes the current session and clears the cookie (`204`).                                                                                      |
| `GET`  | `/users/me`     | **Bearer token** | **Protected.** Returns the current user's profile.                                                                                              |
| `GET`  | `/health`       | none             | Liveness check plus a MongoDB ping.                                                                                                             |

**Validation rules** (enforced by the API and mirrored in the UI):

- **Email:** a valid format, at most 254 characters. It is trimmed and lowercased.
- **Name:** 3 to 50 characters after trimming.
- **Password:** 8 to 128 characters, with at least one letter, one number and one special character. A special character is anything that isn't an ASCII letter or digit.

Every error uses the same response shape:

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": ["Password must contain at least one number"],
  "path": "/api/auth/signup",
  "timestamp": "…",
  "requestId": "…"
}
```

## How authentication works

```
 Browser (React)                         API (NestJS)                         MongoDB
 ───────────────                         ────────────                         ───────
 signup / signin  ── email+password ──►  validate → argon2id hash/verify  ──► users
                  ◄─ accessToken (body)   create session                  ──► sessions {userId, tokenHash, expiresAt}
                     refresh_token (httpOnly cookie, Path=/api/auth)

 GET /users/me    ── Bearer accessToken ─► JwtAuthGuard verifies signature + expiry

 page reload /    ── refresh cookie ────► find session by SHA-256(token), rotate atomically
 token expired    ◄─ new accessToken       old token dies, new cookie set
                     + new cookie

 logout           ── refresh cookie ────► delete session, clear cookie
```

- **Access token:** a JWT that lives 15 minutes and is held **in memory only**, never in localStorage, so an XSS bug can't steal a long-lived credential.
- **Refresh token:** 32 random bytes in an `httpOnly` cookie that is valid for 7 days. JavaScript can't read it, and it is sent only to `/api/auth/*`.
- **Sessions:** one document per signed-in device. Only a SHA-256 hash of the refresh token is stored. A TTL index removes expired sessions automatically.
- **Rotation and reuse detection:** every refresh issues a new token. If a token that was already rotated is presented later, it has probably leaked, so **all of that user's sessions are revoked**. A 10-second grace window keeps two tabs refreshing at the same moment from being mistaken for theft.
- The client deduplicates concurrent refreshes and retries the original request once after a `401`.

## Security and production readiness

- **Passwords:** hashed with argon2id. The 128-character maximum keeps hashing cost bounded.
- **User enumeration:** an unknown email still runs a hash verification against a dummy hash, so "no such user" and "wrong password" take the same time and return the same message.
- **Rate limiting:** 5 sign-in or sign-up attempts per minute per IP, 30 refreshes per minute, and 100 requests per minute globally. `trust proxy` is set so this works behind a load balancer.
- **Input handling:** the `ValidationPipe` uses `whitelist` and `forbidNonWhitelisted`, so unknown fields are rejected. Responses go through explicit DTOs, so hashes never leave the API.
- **Headers and CORS:** `helmet` sets the security headers. CORS is restricted to `FRONTEND_URL` with credentials.
- **Configuration:** the environment is validated with zod at boot, and the app fails fast with a readable error.
- **Logging:** structured logs from pino. Every request gets an ID (and `x-request-id` is echoed back). `authorization`, cookies and passwords are redacted. Output is pretty in development and JSON in production.
- **Errors:** a global exception filter returns one consistent error shape. A 500 is logged with its stack and returned with a generic message.
- **Health:** the `/api/health` endpoint is ready for container orchestrators.

### Deploying

- Build with `npm run build` and run `node backend/dist/main.js` with `NODE_ENV=production`. Serve `frontend/dist` as static files.
- **Same site (recommended):** serve the SPA and the API from one domain behind a reverse proxy (for example `/` → static files, `/api` → Nest). Keep `COOKIE_SAMESITE=strict`.
- **Different sites:** set `COOKIE_SAMESITE=none` (the cookie then becomes `Secure`, so HTTPS is required), set `FRONTEND_URL` on the API, and build the SPA with `VITE_API_URL=https://api.example.com/api`.
- Swagger is off when `NODE_ENV=production` unless `SWAGGER_ENABLED=true`.

## Project structure

```
backend/
  src/
    auth/        controller, service, DTOs, JWT guard, refresh-cookie helpers
    users/       user schema, service, GET /users/me (protected)
    sessions/    refresh-token sessions: create / rotate / revoke
    common/      exception filter, validation rules shared by the DTOs
    config/      env schema (zod)
    health/      terminus health check
    setup-app.ts HTTP pipeline (shared by main.ts and the e2e tests)
  test/          e2e specs (Supertest + mongodb-memory-server)
frontend/
  src/
    api/         fetch client (in-memory token, single-flight refresh)
    auth/        AuthContext, zod schemas mirroring the API rules
    routes/      ProtectedRoute / PublicOnlyRoute
    pages/       SignUp, SignIn, App ("Welcome to the application.")
    components/  form fields, password checklist, button, alerts
```

## Trade-offs and next steps

- **Rules exist in two places.** The validation rules are written in both apps instead of a shared package. That kept the build simple, and identical edge-case tests on both sides catch drift.
- **Reuse detection is limited.** It recognises the most recently rotated token per session. Older replays are simply rejected.
- **Not built (out of scope):** email verification, password reset, account lockout per account (only per-IP throttling), and a distributed throttler store such as Redis for multi-instance deployments.
