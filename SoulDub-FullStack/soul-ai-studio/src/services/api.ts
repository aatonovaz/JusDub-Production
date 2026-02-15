const API_BASE = 'http://localhost:8000/api';

const getHeaders = () => {
  const token = localStorage.getItem('syncliq_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const safeFetch = async (url: string, options?: RequestInit) => {
  try {
    const res = await fetch(url, options);
    let data;
    try {
      data = await res.json();
    } catch {
      throw new Error('Server returned an invalid response');
    }
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  } catch (err: any) {
    if (err.name === 'TypeError' && err.message === 'Failed to fetch') {
      throw new Error('Cannot connect to server. Please try again.');
    }
    throw err;
  }
};

export const api = {
  // Auth
  register: async (name: string, email: string, password: string) => {
    return safeFetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
  },

  login: async (email: string, password: string) => {
    return safeFetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
  },

  getMe: async () => {
    return safeFetch(`${API_BASE}/auth/me`, { headers: getHeaders() });
  },

  updateProfile: async (name: string, avatar: string) => {
    return safeFetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ name, avatar }),
    });
  },

  // Projects
  createProject: async (formData: FormData) => {
    const token = localStorage.getItem('syncliq_token');
    return safeFetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: formData,
    });
  },

  getProjects: async () => {
    return safeFetch(`${API_BASE}/projects`, { headers: getHeaders() });
  },

  getProject: async (id: string) => {
    return safeFetch(`${API_BASE}/projects/${id}`, { headers: getHeaders() });
  },

  processProject: async (id: string) => {
    return safeFetch(`${API_BASE}/projects/${id}/process`, {
      method: 'POST',
      headers: getHeaders(),
    });
  },

  updateSegments: async (id: string, segments: any[]) => {
    return safeFetch(`${API_BASE}/projects/${id}/segments`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ segments }),
    });
  },

  approveProject: async (id: string) => {
    return safeFetch(`${API_BASE}/projects/${id}/approve`, {
      method: 'POST',
      headers: getHeaders(),
    });
  },

  deleteProject: async (id: string) => {
    return safeFetch(`${API_BASE}/projects/${id}`, {
      method: 'DELETE',
      headers: getHeaders(),
    });
  },

  // HITL Translation Review
  getTranslation: async (jobId: string) => {
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, { headers: getHeaders() });
  },

  updateTranslation: async (jobId: string, segments: any[]) => {
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ segments }),
    });
  },

  previewTTS: async (jobId: string, chunkId: number, text: string, speakerId: string = 'spk_0', forceRegenerate: boolean = false) => {
    const token = localStorage.getItem('syncliq_token');
    const response = await fetch(`${API_BASE}/job/${jobId}/preview-tts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        chunk_id: chunkId,
        text,
        speaker_id: speakerId,
        force_regenerate: forceRegenerate,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to generate TTS preview');
    }
    return response.blob();
  },
};
