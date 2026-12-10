# Full-Stack Auth Test Task

![CI](https://github.com/maged-web/Full_Stack_Test_Task/actions/workflows/ci.yml/badge.svg)

Sign up, sign in, and a protected welcome page. NestJS + MongoDB backend, React + Vite frontend, httpOnly-cookie JWT auth.

## Prerequisites

- Node.js 22+ and npm (for running the apps outside Docker; `nestjs-pino` and the frontend's `jsdom`/`undici` test stack both require it)
- Docker and Docker Compose (for running everything together)

## Run everything with Docker Compose

1. Copy the backend env file and set a real secret:
   ```
   cp backend/.env.example backend/.env
   ```
   Edit `backend/.env` and set `JWT_SECRET` to a random string of at least 32 characters. The other values
   (`PORT`, `LOG_LEVEL`, `JWT_EXPIRES_IN_SECONDS`) can stay as-is; `MONGODB_URI` is overridden by
   `docker-compose.yml` to point at the `mongo` service, so its value in the file is ignored by Docker.
2. Start the stack:
   ```
   docker compose up --build
   ```
3. Open http://localhost — nginx serves the built frontend and proxies `/api` to the backend container, so
   both are same-origin and no CORS configuration is needed.

Services: `mongo` (internal only, with a healthcheck), `api` (NestJS, internal only), `web` (nginx + static build, port 80).

## Run in dev mode (without Docker)

Backend:
```
cd backend
cp .env.example .env   # set JWT_SECRET to 32+ random characters
npm install
npm run start:dev
```
Needs a MongoDB instance reachable at `MONGODB_URI`. The compose file does not publish Mongo's port, so for
dev either use a local MongoDB or run a throwaway one bound to loopback:
```
docker run -d --name auth-mongo-dev -p 127.0.0.1:27017:27017 mongo:7
```

Frontend:
```
cd frontend
cp .env.example .env.development   # already checked in with a sensible default
npm install
npm run dev
```
The Vite dev server proxies `/api` to `VITE_API_PROXY_URL` (defaults to `http://localhost:3000`).

## Environment variables

Never commit real values — only `.env.example` files are checked in.

| File | Variable | Purpose |
|---|---|---|
| `backend/.env` | `NODE_ENV` | `development` / `production` / `test` |
| `backend/.env` | `PORT` | API port (default 3000) |
| `backend/.env` | `MONGODB_URI` | Mongo connection string |
| `backend/.env` | `JWT_SECRET` | HS256 signing secret, **32+ chars** |
| `backend/.env` | `JWT_EXPIRES_IN_SECONDS` | Cookie/token lifetime (default 3600) |
| `backend/.env` | `LOG_LEVEL` | pino log level |
| `frontend/.env.development` | `VITE_API_PROXY_URL` | Dev-only proxy target for `/api` |

## API summary

Base path `/api`. Errors: `{ statusCode, message, error }` (`message` is an array for validation errors).

| Method & path | Auth | Body | Success | Notes |
|---|---|---|---|---|
| `POST /api/auth/signup` | – | `{ email, name, password }` | 201 `{ user }` + cookie | 409 if email taken |
| `POST /api/auth/signin` | – | `{ email, password }` | 200 `{ user }` + cookie | 401 `"Invalid email or password"` for either unknown email or wrong password |
| `POST /api/auth/logout` | – | – | 204, clears cookie | |
| `GET /api/users/me` | cookie | – | 200 `{ user }` | 401 if not authenticated |
| `GET /api/health` | – | – | 200 `{ status, db }` | 503 if the DB is down |

`user` = `{ id, email, name, createdAt }` — the password hash is never returned.

## Design decisions & trade-offs

- **httpOnly cookie, no refresh tokens.** The JWT lives in an httpOnly, `SameSite=Lax` cookie (`Secure` in
  production) with a fixed expiry from `JWT_EXPIRES_IN_SECONDS`. There is no refresh flow: when the token
  expires, the user signs in again. This keeps the auth surface small for a task of this scope, at the cost
  of users needing to re-authenticate instead of getting a silent refresh.
- **Same error message for unknown email vs. wrong password.** Both cases return 401 `"Invalid email or
  password"` on signin, so sign-in never reveals whether an email address is registered.
- **Account enumeration via signup is an accepted trade-off.** Signup returns 409 when the email already
  exists, so a caller can probe for registered emails there. This keeps the UX clear ("an account with this
  email already exists") and is limited by the 10 requests/minute/IP rate limit on signup. Avoiding it
  would require email verification, which is out of scope.
- **No global 401 interceptor on the frontend.** Session state is restored once via `GET /api/users/me` on
  app load. A 401 from that call simply means "not signed in" and routes to `/signin`; later 401s from other
  calls are handled locally by whichever request triggered them rather than through a global redirect, which
  keeps the auth logic easy to follow for an app this size.
- **nginx same-origin proxy in production.** The `web` container serves the built frontend and proxies `/api`
  to the `api` container by its Docker service hostname. Frontend and backend are therefore always
  same-origin in production, so no CORS headers or configuration are needed anywhere.
