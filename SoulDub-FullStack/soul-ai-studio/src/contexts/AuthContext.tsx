import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { User as SupabaseUser } from '@supabase/supabase-js';

interface User {
  id: string;
  name: string;
  email: string;
  plan: string;
  credits: number;
  avatar: string;
  totalMinutesDubbed?: number;
  projectsCompleted?: number;
  projectsDeleted?: number;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(session.user);
      } else {
        setLoading(false);
      }
    });

    // Listen for changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (authUser: SupabaseUser) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setUser({
          id: authUser.id,
          name: data.full_name || authUser.email?.split('@')[0] || 'User',
          email: authUser.email || '',
          plan: data.plan || 'Free',
          credits: data.credits || 0,
          avatar: data.avatar_url || '',
          totalMinutesDubbed: data.total_minutes_dubbed || 0,
          projectsCompleted: data.projects_completed || 0,
          projectsDeleted: data.projects_deleted || 0,
        });
      } else {
        // Create profile in DB if missing
        const newProfile = await createProfile(authUser);
        if (newProfile) {
          setUser(newProfile);
        } else {
          // Memory fallback
          setUser({
            id: authUser.id,
            name: authUser.user_metadata.full_name || authUser.email?.split('@')[0] || 'User',
            email: authUser.email || '',
            plan: 'Free',
            credits: 10,
            avatar: '',
          });
        }
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const createProfile = async (authUser: SupabaseUser) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .insert({
          id: authUser.id,
          full_name: authUser.user_metadata.full_name || authUser.email?.split('@')[0] || 'User',
          email: authUser.email,
          avatar_url: authUser.user_metadata.avatar_url,
          credits: 10,
          plan: 'Free'
        })
        .select()
        .single();

      if (data) {
        return {
          id: authUser.id,
          name: data.full_name,
          email: authUser.email || '',
          plan: data.plan,
          credits: data.credits,
          avatar: data.avatar_url,
          totalMinutesDubbed: 0,
          projectsCompleted: 0
        };
      }
    } catch (e) {
      console.error("Error creating profile:", e);
    }
    return null;
  };

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
    // Immediately fetch profile so user state is set before navigation
    if (data.user) {
      await fetchProfile(data.user);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
        },
      },
    });
    if (error) throw error;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const refreshUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchProfile(session.user);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
