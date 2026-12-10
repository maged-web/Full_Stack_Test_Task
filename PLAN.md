# Backend implementation plan (auth test task)

## Context
`backend/` is a fresh Nest 12 scaffold: **ESM** (`"type": "module"`, relative imports end in `.js`), **Vitest**, **oxlint**, `strict: true`. It only holds the sample `AppController`/`AppService`. This plan covers the backend for the CLAUDE.md contract (signup, signin, logout, me, health). It was approved with the user's changes, and all flags were accepted.

**Deliverables of this step (no implementation yet):**
1. Save this plan as `PLAN.md` at the repo root.
2. Update `CLAUDE.md` (exact edits listed at the end).

## File tree: `backend/src`
```
src/
  main.ts                          bootstrap: create app with pino logger (bufferLogs), call configureApp, trust proxy in prod, enableShutdownHooks, listen on PORT
  app.setup.ts                     configureApp(app): prefix 'api', helmet, cookie-parser, ValidationPipe({whitelist, forbidNonWhitelisted, transform}), exception filter, Swagger at /api/docs (off in production). Shared by main.ts and e2e tests
  app.module.ts                    ConfigModule.forRoot({isGlobal, validate}), LoggerModule.forRootAsync (redacts cookie/auth headers), MongooseModule.forRootAsync, ThrottlerModule + ThrottlerGuard with APP_GUARD useExisting (so tests can override it), Auth/Users/Health modules
  config/
    env.validation.ts              class-validator EnvironmentVariables + validate(): stops at boot on missing or invalid env
  common/
    http-exception.filter.ts       global filter: every error becomes { statusCode, message: string | string[], error }; unknown errors are logged and returned as a generic 500
    validation.ts                  shared constants: PASSWORD_REGEX, NAME_MIN/MAX, PASSWORD_MIN/MAX, EMAIL_MAX=254 (the FE mirrors them)
  auth/
    auth.module.ts                 UsersModule + JwtModule.registerAsync (secret and expiry from ConfigService; signOptions and verifyOptions fixed to HS256)
    auth.controller.ts             POST signup (201), signin (@HttpCode 200), logout (@HttpCode 204); sets/clears the cookie; @Throttle on signup/signin
    auth.service.ts                HASH_OPTIONS (argon2id) constant; onModuleInit computes dummyHash = argon2.hash(random, HASH_OPTIONS) once; signup hashes and creates; signin always runs argon2.verify (real hash or dummyHash) and then throws one 401 message; signs { sub }
    auth.cookie.ts                 COOKIE_NAME + cookieOptions(config): httpOnly, sameSite 'lax', secure in prod, path '/', maxAge = JWT_EXPIRES_IN_SECONDS*1000. Used by both set and clear
    jwt-auth.guard.ts              reads cookie, jwtService.verifyAsync(token, { algorithms: ['HS256'] }), sets request.userId; 401 otherwise
    current-user-id.decorator.ts   @CurrentUserId() reads request.userId
    dto/signup.dto.ts              email (trim+lowercase, IsEmail, MaxLength 254), name (trim, 3–50), password (8–64 + PASSWORD_REGEX)
    dto/signin.dto.ts              email (trim+lowercase, IsEmail, MaxLength 254), password (IsString, IsNotEmpty, MaxLength 64; no complexity regex)
    auth.service.spec.ts
    dto/signup.dto.spec.ts
  users/
    users.module.ts                MongooseModule.forFeature([User]); exports UsersService
    user.schema.ts                 User: email (unique, lowercase, trim), name, password (select:false); timestamps:true
    users.service.ts               create (insert; error 11000 becomes ConflictException, no pre-check), findByEmailWithPassword (+password), findById
    users.controller.ts            GET /users/me behind JwtAuthGuard; loads user by id; 401 if the user is gone
    user.response.ts               toUserResponse(doc) → { id, email, name, createdAt } + Swagger response class
  health/
    health.module.ts
    health.controller.ts           GET /api/health: @InjectConnection(), readyState === 1 → 200 { status: 'ok', db: 'up' }; otherwise ServiceUnavailableException (503); @SkipThrottle
test/
  global-setup.ts                  Vitest globalSetup: starts one MongoMemoryServer, sets process.env.MONGODB_URI (workers start afterwards and inherit it), stops it in teardown
  auth.e2e-spec.ts
  throttle.e2e-spec.ts
```
**Delete:** `app.controller.ts`, `app.service.ts`, `app.controller.spec.ts`, `test/app.e2e-spec.ts`.
**Also in backend:** `.env.example`. In `vitest.config.e2e.ts`: `globalSetup: ['./test/global-setup.ts']`, `test.env` (NODE_ENV=test, JWT_SECRET of 32+ chars, JWT_EXPIRES_IN_SECONDS), `fileParallelism: false` (one shared DB), and a longer `hookTimeout` for the first mongod download. AppModule is imported statically.
**Deferred to Phase 5:** `backend/Dockerfile`.

## Packages
**Runtime**
| package | why |
|---|---|
| `@nestjs/mongoose` + `mongoose` | Mongo ODM |
| `@nestjs/config` | env loading + validation at boot |
| `@nestjs/jwt` | sign/verify JWT for the custom guard |
| `argon2` | password hashing (argon2id) |
| `class-validator` | DTO + env validation |
| `class-transformer` | required by `ValidationPipe({ transform })` and the trim/lowercase `@Transform`s |
| `cookie-parser` | parse the auth cookie |
| `helmet` | security headers |
| `@nestjs/throttler` | rate-limit signin/signup |
| `nestjs-pino` + `pino-http` | structured JSON request logs (`pino-http` is its peer dependency) |
| `@nestjs/swagger` | OpenAPI at `/api/docs` |

**Dev**
| package | why |
|---|---|
| `@types/cookie-parser` | types |
| `mongodb-memory-server` | e2e runs against a real throwaway mongod with no Docker, the same locally and in CI |

## Env variables (`.env.example`)
| var | default | notes |
|---|---|---|
| `NODE_ENV` | `development` | `production` turns on the Secure cookie and trust proxy, and turns off Swagger |
| `PORT` | `3000` | coerced to a number |
| `MONGODB_URI` | `mongodb://localhost:27017/auth` | required |
| `JWT_SECRET` | none | required, ≥32 chars |
| `JWT_EXPIRES_IN_SECONDS` | `3600` | used for JWT `expiresIn` and cookie `maxAge` |
| `LOG_LEVEL` | `info` | pino level |

## Tests
**Unit (`npm test`)**
- `auth.service.spec.ts` (UsersService mocked with `vi.fn()`, JwtService real): signup stores an argon2 hash, not the plain password, and the result has no hash. Signin: unknown email and wrong password give the same 401 message, and **argon2.verify is called in both cases** (the unknown-email case uses the dummy hash). Correct credentials return the user and a token.
- `dto/signup.dto.spec.ts` (`plainToInstance` + `validate`): password edge cases (missing letter, digit or special char; 7 and 65 chars), name is trimmed and then checked for 3–50 chars, email is lowercased and trimmed, email over 254 chars is rejected.

**E2E (`npm run test:e2e`; real AppModule plus `configureApp`; one mongod via globalSetup; `await UserModel.init()` so the unique index exists; users collection cleared in `beforeAll`)**
- `auth.e2e-spec.ts` (ThrottlerGuard overridden):
  - signup: 201, user shape with no `password`, Set-Cookie has HttpOnly and SameSite=Lax; duplicate email in different case → 409; invalid body → 400 `{statusCode, message[], error}`; unknown field → 400
  - signin: 200 with cookie; wrong password and unknown email → identical 401 bodies
  - me: 200 with cookie; 401 without; 401 with a tampered token; 401 with an `alg: none` token
  - logout: 204, cookie cleared
  - health: 200 `{ status: 'ok', db: 'up' }`
- `throttle.e2e-spec.ts` (real guard): signin past the limit → 429.

## Verification (implementation phase)
In `backend/`: `npm run lint && npm run build && npm test && npm run test:e2e`. Then a manual check against the compose Mongo: curl signup, signin, me and logout with a cookie jar, then `/api/health` and `/api/docs`.

## Design decisions (accepted flags)
1. `class-transformer` is added to the stack.
2. Signin is timing-safe: argon2.verify always runs, using a dummy hash computed once at startup with the same params for unknown emails. Signup's 409 reveals that an email exists; the contract requires it, and the README will document it.
3. The signin DTO has no complexity regex. Identical FE/BE rules apply to signup only.
4. The error `message` is `string | string[]` (array for validation errors). A global filter makes every error, including 500, follow `{ statusCode, message, error }`.
5. `JWT_EXPIRES_IN_SECONDS` (integer) replaces "1h".
6. `JWT_SECRET` ≥32 chars is enforced at boot; JWT is pinned to HS256 for both sign and verify.
7. pino redacts `req.headers.cookie`, `req.headers.authorization` and `res.headers["set-cookie"]`.
8. Signup has no pre-check: insert and map error 11000 to 409.
9. Prod: the web container (nginx) proxies `/api` to api. Same origin, no CORS.
10. Dockerfile is deferred to Phase 5 (use a glibc `node:*-slim` base because of argon2).
11. Backend uses ESM with `.js` imports, Vitest and oxlint.
12. `trust proxy` is on only in production.
13. Custom guard + `@nestjs/jwt` are kept as decided (not `@nestjs/authentication`).

## CLAUDE.md edits (applied)
- Stack/backend: add `class-transformer`. Add a note: "ESM (relative imports end in `.js`), Vitest (`vi.fn()`), oxlint".
- API contract: "All errors: `{ statusCode, message: string | string[], error }` (array for validation errors)". Health: "`GET /api/health` → 200 `{ status, db }`, 503 if DB is down" (keeps the contract in line with change #3).
- Validation rules: add email max 254. Add "These rules apply to signup; signin only checks email format and a non-empty password (≤64), with no complexity regex."
- Auth design: "expiry from env `JWT_EXPIRES_IN_SECONDS` (default 3600)". Add "JWT_SECRET ≥32 chars, HS256 only."
- Auth design / frontend: "In production the web container (nginx) proxies `/api` to api; same origin, no CORS."
