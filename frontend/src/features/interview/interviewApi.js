import { api } from '../../services/api'

const endpoint = '/student/mock-interviews'
const aiOptions = { timeout: 240000 }

export async function startInterview(settings) {
  const response = await api.post(endpoint, settings, aiOptions)
  return response.data.data
}

export async function getInterview(id) {
  const response = await api.get(endpoint + '/' + id)
  return response.data.data
}

export async function submitAnswer(id, questionId, answer) {
  const response = await api.post(endpoint + '/' + id + '/answer', {
    question_id: questionId,
    answer,
  })
  return response.data.data
}

export async function finishInterview(id, consent) {
  const response = await api.post(endpoint + '/' + id + '/finish', { consent }, aiOptions)
  return response.data.data
}

export async function getInterviews(page = 1) {
  const response = await api.get(endpoint, { params: { page } })
  return response.data
}
