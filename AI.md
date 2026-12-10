# AI Usage

## Tools & workflow

I used Claude Code (VS Code) as an implementer, not an autopilot. The workflow:

- **CLAUDE.md as a living contract.** Before any code, I wrote down the stack, the API contract, validation rules, and non-negotiable architecture decisions (httpOnly JWT cookie, no refresh tokens, custom guard instead of a framework auth package). Every phase read this file first, so I wasn't re-explaining context, and Claude wasn't free to improvise auth design mid-implementation.
- **Plan before code, per phase.** For both the backend and the frontend, I had Claude produce a file-by-file implementation plan first, explicitly asking it to flag anything in CLAUDE.md it disagreed with. I reviewed and corrected each plan before any implementation started.
- **Fresh session per phase**, with the approved plan file (`PLAN.md`) as the carried-over context instead of chat history — kept token spend down and kept each phase focused.
- **Scaffolding via official CLIs** (`nest new`, `npm create vite`), not AI — free, standard, and not worth spending a prompt on.
- **Independent review as a separate step**, in a fresh session with no memory of the implementation, asked only to list findings against the spec — not to fix anything. This is what caught the issues below.

## What was AI-assisted

- Implementation plans for both backend and frontend, built from the task spec and `CLAUDE.md`.
- All production code: NestJS modules, Mongoose schemas, React components/forms, Docker/CI config.
- Explaining trade-offs (e.g., JWT-in-cookie vs. localStorage, timing-safe sign-in) so I could evaluate them before approving.
- A final adversarial review of the finished repo against the original task PDF.

## Prompts that worked well

- **"Produce a plan and flag anything in CLAUDE.md you disagree with or think is missing."** This surfaced real issues before a line of code existed: a missing `class-transformer` dependency, a user-enumeration timing attack in sign-in, the need for a separate (less strict) validation DTO for sign-in vs. sign-up, and that the actual project scaffold used ESM imports, Vitest and oxlint rather than the generic Jest/ESLint assumptions in my first draft of CLAUDE.md.
- **"Run lint, build, and tests and report the actual output"** (not a summary). This is what exposed two real TypeScript errors during the frontend build, and it's also why I didn't accept "tests pass" as proof the app worked — unit tests mock the database, so I still had a manual boot + `curl` smoke test done before trusting each phase.
- **"Review this repo as a strict senior reviewer who's never seen it before; list findings, don't fix."** This single prompt, run once at the end with full repo access, found more real issues in minutes than the rest of the project combined (see below).

## What I corrected or rejected

| AI output | Problem | My decision |
|---|---|---|
| Separate unit tests for the JWT guard and the user-creation conflict path | Already fully covered by the e2e suite; duplicated effort for no added confidence | Dropped both files |
| Dynamic `AppModule` import to work around e2e Mongo setup timing | Overcomplicated for what it solved | Replaced with Vitest's `globalSetup`, which starts Mongo once before any file imports the app |
| Liveness-only `/health` endpoint | Returned `ok` even if MongoDB was unreachable | Required it to check the Mongo connection state and return 503 when the DB is down |
| Hardcoded dummy hash for the sign-in timing defense | A hash made with different argon2 parameters than real user hashes verifies at a different speed, defeating the whole point | Required the dummy hash to be computed once at boot with the exact same argon2 settings as real signups |
| Welcome page showing "Welcome to the application, {name}." | The task spec requires that *exact* string; this changed it | Rejected — kept the literal required text, moved any personalization to a separate line |
| `.env.development` committed per the frontend plan | The existing `.gitignore` pattern (`.env.*`) would have silently excluded it, breaking the proxy config for anyone cloning the repo | Added an explicit `!.env.development` exception before implementation, not after discovering it broken |
| CI workflow only setting `E2E_MONGODB_URI` | `JWT_SECRET` (required, no default) is never present in CI since `.env` is gitignored — e2e would fail on first real run, not in local testing | Added the required env vars as CI-only dummy values before trusting the pipeline |
| "Tests pass" reported as done, before the app had been booted once | Unit tests mock Mongo and can't catch module-wiring/DI errors (one had already appeared: a circular import needing `JwtModule.global`) | Required a manual boot + `curl` smoke test (signup/me/health, inspecting cookie flags) before accepting the phase as complete |
| Local `mongodb-memory-server` and CI Vitest failures | Both looked like flaky environment noise | Required the actual root cause before any workaround: decoded the Windows exit code to a missing VC++ redistributable, and traced the CI frontend failure to a Node-version/undici incompatibility in Vitest's forked worker pool — fixed by pinning the correct Node version, not by skipping or retrying the tests |
| Final repo, pre-review | Looked "done" | The independent review caught real issues still open at time of writing: the README claims the API "never reveals whether an email is registered," which is false given the 409 response — documented as an intentional trade-off instead of a false claim; MongoDB's port was unnecessarily published to the host; no `.dockerignore`, so the real `JWT_SECRET` and host `node_modules` were copied into Docker build layers; the HTML served by nginx had no security headers (helmet only covers the API); starter `README.md` files and unused devtools packages were left in from scaffolding |

## This round: fixes from the independent review

| Finding | Fix | Note |
|---|---|---|
| README claimed the API "never reveals whether an email is registered" | Corrected to state the real trade-off: sign-in doesn't leak it, signup's 409 does, limited by a 10 req/min/IP rate limit | A false claim in your own docs is worse than the underlying design choice |
| MongoDB's port published to the host with no credentials | Removed the mapping — the API only needs it over the compose network | |
| No `.dockerignore` in either app | Added both; the backend's real `JWT_SECRET` was being copied into a Docker build layer via `COPY . .` | Caught before the image was ever pushed anywhere, but it was already happening locally |
| No security headers on the HTML nginx serves (helmet only covers `/api`) | Added CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, scoped to `location /` only so API responses aren't double-headered | Verifying this doesn't break rendering (CSP can silently block inline styles/scripts) before calling it done |
| Starter `README.md` boilerplate left in both apps from scaffolding | Replaced with short stubs pointing to the root README | |
| Removing Mongo's port mapping silently broke the documented dev workflow (`docker compose up mongo`) | Caught the regression myself while fixing the security finding; bound the port to `127.0.0.1` instead of removing it, so the existing instructions keep working without exposing it beyond localhost | A fix that breaks something else isn't done — checking for that is the point of a review pass |

## Trade-offs I accepted, not missed

Being explicit about what's intentionally not handled, and why it's reasonable at this task's scope:

- **Email validation isn't byte-identical front-to-back.** The frontend's zod regex and the backend's `validator.js` `isEmail()` disagree on edge cases (very long local parts, non-ASCII addresses). The backend is the source of truth; a mismatch surfaces as a 400 with a plain-text fallback message. Making these identical would mean reimplementing one validator in the other's language for cases that are vanishingly rare in practice — not worth it here.
- **No token revocation.** A stolen JWT is valid until it expires (1 hour). This follows directly from the no-refresh-tokens decision; a real revocation list would need shared state (Redis) that this task's scope doesn't justify.
- **Rate limiting is per-IP, in-memory, single-instance.** Fine for one container. It would need a shared store (Redis) to work correctly behind multiple API replicas, and `trust proxy` would need to be revisited if the API were ever exposed directly instead of behind this nginx.
- **No shared validation package between frontend and backend.** The constants are duplicated with a comment pointing at the source of truth, rather than introducing a monorepo workspace setup to share three constants — the wrong trade for a task this size.

## Decisions I made differently than AI suggested

- **Auth storage: httpOnly cookie, no refresh tokens, custom guard instead of a framework auth package.** This was my own architecture decision, written into `CLAUDE.md` before any implementation, specifically to avoid the XSS exposure of `localStorage` tokens and the added complexity (rotation, revocation) of refresh tokens that this task's scope doesn't justify.
- **Secrets stay out of `docker-compose.yml`.** When Claude asked whether the JWT secret should sit in the compose file's `environment:` block or come from an `env_file`, I chose `env_file: .env` so the compose file itself stays secret-free and sits safely in git.
- **Rejected the plan's personalized welcome text** in favor of matching the spec literally (see table above) — a case where "more polished" conflicted with "what was actually asked for."
