import { notifyRequest } from '../../components/notifications/notifyRequest'
import { api } from '../../services/api'

// Get all career paths
export async function getCareerPaths() {
  const response = await api.get('/career-paths')
  return response.data.data
}

// Get career path details
export async function getCareerPath(id) {
  const response = await api.get(`/career-paths/${id}`)
  return response.data.data
}

// Get the student's current career goal
export async function getCareerGoal() {
  const response = await api.get('/student/career-goal')
  return response.data.data
}

// Select or update the career goal
export async function updateCareerGoal(careerPathId) {
  const response = await api.put('/student/career-goal', {
    career_path_id: careerPathId,
  })

  return response.data.data
}

// Upload CV
export async function uploadCv(file) {
  return notifyRequest(async () => {
    const formData = new FormData()

    formData.append('cv', file)

    const response = await api.post(
      '/profile/cv',
      formData
    )

    return response.data
  }, 'cv')
}

// Analyze CV against a career path
export async function analyzeCareerPath(careerPathId, consent) {
  const response = await api.post(
    '/student/career-analysis/career-path',
    {
      career_path_id: careerPathId,
      consent,
    },
    {
      timeout: 400000,
    }
  )

  return response.data.data
}

// Analyze CV against a job description
export async function analyzeJobDescription(jobDescription, consent) {
  const response = await api.post(
    '/student/career-analysis/job-description',
    {
      job_description: jobDescription,
      consent,
    },
    {
      timeout: 400000,
    }
  )

  return response.data.data
}

// Get analysis history
export async function getAnalysisHistory(page = 1) {
  const response = await api.get(
    '/student/career-analysis',
    { params: { page } }
  )

  return response.data.data
}

// Get a specific analysis
export async function getAnalysisDetails(id) {
  const response = await api.get(
    `/student/career-analysis/${id}`
  )

  return response.data.data
}