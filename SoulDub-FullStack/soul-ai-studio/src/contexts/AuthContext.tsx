import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { api } from '@/services/api';

interface User {
  id: string;
  name: string;
  email: string;
  plan: string;
  credits: number;
  avatar: string;
  totalMinutesDubbed?: number;
  projectsCompleted?: number;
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
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('syncliq_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const data = await api.getMe();
      setUser({
        id: data.user._id,
        name: data.user.name,
        email: data.user.email,
        plan: data.user.plan,
        credits: data.user.credits,
        avatar: data.user.avatar,
        totalMinutesDubbed: data.user.totalMinutesDubbed,
        projectsCompleted: data.user.projectsCompleted,
      });
    } catch {
      localStorage.removeItem('syncliq_token');
    }
    setLoading(false);
  };

  const login = async (email: string, password: string) => {
    const data = await api.login(email, password);
    localStorage.setItem('syncliq_token', data.token);
    setUser(data.user);
  };

  const register = async (name: string, email: string, password: string) => {
    const data = await api.register(name, email, password);
    localStorage.setItem('syncliq_token', data.token);
    setUser(data.user);
  };

  const logout = () => {
    localStorage.removeItem('syncliq_token');
    setUser(null);
  };

  const refreshUser = async () => {
    try {
      const data = await api.getMe();
      setUser({
        id: data.user._id,
        name: data.user.name,
        email: data.user.email,
        plan: data.user.plan,
        credits: data.user.credits,
        avatar: data.user.avatar,
        totalMinutesDubbed: data.user.totalMinutesDubbed,
        projectsCompleted: data.user.projectsCompleted,
      });
    } catch {
      // ignore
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
