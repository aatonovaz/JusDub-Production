import { supabase } from '@/lib/supabase';

// Helper to get current session token for backend calls
const getAuthHeaders = async () => {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
  };
};

// Backend URL remains the same for processing endpoints
const API_BASE = 'http://localhost:8000/api';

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
  // Auth is now handled by Supabase directly in AuthContext

  // Projects - Supabase DB
  createProject: async (formData: FormData) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    // Check credits
    const { data: profile } = await supabase
      .from('profiles')
      .select('credits')
      .eq('id', user.id)
      .single();

    if (!profile || profile.credits < 1) {
      throw new Error('Insufficient credits. Please upgrade your plan.');
    }

    // Get token for backend auth
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;

    // Call backend to process file/create job state
    const res = await safeFetch(`${API_BASE}/dub`, {
      method: 'POST',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }, // no Content-Type for FormData
      body: formData,
    });

    // Sync to Supabase
    // Map backend ID (UUID) to Supabase ID
    const { error } = await supabase.from('projects').insert({
      id: res.job_id,
      user_id: user.id,
      name: formData.get('name'),
      status: 'processing', // or as returned
      target_language: formData.get('targetLanguage'),
      dialect: formData.get('dialect'),
      settings: {
        bgmPreservation: formData.get('bgmPreservation'),
        hitlMode: formData.get('hitlMode'),
        lipSync: formData.get('lipSync')
      }
    });

    if (error) console.error("Supabase sync error:", error);

    // Deduct credit
    await supabase.from('profiles').update({
      credits: (profile?.credits || 0) - 1
    }).eq('id', user.id);

    return res;
  },

  getProjects: async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Map to expected frontend format
    return {
      projects: data.map(p => ({
        _id: p.id,
        name: p.name,
        status: p.status,
        createdAt: p.created_at,
        targetLanguage: p.target_language,
        originalFileName: p.source_file_url?.split('/').pop() || p.name,
        // ... map other fields
      }))
    };
  },

  getProject: async (id: string) => {
    // Try Supabase first
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();

    if (!error && data) {
      // Check backend status if still processing/pending
      if (data.status === 'processing' || data.status === 'pending') {
        try {
          // Fallback to safeFetch for backend status check
          const backendStatus = await safeFetch(`${API_BASE}/job/${id}`, { headers: await getAuthHeaders() });
          if (backendStatus.status !== data.status) {
            await supabase.from('projects').update({ status: backendStatus.status }).eq('id', id);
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

  processProject: async (id: string) => {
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
    // Update Supabase status
    await supabase.from('projects').update({ status: 'completed' }).eq('id', id);

    // Update user stats
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      // Fetch current stats
      const { data: profile } = await supabase.from('profiles').select('projects_completed, total_minutes_dubbed').eq('id', user.id).single();

      if (profile) {
        await supabase.from('profiles').update({
          projects_completed: (profile.projects_completed || 0) + 1,
          total_minutes_dubbed: (profile.total_minutes_dubbed || 0) + 1.0,
        }).eq('id', user.id);
      }
    }

    return { success: true };
  },

  deleteProject: async (id: string) => {
    await supabase.from('projects').delete().eq('id', id);
    return { success: true };
  },

  // HITL Translation Review
  getTranslation: async (jobId: string) => {
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, { headers: await getAuthHeaders() });
  },

  updateTranslation: async (jobId: string, segments: any[]) => {
    return safeFetch(`${API_BASE}/job/${jobId}/translation`, {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ segments }),
    });
  },

  previewTTS: async (jobId: string, chunkId: number, text: string, speakerId: string = 'spk_0', forceRegenerate: boolean = false) => {
    const headers = await getAuthHeaders();
    const response = await fetch(`${API_BASE}/job/${jobId}/preview-tts`, {
      method: 'POST',
      headers,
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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const { data, error } = await supabase
      .from('profiles')
      .select('api_key')
      .eq('id', user.id)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data?.api_key || null;
  },

  generateApiKey: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');

    const newKey = 'sk_live_' + Array.from(crypto.getRandomValues(new Uint8Array(24)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');

    const { error } = await supabase
      .from('profiles')
      .update({ api_key: newKey })
      .eq('id', user.id);

    if (error) throw error;
    return newKey;
  },
};
