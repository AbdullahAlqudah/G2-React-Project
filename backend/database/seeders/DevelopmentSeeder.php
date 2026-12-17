<?php

namespace Database\Seeders;

use App\Models\AiSession;
use App\Models\CareerPath;
use App\Models\Category;
use App\Models\Course;
use App\Models\Enrollment;
use App\Models\Lesson;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Question;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\Review;
use App\Models\Roadmap;
use App\Models\SavedCourse;
use App\Models\Section;
use App\Models\Skill;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DevelopmentSeeder extends Seeder
{
    public function run(): void
    {
        $password = (string) env('DEV_ACCOUNT_PASSWORD', 'CareerPath!2026');

        $admin = User::updateOrCreate(['email' => env('DEV_ADMIN_EMAIL', 'admin@careerpath.test')], [
            'name' => 'Development Admin', 'password' => Hash::make($password), 'email_verified_at' => now(),
            'role' => 'admin', 'status' => 'active', 'instructor_status' => null,
        ]);

        $instructors = collect();
        foreach (['Amina Hassan', 'Daniel Kim', 'Priya Nair', 'Mateo Rivera', 'Sophia Chen'] as $i => $name) {
            $instructors->push(User::updateOrCreate(['email' => 'instructor'.($i + 1).'@careerpath.test'], [
                'name' => $name, 'password' => Hash::make($password), 'email_verified_at' => now(),
                'role' => 'instructor', 'status' => 'active', 'instructor_status' => 'approved',
            ]));
        }
        foreach (['Liam Brooks', 'Zara Mensah'] as $i => $name) {
            User::updateOrCreate(['email' => 'pending'.($i + 1).'@careerpath.test'], [
                'name' => $name, 'password' => Hash::make($password), 'email_verified_at' => now(),
                'role' => 'instructor', 'status' => 'active', 'instructor_status' => 'pending',
            ]);
        }
        $students = collect();
        foreach (range(1, 10) as $i) {
            $students->push(User::updateOrCreate(['email' => "student{$i}@careerpath.test"], [
                'name' => "Development Student {$i}", 'password' => Hash::make($password), 'email_verified_at' => now(),
                'role' => 'student', 'status' => 'active', 'instructor_status' => null,
            ]));
        }

        $categories = collect([
            'Web Development', 'Data Science', 'Artificial Intelligence', 'Cybersecurity', 'Cloud Computing',
            'Mobile Development', 'Software Engineering', 'Career Skills',
        ])->map(fn ($name) => Category::updateOrCreate(['name' => $name], ['description' => "Courses focused on {$name}."]));

        $skillNames = [
            'HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'PHP', 'Laravel', 'Python', 'SQL', 'Git', 'REST APIs',
            'Docker', 'Kubernetes', 'AWS', 'Data Structures', 'Algorithms', 'Machine Learning', 'TensorFlow', 'Pandas', 'Statistics',
            'Tableau', 'Network Security', 'Linux', 'Penetration Testing', 'Cryptography', 'Cybersecurity', 'Cloud Architecture', 'Figma', 'Agile',
        ];
        $skills = collect($skillNames)->map(fn ($name) => Skill::updateOrCreate(['name' => $name], ['description' => "Practical knowledge of {$name}."]));

        $pathData = [
            ['Full Stack Developer', 'Build complete web applications.', ['HTML', 'CSS', 'JavaScript', 'React', 'Node.js', 'SQL', 'REST APIs', 'Git']],
            ['Frontend Developer', 'Create accessible and responsive interfaces.', ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React', 'Figma', 'Git']],
            ['Backend Developer', 'Design reliable server systems and APIs.', ['PHP', 'Laravel', 'Node.js', 'SQL', 'REST APIs', 'Docker', 'Git']],
            ['AI Engineer', 'Build and deploy intelligent systems.', ['Python', 'Machine Learning', 'TensorFlow', 'Pandas', 'Statistics', 'Docker', 'AWS']],
            ['Data Analyst', 'Turn data into actionable decisions.', ['Python', 'SQL', 'Pandas', 'Statistics', 'Tableau', 'Data Structures']],
            ['Cybersecurity Specialist', 'Protect systems, networks, and data.', ['Linux', 'Network Security', 'Penetration Testing', 'Cryptography', 'Cybersecurity', 'AWS']],
        ];
        $paths = collect();
        foreach ($pathData as [$title, $description, $skillNamesForPath]) {
            $path = CareerPath::updateOrCreate(['title' => $title], ['description' => $description]);
            $levels = ['beginner', 'intermediate', 'advanced'];
            foreach ($skillNamesForPath as $i => $skillName) {
                $skill = $skills->firstWhere('name', $skillName);
                $path->skills()->syncWithoutDetaching([$skill->id => ['required_level' => $levels[$i % 3]]]);
            }
            $paths->push($path);
        }

        $courseTitles = [
            'Modern Full-Stack Web Development', 'Advanced React Interfaces', 'Node.js API Engineering', 'Laravel Application Architecture',
            'Frontend Accessibility Masterclass', 'TypeScript for Production', 'Python Backend Foundations', 'Database Design and SQL',
            'Machine Learning Engineering', 'Deep Learning with TensorFlow', 'Data Analysis with Python', 'Business Intelligence with Tableau',
            'Ethical Hacking Fundamentals', 'Linux Security Operations', 'Cloud Security Architecture', 'AWS Cloud Practitioner Lab',
            'Mobile App Development Foundations', 'Software Engineering Agile Practices',
        ];
        $courses = collect();
        foreach ($courseTitles as $i => $title) {
            $course = Course::updateOrCreate(['title' => $title], [
                'instructor_id' => $instructors[$i % $instructors->count()]->id,
                'category_id' => $categories[$i % $categories->count()]->id,
                'description' => "A practical development course covering {$title} through guided projects and exercises.",
                'thumbnail' => null, 'price' => $i % 5 === 0 ? 0 : (49 + ($i * 7) % 100),
                'level' => ['beginner', 'intermediate', 'advanced'][$i % 3], 'status' => $i === 17 ? 'draft' : 'published',
            ]);
            $courseSkills = $skills->slice(($i * 3) % $skills->count(), 4);
            $course->skills()->sync($courseSkills->pluck('id')->all());
            $courses->push($course);
        }

        foreach ($courses as $course) {
            foreach (range(1, 3) as $sectionNumber) {
                $section = Section::updateOrCreate(['course_id' => $course->id, 'title' => "Module {$sectionNumber}: {$course->title}"], [
                    'position' => $sectionNumber,
                ]);
                foreach (range(1, 3) as $lessonNumber) {
                    Lesson::updateOrCreate(['section_id' => $section->id, 'title' => "Lesson {$lessonNumber}: Core Concepts"], [
                        'content' => "In this lesson learners explore core concepts for {$course->title}.",
                        'video_path' => null, 'materials' => [['name' => 'Lesson exercise', 'path' => '/fixtures/exercise.pdf']],
                        'duration_seconds' => 900 + ($lessonNumber * 180), 'position' => $lessonNumber, 'is_preview' => $lessonNumber === 1,
                    ]);
                }
            }
        }

        $creator = $instructors->first();
        foreach ($courses as $course) {
            $quiz = Quiz::updateOrCreate(['course_id' => $course->id, 'title' => "{$course->title} Final Check"], [
                'lesson_id' => null, 'career_path_id' => null, 'created_by' => $creator->id, 'instructions' => 'Choose the best answer.',
                'type' => 'course', 'duration_minutes' => 30, 'passing_grade' => 60, 'is_published' => true,
            ]);
            Question::updateOrCreate(['quiz_id' => $quiz->id, 'question' => "Which statement best describes {$course->title}?"], [
                'skill_id' => $course->skills()->first()?->id, 'created_by' => $creator->id, 'type' => 'mcq',
                'options' => ['A structured, practical learning discipline', 'An untested product', 'A file format', 'A hardware component'],
                'correct_answer' => ['A structured, practical learning discipline'], 'explanation' => 'The course applies its subject through structured practice.',
                'marks' => 1, 'difficulty' => 'beginner', 'is_ai_generated' => false,
            ]);
        }
        foreach ($paths as $path) {
            $quiz = Quiz::updateOrCreate(['career_path_id' => $path->id, 'title' => "{$path->title} Placement Test"], [
                'course_id' => null, 'lesson_id' => null, 'created_by' => $creator->id, 'instructions' => 'Placement test covering the role foundations.',
                'type' => 'placement', 'duration_minutes' => 45, 'passing_grade' => 70, 'is_published' => true,
            ]);
            Question::updateOrCreate(['quiz_id' => $quiz->id, 'question' => "In {$path->title}, which foundation is most important?"], [
                'skill_id' => $path->skills()->first()?->id, 'created_by' => $creator->id, 'type' => 'mcq',
                'options' => ['Role-specific fundamentals', 'Guessing', 'Avoiding practice', 'Ignoring requirements'],
                'correct_answer' => ['Role-specific fundamentals'], 'explanation' => 'Role foundations provide a reliable starting point.',
                'marks' => 1, 'difficulty' => 'beginner', 'is_ai_generated' => false,
            ]);
            Question::updateOrCreate(['quiz_id' => $quiz->id, 'question' => 'Continuous learning is useful for this career path.'], [
                'skill_id' => $path->skills()->first()?->id, 'created_by' => $creator->id, 'type' => 'true_false',
                'options' => [true, false], 'correct_answer' => [true], 'explanation' => 'Technology roles require ongoing learning.',
                'marks' => 1, 'difficulty' => 'beginner', 'is_ai_generated' => false,
            ]);
            Question::updateOrCreate(['quiz_id' => $quiz->id, 'question' => "Describe one practical next step for a {$path->title}."], [
                'skill_id' => $path->skills()->first()?->id, 'created_by' => $creator->id, 'type' => 'written',
                'options' => null, 'correct_answer' => null, 'grading_criteria' => 'Specific, realistic, and aligned with the role.',
                'explanation' => null, 'marks' => 3, 'difficulty' => 'intermediate', 'is_ai_generated' => false,
            ]);
        }

        foreach ($students as $i => $student) {
            $course = $courses[$i % $courses->count()];
            Enrollment::firstOrCreate(['user_id' => $student->id, 'course_id' => $course->id], ['status' => 'active']);
            SavedCourse::firstOrCreate(['user_id' => $student->id, 'course_id' => $courses[($i + 1) % $courses->count()]->id, 'type' => 'cart']);
            SavedCourse::firstOrCreate(['user_id' => $student->id, 'course_id' => $courses[($i + 2) % $courses->count()]->id, 'type' => 'wishlist']);
        }

        foreach ($students->take(5) as $i => $student) {
            $course = $courses[$i];
            $order = Order::updateOrCreate(['stripe_session_id' => "dev_fixture_{$student->id}_{$course->id}"], [
                'user_id' => $student->id, 'total' => $course->price, 'currency' => 'USD', 'status' => 'paid',
                'stripe_payment_intent_id' => "dev_pi_{$student->id}_{$course->id}", 'paid_at' => now(),
            ]);
            $item = OrderItem::firstOrCreate(['order_id' => $order->id, 'course_id' => $course->id], ['price' => $course->price]);
            Enrollment::updateOrCreate(['user_id' => $student->id, 'course_id' => $course->id], [
                'order_item_id' => $item->id, 'status' => 'active',
            ]);
            Review::firstOrCreate(['user_id' => $student->id, 'course_id' => $course->id], [
                'instructor_id' => null, 'rating' => 4 + ($i % 2), 'comment' => 'Clear lessons and useful practical examples.', 'is_hidden' => false,
            ]);
        }

        foreach ($students->take(6) as $i => $student) {
            $enrollment = Enrollment::where('user_id', $student->id)->first();
            $lesson = $enrollment?->course->sections()->first()?->lessons()->first();
            if ($lesson) {
                $enrollment->lessonProgress()->firstOrCreate(['lesson_id' => $lesson->id], ['watched_seconds' => 300, 'completed_at' => now()]);
            }
            $quiz = Quiz::where('type', 'course')->where('course_id', $courses[$i % $courses->count()]->id)->first();
            if ($quiz) {
                QuizAttempt::firstOrCreate(['user_id' => $student->id, 'quiz_id' => $quiz->id], [
                    'question_snapshot' => [['id' => 1, 'question' => 'Development fixture']], 'answers' => [['question_id' => 1, 'answer' => 'A']],
                    'skill_scores' => ['General' => 80], 'ai_feedback' => ['summary' => 'Development fixture'], 'score' => 80,
                    'total_marks' => 100, 'passed' => true, 'status' => 'graded', 'started_at' => now()->subHour(), 'submitted_at' => now(),
                ]);
            }
            AiSession::firstOrCreate(['user_id' => $student->id, 'type' => 'skill_gap', 'course_id' => $courses[$i % $courses->count()]->id], [
                'lesson_id' => null, 'career_path_id' => null, 'input' => ['prompt' => 'Development fixture'], 'result' => ['summary' => 'No external AI call made'], 'status' => 'completed',
            ]);
            Roadmap::firstOrCreate(['user_id' => $student->id, 'career_path_id' => $paths[$i % $paths->count()]->id, 'title' => 'Development roadmap '.($i + 1)], [
                'ai_session_id' => null, 'steps' => [['title' => 'Learn fundamentals', 'status' => 'pending']], 'status' => 'active',
            ]);
        }

        $this->command?->info('Development fixtures seeded. Payment fixtures are simulated and not verified transactions.');
    }
}
