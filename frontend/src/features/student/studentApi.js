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
  tagTypes: ['StudentDashboard', 'StudentCourses'],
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
      invalidatesTags: (_data, error) => error ? [] : ['StudentDashboard', 'StudentCourses'],
    }),
  }),
})

export const {
  useStudentAccountQuery, useStudentDashboardQuery, useStudentCoursesQuery,
  useStudentCurriculumQuery, useStudentLessonQuery, useStudentProgressQuery, useSaveLessonProgressMutation,
} = studentApi

export async function loginStudent(fields) {
  const appUrl = api.defaults.baseURL.replace(/\/api\/?$/, '')
  await api.get('/sanctum/csrf-cookie', { baseURL: appUrl })
  return api.post('/auth/login', fields)
}
