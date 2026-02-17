import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { auth, db, googleProvider } from '@/lib/firebase';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

interface User {
  id: string;
  name: string;
  email: string;
  plan: string;
  credits: number;
  avatar: string;
  totalSecondsDubbed?: number;
  projectsCompleted?: number;
  projectsDeleted?: number;
  termsAcceptedAt?: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  needsConsent: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  acceptTerms: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    console.log("AuthContext: Firebase Config Check:", {
      apiKey: !!import.meta.env.VITE_FIREBASE_API_KEY,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
    });

    // Handle redirect result from signInWithRedirect (mobile flow)
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) {
          console.log("AuthContext: Redirect sign-in successful for", result.user.uid);
          // onAuthStateChanged will handle the rest
        }
      })
      .catch((error) => {
        console.error("AuthContext: Redirect result error:", error);
      });

    console.log("AuthContext: Setting up onAuthStateChanged listener");
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      console.log("AuthContext: auth state changed", currentUser ? `Logged in: ${currentUser.uid}` : "Logged out");
      if (currentUser) {
        // Set a safety timeout for the profile fetch
        const timeout = setTimeout(() => {
          if (loading) {
            console.warn("AuthContext: Profile fetch timed out (5s). Setting loading to false to unblock UI.");
            setLoading(false);
          }
        }, 5000);

        await fetchProfile(currentUser);
        clearTimeout(timeout);
      } else {
        console.log("AuthContext: No current user");
        setUser(null);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const fetchProfile = async (authUser: FirebaseUser) => {
    console.log("AuthContext: Fetching profile via Backend Sync API for", authUser.uid);
    try {
      const token = await authUser.getIdToken();
      // Using configured backend URL or relative path if proxied
      // Assuming Vite proxy or same origin for now? 
      // Existing services use import.meta.env.VITE_API_URL or similar.
      // Let's check api.ts usage or just use relative /api/auth/sync if proxied.
      // Or safer: use FULL URL from env.
      // Use relative path in production (empty VITE_API_URL), or full URL in dev
      const API_URL = import.meta.env.VITE_API_URL || '';

      const response = await fetch(`${API_URL}/api/auth/sync`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Sync failed: ${response.status} ${errorText}`);
      }

      const userData = await response.json();
      console.log("AuthContext: Profile synced successfully", userData);

      setUser({
        id: userData.id,
        name: userData.name,
        email: userData.email,
        plan: userData.plan,
        credits: userData.credits,
        avatar: userData.avatar,
        totalSecondsDubbed: userData.totalSecondsDubbed,
        projectsCompleted: userData.projectsCompleted,
        projectsDeleted: userData.projectsDeleted,
        termsAcceptedAt: userData.termsAcceptedAt || null,
      });

    } catch (error: any) {
      console.error('AuthContext: Error syncing profile:', error);
      // Strict No-Fallback: Sign out if sync fails
      await signOut(auth);
      setLoading(false);
      throw error;
    } finally {
      console.log("AuthContext: fetchProfile finished, setting loading to false");
      setLoading(false);
    }
  };

  // createProfile is no longer needed on client side as backend handles it
  // keeping it just in case or removing it? Removing it to be clean.

  const loginWithGoogle = async () => {
    try {
      // Detect mobile: use redirect (popups are blocked on many mobile browsers)
      const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
        window.innerWidth < 768;

      if (isMobile) {
        // Redirect-based flow — page will reload after auth
        await signInWithRedirect(auth, googleProvider);
      } else {
        // Popup-based flow — works reliably on desktop
        await signInWithPopup(auth, googleProvider);
      }
    } catch (error: any) {
      // If popup was blocked, fall back to redirect
      if (error.code === 'auth/popup-blocked' || error.code === 'auth/popup-closed-by-user') {
        console.warn('Popup blocked, falling back to redirect...');
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      console.error("Google Sign-In Error:", error);
      throw error;
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
  };

  const refreshUser = async () => {
    if (auth.currentUser) {
      await fetchProfile(auth.currentUser);
    }
  };

  const needsConsent = !!user && !user.termsAcceptedAt;

  const acceptTerms = async () => {
    if (!auth.currentUser) return;
    try {
      const token = await auth.currentUser.getIdToken();
      const API_URL = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${API_URL}/api/auth/accept-terms`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (!res.ok) throw new Error('Failed to accept terms');
      // Update local user state
      setUser(prev => prev ? { ...prev, termsAcceptedAt: new Date().toISOString() } : null);
    } catch (error) {
      console.error('Failed to record terms acceptance:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, needsConsent, loginWithGoogle, logout, refreshUser, acceptTerms }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
