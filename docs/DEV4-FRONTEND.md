# DEV4 — CareerPath AI frontend

## Scope

- Existing career paths, details and career goal selection remain unchanged.
- CV upload/replacement uses DEV1's private profile API; only PDF up to 5 MB.
- Career path or job-description skill gap, loading/errors, match score, matched/missing/additional skills, analysis details and paginated history.
- Mock interview settings, one question at a time, saved answers, progress, resume by URL/history, finish with consent, evaluation and paginated history.
- Arabic RTL white/blue responsive pages. Gemini's generated content is English, as defined by the existing backend prompts.
- Recommendations and Learning Roadmap link to DEV2's existing pages. They are not reimplemented, and no automatic skill-gap-to-course mapping is added here.

## Architecture

- `career/careerApi.js`: Axios API calls for career paths and skill analysis.
- `career/analysisSlice.js`: Redux Toolkit loading, errors, analysis response and pagination. Existing `analysis` store registration is reused.
- `career/aiHelpers.js`: profile session check, error mapping, date/status formatting.
- `career/components/`: reusable student gate, consent, career selector, CV upload and skill results.
- `interview/interviewApi.js`: existing interview endpoints.
- `interview/pages/`: settings, interactive session and history. Interview UI state is local with React hooks; the persisted source of truth is Laravel's AiSession.
- `career/careerAi.css`: scoped DEV4 styles.
- `AppRoutes.jsx` and `AppShell.jsx`: integration only.

## Run (local)

1. Start MySQL. Keep Laravel and Vite running in separate terminals.
2. Backend: `php artisan serve --host=127.0.0.1 --port=8000`.
3. Frontend: existing Vite configuration/proxy, `$env:VITE_API_URL="/api"` and `npm run dev`.
4. Authenticate through the team's existing sign-in flow at `/recommendations`. Use a verified active *student* test account.
5. Use a synthetic PDF (not a real CV with sensitive personal information) during QA.
6. In the frontend folder run `npm run build` and `npm run lint`.

## Routes

- `/career-paths`
- `/career-paths/:id`
- `/career-analysis`
- `/career-analysis/history`
- `/career-analysis/:id`
- `/mock-interviews`
- `/mock-interviews/history`
- `/mock-interviews/:id`

## Acceptance tests

- As a guest, protected pages show sign-in guidance; instructor/admin accounts cannot access student tools.
- Upload a valid 5 MB or smaller PDF; refresh the page and confirm the saved CV remains available. Reject oversized and non-PDF files; replacing a CV requires an explicit upload.
- Select a career path or enter a job description with at least 30 characters. No analysis request is made without consent. Check completed results and reopen them from history.
- Start a five-question junior technical interview with consent. Answer in order; reload midway and confirm saved progress. Finish is unavailable until all answers are saved and separate evaluation consent is accepted.
- Check evaluation, feedback, improved answers and history. Resume an unfinished interview from history.
- Test missing/expired session, rate limits and AI errors; no mock scores or fake AI results.
- Check mobile width (390 px), desktop, keyboard focus and no horizontal overflow in the new pages.
- Do not push a test account password, actual CV, .env or tunnel settings.

## Notes

No migrations, new packages, authentication rewrites or backend edits. AI requests may last several minutes depending on fallback models; a timeout is not proof the server stopped. Check history before repeating an interrupted start or analysis. A failed evaluation may be retried from the session screen. For a pending evaluation which has all answers, the existing backend allows retry after 10 minutes.
