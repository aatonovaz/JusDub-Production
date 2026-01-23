import axios from 'axios'

const API_BASE = '/api'

export const testConnection = async (apiKey) => {
  const formData = new FormData()
  formData.append('gemini_api_key', apiKey)

  const response = await axios.post(`${API_BASE}/test-connection`, formData)
  return response.data
}

export const createDubbingJob = async (formData) => {
  const response = await axios.post(`${API_BASE}/dub`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return response.data
}

export const getJobStatus = async (jobId) => {
  const response = await axios.get(`${API_BASE}/job/${jobId}`)
  return response.data
}

export const getLanguages = async () => {
  const response = await axios.get(`${API_BASE}/languages`)
  return response.data
}

export const getTranslation = async (jobId) => {
  const response = await axios.get(`${API_BASE}/job/${jobId}/translation`)
  return response.data
}

export const updateTranslation = async (jobId, segments) => {
  const response = await axios.post(`${API_BASE}/job/${jobId}/translation`, {
    segments
  })
  return response.data
}

export const createSimulateJob = async (formData) => {
  const response = await axios.post(`${API_BASE}/simulate`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
  return response.data
}
