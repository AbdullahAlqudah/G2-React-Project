# MEGA 05 — DEV 5 Progress and Certificates

## Scope
Uses existing tables and middleware only. No migrations, models, seeders, database or environment changes. No DEV 2 roadmap generation or DEV 4 interview implementation. Lesson completion remains explicit per MEGA 02; completion of an entire course now has an explicit finalization action. Statistics and My Courses reflect the stored enrollment state.

## APIs
All routes are under `/api/student`, authenticated and restricted to active, email-verified students.
- GET `courses/{course}/completion`: actual current lesson and published course-quiz counts, completion state, certificate eligibility.
- POST `courses/{course}/complete`: idempotent; requires at least one lesson, every current lesson completed, and a graded passing attempt owned by the student for every published course quiz (including lesson quizzes). Unpublished quizzes are not required. No client-supplied completion score.
- POST `courses/{course}/certificate`: idempotent; requires recorded completion and valid entitlement, assigns a unique opaque certificate code and issue timestamp. GET `certificates?page=1` and GET `certificates/{code}` return only own currently entitled issued certificates. Completed historical courses retain their completion when authors add new material. Refunded/revoked/suspended entitlements cannot view or issue certificates.
- GET `progress`: current career goal, latest assessed skill evidence from finalized placement attempts, coverage, provisional readiness, and latest compatible roadmap progress.
- GET `roadmaps?page=1`: own active/completed roadmaps, excludes archived; returns effective statuses.
- PATCH `roadmaps/{roadmap}/steps/{index}`: JSON `{"step_key":"<returned fingerprint>","expected_status":"pending","status":"completed"}`. Course-linked steps cannot be manually marked completed. 409 on stale fingerprint/state; 422 for invalid/unsupported input; 404 for unknown or foreign resources.

## Team dependencies / decisions to approve
- DEV 2 confirmed enrollment remains authoritative through DEV 3 shared content access. Course completion rules above are proposed pending team approval; an existing passed attempt remains valid even when the author changes the quiz. Lesson completion is learner-reported, not a verified watch-duration metric.
- Roadmaps: existing schema supplies a JSON array of step objects; compatible format from existing factory is `{"title":"Read concepts","status":"pending"}`, with optional integer `course_id` and optional `description`. Manual step status is self-reported (`pending/in_progress/completed`). Unknown keys are preserved. Course-linked steps use entitled enrollment state, not a JSON status claim. Unsupported step formats produce an explicit unavailable state; no guessed mappings. Effective status is derived on read; manual step updates persist stored roadmap status. Course-linked effective steps do not mutate generator-owned JSON on reads or when courses complete. Coordinate persistent synchronization and canonical JSON format with DEV 2.
- DEV 5 readiness: uses mean of latest **assessed**, finalized, path-matched placement skill percentages; no evidence means unknown, not zero. Coverage = number of required skills with measured evidence / number required. If skill evidence and a supported current-path roadmap are both available, provisional estimate = 70% assessed-skill mean + 30% roadmap progress; if no roadmap, skill mean alone; no assessed skills = no estimate. Not an official Job Match Score, quiz grade, or validated readiness metric. Manual roadmap steps are self-reported, so do not use this score for hiring decisions. DEV 2 and interview owner must approve the scoring rules and weights. Interview result shape is unconfirmed; `interview_score: null`, `interview_status: contract_pending`; no invented interview score.
- PDF: browser creates a landscape A4 PDF from the Arabic-shaped certificate canvas using the existing fonts. It requires a fresh authorized certificate response. Actual PDF file download; raster content, not searchable text, cryptographically signed PDF, or public verification. Current student name and course title are used when viewing/downloading; immutable snapshots would require a future agreed schema change. Local copies cannot be individually revoked after download. No new packages.

## Verify
Run provided isolated tests, frontend rule tests, lint and build. Then use the agreed team configuration and existing active verified student account:
1. Open /student/courses, complete all lessons and attempt quizzes. Completion remains disabled until every published required quiz passes.
2. Click إكمال الدورة, then إصدار الشهادة; revisit /student/certificates; verify the same code and PDF with Arabic/English names.
3. Open /student/progress; check readiness coverage, missing skills, real course-linked steps, manual step updates and ownership. Check no data states.
4. Test mobile layout; verify refund or revoked access prevents access to certificates.
5. Confirm PDF opens in a PDF reader and names/dates/code are legible.
6. Review Postman collection with authorized Sanctum session/token. No credentials embedded.
