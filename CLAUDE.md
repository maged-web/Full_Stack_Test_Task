# CLAUDE.md

Full-stack auth test task: sign up, sign in, protected welcome page. Graded on functionality, security, code quality, and **delivery speed** (a few hours). Keep it small, clean, and production-sensible. **No over-engineering.**

## Stack
- `backend/`: NestJS, TypeScript (strict), MongoDB via `@nestjs/mongoose`, `class-validator`, `@nestjs/config`, `@nestjs/jwt`, `argon2`, `helmet`, `@nestjs/throttler`, `nestjs-pino`, `@nestjs/swagger`, `cookie-parser`, `class-transformer`. ESM (relative imports end in `.js`), Vitest (`vi.fn()`), oxlint.
- `frontend/`: React + Vite + TypeScript (strict), `react-router-dom`, `react-hook-form` + `zod` + `@hookform/resolvers`, Tailwind v4 via `@tailwindcss/vite`. ESLint, Vitest + Testing Library (jsdom).
- Root: `docker-compose.yml` (mongo + api + web), `.github/workflows/ci.yml`, `README.md`, `AI.md`


## API contract (source of truth)
Base path `/api`. All errors: `{ statusCode, message: string | string[], error }` (array for validation errors).
- `POST /api/auth/signup` `{ email, name, password }` → 201 `{ user }` + sets auth cookie. 409 if email exists.
- `POST /api/auth/signin` `{ email, password }` → 200 `{ user }` + sets auth cookie. 401 `"Invalid email or password"` (same message for unknown email and wrong password).
- `POST /api/auth/logout` → 204, clears cookie.
- `GET /api/users/me` (protected) → 200 `{ user }`, 401 otherwise.
- `GET /api/health` → 200 `{ status, db }`, 503 if DB is down.
- `user` = `{ id, email, name, createdAt }`. Never return the password hash.

## Validation rules (must be identical FE and BE)
- email: valid format, max 254, trimmed, lowercased; unique index in DB
- name: trimmed, 3–50 chars
- password: 8–64 chars, ≥1 letter, ≥1 number, ≥1 special char
  regex: `^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$`
- These rules apply to signup. Signin only checks email format and a non-empty password (≤64), with no complexity regex.

## Auth design (decided — do not change without asking)
- JWT in **httpOnly** cookie, `SameSite=Lax`, `Secure` in production, expiry from env `JWT_EXPIRES_IN_SECONDS` (default 3600). No refresh tokens. `JWT_SECRET` ≥32 chars, HS256 only.
- Frontend calls the API via Vite dev proxy `/api` → same origin; `fetch` with `credentials: 'include'`. In production the web container (nginx) proxies `/api` to api; same origin, no CORS.
- Password hashed with argon2. Schema field `password` has `select: false`.
- Custom `JwtAuthGuard` (no passport). Rate-limit signin/signup.

## Conventions
- Backend: feature modules (`auth`, `users`, `health`). Controllers thin; logic in services. DTOs with class-validator. Global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Env validated at boot (fail fast). Handle Mongo duplicate key (11000) → 409.
- Frontend: `src/api/` (typed fetch client), `src/features/auth/` (schemas, forms, AuthContext), `src/pages/`, `src/components/`. `ProtectedRoute` + `GuestRoute`. Show field errors and API errors.
- Frontend routes: `/signin`, `/signup` (GuestRoute), `/` welcome (ProtectedRoute). The welcome page shows the exact text `Welcome to the application.`; any greeting goes in a separate element. Session is restored with `GET /api/users/me` on load; no global 401 interceptor. Validation constants are mirrored from `backend/src/common/validation.ts`.
- No `any`. No commented-out code. No new dependency without stating why.
- No repositories/CQRS/abstract base classes/generic layers. YAGNI.
- Vite dev proxy target for `/api` comes from `VITE_API_PROXY_URL` (defaults to `http://localhost:3000` in `.env.development` / `.env.example`), not hardcoded in `vite.config.ts`. This becomes the backend's container hostname in Docker.

## Commands
- backend: `npm run lint`, `npm run build`, `npm test`, `npm run test:e2e`
- frontend: `npm run lint`, `npm run build` (includes `tsc`), `npm test`
- Before saying a task is done: run lint + build + tests for the touched app and report the real output.

## Working rules
- Do only the current phase. Don't refactor unrelated code.
- Don't read `node_modules`, `dist`, lockfiles, or `coverage`.
- Keep replies short: what changed (files), what was verified, anything assumed.
- Never commit, push, or edit `.env` (only `.env.example`).
