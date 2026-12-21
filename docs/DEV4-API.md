
# CareerPath AI — DEV4 API Documentation

**Developer:** Mohammad Altarifi
**Branch:** Tarifi
**Backend:** Laravel 12
**Authentication:** Laravel Sanctum
**AI Provider:** Google Gemini

---

## 1. Overview

DEV4 is responsible for:

- Career Goal Selection
- CV Analysis
- Job Description Analysis
- Skill Gap Analysis
- Career Analysis History
- AI Mock Interview
- Mock Interview Evaluation and History

## 2. Base URL

http://127.0.0.1:8000/api

### Request Headers

Accept: application/json
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

Authorization is required for all student endpoints.

---

## 3. Career Goal Selection

### 3.1 Get All Career Paths

GET /api/career-paths

Authentication: Public
Success Status: 200

Returns all available career paths with their required skills.

Response fields:

- id
- title
- description
- skills_count
- skills
  - id
  - name
  - description
  - required_level

### 3.2 Get Career Path Details

GET /api/career-paths/{id}

Authentication: Public
Success Status: 200
Not Found: 404

### 3.3 Get Current Career Goal

GET /api/student/career-goal

Authentication: Student
Success Status: 200

Returns the selected career path or null if no career
goal has been selected.

### 3.4 Select or Update Career Goal

PUT /api/student/career-goal

Authentication: Student
Success Status: 200

Request Body:

```json
{
    "career_path_id": 3
}
```

Validation:

- career_path_id: required, integer, existing career path

The selected career path is stored in users.career_path_id.

---

## 4. Career Analysis

All endpoints require an authenticated student.

Both endpoints accept requests without a CV. Consent is required in both modes.

CV Requirements:

- PDF format
- Maximum size: 5 MB
- Private local storage
- Valid PDF header
- User consent before AI processing

### 4.1 Analyze a Career Path

POST /api/student/career-analysis/career-path

Success Status: 201

Request Body:

```json
{
    "career_path_id": 3,
    "consent": true
}
```

Validation:

- career_path_id: required, integer, exists
- consent: required, accepted

Process:

Without an available CV, the service snapshots the selected catalog path and its required skills without calling Gemini. With a CV, it extracts technical skill evidence and compares it with the target. Both modes save a session.

### 4.2 Analyze a Job Description

POST /api/student/career-analysis/job-description

Success Status: 201

Request Body:

```json
{
    "job_description": "We are hiring a Junior Backend Developer with PHP, Laravel, MySQL, Git and Docker skills.",
    "consent": true
}
```

Validation:

- job_description: required, string, 30-15000 characters
- consent: required, accepted

The service extracts stated job requirements with Gemini in either mode. Required and preferred skills remain separate. The raw job description is not saved in the session.

### 4.3 Get Analysis History

GET /api/student/career-analysis?page=1

Success Status: 200

Returns the student's own skill gap analysis sessions.

Pagination: 10 records per page.

### 4.4 Get Analysis Details

GET /api/student/career-analysis/{id}

Success Status: 200
Not Found: 404

Students can only access their own analysis sessions.

---

## 5. Career Analysis Result Structure

### CV Analysis

- summary
- technical_skills
- soft_skills
- experience
- education
- certifications
- projects
- languages
- suggested_career_paths

### Job Description Analysis

- job_title
- summary
- required_skills
- preferred_skills
- soft_skills
- responsibilities
- experience_required
- education_required
- seniority_level
- certifications_required

### Skill Gap Analysis

Example result:

```json
{
    "match_score": 62.5,
    "total_required_skills": 8,
    "matched_count": 5,
    "missing_count": 3,
    "matched_skills": [
        "PHP",
        "Laravel",
        "MySQL",
        "REST APIs",
        "Git"
    ],
    "missing_skills": [
        "Docker",
        "Redis",
        "Linux"
    ],
    "additional_skills": [
        "React"
    ]
}
```

Match Score Formula:

Match Score = (Matched Skills / Required Skills) * 100

Rules:

- Duplicate skills are ignored.
- Skill names are normalized.
- Known aliases are supported.
- Required skills have equal weights.
- Preferred skills are calculated separately.
- No required skills returns a null match score.
- CV claims do not represent verified skill mastery.

### Stored Analysis Result

Completed results include `analysis_mode`. In `general` mode a path returns `target.title`, `target.summary` and `target.required_skills`. A job returns the validated `job_analysis` and `models.job_analysis`. The interface uses these requirements to suggest learning activities. General results omit `cv_analysis`, `skill_gap` and all personal scores. A missing private file or no extractable technical skills also yields general guidance. Invalid files and provider failures retain the existing error handling.

In `personalized` mode the following fields describe CV evidence and its overlap with the target. Older completed results containing `skill_gap` have the same meaning without the mode field.

Career path analysis:

- cv_analysis
- skill_gap
- models.cv_analysis

Job description analysis:

- cv_analysis
- job_analysis
- skill_gap
- models.cv_analysis
- models.job_analysis

---

## 6. AI Mock Interview

All endpoints require an authenticated student.

### 6.1 Start Interview

POST /api/student/mock-interviews

Success Status: 201

Request Body:

```json
{
    "career_path_id": 3,
    "level": "junior",
    "interview_type": "technical",
    "questions_count": 5,
    "consent": true
}
```

Available Levels:

- junior
- mid
- senior

Interview Types:

- technical
- hr
- mixed

Available Question Counts:

- 5
- 10
- 15

Gemini generates all questions at the beginning
of the interview.

Expected answers are hidden until completion.

### 6.2 Get Interview History

GET /api/student/mock-interviews?page=1

Success Status: 200

Pagination: 10 records per page.

Returns only the authenticated student's interviews.

### 6.3 Get Interview Details

GET /api/student/mock-interviews/{id}

Success Status: 200
Not Found: 404

Returns interview settings, status, progress and
the current question when available.

### 6.4 Submit Interview Answer

POST /api/student/mock-interviews/{id}/answer

Success Status: 200

Request Body:

```json
{
    "question_id": 1,
    "answer": "Laravel is a PHP framework used to build web applications."
}
```

Validation:

- question_id: required, integer, 1-15
- answer: required, string, maximum 5000 characters

Rules:

- Questions must be answered sequentially.
- Questions cannot be skipped.
- Duplicate answers are rejected.
- Completed interviews cannot receive new answers.
- Answer submission does not call Gemini.

### 6.5 Finish and Evaluate Interview

POST /api/student/mock-interviews/{id}/finish

Success Status: 200

Request Body:

```json
{
    "consent": true
}
```

Rules:

- All questions must be answered.
- Gemini evaluates all submitted answers.
- Each answer receives a score between 0 and 10.
- Laravel calculates the final percentage.
- Completed evaluations are reused.
- Evaluation failures allow retry.
- Stale pending evaluations can be retried after
  10 minutes if all questions have been answered.

---

## 7. Mock Interview Response Fields

- id
- career_path_id
- career_path
- level
- interview_type
- status
- questions_count
- answered_count
- current_question_number
- current_question
- ready_to_finish
- progress
- created_at
- updated_at

Additional fields available after completion:

- questions
- answers
- evaluation
- final_score

### Evaluation Structure

- question_evaluations
  - question_id
  - score
  - feedback
  - improved_answer
- strengths
- weaknesses
- recommendations
- summary
- total_score
- max_score
- final_score

Final Score Formula:

Final Score = (Total Score / Maximum Score) * 100

Interview evaluations are intended for learning
and practice, not hiring decisions.

---

## 8. AI Session Statuses

| Status | Description |
|---|---|
| pending | AI generation or evaluation is pending |
| in_progress | Session is active or analysis is processing |
| completed | Session completed successfully |
| failed | Session failed |

DEV4 uses the following ai_sessions types:

- skill_gap
- mock_interview

---

## 9. Gemini Configuration

Configure backend/.env:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODEL_1=gemini-3.5-flash
GEMINI_FALLBACK_MODEL_2=gemini-2.5-flash
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta
GEMINI_TIMEOUT=60
```

Model fallback order:

1. gemini-3.5-flash-lite
2. gemini-3.5-flash
3. gemini-2.5-flash

Gemini Service Features:

- Text generation
- JSON generation
- PDF attachments
- Model fallback
- Connection timeout handling
- Invalid JSON handling
- Safety response handling
- Model usage logging

CV analysis is cached for 24 hours using the
student ID and SHA-256 hash of the PDF content.

Changing the CV content invalidates the cache lookup.

Never commit real API keys.

---

## 10. HTTP Status Codes

| Code | Description |
|---|---|
| 200 | Successful request |
| 201 | Resource created |
| 401 | Unauthenticated |
| 403 | Unauthorized role |
| 404 | Resource not found |
| 422 | Validation or business rule failure |
| 429 | Too many requests |
| 503 | AI service unavailable |

Frontend clients must handle validation errors
and AI service failures.

AI endpoints may take longer than standard CRUD
requests because of model fallback.

---

## 11. Team Integration

### DEV1 — Authentication and CV Upload

- Provides authenticated student accounts.
- Handles CV upload and storage.
- Stores the relative CV path in users.cv_path.
- CV storage must use the private local disk.
- Provides career paths and required skills.
- CV replacement and deletion should consider
  cached analysis data.

### DEV2 — AI Roadmap and Recommendations

Use completed skill_gap sessions belonging to
the authenticated student.

Available integration data:

- ai_sessions.id
- ai_sessions.user_id
- ai_sessions.career_path_id
- ai_sessions.result.cv_analysis
- ai_sessions.result.skill_gap.missing_skills
- ai_sessions.result.skill_gap.matched_skills
- ai_sessions.result.skill_gap.match_score

Use missing skills to generate personalized
roadmaps and course recommendations.

### DEV3 — Instructor and Question Bank

Mock interview questions are generated dynamically
by Gemini and stored in ai_sessions.

The instructor question bank is independent
from the mock interview system.

### DEV5 — Student Progress and Readiness

Available integration data:

- users.career_path_id
- Completed skill gap analysis results
- Completed mock interview final scores

Mock interview final score is stored in:

ai_sessions.result.evaluation.final_score

Placement test results should be used to verify
actual student skills.

CV match score alone should not determine
student readiness.

---

## 12. Database

DEV4 uses existing database tables:

- users
- career_paths
- skills
- career_path_skill
- ai_sessions

No additional migrations are required.

---

## 13. Automated Testing

Run all tests:

```bash
php artisan test
```

Verified results:

| Test Suite | Passed |
|---|---:|
| Foundation and Example Tests | 4 |
| SkillGapServiceTest | 9 |
| CareerGoalTest | 12 |
| GeminiServiceTest | 13 |
| CvAnalysisTest | 15 |
| JobDescriptionAnalysisTest | 12 |
| CareerAnalysisTest | 16 |
| MockInterviewTest | 24 |
| Total | 105 |

Total assertions: 336
Failed tests: 0

Automated AI tests use mocked responses.

---

## 14. Security

- Laravel Sanctum authentication
- Student role authorization
- Resource ownership verification
- Request validation
- Private CV storage
- Explicit AI processing consent
- API rate limiting
- Hidden interview answers before completion
- AI response validation
- API keys excluded from Git
- User-specific CV cache keys
- Untrusted input handling in AI prompts

---

## 15. Known Limitations

- Mock interviews currently support text only.
- AI-generated results may vary.
- Live availability of fallback models is not guaranteed.
- CV upload integration with DEV1 requires verification.
- Skill matching uses predefined aliases and equal weights.
- CV cache entries expire after 24 hours.
- Cache deletion on CV removal requires coordination.
- Pending recovery does not fully eliminate concurrent
  evaluation risks.
- Interrupted initial question generation may leave
  a pending session.
- Automated tests use SQLite and mocked AI responses.
- Full production integration testing is still required.

---

## 16. Implementation Status

- [x] Career Goal Selection
- [x] CV Analysis
- [x] Job Description Analysis
- [x] Skill Gap Analysis
- [x] Analysis History
- [x] Mock Interview Generation
- [x] Interview Answer Submission
- [x] Interview Evaluation
- [x] Interview History
- [x] Gemini Fallback
- [x] CV Caching
- [x] Pending Evaluation Recovery
- [x] Automated Testing
- [x] API Documentation
- [ ] React Frontend Integration
- [ ] Full Team Integration Testing

---

**Total API Endpoints: 13**

**Developer: Mohammad Altarifi — DEV4**
