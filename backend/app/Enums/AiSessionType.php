<?php

namespace App\Enums;

enum AiSessionType: string
{
    case SkillGap = 'skill_gap';
    case MockInterview = 'mock_interview';
    case StudyChat = 'study_chat';
    case AdminInsights = 'admin_insights';
    case CourseRecommendations = 'course_recommendations';
}
