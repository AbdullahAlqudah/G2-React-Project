import { createApi } from '@reduxjs/toolkit/query/react'
import { api } from '../../services/api'

const baseQuery = async (config, { signal }) => {
  try {
    const response = await api.request({ ...config, signal })
    return { data: response.data }
  } catch (error) {
    return { error: { status: error.status ?? 'NETWORK', message: error.message, errors: error.errors ?? {} } }
  }
}

export const studentApi = createApi({
  reducerPath: 'studentApi',
  baseQuery,
  keepUnusedDataFor: 0,
  refetchOnMountOrArgChange: true,
  tagTypes: ['StudentDashboard', 'StudentCourses', 'PlacementHistory', 'CourseQuizHistory', 'CourseCompletion', 'Certificates', 'CareerProgress', 'Roadmaps', 'StudyChat'],
  endpoints: (build) => ({
    studentAccount: build.query({ query: () => ({ url: '/user' }) }),
    studentDashboard: build.query({
      query: () => ({ url: '/student/dashboard' }),
      providesTags: ['StudentDashboard'],
    }),
    studentCourses: build.query({
      query: ({ search, status, page }) => ({
        url: '/student/courses', params: { search: search || undefined, status: status || undefined, page, per_page: 9 },
      }),
      providesTags: ['StudentCourses'],
    }),
    studentCurriculum: build.query({
      query: ({ courseId }) => ({ url: '/learning/courses/' + courseId + '/curriculum' }),
    }),
    studentLesson: build.query({
      query: ({ courseId, lessonId }) => ({ url: '/learning/courses/' + courseId + '/lessons/' + lessonId }),
    }),
    studentProgress: build.query({
      query: ({ courseId }) => ({ url: '/student/courses/' + courseId + '/progress' }),
    }),
    saveLessonProgress: build.mutation({
      query: ({ courseId, lessonId, data }) => ({
        method: 'PATCH', url: '/student/courses/' + courseId + '/lessons/' + lessonId + '/progress', data,
      }),
      invalidatesTags: (_data, error) => error ? [] : ['StudentDashboard', 'StudentCourses', 'CourseCompletion'],
    }),
    placementOverview: build.query({
      query: ({ pathId }) => ({ url: '/student/placement', params: { career_path_id: pathId || undefined } }),
    }),
    placementHistory: build.query({
      query: ({ page }) => ({ url: '/student/placement/attempts', params: { page } }),
      providesTags: ['PlacementHistory'],
    }),
    placementAttempt: build.query({
      query: ({ attemptId }) => ({ url: '/student/placement/attempts/' + attemptId }),
    }),
    startPlacement: build.mutation({
      query: ({ quizId }) => ({ method: 'POST', url: '/student/placement/quizzes/' + quizId + '/start' }),
      invalidatesTags: (_data, error) => error ? [] : ['PlacementHistory', 'StudentDashboard', 'CareerProgress'],
    }),
    savePlacementAnswer: build.mutation({
      query: ({ attemptId, questionId, answer }) => ({
        method: 'PATCH', url: '/student/placement/attempts/' + attemptId + '/answer',
        data: { question_id: questionId, answer },
      }),
      invalidatesTags: (result, error) => !error && result?.data?.status !== 'started' ? ['PlacementHistory', 'StudentDashboard', 'CareerProgress'] : [],
    }),
    submitPlacement: build.mutation({
      query: ({ attemptId }) => ({ method: 'POST', url: '/student/placement/attempts/' + attemptId + '/submit' }),
      invalidatesTags: (_data, error) => error ? [] : ['PlacementHistory', 'StudentDashboard', 'CareerProgress'],
    }),
    courseQuizzes: build.query({
      query: ({ courseId, page }) => ({ url: '/student/quizzes', params: { course_id: courseId || undefined, page } }),
    }),
    courseQuizHistory: build.query({
      query: ({ courseId, page }) => ({ url: '/student/quizzes/attempts', params: { course_id: courseId || undefined, page } }),
      providesTags: ['CourseQuizHistory'],
    }),
    courseQuizAttempt: build.query({
      query: ({ attemptId }) => ({ url: '/student/quizzes/attempts/' + attemptId }),
    }),
    startCourseQuiz: build.mutation({
      query: ({ quizId }) => ({ method: 'POST', url: '/student/quizzes/' + quizId + '/start' }),
      invalidatesTags: (_data, error) => error ? [] : ['CourseQuizHistory', 'StudentDashboard', 'CourseCompletion'],
    }),
    saveCourseQuizAnswer: build.mutation({
      query: ({ attemptId, questionId, answer }) => ({
        method: 'PATCH', url: '/student/quizzes/attempts/' + attemptId + '/answer',
        data: { question_id: questionId, answer },
      }),
      invalidatesTags: (result, error) => !error && result?.data?.status !== 'started' ? ['CourseQuizHistory', 'StudentDashboard', 'CourseCompletion'] : [],
    }),
    submitCourseQuiz: build.mutation({
      query: ({ attemptId }) => ({ method: 'POST', url: '/student/quizzes/attempts/' + attemptId + '/submit' }),
      invalidatesTags: (_data, error) => error ? [] : ['CourseQuizHistory', 'StudentDashboard', 'CourseCompletion'],
    }),
    courseCompletion: build.query({
      query: ({ courseId }) => ({ url: '/student/courses/' + courseId + '/completion' }),
      providesTags: ['CourseCompletion'],
    }),
    completeCourse: build.mutation({
      query: ({ courseId }) => ({ method: 'POST', url: '/student/courses/' + courseId + '/complete' }),
      invalidatesTags: (_data, error) => error ? [] : ['CourseCompletion', 'StudentDashboard', 'StudentCourses', 'CareerProgress', 'Roadmaps'],
    }),
    issueCertificate: build.mutation({
      query: ({ courseId }) => ({ method: 'POST', url: '/student/courses/' + courseId + '/certificate' }),
      invalidatesTags: (_data, error) => error ? [] : ['CourseCompletion', 'Certificates'],
    }),
    studentCertificates: build.query({
      query: ({ page }) => ({ url: '/student/certificates', params: { page } }),
      providesTags: ['Certificates'],
    }),
    studentCertificate: build.query({
      query: ({ code }) => ({ url: '/student/certificates/' + encodeURIComponent(code) }),
      providesTags: ['Certificates'],
    }),
    careerProgress: build.query({
      query: () => ({ url: '/student/progress' }),
      providesTags: ['CareerProgress'],
    }),
    studentRoadmaps: build.query({
      query: ({ page }) => ({ url: '/student/roadmaps', params: { page } }),
      providesTags: ['Roadmaps'],
    }),
    updateRoadmapStep: build.mutation({
      query: ({ id, index, data }) => ({ method: 'PATCH', url: '/student/roadmaps/' + id + '/steps/' + index, data }),
      invalidatesTags: (_data, error) => error ? [] : ['Roadmaps', 'CareerProgress', 'StudentDashboard'],
    }),
    studyHistory: build.query({
      query: ({ courseId, lessonId, page }) => ({ url: '/student/courses/' + courseId + '/lessons/' + lessonId + '/study-chat', params: { page } }),
      providesTags: ['StudyChat'],
    }),
    sendStudyMessage: build.mutation({
      query: ({ courseId, lessonId, data }) => ({ method: 'POST', url: '/student/courses/' + courseId + '/lessons/' + lessonId + '/study-chat', data }),
      invalidatesTags: (_data, error) => error ? [] : ['StudyChat'],
    }),
    clearStudyHistory: build.mutation({
      query: ({ courseId, lessonId }) => ({ method: 'DELETE', url: '/student/courses/' + courseId + '/lessons/' + lessonId + '/study-chat' }),
      invalidatesTags: (_data, error) => error ? [] : ['StudyChat'],
    }),
    gradeCourseAttempt: build.mutation({
      query: ({ attemptId }) => ({ method: 'POST', url: '/student/quizzes/attempts/' + attemptId + '/grade' }),
      invalidatesTags: (_data, error) => error ? [] : ['CourseQuizHistory', 'StudentDashboard', 'CourseCompletion'],
    }),
    gradePlacementAttempt: build.mutation({
      query: ({ attemptId }) => ({ method: 'POST', url: '/student/placement/attempts/' + attemptId + '/grade' }),
      invalidatesTags: (_data, error) => error ? [] : ['PlacementHistory', 'StudentDashboard', 'CareerProgress'],
    }),
  }),
})

export const {
  useStudentAccountQuery, useStudentDashboardQuery, useStudentCoursesQuery,
  useStudentCurriculumQuery, useStudentLessonQuery, useStudentProgressQuery, useSaveLessonProgressMutation,
  usePlacementOverviewQuery, usePlacementHistoryQuery, usePlacementAttemptQuery,
  useStartPlacementMutation, useSavePlacementAnswerMutation, useSubmitPlacementMutation,
  useCourseQuizzesQuery, useCourseQuizHistoryQuery, useCourseQuizAttemptQuery,
  useStartCourseQuizMutation, useSaveCourseQuizAnswerMutation, useSubmitCourseQuizMutation,
  useCourseCompletionQuery, useCompleteCourseMutation, useIssueCertificateMutation,
  useStudentCertificatesQuery, useStudentCertificateQuery, useCareerProgressQuery, useStudentRoadmapsQuery, useUpdateRoadmapStepMutation,
  useStudyHistoryQuery, useSendStudyMessageMutation, useClearStudyHistoryMutation, useGradeCourseAttemptMutation, useGradePlacementAttemptMutation,
} = studentApi

export async function loginStudent(fields) {
  const appUrl = api.defaults.baseURL.replace(/\/api\/?$/, '')
  await api.get('/sanctum/csrf-cookie', { baseURL: appUrl })
  return api.post('/auth/login', fields)
}
