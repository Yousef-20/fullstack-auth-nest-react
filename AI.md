# How AI was used on this project

**Tool:** Claude Code (Claude Opus 5.5) in VS Code, plus the _Superpowers_ plugin for the requirements review.

**Overall approach:** I used the AI as a fast pair programmer that writes most of the first drafts. My job was to choose the architecture, review every output against the brief, and make it prove its claims with tests. I kept notes during the build of every point where the output was wrong or needed a decision; this file is written from them.

## 1. What was AI-assisted

| Area                                                                     | AI share                          | My role                                                                                                          |
| ------------------------------------------------------------------------ | --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Planning (reading the PDF, proposing a stack)                            | high                              | Chose React over Vue, MongoDB Atlas for dev, the access + refresh token design, and which bonus items to include |
| Scaffolding (Nest CLI, Vite, configs, CI, docker-compose)                | almost all                        | Fixed scaffold and tooling problems (below)                                                                      |
| Backend auth: DTOs, guard, services, sessions, exception filter, logging | first draft by AI                 | Reviewed the security decisions and sent back the flawed ones                                                    |
| Frontend: forms, context, API client, styling                            | first draft by AI                 | Reviewed the UX and accessibility, and the token storage                                                         |
| Tests (unit and e2e)                                                     | written by AI, asked for up front | They caught two real design bugs, listed below                                                                   |
| README and this file                                                     | drafted by AI from my build notes | Edited for accuracy                                                                                              |

## 2. Prompts and approaches that worked

- **The whole brief plus "ask before you build."** I gave it the PDF and let it ask clarifying questions (framework, session strategy, database hosting, bonus items) before it wrote any code. That avoided a rebuild later. When it asked about sessions and I didn't know the trade-off, I asked "what's the difference?" and got a plain explanation before deciding.
- **A second review pass on its own plan.** I ran _"read the requirements and the plan and see if there are more improvements"_ using the Superpowers brainstorming skill. That pass found six real gaps in the AI's first plan:
  - one refresh token per user, so signing in on a second device logged out the first
  - a 5/min rate limit on refresh, which page reloads would trip
  - no maximum input lengths, so oversized passwords could make argon2 hashing slow
  - an undefined meaning of "special character"
  - cookie flags that wouldn't work cross-site in production
  - an AI.md that would have been written in advance instead of from real events
- **"Explain the system design."** Asking for the architecture in plain words (components, data model, token flow) before coding was the quickest way to check that I understood and agreed with what would be built.
- **Tests specified in the plan, before the code.** The plan named the edge cases (`"abc def1"` passes, `"abcdefg1"` fails, 129 characters fails, the token reuse scenarios). Asking for them up front, on both sides, is what caught the bugs in section 3.
- **"Do what is necessary."** Once the plan was agreed, I let it run end to end and judged the result by the test output, not by its claims.
- **A screenshot as the design brief.** For the look, I sent a reference landing page (a blue glow background, thin spaced-out "WELCOME" heading, pill buttons) and asked for "that theme and colour". That was much faster than describing it in words. I then iterated in one-line requests: "make the text white and center the circle".

## 3. What had to be corrected or reworked

1. **The token theft detection would have logged out real users.** The AI's design treated any reuse of a rotated refresh token as theft and revoked every session. While writing the session tests it became clear that two browser tabs refreshing at the same moment would trigger this. I added a 10-second grace window (the token is rejected but nothing is revoked) plus a single retry on the client.
2. **Only one password error message reached the user.** The first DTO stacked three `@Matches` decorators. class-validator stores constraints by type, so only one `matches` message survived. **I verified this with a throwaway test** (`{ matches: 'A' }` only) and replaced it with a small `@MatchesRule(name, …)` decorator, so the API now reports every unmet rule.
3. **The library versions were newer than the AI's knowledge.** The AI planned for NestJS 10 with Jest and ESLint. The real scaffold was NestJS 12: ESM-only, with Vitest and oxlint. The test plan was adapted to match.
4. **The tooling failed in four places:**
   - `@nestjs/cli@latest` pinned a `minimatch` version that no longer exists on npm, so I used the previous CLI release.
   - npm 10.9 crashes on this dependency graph. I used npm 11, pinned it in CI, and split the apps into independent packages, because they need different TypeScript majors (Nest 12 needs TS 6, Vite ships TS 7).
   - The AI-written CI cached the mongodb-memory-server binary in a folder that isn't where it downloads, and `npm ci` wipes the folder where it does download. I set `MONGOMS_DOWNLOAD_DIR` explicitly.
   - mongodb-memory-server's default MongoDB 8.3 binary wouldn't start on my Windows 10 machine. Its error hint blamed a missing Visual C++ runtime, but I checked and the runtime was installed. The real cause was an exit code meaning "entry point not found", a newer Windows API that Windows 10 lacks. I pinned MongoDB 7.0 for the test database.
5. **A test was hard to mock, so I changed the design instead of the test.** `vi.spyOn(argon2, 'verify')` is impossible under ESM. Rather than fight module mocking, I extracted a `PasswordHasher` provider. That gives the hashing algorithm a single place to change, and the timing-equalisation test became trivial.
6. **A test passed for the wrong reason.** A session test counted documents with `{ userId }` as a plain string, which wasn't cast to an ObjectId. So the "every session revoked → expect 0" assertion passed no matter what, and only the opposite assertion ("session survives → expect 1") exposed it. I fixed the query so both assertions really test something.
7. **An AI-written test had a bug.** `beforeEach(() => mock.mockReset())` returns the mock, and Vitest treats a function returned from `beforeEach` as a cleanup step, so it called the throwing mock after the test. I found it by isolating the failure in small experiments, rather than loosening the assertion.
8. **The first restyle needed adjusting.** The AI's first pass at the reference theme put dark text on a light cyan centre. When I asked for white text and a centred glow, it pointed out that white on near-white would be unreadable, and darkened the centre of the glow to a mid sky-blue so the white text keeps its contrast. Text inside the input fields stays dark, because the fields are white.
9. **An intermittent test error I chose not to paper over.** The frontend suite sometimes failed with an internal Vitest error (`Cannot read properties of undefined (reading 'config')`), always within about a minute of editing files while the Vite dev server was running. The AI's first guess (giving Vitest its own cache folder) didn't fix it, so I reverted it instead of keeping an unproven change. With the dev server stopped, the full suite passed on every run. CI never runs a dev server, so it isn't affected. The exact root cause is still unproven.
10. **Smaller fixes:**

- Removed the Nest scaffold's `AGENTS.md`/`CLAUDE.md`, which contained a vendor telemetry pitch rather than project docs.
- Replaced react-hook-form `watch()` with `useWatch()` after a React Compiler lint warning.
- Removed a per-app Prettier config that conflicted with the root one.

## 4. Decisions I made differently from the AI's first suggestion

- **Postgres versus MongoDB:** I asked about Postgres. The AI pointed out that the brief requires MongoDB, so I kept MongoDB.
- **Swagger and CI:** I first left both out to save time. After the review pass showed they were about 30 minutes of work and are explicitly scored as bonus points, I put them back.
- **Sessions:** a separate `sessions` collection (multi-device, revocable) instead of a token field on the user.
- **Validation rules:** written in both apps and kept in sync by identical edge-case tests, instead of a shared package. That's less build tooling for a two-app repo.
- **Visual design:** I replaced the AI's initial indigo-and-white card style with the reference look I chose: a centred blue glow, white text, and pill buttons.

## 5. How the output was verified

Nothing was accepted on the AI's word. Each claim was checked by running something:

- backend unit tests and an e2e suite (Supertest + in-memory MongoDB: signup → me → refresh rotation → replay rejected → logout → refresh rejected, plus the 400, 409, 401 and 429 cases)
- frontend tests
- `tsc` and oxlint clean in both apps
- a production build of both apps
- a live smoke test with curl against the running API (`npm run dev:memory`), directly and through the Vite proxy. It covered:
  - signup validation, signup, `/users/me` with and without a token
  - refresh, logout, and refresh after logout
  - helmet headers and `x-request-id`
  - Swagger
  - the 6th sign-in in a minute returning `429`
  - a check that the logs redact tokens, cookies and passwords
