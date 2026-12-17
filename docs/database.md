# Database

The agreed schema is defined in `backend/database/migrations/2026_12_17_094952_create_careerpath_schema.php`. This project does not recreate or alter that schema.

## Business tables

`categories`, `career_paths`, `skills`, `career_path_skill`, `courses`, `course_skill`, `sections`, `lessons`, `quizzes`, `questions`, `saved_courses`, `orders`, `order_items`, `enrollments`, `reviews`, `lesson_progress`, `quiz_attempts`, `ai_sessions`, `roadmaps`, and the career-path users extension (20 business entities/pivot-dependent areas). `users` is shared infrastructure and business entity.

Infrastructure tables include Laravel users/session/password tables, cache, jobs, and personal access tokens. Exact columns, enum values, and constraints are authoritative in the migration.

## Key constraints

Pivot pairs are primary keys in `career_path_skill` and `course_skill`. Saved items, order items, enrollments, lesson progress, and reviews have uniqueness constraints described in the source migration. Soft deletes are supported for `users` and `courses`.
