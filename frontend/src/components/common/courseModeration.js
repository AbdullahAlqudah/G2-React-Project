// Match server transitions; permissions and current status are still enforced by Laravel.
export function adminCourseActions(status) {
  if (status === 'published') return ['suspend']
  if (status === 'pending_approval') return ['approve', 'reject']
  return []
}

export function instructorCourseAction(status) {
  if (status === 'draft') return 'publish'
  if (status === 'published') return 'unpublish'
  if (status === 'suspended') return 'request-approval'
  return null
}

export function canEditCourse(status) {
  return ['draft', 'published', 'suspended'].includes(status)
}

export function moderationRequest(id, mode, reason = '', access = '') {
  const url = '/admin/courses/' + id + '/' + mode
  if (mode === 'approve') return { url, method: 'PATCH' }
  if (!['suspend', 'reject'].includes(mode) || !reason.trim() || reason.trim().length > 2000) return null
  const data = { reason: reason.trim() }
  if (mode === 'suspend') {
    if (!['allow', 'block'].includes(access)) return null
    data.block_existing_students = access === 'block'
  }
  return { url, method: 'PATCH', data }
}
