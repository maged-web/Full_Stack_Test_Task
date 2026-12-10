# Frontend implementation plan (auth test task)

## Context
`frontend/` is still the untouched Vite + React 19 + TS scaffold: Vite 8, ESLint, the demo `App.tsx`, and no router, forms, Tailwind or tests. `tsconfig.app.json` has **no `"strict": true`**. The backend is done and follows the root `PLAN.md`. This plan covers the frontend for the CLAUDE.md contract: sign up, sign in and a protected welcome page.

Facts taken from the backend code (the frontend must match them):
- Constants in `backend/src/common/validation.ts`: `PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,64}$/`, PASSWORD 8–64, NAME 3–50, EMAIL_MAX 254.
- Error body (`backend/src/common/http-exception.filter.ts`): `{ statusCode, message: string | string[], error }`.
- Throttle (`backend/src/auth/auth.controller.ts`): signup and signin allow 10 requests per 60 s. The 429 message is Nest's default text, which isn't meant for users.
- Signup does not trim the password, and neither side lowercases or trims it.

**Deliverables of this step (no implementation):**
1. Save this plan as `frontend/PLAN.md`.
2. Apply the CLAUDE.md edits at the end.
3. Root `.gitignore`: add `!.env.development` after `!.env.example`. Without it, the current `.env.*` rule would silently leave `frontend/.env.development` out of git.

## File tree: `frontend/`
```
frontend/
  .env.development            VITE_API_PROXY_URL=http://localhost:3000 (committed, no secrets)
  .env.example                same key, documented
  vite.config.ts              react() + tailwindcss(); server.proxy '/api' → loadEnv(...).VITE_API_PROXY_URL; test: { environment: 'jsdom', setupFiles }
  tsconfig.app.json           add "strict": true; include src/test/setup.ts types
  package.json                add "test": "vitest run"
  src/
    main.tsx                  createRoot → StrictMode > BrowserRouter > AuthProvider > App
    App.tsx                   <Routes>: GuestRoute{/signin, /signup}, ProtectedRoute{/ (Welcome)}, * → Navigate "/"
    index.css                 @import "tailwindcss"; (nothing else)
    api/
      client.ts               request<T>(path, init): fetch('/api'+path, credentials:'include', JSON headers); 204 → undefined; !ok → throws ApiError; a network failure → ApiError(status 0); a non-JSON error body (e.g. nginx 502 HTML) is tolerated
      errors.ts               ApiError class { status, messages: string[] } (normalizes string|string[]) + getErrorMessage(err) status→UI text
      auth.ts                 User type { id, email, name, createdAt }; signup(), signin(), logout(), me(): each returns a typed { user } or void
    features/auth/
      validation.ts           mirrored constants (PASSWORD_REGEX, *_MIN/MAX, EMAIL_MAX) with a comment pointing to the backend file
      schemas.ts              zod signupSchema / signinSchema + inferred SignupInput / SigninInput
      useAuth.ts              AuthContext (createContext) + AuthState type + useAuth() hook (throws outside the provider)
      AuthProvider.tsx        state machine { status: 'loading' | 'authenticated' | 'unauthenticated', user }; restores the session on mount; signin/signup/logout actions
      SignUpForm.tsx          RHF + zodResolver(signupSchema); field errors; 409 → email field error; other API errors → form-level alert
      SignInForm.tsx          RHF + zodResolver(signinSchema); 401/429/etc. → form-level alert
    components/
      ProtectedRoute.tsx      loading → Spinner; unauthenticated → <Navigate to="/signin" replace state={{from}}>; else <Outlet/>
      GuestRoute.tsx          loading → Spinner; authenticated → <Navigate to="/" replace>; else <Outlet/>
      FormField.tsx           label + input (forwards RHF register) + error text with aria-invalid / aria-describedby
      FormAlert.tsx           role="alert" box for a string or a list of strings
      Spinner.tsx             full-page loading indicator
    pages/
      SignInPage.tsx          layout card + SignInForm + link to /signup
      SignUpPage.tsx          layout card + SignUpForm + link to /signin
      WelcomePage.tsx         heading with the exact text "Welcome to the application." (nothing interpolated); a separate line "Signed in as {name} ({email})"; Logout button
    test/
      setup.ts                import '@testing-library/jest-dom/vitest'; afterEach(cleanup)
```
**Delete:** `src/App.css`, the demo assets in `src/assets/`, and the demo markup in `App.tsx`.
**Why `useAuth.ts` and `AuthProvider.tsx` are separate files:** `react-refresh/only-export-components` (already in the ESLint config) warns when a component and a hook are exported from the same file.
**Deferred to Phase 5:** `frontend/Dockerfile` + `nginx.conf` (SPA fallback, `/api` proxy to `api:3000`).

## Packages
**Runtime**
| package | why |
|---|---|
| `react-router-dom` | routing, `<Navigate>`, `<Outlet>` for the route guards |
| `react-hook-form` | form state, uncontrolled inputs, `setError` for API errors |
| `zod` | schemas that mirror the backend rules; types are inferred from them |
| `@hookform/resolvers` | connects the zod schema to react-hook-form (`zodResolver`) |

**Dev**
| package | why |
|---|---|
| `tailwindcss` + `@tailwindcss/vite` | Tailwind v4 through the Vite plugin, with no PostCSS or tailwind config file |
| `vitest` | test runner that reuses the Vite config (pick a version whose peer range includes Vite 8) |
| `jsdom` | DOM environment for component tests |
| `@testing-library/react` | renders components and queries them the way a user would |
| `@testing-library/user-event` | realistic typing and clicking in form tests |
| `@testing-library/jest-dom` | `toBeInTheDocument` / `toHaveAttribute` matchers |

No MSW: tests stub `fetch` with `vi.stubGlobal('fetch', vi.fn())` and return `new Response(...)`, so no extra dependency is needed.

## Validation (zod, mirroring the backend)
- email: `string → trim → toLowerCase → max(254) → email()`. The resolver passes the **transformed** values to `onSubmit`, so the request sends trimmed, lowercased data.
- name (signup): `trim → min(3) → max(50)`.
- password (signup): `min(8)`, `max(64)`, `regex(PASSWORD_REGEX)`, each with its own message, so the user sees the exact rule that failed. **Not trimmed** (same as the backend).
- signin: the same email rule; password `min(1, 'Password is required') → max(64)`; no complexity regex.
- Forms use `noValidate` so the browser's native `type="email"` popups don't compete with the zod messages. Inputs get `autoComplete` (`email`, `name`, `new-password`, `current-password`).

## AuthContext: session restore and the 401 case
1. **On load** `AuthProvider` starts in `status: 'loading'` and calls `me()` once in a `useEffect` with an `AbortController`. Under StrictMode in dev the effect runs twice; the first request is aborted and its result ignored.
   - 200 → `{ status: 'authenticated', user }`.
   - **401** → `{ status: 'unauthenticated', user: null }`. This is the normal "no or expired cookie" case: no error is shown.
   - Any other failure (network, 5xx) → also `unauthenticated`. The user lands on /signin, and the real error appears when they submit (no separate "backend down" screen; YAGNI).
2. **While loading** both route guards render `<Spinner/>` instead of redirecting, so a logged-in user who refreshes on `/` never flashes `/signin`.
3. **signin/signup** call the API and set `authenticated` from the returned `{ user }` (no extra `/me` round trip). Then `navigate(location.state?.from ?? '/', { replace: true })`.
4. **logout** calls `POST /api/auth/logout`, then sets `unauthenticated` in `finally`; the route guard then redirects to /signin. JS can't clear the httpOnly cookie, so the server call is the real logout.
5. **A 401 in the middle of the session:** the only protected call is `/me`, and it runs at load. The welcome page reads the user from context. A cookie that expires while the page is open is noticed on the next reload or navigation that remounts the provider. No global 401 interceptor (YAGNI for one endpoint); this is noted in the README.

## API error → UI message (`getErrorMessage` in `api/errors.ts`)
| case | where it shows | text |
|---|---|---|
| 400 validation | form-level `FormAlert`, as a list | server `message[]` verbatim. This should be rare, since the frontend checks the same rules first. It's the safety net for differences between the zod and class-validator email checks |
| 401 on signin | form-level | server message `"Invalid email or password"` |
| 401 on `/me` | not shown | the session becomes unauthenticated (above) |
| 409 on signup | `setError('email')` on the email field | "An account with this email already exists." |
| 429 | form-level | "Too many attempts. Please wait a minute and try again." (the frontend's own text; Nest's default 429 text isn't meant for users) |
| 5xx / 503 | form-level | "Something went wrong. Please try again later." |
| status 0 (network) | form-level | "Can't reach the server. Check your connection." |

Forms put form-level errors in `setError('root.server', …)` and disable the submit button while `isSubmitting` (no double submit). The form-level error is cleared when the user submits again.

## Tests (`npm test` = `vitest run`, jsdom; `fetch` stubbed per test)
| file | covers |
|---|---|
| `features/auth/schemas.test.ts` | the same edge cases as the backend `signup.dto.spec.ts`: password missing a letter, digit or special char; 7 and 65 chars rejected, 8 and 64 accepted; name trimmed and then 3–50; email trimmed and lowercased; email over 254 rejected. Signin accepts a weak non-empty password and rejects an empty one |
| `api/client.test.ts` | sends to `/api/...` with `credentials: 'include'` and a JSON content-type; 2xx → parsed body; 204 → undefined; error JSON → `ApiError` with status and messages normalized to an array; a non-JSON error body → `ApiError` with generic text; a fetch rejection → status 0 |
| `api/errors.test.ts` | `getErrorMessage` for 400 (array), 401, 409, 429, 500, 0 |
| `features/auth/AuthProvider.test.tsx` | starts as loading; `/me` 200 → authenticated with the user; `/me` 401 → unauthenticated; logout → unauthenticated even when the request fails |
| `components/routes.test.tsx` | ProtectedRoute: loading shows the spinner (no redirect), unauthenticated → /signin, authenticated renders the child. GuestRoute: authenticated → / |
| `features/auth/SignUpForm.test.tsx` | an invalid submit shows field errors and makes **no** fetch call; a valid submit sends trimmed, lowercased email; 409 → email field error; success → welcome page |
| `pages/WelcomePage.test.tsx` | renders the exact text "Welcome to the application." and the user's name on a separate line; Logout calls the API and leads to /signin |
| `features/auth/SignInForm.test.tsx` | 401 → "Invalid email or password"; 429 → rate-limit text; the button is disabled while submitting |

## Verification (implementation phase)
In `frontend/`: `npm run lint && npm run build && npm test`, with the real output reported. Then a manual check with the backend and the compose Mongo running: `npm run dev`; sign up → welcome; reload stays logged in (`/me` restores the session); logout → /signin; visiting `/` while logged out → /signin; visiting `/signin` while logged in → `/`; wrong password → the 401 message; a duplicate email → error on the email field; 11 quick signins → the 429 message.

## Flags on CLAUDE.md (disagreements / gaps)
1. **`strict` is missing** from `frontend/tsconfig.app.json`, although CLAUDE.md requires strict TS. Add it in this phase.
2. **Missing from the stack list:** `@hookform/resolvers` (required to use zod with react-hook-form), and the frontend test tooling (Vitest, Testing Library, jsdom). The frontend linter is **ESLint** (already scaffolded, with the react-hooks and react-refresh rules), not oxlint like the backend. CLAUDE.md should say so.
3. **Routes are not defined.** Proposal: `/signin`, `/signup`, `/` = protected welcome; unknown paths → `/`. After signup the user is logged in straight away (the backend sets the cookie), so there's no second sign-in step.
4. **"Identical FE and BE validation" can't be exact for email.** zod's `email()` and class-validator's `IsEmail` use different regexes. The backend has the final say, and a server 400 is shown as a list. All the other rules match exactly, and the constants are copied with a pointer comment (no shared package; YAGNI). Tests on both sides pin the same edge cases.
5. **429 text:** the frontend shows its own message instead of the server's. Optionally the backend could set a friendly `errorMessage` in `@Throttle`/`ThrottlerModule`, but that's out of scope for this phase.
6. **No global 401 interceptor**, on purpose (see AuthContext §5). Say so in CLAUDE.md so nobody adds one "for completeness".
7. **`VITE_` prefix:** `VITE_API_PROXY_URL` is read only in `vite.config.ts` via `loadEnv`, never in `src/`, so it doesn't end up in the bundle. It isn't secret anyway; I'd keep the name CLAUDE.md already chose.
8. The Vite devtools packages and the `devtools` block in `vite.config.ts` come from the scaffold. I'll leave them alone (not this phase's concern).

## CLAUDE.md edits (on approval)
- Stack/frontend: add `@hookform/resolvers`; "ESLint; Vitest + Testing Library (jsdom); Tailwind v4 via `@tailwindcss/vite`".
- Conventions/frontend: "Routes: `/signin`, `/signup` (GuestRoute), `/` welcome (ProtectedRoute). The welcome page shows the exact text `Welcome to the application.`; any greeting goes in a separate element. Session is restored with `GET /api/users/me` on load; no global 401 interceptor. Validation constants are mirrored from `backend/src/common/validation.ts`."
