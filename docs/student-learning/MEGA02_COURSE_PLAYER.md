# DEV 5 — MEGA 02 Course Player and lesson progress

## Implementation

- Course player uses DEV 3's authorized curriculum, lesson and asset endpoints. No duplicated storage or authoring workflow.
- Student can browse sections and lessons, play an authorized video, read escaped plain text, view PDF inline, download permitted materials, navigate previous/next, mark complete and resume the last visited lesson.
- Dashboard and My Courses derive progress from the same persisted records. Demo placeholders are not used.
- Laravel checks account/role/verification, valid payment/enrollment and course/lesson relationship for each read/write.
- Writes are transactional, lock the relevant shared rows, use existing unique (enrollment_id, lesson_id) and update monotonically. Completed timestamps are never overwritten by repeated requests.
- Course-level completion and certificate issues remain deferred until required quizzes and team completion rules are agreed; 100% lessons does not automatically change enrollment status.

## API contracts

Paths relative to /api. Authenticated, active, verified student required.

### GET /student/courses/{course}/progress

200 { data: { course_id, enrollment_id, enrollment_status, last_lesson_id, lessons_total, lessons_completed, progress_percentage, lessons: [{ lesson_id, watched_seconds, completed_at }] } }

Only valid lessons for the student's eligible enrollment. 403 when entitlement is revoked/unpaid/refunded/course suspended.

### PATCH /student/courses/{course}/lessons/{lesson}/progress

Body is one of:
- { "action": "visit" } — create/reuse progress row and save last_lesson_id.
- { "action": "watch", "watched_seconds": 45 } — absolute cumulative client-reported playback seconds. Monotonic, capped by authored duration for new reports. Zero duration means no recorded watched seconds. Background heartbeat does not change last_lesson_id.
- { "action": "complete" } — idempotent manual completion; optional watched_seconds.

Returns same summary. 404 for foreign lesson under an authorized course; 403 for unauthorized entitlement; 422 for invalid action/input. Client-supplied ownership or completion timestamp is prohibited.

## Database and environment requirements (handoff)

No schema, migrations, seeders, model or environment changes required.

- DEV 2: continue enforcing confirmed enrollment/payment contract from MEGA 01. Free entitlement is a null order item created only after a valid enrollment flow.
- DEV 3: existing private files, correct asset endpoint and duration_seconds; no public disk fallback. Legacy materials without an ID are not downloadable through the protected endpoint until authoring data is corrected.
- DEV 1: current login/verification and consistent frontend and API host. LogoutController completion remains DEV 1.
- DEV 5: lesson completion is a manual learner action. Playback estimates are not tamper-proof attendance evidence; short playback intervals may be lost when leaving abruptly. Exact video-position resume is not stored; last lesson resume is supported.
- DEV 5 + team: agree course-level mandatory quizzes, retake/completion and certificate rules before MEGA 05.

## Verification

MEGA 02 installer runs PHP syntax checks, StudentCoursePlayerTest plus StudentOverviewTest on SQLite :memory:, portable Node player rules tests, frontend lint and build. Existing migrations are read and applied only to disposable in-memory test DB; development database remains untouched.

Browser checks following team's environment setup:
1. Log in as a verified student with a confirmed enrollment; open /student/courses and select a course.
2. Click lesson, play a video, pause; verify progress and last visited lesson after reopening course.
3. Open PDF and download a material; try previous/next, mark lesson complete twice. Verify dashboard and My Courses count changes.
4. Verify a different student cannot load content or write progress; suspended/revoked/refunded entitlement fails.
5. Check responsive navigation and media on mobile.

Live media and authentication depend on team setup and real uploaded assets; the script does not claim browser checks passed.
