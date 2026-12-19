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