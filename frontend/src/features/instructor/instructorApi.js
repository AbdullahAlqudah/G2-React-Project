import { createApi } from '@reduxjs/toolkit/query/react'
import { api } from '../../services/api'

const baseQuery = async (config, { signal }) => {
  try {
    const response = await api.request({ ...config, signal })
    return { data: response.data ?? null }
  } catch (error) {
    return { error: { status: error.status ?? 'NETWORK', message: error.message, errors: error.errors } }
  }
}

export const instructorApi = createApi({
  reducerPath: 'instructorApi',
  baseQuery,
  tagTypes: ['Session', 'Courses', 'Curriculum', 'Quizzes', 'QuestionBank', 'Reports'],
  endpoints: (build) => ({
    account: build.query({ query: () => ({ url: '/user' }), providesTags: ['Session'] }),
    options: build.query({ query: (name) => ({ url: '/instructor/options/' + name }) }),
    courses: build.query({ query: (params) => ({ url: '/instructor/courses', params }), providesTags: ['Courses'] }),
    course: build.query({ query: (id) => ({ url: '/instructor/courses/' + id }), providesTags: ['Courses'] }),
    curriculum: build.query({
      query: (id) => ({ url: '/instructor/courses/' + id + '/sections' }),
      providesTags: ['Curriculum'],
    }),
    quizzes: build.query({ query: (params) => ({ url: '/instructor/quizzes', params }), providesTags: ['Quizzes'] }),
    quiz: build.query({ query: (id) => ({ url: '/instructor/quizzes/' + id }), providesTags: ['Quizzes'] }),
    bank: build.query({ query: (params) => ({ url: '/instructor/question-bank', params }), providesTags: ['QuestionBank'] }),
    reports: build.query({
      query: ({ name, params }) => ({ url: '/instructor/' + name, params }),
      providesTags: ['Reports'],
    }),
    action: build.mutation({
      query: ({ tags: _tags, ...config }) => config,
      invalidatesTags: (_response, error, { tags }) => error ? [] : tags ?? [],
    }),
  }),
})

export const {
  useAccountQuery, useOptionsQuery, useCoursesQuery, useCourseQuery, useCurriculumQuery,
  useQuizzesQuery, useQuizQuery, useBankQuery, useReportsQuery, useActionMutation,
} = instructorApi

export function beginSession() {
  const appUrl = api.defaults.baseURL.replace(/\/api\/?$/, '')
  return api.get('/sanctum/csrf-cookie', { baseURL: appUrl })
}
