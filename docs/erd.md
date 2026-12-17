# ERD

```mermaid
erDiagram
  users ||--o| career_paths : selected
  career_paths ||--o{ career_path_skill : has
  skills ||--o{ career_path_skill : has
  users ||--o{ courses : instructs
  categories ||--o{ courses : categorizes
  courses ||--o{ course_skill : has
  skills ||--o{ course_skill : has
  courses ||--o{ sections : has
  sections ||--o{ lessons : has
  courses ||--o{ quizzes : has
  lessons ||--o{ quizzes : has
  career_paths ||--o{ quizzes : placement
  quizzes ||--o{ questions : has
  skills ||--o{ questions : assesses
  users ||--o{ saved_courses : saves
  courses ||--o{ saved_courses : saved
  users ||--o{ orders : places
  orders ||--o{ order_items : contains
  courses ||--o{ order_items : purchased
  users ||--o{ enrollments : enrolled
  courses ||--o{ enrollments : has
  order_items ||--o| enrollments : creates
  lessons ||--o{ enrollments : last_lesson
  enrollments ||--o{ lesson_progress : tracks
  lessons ||--o{ lesson_progress : progress
  users ||--o{ quiz_attempts : attempts
  quizzes ||--o{ quiz_attempts : has
  users ||--o{ reviews : writes
  courses ||--o{ reviews : reviewed
  users ||--o{ reviews : instructor_review
  users ||--o{ ai_sessions : owns
  users ||--o{ roadmaps : owns
  career_paths ||--o{ roadmaps : guides
  ai_sessions ||--o{ roadmaps : creates
```
