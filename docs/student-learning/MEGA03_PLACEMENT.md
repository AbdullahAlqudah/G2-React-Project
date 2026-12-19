# DEV 5 — MEGA 03 Placement Assessment

## Scope and ownership

This module consumes DEV 1's career paths, required skills and student identity, and DEV 3's published placement quizzes. It defaults to users.career_path_id. A student can select a different path for this assessment only; it does not update their career goal or duplicate DEV 4 career-goal selection.

Each quiz is expected to contain 1–200 questions with positive marks and skills belonging to its career path. Invalid configurations are rejected instead of silently changing the instructor's question set. DEV 1 must assign path skills; DEV 3 must author valid questions. Existing payment/content access is unchanged. Only the quiz_attempts table is written, using the existing schema; no migration, model, factory, seeder or environment changes are made.

## Endpoints (relative to /api)

All routes require active, verified Sanctum student. Attempts are scoped by authenticated user_id and placement quiz type.

- GET /student/placement?career_path_id=1 — current career_goal_id, selectable paths, selected_path including required skills, and published quizzes (no question keys).
- GET /student/placement/attempts?page=1 — scoped history and pagination metadata.
- POST /student/placement/quizzes/{quiz}/start — create or resume one started attempt for that student and quiz. Private question snapshot is acquired using DEV 3 PublishedQuizContent in the same transaction.
- GET /student/placement/attempts/{attempt} — safe projection of own attempt.
- PATCH /student/placement/attempts/{attempt}/answer — {"question_id": 123, "answer": "A"}. MCQ value is exact option text, true/false value is a JSON boolean, written value is text (max 5000), null clears. No client score or identity accepted.
- POST /student/placement/attempts/{attempt}/submit — deterministic grading or submitted pending written grading, idempotent for the same attempt.

Status codes: 404 for inaccessible/mismatched/foreign attempts or unpublished new quiz; 403 for role/account restrictions; 422 for validation; 409 for attempts already submitted or unmanaged legacy active attempts.

## Snapshot and deadline

Shared question_snapshot is still a JSON list of questions. First private question has an extra _attempt metadata object (version:1, type:placement, title, instructions, career_path_id, career_path_title, required_skills, passing_grade, duration_minutes). This preserves the existing shape for the DEV 3 forStudent projection, which excludes keys, explanations, criteria and metadata. Never return the raw snapshot. Questions and scoring remain frozen even if the instructor edits/unpublishes after start. New starts require published quiz and approved instructor.

Server determines expiration using persisted started_at and frozen duration. On expired answer request, do not accept the late answer; finalize using previously received answers. Client auto-submits at deadline when connected; if browser is closed/offline the attempt is finalized on next start/submit/late-save. GET remains read-only. Frontend navigation saves drafts before moving to another question; explicit Save is available. Unsaved/offline answers are not guaranteed to survive closing the browser.

## Grading and DEV 4 handoff

Objective grading uses integer hundredths of marks, strict MCQ strings and true/false booleans. Overall percentage is rounded to two decimals. Unanswered questions earn zero toward the overall score. Only fully graded attempts count in dashboard average calculations. Written submissions are saved and marked submitted with null final score/passed until MEGA 06; no fabricated AI score. Empty written responses receive zero deterministically, just like any unanswered question.

Proposed skill_scores JSON for DEV 4 (confirm before consuming):
[
  {
    "skill_id": 12, "name": "PHP", "required_level": "intermediate",
    "question_count": 4, "answered_count": 3,
    "total_marks": 8, "earned_marks": 6, "percentage": 75,
    "evidence_status": "assessed", "pending_written_count": 0
  }
]

- Use stable skill_id, not translated names, for integration.
- If no answered question covers a required skill (including no questions for that skill), evidence_status=unverified and percentage=null. Do not treat it as a demonstrated failure/0% skill.
- If an answered written question is awaiting grading, evidence_status=pending_grading, earned_marks and percentage are null.
- Do not calculate a Job Match Score or overwrite the user's career goal in this module.
- DEV 4 should consume finalized assessed skills only, with attempt ID and date; agree evidence selection/recency policy and career readiness formula at integration. Legacy fixture skill_scores shapes are not converted.

## Shared dependencies and limitations

- MEGA 04 will extend the attempt infrastructure to course quizzes, including enrolled-access checks and post-grade answers/explanations. MEGA 03 intentionally does not reveal placement answer keys to keep retakes useful.
- MEGA 06 will perform validated Gemini written grading with retries, preserving the same frozen snapshot.
- Current UI is provisional and aligned with the student workspace. No final Figma supplied.
- No new environment keys.
- Tests use previous MEGA 01/02 and new StudentPlacementTest on disposable SQLite :memory:, plus portable Node rules tests and frontend lint/build. Browser smoke testing still needs verified real student accounts and authored/assigned career paths and quizzes.
