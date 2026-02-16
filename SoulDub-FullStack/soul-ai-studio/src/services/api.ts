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
    let { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('credits')
      .eq('id', user.id)
      .single();

    // Handle missing profile (406/PGRST116)
    if (profileError && (profileError.code === 'PGRST116' || profileError.message.includes('406'))) {
      const { data: newProfile, error: createError } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          full_name: user.user_metadata.full_name || user.email?.split('@')[0] || 'User',
          credits: 10, // Default starting credits
          plan: 'Free'
        })
        .select('credits')
        .single();

      if (createError) {
        console.error("Failed to create profile:", createError);
        throw new Error('Failed to initialize user credits.');
      }
      profile = newProfile;
    } else if (profileError) {
      console.error("Profile fetch error:", profileError);
      throw new Error('Failed to fetch user profile.');
    }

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
      target_language: formData.get('target_language'),
      dialect: formData.get('dialect'),
      source_file_url: formData.get('name'), // Store original filename
      original_file_name: formData.get('name'),
      settings: {
        bgmPreservation: formData.get('preserve_bgm'),
        hitlMode: formData.get('hitl_mode'),
        lipSync: formData.get('enable_lip_sync')
      }
    });

    if (error) console.error("Supabase sync error:", error);

    // Credit deduction now happens in backend after processing completes
    // based on real processing time at $0.02/sec

    return res;
  },

  getProjects: async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // For completed projects missing URLs, try to sync from backend job status
    const projects = await Promise.all(
      data.map(async (p: any) => {
        let videoUrl = p.target_file_url;
        let audioUrl = p.results?.dubbed_audio_url;

        // Self-heal: if completed but missing URLs, fetch from backend
        if (p.status === 'completed' && (!videoUrl || !audioUrl)) {
          try {
            const jobStatus = await safeFetch(`${API_BASE}/job/${p.id}`, {
              headers: await getAuthHeaders(),
            });
            if (jobStatus) {
              if (!videoUrl && jobStatus.video_url) {
                videoUrl = jobStatus.video_url;
              }
              if (!audioUrl && jobStatus.audio_url) {
                audioUrl = jobStatus.audio_url;
              }
              // Sync back to Supabase for future loads
              const syncUpdates: any = {};
              if (jobStatus.video_url && !p.target_file_url) {
                syncUpdates.target_file_url = jobStatus.video_url;
              }
              if (jobStatus.audio_url && !p.results?.dubbed_audio_url) {
                syncUpdates.results = {
                  ...(p.results || {}),
                  dubbed_audio_url: jobStatus.audio_url,
                };
              }
              if (Object.keys(syncUpdates).length > 0) {
                await supabase.from('projects').update(syncUpdates).eq('id', p.id);
                console.log(`Synced missing URLs for project ${p.id}`);
              }
            }
          } catch (e) {
            console.warn(`Could not sync URLs for project ${p.id}:`, e);
          }
        }

        return {
          _id: p.id,
          name: p.name,
          status: p.status,
          createdAt: p.created_at,
          targetLanguage: p.target_language,
          dialect: p.dialect,
          originalFileName: p.source_file_url?.split('/').pop() || p.name,
          dubbedVideoUrl: videoUrl,
          dubbedAudioUrl: audioUrl,
          results: p.results || null,
        };
      })
    );

    return { projects };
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
    // Update Supabase status
    await supabase.from('projects').update({ status: 'completed' }).eq('id', id);

    // Update user stats
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      // Fetch current stats
      const { data: profile } = await supabase.from('profiles').select('projects_completed').eq('id', user.id).single();

      if (profile) {
        await supabase.from('profiles').update({
          projects_completed: (profile.projects_completed || 0) + 1,
          // total_minutes_dubbed is updated by backend with real processing time
        }).eq('id', user.id);
      }
    }

    return { success: true };
  },

  deleteProject: async (id: string) => {
    await supabase.from('projects').delete().eq('id', id);
    // Increment projects_deleted counter in profile
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('projects_deleted')
        .eq('id', user.id)
        .single();
      await supabase
        .from('profiles')
        .update({ projects_deleted: (profile?.projects_deleted || 0) + 1 })
        .eq('id', user.id);
    }
    return { success: true };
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
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) return null;

    try {
      const res = await safeFetch(`${API_BASE}/auth/api-key`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });
      return res.api_key;
    } catch {
      return null;
    }
  },

  generateApiKey: async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token) throw new Error("Not authenticated");

    const res = await safeFetch(`${API_BASE}/auth/generate-api-key`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    return res.api_key;
  },

  // System Status
  getStatus: async () => {
    return safeFetch(`${API_BASE}/status`);
  },
};
