# DEV 5 — database handoff (MEGA 01)

Baseline: 938388e, existing shared schema in 2026_12_17_094952_create_careerpath_schema.php.
No changes to migrations, factories, seeders, models, or environment files are required by MEGA 01.

| Data | Existing source | Owner / integration |
|---|---|---|
| Student identity and career goal | users.id, role, status, email_verified_at, career_path_id | DEV 1 |
| Eligible enrollment | enrollments.user_id, course_id, order_item_id, status, last_lesson_id | DEV 2 |
| Payment confirmation | order_items.order_id/course_id; orders.user_id/status/paid_at | DEV 2 |
| Course structure | courses, sections, lessons, instructor metadata | DEV 3 |
| Lesson progress | lesson_progress (unique enrollment_id, lesson_id), watched_seconds, completed_at | DEV 5, writes planned MEGA 02 |
| Quiz results | quiz_attempts.user_id, quiz_id, score, total_marks, status, passed, submitted_at | DEV 5, writes planned MEGA 04 |
| Roadmap | roadmaps.user_id, career_path_id, steps, status | DEV 2; agree step IDs, completed status and evidence |
| Skill results | quiz_attempts.skill_scores; career_path_skill | DEV 5 -> DEV 4; agree skill IDs and evidence shape |

## Shared rules to confirm (not changes to schema)

- The shared enrollment authorization treats a null order_item_id as a confirmed free entitlement, including existing entitlements if a course price changes. DEV 2 must NEVER create a null-order entitlement for a new unpaid course; discuss recording the original entitlement source if necessary. Dashboard matches DEV 3's policy.
- A linked paid entitlement must have correct purchaser/course, paid status and non-null paid_at. Revoked, suspended or refunded access is excluded.
- Progress is counted only for lessons belonging to the enrollment's course. Enrollment status controls completion; a full lesson percentage alone does not guarantee course completion or certificate eligibility.
- Roadmap step identifiers, evidence and readiness weights are pending agreement; no guessed scores.
- Later attempt timing/passing rules and written grading snapshots require a team review. The existing question_snapshot is private.
