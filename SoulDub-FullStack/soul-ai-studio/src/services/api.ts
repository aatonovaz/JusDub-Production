import { auth, db } from '@/lib/firebase';
import axios from 'axios';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, query, orderBy, where, serverTimestamp } from 'firebase/firestore';

// Helper to get current session token for backend calls
const getAuthHeaders = async () => {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Backend URL: use env var, or default to relative path /api (handled by Nginx in prod, Vite proxy in dev)
const API_BASE = (import.meta.env.VITE_API_URL || '') + '/api';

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
  // Projects - Firestore DB

  createProject: async (formData: FormData, onUploadProgress?: (progress: number) => void) => {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    // Get token for backend auth
    const token = await user.getIdToken();

    // Call backend to process file/create job state
    // Use axios for upload with progress tracking
    try {
      const res = await axios.post(`${API_BASE}/dub`, formData, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && onUploadProgress) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onUploadProgress(percentCompleted);
          }
        }
      });

      const responseData = res.data;
      const jobId = responseData.job_id;

      // NOTE: Backend now handles Firestore project creation to avoid permission issues
      // We just return the response
      return responseData;
    } catch (err: any) {
      console.error("Upload error:", err);
      throw new Error(err.response?.data?.detail || err.response?.data?.error || err.message || "Upload failed");
    }
  },

  getProjects: async () => {
    // Use backend API (admin SDK) to avoid Firestore security rule issues
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`${API_BASE}/projects`, { headers });
      if (!res.ok) throw new Error(`Failed to fetch projects (${res.status})`);
      const data = await res.json();
      return data;
    } catch (e) {
      console.error("Error fetching projects:", e);
      return { projects: [] };
    }
  },

  getProject: async (id: string) => {
    // Try Firestore first
    const docRef = doc(db, 'projects', id);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
      const data = docSnap.data();

      // Check backend status if still processing/pending
      if (data.status === 'processing' || data.status === 'pending') {
        try {
          // Fallback to safeFetch for backend status check
          const backendStatus = await safeFetch(`${API_BASE}/job/${id}`, { headers: await getAuthHeaders() });
          if (backendStatus.status !== data.status) {
            await updateDoc(docRef, { status: backendStatus.status });
            data.status = backendStatus.status;
          }
        } catch (e) { /* ignore */ }
      }

      return {
        project: {
          _id: data.id,
          name: data.name,
          status: data.status,
          // ...
        }
      };
    }

    // Fallback to backend if not found
    return safeFetch(`${API_BASE}/job/${id}`, { headers: await getAuthHeaders() });
  },

  getJobStatus: async (id: string) => {
    return safeFetch(`${API_BASE}/job/${id}`, {
      headers: await getAuthHeaders(),
    });
  },

  processProject: async (id: string) => {
    // Return job status which includes processing info
    return safeFetch(`${API_BASE}/job/${id}`, {
      headers: await getAuthHeaders(),
    });
  },

  updateSegments: async (id: string, segments: any[]) => {
    return safeFetch(`${API_BASE}/job/${id}/translation`, {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ segments }),
    });
  },

  approveProject: async (id: string) => {
    // Backend handles status updates via _save_job and failsafe sync
    // No client-side Firestore writes needed (avoids permission issues)
    return { success: true };
  },

  deleteProject: async (id: string) => {
    return safeFetch(`${API_BASE}/projects/${id}`, {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
  },

  // HITL Translation Review
  getTranslation: async (jobId: string) => {
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, { headers: await getAuthHeaders() });
  },

  updateTranslation: async (jobId: string, segments: any[]) => {
    const authHeaders = await getAuthHeaders();
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ segments }),
    });
  },

  previewTTS: async (jobId: string, chunkId: number, text: string, speakerId: string = 'spk_0', forceRegenerate: boolean = false) => {
    const authHeaders = await getAuthHeaders();
    const response = await fetch(`${API_BASE}/job/${jobId}/preview-tts`, {
      method: 'POST',
      headers: {
        ...authHeaders,
        'Content-Type': 'application/json',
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

  // API Key Management
  getApiKey: async () => {
    // Instead of calling backend /auth/api-key which queried Supabase,
    // we can query Firestore directly or still call backend
    // but backend now uses Firebase/Firestore too.
    // Let's call backend to keep it consistent with "Generate API Key" flow
    // and to avoid Client Side Logic duplication
    // Actually Backend `get_api_key` endpoint is refactored to query Firestore

    const headers = await getAuthHeaders();
    if (!headers.Authorization) return null;

    try {
      const res = await safeFetch(`${API_BASE}/auth/api-key`, {
        method: "GET",
        headers: headers
      });
      return res.api_key;
    } catch {
      return null;
    }
  },

  generateApiKey: async () => {
    const headers = await getAuthHeaders();
    if (!headers.Authorization) throw new Error("Not authenticated");

    const res = await safeFetch(`${API_BASE}/auth/generate-api-key`, {
      method: "POST",
      headers: headers
    });

    return res.api_key;
  },

  // System Status
  getStatus: async () => {
    return safeFetch(`${API_BASE}/status`);
  },
};
