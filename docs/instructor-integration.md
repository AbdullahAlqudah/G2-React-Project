# Instructor & Course Management

Open `/instructor` after starting Laravel and Vite with the root README. This branch uses DEV 1 authentication and moderation from commit `4aefbe8`, the existing schema, Axios, Sanctum and the shared Gemini client. The lockfile was installed and tested with PHP 8.4.

Use a disposable database for seeding and API smoke tests. With custom ports, align `APP_URL`, `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS` and `VITE_API_URL`. Set `GEMINI_API_KEY` and a supported `GEMINI_MODEL` in Laravel's environment for live generation. The generator uses course description and lesson text, up to 18,000 characters per request. Generated content is validated, reviewed by the instructor and saved as a draft.

Media uses Laravel's private local disk. Set PHP and HTTP upload limits to allow a 100 MiB file plus multipart overhead for video. Application limits are 5 MiB for JPEG/PNG/WebP thumbnails, 100 MiB for MP4/WebM, and 20 MiB for PDF and additional resources.

## Integration contracts

Paths are relative to `/api`.

| Consumer | Request or hook | Contract |
| --- | --- | --- |
| DEV 1 / Instructor | `GET /user` and `GET /instructor/options/{categories,skills,career-paths}` | Instructor routes use DEV 1's Sanctum, account status, role and approval middleware. `EnsureContentEmailIsVerified` explicitly checks verification until the shared `User` implements `MustVerifyEmail`. Options are read from the shared tables. |
| DEV 1 / Admin | `GET /admin/courses` and `PATCH /admin/courses/{course}/{suspend,restore}` | Instructor publish and unpublish update the shared `courses.status`. Admin can suspend a course, blocking edits and student access. Publishing requires a lesson. |
| DEV 2 / Marketplace | `GET /instructor-content/courses?search=&category_id=&skill_id=&page=` | Paginated published catalog with course metadata, price, level, category, skills, thumbnail URL and basic instructor details. |
| DEV 2 / Course Details | `GET /courses/{course}/preview` and `GET /courses/{course}/preview/lessons/{lesson}` | Course preview contains course `data` and ordered `sections[].lessons[]` metadata. The lesson route serves text for a published lesson marked as a preview. |
| DEV 2 / Events | `CoursePublished`, `CourseUnpublished` | Laravel events carry `courseId` after instructor publish/unpublish and DEV 1 suspend/restore commits. Use them to invalidate catalog caches, then read current visibility using `InstructorContentAccess::catalog()`. |
| DEV 2 / Enrollment | `enrollments`, `order_items`, `orders`, `reviews` | DEV 2 writes confirmed Enrollment, payment and review records. DEV 3 reads them. Access checks active/completed Enrollment and validates linked paid orders against the course and purchaser. A confirmed Enrollment with no order supports free access. |
| DEV 5 / Course Player | `GET /learning/courses/{course}/curriculum`, `GET /learning/courses/{course}/lessons/{lesson}` | Returns ordered sections and lessons, published quiz metadata and authorized media URLs for eligible enrollments. Curriculum includes `enrollment.id`, `status`, `last_lesson_id` and `completed_at`. Use `InstructorContentAccess::eligibleEnrollment()` when writing progress. Existing eligible enrollments retain access to unpublished courses. |
| DEV 5 / Quiz Attempts | `GET /learning/quizzes/{quiz}/questions` | Read-only published quiz content. Student fields are `id`, `question`, `type`, `options`, `marks` and `skill_id`. |
| DEV 5 / Placement Test | `GET /learning/career-paths/{careerPath}/placement-quizzes` and the quiz content route | Lists published instructor-authored placement quizzes by career path. Placement questions require a skill. |
| DEV 5 / Grading | `App\Services\Learning\PublishedQuizContent` | In the attempt creation transaction, call `snapshotForAttempt($student, $quiz)`. It checks eligibility and acquires authoring locks. Save the result to `quiz_attempts.question_snapshot` and return only `forStudent($snapshot)`. Grade against the stored snapshot. MCQ uses the existing option text, True/False uses a boolean, and written grading uses `grading_criteria`. The private grading snapshot stays inside Laravel. |
| DEV 5 / Reporting | `lesson_progress`, `quiz_attempts`, `enrollments` | Instructor reports read course progress, attempts and completion from shared records scoped to the instructor's courses. |

A course always has a category and can be moved to another one. Its price of zero means free. Quiz total marks comes from the sum of the authored question marks. Unpublish a quiz before editing. Courses with orders or enrollments and quizzes with attempts are protected against deletion.

## Verification

- Run `php artisan test --compact` from `backend` with a local application key. `InstructorIntegrationTest` exercises instructor approval, Gemini draft review and publication, free and paid access, attempt snapshots, and instructor reporting. Its Gemini response and DEV 2/DEV 5 writes are local fixtures.
- Run `npm run lint` and `npm run build` from `frontend`.
- Import `docs/instructor.postman_collection.json`. Supply the local URLs and approved instructor credentials. Run with a disposable database and seeded categories.
- In the browser, sign in, create and publish a course with a lesson, then create and publish a quiz. Test generated drafts with a configured Gemini key. After merging DEV 2 and DEV 5, verify free Enrollment and Stripe test-mode Enrollment through Course Player and a graded attempt.
- Use [DEV 3 team handoff](dev3-team-handoff.md) for the copy-ready integration note.
