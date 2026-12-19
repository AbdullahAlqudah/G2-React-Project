# MEGA 01 — Student Overview

Base: /api. All new endpoints require Sanctum, active verified student.
No client-supplied user_id/enrollment_id controls ownership.

GET /student/dashboard
- { data: { statistics, chart, recent_quiz_results, recent_activities, continue_learning, roadmap_progress, career_readiness_score } }
- statistics: enrolled_courses, completed_courses, in_progress_courses, not_started_courses, completed_lessons, watched_seconds, average_quiz_score (percentage or null), graded_quizzes.
- chart: last seven app-calendar days with date and completed_lessons.
- recent_quiz_results: id, title, type, percentage, passed, submitted_at; never raw snapshot/answers.
- recent_activities: id, type, title, at, course_id.
- roadmap_progress and career_readiness_score remain null pending team contracts.

GET /student/courses?search=React&status=in_progress&page=1&per_page=9
- Laravel paginated resource { data, links, meta }; filters: not_started, in_progress, completed.
- Item: id (enrollment), course_id, title, description, level, thumbnail_url, instructor_name, category_name, status, lessons_total, lessons_completed, progress_percentage, last_lesson_id, last_lesson_title, completed_at.
- Search matches literal title substring max 120 chars; per_page 1–24.
- Eligibility matches existing InstructorContentAccess. No learning-content payloads here.
- Status: completed if enrollment is completed; active starts once valid progress or last lesson exists; otherwise not_started.
- Percentage uses current course lessons as denominator; average quiz score is the arithmetic mean of each graded attempt's percentage (including placement, pending team scoring review), null when no scored attempts.

Existing DEV 3 routes consumed with no changes:
- GET /learning/courses/{course}/curriculum
- GET /learning/courses/{course}/lessons/{lesson}
- Auth: GET /user; POST /auth/login after GET /sanctum/csrf-cookie
- The snapshot's LogoutController is an empty class despite a registered store action. DEV 1 must complete session logout; MEGA 01 doesn't duplicate authentication.

Frontend routes: /student, /student/courses, /student/courses/:courseId (read-only bridge; not a completed Course Player).
