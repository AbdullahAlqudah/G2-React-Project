# DEV 5 — MEGA 04 Course Quiz System

## Delivered scope

Course quizzes are separate from placement assessments. Available quizzes are listed only for the student's currently eligible courses, and link from the Course Player. The shared attempt workflow is now extracted from PlacementAssessment and reused, retaining existing MEGA 03 snapshot version and format; previous placement attempts remain supported.

- Quiz discovery by enrollment/course, optional lesson metadata, instructions, duration, passing grade.
- Start/resume, MCQ, true/false and written responses, clear/save answers, question navigation, timer and auto-submit.
- Transactional, idempotent submission, objective score and pass/fail, review of correct answers and explanations only after final grading, retake, history and dashboard statistics.
- Course-level completion and certificates remain MEGA 05. 100% quiz results alone do not complete an enrollment.
- No changes to shared .env, schema, migrations, models, factories or seeders.

## Endpoints (relative to /api)

All require verified active student via Sanctum.

- GET /student/quizzes?course_id=1&page=1 — page of published quizzes from eligible courses, including course/lesson title, instructions, duration, passing_grade and questions_count. course_id is optional.
- GET /student/quizzes/attempts?course_id=1&page=1 — eligible-course attempts owned by the caller, including status, score/total/percentage and passed. No question keys. course_id is optional.
- POST /student/quizzes/{quiz}/start — freezes private snapshot or resumes current attempt; requires course access and published quiz for new starts.
- GET /student/quizzes/attempts/{attempt} — own attempt with safe student question projection and saved answers while started.
- PATCH /student/quizzes/attempts/{attempt}/answer — {"question_id": 123, "answer": false}; uses the same validation and null-clearing convention as Placement.
- POST /student/quizzes/attempts/{attempt}/submit — freezes final objective grading and marks submitted/graded. Idempotent.
- Final graded detail adds review[] with question_id, question, type, student_answer, correct_answer (objective scalar only), explanation, earned_marks, total_marks, is_correct. review=[] while started or pending written grading. Never return raw question_snapshot or grading_criteria.

Snapshots remain question arrays with private _attempt metadata on the first question. Course type stores course_id/course_title, lesson_id/lesson_title, passing and duration, optional skill metadata. Existing placement metadata remains compatible. Placements still never reveal answer keys.

## Security and integration

- Always derive ownership from authenticated user and course entitlement. Eligibility uses DEV 3 InstructorContentAccess and matches DEV 2's paid/free enrollment rules; revoked, suspended, pending and refunded entitlements are rejected on reads and writes.
- Lock course, enrollment, linked payment rows, then quiz/attempt for writes. Re-check assignment and access; retry transaction deadlocks. SQLite tests verify access rules and persistence; verify real cross-transaction behavior on the team's MySQL/MariaDB environment.
- New starts use PublishedQuizContent::snapshotForAttempt in the creation transaction. Already-authorized attempts may resume from frozen snapshot if quiz is unpublished later, but only while course access remains eligible.
- Attempt timer uses frozen deadline and server time; late responses are rejected/finalized from saved answers. Browser auto-submit requires connectivity; closed/offline attempts finalize on next start/submit/late-save. Drafts save on navigation or explicit save; unsaved text is not guaranteed after closing.
- Course review keys are available after grading as requested, so retakes are learning/practice attempts, not secure proctored exams. Team may impose retake policies later.
- Written responses with content are submitted, score/passed null and review hidden until MEGA 06 Gemini grading. Empty written answers receive zero. MEGA 06 must augment review with validated written item feedback/marks. No fabricated AI score.
- Legacy attempts can show stored result summary but may lack managed snapshot details or be read-only. No mutation or conversion of team fixtures.
- DEV 3 instructor reports read the same quiz_attempts data; DEV 5 must integrate with team for e2e authoring -> payment -> course player -> quiz -> instructor report.

## Verification

MEGA 04 installer runs PHP syntax checks and StudentOverviewTest, StudentCoursePlayerTest, StudentPlacementTest, StudentCourseQuizTest in SQLite :memory:; Node portable rules tests; frontend lint/build. Protected files are hashed before and after. Browser smoke test with real student accounts and course data still required.
